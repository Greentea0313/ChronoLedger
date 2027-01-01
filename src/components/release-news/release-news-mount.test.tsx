import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
// R149 D10: these cases cover the beta gate, so pin the feature to beta whatever the registry says.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
// A release empties `unreleased` in the real file, so these cases use fixed notes.
vi.mock("@/lib/release-notes.json", () => ({
  default: {
    unreleased: [{ kind: "new", title: "예정 기능", feature: "release-news" }],
    releases: [{ version: "0.7.9", date: "2026-12-22", items: [{ kind: "new", title: "지난 기능" }] }],
  },
}))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }))
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn() }) }))
vi.mock("@/lib/storage-upload", () => ({
  downloadProfileAvatar: vi.fn().mockResolvedValue(null),
  PROFILE_AVATAR_CHANGED_EVENT: "cl-profile-avatar-changed",
}))
vi.mock("@/components/layout/notification-bell", () => ({ NotificationBell: () => null }))

import { Topbar } from "@/components/layout/topbar"
import { AppInfoCard } from "@/components/release-news/app-info-card"
import { releaseNewsSeenKey, setReleaseNewsOpen } from "@/lib/release-news-store"
import { ADMIN_BETA_PREVIEW_STORAGE_KEY, setAdminBetaPreview } from "@/lib/use-beta-features"

const SEEN_KEY = releaseNewsSeenKey("u1")

const auth = (overrides: Record<string, unknown> = {}) => ({
  user: { id: "u1", created_at: "2025-01-01T00:00:00Z" },
  role: "admin",
  nickname: "tester",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

async function settle() {
  // next/dynamic 청크 로드를 기다림
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

const renderTopbar = () =>
  render(
    <>
      <Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />
      <AppInfoCard />
    </>,
  )
const profileButton = () => screen.getByRole("button", { name: /프로필 메뉴/ })

describe("R177 새 소식 BetaFeatureGate (R149 D9 필수 케이스)", () => {
  beforeEach(() => {
    useAuth.mockReset()
    window.localStorage.clear()
    act(() => setReleaseNewsOpen(false))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ["비관리자 + 토글 값 있음", auth({ role: "user" }), true],
    ["관리자 + 토글 꺼짐", auth(), false],
    ["게스트 + 토글 값 있음", auth({ user: null, role: null }), true],
  ])("① 운영 빌드 %s: 점·메뉴 항목·목록·저장·전역 리스너 0건", async (_label, value, stored) => {
    const listeners = vi.spyOn(window, "addEventListener")
    useAuth.mockReturnValue(value)
    if (stored) window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    render(<Topbar onLogout={vi.fn()} isLoggingOut={false} logoutError={null} />)
    act(() => setReleaseNewsOpen(true))
    await settle()
    expect(screen.queryByTestId("release-news-dot")).toBeNull()
    expect(screen.queryByRole("dialog")).toBeNull()
    if (value.user) fireEvent.click(screen.getByRole("button", { name: "tester 프로필 메뉴" }))
    expect(screen.queryByRole("menuitem", { name: "새 소식" })).toBeNull()
    expect(window.localStorage.getItem(SEEN_KEY)).toBeNull()
    // 새 소식 저장 상태 구독은 호스트만 검(`storage` 리스너와 쌍). 게이트의 토글 구독은 R149 D9 대상이 아님.
    expect(listeners.mock.calls.filter(([type]) => type === "chronoledger:release-news-seen-change")).toHaveLength(0)
    listeners.mockRestore()
  })

  it("② 베타 빌드 관리자: 점이 메뉴만 열면 남고, 목록을 열면 사라짐", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth())
    renderTopbar()
    await waitFor(() => expect(screen.getByTestId("release-news-dot")).toBeTruthy())
    expect(screen.getByRole("button", { name: "tester 프로필 메뉴 (새 소식 있음)" })).toBeTruthy()

    fireEvent.click(profileButton())
    fireEvent.click(profileButton())
    expect(screen.getByTestId("release-news-dot")).toBeTruthy()

    fireEvent.click(profileButton())
    fireEvent.click(screen.getByRole("menuitem", { name: "새 소식" }))
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(screen.getByText("다음 업데이트 예정")).toBeTruthy()
    expect(screen.queryByTestId("release-news-dot")).toBeNull()
    expect(window.localStorage.getItem(SEEN_KEY)).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it("② 운영 빌드 관리자 + 토글 켜짐: 설정 카드로 열고 예정 항목은 숨김, 토글을 끄면 닫힘", async () => {
    useAuth.mockReturnValue(auth())
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    renderTopbar()
    await waitFor(() => expect(screen.getByTestId("release-news-dot")).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: "새 소식 보기" }))
    expect(screen.getAllByRole("dialog")).toHaveLength(1)
    expect(screen.queryByText("다음 업데이트 예정")).toBeNull()
    expect(screen.queryByTestId("release-news-dot")).toBeNull()

    act(() => setAdminBetaPreview(false))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("목록을 닫으면 프로필 메뉴 버튼으로 초점이 돌아감 (R177-REV-002)", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth())
    renderTopbar()
    await waitFor(() => expect(screen.getByTestId("release-news-dot")).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: "tester 프로필 메뉴 (새 소식 있음)" }))
    fireEvent.click(screen.getByRole("menuitem", { name: "새 소식" }))
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(profileButton()))
  })

  it("새 이용자는 점 없이 현재 버전을 저장함", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth({ user: { id: "u1", created_at: "2030-01-01T00:00:00Z" } }))
    renderTopbar()
    await waitFor(() => expect(window.localStorage.getItem(SEEN_KEY)).not.toBeNull())
    expect(screen.queryByTestId("release-news-dot")).toBeNull()
  })
})
