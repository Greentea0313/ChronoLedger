import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { StoreWalletWidget } from "./store-wallet-widget"

const { from, rpc, useAuth } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))

interface MockQuery {
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  in: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
}

describe("StoreWalletWidget", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
    useAuth.mockReturnValue({ user: { id: "u1" } })
    const q: MockQuery = {
      select: vi.fn(),
      eq: vi.fn(),
      in: vi.fn(),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    }
    q.select.mockReturnValue(q)
    q.in.mockReturnValue(q)
    // store_wallets query resolves on eq("user_id", user.id)
    q.eq.mockImplementation((col: string) => {
      if (col === "user_id" && q.order.mock.calls.length === 0) {
        return Promise.resolve({
          data: [
            { platform: "GOOGLE_PLAY", current_balance: 1200, earn_rate: 0.1, user_tier: "BRONZE" },
            { platform: "GALAXY_STORE", current_balance: 300, earn_rate: 1, user_tier: null },
            { platform: "NAVER_PAY", current_balance: 45000, earn_rate: 0, user_tier: null },
          ],
          error: null,
        })
      }
      return q
    })
    from.mockImplementation((table: string) => {
      if (table === "store_point_transactions") {
        const transQ: MockQuery = {
          select: vi.fn(),
          eq: vi.fn(),
          in: vi.fn(),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }
        transQ.select.mockReturnValue(transQ)
        transQ.eq.mockReturnValue(transQ)
        transQ.in.mockReturnValue(transQ)
        return transQ
      }
      return q
    })
    rpc.mockResolvedValue({ data: 1215, error: null })
  })

  afterEach(() => {
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  it("shows balances and saves Google tier with its official rate", async () => {
    const onChanged = vi.fn()
    render(<StoreWalletWidget onChanged={onChanged} />)
    expect(await screen.findByText("1,200 P")).toBeTruthy()
    expect(screen.getByText("45,000 원")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Google Play 등급"), { target: { value: "GOLD" } })
    fireEvent.click(screen.getByRole("button", { name: "Google 등급 저장" }))

    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith("update_store_wallet_settings", { p_platform: "GOOGLE_PLAY", p_tier: "GOLD", p_earn_rate: 0.13 })
  })

  it("saves Galaxy Store tier with its official rate", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("Galaxy Store 포인트 잔액")

    fireEvent.change(screen.getByLabelText("Galaxy Store 등급"), { target: { value: "PRESTIGE" } })
    fireEvent.click(screen.getByRole("button", { name: "Galaxy 등급 저장" }))

    await waitFor(() => expect(rpc).toHaveBeenCalledWith("update_store_wallet_settings", { p_platform: "GALAXY_STORE", p_tier: "PRESTIGE", p_earn_rate: 1.1 }))
  })

  it("defaults to add tab, previews resulting balance, and calls add_wallet_balance for store points (131-3)", async () => {
    const onChanged = vi.fn()
    render(<StoreWalletWidget onChanged={onChanged} />)
    await screen.findByText("1,200 P")

    const addTab = screen.getByRole("tab", { name: "포인트/잔액 추가" })
    const adjustTab = screen.getByRole("tab", { name: "목표 잔액 맞추기" })
    expect(addTab.getAttribute("aria-selected")).toBe("true")
    expect(adjustTab.getAttribute("aria-selected")).toBe("false")

    expect(screen.getByTestId("wallet-add-preview").textContent).toBe("현재 잔액: 1,200 P")

    fireEvent.change(screen.getByLabelText("추가할 포인트 (P)"), { target: { value: "15" } })
    expect(screen.getByTestId("wallet-add-preview").textContent).toBe("현재 1,200 P → 추가 후 1,215 P")

    fireEvent.change(screen.getByLabelText("메모 (선택)"), { target: { value: "주간 리워드" } })
    fireEvent.click(screen.getByRole("button", { name: "포인트 추가" }))

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("add_wallet_balance", {
        p_platform: "GOOGLE_PLAY",
        p_amount: 15,
        p_memo: "주간 리워드",
      }),
    )
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(screen.getByRole("status").textContent).toBe("Google Play에 15 P을(를) 추가했습니다.")
  })

  it("adds balance for Galaxy Store and Naver Pay with won unit label and null default memo (131-3)", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("45,000 원")

    fireEvent.change(screen.getByLabelText("지갑"), { target: { value: "NAVER_PAY" } })
    fireEvent.change(screen.getByLabelText("추가할 금액 (원)"), { target: { value: "3000" } })
    expect(screen.getByTestId("wallet-add-preview").textContent).toBe("현재 45,000 원 → 추가 후 48,000 원")

    fireEvent.click(screen.getByRole("button", { name: "잔액 추가" }))

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("add_wallet_balance", {
        p_platform: "NAVER_PAY",
        p_amount: 3000,
        p_memo: null,
      }),
    )
    expect(screen.getByRole("status").textContent).toBe("네이버페이에 3,000 원을(를) 추가했습니다.")

    fireEvent.change(screen.getByLabelText("지갑"), { target: { value: "GALAXY_STORE" } })
    fireEvent.change(screen.getByLabelText("추가할 포인트 (P)"), { target: { value: "50" } })
    expect(screen.getByTestId("wallet-add-preview").textContent).toBe("현재 300 P → 추가 후 350 P")
    fireEvent.click(screen.getByRole("button", { name: "포인트 추가" }))

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("add_wallet_balance", {
        p_platform: "GALAXY_STORE",
        p_amount: 50,
        p_memo: null,
      }),
    )
  })

  it("rejects empty, zero, negative, and decimal amounts in add tab without calling rpc (131-3)", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("1,200 P")

    const amountInput = screen.getByLabelText("추가할 포인트 (P)")
    const submitBtn = screen.getByRole("button", { name: "포인트 추가" })

    for (const invalidValue of ["", "0", "-10", "1.5"]) {
      fireEvent.change(amountInput, { target: { value: invalidValue } })
      fireEvent.click(submitBtn)
      expect(screen.getByRole("alert").textContent).toBe("추가할 포인트(또는 금액)는 1 이상의 정수로 입력해 주세요.")
      expect(screen.getByTestId("wallet-add-preview").textContent).toBe("현재 잔액: 1,200 P")
    }
    expect(rpc).not.toHaveBeenCalled()
  })

  it("blocks add_wallet_balance submission when offline (131-3)", async () => {
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    render(<StoreWalletWidget />)
    await screen.findByText("1,200 P")

    const submitBtn = screen.getByRole("button", { name: "포인트 추가" }) as HTMLButtonElement
    expect(submitBtn.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText("추가할 포인트 (P)"), { target: { value: "20" } })
    fireEvent.submit(submitBtn.closest("form") as HTMLFormElement)

    expect(screen.getByRole("alert").textContent).toBe(OFFLINE_WRITE_MESSAGE)
    expect(rpc).not.toHaveBeenCalled()
  })

  it("shows migration guidance and never falls back to adjust_wallet_balance on PGRST202/42883 (131-4)", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("1,200 P")

    for (const err of [
      { code: "PGRST202", message: "Could not find the function public.add_wallet_balance" },
      { code: "42883", message: "function add_wallet_balance(character varying, bigint, text) does not exist" },
    ]) {
      rpc.mockClear()
      rpc.mockResolvedValueOnce({ data: null, error: err })

      fireEvent.change(screen.getByLabelText("추가할 포인트 (P)"), { target: { value: "25" } })
      fireEvent.click(screen.getByRole("button", { name: "포인트 추가" }))

      expect((await screen.findByRole("alert")).textContent).toBe(
        "잔액 추가 기능 DB 마이그레이션이 아직 적용되지 않았습니다. 목표 잔액 맞추기 탭을 이용해 주세요.",
      )
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(rpc).toHaveBeenCalledWith("add_wallet_balance", {
        p_platform: "GOOGLE_PLAY",
        p_amount: 25,
        p_memo: null,
      })
      expect(rpc).not.toHaveBeenCalledWith("adjust_wallet_balance", expect.anything())
    }
  })

  it("keeps selected wallet across tabs and adjusts Galaxy Store to target balance with memo (131-3)", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("300 P")

    fireEvent.change(screen.getByLabelText("지갑"), { target: { value: "GALAXY_STORE" } })
    fireEvent.click(screen.getByRole("tab", { name: "목표 잔액 맞추기" }))

    expect((screen.getByLabelText("지갑") as HTMLButtonElement).value).toBe("GALAXY_STORE")
    fireEvent.change(screen.getByLabelText("목표 잔액 (P)"), { target: { value: "500" } })
    fireEvent.change(screen.getByLabelText("메모 (선택)"), { target: { value: "앱 잔액과 일치" } })
    fireEvent.click(screen.getByRole("button", { name: "잔액 보정" }))

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("adjust_wallet_balance", {
        p_platform: "GALAXY_STORE",
        p_target_balance: 500,
        p_memo: "앱 잔액과 일치",
      }),
    )
  })

  it("adjusts Naver Pay balance with won unit label in adjust tab", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("45,000 원")

    fireEvent.click(screen.getByRole("tab", { name: "목표 잔액 맞추기" }))
    fireEvent.change(screen.getByLabelText("지갑"), { target: { value: "NAVER_PAY" } })
    fireEvent.change(screen.getByLabelText("목표 잔액 (원)"), { target: { value: "60000" } })
    fireEvent.change(screen.getByLabelText("메모 (선택)"), { target: { value: "계좌 충전 잔액 동기화" } })
    fireEvent.click(screen.getByRole("button", { name: "잔액 보정" }))

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("adjust_wallet_balance", {
        p_platform: "NAVER_PAY",
        p_target_balance: 60000,
        p_memo: "계좌 충전 잔액 동기화",
      }),
    )
  })

  it("opens the manual history modal when clicking the [수동 내역 보기] button", async () => {
    render(<StoreWalletWidget />)
    await screen.findByText("45,000 원")

    const historyBtn = screen.getByRole("button", { name: /수동 내역 보기/i })
    expect(historyBtn).toBeTruthy()
    fireEvent.click(historyBtn)

    expect(await screen.findByText("포인트/페이 수동 내역")).toBeTruthy()
  })
})
