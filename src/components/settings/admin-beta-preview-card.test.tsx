import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))

import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"
import { AdminBetaPreviewCard } from "./admin-beta-preview-card"

const auth = (overrides: Record<string, unknown>) => ({
  user: { id: "u1" },
  role: "admin",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

describe("AdminBetaPreviewCard (R149 D9)", () => {
  beforeEach(() => {
    useAuth.mockReset()
    window.localStorage.clear()
  })
  afterEach(() => vi.unstubAllEnvs())

  it("lets a production-build admin switch preview on and off (off by default)", () => {
    useAuth.mockReturnValue(auth({}))
    render(<AdminBetaPreviewCard />)
    const toggle = screen.getByRole("switch", { name: "베타 기능 미리보기" })
    expect(toggle).toHaveAttribute("aria-checked", "false")

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-checked", "true")
    expect(window.localStorage.getItem(ADMIN_BETA_PREVIEW_STORAGE_KEY)).toBe("1")

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-checked", "false")
  })

  it("is hidden for regular users, while the profile loads and on the beta build", () => {
    useAuth.mockReturnValue(auth({ role: "user" }))
    const member = render(<AdminBetaPreviewCard />)
    expect(screen.queryByRole("switch")).toBeNull()
    member.unmount()

    useAuth.mockReturnValue(auth({ isProfileLoading: true }))
    const loading = render(<AdminBetaPreviewCard />)
    expect(screen.queryByRole("switch")).toBeNull()
    loading.unmount()

    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth({}))
    render(<AdminBetaPreviewCard />)
    expect(screen.queryByRole("switch")).toBeNull()
  })
})
