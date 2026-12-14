import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const {
  replaceMock, useAuthMock, syncUserClientPlatformMock, syncGuestClientPlatformMock, syncTauriCloseToTrayMock,
  usePathnameMock, startUsageTrackingMock, stopUsageTrackingMock, trackScreenMock, flushUsageNowMock, signOutMock,
} = vi.hoisted(() => ({
  usePathnameMock: vi.fn(),
  startUsageTrackingMock: vi.fn(),
  stopUsageTrackingMock: vi.fn(),
  trackScreenMock: vi.fn(),
  flushUsageNowMock: vi.fn(),
  signOutMock: vi.fn(),
  replaceMock: vi.fn(),
  useAuthMock: vi.fn(),
  syncUserClientPlatformMock: vi.fn(),
  syncGuestClientPlatformMock: vi.fn(),
  syncTauriCloseToTrayMock: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  usePathname: () => usePathnameMock(),
}))

vi.mock("@/lib/usage-tracker", () => ({
  startUsageTracking: (...args: unknown[]) => startUsageTrackingMock(...args),
  stopUsageTracking: () => stopUsageTrackingMock(),
  trackScreen: (...args: unknown[]) => trackScreenMock(...args),
  flushUsageNow: () => flushUsageNowMock(),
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
  supabase: { auth: { signOut: (...args: unknown[]) => signOutMock(...args) } },
}))

