"use client"

import { type FormEvent, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CustomSelect } from "@/components/ui/custom-select"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { getBudgetDate } from "@/lib/budget-calculations"
import { getKstToday } from "@/lib/dashboard-date"
import {
  hasSearchConditions,
  monthRange,
  NO_GAME,
  searchExpenses,
  sumExpenses,
  type ExpenseSearchConditions,
} from "@/lib/expense-search"
import { sortByGameOrder } from "@/lib/game-order-storage"
import { ExpenseHistoryList } from "@/components/expense/expense-history-list"
import { PLATFORM_LABELS, type PaymentPlatform } from "@/components/expense/expense-modal-shared"
import {
  buildMonthOptions,
  EXPENSES_PER_PAGE,
  MONTH_ALL,
  MONTH_CURRENT,
} from "@/components/expense/expenses-page-shared"
import type { ExpenseActions } from "@/components/expense/use-expense-actions"
import type { ExpenseHistory } from "@/components/expense/use-expense-history"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

const PERIOD_CUSTOM = "CUSTOM"
const PLATFORM_OPTIONS: Array<{ value: PaymentPlatform; label: string }> = [
  { value: "GOOGLE_PLAY", label: PLATFORM_LABELS.GOOGLE_PLAY },
  { value: "GALAXY_STORE", label: PLATFORM_LABELS.GALAXY_STORE },
  { value: "OTHER", label: PLATFORM_LABELS.OTHER },
]
const EMPTY_FILTERS = { query: "", gameId: "", gameName: "", category: "", paymentPlatform: "", period: "", from: "", to: "" }

interface ExpenseSearchPanelProps {
  data: ExpensesData
  expenseHistory: ExpenseHistory
  actions: ExpenseActions
  /** Tells the surrounding card whether the list shows search results. */
  onSearchingChange: (isSearching: boolean) => void
}

