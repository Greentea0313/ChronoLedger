// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { schemaHash, snapshotSql } from "./build-schema-check.mjs"

const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n")

// Files marked in sql/README.md as applied up to the day the history table was added (R169) stay unchanged.
const appliedBeforeLog = new Set(
  Array.from(read("sql/README.md").matchAll(/^\| `(MIGRATION_\w+)\.sql` \| ✅ 운영 적용 (\d{4}-\d{2}-\d{2})/gm))
    .filter(([, name, date]) => date <= "2027-01-02" && name !== "MIGRATION_R169_SCHEMA_MIGRATION_LOG")
    .map(([, name]) => name),
)

describe("sql/migrations history rows (R169)", () => {
  const names = readdirSync("sql/migrations")
    .filter((file) => file.endsWith(".sql"))
    .map((file) => file.replace(/\.sql$/, ""))

  it.each(names.filter((name) => !appliedBeforeLog.has(name)))("%s records its own run right before COMMIT", (name) => {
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
