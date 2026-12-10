import { describe, expect, it } from "vitest"
import {
  formatDwellDuration,
  groupTabsByScreen,
  isLowSample,
  isMissingAdminUsageStatsRpcError,
  parseAdminUsageStats,
} from "./admin-usage-stats"

const SAMPLE = {
  generated_at: "2026-12-10T10:00:00Z",
  kst_today: "2026-12-10",
  period_days: 30,
  period_start: "2026-11-11",
  active_tracked_users: 18,
  screens: [{ key: "screen:calendar", label: "캘린더", views: 812, unique_users: 17, total_dwell_ms: 9120000, avg_dwell_ms_per_user_day: 95000 }],
  tabs: [
    { key: "tab:expenses.expenses", label: "지출 > 지출 내역", views: 72, unique_users: 9 },
    { key: "tab:expenses.subscriptions", label: "지출 > 정기 구독", views: 28, unique_users: 2 },
  ],
  buttons: [{ key: "btn:expense.add", label: "지출 추가", clicks: 233, unique_users: 15 }],
  unused_buttons: [{ key: "btn:export.csv", label: "CSV 내보내기" }],
  by_platform: [{ platform: "desktop", views: 300, unique_users: 6 }],
}

describe("parseAdminUsageStats", () => {
  it("정상 응답을 파싱하고 수단을 web·desktop·mobile_pwa 순으로 채움", () => {
    const parsed = parseAdminUsageStats(SAMPLE)
    expect(parsed?.screens[0].avg_dwell_ms_per_user_day).toBe(95000)
    expect(parsed?.buttons[0].clicks).toBe(233)
    expect(parsed?.unused_buttons).toEqual([{ key: "btn:export.csv", label: "CSV 내보내기" }])
    expect(parsed?.by_platform.map((p) => [p.platform, p.views])).toEqual([
      ["web", 0],
      ["desktop", 300],
      ["mobile_pwa", 0],
    ])
  })

  it("배열 필드가 null이면 빈 배열로 처리함", () => {
    const parsed = parseAdminUsageStats({ ...SAMPLE, screens: null, tabs: null, buttons: null, unused_buttons: null })
    expect(parsed?.screens).toEqual([])
    expect(parsed?.buttons).toEqual([])
  })

  it("음수·비수치 값은 0으로, 키 없는 행은 건너뜀", () => {
    const parsed = parseAdminUsageStats({
      ...SAMPLE,
      screens: [{ key: "screen:games", label: "게임", views: -3, unique_users: "x" }, { label: "키없음" }],
    })
    expect(parsed?.screens).toHaveLength(1)
    expect(parsed?.screens[0]).toMatchObject({ views: 0, unique_users: 0, total_dwell_ms: 0 })
  })

  it("형식이 잘못되면 null", () => {
    expect(parseAdminUsageStats(null)).toBeNull()
    expect(parseAdminUsageStats([])).toBeNull()
    expect(parseAdminUsageStats({ ...SAMPLE, screens: "oops" })).toBeNull()
    expect(parseAdminUsageStats({ ...SAMPLE, tabs: [1] })).toBeNull()
  })
})

describe("isMissingAdminUsageStatsRpcError", () => {
  it("42883·PGRST202·함수 없음 메시지를 감지함", () => {
    expect(isMissingAdminUsageStatsRpcError({ code: "42883" })).toBe(true)
    expect(isMissingAdminUsageStatsRpcError({ code: "PGRST202" })).toBe(true)
    expect(
      isMissingAdminUsageStatsRpcError({ message: "Could not find the function public.get_admin_usage_stats" }),
    ).toBe(true)
    expect(isMissingAdminUsageStatsRpcError({ code: "42501", message: "forbidden" })).toBe(false)
    expect(isMissingAdminUsageStatsRpcError(null)).toBe(false)
  })
})

describe("formatDwellDuration·isLowSample·groupTabsByScreen", () => {
  it("체류 시간을 한국어로 표기함", () => {
    expect(formatDwellDuration(0)).toBe("0초")
    expect(formatDwellDuration(45000)).toBe("45초")
    expect(formatDwellDuration(150000)).toBe("2분 30초")
    expect(formatDwellDuration(3900000)).toBe("1시간 5분")
  })

  it("사용자 3명 미만이면 표본 적음", () => {
    expect(isLowSample(2)).toBe(true)
    expect(isLowSample(3)).toBe(false)
  })

  it("탭을 화면별로 묶고 비율을 계산함", () => {
    const groups = groupTabsByScreen(parseAdminUsageStats(SAMPLE)!.tabs)
    expect(groups).toHaveLength(1)
    expect(groups[0].screenKey).toBe("expenses")
    expect(groups[0].tabs.map((t) => t.sharePercent)).toEqual([72, 28])
  })
})
