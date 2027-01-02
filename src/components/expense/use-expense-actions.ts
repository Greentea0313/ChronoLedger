"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import type { PlannedExpenseInput, PlannedExpenseEditInput } from "@/components/expense/expense-modal"
import type { ExpenseDetail } from "@/components/expense/expense-detail-modal"
import type { ExpenseRow } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import type { ExpenseHistory } from "@/components/expense/use-expense-history"

/** 지출 창·상세 창 열기와 예정 지출 취소·복구. */
export function useExpenseActions(data: ExpensesData, expenseHistory: ExpenseHistory) {
  const { setExpenses, autoConfirmedMap, loadExpenses } = data
  const { getPickupTitle } = expenseHistory

  // 모달 제어 상태
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)

  const [payingExpense, setPayingExpense] = useState<PlannedExpenseInput | null>(null)
  const [editingPlannedExpense, setEditingPlannedExpense] = useState<PlannedExpenseEditInput | null>(null)
  const [detailExpense, setDetailExpense] = useState<ExpenseDetail | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  // 액션 핸들러
  const handleAddExpense = () => {
    setPayingExpense(null)
    setEditingPlannedExpense(null)
    setIsExpenseModalOpen(true)
  }

  const handleConfirmPlanned = (expense: ExpenseRow) => {
    setEditingPlannedExpense(null)
    setPayingExpense({
      id: expense.id,
      title: expense.title,
      original_price: expense.original_price,
      payment_method: expense.payment_method,
      pickup_schedule_id: expense.pickup_schedule_id ?? null,
      point_platform: expense.point_platform ?? null,
      category: expense.category,
      game_id: expense.game_id ?? null,
      target_date: expense.target_date,
      start_date: expense.start_date,
      end_date: expense.end_date,
      template_id: expense.template_id ?? null,
      memo: expense.memo ?? null,
    })
    setIsExpenseModalOpen(true)
  }

  const handleEditPlanned = (expense: ExpenseRow) => {
    setPayingExpense(null)
    setEditingPlannedExpense({
      id: expense.id,
      title: expense.title,
      original_price: expense.original_price,
      category: expense.category,
      target_date: expense.target_date,
      start_date: expense.start_date,
      end_date: expense.end_date,
      payment_method: expense.payment_method,
      game_id: expense.game_id ?? null,
      schedule_id: expense.schedule_id ?? null,
      pickup_schedule_id: expense.pickup_schedule_id ?? null,
      template_id: expense.template_id ?? null,
      point_platform: expense.point_platform ?? null,
      memo: expense.memo ?? null,
    })
    setIsExpenseModalOpen(true)
  }

  const handleCancelPlanned = async (expenseId: string) => {
    const { error } = await supabase.rpc("cancel_planned_expense", { p_expense_id: expenseId })
    if (error) {
      await supabase
        .from("expenses")
        .update({ status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL" })
        .eq("id", expenseId)
    }
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === expenseId
          ? { ...e, status: "CANCELLED", cancellation_kind: "PLANNED_CANCEL" }
          : e,
      ),
    )
  }

  const handleRestoreCancelled = async (expenseId: string) => {
    setRestoreError(null)
    const { error } = await supabase.rpc("restore_cancelled_expense", { p_expense_id: expenseId })
    if (error) {
      const code = (error as { code?: string }).code ?? ""
      const msg = (error as { message?: string }).message ?? ""
      if (code === "23505" || msg.includes("23505")) {
        setRestoreError("이미 진행 중인 예정 회차가 있어 취소된 지출을 복구할 수 없습니다.")
        return
      }
      if (code !== "42883" && code !== "PGRST202") {
        setRestoreError("취소된 지출을 복구하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        return
      }
      await supabase
        .from("expenses")
        .update({ status: "PLANNED", cancellation_kind: null })
        .eq("id", expenseId)
    }
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === expenseId ? { ...e, status: "PLANNED", cancellation_kind: null } : e,
      ),
    )
  }

  const handleOpenRefund = (expense: ExpenseRow) => {
    setDetailExpense({
      id: expense.id,
      title: expense.title,
      category: expense.category,
      status: expense.status,
      target_date: expense.target_date,
      original_price: expense.original_price,
      discount_amount: expense.discount_amount,
      point_discount_amount: expense.point_discount_amount,
      used_points: expense.used_points,
      earned_points: expense.earned_points,
      final_amount: expense.final_amount,
      payment_method: expense.payment_method,
      point_platform: expense.point_platform,
      deduct_from_asset: expense.deduct_from_asset,
      game_id: expense.game_id ?? null,
      pickup_schedule_id: expense.pickup_schedule_id ?? null,
      gameName: expense.games?.name ?? null,
      pickupTitle: getPickupTitle(expense),
      memo: expense.memo ?? null,
      template_id: expense.template_id ?? null,
      auto_confirmed_at: autoConfirmedMap[expense.id] ?? null,
    })
  }

  const handleModalCompleted = () => {
    setIsExpenseModalOpen(false)
    setPayingExpense(null)
    setEditingPlannedExpense(null)
    void loadExpenses()
  }

  const handleRefundCompleted = () => {
    setDetailExpense(null)
    void loadExpenses()
  }

  return {
    isExpenseModalOpen,
    setIsExpenseModalOpen,
    payingExpense,
    setPayingExpense,
    editingPlannedExpense,
    setEditingPlannedExpense,
    detailExpense,
    setDetailExpense,
    restoreError,
    handleAddExpense,
    handleConfirmPlanned,
    handleEditPlanned,
    handleCancelPlanned,
    handleRestoreCancelled,
    handleOpenRefund,
    handleModalCompleted,
    handleRefundCompleted,
  }
}

export type ExpenseActions = ReturnType<typeof useExpenseActions>
