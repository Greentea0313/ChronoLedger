import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ExpensesPage from "./page"
import { calculateGameBudgetUsage } from "@/lib/budget-calculations"

const { from, rpc, useAuth, downloadUserIcon, mockGetKstToday } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  downloadUserIcon: vi.fn().mockResolvedValue(null),
  mockGetKstToday: vi.fn(() => "2026-10-15"),
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: mockGetKstToday }))
// R186-16: pinned as not graduated, because graduating pickup-forecast at release time hides the card tested below.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    from,
    rpc,
  },
}))

vi.mock("recharts", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("recharts")
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="responsive-container">{children}</div>
    ),
    // 크기 0인 jsdom에서는 LineChart가 자식을 그리지 않으므로, 누적 차트의 선 순서·범례 정렬 설정만 확인할 수 있게 단순화한다.
    LineChart: ({ children }: { children: React.ReactNode }) => <div data-testid="line-chart">{children}</div>,
    Line: (props: { dataKey?: string; name?: string }) => (
      <span data-testid="line-series" data-key={props.dataKey}>{props.name}</span>
    ),
    Legend: (props: { itemSorter?: unknown }) => (
      <span data-testid="legend-sorter">{props.itemSorter === null ? "none" : String(props.itemSorter)}</span>
    ),
  }
})

function createExpenseQueryBuilder(data: unknown[]) {
  const promise = Promise.resolve({ data, error: null })
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
    update: vi.fn(),
    insert: vi.fn().mockResolvedValue({ data: null, error: null }),
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  }
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.in.mockReturnValue(query)
  query.order.mockReturnValue(query)
  query.range.mockReturnValue(query)
  query.update.mockReturnValue(query)
  return query
}


