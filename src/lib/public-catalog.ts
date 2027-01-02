// R116: 공개 게임별 일정 페이지용 카탈로그 조회와 표시 범위 계산.
// 빌드 시점 서버 컴포넌트가 쓰므로 supabase-js 싱글턴(브라우저 세션 저장소 전제)을 쓰지 않고, Supabase REST를 anon 키로만 `fetch`한다.
// 공개 범위는 RLS가 강제한다(games: APPROVED, game_schedules: is_official, game_characters: anon 허용 열). service role 키는 쓰지 않는다.

import { getKstToday } from "@/lib/dashboard-date"
import { getScheduleStatus } from "@/lib/schedule-time"

export interface PublicGame {
  id: string
  name: string
  default_icon_url: string | null
}

export interface PublicSchedule {
  id: string
  game_id: string
  title: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  is_rerun: boolean
  start_date: string
  end_date: string
  start_at: string | null
  end_at: string | null
  start_at_estimated: boolean
  end_at_estimated: boolean
  pickup_character_ids: string[]
  updated_at?: string | null
}

export interface PublicCharacterRow {
  id: string
  name: string
  default_icon_url: string | null
}

/** Character id -> display data; the shape `PickupAvatars` takes. Plain object so it can cross to client components. */
export type PublicCharacters = Record<string, { name: string; iconUrl: string | null }>

export function toPublicCharacters(rows: readonly PublicCharacterRow[]): PublicCharacters {
  return Object.fromEntries(rows.map((row) => [row.id, { name: row.name, iconUrl: row.default_icon_url ?? null }]))
}

export const PUBLIC_GAME_COLUMNS = "id,name,default_icon_url"
export const PUBLIC_SCHEDULE_COLUMNS =
  "id,game_id,title,schedule_type,is_rerun,start_date,end_date,start_at,end_at,start_at_estimated,end_at_estimated,pickup_character_ids,updated_at"
export const PUBLIC_CHARACTER_COLUMNS = "id,name,default_icon_url"

const PAGE_SIZE = 1000
const ID_CHUNK = 100

function readConfig(): { baseUrl: string; anonKey: string } {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey) {
    throw new Error("public-catalog: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.")
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ""), anonKey }
}

/** REST 조회 하나. 실패하면 던진다(P9: 빈 공개 페이지를 조용히 배포하지 않는다). */
async function fetchRows<T>(table: string, query: string): Promise<T[]> {
  const { baseUrl, anonKey } = readConfig()
  const rows: T[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${baseUrl}/rest/v1/${table}?${query}&limit=${PAGE_SIZE}&offset=${offset}`
    const response = await fetch(url, { headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` } })
    if (!response.ok) {
      throw new Error(`public-catalog: ${table} request failed with HTTP ${response.status}`)
    }
    const page = (await response.json()) as T[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}

export function fetchPublicGames(): Promise<PublicGame[]> {
  return fetchRows<PublicGame>("games", `select=${PUBLIC_GAME_COLUMNS}&status=eq.APPROVED&order=name.asc,id.asc`)
}

export function fetchPublicSchedules(): Promise<PublicSchedule[]> {
  return fetchRows<PublicSchedule>(
    "game_schedules",
    `select=${PUBLIC_SCHEDULE_COLUMNS}&is_official=eq.true&order=start_date.asc,id.asc`,
  )
}

export async function fetchPublicCharacters(ids: readonly string[]): Promise<PublicCharacters> {
  const characters: PublicCharacters = {}
  const unique = Array.from(new Set(ids))
  for (let i = 0; i < unique.length; i += ID_CHUNK) {
    const chunk = unique.slice(i, i + ID_CHUNK)
    const rows = await fetchRows<PublicCharacterRow>(
      "game_characters",
      `select=${PUBLIC_CHARACTER_COLUMNS}&id=in.(${chunk.join(",")})`,
    )
    Object.assign(characters, toPublicCharacters(rows))
  }
  return characters
}

export interface PublicCatalog {
  games: PublicGame[]
  schedulesByGame: Map<string, PublicSchedule[]>
  characters: PublicCharacters
}

let catalogPromise: Promise<PublicCatalog> | null = null

