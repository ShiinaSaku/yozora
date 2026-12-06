import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

const updates = defineCollection({
  loader: glob({ base: "./src/content/updates", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    category: z.enum(["Announcement", "Releases", "Engineering", "Community"]),
    author: z.object({
      name: z.string(),
      role: z.string(),
      handle: z.string().optional(),
      avatar: z.string().optional(),
    }),
    featured: z.boolean().default(false),
    accent: z.string().default("#6d7cff"),
    highlights: z.array(z.string()).default([]),
  }),
})

export const collections = { updates }
