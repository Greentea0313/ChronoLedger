import { supabase } from "@/lib/supabase/client"

export type SubscriptionCycleType = "MONTHLY_DAY" | "INTERVAL_30" | "VERSION_PASS"

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() + days)
  const nextYear = date.getUTCFullYear()
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0")
  const nextDay = String(date.getUTCDate()).padStart(2, "0")
  return `${nextYear}-${nextMonth}-${nextDay}`
}

/**
 * 누적 충전형(INTERVAL_30) 구독 상품 결제 확정 시 다음 회차 예정(PLANNED) 지출을 생성합니다.
 * R107-A: 서버 RPC(`advance_interval_subscription`)를 호출합니다. 실패는 경고만 남기고 화면을 막지 않습니다.
 */
export async function createNextIntervalSubscriptionExpense({
  templateId,
  originalTargetDate,
  paymentDate,
}: {
  templateId: string
  originalTargetDate?: string | null
  paymentDate: string
}): Promise<boolean> {
  const { data, error } = await supabase.rpc("advance_interval_subscription", {
    p_template_id: templateId,
    p_original_target_date: originalTargetDate ?? null,
    p_payment_date: paymentDate,
  })

  if (!error) {
    return Boolean(data)
  }

  console.warn("누적 충전형 다음 회차 생성 RPC 실패 (비차단):", error)
  return false
}

/**
 * 누적 충전형(INTERVAL_30) 구독 지출 환불 시 다음 회차 예정(PLANNED) 지출의 예정일을 충전 일수만큼 차감(롤백)합니다.
 * R107-A: 서버 RPC(`rollback_interval_subscription`)를 호출합니다. 실패는 경고만 남기고 화면을 막지 않습니다.
 */
export async function rollbackIntervalSubscriptionExpense({ expenseId }: { expenseId: string }): Promise<boolean> {
  const { data, error } = await supabase.rpc("rollback_interval_subscription", {
    p_expense_id: expenseId,
  })

  if (!error) {
    return Boolean(data)
  }

  console.warn("누적 충전형 환불 롤백 RPC 실패 (비차단):", error)
  return false
}

/**
 * 활성 정기 구독 템플릿의 누락된 예정(PLANNED) 회차를 생성합니다.
 * R107-A: 서버 RPC(`ensure_subscription_expenses`, 서버 KST 기준)를 호출합니다. 실패는 경고만 남기고 화면을 막지 않습니다.
 */
export async function ensureMonthlySubscriptionExpenses(): Promise<number> {
  const { data, error } = await supabase.rpc("ensure_subscription_expenses")

  if (!error) {
    return typeof data === "number" ? data : 0
  }

  console.warn("구독 자동 생성 RPC 실패 (비차단):", error)
  return 0
}
