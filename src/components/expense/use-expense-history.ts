"use client"

import { useEffect, useMemo, useState } from "react"
import { addDays } from "@/lib/subscription-sync"
import { getKstToday } from "@/lib/dashboard-date"
import { EXPENSES_PER_PAGE, type ExpenseRow } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

/** 지출 내역 목록의 정렬·과거 기록 분리·페이지. */
export function useExpenseHistory(data: ExpensesData) {
  const { expenses, pickupSchedules } = data

  const [currentPage, setCurrentPage] = useState(1)

  // R93: the history card switches between expenses and incomes.
  const [historyView, setHistoryView] = useState<"expenses" | "incomes">("expenses")

  // R136 K7: 지출 목록·상세에 보일 연결 픽업 제목
  const pickupTitleById = useMemo(() => {
    const map = new Map<string, string>()
    pickupSchedules.forEach((schedule) => map.set(schedule.id, schedule.title))
    return map
  }, [pickupSchedules])
  const getPickupTitle = (expense: ExpenseRow): string | null =>
    expense.pickup_schedule_id ? pickupTitleById.get(expense.pickup_schedule_id) ?? null : null

  // 1. 각 지출의 정렬 및 기간 판정 기준 날짜 (미결제 기간형은 마감일 end_date, 결제 완료 및 특정일은 target_date 기준)
  const getExpenseEffectiveDate = (expense: ExpenseRow): string => {
    if (expense.status === "PLANNED" && expense.end_date) {
      return expense.end_date
    }
    return expense.target_date
  }

  // 2. 전체 지출 내역 날짜 기준 오름차순(과거 -> 미래) 정렬 (동일 날짜는 기존 순서 유지)
  const sortedExpenses = useMemo(() => {
    return [...expenses].sort((a, b) => {
      const dateA = getExpenseEffectiveDate(a)
      const dateB = getExpenseEffectiveDate(b)
      if (dateA !== dateB) return dateA.localeCompare(dateB)
      return 0
    })
  }, [expenses])

  // 3. (today <= end_date + 7) 기본 노출 vs (today > end_date + 7) 과거 기록 분리
  const { activeExpenses, pastExpenses } = useMemo(() => {
    const today = getKstToday()
    const active: ExpenseRow[] = []
    const past: ExpenseRow[] = []

    for (const exp of sortedExpenses) {
      const effDate = getExpenseEffectiveDate(exp)
      const cutoffDate = addDays(effDate, 7)
      if (today <= cutoffDate) {
        active.push(exp)
      } else {
        past.push(exp)
      }
    }

    // 과거 기록은 최신 과거일수록 먼저 보이도록 내림차순 정렬
    past.sort((a, b) => {
      const dateA = getExpenseEffectiveDate(a)
      const dateB = getExpenseEffectiveDate(b)
      if (dateA !== dateB) return dateB.localeCompare(dateA)
      return 0
    })

    return { activeExpenses: active, pastExpenses: past }
  }, [sortedExpenses])

  const [showPastExpenses, setShowPastExpenses] = useState(false)
  const [hideCancelledExpenses, setHideCancelledExpenses] = useState(true)

  const displayedExpenses = useMemo(() => {
    const baseList = showPastExpenses ? pastExpenses : activeExpenses
    if (hideCancelledExpenses) {
      return baseList.filter((exp) => exp.status !== "CANCELLED")
    }
    return baseList
  }, [showPastExpenses, pastExpenses, activeExpenses, hideCancelledExpenses])

  // 전체 지출 내역 페이지네이션 계산
  const totalExpensePages = Math.max(1, Math.ceil(displayedExpenses.length / EXPENSES_PER_PAGE))

  useEffect(() => {
    setCurrentPage(1)
  }, [showPastExpenses, hideCancelledExpenses])

  useEffect(() => {
    if (currentPage > totalExpensePages) {
      setCurrentPage(totalExpensePages)
    }
  }, [currentPage, totalExpensePages])

  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * EXPENSES_PER_PAGE
    return displayedExpenses.slice(start, start + EXPENSES_PER_PAGE)
  }, [displayedExpenses, currentPage])

  return {
    currentPage,
    setCurrentPage,
    historyView,
    setHistoryView,
    getPickupTitle,
    getExpenseEffectiveDate,
    activeExpenses,
    pastExpenses,
    showPastExpenses,
    setShowPastExpenses,
    hideCancelledExpenses,
    setHideCancelledExpenses,
    displayedExpenses,
    totalExpensePages,
    paginatedExpenses,
  }
}

export type ExpenseHistory = ReturnType<typeof useExpenseHistory>
