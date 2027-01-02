import { describe, expect, it } from "vitest"
import { buildPickupSpendBreakdown, type PickupScheduleLike } from "./pickup-expense-utils"
import {
  buildPickupExpensePrefill,
  buildPickupSpendChart,
  buildPickupSpendReview,
  getPickupSpendGames,
  type PickupSpendRow,
  type WishlistPickup,
} from "./pickup-forecast"

const TODAY = "2027-01-02"

const schedule = (id: string, start: string, end: string, extra: Partial<PickupScheduleLike> = {}): PickupScheduleLike => ({
  id,
  game_id: "g1",
  title: id,
  start_date: start,
  end_date: end,
  is_official: true,
  ...extra,
})

const favourite = (id: string, start: string, end: string, gameId = "g1", gameName = "원신"): WishlistPickup => ({
  id,
  game_id: gameId,
  game_name: gameName,
  game_icon_url: null,
  title: id,
  start_date: start,
  end_date: end,
})

let nextId = 0
const expense = (overrides: Partial<PickupSpendRow>): PickupSpendRow => ({
  id: `e${nextId++}`,
  title: "지출",
  status: "CONFIRMED",
  category: "게임",
  final_amount: 10_000,
  target_date: "2027-01-01",
  game_id: "g1",
  pickup_schedule_id: null,
  template_id: null,
  games: { name: "원신" },
  ...overrides,
})

const build = (overrides: Partial<Parameters<typeof buildPickupSpendReview>[0]> = {}) =>
  buildPickupSpendReview({ today: TODAY, gameId: "g1", wishlist: [], schedules: [], expenses: [], ...overrides })

const running = schedule("running", "2026-12-25", "2027-01-20")

describe("getPickupSpendGames (R186-01)", () => {
  it("lists games with confirmed 게임 spending or a favourite pickup", () => {
    const games = getPickupSpendGames(
      [favourite("p", "2027-01-10", "2027-01-30", "g2", "스타레일")],
      [
        expense({ games: { name: "원신", default_icon_url: "icon.webp" } }),
        expense({}),
        expense({ game_id: "g3", status: "PLANNED" }),
        expense({ game_id: "g4", category: "기타" }),
        expense({ game_id: null }),
      ],
    )
    expect(games).toEqual([
      { id: "g2", name: "스타레일", iconUrl: null },
      { id: "g1", name: "원신", iconUrl: "icon.webp" },
    ])
  })
})

