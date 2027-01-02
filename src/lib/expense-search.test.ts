import { describe, expect, it } from "vitest"
import { calculateConfirmedExpense } from "@/lib/budget-calculations"
import { hasSearchConditions, monthRange, NO_GAME, resolveExpensePlatform, searchExpenses, sumExpenses, type SearchableExpense } from "@/lib/expense-search"

const expense = (overrides: Partial<SearchableExpense> & { id: string }) => ({
  title: "월정액",
  category: "게임",
  game_id: "g1",
  payment_method: "WALLET",
  status: "CONFIRMED" as const,
  target_date: "2026-10-10",
  end_date: null,
  final_amount: 1000,
  ...overrides,
})
const ids = (rows: Array<{ id: string }>) => rows.map((row) => row.id)

describe("searchExpenses (R182)", () => {
  it("matches part of the title and ignores spacing, case and full-width letters", () => {
    const rows = [
      expense({ id: "a", title: "원신 공월의 축복" }),
      expense({ id: "b", title: "ＰＳＮ Gift Card" }),
      expense({ id: "c", title: "점심" }),
    ]
    expect(ids(searchExpenses(rows, { query: "공월의축복" }))).toEqual(["a"])
    expect(ids(searchExpenses(rows, { query: " psn gift " }))).toEqual(["b"])
    expect(ids(searchExpenses(rows, { query: "없는 항목" }))).toEqual([])
  })

  it("requires every given condition and finds expenses without a game", () => {
    const rows = [
      expense({ id: "a", payment_method: "GOOGLE_PLAY" }),
      expense({ id: "b" }),
      expense({ id: "c", game_id: "g2", payment_method: "GOOGLE_PLAY" }),
      expense({ id: "d", game_id: null, category: "식비" }),
    ]
    expect(ids(searchExpenses(rows, { gameId: "g1", paymentMethod: "GOOGLE_PLAY" }))).toEqual(["a"])
    expect(ids(searchExpenses(rows, { gameId: NO_GAME }))).toEqual(["d"])
    expect(ids(searchExpenses(rows, { category: "식비", gameId: "g1" }))).toEqual([])
  })

  it("uses the end date for planned rows, the payment date otherwise, with inclusive bounds and newest first", () => {
    const rows = [
      expense({ id: "first", target_date: "2026-10-01" }),
      expense({ id: "last", target_date: "2026-10-31" }),
      expense({ id: "before", target_date: "2026-09-30" }),
      expense({ id: "after", target_date: "2026-11-01" }),
      expense({ id: "planned-in", status: "PLANNED", target_date: "2026-09-20", end_date: "2026-10-15" }),
      expense({ id: "planned-out", status: "PLANNED", target_date: "2026-10-20", end_date: "2026-11-05" }),
      // 기간형 예정을 결제하면 end_date가 남아도 결제일이 기준임.
      expense({ id: "paid", target_date: "2026-10-05", end_date: "2026-11-05" }),
    ]
    expect(ids(searchExpenses(rows, monthRange("2026-10")))).toEqual(["last", "planned-in", "paid", "first"])
    expect(ids(searchExpenses(rows, { from: "2026-11-01" }))).toEqual(["planned-out", "after"])
    expect(ids(searchExpenses(rows, { to: "2026-09-30" }))).toEqual(["before"])
  })

  it("filters by paymentPlatform using point_platform and legacy payment_method fallback", () => {
    const rows = [
      expense({ id: "gp-new", payment_method: "WALLET", point_platform: "GOOGLE_PLAY" }),
      expense({ id: "gp-naver", payment_method: "NAVER_PAY", point_platform: "GOOGLE_PLAY" }),
      expense({ id: "gs-legacy", payment_method: "GALAXY_STORE", point_platform: null }),
      expense({ id: "other-explicit", payment_method: "WALLET", point_platform: "OTHER" }),
      expense({ id: "other-unset", payment_method: "NAVER_PAY", point_platform: null }),
    ]
    expect(ids(searchExpenses(rows, { paymentPlatform: "GOOGLE_PLAY" }))).toEqual(["gp-new", "gp-naver"])
    expect(ids(searchExpenses(rows, { paymentPlatform: "GALAXY_STORE" }))).toEqual(["gs-legacy"])
    expect(ids(searchExpenses(rows, { paymentPlatform: "OTHER" }))).toEqual(["other-explicit", "other-unset"])
    expect(resolveExpensePlatform(rows[0])).toBe("GOOGLE_PLAY")
    expect(resolveExpensePlatform(rows[2])).toBe("GALAXY_STORE")
    expect(resolveExpensePlatform(rows[4])).toBe("OTHER")
  })

  it("does not change the source order", () => {
    const rows = [expense({ id: "old", target_date: "2026-01-01" }), expense({ id: "new", target_date: "2026-02-01" })]
    expect(ids(searchExpenses(rows, {}))).toEqual(["new", "old"])
    expect(ids(searchExpenses(rows, {}, "asc"))).toEqual(["old", "new"])
    expect(ids(rows)).toEqual(["old", "new"])
  })
})

describe("hasSearchConditions (R182)", () => {
  it("treats blank fields as no condition", () => {
    expect(hasSearchConditions({})).toBe(false)
    expect(hasSearchConditions({ query: "  ", gameId: "", from: "", to: "" })).toBe(false)
    expect(hasSearchConditions({ query: "a" })).toBe(true)
    expect(hasSearchConditions({ to: "2026-10-31" })).toBe(true)
  })
})

describe("sumExpenses (R182)", () => {
  const rows = [
    expense({ id: "a", final_amount: 12000 }),
    expense({ id: "b", final_amount: 0 }),
    expense({ id: "c", status: "PLANNED", final_amount: 5000, end_date: "2026-10-20" }),
    expense({ id: "d", status: "CANCELLED", final_amount: 99000 }),
    expense({ id: "e", final_amount: 700, target_date: "2026-09-30" }),
  ]

  it("keeps confirmed and planned apart and never adds cancelled amounts", () => {
    expect(sumExpenses(rows)).toEqual({
      confirmedCount: 3,
      confirmedAmount: 12700,
      plannedCount: 1,
      plannedAmount: 5000,
      cancelledCount: 1,
    })
    expect(sumExpenses([])).toEqual({ confirmedCount: 0, confirmedAmount: 0, plannedCount: 0, plannedAmount: 0, cancelledCount: 0 })
  })

  it("agrees with the budget card for a month", () => {
    const month = searchExpenses(rows, monthRange("2026-10"))
    expect(sumExpenses(month).confirmedAmount).toBe(calculateConfirmedExpense(rows, { year: 2026, month: 10 }))
  })
})
