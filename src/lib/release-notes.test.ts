import { describe, expect, it } from "vitest"
import registry from "./beta-features.json"
import { compareVersions, getNewsState, RELEASE_NOTES, type Release } from "./release-notes"

const KINDS = ["new", "changed", "notice", "fixed"]

/** R177 §4.3. Only the existence of `feature` is checked: graduation flips the status before `stamp` runs. */
function findProblems(data: typeof RELEASE_NOTES): string[] {
  const problems: string[] = []
  const checkItems = (where: string, items: typeof data.unreleased) => {
    items.forEach((item) => {
      const at = `${where} ${item.title}`
      if (!KINDS.includes(item.kind)) problems.push(`${at}: kind`)
      if (item.newScreen !== undefined && (item.newScreen !== true || item.kind !== "new" || where !== "unreleased")) problems.push(`${at}: newScreen`)
      if (!item.title || item.title.length > 40) problems.push(`${at}: title length`)
      if (item.body !== undefined && item.body.length > 120) problems.push(`${at}: body length`)
      if (/\bR\d{1,4}\b/.test(`${item.title} ${item.body ?? ""}`)) problems.push(`${at}: work number`)
      if (item.feature !== undefined && !(item.feature in registry)) problems.push(`${at}: unknown feature`)
    })
  }
  checkItems("unreleased", data.unreleased)
  data.releases.forEach((release, index) => {
    const { version, date, releasedAt, items } = release
    if (!/^\d+\.\d+\.\d+$/.test(version)) problems.push(`${version}: version format`)
    const parsed = new Date(`${date}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) problems.push(`${version}: date`)
    if (releasedAt !== undefined && !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(releasedAt)) problems.push(`${version}: releasedAt`)
    if (index > 0 && compareVersions(data.releases[index - 1].version, version) <= 0) problems.push(`${version}: order`)
    if (items.length === 0) problems.push(`${version}: empty`)
    checkItems(version, items)
  })
  return problems
}

describe("release-notes.json", () => {
  it("passes the format check", () => {
    expect(findProblems(RELEASE_NOTES)).toEqual([])
  })

  it("reports each kind of mistake", () => {
    const item = { kind: "new" as const, title: "제목" }
    const problems = findProblems({
      unreleased: [
        { kind: "other" as never, title: "가".repeat(41), body: "가".repeat(121) },
        { ...item, body: "R153을 반영함", feature: "no-such-feature" },
        { kind: "changed", title: "변경", newScreen: true },
        { ...item, title: "문자열", newScreen: "true" as never },
      ],
      releases: [
        { version: "0.7", date: "2026-13-01", items: [item] },
        { version: "0.7.0", date: "2026-01-01", releasedAt: "어제", items: [] },
        { version: "0.7.0", date: "2026-01-01", items: [item, { ...item, title: "기록", newScreen: true }] },
      ],
    }).join("\n")
    expect(problems).toContain("변경: newScreen")
    expect(problems).toContain("문자열: newScreen")
    expect(problems).toContain("기록: newScreen")
    for (const label of ["kind", "title length", "body length", "work number", "unknown feature", "version format", "date", "releasedAt", "order", "empty"]) {
      expect(problems).toContain(`: ${label}`)
    }
  })

  it("does not treat words such as SSR or QR as work numbers", () => {
    expect(findProblems({ unreleased: [{ kind: "new", title: "SSR1 QR URL" }], releases: [] })).toEqual([])
  })
})

describe("compareVersions", () => {
  it("compares numerically", () => {
    expect(compareVersions("0.7.10", "0.7.9")).toBe(1)
    expect(compareVersions("0.8.0", "0.10.0")).toBe(-1)
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0)
  })
})

describe("getNewsState (R177 §5.1)", () => {
  const releases: Release[] = [
    { version: "0.8.1", date: "2026-03-01", items: [{ kind: "fixed", title: "수정" }] },
    { version: "0.8.0", date: "2026-02-01", releasedAt: "2026-02-01T06:00:00Z", items: [{ kind: "new", title: "기능" }] },
    { version: "0.7.0", date: "2026-01-01", items: [{ kind: "changed", title: "변경" }] },
  ]
  const state = (seen: string | null | undefined, currentVersion = "0.8.1", createdAt: string | undefined = "2025-01-01T00:00:00Z") =>
    getNewsState({ seen, currentVersion, createdAt, releases })

  it("lights the dot for a notable release newer than the stored version", () => {
    expect(state("0.7.0").hasNews).toBe(true)
    expect(state("0.8.0").hasNews).toBe(false) // only a fix since then
    expect(state("0.9.0").hasNews).toBe(false) // rolled back deployment
    expect(state("0.7.0", "0.7.5").hasNews).toBe(false) // newer releases are not in this build
  })

  it("lights the dot for an existing user with nothing stored", () => {
    expect(state(null)).toEqual({ hasNews: true, markSeen: false })
  })

  it("uses releasedAt for a user who joined on the release day, and KST midnight without it", () => {
    expect(state(null, "0.8.1", "2026-02-01T05:00:00Z")).toEqual({ hasNews: true, markSeen: false })
    expect(state(null, "0.8.1", "2026-02-01T07:00:00Z")).toEqual({ hasNews: false, markSeen: true })
    expect(state(null, "0.7.0", "2025-12-31T14:59:00Z").hasNews).toBe(true)
    expect(state(null, "0.7.0", "2025-12-31T15:00:00Z")).toEqual({ hasNews: false, markSeen: true })
  })

  it("stores nothing without a readable storage or a sign-up time", () => {
    expect(state(undefined)).toEqual({ hasNews: false, markSeen: false })
    expect(getNewsState({ seen: null, currentVersion: "0.8.1", createdAt: undefined, releases })).toEqual({
      hasNews: false,
      markSeen: false,
    })
  })
})
