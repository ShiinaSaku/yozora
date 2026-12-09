import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import type { APIContext } from "astro"
import { getJournalThemes, MAX_JOURNAL_NOTE } from "@/lib/journal"
import { GET, POST } from "@/pages/api/journal/[anilistId]"

const fixture = (
  path = "",
  init?: RequestInit,
  userId?: string,
  anilistId = "42"
) => {
  const request = new Request(
    `https://yozora.test/api/journal/${anilistId}${path}`,
    init
  )
  return {
    request,
    url: new URL(request.url),
    locals: {
      user: null,
      session: null,
      auth: async () => ({
        isAuthenticated: Boolean(userId),
        userId: userId ?? null,
        sessionId: null,
      }),
    },
    params: { anilistId },
  } as unknown as APIContext
}

function post(body: unknown) {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }
}

function privateResponse(response: Response, status: number) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get("cache-control"), "private, no-store")
}

describe("episode journal", () => {
  test("anonymous users cannot read the summary, reveal notes, or make writes", async () => {
    privateResponse(await GET(fixture()), 401)
    privateResponse(await GET(fixture("?episode=1")), 401)
    privateResponse(
      await POST(fixture("", post({ kind: "rewatch", episode: 1 }))),
      401
    )
  })

  for (const id of ["12x", "1e2", "2147483648", "0"]) {
    test(`rejects malformed AniList ID ${id}`, async () => {
      privateResponse(await GET(fixture("", undefined, "owner", id)), 400)
    })
  }

  for (const query of [
    "?episode=0",
    "?episode=10001",
    "?episode=1.5",
    "?page=-1",
  ]) {
    test(`rejects malformed query ${query}`, async () => {
      privateResponse(await GET(fixture(query, undefined, "owner")), 400)
    })
  }

  test("rejects forged owner IDs, bad episodes, malformed JSON, and unreasonable notes", async () => {
    for (const input of [
      { kind: "rewatch", episode: 1, userId: "another-user" },
      { kind: "favorite", episode: 10001, favorite: true },
      { kind: "note", episode: 1, note: "x".repeat(MAX_JOURNAL_NOTE + 1) },
      { kind: "removeRewatch", id: "abc" },
    ]) {
      privateResponse(await POST(fixture("", post(input), "owner")), 400)
    }
    const malformed = { ...post({}), body: "{" }
    privateResponse(await POST(fixture("", malformed, "owner")), 400)
    privateResponse(
      await POST(fixture("", { method: "POST", body: "{}" }, "owner")),
      415
    )
  })

  test("bookmark choices omit insert songs, titles and other spoiler metadata", () => {
    const themes = [
      { id: 1, type: "OP", sequence: 2, title: "spoiler" },
      { id: 2, type: "ED", sequence: null, title: "spoiler" },
      { id: 3, type: "IN", sequence: null, title: "spoiler" },
    ] as const
    assert.deepEqual(getJournalThemes([...themes]), [
      { id: 1, label: "OP2" },
      { id: 2, label: "ED" },
    ])
  })
})
