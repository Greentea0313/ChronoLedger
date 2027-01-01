import { afterEach, describe, expect, it, vi } from "vitest"
import {
  GUIDED_TOUR_STEPS,
  getGuidedTourStorageKey,
  getTourAnchorState,
  getTourSteps,
  isTourAutoStartAccount,
  markGuidedTourCompleted,
  readGuidedTourCompleted,
} from "./guided-tour"

describe("guided-tour", () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it("로그인 사용자는 홈·게임·소비·설정 4개 화면 단계를 순서대로 진행한다", () => {
    const routes = getTourSteps(true).map((step) => step.route)
    expect(routes).toEqual(GUIDED_TOUR_STEPS.map((step) => step.route))
    const order = Array.from(new Set(routes))
    expect(order).toEqual(["/dashboard", "/dashboard/games", "/dashboard/expenses", "/dashboard/settings"])
  })

  it("게스트는 로그인 전용 단계를 빼고 홈 화면 단계만 진행한다", () => {
    const steps = getTourSteps(false)
    expect(steps.length).toBeGreaterThan(0)
    expect(steps.every((step) => step.route === "/dashboard" && !step.signedInOnly)).toBe(true)
  })

  it("자동 시작 대상은 가입 7일 이내 계정뿐이다", () => {
    const now = Date.parse("2027-01-10T00:00:00Z")
    expect(isTourAutoStartAccount("2027-01-09T00:00:00Z", now)).toBe(true)
    expect(isTourAutoStartAccount("2027-01-03T00:00:00Z", now)).toBe(true)
    expect(isTourAutoStartAccount("2027-01-02T23:59:59Z", now)).toBe(false)
    expect(isTourAutoStartAccount(undefined, now)).toBe(false)
  })

  it("단계 id와 앵커가 중복되지 않는다", () => {
    const ids = GUIDED_TOUR_STEPS.map((step) => step.id)
    const anchors = GUIDED_TOUR_STEPS.map((step) => step.anchor).filter(Boolean)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(anchors).size).toBe(anchors.length)
  })

  it("완료 상태를 사용자별 키로 저장하고 읽는다", () => {
    expect(readGuidedTourCompleted("u1")).toBe(false)
    markGuidedTourCompleted("u1")
    expect(window.localStorage.getItem(getGuidedTourStorageKey("u1"))).toBe("1")
    expect(readGuidedTourCompleted("u1")).toBe(true)
    expect(readGuidedTourCompleted("u2")).toBe(false)
  })

  it("저장소를 읽을 수 없으면 null을 돌려 자동 시작하지 않게 한다", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    expect(readGuidedTourCompleted("u1")).toBeNull()
  })

  it("앵커 상태를 없음·숨김·표시로 판정한다", () => {
    expect(getTourAnchorState(null)).toBe("missing")
    const element = document.createElement("div")
    expect(getTourAnchorState(element)).toBe("hidden")
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({ width: 10, height: 10 } as DOMRect)
    expect(getTourAnchorState(element)).toBe("visible")
  })
})
