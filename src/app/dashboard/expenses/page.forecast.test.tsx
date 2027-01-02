import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { from, rpc, useAuth, trackTab, state } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  trackTab: vi.fn(),
  state: {
    tables: {} as Record<string, unknown[]>,
    failing: new Set<string>(),
    queries: [] as Array<{ table: string; filters: unknown[][] }>,
    broken: false,
  },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon: vi.fn().mockResolvedValue(null) }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: () => "2027-01-02" }))
vi.mock("@/lib/usage-tracker", () => ({ trackTab }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/error-reporter", () => ({ reportClientError: vi.fn() }))
// R149 D9: pinned as not graduated so a release does not change the beta-vs-production assertions.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/lib/pickup-forecast", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pickup-forecast")>()
  return {
    ...actual,
    buildPickupForecast: (params: Parameters<typeof actual.buildPickupForecast>[0]) => {
      if (state.broken) throw new Error("boom")
      return actual.buildPickupForecast(params)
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
    return Promise.resolve(result).then(resolve, reject)
  }
  return query
}

const wishlist = [
  { id: "p1", game_id: "g1", title: "정한 픽업", start_date: "2027-01-01", end_date: "2027-01-20", games: { name: "원신" } },
  { id: "p2", game_id: "g1", title: "미정 픽업", start_date: "2027-01-10", end_date: "2027-01-30", games: { name: "원신" } },
]

const plannedExpense = {
  id: "e1",
  title: "정한 픽업",
  final_amount: 85_000,
  original_price: 85_000,
  status: "PLANNED",
  target_date: "2027-01-01",
  start_date: "2027-01-01",
  end_date: "2027-01-20",
  game_id: "g1",
  pickup_schedule_id: "p1",
  template_id: null,
  category: "게임",
  payment_method: "WALLET",
  games: { name: "원신" },
}

const signIn = (role: string) =>
  useAuth.mockReturnValue({ user: { id: "u1" }, role, isLoading: false, isProfileLoading: false })

async function openForecast() {
  const tab = await screen.findByRole("tab", { name: "지출 전망" })
  fireEvent.click(tab)
}

describe("소비 화면 지출 전망 탭 (R181)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    trackTab.mockReset()
    from.mockImplementation(createQuery)
    rpc.mockResolvedValue({ data: 0, error: null })
    state.failing.clear()
    state.queries = []
    state.broken = false
    state.tables = {
      expenses: [plannedExpense],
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
    expect(screen.queryByRole("tab", { name: "지출 전망" })).toBeNull()
    expect(state.queries.some((query) => JSON.stringify(query.filters).includes("user_favorite_schedules"))).toBe(false)
  })

  it("R149 ②: 운영 빌드 관리자도 미리보기를 끄면 탭이 없음", async () => {
    signIn("admin")
    render(<ExpensesPage />)
    expect(await screen.findByRole("tab", { name: "정기 구독" })).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "지출 전망" })).toBeNull()
  })

  describe("베타 빌드", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
      signIn("admin")
    })

    it("월별 합계 옆에 미정 건수를 적고, 픽업마다 예정액이나 미정을 보여 줌", async () => {
      render(<ExpensesPage />)
      await openForecast()

      const january = await screen.findByRole("region", { name: "2027년 1월 전망" })
      expect(within(january).getAllByText("85,000원").length).toBeGreaterThan(0)
      expect(within(january).getByText("미정 1건 제외")).toBeInTheDocument()
      expect(within(january).getByText("예산 100,000원 중 85%")).toBeInTheDocument()
      expect(within(january).getByText("예산 주의")).toBeInTheDocument()
      const february = screen.getByRole("region", { name: "2027년 2월 전망" })
      expect(within(february).queryByText(/미정/)).toBeNull()

      expect(screen.getByText("예정 85,000원")).toBeInTheDocument()
      expect(screen.getByText("1월 예산")).toBeInTheDocument()
      expect(screen.getByText("1월 합계에서 제외")).toBeInTheDocument()

      const query = state.queries.find((item) => JSON.stringify(item.filters).includes("user_favorite_schedules.user_id"))
      expect(query?.filters).toEqual(expect.arrayContaining([
        ["eq", "user_favorite_schedules.user_id", "u1"],
        ["eq", "schedule_type", "PICKUP"],
        ["eq", "is_official", true],
        ["gte", "end_date", "2027-01-02"],
      ]))
      // 서버 허용 목록에 없는 탭 키는 보내지 않음.
      expect(trackTab.mock.calls).toEqual([["tab:expenses.expenses"]])
      expect(screen.getByRole("button", { name: "+ 지출 추가" })).toBeInTheDocument()
    })

    it("미정 픽업의 「예정액 입력」은 픽업이 채워진 지출 창을 열어 예정 지출로 저장함", async () => {
      render(<ExpensesPage />)
      await openForecast()
      expect(await screen.findByText("미정 픽업")).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "정한 픽업 예정액 입력" })).toBeNull()

      fireEvent.click(screen.getByRole("button", { name: "미정 픽업 예정액 입력" }))
      const dialog = await screen.findByRole("dialog")
      fireEvent.change(within(dialog).getByLabelText("정가 (원)"), { target: { value: "33000" } })
      fireEvent.click(within(dialog).getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => {
        const insert = state.queries.flatMap((query) => query.filters).find((args) => args[0] === "insert")
        expect(insert?.[1]).toMatchObject({
          status: "PLANNED",
          title: "미정 픽업",
          game_id: "g1",
          pickup_schedule_id: "p2",
          target_date: "2027-01-10",
          start_date: "2027-01-10",
          end_date: "2027-01-30",
          final_amount: 33_000,
        })
      })
    })

    it("결제에 실패한 뒤 창을 닫으면 저장된 예정 지출을 다시 불러와 「예정액 입력」을 또 권하지 않음", async () => {
      rpc.mockImplementation((name: string) =>
        Promise.resolve(name === "process_expense_payment" ? { data: null, error: { message: "boom" } } : { data: 0, error: null }),
      )
      state.tables.wishlist = [{ ...wishlist[1], start_date: "2027-01-01" }]
      render(<ExpensesPage />)
      await openForecast()
      fireEvent.click(await screen.findByRole("button", { name: "미정 픽업 예정액 입력" }))
      const dialog = await screen.findByRole("dialog")
      fireEvent.change(within(dialog).getByLabelText("정가 (원)"), { target: { value: "33000" } })
      fireEvent.click(within(dialog).getByRole("button", { name: "결제 확정" }))
      expect(await within(dialog).findByText(/예정 지출로 저장되어/)).toBeInTheDocument()

      state.tables.expenses = [{ ...plannedExpense, id: "e2", pickup_schedule_id: "p2", final_amount: 33_000, end_date: "2027-01-30" }]
      fireEvent.keyDown(dialog, { key: "Escape" })
      expect(await screen.findByText("예정 33,000원")).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "미정 픽업 예정액 입력" })).toBeNull()
    })

    it("관심 픽업 조회가 실패하면 미정이 없는 것처럼 보이지 않게 알리고 다시 시도함", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.failing.add("wishlist")
      render(<ExpensesPage />)
      await openForecast()

      expect((await screen.findByRole("alert")).textContent).toContain("관심 픽업을 불러오지 못했습니다.")
      expect(screen.queryByText("등록한 관심 픽업이 없습니다.")).toBeNull()
      // 픽업 몫을 나눌 수 없으므로 「관심 픽업 예정 0원」 대신 한 줄로 보여 줌.
      expect(screen.queryByText("관심 픽업 예정")).toBeNull()
      expect(screen.getAllByText("일반 예정").length).toBeGreaterThan(0)

      state.failing.clear()
      fireEvent.click(screen.getByRole("button", { name: "다시 시도" }))
      expect(await screen.findByText("미정 1건 제외")).toBeInTheDocument()
      expect(screen.queryByRole("alert")).toBeNull()
      errorSpy.mockRestore()
    })

    it("지출 조회가 실패하면 모든 픽업을 미정으로 보여 주는 대신 전망을 계산하지 않음", async () => {
      state.failing.add("expenses")
      render(<ExpensesPage />)
      await openForecast()
      expect(await screen.findByText("지출 내역을 불러오지 못해 전망을 계산하지 못했습니다.")).toBeInTheDocument()
      expect(screen.queryByText("미정")).toBeNull()
    })

    it("R149 ③: 전망이 오류를 내도 소비 화면의 다른 탭은 그대로 동작함", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.broken = true
      render(<ExpensesPage />)
      await openForecast()
      expect(await screen.findByText("지출 전망을 표시하지 못했습니다.")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("tab", { name: "지출 내역 및 통계" }))
      expect(await screen.findByText("전체 지출 내역")).toBeInTheDocument()
      errorSpy.mockRestore()
    })
  })
})
