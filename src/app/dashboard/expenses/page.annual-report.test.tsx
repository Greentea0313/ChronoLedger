import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { from, rpc, useAuth, state } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  state: { tables: {} as Record<string, unknown[]>, failing: new Set<string>(), broken: false },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon: vi.fn().mockResolvedValue(null) }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: () => "2027-01-02" }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/error-reporter", () => ({ reportClientError: vi.fn() }))
// R149 D9: pinned as not graduated so a release does not change the beta-vs-production assertions.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/lib/annual-report", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/annual-report")>()
  return {
    ...actual,
    buildAnnualReport: (...args: Parameters<typeof actual.buildAnnualReport>) => {
      if (state.broken) throw new Error("boom")
      return actual.buildAnnualReport(...args)
    },
  }
})

import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"
import ExpensesPage from "./page"

function createQuery(table: string) {
  const query: Record<string, unknown> = {}
  for (const name of ["select", "eq", "in", "gte", "order", "range"]) query[name] = () => query
  query.then = (resolve: (value: unknown) => unknown, reject: (cause: unknown) => unknown) =>
    Promise.resolve(
      state.failing.has(table) ? { data: null, error: { code: "500" } } : { data: state.tables[table] ?? [], error: null },
    ).then(resolve, reject)
  return query
}

const expense = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  title: id,
  category: "게임",
  status: "CONFIRMED",
  target_date: "2026-11-10",
  start_date: null,
  end_date: null,
  game_id: "g1",
  pickup_schedule_id: null,
  original_price: 10_000,
  final_amount: 10_000,
  payment_method: "WALLET",
  games: { name: "원신" },
  ...overrides,
})

const signIn = (role: string) => useAuth.mockReturnValue({ user: { id: "u1" }, role, isLoading: false, isProfileLoading: false })

async function openReport() {
  fireEvent.click(await screen.findByRole("button", { name: "연간 결산" }))
  return screen.findByRole("dialog", { name: "연간 결산" })
}

describe("소비 화면 연간 결산 (R183)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    from.mockImplementation(createQuery)
    rpc.mockResolvedValue({ data: 0, error: null })
    state.failing.clear()
    state.broken = false
    state.tables = {
      expenses: [
        expense("paid", { pickup_schedule_id: "p1", final_amount: 30_000 }),
        expense("unassigned"),
        expense("food", { category: "식비", game_id: null, final_amount: 999_000 }),
        expense("cancelled", { status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL", final_amount: 55_000 }),
        expense("refunded", { status: "CANCELLED", cancellation_kind: "PAYMENT_REFUND", final_amount: 77_000 }),
        expense("overdue", { status: "PLANNED", target_date: "2026-12-20" }),
        expense("this-year", { target_date: "2027-01-01", final_amount: 5_000 }),
      ],
      game_schedules: [{ id: "p1", game_id: "g1", title: "푸리나", start_date: "2026-11-01", end_date: "2026-11-20" }],
    }
  })

  afterEach(() => vi.unstubAllEnvs())

  it("R149 ①: 운영 빌드 일반 이용자는 베타 설정이 저장돼 있어도 버튼이 없음", async () => {
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    signIn("user")
    render(<ExpensesPage />)
    expect(await screen.findByText("월별 소비 추이")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "연간 결산" })).toBeNull()
  })

  it("R149 ②: 운영 빌드 관리자도 미리보기를 끄면 버튼이 없음", async () => {
    signIn("admin")
    render(<ExpensesPage />)
    expect(await screen.findByText("월별 소비 추이")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "연간 결산" })).toBeNull()
  })

  describe("베타 빌드", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
      signIn("admin")
    })

    it("1월에는 지난해를 열고 게임 지출의 합계·순위·취소한 예정을 보여 줌", async () => {
      render(<ExpensesPage />)
      const dialog = within(await openReport())
      expect(dialog.getByTestId("annual-total")).toHaveTextContent("2026년 게임 과금40,000원결제 2건")
      expect(dialog.getByRole("img", { name: /2026년 월별 게임 과금 선 그래프: 11월 40,000원, 12월 0원$/ })).toBeInTheDocument()

      const games = within(dialog.getByRole("region", { name: "게임 상위" }))
      expect(games.getByText("원신")).toBeInTheDocument()
      expect(games.queryByText("게임 미연결")).toBeNull()

      const pickups = within(dialog.getByRole("region", { name: "픽업 상위" }))
      expect(pickups.getByText("푸리나")).toBeInTheDocument()
      expect(pickups.getByText("원신 · 2026.11.01 ~ 11.20")).toBeInTheDocument()
      expect(pickups.getByText("픽업 미지정").closest("li")).toHaveTextContent("10,000원25% · 1건")

      expect(dialog.getByRole("region", { name: "취소한 예정" })).toHaveTextContent("55,000원 1건")
      expect(dialog.getByText(/정리하지 않은 예정 1건은 합계에 없습니다/)).toBeInTheDocument()
      expect(dialog.queryByRole("button", { name: /공유|저장|내보내기/ })).toBeNull()
    })

    it("연도를 바꿀 수 있고, 닫았다가 열면 처음 연도로 돌아감", async () => {
      render(<ExpensesPage />)
      const dialog = await openReport()
      fireEvent.change(within(dialog).getByLabelText("결산 연도 선택"), { target: { value: "2027" } })
      expect(within(dialog).getByTestId("annual-total")).toHaveTextContent("2027년 게임 과금5,000원")
      expect(within(dialog).queryByText(/정리하지 않은 예정/)).toBeNull()

      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(within(await openReport()).getByTestId("annual-total")).toHaveTextContent("2026년")
    })

    it("픽업 일정을 불러오지 못하면 연결된 지출을 미지정에 섞지 않음", async () => {
      state.failing.add("game_schedules")
      render(<ExpensesPage />)
      const pickups = within(within(await openReport()).getByRole("region", { name: "픽업 상위" }))
      expect(pickups.getByText("픽업 정보 확인 불가").closest("li")).toHaveTextContent("30,000원")
      expect(pickups.getByText("픽업 미지정").closest("li")).toHaveTextContent("10,000원")
    })

    it("기록이 없으면 안내를 보임", async () => {
      state.tables = {}
      render(<ExpensesPage />)
      const dialog = within(await openReport())
      expect(dialog.getByText("2027년에 결제한 게임 지출이 없습니다.")).toBeInTheDocument()
      expect(dialog.queryByRole("img")).toBeNull()
    })

    it("지출을 불러오지 못하면 0원 대신 실패를 알리고 다시 시도할 수 있음", async () => {
      state.failing.add("expenses")
      render(<ExpensesPage />)
      const dialog = within(await openReport())
      expect(dialog.getByRole("alert")).toHaveTextContent("지출 내역을 불러오지 못했습니다.")
      expect(dialog.queryByTestId("annual-total")).toBeNull()

      state.failing.clear()
      fireEvent.click(dialog.getByRole("button", { name: "다시 시도" }))
      await waitFor(() => expect(dialog.getByTestId("annual-total")).toHaveTextContent("40,000원"))
      expect(dialog.queryByRole("alert")).toBeNull()
    })

    it("R149 ③: 결산에서 오류가 나도 소비 화면은 그대로임", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      state.broken = true
      render(<ExpensesPage />)
      fireEvent.click(await screen.findByRole("button", { name: "연간 결산" }))
      await waitFor(() => expect(screen.queryByRole("button", { name: "연간 결산" })).toBeNull())
      expect(screen.queryByRole("dialog")).toBeNull()
      expect(screen.getByText("월별 소비 추이")).toBeInTheDocument()
    })
  })
})
