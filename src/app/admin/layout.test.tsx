import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { replaceMock, usePathnameMock, useAuthMock } = vi.hoisted(() => ({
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
  supabase: { auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } },
}))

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
})
