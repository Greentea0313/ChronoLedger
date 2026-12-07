import "@testing-library/jest-dom/vitest"
import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { replaceMock, useAuthMock, syncUserClientPlatformMock, syncGuestClientPlatformMock, syncTauriCloseToTrayMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  useAuthMock: vi.fn(),
  syncUserClientPlatformMock: vi.fn(),
  syncGuestClientPlatformMock: vi.fn(),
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
  syncGuestClientPlatform: (...args: unknown[]) => syncGuestClientPlatformMock(...args),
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
    syncGuestClientPlatformMock.mockReset().mockResolvedValue(true)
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
    // 탈퇴 대기 유저는 게스트로 집계하지 않음(첫 게스트 렌더의 1회만 남음).
    expect(syncGuestClientPlatformMock).toHaveBeenCalledTimes(1)
  })

  it("인증 로딩이 끝난 게스트(user: null)에게만 syncGuestClientPlatform을 호출한다 (139-7)", async () => {
    useAuthMock.mockReturnValue({
      user: null,
      isLoading: true,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    const { unmount } = render(<DashboardLayout><div /></DashboardLayout>)
    expect(syncGuestClientPlatformMock).not.toHaveBeenCalled()
    unmount()

    useAuthMock.mockReturnValue({
      user: { id: "user-123" },
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    const second = render(<DashboardLayout><div /></DashboardLayout>)
    await waitFor(() => expect(syncUserClientPlatformMock).toHaveBeenCalledTimes(1))
    expect(syncGuestClientPlatformMock).not.toHaveBeenCalled()
    second.unmount()

    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<DashboardLayout><div /></DashboardLayout>)
    await waitFor(() => expect(syncGuestClientPlatformMock).toHaveBeenCalledTimes(1))
    expect(syncUserClientPlatformMock).toHaveBeenCalledTimes(1)
  })
})
