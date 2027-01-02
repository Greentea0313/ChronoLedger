"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import type { PickupScheduleLike } from "@/lib/pickup-expense-utils"
import { ensureMonthlySubscriptionExpenses } from "@/lib/subscription-sync"
import { getKstToday } from "@/lib/dashboard-date"
import { isOffline } from "@/lib/offline-guard"
import { preloadImages } from "@/lib/icon-preload"
import { downloadUserIcon } from "@/lib/storage-upload"
import { calculateTwoMonthBudgetComparison, getNextMonthKey } from "@/lib/budget-calculations"
import {
  isSortOrderColumnMissingError,
  loadGameOrder,
  migrateLocalGameOrderToDbIfNeeded,
  resolveEffectiveGameOrder,
  sortByGameOrder,
} from "@/lib/game-order-storage"
import {
  EXPENSE_FETCH_PAGE_SIZE,
  type IncomeRow,
  isMissingIncomesTable,
  LOAD_SECTION_LABELS,
  type LoadSection,
  EXPENSE_COLUMNS,
  type ExpenseRow,
  type SubscriptionTemplateRow,
  type GameBudgetRow,
} from "@/components/expense/expenses-page-shared"

/** 소비 화면 공용 데이터(지출·구독·수익·예산)의 조회와 실패 안내·다시 시도. */
export function useExpensesData() {
  const { user } = useAuth()

  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [templates, setTemplates] = useState<SubscriptionTemplateRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const hasLoadedInitialRef = useRef(false)
  // 조회에 실패한 영역. 빈 목록·0원이 실제 데이터처럼 보이지 않도록 안내와 재시도에 쓴다.
  const [loadFailures, setLoadFailures] = useState<Partial<Record<LoadSection, boolean>>>({})
  const [isRetrying, setIsRetrying] = useState(false)
  const markLoad = useCallback((section: LoadSection, failed: boolean) => {
    setLoadFailures((prev) => (Boolean(prev[section]) === failed ? prev : { ...prev, [section]: failed }))
  }, [])

  const [incomes, setIncomes] = useState<IncomeRow[]>([])
  const [autoConfirmedMap, setAutoConfirmedMap] = useState<Record<string, string>>({})

  // R136: 픽업별 과금 분석 — PICKUP 일정(제목 매핑·분석 버킷), 선택 게임("" = 확정 과금 1위 게임), 기간(기본 전체)
  const [pickupSchedules, setPickupSchedules] = useState<PickupScheduleLike[]>([])

  // 사용자 지정 게임 아이콘 URL 맵 (gameId -> objectUrl)
  const [gameIcons, setGameIcons] = useState<Record<string, string>>({})
  const [defaultBudget, setDefaultBudget] = useState(0)
  const [monthlyBudgetMap, setMonthlyBudgetMap] = useState<Record<string, number>>({})
  // R114: 게임별 월 예산. 열이 없는 DB(마이그레이션 미적용)면 빈 목록으로 두어 예산 영역을 숨긴다.
  const [gameBudgets, setGameBudgets] = useState<GameBudgetRow[]>([])
  const [gameOrderIds, setGameOrderIds] = useState<string[]>([])

  const userId = user?.id

  const loadCustomIconsForGameIds = useCallback(async (gameIds: string[]) => {
    if (!userId || gameIds.length === 0) return
    const uniqueIds = Array.from(new Set(gameIds.filter(Boolean)))
    if (uniqueIds.length === 0) return

    const results = await Promise.all(
      uniqueIds.map(async (gid) => {
        const customUrl = await downloadUserIcon(userId, gid)
        return [gid, customUrl] as const
      }),
    )

    const foundEntries = results.filter(([, url]) => Boolean(url)) as Array<[string, string]>
    if (foundEntries.length === 0) return

    setGameIcons((prev) => {
      let changed = false
      const next = { ...prev }
      for (const [gid, url] of foundEntries) {
        if (next[gid] !== url) {
          next[gid] = url
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [userId])

  const loadExpenses = useCallback(async () => {
    if (!userId) return
    if (!hasLoadedInitialRef.current) {
      setIsLoading(true)
    }

    if (!isOffline()) {
      try {
        await ensureMonthlySubscriptionExpenses()
      } catch (subErr) {
        console.warn("구독 자동 생성 건너뜀 (비차단):", subErr)
      }
    }

    // 1,000행을 넘는 사용자도 예산·통계가 전체 지출로 계산되도록 페이지를 끝까지 읽는다.
    // id를 보조 정렬로 두어 페이지 경계가 흔들리지 않게 하고, 한 페이지라도 실패하면 일부만 반영하지 않는다.
    let rows: ExpenseRow[] | null = []
    for (let offset = 0; ; offset += EXPENSE_FETCH_PAGE_SIZE) {
      const { data, error } = await supabase
        .from("expenses")
        .select(EXPENSE_COLUMNS)
        .eq("user_id", userId)
        .order("target_date", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + EXPENSE_FETCH_PAGE_SIZE - 1)
      if (error || !data) {
        rows = null
        break
      }
      rows.push(...(data as unknown as ExpenseRow[]))
      if (data.length < EXPENSE_FETCH_PAGE_SIZE) break
    }

    markLoad("expenses", !rows)
    if (rows) {
      setExpenses(rows)
      preloadImages(rows.map((e) => e.games?.default_icon_url).filter(Boolean) as string[])
      void loadCustomIconsForGameIds(rows.map((e) => e.game_id).filter(Boolean) as string[])

      // R136 K11: 지출에 등장한 게임의 PICKUP 일정만 최소 열로 조회한다. 실패해도 지출 화면은 막지 않는다.
      const pickupGameIds = Array.from(new Set(rows.filter((e) => e.game_id).map((e) => e.game_id as string)))
      if (pickupGameIds.length > 0) {
        try {
          const scheduleRes = await supabase
            .from("game_schedules")
            .select("id, game_id, title, start_date, end_date, is_rerun, is_official, pickup_character_ids")
            .eq("schedule_type", "PICKUP")
            .in("game_id", pickupGameIds)
          setPickupSchedules(
            !scheduleRes || scheduleRes.error || !Array.isArray(scheduleRes.data)
              ? []
              : (scheduleRes.data as unknown as PickupScheduleLike[]),
          )
        } catch {
          setPickupSchedules([])
        }
      } else {
        setPickupSchedules([])
      }

      const confirmedIds = rows.filter((e) => e.status === "CONFIRMED").map((e) => e.id)
      if (confirmedIds.length > 0) {
        try {
          const q = supabase.from("expenses").select("id, auto_confirmed_at")
          if (typeof (q as { in?: unknown }).in === "function") {
            const autoRes = await q.in("id", confirmedIds)
            if (!autoRes.error && Array.isArray(autoRes.data)) {
              const nextMap: Record<string, string> = {}
              for (const item of autoRes.data as Array<{ id: string; auto_confirmed_at?: string | null }>) {
                if (item.auto_confirmed_at) nextMap[item.id] = item.auto_confirmed_at
              }
              setAutoConfirmedMap(nextMap)
            } else {
              setAutoConfirmedMap({})
            }
          }
        } catch {
          setAutoConfirmedMap({})
        }
      } else {
        setAutoConfirmedMap({})
      }
    }
    hasLoadedInitialRef.current = true
    setIsLoading(false)
  }, [userId, loadCustomIconsForGameIds, markLoad])

  const loadGameBudgets = useCallback(async () => {
    if (!userId) return
    try {
      let isSortOrderSupported = true
      let result = await supabase
        .from("user_games")
        .select("game_id, monthly_budget, sort_order, games(name)")
        .eq("user_id", userId)
      if (result.error && isSortOrderColumnMissingError(result.error)) {
        isSortOrderSupported = false
        result = (await supabase
          .from("user_games")
          .select("game_id, monthly_budget, games(name)")
          .eq("user_id", userId)) as typeof result
      }
      const { data, error } = result
      if (error || !Array.isArray(data)) {
        setGameBudgets([])
        return
      }
      const rows = data as unknown as Array<{
        game_id: string
        monthly_budget?: number | null
        sort_order?: number | null
        games?: { name?: string | null } | null
      }>
      const effective = resolveEffectiveGameOrder({
        userId,
        rows,
        getName: (row) => row.games?.name || "게임",
      })
      if (effective.shouldMigrateLocalToDb && effective.migrationIds) {
        void migrateLocalGameOrderToDbIfNeeded(supabase, userId, effective.migrationIds, {
          isSortOrderSupported,
        })
      }
      const orderedIds = effective.orderedIds.length > 0 ? effective.orderedIds : loadGameOrder(userId)
      setGameOrderIds(orderedIds)
      const budgets = rows
        .filter((row) => typeof row.monthly_budget === "number" && row.monthly_budget > 0)
        .map((row) => ({ game_id: row.game_id, monthly_budget: Number(row.monthly_budget), name: row.games?.name || "게임" }))
      setGameBudgets(sortByGameOrder(budgets, orderedIds, (b) => b.game_id, (b) => b.name))
    } catch {
      setGameBudgets([])
    }
  }, [userId])

  useEffect(() => {
    void loadGameBudgets()
  }, [loadGameBudgets])

  const loadIncomes = useCallback(async () => {
    if (!userId) return
    try {
      const { data, error } = await supabase
        .from("incomes")
        .select("id, category, title, amount, income_date, memo, created_at")
        .eq("user_id", userId)
        .order("income_date", { ascending: false })
        .order("created_at", { ascending: false })
      if (error) {
        const isMissing = isMissingIncomesTable(error)
        if (!isMissing) console.error("수익 내역을 불러오지 못했습니다:", error)
        markLoad("incomes", !isMissing)
        setIncomes([])
        return
      }
      markLoad("incomes", false)
      setIncomes(((data ?? []) as unknown as IncomeRow[]).map((row) => ({ ...row, amount: Number(row.amount) })))
    } catch (cause) {
      console.error("수익 내역을 불러오지 못했습니다:", cause)
      markLoad("incomes", true)
      setIncomes([])
    }
  }, [userId, markLoad])

  useEffect(() => {
    void loadIncomes()
  }, [loadIncomes])

  const loadSubscriptions = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase
      .from("subscription_templates")
      .select(
        "id, title, category, cycle_type, billing_day, interval_days, default_price, payment_method, is_active, game_id, games(name, default_icon_url)",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })

    if (error) {
      // interval_days 컬럼이 DB에 없는 경우 하위 호환 폴백
      const fallback = await supabase
        .from("subscription_templates")
        .select(
          "id, title, category, cycle_type, billing_day, default_price, payment_method, is_active, game_id, games(name, default_icon_url)",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
      markLoad("subscriptions", Boolean(fallback.error))
      if (!fallback.error && fallback.data) {
        const rows = (fallback.data as unknown as SubscriptionTemplateRow[]).map((r) => ({
          ...r,
          interval_days: 30,
        }))
        setTemplates(rows)
        preloadImages(rows.map((t) => t.games?.default_icon_url).filter(Boolean) as string[])
        void loadCustomIconsForGameIds(rows.map((t) => t.game_id).filter(Boolean) as string[])
      }
    } else if (data) {
      markLoad("subscriptions", false)
      let rows = data as unknown as SubscriptionTemplateRow[]
      try {
        const q = supabase.from("subscription_templates").select("id, auto_confirm")
        if (typeof (q as { eq?: unknown }).eq === "function") {
          const autoRes = await q.eq("user_id", userId)
          if (!autoRes.error && Array.isArray(autoRes.data)) {
            const map = new Map(
              (autoRes.data as Array<{ id: string; auto_confirm?: boolean }>).map((r) => [r.id, Boolean(r.auto_confirm)]),
            )
            rows = rows.map((r) => (map.has(r.id) ? { ...r, auto_confirm: map.get(r.id) } : r))
          }
        }
      } catch {
        // ignore when unmigrated
      }
      setTemplates(rows)
      preloadImages(rows.map((t) => t.games?.default_icon_url).filter(Boolean) as string[])
      void loadCustomIconsForGameIds(rows.map((t) => t.game_id).filter(Boolean) as string[])
    }
  }, [userId, loadCustomIconsForGameIds, markLoad])

  useEffect(() => {
    void loadExpenses()
    void loadSubscriptions()
  }, [loadExpenses, loadSubscriptions])

  const loadBudgets = useCallback(async () => {
    if (!userId) return
    try {
      const [financeRes, monthlyRes] = await Promise.all([
        supabase.from("user_finances").select("default_budget").eq("user_id", userId),
        supabase.from("monthly_budgets").select("year, month, budget_amount").eq("user_id", userId),
      ])
      markLoad("budgets", Boolean(financeRes?.error || monthlyRes?.error))
      if (!financeRes?.error && Array.isArray(financeRes?.data) && financeRes.data.length > 0) {
        setDefaultBudget(Number(financeRes.data[0].default_budget ?? 0))
      } else {
        setDefaultBudget(0)
      }
      if (!monthlyRes?.error && Array.isArray(monthlyRes?.data)) {
        const nextMap: Record<string, number> = {}
        for (const row of monthlyRes.data as Array<{ year?: number; month?: number; budget_amount?: number }>) {
          if (typeof row.year === "number" && typeof row.month === "number") {
            nextMap[`${row.year}-${row.month}`] = Number(row.budget_amount ?? 0)
          }
        }
        setMonthlyBudgetMap(nextMap)
      } else {
        setMonthlyBudgetMap({})
      }
    } catch {
      // 예산 조회 실패가 지출 내역/통계 로드를 막지 않도록 비차단 처리
      markLoad("budgets", true)
    }
  }, [userId, markLoad])

  useEffect(() => {
    void loadBudgets()
  }, [loadBudgets])

  const failedSections = (Object.keys(LOAD_SECTION_LABELS) as LoadSection[]).filter((key) => loadFailures[key])

  const handleRetryLoad = async () => {
    setIsRetrying(true)
    try {
      await Promise.all([loadExpenses(), loadSubscriptions(), loadIncomes(), loadBudgets()])
    } finally {
      setIsRetrying(false)
    }
  }

  const twoMonthComparison = useMemo(() => {
    const kstToday = getKstToday()
    const currentMonth = {
      year: Number(kstToday.slice(0, 4)),
      month: Number(kstToday.slice(5, 7)),
    }
    const nextMonth = getNextMonthKey(currentMonth)
    const currentMonthly = monthlyBudgetMap[`${currentMonth.year}-${currentMonth.month}`] ?? 0
    const nextMonthly = monthlyBudgetMap[`${nextMonth.year}-${nextMonth.month}`] ?? 0
    return calculateTwoMonthBudgetComparison({
      currentMonth,
      currentBudgetAmount: currentMonthly > 0 ? currentMonthly : defaultBudget,
      nextBudgetAmount: nextMonthly > 0 ? nextMonthly : defaultBudget,
      expenses,
      templates,
    })
  }, [defaultBudget, expenses, monthlyBudgetMap, templates])

  return {
    expenses,
    setExpenses,
    templates,
    setTemplates,
    isLoading,
    hasLoadedInitialRef,
    loadFailures,
    isRetrying,
    incomes,
    autoConfirmedMap,
    pickupSchedules,
    gameIcons,
    loadCustomIconsForGameIds,
    gameBudgets,
    gameOrderIds,
    loadExpenses,
    loadIncomes,
    loadSubscriptions,
    failedSections,
    handleRetryLoad,
    twoMonthComparison,
  }
}

export type ExpensesData = ReturnType<typeof useExpensesData>
