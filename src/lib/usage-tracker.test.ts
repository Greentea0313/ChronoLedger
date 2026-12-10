import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type AuthCallback = (event: string, session: { user: { id: string } } | null) => void

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  rpcHeaders: [] as Array<Record<string, string>>,
  maybeSingle: vi.fn(),
  getSession: vi.fn(),
  unsubscribe: vi.fn(),
  isOffline: vi.fn(),
  isAutomated: vi.fn(),
  authCallbacks: [] as AuthCallback[],
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => {
      const headers: Record<string, string> = {}
      mocks.rpcHeaders.push(headers)
      const result = Promise.resolve().then(() => mocks.rpc(...args))
      return Object.assign(result, {
        setHeader(name: string, value: string) {
          headers[name] = value
          return result
        },
      })
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: (callback: AuthCallback) => {
        mocks.authCallbacks.push(callback)
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } }
      },
    },
  },
}))

vi.mock("@/lib/offline-guard", () => ({ isOffline: () => mocks.isOffline() }))

vi.mock("@/lib/client-platform", () => ({
  detectClientPlatform: () => "web",
  isAutomatedClientEnvironment: () => mocks.isAutomated(),
}))

import {
  USAGE_FLUSH_INTERVAL_MS,
  flushUsageNow,
  resetUsageTrackerForTests,
  startUsageTracking,
  stopUsageTracking,
  trackScreen,
  trackTab,
} from "./usage-tracker"

const OWNER = "user-a"
let visibility: DocumentVisibilityState = "visible"
const fetchMock = vi.fn()

function sessionFor(userId: string | null) {
  return { data: { session: userId ? { user: { id: userId }, access_token: `token-${userId}` } : null } }
}

function sentEvents(callIndex = 0) {
  return mocks.rpc.mock.calls[callIndex][1].p_events as Array<{ t: string; k: string; c: number; d: number }>
}

function setVisibility(next: DocumentVisibilityState) {
  visibility = next
  document.dispatchEvent(new Event("visibilitychange"))
}

function emitAuth(event: string, userId: string | null) {
  mocks.authCallbacks.forEach((callback) => callback(event, userId ? { user: { id: userId } } : null))
}

async function settle() {
  for (let i = 0; i < 10; i += 1) await Promise.resolve()
}

function clickTracked(key: string, attrs: Record<string, string> = {}) {
  const portal = document.createElement("div")
  const button = document.createElement("button")
  button.setAttribute("data-track", key)
  Object.entries(attrs).forEach(([name, value]) => button.setAttribute(name, value))
  const inner = document.createElement("span")
  button.appendChild(inner)
  portal.appendChild(button)
  document.body.appendChild(portal)
  inner.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  portal.remove()
}

