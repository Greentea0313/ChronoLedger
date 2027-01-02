import { findOverduePlannedExpenses, getBudgetDate } from "@/lib/budget-calculations"
import { searchExpenses, sumExpenses, type SearchableExpense } from "@/lib/expense-search"

/** R183: one year of confirmed game spending, computed from already loaded expenses. Nothing is stored. */
export interface AnnualReportExpense extends SearchableExpense {
  cancellation_kind?: string | null
  pickup_schedule_id?: string | null
  games?: { name?: string } | null
}

export interface AnnualReportPickup {
  id: string
  title: string
  start_date: string
  end_date: string
}

export interface AnnualMonth {
  /** 1-12 */
  month: number
  label: string
  /** null = no data to draw: before the first record, or a month that has not come yet. */
  amount: number | null
  inProgress: boolean
  /** Solid line segment: months that are already over. */
  closedAmount: number | null
  /** Dashed line segment: the current month plus the point it connects from. */
  openAmount: number | null
}

export interface RankedAmount {
  key: string
  name: string
  amount: number
  count: number
}

export interface RankedPickup extends RankedAmount {
  gameName: string
  startDate: string
  endDate: string
}

export interface AmountGroup {
  amount: number
  count: number
}

/** The biggest entries plus everything that did not make the list. */
export interface Ranking<T> {
  top: T[]
  others: AmountGroup & { entries: number }
}

export interface AnnualReport {
  year: string
  totalAmount: number
  totalCount: number
  months: AnnualMonth[]
  games: Ranking<RankedAmount> & { unlinked: AmountGroup }
  pickups: Ranking<RankedPickup> & {
    /** Payments without a linked pickup. */
    unassigned: AmountGroup
    /** Linked payments whose pickup schedule is not loaded, kept apart so a failed load never looks like "unassigned". */
    unresolved: AmountGroup
  }
  cancelledPlans: AmountGroup
  /** Planned expenses of this year that are past due and still neither paid nor cancelled. */
  overduePlannedCount: number
}

const GAME_CATEGORY = "게임"
const TOP_COUNT = 5

const yearOf = (date: string) => date.slice(0, 4)

const gameExpenses = <T extends AnnualReportExpense>(expenses: readonly T[]) =>
  expenses.filter((expense) => expense.category === GAME_CATEGORY)

const isCancelledPlan = (expense: AnnualReportExpense) =>
  expense.status === "CANCELLED" && expense.cancellation_kind === "PLANNED_CANCEL"

/**
 * Year a cancelled plan belonged to. `getBudgetDate` drops `end_date` once a plan is cancelled, which would move a
 * plan spanning New Year into the other year, so the due date is read here directly.
 */
const cancelledPlanYear = (expense: AnnualReportExpense) => yearOf(expense.end_date ?? expense.target_date)

/** Selectable years, newest first, and the one to open with (last year during January, when it has records). */
export function getAnnualReportYears(
  expenses: readonly AnnualReportExpense[],
  today: string,
): { years: string[]; defaultYear: string } {
  const currentYear = yearOf(today)
  const years = new Set([currentYear])
  gameExpenses(expenses).forEach((expense) => {
    if (expense.status === "CONFIRMED") years.add(yearOf(expense.target_date))
    else if (isCancelledPlan(expense)) years.add(cancelledPlanYear(expense))
  })
  // Otherwise the notice about past-due plans of a year without payments could never be reached.
  findOverduePlannedExpenses(gameExpenses(expenses), today).forEach((expense) => years.add(yearOf(getBudgetDate(expense))))
  const lastYear = String(Number(currentYear) - 1)
  const opensLastYear = today.slice(5, 7) === "01" && years.has(lastYear)
  return {
    years: Array.from(years).sort((a, b) => b.localeCompare(a)),
    defaultYear: opensLastYear ? lastYear : currentYear,
  }
}

const emptyGroup = (): AmountGroup => ({ amount: 0, count: 0 })

