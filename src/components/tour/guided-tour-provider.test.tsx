import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GuidedTourProvider, useGuidedTour } from "./guided-tour-provider"
import { ANCHOR_WAIT_MS } from "./guided-tour"
import { getGuidedTourStorageKey, getTourSteps } from "@/lib/guided-tour"

const { navigation } = vi.hoisted(() => ({
  navigation: { pathname: "/dashboard", push: vi.fn() },
}))

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push, replace: vi.fn() }),
}))

const HOME_ANCHORS = ["nav", "summary", "view-controls", "calendar", "sidebar", "quick-start"]

function Page({ anchors, hidden = [] }: { anchors: string[]; hidden?: string[] }) {
  const { startTour, isTourOpen, tourCompleted, isTourAvailable } = useGuidedTour()
  return (
    <div>
      <button type="button" onClick={startTour}>start</button>
      <span data-testid="available">{String(isTourAvailable)}</span>
      <span data-testid="state">{`${isTourOpen ? "open" : "closed"}:${String(tourCompleted)}`}</span>
      {anchors.map((anchor) => (
        <div key={anchor} data-tour={anchor} data-hidden={hidden.includes(anchor) ? "1" : undefined}>
          {anchor}
        </div>
      ))}
    </div>
  )
}

function renderTour(props: { anchors: string[]; hidden?: string[] }, userId: string | null = "u1") {
  return render(
    <GuidedTourProvider userId={userId}>
      <Page {...props} />
    </GuidedTourProvider>,
  )
}

function clickNext(times = 1) {
  for (let i = 0; i < times; i += 1) {
    fireEvent.click(screen.getByRole("button", { name: /^(다음|완료)$/ }))
  }
}

describe("GuidedTourProvider", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    navigation.pathname = "/dashboard"
    navigation.push.mockReset()
    window.localStorage.clear()
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const size = this.dataset.hidden === "1" ? 0 : 40
      return { top: 100, left: 100, width: size, height: size, right: 140, bottom: 140, x: 100, y: 100, toJSON: () => ({}) } as DOMRect
    })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("알파 채널에서는 투어를 쓸 수 없고 시작해도 열리지 않는다", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "")
    renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("state").textContent).toBe("closed:false")
    expect(screen.getByTestId("available").textContent).toBe("false")
  })

  it("1단계 환영 카드를 보이고 다음을 누르면 앵커를 하이라이트한다", () => {
    renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))

    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(screen.getByText("ChronoLedger 시작하기")).toBeTruthy()
    expect(screen.getByTestId("guided-tour-progress").textContent).toBe(`1 / ${getTourSteps(true).length}`)
    expect(screen.queryByTestId("guided-tour-highlight")).toBeNull()

    clickNext()
    expect(screen.getByText("주요 메뉴")).toBeTruthy()
    expect(screen.getByTestId("guided-tour-highlight")).toBeTruthy()
  })

  it("CSS로 숨겨진 앵커 단계는 기다리지 않고 건너뛴다", () => {
    renderTour({ anchors: HOME_ANCHORS, hidden: ["sidebar"] })
    fireEvent.click(screen.getByText("start"))
    clickNext(4)
    expect(screen.getByText("일정 캘린더")).toBeTruthy()
    clickNext()
    expect(screen.getByText("단축키·다시 보기")).toBeTruthy()
    // 이전으로 돌아갈 때도 숨겨진 단계를 건너뜀
    fireEvent.click(screen.getByRole("button", { name: "이전" }))
    expect(screen.getByText("일정 캘린더")).toBeTruthy()
  })

  it("다음 단계가 다른 화면이면 한 번 이동하고, 도착 후 앵커가 나타나면 짚는다", () => {
    const view = renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))
    clickNext(7)

    expect(navigation.push).toHaveBeenCalledTimes(1)
    expect(navigation.push).toHaveBeenCalledWith("/dashboard/games")
    expect(screen.getByText("화면 불러오는 중...")).toBeTruthy()

    navigation.pathname = "/dashboard/games"
    view.rerender(
      <GuidedTourProvider userId="u1">
        <Page anchors={["nav", "games-actions", "games-list"]} />
      </GuidedTourProvider>,
    )
    expect(screen.getByText("게임 구독")).toBeTruthy()
    expect(screen.getByTestId("guided-tour-highlight")).toBeTruthy()
    expect(navigation.push).toHaveBeenCalledTimes(1)
  })

  it("설정 화면 등 다른 화면에서 시작하면 1단계 홈 화면으로 이동한다", () => {
    navigation.pathname = "/dashboard/settings"
    renderTour({ anchors: ["settings-tour"] })
    fireEvent.click(screen.getByText("start"))
    expect(navigation.push).toHaveBeenCalledWith("/dashboard")
    expect(screen.getByText("화면 불러오는 중...")).toBeTruthy()
  })

  it("게임 화면 앵커가 없으면 대기 시간 뒤 다음 단계로 넘어간다", () => {
    vi.useFakeTimers()
    const view = renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))
    clickNext(7)
    navigation.pathname = "/dashboard/games"
    view.rerender(
      <GuidedTourProvider userId="u1">
        <Page anchors={["games-list"]} />
      </GuidedTourProvider>,
    )
    expect(screen.getByText("화면 불러오는 중...")).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(ANCHOR_WAIT_MS + 200)
    })
    expect(screen.getByText("내 구독 게임")).toBeTruthy()
  })

  it("Esc로 건너뛰면 완료로 기록하고 닫는다", () => {
    renderTour({ anchors: HOME_ANCHORS })
    expect(screen.getByTestId("state").textContent).toBe("closed:false")
    fireEvent.click(screen.getByText("start"))
    fireEvent.keyDown(window, { key: "Escape" })
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("state").textContent).toBe("closed:true")
    expect(window.localStorage.getItem(getGuidedTourStorageKey("u1"))).toBe("1")
  })

  it("도착한 뒤 사용자가 다른 화면으로 가면 투어를 끝낸다", () => {
    const view = renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))
    clickNext()
    navigation.pathname = "/dashboard/expenses"
    view.rerender(
      <GuidedTourProvider userId="u1">
        <Page anchors={HOME_ANCHORS} />
      </GuidedTourProvider>,
    )
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("state").textContent).toBe("closed:true")
  })

  it("게스트는 홈 단계만 진행하고 마지막에 완료로 닫으며 저장소에 기록하지 않는다", () => {
    renderTour({ anchors: HOME_ANCHORS }, null)
    fireEvent.click(screen.getByText("start"))
    const total = getTourSteps(false).length
    clickNext(total - 1)
    expect(screen.getByRole("button", { name: "완료" })).toBeTruthy()
    clickNext()
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(navigation.push).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
  })
})
