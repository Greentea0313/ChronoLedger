import { describe, expect, it } from "vitest"
import { composeScheduleAt } from "@/lib/schedule-time"
import {
  buildScheduleTree,
  compareByPeriod,
  getPeriodGroupKey,
  groupByPeriod,
  groupByTitle,
  isMonthlyVersionTitle,
  type TreeSchedule,
  type TreeScheduleType,
} from "./schedule-version-tree"

interface Opts {
  st?: string
  et?: string
  startEst?: boolean
  endEst?: boolean
  rerun?: boolean
  title?: string
}

function s(id: string, type: TreeScheduleType, start: string, end: string, opts: Opts = {}): TreeSchedule {
  return {
    id,
    title: opts.title ?? id,
    schedule_type: type,
    start_date: start,
    end_date: end,
    start_at: composeScheduleAt(start, opts.st),
    end_at: composeScheduleAt(end, opts.et),
    start_at_estimated: opts.startEst ?? null,
    end_at_estimated: opts.endEst ?? null,
    is_rerun: opts.rerun ?? false,
  }
}

// KST 2026-12-21 13:00
const CLOCK = { now: new Date("2026-12-21T04:00:00Z"), today: "2026-12-21" }

function childIdsOf(schedules: TreeSchedule[], versionId: string, clock = CLOCK): string[] {
  const tree = buildScheduleTree(schedules, { clock })
  const node = [...tree.ongoingVersions, ...tree.upcomingVersions].find((n) => n.version.id === versionId)
  return (node?.groups ?? []).flatMap((group) => group.items.map((item) => item.id))
}

const ids = (groups: { items: { id: string }[] }[]) => groups.flatMap((group) => group.items.map((item) => item.id))