describe("ExpensesPage", () => {
  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({ data: 0, error: null })
  })

  const sampleExpenses = [
    {
      id: "exp-1",
      title: "점심 식사",
      category: "식비",
      status: "CONFIRMED",
      target_date: "2026-10-15",
      end_date: null,
      game_id: null,
      original_price: 15000,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 15000,
      payment_method: "WALLET",
      games: null,
    },
    {
      id: "exp-2",
      title: "게임 버전 패스",
      category: "게임",
      status: "PLANNED",
      target_date: "2026-10-15",
      end_date: "2026-10-25",
      game_id: "game-1",
      original_price: 25000,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 25000,
      payment_method: "GOOGLE_PLAY",
      games: { name: "원신", default_icon_url: "/icons/genshin.webp" },
    },
    {
      id: "exp-3",
      title: "취소된 구독",
      category: "정기 구독",
      status: "CANCELLED",
      cancellation_kind: "PLANNED_CANCEL",
      target_date: "2026-10-15",
      end_date: null,
      game_id: null,
      original_price: 9900,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 9900,
      payment_method: "WALLET",
      games: null,
    },
  ]

  it("지출 첫 조회가 실패하면 안내를 보여 주고 다시 시도하면 목록을 그린다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    let fail = true
    const builder = createExpenseQueryBuilder(sampleExpenses)
    const failed = createExpenseQueryBuilder([])
    const failedResult = Promise.resolve({ data: null, error: { code: "500" } })
    failed.then = failedResult.then.bind(failedResult) as unknown as typeof failed.then
    from.mockImplementation((table: string) => (table === "expenses" && fail ? failed : builder))

    render(<ExpensesPage />)

    expect((await screen.findByRole("alert")).textContent).toContain("지출 내역 정보를 불러오지 못했습니다.")
    expect(screen.getByText("지출 내역을 불러오지 못했습니다.")).toBeTruthy()
    expect(screen.queryByText("최근 지출 내역이 없습니다.")).toBeNull()

    fail = false
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }))

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull())
    expect(screen.getAllByText("점심 식사").length).toBeGreaterThan(0)
    consoleSpy.mockRestore()
  })

  it("헤더와 탭, 그리고 CONFIRMED 지출 기반의 카테고리 통계를 렌더링한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)

    render(<ExpensesPage />)

    // 헤더 및 버튼 확인
    expect(await screen.findByRole("heading", { name: "소비" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "+ 지출 추가" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "CSV 가져오기" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "지출 내역 및 통계" })).toBeTruthy()
    expect(screen.getByRole("tab", { name: "정기 구독" })).toBeTruthy()

    // 통계 타이틀 확인
    expect(screen.getByText("카테고리별 지출 비중")).toBeTruthy()
    expect(screen.getByText("월별 소비 추이")).toBeTruthy()
    expect(screen.getByRole("img", { name: /^월별 소비 추이 선 그래프: / })).toBeTruthy()
    expect(screen.getByRole("combobox", { name: "카테고리별 지출 비중 기간 선택" })).toBeTruthy()
    expect(screen.getByRole("combobox", { name: "게임별 과금 분석 기간 선택" })).toBeTruthy()

    // CONFIRMED인 '식비'만 범례에 100%로 집계됨 (PLANNED 게임, CANCELLED 구독 제외)
    expect(screen.getAllByText("식비").length).toBeGreaterThan(0)
    expect(screen.getByText("100%")).toBeTruthy()
    expect(screen.queryByText("25,000 원 (62%)")).toBeNull()
  })

  it("목록에서 상태별 액션 버튼([확정], [취소], [환불], [되돌리기])이 올바르게 표시된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)

    render(<ExpensesPage />)

    // PLANNED 항목: 확정, 취소 버튼 존재
    const confirmButtons = await screen.findAllByRole("button", { name: "확정" })
    expect(confirmButtons.length).toBeGreaterThan(0)
    const cancelButtons = screen.getAllByRole("button", { name: "취소" })
    expect(cancelButtons.length).toBeGreaterThan(0)

    // CONFIRMED 항목: 환불 버튼 존재
    const refundButtons = screen.getAllByRole("button", { name: "환불" })
    expect(refundButtons.length).toBeGreaterThan(0)

    // 취소 내역 숨기기 토글 체크 상태 확인
    const hideCancelledCheckbox = screen.getByLabelText("취소 내역 숨기기")
    expect(hideCancelledCheckbox).toBeTruthy()

    // 취소 내역 숨기기 해제 시 CANCELLED 항목 및 되돌리기 버튼 노출
    fireEvent.click(hideCancelledCheckbox)
    const restoreButtons = screen.getAllByRole("button", { name: "되돌리기" })
    expect(restoreButtons.length).toBeGreaterThan(0)
  })

  it("PLANNED 항목에서 [취소] 클릭 시 cancel_planned_expense RPC를 호출한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)
    rpc.mockResolvedValue({ error: null })

    render(<ExpensesPage />)

    const cancelButtons = await screen.findAllByRole("button", { name: "취소" })
    fireEvent.click(cancelButtons[0])

    expect(rpc).toHaveBeenCalledWith("cancel_planned_expense", { p_expense_id: "exp-2" })
  })

  it("CANCELLED 항목에서 [되돌리기] 클릭 시 restore_cancelled_expense RPC를 호출한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)
    rpc.mockResolvedValue({ error: null })

    render(<ExpensesPage />)

    // 취소 내역 숨기기 해제
    const hideCancelledCheckbox = await screen.findByLabelText("취소 내역 숨기기")
    fireEvent.click(hideCancelledCheckbox)

    const restoreButtons = await screen.findAllByRole("button", { name: "되돌리기" })
    fireEvent.click(restoreButtons[0])

    expect(rpc).toHaveBeenCalledWith("restore_cancelled_expense", { p_expense_id: "exp-3" })
  })

  it("정기 구독 탭 전환 시 등록된 구독 템플릿과 [+ 구독 추가] 버튼을 렌더링한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const expenseBuilder = createExpenseQueryBuilder(sampleExpenses)
    const subscriptionBuilder = createExpenseQueryBuilder([
      {
        id: "tpl-1",
        title: "넷플릭스",
        category: "정기 구독",
        cycle_type: "MONTHLY_DAY",
        billing_day: 15,
        default_price: 17000,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
    ])

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })

    render(<ExpensesPage />)

    const subTab = await screen.findByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    expect(await screen.findByRole("heading", { name: "정기 구독", level: 2 })).toBeTruthy()
    expect(screen.getAllByRole("button", { name: "+ 구독 추가" }).length).toBe(1)
    expect(screen.getByText("넷플릭스")).toBeTruthy()
    expect(screen.getByText("매월 15일")).toBeTruthy()
    expect(screen.getByRole("button", { name: "수정" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "구독 중지" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "넷플릭스 구독 삭제" })).toBeTruthy()
  })

  it("정기 구독 템플릿 [삭제] 클릭 시 삭제 확인 모달이 열리고 [삭제] 클릭 시 delete_subscription_template RPC를 호출한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const expenseBuilder = createExpenseQueryBuilder(sampleExpenses)
    const subscriptionBuilder = createExpenseQueryBuilder([
      {
        id: "tpl-1",
        title: "넷플릭스",
        category: "정기 구독",
        cycle_type: "MONTHLY_DAY",
        billing_day: 15,
        default_price: 17000,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
    ])

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })
    rpc.mockResolvedValue({ error: null })

    render(<ExpensesPage />)

    const subTab = await screen.findByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    const deleteBtn = screen.getByRole("button", { name: "넷플릭스 구독 삭제" })
    fireEvent.click(deleteBtn)

    expect(screen.getByText("정기 구독 삭제")).toBeTruthy()
    expect(screen.getByText(/"넷플릭스"/)).toBeTruthy()

    const confirmDeleteBtn = screen.getByRole("button", { name: "삭제" })
    fireEvent.click(confirmDeleteBtn)

    expect(rpc).toHaveBeenCalledWith("delete_subscription_template", {
      p_template_id: "tpl-1",
    })
  })

  it("delete_subscription_template RPC 실패 시 직접 DELETE/비활성화 폴백 없이 오류를 알리고 템플릿을 유지한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {})
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const expenseBuilder = createExpenseQueryBuilder(sampleExpenses)
    const subscriptionBuilder = createExpenseQueryBuilder([
      {
        id: "tpl-1",
        title: "넷플릭스",
        category: "정기 구독",
        cycle_type: "MONTHLY_DAY",
        billing_day: 15,
        default_price: 17000,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
    ])
    const deleteSpy = vi.fn()
    Object.assign(subscriptionBuilder, { delete: deleteSpy })
    Object.assign(expenseBuilder, { delete: deleteSpy })

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })
    rpc.mockResolvedValue({ error: new Error("삭제할 수 있는 본인 소유의 구독 템플릿이 아닙니다.") })

    render(<ExpensesPage />)

    fireEvent.click(await screen.findByRole("tab", { name: "정기 구독" }))
    fireEvent.click(screen.getByRole("button", { name: "넷플릭스 구독 삭제" }))
    fireEvent.click(screen.getByRole("button", { name: "삭제" }))

    await waitFor(() => {
      expect(screen.getByText("삭제할 수 있는 본인 소유의 구독 템플릿이 아닙니다.")).toBeTruthy()
    })
    fireEvent.click(screen.getByRole("button", { name: "확인" }))
    expect(deleteSpy).not.toHaveBeenCalled()
    expect(subscriptionBuilder.update).not.toHaveBeenCalled()
    // 삭제 확인 다이얼로그가 열린 채 유지되어 배경이 aria-hidden 처리되므로 hidden 요소까지 조회한다
    expect(screen.getByRole("button", { name: "넷플릭스 구독 삭제", hidden: true })).toBeTruthy()
    alertSpy.mockRestore()
    consoleSpy.mockRestore()
  })

  it("게임별 과금 분석이 확정 게임 지출만 게임 단위로 합산·정렬해 렌더링한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const rows = [
      {
        id: "g1a",
        title: "월정액 구매",
        category: "게임",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-1",
        pickup_schedule_id: null,
        original_price: 6000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 6000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "원신", default_icon_url: "/icons/x.webp" },
      },
      {
        id: "g1b",
        title: "수영복 10연차",
        category: "게임",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-1",
        pickup_schedule_id: null,
        original_price: 33000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 33000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "원신", default_icon_url: "/icons/x.webp" },
      },
      {
        id: "g2a",
        title: "패키지",
        category: "게임",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-2",
        pickup_schedule_id: null,
        original_price: 10000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 10000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "명일방주", default_icon_url: "/icons/x.webp" },
      },
      {
        id: "pl",
        title: "예정 결제",
        category: "게임",
        status: "PLANNED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-2",
        pickup_schedule_id: null,
        original_price: 99000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 99000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "명일방주", default_icon_url: "/icons/x.webp" },
      },
      {
        id: "food",
        title: "점심",
        category: "식비",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: null,
        pickup_schedule_id: null,
        original_price: 12000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 12000,
        payment_method: "GOOGLE_PLAY",
        games: null,
      },
    ]

    const expenseBuilder = createExpenseQueryBuilder(rows)
    const subscriptionBuilder = createExpenseQueryBuilder([])

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })

    render(<ExpensesPage />)

    expect(await screen.findByText("게임별 과금 분석")).toBeTruthy()
    expect(screen.queryByText("게임 픽업별 과금 분석")).toBeNull()
    expect(screen.getByText("총 49,000 원")).toBeTruthy()

    const rankingTitle = screen.getByText("게임 과금 순위")
    const rankingCard = (rankingTitle.closest(".space-y-3") || rankingTitle.parentElement?.parentElement) as HTMLElement
    const rankingRows = Array.from(rankingCard.querySelectorAll("[data-testid^='game-color-dot-']"))
    expect(rankingRows.map((el) => el.getAttribute("data-testid"))).toEqual(["game-color-dot-game-1", "game-color-dot-game-2"])
    expect(within(rankingCard).getByText("39,000 원")).toBeTruthy()
    expect(within(rankingCard).getByText("80% (2건)")).toBeTruthy()
    expect(within(rankingCard).getByText("10,000 원")).toBeTruthy()
    expect(within(rankingCard).getByText("20% (1건)")).toBeTruthy()

    // R136: 픽업 연결 부활로 PICKUP 일정 조회가 다시 발생함(제목 매핑·픽업별 과금 분석)
    expect(from).toHaveBeenCalledWith("game_schedules")
  })

  it("지출 내역이 10개를 초과할 경우 10개 단위로 페이지네이션이 동작한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const manyExpenses = Array.from({ length: 25 }, (_, i) => ({
      id: `exp-${i + 1}`,
      title: `지출 항목 ${i + 1}`,
      category: "식비",
      status: "CONFIRMED",
      target_date: "2026-10-15",
      end_date: null,
      game_id: null,
      original_price: 1000,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 1000,
      payment_method: "WALLET",
      games: null,
    }))

    const expenseBuilder = createExpenseQueryBuilder(manyExpenses)
    from.mockReturnValue(expenseBuilder)

    render(<ExpensesPage />)

    // 1페이지에서 1~10번째 항목은 노출되고 11번째는 미노출
    const items1 = await screen.findAllByText("지출 항목 1")
    expect(items1.length).toBeGreaterThan(0)
    expect(screen.getAllByText("지출 항목 10").length).toBeGreaterThan(0)
    expect(screen.queryAllByText("지출 항목 11").length).toBe(0)

    // 페이지네이션 안내 문구 확인
    expect(screen.getByTestId("pagination-info").textContent).toContain("총 25건 중 1 - 10건 표시")

    // 2페이지 버튼 클릭
    const page2Button = screen.getByRole("button", { name: "2 페이지로 이동" })
    fireEvent.click(page2Button)

    // 2페이지 항목(11~20) 노출 확인
    expect(screen.getAllByText("지출 항목 11").length).toBeGreaterThan(0)
    expect(screen.getAllByText("지출 항목 20").length).toBeGreaterThan(0)
    expect(screen.queryAllByText("지출 항목 1").length).toBe(0)
    expect(screen.getByTestId("pagination-info").textContent).toContain("총 25건 중 11 - 20건 표시")

    // 이전 버튼 클릭 시 1페이지로 복귀
    const prevButton = screen.getByRole("button", { name: "이전 페이지" })
    fireEvent.click(prevButton)
    expect(screen.getAllByText("지출 항목 1").length).toBeGreaterThan(0)
    expect(screen.queryAllByText("지출 항목 11").length).toBe(0)
  })

  it("정기 구독 탭의 템플릿 목록이 [게임] (게임명 가나다순) > [정기 구독] (결제일 오름차순 > 누적 충전형) 순서로 정렬된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const templates = [
      {
        id: "tpl-sub-2",
        title: "유튜브 프리미엄",
        category: "정기 구독",
        cycle_type: "MONTHLY_DAY",
        billing_day: 25,
        default_price: 14900,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
      {
        id: "tpl-game-genshin",
        title: "공월 축복",
        category: "게임",
        cycle_type: "INTERVAL_30",
        billing_day: null,
        default_price: 5900,
        payment_method: "WALLET",
        is_active: true,
        game_id: "game-1",
        games: { id: "game-1", name: "원신" },
      },
      {
        id: "tpl-sub-1",
        title: "넷플릭스",
        category: "정기 구독",
        cycle_type: "MONTHLY_DAY",
        billing_day: 5,
        default_price: 17000,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
      {
        id: "tpl-game-starrail",
        title: "열차보급허가증",
        category: "게임",
        cycle_type: "INTERVAL_30",
        billing_day: null,
        default_price: 5900,
        payment_method: "WALLET",
        is_active: true,
        game_id: "game-2",
        games: { id: "game-2", name: "붕괴: 스타레일" },
      },
      {
        id: "tpl-sub-interval",
        title: "쿠팡 와우 멤버십 (충전형)",
        category: "정기 구독",
        cycle_type: "INTERVAL_30",
        billing_day: null,
        default_price: 4990,
        payment_method: "WALLET",
        is_active: true,
        game_id: null,
        games: null,
      },
    ]

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return createExpenseQueryBuilder(templates)
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const subTab = await screen.findByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent?.trim())
      .filter((text) => text && text !== "정기 구독")
    expect(headings).toEqual([
      "열차보급허가증",
      "공월 축복",
      "넷플릭스",
      "유튜브 프리미엄",
      "쿠팡 와우 멤버십 (충전형)",
    ])
  })

  it("12개를 초과하는 정기 구독은 12개 단위 페이지네이션이 적용되고 2페이지로 이동할 수 있다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })

    const manyTemplates = Array.from({ length: 15 }, (_, i) => ({
      id: `tpl-batch-${i + 1}`,
      title: `구독 서비스 #${String(i + 1).padStart(2, "0")}`,
      category: "정기 구독",
      cycle_type: "MONTHLY_DAY",
      billing_day: (i % 28) + 1,
      default_price: 10000 + i * 1000,
      payment_method: "WALLET",
      is_active: true,
      game_id: null,
      games: null,
    }))

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return createExpenseQueryBuilder(manyTemplates)
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const subTab = await screen.findByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    // 1페이지: #01부터 #12까지 렌더링되고, #13은 없어야 함
    expect(screen.getByText("구독 서비스 #01")).toBeTruthy()
    expect(screen.getByText("구독 서비스 #12")).toBeTruthy()
    expect(screen.queryByText("구독 서비스 #13")).toBeNull()

    // 페이지네이션 바 확인
    expect(screen.getByText(/1 \/ 2/)).toBeTruthy()

    // 2페이지 버튼 클릭
    const page2Button = screen.getByRole("button", { name: "2 페이지로 이동" })
    fireEvent.click(page2Button)

    // 2페이지: #13부터 #15까지 렌더링되고, #01은 없어야 함
    expect(screen.getByText("구독 서비스 #13")).toBeTruthy()
    expect(screen.getByText("구독 서비스 #15")).toBeTruthy()
    expect(screen.queryByText("구독 서비스 #01")).toBeNull()
  })

  it("PLANNED 항목에서 [수정] 클릭 시 ExpenseModal이 열린다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)

    render(<ExpensesPage />)

    // PLANNED 항목(교통비)에 [수정] 버튼이 존재하며 클릭 시 예정 지출 수정 모달이 뜸
    const editButtons = await screen.findAllByRole("button", { name: "수정" })
    expect(editButtons.length).toBeGreaterThan(0)
    fireEvent.click(editButtons[0])

    expect(screen.getByText("예정 지출 수정")).toBeTruthy()
  })

  it("passes the stored schedule_id to the edit modal so a boundary-day VERSION link is kept (R35-REV-004)", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const plannedRow = {
      id: "exp-boundary",
      title: "버전 1.1 패키지",
      category: "게임",
      status: "PLANNED",
      target_date: "2026-10-10",
      start_date: "2026-10-10",
      end_date: "2026-10-25",
      game_id: "game-1",
      schedule_id: "v-new",
      pickup_schedule_id: null,
      original_price: 11000,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 11000,
      payment_method: "WALLET",
      games: { name: "원신", default_icon_url: null },
    }
    const expenseBuilder = createExpenseQueryBuilder([plannedRow])
    from.mockImplementation((table: string) => {
      if (table === "expenses") return expenseBuilder
      if (table === "games") return createExpenseQueryBuilder([{ id: "game-1", name: "원신" }])
      if (table === "user_games") return createExpenseQueryBuilder([{ game_id: "game-1" }])
      if (table === "game_schedules") {
        return createExpenseQueryBuilder([
          { id: "v-old", game_id: "game-1", title: "버전 1.0", schedule_type: "VERSION", start_date: "2026-10-01", end_date: "2026-10-10", is_official: true },
          { id: "v-new", game_id: "game-1", title: "버전 1.1", schedule_type: "VERSION", start_date: "2026-10-10", end_date: "2026-10-31", is_official: true },
        ])
      }
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    fireEvent.click((await screen.findAllByRole("button", { name: "수정" }))[0])
    await waitFor(() => expect(screen.getByLabelText("연결된 버전 일정").textContent).toContain("버전 1.1"))
    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(expenseBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
      schedule_id: "v-new",
      target_date: "2026-10-10",
      start_date: "2026-10-10",
      end_date: "2026-10-25",
    })))
  })

  it("CONFIRMED 항목에서 [상세 / 수정] 클릭 시 ExpenseDetailModal이 열린다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const builder = createExpenseQueryBuilder(sampleExpenses)
    from.mockReturnValue(builder)

    render(<ExpensesPage />)

    const detailButtons = await screen.findAllByRole("button", { name: "상세 / 수정" })
    expect(detailButtons.length).toBeGreaterThan(0)
    fireEvent.click(detailButtons[0])

    // 모달이 열리며 해당 지출 항목 제목이 보임
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(screen.getByRole("button", { name: "정보 수정" })).toBeTruthy()
  })

  it("누적 충전형 구독 카드에서 잔여일 배지가 '[n일]' 형식으로 표시된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const templates = [
      {
        id: "tpl-interval",
        title: "공월 축복",
        category: "게임",
        cycle_type: "INTERVAL_30",
        billing_day: null,
        interval_days: 30,
        default_price: 5900,
        payment_method: "WALLET",
        is_active: true,
        game_id: "game-1",
        games: { id: "game-1", name: "원신" },
      },
    ]

    const intervalExpenses = [
      {
        id: "exp-interval-planned",
        template_id: "tpl-interval",
        title: "공월 축복",
        category: "게임",
        status: "PLANNED",
        target_date: "2026-10-30", // 오늘이 10/15라면 15일 남음
        final_amount: 5900,
        original_price: 5900,
        payment_method: "WALLET",
      },
    ]

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return createExpenseQueryBuilder(templates)
      if (table === "expenses") return createExpenseQueryBuilder(intervalExpenses)
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const subTab = await screen.findByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    // '누적 충전형 (30일)' 배지 확인
    expect(await screen.findByText("누적 충전형 (30일)")).toBeTruthy()
    // '남은 n일'이 아닌 'n일' 배지 확인 (정규식: /^\d+일$/)
    const daysBadges = screen.getAllByText(/\d+일/)
    expect(daysBadges.length).toBeGreaterThan(0)
    // '남은 '이라는 접두사가 붙은 배지는 없어야 함
    expect(screen.queryByText(/남은 \d+일/)).toBeNull()
  })

  it("누적 충전형 남은 날짜를 저장하면 편집 창이 남긴 옛 기간(start_date·end_date)을 비운다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const intervalTemplate = {
      id: "sub-interval",
      title: "30일 월정액",
      category: "정기 구독",
      cycle_type: "INTERVAL_30",
      billing_day: null,
      interval_days: 30,
      default_price: 5900,
      payment_method: "WALLET",
      is_active: true,
      game_id: null,
      games: null,
    }
    const plannedExpense = {
      ...sampleExpenses[0],
      id: "exp-interval",
      title: "30일 월정액",
      category: "정기 구독",
      status: "PLANNED",
      template_id: "sub-interval",
      target_date: "2026-10-25",
      start_date: "2026-10-25",
      end_date: "2026-10-25",
    }
    const expenseBuilder = createExpenseQueryBuilder([plannedExpense])
    const templateBuilder = createExpenseQueryBuilder([intervalTemplate])
    const emptyBuilder = createExpenseQueryBuilder([])
    from.mockImplementation((table: string) =>
      table === "expenses" ? expenseBuilder : table === "subscription_templates" ? templateBuilder : emptyBuilder,
    )

    render(<ExpensesPage />)
    fireEvent.click(await screen.findByRole("tab", { name: "정기 구독" }))
    fireEvent.click(await screen.findByRole("button", { name: "남은 날짜 수정" }))
    const input = screen.getByLabelText("현재 남은 일수 (일)") as HTMLInputElement
    expect(input.value).toBe("10")
    fireEvent.change(input, { target: { value: "20" } })
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() =>
      expect(expenseBuilder.update).toHaveBeenCalledWith({
        target_date: "2026-11-04",
        start_date: null,
        end_date: null,
      }),
    )
    expect(expenseBuilder.eq).toHaveBeenCalledWith("id", "exp-interval")
  })

  it("사용자 지정 게임 아이콘이 있으면 지출 목록 및 정기 구독 카드에 커스텀 아이콘을 우선 표시한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    downloadUserIcon.mockImplementation(async (_uid: string, gid: string) => {
      if (gid === "game-1") return "blob:custom-genshin-expense-icon"
      return null
    })

    const expenseBuilder = createExpenseQueryBuilder(sampleExpenses)
    const subscriptionBuilder = createExpenseQueryBuilder([
      {
        id: "tpl-custom",
        title: "공월 축복",
        category: "게임",
        cycle_type: "INTERVAL_30",
        billing_day: 1,
        interval_days: 30,
        default_price: 5900,
        payment_method: "WALLET",
        is_active: true,
        game_id: "game-1",
        games: { name: "원신", default_icon_url: "/icons/genshin.webp" },
      },
    ])

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })

    const { container } = render(<ExpensesPage />)

    await screen.findAllByText("게임 버전 패스")

    await waitFor(() => {
      const imgs = Array.from(container.querySelectorAll("img"))
      expect(imgs.some((img) => img.getAttribute("src") === "blob:custom-genshin-expense-icon")).toBe(true)
    })

    const subTab = screen.getByRole("tab", { name: "정기 구독" })
    fireEvent.click(subTab)

    await screen.findAllByText("공월 축복")
    const subImgs = Array.from(container.querySelectorAll("img"))
    expect(subImgs.some((img) => img.getAttribute("src") === "blob:custom-genshin-expense-icon")).toBe(true)

    downloadUserIcon.mockResolvedValue(null)
  })

  it("게임별 과금 분석에서 게임마다 서로 다른 팔레트 색상이 할당된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const rows = [
      {
        id: "p1",
        title: "트럭",
        category: "게임",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-1",
        pickup_schedule_id: null,
        original_price: 119000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 119000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "원신", default_icon_url: "/icons/x.webp" },
      },
      {
        id: "p2",
        title: "패키지",
        category: "게임",
        status: "CONFIRMED",
        target_date: "2026-10-15",
        start_date: "2026-10-15",
        end_date: "2026-10-15",
        game_id: "game-2",
        pickup_schedule_id: null,
        original_price: 59000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 59000,
        payment_method: "GOOGLE_PLAY",
        games: { name: "명일방주", default_icon_url: "/icons/x.webp" },
      },
    ]

    const expenseBuilder = createExpenseQueryBuilder(rows)
    const subscriptionBuilder = createExpenseQueryBuilder([])

    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      return expenseBuilder
    })

    render(<ExpensesPage />)

    const dot1 = await screen.findByTestId("game-color-dot-game-1")
    const dot2 = await screen.findByTestId("game-color-dot-game-2")

    expect(dot1.style.backgroundColor).toBeTruthy()
    expect(dot2.style.backgroundColor).toBeTruthy()
    expect(dot1.style.backgroundColor).not.toBe(dot2.style.backgroundColor)
  })

  describe("카테고리별 지출 비중 아코디언", () => {
    const mk = (id: string, title: string, category: string, status: string, date: string, amount: number) => ({
      id,
      title,
      category,
      status,
      target_date: date,
      end_date: null,
      game_id: null,
      original_price: amount,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: amount,
      payment_method: "WALLET",
      games: null,
    })
    const accordionExpenses = [
      mk("a1", "오래된 식사", "식비", "CONFIRMED", "2026-09-01", 8000),
      mk("a2", "최근 식사", "식비", "CONFIRMED", "2026-10-10", 12000),
      mk("a3", "예정 식사", "식비", "PLANNED", "2026-10-20", 99000),
      mk("a4", "버스", "교통", "CONFIRMED", "2026-10-05", 3000),
    ]

    it("범례 클릭 시 해당 카테고리 확정 내역만 최신순으로 펼치고, 재클릭/닫기로 접는다", async () => {
      useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
      from.mockReturnValue(createExpenseQueryBuilder(accordionExpenses))

      render(<ExpensesPage />)

      expect(await screen.findByText("카테고리별 지출 비중")).toBeTruthy()
      expect(screen.queryByTestId("category-expense-accordion")).toBeNull()

      // 기본은 이번 달(2026-10)만 집계되므로 과거 지출까지 보려면 전체 기간 선택
      fireEvent.change(document.getElementById("category-month-select") as HTMLSelectElement, { target: { value: "ALL" } })

      const legend = screen.getByRole("button", { name: /^식비\s*\d+%$/ })
      fireEvent.click(legend)

      const accordion = screen.getByTestId("category-expense-accordion")
      expect(within(accordion).getByText(/2건 · 20,000 원/)).toBeTruthy()
      const items = within(accordion).getAllByRole("listitem")
      expect(items.length).toBe(2)
      expect(within(items[0]).getByText("최근 식사")).toBeTruthy()
      expect(within(items[1]).getByText("오래된 식사")).toBeTruthy()
      expect(within(accordion).queryByText("예정 식사")).toBeNull()
      expect(within(accordion).queryByText("버스")).toBeNull()

      fireEvent.click(legend)
      expect(screen.queryByTestId("category-expense-accordion")).toBeNull()

      fireEvent.click(legend)
      fireEvent.click(screen.getByRole("button", { name: "카테고리 내역 닫기" }))
      expect(screen.queryByTestId("category-expense-accordion")).toBeNull()
    })

    it("카테고리 통계는 기본으로 이번 달만 집계하고 월 드롭다운으로 이전 달/전체 기간을 선택할 수 있다", async () => {
      useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
      from.mockReturnValue(createExpenseQueryBuilder(accordionExpenses))

      render(<ExpensesPage />)
      await screen.findByText("카테고리별 지출 비중")

      const select = document.getElementById("category-month-select") as HTMLButtonElement
      expect(select.textContent).toContain("이번 달")
      fireEvent.click(select)
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["이번 달 (2026년 10월)", "2026년 9월", "전체 기간"])
      expect(screen.getByRole("button", { name: /^식비\s*80%$/ })).toBeTruthy() // 10월: 식비 12,000 / 교통 3,000

      fireEvent.click(screen.getByRole("option", { name: "2026년 9월" }))
      expect(screen.getByRole("button", { name: /^식비\s*100%$/ })).toBeTruthy()
      expect(screen.queryByRole("button", { name: /^교통/ })).toBeNull()
    })

    it("일별 누적 확정 지출 카드는 이번 달 기본 선택, 전체 기간 옵션 없이 달 선택에 반응한다 (R118-C)", async () => {
      useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
      from.mockReturnValue(createExpenseQueryBuilder(accordionExpenses))

      render(<ExpensesPage />)
      expect(await screen.findByText("일별 누적 확정 지출")).toBeTruthy()

      const select = document.getElementById("cumulative-month-select") as HTMLButtonElement
      expect(select.textContent).toContain("이번 달")
      fireEvent.click(select)
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["이번 달 (2026년 10월)", "2026년 9월"])
      expect(screen.getByRole("img", { name: "10월 일별 누적 확정 지출 차트" })).toBeTruthy()

      fireEvent.click(screen.getByRole("option", { name: "2026년 9월" }))
      expect(screen.getByRole("img", { name: "9월 일별 누적 확정 지출 차트" })).toBeTruthy()
    })

    it("일별 누적 차트 범례는 '이전 달 → 선택한 달' 순서이고 Recharts 이름순 정렬을 끈다 (9월↔10월 뒤집힘 방지)", async () => {
      useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
      from.mockReturnValue(createExpenseQueryBuilder(accordionExpenses))

      render(<ExpensesPage />)
      expect(await screen.findByText("일별 누적 확정 지출")).toBeTruthy()

      const seriesNames = () => within(screen.getByRole("img", { name: /일별 누적 확정 지출 차트/ })).getAllByTestId("line-series").map((node) => `${node.getAttribute("data-key")}:${node.textContent}`)
      // 이번 달 10월 선택: 이전 달 9월이 먼저. 이름 문자열 정렬("10월" < "9월")이 켜져 있으면 뒤집힌다.
      expect(seriesNames()).toEqual(["previous:9월", "current:10월"])
      expect(screen.getByTestId("legend-sorter").textContent).toBe("none")

      fireEvent.change(document.getElementById("cumulative-month-select") as HTMLSelectElement, { target: { value: "2026-09" } })
      expect(seriesNames()).toEqual(["previous:8월", "current:9월"])
      expect(screen.getByTestId("legend-sorter").textContent).toBe("none")
    })

    it("아코디언 항목 클릭 시 ExpenseDetailModal이 열린다", async () => {
      useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
      from.mockReturnValue(createExpenseQueryBuilder(accordionExpenses))

      render(<ExpensesPage />)

      fireEvent.click(await screen.findByRole("button", { name: /^교통\s*\d+%$/ }))
      const accordion = screen.getByTestId("category-expense-accordion")
      fireEvent.click(within(accordion).getByRole("button", { name: /버스/ }))

      expect(screen.getByRole("dialog")).toBeTruthy()
      expect(screen.getByRole("button", { name: "정보 수정" })).toBeTruthy()
    })
  })

  it("예정 기간형 지출의 날짜 열은 정렬 기준인 end_date(결제 마감일)로 표시한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    from.mockReturnValue(createExpenseQueryBuilder(sampleExpenses))

    render(<ExpensesPage />)
    await screen.findByRole("heading", { name: "소비" })

    const row = (await screen.findAllByText("게임 버전 패스"))
      .map((el) => el.closest("tr"))
      .find((tr): tr is HTMLTableRowElement => tr !== null)
    expect(row).toBeTruthy()
    expect(within(row as HTMLElement).getByText("2026-10-25")).toBeTruthy()
    expect(within(row as HTMLElement).queryByText("2026-10-15")).toBeNull()
  })

  it("과거 기록 전환 시 과거 지출 내역이 날짜 내림차순(최신순)으로 정렬되어 표시된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const pastExpensesList = [
      {
        id: "past-1",
        title: "오래된 과거 지출 A",
        category: "기타",
        status: "CONFIRMED",
        target_date: "2026-09-10",
        end_date: null,
        game_id: null,
        original_price: 10000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 10000,
        payment_method: "WALLET",
        games: null,
      },
      {
        id: "past-2",
        title: "최신 과거 지출 B",
        category: "기타",
        status: "CONFIRMED",
        target_date: "2026-10-01",
        end_date: null,
        game_id: null,
        original_price: 20000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 20000,
        payment_method: "WALLET",
        games: null,
      },
      {
        id: "past-3",
        title: "중간 과거 지출 C",
        category: "기타",
        status: "CONFIRMED",
        target_date: "2026-09-25",
        end_date: null,
        game_id: null,
        original_price: 30000,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: 30000,
        payment_method: "WALLET",
        games: null,
      },
    ]

    const expenseBuilder = createExpenseQueryBuilder(pastExpensesList)
    from.mockReturnValue(expenseBuilder)

    render(<ExpensesPage />)

    const pastBtn = await screen.findByRole("button", { name: /과거 기록/ })
    fireEvent.click(pastBtn)

    const rows = await screen.findAllByRole("row")
    expect(rows.length).toBe(4)
    expect(within(rows[1]).getByText("최신 과거 지출 B")).toBeTruthy()
    expect(within(rows[2]).getByText("중간 과거 지출 C")).toBeTruthy()
    expect(within(rows[3]).getByText("오래된 과거 지출 A")).toBeTruthy()
  })
  it("게임별 과금 분석은 월 드롭다운으로 이번 달/이전 달/전체 기간을 전환한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const mkGame = (id: string, date: string, amount: number) => ({
      id,
      title: id,
      category: "게임",
      status: "CONFIRMED",
      target_date: date,
      end_date: null,
      game_id: "game-1",
      original_price: amount,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: amount,
      payment_method: "WALLET",
      games: { name: "원신", default_icon_url: "/icons/genshin.webp" },
    })
    from.mockReturnValue(createExpenseQueryBuilder([mkGame("now", "2026-10-03", 10000), mkGame("old", "2026-08-03", 5000)]))

    render(<ExpensesPage />)
    expect(await screen.findByText("총 10,000 원")).toBeTruthy()

    const select = document.getElementById("game-month-select") as HTMLSelectElement
    fireEvent.change(select, { target: { value: "ALL" } })
    expect(screen.getByText("총 15,000 원")).toBeTruthy()
    fireEvent.change(select, { target: { value: "2026-08" } })
    expect(screen.getByText("총 5,000 원")).toBeTruthy()
  })

  it("정기 구독 탭 상단에 활성 구독 총액과 주기별 소계를 표시하고 비활성 구독은 제외한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const tpl = (id: string, cycle: string, price: number, active: boolean) => ({
      id,
      title: id,
      category: "기타",
      cycle_type: cycle,
      billing_day: 5,
      interval_days: 30,
      default_price: price,
      payment_method: "WALLET",
      is_active: active,
      game_id: null,
      games: null,
    })
    const subscriptionBuilder = createExpenseQueryBuilder([
      tpl("a", "MONTHLY_DAY", 10000, true),
      tpl("b", "MONTHLY_DAY", 5000, true),
      tpl("c", "INTERVAL_30", 3000, true),
      tpl("d", "MONTHLY_DAY", 99000, false),
    ])
    from.mockImplementation((table: string) =>
      table === "subscription_templates" ? subscriptionBuilder : createExpenseQueryBuilder([]),
    )

    render(<ExpensesPage />)
    fireEvent.mouseDown(await screen.findByRole("tab", { name: /정기 구독/ }))
    fireEvent.click(screen.getByRole("tab", { name: /정기 구독/ }))

    const summary = await screen.findByTestId("active-subscription-total")
    expect(within(summary).getByText("18,000 원")).toBeTruthy()
    expect(within(summary).getByText("매월 고정 15,000 원 (2건)")).toBeTruthy()
    expect(within(summary).getByText("누적 충전형 3,000 원 (1건)")).toBeTruthy()
  })
});