describe("buildPickupSpendReview (R184)", () => {
  it("counts only confirmed 게임 spending, leaves refunds out and keeps the plan apart", () => {
    const { current } = build({
      wishlist: [favourite("running", "2026-12-25", "2027-01-20")],
      schedules: [running],
      expenses: [
        expense({ pickup_schedule_id: "running", final_amount: 30_000 }),
        expense({ pickup_schedule_id: "running", final_amount: 10_000, status: "CANCELLED" }),
        expense({ pickup_schedule_id: "running", final_amount: 50_000, status: "PLANNED" }),
      ],
    })
    expect(current).toHaveLength(1)
    expect(current[0]).toMatchObject({ spentAmount: 30_000, spentCount: 1, plannedAmount: 50_000, isOngoing: true })
  })

  it("shows a favourite without spending, and a running pickup with spending that is not a favourite", () => {
    const { current } = build({
      wishlist: [favourite("upcoming", "2027-01-21", "2027-02-10"), favourite("other", "2027-01-21", "2027-02-10", "g2")],
      schedules: [running, schedule("unspent", "2026-12-25", "2027-01-20"), schedule("ended", "2026-12-01", "2027-01-01")],
      expenses: [expense({ pickup_schedule_id: "running" }), expense({ pickup_schedule_id: "ended" })],
    })
    expect(current.map((item) => [item.id, item.isOngoing, item.spentCount])).toEqual([
      ["running", true, 1],
      ["upcoming", false, 0],
    ])
  })

  it("counts a payment made before the pickup started by its link", () => {
    const { current } = build({
      schedules: [running],
      expenses: [expense({ pickup_schedule_id: "running", target_date: "2026-12-24" })],
    })
    expect(current[0].spentAmount).toBe(10_000)
  })

  describe("unlinked payments", () => {
    const long = schedule("long", "2026-10-01", "2027-01-20")
    const unlinked = (overrides: Partial<PickupSpendRow>, schedules = [long]) =>
      build({ schedules, expenses: [expense(overrides)] }).unlinked

    it("includes the 60th day and excludes the 61st", () => {
      expect(unlinked({ target_date: "2026-11-03" })).toHaveLength(1)
      expect(unlinked({ target_date: "2026-11-02" })).toHaveLength(0)
      expect(unlinked({ target_date: TODAY })).toHaveLength(1)
    })

    it("excludes payments without a running official pickup, subscription payments, plans and other categories", () => {
      expect(unlinked({}, [schedule("before", "2026-11-01", "2026-12-31")])).toHaveLength(0)
      expect(unlinked({}, [schedule("private", "2026-10-01", "2027-01-20", { is_official: false })])).toHaveLength(0)
      expect(unlinked({ template_id: "t1" })).toHaveLength(0)
      expect(unlinked({ status: "PLANNED" })).toHaveLength(0)
      expect(unlinked({ category: "기타" })).toHaveLength(0)
    })

    it("offers every pickup running on the payment date, newest payment first", () => {
      const { unlinked: items } = build({
        schedules: [long, running, schedule("later", "2027-01-02", "2027-01-20")],
        expenses: [expense({ id: "old", target_date: "2026-12-20" }), expense({ id: "new", target_date: "2027-01-01" })],
      })
      expect(items.map((item) => [item.expense.id, item.pickups.map((pickup) => pickup.id)])).toEqual([
        ["new", ["long", "running"]],
        ["old", ["long"]],
      ])
    })
  })

  it("reports links whose pickup is missing, without treating them as unlinked", () => {
    const result = build({ schedules: [schedule("other", "2026-10-01", "2027-01-20", { game_id: "g2" })], expenses: [expense({ pickup_schedule_id: "gone" }), expense({ pickup_schedule_id: "gone", status: "CANCELLED" })] })
    expect(result).toEqual({ current: [], unlinked: [], unknownPickupCount: 1 })
  })

  it("matches the 픽업별 과금 분석 amount for the whole period", () => {
    const expenses = [
      expense({ pickup_schedule_id: "running", final_amount: 30_000 }),
      expense({ pickup_schedule_id: "running", final_amount: 7_000, target_date: "2026-12-26" }),
      expense({ pickup_schedule_id: "running", final_amount: 9_000, category: "기타" }),
    ]
    const bucket = buildPickupSpendBreakdown(expenses, [running], { gameId: "g1" }).pickups[0]
    const item = build({ schedules: [running], expenses }).current[0]
    expect([item.spentAmount, item.spentCount]).toEqual([bucket.amount, bucket.count])
    expect(item.spentAmount).toBe(37_000)
  })
})

