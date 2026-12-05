import { afterEach, describe, expect, it, vi } from "vitest"
import {
  LANDING_REDIRECT_SCRIPT,
  shouldRedirectLandingToDashboard,
} from "./landing-redirect"

function createMemoryStorage(entries: Record<string, string>): Storage {
  const keys = Object.keys(entries)
  return {
    get length() {
      return keys.length
    },
    clear() {},
    getItem(key: string) {
      return entries[key] ?? null
    },
    key(index: number) {
      return keys[index] ?? null
    },
    removeItem() {},
    setItem() {},
  }
}

describe("landing-redirect (133-3)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("Tauri 환경(__TAURI_INTERNALS__)이면 대시보드로 이동한다", () => {
    const win = {
      __TAURI_INTERNALS__: {},
      localStorage: createMemoryStorage({}),
    }
    expect(shouldRedirectLandingToDashboard(win)).toBe(true)
  })

  it("Supabase 세션 키(sb-*-auth-token)가 localStorage에 있으면 대시보드로 이동한다", () => {
    const win = {
      localStorage: createMemoryStorage({
        theme: "dark",
        "sb-abcdef-auth-token": '{"access_token":"x"}',
      }),
    }
    expect(shouldRedirectLandingToDashboard(win)).toBe(true)
  })

  it("Tauri도 세션 키도 없으면 랜딩 페이지를 유지한다", () => {
    const win = {
      localStorage: createMemoryStorage({
        theme: "dark",
        "other-key": "1",
      }),
    }
    expect(shouldRedirectLandingToDashboard(win)).toBe(false)
  })

  it("배포되는 인라인 스크립트 문자열이 가짜 window(Tauri·세션 키·비로그인)에서 동일하게 동작한다", () => {
    const runScript = (fakeWindow: Record<string, unknown>) => {
      const fn = new Function("window", LANDING_REDIRECT_SCRIPT)
      fn(fakeWindow)
    }

    const replaceTauri = vi.fn()
    runScript({
      __TAURI_INTERNALS__: {},
      localStorage: createMemoryStorage({}),
      location: { replace: replaceTauri },
    })
    expect(replaceTauri).toHaveBeenCalledWith("/dashboard")

    const replaceSession = vi.fn()
    runScript({
      localStorage: createMemoryStorage({ "sb-proj-auth-token": '{"access_token":"x"}' }),
      location: { replace: replaceSession },
    })
    expect(replaceSession).toHaveBeenCalledWith("/dashboard")

    const replaceGuest = vi.fn()
    runScript({
      localStorage: createMemoryStorage({ theme: "dark" }),
      location: { replace: replaceGuest },
    })
    expect(replaceGuest).not.toHaveBeenCalled()
  })
})
