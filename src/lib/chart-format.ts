export function formatAmountAxisTick(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  if (value === 0) return "0"

  const absoluteValue = Math.abs(value)
  if (Number.isInteger(value) && absoluteValue >= 10_000 && value % 1_000 === 0) {
    return `${Number((value / 10_000).toFixed(1))}만`
  }
  if (Number.isInteger(value) && absoluteValue >= 1_000 && value % 1_000 === 0) {
    return `${value / 1_000}천`
  }

  return value.toLocaleString("ko-KR")
}

export function getGameTooltipLabel(label: unknown, games: ReadonlyArray<{ key: string; name: string }>): string {
  return games.find((game) => game.key === String(label))?.name ?? "게임 미연결"
}

/** 점 위 금액 라벨. 1만 원 이상은 소수 한 자리 "만" 단위로 줄임(정확한 금액은 툴팁). */
export function formatAmountPointLabel(value: number): string {
  if (Math.abs(value) >= 10_000) return `${Number((value / 10_000).toFixed(1)).toLocaleString("ko-KR")}만`
  return value.toLocaleString("ko-KR")
}

/** 전월 대비 표시 문구. 비교 대상이 없으면 null. */
export function formatMonthChange(change: number | null, percent: number | null): string | null {
  if (change === null) return null
  if (change === 0) return "변동 없음"
  const arrow = change > 0 ? "▲" : "▼"
  return percent === null ? `${arrow} ${formatAmountPointLabel(Math.abs(change))}` : `${arrow} ${Math.abs(percent)}%`
}
