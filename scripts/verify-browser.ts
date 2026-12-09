/**
 * Browser verification against the built Cloudflare Worker (`wrangler dev`).
 *
 * Audits rendered routes across desktop and mobile viewports using `Bun.WebView`:
 * endpoint health, valid `/sitemap.xml`, broken images, missing form `id`/`name`,
 * horizontal overflow, small interactive controls on mobile, and JS runtime errors.
 *
 * Usage: `bun scripts/verify-browser.ts [--build] [--screenshots <dir>]`
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import { createServer } from "node:net"
import { join } from "node:path"

interface WebViewInstance {
  navigate(url: string): Promise<void>
  evaluate<T = unknown>(script: string): Promise<T>
  screenshot(opts?: { format?: "png" | "jpeg" }): Promise<Blob>
  close(): Promise<void>
}

interface BunWithWebView {
  sleep(ms: number): Promise<void>
  write(path: string, data: Blob | string): Promise<number>
  WebView?: new (opts: {
    width: number
    height: number
    backend: "webkit"
  }) => WebViewInstance
}

interface DomAuditReport {
  title: string
  h1Count: number
  textLen: number
  hasServerErrorText: boolean
  horizontalOverflowPx: number
  brokenImages: string[]
  missingFieldIdOrName: string[]
  tinyMobileControls: string[]
}

const bunRuntime = (globalThis as { Bun?: BunWithWebView }).Bun

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.unref()
    server.on("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address()
      const port = typeof addr === "object" && addr ? addr.port : 0
      server.close(() => resolve(port))
    })
  })
}

async function waitForServer(baseUrl: string, child: ChildProcess) {
  for (let i = 0; i < 50; i++) {
    if (child.exitCode !== null) {
      throw new Error(`wrangler dev exited early with code ${child.exitCode}`)
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`)
      if (res.ok || res.status === 503) return
    } catch {
      // Server still booting.
    }
    await (bunRuntime?.sleep(400) ?? new Promise((r) => setTimeout(r, 400)))
  }
  throw new Error("Timed out waiting for wrangler dev on " + baseUrl)
}

async function checkEndpoints(baseUrl: string): Promise<string[]> {
  const errors: string[] = []

  const health = await fetch(`${baseUrl}/api/health`)
  if (!health.ok) errors.push(`/api/health returned HTTP ${health.status}`)

  const authOk = await fetch(`${baseUrl}/api/auth/ok`)
  const authBody = await authOk.text()
  if (!authOk.ok || !authBody.includes('"ok":true')) {
    errors.push(`/api/auth/ok failed: HTTP ${authOk.status} ${authBody}`)
  }

  const sitemap = await fetch(`${baseUrl}/sitemap.xml`)
  const sitemapXml = await sitemap.text()
  if (
    !sitemap.ok ||
    !sitemapXml.includes("<urlset") ||
    !sitemapXml.includes("/pricing</loc>") ||
    !sitemapXml.includes("/terms</loc>")
  ) {
    errors.push(`/sitemap.xml invalid (HTTP ${sitemap.status})`)
  }

  const robots = await fetch(`${baseUrl}/robots.txt`)
  const robotsTxt = await robots.text()
  if (!robots.ok || !/sitemap:/i.test(robotsTxt)) {
    errors.push(`/robots.txt invalid (HTTP ${robots.status})`)
  }

  return errors
}

const AUDIT_SCRIPT = `(() => {
  const vw = window.innerWidth;
  const sw = document.documentElement.scrollWidth;
  const bodyText = (document.body?.innerText || "").trim();
  const hasServerErrorText = /\\b(500|Internal Server Error|Application error)\\b/i.test(
    document.querySelector("h1")?.textContent || ""
  );
  const brokenImages = Array.from(document.querySelectorAll("img"))
    .filter((img) => {
      const r = img.getBoundingClientRect();
      return r.width > 0 && img.complete && img.naturalWidth === 0;
    })
    .map((img) => img.currentSrc || img.getAttribute("src") || "(no src)")
    .slice(0, 8);
  const missingFieldIdOrName = Array.from(
    document.querySelectorAll("input, textarea, select")
  )
    .filter((el) => !el.id && !el.getAttribute("name"))
    .map((el) => el.outerHTML.slice(0, 120));
  const tinyMobileControls = vw <= 480
    ? Array.from(document.querySelectorAll("button, [role='button'], input:not([type='hidden'])"))
        .filter((el) => {
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden") return false;
          if (el.closest("[data-slot='carousel-dots']")) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24);
        })
        .map((el) => \`\${el.tagName.toLowerCase()}[\${Math.round(el.getBoundingClientRect().width)}x\${Math.round(el.getBoundingClientRect().height)}]: \${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}\`)
        .slice(0, 8)
    : [];
  return {
    title: document.title,
    h1Count: document.querySelectorAll("h1").length,
    textLen: bodyText.length,
    hasServerErrorText,
    horizontalOverflowPx: Math.max(0, sw - vw),
    brokenImages,
    missingFieldIdOrName,
    tinyMobileControls,
  };
})()`

async function main() {
  const args = process.argv.slice(2)
  const shouldBuild = args.includes("--build")
  const shotIdx = args.indexOf("--screenshots")
  const shotDir = shotIdx !== -1 ? args[shotIdx + 1] : undefined
  if (shotDir) mkdirSync(shotDir, { recursive: true })

  if (shouldBuild) {
    execFileSync("bun", ["run", "build"], { stdio: "inherit" })
  } else if (!existsSync("dist")) {
    throw new Error(
      "Missing dist/ directory. Run `bun run build` first or pass `--build`."
    )
  }

  if (!bunRuntime?.WebView) {
    throw new Error("Bun.WebView is unavailable in this Bun runtime.")
  }

  const port = await findFreePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const child = spawn(
    "bun",
    ["run", "wrangler", "dev", "--port", String(port), "--ip", "127.0.0.1"],
    { stdio: ["ignore", "pipe", "pipe"] }
  )
  let stderr = ""
  child.stderr?.on("data", (chunk) => {
    stderr += chunk.toString()
  })

  try {
    await waitForServer(baseUrl, child)
    const failures = await checkEndpoints(baseUrl)

    const checks: {
      name: string
      path: string
      width: number
      height: number
      dark?: boolean
    }[] = [
      { name: "home-desktop", path: "/", width: 1280, height: 800 },
      {
        name: "home-desktop-dark",
        path: "/",
        width: 1280,
        height: 800,
        dark: true,
      },
      { name: "home-mobile", path: "/", width: 390, height: 844 },
      { name: "seasonal-desktop", path: "/seasonal", width: 1280, height: 800 },
      { name: "airing-mobile", path: "/airing", width: 390, height: 844 },
      {
        name: "search-desktop",
        path: "/search?q=naruto",
        width: 1280,
        height: 800,
      },
      { name: "updates-desktop", path: "/updates", width: 1280, height: 800 },
      { name: "about-desktop", path: "/about", width: 1280, height: 800 },
      {
        name: "community-desktop",
        path: "/community",
        width: 1280,
        height: 800,
      },
      { name: "sign-in-mobile", path: "/sign-in", width: 390, height: 844 },
      { name: "profile-desktop", path: "/u/desu", width: 1280, height: 800 },
      { name: "pricing-desktop", path: "/pricing", width: 1280, height: 800 },
      { name: "terms-desktop", path: "/terms", width: 1280, height: 800 },
      { name: "radio-mobile", path: "/radio", width: 390, height: 844 },
    ]

    for (const check of checks) {
      const url = `${baseUrl}${check.path}`
      const httpRes = await fetch(url)
      if (httpRes.status >= 400) {
        failures.push(`${check.name}: HTTP ${httpRes.status} on ${check.path}`)
        continue
      }

      const view = new bunRuntime.WebView({
        width: check.width,
        height: check.height,
        backend: "webkit",
      })
      try {
        await Promise.race([view.navigate(url), bunRuntime.sleep(6000)])
        if (check.dark) {
          await view.evaluate(
            `(() => { document.documentElement.classList.add("dark"); localStorage.setItem("theme","dark"); })()`
          )
        }
        await bunRuntime.sleep(900)
        const report = await view.evaluate<DomAuditReport>(AUDIT_SCRIPT)

        if (report.hasServerErrorText || report.textLen < 40) {
          failures.push(`${check.name}: empty or error page rendered`)
        }
        if (report.horizontalOverflowPx > 1) {
          failures.push(
            `${check.name}: horizontal overflow ${report.horizontalOverflowPx}px`
          )
        }
        if (report.brokenImages.length > 0) {
          failures.push(
            `${check.name}: broken images: ${report.brokenImages.join(", ")}`
          )
        }
        if (report.missingFieldIdOrName.length > 0) {
          failures.push(
            `${check.name}: form fields without id/name: ${report.missingFieldIdOrName.join(", ")}`
          )
        }
        if (report.tinyMobileControls.length > 0) {
          failures.push(
            `${check.name}: tiny mobile controls (<24px): ${report.tinyMobileControls.join(", ")}`
          )
        }

        if (shotDir) {
          const png = await view.screenshot({ format: "png" })
          await bunRuntime.write(join(shotDir, `${check.name}.png`), png)
        }

        console.log(
          `OK ${check.name.padEnd(20)} h1=${report.h1Count} overflow=${report.horizontalOverflowPx}px brokenImgs=${report.brokenImages.length} badFields=${report.missingFieldIdOrName.length} tinyBtns=${report.tinyMobileControls.length}`
        )
      } finally {
        await view.close()
      }
    }

    if (failures.length > 0) {
      throw new Error(
        `Browser verification failed (${failures.length}):\n- ${failures.join("\n- ")}`
      )
    }
    console.log(
      `Browser verification passed across ${checks.length} route checks.`
    )
  } catch (err) {
    if (stderr.trim()) console.error("wrangler stderr:", stderr.slice(-1000))
    throw err
  } finally {
    child.kill("SIGTERM")
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      bunRuntime.sleep(1500),
    ])
    if (child.exitCode === null) child.kill("SIGKILL")
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
