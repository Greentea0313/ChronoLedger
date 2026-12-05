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

  it("인라인 스크립트가 Tauri·Supabase 세션 키 체크 및 /dashboard 리디렉션을 포함한다", () => {
    expect(LANDING_REDIRECT_SCRIPT).toContain("__TAURI_INTERNALS__")
    expect(LANDING_REDIRECT_SCRIPT).toContain("sb-.+-auth-token")
    expect(LANDING_REDIRECT_SCRIPT).toContain('window.location.replace("/dashboard")')
  })
})
