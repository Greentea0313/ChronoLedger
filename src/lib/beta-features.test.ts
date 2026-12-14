import { describe, expect, it } from "vitest"
import registry from "./beta-features.json"
import { isBetaFeatureGraduated, type BetaFeatureId } from "./beta-features"

describe("beta feature registry (R149 D10)", () => {
  it("keeps every entry in the shape release-desktop.ps1 edits", () => {
    for (const [id, entry] of Object.entries(registry as Record<string, Record<string, unknown>>)) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(["beta", "alpha"]).toContain(entry.status)
      expect(typeof entry.ready).toBe("boolean")
      expect(typeof entry.note).toBe("string")
      if ("sql" in entry) expect(typeof entry.sql).toBe("string")
      // The release script flips status with a regex over a flat object, so no nested values.
      for (const value of Object.values(entry)) expect(typeof value).not.toBe("object")
    }
  })

  it("reports graduation from the registry status", () => {
    for (const [id, entry] of Object.entries(registry)) {
      expect(isBetaFeatureGraduated(id as BetaFeatureId)).toBe(entry.status === "alpha")
    }
  })
})
