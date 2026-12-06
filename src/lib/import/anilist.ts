/**
 * Extract a clean AniList username from either a handle (`@name`, `name`)
 * or a profile/animelist URL (`https://anilist.co/user/name/animelist`).
 */
export function parseAniListUsername(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ""

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("anilist.co/")) {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    try {
      const url = new URL(withProtocol)
      if (url.hostname === "anilist.co" || url.hostname === "www.anilist.co") {
        const segments = url.pathname.split("/").filter(Boolean)
        if (segments[0]?.toLowerCase() === "user" && segments[1]) {
          return sanitizeHandle(decodeURIComponent(segments[1]))
        }
      }
    } catch {
      return ""
    }
    return ""
  }

  return sanitizeHandle(trimmed)
}

function sanitizeHandle(value: string): string {
  const stripped = value.trim().replace(/^@+/, "")
  if (!stripped || stripped.length > 50 || /[\s/?#]/.test(stripped)) {
    return ""
  }
  return stripped
}