async function loadCatalog(): Promise<PublicCatalog> {
  const [games, schedules] = await Promise.all([fetchPublicGames(), fetchPublicSchedules()])
  const schedulesByGame = new Map<string, PublicSchedule[]>()
  schedules.forEach((schedule) => {
    const list = schedulesByGame.get(schedule.game_id) ?? []
    list.push(schedule)
    schedulesByGame.set(schedule.game_id, list)
  })
  const characterIds = schedules.flatMap((schedule) => schedule.pickup_character_ids ?? [])
  const characters = await fetchPublicCharacters(characterIds)
  return { games, schedulesByGame, characters }
}

/**
 * CI 전용 옵트아웃: `PUBLIC_CATALOG_ALLOW_EMPTY=1`이면 조회 실패 때 빈 카탈로그로 계속 진행한다.
 * CI는 가짜 Supabase 주소로 빌드하므로 필요하다. 운영·릴리스 빌드에는 이 변수를 두지 않아 P9(조회 실패 = 빌드 실패)가 그대로 적용된다.
 */
export function isEmptyCatalogAllowed(): boolean {
  return process.env.PUBLIC_CATALOG_ALLOW_EMPTY === "1"
}

/** 옵트아웃 빌드에서 카탈로그가 비면 Next가 빈 `generateStaticParams()`를 "없음"으로 보므로 대신 쓰는 자리표시 경로. */
export const EMPTY_CATALOG_PLACEHOLDER_ID = "empty-catalog"

/** 정적 export가 만들 `gameId` 목록. 카탈로그가 비었고 옵트아웃이 켜져 있을 때만 자리표시 경로 1개를 돌려준다. */
export function getStaticGameIds(catalog: Pick<PublicCatalog, "games">): string[] {
  if (catalog.games.length > 0) return catalog.games.map((game) => game.id)
  return isEmptyCatalogAllowed() ? [EMPTY_CATALOG_PLACEHOLDER_ID] : []
}

/** 한 번의 빌드 안에서 여러 페이지가 같은 결과를 쓰도록 첫 조회 결과를 재사용한다. */
export function getPublicCatalog(): Promise<PublicCatalog> {
  if (!catalogPromise) {
    catalogPromise = loadCatalog().catch((cause: unknown) => {
      if (isEmptyCatalogAllowed()) {
        console.warn(
          `[R116] public catalog fetch failed; continuing with an empty catalog because PUBLIC_CATALOG_ALLOW_EMPTY=1: ${
            cause instanceof Error ? cause.message : String(cause)
          }`,
        )
        return { games: [], schedulesByGame: new Map(), characters: {} }
      }
      catalogPromise = null
      throw cause
    })
  }
  return catalogPromise
}

export function resetPublicCatalogCacheForTests(): void {
  catalogPromise = null
}

// ── 표시 범위(P4) ───────────────────────────────────────────────

export interface ScheduleGroups {
  ongoing: PublicSchedule[]
  upcoming: PublicSchedule[]
  recentlyEnded: PublicSchedule[]
}

const RECENT_MONTHS = 3

/** `YYYY-MM-DD`에서 개월 수를 더한다. 대상 달에 없는 날짜면 그 달 마지막 날로 맞춘다. */
export function addMonthsToDateString(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number)
  const total = year * 12 + (month - 1) + months
  const targetYear = Math.floor(total / 12)
  const targetMonth = (total % 12 + 12) % 12
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
  const targetDay = Math.min(day, lastDay)
  return `${String(targetYear).padStart(4, "0")}-${String(targetMonth + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`
}

/**
 * 기준 시각으로 진행 중 → 예정 → 종료 후 3개월 이내로 나눈다. 진행 여부는 앱과 같은 `getScheduleStatus`를 쓴다(R185-04:
 * 시각이 있으면 시각, 없으면 KST 날짜). 종료일이 정확히 3개월 전이면 포함하고, 그보다 하루라도 더 지났으면 뺀다.
 */
