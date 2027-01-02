import { describe, expect, it } from "vitest"
import { buildAnnualReport, getAnnualReportYears, type AnnualReportExpense, type AnnualReportPickup } from "./annual-report"

const TODAY = "2027-01-02"

const expense = (overrides: Partial<AnnualReportExpense>): AnnualReportExpense => ({
  title: "지출",
  category: "게임",
  status: "CONFIRMED",
  target_date: "2026-11-10",
  end_date: null,
  final_amount: 1_000,
  payment_method: "WALLET",
  game_id: "g1",
  pickup_schedule_id: null,
  games: { name: "원신" },
  ...overrides,
})

const pickup = (id: string, title = id): AnnualReportPickup => ({ id, title, start_date: "2026-11-01", end_date: "2026-11-20" })

const report = (expenses: AnnualReportExpense[], year = "2026", pickups: AnnualReportPickup[] = []) =>
  buildAnnualReport(expenses, pickups, year, TODAY)

describe("buildAnnualReport (R183)", () => {
  it("counts confirmed payments in the year of the payment date, whatever the period end is", () => {
    const rows = [
      expense({ target_date: "2026-12-31", final_amount: 100 }),
      expense({ target_date: "2026-12-28", end_date: "2027-01-10", final_amount: 20 }),
      expense({ target_date: "2027-01-01", final_amount: 3 }),
    ]
    expect(report(rows)).toMatchObject({ totalAmount: 120, totalCount: 2 })
    expect(report(rows, "2027")).toMatchObject({ totalAmount: 3, totalCount: 1 })
  })

  it("puts a cancelled plan in the year of its due date and never counts a refund", () => {
    const rows = [
      expense({ status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL", target_date: "2026-12-28", end_date: "2027-01-10", final_amount: 50_000 }),
      expense({ status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL", target_date: "2026-12-05", final_amount: 7_000 }),
      expense({ status: "CANCELLED", cancellation_kind: "PAYMENT_REFUND", target_date: "2026-12-20", final_amount: 30_000 }),
    ]
    expect(report(rows)).toMatchObject({ totalAmount: 0, totalCount: 0, cancelledPlans: { amount: 7_000, count: 1 } })
    expect(report(rows, "2027").cancelledPlans).toEqual({ amount: 50_000, count: 1 })
  })

  it("only reports the number of past-due plans and ignores plans that are not due yet", () => {
    const rows = [
      expense({ status: "PLANNED", target_date: "2026-12-01", end_date: "2026-12-20" }),
      expense({ status: "PLANNED", target_date: "2026-12-28", end_date: "2027-01-10" }),
      expense({ status: "PLANNED", target_date: "2027-01-01" }),
    ]
    expect(report(rows)).toMatchObject({ totalAmount: 0, overduePlannedCount: 1 })
    expect(report(rows, "2027")).toMatchObject({ totalAmount: 0, overduePlannedCount: 1 })
  })

  it("leaves other categories out, even when a game is linked", () => {
    const food = { category: "식비", final_amount: 9_000 }
    const rows = [
      expense(food),
      expense({ ...food, status: "PLANNED" }),
      expense({ ...food, status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL" }),
    ]
    expect(report(rows)).toMatchObject({ totalCount: 0, cancelledPlans: { count: 0 }, overduePlannedCount: 0 })
  })

  it("leaves months before the first record blank and shows later months without spending as 0", () => {
    const { months } = report([expense({ target_date: "2026-10-03", final_amount: 500 }), expense({ target_date: "2026-12-03", final_amount: 700 })])
    expect(months.map((month) => month.amount)).toEqual([null, null, null, null, null, null, null, null, null, 500, 0, 700])
    expect(months.some((month) => month.inProgress)).toBe(false)
  })

  it("draws the current month as in progress and leaves coming months blank", () => {
    const rows = [expense({ target_date: "2026-12-03" }), expense({ target_date: "2027-02-03", final_amount: 200 })]
    const { months } = buildAnnualReport(rows, [], "2027", "2027-03-15")
    expect(months.map((month) => month.amount)).toEqual([0, 200, 0, ...Array(9).fill(null)])
    expect(months.map((month) => month.closedAmount).slice(0, 4)).toEqual([0, 200, null, null])
    expect(months.map((month) => month.openAmount).slice(0, 4)).toEqual([null, 200, 0, null])
    expect(months.filter((month) => month.inProgress).map((month) => month.month)).toEqual([3])
  })

  it("ranks five games by amount, then name, and keeps unlinked payments out of the ranking", () => {
    const game = (id: string, name: string, amount: number) => expense({ game_id: id, games: { name }, final_amount: amount })
    const { games } = report([
      game("a", "나", 300),
      game("b", "가", 300),
      game("c", "다", 900),
      game("d", "라", 200),
      game("e", "마", 100),
      game("f", "바", 50),
      game("g", "사", 40),
      game("c", "다", 100),
      expense({ game_id: null, games: null, final_amount: 5_000 }),
    ])
    expect(games.top.map(({ name, amount, count }) => [name, amount, count])).toEqual([
      ["다", 1_000, 2], ["가", 300, 1], ["나", 300, 1], ["라", 200, 1], ["마", 100, 1],
    ])
    expect(games.others).toEqual({ entries: 2, amount: 90, count: 2 })
    expect(games.unlinked).toEqual({ amount: 5_000, count: 1 })
  })

  it("ranks pickups across games and keeps reruns with the same title apart", () => {
    const { pickups } = report(
      [
        expense({ pickup_schedule_id: "p1", final_amount: 100 }),
        expense({ pickup_schedule_id: "p2", game_id: "g2", games: { name: "명조" }, final_amount: 400 }),
        expense({ pickup_schedule_id: "p3", final_amount: 200 }),
        expense({ final_amount: 30 }),
      ],
      "2026",
      [pickup("p1", "푸리나"), pickup("p2", "장리"), pickup("p3", "푸리나")],
    )
    expect(pickups.top.map(({ key, name, gameName, amount }) => [key, name, gameName, amount])).toEqual([
      ["p2", "장리", "명조", 400], ["p3", "푸리나", "원신", 200], ["p1", "푸리나", "원신", 100],
    ])
    expect(pickups.unassigned).toEqual({ amount: 30, count: 1 })
  })

  it("does not call a linked payment unassigned when the pickup schedules are missing", () => {
    const { pickups } = report([expense({ pickup_schedule_id: "p1", final_amount: 100 }), expense({ final_amount: 30 })])
    expect(pickups).toMatchObject({ top: [], unresolved: { amount: 100, count: 1 }, unassigned: { amount: 30, count: 1 } })
  })

  it("adds up to the same total by month, by game and by pickup", () => {
    const rows = Array.from({ length: 60 }, (_, index) =>
      expense({
        target_date: `2026-${String((index % 12) + 1).padStart(2, "0")}-15`,
        final_amount: 1_000 + index * 37,
        game_id: index % 9 === 0 ? null : `g${index % 9}`,
        games: index % 9 === 0 ? null : { name: `게임 ${index % 9}` },
        pickup_schedule_id: index % 9 === 0 || index % 4 === 0 ? null : `p${index % 8}`,
      }),
    )
    const { totalAmount, totalCount, months, games, pickups } = report(rows, "2026", ["p1", "p2", "p3", "p5", "p6"].map((id) => pickup(id)))
    const sum = (groups: Array<{ amount: number; count: number }>) =>
      groups.reduce((acc, group) => ({ amount: acc.amount + group.amount, count: acc.count + group.count }), { amount: 0, count: 0 })
    const total = { amount: totalAmount, count: totalCount }
    expect(pickups.unresolved.count).toBeGreaterThan(0)
    expect(totalCount).toBe(60)
    expect(months.reduce((acc, month) => acc + (month.amount ?? 0), 0)).toBe(totalAmount)
    expect(sum([...games.top, games.others, games.unlinked])).toEqual(total)
    expect(sum([...pickups.top, pickups.others, pickups.unassigned, pickups.unresolved])).toEqual(total)
  })
})

describe("getAnnualReportYears (R183)", () => {
  const rows = [
    expense({ target_date: "2024-05-01" }),
    expense({ target_date: "2026-05-01" }),
    expense({ target_date: "2023-05-01", category: "식비" }),
    expense({ target_date: "2022-05-01", status: "CANCELLED", cancellation_kind: "PAYMENT_REFUND" }),
    expense({ target_date: "2024-12-28", end_date: "2025-01-10", status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL" }),
  ]

  it("lists years with game payments or cancelled plans and the current year, newest first", () => {
    expect(getAnnualReportYears(rows, TODAY).years).toEqual(["2027", "2026", "2025", "2024"])
  })

  it("lists a year that only has a past-due plan, but not one with a plan that is still ahead", () => {
    const plans = [
      expense({ status: "PLANNED", target_date: "2026-12-20" }),
      expense({ status: "PLANNED", target_date: "2028-01-20" }),
    ]
    expect(getAnnualReportYears(plans, TODAY)).toEqual({ years: ["2027", "2026"], defaultYear: "2026" })
  })

  it("opens last year only in January and only when it has records", () => {
    expect(getAnnualReportYears(rows, "2027-01-31").defaultYear).toBe("2026")
    expect(getAnnualReportYears(rows, "2027-02-01").defaultYear).toBe("2027")
    expect(getAnnualReportYears([], "2027-01-02")).toEqual({ years: ["2027"], defaultYear: "2027" })
  })
})