describe("buildScheduleTree (R153)", () => {
  it("T1: a pickup that opens and closes inside the version is its child", () => {
    const version = s("v", "VERSION", "2026-12-22", "2027-02-04", { st: "12:00", et: "05:00" })
    const pickup = s("p", "PICKUP", "2026-12-22", "2027-02-02", { st: "12:00", et: "13:00" })
    expect(childIdsOf([version, pickup], "v")).toEqual(["p"])
  })

  it("T2/T3/T4: CONTENTS must fit inside the version to the minute (no tolerance)", () => {
    const version = s("v", "VERSION", "2026-12-01", "2026-12-22", { st: "12:00", et: "05:00" })
    const late = s("late", "CONTENTS", "2026-12-05", "2026-12-22", { st: "05:00", et: "05:01" })
    const early = s("early", "CONTENTS", "2026-12-05", "2026-12-22", { st: "05:00", et: "04:59" })
    const before = s("before", "CONTENTS", "2026-12-01", "2026-12-22", { st: "11:59", et: "05:00" })
    const tree = buildScheduleTree([version, late, early, before], { clock: CLOCK })
    expect(ids(tree.ongoingVersions[0].groups)).toEqual(["early"])
    expect(ids(tree.recurring).sort()).toEqual(["before", "late"])
  })

  it("T5: a date-only CONTENTS end on the version's end date counts as inside (date comparison)", () => {
    const version = s("v", "VERSION", "2026-11-12", "2026-12-22", { st: "12:00", et: "05:00" })
    const content = s("c", "CONTENTS", "2026-11-19", "2026-12-22")
    expect(childIdsOf([version, content], "v")).toEqual(["c"])
  })

  it("T6: a pickup starting exactly when version A ends belongs to version B that starts then", () => {
    const a = s("a", "VERSION", "2026-12-01", "2026-12-22", { st: "05:00", et: "05:00" })
    const b = s("b", "VERSION", "2026-12-22", "2027-01-20", { st: "05:00", et: "05:00" })
    const pickup = s("p", "PICKUP", "2026-12-22", "2027-01-10", { st: "05:00", et: "13:00" })
    expect(childIdsOf([a, b, pickup], "a")).toEqual([])
    expect(childIdsOf([a, b, pickup], "b")).toEqual(["p"])
  })

  it("T7: a date-only pickup on the shared boundary day goes to the later version", () => {
    const a = s("a", "VERSION", "2026-12-01", "2026-12-22")
    const b = s("b", "VERSION", "2026-12-22", "2027-01-20")
    const pickup = s("p", "PICKUP", "2026-12-22", "2027-01-10")
    expect(childIdsOf([a, b, pickup], "a")).toEqual([])
    expect(childIdsOf([a, b, pickup], "b")).toEqual(["p"])
  })

  it("T8: a pickup that runs past the end of its version stays under the version it started in", () => {
    const a = s("a", "VERSION", "2026-12-01", "2026-12-31")
    const b = s("b", "VERSION", "2027-01-01", "2027-01-31")
    const pickup = s("p", "PICKUP", "2026-12-25", "2027-01-05")
    expect(childIdsOf([a, b, pickup], "a")).toEqual(["p"])
  })

  it("T9: a pickup that starts in no version goes to 버전 밖 일정", () => {
    const version = s("v", "VERSION", "2027-02-10", "2027-02-20")
    const tree = buildScheduleTree([version, s("p", "PICKUP", "2026-12-15", "2026-12-25")], { clock: CLOCK })
    expect(ids(tree.outside)).toEqual(["p"])
    expect(tree.recurring).toEqual([])
  })

  it("T21: a broadcast or other inside a version period is not its child but an 이벤트", () => {
    const version = s("v", "VERSION", "2026-12-01", "2026-12-31")
    const items = [s("b", "BROADCAST", "2026-12-25", "2026-12-25"), s("o", "OTHER", "2026-12-26", "2026-12-30")]
    const tree = buildScheduleTree([version, ...items], { clock: CLOCK })
    expect(ids(tree.events).sort()).toEqual(["b", "o"])
    expect(tree.ongoingVersions[0]).toMatchObject({ childCount: 0, groups: [] })
    expect(tree.outside).toEqual([])
  })

  it("T22: a broadcast or other outside every version is an 이벤트 too", () => {
    const version = s("v", "VERSION", "2027-02-10", "2027-02-20")
    const items = [s("b", "BROADCAST", "2027-03-01", "2027-03-01"), s("o", "OTHER", "2027-02-01", "2027-02-02")]
    const tree = buildScheduleTree([version, ...items], { clock: CLOCK })
    expect(ids(tree.events).sort()).toEqual(["b", "o"])
    expect(tree.outside).toEqual([])
  })

  it("T10: a one-day version is never a parent", () => {
    const day = s("anniv", "VERSION", "2026-12-24", "2026-12-24")
    const pickup = s("p", "PICKUP", "2026-12-24", "2026-12-30")
    const tree = buildScheduleTree([day, pickup], { clock: CLOCK })
    expect(tree.upcomingVersions.map((n) => n.version.id)).toEqual(["anniv"])
    expect(tree.upcomingVersions[0].groups).toEqual([])
    expect(ids(tree.outside)).toEqual(["p"])
  })

  it("T11: of overlapping versions, the one that contains the whole period wins", () => {
    const wide = s("wide", "VERSION", "2026-12-01", "2027-01-31")
    const narrow = s("narrow", "VERSION", "2026-12-10", "2027-01-05")
    const pickup = s("p", "PICKUP", "2026-12-25", "2027-01-10")
    expect(childIdsOf([wide, narrow, pickup], "wide")).toEqual(["p"])
    expect(childIdsOf([wide, narrow, pickup], "narrow")).toEqual([])
  })

  it("T11b: otherwise the later-starting, then the shorter version wins", () => {
    const early = s("early", "VERSION", "2026-12-01", "2027-02-28")
    const late = s("late", "VERSION", "2026-12-10", "2027-02-28")
    const pickup = s("p", "PICKUP", "2026-12-25", "2026-12-30")
    expect(childIdsOf([early, late, pickup], "late")).toEqual(["p"])
  })

  it("T12: a running pickup that started in an already ended version has no parent", () => {
    const ended = s("old", "VERSION", "2026-11-01", "2026-11-30")
    const live = s("v", "VERSION", "2026-12-10", "2026-12-31")
    const pickup = s("p", "PICKUP", "2026-11-20", "2026-12-25")
    const tree = buildScheduleTree([ended, live, pickup], { clock: CLOCK })
    expect(ids(tree.outside)).toEqual(["p"])
    expect(tree.past.map((item) => item.id)).toEqual(["old"])
  })

  it("T17: a date-only month version covers a pickup that starts at 19:00 on its last day", () => {
    const nov = s("nov", "VERSION", "2026-11-01", "2026-11-30", { title: "11월" })
    const dec = s("dec", "VERSION", "2026-12-01", "2026-12-31", { title: "12월" })
    const pickup = s("pk", "PICKUP", "2026-11-30", "2026-12-10", { st: "19:00" })
    const clock = { now: new Date("2026-11-15T03:00:00Z"), today: "2026-11-15" }
    expect(childIdsOf([nov, dec, pickup], "nov", clock)).toEqual(["pk"])
    expect(childIdsOf([nov, dec, pickup], "dec", clock)).toEqual([])
  })

  it("T20: an already ended pickup inside a running version appears only in the past record", () => {
    const version = s("v", "VERSION", "2026-12-01", "2026-12-31")
    const ended = s("done", "PICKUP", "2026-12-01", "2026-12-10")
    const tree = buildScheduleTree([version, ended], { clock: CLOCK })
    expect(tree.ongoingVersions[0].childCount).toBe(0)
    expect(tree.past.map((item) => item.id)).toEqual(["done"])
    expect(ids(tree.outside)).toEqual([])
  })

  it("keeps a tree-less layout for a game without any live version", () => {
    const pickup = s("p", "PICKUP", "2026-12-15", "2026-12-25")
    const next = s("n", "CONTENTS", "2026-12-28", "2027-01-05")
    const tree = buildScheduleTree([pickup, next], { clock: CLOCK })
    expect(tree.hasVersions).toBe(false)
    expect(ids(tree.flat.ongoing)).toEqual(["p"])
    expect(ids(tree.flat.upcoming)).toEqual(["n"])
    expect(tree.recurring).toEqual([])
    expect(tree.outside).toEqual([])
  })

  it("places every non-past schedule exactly once", () => {
    const all = [
      s("v1", "VERSION", "2026-12-01", "2026-12-31"),
      s("v2", "VERSION", "2027-01-01", "2027-01-31"),
      s("p1", "PICKUP", "2026-12-10", "2027-01-05"),
      s("c1", "CONTENTS", "2026-12-05", "2026-12-20"),
      s("c2", "CONTENTS", "2026-12-05", "2027-01-20"),
      s("b1", "BROADCAST", "2027-03-01", "2027-03-01"),
      s("old", "PICKUP", "2026-10-01", "2026-10-10"),
    ]
    const tree = buildScheduleTree(all, { clock: CLOCK })
    const placed = [
      ...[...tree.ongoingVersions, ...tree.upcomingVersions].flatMap((n) => [n.version.id, ...ids(n.groups)]),
      ...ids(tree.events),
      ...ids(tree.recurring),
      ...ids(tree.outside),
      ...tree.past.map((item) => item.id),
    ]
    expect(placed.sort()).toEqual(all.map((item) => item.id).sort())
  })

  it("onlyFavorites keeps a non-favourite version as context, counts children and drops unrelated versions", () => {
    const v1 = s("v1", "VERSION", "2026-12-01", "2026-12-31")
    const v2 = s("v2", "VERSION", "2027-01-01", "2027-01-31")
    const v3 = s("v3", "VERSION", "2027-02-01", "2027-02-28")
    const p1 = s("p1", "PICKUP", "2026-12-25", "2026-12-30")
    const p2 = s("p2", "PICKUP", "2026-12-26", "2026-12-30")
    const p3 = s("p3", "PICKUP", "2027-01-10", "2027-01-20")
    const tree = buildScheduleTree([v1, v2, v3, p1, p2, p3], { clock: CLOCK, onlyFavorites: true, favoriteIds: new Set(["p1", "v2"]) })
    const [ongoing] = tree.ongoingVersions
    expect(ongoing.version.id).toBe("v1")
    expect(ongoing).toMatchObject({ childCount: 2, favoriteCount: 1 })
    expect(ids(ongoing.groups)).toEqual(["p1"])
    expect(tree.upcomingVersions.map((n) => [n.version.id, n.groups.length])).toEqual([["v2", 0]])
    expect(tree.outside).toEqual([])
  })
})

