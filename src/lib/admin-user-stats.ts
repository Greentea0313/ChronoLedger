import type { ClientPlatform } from "@/lib/client-platform"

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
  tracked_platform_users: number | null
}

export interface AdminClientPlatformStat {
  platform: ClientPlatform
  total_users: number
  active_users_30d: number
}

export interface AdminGuestPlatformStat {
  platform: ClientPlatform
  active_guests_30d: number
  total_guests_90d: number
}

export interface AdminGuestStats {
  dau: number
  wau: number
  mau: number
  tracked_guests_90d: number
  platforms_30d: AdminGuestPlatformStat[]
}

export interface AdminDailyCountPoint {
  date: string
  /** null이면 그날은 집계 자료가 없음(0명과 다름). */
  count: number | null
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
  daily_signups_30d: AdminDailyCountPoint[]
  /** R179 미적용 DB이면 null. */
  daily_active_users_30d: AdminDailyCountPoint[] | null
  games_ranking: AdminGameRankingItem[]
  client_platforms: AdminClientPlatformStat[] | null
  guest_stats: AdminGuestStats | null
}

export const MISSING_ADMIN_STATS_RPC_MESSAGE =
  "DB 업데이트(R134) 적용 후 유저 통계를 조회할 수 있습니다."

export const MISSING_CLIENT_PLATFORM_STATS_MESSAGE =
  "DB 업데이트(R135) 적용 후 접속 수단별 통계를 조회할 수 있습니다."

export const MISSING_GUEST_STATS_MESSAGE =
  "DB 업데이트(R139) 적용 후 게스트·로그인 접속 비율을 조회할 수 있습니다."

export const MISSING_DAILY_ACTIVE_STATS_MESSAGE =
  "DB 업데이트(R179) 적용 후 일별 접속 추이를 조회할 수 있음."

export const CLIENT_PLATFORM_LABELS: Record<ClientPlatform, string> = {
  web: "웹 브라우저",
  desktop: "Windows 데스크톱 앱",
  mobile_pwa: "모바일 PWA (Android · iOS)",
}

const CLIENT_PLATFORM_ORDER: ClientPlatform[] = ["web", "desktop", "mobile_pwa"]

function toSafeCount(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return 0
  return Math.trunc(num)
}

function parseGuestStats(raw: unknown): AdminGuestStats | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const g = raw as Record<string, unknown>
  const byPlatform = new Map<ClientPlatform, AdminGuestPlatformStat>()
  if (Array.isArray(g.platforms_30d)) {
    for (const item of g.platforms_30d) {
      if (!item || typeof item !== "object") continue
      const row = item as Record<string, unknown>
      const p = row.platform
      if (p === "web" || p === "desktop" || p === "mobile_pwa") {
        byPlatform.set(p, {
          platform: p,
          active_guests_30d: toSafeCount(row.active_guests_30d),
          total_guests_90d: toSafeCount(row.total_guests_90d),
        })
      }
    }
  }
  return {
    dau: toSafeCount(g.dau),
    wau: toSafeCount(g.wau),
    mau: toSafeCount(g.mau),
    tracked_guests_90d: toSafeCount(g.tracked_guests_90d),
    platforms_30d: CLIENT_PLATFORM_ORDER.map(
      (platform) => byPlatform.get(platform) ?? { platform, active_guests_30d: 0, total_guests_90d: 0 },
    ),
  }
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
  const platformsRaw = Array.isArray(record.client_platforms) ? record.client_platforms : null

  let parsedPlatforms: AdminClientPlatformStat[] | null = null
  if (platformsRaw) {
    const byPlatform = new Map<ClientPlatform, AdminClientPlatformStat>()
    for (const item of platformsRaw) {
      if (!item || typeof item !== "object") continue
      const row = item as Record<string, unknown>
      const p = row.platform
      if (p === "web" || p === "desktop" || p === "mobile_pwa") {
        byPlatform.set(p, {
          platform: p,
          total_users: toSafeCount(row.total_users),
          active_users_30d: toSafeCount(row.active_users_30d),
        })
      }
    }
    parsedPlatforms = CLIENT_PLATFORM_ORDER.map(
      (platform) => byPlatform.get(platform) ?? { platform, total_users: 0, active_users_30d: 0 },
    )
  }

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
      tracked_platform_users:
        s.tracked_platform_users === undefined || s.tracked_platform_users === null
          ? null
          : toSafeCount(s.tracked_platform_users),
    },
    daily_signups_30d: dailyRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        date: typeof item.date === "string" ? item.date : "",
        count: toSafeCount(item.count),
      })),
    daily_active_users_30d: Array.isArray(record.daily_active_users_30d)
      ? record.daily_active_users_30d
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
          .map((item) => ({
            date: typeof item.date === "string" ? item.date : "",
            count: item.count === null || item.count === undefined ? null : toSafeCount(item.count),
          }))
      : null,
    games_ranking: gamesRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        game_id: typeof item.game_id === "string" ? item.game_id : "",
        game_name: typeof item.game_name === "string" ? item.game_name : "",
        default_icon_url: typeof item.default_icon_url === "string" ? item.default_icon_url : null,
        subscriber_count: toSafeCount(item.subscriber_count),
        character_user_count: toSafeCount(item.character_user_count),
      })),
    client_platforms: parsedPlatforms,
    guest_stats: parseGuestStats(record.guest_stats),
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
