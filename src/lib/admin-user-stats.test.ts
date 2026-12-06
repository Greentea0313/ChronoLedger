import { describe, expect, it } from "vitest"
import {
  buildWeeklyChartTicks,
  formatKstDateTime,
  formatSharePercent,
  isMissingAdminStatsRpcError,
  parseAdminUserStats,
} from "./admin-user-stats"

describe("admin-user-stats helpers (R134)", () => {
  it("유효한 RPC JSONB 응답을 정규화해 파싱한다", () => {
    const parsed = parseAdminUserStats({
      generated_at: "2026-12-06T03:20:00.000Z",
      kst_today: "2026-12-06",
      summary: {
        total_users: 42,
        new_users_today: 2,
        new_users_7d: 7,
        new_users_30d: 15,
        pending_deletions: 1,
        dau: 10,
        wau: 20,
        mau: 30,
        excluded_admins: 1,
        excluded_bots: 2,
        tracked_platform_users: 35,
      },
      daily_signups_30d: [{ date: "2026-12-06", count: 2 }],
      games_ranking: [
        {
          game_id: "g1",
          game_name: "원신",
          default_icon_url: "/assets/games/genshin.png",
          subscriber_count: 25,
          character_user_count: 18,
        },
      ],
      client_platforms: [
        { platform: "mobile_pwa", total_users: 10, active_users_30d: 8 },
        { platform: "web", total_users: 30, active_users_30d: 20 },
      ],
    })

    expect(parsed).not.toBeNull()
    expect(parsed?.summary.total_users).toBe(42)
    expect(parsed?.summary.tracked_platform_users).toBe(35)
    expect(parsed?.daily_signups_30d).toEqual([{ date: "2026-12-06", count: 2 }])
    expect(parsed?.games_ranking[0]).toMatchObject({
      game_name: "원신",
      subscriber_count: 25,
      character_user_count: 18,
    })
    expect(parsed?.client_platforms).toEqual([
      { platform: "web", total_users: 30, active_users_30d: 20 },
      { platform: "desktop", total_users: 0, active_users_30d: 0 },
      { platform: "mobile_pwa", total_users: 10, active_users_30d: 8 },
    ])
  })

  it("R134 구버전 응답(client_platforms 없음)은 null로 하위 호환 파싱한다", () => {
    const legacy = parseAdminUserStats({
      generated_at: "2026-12-06T03:20:00.000Z",
      kst_today: "2026-12-06",
      summary: { total_users: 8 },
    })
    expect(legacy?.client_platforms).toBeNull()
    expect(legacy?.summary.tracked_platform_users).toBeNull()
  })

  it("summary가 누락되거나 비객체면 null을 반환하고 음수·NaN은 0으로 보정한다", () => {
    expect(parseAdminUserStats(null)).toBeNull()
    expect(parseAdminUserStats({})).toBeNull()

    const sanitized = parseAdminUserStats({
      generated_at: "2026-12-06T00:00:00Z",
      kst_today: "2026-12-06",
      summary: { total_users: -5, dau: "abc" },
    })
    expect(sanitized?.summary.total_users).toBe(0)
    expect(sanitized?.summary.dau).toBe(0)
  })

  it("42883 / PGRST202 및 schema cache 미적용 RPC 오류를 식별한다", () => {
    expect(isMissingAdminStatsRpcError({ code: "42883", message: "function does not exist" })).toBe(true)
    expect(isMissingAdminStatsRpcError({ code: "PGRST202", message: "schema cache" })).toBe(true)
    expect(
      isMissingAdminStatsRpcError({
        code: "XX000",
        message: "Could not find the function public.get_admin_user_stats in the schema cache",
      }),
    ).toBe(true)
    expect(isMissingAdminStatsRpcError({ code: "42501", message: "insufficient_privilege" })).toBe(false)
  })

  it("KST 기준 시각 문자열과 가입자 대비 비율, 주간 차트 눈금을 포맷한다", () => {
    expect(formatKstDateTime("2026-12-06T03:20:00.000Z")).toBe("2026-12-06 12:20 KST")
    expect(formatKstDateTime("invalid")).toBe("-")
    expect(formatSharePercent(0, 0)).toBe("0%")
    expect(formatSharePercent(1, 4)).toBe("25%")
    expect(formatSharePercent(1, 3)).toBe("33.3%")

    const thirtyDays = Array.from({ length: 30 }, (_, i) => `D${i + 1}`)
    expect(buildWeeklyChartTicks(thirtyDays)).toEqual(["D2", "D9", "D16", "D23", "D30"])
    expect(buildWeeklyChartTicks([])).toEqual([])
  })
})
