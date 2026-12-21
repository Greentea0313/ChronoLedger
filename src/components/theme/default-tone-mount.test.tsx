import { act, render, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
// R149 D10: these cases cover the beta gate, so pin the feature to beta whatever the registry says.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))

import { ADMIN_BETA_PREVIEW_STORAGE_KEY, setAdminBetaPreview } from "@/lib/use-beta-features"
import { DefaultToneMount } from "./default-tone-mount"

const auth = (overrides: Record<string, unknown>) => ({
  user: { id: "u1" },
  role: "admin",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

const tone = () => document.documentElement.dataset.tone

describe("R154 기본 톤 BetaFeatureGate (R149 D9 필수 케이스)", () => {
  beforeEach(() => {
    useAuth.mockReset()
    window.localStorage.clear()
    delete document.documentElement.dataset.tone
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each([
    ["비관리자", auth({ role: "user" })],
    ["게스트", auth({ user: null, role: null })],
  ])("① 운영 빌드 + %s: data-tone 없음", (_label, value) => {
    useAuth.mockReturnValue(value)
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    render(<DefaultToneMount />)
    expect(tone()).toBeUndefined()
  })

  it("② 운영 빌드 + 관리자 + 토글 꺼짐: data-tone 없음", () => {
    useAuth.mockReturnValue(auth({}))
    render(<DefaultToneMount />)
    expect(tone()).toBeUndefined()
  })

  it.each([
    ["베타 빌드 관리자", "beta", false],
    ["베타 빌드 게스트", "beta", false, auth({ user: null, role: null })],
    ["운영 빌드 관리자 + 토글 켜짐", "", true],
  ])("③ %s: data-tone=v2, 토글을 끄거나 언마운트하면 제거됨", async (_label, channel, previewOn, value = auth({})) => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", channel)
    useAuth.mockReturnValue(value)
    if (previewOn) window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    const { unmount } = render(<DefaultToneMount />)
    await waitFor(() => expect(tone()).toBe("v2"))

    if (previewOn) {
      act(() => setAdminBetaPreview(false))
      await waitFor(() => expect(tone()).toBeUndefined())
    } else {
      unmount()
      expect(tone()).toBeUndefined()
    }
  })
})