export function groupSchedulesByScope(schedules: readonly PublicSchedule[], now: Date): ScheduleGroups {
  const today = getKstToday(now)
  const oldestEnd = addMonthsToDateString(today, -RECENT_MONTHS)
  const ongoing: PublicSchedule[] = []
  const upcoming: PublicSchedule[] = []
  const recentlyEnded: PublicSchedule[] = []
  schedules.forEach((schedule) => {
    const status = getScheduleStatus(schedule, { now, today })
    if (status === "upcoming") upcoming.push(schedule)
    else if (status === "ongoing") ongoing.push(schedule)
    else if (schedule.end_date >= oldestEnd) recentlyEnded.push(schedule)
  })
  const byStart = (a: PublicSchedule, b: PublicSchedule) => a.start_date.localeCompare(b.start_date) || a.id.localeCompare(b.id)
  const byEndDesc = (a: PublicSchedule, b: PublicSchedule) =>
    b.end_date.localeCompare(a.end_date) || a.id.localeCompare(b.id)
  ongoing.sort((a, b) => a.end_date.localeCompare(b.end_date) || a.id.localeCompare(b.id))
  upcoming.sort(byStart)
  recentlyEnded.sort(byEndDesc)
  return { ongoing, upcoming, recentlyEnded }
}

// ── 픽업 요약(R185-09·10) ───────────────────────────────────────

/** Character names of the given pickups without repeats, in order; a pickup with no known character gives its title. */
export function getPickupNames(pickups: readonly PublicSchedule[], characters: PublicCharacters): string[] {
  const names = pickups.flatMap((pickup) => {
    const known = (pickup.pickup_character_ids ?? []).flatMap((id) => (characters[id] ? [characters[id].name] : []))
    return known.length > 0 ? known : [pickup.title]
  })
  return Array.from(new Set(names))
}

export interface PickupSummary {
  ongoingCount: number
  upcomingCount: number
  /** Names of the running pickups, the one that ends first leading. */
  currentNames: string[]
  /** Names of the pickups that share the nearest start date. */
  nextNames: string[]
  /** The running pickup that ends first. */
  endingFirst: PublicSchedule | null
}

export function summarizePickups(schedules: readonly PublicSchedule[], characters: PublicCharacters, now: Date): PickupSummary {
  const { ongoing, upcoming } = groupSchedulesByScope(schedules, now)
  // `ongoing` is ordered by end date only; here an end time decides between pickups that end on the same day.
  const endTime = (schedule: PublicSchedule) => (schedule.end_at ? Date.parse(schedule.end_at) : Number.MAX_SAFE_INTEGER)
  const current = ongoing
    .filter((schedule) => schedule.schedule_type === "PICKUP")
    .sort((a, b) => a.end_date.localeCompare(b.end_date) || endTime(a) - endTime(b))
  const future = upcoming.filter((schedule) => schedule.schedule_type === "PICKUP")
  return {
    ongoingCount: ongoing.length,
    upcomingCount: upcoming.length,
    currentNames: getPickupNames(current, characters),
    nextNames: getPickupNames(future.filter((schedule) => schedule.start_date === future[0].start_date), characters),
    endingFirst: current[0] ?? null,
  }
}

// ── 사이트 주소·OG 이미지(P6·P7) ─────────────────────────────────

/** `NEXT_PUBLIC_SITE_URL`이 있으면 끝 슬래시 없는 오리진, 없으면 null. */
export function getSiteUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (!raw) return null
  try {
    return new URL(raw).origin
  } catch {
    return null
  }
}

/** 아이콘이 `game-assets` 공개 URL일 때만 OG 이미지로 쓴다(`data:`·임의 외부 호스트는 제외). */
export function resolveOgImage(iconUrl: string | null | undefined): string {
  const fallback = "/icons/icon-512.png"
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "")
  if (!iconUrl || !baseUrl) return fallback
  return iconUrl.startsWith(`${baseUrl}/storage/v1/object/public/game-assets/`) ? iconUrl : fallback
}

export function latestUpdatedAt(schedules: readonly PublicSchedule[]): string | undefined {
  const values = schedules.map((schedule) => schedule.updated_at).filter((value): value is string => Boolean(value))
  return values.length > 0 ? values.reduce((a, b) => (a > b ? a : b)) : undefined
}
