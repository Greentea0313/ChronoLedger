import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ExpenseModal } from "./expense-modal"
import { getKstToday } from "@/lib/dashboard-date"

const { from, rpc, useAuth, insert, update, presetInsert, presetDelete, presetResult } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  presetInsert: vi.fn(),
  presetDelete: vi.fn(),
  presetResult: { current: { data: [] as unknown[], error: null as { code?: string; message: string } | null } },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
// R149 D10: these cases drive the pickup select, so graduating pickup-forecast at release time must not swap in the quick buttons.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))

function query(result: unknown) {
  const q = { select: vi.fn(), eq: vi.fn(), in: vi.fn(), order: vi.fn(), insert: vi.fn(), single: vi.fn(), update: vi.fn() }
  q.select.mockReturnValue(q)
  q.eq.mockReturnValue(q)
  q.in.mockReturnValue(q)
  q.order.mockResolvedValue(result)
  q.insert = insert
  q.update = update
  return q
}

async function waitForGameLoaded(name = "Sample RPG") {
  const trigger = screen.getByLabelText("게임")
  if (trigger.getAttribute("aria-expanded") !== "true") {
    fireEvent.click(trigger)
  }
  await screen.findByRole("option", { name })
  fireEvent.click(trigger)
}

async function waitForVersionOption(name: string) {
  await waitFor(() => {
    const trigger = screen.getByLabelText("연결된 버전 일정") as HTMLButtonElement
    if (trigger.disabled) {
      expect(trigger.textContent).toContain(name)
      return
    }
    if (trigger.getAttribute("aria-expanded") !== "true") {
      fireEvent.click(trigger)
    }
    expect(screen.getByRole("option", { name })).toBeTruthy()
  })
  const trigger = screen.getByLabelText("연결된 버전 일정") as HTMLButtonElement
  if (!trigger.disabled && trigger.getAttribute("aria-expanded") === "true") {
    fireEvent.click(trigger)
  }
}

function presetQuery() {
  const q = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), insert: presetInsert, delete: presetDelete }
  q.select.mockReturnValue(q)
  q.eq.mockReturnValue(q)
  // two order() calls (sort_order, created_at): the first keeps chaining, the second resolves the list.
  q.order.mockReturnValueOnce(q).mockImplementation(() => Promise.resolve(presetResult.current))
  return q
}

function setup({ totalAsset = 50000 }: { totalAsset?: number } = {}) {
  presetResult.current = { data: [], error: null }
  presetInsert.mockResolvedValue({ error: null })
  presetDelete.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })
  from.mockImplementation((table: string) => {
    if (table === "user_expense_presets") return presetQuery()
    if (table === "games") return query({ data: [{ id: "g1", name: "Sample RPG" }], error: null })
    if (table === "user_games") {
      const ug = query(null)
      ug.eq.mockResolvedValue({ data: [{ game_id: "g1" }], error: null })
      return ug
    }
    if (table === "game_schedules") {
      const today = getKstToday()
      return query({
        data: [
          { id: "s1", game_id: "g1", title: "버전 1.0", schedule_type: "VERSION", start_date: today, end_date: today, is_official: true },
          { id: "s2", game_id: "g1", title: "테스트 서버 버전", schedule_type: "VERSION", start_date: today, end_date: today, is_official: false },
          { id: "p1", game_id: "g1", title: "신규 캐릭터 픽업", schedule_type: "PICKUP", start_date: today, end_date: today },
        ],
        error: null,
      })
    }
    if (table === "user_finances") {
      const fin = query(null)
      fin.eq.mockResolvedValue({ data: [{ total_asset: totalAsset }], error: null })
      return fin
    }
    const wallets = query(null)
    wallets.eq.mockResolvedValue({
      data: [
        { platform: "GOOGLE_PLAY", current_balance: 10000, earn_rate: 0.2 },
        { platform: "GALAXY_STORE", current_balance: 5000, earn_rate: 10 },
        { platform: "NAVER_PAY", current_balance: 3000, earn_rate: 0 },
      ],
      error: null,
    })
    return wallets
  })
  const inserted = { select: vi.fn(), single: vi.fn() }
  inserted.select.mockReturnValue(inserted)
  inserted.single.mockResolvedValue({ data: { id: "e1" }, error: null })
  insert.mockReturnValue(inserted)
  const updated = { eq: vi.fn().mockResolvedValue({ error: null }) }
  update.mockReturnValue(updated)
}

