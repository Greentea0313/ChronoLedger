import { describe, expect, it } from "vitest"
import { calculateMonthBudgetBreakdown } from "./budget-calculations"
import {
  buildPickupExpensePrefill,
  buildPickupForecast,
  type ForecastExpense,
  type WishlistPickup,
} from "./pickup-forecast"

const TODAY = "2026-12-20"

const pickup = (id: string, start: string, end: string): WishlistPickup => ({
  id,
  game_id: "g1",
  game_name: "게임",
  title: id,
  start_date: start,
  end_date: end,
})

const expense = (overrides: Partial<ForecastExpense>): ForecastExpense => ({
  status: "PLANNED",
  target_date: "2026-12-25",
  end_date: null,
  final_amount: 10_000,
  ...overrides,
})

const build = (overrides: Partial<Parameters<typeof buildPickupForecast>[0]> = {}) =>
  buildPickupForecast({
    today: TODAY,
    pickups: [],
    expenses: [],
    templates: [],
    defaultBudget: 100_000,
    monthlyBudgets: {},
    ...overrides,
  })

const monthOf = (forecast: ReturnType<typeof build>, year: number, month: number) => {
  const found = forecast.months.find((item) => item.month.year === year && item.month.month === month)
  if (!found) throw new Error(`no month ${year}-${month}`)
  return found
}

describe("buildPickupForecast (R181)", () => {
  it("always lists this month and the next across the year end, and later months only when something falls there", () => {
    expect(build().months.map((item) => item.month)).toEqual([
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ])
    const forecast = build({
      pickups: [pickup("p1", "2027-03-01", "2027-03-20")],
      expenses: [expense({ target_date: "2027-05-01" }), expense({ status: "CONFIRMED", target_date: "2026-10-01" })],
    })
    expect(forecast.months.map((item) => item.month.month)).toEqual([12, 1, 3, 5])
  })

  it("counts a pickup without expenses as undecided in the month it ends, outside the total", () => {
    const forecast = build({ pickups: [pickup("p1", "2026-12-28", "2027-01-18")] })
    expect(forecast.pickups[0]).toMatchObject({ isUndecided: true, plannedAmount: 0, confirmedAmount: 0 })
    expect(monthOf(forecast, 2026, 12).undecidedCount).toBe(0)
    expect(monthOf(forecast, 2027, 1)).toMatchObject({ undecidedCount: 1, totalExpectedAmount: 0 })
  })

  it("treats cancelled or refunded links as undecided, and a 0 won plan or a payment as decided", () => {
    const forecast = build({
      pickups: ["cancelled", "zero", "paid"].map((id) => pickup(id, "2026-12-10", "2026-12-30")),
      expenses: [
        expense({ pickup_schedule_id: "cancelled", status: "CANCELLED" }),
        expense({ pickup_schedule_id: "zero", final_amount: 0 }),
        expense({ pickup_schedule_id: "paid", status: "CONFIRMED", target_date: "2026-12-15", final_amount: 5_000 }),
      ],
    })
    const undecided = Object.fromEntries(forecast.pickups.map((item) => [item.id, item.isUndecided]))
    expect(undecided).toEqual({ cancelled: true, zero: false, paid: false })
    expect(monthOf(forecast, 2026, 12).undecidedCount).toBe(1)
  })

  it("splits the total into parts that add up, and matches the budget comparison card", () => {
    const expenses = [
      expense({ status: "CONFIRMED", target_date: "2026-12-03", final_amount: 7_000, pickup_schedule_id: "p1" }),
      // Period rows count in the end date's month (FR-021).
      expense({ target_date: "2026-12-25", end_date: "2027-01-15", final_amount: 50_000, pickup_schedule_id: "p1" }),
      expense({ target_date: "2027-01-05", final_amount: 20_000, pickup_schedule_id: "not-favourite" }),
      expense({ target_date: "2027-01-06", final_amount: 3_000 }),
      expense({ target_date: "2027-01-07", final_amount: 9_900, template_id: "t1" }),
    ]
    const templates = [
      { id: "t1", is_active: true, cycle_type: "MONTHLY_DAY", default_price: 9_900 },
      { id: "t2", is_active: true, cycle_type: "MONTHLY_DAY", default_price: 1_100 },
    ]
    const forecast = build({ pickups: [pickup("p1", "2026-12-25", "2027-01-15")], expenses, templates })
    const january = monthOf(forecast, 2027, 1)
    expect(january).toMatchObject({
      confirmedAmount: 0,
      plannedFixedAmount: 11_000,
      pickupPlannedAmount: 50_000,
      otherPlannedAmount: 23_000,
      totalExpectedAmount: 84_000,
      remainingBudget: 16_000,
    })
    expect(january.confirmedAmount + january.plannedFixedAmount + january.pickupPlannedAmount + january.otherPlannedAmount)
      .toBe(january.totalExpectedAmount)
    expect(january).toMatchObject(
      calculateMonthBudgetBreakdown({ month: { year: 2027, month: 1 }, budgetAmount: 100_000, expenses, templates }),
    )
    expect(forecast.pickups[0]).toMatchObject({
      plannedAmount: 50_000,
      plannedMonths: ["2027-01"],
      confirmedAmount: 7_000,
      isUndecided: false,
    })
  })

  it("counts a subscription linked to a wishlist pickup once, as a subscription", () => {
    const forecast = build({
      pickups: [pickup("p1", "2026-12-10", "2026-12-30")],
      expenses: [expense({ pickup_schedule_id: "p1", template_id: "t1", final_amount: 9_900 })],
    })
    expect(monthOf(forecast, 2026, 12)).toMatchObject({
      plannedFixedAmount: 9_900,
      pickupPlannedAmount: 0,
      otherPlannedAmount: 0,
      totalExpectedAmount: 9_900,
    })
  })

  it("uses the monthly budget when set and falls back to the default for a missing or 0 won row", () => {
    const forecast = build({ monthlyBudgets: { "2026-12": 30_000, "2027-1": 0 } })
    expect(monthOf(forecast, 2026, 12).budgetAmount).toBe(30_000)
    expect(monthOf(forecast, 2027, 1).budgetAmount).toBe(100_000)
  })

  it("reports overdue plans from earlier months, which no listed total includes", () => {
    const forecast = build({
      expenses: [
        expense({ target_date: "2026-11-20" }),
        expense({ target_date: "2026-11-20", end_date: "2026-12-21" }),
        expense({ target_date: "2026-12-01" }),
      ],
    })
    expect(forecast.pastOverdueCount).toBe(1)
    expect(monthOf(forecast, 2026, 12).totalExpectedAmount).toBe(20_000)
  })

  it("orders pickups by start date", () => {
    const forecast = build({ pickups: [pickup("late", "2027-01-05", "2027-01-10"), pickup("early", "2026-12-22", "2027-01-20")] })
    expect(forecast.pickups.map((item) => item.id)).toEqual(["early", "late"])
  })
})

describe("buildPickupExpensePrefill (R181 D10)", () => {
  const target = (today: string) => {
    const { target_date, start_date, end_date } = buildPickupExpensePrefill(pickup("p1", "2026-12-25", "2027-01-15"), today)
    return [target_date, start_date, end_date]
  }

  it("starts from the pickup start, then from today while it runs, and collapses to one day on the last day", () => {
    expect(target("2026-12-20")).toEqual(["2026-12-25", "2026-12-25", "2027-01-15"])
    expect(target("2027-01-02")).toEqual(["2027-01-02", "2026-12-25", "2027-01-15"])
    expect(target("2027-01-15")).toEqual(["2027-01-15", "2027-01-15", "2027-01-15"])
  })
})
