import { renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))

import { useBetaFeatures } from "./use-beta-features"

describe("useBetaFeatures (R149 D8)", () => {
  beforeEach(() => useAuth.mockReset())
  afterEach(() => vi.unstubAllEnvs())

  const auth = (overrides: Record<string, unknown>) => ({
    user: { id: "u1" },
    role: "admin",
    isProfileLoading: false,
    ...overrides,
  })

  it("turns on for a loaded admin on the production build", () => {
    useAuth.mockReturnValue(auth({}))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(true)
  })

  it("stays off for a regular user, a guest and while the profile is loading", () => {
    useAuth.mockReturnValue(auth({ role: "user" }))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(false)
    useAuth.mockReturnValue(auth({ user: null, role: null }))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(false)
    useAuth.mockReturnValue(auth({ isProfileLoading: true }))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(false)
  })

  it("is always on in the beta build", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    useAuth.mockReturnValue(auth({ user: null, role: null }))
    expect(renderHook(() => useBetaFeatures()).result.current).toBe(true)
  })
})
