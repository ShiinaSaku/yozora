import { defineConfig } from "drizzle-kit"

export default defineConfig({
  schema: ["./src/lib/db/schema.ts", "./src/lib/db/journal-schema.ts"],
  out: "./drizzle",
  dialect: "postgresql",
  // Left empty when the variable is missing so that tools which only import
  // this file (knip) do not crash; `drizzle-kit` reports the missing URL itself.
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
})
