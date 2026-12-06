export interface AdminUserStatsSummary {
  total_users: number
  new_users_today: number
  new_users_7d: number
  new_users_30d: number
  pending_deletions: number
  dau: number
  wau: number
  mau: number
  excluded_admins: number
  excluded_bots: number
}

export interface AdminDailySignupPoint {
  date: string
  count: number
}

export interface AdminGameRankingItem {
  game_id: string
  game_name: string
  default_icon_url: string | null
  subscriber_count: number
  character_user_count: number
}

export interface AdminUserStats {
  generated_at: string
  kst_today: string
  summary: AdminUserStatsSummary
  daily_signups_30d: AdminDailySignupPoint[]
  games_ranking: AdminGameRankingItem[]
}

export const MISSING_ADMIN_STATS_RPC_MESSAGE =
  "DB 업데이트(R134) 적용 후 유저 통계를 조회할 수 있습니다."

function toSafeCount(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return 0
  return Math.trunc(num)
}

/**
 * Validates and normalizes the JSONB payload returned by `public.get_admin_user_stats`.
 */
export function parseAdminUserStats(raw: unknown): AdminUserStats | null {
  if (!raw || typeof raw !== "object") return null
  const record = raw as Record<string, unknown>
  const summaryRaw = record.summary
  if (!summaryRaw || typeof summaryRaw !== "object") return null
  const s = summaryRaw as Record<string, unknown>

  const dailyRaw = Array.isArray(record.daily_signups_30d) ? record.daily_signups_30d : []
  const gamesRaw = Array.isArray(record.games_ranking) ? record.games_ranking : []

  return {
    generated_at: typeof record.generated_at === "string" ? record.generated_at : "",
    kst_today: typeof record.kst_today === "string" ? record.kst_today : "",
    summary: {
      total_users: toSafeCount(s.total_users),
      new_users_today: toSafeCount(s.new_users_today),
      new_users_7d: toSafeCount(s.new_users_7d),
      new_users_30d: toSafeCount(s.new_users_30d),
      pending_deletions: toSafeCount(s.pending_deletions),
      dau: toSafeCount(s.dau),
      wau: toSafeCount(s.wau),
      mau: toSafeCount(s.mau),
      excluded_admins: toSafeCount(s.excluded_admins),
      excluded_bots: toSafeCount(s.excluded_bots),
    },
    daily_signups_30d: dailyRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        date: typeof item.date === "string" ? item.date : "",
        count: toSafeCount(item.count),
      })),
    games_ranking: gamesRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        game_id: typeof item.game_id === "string" ? item.game_id : "",
        game_name: typeof item.game_name === "string" ? item.game_name : "",
        default_icon_url: typeof item.default_icon_url === "string" ? item.default_icon_url : null,
        subscriber_count: toSafeCount(item.subscriber_count),
        character_user_count: toSafeCount(item.character_user_count),
      })),
  }
}

export function isMissingAdminStatsRpcError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false
  if (error.code === "42883" || error.code === "PGRST202") return true
  const msg = (error.message ?? "").toLowerCase()
  return (
    msg.includes("get_admin_user_stats") &&
    (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find"))
  )
}

export function formatKstDateTime(iso: string): string {
  if (!iso) return "-"
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return "-"
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(parsed)
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  const hour = map.hour === "24" ? "00" : map.hour
  return `${map.year}-${map.month}-${map.day} ${hour}:${map.minute} KST`
}

export function formatSharePercent(count: number, total: number): string {
  if (total <= 0 || count <= 0) return "0%"
  const pct = Math.round((count / total) * 1000) / 10
  return `${pct}%`
}

/**
 * Picks weekly (7-day) X-axis ticks counting backward from the last date
 * so the latest date is always included as the final tick.
 */
export function buildWeeklyChartTicks(labels: string[]): string[] {
  if (labels.length === 0) return []
  const picked: string[] = []
  for (let i = labels.length - 1; i >= 0; i -= 7) {
    picked.unshift(labels[i])
  }
  return picked
}
