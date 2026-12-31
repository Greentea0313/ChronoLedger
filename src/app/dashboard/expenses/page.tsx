"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { trackTab } from "@/lib/usage-tracker"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { CustomSelect } from "@/components/ui/custom-select"
import { buildPickupSpendBreakdown, type PickupScheduleLike } from "@/lib/pickup-expense-utils"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { ExpenseModal, type PlannedExpenseInput, type PlannedExpenseEditInput } from "@/components/expense/expense-modal"
import { ExpenseDetailModal, type ExpenseDetail } from "@/components/expense/expense-detail-modal"
import { SubscriptionModal } from "@/components/subscription/subscription-modal"
import { addDays, ensureMonthlySubscriptionExpenses, type SubscriptionCycleType } from "@/lib/subscription-sync"
import { getKstToday } from "@/lib/dashboard-date"
import { DefaultGamepadIcon, GameIcon } from "@/components/ui/game-icon"
import { ExpensesPageSkeleton } from "@/components/ui/page-skeletons"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { ChevronLeft, ChevronRight, Trash2, History } from "lucide-react"

import { preloadImages } from "@/lib/icon-preload"
import { downloadUserIcon } from "@/lib/storage-upload"
import { IncomeModal } from "@/components/finance/income-modal"
import { ExpenseImportModal } from "@/components/expense/expense-import-modal"
import { TwoMonthBudgetCard } from "@/components/finance/two-month-budget-card"
import { calculateGameBudgetUsage, calculateTwoMonthBudgetComparison, getNextMonthKey } from "@/lib/budget-calculations"
import { formatAmountAxisTick, getGameTooltipLabel } from "@/lib/chart-format"
import { buildCumulativeDailySpend, getPreviousMonthKey } from "@/lib/monthly-report"
import {
  isSortOrderColumnMissingError,
  loadGameOrder,
  migrateLocalGameOrderToDbIfNeeded,
  resolveEffectiveGameOrder,
  sortByGameOrder,
} from "@/lib/game-order-storage"

const EXPENSES_PER_PAGE = 10
/** PostgREST 기본 최대 행 수. 지출은 이 단위로 끝까지 나눠 읽는다(R114-REV-001). */
const EXPENSE_FETCH_PAGE_SIZE = 1000
const INCOMES_PER_PAGE = 10

interface IncomeRow {
  id: string
  category: string
  title: string
  amount: number
  income_date: string
  memo: string | null
  created_at: string
}

/** `incomes` not migrated yet (R93): behave as an empty income history instead of failing the page. */
function isMissingIncomesTable(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42P01" || code === "PGRST205"
}
const SUBSCRIPTIONS_PER_PAGE = 12

const LOAD_SECTION_LABELS = {
  expenses: "지출 내역",
  subscriptions: "정기 구독",
  incomes: "수익 내역",
  budgets: "예산",
} as const
type LoadSection = keyof typeof LOAD_SECTION_LABELS

function getPaginationRange(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total]
  }
  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total]
  }
  return [1, "...", current - 1, current, current + 1, "...", total]
}
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

const EXPENSE_COLUMNS =
  "id, title, final_amount, status, cancellation_kind, target_date, start_date, end_date, game_id, schedule_id, pickup_schedule_id, template_id, billing_cycle, category, original_price, discount_amount, point_discount_amount, used_points, earned_points, payment_method, point_platform, deduct_from_asset, memo, games(name, default_icon_url)"

interface ExpenseRow {
  id: string
  title: string
  final_amount: number
  status: "PLANNED" | "CONFIRMED" | "CANCELLED"
  cancellation_kind?: "PLANNED_CANCEL" | "TEMPLATE_DEACTIVATION" | "PAYMENT_REFUND" | null
  target_date: string
  start_date?: string | null
  end_date: string | null
  game_id: string | null
  schedule_id?: string | null
  pickup_schedule_id?: string | null
  template_id?: string | null
  billing_cycle?: string | null
  category: string
  original_price: number
  discount_amount?: number
  point_discount_amount?: number
  used_points?: number
  earned_points?: number
  payment_method: string
  point_platform?: string | null
  deduct_from_asset?: boolean
  memo?: string | null
  games?: { name?: string; default_icon_url?: string } | null
}

interface SubscriptionTemplateRow {
  id: string
  title: string
  category: string
  cycle_type?: SubscriptionCycleType
  billing_day: number
  interval_days?: number
  default_price: number
  payment_method: string
  auto_confirm?: boolean
  is_active: boolean
  game_id: string | null
  games?: { name?: string; default_icon_url?: string } | null
}

const CATEGORY_COLORS: Record<string, string> = {
  게임: "#6366F1",
  "정기 구독": "#10B981",
  식비: "#F59E0B",
  교통: "#06B6D4",
  생활: "#EC4899",
  기타: "#8B5CF6",
}

// 게임별 과금 분석 차트용 다중 컬러 팔레트 (게임 간 명확한 시각적 구분)
const GAME_CHART_PALETTE: Array<{ base: string; active: string }> = [
  { base: "#6366F1", active: "#818CF8" }, // Indigo
  { base: "#10B981", active: "#34D399" }, // Emerald
  { base: "#F59E0B", active: "#FBBF24" }, // Amber
  { base: "#EC4899", active: "#F472B6" }, // Pink
  { base: "#06B6D4", active: "#22D3EE" }, // Cyan
  { base: "#8B5CF6", active: "#A78BFA" }, // Violet
  { base: "#F97316", active: "#FB923C" }, // Orange
  { base: "#14B8A6", active: "#2DD4BF" }, // Teal
]

const MONTH_CURRENT = "CURRENT"
const MONTH_ALL = "ALL"

// 모바일 터치 시 Tooltip이 카드 밖으로 벗어나지 않도록 너비를 제한하고 줄바꿈 허용
const TOOLTIP_WRAPPER_STYLE = { maxWidth: "min(240px, 70vw)", whiteSpace: "normal", zIndex: 20 } as const

const formatMonthLabel = (monthKey: string) => {
  const [year, month] = monthKey.split("-")
  return `${year}년 ${parseInt(month, 10)}월`
}

interface MonthOption {
  value: string
  label: string
}

// 이번 달(자동 갱신) + 기록이 있는 다른 연·월(최신순) + 전체 기간
const buildMonthOptions = (targetDates: string[], currentMonthKey: string): MonthOption[] => {
  const months = Array.from(new Set(targetDates.map((d) => d.slice(0, 7))))
    .filter((m) => m !== currentMonthKey)
    .sort((a, b) => b.localeCompare(a))
  return [
    { value: MONTH_CURRENT, label: `이번 달 (${formatMonthLabel(currentMonthKey)})` },
    ...months.map((m) => ({ value: m, label: formatMonthLabel(m) })),
    { value: MONTH_ALL, label: "전체 기간" },
  ]
}

interface GameBudgetRow {
  game_id: string
  monthly_budget: number
  name: string
}

