import { AsyncLocalStorage } from "node:async_hooks"

type WaitUntil = (task: Promise<unknown>) => void
const emailTasks = new AsyncLocalStorage<WaitUntil>()

export function withAuthEmailTasks<T>(
  waitUntil: WaitUntil | undefined,
  run: () => T
): T {
  return waitUntil ? emailTasks.run(waitUntil, run) : run()
}

export async function deliverAuthEmail(send: () => Promise<unknown>) {
  const task = send().catch(() => {
    // Do not expose transport errors, inboxes or provider payloads.
    console.warn("[auth] Transactional email delivery unavailable")
  })
  const waitUntil = emailTasks.getStore()
  if (waitUntil) waitUntil(task)
  else await task
}
