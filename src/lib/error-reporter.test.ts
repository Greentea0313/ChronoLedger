import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  getErrorScreen,
  listenForClientErrors,
  MAX_REPORTS_PER_LOAD,
  maskErrorMessage,
  reportClientError,
  resetErrorReporterForTests,
} from "./error-reporter"

const APP_STACK = "TypeError: x\n    at a (https://gacha-note.pages.dev/_next/static/chunks/app/dashboard/page-1a2b.js:1:234)"
const WEB = { platform: "web", isAutomated: false } as const
const fetchMock = vi.fn()
let stopListening = () => {}

function appError(message = "boom", name = "TypeError") {
  return Object.assign(new Error(message), { name, stack: APP_STACK })
}
const sentBodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body))

beforeEach(() => {
  resetErrorReporterForTests()
  stopListening = listenForClientErrors(WEB)
  fetchMock.mockReset().mockResolvedValue({ status: 200 })
  vi.stubGlobal("fetch", fetchMock)
  vi.stubEnv("NODE_ENV", "production")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-key")
  vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.2.3")
  window.history.replaceState(null, "", "/dashboard/expenses?month=2026-01")
})

afterEach(() => {
  stopListening()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("maskErrorMessage", () => {
  it.each([
    ["Cannot read properties of undefined (reading 'map')", "Cannot read properties of undefined (reading 'map')"],
    [`Unexpected token '가', "가챠 50000원" is not valid JSON`, `Unexpected token '<text>', "<text>" is not valid JSON`],
    [`"my secret memo" is not valid JSON`, `"<text>" is not valid JSON`],
    ['bad "first line\nsecret diary"', 'bad "<text>"'],
    [`Can't parse "secret ${"diary ".repeat(200)}"`, `Can't parse "<text>`],
    ["Can't find variable: foo", "Can't find variable: foo"],
    ["저장 실패 me@example.com 15,000", "<text> <text> <email> #"],
    ["at https://x.example/a?token=1 id 6f1c2b7e-1111-4222-8333-123456789abc", "at <url> id <id>"],
    ["Minified React error #418; visit https://react.dev/errors/418", "Minified React error #418; visit <url>"],
    ["jwt eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abc", "jwt <token>"],
  ])("masks %s", (input, expected) => {
    expect(maskErrorMessage(input)).toBe(expected)
  })
})

describe("getErrorScreen", () => {
  it("keeps allow-listed paths only and hides IDs", () => {
    expect(getErrorScreen("/dashboard/")).toBe("/dashboard")
    expect(getErrorScreen("/games/6f1c2b7e-1111-4222-8333-123456789abc")).toBe("/games/:id")
    expect(getErrorScreen("/somewhere/private")).toBe("other")
  })
})

describe("reportClientError", () => {
  it("sends masked fields with the public key only, never the user's session", () => {
    localStorage.setItem("sb-db-auth-token", JSON.stringify({ access_token: "user-token" }))
    reportClientError(appError("fail 12345"))
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://db.example/rest/v1/rpc/record_client_error")
    expect(init.headers.Authorization).toBe("Bearer public-key")
    expect(JSON.stringify(init)).not.toContain("user-token")
    expect(sentBodies()[0]).toEqual({
      p_name: "TypeError",
      p_message: "fail #",
      p_screen: "/dashboard/expenses",
      p_location: "app/dashboard/page-1a2b.js:1:234",
      p_platform: "web",
      p_app_version: "1.2.3",
    })
    localStorage.clear()
  })

  it("marks beta builds", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    reportClientError(appError())
    expect(sentBodies()[0].p_app_version).toBe("1.2.3-beta")
  })

  it("sends the same error once and stops at the per-load limit", () => {
    reportClientError(appError())
    reportClientError(appError())
    expect(fetchMock).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 20; i += 1) reportClientError(appError("boom", `E${"x".repeat(i)}`))
    expect(fetchMock).toHaveBeenCalledTimes(MAX_REPORTS_PER_LOAD)
  })

  it("ignores noise: network loss, aborts, Next.js control flow, offline, bots and development", () => {
    reportClientError(appError("Failed to fetch"))
    reportClientError(appError("Load failed (db.example)"))
    reportClientError(appError("x", "AbortError"))
    reportClientError(Object.assign(appError(), { digest: "NEXT_NOT_FOUND" }))
    reportClientError("string")
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    reportClientError(appError())
    vi.restoreAllMocks()
    listenForClientErrors({ ...WEB, isAutomated: true })()
    reportClientError(appError())
    listenForClientErrors(WEB)()
    vi.stubEnv("NODE_ENV", "development")
    reportClientError(appError())
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("stops for this load when the migration is not applied, and never throws", async () => {
    fetchMock.mockResolvedValueOnce({ status: 404 })
    reportClientError(appError("a"))
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    reportClientError(appError("b"))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resetErrorReporterForTests()
    fetchMock.mockRejectedValueOnce(new Error("down"))
    expect(() => reportClientError(appError("c"))).not.toThrow()
  })
})

describe("listenForClientErrors", () => {
  const reject = (reason: unknown) => window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }))

  it("reports app errors and Supabase error objects but not extension errors, until cleaned up", () => {
    window.dispatchEvent(Object.assign(new Event("error"), { error: appError("from app") }))
    reject({ code: "42501", message: "permission denied", details: null })
    expect(sentBodies().map((body) => body.p_message)).toEqual(["from app", "permission denied"])

    reject(Object.assign(new Error("ext"), { stack: "Error: ext\n at chrome-extension://abc/content.js:1:2" }))
    reject({ message: "no code" })
    reject({ code: "", message: "TypeError: Failed to fetch (db.example)", details: "", hint: "" })
    reject({ code: "", message: "AbortError: signal is aborted without reason", details: "", hint: "" })
    window.dispatchEvent(Object.assign(new Event("error"), { error: null }))
    stopListening()
    reject(appError("after stop"))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
