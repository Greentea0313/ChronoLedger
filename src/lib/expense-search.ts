import { getBudgetDate, type BudgetExpense } from "@/lib/budget-calculations"

/** R182: pure search and totals over already loaded expenses; a yearly report can pass a year as `from`/`to`. */
export interface SearchableExpense extends BudgetExpense {
  title: string
  category: string
  game_id: string | null
  payment_method: string
  point_platform?: string | null
}

/** `gameId` value that matches expenses without a linked game. */
export const NO_GAME = "NONE"

/** An omitted or empty field is not a condition. All given conditions must match. */
export interface ExpenseSearchConditions {
  query?: string
  gameId?: string
  category?: string
  paymentMethod?: string
  paymentPlatform?: string
  /** Inclusive YYYY-MM-DD bounds on the list/budget date (`getBudgetDate`). */
  from?: string
  to?: string
}

export interface ExpenseTotals {
  confirmedCount: number
  confirmedAmount: number
  plannedCount: number
  plannedAmount: number
  /** Cancelled and refunded rows: counted only, never added to an amount. */
  cancelledCount: number
}

const normalizeText = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, "")

/** Inclusive bounds of a YYYY-MM month. Dates compare as strings, so day 31 covers every month. */
export const monthRange = (monthKey: string) => ({ from: `${monthKey}-01`, to: `${monthKey}-31` })

export function hasSearchConditions(conditions: ExpenseSearchConditions): boolean {
  const { query = "", gameId, category, paymentMethod, paymentPlatform, from, to } = conditions
  return Boolean(normalizeText(query) || gameId || category || paymentMethod || paymentPlatform || from || to)
}

/** Resolves the store/payment platform, falling back to legacy `payment_method` store values when `point_platform` is unset. */
export function resolveExpensePlatform(
  expense: Pick<SearchableExpense, "payment_method" | "point_platform">,
): "GOOGLE_PLAY" | "GALAXY_STORE" | "OTHER" {
  if (expense.point_platform === "GOOGLE_PLAY" || expense.point_platform === "GALAXY_STORE" || expense.point_platform === "OTHER") {
    return expense.point_platform
  }
  if (expense.payment_method === "GOOGLE_PLAY" || expense.payment_method === "GALAXY_STORE") {
    return expense.payment_method
  }
  return "OTHER"
}

/** Matching expenses, newest date first by default (or oldest first when `sortOrder` is `"asc"`). */
export function searchExpenses<T extends SearchableExpense>(
  expenses: readonly T[],
  conditions: ExpenseSearchConditions,
  sortOrder: "asc" | "desc" = "desc",
): T[] {
  const { gameId, category, paymentMethod, paymentPlatform, from, to } = conditions
  const query = normalizeText(conditions.query ?? "")
  return expenses
    .filter((expense) => {
      if (query && !normalizeText(expense.title).includes(query)) return false
      if (gameId && (expense.game_id ?? NO_GAME) !== gameId) return false
      if (category && expense.category !== category) return false
      if (paymentMethod && expense.payment_method !== paymentMethod) return false
      if (paymentPlatform && resolveExpensePlatform(expense) !== paymentPlatform) return false
      const date = getBudgetDate(expense)
      if (from && date < from) return false
      if (to && date > to) return false
      return true
    })
    .sort((a, b) =>
      sortOrder === "asc"
        ? getBudgetDate(a).localeCompare(getBudgetDate(b))
        : getBudgetDate(b).localeCompare(getBudgetDate(a)),
    )
}

/** Paid amounts (`final_amount`) split by status, so planned money is never shown as spent. */
export function sumExpenses(expenses: readonly BudgetExpense[]): ExpenseTotals {
  const totals: ExpenseTotals = { confirmedCount: 0, confirmedAmount: 0, plannedCount: 0, plannedAmount: 0, cancelledCount: 0 }
  expenses.forEach((expense) => {
    if (expense.status === "CONFIRMED") {
      totals.confirmedCount += 1
      totals.confirmedAmount += expense.final_amount
    } else if (expense.status === "PLANNED") {
      totals.plannedCount += 1
      totals.plannedAmount += expense.final_amount
    } else {
      totals.cancelledCount += 1
    }
  })
  return totals
}