describe("same-title merge (R153 §12.4)", () => {
  it("T23: same-titled contents become one row with period lines in start order", () => {
    const items = [
      s("c3", "CONTENTS", "2027-01-20", "2027-02-10", { title: "바닷속 폐허" }),
      s("c1", "CONTENTS", "2026-12-01", "2026-12-20", { title: "바닷속 폐허" }),
      s("x", "CONTENTS", "2026-12-05", "2026-12-25", { title: "역경의 탑" }),
      s("c2", "CONTENTS", "2026-12-25", "2027-01-10", { title: "바닷속 폐허" }),
    ]
    const rows = groupByTitle(items)
    expect(rows.map((row) => [row.title, row.items.map((item) => item.id)])).toEqual([
      ["바닷속 폐허", ["c1", "c2", "c3"]],
      ["역경의 탑", ["x"]],
    ])
  })

  it("T24: titles that differ only by surrounding spaces merge", () => {
    const rows = groupByTitle([s("a", "CONTENTS", "2026-12-01", "2026-12-10", { title: "탑 " }), s("b", "CONTENTS", "2026-12-15", "2026-12-25", { title: "탑" })])
    expect(rows).toHaveLength(1)
    expect(rows[0].items.map((item) => item.id)).toEqual(["a", "b"])
  })

  it("applies to 상시·주기 콘텐츠 in the tree and keeps favourites per schedule", () => {
    const version = s("v", "VERSION", "2026-12-01", "2026-12-31")
    const a = s("a", "CONTENTS", "2026-11-01", "2026-12-10", { title: "폐허" })
    const b = s("b", "CONTENTS", "2026-12-20", "2027-01-10", { title: "폐허" })
    expect(buildScheduleTree([version, a, b], { clock: CLOCK }).recurring).toHaveLength(1)
    const filtered = buildScheduleTree([version, a, b], { clock: CLOCK, onlyFavorites: true, favoriteIds: new Set(["b"]) })
    expect(filtered.recurring.map((row) => row.items.map((item) => item.id))).toEqual([["b"]])
  })
})

