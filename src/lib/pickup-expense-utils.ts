/**
 * R136: expense <-> pickup banner linking. One expense links at most one PICKUP schedule
 * (`expenses.pickup_schedule_id`), so every confirmed amount lands in exactly one bucket.
 */

export interface PickupScheduleLike {
  id: string
  game_id: string
  title: string
  schedule_type?: string
  is_official?: boolean
  pickup_character_ids?: string[] | null
  start_date: string
  end_date: string
}

export interface DateRangeLike {
  start_date: string
  end_date: string
}

export function isOngoingOn(schedule: DateRangeLike, date: string): boolean {
  return schedule.start_date <= date && date <= schedule.end_date
}

/**
 * Pickups the user may link for a payment date (K2): with a matching VERSION, only pickups overlapping that
 * version's period; without one, only pickups running on the payment date. Pickups running on the payment
 * date come first, then start date, end date and title.
 * With `today`, pickups that already ended before today are hidden unless they were running on the payment date,
 * so a past purchase can still be linked to the banner it paid for.
 */
export function getCandidatePickupSchedules<T extends PickupScheduleLike>(
  schedules: readonly T[],
  options: { gameId: string; paymentDate: string; matchingVersion: DateRangeLike | null; today?: string },
): T[] {
  const { gameId, paymentDate, matchingVersion, today } = options
  if (!gameId || !paymentDate) return []
  return schedules
    .filter((schedule) => {
      if (schedule.game_id !== gameId) return false
      if (schedule.schedule_type !== undefined && schedule.schedule_type !== "PICKUP") return false
      if (today && schedule.end_date < today && !isOngoingOn(schedule, paymentDate)) return false
      if (matchingVersion) {
        return schedule.start_date <= matchingVersion.end_date && schedule.end_date >= matchingVersion.start_date
      }
      return isOngoingOn(schedule, paymentDate)
    })
    .sort((a, b) => {
      const ongoingDiff = Number(isOngoingOn(b, paymentDate)) - Number(isOngoingOn(a, paymentDate))
      if (ongoingDiff !== 0) return ongoingDiff
      if (a.start_date !== b.start_date) return a.start_date < b.start_date ? -1 : 1
      if (a.end_date !== b.end_date) return a.end_date < b.end_date ? -1 : 1
      return a.title.localeCompare(b.title, "ko")
    })
}

const LEGACY_PICKUP_TAG = /\[PICKUPS:[^\]]*\]/g

/**
 * Removes legacy `[PICKUPS:...]` tags (Phase 11.4) and keeps the user's text and `[EVENT]`-style tags (K5).
 * A memo without the tag is returned unchanged; an empty result becomes null.
 */
export function stripLegacyPickupTags(memo: string | null | undefined): string | null {
  if (!memo) return null
  if (!memo.match(LEGACY_PICKUP_TAG)) return memo
  const cleaned = memo
    .replace(LEGACY_PICKUP_TAG, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  return cleaned || null
}

export interface PickupSpendExpense {
  status: string
  category?: string | null
  game_id?: string | null
  pickup_schedule_id?: string | null
  final_amount: number
  target_date: string
}

export interface PickupSpendBucket {
  /** PICKUP schedule id, or null for the 일반 과금 (픽업 미지정) bucket. */
  scheduleId: string | null
  title: string
  amount: number
  count: number
  /** Share of the total in percent (0 when the total is 0). */
  share: number
}

export interface PickupSpendBreakdown {
  total: number
  pickups: PickupSpendBucket[]
  unassigned: PickupSpendBucket
}

export const UNASSIGNED_PICKUP_LABEL = "일반 과금 (픽업 미지정)"

/**
 * Splits one game's CONFIRMED 게임 spending (target_date inside [from, to] when given) into pickup buckets and
 * the unassigned bucket (K6). Each expense lands in exactly one bucket, so the bucket amounts always sum to
 * `total`. Links to schedules missing from `schedules` (deleted or not loaded) count as unassigned.
 */
export function buildPickupSpendBreakdown(
  expenses: readonly PickupSpendExpense[],
  schedules: readonly PickupScheduleLike[],
  options: { gameId: string; from?: string; to?: string },
): PickupSpendBreakdown {
  const { gameId, from, to } = options
  const scheduleById = new Map<string, PickupScheduleLike>()
  schedules.forEach((schedule) => {
    if (schedule.game_id === gameId) scheduleById.set(schedule.id, schedule)
  })

  const buckets = new Map<string, { schedule: PickupScheduleLike; amount: number; count: number }>()
  let unassignedAmount = 0
  let unassignedCount = 0
  let total = 0

  expenses.forEach((expense) => {
    if (expense.status !== "CONFIRMED" || expense.category !== "게임" || expense.game_id !== gameId) return
    if (from && expense.target_date < from) return
    if (to && expense.target_date > to) return
    total += expense.final_amount
    const schedule = expense.pickup_schedule_id ? scheduleById.get(expense.pickup_schedule_id) : undefined
    if (!schedule) {
      unassignedAmount += expense.final_amount
      unassignedCount += 1
      return
    }
    const bucket = buckets.get(schedule.id) ?? { schedule, amount: 0, count: 0 }
    bucket.amount += expense.final_amount
    bucket.count += 1
    buckets.set(schedule.id, bucket)
  })

  const toShare = (amount: number) => (total > 0 ? (amount / total) * 100 : 0)
  const pickups = Array.from(buckets.values())
    .sort((a, b) => b.amount - a.amount || a.schedule.start_date.localeCompare(b.schedule.start_date))
    .map(({ schedule, amount, count }) => ({
      scheduleId: schedule.id,
      title: schedule.title,
      amount,
      count,
      share: toShare(amount),
    }))

  return {
    total,
    pickups,
    unassigned: {
      scheduleId: null,
      title: UNASSIGNED_PICKUP_LABEL,
      amount: unassignedAmount,
      count: unassignedCount,
      share: toShare(unassignedAmount),
    },
  }
}
