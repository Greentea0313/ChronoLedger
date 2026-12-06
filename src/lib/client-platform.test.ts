import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { rpcMock, isOfflineMock, getKstTodayMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  isOfflineMock: vi.fn(),
  getKstTodayMock: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: { rpc: rpcMock },
}))

vi.mock("@/lib/offline-guard", () => ({
  isOffline: () => isOfflineMock(),
}))

vi.mock("@/lib/dashboard-date", () => ({
  getKstToday: () => getKstTodayMock(),
}))

import {
  buildClientPlatformStorageKey,
  detectClientPlatform,
  resetClientPlatformSyncStateForTests,
  syncUserClientPlatform,
} from "./client-platform"

describe("client-platform (135-7)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetClientPlatformSyncStateForTests()
    rpcMock.mockReset().mockResolvedValue({ error: null })
    isOfflineMock.mockReset().mockReturnValue(false)
    getKstTodayMock.mockReset().mockReturnValue("2026-12-06")
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("Tauri, Android/iOS standalone PWA, android-app 리퍼러, PC 브라우저·PC PWA를 정확히 3분류한다", () => {
    expect(detectClientPlatform({ isTauri: true })).toBe("desktop")
    expect(
      detectClientPlatform({
        isTauri: false,
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
        isStandalone: true,
      }),
    ).toBe("mobile_pwa")
    expect(
      detectClientPlatform({
        isTauri: false,
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
        referrer: "android-app://com.example.twa/",
      }),
    ).toBe("mobile_pwa")
    expect(
      detectClientPlatform({
        isTauri: false,
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        isStandalone: true,
      }),
    ).toBe("mobile_pwa")
    // PC standalone PWA stays "web" per P6
    expect(
      detectClientPlatform({
        isTauri: false,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0",
        platform: "Win32",
        isStandalone: true,
      }),
    ).toBe("web")
    // Regular mobile browser tab stays "web"
    expect(
      detectClientPlatform({
        isTauri: false,
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
        isStandalone: false,
      }),
    ).toBe("web")
  })

  it("KST 당일에는 1회만 RPC를 호출하고, 다음 날에는 다시 호출한다", async () => {
    const first = await syncUserClientPlatform("u1", { platform: "desktop", todayKst: "2026-12-06" })
    expect(first).toBe(true)
    expect(rpcMock).toHaveBeenCalledTimes(1)
    expect(rpcMock).toHaveBeenCalledWith("record_user_client_platform", { p_platform: "desktop" })
    expect(window.localStorage.getItem(buildClientPlatformStorageKey("u1", "desktop"))).toBe("2026-12-06")

    const secondSameDay = await syncUserClientPlatform("u1", { platform: "desktop", todayKst: "2026-12-06" })
    expect(secondSameDay).toBe(false)
    expect(rpcMock).toHaveBeenCalledTimes(1)

    const nextDay = await syncUserClientPlatform("u1", { platform: "desktop", todayKst: "2026-12-07" })
    expect(nextDay).toBe(true)
    expect(rpcMock).toHaveBeenCalledTimes(2)
  })

  it("오프라인·빈 userId·RPC 오류 시 예외 없이 false를 반환하고 캐시를 쓰지 않는다", async () => {
    isOfflineMock.mockReturnValue(true)
    expect(await syncUserClientPlatform("u1", { platform: "web" })).toBe(false)
    expect(rpcMock).not.toHaveBeenCalled()

    isOfflineMock.mockReturnValue(false)
    expect(await syncUserClientPlatform("", { platform: "web" })).toBe(false)
    expect(rpcMock).not.toHaveBeenCalled()

    rpcMock.mockResolvedValueOnce({ error: { code: "PGRST202", message: "not found" } })
    expect(await syncUserClientPlatform("u1", { platform: "web", todayKst: "2026-12-06" })).toBe(false)
    expect(window.localStorage.getItem(buildClientPlatformStorageKey("u1", "web"))).toBeNull()
  })
})
