import { hasScheduleEnded, getScheduleStatus, type ScheduleClock, type ScheduleTimeFields } from "@/lib/schedule-time"

/**
 * R153: pure rules that arrange one game's non-past schedules into a version tree for the 일정 보기 dialog.
 * `game_schedules` has no parent-version column, so membership is decided by period only (spec §3).
 */

export type TreeScheduleType = "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"

export interface TreeSchedule extends ScheduleTimeFields {
  id: string
  title: string
  schedule_type: TreeScheduleType
  is_rerun?: boolean | null
  /** R155: admin-flagged recurring CONTENTS. Only `true` counts; `undefined` (pre-migration DB) and `null` mean unflagged. */
  is_recurring_content?: boolean | null
}

const DAY_MS = 24 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000

function kstMidnight(date: string): number {
  return Date.parse(`${date}T00:00:00+09:00`)
}

/** Total-order start key: `start_at` epoch, or KST 00:00 of `start_date` (spec §3.1, R153-CREV-004). */
export function getStartKey(schedule: ScheduleTimeFields): number {
  return schedule.start_at ? Date.parse(schedule.start_at) : kstMidnight(schedule.start_date)
}

/** Total-order end key: `end_at` epoch, or KST 00:00 of the day after `end_date`. */
export function getEndKey(schedule: ScheduleTimeFields): number {
  return schedule.end_at ? Date.parse(schedule.end_at) : kstMidnight(schedule.end_date) + DAY_MS
}

/** Start key, then end key, then id. Safe as an `Array.prototype.sort` comparator. */
export function compareByPeriod(a: TreeSchedule, b: TreeSchedule): number {
  return getStartKey(a) - getStartKey(b) || getEndKey(a) - getEndKey(b) || a.id.localeCompare(b.id)
}

/** The child starts at or after the version starts. Times only when both sides have them, dates otherwise. */
function startsNotBefore(child: ScheduleTimeFields, version: ScheduleTimeFields): boolean {
  if (child.start_at && version.start_at) return Date.parse(child.start_at) >= Date.parse(version.start_at)
  return child.start_date >= version.start_date
}

/** The child ends at or before the version ends. Times only when both sides have them, dates otherwise. */
function endsNotAfter(child: ScheduleTimeFields, version: ScheduleTimeFields): boolean {
  if (child.end_at && version.end_at) return Date.parse(child.end_at) <= Date.parse(version.end_at)
  return child.end_date <= version.end_date
}

/** Whole period of `child` lies inside `version` (both ends inclusive, no tolerance). */
export function isWithin(child: ScheduleTimeFields, version: ScheduleTimeFields): boolean {
  return startsNotBefore(child, version) && endsNotAfter(child, version)
}

/**
 * `child` starts inside `version`. Upper bound is half-open (`start_at < end_at`) when both have times,
 * otherwise the closed date `start_date <= end_date` (a date-only end covers that whole day, R153-CREV-002).
 */
export function startsWithin(child: ScheduleTimeFields, version: ScheduleTimeFields): boolean {
  if (!startsNotBefore(child, version)) return false
  if (child.start_at && version.end_at) return Date.parse(child.start_at) < Date.parse(version.end_at)
  return child.start_date <= version.end_date
}

const MONTHLY_TITLE = /^(?:(?:\d{2}|\d{4})년\s*)?(1[0-2]|[1-9])월$/

/** `n월` style VERSION title (display label only, spec §3.4). */
export function isMonthlyVersionTitle(title: string): boolean {
  return MONTHLY_TITLE.test(title.trim())
}

function toMinuteEpoch(value: string | null | undefined): number | null {
  return value ? Math.floor(Date.parse(value) / MINUTE_MS) : null
}

/** Same key = same date line: dates, minute-normalised times and the `(예상)` flags all equal (spec §3.5). */
export function getPeriodGroupKey(schedule: ScheduleTimeFields): string {
  return JSON.stringify([
    schedule.start_date,
    schedule.end_date,
    toMinuteEpoch(schedule.start_at),
    toMinuteEpoch(schedule.end_at),
    schedule.start_at_estimated === true,
    schedule.end_at_estimated === true,
  ])
}

