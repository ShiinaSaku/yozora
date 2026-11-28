/**
 * Push every sitemap URL to IndexNow (Bing, Yandex, Seznam, Naver).
 *
 * Run after a deploy: `bun run indexnow`. The key file lives at
 * /d60bfbfd9f15fa5d4252ac7c1c801145.txt so the endpoint can verify ownership.
 */
const SITE = "https://yozora.moe"
const KEY = "d60bfbfd9f15fa5d4252ac7c1c801145"
const ENDPOINT = "https://api.indexnow.org/indexnow"

const sitemap = await fetch(`${SITE}/sitemap.xml`, {
  headers: { "user-agent": "Yozora/1.0 (https://yozora.moe)" },
})

if (!sitemap.ok) {
  console.error(`sitemap fetch failed: ${sitemap.status}`)
  process.exit(1)
}

const xml = await sitemap.text()
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])

if (urls.length === 0) {
  console.error("sitemap contained no URLs")
  process.exit(1)
}

const response = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key: KEY,
    keyLocation: `${SITE}/${KEY}.txt`,
    urlList: urls.slice(0, 10_000),
  }),
})

console.log(`submitted ${urls.length} URLs -> ${response.status}`)
if (!response.ok) process.exit(1)

export {}
