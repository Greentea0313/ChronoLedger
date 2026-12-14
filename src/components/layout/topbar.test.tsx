import { render, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const { authState, from, downloadProfileAvatar } = vi.hoisted(() => ({
  authState: { user: null as { id: string } | null, role: null as string | null },
  from: vi.fn(),
  downloadProfileAvatar: vi.fn(),
}))
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ user: authState.user, role: authState.role, nickname: null, isLoading: false, isProfileLoading: false }),
}))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc: vi.fn() } }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/dashboard" }))
vi.mock("@/lib/storage-upload", () => ({
  downloadProfileAvatar,
  PROFILE_AVATAR_CHANGED_EVENT: "cl-profile-avatar-changed",
}))

import { Topbar, resolveProfile, TOPBAR_NAV_ITEMS } from "@/components/layout/topbar"
import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"

describe("TOPBAR_NAV_ITEMS", () => {
  it("exposes 홈, 소비, 게임 and 캐릭터 in order", () => {
    expect(TOPBAR_NAV_ITEMS.map((item) => item.label)).toEqual(["홈", "소비", "게임", "캐릭터"])
    expect(TOPBAR_NAV_ITEMS[3].href).toBe("/dashboard/characters")
  })
})

describe("resolveProfile", () => {
  it("uses the Google name and picture", () => {
    expect(
      resolveProfile({ email: "a@b.com", user_metadata: { full_name: "홍길동", avatar_url: "https://g/p.png" } }),
    ).toEqual({ name: "홍길동", avatarUrl: "https://g/p.png" })
  })

  it("accepts the picture metadata key", () => {
    expect(resolveProfile({ user_metadata: { name: "Kim", picture: "https://g/q.png" } })).toEqual({
      name: "Kim",
      avatarUrl: "https://g/q.png",
    })
  })

  it("falls back to the email local part and no avatar", () => {
    expect(resolveProfile({ email: "player1@example.com" })).toEqual({ name: "player1", avatarUrl: null })
    expect(resolveProfile(null).name).toBe("사용자")
  })
})

describe("Topbar notification bell (R84)", () => {
  const renderTopbar = () => render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)

  it("shows no bell for guests", () => {
    authState.user = null
    renderTopbar()
    expect(screen.queryByRole("button", { name: /^알림/ })).toBeNull()
    expect(from).not.toHaveBeenCalled()
  })

  it("shows the bell for a signed-in user", () => {
    authState.user = { id: "user-1" }
    const builder = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), limit: vi.fn().mockResolvedValue({ data: [], error: null }) }
    builder.select.mockReturnValue(builder)
    builder.eq.mockReturnValue(builder)
    builder.order.mockReturnValue(builder)
    from.mockReturnValue(builder)
    renderTopbar()
    expect(screen.getByRole("button", { name: "알림" })).toBeTruthy()
  })
})

describe("Topbar custom avatar", () => {
  it("never revokes the shared cached avatar URL on reload or unmount", async () => {
    authState.user = { id: "user-1" }
    const builder = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), limit: vi.fn().mockResolvedValue({ data: [], error: null }) }
    builder.select.mockReturnValue(builder)
    builder.eq.mockReturnValue(builder)
    builder.order.mockReturnValue(builder)
    from.mockReturnValue(builder)
    downloadProfileAvatar.mockResolvedValue("blob:shared-avatar")
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)

    const { unmount } = render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    await waitFor(() => expect(downloadProfileAvatar).toHaveBeenCalledWith("user-1"))
    window.dispatchEvent(new Event("cl-profile-avatar-changed"))
    await waitFor(() => expect(downloadProfileAvatar).toHaveBeenCalledTimes(2))
    unmount()

    expect(revoke).not.toHaveBeenCalled()
    revoke.mockRestore()
  })
})

describe("Topbar brand logo (R126-REV-001)", () => {
  it("keeps the home link named 가챠노트 after the wordmark became an SVG", () => {
    authState.user = null
    render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    const home = screen.getByRole("link", { name: "가챠노트" })
    expect(home.getAttribute("href")).toBe("/dashboard")
    expect(within(home).getAllByRole("img", { name: "가챠노트" })).toHaveLength(1)
  })
})

describe("Topbar beta badge (R149 G4·D8)", () => {
  it("shows BETA 미리보기 only to a production-build admin who switched preview on", () => {
    authState.user = { id: "u1" }
    authState.role = "admin"
    window.localStorage.clear()
    const off = render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    expect(screen.queryByTestId("beta-channel-badge")).toBeNull()
    off.unmount()

    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    const admin = render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    expect(screen.getByTestId("beta-channel-badge").textContent).toBe("BETA 미리보기")
    admin.unmount()

    authState.role = "user"
    const member = render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    expect(screen.queryByTestId("beta-channel-badge")).toBeNull()
    member.unmount()
    window.localStorage.clear()
    authState.user = null
    authState.role = null
  })

  it("shows BETA only on the beta channel for a guest", () => {
    authState.user = null
    const view = render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    expect(screen.queryByTestId("beta-channel-badge")).toBeNull()
    view.unmount()

    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    try {
      render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
      expect(screen.getByTestId("beta-channel-badge").textContent).toBe("BETA")
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
