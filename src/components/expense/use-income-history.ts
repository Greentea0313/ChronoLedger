"use client"

import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { INCOMES_PER_PAGE, type IncomeRow } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

/** 수익 내역 목록의 페이지·합계와 삭제. */
export function useIncomeHistory(data: ExpensesData) {
  const { incomes, loadIncomes } = data

  const [incomePage, setIncomePage] = useState(1)
  const [deletingIncome, setDeletingIncome] = useState<IncomeRow | null>(null)
  const [isDeletingIncome, setIsDeletingIncome] = useState(false)
  const [incomeDeleteError, setIncomeDeleteError] = useState<string | null>(null)

  const totalIncomePages = Math.max(1, Math.ceil(incomes.length / INCOMES_PER_PAGE))
  const totalIncomeAmount = useMemo(() => incomes.reduce((sum, income) => sum + income.amount, 0), [incomes])

  useEffect(() => {
    if (incomePage > totalIncomePages) setIncomePage(totalIncomePages)
  }, [incomePage, totalIncomePages])

  const paginatedIncomes = useMemo(() => {
    const start = (incomePage - 1) * INCOMES_PER_PAGE
    return incomes.slice(start, start + INCOMES_PER_PAGE)
  }, [incomes, incomePage])

  const handleDeleteIncome = async () => {
    if (!deletingIncome || isDeletingIncome) return
    if (isOffline()) {
      setIncomeDeleteError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsDeletingIncome(true)
    setIncomeDeleteError(null)
    try {
      const { error } = await supabase.rpc("delete_income", { p_income_id: deletingIncome.id })
      if (error) {
        setIncomeDeleteError(
          error.message ? `수익 내역을 삭제하지 못했습니다: ${error.message}` : "수익 내역을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        )
        return
      }
      setDeletingIncome(null)
      await loadIncomes()
    } catch {
      setIncomeDeleteError("수익 내역을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsDeletingIncome(false)
    }
  }

  return {
    incomePage,
    setIncomePage,
    deletingIncome,
    setDeletingIncome,
    isDeletingIncome,
    incomeDeleteError,
    setIncomeDeleteError,
    totalIncomePages,
    totalIncomeAmount,
    paginatedIncomes,
    handleDeleteIncome,
  }
}

export type IncomeHistory = ReturnType<typeof useIncomeHistory>
