"use client"

import { useMemo, useState } from "react"
import { buildPickupSpendBreakdown } from "@/lib/pickup-expense-utils"
import { getKstToday } from "@/lib/dashboard-date"
import { calculateGameBudgetUsage } from "@/lib/budget-calculations"
import { buildCumulativeDailySpend, buildMonthlySpendTrend } from "@/lib/monthly-report"
import { sortByGameOrder } from "@/lib/game-order-storage"
import {
  CATEGORY_COLORS,
  GAME_CHART_PALETTE,
  MONTH_CURRENT,
  MONTH_ALL,
  buildMonthOptions,
  previousMonthKey,
  matchesMonth,
} from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

/** 확정 지출 통계(카테고리·월별·누적·게임별·픽업별)의 기간 선택과 집계. */
export function useExpenseStats(data: ExpensesData) {
  const { expenses, pickupSchedules, gameIcons, gameBudgets, gameOrderIds } = data

  // 차트 마우스 호버 하이라이트 상태
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [activeGameIndex, setActiveGameIndex] = useState<number | null>(null)
  const [categoryMonth, setCategoryMonth] = useState<string>(MONTH_CURRENT)
  const [cumulativeMonth, setCumulativeMonth] = useState<string>(MONTH_CURRENT)
  const [gameMonth, setGameMonth] = useState<string>(MONTH_CURRENT)
  const [pickupGameId, setPickupGameId] = useState<string>("")
  const [pickupMonth, setPickupMonth] = useState<string>(MONTH_ALL)

  // 통계: 오직 CONFIRMED 지출만 집계
  const currentMonthKey = getKstToday().slice(0, 7)

  // 월별 소비 추이: 오직 CONFIRMED 지출만 집계
  const monthlyData = useMemo(() => buildMonthlySpendTrend(expenses, currentMonthKey), [expenses, currentMonthKey])

  const categoryMonthOptions = useMemo(
    () => buildMonthOptions(expenses.filter((e) => e.status === "CONFIRMED").map((e) => e.target_date), currentMonthKey),
    [expenses, currentMonthKey],
  )
  // R118-C: 일별 누적 확정 지출은 달 단위 비교라 '전체 기간' 옵션이 없다.
  const cumulativeMonthOptions = useMemo(() => categoryMonthOptions.filter((o) => o.value !== MONTH_ALL), [categoryMonthOptions])
  const cumulativeMonthKey = cumulativeMonth === MONTH_CURRENT ? currentMonthKey : cumulativeMonth
  const cumulativeData = useMemo(() => {
    const { days } = buildCumulativeDailySpend(expenses, cumulativeMonthKey, getKstToday())
    const hasSpending = days.some((d) => (d.current ?? 0) > 0 || (d.previous ?? 0) > 0)
    return { days, hasSpending }
  }, [expenses, cumulativeMonthKey])
  const gameMonthOptions = useMemo(
    () =>
      buildMonthOptions(
        expenses.filter((e) => e.status === "CONFIRMED" && e.category === "게임").map((e) => e.target_date),
        currentMonthKey,
      ),
    [expenses, currentMonthKey],
  )

  const categoryData = useMemo(() => {
    const sums: Record<string, number> = {}
    let total = 0
    for (const exp of expenses) {
      if (exp.status !== "CONFIRMED") continue
      if (!matchesMonth(categoryMonth, exp.target_date, currentMonthKey)) continue
      sums[exp.category] = (sums[exp.category] || 0) + exp.final_amount
      total += exp.final_amount
    }
    return Object.entries(sums)
      .map(([category, amount]) => ({
        category,
        amount,
        percent: total > 0 ? Math.round((amount / total) * 100) : 0,
        color: CATEGORY_COLORS[category] || "#9BA3B2",
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [expenses, categoryMonth, currentMonthKey])

  // 선택된 카테고리의 확정 지출 내역 (원그래프 집계와 동일하게 CONFIRMED만, 최신순).
  // 환불 등으로 카테고리가 사라지면 자동으로 접힌 상태가 된다.
  const selectedCategoryExpenses = useMemo(() => {
    if (!selectedCategory || !categoryData.some((c) => c.category === selectedCategory)) return null
    const items = expenses
      .filter(
        (exp) =>
          exp.status === "CONFIRMED" &&
          exp.category === selectedCategory &&
          matchesMonth(categoryMonth, exp.target_date, currentMonthKey),
      )
      .sort((a, b) => b.target_date.localeCompare(a.target_date))
    return {
      items,
      total: items.reduce((sum, exp) => sum + exp.final_amount, 0),
    }
  }, [expenses, categoryData, selectedCategory, categoryMonth, currentMonthKey])

  const toggleSelectedCategory = (category: string) => {
    setSelectedCategory((prev) => (prev === category ? null : category))
  }

  // 게임별 소비 통계 (오직 CONFIRMED + category === '게임')
  const gameStatsData = useMemo(() => {
    const groupMap = new Map<string, { key: string; name: string; iconUrl?: string; amount: number; count: number }>()
    let totalGameSpent = 0

    for (const exp of expenses) {
      if (exp.status !== "CONFIRMED" || exp.category !== "게임") continue
      if (!matchesMonth(gameMonth, exp.target_date, currentMonthKey)) continue
      totalGameSpent += exp.final_amount
      const key = exp.game_id ?? "NONE"
      const existing = groupMap.get(key)
      if (existing) {
        existing.amount += exp.final_amount
        existing.count += 1
      } else {
        groupMap.set(key, {
          key,
          name: exp.game_id ? exp.games?.name || "게임" : "게임 미연결",
          iconUrl: (exp.game_id ? gameIcons[exp.game_id] : undefined) || exp.games?.default_icon_url || undefined,
          amount: exp.final_amount,
          count: 1,
        })
      }
    }

    const rawList = Array.from(groupMap.values()).map((item) => ({
      ...item,
      percent: totalGameSpent > 0 ? Math.min(100, Math.round((item.amount / totalGameSpent) * 100)) : 0,
    }))
    rawList.sort((a, b) => b.amount - a.amount)

    const list = rawList.map((item, idx) => {
      const palette = GAME_CHART_PALETTE[idx % GAME_CHART_PALETTE.length]
      return { ...item, color: palette.base, activeColor: palette.active }
    })

    return { totalGameSpent, list, hasData: list.length > 0 }
  }, [expenses, gameMonth, currentMonthKey, gameIcons])

  // R114: 선택한 달의 게임별 예산 사용액(예정+확정, game_id 기준)과 게임 확정 합계의 전월 대비. '전체 기간'에서는 표시하지 않는다.
  const gameBudgetSummary = useMemo(() => {
    if (gameMonth === MONTH_ALL) return null
    const monthKey = gameMonth === MONTH_CURRENT ? currentMonthKey : gameMonth
    const [year, month] = monthKey.split("-").map(Number)
    const names = new Map(gameBudgets.map((budget) => [budget.game_id, budget.name]))
    const usage = calculateGameBudgetUsage(expenses, { year, month }, gameBudgets).map((item) => ({
      ...item,
      name: names.get(item.game_id) ?? "게임",
    }))
    const prevKey = previousMonthKey(monthKey)
    const confirmedGameTotal = (key: string) =>
      expenses
        .filter((exp) => exp.status === "CONFIRMED" && exp.category === "게임" && exp.target_date.slice(0, 7) === key)
        .reduce((sum, exp) => sum + exp.final_amount, 0)
    const current = confirmedGameTotal(monthKey)
    const previous = confirmedGameTotal(prevKey)
    return { usage, current, previous }
  }, [expenses, gameBudgets, gameMonth, currentMonthKey])

  // R136 K10: 픽업별 과금 분석 — 확정 과금 게임 목록(내 구독 게임 순서)과 선택 게임·기간의 분해
  const pickupAnalysis = useMemo(() => {
    const games = new Map<string, { id: string; name: string; amount: number }>()
    for (const exp of expenses) {
      if (exp.status !== "CONFIRMED" || exp.category !== "게임" || !exp.game_id) continue
      const entry = games.get(exp.game_id) ?? { id: exp.game_id, name: exp.games?.name || "게임", amount: 0 }
      entry.amount += exp.final_amount
      games.set(exp.game_id, entry)
    }
    const gameOptions = sortByGameOrder(Array.from(games.values()), gameOrderIds, (g) => g.id, (g) => g.name)
    const selectedGameId = gameOptions.some((g) => g.id === pickupGameId) ? pickupGameId : (gameOptions[0]?.id ?? "")
    const monthFiltered = expenses.filter((exp) => matchesMonth(pickupMonth, exp.target_date, currentMonthKey))
    const breakdown = selectedGameId
      ? buildPickupSpendBreakdown(monthFiltered as Parameters<typeof buildPickupSpendBreakdown>[0], pickupSchedules, {
          gameId: selectedGameId,
        })
      : null
    return { gameOptions, selectedGameId, breakdown }
  }, [expenses, pickupSchedules, pickupGameId, pickupMonth, currentMonthKey, gameOrderIds])

  return {
    activeCategoryIndex,
    setActiveCategoryIndex,
    selectedCategory,
    setSelectedCategory,
    activeGameIndex,
    setActiveGameIndex,
    categoryMonth,
    setCategoryMonth,
    cumulativeMonth,
    setCumulativeMonth,
    gameMonth,
    setGameMonth,
    setPickupGameId,
    pickupMonth,
    setPickupMonth,
    monthlyData,
    categoryMonthOptions,
    cumulativeMonthOptions,
    cumulativeMonthKey,
    cumulativeData,
    gameMonthOptions,
    categoryData,
    selectedCategoryExpenses,
    toggleSelectedCategory,
    gameStatsData,
    gameBudgetSummary,
    pickupAnalysis,
  }
}

export type ExpenseStats = ReturnType<typeof useExpenseStats>