function addTo(group: AmountGroup, amount: number) {
  group.amount += amount
  group.count += 1
}

function rank<T extends RankedAmount>(entries: Map<string, T>): Ranking<T> {
  const sorted = Array.from(entries.values()).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "ko"))
  const others = { entries: 0, ...emptyGroup() }
  sorted.slice(TOP_COUNT).forEach((entry) => {
    others.entries += 1
    others.amount += entry.amount
    others.count += entry.count
  })
  return { top: sorted.slice(0, TOP_COUNT), others }
}

function buildMonths(confirmed: readonly AnnualReportExpense[], year: string, firstMonth: string, currentMonth: string): AnnualMonth[] {
  const sums = new Map<string, number>()
  confirmed.forEach((expense) => {
    const key = expense.target_date.slice(0, 7)
    sums.set(key, (sums.get(key) ?? 0) + expense.final_amount)
  })
  const keys = Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`)
  const amounts = keys.map((key) => sums.get(key) ?? (key < firstMonth || key > currentMonth ? null : 0))
  return keys.map((key, index) => ({
    month: index + 1,
    label: `${index + 1}월`,
    amount: amounts[index],
    inProgress: key === currentMonth,
    closedAmount: key < currentMonth ? amounts[index] : null,
    openAmount: key === currentMonth || keys[index + 1] === currentMonth ? amounts[index] : null,
  }))
}

export function buildAnnualReport(
  expenses: readonly AnnualReportExpense[],
  pickupSchedules: readonly AnnualReportPickup[],
  year: string,
  today: string,
): AnnualReport {
  const inGames = gameExpenses(expenses)
  const allConfirmed = inGames.filter((expense) => expense.status === "CONFIRMED")
  const confirmed = searchExpenses(allConfirmed, { from: `${year}-01-01`, to: `${year}-12-31` })
  const totals = sumExpenses(confirmed)
  const firstMonth = allConfirmed.reduce((first, { target_date }) => (target_date < first ? target_date : first), "9999").slice(0, 7)

  const games = new Map<string, RankedAmount>()
  const unlinked = emptyGroup()
  const pickups = new Map<string, RankedPickup>()
  const unassigned = emptyGroup()
  const unresolved = emptyGroup()
  const scheduleById = new Map(pickupSchedules.map((schedule) => [schedule.id, schedule]))

  confirmed.forEach((expense) => {
    const gameName = expense.games?.name || "게임"
    if (expense.game_id) {
      const game = games.get(expense.game_id) ?? { key: expense.game_id, name: gameName, ...emptyGroup() }
      addTo(game, expense.final_amount)
      games.set(game.key, game)
    } else {
      addTo(unlinked, expense.final_amount)
    }

    const schedule = expense.pickup_schedule_id ? scheduleById.get(expense.pickup_schedule_id) : undefined
    if (schedule) {
      const pickup = pickups.get(schedule.id) ?? {
        key: schedule.id,
        name: schedule.title,
        gameName,
        startDate: schedule.start_date,
        endDate: schedule.end_date,
        ...emptyGroup(),
      }
      addTo(pickup, expense.final_amount)
      pickups.set(pickup.key, pickup)
    } else {
      addTo(expense.pickup_schedule_id ? unresolved : unassigned, expense.final_amount)
    }
  })

  const cancelledPlans = emptyGroup()
  inGames.forEach((expense) => {
    if (isCancelledPlan(expense) && cancelledPlanYear(expense) === year) addTo(cancelledPlans, expense.final_amount)
  })

  return {
    year,
    totalAmount: totals.confirmedAmount,
    totalCount: totals.confirmedCount,
    months: buildMonths(confirmed, year, firstMonth, today.slice(0, 7)),
    games: { ...rank(games), unlinked },
    pickups: { ...rank(pickups), unassigned, unresolved },
    cancelledPlans,
    overduePlannedCount: findOverduePlannedExpenses(inGames, today).filter((expense) => yearOf(getBudgetDate(expense)) === year).length,
  }
}
