import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { cloneElement, type ReactElement } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  MISSING_ADMIN_STATS_RPC_MESSAGE,
  MISSING_CLIENT_PLATFORM_STATS_MESSAGE,
  MISSING_DAILY_ACTIVE_STATS_MESSAGE,
  MISSING_GUEST_STATS_MESSAGE,
} from "@/lib/admin-user-stats"
import { OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"

const { rpcMock, useAuthMock, isOfflineMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  useAuthMock: vi.fn(),
  isOfflineMock: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: { rpc: rpcMock },
}))

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => useAuthMock(),
}))

vi.mock("@/lib/offline-guard", async () => {
  const actual = await vi.importActual<typeof import("@/lib/offline-guard")>("@/lib/offline-guard")
  return {
    ...actual,
    isOffline: () => isOfflineMock(),
  }
})

vi.mock("@/components/ui/game-icon", () => ({
  GameIcon: ({ alt }: { alt: string }) => <span data-testid="game-icon">{alt}</span>,
}))

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts")
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width: number; height: number }> }) =>
      cloneElement(children, { width: 600, height: 240 }),
  }
})

vi.mock("./usage-stats-section", () => ({
  UsageStatsSection: () => <div data-testid="usage-stats-section" />,
}))

import AdminStatsPage from "./page"

