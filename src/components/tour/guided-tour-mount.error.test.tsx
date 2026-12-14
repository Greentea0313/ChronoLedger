import { act, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ user: { id: "u1" }, role: "admin", isLoading: false, isProfileLoading: false }),
}))
vi.mock("@/components/tour/guided-tour-host", () => ({
  GuidedTourHost: () => {
    throw new Error("boom")
  },
}))

import { GuidedTourMount } from "./guided-tour-mount"
import { GuidedTourProvider } from "./guided-tour-provider"

describe("R148 투어 BetaFeatureGate 예외 격리 (R149 D9 ③)", () => {
  it("투어 호스트가 예외를 던져도 주변 화면은 유지된다", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    render(
      <GuidedTourProvider>
        <p>alpha-body</p>
        <GuidedTourMount userId="u1" />
      </GuidedTourProvider>,
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(screen.getByText("alpha-body")).toBeTruthy()
    expect(screen.queryByTestId("guided-tour")).toBeNull()
    expect(consoleError.mock.calls.some((call) => String(call[0]).includes("[R149]"))).toBe(true)
    consoleError.mockRestore()
    vi.unstubAllEnvs()
  })
})