/** 이전 달 키(YYYY-MM). */
const previousMonthKey = (monthKey: string) => {
  const [year, month] = monthKey.split("-").map(Number)
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`
}

const matchesMonth = (selected: string, targetDate: string, currentMonthKey: string) => {
  if (selected === MONTH_ALL) return true
  return targetDate.slice(0, 7) === (selected === MONTH_CURRENT ? currentMonthKey : selected)
}

const METHOD_LABELS: Record<string, string> = {
  WALLET: "내 지갑",
  NAVER_PAY: "네이버페이",
  GOOGLE_PLAY: "Google Play",
  GALAXY_STORE: "Galaxy Store",
}


const STATUS_LABELS: Record<string, string> = {
  PLANNED: "예정",
  CONFIRMED: "확정",
  CANCELLED: "취소됨",
}

export default function ExpensesPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<"expenses" | "subscriptions">("expenses")
  // R146: 탭이 실제로 바뀔 때(최초 표시 포함)만 조회 1회 기록함.
  useEffect(() => {
    trackTab(`tab:expenses.${activeTab}`)
  }, [activeTab])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [templates, setTemplates] = useState<SubscriptionTemplateRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const hasLoadedInitialRef = useRef(false)
  // 조회에 실패한 영역. 빈 목록·0원이 실제 데이터처럼 보이지 않도록 안내와 재시도에 쓴다.
  const [loadFailures, setLoadFailures] = useState<Partial<Record<LoadSection, boolean>>>({})
  const [isRetrying, setIsRetrying] = useState(false)
  const markLoad = useCallback((section: LoadSection, failed: boolean) => {
    setLoadFailures((prev) => (Boolean(prev[section]) === failed ? prev : { ...prev, [section]: failed }))
  }, [])

  // 모달 제어 상태
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  // R93: the history card switches between expenses and incomes.
  const [historyView, setHistoryView] = useState<"expenses" | "incomes">("expenses")
  const [incomes, setIncomes] = useState<IncomeRow[]>([])
  const [incomePage, setIncomePage] = useState(1)
  const [deletingIncome, setDeletingIncome] = useState<IncomeRow | null>(null)
  const [isDeletingIncome, setIsDeletingIncome] = useState(false)
  const [incomeDeleteError, setIncomeDeleteError] = useState<string | null>(null)
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [deletingTemplate, setDeletingTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false)
  const [alertMessage, setAlertMessage] = useState<string | null>(null)
  const [payingExpense, setPayingExpense] = useState<PlannedExpenseInput | null>(null)
  const [editingPlannedExpense, setEditingPlannedExpense] = useState<PlannedExpenseEditInput | null>(null)
  const [detailExpense, setDetailExpense] = useState<ExpenseDetail | null>(null)
  const [autoConfirmedMap, setAutoConfirmedMap] = useState<Record<string, string>>({})
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [editingIntervalTemplate, setEditingIntervalTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [intervalRemainingDays, setIntervalRemainingDays] = useState("30")
  const [isSavingIntervalDays, setIsSavingIntervalDays] = useState(false)

  // 차트 마우스 호버 하이라이트 상태
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [activeMonthlyIndex, setActiveMonthlyIndex] = useState<number | null>(null)
  const [activeGameIndex, setActiveGameIndex] = useState<number | null>(null)
  const [categoryMonth, setCategoryMonth] = useState<string>(MONTH_CURRENT)
  const [cumulativeMonth, setCumulativeMonth] = useState<string>(MONTH_CURRENT)
  const [gameMonth, setGameMonth] = useState<string>(MONTH_CURRENT)
  // R136: 픽업별 과금 분석 — PICKUP 일정(제목 매핑·분석 버킷), 선택 게임("" = 확정 과금 1위 게임), 기간(기본 전체)
  const [pickupSchedules, setPickupSchedules] = useState<PickupScheduleLike[]>([])
  const [pickupGameId, setPickupGameId] = useState<string>("")
  const [pickupMonth, setPickupMonth] = useState<string>(MONTH_ALL)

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
      const now = new Date()
      try {
        await ensureMonthlySubscriptionExpenses(userId, now.getFullYear(), now.getMonth() + 1)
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
            .select("id, game_id, title, start_date, end_date, is_rerun")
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

  // 정기 구독 탭 정렬: [게임] (게임명 가나다순) > [정기 구독] (고정 결제 (결제일 오름차순) > 누적 충전형)
  const sortedTemplates = useMemo(() => {
    return [...templates].sort((a, b) => {
      const isGameA = a.category === "게임" || Boolean(a.game_id)
      const isGameB = b.category === "게임" || Boolean(b.game_id)

      // 1. [게임]이 [정기 구독]보다 우선
      if (isGameA && !isGameB) return -1
      if (!isGameA && isGameB) return 1

      // 1-1. [게임] 그룹 내 정렬
      if (isGameA && isGameB) {
        const gameNameA = a.games?.name || ""
        const gameNameB = b.games?.name || ""
        const gameCompare = gameNameA.localeCompare(gameNameB, "ko")
        if (gameCompare !== 0) return gameCompare

        // 동일 게임 내: 고정 결제 (결제일 오름차순) > 누적 충전형 > 버전 패스 순
        const getCycleRank = (cycle?: string) => {
          if (cycle === "MONTHLY_DAY") return 1
          if (cycle === "INTERVAL_30") return 2
          return 3
        }
        const rankDiff = getCycleRank(a.cycle_type) - getCycleRank(b.cycle_type)
        if (rankDiff !== 0) return rankDiff

        if (a.cycle_type === "MONTHLY_DAY") {
          const dayDiff = (a.billing_day || 0) - (b.billing_day || 0)
          if (dayDiff !== 0) return dayDiff
        }

        return a.title.localeCompare(b.title, "ko")
      }

      // 1-2. [정기 구독] 그룹 내 정렬: 고정 결제 (결제일 오름차순) > 누적 충전형 순서
      const getSubRank = (cycle?: string) => {
        if (cycle === "MONTHLY_DAY") return 1
        if (cycle === "INTERVAL_30") return 2
        return 3
      }
      const rankDiff = getSubRank(a.cycle_type) - getSubRank(b.cycle_type)
      if (rankDiff !== 0) return rankDiff

      if (a.cycle_type === "MONTHLY_DAY") {
        const dayDiff = (a.billing_day || 0) - (b.billing_day || 0)
        if (dayDiff !== 0) return dayDiff
      }

      return a.title.localeCompare(b.title, "ko")
    })
  }, [templates])

  const [subscriptionFilter, setSubscriptionFilter] = useState<"ALL" | "GAME" | "OTHER">("ALL")

  const filteredTemplates = useMemo(() => {
    if (subscriptionFilter === "GAME") {
      return sortedTemplates.filter((t) => t.category === "게임" || Boolean(t.game_id))
    }
    if (subscriptionFilter === "OTHER") {
      return sortedTemplates.filter((t) => t.category !== "게임" && !t.game_id)
    }
    return sortedTemplates
  }, [sortedTemplates, subscriptionFilter])

  const [currentSubscriptionPage, setCurrentSubscriptionPage] = useState(1)
  const totalSubscriptionPages = Math.max(1, Math.ceil(filteredTemplates.length / SUBSCRIPTIONS_PER_PAGE))

  useEffect(() => {
    setCurrentSubscriptionPage(1)
  }, [subscriptionFilter])

  useEffect(() => {
    if (currentSubscriptionPage > totalSubscriptionPages) {
      setCurrentSubscriptionPage(totalSubscriptionPages)
    }
  }, [currentSubscriptionPage, totalSubscriptionPages])

  const paginatedTemplates = useMemo(() => {
    const start = (currentSubscriptionPage - 1) * SUBSCRIPTIONS_PER_PAGE
    return filteredTemplates.slice(start, start + SUBSCRIPTIONS_PER_PAGE)
  }, [filteredTemplates, currentSubscriptionPage])

  // 통계: 오직 CONFIRMED 지출만 집계
  const currentMonthKey = getKstToday().slice(0, 7)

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

  const renderMonthSelect = (id: string, ariaLabel: string, value: string, onChange: (v: string) => void, options: MonthOption[]) => (
    <CustomSelect
      id={id}
      aria-label={ariaLabel}
      size="sm"
      value={value}
      onValueChange={onChange}
      options={options.map((o) => ({ value: o.value, label: o.label }))}
    />
  )

  // 현재 활성(is_active) 정기 구독 템플릿 총액 (주기별 소계 포함)
  const activeTemplateSummary = useMemo(() => {
    const labels: Record<string, string> = { MONTHLY_DAY: "매월 고정", INTERVAL_30: "누적 충전형", VERSION_PASS: "버전 패스형" }
    const groups = new Map<string, { label: string; amount: number; count: number }>()
    let total = 0
    let count = 0
    for (const tpl of templates) {
      if (!tpl.is_active) continue
      total += tpl.default_price
      count += 1
      const cycle = tpl.cycle_type ?? "MONTHLY_DAY"
      const g = groups.get(cycle) ?? { label: labels[cycle] ?? cycle, amount: 0, count: 0 }
      g.amount += tpl.default_price
      g.count += 1
      groups.set(cycle, g)
    }
    return { total, count, byCycle: Array.from(groups.values()) }
  }, [templates])

  const toggleSelectedCategory = (category: string) => {
    setSelectedCategory((prev) => (prev === category ? null : category))
  }

  // 월별 소비 추이: 오직 CONFIRMED 지출만 집계
  const monthlyData = useMemo(() => {
    const sums: Record<string, number> = {}
    for (const exp of expenses) {
      if (exp.status !== "CONFIRMED") continue
      const monthKey = exp.target_date.slice(0, 7) // 'YYYY-MM'
      sums[monthKey] = (sums[monthKey] || 0) + exp.final_amount
    }
    return Object.entries(sums)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([monthKey, amount]) => {
        const parts = monthKey.split("-")
        const monthNum = parts[1] ? parseInt(parts[1], 10) : 1
        return {
          monthKey,
          label: `${monthNum}월`,
          amount,
        }
      })
  }, [expenses])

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

  // R136 K7: 지출 목록·상세에 보일 연결 픽업 제목
  const pickupTitleById = useMemo(() => {
    const map = new Map<string, string>()
    pickupSchedules.forEach((schedule) => map.set(schedule.id, schedule.title))
    return map
  }, [pickupSchedules])
  const getPickupTitle = (expense: ExpenseRow): string | null =>
    expense.pickup_schedule_id ? pickupTitleById.get(expense.pickup_schedule_id) ?? null : null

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

  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * EXPENSES_PER_PAGE
    return displayedExpenses.slice(start, start + EXPENSES_PER_PAGE)
  }, [displayedExpenses, currentPage])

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
      point_platform: expense.point_platform ?? null,
      memo: expense.memo ?? null,
    })
    setIsExpenseModalOpen(true)
  }

  const handleOpenIntervalEdit = (template: SubscriptionTemplateRow) => {
    setEditingIntervalTemplate(template)
    const today = getKstToday()
    const plannedExp = expenses.find((e) => e.template_id === template.id && e.status === "PLANNED")
    if (plannedExp) {
      const todayMs = new Date(today + "T00:00:00+09:00").getTime()
      const targetMs = new Date(plannedExp.target_date + "T00:00:00+09:00").getTime()
      const diffDays = Math.max(0, Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24)))
      setIntervalRemainingDays(String(diffDays))
    } else {
      setIntervalRemainingDays(String(template.interval_days || 30))
    }
  }

  const handleSaveIntervalDays = async () => {
    if (!user || !editingIntervalTemplate) return
    const days = parseInt(intervalRemainingDays, 10)
    if (isNaN(days) || days < 0) return

    setIsSavingIntervalDays(true)
    const today = getKstToday()
    const newTargetDate = addDays(today, days)

    const plannedExp = expenses.find(
      (e) => e.template_id === editingIntervalTemplate.id && e.status === "PLANNED",
    )

    if (plannedExp) {
      await supabase
        .from("expenses")
        .update({ target_date: newTargetDate })
        .eq("id", plannedExp.id)
    } else {
      await supabase.from("expenses").insert({
        user_id: user.id,
        template_id: editingIntervalTemplate.id,
        game_id: editingIntervalTemplate.game_id,
        title: editingIntervalTemplate.title,
        category: editingIntervalTemplate.category,
        status: "PLANNED" as const,
        target_date: newTargetDate,
        original_price: editingIntervalTemplate.default_price,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: editingIntervalTemplate.default_price,
        payment_method: editingIntervalTemplate.payment_method,
        point_platform:
          editingIntervalTemplate.payment_method === "WALLET"
            ? null
            : editingIntervalTemplate.payment_method,
        deduct_from_asset: true,
      })
    }

    setIsSavingIntervalDays(false)
    setEditingIntervalTemplate(null)
    void loadExpenses()
  }

  const handleAddSubscription = () => {
    setEditingTemplate(null)
    setIsSubscriptionModalOpen(true)
  }

  const handleOpenEditTemplate = (template: SubscriptionTemplateRow) => {
    setEditingTemplate(template)
    setIsSubscriptionModalOpen(true)
  }

  const handleOpenDeleteTemplate = (template: SubscriptionTemplateRow) => {
    setDeletingTemplate(template)
  }

  const handleConfirmDeleteTemplate = async () => {
    if (!user || !deletingTemplate) return
    setIsDeletingTemplate(true)
    try {
      const { error: rpcError } = await supabase.rpc("delete_subscription_template", {
        p_template_id: deletingTemplate.id,
      })

      // 템플릿 삭제는 예정 회차 정리와 함께 원자적으로 처리되는 RPC로만 수행한다 (직접 DELETE는 RLS로 거부됨)
      if (rpcError) throw rpcError

      setTemplates((prev) => prev.filter((t) => t.id !== deletingTemplate.id))
      setDeletingTemplate(null)
      void loadExpenses()
    } catch (err: unknown) {
      console.error("구독 템플릿 삭제 오류:", err)
      setAlertMessage(err instanceof Error ? err.message : "구독 템플릿을 삭제하지 못했습니다.")
    } finally {
      setIsDeletingTemplate(false)
    }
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

  const handleToggleTemplateActive = async (template: SubscriptionTemplateRow) => {
    if (!user) return
    const newActive = !template.is_active
    const { error } = await supabase
      .from("subscription_templates")
      .update({ is_active: newActive })
      .eq("id", template.id)

    if (!error) {
      setTemplates((prev) =>
        prev.map((t) => (t.id === template.id ? { ...t, is_active: newActive } : t)),
      )
      if (newActive) {
        const now = new Date()
        await ensureMonthlySubscriptionExpenses(user.id, now.getFullYear(), now.getMonth() + 1).catch(() => {})
      }
      void loadExpenses()
    }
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

  if (!user) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-2xl font-bold text-primary">소비</h1>
        <EmptyState
          message="소비 기록은 로그인 후 이용할 수 있습니다."
          hint="로그인하면 지출, 정기 구독, 예산 및 통계를 관리할 수 있습니다."
        />
        <div className="flex justify-center">
          <Button onClick={() => { window.location.href = "/auth" }}>로그인하러 가기</Button>
        </div>
      </div>
    )
  }
  if (isLoading && !hasLoadedInitialRef.current) return <ExpensesPageSkeleton />
  return (
    <div className="w-full overflow-x-hidden space-y-4 animate-fade-in">
      {/* 헤더 */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">소비</h1>
          <p className="mt-1 text-sm text-content-secondary">카테고리별 지출 통계 및 전체 내역</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-tour="expenses-actions">
          {activeTab === "expenses" ? (
            <>
              <Button
                data-track="btn:expense.import"
                variant="outline"
                onClick={() => setIsImportModalOpen(true)}
                className="h-10 font-medium"
              >
                CSV 가져오기
              </Button>
              <Button
                data-track="btn:income.add"
                onClick={() => setIsIncomeModalOpen(true)}
                className="h-10 bg-success hover:bg-success/90 text-primary-foreground font-medium"
              >
                + 수익 추가
              </Button>
              <Button
                data-track="btn:expense.add"
                onClick={handleAddExpense}
                className="h-10 bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
              >
                + 지출 추가
              </Button>
            </>
          ) : (
            <Button
              data-track="btn:subscription.add"
              onClick={handleAddSubscription}
              className="h-10 bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
            >
              + 구독 추가
            </Button>
          )}
        </div>
      </header>

      {failedSections.length > 0 && (
        <LoadErrorBanner
          message={`${failedSections.map((key) => LOAD_SECTION_LABELS[key]).join(" · ")} 정보를 불러오지 못했습니다. 화면의 목록과 금액이 실제와 다를 수 있습니다.`}
          isRetrying={isRetrying}
          onRetry={() => void handleRetryLoad()}
        />
      )}

      {/* 뷰 전환 서브 탭 */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as "expenses" | "subscriptions")}
        className="w-full"
      >
        <TabsList className="bg-surface-2 border border-line" data-tour="expenses-tabs">
          <TabsTrigger value="expenses" onClick={() => setActiveTab("expenses")}>
            지출 내역 및 통계
          </TabsTrigger>
          <TabsTrigger value="subscriptions" onClick={() => setActiveTab("subscriptions")}>
            정기 구독
          </TabsTrigger>
        </TabsList>

        {/* 탭 1: 지출 내역 및 통계 */}
        <TabsContent value="expenses" className="space-y-4 mt-4">
          <div data-tour="expenses-budget">
            <TwoMonthBudgetCard comparison={twoMonthComparison} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 카테고리별 지출 비중 (원그래프) */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>카테고리별 지출 비중</CardTitle>
                {renderMonthSelect("category-month-select", "카테고리별 지출 비중 기간 선택", categoryMonth, setCategoryMonth, categoryMonthOptions)}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between min-h-[300px]">
                {categoryData.length === 0 ? (
                  <EmptyState message="확정된 지출 내역이 없습니다." hint="결제 완료된 지출만 통계에 집계됩니다. 다른 기간을 선택해 보세요." />
                ) : (
                  <>
                    <div className="h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart accessibilityLayer={false}>
                          <Pie
                            data={categoryData}
                            dataKey="amount"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={3}
                            onMouseLeave={() => setActiveCategoryIndex(null)}
                          >
                            {categoryData.map((entry, index) => {
                              const isHovered = activeCategoryIndex === index
                              return (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={entry.color}
                                  stroke={isHovered ? "#FFFFFF" : "rgb(var(--surface))"}
                                  strokeWidth={isHovered ? 3 : 2}
                                  cursor="pointer"
                                  onMouseEnter={() => setActiveCategoryIndex(index)}
                                  onClick={() => toggleSelectedCategory(entry.category)}
                                  style={{
                                    transition: "all 0.15s ease",
                                    outline: "none",
                                  }}
                                />
                              )
                            })}
                          </Pie>
                          <Tooltip
                            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                            contentStyle={{
                              backgroundColor: "rgb(var(--surface))",
                              borderColor: "rgb(var(--border))",
                              borderRadius: "8px",
                              color: "rgb(var(--text-primary))",
                            }}
                            itemStyle={{ color: "rgb(var(--text-primary))" }}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            formatter={(value: any, _name: any, props: any) => {
                              const percent = props.payload.percent ?? 0
                              return [`${Number(value).toLocaleString()} 원 (${percent}%)`, props.payload.category]
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 pt-3 border-t border-line">
                      {categoryData.map((item, index) => {
                        const isHovered = activeCategoryIndex === index
                        return (
                          <button
                            data-track="btn:expense.category_filter"
                            type="button"
                            key={item.category}
                            aria-expanded={selectedCategory === item.category}
                            className={`flex items-center gap-2 text-xs p-1.5 rounded-md transition-all cursor-pointer text-left ${
                              isHovered || selectedCategory === item.category
                                ? "bg-surface-2 ring-1 ring-primary/50 shadow-sm"
                                : "hover:bg-surface-2/60"
                            }`}
                            onMouseEnter={() => setActiveCategoryIndex(index)}
                            onMouseLeave={() => setActiveCategoryIndex(null)}
                            onClick={() => toggleSelectedCategory(item.category)}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0 transition-all"
                              style={{
                                backgroundColor: item.color,
                                boxShadow: isHovered ? `0 0 8px ${item.color}` : "none",
                                transform: isHovered ? "scale(1.2)" : "scale(1)",
                              }}
                            />
                            <span className={`truncate transition-colors ${isHovered ? "text-content font-medium" : "text-content-secondary"}`}>
                              {item.category}
                            </span>
                            <span className={`font-semibold ml-auto transition-colors ${isHovered ? "text-primary" : "text-content"}`}>
                              {item.percent}%
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    {selectedCategory && selectedCategoryExpenses && (
                      <div
                        className="mt-3 rounded-md border border-line bg-surface-2/40"
                        data-testid="category-expense-accordion"
                      >
                        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-line">
                          <div className="min-w-0 text-sm font-semibold text-content truncate">
                            {selectedCategory}
                            <span className="ml-2 text-xs font-normal text-content-secondary">
                              {selectedCategoryExpenses.items.length}건 · {selectedCategoryExpenses.total.toLocaleString()} 원
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label="카테고리 내역 닫기"
                            onClick={() => setSelectedCategory(null)}
                          >
                            닫기
                          </Button>
                        </div>
                        <ul className="max-h-60 overflow-y-auto divide-y divide-line">
                          {selectedCategoryExpenses.items.map((exp) => (
                            <li key={exp.id}>
                              <button
                                type="button"
                                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-surface-2"
                                onClick={() => handleOpenRefund(exp)}
                              >
                                <span className="min-w-0">
                                  <span className="block truncate text-content">{exp.title}</span>
                                  <span className="block text-content-secondary">{exp.target_date}</span>
                                </span>
                                <span className="shrink-0 font-semibold text-content">
                                  {exp.final_amount.toLocaleString()} 원
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* 월별 소비 추이 (세로 막대그래프) */}
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>월별 소비 추이</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 min-h-[300px]">
                {monthlyData.length === 0 ? (
                  <EmptyState message="확정된 소비 추이 데이터가 없습니다." hint="결제 완료된 지출만 추이에 반영됩니다." />
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        accessibilityLayer={false}
                        data={monthlyData}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                        onMouseLeave={() => setActiveMonthlyIndex(null)}
                      >
                        <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
                        <XAxis
                          dataKey="label"
                          axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                          tickLine={{ stroke: "rgb(var(--border))" }}
                          tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
                        />
                        <YAxis
                          axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                          tickLine={{ stroke: "rgb(var(--border))" }}
                          tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          tickFormatter={formatAmountAxisTick}
                        />
                        <Tooltip
                          wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                          cursor={false}
                          contentStyle={{
                            backgroundColor: "rgb(var(--surface))",
                            borderColor: "rgb(var(--border))",
                            borderRadius: "8px",
                            color: "rgb(var(--text-primary))",
                          }}
                          itemStyle={{ color: "rgb(var(--text-primary))" }}
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          formatter={(value: any) => [`${Number(value).toLocaleString()} 원`, "소비액"]}
                        />
                        <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={36}>
                          {monthlyData.map((_, index) => {
                            const isHovered = activeMonthlyIndex === index
                            return (
                              <Cell
                                key={`month-${index}`}
                                fill={isHovered ? "#818CF8" : "#6366F1"}
                                stroke={isHovered ? "rgb(var(--text-primary))" : "rgb(var(--text-secondary))"}
                                strokeWidth={isHovered ? 2.5 : 1.5}
                                cursor="pointer"
                                onMouseEnter={() => setActiveMonthlyIndex(index)}
                                style={{
                                  transition: "all 0.15s ease",
                                }}
                              />
                            )
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 일별 누적 확정 지출 (R118-C) */}
            <Card className="flex flex-col lg:col-span-2">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>일별 누적 확정 지출</CardTitle>
                {renderMonthSelect("cumulative-month-select", "일별 누적 확정 지출 기간 선택", cumulativeMonth, setCumulativeMonth, cumulativeMonthOptions)}
              </CardHeader>
              <CardContent className="flex-1 min-h-[300px]">
                {!cumulativeData.hasSpending ? (
                  <EmptyState message="확정된 지출 내역이 없습니다." hint="결제 완료된 지출만 누적 추이에 반영됩니다. 다른 기간을 선택해 보세요." />
                ) : (
                  <div
                    role="img"
                    aria-label={`${Number(cumulativeMonthKey.slice(5))}월 일별 누적 확정 지출 차트`}
                    className="h-[260px] w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart accessibilityLayer={false} data={cumulativeData.days} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
                        <XAxis
                          dataKey="day"
                          axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                          tickLine={{ stroke: "rgb(var(--border))" }}
                          tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
                          tickFormatter={(value) => `${value}일`}
                        />
                        <YAxis
                          axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                          tickLine={{ stroke: "rgb(var(--border))" }}
                          tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
                          tickFormatter={formatAmountAxisTick}
                        />
                        <Tooltip
                          wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                          contentStyle={{
                            backgroundColor: "rgb(var(--surface))",
                            borderColor: "rgb(var(--border))",
                            borderRadius: "8px",
                            color: "rgb(var(--text-primary))",
                          }}
                          itemStyle={{ color: "rgb(var(--text-primary))" }}
                          labelFormatter={(label) => `${label}일`}
                          formatter={(value: unknown) => `${Number(value).toLocaleString()} 원`}
                        />
                        {/* 범례 순서는 "이전 달 → 선택한 달"이다. Recharts 기본 정렬(itemSorter="value")은 이름 문자열 순이라 "10월"이 "9월"보다 앞서 순서가 뒤집히므로 끄고, 아래 Line 선언 순서를 그대로 쓴다. */}
                        <Legend wrapperStyle={{ fontSize: 12 }} itemSorter={null} />
                        <Line
                          type="monotone"
                          dataKey="previous"
                          name={`${Number(getPreviousMonthKey(cumulativeMonthKey).slice(5))}월`}
                          stroke="rgb(var(--text-secondary))"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          dot={false}
                          connectNulls={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="current"
                          name={`${Number(cumulativeMonthKey.slice(5))}월`}
                          stroke="#6366F1"
                          strokeWidth={2}
                          dot={false}
                          connectNulls={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 게임별 과금 분석 (Phase 12.21) */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 pb-2">
              <div>
                <CardTitle>게임별 과금 분석</CardTitle>
                <p className="text-xs text-content-secondary mt-1">
                  확정 결제 기준 게임별 소비액과 비중을 분석합니다.
                </p>
              </div>
              {renderMonthSelect("game-month-select", "게임별 과금 분석 기간 선택", gameMonth, setGameMonth, gameMonthOptions)}
            </CardHeader>
            <CardContent className="min-h-[260px] pt-4">
              {!gameStatsData.hasData ? (
                <EmptyState
                  message="확정된 게임 과금 데이터가 없습니다."
                  hint="게임 카테고리의 확정 지출이 등록되면 게임별 과금액 통계가 표시됩니다."
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-12 items-start">
                  {/* 가로 막대 차트 (좌측 7컬럼) */}
                  <div className="lg:col-span-7 space-y-2 min-w-0 w-full overflow-hidden">
                    <p className="text-xs font-medium text-content-secondary">게임별 과금액 (원)</p>
                    <div style={{ height: Math.max(220, gameStatsData.list.length * 42) }} className="w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          accessibilityLayer={false}
                          data={gameStatsData.list}
                          layout="vertical"
                          margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                          onMouseLeave={() => setActiveGameIndex(null)}
                        >
                          <CartesianGrid horizontal={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
                          <XAxis
                            type="number"
                            axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                            tickLine={{ stroke: "rgb(var(--border))" }}
                            tick={{ fill: "rgb(var(--text-secondary))", fontSize: 11 }}
                            tickFormatter={formatAmountAxisTick}
                          />
                          <YAxis
                            type="category"
                            dataKey="key"
                            axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                            tickLine={false}
                            tick={(tickProps: { x?: number | string; y?: number | string; payload?: { value: string } }) => {
                              const item = gameStatsData.list.find((g) => g.key === tickProps.payload?.value)
                              const x = Number(tickProps.x ?? 0)
                              const y = Number(tickProps.y ?? 0)
                              return (
                                <g transform={`translate(${x - 28},${y - 12})`}>
                                  <title>{item?.name}</title>
                                  <clipPath id={`game-icon-clip-${item?.key}`}>
                                    <rect width={24} height={24} rx={5} />
                                  </clipPath>
                                  {item?.iconUrl ? (
                                    <image
                                      href={item.iconUrl}
                                      width={24}
                                      height={24}
                                      preserveAspectRatio="xMidYMid slice"
                                      clipPath={`url(#game-icon-clip-${item.key})`}
                                      data-testid={`game-axis-icon-${item.key}`}
                                    />
                                  ) : (
                                    <>
                                      <rect width={24} height={24} rx={5} fill="rgb(var(--surface-2))" stroke="rgb(var(--border))" />
                                      <DefaultGamepadIcon x={3} y={3} width={18} height={18} />
                                    </>
                                  )}
                                </g>
                              )
                            }}
                            width={40}
                          />
                          <Tooltip
                            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                            cursor={false}
                            contentStyle={{
                              backgroundColor: "rgb(var(--surface))",
                              borderColor: "rgb(var(--border))",
                              borderRadius: "8px",
                              color: "rgb(var(--text-primary))",
                            }}
                            itemStyle={{ color: "rgb(var(--text-primary))" }}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            formatter={(value: any, _name: any, props: any) => [
                              `${Number(value).toLocaleString()} 원 (${props.payload.percent}%)`,
                              "게임 과금액",
                            ]}
                            labelFormatter={(label: unknown) => getGameTooltipLabel(label, gameStatsData.list)}
                          />
                          <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={24}>
                            {gameStatsData.list.map((entry, idx) => {
                              const isHovered = activeGameIndex === idx
                              const baseFill = entry.color
                              const activeFill = entry.activeColor
                              return (
                                <Cell
                                  key={`cell-${idx}`}
                                  fill={isHovered ? activeFill : baseFill}
                                  stroke={isHovered ? "rgb(var(--text-primary))" : "rgb(var(--text-secondary))"}
                                  strokeWidth={isHovered ? 2.5 : 1.5}
                                  cursor="pointer"
                                  onMouseEnter={() => setActiveGameIndex(idx)}
                                  style={{
                                    transition: "all 0.15s ease",
                                  }}
                                />
                              )
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 게임 랭킹 및 비중 카드 (우측 5컬럼) */}
                  <div className="lg:col-span-5 space-y-3 bg-surface-2/60 p-4 rounded-lg border border-line min-w-0 w-full overflow-hidden">
                    <div className="flex items-center justify-between border-b border-line pb-2.5">
                      <span className="text-xs font-semibold text-content">게임 과금 순위</span>
                      <span className="text-xs text-content-secondary">
                        총 {gameStatsData.totalGameSpent.toLocaleString()} 원
                      </span>
                    </div>
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {gameStatsData.list.map((item, index) => {
                        const isHovered = activeGameIndex === index
                        return (
                          <div
                            key={item.key}
                            className={`flex items-center justify-between text-xs py-1.5 px-2 rounded transition-all cursor-pointer ${
                              isHovered
                                ? "bg-surface-2 ring-1 ring-primary/50 shadow-sm"
                                : "bg-surface-1/40 hover:bg-surface-1"
                            }`}
                            onMouseEnter={() => setActiveGameIndex(index)}
                            onMouseLeave={() => setActiveGameIndex(null)}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                              <span
                                className={`w-5 h-5 flex items-center justify-center rounded text-[11px] font-bold shrink-0 ${
                                  index === 0
                                    ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/40"
                                    : index === 1
                                    ? "bg-slate-400/20 text-slate-700 dark:text-slate-300 border border-slate-400/40"
                                    : index === 2
                                    ? "bg-amber-700/20 text-amber-700 dark:text-amber-500 border border-amber-700/40"
                                    : "bg-surface-2 text-content-muted"
                                }`}
                              >
                                {index + 1}
                              </span>
                              <span
                                data-testid={`game-color-dot-${item.key}`}
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className={`font-medium truncate ${isHovered ? "text-primary" : "text-content"}`} title={item.name}>
                                {item.name}
                              </span>
                            </div>
                            <div className="text-right shrink-0 ml-3">
                              <span className={`font-semibold block ${isHovered ? "text-primary" : "text-content"}`}>
                                {item.amount.toLocaleString()} 원
                              </span>
                              <span className="text-[11px] text-content-secondary">
                                {item.percent}% ({item.count}건)
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
              {gameBudgetSummary && (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  <p data-testid="game-spend-month-over-month" className="text-xs text-content-secondary">
                    {gameBudgetSummary.previous > 0
                      ? (() => {
                          const diff = gameBudgetSummary.current - gameBudgetSummary.previous
                          const percent = Math.round((diff / gameBudgetSummary.previous) * 100)
                          const sign = diff > 0 ? "+" : diff < 0 ? "-" : ""
                          return `게임 확정 결제 전월 대비 ${sign}${Math.abs(diff).toLocaleString()}원 (${percent > 0 ? "+" : ""}${percent}%)`
                        })()
                      : "게임 확정 결제 전월 대비: 전월 기록 없음"}
                  </p>
                  {gameBudgetSummary.usage.length > 0 && (
                    <div className="space-y-2" data-testid="game-budget-list">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-content">게임별 예산</span>
                        <span className="text-[11px] text-content-muted">예정 포함 · 게임 연결 지출 전체 기준</span>
                      </div>
                      {gameBudgetSummary.usage.map((item) => {
                        const percent = Math.round(item.ratio * 100)
                        const barColor = item.ratio >= 1 ? "bg-danger" : item.ratio >= 0.8 ? "bg-warning" : "bg-primary"
                        const textColor = item.ratio >= 1 ? "text-danger" : item.ratio >= 0.8 ? "text-warning" : "text-content-secondary"
                        return (
                          <div key={item.game_id} className="space-y-1" data-testid={`game-budget-${item.game_id}`}>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-content truncate" title={item.name}>
                                {item.name}
                              </span>
                              <span className={`shrink-0 ${textColor}`}>
                                {item.used.toLocaleString()} / {item.budget.toLocaleString()} 원 ({percent}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, percent)}%` }} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 픽업별 과금 분석 (R136 K10): 게임별 과금 분석은 그대로 두고, 게임·기간별 픽업 배너 소비를 일반 과금과 분리해 보여 줌 */}
          <Card className="flex flex-col" data-testid="pickup-spend-card">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 pb-2">
              <div>
                <CardTitle>픽업별 과금 분석</CardTitle>
                <p className="text-xs text-content-secondary mt-1">
                  확정 결제 기준 선택한 게임의 픽업 배너별 소비액과 일반 과금을 구분해 보여 줍니다.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pickupAnalysis.gameOptions.length > 0 && (
                  <CustomSelect
                    id="pickup-game-select"
                    aria-label="픽업별 과금 분석 게임 선택"
                    size="sm"
                    value={pickupAnalysis.selectedGameId}
                    onValueChange={setPickupGameId}
                    options={pickupAnalysis.gameOptions.map((g) => ({ value: g.id, label: g.name }))}
                  />
                )}
                {renderMonthSelect("pickup-month-select", "픽업별 과금 분석 기간 선택", pickupMonth, setPickupMonth, gameMonthOptions)}
              </div>
            </CardHeader>
            <CardContent className="min-h-[160px] pt-4">
              {!pickupAnalysis.breakdown ||
              pickupAnalysis.breakdown.unassigned.count + pickupAnalysis.breakdown.pickups.reduce((sum, bucket) => sum + bucket.count, 0) === 0 ? (
                <EmptyState
                  message="확정된 게임 과금 데이터가 없습니다."
                  hint="선택한 게임·기간에 확정 지출이 등록되면 픽업별 과금액이 표시됩니다."
                />
              ) : (
                <div className="space-y-3" data-testid="pickup-spend-list">
                  <div className="flex items-center justify-between border-b border-line pb-2.5 text-xs">
                    <span className="font-semibold text-content">픽업 배너별 과금</span>
                    <span className="text-content-secondary">픽업 과금 합계 {pickupAnalysis.breakdown.total.toLocaleString()} 원</span>
                  </div>
                  {[...pickupAnalysis.breakdown.pickups, pickupAnalysis.breakdown.unassigned]
                    .filter((bucket) => bucket.scheduleId !== null || bucket.count > 0)
                    .map((bucket, index) => {
                      const color =
                        bucket.scheduleId === null ? "#64748B" : GAME_CHART_PALETTE[index % GAME_CHART_PALETTE.length].base
                      const percent = Math.round(bucket.share)
                      return (
                        <div
                          key={bucket.scheduleId ?? "UNASSIGNED"}
                          data-testid={bucket.scheduleId ? "pickup-spend-item" : "pickup-spend-unassigned"}
                          className="space-y-1"
                        >
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="min-w-0 truncate font-medium text-content" title={bucket.title}>
                              {bucket.title}
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="font-semibold text-content">{bucket.amount.toLocaleString()} 원</span>
                              <span className="ml-2 text-[11px] text-content-secondary">
                                {percent}% ({bucket.count}건)
                              </span>
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                            <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                          </div>
                        </div>
                      )
                    })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 전체 지출 내역 목록 영역 */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
              <div role="group" aria-label="내역 구분" className="flex basis-full gap-1.5">
                {([["expenses", "지출 내역"], ["incomes", "수익 내역"]] as const).map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={historyView === value ? "default" : "outline"}
                    aria-pressed={historyView === value}
                    onClick={() => setHistoryView(value)}
                    className="h-8 px-3 text-xs"
                  >
                    {label}
                  </Button>
                ))}
              </div>
              {historyView === "incomes" && (
                <div>
                  <CardTitle>수익 내역</CardTitle>
                  <p data-testid="income-summary" className="text-xs text-content-secondary mt-1">
                    {`등록된 수익 ${incomes.length.toLocaleString()}건 · 총 수익 +${totalIncomeAmount.toLocaleString()} 원`}
                  </p>
                </div>
              )}
              {historyView === "expenses" && (<>
              <div>
                <CardTitle>{showPastExpenses ? "과거 지출 기록" : "전체 지출 내역"}</CardTitle>
                <p className="text-xs text-content-secondary mt-1">
                  {showPastExpenses
                    ? `종료일 기준 7일이 경과한 지난 지출 내역입니다. (총 ${pastExpenses.length}건)`
                    : `진행 중이거나 최근 7일 이내 및 예정 지출 내역입니다. (총 ${activeExpenses.length}건)`}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <label className="flex items-center gap-1.5 text-xs text-content-secondary cursor-pointer select-none">
                  <Checkbox
                    checked={hideCancelledExpenses}
                    onChange={(e) => setHideCancelledExpenses(e.target.checked)}
                  />
                  <span>취소 내역 숨기기</span>
                </label>
                <Button
                  data-track="btn:expense.show_past"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPastExpenses((prev) => !prev)}
                  className="text-xs h-8 px-2.5 flex items-center gap-1.5 shrink-0"
                >
                  <History className="h-3.5 w-3.5" />
                  {showPastExpenses ? "최근 내역 보기" : `과거 기록 (${pastExpenses.length})`}
                </Button>
              </div>
              </>)}
            </CardHeader>
            {historyView === "incomes" ? (
            <CardContent className="pt-4">
              {incomes.length === 0 ? (
                <EmptyState
                  message={loadFailures.incomes ? "수익 내역을 불러오지 못했습니다." : "등록된 수익 내역이 없습니다."}
                  hint={loadFailures.incomes ? "위의 '다시 시도' 버튼을 눌러 주세요." : "우측 상단 '+ 수익 추가' 버튼으로 새 수익을 등록해 보세요."}
                />
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table data-testid="income-table" className="w-full text-left text-sm">
                      <thead className="border-b border-line text-xs text-content-muted">
                        <tr>
                          <th className="pb-3 font-medium">입금일</th>
                          <th className="pb-3 font-medium">항목명</th>
                          <th className="pb-3 font-medium">수익 유형</th>
                          <th className="pb-3 font-medium text-right">입금 금액</th>
                          <th className="pb-3 font-medium text-right">액션</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {paginatedIncomes.map((income) => (
                          <tr key={income.id} data-testid="income-row">
                            <td className="py-3 text-content-secondary">{income.income_date}</td>
                            <td className="py-3 font-medium">{income.title}</td>
                            <td className="py-3">
                              <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-xs text-content-secondary">{income.category}</span>
                            </td>
                            <td className="py-3 text-right font-semibold text-success">{`+${income.amount.toLocaleString()} 원`}</td>
                            <td className="py-3 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`${income.title} 삭제`}
                                onClick={() => {
                                  setIncomeDeleteError(null)
                                  setDeletingIncome(income)
                                }}
                                className="h-8 px-2 text-xs text-danger"
                              >
                                삭제
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="md:hidden space-y-2">
                    {paginatedIncomes.map((income) => (
                      <div key={income.id} data-testid="income-card" className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 p-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{income.title}</p>
                          <p className="text-xs text-content-muted">{`${income.income_date} · ${income.category}`}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-semibold text-success">{`+${income.amount.toLocaleString()} 원`}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`${income.title} 삭제`}
                            onClick={() => {
                              setIncomeDeleteError(null)
                              setDeletingIncome(income)
                            }}
                            className="h-8 px-2 text-xs text-danger"
                          >
                            삭제
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-content-secondary">
                    <div data-testid="income-pagination-info">
                      총 <span className="font-semibold text-content">{incomes.length.toLocaleString()}</span>건 중{" "}
                      <span className="font-semibold text-content">
                        {(incomePage - 1) * INCOMES_PER_PAGE + 1} - {Math.min(incomePage * INCOMES_PER_PAGE, incomes.length)}
                      </span>
                      건 표시 (페이지 <span className="font-semibold text-content">{incomePage}</span> / {totalIncomePages})
                    </div>
                    {totalIncomePages > 1 && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setIncomePage((p) => Math.max(1, p - 1))}
                          disabled={incomePage === 1}
                          aria-label="수익 이전 페이지"
                          className="h-8 px-2 text-xs"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setIncomePage((p) => Math.min(totalIncomePages, p + 1))}
                          disabled={incomePage === totalIncomePages}
                          aria-label="수익 다음 페이지"
                          className="h-8 px-2 text-xs"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
            ) : (
            <CardContent className="pt-4">
              {restoreError && (
                <p role="alert" className="mb-3 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
                  {restoreError}
                </p>
              )}
              {displayedExpenses.length === 0 ? (
                <EmptyState
                  message={loadFailures.expenses ? "지출 내역을 불러오지 못했습니다." : showPastExpenses ? "과거 지출 내역이 없습니다." : "최근 지출 내역이 없습니다."}
                  hint={loadFailures.expenses ? "위의 '다시 시도' 버튼을 눌러 주세요." : showPastExpenses ? "'최근 내역 보기'를 눌러 돌아갈 수 있습니다." : "우측 상단 '+ 지출 추가' 버튼으로 새 지출을 등록해 보세요."}
                />
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-line text-xs text-content-muted">
                        <tr>
                          <th className="pb-3 font-medium">날짜</th>
                          <th className="pb-3 font-medium">항목명</th>
                          <th className="pb-3 font-medium">카테고리</th>
                          <th className="pb-3 font-medium">결제수단</th>
                          <th className="pb-3 font-medium text-right">결제금액</th>
                          <th className="pb-3 font-medium text-center">상태</th>
                          <th className="pb-3 font-medium text-right">액션</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {paginatedExpenses.map((expense) => (
                          <tr key={expense.id} className="hover:bg-surface-2/40 transition-colors">
                            <td className="py-3 text-content-secondary whitespace-nowrap">
                              {getExpenseEffectiveDate(expense)}
                            </td>
                            <td className="py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                {(() => {
                                  const iconUrl =
                                    (expense.game_id ? gameIcons[expense.game_id] : undefined) ||
                                    expense.games?.default_icon_url
                                  if (!iconUrl) return null
                                  return (
                                    <div className="h-6 w-6 rounded overflow-hidden shrink-0">
                                      <GameIcon
                                        src={iconUrl}
                                        alt=""
                                        priority
                                      />
                                    </div>
                                  )
                                })()}
                                <span className="font-medium text-content">{expense.title}</span>
                                {getPickupTitle(expense) && (
                                  <span
                                    data-testid="expense-pickup-badge"
                                    className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                                  >
                                    {getPickupTitle(expense)}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-content-secondary">{expense.category}</td>
                            <td className="py-3 text-content-secondary whitespace-nowrap">
                              {METHOD_LABELS[expense.payment_method] || expense.payment_method}
                            </td>
                            <td className="py-3 text-right font-semibold text-info whitespace-nowrap">
                              {expense.final_amount.toLocaleString()} 원
                            </td>
                            <td className="py-3 text-center">
                              <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                                    expense.status === "CONFIRMED"
                                      ? "bg-success/15 text-success"
                                      : expense.status === "PLANNED"
                                      ? "bg-warning/15 text-warning"
                                      : "bg-danger/15 text-danger"
                                  }`}
                                >
                                  {STATUS_LABELS[expense.status] || expense.status}
                                </span>
                                {expense.status === "CONFIRMED" && autoConfirmedMap[expense.id] && (
                                  <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-medium bg-primary/15 text-primary">
                                    자동 확정
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-right whitespace-nowrap">
                              {expense.status === "PLANNED" && (
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    data-track="btn:expense.confirm_payment"
                                    size="sm"
                                    onClick={() => handleConfirmPlanned(expense)}
                                    className="h-7 px-2.5 text-xs bg-primary hover:bg-primary-hover text-primary-foreground"
                                  >
                                    확정
                                  </Button>
                                  <Button
                                    data-track="btn:expense.edit"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleEditPlanned(expense)}
                                    className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                                  >
                                    수정
                                  </Button>
                                  <Button
                                    data-track="btn:expense.refund"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void handleCancelPlanned(expense.id)}
                                    className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                                  >
                                    취소
                                  </Button>
                                </div>
                              )}
                              {expense.status === "CONFIRMED" && (
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    data-track="btn:expense.edit"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenRefund(expense)}
                                    className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                                  >
                                    상세 / 수정
                                  </Button>
                                  <Button
                                    data-track="btn:expense.refund"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenRefund(expense)}
                                    className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                                  >
                                    환불
                                  </Button>
                                </div>
                              )}
                              {expense.status === "CANCELLED" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleRestoreCancelled(expense.id)}
                                  className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                                >
                                  되돌리기
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden space-y-3">
                    {paginatedExpenses.map((expense) => (
                      <div
                        key={expense.id}
                        className="relative overflow-hidden p-3.5 rounded-lg border border-line bg-surface-2 text-sm space-y-2.5"
                      >
                        {(() => {
                          const iconUrl =
                            (expense.game_id ? gameIcons[expense.game_id] : undefined) ||
                            expense.games?.default_icon_url
                          if (!iconUrl) return null
                          return (
                            <div
                              className="absolute right-0 top-0 bottom-0 w-28 bg-no-repeat bg-right bg-cover z-0 pointer-events-none"
                              style={{
                                backgroundImage: `url(${iconUrl})`,
                                maskImage: "linear-gradient(to right, transparent, black)",
                                WebkitMaskImage: "linear-gradient(to right, transparent, black)",
                                opacity: 0.2,
                              }}
                            />
                          )
                        })()}
                        <div className="flex justify-between items-start relative z-10">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-content">{expense.title}</p>
                              {getPickupTitle(expense) && (
                                <span
                                  data-testid="expense-pickup-badge"
                                  className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                                >
                                  {getPickupTitle(expense)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-content-secondary mt-0.5">
                              {getExpenseEffectiveDate(expense)} · {expense.category} ·{" "}
                              {METHOD_LABELS[expense.payment_method] || expense.payment_method}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                                expense.status === "CONFIRMED"
                                  ? "bg-success/15 text-success"
                                  : expense.status === "PLANNED"
                                  ? "bg-warning/15 text-warning"
                                  : "bg-danger/15 text-danger"
                              }`}
                            >
                              {STATUS_LABELS[expense.status] || expense.status}
                            </span>
                            {expense.status === "CONFIRMED" && autoConfirmedMap[expense.id] && (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-medium bg-primary/15 text-primary">
                                자동 확정
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-line/60 relative z-10">
                          <p className="font-bold text-info text-base">
                            {expense.final_amount.toLocaleString()} 원
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            {expense.status === "PLANNED" && (
                              <>
                                <Button
                                  data-track="btn:expense.confirm_payment"
                                  size="sm"
                                  onClick={() => handleConfirmPlanned(expense)}
                                  className="h-7 px-2.5 text-xs bg-primary hover:bg-primary-hover text-primary-foreground"
                                >
                                  확정
                                </Button>
                                <Button
                                  data-track="btn:expense.edit"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditPlanned(expense)}
                                  className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                                >
                                  수정
                                </Button>
                                <Button
                                  data-track="btn:expense.refund"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleCancelPlanned(expense.id)}
                                  className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                                >
                                  취소
                                </Button>
                              </>
                            )}
                            {expense.status === "CONFIRMED" && (
                              <>
                                <Button
                                  data-track="btn:expense.edit"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenRefund(expense)}
                                  className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                                >
                                  상세 / 수정
                                </Button>
                                <Button
                                  data-track="btn:expense.refund"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenRefund(expense)}
                                  className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                                >
                                  환불
                                </Button>
                              </>
                            )}
                            {expense.status === "CANCELLED" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleRestoreCancelled(expense.id)}
                                className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                              >
                                되돌리기
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 페이지네이션 바 */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-content-secondary">
                    <div data-testid="pagination-info">
                      총 <span className="font-semibold text-content">{displayedExpenses.length.toLocaleString()}</span>건 중{" "}
                      <span className="font-semibold text-content">
                        {(currentPage - 1) * EXPENSES_PER_PAGE + 1} - {Math.min(currentPage * EXPENSES_PER_PAGE, displayedExpenses.length)}
                      </span>
                      건 표시 (페이지 <span className="font-semibold text-content">{currentPage}</span> / {totalExpensePages})
                    </div>

                    {totalExpensePages > 1 && (
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          aria-label="이전 페이지"
                          className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          <span className="hidden sm:inline ml-1">이전</span>
                        </Button>

                        <div className="flex items-center gap-1">
                          {getPaginationRange(currentPage, totalExpensePages).map((p, idx) =>
                            p === "..." ? (
                              <span key={`ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                                ...
                              </span>
                            ) : (
                              <Button
                                key={`page-${p}`}
                                size="sm"
                                variant={p === currentPage ? "default" : "outline"}
                                onClick={() => setCurrentPage(p as number)}
                                aria-label={`${p} 페이지로 이동`}
                                aria-current={p === currentPage ? "page" : undefined}
                                className={`h-8 w-8 p-0 text-xs ${
                                  p === currentPage
                                    ? "bg-primary text-primary-foreground font-semibold hover:bg-primary-hover"
                                    : "bg-surface border-line-control text-content hover:bg-surface-2"
                                }`}
                              >
                                {p}
                              </Button>
                            ),
                          )}
                        </div>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentPage((p) => Math.min(totalExpensePages, p + 1))}
                          disabled={currentPage === totalExpensePages}
                          aria-label="다음 페이지"
                          className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                        >
                          <span className="hidden sm:inline mr-1">다음</span>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
            )}
          </Card>
        </TabsContent>

        {/* 탭 2: 정기 구독 탭 */}
        <TabsContent value="subscriptions" className="space-y-4 mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-content">정기 구독</h2>
              <p className="text-xs text-content-secondary mt-0.5">
                매월 고정 결제, 누적 충전형, 게임 버전 패스를 관리합니다.
              </p>
            </div>
            {templates.length > 0 && (
              <div className="flex items-center gap-2 self-start sm:self-center">
                <label htmlFor="subscription-filter" className="text-xs text-content-secondary whitespace-nowrap">
                  카테고리:
                </label>
                <CustomSelect
                  id="subscription-filter"
                  size="sm"
                  value={subscriptionFilter}
                  onValueChange={(v) => setSubscriptionFilter(v as "ALL" | "GAME" | "OTHER")}
                  aria-label="정기 구독 카테고리 필터"
                  options={[
                    { value: "ALL", label: `전체 (${sortedTemplates.length})` },
                    { value: "GAME", label: `게임 (${sortedTemplates.filter((t) => t.category === "게임" || Boolean(t.game_id)).length})` },
                    { value: "OTHER", label: `기타 (${sortedTemplates.filter((t) => t.category !== "게임" && !t.game_id).length})` },
                  ]}
                />
              </div>
            )}
          </div>

          {activeTemplateSummary.count > 0 && (
            <Card>
              <CardContent className="p-4 space-y-1.5" data-testid="active-subscription-total">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-content-secondary">활성 구독 총액 ({activeTemplateSummary.count}건)</span>
                  <span className="text-base font-bold text-info">{activeTemplateSummary.total.toLocaleString()} 원</span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-secondary">
                  {activeTemplateSummary.byCycle.map((c) => (
                    <span key={c.label}>{`${c.label} ${c.amount.toLocaleString()} 원 (${c.count}건)`}</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {filteredTemplates.length === 0 ? (
            <Card>
              <CardContent className="p-8">
                <EmptyState
                  message={loadFailures.subscriptions ? "정기 구독을 불러오지 못했습니다." : templates.length === 0 ? "등록된 정기 구독이 없습니다." : "선택한 카테고리의 정기 구독이 없습니다."}
                  hint={loadFailures.subscriptions ? "위의 '다시 시도' 버튼을 눌러 주세요." : templates.length === 0 ? "우측 상단 '+ 구독 추가' 버튼을 눌러 정기 결제 항목을 등록하세요." : "카테고리 필터를 '전체'로 변경해 보세요."}
                />
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paginatedTemplates.map((tpl) => (
                  <Card
                    key={tpl.id}
                    className={`flex flex-col justify-between transition-all border ${
                      tpl.is_active ? "border-line bg-surface" : "border-line/50 bg-surface/50 opacity-60"
                    }`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">
                            {tpl.category}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-surface-2 text-content-secondary border border-line">
                            {tpl.cycle_type === "INTERVAL_30"
                              ? `누적 충전형 (${tpl.interval_days || 30}일)`
                              : tpl.cycle_type === "VERSION_PASS"
                              ? "버전 패스형"
                              : `매월 ${tpl.billing_day}일`}
                          </span>
                          {tpl.cycle_type === "INTERVAL_30" && (() => {
                            const plannedExp = expenses.find((e) => e.template_id === tpl.id && e.status === "PLANNED")
                            if (!plannedExp) return null
                            const today = getKstToday()
                            const todayMs = new Date(today + "T00:00:00+09:00").getTime()
                            const targetMs = new Date(plannedExp.target_date + "T00:00:00+09:00").getTime()
                            const diffDays = Math.max(0, Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24)))
                            return (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-info/10 text-info font-medium border border-info/30">
                                {diffDays}일
                              </span>
                            )
                          })()}
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded shrink-0 ${
                            tpl.is_active
                              ? "bg-success/15 text-success"
                              : "bg-content-muted/20 text-content-muted"
                          }`}
                        >
                          {tpl.is_active ? "이용 중" : "중지됨"}
                        </span>
                      </div>
                      <CardTitle className="text-base font-bold text-content mt-2 flex items-center gap-2">
                        {(() => {
                          const iconUrl =
                            (tpl.game_id ? gameIcons[tpl.game_id] : undefined) ||
                            tpl.games?.default_icon_url
                          if (!iconUrl) return null
                          return (
                            <div className="h-5 w-5 rounded overflow-hidden shrink-0">
                              <GameIcon
                                src={iconUrl}
                                alt=""
                              />
                            </div>
                          )
                        })()}
                        <span className="truncate">{tpl.title}</span>
                      </CardTitle>
                      {tpl.games?.name && (
                        <p className="text-xs text-content-secondary">{tpl.games.name}</p>
                      )}
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-baseline justify-between pt-2 border-t border-line text-sm">
                        <div>
                          <p className="text-xs text-content-muted">기본 금액</p>
                          <p className="font-bold text-info text-base">
                            {(tpl.default_price ?? 0).toLocaleString()} 원
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-content-muted">결제수단</p>
                          <p className="text-xs text-content font-medium">
                            {METHOD_LABELS[tpl.payment_method] || tpl.payment_method}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Button
                            data-track="btn:subscription.edit"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEditTemplate(tpl)}
                            className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                          >
                            수정
                          </Button>
                          {tpl.cycle_type === "INTERVAL_30" && (
                            <Button
                              data-track="btn:subscription.interval_edit"
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenIntervalEdit(tpl)}
                              className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                            >
                              남은 날짜 수정
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleToggleTemplateActive(tpl)}
                            className={`h-7 px-2.5 text-xs border-line-control ${
                              tpl.is_active
                                ? "text-content-secondary hover:text-danger hover:border-danger/50"
                                : "text-primary hover:bg-primary/10"
                            }`}
                          >
                            {tpl.is_active ? "구독 중지" : "구독 재개"}
                          </Button>
                          <Button
                            data-track="btn:subscription.delete"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenDeleteTemplate(tpl)}
                            aria-label={`${tpl.title} 구독 삭제`}
                            title="구독 삭제"
                            className="h-7 w-7 p-0 text-content-secondary hover:text-danger hover:bg-danger/10 hover:border-danger/50 border-line-control"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {totalSubscriptionPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
                  <p className="text-xs text-content-secondary">
                    전체 {filteredTemplates.length}개 구독 중{" "}
                    <span className="font-semibold text-content">
                      {currentSubscriptionPage} / {totalSubscriptionPages}
                    </span>{" "}
                    페이지
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentSubscriptionPage((p) => Math.max(1, p - 1))}
                      disabled={currentSubscriptionPage === 1}
                      aria-label="이전 페이지"
                      className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span className="ml-1">이전</span>
                    </Button>

                    <div className="flex items-center gap-1">
                      {getPaginationRange(currentSubscriptionPage, totalSubscriptionPages).map((p, idx) =>
                        p === "..." ? (
                          <span key={`sub-ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                            ...
                          </span>
                        ) : (
                          <Button
                            key={`sub-page-${p}`}
                            size="sm"
                            variant={p === currentSubscriptionPage ? "default" : "outline"}
                            onClick={() => setCurrentSubscriptionPage(p as number)}
                            aria-label={`${p} 페이지로 이동`}
                            aria-current={p === currentSubscriptionPage ? "page" : undefined}
                            className={`h-8 w-8 p-0 text-xs ${
                              p === currentSubscriptionPage
                                ? "bg-primary text-primary-foreground font-semibold hover:bg-primary-hover"
                                : "bg-surface border-line-control text-content hover:bg-surface-2"
                            }`}
                          >
                            {p}
                          </Button>
                        ),
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentSubscriptionPage((p) => Math.min(totalSubscriptionPages, p + 1))}
                      disabled={currentSubscriptionPage === totalSubscriptionPages}
                      aria-label="다음 페이지"
                      className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                    >
                      <span className="mr-1">다음</span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* 새 지출 등록 및 결제 확정 / 수정 모달 */}
      <ExpenseModal
        open={isExpenseModalOpen}
        onOpenChange={(open) => {
          setIsExpenseModalOpen(open)
          if (!open) {
            setPayingExpense(null)
            setEditingPlannedExpense(null)
          }
        }}
        onCompleted={handleModalCompleted}
        plannedExpense={payingExpense}
        editingExpense={editingPlannedExpense}
      />

      {/* R115: CSV 결제 내역 가져오기 */}
      <ExpenseImportModal
        open={isImportModalOpen}
        onOpenChange={setIsImportModalOpen}
        existingExpenses={expenses}
        onChanged={() => void loadExpenses()}
      />

      {/* 수익(자산 증액) 추가 모달 */}
      <IncomeModal
        open={isIncomeModalOpen}
        onOpenChange={setIsIncomeModalOpen}
        onCompleted={() => {
          void loadExpenses()
          void loadIncomes()
        }}
      />

      {/* R93: 수익 내역 삭제 확인 */}
      <Dialog open={deletingIncome !== null} onOpenChange={(open) => !open && !isDeletingIncome && setDeletingIncome(null)}>
        <DialogContent className="max-w-md border-line bg-surface text-content">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-danger">수익 내역 삭제</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              {deletingIncome
                ? `'${deletingIncome.title}' 수익 내역을 삭제하시겠습니까? 삭제 시 총 자산에서 ${deletingIncome.amount.toLocaleString()}원이 차감됩니다.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {incomeDeleteError && <p role="alert" className="text-xs text-danger">{incomeDeleteError}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setDeletingIncome(null)} disabled={isDeletingIncome}>취소</Button>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteIncome()} disabled={isDeletingIncome}>
              {isDeletingIncome ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 결제 상세/수정/취소 모달 */}
      <ExpenseDetailModal
        expense={detailExpense}
        onOpenChange={(open) => {
          if (!open) setDetailExpense(null)
        }}
        onRefunded={handleRefundCompleted}
        onUpdated={() => {
          void loadExpenses()
        }}
      />

      {/* 정기 구독 추가/수정 모달 */}
      <SubscriptionModal
        open={isSubscriptionModalOpen}
        onOpenChange={(open) => {
          setIsSubscriptionModalOpen(open)
          if (!open) setEditingTemplate(null)
        }}
        editingTemplate={editingTemplate}
        onCreated={() => {
          void loadSubscriptions()
          void loadExpenses()
        }}
      />

      {/* 누적 충전형 남은 날짜 수정 다이얼로그 */}
      <Dialog
        open={Boolean(editingIntervalTemplate)}
        onOpenChange={(open) => {
          if (!open) setEditingIntervalTemplate(null)
        }}
      >
        <DialogContent className="max-w-md border-line bg-surface text-content">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-content">
              {editingIntervalTemplate?.title} - 남은 날짜 수정
            </DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              현재 남은 충전일수를 입력하면 다음 결제 예정일(D-day)이 자동으로 계산되어 반영됩니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label htmlFor="interval-remaining-days" className="block text-xs font-medium text-content-secondary mb-1.5">
                현재 남은 일수 (일)
              </label>
              <Input
                id="interval-remaining-days"
                type="number"
                min="0"
                max="365"
                value={intervalRemainingDays}
                onChange={(e) => setIntervalRemainingDays(e.target.value)}
                placeholder="예: 25"
                className="bg-surface-2 border-line text-content"
              />
            </div>
            {(() => {
              const days = parseInt(intervalRemainingDays, 10)
              if (isNaN(days) || days < 0) return null
              const nextDate = addDays(getKstToday(), days)
              return (
                <p className="text-xs text-primary font-medium">
                  오늘({getKstToday()}) 기준 {days}일 후인 <span className="font-bold underline">{nextDate}</span>에 다음 결제가 예정됩니다.
                </p>
              )
            })()}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingIntervalTemplate(null)}
              className="border-line-control text-content-secondary hover:text-content"
            >
              취소
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveIntervalDays()}
              disabled={
                isSavingIntervalDays ||
                isNaN(parseInt(intervalRemainingDays, 10)) ||
                parseInt(intervalRemainingDays, 10) < 0
              }
              className="bg-primary hover:bg-primary-hover text-primary-foreground"
            >
              {isSavingIntervalDays ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 정기 구독 삭제 확인 다이얼로그 */}
      <Dialog
        open={Boolean(deletingTemplate)}
        onOpenChange={(open) => {
          if (!open) setDeletingTemplate(null)
        }}
      >
        <DialogContent className="max-w-md border-line bg-surface text-content">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-danger">
              정기 구독 삭제
            </DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              정말로 <span className="font-semibold text-content">&quot;{deletingTemplate?.title}&quot;</span> 구독을 삭제하시겠습니까?
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 text-xs text-content-secondary space-y-2">
            <p>
              • 삭제 시 아직 결제되지 않은 <span className="text-warning font-medium">예정(PLANNED)</span> 상태의 회차가 함께 정리됩니다.
            </p>
            <p>
              • 이미 결제가 완료된 과거 지출 내역은 삭제되지 않고 안전하게 보존됩니다.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingTemplate(null)}
              disabled={isDeletingTemplate}
              className="border-line-control text-content-secondary hover:text-content"
            >
              취소
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmDeleteTemplate()}
              disabled={isDeletingTemplate}
              className="bg-danger hover:bg-danger/90 text-primary-foreground"
            >
              {isDeletingTemplate ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={alertMessage !== null}
        onOpenChange={(open) => {
          if (!open) setAlertMessage(null)
        }}
        mode="alert"
        title="구독 템플릿 삭제 실패"
        description={alertMessage ?? ""}
      />
    </div>
  )
}