const TYPE_ORDER: Record<TreeScheduleType, number> = { PICKUP: 0, CONTENTS: 1, BROADCAST: 2, OTHER: 3, VERSION: 4 }

function compareWithinGroup(a: TreeSchedule, b: TreeSchedule): number {
  return (
    TYPE_ORDER[a.schedule_type] - TYPE_ORDER[b.schedule_type] ||
    Number(a.is_rerun === true) - Number(b.is_rerun === true) ||
    a.title.localeCompare(b.title, "ko") ||
    a.id.localeCompare(b.id)
  )
}

export interface ScheduleGroup<T extends TreeSchedule> {
  key: string
  /** First item; its period text is the group's date line. */
  period: T
  items: T[]
}

/** Groups schedules with an identical period (spec §3.5) and sorts groups by period and items by type/title. */
export function groupByPeriod<T extends TreeSchedule>(schedules: readonly T[]): ScheduleGroup<T>[] {
  const byKey = new Map<string, T[]>()
  schedules.forEach((schedule) => {
    const key = getPeriodGroupKey(schedule)
    const list = byKey.get(key)
    if (list) list.push(schedule)
    else byKey.set(key, [schedule])
  })
  const groups: ScheduleGroup<T>[] = []
  byKey.forEach((items, key) => {
    const sorted = [...items].sort(compareWithinGroup)
    groups.push({ key, period: sorted[0], items: sorted })
  })
  return groups.sort((a, b) => compareByPeriod(a.period, b.period))
}

export interface TitleGroup<T extends TreeSchedule> {
  /** Trimmed title shared by every item. */
  title: string
  /** Same-titled schedules, earliest period first: each one is a period line under a single row. */
  items: T[]
}

/** Merges same-titled schedules into one row (spec §12.4). Rows sort by earliest period, then title. */
export function groupByTitle<T extends TreeSchedule>(schedules: readonly T[]): TitleGroup<T>[] {
  const byTitle = new Map<string, T[]>()
  schedules.forEach((schedule) => {
    const key = schedule.title.trim()
    const list = byTitle.get(key)
    if (list) list.push(schedule)
    else byTitle.set(key, [schedule])
  })
  const groups: TitleGroup<T>[] = []
  byTitle.forEach((items, title) => groups.push({ title, items: [...items].sort(compareByPeriod) }))
  return groups.sort((a, b) => compareByPeriod(a.items[0], b.items[0]) || a.title.localeCompare(b.title, "ko"))
}

export interface VersionNode<T extends TreeSchedule> {
  version: T
  isMonthly: boolean
  groups: ScheduleGroup<T>[]
  /** Non-past children before any favourite filter. */
  childCount: number
  /** Favourite children (0 without `favoriteIds`). */
  favoriteCount: number
}

export interface ScheduleTreeResult<T extends TreeSchedule> {
  /** False when the game has no non-past VERSION: then only `flat` is used. */
  hasVersions: boolean
  ongoingVersions: VersionNode<T>[]
  upcomingVersions: VersionNode<T>[]
  /** BROADCAST/OTHER never belong to a version: they get their own 이벤트 section (spec §12.3). */
  events: ScheduleGroup<T>[]
  /**
   * R155: CONTENTS flagged `is_recurring_content` (상시·주기 콘텐츠), whatever their period, same-titled ones merged
   * into one row. Unflagged CONTENTS never land here.
   */
  recurring: TitleGroup<T>[]
  /** 버전 밖 일정: PICKUP that starts in no version, and unflagged CONTENTS that fit inside no version (R155 U4). */
  outside: ScheduleGroup<T>[]
  /** Tree-less layout for a game without versions. */
  flat: { ongoing: ScheduleGroup<T>[]; upcoming: ScheduleGroup<T>[] }
  /** Ended schedules (kept flat and sorted by the existing 지난 일정 기록, spec §10 Q5). */
  past: T[]
}

export interface BuildScheduleTreeOptions {
  clock?: ScheduleClock
  favoriteIds?: ReadonlySet<string>
  /** Keep favourites only, plus the version lines that hold them. Tree is built before filtering. */
  onlyFavorites?: boolean
}

