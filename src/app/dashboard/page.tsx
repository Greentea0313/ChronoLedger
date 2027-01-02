"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { DesktopCalendar, type DesktopCalendarDay } from "@/components/calendar/desktop-calendar"
import { CalendarGameFilter, type GameFilterOption } from "@/components/calendar/calendar-game-filter"
import { CalendarBgCustomizer } from "@/components/calendar/calendar-bg-customizer"
import { QuickStartGuide } from "@/components/calendar/quick-start-guide"
import { useGuidedTour } from "@/components/tour/guided-tour-provider"
import { isTourAutoStartAccount } from "@/lib/guided-tour"
import {
  clearCalendarBgRecord,
  DEFAULT_CALENDAR_BG_SETTINGS,
  loadCalendarBgRecord,
  saveCalendarBgRecord,
  type CalendarBgBlurLevel,
} from "@/lib/calendar-bg-storage"
import { HeroSidebar, type HeroExpenseItem, type HeroScheduleItem, type HeroWalletItem } from "@/components/calendar/hero-sidebar"
import { MobileDrawer } from "@/components/calendar/mobile-drawer"
import { getPickupAvatars } from "@/components/calendar/pickup-avatars"
import { buildCalendarGrid, enumerateDates, getGridRange, getTodayLocalDate, groupDatesByWeek, parseLocalDate } from "@/lib/calendar-utils"
import {
  WeeklyScheduleList,
  type WeeklyExpenseEntry,
  type WeeklyPickupFilter,
  type WeeklyScheduleEntry,
  type WeeklyTypeFilter,
} from "@/components/calendar/weekly-schedule-list"
import { GameOnboardingModal } from "@/components/game/game-onboarding-modal"
import {
  isGameOnboardingDismissed,
  isSortOrderColumnMissingError,
  loadGameOrder,
  migrateLocalGameOrderToDbIfNeeded,
  resolveEffectiveGameOrder,
  compareByGameOrder,
  sortByGameOrder,
} from "@/lib/game-order-storage"
import { ExpenseModal, type ExpensePrefill } from "@/components/expense/expense-modal"
import { ExpenseDetailModal } from "@/components/expense/expense-detail-modal"
import { OverduePlannedModal, type OverduePlannedExpense } from "@/components/expense/overdue-planned-modal"
import { calculateConfirmedExpense, calculateExpectedExpense, findOverduePlannedExpenses } from "@/lib/budget-calculations"
import { getKstToday } from "@/lib/dashboard-date"
import { useFavoriteSchedules } from "@/lib/use-favorite-schedules"
import { useOnlineStatus } from "@/lib/use-online-status"
import { isOffline } from "@/lib/offline-guard"
import { ensureMonthlySubscriptionExpenses } from "@/lib/subscription-sync"
import { DashboardSkeleton } from "@/components/ui/page-skeletons"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { preloadImages } from "@/lib/icon-preload"
import { downloadUserIcon } from "@/lib/storage-upload"
import { loadSchedulePreference } from "@/lib/schedule-preferences"
import { PaymentPopupDialog, type PaymentPopupExpense } from "@/components/layout/notification-payment-popup"

const EXPENSE_COLUMNS = "id, title, final_amount, status, target_date, start_date, end_date, game_id, category, original_price, discount_amount, point_discount_amount, used_points, earned_points, payment_method, deduct_from_asset, point_platform, template_id, schedule_id, pickup_schedule_id, memo"

interface ScheduleRow {
  id: string
  title: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  start_date: string
  end_date: string
  /** R85 optional KST times; absent on a database without the migration. */
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  game_id: string
  is_official?: boolean
  is_rerun?: boolean
  pickup_character_ids?: string[] | null
  memo?: string | null
}

interface MemoRow {
  id?: string
  memo_date: string
  content: string
}

interface ExpenseRow {
  id: string
  title: string
  final_amount: number
  status: "PLANNED" | "CONFIRMED" | "CANCELLED"
  target_date: string
  start_date?: string | null
  end_date: string | null
  game_id: string | null
  category: string
  original_price: number
  discount_amount: number
  point_discount_amount: number
  used_points: number
  earned_points: number
  payment_method: string
  deduct_from_asset: boolean
  point_platform: string | null
  template_id?: string | null
  schedule_id?: string | null
  pickup_schedule_id?: string | null
  memo?: string | null
}

interface UserGameRow {
  game_id: string
  sort_order?: number | null
  games: {
    name: string
    default_icon_url: string
  }
}

interface AllGameRow {
  id: string
  name: string
  default_icon_url: string | null
}

