// R146: 경로 → 사용 통계 화면 키 고정 별칭 표(동적 세그먼트·쿼리 수집 금지, 명세 §4.1).
const USAGE_SCREEN_ALIASES: Readonly<Record<string, string>> = {
  "/dashboard": "screen:calendar",
  "/dashboard/expenses": "screen:expenses",
  "/dashboard/games": "screen:games",
  "/dashboard/characters": "screen:characters",
  "/dashboard/settings": "screen:settings",
}

/** Returns the fixed screen key for a pathname, or null when the page is not a tracked screen. */
export function getUsageScreenKey(pathname: string | null | undefined): string | null {
  if (!pathname) return null
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  return USAGE_SCREEN_ALIASES[normalized] ?? null
}
