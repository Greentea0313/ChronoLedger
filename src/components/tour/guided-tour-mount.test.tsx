import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth, navigation } = vi.hoisted(() => ({
  useAuth: vi.fn(),
  navigation: { pathname: "/dashboard", push: vi.fn() },
}))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
// R149 D10: these cases cover the beta gate, so pin the feature to beta whatever the registry says.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push, replace: vi.fn() }),
}))

import { ADMIN_BETA_PREVIEW_STORAGE_KEY, setAdminBetaPreview } from "@/lib/use-beta-features"
import { GuidedTourMount } from "./guided-tour-mount"
import { GuidedTourProvider, useGuidedTour } from "./guided-tour-provider"

function Consumer() {
  const { isTourAvailable, startTour } = useGuidedTour()
  return (
    <div>
      <p>alpha-body</p>
      <span data-testid="available">{String(isTourAvailable)}</span>
      <button type="button" onClick={startTour}>start</button>
    </div>
  )
}

function Screen() {
  return (
    <GuidedTourProvider>
      <Consumer />
      <GuidedTourMount userId="u1" />
    </GuidedTourProvider>
  )
}

const auth = (overrides: Record<string, unknown>) => ({
  user: { id: "u1" },
  role: "admin",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

// 투어 본체가 거는 전역 리스너(키보드·포커스)
const tourListenerCount = (spy: ReturnType<typeof vi.spyOn>) =>
  spy.mock.calls.filter((call: unknown[]) => call[0] === "keydown" || call[0] === "focusin").length

async function settle() {
  // next/dynamic 청크 로드를 기다림
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

describe("R148 투어 BetaFeatureGate (R149 D9 필수 케이스)", () => {
  let windowListener: ReturnType<typeof vi.spyOn>
  let documentListener: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    useAuth.mockReset()
    window.localStorage.clear()
    navigation.pathname = "/dashboard"
    windowListener = vi.spyOn(window, "addEventListener")
    documentListener = vi.spyOn(document, "addEventListener")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each([
    ["비관리자", auth({ role: "user" })],
    ["게스트", auth({ user: null, role: null })],
  ])("① 운영 빌드 + %s: 투어 DOM·전역 리스너 0건, 시작해도 열리지 않음", async (_label, value) => {
    useAuth.mockReturnValue(value)
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    render(<Screen />)
    await settle()
    fireEvent.click(screen.getByText("start"))
    expect(screen.getByTestId("available").textContent).toBe("false")
    expect(screen.queryByTestId("guided-tour")).toBeNull()
    expect(tourListenerCount(windowListener) + tourListenerCount(documentListener)).toBe(0)
  })

  it("② 운영 빌드 + 관리자 + 토글 꺼짐: 투어 DOM 0건", async () => {
    useAuth.mockReturnValue(auth({}))
    render(<Screen />)
    await settle()
    fireEvent.click(screen.getByText("start"))
    expect(screen.getByTestId("available").textContent).toBe("false")
    expect(screen.queryByTestId("guided-tour")).toBeNull()
    expect(tourListenerCount(windowListener) + tourListenerCount(documentListener)).toBe(0)
  })

  it.each([
    ["베타 빌드 관리자", "beta", false],
    ["운영 빌드 관리자 + 토글 켜짐", "", true],
  ])("③ %s: 투어가 정상 렌더되고 토글을 끄면 열린 투어가 닫힘", async (_label, channel, previewOn) => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", channel)
    useAuth.mockReturnValue(auth({}))
    if (previewOn) window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    render(<Screen />)
    await waitFor(() => expect(screen.getByTestId("available").textContent).toBe("true"))
    fireEvent.click(screen.getByText("start"))
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(screen.getByText("ChronoLedger 시작하기")).toBeTruthy()

    if (previewOn) {
      act(() => setAdminBetaPreview(false))
      await waitFor(() => expect(screen.queryByTestId("guided-tour")).toBeNull())
      expect(screen.getByTestId("available").textContent).toBe("false")
      expect(screen.getByText("alpha-body")).toBeTruthy()
    }
  })
})
