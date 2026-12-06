import type { APIRoute } from "astro"
import { catalogGuidePaths } from "@/lib/seo/markdown-summary"

export const getStaticPaths = catalogGuidePaths

export const GET: APIRoute<{ markdown: string }> = ({ props }) =>
  new Response(props.markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  })
