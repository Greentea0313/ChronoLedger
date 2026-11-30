import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OpenGalaxyStorePage from "./page"

const { useAuth, from } = vi.hoisted(() => ({
  useAuth: vi.fn(),
  from: vi.fn(),
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))

function mockSettingsUrl(result: { data: { galaxy_store_attendance_url: string | null } | null; error: unknown }) {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  }
  builder.select.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  from.mockReturnValue(builder)
  return builder
}

describe("OpenGalaxyStorePage (R119 119A-8)", () => {
  const originalLocation = window.location
  const replaceMock = vi.fn()
  const assignMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window, "location", {
      value: { ...originalLocation, replace: replaceMock, assign: assignMock },
      configurable: true,
      writable: true,
    })
    useAuth.mockReturnValue({
      user: { id: "user-1" },
      isLoading: false,
    })
  })

  afterEach(() => {
    Object.defineProperty(window, "location", {
      value: originalLocation,
      configurable: true,
      writable: true,
    })
  })

  it("shows a tap-to-open button without any automatic navigation when a valid Samsung weekly link is saved (A10-R1)", async () => {
    const validUrl = "https://gmp.samsungapps.com/s/weekly-check"
    const builder = mockSettingsUrl({
      data: { galaxy_store_attendance_url: validUrl },
      error: null,
    })

    render(<OpenGalaxyStorePage />)

    const openLink = await screen.findByRole("link", { name: "출석체크 열기" })
    expect(openLink.getAttribute("href")).toBe(validUrl)
    expect(screen.getByRole("link", { name: "알림 설정으로 이동" }).getAttribute("href")).toBe(
      "/dashboard/settings?tab=notifications",
    )
    expect(replaceMock).not.toHaveBeenCalled()
    expect(assignMock).not.toHaveBeenCalled()
    expect(screen.queryByRole("link", { name: "갤럭시 스토어 앱 열기" })).toBeNull()
    expect(from).toHaveBeenCalledWith("notification_settings")
    expect(builder.select).toHaveBeenCalledWith("galaxy_store_attendance_url")
    expect(builder.eq).toHaveBeenCalledWith("user_id", "user-1")
  })

  it("attempts samsungapps://MainPage and renders manual fallback buttons when no link is saved", async () => {
    mockSettingsUrl({
      data: { galaxy_store_attendance_url: null },
      error: null,
    })

    render(<OpenGalaxyStorePage />)

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith("samsungapps://MainPage"))
    expect(replaceMock).not.toHaveBeenCalled()
    expect(screen.getByRole("link", { name: "갤럭시 스토어 앱 열기" }).getAttribute("href")).toBe(
      "samsungapps://MainPage",
    )
    expect(screen.getByRole("link", { name: "갤럭시 스토어 웹 열기" }).getAttribute("href")).toBe(
      "https://galaxystore.samsung.com/",
    )
    expect(screen.getByRole("link", { name: "알림 설정에서 주간 링크 등록" }).getAttribute("href")).toBe(
      "/dashboard/settings?tab=notifications",
    )
  })

  it("never redirects to a malformed or non-Samsung URL returned by the database and falls back safely", async () => {
    mockSettingsUrl({
      data: { galaxy_store_attendance_url: "https://samsung.com.evil.kr/phish" },
      error: null,
    })

    render(<OpenGalaxyStorePage />)

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith("samsungapps://MainPage"))
    expect(replaceMock).not.toHaveBeenCalled()
    expect(screen.queryByRole("link", { name: "출석체크 열기" })).toBeNull()
  })

  it("falls back to samsungapps://MainPage without querying the database when unauthenticated", async () => {
    useAuth.mockReturnValue({
      user: null,
      isLoading: false,
    })

    render(<OpenGalaxyStorePage />)

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith("samsungapps://MainPage"))
    expect(from).not.toHaveBeenCalled()
  })
})
