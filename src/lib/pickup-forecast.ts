import {
  calculateMonthBudgetBreakdown,
  findOverduePlannedExpenses,
  getBudgetDate,
  getNextMonthKey,
  isBudgetCounted,
  type BudgetComparisonExpense,
  type BudgetSubscriptionTemplate,
  type MonthBudgetBreakdown,
  type MonthKey,
} from "@/lib/budget-calculations"

/** A favourite PICKUP schedule that has not ended yet (R181 D4). */
export interface WishlistPickup {
  id: string
  game_id: string
  game_name: string
  title: string
  start_date: string
  end_date: string
}

export interface ForecastExpense extends BudgetComparisonExpense {
  pickup_schedule_id?: string | null
}

export interface ForecastPickup extends WishlistPickup {
  plannedAmount: number
  plannedCount: number
  /** Budget months ("YYYY-MM", ascending) the linked planned expenses count towards. */
  plannedMonths: string[]
  confirmedAmount: number
  confirmedCount: number
  /** No linked planned or confirmed expense yet, so no monthly total includes this pickup (R181 D5). */
  isUndecided: boolean
}

export interface ForecastMonth extends MonthBudgetBreakdown {
  /** Part of plannedVariableAmount linked to a wishlist pickup. */
  pickupPlannedAmount: number
  /** The rest of plannedVariableAmount. */
  otherPlannedAmount: number
  /** Undecided wishlist pickups ending in this month; excluded from the total. */
  undecidedCount: number
}

export interface PickupForecast {
  months: ForecastMonth[]
  pickups: ForecastPickup[]
  /** Overdue planned expenses budgeted before the current month, which no listed month includes. */
  pastOverdueCount: number
}

function toMonthKey(yearMonth: string): MonthKey {
  return { year: Number(yearMonth.slice(0, 4)), month: Number(yearMonth.slice(5, 7)) }
}

/** Monthly budget row when it is above 0, otherwise the default budget. Keys are `${year}-${month}`. */
function resolveBudget({ year, month }: MonthKey, monthlyBudgets: Record<string, number>, defaultBudget: number): number {
  const monthly = monthlyBudgets[`${year}-${month}`] ?? 0
  return monthly > 0 ? monthly : defaultBudget
}

/**
 * R181: wishlist amounts come only from expenses linked by pickup_schedule_id, and each month total is the same
 * calculateMonthBudgetBreakdown the budget comparison card uses, so both screens show one number.
 */
export function buildPickupForecast(params: {
  today: string
  pickups: readonly WishlistPickup[]
  expenses: readonly ForecastExpense[]
  templates: readonly BudgetSubscriptionTemplate[]
  defaultBudget: number
  monthlyBudgets: Record<string, number>
}): PickupForecast {
  const { today, expenses, templates, defaultBudget, monthlyBudgets } = params
  const currentMonth = today.slice(0, 7)
  const linked = new Map<string, ForecastExpense[]>()
  params.pickups.forEach((pickup) => linked.set(pickup.id, []))
  const counted = expenses.filter(isBudgetCounted)
  counted.forEach((expense) => {
    if (expense.pickup_schedule_id) linked.get(expense.pickup_schedule_id)?.push(expense)
  })

  const pickups = params.pickups
    .map((pickup): ForecastPickup => {
      const rows = linked.get(pickup.id) ?? []
      const planned = rows.filter((row) => row.status === "PLANNED")
      const confirmed = rows.filter((row) => row.status === "CONFIRMED")
      return {
        ...pickup,
        plannedAmount: planned.reduce((sum, row) => sum + row.final_amount, 0),
        plannedCount: planned.length,
        plannedMonths: Array.from(new Set(planned.map((row) => getBudgetDate(row).slice(0, 7)))).sort(),
        confirmedAmount: confirmed.reduce((sum, row) => sum + row.final_amount, 0),
        confirmedCount: confirmed.length,
        isUndecided: rows.length === 0,
      }
    })
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date) || a.title.localeCompare(b.title, "ko"))

  // This month and the next are always listed; later months only when a planned expense or a wishlist pickup falls there.
  const next = getNextMonthKey(toMonthKey(currentMonth))
  const monthSet = new Set([currentMonth, `${next.year}-${String(next.month).padStart(2, "0")}`])
  counted.forEach((expense) => {
    if (expense.status === "PLANNED") monthSet.add(getBudgetDate(expense).slice(0, 7))
  })
  pickups.forEach((pickup) => monthSet.add(pickup.end_date.slice(0, 7)))

  const months = Array.from(monthSet)
    .filter((yearMonth) => yearMonth >= currentMonth)
    .sort()
    .map((yearMonth): ForecastMonth => {
      const month = toMonthKey(yearMonth)
      const breakdown = calculateMonthBudgetBreakdown({
        month,
        budgetAmount: resolveBudget(month, monthlyBudgets, defaultBudget),
        expenses,
        templates,
      })
      const pickupPlannedAmount = counted
        .filter(
          (expense) =>
            expense.status === "PLANNED" &&
            !expense.template_id &&
            expense.pickup_schedule_id &&
            linked.has(expense.pickup_schedule_id) &&
            getBudgetDate(expense).slice(0, 7) === yearMonth,
        )
        .reduce((sum, expense) => sum + expense.final_amount, 0)
      return {
        ...breakdown,
        pickupPlannedAmount,
        otherPlannedAmount: breakdown.plannedVariableAmount - pickupPlannedAmount,
        undecidedCount: pickups.filter((pickup) => pickup.isUndecided && pickup.end_date.slice(0, 7) === yearMonth).length,
      }
    })

  return {
    months,
    pickups,
    pastOverdueCount: findOverduePlannedExpenses([...expenses], today).filter(
      (expense) => getBudgetDate(expense).slice(0, 7) < currentMonth,
    ).length,
  }
}

/**
 * Values for a planned expense linked to this pickup. The date is the start date, or today once the pickup is running, so
 * paying right away is not recorded in the past. On the last day the period collapses to one day: a multi-day row whose
 * target date equals its end date would be read as a version pass by the expense modal.
 */
export function buildPickupExpensePrefill(pickup: WishlistPickup, today: string) {
  const targetDate = pickup.start_date > today ? pickup.start_date : today
  return {
    game_id: pickup.game_id,
    title: pickup.title,
    target_date: targetDate,
    start_date: targetDate === pickup.end_date ? targetDate : pickup.start_date,
    end_date: pickup.end_date,
    pickup_schedule_id: pickup.id,
  }
}
