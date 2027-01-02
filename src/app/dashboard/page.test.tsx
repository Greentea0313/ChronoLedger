import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import DashboardPage from "./page"
import { getGridRange } from "@/lib/calendar-utils"

// 대시보드 전체를 렌더하는 이 파일의 테스트는 전체 병렬 실행에서 기본 5초에 근접(5~6.7초 실측)해 간헐 실패하므로 파일 단위로 제한을 늘린다(RC-REV-001).
vi.setConfig({ testTimeout: 20000 })

const {
  from,
  useAuth,
  ensureMonthlySubscriptionExpenses,
  downloadUserIcon,
  loadSchedulePreference,
  guidedTour,
} = vi.hoisted(() => ({
  guidedTour: { isTourAvailable: false, isTourOpen: false, tourCompleted: null as boolean | null, startTour: vi.fn() },
  from: vi.fn(),
  useAuth: vi.fn(),
  ensureMonthlySubscriptionExpenses: vi.fn(),
  downloadUserIcon: vi.fn().mockResolvedValue(null),
  loadSchedulePreference: vi.fn(),
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/subscription-sync", () => ({ ensureMonthlySubscriptionExpenses }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon }))
vi.mock("@/lib/schedule-preferences", () => ({ loadSchedulePreference }))
vi.mock("@/components/tour/guided-tour-provider", () => ({ useGuidedTour: () => guidedTour }))

function createQueryBuilder() {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    maybeSingle: vi.fn(),
    gte: vi.fn(),
    lt: vi.fn(),
    or: vi.fn(),
  }
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.in.mockReturnValue(query)
  query.order.mockReturnValue(query)
  query.gte.mockReturnValue(query)
  query.lt.mockReturnValue(query)
  query.or.mockReturnValue(query)
  return query
}

function createThenableBuilder(data: unknown[]) {
  const query = createQueryBuilder()
  query.maybeSingle.mockResolvedValue({ data: data[0] ?? null, error: null })
  Object.assign(query, {
    then: (resolve: (value: unknown) => unknown) => resolve({ data, error: null }),
  })
  return query
}

describe("DashboardPage", () => {
  beforeEach(() => {
    window.localStorage.clear()
    // Most scenarios use a user without subscribed games; keep the R38 onboarding modal out of their way.
    window.localStorage.setItem("gachanote:game-onboarding-dismissed:user-1", "1")
    loadSchedulePreference.mockResolvedValue({ showUnofficialSchedules: false, isAvailable: true })
  })

  it("오늘/이번 주 요약 스트립과 주차별 리스트 토글이 동작한다", async () => {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({ data: { total_asset: 0, default_budget: 0 }, error: null })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: null, error: null })
    const wallets = createQueryBuilder()
    wallets.eq.mockResolvedValue({ data: [], error: null })
    const schedules = createQueryBuilder()
    schedules.gte.mockResolvedValue({
      data: [
        { id: "s1", title: "당일 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "game-1", is_official: true },
        { id: "s2", title: "장기 콘텐츠", schedule_type: "CONTENTS", start_date: "2000-01-01", end_date: "2999-12-31", game_id: "game-1", is_official: true },
      ],
      error: null,
    })
    const memos = createQueryBuilder()
    memos.lt.mockResolvedValue({ data: [], error: null })
    const expenses = createQueryBuilder()
    expenses.lt.mockResolvedValue({
      data: [
        { id: "e1", title: "확정 패키지", final_amount: 30000, status: "CONFIRMED", target_date: today, end_date: null, game_id: "game-1" },
        { id: "e2", title: "예정 패키지", final_amount: 5000, status: "PLANNED", target_date: today, end_date: today, game_id: "game-1" },
      ],
      error: null,
    })
    const userGames = createQueryBuilder()
    userGames.eq.mockResolvedValue({ data: [{ game_id: "game-1" }], error: null })

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "store_wallets": return wallets
        case "game_schedules": return schedules
        case "personal_memos": return memos
        case "expenses": return expenses
        case "user_games": return userGames
        default: return createQueryBuilder()
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    expect(screen.getByTestId("summary-starts-today").textContent).toBe("1")
    expect(screen.getByTestId("summary-ends-today").textContent).toBe("1")
    expect(screen.getByTestId("summary-ongoing-week").textContent).toBe("2")
    expect(screen.getByTestId("summary-planned-week").textContent).toBe("5,000 원")

    // DSW-REV-001: the summary stays tied to the KST current week while browsing other months.
    fireEvent.click(screen.getByRole("button", { name: "다음 달" }))
    fireEvent.click(screen.getByRole("button", { name: "다음 달" }))
    expect(await screen.findByText(`${new Date(now.getFullYear(), now.getMonth() + 2, 1).getFullYear()}년 ${new Date(now.getFullYear(), now.getMonth() + 2, 1).getMonth() + 1}월`)).toBeTruthy()
    expect(screen.getByTestId("summary-starts-today").textContent).toBe("1")
    expect(screen.getByTestId("summary-ends-today").textContent).toBe("1")
    expect(screen.getByTestId("summary-ongoing-week").textContent).toBe("2")
    expect(screen.getByTestId("summary-planned-week").textContent).toBe("5,000 원")
    fireEvent.click(screen.getByRole("button", { name: "이전 달" }))
    fireEvent.click(screen.getByRole("button", { name: "이전 달" }))

    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
    expect(screen.queryByLabelText("월간 캘린더")).toBeNull()
    // Mobile: the main column is a minmax(0,1fr) track that may shrink, so long one-line titles cannot widen the page.
    const mainColumn = screen.getByRole("group", { name: "보기 방식" }).closest("div.space-y-4") as HTMLElement
    expect(mainColumn.className).toContain("min-w-0")
    expect((mainColumn.parentElement as HTMLElement).className).toContain("grid-cols-1")
    const current = screen.getAllByTestId("week-group").filter((group) => group.getAttribute("data-current-week") === "true")
    expect(current).toHaveLength(1)
    expect(current[0].textContent).toContain("예정 5,000원 · 확정 30,000원")

    fireEvent.click(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "전체" }))
    fireEvent.click(screen.getByRole("button", { name: "캘린더형" }))
    expect(screen.getByLabelText("월간 캘린더")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
    expect(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "픽업" }).getAttribute("aria-pressed")).toBe("true")
    expect(within(screen.getByRole("group", { name: "픽업 하위 필터" })).getByRole("button", { name: "신규" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("일정 표시 설정 조회가 실패해도 대시보드를 그리고 공식 일정만 표시한다", async () => {
    const now = new Date()
    const selectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
    loadSchedulePreference.mockRejectedValue(new Error("network"))
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({ data: { total_asset: 100000, default_budget: 0 }, error: null })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: null, error: null })
    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "game_schedules": return createThenableBuilder([
          { id: "s1", title: "공식 픽업", schedule_type: "PICKUP", start_date: selectedDate, end_date: selectedDate, game_id: "game-1", is_official: true },
          { id: "s2", title: "테스트 서버 일정", schedule_type: "CONTENTS", start_date: selectedDate, end_date: selectedDate, game_id: "game-1", is_official: false },
        ])
        case "user_games": return createThenableBuilder([{ game_id: "game-1" }])
        default: return createThenableBuilder([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByText("일정 표시 설정을 불러오지 못해 공식 일정만 표시합니다.")).toBeTruthy()
    expect(screen.getByLabelText("월간 캘린더")).toBeTruthy()
    expect(screen.getAllByText("공식 픽업").length).toBeGreaterThan(0)
    expect(screen.queryByText("테스트 서버 일정")).toBeNull()
    consoleSpy.mockRestore()
  })

  it("조회 하나가 실패하면 안내를 보여 주고 다시 시도가 성공하면 안내를 지운다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    let fail = true
    const failed = createQueryBuilder()
    Object.assign(failed, {
      then: (resolve: (value: unknown) => unknown) => resolve({ data: null, error: { message: "network" } }),
    })
    from.mockImplementation((table: string) => (table === "personal_memos" && fail ? failed : createThenableBuilder([])))

    render(<DashboardPage />)

    expect((await screen.findByRole("alert")).textContent).toContain("대시보드 데이터를 불러오지 못했습니다.")

    fail = false
    const retry = await screen.findByRole("button", { name: "다시 시도" })
    fireEvent.click(retry)

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull())
    consoleSpy.mockRestore()
  })

  it("그리드 범위의 end_date PLANNED 행을 병합하고 기한 지난 항목이 있으면 차단 모달을 자동으로 연다", async () => {
    const now = new Date()
    const selectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const targetBuilder = createThenableBuilder([])
    const endDateBuilder = createThenableBuilder([
      { id: "p1", title: "다월 픽업", final_amount: 40000, status: "PLANNED", target_date: "2000-01-01", end_date: selectedDate, game_id: "game-1" },
    ])
    const overdueBuilder = createThenableBuilder([
      { id: "o1", title: "만료 예정", final_amount: 10000, status: "PLANNED", target_date: "2000-01-01", end_date: "2000-01-02", original_price: 10000 },
    ])
    // Each load issues 3 grid queries followed by 2 current-week summary queries; the effect reloads once after the first load.
    const expenseBuilders = [targetBuilder, endDateBuilder, overdueBuilder, createThenableBuilder([]), createThenableBuilder([])]
    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }
    let expenseCall = 0
    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "expenses": return expenseBuilders[expenseCall++ % expenseBuilders.length]
        default: return list([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByText("기한이 지난 예정 지출")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
    expect(screen.getByText("만료 예정")).toBeTruthy()
    const range = getGridRange(now.getFullYear(), now.getMonth() + 1)
    expect(endDateBuilder.eq).toHaveBeenCalledWith("status", "PLANNED")
    expect(endDateBuilder.gte).toHaveBeenCalledWith("end_date", range.startDate)
    expect(endDateBuilder.lt).toHaveBeenCalledWith("end_date", range.endDateExclusive)
    expect(overdueBuilder.eq).toHaveBeenCalledWith("status", "PLANNED")
  })

  it("renders minimalist calendar and selected-day sidebar details", async () => {
    const now = new Date()
    const selectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(1)

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({
      data: { total_asset: 100000, default_budget: 300000 },
      error: null,
    })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: { budget_amount: 300000 }, error: null })
    const wallets = createQueryBuilder()
    wallets.eq.mockResolvedValue({
      data: [{ platform: "GOOGLE_PLAY", current_balance: 1200 }],
      error: null,
    })
    const schedules = createQueryBuilder()
    schedules.gte.mockResolvedValue({
      data: [
        { id: "s1", schedule_type: "PICKUP", start_date: selectedDate, end_date: selectedDate, game_id: "game-1", is_official: true },
        { id: "s2", title: "테스트 서버 일정", schedule_type: "CONTENTS", start_date: selectedDate, end_date: selectedDate, game_id: "game-1", is_official: false },
      ],
      error: null,
    })
    const memos = createQueryBuilder()
    memos.lt.mockResolvedValue({ data: [{ memo_date: selectedDate, content: "메모 1" }], error: null })
    const expenses = createQueryBuilder()
    expenses.lt.mockResolvedValue({
      data: [{ id: "e1", title: "패키지", final_amount: 30000, status: "CONFIRMED", target_date: selectedDate, game_id: "game-1" }],
      error: null,
    })
    const userGames = createQueryBuilder()
    userGames.eq.mockResolvedValue({ data: [{ game_id: "game-1" }], error: null })

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "store_wallets": return wallets
        case "game_schedules": return schedules
        case "personal_memos": return memos
        case "expenses": return expenses
        case "user_games": return userGames
        default: return createQueryBuilder()
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    expect(screen.getAllByText("PICKUP").length).toBeGreaterThan(0)
    expect(screen.queryByText("테스트 서버 일정")).toBeNull()
    expect(screen.getByText(/100,000/)).toBeTruthy()

    // 날짜 타일 클릭 시 HeroSidebar에서 드롭다운 전환을 통해 지출과 메모 확인 가능
    const dateCell = screen.getByLabelText(new RegExp(selectedDate))
    fireEvent.click(dateCell)

    // 선택일 드롭다운으로 지출 내역 전환
    const dropdowns = screen.getAllByLabelText("선택일 상세 항목 선택")
    expect(dropdowns.length).toBeGreaterThan(0)
    fireEvent.change(dropdowns[0], { target: { value: "EXPENSE" } })
    expect(await screen.findByText("패키지")).toBeTruthy()

    // 선택일 드롭다운으로 메모 전환
    fireEvent.change(dropdowns[0], { target: { value: "MEMO" } })
    expect(await screen.findByText("메모 1")).toBeTruthy()

    expect(expenses.gte).toHaveBeenCalledWith("target_date", getGridRange(now.getFullYear(), now.getMonth() + 1).startDate)
    expect(expenses.lt).toHaveBeenCalledWith("target_date", getGridRange(now.getFullYear(), now.getMonth() + 1).endDateExclusive)
    expect(screen.getAllByText(/30,000/).length).toBeGreaterThan(0)
  })

  it("복수일 기간 일정의 아이콘은 전체 기간이 아닌 start_date 타일에만 표시된다", async () => {
    const now = new Date()
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-10`
    const endDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-20`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "game_schedules": {
          const q = createQueryBuilder()
          q.gte.mockResolvedValue({
            data: [{ id: "s-multi", schedule_type: "VERSION", start_date: startDate, end_date: endDate, game_id: "game-multi" }],
            error: null,
          })
          return q
        }
        case "games": {
          const q = createQueryBuilder()
          q.select.mockResolvedValue({
            data: [{ id: "game-multi", name: "원신", default_icon_url: "/genshin.webp" }],
            error: null,
          })
          return q
        }
        case "user_games": {
          const q = createQueryBuilder()
          q.eq.mockResolvedValue({
            data: [{ game_id: "game-multi", games: { name: "원신", default_icon_url: "/genshin.webp" } }],
            error: null,
          })
          return q
        }
        default: return list([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    // start_date인 10일 타일에만 게임 아이콘이 렌더링되므로 총 1개 (또는 VERSION 태그 옆 1개 포함 소수)만 존재해야 함
    // 전체 기간(11일간) 모두 표시되었다면 11개 이상이었을 것
    const icons = screen.getAllByLabelText("원신")
    expect(icons.length).toBe(1)
  })

  it("구독하지 않은 게임의 일정은 캘린더에 표시되지 않는다", async () => {
    const now = new Date()
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`
    const endDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-25`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "game_schedules": {
          const q = createQueryBuilder()
          q.gte.mockResolvedValue({
            data: [{ id: "s-unsubscribed", schedule_type: "VERSION", start_date: startDate, end_date: endDate, game_id: "game-endfield" }],
            error: null,
          })
          return q
        }
        case "games": {
          const q = createQueryBuilder()
          q.select.mockResolvedValue({
            data: [{ id: "game-endfield", name: "명일방주: 엔드필드", default_icon_url: "/endfield.webp" }],
            error: null,
          })
          return q
        }
        case "user_games": {
          const q = createQueryBuilder()
          // 사용자가 어떤 게임도 구독하지 않은 상태
          q.eq.mockResolvedValue({ data: [], error: null })
          return q
        }
        default: return list([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    // 구독하지 않은 명일방주: 엔드필드 아이콘 및 일정은 렌더링되지 않아야 함
    expect(screen.queryByLabelText("명일방주: 엔드필드")).toBeNull()
    expect(screen.queryByText("명일방주: 엔드필드")).toBeNull()
  })

  it("같은 날짜에 여러 게임 일정이 겹치면 타일 우측 아이콘이 게임명 가나다순으로 정렬된다", async () => {
    const now = new Date()
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`
    const endDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-25`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "game_schedules": {
          const q = createQueryBuilder()
          // DB에서 원신 -> 림버스 컴퍼니 -> 명일방주 순서로 인입된다고 가정
          q.gte.mockResolvedValue({
            data: [
              { id: "s1", schedule_type: "VERSION", start_date: startDate, end_date: endDate, game_id: "game-genshin" },
              { id: "s2", schedule_type: "PICKUP", start_date: startDate, end_date: endDate, game_id: "game-limbus" },
              { id: "s3", schedule_type: "PICKUP", start_date: startDate, end_date: endDate, game_id: "game-arknights" },
            ],
            error: null,
          })
          return q
        }
        case "games": {
          const q = createQueryBuilder()
          q.select.mockResolvedValue({
            data: [
              { id: "game-genshin", name: "원신", default_icon_url: "/genshin.webp" },
              { id: "game-limbus", name: "림버스 컴퍼니", default_icon_url: "/limbus.webp" },
              { id: "game-arknights", name: "명일방주", default_icon_url: "/arknights.webp" },
            ],
            error: null,
          })
          return q
        }
        case "user_games": {
          const q = createQueryBuilder()
          q.eq.mockResolvedValue({
            data: [
              { game_id: "game-genshin", games: { name: "원신", default_icon_url: "/genshin.webp" } },
              { game_id: "game-limbus", games: { name: "림버스 컴퍼니", default_icon_url: "/limbus.webp" } },
              { game_id: "game-arknights", games: { name: "명일방주", default_icon_url: "/arknights.webp" } },
            ],
            error: null,
          })
          return q
        }
        default: return list([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()

    // 15일 타일 버튼 찾기
    const tileButton = screen.getByRole("button", { name: startDate })
    const iconSpans = tileButton.querySelectorAll("span[aria-label]")
    const iconLabels = Array.from(iconSpans).map((span) => span.getAttribute("aria-label"))

    // 가나다순: 림버스 컴퍼니 -> 명일방주 -> 원신
    expect(iconLabels).toEqual(["림버스 컴퍼니", "명일방주", "원신"])
  })

  it("저장된 내 게임 순서가 있으면 달력 타일 아이콘이 그 순서를 따르고 나머지는 가나다순으로 뒤에 온다", async () => {
    const now = new Date()
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`
    const endDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-25`
    window.localStorage.setItem("gachanote:game-order:user-1", JSON.stringify(["game-genshin", "game-arknights"]))

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "game_schedules": {
          const q = createQueryBuilder()
          q.gte.mockResolvedValue({
            data: [
              { id: "s1", schedule_type: "VERSION", start_date: startDate, end_date: endDate, game_id: "game-genshin" },
              { id: "s2", schedule_type: "PICKUP", start_date: startDate, end_date: endDate, game_id: "game-limbus" },
              { id: "s3", schedule_type: "PICKUP", start_date: startDate, end_date: endDate, game_id: "game-arknights" },
            ],
            error: null,
          })
          return q
        }
        case "games": {
          const q = createQueryBuilder()
          q.select.mockResolvedValue({
            data: [
              { id: "game-genshin", name: "원신", default_icon_url: "/genshin.webp" },
              { id: "game-limbus", name: "림버스 컴퍼니", default_icon_url: "/limbus.webp" },
              { id: "game-arknights", name: "명일방주", default_icon_url: "/arknights.webp" },
            ],
            error: null,
          })
          return q
        }
        case "user_games": {
          const q = createQueryBuilder()
          q.eq.mockResolvedValue({
            data: [
              { game_id: "game-genshin", games: { name: "원신", default_icon_url: "/genshin.webp" } },
              { game_id: "game-limbus", games: { name: "림버스 컴퍼니", default_icon_url: "/limbus.webp" } },
              { game_id: "game-arknights", games: { name: "명일방주", default_icon_url: "/arknights.webp" } },
            ],
            error: null,
          })
          return q
        }
        default: return createThenableBuilder([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    const iconLabels = Array.from(screen.getByRole("button", { name: startDate }).querySelectorAll("span[aria-label]")).map((span) =>
      span.getAttribute("aria-label"),
    )
    expect(iconLabels).toEqual(["원신", "명일방주", "림버스 컴퍼니"])
  })

  describe("pickup avatars (R52)", () => {
    function setup(options: { characters?: unknown[] | Error; schedule?: Record<string, unknown> }) {
      const now = new Date()
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
      ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
      const lookup = { select: vi.fn(), in: vi.fn() }
      lookup.select.mockReturnValue(lookup)
      lookup.in.mockImplementation(() =>
        options.characters instanceof Error ? Promise.reject(options.characters) : Promise.resolve({ data: options.characters ?? [], error: null }))
      const single = (data: unknown) => {
        const query = createQueryBuilder()
        query.maybeSingle.mockResolvedValue({ data, error: null })
        return query
      }
      from.mockImplementation((table: string) => {
        switch (table) {
          case "user_finances": return single({ total_asset: 1, default_budget: 1 })
          case "monthly_budgets": return single(null)
          case "game_characters": return lookup
          case "game_schedules": {
            const q = createQueryBuilder()
            q.gte.mockResolvedValue({
              data: [{ id: "pk", title: "카프카 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "game-1", is_official: true, ...options.schedule }],
              error: null,
            })
            return q
          }
          case "games": {
            const q = createQueryBuilder()
            q.select.mockResolvedValue({ data: [{ id: "game-1", name: "원신", default_icon_url: "/g.webp" }], error: null })
            return q
          }
          case "user_games": {
            const q = createQueryBuilder()
            q.eq.mockResolvedValue({ data: [{ game_id: "game-1", games: { name: "원신", default_icon_url: "/g.webp" } }], error: null })
            return q
          }
          default: return createThenableBuilder([])
        }
      })
      return lookup
    }

    it("fetches only the referenced characters and shows their avatars in the selected-day sidebar", async () => {
      const lookup = setup({
        schedule: { pickup_character_ids: ["c2", "c1"] },
        characters: [
          { id: "c1", name: "카프카", default_icon_url: "data:image/webp;base64,a" },
          { id: "c2", name: "블랙 스완", default_icon_url: "data:image/webp;base64,b" },
        ],
      })
      render(<DashboardPage />)

      expect((await screen.findAllByAltText("카프카")).length).toBeGreaterThan(0)
      expect(lookup.select).toHaveBeenCalledWith("id, name, default_icon_url")
      expect(lookup.in).toHaveBeenCalledWith("id", ["c1", "c2"])
      // Saved order is kept: 블랙 스완 (c2) comes before 카프카 (c1).
      const avatars = Array.from(screen.getAllByTestId("pickup-avatars")[0].querySelectorAll("img")).map((img) => img.getAttribute("alt"))
      expect(avatars).toEqual(["블랙 스완", "카프카"])
    })

    it("shows the default avatar for a pickup character without an icon", async () => {
      setup({ schedule: { pickup_character_ids: ["c9"] }, characters: [{ id: "c9", name: "노이콘", default_icon_url: null }] })
      render(<DashboardPage />)

      const initials = await screen.findAllByTestId("pickup-avatar-default")
      expect(initials[0].querySelector('[data-testid="default-avatar"]')).not.toBeNull()
      expect(initials[0].getAttribute("aria-label")).toBe("노이콘")
    })

    it("still renders the schedule without avatars when the character lookup fails", async () => {
      setup({ schedule: { pickup_character_ids: ["c1"] }, characters: new Error("network") })
      render(<DashboardPage />)

      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      expect(screen.queryByTestId("pickup-avatars")).toBeNull()
      expect(screen.queryByRole("alert")).toBeNull()
    })

    it("keeps legacy schedules without pickup data avatar-free", async () => {
      const lookup = setup({})
      render(<DashboardPage />)

      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      expect(screen.queryByTestId("pickup-avatars")).toBeNull()
      expect(lookup.in).not.toHaveBeenCalled()
    })
  })

  describe("R38 onboarding modal", () => {
    function mockUserWithoutGames() {
      const insert = vi.fn().mockResolvedValue({ error: null })
      useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
      ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
      from.mockImplementation((table: string) => {
        if (table === "user_finances" || table === "monthly_budgets") {
          const query = createQueryBuilder()
          query.maybeSingle.mockResolvedValue({ data: table === "user_finances" ? { total_asset: 1, default_budget: 1 } : null, error: null })
          return query
        }
        const query = createThenableBuilder(table === "games" ? [{ id: "game-1", name: "원신", default_icon_url: null }] : [])
        if (table === "games") Object.assign(query, { order: vi.fn().mockResolvedValue({ data: [{ id: "game-1", name: "원신", default_icon_url: null }], error: null }) })
        if (table === "user_games") Object.assign(query, { upsert: insert })
        return query
      })
      return insert
    }

    it("opens for a signed-in user without subscribed games", async () => {
      window.localStorage.removeItem("gachanote:game-onboarding-dismissed:user-1")
      mockUserWithoutGames()
      render(<DashboardPage />)

      expect(await screen.findByText("구독할 게임을 선택하세요")).toBeTruthy()
    })

    it("stays closed once dismissed", async () => {
      mockUserWithoutGames()
      render(<DashboardPage />)

      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      expect(screen.queryByText("구독할 게임을 선택하세요")).toBeNull()
    })

    it("subscribes in bulk, closes and reloads the dashboard data", async () => {
      window.localStorage.removeItem("gachanote:game-onboarding-dismissed:user-1")
      const insert = mockUserWithoutGames()
      render(<DashboardPage />)

      const start = await screen.findByRole("button", { name: /선택한 게임 구독 시작/ })
      const loadsBefore = from.mock.calls.filter(([table]) => table === "user_games").length
      fireEvent.click(start)

      await waitFor(() => expect(insert).toHaveBeenCalledWith([{ user_id: "user-1", game_id: "game-1", sort_order: 1 }], { onConflict: "user_id,game_id", ignoreDuplicates: true }))
      await waitFor(() => expect(screen.queryByText("구독할 게임을 선택하세요")).toBeNull())
      expect(window.localStorage.getItem("gachanote:game-order:user-1")).toBe('["game-1"]')
      await waitFor(() => expect(from.mock.calls.filter(([table]) => table === "user_games").length).toBeGreaterThan(loadsBefore))
    })

    it("R148: (베타) 첫 방문 로그인 사용자는 모달이 모두 닫힌 뒤 투어를 자동 시작한다", async () => {
      mockUserWithoutGames()
      useAuth.mockReturnValue({ user: { id: "user-1", created_at: new Date().toISOString() }, isLoading: false })
      guidedTour.isTourAvailable = true
      guidedTour.tourCompleted = false
      guidedTour.startTour.mockClear()
      try {
        render(<DashboardPage />)
        expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
        await waitFor(() => expect(guidedTour.startTour).toHaveBeenCalled())
        expect(screen.getByRole("button", { name: /튜토리얼 시작/ })).toBeTruthy()
      } finally {
        guidedTour.isTourAvailable = false
        guidedTour.tourCompleted = null
      }
    })

    it("R148: 가입 7일이 지난 계정은 투어를 자동 시작하지 않고 버튼만 보인다", async () => {
      mockUserWithoutGames()
      useAuth.mockReturnValue({ user: { id: "user-1", created_at: "2020-01-01T00:00:00Z" }, isLoading: false })
      guidedTour.isTourAvailable = true
      guidedTour.tourCompleted = false
      guidedTour.startTour.mockClear()
      try {
        render(<DashboardPage />)
        expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
        expect(screen.getByRole("button", { name: /튜토리얼 시작/ })).toBeTruthy()
        expect(guidedTour.startTour).not.toHaveBeenCalled()
      } finally {
        guidedTour.isTourAvailable = false
        guidedTour.tourCompleted = null
      }
    })

    it("R148: 알파 채널은 투어를 자동 시작하지 않고 기존 빠른 시작 가이드만 보인다", async () => {
      mockUserWithoutGames()
      useAuth.mockReturnValue({ user: { id: "user-1", created_at: new Date().toISOString() }, isLoading: false })
      guidedTour.tourCompleted = false
      guidedTour.startTour.mockClear()
      try {
        render(<DashboardPage />)
        expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
        expect(screen.getByText("빠른 시작 가이드")).toBeTruthy()
        expect(screen.queryByRole("button", { name: /튜토리얼 시작/ })).toBeNull()
        expect(guidedTour.startTour).not.toHaveBeenCalled()
      } finally {
        guidedTour.tourCompleted = null
      }
    })

    it("R148: 게임 온보딩 모달이 열려 있으면 투어를 자동 시작하지 않는다", async () => {
      window.localStorage.removeItem("gachanote:game-onboarding-dismissed:user-1")
      mockUserWithoutGames()
      useAuth.mockReturnValue({ user: { id: "user-1", created_at: new Date().toISOString() }, isLoading: false })
      guidedTour.isTourAvailable = true
      guidedTour.tourCompleted = false
      guidedTour.startTour.mockClear()
      try {
        render(<DashboardPage />)
        expect(await screen.findByText("구독할 게임을 선택하세요")).toBeTruthy()
        expect(guidedTour.startTour).not.toHaveBeenCalled()
      } finally {
        guidedTour.isTourAvailable = false
        guidedTour.tourCompleted = null
      }
    })

    it("does not open for guests", async () => {
      useAuth.mockReturnValue({ user: null, isLoading: false })
      from.mockImplementation(() => createThenableBuilder([]))
      render(<DashboardPage />)

      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      expect(screen.queryByText("구독할 게임을 선택하세요")).toBeNull()
    })
  })

  it("사용자 지정 게임 아이콘이 있으면 달력 타일에 기본 아이콘 대신 커스텀 아이콘을 표시한다", async () => {
    const now = new Date()
    const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-12`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
    downloadUserIcon.mockImplementation(async (_uid: string, gid: string) => {
      if (gid === "game-custom") return "blob:custom-game-icon-url"
      return null
    })

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 1, default_budget: 1 })
        case "monthly_budgets": return single(null)
        case "game_schedules": {
          const q = createQueryBuilder()
          q.gte.mockResolvedValue({
            data: [{ id: "s-custom", schedule_type: "PICKUP", start_date: startDate, end_date: startDate, game_id: "game-custom" }],
            error: null,
          })
          return q
        }
        case "games": {
          const q = createQueryBuilder()
          q.select.mockResolvedValue({
            data: [{ id: "game-custom", name: "젠레스 존 제로", default_icon_url: "/default-zzz.webp" }],
            error: null,
          })
          return q
        }
        case "user_games": {
          const q = createQueryBuilder()
          q.eq.mockResolvedValue({
            data: [{ game_id: "game-custom", games: { name: "젠레스 존 제로", default_icon_url: "/default-zzz.webp" } }],
            error: null,
          })
          return q
        }
        default: return list([])
      }
    })

    render(<DashboardPage />)

    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    const iconSpan = await screen.findByLabelText("젠레스 존 제로")
    const img = iconSpan.querySelector("img")
    expect(img?.getAttribute("src")).toBe("blob:custom-game-icon-url")
    downloadUserIcon.mockResolvedValue(null)
  })

  it("모바일 뷰포트(360px)에서 달력 날짜 타일을 클릭하면 선택일 갱신과 동시에 선택일 상세 바텀시트(MobileDrawer)가 열린다", async () => {
    const originalInnerWidth = window.innerWidth
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 360 })
    if (!window.matchMedia) {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      })
    }

    const now = new Date()
    const targetDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`

    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const single = (data: unknown) => {
      const query = createQueryBuilder()
      query.maybeSingle.mockResolvedValue({ data, error: null })
      return query
    }
    const list = (data: unknown[]) => {
      const query = createThenableBuilder(data)
      return query
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return single({ total_asset: 50000, default_budget: 100000 })
        case "monthly_budgets": return single(null)
        default: return list([])
      }
    })

    try {
      render(<DashboardPage />)

      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      expect(screen.queryByText("지출 및 일정 상세")).toBeNull()

      const dateTile = screen.getByRole("button", { name: targetDate })
      fireEvent.click(dateTile)

      expect(await screen.findByText("지출 및 일정 상세")).toBeTruthy()
    } finally {
      Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: originalInnerWidth })
      Object.defineProperty(window, "matchMedia", { writable: true, configurable: true, value: originalMatchMedia })
    }
  })
})

describe("DashboardPage favourite schedules (R35)", () => {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

  function setup(options: {
    signedIn?: boolean
    favoriteRows?: { schedule_id: string }[]
    favoriteError?: { code: string; message: string } | null
    insertResult?: { error: { code: string } | null }
    deleteResult?: { error: { code: string } | null }
  } = {}) {
    const { signedIn = true, favoriteRows = [{ schedule_id: "s1" }], favoriteError = null } = options
    useAuth.mockReturnValue({ user: signedIn ? { id: "user-1" } : null, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({ data: { total_asset: 0, default_budget: 0 }, error: null })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: null, error: null })
    const wallets = createQueryBuilder()
    wallets.eq.mockResolvedValue({ data: [], error: null })
    const schedules = createQueryBuilder() as ReturnType<typeof createQueryBuilder> & { in: ReturnType<typeof vi.fn>; order: ReturnType<typeof vi.fn> }
    schedules.gte.mockResolvedValue({
      data: [
        { id: "s1", title: "관심 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "game-1", is_official: true },
        { id: "s2", title: "일반 콘텐츠", schedule_type: "CONTENTS", start_date: today, end_date: today, game_id: "game-1", is_official: true },
      ],
      error: null,
    })
    schedules.in = vi.fn().mockReturnValue(schedules)
    schedules.order = vi.fn().mockResolvedValue({ data: [], error: null })
    const memos = createQueryBuilder()
    memos.lt.mockResolvedValue({ data: [], error: null })
    const expenses = createQueryBuilder()
    expenses.lt.mockResolvedValue({ data: [], error: null })
    const userGames = createQueryBuilder()
    userGames.eq.mockResolvedValue({ data: [{ game_id: "game-1" }], error: null })
    const games = createQueryBuilder() as ReturnType<typeof createQueryBuilder> & { order: ReturnType<typeof vi.fn> }
    games.order = vi.fn().mockResolvedValue({ data: [{ id: "game-1", name: "원신" }], error: null })

    const insert = vi.fn().mockResolvedValue(options.insertResult ?? { error: null })
    const deleteEq = vi.fn().mockResolvedValue(options.deleteResult ?? { error: null })
    const del = vi.fn().mockReturnValue({ eq: deleteEq })
    const favorites = {
      select: vi.fn().mockResolvedValue(favoriteError ? { data: null, error: favoriteError } : { data: favoriteRows, error: null }),
      insert,
      delete: del,
    }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "store_wallets": return wallets
        case "game_schedules": return schedules
        case "personal_memos": return memos
        case "expenses": return expenses
        case "user_games": return userGames
        case "games": return games
        case "user_favorite_schedules": return favorites
        default: return createQueryBuilder()
      }
    })
    return { insert, deleteEq, favorites }
  }

  async function renderWeekly() {
    render(<DashboardPage />)
    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
  }

  it("loads the user's favourites and marks them pressed in the list and sidebar", async () => {
    const { favorites } = setup()
    await renderWeekly()

    await waitFor(() => expect(screen.getAllByRole("button", { name: "관심 픽업 관심 일정 해제" }).length).toBeGreaterThan(0))
    expect(favorites.select).toHaveBeenCalledWith("schedule_id")
    screen.getAllByRole("button", { name: "관심 픽업 관심 일정 해제" }).forEach((button) => {
      expect(button.getAttribute("aria-pressed")).toBe("true")
    })
    screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).forEach((button) => {
      expect(button.getAttribute("aria-pressed")).toBe("false")
    })
    expect(screen.queryByRole("button", { name: /예정 지출 추가/ })).toBeNull()
  })

  it("filters to favourite schedules with the 관심 일정만 toggle", async () => {
    setup()
    await renderWeekly()
    await waitFor(() => expect(screen.getAllByRole("button", { name: "관심 픽업 관심 일정 해제" }).length).toBeGreaterThan(0))
    expect(screen.getAllByText("일반 콘텐츠").length).toBeGreaterThan(0)

    const filter = screen.getByRole("button", { name: "관심 일정만" })
    expect(filter.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(filter)
    expect(filter.getAttribute("aria-pressed")).toBe("true")
    expect(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "전체" }).getAttribute("aria-pressed")).toBe("true")

    expect(filter.getAttribute("aria-pressed")).toBe("true")
    expect(screen.queryAllByText("일반 콘텐츠")).toHaveLength(0)
    expect(screen.getAllByText("관심 픽업").length).toBeGreaterThan(0)
  })

  it("keeps the 관심 일정만 filter from narrowing the weekly default to 픽업/신규 when switching views", async () => {
    setup()
    render(<DashboardPage />)
    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    const filter = screen.getByRole("button", { name: "관심 일정만" })
    fireEvent.click(filter)
    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))

    const typeGroup = within(screen.getByRole("group", { name: "일정 유형 필터" }))
    expect(filter.getAttribute("aria-pressed")).toBe("true")
    expect(typeGroup.getByRole("button", { name: "전체" }).getAttribute("aria-pressed")).toBe("true")
    expect(typeGroup.getByRole("button", { name: "픽업" }).getAttribute("aria-pressed")).toBe("false")
  })

  it("turns 관심 일정만 off when a schedule type chip is chosen", async () => {
    setup()
    await renderWeekly()
    const filter = screen.getByRole("button", { name: "관심 일정만" })
    fireEvent.click(filter)
    expect(filter.getAttribute("aria-pressed")).toBe("true")

    fireEvent.click(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "픽업" }))
    expect(filter.getAttribute("aria-pressed")).toBe("false")
    expect(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "픽업" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("inserts a favourite on toggle and deletes it on a second toggle", async () => {
    const { insert, deleteEq } = setup()
    await renderWeekly()
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0))

    fireEvent.click(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" })[0])
    await waitFor(() => expect(insert).toHaveBeenCalledWith({ user_id: "user-1", schedule_id: "s2" }))
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 해제" }).length).toBeGreaterThan(0))

    fireEvent.click(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 해제" })[0])
    await waitFor(() => expect(deleteEq).toHaveBeenCalledWith("schedule_id", "s2"))
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0))
  })

  it("rolls the toggle back and shows an error when saving fails", async () => {
    const { insert } = setup({ insertResult: { error: { code: "42501" } } })
    await renderWeekly()
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0))

    fireEvent.click(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" })[0])
    await waitFor(() => expect(insert).toHaveBeenCalled())
    expect((await screen.findByRole("alert")).textContent).toContain("관심 일정을 저장하지 못했습니다.")
    expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0)
  })

  it("treats a duplicate insert (23505) as already favourited", async () => {
    setup({ insertResult: { error: { code: "23505" } } })
    await renderWeekly()
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0))

    fireEvent.click(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" })[0])
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 해제" }).length).toBeGreaterThan(0))
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("blocks toggling while offline", async () => {
    const { insert } = setup()
    await renderWeekly()
    await waitFor(() => expect(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" }).length).toBeGreaterThan(0))

    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    try {
      fireEvent.click(screen.getAllByRole("button", { name: "일반 콘텐츠 관심 일정 등록" })[0])
      expect(await screen.findByRole("alert")).toBeTruthy()
      expect(insert).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
    }
  })

  it("falls back to an empty favourite set without blocking when the table is not migrated", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    setup({ favoriteError: { code: "42P01", message: "relation does not exist" } })
    await renderWeekly()

    await waitFor(() => expect(screen.getAllByRole("button", { name: "관심 픽업 관심 일정 등록" }).length).toBeGreaterThan(0))
    expect(screen.queryByRole("alert")).toBeNull()
    expect(consoleSpy).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("hides the toggles and the filter for guests", async () => {
    setup({ signedIn: false })
    const guestSchedules = createThenableBuilder([
      { id: "s1", title: "관심 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "game-1", is_official: true },
    ])
    const guestGames = createThenableBuilder([{ id: "game-1", name: "원신", default_icon_url: null }])
    from.mockImplementation((table: string) => {
      if (table === "game_schedules") return guestSchedules
      if (table === "games") return guestGames
      return createThenableBuilder([])
    })
    await renderWeekly()

    expect(await screen.findAllByText("관심 픽업")).not.toHaveLength(0)
    expect(screen.queryByRole("button", { name: /관심 일정/ })).toBeNull()
    expect(screen.queryByRole("button", { name: /예정 지출 추가/ })).toBeNull()
  })

  it.each([
    { name: "guest with a listed game", signedIn: false, game: "game-2", label: "게임 : 1개", guideOpen: false },
    { name: "guest with an unknown game", signedIn: false, game: "nope", label: "게임 : 전체", guideOpen: true },
    { name: "signed-in user", signedIn: true, game: "game-2", label: "게임 : 전체", guideOpen: true },
  ])("R185-07: ?game= preselects the game filter only for guests ($name)", async ({ signedIn, game, label, guideOpen }) => {
    setup({ signedIn })
    window.localStorage.clear()
    const base = from.getMockImplementation() as (table: string) => unknown
    const games = createThenableBuilder([
      { id: "game-1", name: "원신", default_icon_url: null },
      { id: "game-2", name: "명조", default_icon_url: null },
    ])
    const ownGames = createThenableBuilder([{ id: "ug-1", game_id: "game-1", games: { name: "원신", default_icon_url: null } }])
    from.mockImplementation((table: string) => {
      if (table === "games") return games
      if (table === "user_games") return ownGames
      return signedIn ? base(table) : createThenableBuilder([])
    })
    window.history.replaceState({}, "", `/dashboard?game=${game}`)
    try {
      render(<DashboardPage />)
      const filter = await screen.findByRole("button", { name: "게임 필터 선택" })
      await waitFor(() => expect(filter.textContent).toBe(label))
      expect(Boolean(screen.queryByText("빠른 시작 가이드"))).toBe(guideOpen)
    } finally {
      window.history.replaceState({}, "", "/")
    }
  })

  it("R103: 빠른 시작 가이드는 최초 방문 시 열려 있고 닫기·? 단축키로 토글된다", async () => {
    window.localStorage.removeItem("gachanote:quick-start-dismissed:user-1")
    setup()
    render(<DashboardPage />)

    expect(await screen.findByText("빠른 시작 가이드")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "빠른 시작 닫기" }))
    expect(screen.queryByText("빠른 시작 가이드")).toBeNull()
    expect(window.localStorage.getItem("gachanote:quick-start-dismissed:user-1")).toBe("1")

    fireEvent.keyDown(window, { key: "?" })
    expect(await screen.findByText("빠른 시작 가이드")).toBeTruthy()
    expect(window.localStorage.getItem("gachanote:quick-start-dismissed:user-1")).toBeNull()
  })

  it("R103: [, ], T, V, N 단축키가 동작하고 입력창·모달 및 게스트에서는 가드된다", async () => {
    window.localStorage.setItem("gachanote:quick-start-dismissed:user-1", "1")
    setup()
    render(<DashboardPage />)
    await screen.findByTestId("dashboard-summary")

    const calendarBtn = screen.getByRole("button", { name: "캘린더형" })
    const weeklyBtn = screen.getByRole("button", { name: "주차별 리스트" })
    expect(calendarBtn.getAttribute("aria-pressed")).toBe("true")

    fireEvent.keyDown(window, { key: "v" })
    expect(weeklyBtn.getAttribute("aria-pressed")).toBe("true")
    fireEvent.keyDown(window, { key: "V" })
    expect(calendarBtn.getAttribute("aria-pressed")).toBe("true")

    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1
    const prevMonthText = `${prevYear}년 ${prevMonth}월`
    const currMonthText = `${currentYear}년 ${currentMonth}월`

    fireEvent.keyDown(window, { key: "[" })
    await waitFor(() => expect(screen.getAllByText(prevMonthText).length).toBeGreaterThan(0))

    fireEvent.keyDown(window, { key: "t" })
    await waitFor(() => expect(screen.getAllByText(currMonthText).length).toBeGreaterThan(0))

    const input = document.createElement("input")
    document.body.appendChild(input)
    fireEvent.keyDown(input, { key: "v" })
    expect(calendarBtn.getAttribute("aria-pressed")).toBe("true")
    document.body.removeChild(input)

    fireEvent.keyDown(window, { key: "n" })
    expect(await screen.findByRole("dialog")).toBeTruthy()

    // 모달이 열린 상태에서는 V 단축키가 무시된다
    fireEvent.keyDown(window, { key: "v" })
    expect(calendarBtn.getAttribute("aria-pressed")).toBe("true")
  })

})

describe("DashboardPage summary bar (R105)", () => {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

  function setup(options: { signedIn?: boolean; budgetAmount?: number | null; favoriteRows?: { schedule_id: string }[] } = {}) {
    const { signedIn = true, budgetAmount = 100000, favoriteRows = [] } = options
    window.localStorage.setItem("gachanote:quick-start-dismissed:user-1", "1")
    useAuth.mockReturnValue({ user: signedIn ? { id: "user-1" } : null, isLoading: false })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
    loadSchedulePreference.mockResolvedValue({ showUnofficialSchedules: false, isAvailable: true })

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({ data: { total_asset: 0, default_budget: 0 }, error: null })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: budgetAmount === null ? null : { budget_amount: budgetAmount }, error: null })
    const wallets = createQueryBuilder()
    wallets.eq.mockResolvedValue({ data: [], error: null })
    const schedules = createQueryBuilder() as ReturnType<typeof createQueryBuilder> & { in: ReturnType<typeof vi.fn>; order: ReturnType<typeof vi.fn> }
    schedules.gte.mockResolvedValue({
      data: [
        { id: "s1", title: "관심 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "game-1", is_official: true },
        { id: "s2", title: "장기 콘텐츠", schedule_type: "CONTENTS", start_date: "2000-01-01", end_date: "2999-12-31", game_id: "game-1", is_official: true },
      ],
      error: null,
    })
    schedules.in = vi.fn().mockReturnValue(schedules)
    schedules.order = vi.fn().mockResolvedValue({ data: [], error: null })
    const memos = createQueryBuilder()
    memos.lt.mockResolvedValue({ data: [], error: null })
    const expenses = createQueryBuilder()
    expenses.lt.mockResolvedValue({
      data: [
        { id: "e1", title: "확정 패키지", original_price: 30000, final_amount: 30000, status: "CONFIRMED", target_date: today, end_date: null, game_id: "game-1" },
        { id: "e2", title: "예정 패키지", original_price: 5000, final_amount: 5000, status: "PLANNED", target_date: today, end_date: today, game_id: "game-1" },
      ],
      error: null,
    })
    const userGames = createQueryBuilder()
    userGames.eq.mockResolvedValue({ data: [{ game_id: "game-1" }], error: null })
    const games = createQueryBuilder() as ReturnType<typeof createQueryBuilder> & { order: ReturnType<typeof vi.fn> }
    games.order = vi.fn().mockResolvedValue({ data: [{ id: "game-1", name: "원신" }], error: null })
    const presets = createQueryBuilder() as ReturnType<typeof createQueryBuilder> & { order: ReturnType<typeof vi.fn> }
    presets.order = vi.fn().mockResolvedValue({ data: [], error: null })
    const favorites = { select: vi.fn().mockResolvedValue({ data: favoriteRows, error: null }), insert: vi.fn(), delete: vi.fn() }

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "store_wallets": return wallets
        case "game_schedules": return schedules
        case "personal_memos": return memos
        case "expenses": return expenses
        case "user_games": return userGames
        case "games": return games
        case "game_presets": return presets
        case "user_favorite_schedules": return favorites
        default: return createQueryBuilder()
      }
    })
  }

  async function renderPage() {
    render(<DashboardPage />)
    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
  }

  it("shows four interactive cards: today's schedules, this week, planned expense and the budget pace", async () => {
    setup()
    await renderPage()

    const summary = screen.getByTestId("dashboard-summary")
    expect(summary.className).toContain("grid-cols-2")
    expect(summary.className).toContain("sm:grid-cols-4")
    expect(summary.querySelectorAll("button, a")).toHaveLength(4)
    expect(screen.getByTestId("summary-card-today").textContent).toContain("시작 1건 · 마감 1건")
    expect(screen.getByTestId("summary-planned-week").textContent).toBe("5,000 원")
    // Budget 100,000 - expected (30,000 confirmed + 5,000 planned) = 65,000 left, 35% used.
    expect(screen.getByTestId("summary-budget-remaining").textContent).toBe("65,000 원")
    expect(screen.getByTestId("summary-budget-rate").textContent).toBe("소진 35%")
    const bar = screen.getByTestId("summary-budget-bar")
    expect(bar.getAttribute("aria-valuenow")).toBe("35")
    expect(bar.querySelector(".bg-primary")).not.toBeNull()
    expect(screen.getByTestId("summary-budget-pace-marker")).toBeTruthy()
    expect(screen.getByTestId("summary-card-budget").textContent).toContain("이번 달 예산 잔여")
  })

  it("opens the weekly planned-expense popup card and links the budget card to the expenses page", async () => {
    setup()
    await renderPage()

    const plannedCard = screen.getByTestId("summary-card-planned")
    expect(plannedCard.tagName).toBe("BUTTON")
    expect(plannedCard.getAttribute("aria-label")).toContain("이번 주 예정 지출 5,000원")
    expect(screen.getByTestId("summary-card-budget").getAttribute("href")).toBe("/dashboard/expenses")

    fireEvent.click(plannedCard)
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("이번 주 예정 지출")).toBeTruthy()
    expect(within(dialog).getByText("예정 패키지")).toBeTruthy()
    expect(within(dialog).getByText(today.slice(8, 10))).toBeTruthy()
    expect(within(dialog).getByText("5,000원")).toBeTruthy()
    expect(within(dialog).getByText("예정 합계 5,000원")).toBeTruthy()
    expect(within(dialog).getByRole("button", { name: "확정" })).toBeTruthy()
    expect(within(dialog).getByRole("link", { name: "지출 관리로 이동" }).getAttribute("href")).toBe("/dashboard/expenses")

    fireEvent.click(within(dialog).getByRole("button", { name: "닫기" }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    fireEvent.click(plannedCard)
    const reopenedDialog = await screen.findByRole("dialog")
    fireEvent.click(within(reopenedDialog).getByRole("button", { name: "확정" }))
    await waitFor(() => {
      const confirmDialog = screen.getByRole("dialog")
      expect(within(confirmDialog).getByText("예정 지출 결제")).toBeTruthy()
      expect(within(confirmDialog).getByText("예정 패키지")).toBeTruthy()
    })
  })

  it("turns the bar warning at 80% and danger above 100%, capping the bar width and marking the overrun", async () => {
    setup({ budgetAmount: 40000 })
    const { unmount } = render(<DashboardPage />)
    await screen.findByLabelText("월간 캘린더")
    expect(screen.getByTestId("summary-budget-rate").textContent).toBe("소진 88%")
    expect(screen.getByTestId("summary-budget-bar").querySelector(".bg-warning")).not.toBeNull()
    unmount()

    setup({ budgetAmount: 20000 })
    render(<DashboardPage />)
    await screen.findByLabelText("월간 캘린더")
    expect(screen.getByTestId("summary-budget-remaining").textContent).toBe("15,000 원 초과")
    expect(screen.getByTestId("summary-budget-rate").textContent).toBe("소진 175%")
    const bar = screen.getByTestId("summary-budget-bar")
    expect(bar.getAttribute("aria-valuenow")).toBe("100")
    expect(bar.querySelector(".bg-danger")).not.toBeNull()
  })

  it("shows 예산 미설정 without a bar when no monthly budget exists", async () => {
    setup({ budgetAmount: null })
    await renderPage()

    expect(screen.getByTestId("summary-budget-remaining").textContent).toBe("예산 미설정")
    expect(screen.queryByTestId("summary-budget-bar")).toBeNull()
    expect(screen.getByTestId("summary-card-budget").getAttribute("aria-label")).toContain("월 예산 미설정")
  })

  it("counts this week's favourite schedules and opens the weekly list with 관심 일정만 on click", async () => {
    setup({ favoriteRows: [{ schedule_id: "s1" }] })
    await renderPage()

    await waitFor(() => expect(screen.getByTestId("summary-card-week").textContent).toContain("이번 주 관심 일정"))
    expect(screen.getByTestId("summary-ongoing-week").textContent).toBe("1")
    expect(screen.queryByText("관심 일정이 없어 전체 기준")).toBeNull()

    fireEvent.click(screen.getByTestId("summary-card-week"))

    expect(screen.getByRole("button", { name: "주차별 리스트" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: "관심 일정만" }).getAttribute("aria-pressed")).toBe("true")
    const typeGroup = screen.getByRole("group", { name: "일정 유형 필터" })
    expect(within(typeGroup).getByRole("button", { name: "전체" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.queryByRole("group", { name: "픽업 하위 필터" })).toBeNull()

    fireEvent.click(within(typeGroup).getByRole("button", { name: "픽업" }))
    const pickupGroup = screen.getByRole("group", { name: "픽업 하위 필터" })
    expect(within(pickupGroup).getByRole("button", { name: "전체" }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(within(pickupGroup).getByRole("button", { name: "신규" }))
    expect(within(pickupGroup).getByRole("button", { name: "신규" }).getAttribute("aria-pressed")).toBe("true")

    fireEvent.click(screen.getByTestId("summary-card-week"))
    expect(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "전체" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: "관심 일정만" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("falls back to the all-schedules count with an explicit label when there are no favourites", async () => {
    setup({ favoriteRows: [] })
    await renderPage()

    expect(screen.getByTestId("summary-card-week").textContent).toContain("이번 주 진행 일정")
    expect(screen.getByTestId("summary-ongoing-week").textContent).toBe("2")
    expect(screen.getByText("관심 일정이 없어 전체 기준")).toBeTruthy()

    fireEvent.click(screen.getByTestId("summary-card-week"))

    expect(screen.getByRole("button", { name: "주차별 리스트" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: "관심 일정만" }).getAttribute("aria-pressed")).toBe("false")
  })

  it("selects today and returns to the current month when the today card is clicked", async () => {
    setup()
    await renderPage()
    const currentLabel = `${now.getFullYear()}년 ${now.getMonth() + 1}월`
    fireEvent.click(screen.getByRole("button", { name: "다음 달" }))
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    expect(await screen.findByText(`${next.getFullYear()}년 ${next.getMonth() + 1}월`)).toBeTruthy()

    fireEvent.click(screen.getByTestId("summary-card-today"))

    expect(await screen.findByText(currentLabel)).toBeTruthy()
    expect(screen.queryByText(`${next.getFullYear()}년 ${next.getMonth() + 1}월`)).toBeNull()
  })

  it("keeps the summary readable for guests: no links, dashes and a login hint", async () => {
    setup({ signedIn: false })
    await renderPage()

    const planned = screen.getByTestId("summary-card-planned")
    const budget = screen.getByTestId("summary-card-budget")
    expect(planned.tagName).toBe("DIV")
    expect(budget.tagName).toBe("DIV")
    expect(screen.getByTestId("summary-planned-week").textContent).toBe("-")
    expect(screen.getByTestId("summary-budget-remaining").textContent).toBe("-")
    expect(screen.getAllByText("로그인 후 확인")).toHaveLength(2)
    expect(screen.getByTestId("summary-card-week").textContent).toContain("전체 일정 기준")
  })
})

describe("DashboardPage R121-C weekly confirm modal & confirmedScheduleIds dim", () => {
  // 실제 시계(KST 주 경계·일요일 새벽)에 따라 결과가 달라지지 않도록 수요일 정오로 고정한다.
  const now = new Date(2026, 11, 9, 12, 0, 0)
  // 화면의 주차·완료 흐림은 PC 로컬 날짜, 기한 지난 예정 지출 판정은 KST 날짜를 쓴다. 두 날짜가 달라지는 시간대(CI는 UTC)에서도
  // 예정 지출이 기한 초과로 잡히지 않도록 예정 지출 마감일은 둘 중 늦은 날로 둔다.
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
  const kstToday = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const plannedDue = today > kstToday ? today : kstToday

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(now)
    window.localStorage.clear()
    window.localStorage.setItem("gachanote:game-onboarding-dismissed:user-1", "1")
    loadSchedulePreference.mockResolvedValue({ showUnofficialSchedules: false, isAvailable: true })
    ensureMonthlySubscriptionExpenses.mockResolvedValue(0)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("opens the payment confirmation modal from [확정] and dims only schedules whose linked expenses are all CONFIRMED", async () => {
    useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })

    const finance = createQueryBuilder()
    finance.maybeSingle.mockResolvedValue({ data: { total_asset: 500000, default_budget: 200000 }, error: null })
    const budget = createQueryBuilder()
    budget.maybeSingle.mockResolvedValue({ data: null, error: null })

    const schedulesData = [
      { id: "s-confirmed-direct", title: "확정 버전", schedule_type: "VERSION", start_date: today, end_date: today, game_id: "g1", is_official: true },
      { id: "s-confirmed-pickup", title: "확정 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "g1", is_official: true },
      { id: "s-mixed", title: "혼합 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "g1", is_official: true },
      { id: "s-none", title: "지출 없음", schedule_type: "CONTENTS", start_date: today, end_date: today, game_id: "g1", is_official: true },
    ]
    const expensesData = [
      { id: "e-c1", title: "패스 확정", final_amount: 12000, original_price: 12000, status: "CONFIRMED", target_date: today, end_date: null, game_id: "g1", schedule_id: "s-confirmed-direct", pickup_schedule_id: null },
      { id: "e-c2", title: "트럭 확정", final_amount: 119000, original_price: 119000, status: "CONFIRMED", target_date: today, end_date: null, game_id: "g1", schedule_id: null, pickup_schedule_id: "s-confirmed-pickup" },
      { id: "e-c3", title: "혼합 확정분", final_amount: 10000, original_price: 10000, status: "CONFIRMED", target_date: today, end_date: null, game_id: "g1", schedule_id: null, pickup_schedule_id: "s-mixed" },
      { id: "e-p1", title: "혼합 예정분", final_amount: 33000, original_price: 33000, status: "PLANNED", target_date: today, end_date: plannedDue, game_id: "g1", schedule_id: null, pickup_schedule_id: "s-mixed" },
      { id: "e-x1", title: "취소된 지출", final_amount: 5000, original_price: 5000, status: "CANCELLED", target_date: today, end_date: null, game_id: "g1", schedule_id: "s-none", pickup_schedule_id: null },
    ]

    from.mockImplementation((table: string) => {
      switch (table) {
        case "user_finances": return finance
        case "monthly_budgets": return budget
        case "game_schedules": return createThenableBuilder(schedulesData)
        case "expenses": return createThenableBuilder(expensesData)
        case "user_games": return createThenableBuilder([{ game_id: "g1", games: { name: "테스트 게임", default_icon_url: "" } }])
        case "games": return createThenableBuilder([{ id: "g1", name: "테스트 게임", default_icon_url: "" }])
        default: return createThenableBuilder([])
      }
    })

    render(<DashboardPage />)
    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
    fireEvent.click(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "전체" }))

    const currentWeek = screen.getAllByTestId("week-group").find((g) => g.getAttribute("data-current-week") === "true") as HTMLElement
    const timeline = within(currentWeek).getByTestId("schedule-timeline")
    const cardButtonFor = (title: string) => {
      const row = within(timeline).getAllByTestId("timeline-row").find((el) => el.textContent?.includes(title)) as HTMLElement
      return within(row).getAllByRole("button")[0]
    }

    expect(cardButtonFor("확정 버전").getAttribute("data-expense-confirmed")).toBe("true")
    expect(cardButtonFor("확정 픽업").getAttribute("data-expense-confirmed")).toBe("true")
    expect(cardButtonFor("혼합 픽업").getAttribute("data-expense-confirmed")).toBeNull()
    expect(cardButtonFor("지출 없음").getAttribute("data-expense-confirmed")).toBeNull()

    // Click [확정] on the planned expense and verify payment confirmation modal opens.
    fireEvent.click(within(currentWeek).getByRole("button", { name: "혼합 예정분 확정" }))
    const dialog = await screen.findByRole("dialog")
    expect(dialog.textContent).toContain("혼합 예정분")
    expect(dialog.textContent).toContain("결제")
  })

  it("does not dim a linked pickup before its start date and shows the linked pickup in the expense detail (R136 K7·K8)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0, 0))
    try {
      useAuth.mockReturnValue({ user: { id: "user-1" }, isLoading: false })
      const finance = createQueryBuilder()
      finance.maybeSingle.mockResolvedValue({ data: { total_asset: 500000, default_budget: 200000 }, error: null })
      const budget = createQueryBuilder()
      budget.maybeSingle.mockResolvedValue({ data: null, error: null })

      const schedulesData = [
        { id: "s-started", title: "진행 중 픽업", schedule_type: "PICKUP", start_date: "2026-12-09", end_date: "2026-12-12", game_id: "g1", is_official: true },
        { id: "s-future", title: "시작 전 픽업", schedule_type: "PICKUP", start_date: "2026-12-10", end_date: "2026-12-12", game_id: "g1", is_official: true },
      ]
      const expensesData = [
        { id: "e-started", title: "진행 중 트럭", final_amount: 119000, original_price: 119000, status: "CONFIRMED", target_date: "2026-12-09", end_date: null, game_id: "g1", category: "게임", schedule_id: null, pickup_schedule_id: "s-started" },
        { id: "e-future", title: "사전 충전", final_amount: 33000, original_price: 33000, status: "CONFIRMED", target_date: "2026-12-09", end_date: null, game_id: "g1", category: "게임", schedule_id: null, pickup_schedule_id: "s-future" },
      ]

      from.mockImplementation((table: string) => {
        switch (table) {
          case "user_finances": return finance
          case "monthly_budgets": return budget
          case "game_schedules": return createThenableBuilder(schedulesData)
          case "expenses": return createThenableBuilder(expensesData)
          case "user_games": return createThenableBuilder([{ game_id: "g1", games: { name: "테스트 게임", default_icon_url: "" } }])
          case "games": return createThenableBuilder([{ id: "g1", name: "테스트 게임", default_icon_url: "" }])
          default: return createThenableBuilder([])
        }
      })

      render(<DashboardPage />)
      expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
      fireEvent.click(within(screen.getByRole("group", { name: "일정 유형 필터" })).getByRole("button", { name: "전체" }))

      const rowsFor = (title: string) => screen.getAllByTestId("timeline-row").filter((el) => el.textContent?.includes(title))
      expect(rowsFor("진행 중 픽업").some((row) => within(row).getAllByRole("button")[0].getAttribute("data-expense-confirmed") === "true")).toBe(true)
      expect(rowsFor("시작 전 픽업").length).toBeGreaterThan(0)
      rowsFor("시작 전 픽업").forEach((row) => {
        expect(within(row).getAllByRole("button")[0].getAttribute("data-expense-confirmed")).toBeNull()
      })

      fireEvent.change(screen.getAllByLabelText("선택일 상세 항목 선택")[0], { target: { value: "EXPENSE" } })
      fireEvent.click(screen.getAllByRole("button", { name: "사전 충전 상세" })[0])
      const dialog = await screen.findByRole("dialog")
      expect(within(dialog).getByText("테스트 게임")).toBeTruthy()
      expect(within(dialog).getByText("연결된 픽업")).toBeTruthy()
      expect(within(dialog).getByText("시작 전 픽업")).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it("keeps schedules undimmed in guest mode", async () => {
    useAuth.mockReturnValue({ user: null, isLoading: false })
    from.mockImplementation((table: string) => {
      switch (table) {
        case "game_schedules":
          return createThenableBuilder([
            { id: "s1", title: "게스트 픽업", schedule_type: "PICKUP", start_date: today, end_date: today, game_id: "g1", is_official: true },
          ])
        case "games":
          return createThenableBuilder([{ id: "g1", name: "테스트 게임", default_icon_url: "" }])
        default:
          return createThenableBuilder([])
      }
    })

    render(<DashboardPage />)
    expect(await screen.findByLabelText("월간 캘린더")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "주차별 리스트" }))
    const currentWeek = screen.getAllByTestId("week-group").find((g) => g.getAttribute("data-current-week") === "true") as HTMLElement
    const row = within(currentWeek).getAllByTestId("timeline-row").find((el) => el.textContent?.includes("게스트 픽업")) as HTMLElement
    expect(within(row).getAllByRole("button")[0].getAttribute("data-expense-confirmed")).toBeNull()
  })
})