describe("usage-tracker (146-8·146-9·146-13·146-14)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance", "Date"] })
    visibility = "visible"
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility })
    mocks.rpc.mockReset().mockResolvedValue({ data: 1, error: null })
    mocks.maybeSingle.mockReset().mockResolvedValue({ data: { role: "user", usage_analytics_opt_out: false }, error: null })
    mocks.getSession.mockReset().mockImplementation(async () => sessionFor(OWNER))
    mocks.rpcHeaders.length = 0
    mocks.unsubscribe.mockReset()
    mocks.isOffline.mockReset().mockReturnValue(false)
    mocks.isAutomated.mockReset().mockReturnValue(false)
    mocks.authCallbacks.length = 0
    fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
    resetUsageTrackerForTests()
  })

  afterEach(() => {
    resetUsageTrackerForTests()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  describe("start conditions", () => {
    it("does not start in an automated environment", async () => {
      mocks.isAutomated.mockReturnValue(true)
      expect(await startUsageTracking(OWNER)).toBe(false)
      expect(mocks.maybeSingle).not.toHaveBeenCalled()
    })

    it("does not start for admins or opted-out users", async () => {
      mocks.maybeSingle.mockResolvedValueOnce({ data: { role: "admin", usage_analytics_opt_out: false }, error: null })
      expect(await startUsageTracking(OWNER)).toBe(false)
      mocks.maybeSingle.mockResolvedValueOnce({ data: { role: "user", usage_analytics_opt_out: true }, error: null })
      expect(await startUsageTracking(OWNER)).toBe(false)
      expect(mocks.authCallbacks).toHaveLength(0)
    })

    it("stays off for the run when the opt-out column is missing (42703)", async () => {
      mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "42703" } })
      expect(await startUsageTracking(OWNER)).toBe(false)
      expect(await startUsageTracking(OWNER)).toBe(false)
      expect(mocks.maybeSingle).toHaveBeenCalledTimes(1)
    })

    it("gives up this start on other lookup errors but may start later", async () => {
      mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "PGRST301" } })
      expect(await startUsageTracking(OWNER)).toBe(false)
      expect(await startUsageTracking(OWNER)).toBe(true)
    })

    it("ignores a start that was stopped while the lookup was pending", async () => {
      const pending = startUsageTracking(OWNER)
      stopUsageTracking()
      expect(await pending).toBe(false)
      clickTracked("btn:expense.add")
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()
    })
  })

  describe("views and sending", () => {
    it("records the screen and tab remembered before start and sends them on flush", async () => {
      trackTab("tab:expenses.subscriptions")
      trackScreen("screen:expenses")
      await startUsageTracking(OWNER)
      await flushUsageNow()
      expect(mocks.rpc).toHaveBeenCalledWith("record_usage_events", expect.objectContaining({ p_platform: "web" }))
      expect(mocks.rpcHeaders[0]).toEqual({ Authorization: `Bearer token-${OWNER}` })
      expect(sentEvents()).toEqual(
        expect.arrayContaining([
          { t: "screen_view", k: "screen:expenses", c: 1, d: 0 },
          { t: "tab_view", k: "tab:expenses.subscriptions", c: 1, d: 0 },
        ]),
      )
    })

    it("drops a remembered tab that belongs to another screen and invalid keys", async () => {
      trackTab("tab:expenses.subscriptions")
      trackScreen("screen:games")
      await startUsageTracking(OWNER)
      trackTab("Tab:Bad Key")
      await flushUsageNow()
      expect(sentEvents()).toEqual([{ t: "screen_view", k: "screen:games", c: 1, d: 0 }])
    })

    it("keeps the buffer while offline and sends it once back online", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      mocks.isOffline.mockReturnValue(true)
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()
      mocks.isOffline.mockReturnValue(false)
      await flushUsageNow()
      expect(sentEvents()).toEqual([{ t: "ui_click", k: "btn:expense.add", c: 1, d: 0 }])
    })

    it("sends every 2 minutes while visible and skips while hidden", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS)
      expect(mocks.rpc).toHaveBeenCalledTimes(1)

      clickTracked("btn:expense.add")
      visibility = "hidden" // no event: the interval itself must check visibility
      await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS)
      expect(mocks.rpc).toHaveBeenCalledTimes(1)
    })

    it("drops the batch after three consecutive failures", async () => {
      mocks.rpc.mockResolvedValue({ data: null, error: { code: "", message: "Failed to fetch" } })
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      await flushUsageNow()
      await flushUsageNow()
      expect(sentEvents(1)).toEqual([{ t: "ui_click", k: "btn:expense.add", c: 1, d: 0 }])
      await flushUsageNow()
      await flushUsageNow()
      expect(mocks.rpc).toHaveBeenCalledTimes(3)
    })

    it.each(["42883", "PGRST202"])("stops for the run when the RPC is missing (%s)", async (code) => {
      mocks.rpc.mockResolvedValueOnce({ data: null, error: { code } })
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      await flushUsageNow()
      expect(mocks.unsubscribe).toHaveBeenCalled()
      expect(await startUsageTracking(OWNER)).toBe(false)
    })

    it("stops and discards on 42501", async () => {
      mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } })
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      await flushUsageNow()
      clickTracked("btn:expense.add")
      await flushUsageNow()
      expect(mocks.rpc).toHaveBeenCalledTimes(1)
    })
  })

  describe("account boundary", () => {
    it("discards the buffer on SIGNED_OUT without sending", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      emitAuth("SIGNED_OUT", null)
      await flushUsageNow()
      await vi.advanceTimersByTimeAsync(USAGE_FLUSH_INTERVAL_MS)
      expect(mocks.rpc).not.toHaveBeenCalled()
      expect(mocks.unsubscribe).toHaveBeenCalled()
    })

    it("discards the buffer when the session user changes", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      emitAuth("SIGNED_IN", "user-b")
      mocks.getSession.mockImplementation(async () => sessionFor("user-b"))
      await startUsageTracking("user-b")
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()
    })

    it("does not send when the current session user is not the buffer owner", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      mocks.getSession.mockImplementation(async () => sessionFor("user-b"))
      await flushUsageNow()
      mocks.getSession.mockImplementation(async () => sessionFor(OWNER))
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()
    })

    it("does not restore a failed batch after a stop during the request", async () => {
      let rejectRpc: (reason: unknown) => void = () => {}
      mocks.rpc.mockImplementationOnce(() => new Promise((_, reject) => (rejectRpc = reject)))
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      const flushing = flushUsageNow()
      await settle()
      stopUsageTracking()
      await startUsageTracking(OWNER)
      rejectRpc(new Error("network"))
      await flushing
      await flushUsageNow()
      expect(mocks.rpc).toHaveBeenCalledTimes(1)
    })
  })

  describe("keepalive sends (CREV-008)", () => {
    it("sends with keepalive and the owner's bearer token when hidden", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      setVisibility("hidden")
      await settle()
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe("https://example.supabase.co/rest/v1/rpc/record_usage_events")
      expect(init).toMatchObject({
        method: "POST",
        keepalive: true,
        headers: { apikey: "anon-key", Authorization: `Bearer token-${OWNER}` },
      })
      expect(JSON.parse(init.body).p_events).toEqual([{ t: "ui_click", k: "btn:expense.add", c: 1, d: 0 }])
    })

    it("restores a failed hidden send but treats pagehide as one-shot", async () => {
      fetchMock.mockRejectedValue(new Error("network"))
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      setVisibility("hidden")
      await settle()
      window.dispatchEvent(new Event("pagehide"))
      await settle()
      expect(fetchMock).toHaveBeenCalledTimes(2)
      window.dispatchEvent(new Event("pagehide"))
      await settle()
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it("does not send when the session belongs to another user", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.add")
      mocks.getSession.mockImplementation(async () => sessionFor("user-b"))
      window.dispatchEvent(new Event("pagehide"))
      await settle()
      expect(fetchMock).not.toHaveBeenCalled()
    })
  })

  describe("dwell time (146-9)", () => {
    async function dwellEvents() {
      await flushUsageNow()
      const calls = mocks.rpc.mock.calls
      return calls.length ? sentEvents(calls.length - 1).filter((event) => event.t === "screen_dwell") : []
    }

    it("counts visible time and stops counting while hidden", async () => {
      trackScreen("screen:calendar")
      await startUsageTracking(OWNER)
      vi.advanceTimersByTime(10_000)
      fetchMock.mockResolvedValue({ ok: false, json: async () => ({ code: "" }) })
      setVisibility("hidden")
      await settle()
      vi.advanceTimersByTime(60_000)
      setVisibility("visible")
      vi.advanceTimersByTime(5_000)
      expect(await dwellEvents()).toEqual([{ t: "screen_dwell", k: "screen:calendar", c: 2, d: 15_000 }])
    })

    it("stops counting on window blur and resumes on focus", async () => {
      trackScreen("screen:calendar")
      await startUsageTracking(OWNER)
      vi.advanceTimersByTime(3_000)
      window.dispatchEvent(new Event("blur"))
      vi.advanceTimersByTime(60_000)
      window.dispatchEvent(new Event("focus"))
      vi.advanceTimersByTime(2_000)
      expect(await dwellEvents()).toEqual([{ t: "screen_dwell", k: "screen:calendar", c: 2, d: 5_000 }])
    })

    it("caps an idle segment at 5 minutes after the last input", async () => {
      trackScreen("screen:calendar")
      await startUsageTracking(OWNER)
      vi.advanceTimersByTime(60_000)
      document.dispatchEvent(new Event("keydown"))
      vi.advanceTimersByTime(20 * 60_000)
      expect(await dwellEvents()).toEqual([{ t: "screen_dwell", k: "screen:calendar", c: 1, d: 6 * 60_000 }])
    })

    it("closes an idle segment at the idle cutoff when input resumes", async () => {
      trackScreen("screen:calendar")
      await startUsageTracking(OWNER)
      document.dispatchEvent(new Event("keydown"))
      vi.advanceTimersByTime(20 * 60_000)
      document.dispatchEvent(new Event("keydown"))
      vi.advanceTimersByTime(10_000)
      expect(await dwellEvents()).toEqual([{ t: "screen_dwell", k: "screen:calendar", c: 2, d: 5 * 60_000 + 10_000 }])
    })

    it("caps a segment at 30 minutes and drops segments under 1 second", async () => {
      trackScreen("screen:calendar")
      await startUsageTracking(OWNER)
      for (let minute = 0; minute < 40; minute += 1) {
        vi.advanceTimersByTime(60_000)
        document.dispatchEvent(new Event("pointerdown"))
      }
      expect(await dwellEvents()).toEqual([{ t: "screen_dwell", k: "screen:calendar", c: 1, d: 30 * 60_000 }])

      mocks.rpc.mockClear()
      vi.advanceTimersByTime(500)
      trackScreen("screen:games")
      expect(await dwellEvents()).toEqual([])
    })

    it("does not split screen dwell on tab changes but splits on screen changes", async () => {
      trackScreen("screen:expenses")
      await startUsageTracking(OWNER)
      vi.advanceTimersByTime(4_000)
      trackTab("tab:expenses.subscriptions")
      vi.advanceTimersByTime(4_000)
      trackScreen("screen:games")
      vi.advanceTimersByTime(2_000)
      expect(await dwellEvents()).toEqual(
        expect.arrayContaining([
          { t: "screen_dwell", k: "screen:expenses", c: 1, d: 8_000 },
          { t: "screen_dwell", k: "screen:games", c: 1, d: 2_000 },
        ]),
      )
    })
  })

  describe("click delegation (146-13)", () => {
    it("counts portal clicks, skips disabled elements and stops after stop", async () => {
      await startUsageTracking(OWNER)
      clickTracked("btn:expense.confirm_payment")
      clickTracked("btn:expense.add", { disabled: "" })
      clickTracked("btn:expense.add", { "aria-disabled": "true" })
      await flushUsageNow()
      expect(sentEvents()).toEqual([{ t: "ui_click", k: "btn:expense.confirm_payment", c: 1, d: 0 }])

      stopUsageTracking()
      mocks.rpc.mockClear()
      clickTracked("btn:expense.confirm_payment")
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()
    })
  })

  describe("hidden mount (146-14)", () => {
    it("records nothing until the window first becomes visible", async () => {
      visibility = "hidden"
      trackScreen("screen:calendar")
      trackTab("tab:calendar.sidebar_expense")
      await startUsageTracking(OWNER)
      vi.advanceTimersByTime(60_000)
      await flushUsageNow()
      expect(mocks.rpc).not.toHaveBeenCalled()

      setVisibility("visible")
      vi.advanceTimersByTime(3_000)
      await flushUsageNow()
      expect(sentEvents()).toEqual(
        expect.arrayContaining([
          { t: "screen_view", k: "screen:calendar", c: 1, d: 0 },
          { t: "tab_view", k: "tab:calendar.sidebar_expense", c: 1, d: 0 },
          { t: "screen_dwell", k: "screen:calendar", c: 1, d: 3_000 },
        ]),
      )
      expect(sentEvents()).toHaveLength(3)
    })
  })
})