function getCurrentWeekRange(todayDate: string): { weekStart: string; weekEnd: string; weekEndExclusive: string } {
  const today = parseLocalDate(todayDate)
  const week = groupDatesByWeek(today.getFullYear(), today.getMonth() + 1, todayDate).find((w) => w.isCurrentWeek)
  const weekStart = week?.weekStart ?? todayDate
  const weekEnd = week?.weekEnd ?? todayDate
  const next = parseLocalDate(weekEnd)
  next.setDate(next.getDate() + 1)
  const weekEndExclusive = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`
  return { weekStart, weekEnd, weekEndExclusive }
}

export default function DashboardPage() {
  const { user, isLoading: authLoading } = useAuth()
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoadedInitial, setHasLoadedInitial] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 조회 실패는 저장 오류(error)와 분리한다. 성공할 때까지 안내와 재시도 버튼을 유지한다.
  const [loadFailed, setLoadFailed] = useState(false)
  const [isReloading, setIsReloading] = useState(false)
  const [totalAsset, setTotalAsset] = useState<number | null>(null)
  const [budgetAmount, setBudgetAmount] = useState(0)
  const [wallets, setWallets] = useState<HeroWalletItem[]>([])
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [schedulePreferenceNotice, setSchedulePreferenceNotice] = useState<string | null>(null)
  const [memos, setMemos] = useState<MemoRow[]>([])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  // R32 summary data is loaded for the KST current week independently of the viewed month (DSW-REV-001).
  const [summarySchedules, setSummarySchedules] = useState<ScheduleRow[]>([])
  const [summaryPlanned, setSummaryPlanned] = useState<ExpenseRow[]>([])
  const [userGames, setUserGames] = useState<UserGameRow[]>([])
  const [allGames, setAllGames] = useState<AllGameRow[]>([])
  const [gameIcons, setGameIcons] = useState<Record<string, string>>({})
  const [selectedGameIds, setSelectedGameIds] = useState<string[] | null>(null)

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  // R35: favourite schedules (own rows only via RLS), "관심 일정만" filter and the favourite -> planned-expense prefill.
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [expensePrefill, setExpensePrefill] = useState<ExpensePrefill | null>(null)
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false)
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null)
  const isOnline = useOnlineStatus()
  const [overdueExpenses, setOverdueExpenses] = useState<OverduePlannedExpense[]>([])
  const [payingExpense, setPayingExpense] = useState<OverduePlannedExpense | null>(null)
  const [viewMode, setViewMode] = useState<"calendar" | "weekly">("calendar")
  const [weeklyTypeFilter, setWeeklyTypeFilter] = useState<WeeklyTypeFilter>("PICKUP")
  const [weeklyPickupFilter, setWeeklyPickupFilter] = useState<WeeklyPickupFilter>("NEW")
  const switchViewMode = useCallback(
    (nextMode: "calendar" | "weekly") => {
      setViewMode(nextMode)
      if (nextMode === "weekly") {
        // 관심 일정만이 켜져 있으면 픽업/신규 기본 필터로 좁히지 않고 전체 유형의 관심 일정을 보여 줌.
        setWeeklyTypeFilter(onlyFavorites ? "ALL" : "PICKUP")
        setWeeklyPickupFilter(onlyFavorites ? "ALL" : "NEW")
      }
    },
    [onlyFavorites],
  )
  // 관심 일정만(상단 토글)과 유형 칩은 서로 배타적임: 유형 칩을 고르면 관심 일정만을 끔.
  const handleWeeklyTypeFilterChange = useCallback((next: WeeklyTypeFilter) => {
    setWeeklyTypeFilter(next)
    if (next !== "ALL") setOnlyFavorites(false)
  }, [])
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number } | null>(null)
  const [isQuickStartOpen, setIsQuickStartOpen] = useState(false)
  const [isWeeklyPlannedOpen, setIsWeeklyPlannedOpen] = useState(false)

  // 캘린더 커스텀 배경 상태 (IndexedDB 영구 보관)
  const [bgBlob, setBgBlob] = useState<Blob | null>(null)
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null)
  const [bgOpacity, setBgOpacity] = useState<number>(DEFAULT_CALENDAR_BG_SETTINGS.opacity)
  const [bgTileOpacity, setBgTileOpacity] = useState<number>(DEFAULT_CALENDAR_BG_SETTINGS.tileOpacity)
  const [bgBlur, setBgBlur] = useState<CalendarBgBlurLevel>(DEFAULT_CALENDAR_BG_SETTINGS.blur)

  useEffect(() => {
    const today = getTodayLocalDate()
    const parsed = parseLocalDate(today)
    setSelectedDate(today)
    setViewMonth({ year: parsed.getFullYear(), month: parsed.getMonth() + 1 })
  }, [])

  const quickStartStorageKey = `gachanote:quick-start-dismissed:${user?.id ?? "guest"}`

  useEffect(() => {
    try {
      setIsQuickStartOpen(window.localStorage.getItem(quickStartStorageKey) !== "1")
    } catch {
      setIsQuickStartOpen(true)
    }
  }, [quickStartStorageKey])

  const setQuickStartOpenWithStorage = useCallback((nextOpen: boolean) => {
    setIsQuickStartOpen(nextOpen)
    try {
      if (nextOpen) {
        window.localStorage.removeItem(quickStartStorageKey)
      } else {
        window.localStorage.setItem(quickStartStorageKey, "1")
      }
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }, [quickStartStorageKey])

  const handleToggleQuickStart = useCallback(() => {
    setQuickStartOpenWithStorage(!isQuickStartOpen)
  }, [isQuickStartOpen, setQuickStartOpenWithStorage])

  const handleDismissQuickStart = useCallback(() => {
    setQuickStartOpenWithStorage(false)
  }, [setQuickStartOpenWithStorage])

  // R148: 화면 이동형 투어(상태는 dashboard 레이아웃 Provider가 보관). isTourAvailable은 R149 BetaFeatureGate 안 투어 호스트가 마운트될 때만 true.
  const { isTourAvailable, isTourOpen, tourCompleted, startTour } = useGuidedTour()

  useEffect(() => {
    if (!user?.id) return
    let active = true
    let createdUrl: string | null = null

    void loadCalendarBgRecord(user.id).then((record) => {
      if (!active) return
      const isDefault =
        !record.blob &&
        record.opacity === DEFAULT_CALENDAR_BG_SETTINGS.opacity &&
        record.tileOpacity === DEFAULT_CALENDAR_BG_SETTINGS.tileOpacity &&
        record.blur === DEFAULT_CALENDAR_BG_SETTINGS.blur
      if (isDefault) return

      setBgBlob(record.blob)
      setBgOpacity(record.opacity)
      setBgTileOpacity(record.tileOpacity)
      setBgBlur(record.blur)
      if (record.blob) {
        createdUrl = URL.createObjectURL(record.blob)
        setBgImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return createdUrl
        })
      }
    })

    return () => {
      active = false
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [user?.id])

  const handleUploadBgBlob = useCallback(
    async (blob: Blob) => {
      const nextUrl = URL.createObjectURL(blob)
      setBgBlob(blob)
      setBgImageUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return nextUrl
      })
      await saveCalendarBgRecord(user?.id, {
        blob,
        opacity: bgOpacity,
        tileOpacity: bgTileOpacity,
        blur: bgBlur,
      })
    },
    [user?.id, bgOpacity, bgTileOpacity, bgBlur],
  )

  const handleChangeBgOpacity = useCallback(
    async (nextOpacity: number) => {
      setBgOpacity(nextOpacity)
      await saveCalendarBgRecord(user?.id, {
        blob: bgBlob,
        opacity: nextOpacity,
        tileOpacity: bgTileOpacity,
        blur: bgBlur,
      })
    },
    [user?.id, bgBlob, bgTileOpacity, bgBlur],
  )

  const handleChangeBgTileOpacity = useCallback(
    async (nextTileOpacity: number) => {
      setBgTileOpacity(nextTileOpacity)
      await saveCalendarBgRecord(user?.id, {
        blob: bgBlob,
        opacity: bgOpacity,
        tileOpacity: nextTileOpacity,
        blur: bgBlur,
      })
    },
    [user?.id, bgBlob, bgOpacity, bgBlur],
  )

  const handleChangeBgBlur = useCallback(
    async (nextBlur: CalendarBgBlurLevel) => {
      setBgBlur(nextBlur)
      await saveCalendarBgRecord(user?.id, {
        blob: bgBlob,
        opacity: bgOpacity,
        tileOpacity: bgTileOpacity,
        blur: nextBlur,
      })
    },
    [user?.id, bgBlob, bgOpacity, bgTileOpacity],
  )

  const handleResetBg = useCallback(async () => {
    setBgBlob(null)
    setBgImageUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setBgOpacity(DEFAULT_CALENDAR_BG_SETTINGS.opacity)
    setBgTileOpacity(DEFAULT_CALENDAR_BG_SETTINGS.tileOpacity)
    setBgBlur(DEFAULT_CALENDAR_BG_SETTINGS.blur)
    await clearCalendarBgRecord(user?.id)
  }, [user?.id])

  const baseDate = selectedDate ?? ""
  const year = viewMonth?.year ?? 0
  const month = viewMonth?.month ?? 0
  const ready = viewMonth !== null

  const load = useCallback(async () => {
    if (!ready) return
    if (!hasLoadedInitial) {
      setIsLoading(true)
    }
    setError(null)
    setIsReloading(true)
    let failed = false

    try {
      const today = getKstToday()
      const { startDate, endDateExclusive } = getGridRange(year, month)
      const { weekStart, weekEndExclusive } = getCurrentWeekRange(getTodayLocalDate())
      if (!user) {
        const [scheduleResult, allGamesResult] = await Promise.all([
          supabase
            .from("game_schedules")
            .select("*")
            .lt("start_date", endDateExclusive)
            .gte("end_date", startDate)
            .eq("is_official", true),
          supabase.from("games").select("id, name, default_icon_url"),
        ])
        if (scheduleResult.error) throw scheduleResult.error
        if (allGamesResult.error) throw allGamesResult.error
        setSchedules(((scheduleResult.data ?? []) as ScheduleRow[]).map((schedule) => ({
          ...schedule,
          is_official: true,
        })))
        setAllGames((allGamesResult.data ?? []) as AllGameRow[])
        setUserGames([])
        setExpenses([])
        const weekGuestResult = await supabase
          .from("game_schedules")
          .select("*")
          .lt("start_date", weekEndExclusive)
          .gte("end_date", weekStart)
          .eq("is_official", true)
        setSummarySchedules(weekGuestResult.error
          ? []
          : ((weekGuestResult.data ?? []) as ScheduleRow[]).map((schedule) => ({ ...schedule, is_official: true })))
        setSummaryPlanned([])
        setMemos([])
        setWallets([])
        setTotalAsset(null)
        setBudgetAmount(0)
        setOverdueExpenses([])
        setSchedulePreferenceNotice(null)
        return
      }
      if (!isOffline()) {
        try {
          await ensureMonthlySubscriptionExpenses()
        } catch (subErr) {
          console.warn("구독 자동 생성 건너뜀 (비차단):", subErr)
        }
      }
      const fetchUserGames = async () => {
        const primary = await supabase
          .from("user_games")
          .select("game_id, sort_order, games(name, default_icon_url)")
          .eq("user_id", user.id)
        if (!primary.error || !isSortOrderColumnMissingError(primary.error)) {
          return { result: primary, isSortOrderSupported: !primary.error }
        }
        const fallback = await supabase
          .from("user_games")
          .select("game_id, games(name, default_icon_url)")
          .eq("user_id", user.id)
        return { result: fallback, isSortOrderSupported: false }
      }

      const [
        financeResult,
        budgetResult,
        walletResult,
        scheduleResult,
        memoResult,
        expenseResult,
        endDateResult,
        userGameFetch,
        overdueResult,
        allGamesResult,
        schedulePreference,
      ] = await Promise.all([
        supabase.from("user_finances").select("total_asset, default_budget").eq("user_id", user.id).maybeSingle(),
        supabase.from("monthly_budgets").select("budget_amount").eq("user_id", user.id).eq("year", year).eq("month", month).maybeSingle(),
        supabase.from("store_wallets").select("platform, current_balance").eq("user_id", user.id),
        supabase.from("game_schedules").select("*").lt("start_date", endDateExclusive).gte("end_date", startDate),
        supabase.from("personal_memos").select("id, memo_date, content").eq("user_id", user.id).gte("memo_date", startDate).lt("memo_date", endDateExclusive),
        supabase.from("expenses").select(EXPENSE_COLUMNS).eq("user_id", user.id).gte("target_date", startDate).lt("target_date", endDateExclusive),
        supabase.from("expenses").select(EXPENSE_COLUMNS).eq("user_id", user.id).eq("status", "PLANNED").gte("end_date", startDate).lt("end_date", endDateExclusive),
        fetchUserGames(),
        supabase.from("expenses").select("id, title, final_amount, status, target_date, end_date, original_price, template_id, memo, category, game_id, pickup_schedule_id").eq("user_id", user.id).eq("status", "PLANNED"),
        supabase.from("games").select("id, name, default_icon_url"),
        // 설정 조회 실패가 대시보드 전체 로드를 막지 않도록 공식 일정만 표시로 폴백한다
        loadSchedulePreference(user.id).catch((cause: unknown) => {
          console.error("schedulePreference", cause)
          return null
        }),
      ])
      const userGameResult = userGameFetch.result

      if (financeResult.error) console.error("financeResult", financeResult.error)
      if (budgetResult.error) console.error("budgetResult", budgetResult.error)
      if (walletResult.error) console.error("walletResult", walletResult.error)
      if (scheduleResult.error) console.error("scheduleResult", scheduleResult.error)
      if (memoResult.error) console.error("memoResult", memoResult.error)
      if (expenseResult.error) console.error("expenseResult", expenseResult.error)
      if (endDateResult.error) console.error("endDateResult", endDateResult.error)
      if (userGameResult.error) console.error("userGameResult", userGameResult.error)
      if (overdueResult.error) console.error("overdueResult", overdueResult.error)

      if (financeResult.error || budgetResult.error || walletResult.error || scheduleResult.error || memoResult.error || expenseResult.error || endDateResult.error || userGameResult.error || overdueResult.error) {
        throw new Error("DASHBOARD_FETCH_FAILED")
      }

      setTotalAsset(financeResult.data?.total_asset ?? null)
      const monthlyBudget = budgetResult.data?.budget_amount ?? 0
      setBudgetAmount(monthlyBudget > 0 ? monthlyBudget : (financeResult.data?.default_budget ?? 0))
      setWallets((walletResult.data ?? []) as HeroWalletItem[])
      const showUnofficialSchedules = schedulePreference?.showUnofficialSchedules ?? false
      setSchedulePreferenceNotice(!schedulePreference
        ? "일정 표시 설정을 불러오지 못해 공식 일정만 표시합니다."
        : schedulePreference.isAvailable
          ? null
          : "비공식 일정 설정 마이그레이션이 적용되지 않아 공식 일정만 표시합니다.")
      setSchedules(((scheduleResult.data ?? []) as ScheduleRow[])
        .map((schedule) => ({ ...schedule, is_official: schedule.is_official ?? true }))
        .filter((schedule) => showUnofficialSchedules || schedule.is_official !== false))
      const [weekScheduleResult, weekPlannedByEndResult, weekPlannedByTargetResult] = await Promise.all([
        supabase.from("game_schedules").select("*").lt("start_date", weekEndExclusive).gte("end_date", weekStart),
        supabase.from("expenses").select(EXPENSE_COLUMNS).eq("user_id", user.id).eq("status", "PLANNED").gte("end_date", weekStart).lt("end_date", weekEndExclusive),
        supabase.from("expenses").select(EXPENSE_COLUMNS).eq("user_id", user.id).eq("status", "PLANNED").gte("target_date", weekStart).lt("target_date", weekEndExclusive),
      ])
      if (weekScheduleResult.error || weekPlannedByEndResult.error || weekPlannedByTargetResult.error) {
        console.error("summaryResult", weekScheduleResult.error ?? weekPlannedByEndResult.error ?? weekPlannedByTargetResult.error)
        failed = true
      }
      // Same visibility rule as the calendar: unofficial schedules only when the preference allows them.
      setSummarySchedules(weekScheduleResult.error
        ? []
        : ((weekScheduleResult.data ?? []) as ScheduleRow[])
            .map((schedule) => ({ ...schedule, is_official: schedule.is_official ?? true }))
            .filter((schedule) => showUnofficialSchedules || schedule.is_official !== false))
      const plannedById = new Map<string, ExpenseRow>()
      for (const row of [...(weekPlannedByEndResult.data ?? []), ...(weekPlannedByTargetResult.data ?? [])] as ExpenseRow[]) {
        if (row.status === "PLANNED") plannedById.set(row.id, row)
      }
      setSummaryPlanned(Array.from(plannedById.values()))
      setMemos((memoResult.data ?? []) as MemoRow[])
      const mergedExpenses = new Map<string, ExpenseRow>()
      for (const row of [...(expenseResult.data ?? []), ...(endDateResult.data ?? [])] as ExpenseRow[]) {
        mergedExpenses.set(row.id, row)
      }
      setExpenses(Array.from(mergedExpenses.values()))
      const userGameRows = (userGameResult.data ?? []) as unknown as UserGameRow[]
      const allGameRows = (allGamesResult.data ?? []) as AllGameRow[]
      setUserGames(userGameRows)
      const effectiveOrder = resolveEffectiveGameOrder({
        userId: user.id,
        rows: userGameRows,
        getName: (row) => row.games?.name || "",
      })
      if (effectiveOrder.orderedIds.length > 0) {
        setGameOrder(effectiveOrder.orderedIds)
      }
      if (effectiveOrder.shouldMigrateLocalToDb && effectiveOrder.migrationIds) {
        void migrateLocalGameOrderToDbIfNeeded(supabase, user.id, effectiveOrder.migrationIds, {
          isSortOrderSupported: userGameFetch.isSortOrderSupported,
        })
      }
      setAllGames(allGameRows)
      preloadImages([
        ...userGameRows.map((g) => g.games?.default_icon_url),
        ...allGameRows.map((g) => g.default_icon_url),
      ].filter(Boolean) as string[])
      setOverdueExpenses(
        findOverduePlannedExpenses(
          ((overdueResult.data ?? []) as unknown as (OverduePlannedExpense & { status: "PLANNED" | "CONFIRMED" | "CANCELLED" })[]),
          today,
        ),
      )

      const customIconTargetIds = Array.from(
        new Set(
          [
            ...userGameRows.map((g) => g.game_id),
            ...Array.from(mergedExpenses.values()).map((e) => e.game_id),
          ].filter((id): id is string => Boolean(id)),
        ),
      )
      if (customIconTargetIds.length > 0) {
        const iconEntries = await Promise.all(
          customIconTargetIds.map(async (gId) => {
            try {
              const url = await downloadUserIcon(user.id, gId)
              return url ? ([gId, url] as const) : null
            } catch {
              return null
            }
          }),
        )
        const nextIcons: Record<string, string> = {}
        for (const entry of iconEntries) {
          if (entry) nextIcons[entry[0]] = entry[1]
        }
        setGameIcons((prev) => {
          const prevKeys = Object.keys(prev)
          const nextKeys = Object.keys(nextIcons)
          if (
            prevKeys.length === nextKeys.length &&
            nextKeys.every((k) => prev[k] === nextIcons[k])
          ) {
            return prev
          }
          return nextIcons
        })
      }
    } catch {
      failed = true
    } finally {
      setLoadFailed(failed)
      setIsReloading(false)
      setIsLoading(false)
      setHasLoadedInitial(true)
    }
  }, [hasLoadedInitial, month, ready, user, year])

  useEffect(() => {
    if (!authLoading && ready) {
      void load()
    }
  }, [authLoading, load, ready, user])

  const userGamesMap = useMemo(() => {
    const map = new Map<string, { name: string, iconUrl: string }>()
    userGames.forEach(g => {
      if (g.games) {
        map.set(g.game_id, {
          name: g.games.name,
          iconUrl: gameIcons[g.game_id] || g.games.default_icon_url,
        })
      }
    })
    return map
  }, [userGames, gameIcons])

  const allGamesMap = useMemo(() => {
    const map = new Map<string, { name: string; iconUrl?: string }>()
    allGames.forEach((g) => {
      map.set(g.id, {
        name: g.name,
        iconUrl: gameIcons[g.id] || g.default_icon_url || undefined,
      })
    })
    return map
  }, [allGames, gameIcons])

  const currentDayMemo = useMemo(
    () => memos.find((memo) => memo.memo_date === baseDate)?.content || "",
    [baseDate, memos],
  )

  const dayMemos = useMemo(
    () => memos.filter((memo) => memo.memo_date === baseDate).map((memo) => memo.content),
    [baseDate, memos],
  )

  const dayExpenses = useMemo<HeroExpenseItem[]>(
    () =>
      expenses
        .filter((expense) => expense.target_date === baseDate && expense.status !== "CANCELLED")
        .map((expense) => {
          const gameInfo = expense.game_id
            ? (userGamesMap.get(expense.game_id) ?? allGamesMap.get(expense.game_id))
            : null
          return {
            id: expense.id,
            title: expense.title,
            final_amount: expense.final_amount,
            status: expense.status,
            gameName: gameInfo ? gameInfo.name : (expense.game_id ? `게임 ${expense.game_id.slice(0, 4)}` : null),
            iconUrl: (expense.game_id ? gameIcons[expense.game_id] : undefined) || gameInfo?.iconUrl,
            payment_method: expense.payment_method,
            dueDate: expense.end_date ?? expense.target_date,
            periodStart: expense.start_date ?? null,
          }
        }),
    [baseDate, expenses, userGamesMap, allGamesMap, gameIcons],
  )
  // 로그인 사용자의 "내 게임" 순서(localStorage). 게스트는 기존 가나다순을 유지한다.
  const [gameOrder, setGameOrder] = useState<string[]>([])
  // null = not read yet (localStorage is client-only)
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean | null>(null)
  const userId = user?.id
  const { favoriteScheduleIds, toggleFavorite } = useFavoriteSchedules(userId, { onError: setError })
  useEffect(() => {
    setGameOrder(loadGameOrder(userId))
    setOnboardingDismissed(userId ? isGameOnboardingDismissed(userId) : null)
  }, [userId])

  const gameFilterOptions = useMemo<GameFilterOption[]>(() => {
    const options = user
      ? userGames.map((ug) => ({
          id: ug.game_id,
          name: ug.games?.name || "게임",
          iconUrl: gameIcons[ug.game_id] || ug.games?.default_icon_url || null,
        }))
      : allGames.map((game) => ({
          id: game.id,
          name: game.name,
          iconUrl: game.default_icon_url,
        }))
    return sortByGameOrder(options, user ? gameOrder : [], (option) => option.id, (option) => option.name)
  }, [allGames, gameIcons, gameOrder, user, userGames])

  const allUserGameIds = useMemo(
    () => (user ? userGames.map((g) => g.game_id) : allGames.map((g) => g.id)),
    [allGames, user, userGames],
  )

  const effectiveSelectedGameIds = useMemo(() => {
    if (selectedGameIds === null) return allUserGameIds
    const validSet = new Set(allUserGameIds)
    return selectedGameIds.filter((id) => validSet.has(id))
  }, [allUserGameIds, selectedGameIds])

  // R185-07: a public game page links here with `?game=<id>`, so a guest starts with only that game switched on
  // and the quick start folded (not remembered), which keeps the calendar near the top on a phone.
  const landingFilterAppliedRef = useRef(false)
  useEffect(() => {
    if (landingFilterAppliedRef.current || authLoading || user || allGames.length === 0) return
    landingFilterAppliedRef.current = true
    const gameId = new URLSearchParams(window.location.search).get("game")
    if (!gameId || !allGames.some((game) => game.id === gameId)) return
    setSelectedGameIds([gameId])
    setIsQuickStartOpen(false)
  }, [allGames, authLoading, user])

  const activeGameIdSet = useMemo(() => new Set(effectiveSelectedGameIds), [effectiveSelectedGameIds])

  // 사용자가 구독하고 게임 필터에서 활성화한 게임의 일정만 캘린더 및 사이드바에 표시
  const subscribedSchedules = useMemo(
    () =>
      schedules.filter(
        (s) => (!s.game_id || activeGameIdSet.has(s.game_id)) && (!onlyFavorites || favoriteScheduleIds.has(s.id)),
      ),
    [schedules, activeGameIdSet, onlyFavorites, favoriteScheduleIds],
  )

  useEffect(() => {
    if (!userId) setOnlyFavorites(false)
  }, [userId])

  const handleRegisterExpense = () => {
    setExpensePrefill(null)
    setIsExpenseModalOpen(true)
  }

  // R103: desktop keyboard shortcuts (ignored while typing or while any dialog/drawer is open).
  const isOnboardingModalOpen = Boolean(
    user && hasLoadedInitial && !error && !loadFailed && userGames.length === 0 && onboardingDismissed === false,
  )
  // R148: 가입 7일 이내 사용자의 첫 방문 시 다른 모달·시트가 모두 닫힌 뒤 투어를 자동 시작함.
  const canAutoStartTour =
    isTourAvailable &&
    isTourAutoStartAccount(user?.created_at) &&
    hasLoadedInitial &&
    !error &&
    !loadFailed &&
    tourCompleted === false &&
    !isOnboardingModalOpen &&
    overdueExpenses.length === 0 &&
    payingExpense === null &&
    detailExpenseId === null &&
    !isExpenseModalOpen &&
    !isMobileDrawerOpen &&
    !isWeeklyPlannedOpen &&
    !isTourOpen
  useEffect(() => {
    if (canAutoStartTour) startTour()
  }, [canAutoStartTour, startTour])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (
        target &&
        (target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')))
      ) {
        return
      }
      if (
        isExpenseModalOpen ||
        payingExpense !== null ||
        detailExpenseId !== null ||
        overdueExpenses.length > 0 ||
        isMobileDrawerOpen ||
        isOnboardingModalOpen ||
        isTourOpen
      ) {
        return
      }

      if (event.key === "[") {
        event.preventDefault()
        setViewMonth((prev) => (prev ? { year: prev.month === 1 ? prev.year - 1 : prev.year, month: prev.month === 1 ? 12 : prev.month - 1 } : null))
      } else if (event.key === "]") {
        event.preventDefault()
        setViewMonth((prev) => (prev ? { year: prev.month === 12 ? prev.year + 1 : prev.year, month: prev.month === 12 ? 1 : prev.month + 1 } : null))
      } else if (event.key === "t" || event.key === "T") {
        event.preventDefault()
        const today = getTodayLocalDate()
        const parsed = parseLocalDate(today)
        setSelectedDate(today)
        setViewMonth({ year: parsed.getFullYear(), month: parsed.getMonth() + 1 })
      } else if (event.key === "v" || event.key === "V") {
        event.preventDefault()
        switchViewMode(viewMode === "calendar" ? "weekly" : "calendar")
      } else if (event.key === "n" || event.key === "N") {
        if (!user || !isOnline) return
        event.preventDefault()
        setExpensePrefill(null)
        setIsExpenseModalOpen(true)
      } else if (event.key === "?") {
        event.preventDefault()
        handleToggleQuickStart()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [
    detailExpenseId,
    handleToggleQuickStart,
    isExpenseModalOpen,
    isMobileDrawerOpen,
    isOnboardingModalOpen,
    isOnline,
    isTourOpen,
    overdueExpenses.length,
    payingExpense,
    switchViewMode,
    user,
    viewMode,
  ])

  // Pickup avatars (spec §5.2, NR-10): only the characters referenced by the loaded schedules are fetched, with explicit
  // columns so guests can read them too. A failed lookup just leaves the schedules without avatars.
  const [pickupCharacters, setPickupCharacters] = useState<Record<string, { name: string; iconUrl: string | null }>>({})
  const pickupIdsKey = useMemo(
    () => Array.from(new Set(schedules.flatMap((schedule) => schedule.pickup_character_ids ?? []))).sort().join(","),
    [schedules],
  )
  useEffect(() => {
    if (!pickupIdsKey) return
    let cancelled = false
    void (async () => {
      try {
        const result = await supabase.from("game_characters").select("id, name, default_icon_url").in("id", pickupIdsKey.split(","))
        if (cancelled || !result || result.error || !Array.isArray(result.data)) return
        setPickupCharacters((prev) => ({
          ...prev,
          ...Object.fromEntries(result.data.map((character) => [character.id, { name: character.name, iconUrl: character.default_icon_url ?? null }])),
        }))
      } catch {
        // Avatars are optional.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [pickupIdsKey])

  const daySchedules = useMemo<HeroScheduleItem[]>(() => {
    const currentDaySchedules = subscribedSchedules
      .filter((s) => baseDate >= s.start_date && baseDate <= s.end_date)
      .sort((a, b) => {
        if (a.start_date !== b.start_date) {
          return b.start_date.localeCompare(a.start_date)
        }
        if (a.end_date !== b.end_date) {
          return a.end_date.localeCompare(b.end_date)
        }
        // 날짜가 모두 같으면 내 게임 순서를 따름 (비로그인은 순서 없음 → 입력 순서 유지)
        return compareByGameOrder(user ? gameOrder : [], a.game_id, b.game_id)
      })
    return currentDaySchedules.map((s) => {
        const gameInfo = s.game_id ? (allGamesMap.get(s.game_id) ?? userGamesMap.get(s.game_id)) : null
        return {
          id: s.id,
          title: s.title,
          schedule_type: s.schedule_type,
          is_official: s.is_official ?? true,
          is_rerun: s.is_rerun === true,
          pickupAvatars: getPickupAvatars(s, pickupCharacters),
          start_date: s.start_date,
          end_date: s.end_date,
          start_at: s.start_at,
          end_at: s.end_at,
          start_at_estimated: s.start_at_estimated,
          end_at_estimated: s.end_at_estimated,
          gameId: s.game_id,
          gameName: gameInfo ? gameInfo.name : null,
          iconUrl: (s.game_id ? gameIcons[s.game_id] : undefined) || gameInfo?.iconUrl,
          memo: s.memo,
        }
      })
    },
    [baseDate, subscribedSchedules, allGamesMap, userGamesMap, gameIcons, gameOrder, pickupCharacters, user],
  )

  const handleSaveMemo = async (content: string) => {
    if (!user || !baseDate) return
    const trimmed = content.trim()
    const existingMemo = memos.find((m) => m.memo_date === baseDate)

    if (trimmed === "") {
      if (existingMemo) {
        setMemos((prev) => prev.filter((m) => m.memo_date !== baseDate))
        const { error: delErr } = existingMemo.id
          ? await supabase.from("personal_memos").delete().eq("id", existingMemo.id).eq("user_id", user.id)
          : await supabase.from("personal_memos").delete().eq("user_id", user.id).eq("memo_date", baseDate)
        if (delErr) {
          console.error("메모 삭제 실패:", delErr)
          await load()
          throw delErr
        }
      }
    } else {
      if (existingMemo) {
        setMemos((prev) =>
          prev.map((m) => (m.memo_date === baseDate ? { ...m, content: trimmed } : m)),
        )
        const { error: updateErr } = existingMemo.id
          ? await supabase.from("personal_memos").update({ content: trimmed }).eq("id", existingMemo.id).eq("user_id", user.id)
          : await supabase.from("personal_memos").update({ content: trimmed }).eq("user_id", user.id).eq("memo_date", baseDate)
        if (updateErr) {
          console.error("메모 수정 실패:", updateErr)
          await load()
          throw updateErr
        }
      } else {
        const tempMemo: MemoRow = { memo_date: baseDate, content: trimmed }
        setMemos((prev) => [...prev, tempMemo])
        const { data: inserted, error: insertErr } = await supabase
          .from("personal_memos")
          .insert({
            user_id: user.id,
            memo_date: baseDate,
            content: trimmed,
          })
          .select("id, memo_date, content")
          .maybeSingle()
        if (insertErr) {
          console.error("메모 저장 실패:", insertErr)
          await load()
          throw insertErr
        }
        if (inserted) {
          setMemos((prev) =>
            prev.map((m) => (m.memo_date === baseDate ? { ...m, id: inserted.id } : m)),
          )
        }
      }
    }
  }

  const detailExpense = useMemo(() => {
    const expense = expenses.find((item) => item.id === detailExpenseId)
    if (!expense) return null
    // R136 K7: real game name and the linked pickup title from the loaded schedules (row hidden when not loaded).
    const gameInfo = expense.game_id ? (allGamesMap.get(expense.game_id) ?? userGamesMap.get(expense.game_id)) : null
    const pickup = expense.pickup_schedule_id
      ? (schedules.find((s) => s.id === expense.pickup_schedule_id) ??
        summarySchedules.find((s) => s.id === expense.pickup_schedule_id))
      : undefined
    return {
      ...expense,
      gameName: gameInfo ? gameInfo.name : (expense.game_id ? `게임 ${expense.game_id.slice(0, 4)}` : null),
      pickupTitle: pickup?.title ?? null,
    }
  }, [detailExpenseId, expenses, allGamesMap, userGamesMap, schedules, summarySchedules])
  const expectedExpense = useMemo(
    () => (ready ? calculateExpectedExpense(expenses, { year, month }) : 0),
    [expenses, month, ready, year],
  )
  const confirmedExpense = useMemo(
    () => (ready ? calculateConfirmedExpense(expenses, { year, month }) : 0),
    [expenses, month, ready, year],
  )

  const scheduleDates = useMemo(() => {
    const map = new Map<string, ScheduleRow[]>()
    for (const schedule of subscribedSchedules) {
      for (const key of enumerateDates(schedule.start_date, schedule.end_date)) {
        map.set(key, [...(map.get(key) ?? []), schedule])
      }
    }
    return map
  }, [subscribedSchedules])

  // 캘린더 타일 아이콘 매핑:
  // 공식 일정: 사용자가 구독한 게임의 start_date에만 아이콘 등록 (지출 아이콘은 등록하지 않음)
  const dateGameIcons = useMemo(() => {
    const map = new Map<string, Set<string>>()
    const addGame = (date: string, gameId: string) => {
      if (!map.has(date)) map.set(date, new Set())
      map.get(date)!.add(gameId)
    }

    for (const schedule of subscribedSchedules) {
      if (schedule.game_id && schedule.start_date) {
        addGame(schedule.start_date, schedule.game_id)
      }
    }

    return map
  }, [subscribedSchedules])

  const todayDate = getTodayLocalDate()

  const weeklySchedules = useMemo<WeeklyScheduleEntry[]>(
    () =>
      subscribedSchedules.map((s) => {
        const gameInfo = s.game_id ? (allGamesMap.get(s.game_id) ?? userGamesMap.get(s.game_id)) : null
        return {
          id: s.id,
          title: s.title,
          schedule_type: s.schedule_type,
          is_rerun: s.is_rerun === true,
          pickupAvatars: getPickupAvatars(s, pickupCharacters),
          start_date: s.start_date,
          end_date: s.end_date,
          start_at: s.start_at,
          end_at: s.end_at,
          start_at_estimated: s.start_at_estimated,
          end_at_estimated: s.end_at_estimated,
          gameId: s.game_id || null,
          gameName: gameInfo ? gameInfo.name : null,
          iconUrl: (s.game_id ? gameIcons[s.game_id] : undefined) || gameInfo?.iconUrl,
        }
      }),
    [subscribedSchedules, allGamesMap, userGamesMap, gameIcons, pickupCharacters],
  )

  const weeklyExpenses = useMemo<WeeklyExpenseEntry[] | null>(() => {
    if (!user) return null
    return expenses
      .filter((e): e is ExpenseRow & { status: "PLANNED" | "CONFIRMED" } => e.status !== "CANCELLED")
      .map((e) => ({
        id: e.id,
        title: e.title,
        status: e.status,
        amount: e.final_amount,
        date: e.status === "PLANNED" ? (e.end_date ?? e.target_date) : e.target_date,
      }))
  }, [expenses, user])

  const confirmedScheduleIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (!user) return undefined
    // R136 K8: a schedule that has not started yet is never dimmed, even if a pre-charge is already confirmed.
    const startDateById = new Map<string, string>()
    summarySchedules.forEach((s) => startDateById.set(s.id, s.start_date))
    schedules.forEach((s) => startDateById.set(s.id, s.start_date))
    const counts = new Map<string, { plannedCount: number; confirmedCount: number }>()
    for (const expense of expenses) {
      if (expense.status === "CANCELLED") continue
      const linkedIds = new Set<string>()
      if (expense.schedule_id) linkedIds.add(expense.schedule_id)
      if (expense.pickup_schedule_id) linkedIds.add(expense.pickup_schedule_id)
      linkedIds.forEach((scheduleId) => {
        const current = counts.get(scheduleId) ?? { plannedCount: 0, confirmedCount: 0 }
        if (expense.status === "PLANNED") current.plannedCount += 1
        else if (expense.status === "CONFIRMED") current.confirmedCount += 1
        counts.set(scheduleId, current)
      })
    }
    const confirmed = new Set<string>()
    counts.forEach(({ plannedCount, confirmedCount }, scheduleId) => {
      const startDate = startDateById.get(scheduleId)
      if (startDate && startDate > todayDate) return
      if (confirmedCount >= 1 && plannedCount === 0) {
        confirmed.add(scheduleId)
      }
    })
    return confirmed
  }, [expenses, user, schedules, summarySchedules, todayDate])

  // R32 summary strip: independent of the viewed month; counts follow the active game filter.
  const { weekRange, weeklyPlannedExpenses, summary } = useMemo(() => {
    const { weekStart, weekEnd } = getCurrentWeekRange(todayDate)
    const visible = summarySchedules.filter((s) => !s.game_id || activeGameIdSet.has(s.game_id))
    const plannedRows: PaymentPopupExpense[] = user
      ? summaryPlanned
          .filter((e) => {
            const due = e.end_date ?? e.target_date
            return due >= weekStart && due <= weekEnd
          })
          .sort((a, b) => {
            const dueA = a.end_date ?? a.target_date
            const dueB = b.end_date ?? b.target_date
            if (dueA !== dueB) return dueA.localeCompare(dueB)
            if (a.final_amount !== b.final_amount) return b.final_amount - a.final_amount
            return a.title.localeCompare(b.title, "ko")
          })
          .map((e) => {
            const due = e.end_date ?? e.target_date
            return {
              id: e.id,
              title: e.title,
              final_amount: e.final_amount,
              status: e.status === "CONFIRMED" ? "CONFIRMED" : "PLANNED",
              dateTag: due.slice(8, 10),
            }
          })
      : []
    return {
      weekRange: { weekStart, weekEnd },
      weeklyPlannedExpenses: plannedRows,
      summary: {
        startsToday: visible.filter((s) => s.start_date === todayDate).length,
        endsToday: visible.filter((s) => s.end_date === todayDate).length,
        ongoingThisWeek: visible.filter((s) => s.start_date <= weekEnd && s.end_date >= weekStart).length,
        plannedThisWeek: user ? plannedRows.reduce((sum, e) => sum + e.final_amount, 0) : null,
      },
    }
  }, [activeGameIdSet, summaryPlanned, summarySchedules, todayDate, user])

  // R105: this week's favourite schedules (same week/game filter as the summary). With no favourites (or as a guest) the card
  // falls back to the all-schedules count and says so in its label.
  const hasFavorites = Boolean(user) && favoriteScheduleIds.size > 0
  const favoriteWeekCount = useMemo(() => {
    const { weekStart, weekEnd } = getCurrentWeekRange(todayDate)
    return summarySchedules.filter(
      (s) => (!s.game_id || activeGameIdSet.has(s.game_id)) && s.start_date <= weekEnd && s.end_date >= weekStart && favoriteScheduleIds.has(s.id),
    ).length
  }, [activeGameIdSet, favoriteScheduleIds, summarySchedules, todayDate])

  // R105 budget pace: the viewed month's budget vs. expected expense (confirmed + planned). The month-progress marker only
  // makes sense for the current KST month.
  const budgetPace = useMemo(() => {
    const today = parseLocalDate(todayDate)
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month
    const daysInMonth = new Date(year, month, 0).getDate()
    const rate = budgetAmount > 0 ? Math.round((expectedExpense / budgetAmount) * 100) : null
    return {
      isCurrentMonth,
      remaining: budgetAmount - expectedExpense,
      rate,
      monthProgress: isCurrentMonth ? Math.round((today.getDate() / daysInMonth) * 100) : null,
      tone: rate === null ? "none" : rate > 100 ? "danger" : rate >= 80 ? "warning" : "ok",
    }
  }, [budgetAmount, expectedExpense, month, todayDate, year])

  const handleSelectToday = () => {
    const today = parseLocalDate(todayDate)
    setViewMonth({ year: today.getFullYear(), month: today.getMonth() + 1 })
    setSelectedDate(todayDate)
    if (typeof window !== "undefined" && window.innerWidth < 900) setIsMobileDrawerOpen(true)
  }
  const handleShowWeeklyFavorites = () => {
    const today = parseLocalDate(todayDate)
    setViewMonth({ year: today.getFullYear(), month: today.getMonth() + 1 })
    setViewMode("weekly")
    if (hasFavorites) {
      setWeeklyTypeFilter("ALL")
      setWeeklyPickupFilter("ALL")
      setOnlyFavorites(true)
    }
  }

  const memoDates = useMemo(() => new Set(memos.map((memo) => memo.memo_date)), [memos])

  const days = useMemo<DesktopCalendarDay[]>(() => {
    const today = getTodayLocalDate()
    return (ready ? buildCalendarGrid(year, month) : []).map((cell) => {
      const daySchedules = scheduleDates.get(cell.date) ?? []
      const gameIdSet = dateGameIcons.get(cell.date) ?? new Set()
      const dayIcons = Array.from(gameIdSet)
        .filter((gameId) => allGamesMap.has(gameId) || userGamesMap.has(gameId))
        .map((gameId) => {
          const gameInfo = (allGamesMap.get(gameId) ?? userGamesMap.get(gameId))!
          return {
            gameId,
            label: gameInfo.name,
            iconUrl: gameIcons[gameId] || gameInfo.iconUrl,
          }
        })

      return {
        ...cell,
        isToday: cell.date === today,
        schedules: daySchedules.map((schedule) => ({
          id: schedule.id,
          schedule_type: schedule.schedule_type,
          is_official: schedule.is_official ?? true,
          is_start_date: schedule.start_date === cell.date,
          game_id: schedule.game_id,
        })),
        icons: sortByGameOrder(dayIcons, user ? gameOrder : [], (icon) => icon.gameId, (icon) => icon.label),
        hasMemo: memoDates.has(cell.date),
      }
    })
  }, [allGamesMap, userGamesMap, gameIcons, gameOrder, dateGameIcons, memoDates, month, ready, scheduleDates, user, year])

  if (authLoading || (!hasLoadedInitial && isLoading) || !ready) {
    return <DashboardSkeleton />
  }
  return (
    <div className="space-y-4 animate-fade-in">
      {!user && (
        <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm text-content sm:flex-row sm:items-center sm:justify-between">
          <p>게스트 모드로 공식 게임 일정을 열람 중입니다. 로그인하면 내 구독 게임 필터링과 과금 가계부를 이용할 수 있습니다.</p>
          <a href="/auth" className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 font-semibold text-primary-foreground">
            로그인
          </a>
        </div>
      )}
      {loadFailed && (
        <LoadErrorBanner
          message="대시보드 데이터를 불러오지 못했습니다. 화면의 일정과 금액이 실제와 다를 수 있습니다."
          isRetrying={isReloading}
          onRetry={() => void load()}
        />
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
      {schedulePreferenceNotice && <p role="status" className="text-xs text-content-secondary">{schedulePreferenceNotice}</p>}
      {overdueExpenses.length > 0 && (
        <div className="flex items-center justify-end">
          <span className="text-sm text-warning">{`기한 지난 예정 ${overdueExpenses.length}건을 정리해야 합니다.`}</span>
        </div>
      )}
      {user && (
        <GameOnboardingModal
          open={hasLoadedInitial && !error && !loadFailed && userGames.length === 0 && onboardingDismissed === false}
          userId={user.id}
          onClose={() => setOnboardingDismissed(true)}
          onSubscribed={() => {
            setOnboardingDismissed(true)
            setGameOrder(loadGameOrder(user.id))
            void load()
          }}
        />
      )}
      <ExpenseModal
        open={isExpenseModalOpen}
        onOpenChange={(open) => {
          setIsExpenseModalOpen(open)
          if (!open) setExpensePrefill(null)
        }}
        initialDate={baseDate}
        prefill={expensePrefill}
        onCompleted={() => void load()}
      />
      <ExpenseModal
        open={payingExpense !== null}
        onOpenChange={(open) => { if (!open) setPayingExpense(null) }}
        plannedExpense={payingExpense}
        onCompleted={() => void load()}
      />
      <OverduePlannedModal
        open={overdueExpenses.length > 0 && payingExpense === null}
        expenses={overdueExpenses}
        onPay={setPayingExpense}
        onChanged={() => void load()}
      />
      <ExpenseDetailModal
        expense={detailExpense}
        onOpenChange={(open) => { if (!open) setDetailExpenseId(null) }}
        onRefunded={() => void load()}
        onUpdated={() => void load()}
      />
      <PaymentPopupDialog
        open={isWeeklyPlannedOpen && payingExpense === null}
        title="이번 주 예정 지출"
        description={`${weekRange.weekStart} ~ ${weekRange.weekEnd} 기준 결제 예정 내역임.`}
        rows={weeklyPlannedExpenses}
        emptyMessage="이번 주에 남은 결제 예정이 없음."
        navigateHref="/dashboard/expenses"
        onConfirmPlanned={(expenseId) => {
          const found = summaryPlanned.find((e) => e.id === expenseId)
          if (found) setPayingExpense(found)
        }}
        onClose={() => setIsWeeklyPlannedOpen(false)}
      />
      <QuickStartGuide
        isOpen={isQuickStartOpen}
        isSignedIn={Boolean(user)}
        onToggle={handleToggleQuickStart}
        onDismiss={handleDismissQuickStart}
        onStartTour={isTourAvailable ? startTour : undefined}
      />
      <section aria-label="오늘/이번 주 요약" data-testid="dashboard-summary" data-tour="summary" className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-surface p-3 text-sm sm:grid-cols-4">
        <button
          data-track="btn:calendar.today"
          type="button"
          data-testid="summary-card-today"
          aria-label={`오늘 일정 보기: 시작 ${summary.startsToday}건, 마감 ${summary.endsToday}건`}
          onClick={handleSelectToday}
          className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm transition-colors duration-fast hover:border-line-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-xs text-content-secondary">오늘 일정</span>
          <span className="font-semibold text-content">
            {`시작 `}<strong data-testid="summary-starts-today">{summary.startsToday}</strong>{`건 · 마감 `}<strong data-testid="summary-ends-today">{summary.endsToday}</strong>{`건`}
          </span>
        </button>
        <button
          data-track="btn:calendar.weekly_favorites"
          type="button"
          data-testid="summary-card-week"
          aria-label={hasFavorites ? `이번 주 관심 일정 ${favoriteWeekCount}건, 주차별 리스트에서 보기` : `이번 주 진행 일정 ${summary.ongoingThisWeek}건, 주차별 리스트에서 보기`}
          onClick={handleShowWeeklyFavorites}
          className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm transition-colors duration-fast hover:border-line-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-xs text-content-secondary">{hasFavorites ? "이번 주 관심 일정" : "이번 주 진행 일정"}</span>
          <span className="font-semibold text-content">
            <strong data-testid="summary-ongoing-week">{hasFavorites ? favoriteWeekCount : summary.ongoingThisWeek}</strong>{`건`}
          </span>
          {!hasFavorites && <span className="text-[11px] text-content-muted">{user ? "관심 일정이 없어 전체 기준" : "전체 일정 기준"}</span>}
        </button>
        {user ? (
          <button
            data-track="btn:calendar.weekly_planned"
            type="button"
            onClick={() => setIsWeeklyPlannedOpen(true)}
            data-testid="summary-card-planned"
            aria-label={`이번 주 예정 지출 ${(summary.plannedThisWeek ?? 0).toLocaleString()}원, 목록 보기`}
            className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm transition-colors duration-fast hover:border-line-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="text-xs text-content-secondary">이번 주 예정 지출</span>
            <strong data-testid="summary-planned-week" className="font-semibold text-content">
              {summary.plannedThisWeek === null ? "-" : `${summary.plannedThisWeek.toLocaleString()} 원`}
            </strong>
          </button>
        ) : (
          <div data-testid="summary-card-planned" className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="text-xs text-content-secondary">이번 주 예정 지출</span>
            <strong data-testid="summary-planned-week" className="font-semibold text-content">-</strong>
            <span className="text-[11px] text-content-muted">로그인 후 확인</span>
          </div>
        )}
        {user ? (
          <Link
            href="/dashboard/expenses"
            data-testid="summary-card-budget"
            aria-label={
              budgetPace.rate === null
                ? "월 예산 미설정, 소비 화면으로 이동"
                : `${budgetPace.isCurrentMonth ? "이번 달" : `${month}월`} 예산 ${budgetPace.remaining >= 0 ? "잔여" : "초과"} ${Math.abs(budgetPace.remaining).toLocaleString()}원, 소진율 ${budgetPace.rate}%, 소비 화면으로 이동`
            }
            className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm transition-colors duration-fast hover:border-line-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="text-xs text-content-secondary">{budgetPace.isCurrentMonth ? "이번 달 예산 잔여" : `${month}월 예산 잔여`}</span>
            {budgetPace.rate === null ? (
              <span className="font-semibold text-content-muted" data-testid="summary-budget-remaining">예산 미설정</span>
            ) : (
              <>
                <span className="font-semibold text-content">
                  <strong data-testid="summary-budget-remaining">
                    {budgetPace.remaining >= 0 ? `${budgetPace.remaining.toLocaleString()} 원` : `${Math.abs(budgetPace.remaining).toLocaleString()} 원 초과`}
                  </strong>
                  <span data-testid="summary-budget-rate" className="ml-1.5 text-xs font-normal text-content-secondary">{`소진 ${budgetPace.rate}%`}</span>
                </span>
                <span
                  role="progressbar"
                  aria-label="월 예산 소진율"
                  aria-valuenow={Math.min(100, budgetPace.rate)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  data-testid="summary-budget-bar"
                  className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface"
                >
                  <span className={`block h-full rounded-full ${budgetPace.tone === "danger" ? "bg-danger" : budgetPace.tone === "warning" ? "bg-warning" : "bg-primary"}`} style={{ width: `${Math.min(100, budgetPace.rate)}%` }} />
                  {budgetPace.monthProgress !== null && (
                    <span data-testid="summary-budget-pace-marker" className="absolute top-0 h-full w-0.5 bg-content-secondary" style={{ left: `${budgetPace.monthProgress}%` }} />
                  )}
                </span>
              </>
            )}
          </Link>
        ) : (
          <div data-testid="summary-card-budget" className="flex min-h-[72px] w-full flex-col items-start gap-0.5 rounded-md border border-line bg-surface-2 p-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="text-xs text-content-secondary">이번 달 예산 잔여</span>
            <span className="font-semibold text-content-muted" data-testid="summary-budget-remaining">-</span>
            <span className="text-[11px] text-content-muted">로그인 후 확인</span>
          </div>
        )}
      </section>
      {/* grid-cols-1 = minmax(0, 1fr): long single-line titles must not widen the mobile column and the page. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2" data-tour="view-controls">
            <div role="group" aria-label="보기 방식" className="inline-flex rounded-md border border-line bg-surface-2 p-0.5 text-sm">
              {([["calendar", "캘린더형"], ["weekly", "주차별 리스트"]] as const).map(([mode, label]) => (
                <button
                  data-track="btn:calendar.view_mode"
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => switchViewMode(mode)}
                  className={`min-h-8 rounded px-3 transition-colors duration-fast ${viewMode === mode ? "bg-primary text-primary-foreground" : "text-content-secondary hover:text-content"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {user && (
              <button
                type="button"
                aria-pressed={onlyFavorites}
                onClick={() => {
                  const next = !onlyFavorites
                  setOnlyFavorites(next)
                  if (next) {
                    setWeeklyTypeFilter("ALL")
                    setWeeklyPickupFilter("ALL")
                  }
                }}
                className={`min-h-8 rounded-md border px-3 text-sm transition-colors duration-fast ${onlyFavorites ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface-2 text-content-secondary hover:text-content"}`}
              >
                관심 일정만
              </button>
            )}
          </div>
          <div data-tour="calendar">
          {viewMode === "weekly" ? (
            <WeeklyScheduleList
              year={year}
              month={month}
              todayDate={todayDate}
              selectedDate={baseDate}
              schedules={weeklySchedules}
              expenses={weeklyExpenses}
              onSelectDate={(date) => {
                setSelectedDate(date)
                if (typeof window !== "undefined" && window.innerWidth < 900) {
                  setIsMobileDrawerOpen(true)
                }
              }}
              onSelectExpense={setDetailExpenseId}
              onConfirmExpense={user ? (id) => {
                const found = expenses.find((e) => e.id === id && e.status === "PLANNED")
                if (found) setPayingExpense(found)
              } : undefined}
              confirmDisabled={!isOnline}
              confirmedScheduleIds={confirmedScheduleIds}
              favoriteScheduleIds={favoriteScheduleIds}
              onToggleFavorite={user ? (id) => void toggleFavorite(id) : undefined}
              typeFilter={weeklyTypeFilter}
              pickupFilter={weeklyPickupFilter}
              onTypeFilterChange={handleWeeklyTypeFilterChange}
              onPickupFilterChange={setWeeklyPickupFilter}
              onPrevMonth={() => setViewMonth(prev => prev ? { year: prev.month === 1 ? prev.year - 1 : prev.year, month: prev.month === 1 ? 12 : prev.month - 1 } : null)}
              onNextMonth={() => setViewMonth(prev => prev ? { year: prev.month === 12 ? prev.year + 1 : prev.year, month: prev.month === 12 ? 1 : prev.month + 1 } : null)}
            />
          ) : (
          <DesktopCalendar
            year={year}
            month={month}
            days={days}
            selectedDate={baseDate}
            todayDate={getTodayLocalDate()}
            onSelectDate={(date) => {
              setSelectedDate(date)
              if (typeof window !== "undefined" && window.innerWidth < 900) {
                setIsMobileDrawerOpen(true)
              }
            }}
            onPrevMonth={() => setViewMonth(prev => prev ? { year: prev.month === 1 ? prev.year - 1 : prev.year, month: prev.month === 1 ? 12 : prev.month - 1 } : null)}
            onNextMonth={() => setViewMonth(prev => prev ? { year: prev.month === 12 ? prev.year + 1 : prev.year, month: prev.month === 12 ? 1 : prev.month + 1 } : null)}
            backgroundConfig={{
              imageUrl: bgImageUrl,
              opacity: bgOpacity,
              tileOpacity: bgTileOpacity,
              blur: bgBlur,
            }}
            bgCustomizer={
              <CalendarBgCustomizer
                hasCustomImage={Boolean(bgImageUrl)}
                opacity={bgOpacity}
                tileOpacity={bgTileOpacity}
                blur={bgBlur}
                onUploadBlob={handleUploadBgBlob}
                onChangeOpacity={handleChangeBgOpacity}
                onChangeTileOpacity={handleChangeBgTileOpacity}
                onChangeBlur={handleChangeBgBlur}
                onReset={handleResetBg}
              />
            }
            gameFilter={
              <CalendarGameFilter
                games={gameFilterOptions}
                selectedGameIds={effectiveSelectedGameIds}
                onChangeSelectedGameIds={setSelectedGameIds}
              />
            }
          />
          )}
          </div>
          <MobileDrawer
            open={isMobileDrawerOpen}
            onOpenChange={setIsMobileDrawerOpen}
            selectedDateLabel={baseDate}
            totalAsset={totalAsset}
            budgetAmount={budgetAmount}
            expectedExpense={expectedExpense}
            confirmedExpense={confirmedExpense}
            wallets={wallets}
            schedules={daySchedules}
            expenses={dayExpenses}
            memos={dayMemos}
            memoContent={currentDayMemo}
            onSelectExpense={setDetailExpenseId}
            onRegisterExpense={handleRegisterExpense}
            onSaveMemo={handleSaveMemo}
            registerDisabled={!isOnline}
            onIncomeAdded={() => void load()}
            todayDate={todayDate}
            favoriteScheduleIds={favoriteScheduleIds}
            onToggleFavorite={user ? (id) => void toggleFavorite(id) : undefined}
          />
        </div>
        <HeroSidebar
          selectedDateLabel={baseDate}
          totalAsset={totalAsset}
          budgetAmount={budgetAmount}
          expectedExpense={expectedExpense}
          confirmedExpense={confirmedExpense}
          wallets={wallets}
          schedules={daySchedules}
          expenses={dayExpenses}
          memos={dayMemos}
          memoContent={currentDayMemo}
          onSelectExpense={setDetailExpenseId}
          onRegisterExpense={handleRegisterExpense}
          onSaveMemo={handleSaveMemo}
          registerDisabled={!isOnline}
          onIncomeAdded={() => void load()}
          todayDate={todayDate}
          favoriteScheduleIds={favoriteScheduleIds}
          onToggleFavorite={user ? (id) => void toggleFavorite(id) : undefined}
        />
      </div>
    </div>
  )
}
