import "@testing-library/jest-dom/vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { replaceMock, useAuthMock, syncUserClientPlatformMock, syncTauriCloseToTrayMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  useAuthMock: vi.fn(),
  syncUserClientPlatformMock: vi.fn(),
  syncTauriCloseToTrayMock: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}))

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => useAuthMock(),
}))

vi.mock("@/lib/push-notifications", () => ({
  unsubscribeCurrentDevicePush: vi.fn().mockResolvedValue(undefined),
}))

vi.mock("@/lib/tauri-notifications", () => ({
  syncTauriCloseToTray: () => syncTauriCloseToTrayMock(),
}))

vi.mock("@/lib/client-platform", () => ({
  syncUserClientPlatform: (...args: unknown[]) => syncUserClientPlatformMock(...args),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: { auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } },
}))

vi.mock("@/components/layout/topbar", () => ({
  Topbar: () => <div data-testid="topbar" />,
}))

vi.mock("@/components/auth/account-deletion-status", () => ({
  AccountDeletionStatusScreen: () => <div data-testid="deletion-screen" />,
}))

import DashboardLayout from "./layout"

describe("DashboardLayout client platform sync (135-7)", () => {
  beforeEach(() => {
    replaceMock.mockReset()
    useAuthMock.mockReset()
    syncUserClientPlatformMock.mockReset().mockResolvedValue(true)
    syncTauriCloseToTrayMock.mockReset().mockResolvedValue(undefined)
  })

  it("인증된 활성 유저 진입 시 syncUserClientPlatform을 호출한다", async () => {
    useAuthMock.mockReturnValue({
      user: { id: "user-123" },
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })

    render(
      <DashboardLayout>
        <div>dashboard-child</div>
      </DashboardLayout>,
    )

    expect(screen.getByText("dashboard-child")).toBeInTheDocument()
    await waitFor(() => {
      expect(syncUserClientPlatformMock).toHaveBeenCalledTimes(1)
      expect(syncUserClientPlatformMock).toHaveBeenCalledWith("user-123")
    })
  })

  it("게스트(user: null) 및 탈퇴 대기 유저 진입 시에는 호출하지 않는다", () => {
    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<DashboardLayout><div /></DashboardLayout>)
    expect(syncUserClientPlatformMock).not.toHaveBeenCalled()

    useAuthMock.mockReturnValue({
      user: { id: "user-del" },
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: { status: "PENDING" },
    })
    render(<DashboardLayout><div /></DashboardLayout>)
    expect(syncUserClientPlatformMock).not.toHaveBeenCalled()
  })
})
