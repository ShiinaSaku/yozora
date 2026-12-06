import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"

// A valid snapshot chain alone does not guarantee deployable SQL exists.
const folders = readdirSync("drizzle", { withFileTypes: true }).filter((item) =>
  item.isDirectory()
)
if (!folders.length) throw new Error("No migrations in drizzle/")
for (const { name } of folders) {
  for (const file of ["migration.sql", "snapshot.json"]) {
    const path = `drizzle/${name}/${file}`
    if (!readFileSync(path, "utf8").trim()) throw new Error(`Empty ${path}`)
  }
}

for (const [args, expected] of [
  [["check"], "ok"],
  [["generate", "--explain"], "no_changes"],
] as const) {
  const output = execFileSync(
    "node_modules/.bin/drizzle-kit",
    [...args, "--output", "json"],
    { encoding: "utf8" }
  )
  const result = JSON.parse(output)
  if (result.status !== expected || result.warnings?.length) {
    throw new Error(`drizzle-kit ${args.join(" ")}: ${output.trim()}`)
  }
}
console.log("Migration files and schema agree.")
