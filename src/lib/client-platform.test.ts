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
  isAutomatedClientEnvironment,
  resetClientPlatformSyncStateForTests,
  syncGuestClientPlatform,
  syncUserClientPlatform,
} from "./client-platform"

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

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
    expect(rpcMock).toHaveBeenCalledWith("record_user_client_platform", {
      p_platform: "desktop",
      p_guest_visitor_token: null,
    })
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

    rpcMock.mockResolvedValue({ error: { code: "PGRST202", message: "not found" } })
    expect(await syncUserClientPlatform("u1", { platform: "web", todayKst: "2026-12-06" })).toBe(false)
    expect(window.localStorage.getItem(buildClientPlatformStorageKey("u1", "web"))).toBeNull()
  })

  describe("R139 게스트 방문 동기화 (139-7)", () => {
    const opts = { platform: "web" as const, todayKst: "2026-12-07", automated: false }

    it("익명 UUID v4를 만들어 저장하고 KST 1일 1회만 record_guest_client_visit를 호출한다", async () => {
      rpcMock.mockResolvedValue({ data: true, error: null })
      expect(await syncGuestClientPlatform(opts)).toBe(true)
      const token = window.localStorage.getItem("chronoledger:guest-visitor-id") ?? ""
      expect(token).toMatch(UUID_V4)
      expect(rpcMock).toHaveBeenCalledWith("record_guest_client_visit", { p_visitor_token: token, p_platform: "web" })
      expect(window.localStorage.getItem("chronoledger:guest-visit-synced:web")).toBe("2026-12-07")

      expect(await syncGuestClientPlatform(opts)).toBe(false)
      expect(rpcMock).toHaveBeenCalledTimes(1)

      expect(await syncGuestClientPlatform({ ...opts, todayKst: "2026-12-08" })).toBe(true)
      expect(rpcMock).toHaveBeenCalledTimes(2)
      expect(window.localStorage.getItem("chronoledger:guest-visitor-id")).toBe(token)
    })

    it("오프라인·자동화 환경·서버 거부(false)·RPC 오류에서는 스로틀 키를 쓰지 않고 무음 false를 반환한다", async () => {
      isOfflineMock.mockReturnValue(true)
      expect(await syncGuestClientPlatform(opts)).toBe(false)
      isOfflineMock.mockReturnValue(false)
      expect(await syncGuestClientPlatform({ ...opts, automated: true })).toBe(false)
      expect(rpcMock).not.toHaveBeenCalled()

      rpcMock.mockResolvedValueOnce({ data: false, error: null })
      expect(await syncGuestClientPlatform(opts)).toBe(false)
      rpcMock.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "not found" } })
      expect(await syncGuestClientPlatform(opts)).toBe(false)
      rpcMock.mockRejectedValueOnce(new Error("network"))
      expect(await syncGuestClientPlatform(opts)).toBe(false)
      expect(window.localStorage.getItem("chronoledger:guest-visit-synced:web")).toBeNull()
    })

    it("localStorage를 쓸 수 없으면 호출을 생략한다", async () => {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new Error("blocked")
      })
      expect(await syncGuestClientPlatform(opts)).toBe(false)
      expect(rpcMock).not.toHaveBeenCalled()
    })

    it("봇 UA·webdriver를 자동화 환경으로 판별한다", () => {
      expect(isAutomatedClientEnvironment({ webdriver: true, userAgent: "Mozilla/5.0" })).toBe(true)
      expect(isAutomatedClientEnvironment({ webdriver: false, userAgent: "Googlebot/2.1" })).toBe(true)
      expect(isAutomatedClientEnvironment({ webdriver: false, userAgent: "HeadlessChrome/120" })).toBe(true)
      expect(isAutomatedClientEnvironment({ webdriver: false, userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/131" })).toBe(false)
    })

    it("로그인 시 남은 게스트 토큰을 서버에 전달하고 성공하면 로컬 게스트 키를 모두 지운다 (당일 스로틀 무시)", async () => {
      const token = "11111111-1111-4111-8111-111111111111"
      window.localStorage.setItem("chronoledger:guest-visitor-id", token)
      window.localStorage.setItem("chronoledger:guest-visit-synced:web", "2026-12-06")
      window.localStorage.setItem(buildClientPlatformStorageKey("u1", "web"), "2026-12-06")

      expect(await syncUserClientPlatform("u1", { platform: "web", todayKst: "2026-12-06" })).toBe(true)
      expect(rpcMock).toHaveBeenCalledWith("record_user_client_platform", { p_platform: "web", p_guest_visitor_token: token })
      expect(window.localStorage.getItem("chronoledger:guest-visitor-id")).toBeNull()
      expect(window.localStorage.getItem("chronoledger:guest-visit-synced:web")).toBeNull()
    })

    it("미적용 DB(2인자 시그니처 없음)에서는 1인자로 한 번 폴백한다", async () => {
      window.localStorage.setItem("chronoledger:guest-visitor-id", "11111111-1111-4111-8111-111111111111")
      rpcMock
        .mockResolvedValueOnce({ error: { code: "PGRST202", message: "not found" } })
        .mockResolvedValueOnce({ error: null })

      expect(await syncUserClientPlatform("u1", { platform: "web", todayKst: "2026-12-07" })).toBe(true)
      expect(rpcMock).toHaveBeenNthCalledWith(2, "record_user_client_platform", { p_platform: "web" })
    })

    it("RPC가 실패하면 게스트 토큰을 지우지 않아 다음 로그인에서 다시 정리한다", async () => {
      const token = "11111111-1111-4111-8111-111111111111"
      window.localStorage.setItem("chronoledger:guest-visitor-id", token)
      rpcMock.mockResolvedValue({ error: { code: "XX000", message: "boom" } })
      expect(await syncUserClientPlatform("u1", { platform: "web", todayKst: "2026-12-07" })).toBe(false)
      expect(window.localStorage.getItem("chronoledger:guest-visitor-id")).toBe(token)
    })
  })
})
