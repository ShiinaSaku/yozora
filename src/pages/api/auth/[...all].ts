import type { APIRoute } from "astro"
import { auth } from "@/lib/auth"
import { withAuthEmailTasks } from "@/lib/server/auth-email-tasks"

export const prerender = false

export const ALL: APIRoute = async (ctx) => {
  const headers = new Headers(ctx.request.headers)
  headers.delete("cf-connecting-ip")
  headers.delete("x-forwarded-for")
  if (ctx.clientAddress) headers.set("x-forwarded-for", ctx.clientAddress)
  const request = new Request(ctx.request, { headers })
  const cfContext = (
    ctx.locals as { cfContext?: { waitUntil(task: Promise<unknown>): void } }
  ).cfContext
  return withAuthEmailTasks(cfContext?.waitUntil.bind(cfContext), () =>
    auth.handler(request)
  )
}