/** R182: 지출 내역 검색·필터. 조건이 없으면 기존 목록을 그대로 보여 줌. */
export function ExpenseSearchPanel({ data, expenseHistory, actions, onSearchingChange }: ExpenseSearchPanelProps) {
  const { expenses, gameOrderIds } = data
  const { hideCancelledExpenses, showPastExpenses, activeExpenses, pastExpenses } = expenseHistory
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [queryInput, setQueryInput] = useState("")
  const [page, setPage] = useState(1)
  const currentMonthKey = getKstToday().slice(0, 7)
  const { query, gameId, gameName, category, paymentPlatform, period, from, to } = filters

  // 고른 값은 해당 기록이 사라져도(확정·수정으로 날짜나 게임이 바뀜) 목록에 남겨 조건이 저절로 풀리지 않게 함(R182-REV-001).
  const options = useMemo(() => {
    const games = new Map<string, string>()
    if (gameId && gameId !== NO_GAME) games.set(gameId, gameName)
    expenses.forEach((expense) => {
      if (expense.game_id) games.set(expense.game_id, expense.games?.name || "게임")
    })
    const gameOptions = sortByGameOrder(
      Array.from(games.entries()).map(([value, label]) => ({ value, label })),
      gameOrderIds,
      (game) => game.value,
      (game) => game.label,
    )
    if (gameId === NO_GAME || expenses.some((expense) => !expense.game_id)) gameOptions.push({ value: NO_GAME, label: "게임 연결 없음" })
    const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, "ko"))
    return {
      games: gameOptions,
      categories: unique([category, ...expenses.map((expense) => expense.category)]).map((value) => ({ value, label: value })),
      platforms: PLATFORM_OPTIONS,
      months: buildMonthOptions(
        [...(/^\d{4}-\d{2}$/.test(period) ? [period] : []), ...expenses.map(getBudgetDate)],
        currentMonthKey,
      ).filter((option) => option.value !== MONTH_ALL),
    }
  }, [expenses, gameOrderIds, currentMonthKey, gameId, gameName, category, period])

  const conditions = useMemo<ExpenseSearchConditions>(() => {
    const range =
      period === PERIOD_CUSTOM ? { from, to } : period ? monthRange(period === MONTH_CURRENT ? currentMonthKey : period) : {}
    return { query, gameId, category, paymentPlatform, ...range }
  }, [query, gameId, category, paymentPlatform, period, from, to, currentMonthKey])
  const isSearching = hasSearchConditions(conditions)

  useEffect(() => {
    onSearchingChange(isSearching)
  }, [isSearching, onSearchingChange])
  useEffect(() => () => onSearchingChange(false), [onSearchingChange])
  useEffect(() => {
    setPage(1)
  }, [hideCancelledExpenses, showPastExpenses])

  const { matched, totals } = useMemo(() => {
    const sourceExpenses = showPastExpenses ? pastExpenses : activeExpenses
    const found = isSearching ? searchExpenses(sourceExpenses, conditions, showPastExpenses ? "desc" : "asc") : []
    return { matched: found, totals: sumExpenses(found) }
  }, [activeExpenses, pastExpenses, showPastExpenses, conditions, isSearching])
  const displayed = hideCancelledExpenses ? matched.filter((expense) => expense.status !== "CANCELLED") : matched
  const totalPages = Math.max(1, Math.ceil(displayed.length / EXPENSES_PER_PAGE))
  const currentPage = Math.min(page, totalPages)

  const update = (patch: Partial<typeof EMPTY_FILTERS>) => {
    setFilters((prev) => ({ ...prev, ...patch }))
    setPage(1)
  }

  const resetFilters = () => {
    setQueryInput("")
    update(EMPTY_FILTERS)
  }

  const submitQuery = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    update({ query: queryInput })
  }

  const searchHistory: ExpenseHistory = {
    ...expenseHistory,
    currentPage,
    setCurrentPage: (next) => setPage(typeof next === "function" ? next(currentPage) : next),
    displayedExpenses: displayed,
    totalExpensePages: totalPages,
    paginatedExpenses: displayed.slice((currentPage - 1) * EXPENSES_PER_PAGE, currentPage * EXPENSES_PER_PAGE),
  }

  return (
    <>
      {(expenses.length > 0 || isSearching) && (
        <div role="search" aria-label="지출 내역 검색" className="mb-4 space-y-2">
          <form onSubmit={submitQuery} className="flex items-center gap-2">
            <Input
              type="search"
              aria-label="항목명 검색"
              placeholder="항목명 검색 (Enter)"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              className="h-10 bg-surface-2"
            />
            {(isSearching || period === PERIOD_CUSTOM || queryInput.trim() !== "") && (
              <Button type="button" variant="outline" onClick={resetFilters} className="h-10 shrink-0 px-3 text-xs">
                초기화
              </Button>
            )}
          </form>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <CustomSelect
              aria-label="게임 필터"
              size="sm"
              value={gameId}
              onValueChange={(value) =>
                update({ gameId: value, gameName: options.games.find((game) => game.value === value)?.label ?? "" })
              }
              options={[{ value: "", label: "모든 게임" }, ...options.games]}
            />
            <CustomSelect
              aria-label="카테고리 필터"
              size="sm"
              value={category}
              onValueChange={(value) => update({ category: value })}
              options={[{ value: "", label: "모든 카테고리" }, ...options.categories]}
            />
            <CustomSelect
              aria-label="기간 필터"
              size="sm"
              value={period}
              onValueChange={(value) => update({ period: value, from: "", to: "" })}
              options={[{ value: "", label: "모든 기간" }, { value: PERIOD_CUSTOM, label: "직접 지정" }, ...options.months]}
            />
            <CustomSelect
              aria-label="결제 플랫폼 필터"
              size="sm"
              value={paymentPlatform}
              onValueChange={(value) => update({ paymentPlatform: value })}
              options={[{ value: "", label: "모든 결제 플랫폼" }, ...options.platforms]}
            />
          </div>
          {period === PERIOD_CUSTOM && (
            <div className="flex max-w-md items-center gap-2 text-sm text-content-secondary">
              <DatePicker aria-label="기간 시작일" placeholder="시작일" value={from} max={to || undefined} onValueChange={(value) => update({ from: value })} />
              <span aria-hidden="true">~</span>
              <DatePicker aria-label="기간 종료일" placeholder="종료일" value={to} min={from || undefined} onValueChange={(value) => update({ to: value })} />
            </div>
          )}
          <div role="status" data-testid="expense-search-summary">
            {isSearching && (
              <p className="flex flex-wrap gap-x-4 gap-y-1 rounded-md bg-surface-2 px-3 py-2 text-xs text-content-secondary">
                <span>
                  확정 {totals.confirmedCount.toLocaleString()}건{" "}
                  <strong className="font-semibold text-content">{totals.confirmedAmount.toLocaleString()} 원</strong>
                </span>
                <span>
                  예정 {totals.plannedCount.toLocaleString()}건{" "}
                  <strong className="font-semibold text-content">{totals.plannedAmount.toLocaleString()} 원</strong>
                </span>
                {totals.cancelledCount > 0 && (
                  <span>
                    취소 {totals.cancelledCount.toLocaleString()}건 (합계 제외{hideCancelledExpenses ? ", 숨김" : ""})
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      )}
      <ExpenseHistoryList
        data={data}
        expenseHistory={isSearching ? searchHistory : expenseHistory}
        actions={actions}
        isSearchResult={isSearching}
      />
    </>
  )
}
