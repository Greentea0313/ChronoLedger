"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getBudgetDate } from "@/lib/budget-calculations"
import { supabase } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export interface PaymentPopupExpense {
  id: string
  title: string
  final_amount: number
  status: "PLANNED" | "CONFIRMED"
  dateTag?: string
}

export interface NotificationPopupProps {
  userId: string
  /** 알림의 `scheduled_for`(YYYY-MM-DD). */
  scheduledFor: string
  onNavigate: () => void
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}

export interface PaymentPopupDialogProps {
  open?: boolean
  title: string
  description: string
  rows: PaymentPopupExpense[] | null
  failed?: boolean
  emptyMessage: string
  navigateHref?: string
  onNavigate?: () => void
  onConfirmPlanned?: (expenseId: string) => void
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}

/** PLANNED 먼저, 같은 상태 안에서 금액 큰 순, 같으면 항목명 오름차순(R118 B3). */
export function sortPaymentPopupExpenses<T extends { title: string; final_amount: number; status: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.status !== b.status) return a.status === "PLANNED" ? -1 : 1
    if (a.final_amount !== b.final_amount) return b.final_amount - a.final_amount
    return a.title.localeCompare(b.title, "ko")
  })
}

export function formatPaymentDateTitle(scheduledFor: string): string {
  const [, month, day] = scheduledFor.split("-").map(Number)
  return `${month}월 ${day}일 결제 예정`
}

/** 결제 예정 알림(`EXPENSE_D1`·`EXPENSE_DUE_TODAY`) 팝업. 읽기 전용이며 열릴 때 1회만 조회함. */
export function NotificationPaymentPopup({ userId, scheduledFor, onNavigate, onClose, onCloseAutoFocus }: NotificationPopupProps) {
  const [rows, setRows] = useState<PaymentPopupExpense[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("expenses")
          .select("id, title, final_amount, status, target_date, end_date")
          .eq("user_id", userId)
          .or(`target_date.eq.${scheduledFor},end_date.eq.${scheduledFor}`)
          .in("status", ["PLANNED", "CONFIRMED"])
        if (cancelled) return
        if (error) {
          setFailed(true)
          return
        }
        // R156: a planned period is due on its end date, like the expense screens and the server notice.
        const dueRows = ((data ?? []) as (PaymentPopupExpense & { target_date: string; end_date: string | null })[]).filter(
          (row) => getBudgetDate(row) === scheduledFor,
        )
        setRows(sortPaymentPopupExpenses(dueRows))
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, scheduledFor])

  return (
    <PaymentPopupDialog
      title={formatPaymentDateTitle(scheduledFor)}
      description="알림 이후 바뀐 내용이 반영됨."
      rows={rows}
      failed={failed}
      emptyMessage="이 날짜에 남은 결제 예정이 없음."
      onNavigate={onNavigate}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}

/** 결제 예정 목록을 표시하는 읽기 전용 팝업 카드. 알림 팝업과 대시보드 주간 예정 지출에서 공용함. */
export function PaymentPopupDialog({
  open = true,
  title,
  description,
  rows,
  failed = false,
  emptyMessage,
  navigateHref,
  onNavigate,
  onConfirmPlanned,
  onClose,
  onCloseAutoFocus,
}: PaymentPopupDialogProps) {
  const plannedTotal = (rows ?? []).filter((r) => r.status === "PLANNED").reduce((sum, r) => sum + r.final_amount, 0)

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {failed ? (
          <p role="alert" className="text-sm text-danger">
            결제 내역을 불러오지 못함.
          </p>
        ) : rows === null ? (
          <p className="text-sm text-content-muted">불러오는 중...</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-content-muted">{emptyMessage}</p>
        ) : (
          <>
            <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
              {rows.map((row) => (
                <li key={row.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span className="truncate text-content">{row.title}</span>
                    {row.dateTag && (
                      <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-[11px] tabular-nums text-content-secondary">
                        {row.dateTag}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums text-content">{row.final_amount.toLocaleString("ko-KR")}원</span>
                  <span
                    className={
                      row.status === "PLANNED"
                        ? "shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary"
                        : "shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-content-secondary"
                    }
                  >
                    {row.status === "PLANNED" ? "예정" : "결제 완료"}
                  </span>
                  {row.status === "PLANNED" && onConfirmPlanned && (
                    <button
                      type="button"
                      onClick={() => onConfirmPlanned(row.id)}
                      className="shrink-0 rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-content transition-colors hover:border-line-control hover:bg-surface"
                    >
                      확정
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="text-sm font-semibold text-content">예정 합계 {plannedTotal.toLocaleString("ko-KR")}원</p>
          </>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-md px-3 text-sm text-content-secondary hover:bg-surface-2"
          >
            닫기
          </button>
          {navigateHref ? (
            <Link
              href={navigateHref}
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              지출 관리로 이동
            </Link>
          ) : (
            <button
              type="button"
              onClick={onNavigate}
              className="min-h-[40px] rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              지출 관리로 이동
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
