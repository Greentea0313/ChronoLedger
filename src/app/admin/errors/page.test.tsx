import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { rpcMock, useAuthMock } = vi.hoisted(() => ({ rpcMock: vi.fn(), useAuthMock: vi.fn() }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { rpc: rpcMock } }))
vi.mock("@/lib/auth-context", () => ({ useAuth: () => useAuthMock() }))

import AdminErrorsPage from "./page"

const REPORT = {
  generated_at: "2027-01-02T00:30:00Z",
  period_start: "2026-12-27",
  webhook_configured: true,
  webhook_last_sent_at: "2027-01-02T00:20:00Z",
  client_event_total: 3,
  errors: [
    {
      source: "job", origin: "chronoledger-subscription-daily", name: "SQLSTATE 23514", message: "자동 확정: 실패",
      events: 1, last_seen_at: "2027-01-01T23:50:00Z", locations: [], platforms: [], versions: [],
    },
    {
      source: "client", origin: "/games/:id", name: "TypeError", message: "x is not a function",
      events: 3, last_seen_at: "2027-01-01T10:00:00Z", locations: ["app/games/page-1.js:1:2"], platforms: ["web"], versions: ["0.9.0"],
    },
  ],
  jobs: [
    { name: "chronoledger-push-retry", last_run_at: "2027-01-02T00:25:00Z", last_success_at: null, failed_runs: 2, last_error: "ERROR:  boom" },
    { name: "chronoledger-new-job", last_run_at: null, last_success_at: null, failed_runs: 0, last_error: null },
  ],
}

describe("AdminErrorsPage", () => {
  beforeEach(() => {
    rpcMock.mockReset().mockResolvedValue({ data: REPORT, error: null })
    useAuthMock.mockReturnValue({ user: { id: "a" }, role: "admin", isLoading: false })
  })

  it("separates screen errors from job failures and reloads per period", async () => {
    render(<AdminErrorsPage />)
    const client = await screen.findByRole("region", { name: "화면 오류" })
    expect(within(client).getByText("x is not a function")).toBeInTheDocument()
    expect(within(client).queryByText("자동 확정: 실패")).toBeNull()
    const jobs = screen.getByRole("region", { name: "예약 작업" })
    expect(within(jobs).getByText("자동 확정: 실패")).toBeInTheDocument()
    expect(within(jobs).getByText("푸시 재전송")).toBeInTheDocument()
    expect(within(jobs).getByText("ERROR: boom")).toBeInTheDocument()
    expect(within(jobs).getByText("chronoledger-new-job")).toBeInTheDocument()
    expect(rpcMock).toHaveBeenCalledWith("get_admin_error_report", { p_days: 7 })

    fireEvent.click(screen.getByRole("button", { name: "30일" }))
    await waitFor(() => expect(rpcMock).toHaveBeenLastCalledWith("get_admin_error_report", { p_days: 30 }))
  })

  it("explains that the migration is needed", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "x" } })
    render(<AdminErrorsPage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("DB 업데이트(R164)")
  })

  it("does not query for a non-admin", () => {
    useAuthMock.mockReturnValue({ user: { id: "u" }, role: "user", isLoading: false })
    render(<AdminErrorsPage />)
    expect(rpcMock).not.toHaveBeenCalled()
  })
})
