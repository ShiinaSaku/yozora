import type { NodeHandler } from "comark"
import { createMarkdownParser } from "comark"
import { renderHtmlFromDocument } from "comark/render/html"
import security from "comark/plugins/security"

/**
 * Server-side Markdown → HTML.
 *
 * Parsing is async in Comark, so this runs in Astro frontmatter (or any server
 * request handler) and the resulting HTML is passed to `MarkdownRenderer`.
 * Rendering on the server keeps article copy in the initial HTML for crawlers
 * instead of waiting for an island to hydrate.
 */

const ALERTS: Record<string, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replace(/'/g, "&#39;")
}

const handlers: Record<string, NodeHandler> = {
  blockquote: async (node, state) => {
    const kind = node[1].as
    if (typeof kind === "string" && kind in ALERTS) {
      const content = await state.flow(node, state)
      return [
        `<div class="markdown-alert markdown-alert-${kind}">`,
        `<p class="markdown-alert-title">${ALERTS[kind]}</p>`,
        `<div class="markdown-alert-content">${content}</div>`,
        "</div>",
      ].join("")
    }
    return `<blockquote>${await state.flow(node, state)}</blockquote>`
  },

  pre: async (node, state) => {
    const language = node[1].language
    const label =
      typeof language === "string" && language.length > 0 ? language : "text"
    const code = await state.flow(node, state)

    return [
      '<div class="markdown-code">',
      '<div class="markdown-code-header">',
      `<span>${escapeHtml(label)}</span>`,
      '<button type="button" class="markdown-copy" data-copy>Copy</button>',
      "</div>",
      code,
      "</div>",
    ].join("")
  },

  a: async (node, state) => {
    const href = node[1].href
    const content = await state.flow(node, state)

    if (typeof href !== "string" || href.length === 0) {
      return `<a>${content}</a>`
    }

    const external = /^https?:\/\//i.test(href)
    const attributes = external
      ? ` href="${escapeAttribute(href)}" target="_blank" rel="noopener noreferrer"`
      : ` href="${escapeAttribute(href)}"`

    return `<a${attributes}>${content}</a>`
  },

  img: async (node, state) => {
    const src = node[1].src
    const alt = node[1].alt
    if (typeof src !== "string" || src.length === 0) {
      return await state.flow(node, state)
    }

    const title = node[1].title
    return [
      `<img src="${escapeAttribute(src)}"`,
      ` alt="${escapeAttribute(typeof alt === "string" ? alt : "")}"`,
      typeof title === "string" ? ` title="${escapeAttribute(title)}"` : "",
      ' loading="lazy" decoding="async">',
    ].join("")
  },

  table: async (node, state) =>
    `<div class="markdown-table">${await state.flow(node, state)}</div>`,
}

const parser = createMarkdownParser({
  plugins: [
    security({
      blockedTags: [
        "script",
        "style",
        "iframe",
        "object",
        "embed",
        "form",
        "input",
        "button",
        "textarea",
        "select",
        "link",
        "meta",
        "base",
        "svg",
      ],
    }),
  ],
})

const cache = new Map<string, string>()
const CACHE_LIMIT = 250

export async function renderMarkdown(markdown: string): Promise<string> {
  if (!markdown) return ""

  const cached = cache.get(markdown)
  if (cached !== undefined) return cached

  const document = await parser(markdown)
  const html = await renderHtmlFromDocument(document, { components: handlers })

  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(markdown, html)

  return html
}
