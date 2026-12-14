import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GuidedTourProvider, useGuidedTour } from "./guided-tour-provider"
import { GuidedTourHost } from "./guided-tour-host"
import { ANCHOR_WAIT_MS, ROUTE_WAIT_MS } from "./guided-tour"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { getGuidedTourStorageKey, getTourSteps } from "@/lib/guided-tour"

const { navigation } = vi.hoisted(() => ({
  navigation: { pathname: "/dashboard", push: vi.fn() },
}))

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push, replace: vi.fn() }),
}))

const HOME_ANCHORS = ["nav", "summary", "view-controls", "calendar", "sidebar", "quick-start"]

function Page({ anchors, hidden = [], modalOpen = false }: { anchors: string[]; hidden?: string[]; modalOpen?: boolean }) {
  const { startTour, isTourOpen, tourCompleted, isTourAvailable } = useGuidedTour()
  return (
    <div>
      <button type="button" onClick={startTour}>start</button>
      <span data-testid="available">{String(isTourAvailable)}</span>
      <span data-testid="state">{`${isTourOpen ? "open" : "closed"}:${String(tourCompleted)}`}</span>
      <Dialog open={modalOpen}>
        <DialogContent>
          <DialogTitle>기한 지난 예정 지출</DialogTitle>
          <DialogDescription>정리 필요</DialogDescription>
        </DialogContent>
      </Dialog>
      {anchors.map((anchor) => (
        <div key={anchor} data-tour={anchor} data-hidden={hidden.includes(anchor) ? "1" : undefined}>
          {anchor}
        </div>
      ))}
    </div>
  )
}

function renderTour(props: { anchors: string[]; hidden?: string[]; modalOpen?: boolean }, userId: string | null = "u1") {
  return render(
    <GuidedTourProvider>
        <GuidedTourHost userId={userId} />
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
    navigation.pathname = "/dashboard"
    navigation.push.mockReset()
    window.localStorage.clear()
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const size = this.dataset.hidden === "1" ? 0 : 40
      return { top: 100, left: 100, width: size, height: size, right: 140, bottom: 140, x: 100, y: 100, toJSON: () => ({}) } as DOMRect
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("투어 호스트가 없으면(게이트 꺼짐) 투어를 쓸 수 없고 시작해도 열리지 않는다", () => {
    render(
      <GuidedTourProvider>
        <Page anchors={HOME_ANCHORS} />
      </GuidedTourProvider>,
    )
    fireEvent.click(screen.getByText("start"))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("available").textContent).toBe("false")
    expect(screen.getByTestId("state").textContent).toBe("closed:null")
  })

  it("투어가 열린 상태에서 호스트가 언마운트되면(플래그 꺼짐) 투어가 닫히고 완료로 기록하지 않는다", () => {
    const view = renderTour({ anchors: HOME_ANCHORS })
    fireEvent.click(screen.getByText("start"))
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(screen.getByTestId("state").textContent).toBe("open:false")
    view.rerender(
      <GuidedTourProvider>
        <Page anchors={HOME_ANCHORS} />
      </GuidedTourProvider>,
    )
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByTestId("state").textContent).toBe("closed:null")
    expect(screen.getByTestId("available").textContent).toBe("false")
    expect(window.localStorage.getItem(getGuidedTourStorageKey("u1"))).toBeNull()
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
      <GuidedTourProvider>
        <GuidedTourHost userId="u1" />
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
      <GuidedTourProvider>
        <GuidedTourHost userId="u1" />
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
      <GuidedTourProvider>
        <GuidedTourHost userId="u1" />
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

  it("리뷰 P2: 투어 밖 모달(기한 지난 지출 등)이 열려 있으면 숨기고 대기하다가 닫히면 같은 단계로 다시 보인다", async () => {
    const view = renderTour({ anchors: HOME_ANCHORS, modalOpen: true })
    fireEvent.click(screen.getByText("start"))
    const tour = screen.getByTestId("guided-tour")
    expect(tour.getAttribute("data-suspended")).toBe("true")
    expect(tour.className).toContain("hidden")
    // 대기 중에는 투어가 키 입력을 받지 않음(Esc로 투어가 닫히지 않음)
    fireEvent.keyDown(window, { key: "ArrowRight" })

    view.rerender(
      <GuidedTourProvider>
        <GuidedTourHost userId="u1" />
        <Page anchors={HOME_ANCHORS} modalOpen={false} />
      </GuidedTourProvider>,
    )
    await waitFor(() => expect(screen.getByTestId("guided-tour").getAttribute("data-suspended")).toBeNull())
    expect(screen.getByText("ChronoLedger 시작하기")).toBeTruthy()
    clickNext()
    expect(screen.getByText("주요 메뉴")).toBeTruthy()
  })

  it("리뷰 P3: Tab은 카드 안 버튼 사이에서만 순환하고 종료 시 시작 버튼으로 포커스를 되돌린다", async () => {
    renderTour({ anchors: HOME_ANCHORS })
    const start = screen.getByText("start")
    start.focus()
    fireEvent.click(start)
    clickNext()
    const skip = screen.getByRole("button", { name: "건너뛰기" })
    const next = screen.getByRole("button", { name: "다음" })
    next.focus()
    fireEvent.keyDown(window, { key: "Tab" })
    expect(document.activeElement).toBe(skip)
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true })
    expect(document.activeElement).toBe(next)

    fireEvent.click(skip)
    await waitFor(() => expect(document.activeElement).toBe(start))
  })

  it("리뷰 P3: 화면 이동을 요청한 뒤 제한 시간 안에 도착하지 못하면 투어를 끝낸다", () => {
    vi.useFakeTimers()
    navigation.pathname = "/dashboard/settings"
    renderTour({ anchors: [] })
    fireEvent.click(screen.getByText("start"))
    expect(navigation.push).toHaveBeenCalledWith("/dashboard")
    act(() => {
      vi.advanceTimersByTime(ROUTE_WAIT_MS + 100)
    })
    expect(screen.queryByTestId("guided-tour")).toBeNull()
    expect(screen.getByTestId("state").textContent).toBe("closed:true")
  })
})
