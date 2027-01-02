import "@testing-library/jest-dom/vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { from, rpc, useAuth, trackTab, downloadUserIcon, state } = vi.hoisted(() => ({
  downloadUserIcon: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  trackTab: vi.fn(),
  state: {
    tables: {} as Record<string, unknown[]>,
    failing: new Set<string>(),
    queries: [] as Array<{ table: string; filters: unknown[][] }>,
    slowCharacters: null as Promise<unknown> | null,
    broken: false,
    graduated: false,
  },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: () => "2027-01-02" }))
vi.mock("@/lib/usage-tracker", () => ({ trackTab }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/error-reporter", () => ({ reportClientError: vi.fn() }))
// R149 D9: pinned as not graduated so a release does not change the beta-vs-production assertions.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => state.graduated }))
vi.mock("@/lib/pickup-forecast", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pickup-forecast")>()
  return {
    ...actual,
    buildPickupSpendReview: (params: Parameters<typeof actual.buildPickupSpendReview>[0]) => {
      if (state.broken) throw new Error("boom")
      return actual.buildPickupSpendReview(params)
    },
  }
})

import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"
import ExpensesPage from "./page"

function createQuery(table: string) {
  const filters: unknown[][] = []
  const query: Record<string, unknown> = {}
  const chain = (name: string) => (...args: unknown[]) => {
    filters.push([name, ...args])
    return query
  }
  for (const name of ["select", "eq", "in", "gte", "order", "range", "update", "insert", "single"]) query[name] = chain(name)
  query.then = (resolve: (value: unknown) => unknown, reject: (cause: unknown) => unknown) => {
    state.queries.push({ table, filters })
    const isWishlist = filters.some((args) => args[0] === "eq" && args[1] === "user_favorite_schedules.user_id")
    const isInsert = filters.some((args) => args[0] === "insert")
    const key = isWishlist ? "wishlist" : table
    if (isInsert) return Promise.resolve({ data: { id: "e2" }, error: null }).then(resolve, reject)
    const result = state.failing.has(key)
      ? { data: null, error: { code: "500" } }
      : { data: state.tables[key] ?? [], error: null }
    // Only the first game's characters are held back; the real query filters by game.
    const characterGame = table === "game_characters" && filters.find((args) => args[0] === "eq")?.[2]
    if (characterGame) {
      const rows = (result.data as Array<{ game_id?: string }> | null)?.filter((row) => (row.game_id ?? "g1") === characterGame) ?? null
      const wait = characterGame === "g1" && state.slowCharacters ? state.slowCharacters : Promise.resolve()
      return wait.then(() => ({ ...result, data: rows })).then(resolve, reject)
    }
    return Promise.resolve(result).then(resolve, reject)
  }
  return query
}

const wishlist = [
  { id: "p1", game_id: "g1", title: "진행 픽업", start_date: "2026-12-25", end_date: "2027-01-20", games: { name: "원신" } },
  { id: "p2", game_id: "g1", title: "다음 픽업", start_date: "2027-01-21", end_date: "2027-02-10", games: { name: "원신" } },
]
const schedules = [
  { id: "p1", game_id: "g1", title: "진행 픽업", schedule_type: "PICKUP", start_date: "2026-12-25", end_date: "2027-01-20", is_official: true, pickup_character_ids: ["c1"] },
  { id: "p0", game_id: "g1", title: "지난 픽업 A", schedule_type: "PICKUP", start_date: "2026-11-20", end_date: "2026-12-10", is_official: true },
]

const expense = (id: string, overrides: Record<string, unknown>) => ({
  id,
  title: id,
  final_amount: 30_000,
  original_price: 30_000,
  status: "CONFIRMED",
  target_date: "2027-01-01",
  start_date: "2027-01-01",
  end_date: "2027-01-01",
  game_id: "g1",
  pickup_schedule_id: null,
  template_id: null,
  category: "게임",
  payment_method: "WALLET",
  memo: "메모",
  games: { name: "원신" },
  ...overrides,
})
const expenses = [
  expense("돌파", { pickup_schedule_id: "p1" }),
  expense("예정", { pickup_schedule_id: "p1", status: "PLANNED", final_amount: 50_000, end_date: "2027-01-20" }),
  expense("지난 결제", { pickup_schedule_id: "p0", final_amount: 72_000, target_date: "2026-11-25" }),
  expense("월간 패키지", { final_amount: 12_000 }),
]

const signIn = (role: string) =>
  useAuth.mockReturnValue({ user: { id: "u1" }, role, isLoading: false, isProfileLoading: false })

async function openTab() {
  const tab = await screen.findByRole("tab", { name: "픽업 지출" })
  fireEvent.click(tab)
}
async function openGame(name = "원신") {
  await openTab()
  fireEvent.click(await screen.findByRole("button", { name }))
}
const findBars = async () => within(await screen.findByRole("list", { name: "캐릭터별 지출" })).getAllByRole("listitem")

describe("소비 화면 픽업 지출 탭 (R184·R186)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    trackTab.mockReset()
    downloadUserIcon.mockReset().mockResolvedValue(null)
    from.mockImplementation(createQuery)
    rpc.mockResolvedValue({ data: 0, error: null })
    state.failing.clear()
    state.queries = []
    state.broken = false
    state.graduated = false
    state.slowCharacters = null
    state.tables = {
      expenses,
      game_schedules: schedules,
      game_characters: [{ id: "c1", name: "푸리나", default_icon_url: null }],
      user_finances: [{ default_budget: 100_000 }],
      wishlist,
    }
  })

  afterEach(() => vi.unstubAllEnvs())

  it("R149 ①: 운영 빌드 일반 이용자는 베타 설정이 저장돼 있어도 탭이 없고 관심 픽업을 조회하지 않음", async () => {
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    signIn("user")
    render(<ExpensesPage />)
    expect(await screen.findByRole("tab", { name: "정기 구독" })).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "픽업 지출" })).toBeNull()
    expect(state.queries.some((query) => JSON.stringify(query.filters).includes("user_favorite_schedules"))).toBe(false)
    expect(screen.getByText("픽업별 과금 분석")).toBeInTheDocument()
  })

  it("R186-16: 졸업하면 일반 이용자에게 탭이 보이고 첫 탭의 「픽업별 과금 분석」은 사라짐", async () => {
    state.graduated = true
    signIn("user")
    render(<ExpensesPage />)
    expect(await screen.findByRole("tab", { name: "픽업 지출" })).toBeInTheDocument()
    expect(screen.getByText("게임별 과금 분석")).toBeInTheDocument()
    expect(screen.queryByText("픽업별 과금 분석")).toBeNull()
  })

  it("R149 ②: 운영 빌드 관리자도 미리보기를 끄면 탭이 없음", async () => {
    signIn("admin")
    render(<ExpensesPage />)
    expect(await screen.findByRole("tab", { name: "정기 구독" })).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "픽업 지출" })).toBeNull()
  })

  describe("베타 빌드", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
      signIn("admin")
    })

    it("게임을 고르기 전에는 게임 버튼만 보이고, 고른 게임은 탭을 떠나면 잊음", async () => {
      render(<ExpensesPage />)
      await openTab()
      expect(await screen.findByText("어떤 게임을 볼까요?")).toBeInTheDocument()
      expect(within(screen.getByRole("list", { name: "게임" })).getAllByRole("button")).toHaveLength(1)
      expect(screen.queryByText("캐릭터별 지출 합계")).toBeNull()
      expect(screen.queryByText("지금 픽업")).toBeNull()

      fireEvent.click(screen.getByRole("button", { name: "원신" }))
      expect(await screen.findByText("캐릭터별 지출 합계")).toBeInTheDocument()
      expect(screen.queryByText("어떤 게임을 볼까요?")).toBeNull()
      fireEvent.click(screen.getByRole("tab", { name: "정기 구독" }))
      await openTab()
      expect(await screen.findByText("어떤 게임을 볼까요?")).toBeInTheDocument()
    })

    it("최근 3개월이 기본이고 픽업 캐릭터별 금액을 최근 픽업부터, 아래에 지금 픽업을 보여 줌", async () => {
      render(<ExpensesPage />)
      await openGame()

      const bars = await findBars()
      expect(bars.map((bar) => bar.textContent)).toEqual(["푸리나12/25 시작 · 1건30,000원", "지난 픽업 A11/20 시작 · 1건72,000원"])
      expect(screen.getByRole("button", { name: "최근 3개월" })).toHaveAttribute("aria-pressed", "true")
      expect(screen.getByText("102,000원")).toBeInTheDocument()
      expect(screen.getByRole("region", { name: "캐릭터별 지출" }).textContent).toContain("2026.10.02부터2건")
      expect(state.queries.find((query) => query.table === "game_characters")?.filters).toContainEqual(["eq", "game_id", "g1"])

      const [current, next] = within(screen.getByRole("list", { name: "지금 픽업" })).getAllByRole("listitem")
      expect(within(current).getByText("30,000원")).toBeInTheDocument()
      expect(within(current).getByText("1건")).toBeInTheDocument()
      expect(within(current).getByText("예정 50,000원")).toBeInTheDocument()
      expect(within(next).getByText("아직 쓴 기록 없음")).toBeInTheDocument()
      expect(next.textContent).toContain("시작 전")
      expect(within(next).queryByRole("button")).toBeNull()

      const wishlistQuery = state.queries.find((item) => JSON.stringify(item.filters).includes("user_favorite_schedules.user_id"))
      expect(wishlistQuery?.filters).toEqual(expect.arrayContaining([
        ["eq", "user_favorite_schedules.user_id", "u1"],
        ["eq", "schedule_type", "PICKUP"],
        ["eq", "is_official", true],
        ["gte", "end_date", "2027-01-02"],
      ]))
      // 서버 허용 목록에 없는 탭 키는 보내지 않음.
      expect(trackTab.mock.calls).toEqual([["tab:expenses.expenses"]])
    })

    it("R186-15·16: 일반 과금을 합계와 따로 보여 주고, 첫 탭의 「픽업별 과금 분석」은 숨김", async () => {
      state.tables.expenses = [...expenses, expense("옛 패키지", { final_amount: 5_000, target_date: "2026-05-01" })]
      render(<ExpensesPage />)
      expect(await screen.findByText("게임별 과금 분석")).toBeInTheDocument()
      expect(screen.queryByText("픽업별 과금 분석")).toBeNull()

      await openGame()
      await findBars()
      const region = screen.getByRole("region", { name: "캐릭터별 지출" })
      expect(region.textContent).toContain("일반 과금 (픽업 미지정) · 1건12,000원")
      expect(within(region).getByText("102,000원")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("button", { name: "1년" }))
      expect(region.textContent).toContain("일반 과금 (픽업 미지정) · 2건17,000원")
    })

    it("R186-15: 픽업에 연결한 지출이 없어도 일반 과금은 보이고, 일반 과금이 없으면 줄이 없음", async () => {
      state.tables.expenses = [expenses[3]]
      const { unmount } = render(<ExpensesPage />)
      await openGame()
      expect(await screen.findByText("최근 3개월에 픽업에 연결한 지출이 없습니다.")).toBeInTheDocument()
      expect(screen.getByText("일반 과금 (픽업 미지정) · 1건")).toBeInTheDocument()
      unmount()

      state.tables.expenses = [expenses[0]]
      render(<ExpensesPage />)
      await openGame()
      await findBars()
      expect(screen.queryByText(/일반 과금/)).toBeNull()
    })

    it("금액순은 1년 안의 상위 5명만 보이고 나머지는 금액과 함께 「더보기」로 접음", async () => {
      const ids = [1, 2, 3, 4, 5, 6, 7]
      state.tables.game_schedules = ids.map((n) => ({
        id: `m${n}`, game_id: "g1", title: `${n}월 픽업`, start_date: `2026-0${n}-10`, end_date: `2026-0${n}-25`, is_official: true,
      }))
      state.tables.expenses = ids.map((n) => expense(`x${n}`, { pickup_schedule_id: `m${n}`, final_amount: n * 1_000, target_date: `2026-0${n}-11` }))
      render(<ExpensesPage />)
      await openGame()
      expect(await screen.findByText("최근 3개월에 픽업에 연결한 지출이 없습니다.")).toBeInTheDocument()

      fireEvent.click(screen.getByRole("button", { name: "1년" }))
      expect(await findBars()).toHaveLength(7)
      expect(screen.queryByRole("button", { name: /더보기/ })).toBeNull()

      fireEvent.click(screen.getByRole("button", { name: "금액순" }))
      expect((await findBars()).map((bar) => bar.textContent)).toEqual([7, 6, 5, 4, 3].map((n) => `${n}월 픽업1건${n},000원`))
      expect(screen.getByText("28,000원")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("button", { name: "더보기 · 나머지 2명 3,000원" }))
      expect(await findBars()).toHaveLength(7)
      expect(screen.getByText("28,000원")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("button", { name: "접기" }))
      expect(await findBars()).toHaveLength(5)
    })

    it("게임을 바꾸면 늦게 온 앞 게임의 캐릭터를 버리고, 보기는 유지하며 「더보기」는 다시 접음", async () => {
      const ids = [1, 2, 3, 4, 5, 6]
      let release = () => {}
      state.slowCharacters = new Promise<void>((resolve) => { release = resolve })
      state.tables.game_characters = [
        { id: "c1", name: "푸리나", default_icon_url: null, game_id: "g1" },
        ...ids.map((n) => ({ id: `s${n}`, name: `동료${n}`, default_icon_url: null, game_id: "g2" })),
      ]
      const starRail = (id: string, start: string, characterIds: string[]) => ({
        id, game_id: "g2", title: id, start_date: start, end_date: start, is_official: true, pickup_character_ids: characterIds,
      })
      state.tables.game_schedules = [
        ...schedules,
        ...ids.map((n) => starRail(`s${n}`, `2026-0${n}-10`, [`s${n}`])),
        starRail("s6b", "2026-07-10", ["s6"]),
        starRail("group", "2026-08-10", ["s1", "s2", "s3", "s4"]),
      ]
      const paid = (id: string, amount: number) =>
        expense(`x${id}`, { game_id: "g2", games: { name: "스타레일" }, pickup_schedule_id: id, final_amount: amount, target_date: "2026-08-15" })
      state.tables.expenses = [
        ...expenses, ...ids.map((n) => paid(`s${n}`, n * 1_000)), paid("s6b", 1_000), paid("group", 90_000),
      ]
      render(<ExpensesPage />)
      await openGame()
      fireEvent.click(screen.getByRole("button", { name: "금액순" }))

      const selectGame = async (name: string) => {
        fireEvent.keyDown(screen.getByRole("combobox", { name: "게임 선택" }), { key: "ArrowDown" })
        fireEvent.click(await screen.findByRole("option", { name }))
      }
      await selectGame("스타레일")
      expect(screen.getByRole("button", { name: "금액순" })).toHaveAttribute("aria-pressed", "true")
      const top = ["+1동료1 · 동료2 외 2명1건90,000원", "동료62건 · 픽업 2회7,000원", "동료51건5,000원", "동료41건4,000원", "동료31건3,000원"]
      expect((await findBars()).map((bar) => bar.textContent)).toEqual(top)
      release()
      await act(async () => {})
      expect((await findBars()).map((bar) => bar.textContent)).toEqual(top)

      fireEvent.click(screen.getByRole("button", { name: "더보기 · 나머지 2명 3,000원" }))
      expect(await findBars()).toHaveLength(7)
      await selectGame("원신")
      expect((await findBars())[1].textContent).toBe("푸리나1건30,000원")
      await selectGame("스타레일")
      expect(await findBars()).toHaveLength(5)
    })

    it("관심 픽업만 있는 게임도 이용자가 올린 아이콘을 내려받음", async () => {
      state.tables.wishlist = [{ ...wishlist[0], id: "p9", game_id: "g9", games: { name: "명조" } }]
      render(<ExpensesPage />)
      await openTab()
      expect(await screen.findByRole("button", { name: "명조" })).toBeInTheDocument()
      await waitFor(() => expect(downloadUserIcon).toHaveBeenCalledWith("u1", "g9"))
    })

    it("캐릭터 조회가 실패하면 픽업 제목과 금액으로 보여 줌", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.failing.add("game_characters")
      render(<ExpensesPage />)
      await openGame()
      expect((await findBars())[0].textContent).toBe("진행 픽업12/25 시작 · 1건30,000원")
      errorSpy.mockRestore()
    })

    it("진행 중인 픽업의 「지출 추가」는 게임·픽업이 골라지고 날짜가 오늘인 빈 금액의 지출 창을 엶", async () => {
      state.tables.games = [{ id: "g1", name: "원신" }]
      state.tables.user_games = [{ game_id: "g1" }]
      render(<ExpensesPage />)
      await openGame()
      fireEvent.click(await screen.findByRole("button", { name: "진행 픽업 지출 추가" }))
      const dialog = await screen.findByRole("dialog")
      expect(await within(dialog).findByRole("button", { name: /^진행 픽업/ })).toHaveAttribute("aria-pressed", "true")
      expect(within(dialog).getByLabelText("정가 (원)")).toHaveValue(null)
      fireEvent.change(within(dialog).getByLabelText("정가 (원)"), { target: { value: "33000" } })
      fireEvent.click(within(dialog).getByRole("button", { name: "예정 지출로 등록" }))
      await waitFor(() => {
        const insert = state.queries.flatMap((query) => query.filters).find((args) => args[0] === "insert")
        expect(insert?.[1]).toMatchObject({ game_id: "g1", pickup_schedule_id: "p1", target_date: "2027-01-02" })
      })
    })

    describe("연결하지 않은 지출", () => {
      const openUnlinked = async () => {
        render(<ExpensesPage />)
        await openGame()
        const toggle = await screen.findByRole("button", { name: /픽업 기간에 연결하지 않은 지출 1건 · 12,000원/ })
        expect(toggle).toHaveAttribute("aria-expanded", "false")
        fireEvent.click(toggle)
        return screen.findByRole("button", { name: "월간 패키지 지출을 진행 픽업에 연결" })
      }
      const linkCalls = () => rpc.mock.calls.filter(([name]) => name === "update_confirmed_expense_metadata")

      it("버튼을 누르면 픽업만 바꿔 저장하고 지출을 다시 불러옴", async () => {
        const button = await openUnlinked()
        state.tables.expenses = expenses.map((row) => (row.id === "월간 패키지" ? { ...row, pickup_schedule_id: "p1" } : row))
        fireEvent.click(button)
        expect(button).toBeDisabled()
        // 진행 픽업 막대·지금 픽업 금액과 합계가 함께 바뀜.
        expect(await screen.findAllByText("42,000원")).toHaveLength(2)
        expect(screen.getByText("114,000원")).toBeInTheDocument()
        expect(screen.queryByText(/픽업 기간에 연결하지 않은 지출/)).toBeNull()
        expect(linkCalls()).toEqual([[
          "update_confirmed_expense_metadata",
          {
            p_expense_id: "월간 패키지",
            p_title: "월간 패키지",
            p_category: "게임",
            p_memo: "메모",
            p_target_date: "2027-01-01",
            p_game_id: "g1",
            p_pickup_schedule_id: "p1",
            p_update_links: true,
          },
        ]])
      })

      it("저장에 실패하면 이유를 알리고 지출과 금액을 그대로 둠", async () => {
        const button = await openUnlinked()
        rpc.mockResolvedValue({ data: null, error: { message: "boom" } })
        fireEvent.click(button)
        expect((await screen.findByRole("alert")).textContent).toContain("픽업을 연결하지 못했습니다.")
        expect(button).toBeEnabled()
        expect(screen.getByText("102,000원")).toBeInTheDocument()
      })

      it("오프라인에서는 저장하지 않음", async () => {
        const button = await openUnlinked()
        const onLine = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false)
        fireEvent.click(button)
        expect((await screen.findByRole("alert")).textContent).toContain("오프라인")
        expect(linkCalls()).toEqual([])
        onLine.mockRestore()
      })
    })

    it("보일 픽업이 없으면 관심 등록 방법을 안내함", async () => {
      state.tables = { wishlist: [], expenses: [] }
      render(<ExpensesPage />)
      await openTab()
      expect(await screen.findByText("표시할 픽업 지출이 없습니다.")).toBeInTheDocument()
    })

    it("관심 픽업 조회만 실패하면 알리고, 지출 기록이 있는 픽업은 그대로 보여 줌", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.failing.add("wishlist")
      render(<ExpensesPage />)
      await openGame()
      expect((await screen.findByRole("alert")).textContent).toContain("관심 픽업을 불러오지 못했습니다.")
      expect(screen.getByText("진행 픽업")).toBeInTheDocument()
      expect(screen.queryByText("다음 픽업")).toBeNull()

      state.failing.clear()
      fireEvent.click(screen.getByRole("button", { name: "다시 시도" }))
      expect(await screen.findByText("다음 픽업")).toBeInTheDocument()
      expect(screen.queryByRole("alert")).toBeNull()
      errorSpy.mockRestore()
    })

    it("픽업 일정을 찾지 못하면 연결된 지출 건수를 알리고 연결하지 않은 지출에 섞지 않음", async () => {
      state.failing.add("game_schedules")
      state.tables.wishlist = []
      render(<ExpensesPage />)
      await openGame()
      expect((await screen.findByRole("status")).textContent).toContain("픽업 정보를 확인하지 못한 지출 3건")
      expect(screen.queryByText(/픽업 기간에 연결하지 않은 지출/)).toBeNull()
    })

    it("지출 조회가 실패하면 0원 대신 실패를 알림", async () => {
      state.failing.add("expenses")
      render(<ExpensesPage />)
      await openTab()
      expect(await screen.findByText("지출 내역을 불러오지 못해 픽업 지출을 계산하지 못했습니다.")).toBeInTheDocument()
      expect(screen.queryByText("아직 쓴 기록 없음")).toBeNull()
    })

    it("R149 ③: 픽업 지출이 오류를 내도 소비 화면의 다른 탭은 그대로 동작함", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.broken = true
      render(<ExpensesPage />)
      await openGame()
      expect(await screen.findByText("픽업 지출을 표시하지 못했습니다.")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("tab", { name: "지출 내역 및 통계" }))
      expect(await screen.findByText("전체 지출 내역")).toBeInTheDocument()
      errorSpy.mockRestore()
    })
  })
})
