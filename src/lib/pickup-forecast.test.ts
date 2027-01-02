import { describe, expect, it } from "vitest"
import { buildPickupSpendBreakdown, type PickupScheduleLike } from "./pickup-expense-utils"
import { buildPickupExpensePrefill, buildPickupSpendReview, type PickupSpendRow, type WishlistPickup } from "./pickup-forecast"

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
  buildPickupSpendReview({ today: TODAY, wishlist: [], schedules: [], expenses: [], ...overrides })

const running = schedule("running", "2026-12-25", "2027-01-20")

describe("buildPickupSpendReview (R184)", () => {
  it("counts only confirmed 게임 spending, leaves refunds out and keeps the plan apart", () => {
    const { games } = build({
      wishlist: [favourite("running", "2026-12-25", "2027-01-20")],
      schedules: [running],
      expenses: [
        expense({ pickup_schedule_id: "running", final_amount: 30_000 }),
        expense({ pickup_schedule_id: "running", final_amount: 10_000, status: "CANCELLED" }),
        expense({ pickup_schedule_id: "running", final_amount: 50_000, status: "PLANNED" }),
      ],
    })
    expect(games).toHaveLength(1)
    expect(games[0].current[0]).toMatchObject({ spentAmount: 30_000, spentCount: 1, plannedAmount: 50_000, isOngoing: true })
  })

  it("shows a favourite without spending, and a running pickup with spending that is not a favourite", () => {
    const { games } = build({
      wishlist: [favourite("upcoming", "2027-01-21", "2027-02-10")],
      schedules: [running, schedule("unspent", "2026-12-25", "2027-01-20")],
      expenses: [expense({ pickup_schedule_id: "running" })],
    })
    expect(games[0].current.map((item) => [item.id, item.isOngoing, item.spentCount])).toEqual([
      ["running", true, 1],
      ["upcoming", false, 0],
    ])
  })

  it("counts a payment made before the pickup started by its link", () => {
    const { games } = build({
      schedules: [running],
      expenses: [expense({ pickup_schedule_id: "running", target_date: "2026-12-24" })],
    })
    expect(games[0].current[0].spentAmount).toBe(10_000)
  })

  it("lists the three latest ended pickups with linked spending, and none without", () => {
    const ended = [1, 2, 3, 4, 5].map((n) => schedule(`past${n}`, `2026-0${n}-01`, `2026-0${n}-20`))
    const { games } = build({
      wishlist: [favourite("running", "2026-12-25", "2027-01-20")],
      schedules: [running, ...ended],
      expenses: ["past1", "past2", "past3", "past5"].map((id) => expense({ pickup_schedule_id: id, target_date: "2026-05-01" })),
    })
    expect(games[0].past.map((item) => item.id)).toEqual(["past5", "past3", "past2"])
  })

  it("keeps a game whose pickup ended within 60 days and drops it on day 61", () => {
    const gamesFor = (endDate: string) =>
      build({
        schedules: [schedule("ended", "2026-10-01", endDate)],
        expenses: [expense({ pickup_schedule_id: "ended", target_date: "2026-10-05" })],
      }).games.length
    expect(gamesFor("2027-01-01")).toBe(1)
    expect(gamesFor("2026-11-03")).toBe(1)
    expect(gamesFor("2026-11-02")).toBe(0)
  })

  describe("unlinked payments", () => {
    const long = schedule("long", "2026-10-01", "2027-01-20")
    const unlinked = (overrides: Partial<PickupSpendRow>, schedules = [long]) =>
      build({ schedules, expenses: [expense(overrides)] }).games[0]?.unlinked ?? []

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
      const { games } = build({
        schedules: [long, running, schedule("later", "2027-01-02", "2027-01-20")],
        expenses: [expense({ id: "old", target_date: "2026-12-20" }), expense({ id: "new", target_date: "2027-01-01" })],
      })
      expect(games[0].unlinked.map((item) => [item.expense.id, item.pickups.map((pickup) => pickup.id)])).toEqual([
        ["new", ["long", "running"]],
        ["old", ["long"]],
      ])
    })
  })

  it("reports links whose pickup is missing, without treating them as unlinked", () => {
    const result = build({ expenses: [expense({ pickup_schedule_id: "gone" }), expense({ pickup_schedule_id: "gone", status: "CANCELLED" })] })
    expect(result).toEqual({ games: [], unknownPickupCount: 1 })
  })

  it("orders games by running pickup end, then upcoming start, then latest activity", () => {
    const { games } = build({
      wishlist: [
        favourite("a", "2027-01-10", "2027-01-30", "ga", "가"),
        favourite("b", "2027-01-05", "2027-01-30", "gb", "나"),
        favourite("c", "2026-12-25", "2027-01-20", "gc", "다"),
        favourite("d", "2026-12-25", "2027-01-10", "gd", "라"),
      ],
      schedules: [
        schedule("e", "2026-11-01", "2026-12-10", { game_id: "ge" }),
        schedule("f", "2026-11-01", "2026-12-30", { game_id: "gf" }),
      ],
      expenses: [
        expense({ game_id: "ge", pickup_schedule_id: "e", games: { name: "마" } }),
        expense({ game_id: "gf", pickup_schedule_id: "f", games: { name: "바" } }),
      ],
    })
    expect(games.map((game) => game.gameName)).toEqual(["라", "다", "나", "가", "바", "마"])
  })

  it("matches the 픽업별 과금 분석 amount for the whole period", () => {
    const expenses = [
      expense({ pickup_schedule_id: "running", final_amount: 30_000 }),
      expense({ pickup_schedule_id: "running", final_amount: 7_000, target_date: "2026-12-26" }),
      expense({ pickup_schedule_id: "running", final_amount: 9_000, category: "기타" }),
    ]
    const bucket = buildPickupSpendBreakdown(expenses, [running], { gameId: "g1" }).pickups[0]
    const item = build({ schedules: [running], expenses }).games[0].current[0]
    expect([item.spentAmount, item.spentCount]).toEqual([bucket.amount, bucket.count])
    expect(item.spentAmount).toBe(37_000)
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