/** Overlap priority: whole period inside, then later start, then shorter, then id (spec §3.3). */
function pickParent<T extends TreeSchedule>(child: T, candidates: T[]): T {
  return [...candidates].sort(
    (a, b) =>
      Number(isWithin(child, b)) - Number(isWithin(child, a)) ||
      getStartKey(b) - getStartKey(a) ||
      getEndKey(a) - getStartKey(a) - (getEndKey(b) - getStartKey(b)) ||
      a.id.localeCompare(b.id),
  )[0]
}

export function buildScheduleTree<T extends TreeSchedule>(
  schedules: readonly T[],
  options: BuildScheduleTreeOptions = {},
): ScheduleTreeResult<T> {
  const { clock = {}, favoriteIds, onlyFavorites = false } = options
  const isFavorite = (schedule: T) => favoriteIds?.has(schedule.id) === true
  const keep = (schedule: T) => !onlyFavorites || isFavorite(schedule)

  // Spec §3.2: split past first, so an ended pickup inside a running version appears only in the past record.
  const past = schedules.filter((schedule) => hasScheduleEnded(schedule, clock))
  const live = schedules.filter((schedule) => !hasScheduleEnded(schedule, clock))
  const versions = live.filter((schedule) => schedule.schedule_type === "VERSION")
  const parents = versions.filter((version) => version.start_date !== version.end_date)

  const childrenOf = new Map<string, T[]>()
  const recurring: T[] = []
  const outside: T[] = []
  const events: T[] = []
  live.forEach((schedule) => {
    if (schedule.schedule_type === "VERSION") return
    if (schedule.schedule_type === "BROADCAST" || schedule.schedule_type === "OTHER") {
      events.push(schedule)
      return
    }
    // R155 §5.1: a flagged recurring content skips the parent search and always goes to 상시·주기 콘텐츠.
    if (schedule.schedule_type === "CONTENTS" && schedule.is_recurring_content === true) {
      recurring.push(schedule)
      return
    }
    const candidates = parents.filter((version) =>
      schedule.schedule_type === "CONTENTS" ? isWithin(schedule, version) : startsWithin(schedule, version),
    )
    if (candidates.length === 0) {
      outside.push(schedule)
      return
    }
    const parent = pickParent(schedule, candidates)
    const list = childrenOf.get(parent.id)
    if (list) list.push(schedule)
    else childrenOf.set(parent.id, [schedule])
  })

  const toNode = (version: T): VersionNode<T> | null => {
    const children = childrenOf.get(version.id) ?? []
    const favoriteChildren = children.filter(isFavorite)
    const versionFavorite = isFavorite(version)
    if (onlyFavorites && !versionFavorite && favoriteChildren.length === 0) return null
    return {
      version,
      isMonthly: isMonthlyVersionTitle(version.title),
      groups: groupByPeriod(children.filter(keep)),
      childCount: children.length,
      favoriteCount: favoriteChildren.length,
    }
  }
  const nodes = (status: "ongoing" | "upcoming") =>
    versions
      .filter((version) => getScheduleStatus(version, clock) === status)
      .sort(compareByPeriod)
      .map(toNode)
      .filter((node): node is VersionNode<T> => node !== null)

  const flatSource = (status: "ongoing" | "upcoming") =>
    groupByPeriod(live.filter((schedule) => keep(schedule) && getScheduleStatus(schedule, clock) === status))

  const hasVersions = versions.length > 0
  return {
    hasVersions,
    ongoingVersions: nodes("ongoing"),
    upcomingVersions: nodes("upcoming"),
    events: hasVersions ? groupByPeriod(events.filter(keep)) : [],
    recurring: hasVersions ? groupByTitle(recurring.filter(keep)) : [],
    outside: hasVersions ? groupByPeriod(outside.filter(keep)) : [],
    flat: hasVersions ? { ongoing: [], upcoming: [] } : { ongoing: flatSource("ongoing"), upcoming: flatSource("upcoming") },
    past: past.filter(keep),
  }
}
