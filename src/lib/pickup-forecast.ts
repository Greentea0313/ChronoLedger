import { diffInDays } from "@/lib/calendar-utils"
import { addMonthsToDateString } from "@/lib/public-catalog"
import { buildPickupSpendBreakdown, isOngoingOn, type PickupScheduleLike } from "@/lib/pickup-expense-utils"

/** A favourite official PICKUP schedule that has not ended yet (R181 D4). */
export interface WishlistPickup {
  id: string
  game_id: string
  game_name: string
  game_icon_url: string | null
  title: string
  start_date: string
  end_date: string
}

export interface PickupSpendRow {
  id: string
  title: string
  status: string
  category: string
  final_amount: number
  target_date: string
  game_id: string | null
  pickup_schedule_id?: string | null
  template_id?: string | null
  memo?: string | null
  games?: { name?: string; default_icon_url?: string | null } | null
}

export interface PickupSpendItem extends PickupScheduleLike {
  /** CONFIRMED 게임 spending linked to this pickup. */
  spentAmount: number
  spentCount: number
  plannedAmount: number
  isOngoing: boolean
}

export interface UnlinkedExpense<T extends PickupSpendRow = PickupSpendRow> {
  expense: T
  /** Official pickups of the same game that were running on the payment date. */
  pickups: PickupScheduleLike[]
}

/** Unlinked payments stay on the screen this long. */
export const PICKUP_REVIEW_DAYS = 60

const isGameSpending = (row: PickupSpendRow) => row.category === "게임" && row.status !== "CANCELLED"

interface PickupSpendParams<T extends PickupSpendRow> {
  today: string
  gameId: string
  wishlist: readonly WishlistPickup[]
  schedules: readonly PickupScheduleLike[]
  expenses: readonly T[]
}

/** The game's pickups; a favourite fills in when the schedule list is missing it (for example after a failed query). */
function getGameSchedules({ gameId, wishlist, schedules }: Omit<PickupSpendParams<PickupSpendRow>, "today" | "expenses">) {
  const byId = new Map<string, PickupScheduleLike>()
  schedules.forEach((schedule) => byId.set(schedule.id, schedule))
  wishlist.forEach((pickup) => {
    if (!byId.has(pickup.id)) byId.set(pickup.id, pickup)
  })
  return Array.from(byId.values()).filter((schedule) => schedule.game_id === gameId)
}

/** R186-01: games with confirmed 게임 spending or a favourite pickup. Callers sort them in the user's game order. */
export function getPickupSpendGames(wishlist: readonly WishlistPickup[], expenses: readonly PickupSpendRow[]) {
  const games = new Map<string, { id: string; name: string; iconUrl: string | null }>()
  wishlist.forEach((pickup) => games.set(pickup.game_id, { id: pickup.game_id, name: pickup.game_name, iconUrl: pickup.game_icon_url }))
  expenses.forEach((row) => {
    if (!row.game_id || row.status !== "CONFIRMED" || row.category !== "게임" || games.has(row.game_id)) return
    games.set(row.game_id, { id: row.game_id, name: row.games?.name || "게임", iconUrl: row.games?.default_icon_url || null })
  })
  return Array.from(games.values())
}

/** R184: one game's running and upcoming pickups with what was spent on each, and the recent payments left unlinked. */
export function buildPickupSpendReview<T extends PickupSpendRow>(params: PickupSpendParams<T>) {
  const { today, gameId, wishlist } = params
  const gameRows = params.expenses.filter((row) => row.game_id === gameId && isGameSpending(row))
  const gameSchedules = getGameSchedules(params)
  const scheduleIds = new Set(gameSchedules.map((schedule) => schedule.id))
  const wishlistIds = new Set(wishlist.map((pickup) => pickup.id))
  const spentById = new Map(
    buildPickupSpendBreakdown(gameRows, gameSchedules, { gameId }).pickups.map((bucket) => [bucket.scheduleId, bucket]),
  )

  // Running pickups by end date, then upcoming ones by start date.
  const current = gameSchedules
    .filter((schedule) => schedule.end_date >= today && (wishlistIds.has(schedule.id) || spentById.has(schedule.id)))
    .map((schedule): PickupSpendItem => ({
      ...schedule,
      spentAmount: spentById.get(schedule.id)?.amount ?? 0,
      spentCount: spentById.get(schedule.id)?.count ?? 0,
      plannedAmount: gameRows
        .filter((row) => row.status === "PLANNED" && row.pickup_schedule_id === schedule.id)
        .reduce((sum, row) => sum + row.final_amount, 0),
      isOngoing: isOngoingOn(schedule, today),
    }))
    .sort(
      (a, b) =>
        Number(b.isOngoing) - Number(a.isOngoing) ||
        (a.isOngoing ? a.end_date.localeCompare(b.end_date) : a.start_date.localeCompare(b.start_date)) ||
        a.title.localeCompare(b.title, "ko"),
    )

  const unlinked = gameRows
    .filter(
      (row) =>
        row.status === "CONFIRMED" &&
        !row.pickup_schedule_id &&
        !row.template_id &&
        row.target_date <= today &&
        diffInDays(row.target_date, today) <= PICKUP_REVIEW_DAYS,
    )
    .map((expense): UnlinkedExpense<T> => ({
      expense,
      pickups: gameSchedules.filter((schedule) => schedule.is_official !== false && isOngoingOn(schedule, expense.target_date)),
    }))
    .filter((item) => item.pickups.length > 0)
    .sort((a, b) => b.expense.target_date.localeCompare(a.expense.target_date))

  return {
    current,
    unlinked,
    unknownPickupCount: gameRows.filter((row) => row.pickup_schedule_id && !scheduleIds.has(row.pickup_schedule_id)).length,
  }
}

