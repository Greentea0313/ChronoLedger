import { diffInDays } from "@/lib/calendar-utils"
import { buildPickupSpendBreakdown, isOngoingOn, type PickupScheduleLike } from "@/lib/pickup-expense-utils"

/** A favourite official PICKUP schedule that has not ended yet (R181 D4). */
export interface WishlistPickup {
  id: string
  game_id: string
  game_name: string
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
  games?: { name?: string } | null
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

export interface PickupSpendGame<T extends PickupSpendRow = PickupSpendRow> {
  gameId: string
  gameName: string
  /** Running pickups by end date, then upcoming ones by start date. */
  current: PickupSpendItem[]
  /** Latest ended pickups with linked spending, for reference. */
  past: PickupSpendItem[]
  unlinked: UnlinkedExpense<T>[]
}

/** Ended pickups and unlinked payments stay on the screen this long. */
export const PICKUP_REVIEW_DAYS = 60
const PAST_PICKUP_LIMIT = 3

const isGameSpending = (row: PickupSpendRow) => row.category === "게임" && row.status !== "CANCELLED"

/**
 * R184: what was spent on each pickup, next to the same game's previous pickups. Amounts come from
 * buildPickupSpendBreakdown, so they match the 픽업별 과금 분석 card for the whole period.
 */
export function buildPickupSpendReview<T extends PickupSpendRow>(params: {
  today: string
  wishlist: readonly WishlistPickup[]
  schedules: readonly PickupScheduleLike[]
  expenses: readonly T[]
}): { games: PickupSpendGame<T>[]; unknownPickupCount: number } {
  const { today, wishlist } = params
  const isRecent = (date: string | undefined) =>
    Boolean(date && date <= today && diffInDays(date, today) <= PICKUP_REVIEW_DAYS)
  const rows = params.expenses.filter(isGameSpending)

  const scheduleById = new Map<string, PickupScheduleLike>()
  params.schedules.forEach((schedule) => scheduleById.set(schedule.id, schedule))
  wishlist.forEach((pickup) => {
    if (!scheduleById.has(pickup.id)) scheduleById.set(pickup.id, pickup)
  })
  const schedules = Array.from(scheduleById.values())
  const wishlistIds = new Set(wishlist.map((pickup) => pickup.id))

  const gameNames = new Map<string, string>()
  rows.forEach((row) => {
    if (row.game_id) gameNames.set(row.game_id, row.games?.name || gameNames.get(row.game_id) || "게임")
  })
  wishlist.forEach((pickup) => gameNames.set(pickup.game_id, pickup.game_name))

  const games = Array.from(gameNames.entries()).map(([gameId, gameName]) => {
    const gameRows = rows.filter((row) => row.game_id === gameId)
    const gameSchedules = schedules.filter((schedule) => schedule.game_id === gameId)
    const spentById = new Map(
      buildPickupSpendBreakdown(gameRows, gameSchedules, { gameId }).pickups.map((bucket) => [bucket.scheduleId, bucket]),
    )
    const items = gameSchedules
      .filter((schedule) => wishlistIds.has(schedule.id) || spentById.has(schedule.id))
      .map((schedule): PickupSpendItem => ({
        ...schedule,
        spentAmount: spentById.get(schedule.id)?.amount ?? 0,
        spentCount: spentById.get(schedule.id)?.count ?? 0,
        plannedAmount: gameRows
          .filter((row) => row.status === "PLANNED" && row.pickup_schedule_id === schedule.id)
          .reduce((sum, row) => sum + row.final_amount, 0),
        isOngoing: isOngoingOn(schedule, today),
      }))

    const current = items
      .filter((item) => item.end_date >= today)
      .sort(
        (a, b) =>
          Number(b.isOngoing) - Number(a.isOngoing) ||
          (a.isOngoing ? a.end_date.localeCompare(b.end_date) : a.start_date.localeCompare(b.start_date)) ||
          a.title.localeCompare(b.title, "ko"),
      )
    const past = items
      .filter((item) => item.end_date < today && item.spentCount > 0)
      .sort((a, b) => b.end_date.localeCompare(a.end_date) || a.title.localeCompare(b.title, "ko"))
      .slice(0, PAST_PICKUP_LIMIT)
    const unlinked = gameRows
      .filter(
        (row) =>
          row.status === "CONFIRMED" &&
          !row.pickup_schedule_id &&
          !row.template_id &&
          isRecent(row.target_date),
      )
      .map((expense) => ({
        expense,
        pickups: gameSchedules.filter((schedule) => schedule.is_official !== false && isOngoingOn(schedule, expense.target_date)),
      }))
      .filter((item) => item.pickups.length > 0)
      .sort((a, b) => b.expense.target_date.localeCompare(a.expense.target_date))

    return { gameId, gameName, current, past, unlinked }
  })

  // Running pickups first (soonest end), then upcoming only (soonest start), then the most recent activity.
  const rank = (game: PickupSpendGame<T>) => (game.current.length === 0 ? 2 : game.current[0].isOngoing ? 0 : 1)
  const lastActivity = (game: PickupSpendGame<T>) =>
    [game.past[0]?.end_date ?? "", game.unlinked[0]?.expense.target_date ?? ""].sort()[1]
  return {
    games: games
      .filter((game) => game.current.length > 0 || game.unlinked.length > 0 || isRecent(game.past[0]?.end_date))
      .sort((a, b) => {
        const byRank = rank(a) - rank(b)
        if (byRank !== 0) return byRank
        const byDate =
          rank(a) === 0
            ? a.current[0].end_date.localeCompare(b.current[0].end_date)
            : rank(a) === 1
              ? a.current[0].start_date.localeCompare(b.current[0].start_date)
              : lastActivity(b).localeCompare(lastActivity(a))
        return byDate || a.gameName.localeCompare(b.gameName, "ko")
      }),
    unknownPickupCount: rows.filter(
      (row) => row.pickup_schedule_id && scheduleById.get(row.pickup_schedule_id)?.game_id !== row.game_id,
    ).length,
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