describe("period grouping (R153 §3.5)", () => {
  it("T13: a different (예상) flag makes a different group", () => {
    const a = s("a", "PICKUP", "2026-12-22", "2027-01-10", { st: "12:00", et: "13:00" })
    const b = s("b", "PICKUP", "2026-12-22", "2027-01-10", { st: "12:00", et: "13:00", endEst: true })
    expect(getPeriodGroupKey(a)).not.toBe(getPeriodGroupKey(b))
    expect(groupByPeriod([a, b])).toHaveLength(2)
  })

  it("T14: a one-minute end difference makes a different group", () => {
    const a = s("a", "PICKUP", "2026-12-22", "2027-01-10", { et: "13:00" })
    const b = s("b", "PICKUP", "2026-12-22", "2027-01-10", { et: "13:01" })
    expect(groupByPeriod([a, b])).toHaveLength(2)
  })

  it("T15: items inside a group sort by type, non-rerun first, then Korean title", () => {
    const base = ["2026-12-22", "2027-01-10"] as const
    const items = [
      s("x4", "OTHER", ...base, { title: "가" }),
      s("x3", "CONTENTS", ...base, { title: "가" }),
      s("x2", "PICKUP", ...base, { title: "가", rerun: true }),
      s("x1", "PICKUP", ...base, { title: "나" }),
      s("x0", "PICKUP", ...base, { title: "다" }),
    ]
    const [group] = groupByPeriod(items)
    expect(group.items.map((item) => item.id)).toEqual(["x1", "x0", "x2", "x3", "x4"])
  })

  it("T19: the same instant written in different ISO forms lands in one group", () => {
    const a = { ...s("a", "PICKUP", "2026-12-22", "2027-01-10"), start_at: "2026-12-21T04:00:00Z" }
    const b = { ...s("b", "PICKUP", "2026-12-22", "2027-01-10"), start_at: "2026-12-21T04:00:00.000+00:00" }
    expect(groupByPeriod([a, b])).toHaveLength(1)
  })

  it("T18: ordering is the same for every input permutation (date-only counts as 00:00)", () => {
    const early = s("early", "PICKUP", "2026-12-22", "2027-01-10", { st: "05:00" })
    const dateOnly = s("date", "PICKUP", "2026-12-22", "2027-01-10")
    const noon = s("noon", "PICKUP", "2026-12-22", "2027-01-10", { st: "12:00" })
    const perms = [
      [early, dateOnly, noon],
      [early, noon, dateOnly],
      [dateOnly, early, noon],
      [dateOnly, noon, early],
      [noon, early, dateOnly],
      [noon, dateOnly, early],
    ]
    const orders = perms.map((perm) => [...perm].sort(compareByPeriod).map((item) => item.id).join(","))
    expect(new Set(orders)).toEqual(new Set(["date,early,noon"]))
  })
})

describe("isMonthlyVersionTitle (T16)", () => {
  it("accepts n월 with optional year and surrounding spaces only", () => {
    const accepted = ["12월", " 3월 ", "2027년 1월", "27년 1월"]
    const rejected = ["12월 패스", "13월", "패스", "1월호"]
    expect(accepted.map(isMonthlyVersionTitle)).toEqual([true, true, true, true])
    expect(rejected.map(isMonthlyVersionTitle)).toEqual([false, false, false, false])
  })
})