describe("ExpenseModal", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({ user: { id: "u1" } })
    setup()
  })

  it("registers a PLANNED expense then calls process_expense_payment with 114,000 final amount", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    const today = getKstToday()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} initialDate={today} />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    await waitForVersionOption("버전 1.0")
    expect(screen.queryByRole("option", { name: "테스트 서버 버전" })).toBeNull()
    expect(screen.getByLabelText("연결된 버전 일정")).toHaveProperty("disabled", true)
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "119000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "5000" } })
    fireEvent.change(screen.getByLabelText("포인트 사용 지갑"), { target: { value: "GOOGLE_PLAY" } })

    expect(screen.getByText("실결제액: 114,000 원")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: "u1",
      game_id: "g1",
      schedule_id: "s1",
      status: "PLANNED",
      original_price: 119000,
      final_amount: 119000,
      start_date: today,
      end_date: today,
      target_date: today,
    }))
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_expense_id: "e1",
      p_original_price: 119000,
      p_discount_amount: 0,
      p_point_discount_amount: 5000,
      p_used_points: 5000,
      p_point_platform: "GOOGLE_PLAY",
      p_payment_method: "WALLET",
      p_deduct_asset: true,
    }))
  })

  it("blocks submit client-side when points exceed the wallet balance and does not call the server", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "테스트" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "20000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "15000" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    expect((await screen.findByRole("alert")).textContent).toContain("포인트 잔액이 부족")
    expect(insert).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it("reuses the saved planned expense on retry after an RPC failure", async () => {
    rpc.mockResolvedValueOnce({ error: { message: "포인트 잔액이 부족합니다." } }).mockResolvedValueOnce({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "커피" } })
    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "식비" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "4500" } })

    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
    expect((await screen.findByRole("alert")).textContent).toContain("예정 지출로 저장")
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(insert).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledTimes(2)
  })

  it("hides game selection when category is changed from 게임 to another category", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()
    expect(screen.getByLabelText("게임")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "식비" } })
    expect(screen.queryByLabelText("게임")).toBeNull()
  })

  it("결제일 기간에 진행 중인 버전 일정이 없으면 연결된 버전 일정이 disabled 상태로 안내 문구가 출력된다", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} initialDate="2026-01-01" />)
    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })

    await waitFor(() => {
      const scheduleSelect = screen.getByLabelText("연결된 버전 일정")
      expect(scheduleSelect).toHaveProperty("disabled", true)
    })
    expect(screen.getByText("해당 날짜에 진행 중인 버전 일정이 없습니다")).toBeTruthy()
  })

  it("is_official 컬럼이 없는 이전 DB에서는 조회된 버전을 공식 일정으로 간주한다", async () => {
    let scheduleQueryCount = 0
    const defaultFrom = from.getMockImplementation()
    from.mockImplementation((table: string) => {
      if (table === "game_schedules") {
        scheduleQueryCount += 1
        if (scheduleQueryCount === 1) {
          return query({ data: null, error: { code: "42703", message: "column game_schedules.is_official does not exist" } })
        }
        const today = getKstToday()
        return query({
          data: [{ id: "legacy-version", game_id: "g1", title: "구버전 일정", schedule_type: "VERSION", start_date: today, end_date: today }],
          error: null,
        })
      }
      return defaultFrom?.(table)
    })

    render(<ExpenseModal open onOpenChange={vi.fn()} initialDate={getKstToday()} />)
    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })

    await waitForVersionOption("구버전 일정")
  })

  it("결제 플랫폼(스토어)과 실제 결제수단(내 지갑, 네이버페이)이 명확히 분리되어 제공된다", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()

    // 결제 플랫폼에는 스토어가 노출됨
    const platformSelect = screen.getByLabelText("결제 플랫폼")
    fireEvent.click(platformSelect)
    expect(screen.getByRole("option", { name: "Google Play" })).toBeTruthy()
    expect(screen.getByRole("option", { name: "Galaxy Store" })).toBeTruthy()
    expect(screen.getByRole("option", { name: "기타 (스토어 외)" })).toBeTruthy()
    fireEvent.click(platformSelect)

    // 실제 결제수단에는 오직 '내 지갑'과 '네이버페이'만 제공되고 스토어는 결제수단에 포함되지 않음
    const methodSelect = screen.getByLabelText("결제수단")
    fireEvent.click(methodSelect)
    expect(screen.getByRole("option", { name: "내 지갑" })).toBeTruthy()
    expect(screen.getByRole("option", { name: "네이버페이" })).toBeTruthy()
    expect(screen.queryByRole("option", { name: "Google Play" })).toBeNull()
    expect(screen.queryByRole("option", { name: "Galaxy Store" })).toBeNull()
    fireEvent.click(methodSelect)

    // 플랫폼을 변경해도 실제 결제수단은 항상 '내 지갑'과 '네이버페이' 유지
    fireEvent.change(platformSelect, { target: { value: "GALAXY_STORE" } })
    fireEvent.click(methodSelect)
    expect(screen.getByRole("option", { name: "내 지갑" })).toBeTruthy()
    expect(screen.getByRole("option", { name: "네이버페이" })).toBeTruthy()
    expect(screen.queryByRole("option", { name: "Galaxy Store" })).toBeNull()
    fireEvent.click(methodSelect)
  })

  it("네이버페이 선택 시 잔액 부족 프리뷰(10,000원 단위 충전액)가 노출되고 [충전 후 결제] 원클릭 승인 버튼이 활성화된다", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "월정액 패키지" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "15000" } })

    // 네이버페이 선택 (보유 잔액 3,000원 < 결제액 15,000원 -> 부족액 12,000원 -> 20,000원 충전 필요)
    fireEvent.change(screen.getByLabelText("결제수단"), { target: { value: "NAVER_PAY" } })

    expect(screen.getByText("네이버페이 머니 결제 프리뷰")).toBeTruthy()
    expect(screen.getByText("12,000 원")).toBeTruthy() // 결제 필요 부족액
    expect(screen.getByText("+20,000 원")).toBeTruthy() // 10,000원 단위 자동 충전액
    expect(screen.getByText("8,000 원")).toBeTruthy() // 충전 및 결제 후 예상 잔액 (3000 + 20000 - 15000)

    // 버튼 라벨이 [충전 후 결제]로 변경 확인
    const payBtn = screen.getByRole("button", { name: "충전 후 결제" })
    expect(payBtn).toBeTruthy()

    // 원클릭 결제 클릭
    fireEvent.click(payBtn)
    await waitFor(() => expect(onCompleted).toHaveBeenCalled())

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      payment_method: "NAVER_PAY",
      deduct_from_asset: false,
    }))
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_expense_id: "e1",
      p_payment_method: "NAVER_PAY",
      p_original_price: 15000,
      p_discount_amount: 0,
      p_used_points: 0,
    }))
  })

  it("네이버페이 충전액이 총 자산보다 커도 결제를 막지 않고 결제 후 음수 총 자산을 안내한다 (R172)", async () => {
    setup({ totalAsset: 5000 })
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "월정액 패키지" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "15000" } })
    fireEvent.change(screen.getByLabelText("결제수단"), { target: { value: "NAVER_PAY" } })

    expect(screen.getByText("결제 후 총 자산은 -15,000원이 됩니다.")).toBeTruthy() // 5,000 - 충전 20,000
    fireEvent.click(screen.getByRole("button", { name: "충전 후 결제" }))
    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({ p_payment_method: "NAVER_PAY" }))
  })

  it("총 자산이 이미 음수여도 네이버페이 잔액이 충분하면 결제할 수 있다 (R172)", async () => {
    setup({ totalAsset: -1000 })
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "소액 패키지" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "3000" } })
    fireEvent.change(screen.getByLabelText("결제수단"), { target: { value: "NAVER_PAY" } })

    expect(screen.queryByText(/결제 후 총 자산은/)).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
  })

  it("최종 실결제액을 수동으로 직접 오버라이드하면 할인 금액이 자동 역산되어 반영된다", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "특별 패키지" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "50000" } })

    // 기본 자동 채움 확인
    const finalInput = screen.getByLabelText("최종 실결제액 (원)") as HTMLInputElement
    expect(finalInput.value).toBe("50000")

    // 실결제액을 42,000원으로 수동 수정 (할인 8,000원 역산)
    fireEvent.change(finalInput, { target: { value: "42000" } })
    const discountInput = screen.getByLabelText("할인 (원)") as HTMLInputElement
    expect(discountInput.value).toBe("8000")
    expect(screen.getByText("실결제액: 42,000 원")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
    await waitFor(() => expect(onCompleted).toHaveBeenCalled())

    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_original_price: 50000,
      p_discount_amount: 8000,
    }))
  })

  it("네이버페이 선택 시에도 스토어 포인트 사용이 가능하며 차액에 대해 네이버페이 충전/결제가 계산된다", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "15000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "5000" } })
    fireEvent.change(screen.getByLabelText("결제수단"), { target: { value: "NAVER_PAY" } })

    // 15,000 - 5,000P = 실결제액 10,000원
    expect(screen.getByText("실결제액: 10,000 원")).toBeTruthy()
    // 네이버페이 잔액 3,000원, 필요 결제액 10,000원 -> 부족액 7,000원 -> 10,000원 자동 충전
    expect(screen.getByText("7,000 원")).toBeTruthy() // 결제 필요 부족액
    expect(screen.getByText("+10,000 원")).toBeTruthy() // 10,000원 단위 자동 충전액
    expect(screen.getByText("3,000 원")).toBeTruthy() // 충전 및 결제 후 예상 잔액 (3000 + 10000 - 10000)
  })

  describe("R136 pickup linking", () => {
    async function selectGameWithSchedules() {
      await waitForGameLoaded()
      fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
      await waitForVersionOption("버전 1.0")
      await waitFor(() => expect(screen.getByLabelText("연결된 픽업 일정")).toBeTruthy())
    }

    async function waitForPickupOption(name: string) {
      await waitFor(() => {
        const trigger = screen.getByLabelText("연결된 픽업 일정")
        if (trigger.getAttribute("aria-expanded") !== "true") fireEvent.click(trigger)
        expect(screen.getByRole("option", { name: new RegExp(name) })).toBeTruthy()
      })
      const trigger = screen.getByLabelText("연결된 픽업 일정")
      if (trigger.getAttribute("aria-expanded") === "true") fireEvent.click(trigger)
    }

    it("defaults to 선택 안 함 without auto-selecting the running pickup (136-2)", async () => {
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      expect((screen.getByLabelText("연결된 픽업 일정") as HTMLSelectElement).value).toBe("")

      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ game_id: "g1", schedule_id: "s1", pickup_schedule_id: null, memo: null }))
    })

    it("saves the chosen pickup on a new planned expense and on an immediate payment without an extra update (136-3)", async () => {
      rpc.mockResolvedValue({ error: null })
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "30000" } })
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ game_id: "g1", pickup_schedule_id: "p1", status: "PLANNED" }))
      expect(update).not.toHaveBeenCalled()
      expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({ p_expense_id: "e1" }))
    })

    it("re-links the pending row before retrying a failed payment with a changed pickup", async () => {
      rpc.mockResolvedValueOnce({ error: { message: "결제 실패" } }).mockResolvedValueOnce({ error: null })
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "30000" } })
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      expect((await screen.findByRole("alert")).textContent).toContain("예정 지출로 저장")

      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "" } })
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledTimes(1)
      expect(update).toHaveBeenCalledWith({ pickup_schedule_id: null })
      expect(update.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[1])
    })

    it("disables the pickup field for a version pass and always saves null (136-2)", async () => {
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.click(screen.getByLabelText(/버전 패스형/))
      expect(screen.getByLabelText("연결된 픽업 일정")).toHaveProperty("disabled", true)

      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "25000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: "s1", pickup_schedule_id: null }))
    })

    it("clears the selection when the game changes (136-2)", async () => {
      render(<ExpenseModal open onOpenChange={vi.fn()} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.change(screen.getByLabelText("게임"), { target: { value: "" } })
      expect(screen.queryByLabelText("연결된 픽업 일정")).toBeNull()
      fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })

      await waitFor(() => expect(screen.getByLabelText("연결된 픽업 일정")).toBeTruthy())
      expect((screen.getByLabelText("연결된 픽업 일정") as HTMLSelectElement).value).toBe("")
    })

    it("clears the selection when a date change leaves it outside the candidates (136-2)", async () => {
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
      await selectGameWithSchedules()
      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.change(screen.getByLabelText("결제일 / 예정일"), { target: { value: "2030-01-01" } })

      await waitFor(() => expect((screen.getByLabelText("연결된 픽업 일정") as HTMLSelectElement).value).toBe(""))
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ pickup_schedule_id: null, target_date: "2030-01-01" }))
    })

    it("restores the stored pickup on edit, keeps an out-of-range link while untouched and strips legacy tags (136-3, 136-4)", async () => {
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          editingExpense={{
            id: "exp-edit-pickup",
            title: "트럭 충전",
            original_price: 119000,
            category: "게임",
            game_id: "g1",
            target_date: getKstToday(),
            payment_method: "WALLET",
            pickup_schedule_id: "p-moved",
            memo: "[PICKUPS:p-moved,p2] 사용자 메모 [갤스 페이백: 10%]",
          }}
        />,
      )

      await waitFor(() => expect(screen.getByLabelText("연결된 픽업 일정")).toBeTruthy())
      expect((screen.getByLabelText("연결된 픽업 일정") as HTMLSelectElement).value).toBe("p-moved")
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({
        pickup_schedule_id: "p-moved",
        memo: "사용자 메모 [갤스 페이백: 10%]",
      }))
    })

    it("writes a changed pickup to the PLANNED row before confirming the payment (136-3, K4)", async () => {
      rpc.mockResolvedValue({ error: null })
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          plannedExpense={{
            id: "exp-plan-pickup",
            title: "픽업 예정 과금",
            original_price: 65000,
            payment_method: "WALLET",
            category: "게임",
            game_id: "g1",
            target_date: getKstToday(),
            pickup_schedule_id: null,
            memo: "[PICKUPS:p1] 사용자 메모",
          }}
        />,
      )

      await waitForPickupOption("신규 캐릭터 픽업")
      fireEvent.change(screen.getByLabelText("연결된 픽업 일정"), { target: { value: "p1" } })
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith({ pickup_schedule_id: "p1" })
      expect(update.mock.results[0].value.eq).toHaveBeenCalledWith("id", "exp-plan-pickup")
      expect(update.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[0])
      expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
        p_expense_id: "exp-plan-pickup",
        p_memo: "사용자 메모",
      }))
    })

    it("does not touch the stored pickup when paying an unchanged or game-less planned row", async () => {
      rpc.mockResolvedValue({ error: null })
      const onCompleted = vi.fn()
      const { rerender } = render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          plannedExpense={{
            id: "exp-plan-same",
            title: "연결 유지",
            original_price: 10000,
            payment_method: "WALLET",
            category: "게임",
            game_id: "g1",
            target_date: getKstToday(),
            pickup_schedule_id: "p1",
          }}
        />,
      )
      await waitForPickupOption("신규 캐릭터 픽업")
      expect((screen.getByLabelText("연결된 픽업 일정") as HTMLSelectElement).value).toBe("p1")
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(1))

      rerender(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          plannedExpense={{ id: "exp-plan-nogame", title: "게임 정보 없는 예정", original_price: 10000, payment_method: "WALLET", pickup_schedule_id: "p1" }}
        />,
      )
      expect(screen.queryByLabelText("연결된 픽업 일정")).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(2))

      expect(update).not.toHaveBeenCalled()
    })
  })

  it("applies Google Play boost multiplier and passes custom earned points and event memo tag", async () => {
    setup()
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "패키지 구매" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "100000" } })

    // 부스트 이벤트 체크 및 3배 배율 입력
    const boostToggle = screen.getByLabelText("포인트 부스트 이벤트 적용")
    fireEvent.click(boostToggle)
    const multiplierInput = screen.getByLabelText("부스트 배율:")
    fireEvent.change(multiplierInput, { target: { value: "3" } })

    // 등급 적립률(0.2%)과 무관하게 0.1% × 3배 = 0.3% 고정 -> 100,000 * 0.3% = 300P
    expect(screen.getByText(/이벤트 고정: 1,000원당 3P \(0\.3%\)/)).toBeTruthy()
    const earnedInput = screen.getByLabelText("예상 적립 포인트 (P):") as HTMLInputElement
    expect(earnedInput.value).toBe("300")

    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_custom_earned_points: 300,
      p_point_platform: "GOOGLE_PLAY",
      p_used_points: 0,
      p_memo: "[구글 부스트: 3배]",
    }))
  })

  it("applies Galaxy Store payback and supports manual point override", async () => {
    setup()
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "갤스 패키지" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "50000" } })

    // 플랫폼을 Galaxy Store로 변경
    fireEvent.change(screen.getByLabelText("결제 플랫폼"), { target: { value: "GALAXY_STORE" } })

    // 페이백 이벤트 체크 및 30% 입력
    const paybackToggle = screen.getByLabelText("페이백 이벤트 적용")
    fireEvent.click(paybackToggle)
    const paybackRateInput = screen.getByLabelText("페이백률:")
    fireEvent.change(paybackRateInput, { target: { value: "30" } })

    // 기본 계산: 50,000 * 30% = 15,000P
    const earnedInput = screen.getByLabelText("예상 적립 포인트 (P):") as HTMLInputElement
    expect(earnedInput.value).toBe("15000")

    // 사용자가 15,200P로 직접 수정
    fireEvent.change(earnedInput, { target: { value: "15200" } })

    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_custom_earned_points: 15200,
      p_memo: "[갤스 페이백: 30%]",
    }))
  })

  it("blocks earned points above the final amount before saving anything (R160)", async () => {
    setup()
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "오입력" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "5900" } })
    fireEvent.change(screen.getByLabelText("예상 적립 포인트 (P):"), { target: { value: "5901" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    expect((await screen.findByRole("alert")).textContent).toContain("실결제액(5,900원)")
    expect(insert).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()

    // A boost multiplier above 100% fills the same field and is blocked too (D3).
    fireEvent.click(screen.getByLabelText("포인트 부스트 이벤트 적용"))
    fireEvent.change(screen.getByLabelText("부스트 배율:"), { target: { value: "1001" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
    expect((await screen.findByRole("alert")).textContent).toContain("실결제액(5,900원)")
    expect(insert).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText("예상 적립 포인트 (P):"), { target: { value: "5900" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({ p_custom_earned_points: 5900 }))
  })

  it("passes the store point platform to the RPC even when no points are used so earning is not skipped", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "월정액" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "5900" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ point_platform: "GOOGLE_PLAY" }))
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_used_points: 0,
      p_point_discount_amount: 0,
      p_point_platform: "GOOGLE_PLAY",
    }))
  })

  it("restores point_platform when reopening a planned expense and keeps it on save", async () => {
    const onCompleted = vi.fn()
    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        editingExpense={{
          id: "exp-plan-galaxy",
          title: "갤스 예정 패키지",
          original_price: 11000,
          category: "식비",
          target_date: "2026-10-20",
          payment_method: "WALLET",
          point_platform: "GALAXY_STORE",
        }}
      />
    )

    expect((screen.getByLabelText("결제 플랫폼") as HTMLSelectElement).value).toBe("GALAXY_STORE")
    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ point_platform: "GALAXY_STORE" }))
  })

  it("defaults the payment date to today (KST) when confirming a planned expense with a past or future target_date", async () => {
    const today = getKstToday()
    const { rerender } = render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        plannedExpense={{ id: "exp-past", title: "버전 패스", original_price: 11000, category: "식비", target_date: "2020-01-01", payment_method: "WALLET" }}
      />,
    )
    expect((screen.getByLabelText("결제일") as HTMLInputElement).value).toBe(today)

    rerender(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        plannedExpense={{ id: "exp-future", title: "미래 예정", original_price: 11000, category: "식비", target_date: "2099-01-01", payment_method: "WALLET" }}
      />,
    )
    expect((screen.getByLabelText("결제일") as HTMLInputElement).value).toBe(today)
  })

  it("updates a planned expense with new values when editingExpense is provided", async () => {
    setup()
    const onCompleted = vi.fn()
    const editingPlanned = {
      id: "exp-plan-1",
      title: "원스토어 예정 패키지",
      original_price: 33000,
      category: "식비",
      target_date: "2026-10-20",
      payment_method: "WALLET",
    }

    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        editingExpense={editingPlanned}
      />
    )

    expect(screen.getByText("예정 지출 수정")).toBeTruthy()
    const titleInput = screen.getByLabelText("항목명") as HTMLInputElement
    expect(titleInput.value).toBe("원스토어 예정 패키지")

    fireEvent.change(titleInput, { target: { value: "패키지 수정본" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "44000" } })

    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      title: "패키지 수정본",
      original_price: 44000,
      final_amount: 44000,
    }))
  })

  it("blocks saving a planned expense with a discount and tells the user to enter it at payment", async () => {
    setup()
    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "할인 예정" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
    fireEvent.change(screen.getByLabelText("할인 (원)"), { target: { value: "1000" } })
    fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

    expect((await screen.findByRole("alert")).textContent).toContain("결제 확정 때 입력")
    expect(insert).not.toHaveBeenCalled()
    expect(onCompleted).not.toHaveBeenCalled()
  })

  it("disables discount, coupon, points and final amount when editing a planned expense and saves the list price", async () => {
    setup()
    const onCompleted = vi.fn()
    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        editingExpense={{ id: "exp-plan-price", title: "정가 예정", original_price: 33000, category: "식비", target_date: "2026-10-20", payment_method: "WALLET" }}
      />,
    )

    for (const label of ["쿠폰 (%)", "할인 (원)", "사용 포인트 (P)", "최종 실결제액 (원)"]) {
      expect((screen.getByLabelText(label) as HTMLInputElement).disabled).toBe(true)
    }
    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ original_price: 33000, final_amount: 33000 }))
    expect(update.mock.calls[0][0]).not.toHaveProperty("discount_amount")
  })

  it("예정 지출 수정 시 기존 사용자 메모를 보존한다", async () => {
    setup()
    const onCompleted = vi.fn()
    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        editingExpense={{
          id: "exp-plan-memo",
          title: "메모 있는 예정 지출",
          original_price: 20000,
          category: "식비",
          target_date: "2026-10-20",
          payment_method: "WALLET",
          memo: "사용자 메모",
        }}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ memo: "사용자 메모" }))
  })

  it("예정 지출 결제 시 기존 메모를 보존하고 이벤트 태그를 병합해 p_memo로 전달한다", async () => {
    setup()
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        plannedExpense={{
          id: "exp-plan-pay",
          title: "결제할 예정 지출",
          original_price: 100000,
          payment_method: "WALLET",
          point_platform: "GOOGLE_PLAY",
          category: "게임",
          memo: "사용자 메모",
        }}
      />
    )

    fireEvent.click(screen.getByLabelText("포인트 부스트 이벤트 적용"))
    fireEvent.change(screen.getByLabelText("부스트 배율:"), { target: { value: "3" } })
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_memo: "[구글 부스트: 3배] 사용자 메모",
    }))
  })

  it("retains user-modified title when cleared or edited, without bouncing back to schedule title", async () => {
    setup()
    const today = getKstToday()
    render(<ExpenseModal open onOpenChange={vi.fn()} initialDate={today} />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    await waitForVersionOption("버전 1.0")

    const titleInput = screen.getByLabelText("항목명") as HTMLInputElement
    // 게임 선택 직후 일정 연동으로 자동 제안됨
    expect(titleInput.value).toBe("Sample RPG 버전 1.0")

    // 사용자가 항목명을 완전히 지움
    fireEvent.change(titleInput, { target: { value: "" } })
    expect(titleInput.value).toBe("")

    // 사용자가 새로운 항목명 입력
    fireEvent.change(titleInput, { target: { value: "수동 입력 과금" } })
    expect(titleInput.value).toBe("수동 입력 과금")

    // 비동기 쿼리가 완료되어도 타이틀이 복원되지 않고 유지되는지 확인
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(titleInput.value).toBe("수동 입력 과금")
  })

  it("saves user-selected paymentDate as target_date instead of version schedule end_date for planned expense", async () => {
    setup()
    const onCompleted = vi.fn()
    const today = getKstToday()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} initialDate={today} />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    await waitForVersionOption("버전 1.0")

    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "55000" } })

    // 날짜를 명시적으로 변경 (예: 오늘 날짜)
    const dateInput = screen.getByLabelText("결제일 / 예정일") as HTMLInputElement
    fireEvent.change(dateInput, { target: { value: "2026-10-15" } })

    fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      target_date: "2026-10-15",
      start_date: "2026-10-15",
      end_date: "2026-10-15",
      status: "PLANNED",
    }))
  })

  describe("favourite schedule prefill (R35)", () => {
    it("prefills game/title/date from a VERSION schedule and links its schedule_id", async () => {
      const onCompleted = vi.fn()
      const today = getKstToday()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "버전 1.0", target_date: today, start_date: today, end_date: today }}
        />,
      )

      await waitForVersionOption("버전 1.0")
      expect((screen.getByLabelText("카테고리") as HTMLSelectElement).value).toBe("게임")
      expect((screen.getByLabelText("게임") as HTMLSelectElement).value).toBe("g1")
      expect((screen.getByLabelText("항목명") as HTMLInputElement).value).toBe("버전 1.0")
      expect((screen.getByLabelText("결제일 / 예정일") as HTMLInputElement).value).toBe(today)

      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "11000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        game_id: "g1",
        category: "게임",
        title: "버전 1.0",
        schedule_id: "s1",
        pickup_schedule_id: null,
        status: "PLANNED",
      }))
    })

    it("keeps the schedule period for non-VERSION schedules while the date is unchanged, without linking a schedule", async () => {
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "신규 픽업", target_date: "2030-01-01", start_date: "2030-01-01", end_date: "2030-01-10" }}
        />,
      )

      await waitForGameLoaded()
      await waitFor(() => expect((screen.getByLabelText("항목명") as HTMLInputElement).value).toBe("신규 픽업"))
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "55000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        schedule_id: null,
        pickup_schedule_id: null,
        target_date: "2030-01-01",
        start_date: "2030-01-01",
        end_date: "2030-01-10",
      }))
    })

    it("drops the prefilled period once the user changes the date", async () => {
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "신규 픽업", target_date: "2030-01-01", start_date: "2030-01-01", end_date: "2030-01-10" }}
        />,
      )

      await waitForGameLoaded()
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "55000" } })
      fireEvent.change(screen.getByLabelText("결제일 / 예정일"), { target: { value: "2030-01-05" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        target_date: "2030-01-05",
        start_date: "2030-01-05",
        end_date: "2030-01-05",
      }))
    })
  })

  describe("R35 iteration-02: non-pass periods and VERSION schedule_id preference", () => {
    function setupVersions(versions: Array<{ id: string; title: string; start_date: string; end_date: string }>) {
      setup()
      const base = from.getMockImplementation()!
      from.mockImplementation((table: string) => {
        if (table === "game_schedules") {
          return query({
            data: versions.map((v) => ({ ...v, game_id: "g1", schedule_type: "VERSION", is_official: true })),
            error: null,
          })
        }
        return base(table)
      })
    }

    const prefilledPickupRow = {
      id: "exp-fav-pickup",
      title: "관심 픽업",
      original_price: 30000,
      category: "게임",
      game_id: "g1",
      target_date: "2030-01-12",
      start_date: "2030-01-12",
      end_date: "2030-01-25",
      payment_method: "WALLET",
    }

    it("does not treat a prefilled non-pass row (target_date = start_date) as a version pass and keeps its period", async () => {
      setupVersions([{ id: "v1", title: "버전 1.0", start_date: "2030-01-05", end_date: "2030-02-03" }])
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={prefilledPickupRow} />)

      await waitForVersionOption("버전 1.0")
      expect((screen.getByLabelText(/버전 패스형/) as HTMLInputElement).checked).toBe(false)
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "33000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({
        original_price: 33000,
        target_date: "2030-01-12",
        start_date: "2030-01-12",
        end_date: "2030-01-25",
        schedule_id: "v1",
      }))
    })

    it("saves a single date once the date of a non-pass period row is changed", async () => {
      setupVersions([{ id: "v1", title: "버전 1.0", start_date: "2030-01-05", end_date: "2030-02-03" }])
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={prefilledPickupRow} />)

      await waitForVersionOption("버전 1.0")
      fireEvent.change(screen.getByLabelText("지출 예정일"), { target: { value: "2030-01-20" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({
        target_date: "2030-01-20",
        start_date: "2030-01-20",
        end_date: "2030-01-20",
      }))
    })

    it("keeps editing an existing version pass row (target_date = end_date) as a pass", async () => {
      setupVersions([{ id: "v1", title: "버전 5.0", start_date: "2026-10-01", end_date: "2026-11-15" }])
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          editingExpense={{
            id: "exp-pass",
            title: "버전 패스",
            original_price: 25000,
            category: "게임",
            game_id: "g1",
            target_date: "2026-11-15",
            start_date: "2026-10-01",
            end_date: "2026-11-15",
            payment_method: "WALLET",
          }}
        />,
      )

      await waitForVersionOption("버전 5.0")
      expect((screen.getByLabelText(/버전 패스형/) as HTMLInputElement).checked).toBe(true)
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "27000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({
        target_date: "2026-11-15",
        start_date: "2026-10-01",
        end_date: "2026-11-15",
        schedule_id: "v1",
      }))
    })

    const boundaryVersions = [
      { id: "v-old", title: "버전 1.0", start_date: "2030-01-01", end_date: "2030-01-15" },
      { id: "v-new", title: "버전 1.1", start_date: "2030-01-15", end_date: "2030-02-10" },
    ]

    it("links the prefilled VERSION schedule_id when the previous version ends on its start date", async () => {
      setupVersions(boundaryVersions)
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "버전 1.1", target_date: "2030-01-15", start_date: "2030-01-15", end_date: "2030-02-10", schedule_id: "v-new" }}
        />,
      )

      await waitForVersionOption("버전 1.1")
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "11000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: "v-new", target_date: "2030-01-15" }))
    })

    const boundaryVersionRow = {
      id: "exp-boundary",
      title: "버전 1.1",
      original_price: 11000,
      category: "게임",
      game_id: "g1",
      schedule_id: "v-new",
      target_date: "2030-01-15",
      start_date: "2030-01-15",
      end_date: "2030-02-10",
      payment_method: "WALLET",
    }

    it("keeps the stored VERSION schedule_id when editing a boundary-day row (R35-REV-004)", async () => {
      setupVersions(boundaryVersions)
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={boundaryVersionRow} />)

      await waitForVersionOption("버전 1.1")
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "12000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({
        schedule_id: "v-new",
        target_date: "2030-01-15",
        start_date: "2030-01-15",
        end_date: "2030-02-10",
      }))
    })

    it("re-matches by date when an edited row moves outside its stored VERSION period", async () => {
      setupVersions(boundaryVersions)
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={boundaryVersionRow} />)

      await waitForVersionOption("버전 1.1")
      fireEvent.change(screen.getByLabelText("지출 예정일"), { target: { value: "2030-01-10" } })
      await waitForVersionOption("버전 1.0")
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(update).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: "v-old", target_date: "2030-01-10" }))
    })

    describe("R178: an edit without a date change keeps the stored VERSION link", () => {
      // The version was postponed after the due date was chosen, so the date now falls before it or inside another version.
      const movedVersions = [
        { id: "v-other", title: "버전 1.0", start_date: "2030-01-01", end_date: "2030-01-15" },
        { id: "v-linked", title: "버전 1.1", start_date: "2030-01-20", end_date: "2030-02-20" },
      ]
      const linkedRow = {
        id: "exp-linked",
        title: "버전 패키지",
        original_price: 11000,
        category: "게임",
        game_id: "g1",
        schedule_id: "v-linked",
        target_date: "2030-01-18",
        start_date: "2030-01-18",
        end_date: "2030-01-18",
        payment_method: "WALLET",
      }

      async function savePrice(onCompleted: ReturnType<typeof vi.fn>) {
        fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "12000" } })
        fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))
        await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      }

      it.each([
        ["no version covers the date", "2030-01-18"],
        ["another version covers the date", "2030-01-10"],
      ])("keeps the link and the chosen date when %s", async (_label, date) => {
        setupVersions(movedVersions)
        const onCompleted = vi.fn()
        render(
          <ExpenseModal
            open
            onOpenChange={vi.fn()}
            onCompleted={onCompleted}
            editingExpense={{ ...linkedRow, target_date: date, start_date: date, end_date: date }}
          />,
        )

        await waitForVersionOption("버전 1.1")
        await savePrice(onCompleted)
        expect(update).toHaveBeenCalledWith(expect.objectContaining({
          original_price: 12000,
          schedule_id: "v-linked",
          target_date: date,
          start_date: date,
          end_date: date,
        }))
      })

      it("keeps the link and moves a version pass to the linked version's period", async () => {
        setupVersions(movedVersions)
        const onCompleted = vi.fn()
        render(
          <ExpenseModal
            open
            onOpenChange={vi.fn()}
            onCompleted={onCompleted}
            editingExpense={{ ...linkedRow, target_date: "2030-01-15", start_date: "2030-01-02", end_date: "2030-01-15" }}
          />,
        )

        await waitForVersionOption("버전 1.1")
        expect((screen.getByLabelText(/버전 패스형/) as HTMLInputElement).checked).toBe(true)
        await savePrice(onCompleted)
        expect(update).toHaveBeenCalledWith(expect.objectContaining({
          schedule_id: "v-linked",
          target_date: "2030-02-20",
          start_date: "2030-01-20",
          end_date: "2030-02-20",
        }))
      })

      it("keeps the link and the pass period when the linked version is not in the loaded list", async () => {
        setupVersions([movedVersions[0]])
        const onCompleted = vi.fn()
        render(
          <ExpenseModal
            open
            onOpenChange={vi.fn()}
            onCompleted={onCompleted}
            editingExpense={{ ...linkedRow, target_date: "2030-01-15", start_date: "2030-01-02", end_date: "2030-01-15" }}
          />,
        )

        await waitForVersionOption("기존에 연결된 버전 일정")
        await savePrice(onCompleted)
        expect(update).toHaveBeenCalledWith(expect.objectContaining({
          schedule_id: "v-linked",
          target_date: "2030-01-15",
          start_date: "2030-01-02",
          end_date: "2030-01-15",
        }))
      })

      it("re-matches by date once the date is changed, and restores the link when it is changed back", async () => {
        setupVersions(movedVersions)
        const onCompleted = vi.fn()
        render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={linkedRow} />)

        await waitForVersionOption("버전 1.1")
        fireEvent.change(screen.getByLabelText("지출 예정일"), { target: { value: "2030-01-10" } })
        await waitForVersionOption("버전 1.0")
        fireEvent.change(screen.getByLabelText("지출 예정일"), { target: { value: "2030-01-18" } })
        await waitForVersionOption("버전 1.1")
        await savePrice(onCompleted)
        expect(update).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: "v-linked", target_date: "2030-01-18" }))
      })

      it("drops the link when the category is no longer 게임", async () => {
        setupVersions(movedVersions)
        const onCompleted = vi.fn()
        render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} editingExpense={linkedRow} />)

        await waitForVersionOption("버전 1.1")
        fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "생활" } })
        await savePrice(onCompleted)
        expect(update).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: null, game_id: null }))
      })
    })

    it("links the next VERSION on the shared boundary day when the date is picked manually", async () => {
      setupVersions(boundaryVersions)
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "버전 1.0", target_date: "2030-01-10", start_date: "2030-01-01", end_date: "2030-01-15" }}
        />,
      )

      await waitForVersionOption("버전 1.0")
      fireEvent.change(screen.getByLabelText("결제일 / 예정일"), { target: { value: "2030-01-15" } })
      await waitForVersionOption("버전 1.1")
    })

    it("falls back to date matching when the date leaves the prefilled VERSION period", async () => {
      setupVersions(boundaryVersions)
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          prefill={{ game_id: "g1", title: "버전 1.1", target_date: "2030-01-15", start_date: "2030-01-15", end_date: "2030-02-10", schedule_id: "v-new" }}
        />,
      )

      await waitForVersionOption("버전 1.1")
      fireEvent.change(screen.getByLabelText("결제일 / 예정일"), { target: { value: "2030-01-10" } })
      await waitForVersionOption("버전 1.0")
      fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "11000" } })
      fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: "v-old", target_date: "2030-01-10" }))
    })
  })

  it("updates target_date when edited in planned expense edit mode", async () => {
    setup()
    const onCompleted = vi.fn()
    const editingPlanned = {
      id: "exp-plan-2",
      title: "패키지",
      original_price: 33000,
      category: "게임",
      game_id: "g1",
      target_date: "2026-10-10",
      payment_method: "WALLET",
    }

    render(
      <ExpenseModal
        open
        onOpenChange={vi.fn()}
        onCompleted={onCompleted}
        editingExpense={editingPlanned}
      />
    )

    const dateInput = screen.getByLabelText("지출 예정일") as HTMLInputElement
    expect(dateInput.value).toBe("2026-10-10")

    fireEvent.change(dateInput, { target: { value: "2026-10-25" } })
    fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      target_date: "2026-10-25",
      start_date: "2026-10-25",
      end_date: "2026-10-25",
    }))
  })

  it("버전 패스형 체크박스 선택 시 버전 시작일~종료일 기간이 반영된다", async () => {
    from.mockImplementation((table: string) => {
      if (table === "games") return query({ data: [{ id: "g1", name: "Sample RPG" }], error: null })
      if (table === "user_games") {
        const ug = query(null)
        ug.eq.mockResolvedValue({ data: [{ game_id: "g1" }], error: null })
        return ug
      }
      if (table === "game_schedules") {
        return query({
          data: [
            { id: "v1", game_id: "g1", title: "버전 5.0", schedule_type: "VERSION", start_date: "2026-10-01", end_date: "2026-11-15" },
            { id: "p1", game_id: "g1", title: "전반 캐릭터 픽업", schedule_type: "PICKUP", start_date: "2026-10-01", end_date: "2026-10-22" },
            { id: "p2", game_id: "g1", title: "후반 캐릭터 픽업", schedule_type: "PICKUP", start_date: "2026-10-22", end_date: "2026-11-15" },
          ],
          error: null,
        })
      }
      if (table === "user_finances") {
        const fin = query(null)
        fin.eq.mockResolvedValue({ data: [{ total_asset: 50000 }], error: null })
        return fin
      }
      const wallets = query(null)
      wallets.eq.mockResolvedValue({ data: [], error: null })
      return wallets
    })

    const onCompleted = vi.fn()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} initialDate="2026-10-05" />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    await waitForVersionOption("버전 5.0")

    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "25000" } })

    // 버전 패스형 체크박스 선택
    const versionPassToggle = screen.getByLabelText(/버전 패스형/) as HTMLInputElement
    expect(versionPassToggle.checked).toBe(false)
    fireEvent.click(versionPassToggle)
    expect(versionPassToggle.checked).toBe(true)

    // 예정 지출로 등록
    fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      game_id: "g1",
      schedule_id: "v1",
      pickup_schedule_id: null,
      start_date: "2026-10-01",
      end_date: "2026-11-15",
      target_date: "2026-11-15",
      status: "PLANNED",
    }))
  })

  it("정가 100% 포인트 할인(정가 5,000원, 할인 5,000원, 사용 포인트 250P) 시 0원 결제가 정상 통과된다", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    const today = getKstToday()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} initialDate={today} />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "100% 할인 패키지" } })
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "5000" } })
    fireEvent.change(screen.getByLabelText("할인 (원)"), { target: { value: "5000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "250" } })

    expect(screen.getByText("실결제액: 0 원")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_original_price: 5000,
      p_discount_amount: 0,
      p_point_discount_amount: 5000,
      p_used_points: 250,
      p_point_platform: "GOOGLE_PLAY",
    }))
  })

  it("결제 플랫폼(GOOGLE_PLAY, GALAXY_STORE) 변경 시 포인트 지갑이 자동 동기화된다", async () => {
    rpc.mockResolvedValue({ error: null })
    const onCompleted = vi.fn()
    const today = getKstToday()
    render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} initialDate={today} />)

    await waitForGameLoaded()
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "갤스 결제" } })
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "1000" } })
    fireEvent.change(screen.getByLabelText("결제 플랫폼"), { target: { value: "GALAXY_STORE" } })

    const pointSelect = screen.getByLabelText("포인트 사용 지갑") as HTMLSelectElement
    expect(pointSelect.value).toBe("GALAXY_STORE")
    expect(pointSelect.disabled).toBe(true)

    fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))

    await waitFor(() => expect(onCompleted).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("process_expense_payment", expect.objectContaining({
      p_point_platform: "GALAXY_STORE",
      p_used_points: 1000,
    }))
  })

  it("결제 플랫폼 OTHER 선택 시 사용 포인트가 비활성화되고 0으로 초기화된다", async () => {
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()

    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
    fireEvent.change(screen.getByLabelText("사용 포인트 (P)"), { target: { value: "1000" } })
    expect(screen.getByText("실결제액: 9,000 원")).toBeTruthy()

    // 결제 플랫폼을 OTHER로 변경
    fireEvent.change(screen.getByLabelText("결제 플랫폼"), { target: { value: "OTHER" } })

    const pointInput = screen.getByLabelText("사용 포인트 (P)") as HTMLInputElement
    expect(pointInput.disabled).toBe(true)
    expect(pointInput.value).toBe("")
    expect(screen.getByText("실결제액: 10,000 원")).toBeTruthy()
  })
})