vi.mock("@/components/layout/topbar", () => ({
  Topbar: ({ onLogout }: { onLogout: () => void }) => <button data-testid="topbar" onClick={onLogout} />,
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
    usePathnameMock.mockReset().mockReturnValue("/dashboard")
    startUsageTrackingMock.mockReset().mockResolvedValue(true)
    stopUsageTrackingMock.mockReset()
    trackScreenMock.mockReset()
    flushUsageNowMock.mockReset().mockResolvedValue(undefined)
    signOutMock.mockReset().mockResolvedValue({ error: null })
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

  describe("사용 통계 수집기 배선 (R146, 146-8·146-14)", () => {
    const signedIn = {
      user: { id: "user-123" },
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    }

    it("인증 완료된 활성 유저만 수집기를 시작하고 언마운트 시 정지한다", async () => {
      useAuthMock.mockReturnValue(signedIn)
      const { unmount } = render(<DashboardLayout><div /></DashboardLayout>)
      await waitFor(() => expect(startUsageTrackingMock).toHaveBeenCalledWith("user-123"))
      expect(stopUsageTrackingMock).not.toHaveBeenCalled()
      unmount()
      expect(stopUsageTrackingMock).toHaveBeenCalledTimes(1)
    })

    it("게스트·인증 로딩·탈퇴 대기에서는 수집기를 시작하지 않는다", () => {
      useAuthMock.mockReturnValue({ ...signedIn, user: null })
      render(<DashboardLayout><div /></DashboardLayout>).unmount()
      useAuthMock.mockReturnValue({ ...signedIn, isLoading: true })
      render(<DashboardLayout><div /></DashboardLayout>).unmount()
      useAuthMock.mockReturnValue({ ...signedIn, isAccountDeletionStatusLoading: true })
      render(<DashboardLayout><div /></DashboardLayout>).unmount()
      useAuthMock.mockReturnValue({ ...signedIn, accountDeletionStatus: { status: "PENDING" } })
      render(<DashboardLayout><div /></DashboardLayout>).unmount()
      expect(startUsageTrackingMock).not.toHaveBeenCalled()
    })

    it("경로를 고정 별칭 화면 키로 바꿔 기록하고 표에 없는 경로는 기록하지 않는다", () => {
      useAuthMock.mockReturnValue(signedIn)
      usePathnameMock.mockReturnValue("/dashboard/expenses")
      render(<DashboardLayout><div /></DashboardLayout>).unmount()
      expect(trackScreenMock).toHaveBeenCalledWith("screen:expenses")

      trackScreenMock.mockClear()
      usePathnameMock.mockReturnValue("/dashboard/open-galaxy-store")
      render(<DashboardLayout><div /></DashboardLayout>)
      expect(trackScreenMock).not.toHaveBeenCalled()
    })

    it("로그아웃은 signOut 전에 flushUsageNow를 부르고 flush가 실패해도 진행한다", async () => {
      useAuthMock.mockReturnValue(signedIn)
      const order: string[] = []
      flushUsageNowMock.mockImplementation(async () => {
        order.push("flush")
        throw new Error("network")
      })
      signOutMock.mockImplementation(async () => {
        order.push("signOut")
        return { error: null }
      })
      render(<DashboardLayout><div /></DashboardLayout>)
      fireEvent.click(screen.getByTestId("topbar"))
      await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth"))
      expect(order).toEqual(["flush", "signOut"])
    })
  })
})

describe("DashboardLayout beta channel guard (R149 G1)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    replaceMock.mockReset()
    useAuthMock.mockReset()
    syncUserClientPlatformMock.mockReset().mockResolvedValue(true)
    syncGuestClientPlatformMock.mockReset().mockResolvedValue(true)
    syncTauriCloseToTrayMock.mockReset().mockResolvedValue(undefined)
    usePathnameMock.mockReset().mockReturnValue("/dashboard")
    startUsageTrackingMock.mockReset().mockResolvedValue(true)
    stopUsageTrackingMock.mockReset()
    flushUsageNowMock.mockReset().mockResolvedValue(undefined)
    signOutMock.mockReset().mockResolvedValue({ error: null })
  })

  afterEach(() => vi.unstubAllEnvs())

  const authState = (overrides: Record<string, unknown>) => ({
    user: { id: "user-1" },
    role: "admin",
    isLoading: false,
    isProfileLoading: false,
    isAccountDeletionStatusLoading: false,
    accountDeletionStatus: null,
    ...overrides,
  })

  it("sends a signed-out visitor to /auth without rendering children or recording a guest visit", async () => {
    useAuthMock.mockReturnValue(authState({ user: null, role: null }))
    render(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth"))
    expect(screen.queryByText("dashboard-child")).toBeNull()
    expect(syncGuestClientPlatformMock).not.toHaveBeenCalled()
  })

  it("keeps an admin whose profile is still loading and fires no write until it finishes", async () => {
    useAuthMock.mockReturnValue(authState({ role: null, isProfileLoading: true }))
    const view = render(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    await Promise.resolve()
    expect(screen.queryByText("dashboard-child")).toBeNull()
    expect(signOutMock).not.toHaveBeenCalled()
    expect(replaceMock).not.toHaveBeenCalled()
    expect(syncUserClientPlatformMock).not.toHaveBeenCalled()
    expect(startUsageTrackingMock).not.toHaveBeenCalled()

    useAuthMock.mockReturnValue(authState({}))
    view.rerender(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    expect(screen.getByText("dashboard-child")).toBeTruthy()
    await waitFor(() => expect(syncUserClientPlatformMock).toHaveBeenCalledWith("user-1"))
    expect(startUsageTrackingMock).toHaveBeenCalledWith("user-1")
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it("signs a non-admin out with the usage buffer discarded instead of flushed", async () => {
    useAuthMock.mockReturnValue(authState({ role: "user" }))
    render(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth?betaDenied=1"))
    expect(stopUsageTrackingMock).toHaveBeenCalled()
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(flushUsageNowMock).not.toHaveBeenCalled()
    expect(screen.queryByText("dashboard-child")).toBeNull()
    expect(syncUserClientPlatformMock).not.toHaveBeenCalled()
    expect(startUsageTrackingMock).not.toHaveBeenCalled()
  })

  it("keeps the betaDenied redirect when the sign-out re-renders with no user (R149 P3-1)", async () => {
    let resolveSignOut: (value: unknown) => void = () => {}
    signOutMock.mockImplementation(() => new Promise((resolve) => { resolveSignOut = resolve }))
    useAuthMock.mockReturnValue(authState({ role: "user" }))
    const view = render(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1))

    useAuthMock.mockReturnValue(authState({ user: null, role: null }))
    view.rerender(<DashboardLayout><div>dashboard-child</div></DashboardLayout>)
    resolveSignOut({ error: null })

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth?betaDenied=1"))
    expect(replaceMock).not.toHaveBeenCalledWith("/auth")
  })
})