/** R186-02: two by-date views and one by-amount view, which covers the same year as `year`. */
export type PickupChartView = "quarter" | "year" | "amount"

export interface PickupChartBar {
  key: string
  characterIds: string[]
  /** Title of the (latest) pickup, for pickups without characters. */
  title: string
  startDate: string
  amount: number
  count: number
  pickupCount: number
}

/**
 * R186: confirmed spending per pickup since `from` (payment date). By date every pickup is one bar, newest first; by amount
 * pickups with the same characters share a bar. An amount is never split between characters.
 */
export function buildPickupSpendChart(params: PickupSpendParams<PickupSpendRow> & { view: PickupChartView }) {
  const { today, gameId, expenses, view } = params
  const from = addMonthsToDateString(today, view === "quarter" ? -3 : -12)
  const gameSchedules = getGameSchedules(params)
  const scheduleById = new Map(gameSchedules.map((schedule) => [schedule.id, schedule]))
  const lastPaidById = new Map<string, string>()
  expenses.forEach((row) => {
    if (row.status !== "CONFIRMED" || row.category !== "게임" || !row.pickup_schedule_id) return
    if (row.target_date > (lastPaidById.get(row.pickup_schedule_id) ?? "")) lastPaidById.set(row.pickup_schedule_id, row.target_date)
  })

  const buckets = buildPickupSpendBreakdown(expenses, gameSchedules, { gameId, from }).pickups.flatMap((bucket) => {
    const schedule = scheduleById.get(bucket.scheduleId ?? "")
    return schedule ? [{ schedule, amount: bucket.amount, count: bucket.count, lastPaid: lastPaidById.get(schedule.id) ?? "" }] : []
  })
  buckets.sort(
    (a, b) =>
      b.schedule.start_date.localeCompare(a.schedule.start_date) ||
      b.schedule.end_date.localeCompare(a.schedule.end_date) ||
      b.schedule.title.localeCompare(a.schedule.title, "ko"),
  )

  const grouped = new Map<string, PickupChartBar & { lastPaid: string }>()
  buckets.forEach(({ schedule, amount, count, lastPaid }) => {
    const characterIds = schedule.pickup_character_ids ?? []
    const key = view === "amount" && characterIds.length > 0 ? [...characterIds].sort().join(",") : schedule.id
    const bar = grouped.get(key)
    if (!bar) {
      grouped.set(key, { key, characterIds, title: schedule.title, startDate: schedule.start_date, amount, count, pickupCount: 1, lastPaid })
      return
    }
    bar.amount += amount
    bar.count += count
    bar.pickupCount += 1
    if (lastPaid > bar.lastPaid) bar.lastPaid = lastPaid
  })

  // R186-15: a link to a missing pickup is reported separately, so it is not general spending.
  const general = buildPickupSpendBreakdown(expenses.filter((row) => !row.pickup_schedule_id), [], { gameId, from }).unassigned

  const bars = Array.from(grouped.values())
  if (view === "amount") {
    bars.sort((a, b) => b.amount - a.amount || b.lastPaid.localeCompare(a.lastPaid) || a.title.localeCompare(b.title, "ko"))
  }
  return {
    from,
    total: bars.reduce((sum, bar) => sum + bar.amount, 0),
    count: bars.reduce((sum, bar) => sum + bar.count, 0),
    bars: bars as PickupChartBar[],
    general: { amount: general.amount, count: general.count },
  }
}

/**
 * Values for an expense paid today for a running pickup. On the last day the period collapses to one day: a multi-day row
 * whose target date equals its end date would be read as a version pass by the expense modal.
 */
export function buildPickupExpensePrefill(pickup: PickupScheduleLike, today: string) {
  return {
    game_id: pickup.game_id,
    title: pickup.title,
    target_date: today,
    start_date: today === pickup.end_date ? today : pickup.start_date,
    end_date: pickup.end_date,
    pickup_schedule_id: pickup.id,
  }
}
