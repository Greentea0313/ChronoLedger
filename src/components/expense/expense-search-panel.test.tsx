import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { from, rpc, useAuth, search, modal } = vi.hoisted(() => ({
  modal: { complete: () => {} },
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  search: { fail: false },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/storage-upload", () => ({ downloadUserIcon: vi.fn().mockResolvedValue(null) }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: () => "2026-10-15" }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/components/expense/expense-modal", () => ({
  ExpenseModal: ({ onCompleted }: { onCompleted: () => void }) => {
    modal.complete = onCompleted
    return null
  },
}))
// R149 D10: these cases cover the beta gate, so pin the feature to beta whatever the registry says.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/lib/expense-search", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/expense-search")>()
  return {
    ...actual,
    searchExpenses: (...args: Parameters<typeof actual.searchExpenses>) => {
      if (search.fail) throw new Error("search failed")
      return actual.searchExpenses(...args)
    },
  }
})

import ExpensesPage from "@/app/dashboard/expenses/page"
import { ADMIN_BETA_PREVIEW_STORAGE_KEY, setAdminBetaPreview } from "@/lib/use-beta-features"

function queryBuilder(data: unknown[]) {
  const promise = Promise.resolve({ data, error: null })
  const query: Record<string, unknown> = { then: promise.then.bind(promise), catch: promise.catch.bind(promise) }
  for (const method of ["select", "eq", "in", "order", "range", "update", "gte", "lte", "maybeSingle"]) {
    query[method] = vi.fn(() => query)
  }
  return query
}

const expense = (id: string, title: string, overrides: Record<string, unknown> = {}) => ({
  id,
  title,
  category: "게임",
  status: "CONFIRMED",
  target_date: "2026-10-14",
  end_date: null,
  game_id: "g1",
  original_price: 1000,
  final_amount: 1000,
  payment_method: "WALLET",
  games: { name: "원신" },
  ...overrides,
})

const EXPENSES = [
  expense("recent", "최근 공월", { final_amount: 5900 }),
  expense("planned", "예정 공월", { status: "PLANNED", target_date: "2026-10-20", final_amount: 7000, payment_method: "WALLET", point_platform: "GOOGLE_PLAY" }),
  expense("cancelled", "취소 공월", { status: "CANCELLED", final_amount: 99000 }),
  expense("old", "지난 공월", { target_date: "2026-05-03", final_amount: 4900 }),
  expense("lunch", "지난 점심", { target_date: "2026-05-04", final_amount: 9000, category: "식비", game_id: null, games: null }),
]