describe("ExpensesPage 픽업별 과금 분석 (R136)", () => {
  const gameExpense = (id: string, amount: number, pickupId: string | null, extra: Record<string, unknown> = {}) => ({
    id,
    title: `지출 ${id}`,
    category: "게임",
    status: "CONFIRMED",
    target_date: "2026-10-10",
    end_date: null,
    game_id: "game-1",
    pickup_schedule_id: pickupId,
    original_price: amount,
    discount_amount: 0,
    point_discount_amount: 0,
    used_points: 0,
    earned_points: 0,
    final_amount: amount,
    payment_method: "WALLET",
    games: { name: "원신", default_icon_url: null },
    ...extra,
  })
  const pickupRows = [
    { id: "pk-1", game_id: "game-1", title: "A 캐릭터 픽업", start_date: "2026-10-01", end_date: "2026-10-20", is_rerun: false },
    { id: "pk-2", game_id: "game-1", title: "B 캐릭터 픽업", start_date: "2026-10-21", end_date: "2026-11-10", is_rerun: false },
  ]

  function setup(expenses: unknown[], schedules: unknown[] = pickupRows) {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const scheduleBuilder = createExpenseQueryBuilder(schedules)
    from.mockImplementation((table: string) => {
      if (table === "expenses") return createExpenseQueryBuilder(expenses)
      if (table === "game_schedules") return scheduleBuilder
      return createExpenseQueryBuilder([])
    })
    return scheduleBuilder
  }

  it("keeps 게임별 과금 분석 and adds 픽업별 과금 분석 whose pickup buckets plus 일반 과금 equal the game total", async () => {
    const scheduleBuilder = setup([
      gameExpense("a", 30000, "pk-1"),
      gameExpense("b", 10000, null),
      gameExpense("c", 5000, "pk-2"),
      gameExpense("d", 7000, "pk-1", { status: "PLANNED" }),
    ])
    render(<ExpensesPage />)

    const card = await screen.findByTestId("pickup-spend-card")
    expect(screen.getByText("게임별 과금 분석")).toBeTruthy()
    expect(within(card).getByText("픽업별 과금 분석")).toBeTruthy()

    const items = await within(card).findAllByTestId("pickup-spend-item")
    expect(items.map((el) => el.textContent)).toEqual([
      expect.stringContaining("A 캐릭터 픽업"),
      expect.stringContaining("B 캐릭터 픽업"),
    ])
    expect(items[0].textContent).toContain("30,000 원")
    expect(items[1].textContent).toContain("5,000 원")
    expect(within(card).getByTestId("pickup-spend-unassigned").textContent).toContain("10,000 원")
    // 예정(PLANNED) 지출은 제외하고 합계는 45,000원 = 30,000 + 5,000 + 10,000
    expect(within(card).getByText("픽업 과금 합계 45,000 원")).toBeTruthy()
    expect(scheduleBuilder.eq).toHaveBeenCalledWith("schedule_type", "PICKUP")
    expect(scheduleBuilder.in).toHaveBeenCalledWith("game_id", ["game-1"])
  })

  it("orders the 픽업별 과금 분석 game select by the user's subscribed game order, not by spend", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const expenses = [
      gameExpense("a", 90000, null),
      gameExpense("b", 1000, null, { game_id: "game-2", games: { name: "스타레일", default_icon_url: null } }),
    ]
    const userGames = [
      { game_id: "game-2", monthly_budget: null, sort_order: 1, games: { name: "스타레일" } },
      { game_id: "game-1", monthly_budget: null, sort_order: 2, games: { name: "원신" } },
    ]
    from.mockImplementation((table: string) => {
      if (table === "expenses") return createExpenseQueryBuilder(expenses)
      if (table === "user_games") return createExpenseQueryBuilder(userGames)
      return createExpenseQueryBuilder([])
    })
    render(<ExpensesPage />)

    const select = await screen.findByRole("combobox", { name: "픽업별 과금 분석 게임 선택" })
    await waitFor(() => expect(select.textContent).toContain("스타레일"))
  })

  it("shows the linked pickup name as a badge in the expense list and treats deleted links as 일반 과금", async () => {
    setup([gameExpense("a", 30000, "pk-1"), gameExpense("b", 10000, "pk-gone")])
    render(<ExpensesPage />)

    const badges = await screen.findAllByTestId("expense-pickup-badge")
    expect(badges.length).toBeGreaterThan(0)
    badges.forEach((badge) => expect(badge.textContent).toBe("A 캐릭터 픽업"))
    const card = await screen.findByTestId("pickup-spend-card")
    expect(within(card).getByTestId("pickup-spend-unassigned").textContent).toContain("10,000 원")
  })

  it("shows an empty state when the game has no confirmed spending and survives a schedule query failure", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    from.mockImplementation((table: string) => {
      if (table === "expenses") return createExpenseQueryBuilder([gameExpense("a", 30000, "pk-1")])
      if (table === "game_schedules") {
        throw new Error("schedules unavailable")
      }
      return createExpenseQueryBuilder([])
    })
    render(<ExpensesPage />)

    const card = await screen.findByTestId("pickup-spend-card")
    // 일정 조회가 실패해도 지출 화면은 유지되고, 연결 픽업은 일반 과금으로 묶인다
    expect(await within(card).findByTestId("pickup-spend-unassigned")).toBeTruthy()
    expect(within(card).queryByTestId("pickup-spend-item")).toBeNull()
  })

  it("shows 0원 confirmed pickup spending instead of the empty state (R136-REV-001)", async () => {
    setup([gameExpense("a", 0, "pk-1"), gameExpense("b", 0, null)])
    render(<ExpensesPage />)

    const card = await screen.findByTestId("pickup-spend-card")
    const items = await within(card).findAllByTestId("pickup-spend-item")
    expect(items[0].textContent).toContain("A 캐릭터 픽업")
    expect(items[0].textContent).toContain("0 원")
    expect(items[0].textContent).toContain("1건")
    expect(within(card).getByTestId("pickup-spend-unassigned").textContent).toContain("1건")
    expect(within(card).queryByText("확정된 게임 과금 데이터가 없습니다.")).toBeNull()
  })

  it("shows the empty state when no game spending is confirmed", async () => {
    setup([gameExpense("a", 30000, null, { status: "PLANNED" })])
    render(<ExpensesPage />)

    const card = await screen.findByTestId("pickup-spend-card")
    expect(within(card).getByText("확정된 게임 과금 데이터가 없습니다.")).toBeTruthy()
  })
})