const SAMPLE_STATS = {
  generated_at: "2026-12-06T03:20:00.000Z",
  kst_today: "2026-12-06",
  summary: {
    total_users: 40,
    new_users_today: 2,
    new_users_7d: 8,
    new_users_30d: 16,
    pending_deletions: 1,
    dau: 10,
    wau: 20,
    mau: 30,
    excluded_admins: 1,
    excluded_bots: 2,
    tracked_platform_users: 35,
  },
  daily_signups_30d: Array.from({ length: 30 }, (_, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, "0")}`,
    count: i === 29 ? 2 : 0,
  })),
  games_ranking: [
    {
      game_id: "g1",
      game_name: "원신",
      default_icon_url: null,
      subscriber_count: 25,
      character_user_count: 15,
    },
    {
      game_id: "g2",
      game_name: "스타레일",
      default_icon_url: "/assets/games/star_rail.png",
      subscriber_count: 10,
      character_user_count: 4,
    },
  ],
  client_platforms: [
    { platform: "web", total_users: 28, active_users_30d: 20 },
    { platform: "desktop", total_users: 12, active_users_30d: 9 },
    { platform: "mobile_pwa", total_users: 6, active_users_30d: 4 },
  ],
}

describe("AdminStatsPage (134-9)", () => {
  beforeEach(() => {
    rpcMock.mockReset()
    isOfflineMock.mockReset().mockReturnValue(false)
    useAuthMock.mockReturnValue({
      user: { id: "admin-1" },
      role: "admin",
      isLoading: false,
    })
  })

  it("마운트 시 get_admin_user_stats를 1회 호출해 4개 섹션과 제외 계정 각주를 렌더링하고 새로고침으로 재조회한다", async () => {
    rpcMock.mockResolvedValue({ data: SAMPLE_STATS, error: null })

    render(<AdminStatsPage />)

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledTimes(1)
      expect(rpcMock).toHaveBeenCalledWith("get_admin_user_stats")
    })

    expect(await screen.findByText("기준: 2026-12-06 12:20 KST")).toBeInTheDocument()
    expect(screen.getByText("40명")).toBeInTheDocument()
    expect(screen.getByText("10명")).toBeInTheDocument()
    expect(screen.getByText("25%")).toBeInTheDocument()
    expect(screen.getByLabelText("최근 30일 일별 신규 가입 추이 차트")).toBeInTheDocument()
    expect(screen.getByText("원신")).toBeInTheDocument()
    const iconWrapper = screen.getByText("원신 아이콘").parentElement
    expect(iconWrapper).toHaveClass("h-7", "w-7", "shrink-0")
    expect(screen.getByText("구독 25명 (62.5%)")).toBeInTheDocument()
    expect(screen.getByText("캐릭터 등록 15명")).toBeInTheDocument()
    expect(
      screen.getByText(/제외 계정: 관리자 1명 · 시뮬레이션 봇 2명 · 탈퇴 처리 1명/),
    ).toBeInTheDocument()
    expect(screen.getByText("웹 브라우저")).toBeInTheDocument()
    expect(screen.getByText("28명")).toBeInTheDocument()
    expect(screen.getByText("최근 30일 활성 20명")).toBeInTheDocument()
    expect(
      screen.getByText(/수단 확인 유저 35명 \/ 총 가입자 40명 \(업데이트 후 미접속 5명\)/),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "새로고침" }))
    await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(2))
  })

  it("R134 구버전 응답(client_platforms 없음)에서도 기존 섹션을 유지하고 R135 안내 문구를 표시한다", async () => {
    const legacy = {
      ...SAMPLE_STATS,
      summary: { ...SAMPLE_STATS.summary },
    } as Record<string, unknown>
    delete legacy.client_platforms
    rpcMock.mockResolvedValue({ data: legacy, error: null })

    render(<AdminStatsPage />)

    await waitFor(() => {
      expect(screen.getByText(MISSING_CLIENT_PLATFORM_STATS_MESSAGE)).toBeInTheDocument()
    })
    expect(screen.getByText("40명")).toBeInTheDocument()
    expect(screen.getByText("원신")).toBeInTheDocument()
  })

  it("R139 게스트 vs 로그인 비율 막대와 최근 30일 게스트 접속 수단 분포를 렌더링한다 (139-8)", async () => {
    rpcMock.mockResolvedValue({
      data: {
        ...SAMPLE_STATS,
        guest_stats: {
          dau: 6,
          wau: 20,
          mau: 40,
          tracked_guests_90d: 55,
          platforms_30d: [
            { platform: "web", active_guests_30d: 30, total_guests_90d: 40 },
            { platform: "desktop", active_guests_30d: 4, total_guests_90d: 5 },
            { platform: "mobile_pwa", active_guests_30d: 6, total_guests_90d: 10 },
          ],
        },
      },
      error: null,
    })

    render(<AdminStatsPage />)

    const section = await screen.findByRole("region", { name: "게스트 및 로그인 접속 비율" })
    // 오늘: 게스트 6 vs 로그인 summary.dau
    const today = within(section).getByTestId("guest-ratio-dau")
    expect(within(today).getByText(/게스트 6명/)).toBeInTheDocument()
    expect(within(today).getByText(/로그인 \d+명/)).toBeInTheDocument()
    expect(within(section).getByTestId("guest-ratio-wau")).toHaveTextContent("게스트 20명")
    expect(within(section).getByTestId("guest-ratio-mau")).toHaveTextContent("게스트 40명")
    expect(within(section).getByTestId("guest-platform-web")).toHaveTextContent("30명")
    expect(within(section).getByTestId("guest-platform-web")).toHaveTextContent("75%")
    expect(within(section).getByTestId("guest-platform-desktop")).toHaveTextContent("Windows 데스크톱 앱")
    expect(within(section).getByText(/게스트 기기 55대/)).toBeInTheDocument()
    expect(screen.queryByText(MISSING_GUEST_STATS_MESSAGE)).toBeNull()
  })

  it("guest_stats가 없는 구버전 응답에서는 기존 섹션을 유지하고 R139 안내 배너를 표시한다 (139-8)", async () => {
    rpcMock.mockResolvedValue({ data: SAMPLE_STATS, error: null })

    render(<AdminStatsPage />)

    expect(await screen.findByText(MISSING_GUEST_STATS_MESSAGE)).toBeInTheDocument()
    expect(screen.getByText("원신")).toBeInTheDocument()
    expect(screen.getByText("웹 브라우저")).toBeInTheDocument()
  })

  it("일별 접속·신규 가입 추이를 선 그래프로 그리고 기록 시작 전 날짜는 잇지 않는다 (R179)", async () => {
    const active = SAMPLE_STATS.daily_signups_30d.map((point, i) => ({ date: point.date, count: i < 10 ? null : i }))
    rpcMock.mockResolvedValue({ data: { ...SAMPLE_STATS, daily_active_users_30d: active }, error: null })

    render(<AdminStatsPage />)

    const activeChart = await screen.findByLabelText("최근 30일 일별 접속 추이 차트")
    const signupChart = screen.getByLabelText("최근 30일 일별 신규 가입 추이 차트")
    expect(activeChart.querySelectorAll("path.recharts-line-curve")).toHaveLength(1)
    expect(signupChart.querySelectorAll("path.recharts-line-curve")).toHaveLength(1)
    expect(document.querySelector(".recharts-bar")).toBeNull()
    expect(activeChart.querySelectorAll("circle")).toHaveLength(20)
    expect(signupChart.querySelectorAll("circle")).toHaveLength(30)
    expect(screen.getByText("2026-11-11부터 기록이 있음 (그 전은 집계 자료 없음)")).toBeInTheDocument()
    expect(screen.queryByText(MISSING_DAILY_ACTIVE_STATS_MESSAGE)).toBeNull()
  })

  it("가장 많은 날이 오늘과 붙어 있으면 그 숫자를 점 왼쪽으로 옮겨 겹치지 않게 한다 (R179)", async () => {
    const withPeakAt = (peak: number) =>
      SAMPLE_STATS.daily_signups_30d.map((point, i) => ({ date: point.date, count: i === peak ? 131 : 100 }))
    rpcMock.mockResolvedValueOnce({ data: { ...SAMPLE_STATS, daily_active_users_30d: withPeakAt(28) }, error: null })
    render(<AdminStatsPage />)
    const chart = await screen.findByLabelText("최근 30일 일별 접속 추이 차트")
    expect(within(chart).getByText("131")).toHaveAttribute("text-anchor", "end")

    rpcMock.mockResolvedValueOnce({ data: { ...SAMPLE_STATS, daily_active_users_30d: withPeakAt(10) }, error: null })
    fireEvent.click(screen.getByRole("button", { name: "새로고침" }))
    await waitFor(() => expect(within(chart).getByText("131")).toHaveAttribute("text-anchor", "middle"))
  })

  it("R179 미적용 응답은 접속 추이 자리에만 안내하고, 기록이 전혀 없으면 빈 상태를 표시한다", async () => {
    rpcMock.mockResolvedValueOnce({ data: SAMPLE_STATS, error: null })
    render(<AdminStatsPage />)
    expect(await screen.findByText(MISSING_DAILY_ACTIVE_STATS_MESSAGE)).toBeInTheDocument()
    expect(screen.getByLabelText("최근 30일 일별 신규 가입 추이 차트")).toBeInTheDocument()

    rpcMock.mockResolvedValueOnce({
      data: {
        ...SAMPLE_STATS,
        daily_active_users_30d: SAMPLE_STATS.daily_signups_30d.map((point) => ({ date: point.date, count: null })),
      },
      error: null,
    })
    fireEvent.click(screen.getByRole("button", { name: "새로고침" }))
    expect(await screen.findByText("최근 30일간 접속 기록이 없음.")).toBeInTheDocument()
    expect(screen.queryByLabelText("최근 30일 일별 접속 추이 차트")).toBeNull()
  })

  it("미적용 RPC(42883 / PGRST202) 오류 시 전용 안내 배너를 표시한다", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function" },
    })

    render(<AdminStatsPage />)

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(MISSING_ADMIN_STATS_RPC_MESSAGE)
    })
  })

  it("일반 RPC 오류와 오프라인 상태, 0명/0게임 빈 상태를 안전하게 표시한다", async () => {
    isOfflineMock.mockReturnValue(true)
    render(<AdminStatsPage />)
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(OFFLINE_WRITE_MESSAGE)
    })
    expect(rpcMock).not.toHaveBeenCalled()

    isOfflineMock.mockReturnValue(false)
    rpcMock.mockResolvedValueOnce({
      data: {
        generated_at: "2026-12-06T03:20:00.000Z",
        kst_today: "2026-12-06",
        summary: {
          total_users: 0,
          new_users_today: 0,
          new_users_7d: 0,
          new_users_30d: 0,
          pending_deletions: 0,
          dau: 0,
          wau: 0,
          mau: 0,
          excluded_admins: 0,
          excluded_bots: 0,
        },
        daily_signups_30d: [{ date: "2026-12-06", count: 0 }],
        games_ranking: [],
      },
      error: null,
    })

    fireEvent.click(screen.getByRole("button", { name: "새로고침" }))

    await waitFor(() => {
      expect(screen.getByText("승인된 게임이 없습니다.")).toBeInTheDocument()
      expect(screen.getByText("최근 30일간 신규 가입자가 없습니다.")).toBeInTheDocument()
    })
  })
})
