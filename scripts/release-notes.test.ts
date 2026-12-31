import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  compareVersions,
  formatPreview,
  isNoteMissing,
  pickNotableCommits,
  releaseBody,
  serializeNotes,
  splitUnreleased,
  stampNotes,
  suggestVersion,
} from "./release-notes-core.mjs"

const registry = { shipped: { status: "alpha" }, testing: { status: "beta" } }
const fixed = { kind: "fixed", title: "수정" }
const added = { kind: "new", title: "기능", body: "설명" }
const beta = { kind: "new", title: "베타 기능", feature: "testing" }
const notes = {
  unreleased: [fixed, { ...added, feature: "shipped" }, beta],
  releases: [{ version: "0.7.10", date: "2026-12-22", items: [fixed] }],
}
const now = new Date("2026-12-31T15:30:00.000Z") // 2027-01-01 00:30 KST

describe("splitUnreleased", () => {
  it("holds back items whose feature stays in beta", () => {
    const { outgoing, held } = splitUnreleased(notes, registry)
    expect(outgoing.map((item: { title: string }) => item.title)).toEqual(["수정", "기능"])
    expect(held).toEqual([beta])
  })

  it("ships items of a feature that graduates in this release", () => {
    expect(splitUnreleased(notes, registry, ["testing"]).held).toEqual([])
  })

  it("rejects an unknown graduating feature", () => {
    expect(() => splitUnreleased(notes, registry, ["typo"])).toThrow("Unknown beta feature 'typo'")
  })
})

describe("suggestVersion (R177 §3)", () => {
  const suggest = (current: string, kinds: string[], currentTagged = true) =>
    suggestVersion({ current, currentTagged, outgoing: kinds.map((kind) => ({ kind, title: "제목" })) })

  it.each(["new", "changed", "notice"])("raises the middle number once for %s", (kind) => {
    expect(suggest("0.7.13", ["fixed", kind, kind])).toBe("0.8.0")
  })

  it("raises the last number for fixes only or no notes", () => {
    expect(suggest("0.7.13", ["fixed"])).toBe("0.7.14")
    expect(suggest("0.7.13", [])).toBe("0.7.14")
  })

  it("goes from 0.9 to 0.10", () => {
    expect(suggest("0.9.3", ["new"])).toBe("0.10.0")
  })

  it("keeps an untagged version only when nothing new ships", () => {
    expect(suggest("0.8.0", [], false)).toBe("0.8.0")
    expect(suggest("0.8.0", ["fixed"], false)).toBe("0.8.1")
  })
})

describe("stampNotes", () => {
  const stamp = (source: typeof notes, version: string) =>
    stampNotes(source, { version, now, ...splitUnreleased(source, registry) })

  it("moves outgoing items to a new release with the KST date and no feature field", () => {
    const stamped = stamp(notes, "0.8.0")
    expect(stamped.unreleased).toEqual([beta])
    expect(stamped.releases).toHaveLength(2)
    expect(stamped.releases[0]).toEqual({
      version: "0.8.0",
      date: "2027-01-01",
      releasedAt: "2026-12-31T15:30:00.000Z",
      items: [fixed, added],
    })
    expect(stamped.releases[0].items[1]).not.toHaveProperty("feature")
  })

  it("changes nothing when it runs again or nothing ships", () => {
    const stamped = JSON.parse(serializeNotes(stamp(notes, "0.8.0")))
    expect(stamp(stamped, "0.8.0")).toBeNull()
    expect(stamp({ ...notes, unreleased: [beta] }, "0.7.14")).toBeNull()
  })

  it("refuses to add items to a version that is already recorded, or below it", () => {
    expect(() => stamp(notes, "0.7.10")).toThrow("must be higher than 0.7.10")
    expect(() => stamp(notes, "0.7.9")).toThrow("must be higher than 0.7.10")
  })
})

describe("serializeNotes", () => {
  it("round-trips the real file and writes one note per line", () => {
    const real = JSON.parse(readFileSync(join(__dirname, "../src/lib/release-notes.json"), "utf8"))
    const text = serializeNotes(real)
    expect(JSON.parse(text)).toEqual(real)
    expect(serializeNotes(notes)).toContain('\n    { "kind": "new", "title": "베타 기능", "feature": "testing" }\n')
  })

  it("keeps braces and quotes inside a note", () => {
    const tricky = { unreleased: [{ kind: "new", title: '{ "a" }', body: "줄\n  }" }], releases: [] }
    expect(JSON.parse(serializeNotes(tricky))).toEqual(tricky)
  })
})

describe("releaseBody", () => {
  it("groups notes by kind above the fixed line", () => {
    const body = releaseBody({ unreleased: [], releases: [{ version: "0.8.0", items: [fixed, added] }] }, "0.8.0")
    expect(body).toBe(
      "### 새 기능\n\n- **기능**: 설명\n\n### 개선·수정\n\n- **수정**\n\n" +
        "Windows 데스크톱 앱 v0.8.0. 설치된 앱은 다음 실행 때 업데이트 배너로 이 버전을 안내함.",
    )
  })

  it("uses only the fixed line for a release without notes", () => {
    expect(releaseBody(notes, "0.7.12")).toMatch(/^Windows 데스크톱 앱 v0\.7\.12\./)
  })
})

describe("missing note warning", () => {
  const commits = pickNotableCommits(["feat(admin): add x", "fix: y", "docs: z", "feature work", "feat!: w"])
  const check = (extra = {}) =>
    isNoteMissing({ outgoing: [], commits, notes, current: "0.7.13", currentTagged: true, ...extra })

  it("keeps only feat and fix commits", () => {
    expect(commits).toEqual(["feat(admin): add x", "fix: y", "feat!: w"])
  })

  it("warns for feat commits without an outgoing note", () => {
    expect(check()).toBe(true)
    expect(check({ outgoing: [fixed] })).toBe(false)
    expect(check({ commits: ["fix: y"] })).toBe(false)
  })

  it("does not warn when retrying a release whose notes are already stamped", () => {
    expect(check({ current: "0.7.10", currentTagged: false })).toBe(false)
  })
})

it("formatPreview lists outgoing, held and commits", () => {
  const text = formatPreview({ ...splitUnreleased(notes, registry), commits: ["feat: a"], lastTag: "desktop-v0.7.13" })
  expect(text).toContain("이번 배포에 나갈 새 소식 (2건)")
  expect(text).toContain("[새 기능] 베타 기능 (testing)")
  expect(text).toContain("desktop-v0.7.13 이후 feat·fix 커밋 (1건)")
})

it("compareVersions compares numerically", () => {
  expect(compareVersions("0.7.10", "0.7.9")).toBe(1)
  expect(compareVersions("0.8.0", "0.8.0")).toBe(0)
  expect(() => compareVersions("0.8", "0.8.0")).toThrow("Invalid version")
})