describe("ExpenseModal presets (R102)", () => {
  const preset = (overrides: Record<string, unknown> = {}) => ({
    id: "p1",
    title: "월간 패스",
    category: "게임",
    game_id: "g1",
    original_price: 11000,
    payment_method: "NAVER_PAY",
    point_platform: "GALAXY_STORE",
    deduct_from_asset: false,
    ...overrides,
  })

  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({ user: { id: "u1" } })
    setup()
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  const presetSelect = () => screen.queryByRole("combobox", { name: "자주 쓰는 과금 프리셋 선택" })

  const selectPresetOption = async (labelPrefix: string) => {
    const trigger = await screen.findByRole("combobox", { name: "자주 쓰는 과금 프리셋 선택" })
    fireEvent.click(trigger)
    const option = screen.getAllByRole("option").find((opt) => opt.textContent?.startsWith(labelPrefix))
    expect(option).toBeTruthy()
    fireEvent.click(option!)
  }

  async function openWith(presets: unknown[]) {
    presetResult.current = { data: presets, error: null }
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()
  }

  it("loads the user's presets in sort order for a new registration", async () => {
    await openWith([preset({ id: "c1", game_id: null, title: "커피" })])

    await waitFor(() => expect(presetSelect()).toBeTruthy())
    expect(from).toHaveBeenCalledWith("user_expense_presets")
    fireEvent.click(presetSelect()!)
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["커피 (11,000원)"])
  })

  it("shows common presets and the selected game's presets only", async () => {
    await openWith([
      preset({ id: "common", game_id: null, title: "공통 커피" }),
      preset({ id: "g1p", game_id: "g1", title: "게임1 패스" }),
      preset({ id: "g2p", game_id: "g2", title: "게임2 패스" }),
    ])
    await waitFor(() => expect(presetSelect()).toBeTruthy())
    fireEvent.click(presetSelect()!)
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["공통 커피 (11,000원)"])
    fireEvent.click(presetSelect()!)

    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    fireEvent.click(presetSelect()!)
    await waitFor(() => {
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
        "공통 커피 (11,000원)",
        "게임1 패스 (11,000원)",
      ])
    })
  })

  it("fills every form field when a preset is selected from the dropdown", async () => {
    await openWith([preset()])
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    await selectPresetOption("월간 패스")

    expect((screen.getByLabelText("항목명") as HTMLInputElement).value).toBe("월간 패스")
    expect((screen.getByLabelText("카테고리") as HTMLSelectElement).value).toBe("게임")
    expect((screen.getByLabelText("게임") as HTMLSelectElement).value).toBe("g1")
    expect((screen.getByLabelText("정가 (원)") as HTMLInputElement).value).toBe("11000")
    expect((screen.getByLabelText("결제 플랫폼") as HTMLSelectElement).value).toBe("GALAXY_STORE")
    expect(screen.getByText("실결제액: 11,000 원")).toBeTruthy()
  })

  it("applies a non-game preset by clearing the game and using OTHER platform", async () => {
    await openWith([preset({ id: "food", title: "점심", category: "식비", game_id: null, original_price: 9000, payment_method: "WALLET", point_platform: null, deduct_from_asset: true })])
    await selectPresetOption("점심")

    expect((screen.getByLabelText("카테고리") as HTMLSelectElement).value).toBe("식비")
    expect(screen.queryByLabelText("게임")).toBeNull()
    expect((screen.getByLabelText("정가 (원)") as HTMLInputElement).value).toBe("9000")
    expect((screen.getByLabelText("결제 플랫폼") as HTMLSelectElement).value).toBe("OTHER")
  })

  it("deletes the selected preset with the delete button", async () => {
    await openWith([preset({ id: "c1", game_id: null, title: "커피" })])
    await selectPresetOption("커피")
    fireEvent.click(await screen.findByRole("button", { name: "커피 프리셋 삭제" }))

    await waitFor(() => expect(presetSelect()).toBeNull())
    expect(presetDelete).toHaveBeenCalledTimes(1)
    expect(presetDelete.mock.results[0].value.eq).toHaveBeenCalledWith("id", "c1")
  })

  it("keeps the preset and shows an error when deleting fails", async () => {
    presetDelete.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: { message: "denied" } }) })
    await openWith([preset({ id: "c1", game_id: null, title: "커피" })])
    await selectPresetOption("커피")
    fireEvent.click(await screen.findByRole("button", { name: "커피 프리셋 삭제" }))

    expect((await screen.findByRole("alert")).textContent).toContain("프리셋을 삭제하지 못했습니다")
    expect(presetSelect()).toBeTruthy()
  })

  it("blocks deleting while offline", async () => {
    await openWith([preset({ id: "c1", game_id: null, title: "커피" })])
    await selectPresetOption("커피")
    const remove = await screen.findByRole("button", { name: "커피 프리셋 삭제" })
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    fireEvent.click(remove)

    expect((await screen.findByRole("alert")).textContent).toContain("오프라인")
    expect(presetDelete).not.toHaveBeenCalled()
  })

  it("saves the current input as a preset and refreshes the dropdown", async () => {
    await openWith([])
    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "식비" } })
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "  점심  " } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "9000" } })
    presetResult.current = { data: [preset({ id: "new", title: "점심", category: "식비", game_id: null, original_price: 9000, payment_method: "WALLET", point_platform: null, deduct_from_asset: true })], error: null }

    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))

    await waitFor(() => expect(presetInsert).toHaveBeenCalledTimes(1))
    expect(presetInsert).toHaveBeenCalledWith({
      user_id: "u1",
      title: "점심",
      category: "식비",
      game_id: null,
      original_price: 9000,
      payment_method: "WALLET",
      point_platform: null,
      deduct_from_asset: true,
      sort_order: 0,
    })
    expect(await screen.findByText("프리셋을 저장했습니다.")).toBeTruthy()
    await waitFor(() => expect(presetSelect()).toBeTruthy())
  })

  it("stores the selected game and store platform for a game preset", async () => {
    await openWith([])
    fireEvent.change(screen.getByLabelText("게임"), { target: { value: "g1" } })
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "월간 패스" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "11000" } })
    fireEvent.change(screen.getByLabelText("결제 플랫폼"), { target: { value: "GALAXY_STORE" } })
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))

    await waitFor(() => expect(presetInsert).toHaveBeenCalledWith(expect.objectContaining({
      category: "게임",
      game_id: "g1",
      original_price: 11000,
      point_platform: "GALAXY_STORE",
    })))
  })

  it("rejects an empty title or an invalid amount before inserting", async () => {
    await openWith([])
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))
    expect((await screen.findByRole("alert")).textContent).toContain("항목명")

    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "커피" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "-5" } })
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("0원 이상"))
    expect(presetInsert).not.toHaveBeenCalled()
  })

  it("blocks saving when 20 presets already exist, without calling the server", async () => {
    await openWith(Array.from({ length: 20 }, (_, i) => preset({ id: `p${i}`, game_id: null, title: `프리셋${i}` })))
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "스물한 번째" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "1000" } })
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))

    expect((await screen.findByRole("alert")).textContent).toContain("최대 20개")
    expect(presetInsert).not.toHaveBeenCalled()
  })

  it("shows the limit message when the DB trigger rejects the insert (23514)", async () => {
    presetInsert.mockResolvedValue({ error: { code: "23514", message: "limit" } })
    await openWith([])
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "커피" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "4500" } })
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))

    expect((await screen.findByRole("alert")).textContent).toContain("최대 20개")
  })

  it("blocks saving while offline", async () => {
    await openWith([])
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "커피" } })
    fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "4500" } })
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    fireEvent.click(screen.getByRole("button", { name: "프리셋 저장" }))

    await waitFor(() => expect(presetInsert).not.toHaveBeenCalled())
  })

  it.each(["42P01", "PGRST205"])("hides the preset section without an error when the table is missing (%s)", async (code) => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    presetResult.current = { data: [], error: { code, message: "missing" } }
    render(<ExpenseModal open onOpenChange={vi.fn()} />)
    await waitForGameLoaded()

    await waitFor(() => expect(screen.queryByTestId("expense-presets")).toBeNull())
    expect(screen.getByLabelText("항목명")).toBeTruthy()
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it("does not show presets when paying or editing a planned expense", async () => {
    presetResult.current = { data: [preset()], error: null }
    const { rerender } = render(
      <ExpenseModal open onOpenChange={vi.fn()} plannedExpense={{ id: "e1", title: "예정 항목", original_price: 5000 }} />,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId("expense-presets")).toBeNull()
    expect(from).not.toHaveBeenCalledWith("user_expense_presets")

    rerender(
      <ExpenseModal open onOpenChange={vi.fn()} plannedExpense={null} editingExpense={{ id: "e2", title: "수정 항목", original_price: 5000 }} />,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId("expense-presets")).toBeNull()
  })
})
