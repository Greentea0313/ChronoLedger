// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { schemaHash, snapshotSql } from "./build-schema-check.mjs"

const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n")

// Files backfilled by R169 ran before the history table existed and stay unchanged. Every other file records itself.
const backfilled = new Set(
  Array.from(
    read("sql/migrations/MIGRATION_R169_SCHEMA_MIGRATION_LOG.sql").matchAll(/^ {4}\(\d+, .+, '(MIGRATION_\w+)'\)/gm),
    ([, name]) => name,
  ),
)

describe("sql/migrations history rows (R169)", () => {
  const names = readdirSync("sql/migrations")
    .filter((file) => file.endsWith(".sql"))
    .map((file) => file.replace(/\.sql$/, ""))

  it.each(names.filter((name) => !backfilled.has(name)))("%s records its own run right before COMMIT", (name) => {
    expect(read(`sql/migrations/${name}.sql`).trimEnd()).toMatch(
      new RegExp(`\\nINSERT INTO public\\.schema_migration_log \\(name\\) VALUES \\('${name}'\\);\\s+COMMIT;$`),
    )
  })
})

describe("sql/checks/CHECK_SCHEMA_DRIFT.sql (R169)", () => {
  it("was rebuilt after the last SCHEMA.sql or snapshot query change", () => {
    const check = read("sql/checks/CHECK_SCHEMA_DRIFT.sql")
    expect(check, "run scripts/ops/build-schema-check.mjs on a fresh SCHEMA.sql install").toContain(
      `-- SCHEMA.sql sha256: ${schemaHash(read("sql/SCHEMA.sql"))}\n`,
    )
    expect(check).toContain(snapshotSql)
  })
})
