import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { StoreWalletAdjustHistoryModal } from "./store-wallet-adjust-history-modal"

const { from, useAuth } = vi.hoisted(() => ({ from: vi.fn(), useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))

interface MockQuery {
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  in: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
}

describe("StoreWalletAdjustHistoryModal", () => {
  let mockQuery: MockQuery

  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({ user: { id: "user-123" } })

    const q: MockQuery = {
      select: vi.fn(),
      eq: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
    }
    q.select.mockReturnValue(q)
    q.eq.mockReturnValue(q)
    q.in.mockReturnValue(q)
    mockQuery = q
    from.mockReturnValue(mockQuery)
  })

  it("queries both MANUAL_ADJUST and MANUAL_ADD and renders empty state when none exist (131-5)", async () => {
    mockQuery.order.mockResolvedValue({ data: [], error: null })

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={vi.fn()} />)

    expect(screen.getByText("포인트/페이 수동 내역")).toBeTruthy()
    expect(await screen.findByText("수동 추가·보정 내역이 없습니다.")).toBeTruthy()
    expect(mockQuery.in).toHaveBeenCalledWith("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"])
  })

  it("renders MANUAL_ADD and MANUAL_ADJUST records with distinct badges, suffixes, and default memos (131-5)", async () => {
    mockQuery.order.mockResolvedValue({
      data: [
        {
          id: "rec-add-1",
          platform: "GOOGLE_PLAY",
          transaction_type: "MANUAL_ADD",
          amount: 15,
          balance_after: 1215,
          memo: "주간 리워드",
          created_at: "2026-10-14T13:00:00Z",
        },
        {
          id: "rec-add-2",
          platform: "NAVER_PAY",
          transaction_type: "MANUAL_ADD",
          amount: 3000,
          balance_after: 48000,
          memo: null,
          created_at: "2026-10-14T12:30:00Z",
        },
        {
          id: "rec-adj-1",
          platform: "GOOGLE_PLAY",
          transaction_type: "MANUAL_ADJUST",
          amount: 500,
          balance_after: 1500,
          memo: "구글 플레이 잔액 정산",
          created_at: "2026-10-14T12:00:00Z",
        },
        {
          id: "rec-adj-2",
          platform: "NAVER_PAY",
          transaction_type: "MANUAL_ADJUST",
          amount: -10000,
          balance_after: 40000,
          memo: null,
          created_at: "2026-10-14T11:00:00Z",
        },
      ],
      error: null,
    })

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={vi.fn()} />)

    expect(await screen.findByText("주간 리워드")).toBeTruthy()
    expect(screen.getByText("+15 P")).toBeTruthy()
    expect(screen.getByText("추가 후 1,215 P")).toBeTruthy()

    expect(screen.getByText("수동 잔액 추가")).toBeTruthy()
    expect(screen.getByText("+3,000 원")).toBeTruthy()
    expect(screen.getByText("추가 후 48,000 원")).toBeTruthy()

    expect(screen.getByText("구글 플레이 잔액 정산")).toBeTruthy()
    expect(screen.getByText("+500 P")).toBeTruthy()
    expect(screen.getByText("보정 후 1,500 P")).toBeTruthy()

    expect(screen.getByText("수동 잔액 보정")).toBeTruthy()
    expect(screen.getByText("-10,000 원")).toBeTruthy()
    expect(screen.getByText("보정 후 40,000 원")).toBeTruthy()

    expect(screen.getAllByText("추가")).toHaveLength(2)
    expect(screen.getAllByText("보정")).toHaveLength(2)
  })

  it("filters records by platform when clicking platform filter tabs", async () => {
    mockQuery.order.mockResolvedValue({ data: [], error: null })

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={vi.fn()} />)

    await screen.findByText("포인트/페이 수동 내역")

    const naverPayFilter = screen.getByRole("button", { name: "네이버페이" })
    fireEvent.click(naverPayFilter)

    await waitFor(() => {
      expect(mockQuery.eq).toHaveBeenCalledWith("platform", "NAVER_PAY")
    })
  })

  it("calls onOpenChange(false) when clicking the close button", async () => {
    mockQuery.order.mockResolvedValue({ data: [], error: null })
    const onOpenChange = vi.fn()

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={onOpenChange} />)

    await screen.findByText("포인트/페이 수동 내역")

    const closeBtn = screen.getByRole("button", { name: "닫기" })
    fireEvent.click(closeBtn)

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("handles fetch errors gracefully with a retry button", async () => {
    mockQuery.order.mockResolvedValueOnce({
      data: null,
      error: new Error("Network error"),
    })

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={vi.fn()} />)

    expect(
      await screen.findByText("수동 내역을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."),
    ).toBeTruthy()

    mockQuery.order.mockResolvedValueOnce({
      data: [
        {
          id: "rec-3",
          platform: "GALAXY_STORE",
          transaction_type: "MANUAL_ADD",
          amount: 200,
          balance_after: 500,
          memo: "갤럭시 스토어 출석체크",
          created_at: "2026-10-14T10:00:00Z",
        },
      ],
      error: null,
    })

    const retryBtn = screen.getByRole("button", { name: "다시 시도" })
    fireEvent.click(retryBtn)

    expect(await screen.findByText("갤럭시 스토어 출석체크")).toBeTruthy()
    expect(screen.getByText("추가 후 500 P")).toBeTruthy()
  })

  it("paginates records by 5 items per page and navigates between pages", async () => {
    const mockRecords = Array.from({ length: 7 }, (_, i) => ({
      id: `rec-${i + 1}`,
      platform: "GOOGLE_PLAY",
      transaction_type: i % 2 === 0 ? "MANUAL_ADD" : "MANUAL_ADJUST",
      amount: (i + 1) * 100,
      balance_after: 1000 + (i + 1) * 100,
      memo: `수동 내역 ${i + 1}번`,
      created_at: `2026-10-14T${String(10 + i).padStart(2, "0")}:00:00Z`,
    }))

    mockQuery.order.mockResolvedValue({ data: mockRecords, error: null })

    render(<StoreWalletAdjustHistoryModal open={true} onOpenChange={vi.fn()} />)

    expect(await screen.findByText("수동 내역 1번")).toBeTruthy()
    expect(screen.getByText("수동 내역 5번")).toBeTruthy()
    expect(screen.queryByText("수동 내역 6번")).toBeNull()
    expect(screen.queryByText("수동 내역 7번")).toBeNull()

    expect(screen.getByTestId("adjust-pagination-info").textContent).toContain("총 7건 중 1 - 5건 (페이지 1 / 2)")

    const nextBtn = screen.getByRole("button", { name: "다음 페이지" }) as HTMLButtonElement
    expect(nextBtn.disabled).toBe(false)
    fireEvent.click(nextBtn)

    expect(await screen.findByText("수동 내역 6번")).toBeTruthy()
    expect(screen.getByText("수동 내역 7번")).toBeTruthy()
    expect(screen.queryByText("수동 내역 1번")).toBeNull()
    expect(screen.getByTestId("adjust-pagination-info").textContent).toContain("총 7건 중 6 - 7건 (페이지 2 / 2)")

    const prevBtn = screen.getByRole("button", { name: "이전 페이지" }) as HTMLButtonElement
    expect(prevBtn.disabled).toBe(false)
    fireEvent.click(prevBtn)

    expect(await screen.findByText("수동 내역 1번")).toBeTruthy()
    expect(screen.queryByText("수동 내역 6번")).toBeNull()
  })
})
