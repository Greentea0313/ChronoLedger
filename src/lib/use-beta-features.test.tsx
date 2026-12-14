import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))

import {
  ADMIN_BETA_PREVIEW_STORAGE_KEY,
  setAdminBetaPreview,
  useBetaFeatures,
  useCanPreviewBeta,
} from "./use-beta-features"

describe("useBetaFeatures (R149 D8·D9)", () => {
  beforeEach(() => {
    useAuth.mockReset()
    window.localStorage.clear()
  })
  afterEach(() => vi.unstubAllEnvs())

  const auth = (overrides: Record<string, unknown>) => ({
    user: { id: "u1" },
    role: "admin",
    isLoading: false,
    isProfileLoading: false,
    ...overrides,
  })

  it("stays off for a loaded admin until the preview switch is on, then follows it live", () => {
    useAuth.mockReturnValue(auth({}))
    const { result } = renderHook(() => useBetaFeatures())
    expect(result.current).toBe(false)

    act(() => setAdminBetaPreview(true))
    expect(result.current).toBe(true)
    expect(window.localStorage.getItem(ADMIN_BETA_PREVIEW_STORAGE_KEY)).toBe("1")

    act(() => setAdminBetaPreview(false))
    expect(result.current).toBe(false)
    expect(window.localStorage.getItem(ADMIN_BETA_PREVIEW_STORAGE_KEY)).toBeNull()
  })

  it("ignores the switch for a regular user, a guest and while auth or the profile is loading", () => {
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    for (const overrides of [
      { role: "user" },
      { user: null, role: null },
      { isProfileLoading: true },
      { isLoading: true },
    ]) {
      useAuth.mockReturnValue(auth(overrides))
      expect(renderHook(() => useBetaFeatures()).result.current).toBe(false)
      expect(renderHook(() => useCanPreviewBeta()).result.current).toBe(false)
    }
  })

  it("is always on in the beta build and offers no switch there", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth({ user: null, role: null }))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(true)
    useAuth.mockReturnValue(auth({}))
    expect(renderHook(() => useCanPreviewBeta()).result.current).toBe(false)
  })
})