describe("ExpensesPage 수익 내역 (R93)", () => {
  const incomeRow = (n: number) => ({
    id: `inc-${n}`,
    category: n % 2 ? "급여" : "용돈",
    title: `수익 ${n}`,
    amount: 1000 * n,
    income_date: `2026-10-${String(30 - n).padStart(2, "0")}`,
    memo: null,
    created_at: `2026-10-${String(30 - n).padStart(2, "0")}T00:00:00Z`,
  })

  function setup(incomes: unknown[] | { error: { code?: string; message: string } }) {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const incomesBuilder = createExpenseQueryBuilder([])
    const result = Array.isArray(incomes) ? { data: incomes, error: null } : { data: null, error: incomes.error }
    // The second order() call (created_at) ends the chain, so resolve the whole builder with the result.
    const resolved = Promise.resolve(result)
    incomesBuilder.then = resolved.then.bind(resolved) as typeof incomesBuilder.then
    incomesBuilder.catch = resolved.catch.bind(resolved) as typeof incomesBuilder.catch
    from.mockImplementation((table: string) => (table === "incomes" ? incomesBuilder : createExpenseQueryBuilder([])))
    rpc.mockReset()
    rpc.mockResolvedValue({ data: null, error: null })
    return incomesBuilder
  }

  const openIncomes = async () => {
    render(<ExpensesPage />)
    const toggle = await screen.findByRole("button", { name: "수익 내역" })
    fireEvent.click(toggle)
    return toggle
  }

  it("기본은 지출 내역이고 수익 내역 버튼으로 전환하며 aria-pressed가 따라간다", async () => {
    setup([incomeRow(1)])
    render(<ExpensesPage />)

    const expensesToggle = await screen.findByRole("button", { name: "지출 내역" })
    const incomesToggle = screen.getByRole("button", { name: "수익 내역" })
    expect(expensesToggle.getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: /과거 기록/ })).toBeTruthy()

    fireEvent.click(incomesToggle)
    expect(incomesToggle.getAttribute("aria-pressed")).toBe("true")
    expect(expensesToggle.getAttribute("aria-pressed")).toBe("false")
    expect(screen.queryByRole("button", { name: /과거 기록/ })).toBeNull()
    expect(screen.queryByText("취소 내역 숨기기")).toBeNull()

    fireEvent.click(expensesToggle)
    expect(screen.getByRole("button", { name: /과거 기록/ })).toBeTruthy()
  })

  it("로그인 사용자의 수익을 입금일·생성일 내림차순으로 조회하고 건수·합계·행을 보여준다", async () => {
    const builder = setup([incomeRow(1), incomeRow(2)])
    await openIncomes()

    expect(await screen.findByTestId("income-summary")).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId("income-summary").textContent).toBe("등록된 수익 2건 · 총 수익 +3,000 원"))
    expect(from).toHaveBeenCalledWith("incomes")
    expect(builder.select).toHaveBeenCalledWith("id, category, title, amount, income_date, memo, created_at")
    expect(builder.eq).toHaveBeenCalledWith("user_id", "user-123")
    expect(builder.order).toHaveBeenNthCalledWith(1, "income_date", { ascending: false })
    expect(builder.order).toHaveBeenNthCalledWith(2, "created_at", { ascending: false })

    const rows = screen.getAllByTestId("income-row")
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText("수익 1")).toBeTruthy()
    expect(within(rows[0]).getByText("+1,000 원")).toBeTruthy()
    expect(within(rows[0]).getByText("급여")).toBeTruthy()
    expect(within(rows[0]).getByText("2026-10-29")).toBeTruthy()
    expect(screen.getAllByTestId("income-card")).toHaveLength(2)
  })

  it("수익이 없으면 안내 EmptyState를 보여준다", async () => {
    setup([])
    await openIncomes()
    expect(await screen.findByText("등록된 수익 내역이 없습니다.")).toBeTruthy()
    expect(screen.getByText("우측 상단 '+ 수익 추가' 버튼으로 새 수익을 등록해 보세요.")).toBeTruthy()
  })

  it.each(["42P01", "PGRST205"])("incomes 테이블이 없는 DB(%s)에서는 오류 없이 빈 상태로 폴백한다", async (code) => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    setup({ error: { code, message: "missing" } })
    await openIncomes()
    expect(await screen.findByText("등록된 수익 내역이 없습니다.")).toBeTruthy()
    expect(spy).not.toHaveBeenCalledWith("수익 내역을 불러오지 못했습니다:", expect.anything())
    spy.mockRestore()
  })

  it("10건을 넘으면 10건 단위로 페이지를 나눈다", async () => {
    setup(Array.from({ length: 12 }, (_, i) => incomeRow(i + 1)))
    await openIncomes()

    await waitFor(() => expect(screen.getAllByTestId("income-row")).toHaveLength(10))
    expect(screen.getByTestId("income-pagination-info").textContent).toContain("총 12건 중 1 - 10건 표시")
    fireEvent.click(screen.getByRole("button", { name: "수익 다음 페이지" }))
    expect(screen.getAllByTestId("income-row")).toHaveLength(2)
    expect(screen.getByTestId("income-pagination-info").textContent).toContain("11 - 12건 표시")
  })

  it("삭제는 확인 다이얼로그를 거쳐 delete_income RPC를 호출하고 목록을 다시 불러온다", async () => {
    const builder = setup([incomeRow(1), incomeRow(2)])
    await openIncomes()
    const row = (await screen.findAllByTestId("income-row"))[0]
    const loadsBefore = builder.select.mock.calls.length

    fireEvent.click(within(row).getByRole("button", { name: "수익 1 삭제" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText("'수익 1' 수익 내역을 삭제하시겠습니까? 삭제 시 총 자산에서 1,000원이 차감됩니다.")).toBeTruthy()
    expect(rpc).not.toHaveBeenCalledWith("delete_income", expect.anything())

    fireEvent.click(within(dialog).getByRole("button", { name: "삭제" }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("delete_income", { p_income_id: "inc-1" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(builder.select.mock.calls.length).toBeGreaterThan(loadsBefore)
  })

  it("삭제 확인에서 취소하면 RPC를 호출하지 않는다", async () => {
    setup([incomeRow(1)])
    await openIncomes()
    fireEvent.click(within((await screen.findAllByTestId("income-row"))[0]).getByRole("button", { name: "수익 1 삭제" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "취소" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(rpc).not.toHaveBeenCalledWith("delete_income", expect.anything())
  })

  it("삭제 RPC가 실패하면 오류를 보여주고 다이얼로그를 유지한다", async () => {
    setup([incomeRow(1)])
    await openIncomes()
    rpc.mockResolvedValue({ data: null, error: { message: "denied" } })
    fireEvent.click(within((await screen.findAllByTestId("income-row"))[0]).getByRole("button", { name: "수익 1 삭제" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "삭제" }))

    expect((await within(screen.getByRole("dialog")).findByRole("alert")).textContent).toContain("삭제하지 못했습니다: denied")
    expect(screen.getAllByTestId("income-row")).toHaveLength(1)
  })

  it("오프라인에서는 삭제 RPC를 호출하지 않고 오프라인 안내를 보여준다", async () => {
    setup([incomeRow(1)])
    await openIncomes()
    fireEvent.click(within((await screen.findAllByTestId("income-row"))[0]).getByRole("button", { name: "수익 1 삭제" }))
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    try {
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "삭제" }))
      expect((await within(screen.getByRole("dialog")).findByRole("alert")).textContent).toContain("오프라인")
      expect(rpc).not.toHaveBeenCalledWith("delete_income", expect.anything())
    } finally {
      Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
    }
  })
})

describe("ExpensesPage R107-A", () => {
  it("ensure_subscription_expenses RPC가 없어도(PGRST202) 지출 페이지가 정상 로드된다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    rpc.mockReset()
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "missing rpc" } })
    from.mockImplementation((table: string) => {
      if (table === "expenses") {
        return createExpenseQueryBuilder([
          {
            id: "exp-1",
            title: "점심 식사",
            category: "식비",
            status: "CONFIRMED",
            target_date: "2026-10-15",
            end_date: null,
            game_id: null,
            original_price: 15000,
            discount_amount: 0,
            point_discount_amount: 0,
            used_points: 0,
            earned_points: 0,
            final_amount: 15000,
            payment_method: "WALLET",
            games: null,
          },
        ])
      }
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    expect(await screen.findByRole("heading", { name: "소비" })).toBeTruthy()
    expect((await screen.findAllByText("점심 식사")).length).toBeGreaterThan(0)
    expect(rpc).toHaveBeenCalledWith("ensure_subscription_expenses")
  })
})

describe("ExpensesPage R101", () => {
  it("당월·익월 2개월 예산 비교 카드를 렌더링하고 기본 예산 폴백·초과 상태를 표시한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-1" } })
    from.mockImplementation((table: string) => {
      if (table === "expenses") {
        return createExpenseQueryBuilder([
          {
            id: "exp-oct",
            title: "10월 확정",
            category: "게임",
            status: "CONFIRMED",
            target_date: "2026-10-15",
            end_date: null,
            game_id: null,
            template_id: null,
            original_price: 20000,
            final_amount: 20000,
            payment_method: "WALLET",
            games: null,
          },
          {
            id: "exp-nov",
            title: "11월 픽업 예정",
            category: "게임",
            status: "PLANNED",
            target_date: "2026-11-10",
            end_date: "2026-11-10",
            game_id: null,
            template_id: null,
            original_price: 90000,
            final_amount: 90000,
            payment_method: "WALLET",
            games: null,
          },
        ])
      }
      if (table === "subscription_templates") {
        return createExpenseQueryBuilder([
          {
            id: "tpl-1",
            title: "공월 축복",
            category: "게임",
            cycle_type: "MONTHLY_DAY",
            billing_day: 5,
            default_price: 5900,
            payment_method: "WALLET",
            is_active: true,
            game_id: null,
            games: null,
          },
        ])
      }
      if (table === "user_finances") {
        return createExpenseQueryBuilder([{ default_budget: 80000 }])
      }
      if (table === "monthly_budgets") {
        return createExpenseQueryBuilder([{ year: 2026, month: 10, budget_amount: 100000 }])
      }
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const card = await screen.findByTestId("two-month-budget-card")
    expect(within(card).getByText("2026년 10월")).toBeTruthy()
    expect(within(card).getByText("2026년 11월")).toBeTruthy()
    await waitFor(() => {
      expect(within(card).getByText("100,000원")).toBeTruthy()
      expect(within(card).getByText("80,000원")).toBeTruthy()
      expect(within(card).getByText("95,900원")).toBeTruthy()
      expect(within(card).getByText("예산 초과")).toBeTruthy()
    })
  })

  it("R101-REV-001: 당월 취소된 월간 구독 회차는 당월 고정 구독 예정에서 제외하고 익월은 유지한다", async () => {
    useAuth.mockReturnValue({ user: { id: "user-1" } })
    from.mockImplementation((table: string) => {
      if (table === "expenses") {
        return createExpenseQueryBuilder([
          {
            id: "exp-oct-confirmed",
            title: "10월 확정",
            category: "게임",
            status: "CONFIRMED",
            target_date: "2026-10-15",
            end_date: null,
            game_id: null,
            template_id: null,
            billing_cycle: null,
            original_price: 20000,
            final_amount: 20000,
            payment_method: "WALLET",
            games: null,
          },
          {
            id: "exp-oct-cancelled-sub",
            title: "공월 축복",
            category: "게임",
            status: "CANCELLED",
            cancellation_kind: "PLANNED_CANCEL",
            target_date: "2026-10-05",
            end_date: null,
            game_id: null,
            template_id: "tpl-1",
            billing_cycle: "2026-10",
            original_price: 5900,
            final_amount: 5900,
            payment_method: "WALLET",
            games: null,
          },
          {
            id: "exp-nov",
            title: "11월 픽업 예정",
            category: "게임",
            status: "PLANNED",
            target_date: "2026-11-10",
            end_date: "2026-11-10",
            game_id: null,
            template_id: null,
            billing_cycle: null,
            original_price: 90000,
            final_amount: 90000,
            payment_method: "WALLET",
            games: null,
          },
        ])
      }
      if (table === "subscription_templates") {
        return createExpenseQueryBuilder([
          {
            id: "tpl-1",
            title: "공월 축복",
            category: "게임",
            cycle_type: "MONTHLY_DAY",
            billing_day: 5,
            default_price: 5900,
            payment_method: "WALLET",
            is_active: true,
            game_id: null,
            games: null,
          },
        ])
      }
      if (table === "user_finances") {
        return createExpenseQueryBuilder([{ default_budget: 80000 }])
      }
      if (table === "monthly_budgets") {
        return createExpenseQueryBuilder([{ year: 2026, month: 10, budget_amount: 100000 }])
      }
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const card = await screen.findByTestId("two-month-budget-card")
    await waitFor(() => {
      // 10월은 CANCELLED 구독 회차(billing_cycle: 2026-10)로 인해 고정 구독 예정이 0원 → 총 예상 20,000원, 잔여 80,000원
      expect(within(card).getAllByText("20,000원").length).toBeGreaterThanOrEqual(2)
      // 11월은 활성 구독료 5,900원이 정상 합산되어 총 예상 95,900원
      expect(within(card).getByText("95,900원")).toBeTruthy()
    })
  })

  it("자동 확정 지출에 배지를 표시하고 auto_confirmed_at 컬럼 미적용 환경에서도 정상 로드된다 (R107-C)", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const confirmedRow = {
      id: "exp-auto-1",
      title: "스토어 자동 결제",
      category: "게임",
      status: "CONFIRMED",
      target_date: "2026-10-10",
      end_date: null,
      game_id: null,
      template_id: "tpl-1",
      original_price: 5900,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 5,
      final_amount: 5900,
      payment_method: "GOOGLE_PLAY",
      games: null,
    }

    from.mockImplementation((table: string) => {
      if (table === "expenses") {
        const q = createExpenseQueryBuilder([confirmedRow])
        return {
          ...q,
          select: vi.fn((cols: string) => {
            if (cols.includes("auto_confirmed_at")) {
              return {
                in: vi.fn().mockResolvedValue({
                  data: [{ id: "exp-auto-1", auto_confirmed_at: "2026-10-10T00:00:00Z" }],
                  error: null,
                }),
              }
            }
            return q
          }),
        }
      }
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)
    expect((await screen.findAllByText("자동 확정")).length).toBeGreaterThanOrEqual(1)
  })

  it("restore_cancelled_expense 23505 오류 시 안내 문구를 표시하고 목록 상태를 유지한다 (R107-C)", async () => {
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
    const cancelledRow = {
      id: "exp-cancelled-1",
      title: "중복 충돌 회차",
      category: "게임",
      status: "CANCELLED",
      cancellation_kind: "CANCELLED",
      target_date: "2026-10-12",
      end_date: null,
      game_id: null,
      template_id: "tpl-interval",
      original_price: 5900,
      discount_amount: 0,
      point_discount_amount: 0,
      used_points: 0,
      earned_points: 0,
      final_amount: 5900,
      payment_method: "WALLET",
      games: null,
    }
    from.mockImplementation((table: string) => {
      if (table === "expenses") return createExpenseQueryBuilder([cancelledRow])
      return createExpenseQueryBuilder([])
    })
    rpc.mockImplementation(async (fn: string) => {
      if (fn === "restore_cancelled_expense") {
        return { error: { code: "23505", message: "duplicate key value violates unique constraint" } }
      }
      return { data: 0, error: null }
    })

    render(<ExpensesPage />)
    fireEvent.click(await screen.findByLabelText("취소 내역 숨기기"))
    const restoreBtn = (await screen.findAllByRole("button", { name: "되돌리기" }))[0]
    fireEvent.click(restoreBtn)

    expect((await screen.findByRole("alert")).textContent).toContain("이미 진행 중인 예정 회차가 있어")
    expect(screen.getAllByRole("button", { name: "되돌리기" }).length).toBeGreaterThanOrEqual(1)
  })
})

describe("ExpensesPage 게임별 예산 (R114)", () => {
  const base = {
    pickup_schedule_id: null,
    discount_amount: 0,
    point_discount_amount: 0,
    used_points: 0,
    earned_points: 0,
    payment_method: "GOOGLE_PLAY",
  }
  const rows = [
    { ...base, id: "a1", title: "월정액", category: "게임", status: "CONFIRMED", target_date: "2026-10-03", start_date: null, end_date: null, game_id: "game-1", original_price: 6000, final_amount: 6000, games: { name: "원신", default_icon_url: null } },
    { ...base, id: "a2", title: "연차", category: "게임", status: "CONFIRMED", target_date: "2026-10-05", start_date: null, end_date: null, game_id: "game-1", original_price: 33000, final_amount: 33000, games: { name: "원신", default_icon_url: null } },
    { ...base, id: "b1", title: "패키지", category: "게임", status: "CONFIRMED", target_date: "2026-10-07", start_date: null, end_date: null, game_id: "game-2", original_price: 10000, final_amount: 10000, games: { name: "명일방주", default_icon_url: null } },
    { ...base, id: "b2", title: "예정", category: "게임", status: "PLANNED", target_date: "2026-10-20", start_date: null, end_date: null, game_id: "game-2", original_price: 99000, final_amount: 99000, games: { name: "명일방주", default_icon_url: null } },
    { ...base, id: "b3", title: "9월 패키지", category: "게임", status: "CONFIRMED", target_date: "2026-09-10", start_date: null, end_date: null, game_id: "game-2", original_price: 20000, final_amount: 20000, games: { name: "명일방주", default_icon_url: null } },
  ]
  const budgetRows = [
    { game_id: "game-1", monthly_budget: 40000, games: { name: "원신" } },
    { game_id: "game-2", monthly_budget: 100000, games: { name: "명일방주" } },
    { game_id: "game-3", monthly_budget: null, games: { name: "예산 없음" } },
  ]

  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({ data: 0, error: null })
    useAuth.mockReturnValue({ user: { id: "user-123" }, isLoading: false })
  })

  function mockTables(userGames: { data: unknown; error: unknown }) {
    const expenseBuilder = createExpenseQueryBuilder(rows)
    const subscriptionBuilder = createExpenseQueryBuilder([])
    const userGamesBuilder = createExpenseQueryBuilder([])
    const promise = Promise.resolve(userGames)
    Object.assign(userGamesBuilder, { then: promise.then.bind(promise), catch: promise.catch.bind(promise) })
    from.mockImplementation((table: string) => {
      if (table === "subscription_templates") return subscriptionBuilder
      if (table === "user_games") return userGamesBuilder
      return expenseBuilder
    })
  }

  it("114-5: 이번 달 게임별 예산이 calculateGameBudgetUsage 결과와 같고 기존 게임별 과금 분석 합계는 그대로다", async () => {
    mockTables({ data: budgetRows, error: null })
    render(<ExpensesPage />)

    const list = await screen.findByTestId("game-budget-list")
    const expected = calculateGameBudgetUsage(
      rows as never,
      { year: 2026, month: 10 },
      [
        { game_id: "game-1", monthly_budget: 40000 },
        { game_id: "game-2", monthly_budget: 100000 },
      ],
    )
    expect(expected.map((item) => [item.game_id, item.used])).toEqual([
      ["game-1", 39000],
      ["game-2", 109000],
    ])
    expect(within(list).getByTestId("game-budget-game-1").textContent).toContain("39,000 / 40,000 원 (98%)")
    expect(within(list).getByTestId("game-budget-game-2").textContent).toContain("109,000 / 100,000 원 (109%)")
    expect(within(list).queryByText("예산 없음")).toBeNull()
    expect(within(list).getByText(/예정 포함/)).toBeTruthy()
    // Existing analysis (confirmed + '게임' only) is unchanged: 6000 + 33000 + 10000.
    expect(screen.getByText("총 49,000 원")).toBeTruthy()
    // October confirmed game total 49000 vs September 20000.
    expect(screen.getByTestId("game-spend-month-over-month").textContent).toBe("게임 확정 결제 전월 대비 +29,000원 (+145%)")
  })

  it("R114-REV-001: 지출이 1,000행을 넘으면 range로 끝까지 읽어 예산 사용액에 2페이지 행도 합산한다", async () => {
    const filler = Array.from({ length: 1000 }, (_, i) => ({
      ...base,
      id: `f${String(i).padStart(4, "0")}`,
      title: `식비 ${i}`,
      category: "식비",
      status: "CONFIRMED",
      target_date: "2026-10-10",
      start_date: null,
      end_date: null,
      game_id: null,
      original_price: 100,
      final_amount: 100,
      payment_method: "WALLET",
      games: null,
    }))
    const allRows = [...filler, ...rows]
    const expenseBuilder = createExpenseQueryBuilder([])
    expenseBuilder.range.mockImplementation((from: number, to: number) => Promise.resolve({ data: allRows.slice(from, to + 1), error: null }))
    const userGamesBuilder = createExpenseQueryBuilder([])
    const promise = Promise.resolve({ data: budgetRows, error: null })
    Object.assign(userGamesBuilder, { then: promise.then.bind(promise), catch: promise.catch.bind(promise) })
    from.mockImplementation((table: string) => {
      if (table === "user_games") return userGamesBuilder
      if (table === "expenses") return expenseBuilder
      return createExpenseQueryBuilder([])
    })

    render(<ExpensesPage />)

    const list = await screen.findByTestId("game-budget-list")
    // Every game row sits on the second page (offset 1000); a single 1,000-row read would show 0 used.
    expect(within(list).getByTestId("game-budget-game-1").textContent).toContain("39,000 / 40,000 원 (98%)")
    expect(within(list).getByTestId("game-budget-game-2").textContent).toContain("109,000 / 100,000 원 (109%)")
    expect(expenseBuilder.range).toHaveBeenCalledWith(0, 999)
    expect(expenseBuilder.range).toHaveBeenCalledWith(1000, 1999)
    expect(expenseBuilder.order).toHaveBeenCalledWith("id", { ascending: false })
  })

  it("114-6: monthly_budget 열이 없으면(42703) 예산 목록만 숨기고 페이지는 그대로 표시한다", async () => {
    mockTables({ data: null, error: { code: "42703", message: "column user_games.monthly_budget does not exist" } })
    render(<ExpensesPage />)

    expect(await screen.findByText("총 49,000 원")).toBeTruthy()
    await waitFor(() => expect(from).toHaveBeenCalledWith("user_games"))
    expect(screen.queryByTestId("game-budget-list")).toBeNull()
  })
})
