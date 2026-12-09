import { z } from "zod"
import { MAX_JOURNAL_EPISODE, MAX_JOURNAL_NOTE } from "@/lib/journal"

const positiveId = z.number().int().min(1).max(2_147_483_647)
const episode = z.number().int().min(1).max(MAX_JOURNAL_EPISODE)

export const journalMutation = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("note"),
    episode,
    note: z.string().max(MAX_JOURNAL_NOTE).trim(),
  }),
  z.strictObject({
    kind: z.literal("favorite"),
    episode,
    favorite: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("rewatch"), episode }),
  z.strictObject({ kind: z.literal("removeRewatch"), id: z.uuid() }),
  z.strictObject({
    kind: z.literal("bookmark"),
    themeId: positiveId,
    saved: z.boolean(),
  }),
])

export type JournalMutation = z.infer<typeof journalMutation>
