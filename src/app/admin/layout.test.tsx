import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { replaceMock, usePathnameMock, useAuthMock, signOutMock } = vi.hoisted(() => ({
  signOutMock: vi.fn(),
  replaceMock: vi.fn(),
  usePathnameMock: vi.fn(),
  useAuthMock: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  usePathname: () => usePathnameMock(),
}))

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => useAuthMock(),
}))

vi.mock("@/lib/push-notifications", () => ({
  unsubscribeCurrentDevicePush: vi.fn().mockResolvedValue(undefined),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: { auth: { signOut: (...args: unknown[]) => signOutMock(...args) } },
}))

vi.mock("@/lib/usage-tracker", () => ({ stopUsageTracking: vi.fn() }))

vi.mock("@/components/layout/topbar", () => ({
  Topbar: () => <div data-testid="topbar" />,
}))

vi.mock("@/components/auth/account-deletion-status", () => ({
  AccountDeletionStatusScreen: () => <div data-testid="deletion-screen" />,
}))

import AdminLayout from "./layout"

describe("AdminLayout (134-8)", () => {
  beforeEach(() => {
    replaceMock.mockReset()
    usePathnameMock.mockReset()
    useAuthMock.mockReset()
    signOutMock.mockReset().mockResolvedValue({ error: null })
  })

  afterEach(() => vi.unstubAllEnvs())

  it("does not bounce an admin while the profile read is still running (R149 G2)", () => {
    usePathnameMock.mockReturnValue("/admin")
    useAuthMock.mockReturnValue({
      user: { id: "admin-1" },
      role: null,
      isLoading: false,
      isProfileLoading: true,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<AdminLayout><div>admin-child</div></AdminLayout>)
    expect(replaceMock).not.toHaveBeenCalled()
    expect(screen.queryByText("admin-child")).toBeNull()
  })

  it("signs a beta non-admin out directly instead of passing through /dashboard (R149 G2)", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    usePathnameMock.mockReturnValue("/admin")
    useAuthMock.mockReturnValue({
      user: { id: "user-1" },
      role: "user",
      isLoading: false,
      isProfileLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<AdminLayout><div>admin-child</div></AdminLayout>)
    await vi.waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth?betaDenied=1"))
    expect(replaceMock).not.toHaveBeenCalledWith("/dashboard")
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(screen.queryByText("admin-child")).toBeNull()
  })

  it("관리자 접속 시 유저 통계(/admin/stats) 탭을 렌더링하고 현재 경로면 활성 스타일을 적용한다", () => {
    usePathnameMock.mockReturnValue("/admin/stats")
    useAuthMock.mockReturnValue({
      user: { id: "admin-1" },
      role: "admin",
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })

    render(
      <AdminLayout>
        <div>stats-child</div>
      </AdminLayout>,
    )

    const statsLink = screen.getByRole("link", { name: "유저 통계" })
    expect(statsLink).toHaveAttribute("href", "/admin/stats")
    expect(statsLink).toHaveClass("bg-primary", "text-primary-foreground")
    expect(screen.getByText("stats-child")).toBeInTheDocument()
  })

  it("일반 유저는 /dashboard로, 비로그인 사용자는 /auth로 리다이렉트한다", () => {
    usePathnameMock.mockReturnValue("/admin/stats")
    useAuthMock.mockReturnValue({
      user: { id: "user-1" },
      role: "user",
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<AdminLayout><div /></AdminLayout>)
    expect(replaceMock).toHaveBeenCalledWith("/dashboard")

    replaceMock.mockReset()
    useAuthMock.mockReturnValue({
      user: null,
      role: null,
      isLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    })
    render(<AdminLayout><div /></AdminLayout>)
    expect(replaceMock).toHaveBeenCalledWith("/auth")
  })

  it("keeps the betaDenied redirect when the sign-out re-renders with no user (R149 P3-1)", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    let resolveSignOut: (value: unknown) => void = () => {}
    signOutMock.mockImplementation(() => new Promise((resolve) => { resolveSignOut = resolve }))
    usePathnameMock.mockReturnValue("/admin")
    const state = {
      user: { id: "user-1" } as { id: string } | null,
      role: "user" as string | null,
      isLoading: false,
      isProfileLoading: false,
      isAccountDeletionStatusLoading: false,
      accountDeletionStatus: null,
    }
    useAuthMock.mockReturnValue(state)
    const view = render(<AdminLayout><div /></AdminLayout>)
    await vi.waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1))

    useAuthMock.mockReturnValue({ ...state, user: null, role: null })
    view.rerender(<AdminLayout><div /></AdminLayout>)
    resolveSignOut({ error: null })

    await vi.waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/auth?betaDenied=1"))
    expect(replaceMock).not.toHaveBeenCalledWith("/auth")
  })
})
