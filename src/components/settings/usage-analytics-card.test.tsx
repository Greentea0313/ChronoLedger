import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { maybeSingle, rpc, startUsageTracking, stopUsageTracking, isOffline } = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  startUsageTracking: vi.fn(),
  stopUsageTracking: vi.fn(),
  isOffline: vi.fn(),
}))
vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    rpc,
  },
}))
vi.mock("@/lib/usage-tracker", () => ({ startUsageTracking, stopUsageTracking }))
vi.mock("@/lib/offline-guard", () => ({ isOffline, OFFLINE_WRITE_MESSAGE: "오프라인" }))

import { UsageAnalyticsCard } from "./usage-analytics-card"

describe("UsageAnalyticsCard (R146)", () => {
  beforeEach(() => {
    maybeSingle.mockReset().mockResolvedValue({ data: { usage_analytics_opt_out: false }, error: null })
    rpc.mockReset().mockResolvedValue({ data: true, error: null })
    startUsageTracking.mockReset().mockResolvedValue(true)
    stopUsageTracking.mockReset()
    isOffline.mockReset().mockReturnValue(false)
  })

  it("고지 문구·개인정보 링크와 켜짐 상태 스위치를 보인다", async () => {
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(screen.getByText(/입력한 금액·메모·게임 정보와 IP·기기 고유 식별정보는 수집하지 않음/)).toBeTruthy()
    expect(screen.getByText(/즉시 모두 삭제됨/)).toBeTruthy()
    expect(screen.getByRole("link", { name: "개인정보 안내 보기" })).toHaveAttribute("href", "/privacy")
  })

  it("끄면 RPC(p_opt_out=true)를 부르고 수집기를 정지한다", async () => {
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    fireEvent.click(toggle)
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_usage_analytics_opt_out", { p_opt_out: true }))
    await waitFor(() => expect(stopUsageTracking).toHaveBeenCalledTimes(1))
    expect(toggle).toHaveAttribute("aria-checked", "false")
    expect(startUsageTracking).not.toHaveBeenCalled()
  })

  it("꺼진 상태에서 켜면 RPC(p_opt_out=false) 뒤 수집기를 시작한다", async () => {
    maybeSingle.mockResolvedValue({ data: { usage_analytics_opt_out: true }, error: null })
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"))
    fireEvent.click(toggle)
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_usage_analytics_opt_out", { p_opt_out: false }))
    await waitFor(() => expect(startUsageTracking).toHaveBeenCalledWith("u1"))
  })

  it("RPC 실패 시 상태를 바꾸지 않고 수집기를 건드리지 않는다", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "denied" } })
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    fireEvent.click(toggle)
    expect(await screen.findByRole("alert")).toHaveTextContent("저장하지 못했습니다")
    expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(stopUsageTracking).not.toHaveBeenCalled()
  })

  it("오프라인이면 RPC를 부르지 않는다", async () => {
    isOffline.mockReturnValue(true)
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    fireEvent.click(toggle)
    expect(await screen.findByRole("alert")).toHaveTextContent("오프라인")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("미적용 DB(42703)면 스위치를 비활성화하고 안내한다", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { code: "42703", message: "no column" } })
    render(<UsageAnalyticsCard userId="u1" />)
    const toggle = await screen.findByRole("switch", { name: "사용 통계 수집" })
    await waitFor(() => expect(screen.getByText(/DB 업데이트\(R146\)/)).toBeTruthy())
    expect(toggle).toBeDisabled()
  })
})
