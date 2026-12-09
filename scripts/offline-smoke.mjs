// Run: node scripts/offline-smoke.mjs <path-to-Chromium-executable>
// No external services, app credentials or browser automation packages required.
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"

const browserPath = process.argv[2]
if (!browserPath)
  throw new Error("Supply a Chromium executable as the first argument")
const asset = (file) => readFile(new URL(`../public/${file}`, import.meta.url))
const [worker, fallback] = await Promise.all([
  asset("sw.js"),
  asset("offline.html"),
])
const route = "/seasonal?season=winter"
let connected = false
const { promise, resolve, reject } = Promise.withResolvers()
async function exercise(route) {
  await navigator.serviceWorker.register("/sw.js")
  await navigator.serviceWorker.ready
  if (!navigator.serviceWorker.controller)
    await new Promise((resolve) =>
      navigator.serviceWorker.addEventListener("controllerchange", resolve, {
        once: true,
      })
    )
  const frame = document.createElement("iframe")
  const load = (navigate) =>
    new Promise((resolve) => {
      frame.onload = resolve
      navigate()
    })
  await load(() => {
    frame.src = route
    document.body.append(frame)
  })
  const assertPage = (heading) => {
    if (
      frame.contentDocument.querySelector("h1")?.textContent !== heading ||
      frame.contentWindow.location.href !== new URL(route, location.origin).href
    )
      throw new Error(
        `Unexpected page after navigation: ${frame.contentDocument.title}`
      )
  }
  assertPage("You’re offline.")
  await load(() => frame.contentWindow.location.reload())
  assertPage("You’re offline.")
  await fetch("/connect", { method: "POST" })
  await load(() => frame.contentDocument.querySelector(".retry").click())
  assertPage("Seasonal chart")
  for (const key of await caches.keys())
    if (await (await caches.open(key)).match(route))
      throw new Error("Navigation HTML was cached")
}
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store")
  if (req.url === route && !connected) return req.socket.destroy()
  if (req.url === "/sw.js") {
    res.setHeader("Content-Type", "text/javascript")
    return res.end(worker)
  }
  if (req.url === "/offline.html") {
    res.writeHead(307, { Location: "/offline" })
    return res.end()
  }
  if (req.url === "/connect") {
    connected = true
    return res.end()
  }
  if (req.url.startsWith("/done?")) {
    const outcome = new URL(req.url, "http://localhost").searchParams.get(
      "result"
    )
    if (outcome === "pass") resolve()
    else reject(new Error(outcome))
    return res.end()
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  if (req.url === "/offline") return res.end(fallback)
  if (req.url === route) return res.end("<h1>Seasonal chart</h1>")
  if (req.url !== "/") {
    res.writeHead(404)
    return res.end()
  }
  res.end(
    `<body><script>(${exercise})(${JSON.stringify(route)}).then(() => 'pass', e => String(e)).then(result => fetch('/done?' + new URLSearchParams({result})))</script>`
  )
})
const profile = await mkdtemp(join(tmpdir(), "yozora-sw-"))
server.listen(0, "127.0.0.1")
await once(server, "listening")
const browser = spawn(
  browserPath,
  [
    "--headless",
    "--disable-gpu",
    "--no-first-run",
    "--disable-background-networking",
    `--user-data-dir=${profile}`,
    `http://127.0.0.1:${server.address().port}/`,
  ],
  { stdio: "ignore" }
)
const exited = once(browser, "exit")
const timeout = setTimeout(
  () => reject(new Error("Offline browser check timed out")),
  30000
)
try {
  await Promise.race([
    promise,
    exited.then(() => {
      throw new Error("Browser exited before verification")
    }),
  ])
  console.log(
    "PASS: redirected precache, offline navigation, offline reload, original URL retry after reconnect, no cached user HTML"
  )
} finally {
  clearTimeout(timeout)
  server.closeAllConnections()
  server.close()
  browser.kill()
  await exited.catch(() => {})
  await rm(profile, { recursive: true, force: true, maxRetries: 3 })
}
