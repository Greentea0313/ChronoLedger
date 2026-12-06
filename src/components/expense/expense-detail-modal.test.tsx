import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ExpenseDetailModal, type ExpenseDetail } from "./expense-detail-modal"

const { rpc, from, rollbackIntervalSubscriptionExpense, useAuth } = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  rollbackIntervalSubscriptionExpense: vi.fn().mockResolvedValue(true),
  useAuth: vi.fn().mockReturnValue({ user: { id: "user-123" } }),
}))
vi.mock("@/lib/supabase/client", () => ({ supabase: { rpc, from } }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/subscription-sync", () => ({ rollbackIntervalSubscriptionExpense }))

const confirmed: ExpenseDetail = {
  id: "e1",
  title: "패키지",
  status: "CONFIRMED",
  target_date: "2026-10-08",
  original_price: 119000,
  point_discount_amount: 5000,
  used_points: 250,
  earned_points: 228,
  final_amount: 114000,
}

describe("ExpenseDetailModal", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    from.mockImplementation(() => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        then: (resolve: (value: { data: unknown[]; error: null }) => void) =>
          Promise.resolve({ data: [], error: null }).then(resolve),
      }
      return chain
    })
  })

  it("refunds a confirmed payment after confirmation", async () => {
    rpc.mockResolvedValue({ error: null })
    const onRefunded = vi.fn()
    render(<ExpenseDetailModal expense={confirmed} onOpenChange={vi.fn()} onRefunded={onRefunded} />)

    fireEvent.click(screen.getByRole("button", { name: "결제 취소" }))
    expect(rpc).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "취소 확정" }))

    await waitFor(() => expect(onRefunded).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("refund_expense_payment", { p_expense_id: "e1" })
  })

  it("shows a rejection message when earned points were already spent", async () => {
    rpc.mockResolvedValue({ error: { message: "적립 포인트를 이미 사용하여 환불을 진행할 수 없습니다." } })
    const onRefunded = vi.fn()
    render(<ExpenseDetailModal expense={confirmed} onOpenChange={vi.fn()} onRefunded={onRefunded} />)

    fireEvent.click(screen.getByRole("button", { name: "결제 취소" }))
    fireEvent.click(screen.getByRole("button", { name: "취소 확정" }))

    expect((await screen.findByRole("alert")).textContent).toContain("이미 사용")
    expect(onRefunded).not.toHaveBeenCalled()
  })

  it("offers no refund action for planned or cancelled expenses", () => {
    render(<ExpenseDetailModal expense={{ ...confirmed, status: "PLANNED" }} onOpenChange={vi.fn()} />)
    expect(screen.queryByRole("button", { name: "결제 취소" })).toBeNull()
  })

  it("renders NAVER_PAY label and tailored refund confirmation message", () => {
    const naverExpense: ExpenseDetail = {
      ...confirmed,
      payment_method: "NAVER_PAY",
    }
    render(<ExpenseDetailModal expense={naverExpense} onOpenChange={vi.fn()} />)
    expect(screen.getByText("네이버페이")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "결제 취소" }))
    expect(screen.getByText("결제 금액을 네이버페이 머니 잔액으로 전액 환불합니다. 계속할까요?")).toBeTruthy()
  })

  it("allows updating metadata (title, category, memo) for confirmed expenses", async () => {
    rpc.mockResolvedValue({ error: null })
    const onUpdated = vi.fn()
    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "기타", memo: null, target_date: "2026-10-08" }}
        onOpenChange={vi.fn()}
        onUpdated={onUpdated}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    expect(screen.getByText("지출 정보 수정")).toBeTruthy()

    const titleInput = screen.getByLabelText("항목명")
    fireEvent.change(titleInput, { target: { value: "패키지 (수정됨)" } })

    const categorySelect = screen.getByLabelText("카테고리")
    fireEvent.change(categorySelect, { target: { value: "식비" } })

    const memoTextarea = screen.getByLabelText("메모")
    fireEvent.change(memoTextarea, { target: { value: "저녁 회식 결제" } })

    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("update_confirmed_expense_metadata", {
      p_expense_id: "e1",
      p_title: "패키지 (수정됨)",
      p_category: "식비",
      p_memo: "저녁 회식 결제",
      p_target_date: "2026-10-08",
      p_game_id: null,
      p_pickup_schedule_id: null,
      p_update_links: true,
    })
  })

  it("inserts a tab character instead of moving focus when Tab is pressed in the memo field", () => {
    render(<ExpenseDetailModal expense={confirmed} onOpenChange={vi.fn()} />)

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    const memoTextarea = screen.getByLabelText("메모") as HTMLTextAreaElement
    fireEvent.change(memoTextarea, { target: { value: "ab" } })
    memoTextarea.focus()
    memoTextarea.setSelectionRange(1, 1)

    const notPrevented = fireEvent.keyDown(memoTextarea, { key: "Tab" })

    expect(notPrevented).toBe(false)
    expect(memoTextarea.value).toBe("a	b")
    expect(document.activeElement).toBe(memoTextarea)
  })

  it("allows updating target_date for confirmed expenses", async () => {
    rpc.mockResolvedValue({ error: null })
    const onUpdated = vi.fn()
    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "기타", memo: null, target_date: "2026-10-08" }}
        onOpenChange={vi.fn()}
        onUpdated={onUpdated}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    const dateInput = screen.getByLabelText("결제일")
    fireEvent.change(dateInput, { target: { value: "2026-10-05" } })

    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("update_confirmed_expense_metadata", expect.objectContaining({
      p_expense_id: "e1",
      p_target_date: "2026-10-05",
    }))
  })

  it("validates empty title when saving metadata edit", async () => {
    render(<ExpenseDetailModal expense={confirmed} onOpenChange={vi.fn()} />)

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    const titleInput = screen.getByLabelText("항목명")
    fireEvent.change(titleInput, { target: { value: "   " } })

    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    expect((await screen.findByRole("alert")).textContent).toContain("항목명을 입력해 주세요.")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("누적 충전형 구독 지출 환불 시 클라이언트가 rollbackIntervalSubscriptionExpense를 호출하지 않는다 (R107-C)", async () => {
    rpc.mockResolvedValue({ error: null })
    const intervalExpense: ExpenseDetail = {
      ...confirmed,
      template_id: "tpl-interval-1",
    }
    const onRefunded = vi.fn()
    render(<ExpenseDetailModal expense={intervalExpense} onOpenChange={vi.fn()} onRefunded={onRefunded} />)

    fireEvent.click(screen.getByRole("button", { name: "결제 취소" }))
    fireEvent.click(screen.getByRole("button", { name: "취소 확정" }))

    await waitFor(() => expect(onRefunded).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("refund_expense_payment", { p_expense_id: "e1" })
    expect(rollbackIntervalSubscriptionExpense).not.toHaveBeenCalled()
  })

  it("auto_confirmed_at이 있는 지출에는 자동 확정 배지를 표시하고 없으면 숨긴다 (R107-C)", () => {
    const { rerender } = render(
      <ExpenseDetailModal
        expense={{ ...confirmed, auto_confirmed_at: "2026-10-08T00:00:00Z" }}
        onOpenChange={vi.fn()}
      />,
    )
    expect(screen.getByTestId("auto-confirmed-badge").textContent).toBe("자동 확정")

    rerender(<ExpenseDetailModal expense={{ ...confirmed, auto_confirmed_at: null }} onOpenChange={vi.fn()} />)
    expect(screen.queryByTestId("auto-confirmed-badge")).toBeNull()
  })

  it("shows the linked pickup under the game row (K7)", () => {
    render(<ExpenseDetailModal expense={{ ...confirmed, gameName: "테스트 게임", pickupTitle: "신규 캐릭터 픽업" }} onOpenChange={vi.fn()} />)
    expect(screen.getByText("연결된 픽업")).toBeTruthy()
    expect(screen.getByText("신규 캐릭터 픽업")).toBeTruthy()
  })

  it("hides the pickup row when the expense has no linked pickup", () => {
    render(<ExpenseDetailModal expense={{ ...confirmed, gameName: "테스트 게임" }} onOpenChange={vi.fn()} />)
    expect(screen.queryByText("연결된 픽업")).toBeNull()
  })

  it("drops legacy [PICKUPS:...] tags from the memo when saving metadata (136-4)", async () => {
    rpc.mockResolvedValue({ error: null })
    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "게임", memo: "[구글 부스트: 2배] 사용자 메모 [PICKUPS:p1,p2]" }}
        onOpenChange={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    expect((screen.getByLabelText("메모") as HTMLTextAreaElement).value).toBe("[구글 부스트: 2배] 사용자 메모")
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(rpc).toHaveBeenCalledWith("update_confirmed_expense_metadata", expect.objectContaining({
      p_expense_id: "e1",
      p_memo: "[구글 부스트: 2배] 사용자 메모",
    })))
  })

  it("게임 카테고리 사후 수정 시 종료된 과거 픽업도 같은 버전 내면 후보로 표시하고 저장 시 8인자 RPC·읽기 뷰에 반영한다 (137-7)", async () => {
    rpc.mockResolvedValue({ error: null })
    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        const chain = {
          select: () => chain,
          eq: () =>
            Promise.resolve({
              data: [
                { game_id: "g1", games: { id: "g1", name: "원신" } },
                { game_id: "g2", games: { id: "g2", name: "스타레일" } },
              ],
              error: null,
            }),
        }
        return chain
      }
      if (table === "game_schedules") {
        const chain = {
          select: () => chain,
          eq: (_col: string, val: string) => ({
            in: () =>
              Promise.resolve({
                data:
                  val === "g1"
                    ? [
                        {
                          id: "v1",
                          game_id: "g1",
                          title: "5.0 버전",
                          schedule_type: "VERSION",
                          start_date: "2024-08-28",
                          end_date: "2024-10-08",
                        },
                        {
                          id: "p1",
                          game_id: "g1",
                          title: "전반 픽업 (종료됨)",
                          schedule_type: "PICKUP",
                          start_date: "2024-08-28",
                          end_date: "2024-09-17",
                        },
                        {
                          id: "p2",
                          game_id: "g1",
                          title: "후반 픽업 (종료됨)",
                          schedule_type: "PICKUP",
                          start_date: "2024-09-17",
                          end_date: "2024-10-08",
                        },
                      ]
                    : [],
                error: null,
              }),
          }),
        }
        return chain
      }
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }
    })

    const expenseItem: ExpenseDetail = {
      ...confirmed,
      category: "게임",
      target_date: "2024-09-20",
      game_id: null,
      pickup_schedule_id: null,
    }
    const onUpdated = vi.fn()
    render(<ExpenseDetailModal expense={expenseItem} onOpenChange={vi.fn()} onUpdated={onUpdated} />)

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))

    const gameSelect = (await screen.findByLabelText("게임")) as HTMLButtonElement
    fireEvent.click(gameSelect)
    fireEvent.click(await screen.findByRole("option", { name: "원신" }))

    const pickupSelect = (await screen.findByLabelText("연결된 픽업 일정")) as HTMLButtonElement
    fireEvent.click(pickupSelect)
    expect(screen.queryByRole("option", { name: /전반 픽업 \(종료됨\)/ })).toBeNull()
    fireEvent.click(await screen.findByRole("option", { name: /후반 픽업 \(종료됨\)/ }))
    expect(pickupSelect.getAttribute("value")).toBe("p2")

    // 게임 변경 시 픽업 선택 초기화
    fireEvent.click(gameSelect)
    fireEvent.click(await screen.findByRole("option", { name: "스타레일" }))
    await waitFor(() => {
      expect(screen.getByLabelText("연결된 픽업 일정").getAttribute("value")).toBe("")
    })

    // 다시 원신 선택 후 후반 픽업 연결 저장
    fireEvent.click(gameSelect)
    fireEvent.click(await screen.findByRole("option", { name: "원신" }))
    fireEvent.click(screen.getByLabelText("연결된 픽업 일정"))
    fireEvent.click(await screen.findByRole("option", { name: /후반 픽업 \(종료됨\)/ }))
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("update_confirmed_expense_metadata", {
      p_expense_id: "e1",
      p_title: "패키지",
      p_category: "게임",
      p_memo: null,
      p_target_date: "2024-09-20",
      p_game_id: "g1",
      p_pickup_schedule_id: "p2",
      p_update_links: true,
    })

    // 읽기 뷰에 즉시 반영
    expect(screen.getByText("원신")).toBeTruthy()
    expect(screen.getByText("후반 픽업 (종료됨)")).toBeTruthy()
  })

  it("template_id 보유 지출은 게임 선택을 비활성 고정한다 (137-7)", async () => {
    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        const chain = {
          select: () => chain,
          eq: () =>
            Promise.resolve({
              data: [{ game_id: "g1", games: { id: "g1", name: "원신" } }],
              error: null,
            }),
        }
        return chain
      }
      return { select: () => ({ eq: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }) }
    })

    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "게임", template_id: "tpl-1", game_id: "g1", gameName: "원신" }}
        onOpenChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    const gameSelect = (await screen.findByLabelText("게임")) as HTMLSelectElement
    expect(gameSelect.disabled).toBe(true)
    expect(screen.getByText("정기 구독으로 생성된 지출은 소속 게임을 변경할 수 없습니다.")).toBeTruthy()
  })

  it("template_id 지출을 비게임 카테고리로 바꿔도 기존 게임 ID를 RPC에 전달한다 (R137-REV-002)", async () => {
    rpc.mockResolvedValue({ error: null })
    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        const chain = {
          select: () => chain,
          eq: () => Promise.resolve({ data: [{ game_id: "g1", games: { id: "g1", name: "원신" } }], error: null }),
        }
        return chain
      }
      return { select: () => ({ eq: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }) }
    })

    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "게임", template_id: "tpl-1", game_id: "g1", gameName: "원신", pickup_schedule_id: "p1" }}
        onOpenChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "정기 구독" } })
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "구독 항목 수정" } })
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(rpc).toHaveBeenCalledWith("update_confirmed_expense_metadata", expect.objectContaining({
      p_category: "정기 구독",
      p_game_id: "g1",
      p_pickup_schedule_id: null,
      p_update_links: true,
    })))
  })

  it("8인자 RPC 미적용 오류 시 링크 변경은 안내 오류를 표시하고, 기존 4필드 수정은 5인자로 폴백 저장한다 (137-8)", async () => {
    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        const chain = {
          select: () => chain,
          eq: () =>
            Promise.resolve({
              data: [{ game_id: "g1", games: { id: "g1", name: "원신" } }],
              error: null,
            }),
        }
        return chain
      }
      return { select: () => ({ eq: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }) }
    })

    // 1) 링크 변경 시 42883/PGRST202 → 안내 오류 표시
    rpc.mockResolvedValueOnce({
      error: { code: "PGRST202", message: "Could not find the function public.update_confirmed_expense_metadata" },
    })
    const onUpdated = vi.fn()
    const { unmount } = render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "게임", game_id: null, pickup_schedule_id: null }}
        onOpenChange={vi.fn()}
        onUpdated={onUpdated}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    fireEvent.click(await screen.findByLabelText("게임"))
    fireEvent.click(await screen.findByRole("option", { name: "원신" }))
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    expect((await screen.findByRole("alert")).textContent).toContain("DB 업데이트(R137)")
    expect(onUpdated).not.toHaveBeenCalled()
    unmount()

    // 2) 링크 변경 없이 제목만 수정 시 5인자로 폴백 저장
    rpc.mockReset()
    rpc
      .mockResolvedValueOnce({
        error: { code: "PGRST202", message: "Could not find the function public.update_confirmed_expense_metadata" },
      })
      .mockResolvedValueOnce({ error: null })

    render(
      <ExpenseDetailModal
        expense={{ ...confirmed, category: "기타", memo: null, target_date: "2026-10-08" }}
        onOpenChange={vi.fn()}
        onUpdated={onUpdated}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "정보 수정" }))
    fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "제목만 수정" } })
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1))
    expect(rpc).toHaveBeenNthCalledWith(2, "update_confirmed_expense_metadata", {
      p_expense_id: "e1",
      p_title: "제목만 수정",
      p_category: "기타",
      p_memo: null,
      p_target_date: "2026-10-08",
    })
  })
})
