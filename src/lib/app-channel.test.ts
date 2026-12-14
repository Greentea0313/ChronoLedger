import { afterEach, describe, expect, it, vi } from "vitest"
import { getAppChannel, isBetaChannel } from "./app-channel"

describe("app channel (R149)", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("treats an unset or unknown value as alpha", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "")
    expect(getAppChannel()).toBe("alpha")
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "BETA")
    expect(isBetaChannel()).toBe(false)
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "alpha")
    expect(isBetaChannel()).toBe(false)
  })

  it("reports beta only for the exact value beta", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    expect(getAppChannel()).toBe("beta")
    expect(isBetaChannel()).toBe(true)
  })
})
