import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const SRC_ROOT = path.resolve(process.cwd(), "src")
const UI_PRIMITIVES_DIR = path.join(SRC_ROOT, "components", "ui")

function collectSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath))
      continue
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) continue
    if (/\.(test|spec)\.(ts|tsx)$/.test(entry.name) || entry.name.endsWith(".d.ts")) continue
    if (fullPath.startsWith(UI_PRIMITIVES_DIR + path.sep)) continue
    results.push(fullPath)
  }
  return results
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")
}

describe("custom-ui-audit (R130B-3)", () => {
  it("has zero raw native select, date/time/checkbox/range/visible-file inputs, or alert/confirm outside src/components/ui/", () => {
    const files = collectSourceFiles(SRC_ROOT)
    expect(files.length).toBeGreaterThan(0)

    const violations: string[] = []
    for (const file of files) {
      const code = stripComments(fs.readFileSync(file, "utf8"))
      const rel = path.relative(SRC_ROOT, file)

      if (/<select[\s>]/.test(code)) {
        violations.push(`${rel}: native <select>`)
      }
      if (/<input\b(?:[^=>]|=[^>])*type=["'](?:date|time|checkbox|range)["']/i.test(code)) {
        violations.push(`${rel}: native <input type="date|time|checkbox|range">`)
      }

      const fileInputs = code.match(/<input\b[\s\S]{0,600}?\/>/gi) ?? []
      for (const tag of fileInputs) {
        if (/type=["']file["']/i.test(tag) && !/\bhidden\b|\bsr-only\b/.test(tag)) {
          violations.push(`${rel}: visible native <input type="file">`)
        }
      }

      if (/\b(?:window\.)?(?:alert|confirm)\s*\(/.test(code)) {
        violations.push(`${rel}: native alert() or confirm()`)
      }
    }

    expect(violations).toEqual([])
  })
})
