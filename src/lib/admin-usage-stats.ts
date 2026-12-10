import type { ClientPlatform } from "@/lib/client-platform"

export type UsagePeriodDays = 7 | 30 | 90

export const USAGE_PERIOD_OPTIONS: UsagePeriodDays[] = [7, 30, 90]
export const DEFAULT_USAGE_PERIOD_DAYS: UsagePeriodDays = 30
export const LOW_SAMPLE_USER_THRESHOLD = 3

export interface UsageScreenStat {
  key: string
  label: string
  views: number
  unique_users: number
  total_dwell_ms: number
  avg_dwell_ms_per_user_day: number
}

export interface UsageTabStat {
  key: string
  label: string
  views: number
  unique_users: number
}

export interface UsageButtonStat {
  key: string
  label: string
  clicks: number
  unique_users: number
}

export interface UsageUnusedButton {
  key: string
  label: string
}

export interface UsagePlatformStat {
  platform: ClientPlatform
  views: number
  unique_users: number
}

export interface AdminUsageStats {
  generated_at: string
  kst_today: string
  period_days: number
  period_start: string
  active_tracked_users: number
  screens: UsageScreenStat[]
  tabs: UsageTabStat[]
  buttons: UsageButtonStat[]
  unused_buttons: UsageUnusedButton[]
  by_platform: UsagePlatformStat[]
}

export const MISSING_ADMIN_USAGE_STATS_MESSAGE =
  "사용 현황 DB 업데이트(R146)를 적용한 뒤 조회할 수 있음. 기존 통계는 그대로 확인 가능함."

const PLATFORM_ORDER: ClientPlatform[] = ["web", "desktop", "mobile_pwa"]

function toSafeCount(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return 0
  return Math.trunc(num)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function mapRows<T>(raw: unknown, mapRow: (row: Record<string, unknown>) => T | null): T[] | null {
  if (raw === null || raw === undefined) return []
  if (!Array.isArray(raw)) return null
  const result: T[] = []
  for (const item of raw) {
    const row = asRecord(item)
    if (!row) return null
    const mapped = mapRow(row)
    if (mapped) result.push(mapped)
  }
  return result
}

function readKeyLabel(row: Record<string, unknown>): { key: string; label: string } | null {
  if (typeof row.key !== "string" || row.key === "") return null
  return { key: row.key, label: typeof row.label === "string" && row.label !== "" ? row.label : row.key }
}

/**
 * Validates and normalizes the JSONB payload returned by `public.get_admin_usage_stats`.
 * Returns null when the payload shape is unusable.
 */
export function parseAdminUsageStats(raw: unknown): AdminUsageStats | null {
  const root = asRecord(raw)
  if (!root) return null

  const screens = mapRows<UsageScreenStat>(root.screens, (row) => {
    const base = readKeyLabel(row)
    if (!base) return null
    return {
      ...base,
      views: toSafeCount(row.views),
      unique_users: toSafeCount(row.unique_users),
      total_dwell_ms: toSafeCount(row.total_dwell_ms),
      avg_dwell_ms_per_user_day: toSafeCount(row.avg_dwell_ms_per_user_day),
    }
  })
  const tabs = mapRows<UsageTabStat>(root.tabs, (row) => {
    const base = readKeyLabel(row)
    if (!base) return null
    return { ...base, views: toSafeCount(row.views), unique_users: toSafeCount(row.unique_users) }
  })
  const buttons = mapRows<UsageButtonStat>(root.buttons, (row) => {
    const base = readKeyLabel(row)
    if (!base) return null
    return { ...base, clicks: toSafeCount(row.clicks), unique_users: toSafeCount(row.unique_users) }
  })
  const unusedButtons = mapRows<UsageUnusedButton>(root.unused_buttons, readKeyLabel)

  const platformByName = new Map<ClientPlatform, UsagePlatformStat>()
  const platformRows = mapRows<UsagePlatformStat>(root.by_platform, (row) => {
    const platform = row.platform
    if (platform !== "web" && platform !== "desktop" && platform !== "mobile_pwa") return null
    return { platform, views: toSafeCount(row.views), unique_users: toSafeCount(row.unique_users) }
  })

  if (!screens || !tabs || !buttons || !unusedButtons || !platformRows) return null
  platformRows.forEach((row) => platformByName.set(row.platform, row))

  return {
    generated_at: typeof root.generated_at === "string" ? root.generated_at : "",
    kst_today: typeof root.kst_today === "string" ? root.kst_today : "",
    period_days: toSafeCount(root.period_days),
    period_start: typeof root.period_start === "string" ? root.period_start : "",
    active_tracked_users: toSafeCount(root.active_tracked_users),
    screens,
    tabs,
    buttons,
    unused_buttons: unusedButtons,
    by_platform: PLATFORM_ORDER.map(
      (platform) => platformByName.get(platform) ?? { platform, views: 0, unique_users: 0 },
    ),
  }
}

export function isMissingAdminUsageStatsRpcError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false
  if (error.code === "42883" || error.code === "PGRST202") return true
  const msg = (error.message ?? "").toLowerCase()
  return (
    msg.includes("get_admin_usage_stats") &&
    (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find"))
  )
}

export function isLowSample(uniqueUsers: number): boolean {
  return uniqueUsers < LOW_SAMPLE_USER_THRESHOLD
}

/** Formats milliseconds as a compact Korean duration (e.g. "1시간 5분", "2분 30초", "45초"). */
export function formatDwellDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0초"
  const totalSeconds = Math.round(ms / 1000)
  if (totalSeconds < 60) return `${totalSeconds}초`
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return minutes > 0 ? `${hours}시간 ${minutes}분` : `${hours}시간`
  return seconds > 0 ? `${minutes}분 ${seconds}초` : `${minutes}분`
}

export interface UsageTabGroup {
  screenKey: string
  tabs: Array<UsageTabStat & { sharePercent: number }>
  totalViews: number
}

/** Groups `tab:<screen>.<tab>` rows by screen and computes each tab's share of that screen's tab views. */
export function groupTabsByScreen(tabs: UsageTabStat[]): UsageTabGroup[] {
  const groups = new Map<string, UsageTabStat[]>()
  tabs.forEach((tab) => {
    const body = tab.key.startsWith("tab:") ? tab.key.slice(4) : tab.key
    const dot = body.indexOf(".")
    const screenKey = dot > 0 ? body.slice(0, dot) : body
    const list = groups.get(screenKey) ?? []
    list.push(tab)
    groups.set(screenKey, list)
  })
  return Array.from(groups.entries()).map(([screenKey, list]) => {
    const totalViews = list.reduce((sum, tab) => sum + tab.views, 0)
    return {
      screenKey,
      totalViews,
      tabs: list.map((tab) => ({
        ...tab,
        sharePercent: totalViews > 0 ? Math.round((tab.views / totalViews) * 100) : 0,
      })),
    }
  })
}