describe("buildPickupSpendChart (R186)", () => {
  const chart = (view: Parameters<typeof buildPickupSpendChart>[0]["view"], overrides: Partial<Parameters<typeof build>[0]>) =>
    buildPickupSpendChart({ today: TODAY, gameId: "g1", wishlist: [], schedules: [], expenses: [], ...overrides, view })
  const paid = (id: string, amount: number, date = "2027-01-01") =>
    expense({ pickup_schedule_id: id, final_amount: amount, target_date: date })

  it("includes payments from the same day three months or one year ago, whenever the pickup started", () => {
    const schedules = [schedule("september", "2026-09-20", "2026-10-10"), schedule("old", "2025-12-20", "2026-01-10")]
    const expenses = [
      paid("september", 1_000, "2026-10-02"),
      paid("september", 20_000, "2026-10-01"),
      paid("old", 300_000, "2026-01-02"),
      paid("old", 4_000_000, "2026-01-01"),
    ]
    const quarter = chart("quarter", { schedules, expenses })
    expect([quarter.from, quarter.total, quarter.count]).toEqual(["2026-10-02", 1_000, 1])
    expect(quarter.bars.map((bar) => [bar.key, bar.startDate])).toEqual([["september", "2026-09-20"]])
    const year = chart("year", { schedules, expenses })
    expect([year.from, year.total, year.count]).toEqual(["2026-01-02", 321_000, 3])
    expect(buildPickupSpendChart({ today: "2026-05-31", gameId: "g1", wishlist: [], schedules, expenses, view: "quarter" }).from).toBe("2026-02-28")
  })

  it("lists every pickup by start date, newest first, and merges the same characters only by amount", () => {
    const schedules = [
      schedule("first", "2026-03-04", "2026-03-20", { pickup_character_ids: ["a"] }),
      schedule("rerun", "2026-12-23", "2027-01-13", { pickup_character_ids: ["a"] }),
      schedule("bc", "2026-05-01", "2026-05-20", { pickup_character_ids: ["b", "c"] }),
      schedule("cb", "2026-08-01", "2026-08-20", { pickup_character_ids: ["c", "b"] }),
      schedule("ab", "2026-06-01", "2026-06-20", { pickup_character_ids: ["a", "b"] }),
      schedule("weapon", "2026-07-01", "2026-07-20"),
      schedule("legacy", "2026-07-02", "2026-07-20", { pickup_character_ids: [] }),
      schedule("unspent", "2026-09-01", "2026-09-20", { pickup_character_ids: ["d"] }),
    ]
    const expenses = [
      paid("first", 50_000, "2026-03-05"),
      paid("rerun", 40_000),
      paid("rerun", 5_000),
      paid("bc", 30_000, "2026-05-02"),
      paid("cb", 30_000, "2026-08-02"),
      paid("ab", 20_000, "2026-06-02"),
      paid("weapon", 7_000, "2026-07-03"),
      paid("legacy", 7_000, "2026-07-04"),
    ]
    const year = chart("year", { schedules, expenses })
    expect(year.bars.map((bar) => bar.key)).toEqual(["rerun", "cb", "legacy", "weapon", "ab", "bc", "first"])

    const amount = chart("amount", { schedules, expenses })
    expect(amount.bars.map((bar) => [bar.title, bar.characterIds, bar.amount, bar.count, bar.pickupCount])).toEqual([
      ["rerun", ["a"], 95_000, 3, 2],
      ["cb", ["c", "b"], 60_000, 2, 2],
      ["ab", ["a", "b"], 20_000, 1, 1],
      // Same amount: the later payment comes first.
      ["legacy", [], 7_000, 1, 1],
      ["weapon", [], 7_000, 1, 1],
    ])
    expect([amount.total, amount.count]).toEqual([year.total, year.count])
  })

  it("leaves plans, refunds, other games and unlinked payments out, and keeps a payment made only with points", () => {
    const result = chart("quarter", {
      schedules: [running, schedule("other", "2026-12-25", "2027-01-20", { game_id: "g2" })],
      expenses: [
        paid("running", 0),
        { ...paid("running", 1_000), status: "PLANNED" },
        { ...paid("running", 1_000), status: "CANCELLED" },
        { ...paid("other", 1_000), game_id: "g2" },
        expense({}),
      ],
    })
    expect(result.bars).toHaveLength(1)
    expect(result).toMatchObject({ total: 0, count: 1, bars: [{ key: "running", amount: 0, count: 1 }] })
  })

  it("adds up this game's unlinked confirmed payments of the period, without links whose pickup is missing (R186-15)", () => {
    const unlinked = (amount: number, overrides: Partial<Parameters<typeof expense>[0]> = {}) =>
      expense({ final_amount: amount, target_date: "2026-10-02", ...overrides })
    const expenses = [
      unlinked(1_000),
      unlinked(20_000, { template_id: "monthly-pass" }),
      unlinked(300_000, { target_date: "2026-10-01" }),
      unlinked(7, { status: "PLANNED" }),
      unlinked(7, { status: "CANCELLED" }),
      unlinked(7, { category: "식비" }),
      unlinked(7, { game_id: "g2" }),
      paid("running", 7),
      paid("deleted", 7),
    ]
    expect(chart("quarter", { schedules: [running], expenses }).general).toEqual({ amount: 21_000, count: 2 })
    expect(chart("amount", { schedules: [running], expenses }).general).toEqual({ amount: 321_000, count: 3 })
  })
})

describe("buildPickupExpensePrefill (R184-14)", () => {
  it("pays today and collapses the period to one day on the last day", () => {
    const pick = (today: string) => {
      const { target_date, start_date, end_date, pickup_schedule_id } = buildPickupExpensePrefill(running, today)
      return [target_date, start_date, end_date, pickup_schedule_id]
    }
    expect(pick("2027-01-02")).toEqual(["2027-01-02", "2026-12-25", "2027-01-20", "running"])
    expect(pick("2027-01-20")).toEqual(["2027-01-20", "2027-01-20", "2027-01-20", "running"])
  })
})
