import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  addDays,
  createNextIntervalSubscriptionExpense,
  rollbackIntervalSubscriptionExpense,
  ensureMonthlySubscriptionExpenses,
} from "./subscription-sync"

const { from, rpc } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: { from, rpc },
}))

// R107-A-CLEANUP: a missing RPC (PGRST202/42883) is handled like any other error, never by writing rows from the client.
const RPC_ERRORS = [
  { code: "PGRST202", message: "Could not find the function in the schema cache" },
  { code: "42883", message: "function does not exist" },
  { code: "42501", message: "insufficient privilege" },
]

describe("subscription-sync", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, "warn").mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe("addDays", () => {
    it("정확히 30일을 더한 날짜 문자열을 반환한다", () => {
      expect(addDays("2026-10-01", 30)).toBe("2026-10-31")
      expect(addDays("2026-10-15", 30)).toBe("2026-11-14")
      expect(addDays("2026-02-01", 30)).toBe("2026-03-03")
    })
  })

  describe("createNextIntervalSubscriptionExpense", () => {
    it("advance_interval_subscription RPC만 호출한다", async () => {
      rpc.mockResolvedValueOnce({ data: true, error: null })

      const success = await createNextIntervalSubscriptionExpense({
        templateId: "tpl-1",
        originalTargetDate: "2026-10-25",
        paymentDate: "2026-10-15",
      })

      expect(success).toBe(true)
      expect(rpc).toHaveBeenCalledWith("advance_interval_subscription", {
        p_template_id: "tpl-1",
        p_original_target_date: "2026-10-25",
        p_payment_date: "2026-10-15",
      })
      expect(from).not.toHaveBeenCalled()
    })

    it("originalTargetDate가 없으면 p_original_target_date로 null을 전달하고 RPC false를 반환한다", async () => {
      rpc.mockResolvedValueOnce({ data: false, error: null })

      const success = await createNextIntervalSubscriptionExpense({ templateId: "tpl-1", paymentDate: "2026-10-15" })

      expect(success).toBe(false)
      expect(rpc).toHaveBeenCalledWith("advance_interval_subscription", {
        p_template_id: "tpl-1",
        p_original_target_date: null,
        p_payment_date: "2026-10-15",
      })
    })

    it.each(RPC_ERRORS)("RPC 오류($code)는 직접 쓰기 없이 비차단 false를 반환한다", async (error) => {
      rpc.mockResolvedValueOnce({ data: null, error })

      expect(await createNextIntervalSubscriptionExpense({ templateId: "tpl-1", paymentDate: "2026-10-15" })).toBe(false)
      expect(from).not.toHaveBeenCalled()
      expect(console.warn).toHaveBeenCalled()
    })
  })

  describe("rollbackIntervalSubscriptionExpense", () => {
    it("rollback_interval_subscription RPC만 호출한다", async () => {
      rpc.mockResolvedValueOnce({ data: true, error: null })

      expect(await rollbackIntervalSubscriptionExpense({ expenseId: "exp-refunded-1" })).toBe(true)
      expect(rpc).toHaveBeenCalledWith("rollback_interval_subscription", { p_expense_id: "exp-refunded-1" })
      expect(from).not.toHaveBeenCalled()
    })

    it.each(RPC_ERRORS)("RPC 오류($code)는 직접 쓰기 없이 비차단 false를 반환한다", async (error) => {
      rpc.mockResolvedValueOnce({ data: null, error })

      expect(await rollbackIntervalSubscriptionExpense({ expenseId: "exp-1" })).toBe(false)
      expect(from).not.toHaveBeenCalled()
      expect(console.warn).toHaveBeenCalled()
    })
  })

  describe("ensureMonthlySubscriptionExpenses", () => {
    it("ensure_subscription_expenses RPC만 호출하고 생성 건수를 반환한다", async () => {
      rpc.mockResolvedValueOnce({ data: 3, error: null })

      expect(await ensureMonthlySubscriptionExpenses()).toBe(3)
      expect(rpc).toHaveBeenCalledTimes(1)
      expect(rpc).toHaveBeenCalledWith("ensure_subscription_expenses")
      expect(from).not.toHaveBeenCalled()
    })

    it.each(RPC_ERRORS)("RPC 오류($code)는 직접 쓰기 없이 비차단 0을 반환한다", async (error) => {
      rpc.mockResolvedValueOnce({ data: null, error })

      expect(await ensureMonthlySubscriptionExpenses()).toBe(0)
      expect(from).not.toHaveBeenCalled()
      expect(console.warn).toHaveBeenCalled()
    })
  })
})
