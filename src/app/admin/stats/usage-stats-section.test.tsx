import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { MISSING_ADMIN_USAGE_STATS_MESSAGE } from "@/lib/admin-usage-stats"

const { rpcMock, isOfflineMock } = vi.hoisted(() => ({ rpcMock: vi.fn(), isOfflineMock: vi.fn() }))

vi.mock("@/lib/supabase/client", () => ({ supabase: { rpc: rpcMock } }))
vi.mock("@/lib/offline-guard", async () => {
  const actual = await vi.importActual<typeof import("@/lib/offline-guard")>("@/lib/offline-guard")
  return { ...actual, isOffline: () => isOfflineMock() }
})

import { UsageStatsSection } from "./usage-stats-section"

const SAMPLE = {
  generated_at: "2026-12-10T10:00:00Z",
  kst_today: "2026-12-10",
  period_days: 30,
  period_start: "2026-11-11",
  active_tracked_users: 18,
  screens: [
    { key: "screen:calendar", label: "캘린더", views: 812, unique_users: 17, total_dwell_ms: 9120000, avg_dwell_ms_per_user_day: 95000 },
    { key: "screen:games", label: "게임", views: 5, unique_users: 2, total_dwell_ms: 60000, avg_dwell_ms_per_user_day: 30000 },
  ],
  tabs: [
    { key: "tab:expenses.expenses", label: "지출 > 지출 내역", views: 72, unique_users: 9 },
    { key: "tab:expenses.subscriptions", label: "지출 > 정기 구독", views: 28, unique_users: 9 },
  ],
  buttons: [{ key: "btn:expense.add", label: "지출 추가", clicks: 233, unique_users: 15 }],
  unused_buttons: [{ key: "btn:export.csv", label: "CSV 내보내기" }],
  by_platform: [
    { platform: "web", views: 400, unique_users: 12 },
    { platform: "desktop", views: 300, unique_users: 6 },
    { platform: "mobile_pwa", views: 100, unique_users: 2 },
  ],
}

describe("UsageStatsSection", () => {
  beforeEach(() => {
    rpcMock.mockReset()
    isOfflineMock.mockReset()
    isOfflineMock.mockReturnValue(false)
    rpcMock.mockResolvedValue({ data: SAMPLE, error: null })
  })

  it("기본 30일로 조회하고 화면·탭·버튼·수단을 표시함", async () => {
    render(<UsageStatsSection />)
    await waitFor(() => expect(rpcMock).toHaveBeenCalledWith("get_admin_usage_stats", { p_days: 30 }))
    const calendar = await screen.findByTestId("usage-screen-screen:calendar")
    expect(within(calendar).getByText("17명")).toBeInTheDocument()
    expect(within(calendar).getByText("1분 35초")).toBeInTheDocument()
    expect(within(calendar).queryByText("표본 적음")).not.toBeInTheDocument()
    expect(within(screen.getByTestId("usage-screen-screen:games")).getByText("표본 적음")).toBeInTheDocument()
    const group = screen.getByTestId("usage-tab-group-expenses")
    expect(within(group).getByText(/72% · 72회/)).toBeInTheDocument()
    expect(within(group).getByText(/28% · 28회/)).toBeInTheDocument()
    expect(screen.getByTestId("usage-button-btn:expense.add")).toHaveTextContent("233")
    expect(screen.getByTestId("usage-unused-buttons")).toHaveTextContent("CSV 내보내기")
    expect(within(screen.getByTestId("usage-platform-web")).getByText("50%")).toBeInTheDocument()
    expect(within(screen.getByTestId("usage-platform-mobile_pwa")).getByText("표본 적음")).toBeInTheDocument()
  })

  it("기간 버튼을 누르면 해당 기간으로 다시 조회함", async () => {
    render(<UsageStatsSection />)
    await screen.findByTestId("usage-meta")
    fireEvent.click(screen.getByRole("button", { name: "7일" }))
    await waitFor(() => expect(rpcMock).toHaveBeenLastCalledWith("get_admin_usage_stats", { p_days: 7 }))
    expect(screen.getByRole("button", { name: "7일" })).toHaveAttribute("aria-pressed", "true")
  })

  it("RPC 미적용(42883)이면 DB 업데이트 안내만 표시함", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { code: "42883", message: "function does not exist" } })
    render(<UsageStatsSection />)
    expect(await screen.findByRole("status")).toHaveTextContent(MISSING_ADMIN_USAGE_STATS_MESSAGE)
    expect(screen.queryByTestId("usage-meta")).not.toBeInTheDocument()
  })

  it("그 외 오류와 형식 오류는 메시지를 표시함", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "forbidden" } })
    const { unmount } = render(<UsageStatsSection />)
    expect(await screen.findByRole("status")).toHaveTextContent("forbidden")
    unmount()
    rpcMock.mockResolvedValueOnce({ data: "bad", error: null })
    render(<UsageStatsSection />)
    expect(await screen.findByRole("status")).toHaveTextContent("형식이 올바르지 않음")
  })

  it("오프라인이면 조회하지 않음", async () => {
    isOfflineMock.mockReturnValue(true)
    render(<UsageStatsSection />)
    expect(await screen.findByRole("status")).toBeInTheDocument()
    expect(rpcMock).not.toHaveBeenCalled()
  })
  it("버튼 상위 20개를 5개씩 4페이지로 나눠 표시함", async () => {
    const buttons = Array.from({ length: 20 }, (_, n) => ({ key: `btn:test.${n}`, label: `버튼${n}`, clicks: 100 - n, unique_users: 10 }))
    rpcMock.mockResolvedValue({ data: { ...SAMPLE, buttons }, error: null })
    render(<UsageStatsSection />)
    expect(await screen.findByTestId("usage-button-btn:test.0")).toBeInTheDocument()
    expect(screen.getByTestId("usage-button-btn:test.4")).toBeInTheDocument()
    expect(screen.queryByTestId("usage-button-btn:test.5")).not.toBeInTheDocument()
    expect(screen.getByText("1 / 4 페이지")).toBeInTheDocument()
    expect(screen.getByLabelText("이전 페이지")).toBeDisabled()
    fireEvent.click(screen.getByLabelText("다음 페이지"))
    expect(screen.getByTestId("usage-button-btn:test.5")).toBeInTheDocument()
    expect(screen.queryByTestId("usage-button-btn:test.0")).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText("다음 페이지"))
    fireEvent.click(screen.getByLabelText("다음 페이지"))
    expect(screen.getByTestId("usage-button-btn:test.19")).toBeInTheDocument()
    expect(screen.getByText("4 / 4 페이지")).toBeInTheDocument()
    expect(screen.getByLabelText("다음 페이지")).toBeDisabled()
  })

  it("버튼이 5개 이하면 페이지 이동 UI를 숨김", async () => {
    render(<UsageStatsSection />)
    await screen.findByTestId("usage-button-btn:expense.add")
    expect(screen.queryByTestId("usage-button-pagination")).not.toBeInTheDocument()
  })
})