const auth = (overrides: Record<string, unknown> = {}) => ({
  user: { id: "u1" },
  role: "admin",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

const list = () => within(screen.getByRole("table"))
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const searchByQuery = (value: string) => {
  const input = screen.getByLabelText("항목명 검색")
  fireEvent.change(input, { target: { value } })
  fireEvent.submit(input.closest("form") as HTMLFormElement)
}
const summary = () => screen.getByTestId("expense-search-summary").textContent

async function renderPage(expenses: unknown[] = EXPENSES) {
  from.mockImplementation((table: string) => queryBuilder(table === "expenses" ? expenses : []))
  render(<ExpensesPage />)
  await screen.findByText("전체 지출 내역")
}

describe("지출 내역 검색·필터 (R182)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    search.fail = false
    rpc.mockReset()
    rpc.mockResolvedValue({ data: 0, error: null })
    useAuth.mockReturnValue(auth())
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe("BetaFeatureGate (R149 D9 필수 케이스)", () => {
    it.each([
      ["비관리자 + 토글 값 있음", auth({ role: "user" }), true],
      ["관리자 + 토글 꺼짐", auth(), false],
    ])("①② 운영 빌드 %s: 검색 영역 없이 기존 목록만 보임", async (_label, value, stored) => {
      useAuth.mockReturnValue(value)
      if (stored) window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
      await renderPage()
      expect(screen.queryByRole("search")).toBeNull()
      expect(list().getByText("최근 공월")).toBeTruthy()
      expect(list().queryByText("지난 공월")).toBeNull()
    })

    it("① 게스트에게는 검색 영역이 없음", () => {
      useAuth.mockReturnValue(auth({ user: null, role: null }))
      render(<ExpensesPage />)
      expect(screen.queryByRole("search")).toBeNull()
    })

    it("③ 토글을 켠 관리자는 검색을 쓰고, 검색 중 토글을 끄면 기존 목록과 제목으로 돌아감", async () => {
      window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
      await renderPage()
      searchByQuery("지난")
      expect(screen.getByText("지출 검색 결과")).toBeTruthy()
      act(() => setAdminBetaPreview(false))
      expect(screen.queryByRole("search")).toBeNull()
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
      expect(list().getByText("최근 공월")).toBeTruthy()
    })

    it("③ 검색이 오류를 내면 기존 목록을 보여 주고 주변 화면은 유지됨", async () => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      await renderPage()
      search.fail = true
      searchByQuery("지난")
      expect(screen.queryByRole("search")).toBeNull()
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
      expect(list().getByText("최근 공월")).toBeTruthy()
      consoleSpy.mockRestore()
    })
  })

  describe("검색 동작", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    })

    it("조건이 없으면 기존 목록 그대로이고 합계를 보이지 않음", async () => {
      await renderPage()
      expect(summary()).toBe("")
      expect(list().queryByText("지난 공월")).toBeNull()
      expect(screen.getByRole("button", { name: "과거 기록 (2)" })).toBeTruthy()
    })

    it("항목명을 타이핑하는 중에는 필터가 걸리지 않고 Enter(제출) 후에만 필터링됨", async () => {
      await renderPage()
      change("항목명 검색", "공")
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
      expect(summary()).toBe("")
      expect(screen.getByRole("button", { name: "초기화" })).toBeTruthy()

      fireEvent.submit(screen.getByLabelText("항목명 검색").closest("form") as HTMLFormElement)
      expect(screen.getByText("지출 검색 결과")).toBeTruthy()
      expect(summary()).toBe("확정 1건 5,900 원예정 1건 7,000 원취소 1건 (합계 제외, 숨김)")

      fireEvent.click(screen.getByRole("button", { name: "초기화" }))
      expect((screen.getByLabelText("항목명 검색") as HTMLInputElement).value).toBe("")
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
    })

    it("기본 보기에서는 최근·예정 내역만 날짜 오름차순으로 찾고, 과거 기록 보기에서는 과거만 최신순으로 찾음", async () => {
      await renderPage()
      searchByQuery("공월")
      const activeRows = list().getAllByRole("row").slice(1).map((row) => row.textContent)
      expect(activeRows).toHaveLength(2)
      expect(activeRows[0]).toContain("최근 공월")
      expect(activeRows[1]).toContain("예정 공월")
      expect(summary()).toBe("확정 1건 5,900 원예정 1건 7,000 원취소 1건 (합계 제외, 숨김)")

      const pastBtn = screen.getByRole("button", { name: /과거 기록/ })
      expect(pastBtn).toBeTruthy()
      fireEvent.click(pastBtn)
      const pastRows = list().getAllByRole("row").slice(1).map((row) => row.textContent)
      expect(pastRows).toHaveLength(1)
      expect(pastRows[0]).toContain("지난 공월")
      expect(summary()).toBe("확정 1건 4,900 원예정 0건 0 원")

      fireEvent.click(screen.getByRole("button", { name: "최근 내역 보기" }))
      fireEvent.click(screen.getByLabelText("취소 내역 숨기기"))
      expect(list().getByText("취소 공월")).toBeTruthy()
      expect(summary()).toBe("확정 1건 5,900 원예정 1건 7,000 원취소 1건 (합계 제외)")
    })

    it("게임·카테고리·기간·결제수단을 함께 적용하고 초기화하면 기존 목록으로 돌아감", async () => {
      await renderPage()
      fireEvent.click(screen.getByRole("button", { name: /과거 기록/ }))
      change("기간 필터", "2026-05")
      const rows = list().getAllByRole("row").slice(1).map((row) => row.textContent)
      expect(rows[0]).toContain("지난 점심")
      expect(rows[1]).toContain("지난 공월")
      expect(summary()).toBe("확정 2건 13,900 원예정 0건 0 원")
      change("게임 필터", "NONE")
      change("카테고리 필터", "식비")
      change("결제 플랫폼 필터", "OTHER")
      expect(summary()).toBe("확정 1건 9,000 원예정 0건 0 원")
      change("결제 플랫폼 필터", "GOOGLE_PLAY")
      expect(screen.getByText("조건에 맞는 지출이 없습니다.")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "초기화" }))
      fireEvent.click(screen.getByRole("button", { name: "최근 내역 보기" }))
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
      expect(list().getByText("최근 공월")).toBeTruthy()
      expect(list().queryByText("지난 공월")).toBeNull()
    })

    it("기간을 직접 지정하면 시작일이나 종료일 하나만으로도 찾음", async () => {
      await renderPage()
      fireEvent.click(screen.getByRole("button", { name: /과거 기록/ }))
      change("기간 필터", "CUSTOM")
      expect(summary()).toBe("")
      change("기간 종료일", "2026-05-03")
      expect(summary()).toBe("확정 1건 4,900 원예정 0건 0 원")
      change("기간 시작일", "2026-05-01")
      expect(summary()).toBe("확정 1건 4,900 원예정 0건 0 원")
      fireEvent.click(screen.getByRole("button", { name: "최근 내역 보기" }))
      change("기간 필터", "CURRENT")
      expect(screen.queryByLabelText("기간 시작일")).toBeNull()
      expect(summary()).toBe("확정 1건 5,900 원예정 1건 7,000 원취소 1건 (합계 제외, 숨김)")
    })

    it("합계는 현재 페이지가 아니라 결과 전체 기준이고, 조건을 바꾸면 1페이지로 돌아감", async () => {
      await renderPage(
        Array.from({ length: 12 }, (_, i) => expense(`p${i}`, `패스 ${i}`, { final_amount: 100, target_date: "2026-10-16" })),
      )
      searchByQuery("패스")
      expect(list().getAllByRole("row")).toHaveLength(11)
      expect(summary()).toBe("확정 12건 1,200 원예정 0건 0 원")
      fireEvent.click(screen.getByRole("button", { name: "2 페이지로 이동" }))
      expect(list().getAllByRole("row")).toHaveLength(3)
      change("게임 필터", "g1")
      expect(list().getAllByRole("row")).toHaveLength(11)
    })

    it("검색 결과에서 예정을 취소하면 조건은 남고 목록·합계가 갱신됨", async () => {
      await renderPage()
      searchByQuery("예정")
      fireEvent.click(list().getByRole("button", { name: "취소" }))
      await waitFor(() => expect(summary()).toBe("확정 0건 0 원예정 0건 0 원취소 1건 (합계 제외, 숨김)"))
      expect(rpc).toHaveBeenCalledWith("cancel_planned_expense", { p_expense_id: "planned" })
      expect((screen.getByLabelText("항목명 검색") as HTMLInputElement).value).toBe("예정")
    })

    it.each([
      ["기간 필터", "2026-11", "2026년 11월"],
      ["게임 필터", "g9", "명조"],
      ["카테고리 필터", "생활", "생활"],
      ["결제 플랫폼 필터", "GALAXY_STORE", "Galaxy Store"],
    ])("%s로 고른 값의 마지막 기록이 사라져도 조건이 풀리지 않음 (R182-REV-001)", async (label, value, text) => {
      const only = expense("only", "마지막 예정", {
        status: "PLANNED",
        target_date: label === "기간 필터" ? "2026-11-20" : "2026-10-20",
        game_id: "g9",
        games: { name: "명조" },
        category: "생활",
        payment_method: "WALLET",
        point_platform: "GALAXY_STORE",
      })
      await renderPage([...EXPENSES, only])
      change(label, value)
      expect(summary()).toBe("확정 0건 0 원예정 1건 1,000 원")

      // 지출 창에서 날짜·게임 등을 바꾸고 저장한 뒤의 재조회
      from.mockImplementation((table: string) => queryBuilder(table === "expenses" ? EXPENSES : []))
      fireEvent.click(list().getByRole("button", { name: "수정" }))
      await act(async () => modal.complete())
      await waitFor(() => expect(summary()).toBe("확정 0건 0 원예정 0건 0 원"))
      expect(screen.getByLabelText(label).textContent).toContain(text)
      expect(screen.getByText("조건에 맞는 지출이 없습니다.")).toBeTruthy()
    })

    it("취소 내역 숨기기를 바꾸면 1페이지로 돌아감 (R182-REV-002)", async () => {
      await renderPage(Array.from({ length: 25 }, (_, i) => expense(`p${i}`, `패스 ${i}`)))
      searchByQuery("패스")
      fireEvent.click(screen.getByRole("button", { name: "2 페이지로 이동" }))
      expect(screen.getByTestId("pagination-info").textContent).toContain("페이지 2 / 3")
      fireEvent.click(screen.getByLabelText("취소 내역 숨기기"))
      expect(screen.getByTestId("pagination-info").textContent).toContain("페이지 1 / 3")
    })

    it("수익 내역에는 검색이 없고, 다녀오면 조건이 초기화됨", async () => {
      await renderPage()
      searchByQuery("지난")
      fireEvent.click(screen.getByRole("button", { name: "수익 내역" }))
      expect(screen.queryByRole("search")).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "지출 내역" }))
      expect(screen.getByText("전체 지출 내역")).toBeTruthy()
      expect((screen.getByLabelText("항목명 검색") as HTMLInputElement).value).toBe("")
    })

    it("목록 테이블 결제 플랫폼 컬럼에 결제 플랫폼만 표시함", async () => {
      await renderPage([
        expense("w-gp", "구글 패키지", { payment_method: "WALLET", point_platform: "GOOGLE_PLAY" }),
        expense("n-gs", "갤럭시 패키지", { payment_method: "NAVER_PAY", point_platform: "GALAXY_STORE" }),
        expense("w-other", "일반 지출", { payment_method: "WALLET", point_platform: "OTHER" }),
      ])
      expect(list().getByRole("columnheader", { name: "결제 플랫폼" })).toBeTruthy()
      expect(list().getByText("Google Play")).toBeTruthy()
      expect(list().getByText("Galaxy Store")).toBeTruthy()
      expect(list().getByText("기타 (스토어 외)")).toBeTruthy()
      expect(list().queryByText(/내 지갑|네이버페이/)).toBeNull()
    })

    it("지출이 하나도 없으면 검색 영역을 보이지 않음", async () => {
      await renderPage([])
      expect(screen.queryByRole("search")).toBeNull()
      expect(screen.getByText("최근 지출 내역이 없습니다.")).toBeTruthy()
    })
  })
})
