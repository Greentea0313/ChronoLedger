"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { GameSelectModal } from "@/components/game/game-select-modal"
import { RequestSubmissionModal } from "@/components/game/request-submission-modal"
import { GameOnboardingModal } from "@/components/game/game-onboarding-modal"
import {
  isGameOnboardingDismissed,
  isReorderRpcMissingError,
  isSortOrderColumnMissingError,
  loadGameOrder,
  migrateLocalGameOrderToDbIfNeeded,
  moveGameInOrder,
  resolveEffectiveGameOrder,
  saveGameOrder,
  sortByGameOrder,
} from "@/lib/game-order-storage"
import { deleteUserIcon, downloadUserIcon, uploadUserIcon } from "@/lib/storage-upload"
import { preparePersonalImageBlob } from "@/lib/image-resizer"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { getKstToday } from "@/lib/dashboard-date"
import { getPeriodProgress } from "@/lib/calendar-utils"
import { formatSchedulePeriod, getScheduleEndLabel, getScheduleStatus, hasScheduleEnded, type ScheduleClock } from "@/lib/schedule-time"
import { useFavoriteSchedules } from "@/lib/use-favorite-schedules"
import { loadSchedulePreference } from "@/lib/schedule-preferences"
import { GameIcon } from "@/components/ui/game-icon"
import { GamesPageSkeleton } from "@/components/ui/page-skeletons"
import { preloadImages } from "@/lib/icon-preload"
import { insertTabOnKeyDown } from "@/lib/textarea-tab"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { Input } from "@/components/ui/input"
import { FavoriteScheduleActions } from "@/components/calendar/favorite-schedule-actions"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import { getPickupAvatars, PickupAvatars } from "@/components/calendar/pickup-avatars"
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Edit3, FileText, Gamepad2, ImagePlus, Loader2, Trash2, Wallet, X, RotateCcw } from "lucide-react"
import { LinkifiedText, hasLink } from "@/components/ui/linkified-text"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

// R153 beta: the version tree chunk is only fetched once the gate is open (R149 D9).
const ScheduleVersionTreeView = dynamic(
  () => import("@/components/game/schedule-version-tree-view").then((mod) => mod.ScheduleVersionTreeView),
  { ssr: false, loading: () => <p className="text-sm text-content-secondary">불러오는 중...</p> },
)

const GAMES_PER_PAGE = 12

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

/** R114: 게임 월 예산 상한(1,000억 원). */
const MAX_GAME_MONTHLY_BUDGET = 100_000_000_000

/** 월 예산 입력을 해석한다. 빈 값은 해제(null), 1원 이상 1,000억 원 이하 정수만 허용한다. */
function parseGameBudgetInput(input: string): { value: number | null } | { error: string } {
  const normalized = input.replace(/[,\s]/g, "")
  if (normalized === "") return { value: null }
  if (!/^\d+$/.test(normalized)) return { error: "숫자만 입력하세요." }
  const value = Number(normalized)
  if (value < 1 || value > MAX_GAME_MONTHLY_BUDGET) return { error: "1원 이상 1,000억 원 이하로 입력하세요." }
  return { value }
}

interface UserGameRow {
  id: string
  game_id: string
  custom_icon_path: string | null
  memo?: string | null
  monthly_budget?: number | null
  sort_order?: number | null
  games: {
    id: string
    name: string
    default_icon_url?: string | null
  } | null
}

interface GameScheduleRow {
  id: string
  game_id: string
  title: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  start_date: string
  end_date: string
  /** R85 optional KST times; absent on a database without the migration. */
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  memo: string | null
  is_official?: boolean
  is_rerun?: boolean
  /** R155 admin flag; absent on a database without the migration (treated as unflagged). */
  is_recurring_content?: boolean | null
  pickup_character_ids?: string[] | null
}

type PickupCharacterMap = Record<string, { name: string; iconUrl: string | null }>

interface GameExpenseRow {
  id: string
  title: string
  final_amount: number
  status: "PLANNED" | "CONFIRMED" | "CANCELLED"
  target_date: string
  end_date: string | null
  /** R136: linked PICKUP schedule (null/absent = 일반 과금). */
  pickup_schedule_id?: string | null
}

/** KST date string shifted by `days` (calendar arithmetic on YYYY-MM-DD). */
function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number)
  const shifted = new Date(year, month - 1, day + days)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}-${String(shifted.getDate()).padStart(2, "0")}`
}

const PAST_SCHEDULE_DAYS = 180

function sumExpenses(expenses: GameExpenseRow[], predicate: (expense: GameExpenseRow) => boolean): number {
  return expenses.filter(predicate).reduce((sum, expense) => sum + expense.final_amount, 0)
}

/** Confirmed (by payment date) and planned (by end_date ?? target_date) spending inside [startDate, endDate]. */
function summarizeExpensesInRange(expenses: GameExpenseRow[], startDate: string, endDate: string) {
  return {
    confirmed: sumExpenses(expenses, (e) => e.status === "CONFIRMED" && e.target_date >= startDate && e.target_date <= endDate),
    planned: sumExpenses(expenses, (e) => {
      const due = e.end_date ?? e.target_date
      return e.status === "PLANNED" && due >= startDate && due <= endDate
    }),
  }
}

/** R136 K9: CONFIRMED and PLANNED spending linked to one PICKUP schedule; null when nothing is linked. */
function summarizePickupExpenses(expenses: GameExpenseRow[], scheduleId: string) {
  const linked = expenses.filter(
    (e) => e.pickup_schedule_id === scheduleId && (e.status === "CONFIRMED" || e.status === "PLANNED"),
  )
  if (linked.length === 0) return null
  return {
    confirmed: sumExpenses(linked, (e) => e.status === "CONFIRMED"),
    planned: sumExpenses(linked, (e) => e.status === "PLANNED"),
  }
}

interface CatalogGame {
  id: string
  name: string
  default_icon_url: string | null
}

interface FavoriteScheduleControls {
  favoriteScheduleIds?: ReadonlySet<string>
  /** Omit for guests: hides the star toggle, the add-expense action and the 관심 일정만 filter. */
  onToggleFavorite?: (scheduleId: string) => void
}

function ScheduleTree({
  schedules: allSchedules,
  expenses,
  pickupCharacters,
  favoriteScheduleIds,
  onToggleFavorite,
}: {
  schedules: GameScheduleRow[]
  expenses: GameExpenseRow[] | null
  pickupCharacters: PickupCharacterMap
} & FavoriteScheduleControls) {
  const today = getKstToday()
  // R85: ended schedules (end_at passed, or end_date before today without end_at) live in their own collapsed record;
  // the trees only hold current/future ones. The clock is read once per mount/data change, like the rest of the page data.
  const clock = useMemo<ScheduleClock>(() => ({ now: new Date(), today }), [allSchedules, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const pastSchedules = useMemo(
    () => allSchedules.filter((schedule) => hasScheduleEnded(schedule, clock)).sort((a, b) => b.end_date.localeCompare(a.end_date)),
    [allSchedules, clock],
  )
  const schedules = useMemo(() => allSchedules.filter((schedule) => !hasScheduleEnded(schedule, clock)), [allSchedules, clock])
  const [isPastExpanded, setIsPastExpanded] = useState(false)
  const onAir = schedules.filter((schedule) => getScheduleStatus(schedule, clock) === "ongoing")
  const upcoming = schedules.filter((schedule) => getScheduleStatus(schedule, clock) === "upcoming")
  const renderSchedule = (schedule: GameScheduleRow, withCountdown = false) => {
    const pickupAvatars = getPickupAvatars(schedule, pickupCharacters)
    const versionExpense =
      schedule.schedule_type === "VERSION" && expenses
        ? summarizeExpensesInRange(expenses, schedule.start_date, schedule.end_date)
        : null
    const pickupExpense =
      schedule.schedule_type === "PICKUP" && expenses ? summarizePickupExpenses(expenses, schedule.id) : null
    return (
    <div key={schedule.id} className="rounded-lg border border-line bg-surface-2 p-3 space-y-1.5">
      <div className="flex items-start justify-between gap-2.5">
        <PickupAvatars avatars={pickupAvatars} size={28} />
        {/* With 28px avatars, pt-1 centres the first 20px text line on the avatars. */}
        <span className={`min-w-0 flex-1 break-words text-sm font-semibold text-content ${pickupAvatars.length > 0 ? "pt-1" : ""}`}>
          {schedule.title.includes("/")
            ? schedule.title
                .split("/")
                .map((part) => part.trim())
                .filter(Boolean)
                .map((part, idx) => (
                  <span key={idx} className="block">
                    {part}
                  </span>
                ))
            : schedule.title}
        </span>
        {schedule.is_official === false && (
          <span className="shrink-0 rounded bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
            [비공식]
          </span>
        )}
        <ScheduleTypeBadge type={schedule.schedule_type} isRerun={schedule.is_rerun === true} size="md" />
        {/* Favourite controls sit on the title row so they do not add a line to the card. */}
        <FavoriteScheduleActions
          scheduleId={schedule.id}
          title={schedule.title}
          favoriteScheduleIds={favoriteScheduleIds}
          onToggleFavorite={onToggleFavorite}
          className="shrink-0 flex-wrap justify-end"
        />
      </div>
      <p className="text-xs text-content-secondary">
        {formatSchedulePeriod(schedule, { style: "full" })}
      </p>
      {versionExpense && (
        <p data-testid="version-expense-summary" className="text-xs font-medium text-content-secondary">
          {`확정 ${versionExpense.confirmed.toLocaleString()}원 · 예정 ${versionExpense.planned.toLocaleString()}원`}
        </p>
      )}
      {pickupExpense && (
        <p data-testid="pickup-expense-summary" className="text-xs font-medium text-content-secondary">
          {`픽업 과금: 확정 ${pickupExpense.confirmed.toLocaleString()}원 · 예정 ${pickupExpense.planned.toLocaleString()}원`}
        </p>
      )}
      {withCountdown && (
        <div className="flex items-center gap-2">
          <span data-testid="dday-badge" className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-bold text-content">
            {getScheduleEndLabel(schedule, clock)}
          </span>
          {schedule.start_date < schedule.end_date && (
            <div
              role="progressbar"
              aria-label="일정 진행률"
              aria-valuenow={getPeriodProgress(today, schedule.start_date, schedule.end_date)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface"
            >
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${getPeriodProgress(today, schedule.start_date, schedule.end_date)}%` }}
              />
            </div>
          )}
        </div>
      )}
      {schedule.memo && (
        <p className="text-xs text-content-muted mt-1 whitespace-pre-wrap">
          {hasLink(schedule.memo)
            ? <LinkifiedText text={schedule.memo} />
            : schedule.memo.includes("/")
            ? schedule.memo
                .split("/")
                .map((part) => part.trim())
                .filter(Boolean)
                .map((part, idx) => (
                  <span key={idx} className="block">
                    {part}
                  </span>
                ))
            : schedule.memo}
        </p>
      )}
    </div>
    )
  }
  return (
    <div className="space-y-4">
      {onAir.length > 0 && (
        <section aria-label="진행 중인 일정">
          <h3 className="mb-2 text-sm font-bold text-primary">진행 중인 일정 · ON AIR</h3>
          <div className="space-y-2">{onAir.map((schedule) => renderSchedule(schedule, true))}</div>
        </section>
      )}
      {upcoming.length > 0 && (
        <section aria-label="다음 예정 일정">
          <h3 className="mb-2 text-sm font-bold text-content">다음 예정 일정</h3>
          <div className="space-y-2">
            {[...upcoming]
              .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.end_date.localeCompare(b.end_date))
              .map((schedule) => renderSchedule(schedule))}
          </div>
        </section>
      )}
      {/* R83·2026-12-02: no separate 기타 일정 or 버전별 일정 section. Non-past schedules already show in ON AIR / 다음 예정, and VERSION cards carry their period expense summary directly. */}
      {pastSchedules.length > 0 && (
        <section aria-label="지난 일정 기록">
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between rounded-lg border border-line bg-surface-2 px-3 text-left text-sm font-semibold text-content"
            aria-expanded={isPastExpanded}
            onClick={() => setIsPastExpanded((prev) => !prev)}
          >
            <span>{`지난 일정 기록 (${pastSchedules.length}건)`}</span>
            <span aria-hidden="true">{isPastExpanded ? "−" : "+"}</span>
          </button>
          {isPastExpanded && <div className="mt-2 space-y-2">{pastSchedules.map((schedule) => renderSchedule(schedule))}</div>}
        </section>
      )}
    </div>
  )
}

function ScheduleDialog({
  selectedGame,
  isSheetOpen,
  setIsSheetOpen,
  setSelectedGame,
  schedulePreferenceNotice,
  scheduleError,
  isSchedulesLoading,
  schedules,
  expenses,
  pickupCharacters,
  favoriteScheduleIds,
  onToggleFavorite,
  onlyFavorites,
  onOnlyFavoritesChange,
}: {
  selectedGame: { id: string; name: string } | null
  isSheetOpen: boolean
  setIsSheetOpen: (open: boolean) => void
  setSelectedGame: (game: { id: string; name: string } | null) => void
  schedulePreferenceNotice: string | null
  scheduleError: string | null
  isSchedulesLoading: boolean
  schedules: GameScheduleRow[]
  /** null for guests: the billing summary and per-version subtotals are hidden. */
  expenses: GameExpenseRow[] | null
  pickupCharacters: PickupCharacterMap
  onlyFavorites?: boolean
  onOnlyFavoritesChange?: (next: boolean) => void
} & FavoriteScheduleControls) {
  const today = getKstToday()
  const visibleSchedules = useMemo(
    () => (onlyFavorites && favoriteScheduleIds ? schedules.filter((schedule) => favoriteScheduleIds.has(schedule.id)) : schedules),
    [favoriteScheduleIds, onlyFavorites, schedules],
  )
  return (
    <Dialog open={isSheetOpen} onOpenChange={(open) => { setIsSheetOpen(open); if (!open) setSelectedGame(null) }}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto border-line bg-surface text-content">
        <DialogHeader>
          <DialogTitle className="text-content">{selectedGame?.name || "게임"} 일정</DialogTitle>
          <DialogDescription className="text-content-secondary">
            관리자가 등록한 픽업, 버전 및 콘텐츠 업데이트 일정입니다.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          {schedulePreferenceNotice && <p role="status" className="text-xs text-content-secondary">{schedulePreferenceNotice}</p>}
          {scheduleError && <p role="alert" className="text-sm text-danger">{scheduleError}</p>}
          {expenses && (
            <section data-testid="game-expense-summary" aria-label="게임 과금 요약" className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-surface-2 p-3 text-xs">
              <p className="space-y-0.5">
                <span className="block text-content-secondary">이번 달 확정 과금</span>
                <strong data-testid="summary-month-confirmed" className="text-sm text-content">
                  {`${sumExpenses(expenses, (e) => e.status === "CONFIRMED" && e.target_date.startsWith(today.slice(0, 7))).toLocaleString()}원`}
                </strong>
              </p>
              <p className="space-y-0.5">
                <span className="block text-content-secondary">누적 확정 과금</span>
                <strong data-testid="summary-total-confirmed" className="text-sm text-content">
                  {`${sumExpenses(expenses, (e) => e.status === "CONFIRMED").toLocaleString()}원`}
                </strong>
              </p>
              <p className="space-y-0.5">
                <span className="block text-content-secondary">예정 지출</span>
                <strong data-testid="summary-planned" className="text-sm text-content">
                  {`${sumExpenses(expenses, (e) => e.status === "PLANNED").toLocaleString()}원`}
                </strong>
              </p>
            </section>
          )}
          {onToggleFavorite && onOnlyFavoritesChange && (
            <button
              type="button"
              aria-pressed={onlyFavorites === true}
              onClick={() => onOnlyFavoritesChange(!onlyFavorites)}
              className={`min-h-8 rounded-md border px-3 text-sm transition-colors duration-fast ${onlyFavorites ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface-2 text-content-secondary hover:text-content"}`}
            >
              관심 일정만
            </button>
          )}
          {isSchedulesLoading ? (
            <p className="text-sm text-content-secondary">불러오는 중...</p>
          ) : visibleSchedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-content-secondary">
              {onlyFavorites && schedules.length > 0 ? "관심 일정으로 등록한 일정이 없습니다." : "표시할 일정이 없습니다."}
            </p>
          ) : (
            <BetaFeatureGate
              feature="schedule-version-tree"
              fallback={
                <ScheduleTree
                  schedules={visibleSchedules}
                  expenses={expenses}
                  pickupCharacters={pickupCharacters}
                  favoriteScheduleIds={favoriteScheduleIds}
                  onToggleFavorite={onToggleFavorite}
                />
              }
            >
              <ScheduleVersionTreeView
                schedules={schedules}
                today={today}
                onlyFavorites={onlyFavorites === true}
                pickupCharacters={pickupCharacters}
                favoriteScheduleIds={favoriteScheduleIds}
                onToggleFavorite={onToggleFavorite}
                getVersionExpense={(version) => (expenses ? summarizeExpensesInRange(expenses, version.start_date, version.end_date) : null)}
                getPickupExpense={(pickup) => (expenses ? summarizePickupExpenses(expenses, pickup.id) : null)}
                renderPast={(pastIds) => (
                  <ScheduleTree
                    schedules={schedules.filter((schedule) => pastIds.has(schedule.id))}
                    expenses={expenses}
                    pickupCharacters={pickupCharacters}
                    favoriteScheduleIds={favoriteScheduleIds}
                    onToggleFavorite={onToggleFavorite}
                  />
                )}
              />
            </BetaFeatureGate>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function GamesPage() {
  const { user, role } = useAuth()
  const isAdmin = role === "admin" || user?.app_metadata?.role === "admin"
  const [userGames, setUserGames] = useState<UserGameRow[]>([])
  const [catalogGames, setCatalogGames] = useState<CatalogGame[]>([])
  const [gameIcons, setGameIcons] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [uploadingGameId, setUploadingGameId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [editingGameId, setEditingGameId] = useState<string | null>(null)
  const [memoInput, setMemoInput] = useState("")
  const [isSavingMemo, setIsSavingMemo] = useState(false)
  // R114: 월 예산 열이 없는 DB(마이그레이션 미적용)면 예산 UI를 숨긴다.
  const [isBudgetSupported, setIsBudgetSupported] = useState(true)
  const [budgetGameId, setBudgetGameId] = useState<string | null>(null)
  const [budgetInput, setBudgetInput] = useState("")
  const [budgetError, setBudgetError] = useState<string | null>(null)
  const [isSavingBudget, setIsSavingBudget] = useState(false)

  const memoEditingGame = useMemo(
    () => userGames.find((g) => g.id === editingGameId) ?? null,
    [userGames, editingGameId]
  )

  const [selectedGame, setSelectedGame] = useState<{ id: string; name: string } | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [schedules, setSchedules] = useState<GameScheduleRow[]>([])
  const [gameExpenses, setGameExpenses] = useState<GameExpenseRow[]>([])
  const [pickupCharacters, setPickupCharacters] = useState<PickupCharacterMap>({})
  const [isSchedulesLoading, setIsSchedulesLoading] = useState(false)
  const [showUnofficialSchedules, setShowUnofficialSchedules] = useState(false)
  const [schedulePreferenceNotice, setSchedulePreferenceNotice] = useState<string | null>(null)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [alertDialog, setAlertDialog] = useState<{ title: string; description: string } | null>(null)
  const [unsubscribeTarget, setUnsubscribeTarget] = useState<{ userGameId: string; gameId: string; gameName: string } | null>(null)
  const [isUnsubscribing, setIsUnsubscribing] = useState(false)

  // R81: the custom game icon is registered through the shared image dialog (URL / paste / file).
  const [iconDialogGame, setIconDialogGame] = useState<{ id: string; name: string } | null>(null)
  const hasLoadedInitialRef = useRef(false)
  const userId = user?.id
  const { favoriteScheduleIds, toggleFavorite } = useFavoriteSchedules(userId, { onError: setScheduleError })

  // R35: favourite schedules (own rows via RLS), the 관심 일정만 filter and the favourite -> planned-expense prefill.
  const [onlyFavorites, setOnlyFavorites] = useState(false)

  useEffect(() => {
    if (!userId) setOnlyFavorites(false)
  }, [userId])

  const favoriteControls = {
    favoriteScheduleIds,
    onToggleFavorite: userId ? (id: string) => void toggleFavorite(id) : undefined,
    onlyFavorites,
    onOnlyFavoritesChange: userId ? setOnlyFavorites : undefined,
  }

  useEffect(() => {
    if (!userId) return
    void loadSchedulePreference(userId)
      .then((preference) => {
        setShowUnofficialSchedules(preference.showUnofficialSchedules)
        setSchedulePreferenceNotice(preference.isAvailable
          ? null
          : "비공식 일정 설정 마이그레이션이 적용되지 않아 공식 일정만 표시합니다.")
      })
      .catch((cause: unknown) => {
        setSchedulePreferenceNotice(cause instanceof Error
          ? `일정 표시 설정을 불러오지 못했습니다: ${cause.message}`
          : "일정 표시 설정을 불러오지 못했습니다.")
      })
  }, [userId])

  // 사용자가 지정한 순서(DB sort_order 우선 + localStorage 캐시)를 우선하고, 지정되지 않은 게임은 가나다순으로 뒤에 배치
  const [gameOrder, setGameOrder] = useState<string[]>([])
  const isSortOrderSupportedRef = useRef(true)
  const reorderInFlightRef = useRef(false)
  const pendingReorderIdsRef = useRef<string[] | null>(null)
  const rollbackOrderRef = useRef<string[] | null>(null)
  // null = not read yet (localStorage is only available on the client)
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean | null>(null)
  useEffect(() => {
    setGameOrder(loadGameOrder(userId))
    setOnboardingDismissed(userId ? isGameOnboardingDismissed(userId) : null)
  }, [userId])

  const sortedUserGames = useMemo(
    () => sortByGameOrder(userGames, gameOrder, (g) => g.game_id, (g) => g.games?.name || ""),
    [userGames, gameOrder],
  )

  const handleMoveGame = (gameId: string, direction: "up" | "down") => {
    setPageError(null)
    if (isOffline()) {
      setPageError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const prevOrder = sortedUserGames.map((g) => g.game_id)
    const nextOrder = moveGameInOrder(prevOrder, gameId, direction)
    if (nextOrder.every((id, idx) => id === prevOrder[idx])) return

    setGameOrder(nextOrder)
    saveGameOrder(userId, nextOrder)

    if (!userId || !isSortOrderSupportedRef.current) return

    if (!reorderInFlightRef.current) {
      rollbackOrderRef.current = prevOrder
    }
    pendingReorderIdsRef.current = nextOrder
    if (reorderInFlightRef.current) return

    reorderInFlightRef.current = true
    void (async () => {
      try {
        while (pendingReorderIdsRef.current) {
          const targetIds = pendingReorderIdsRef.current
          pendingReorderIdsRef.current = null
          let error: { code?: string; message?: string } | null = null
          try {
            const res = await supabase.rpc("reorder_user_games", { p_game_ids: targetIds })
            error = res.error
          } catch {
            error = { message: "RPC call failed" }
          }
          if (error) {
            if (isReorderRpcMissingError(error)) {
              isSortOrderSupportedRef.current = false
              pendingReorderIdsRef.current = null
              break
            }
            const rollbackOrder = rollbackOrderRef.current ?? prevOrder
            setGameOrder(rollbackOrder)
            saveGameOrder(userId, rollbackOrder)
            setPageError("게임 정렬 순서를 저장하지 못했습니다.")
            pendingReorderIdsRef.current = null
            break
          }
          rollbackOrderRef.current = targetIds
        }
      } finally {
        reorderInFlightRef.current = false
        rollbackOrderRef.current = null
      }
    })()
  }

  const totalGamePages = Math.max(1, Math.ceil(sortedUserGames.length / GAMES_PER_PAGE))

  useEffect(() => {
    if (currentPage > totalGamePages) {
      setCurrentPage(totalGamePages)
    }
  }, [currentPage, totalGamePages])

  const paginatedUserGames = useMemo(() => {
    const start = (currentPage - 1) * GAMES_PER_PAGE
    return sortedUserGames.slice(start, start + GAMES_PER_PAGE)
  }, [sortedUserGames, currentPage])

  const loadGames = useCallback(async () => {
    if (!userId) {
      setIsLoading(true)
      const { data, error } = await supabase.from("games").select("id, name, default_icon_url").order("name")
      if (error) {
        setScheduleError(`게임 목록을 불러오지 못했습니다: ${error.message}`)
      } else {
        setCatalogGames((data ?? []) as CatalogGame[])
      }
      setIsLoading(false)
      return
    }
    if (!hasLoadedInitialRef.current) {
      setIsLoading(true)
    }
    const sortOrderResult = await supabase
      .from("user_games")
      .select("id, game_id, custom_icon_path, memo, monthly_budget, sort_order, games(id, name, default_icon_url)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
    let data = sortOrderResult.data as UserGameRow[] | null
    let sortSupported = !sortOrderResult.error || !isSortOrderColumnMissingError(sortOrderResult.error)

    const budgetResult = sortOrderResult.error
      ? await supabase
          .from("user_games")
          .select("id, game_id, custom_icon_path, memo, monthly_budget, games(id, name, default_icon_url)")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
      : sortOrderResult
    if (sortOrderResult.error) {
      data = budgetResult.data as UserGameRow[] | null
      if (isSortOrderColumnMissingError(sortOrderResult.error)) {
        sortSupported = false
      }
    }
    isSortOrderSupportedRef.current = sortSupported
    setIsBudgetSupported(!budgetResult.error)

    // R114: monthly_budget 열이 없으면(42703) 예산 UI 없이 기존 열만 다시 조회한다.
    const initialResult = budgetResult.error
      ? await supabase
          .from("user_games")
          .select("id, game_id, custom_icon_path, memo, games(id, name, default_icon_url)")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
      : budgetResult
    if (budgetResult.error) data = initialResult.data as typeof data

    // DB에 아직 memo 컬럼 마이그레이션이 적용되지 않은 경우 기본 컬럼으로 폴백 조회하여 카드와 UI가 정상 노출되게 보장
    if (initialResult.error) {
      const fallback = await supabase
        .from("user_games")
        .select("id, game_id, custom_icon_path, games(id, name, default_icon_url)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
      data = fallback.data as typeof data
    }

    const rows = (data as unknown as UserGameRow[]) || []
    setUserGames(rows)
    const effective = resolveEffectiveGameOrder({
      userId,
      rows,
      getName: (g) => g.games?.name || "",
    })
    if (effective.orderedIds.length > 0) {
      setGameOrder(effective.orderedIds)
    }
    if (effective.shouldMigrateLocalToDb && effective.migrationIds) {
      void migrateLocalGameOrderToDbIfNeeded(supabase, userId, effective.migrationIds, {
        isSortOrderSupported: sortSupported,
      })
    }
    hasLoadedInitialRef.current = true
    setIsLoading(false)

    // 기본 아이콘 즉시 사전 로드
    const defaultIcons = rows.map((r) => r.games?.default_icon_url).filter(Boolean) as string[]
    preloadImages(defaultIcons)

    // 비동기로 유저 커스텀 아이콘 다운로드
    const iconMap: Record<string, string> = {}
    await Promise.all(
      rows.map(async (ug) => {
        try {
          const url = await downloadUserIcon(userId, ug.game_id, ug.custom_icon_path)
          if (url) iconMap[ug.game_id] = url
        } catch {
          // 커스텀 아이콘 없으면 기본 아이콘 유지
        }
      })
    )
    setGameIcons(iconMap)
  }, [userId])

  useEffect(() => {
    void loadGames()
  }, [loadGames])

  useEffect(() => {
    if (!selectedGame || !isSheetOpen) return
    const fetchSchedules = async () => {
      setIsSchedulesLoading(true)
      setScheduleError(null)
      const sixMonthsAgo = shiftDate(getKstToday(), -PAST_SCHEDULE_DAYS)
      const { data, error } = await supabase
        .from("game_schedules")
        .select("*")
        .eq("game_id", selectedGame.id)
        .gte("end_date", sixMonthsAgo)
        .order("start_date", { ascending: true })
      if (error) {
        setScheduleError(`일정을 불러오지 못했습니다: ${error.message}`)
      } else {
        const sorted = ((data ?? []) as GameScheduleRow[])
          .map((schedule) => ({ ...schedule, is_official: schedule.is_official ?? true }))
          .filter((schedule) => showUnofficialSchedules || schedule.is_official !== false)
          .sort((a, b) => {
            if (a.start_date !== b.start_date) return a.start_date.localeCompare(b.start_date)
            return a.end_date.localeCompare(b.end_date)
          })
        setSchedules(sorted)
        // Pickup avatars are decoration: fetch only the referenced characters (explicit columns, anon-safe) and never block (NR-10).
        const pickupIds = Array.from(new Set(sorted.flatMap((schedule) => schedule.pickup_character_ids ?? [])))
        if (pickupIds.length > 0) {
          try {
            const result = await supabase.from("game_characters").select("id, name, default_icon_url").in("id", pickupIds)
            if (result && !result.error && Array.isArray(result.data)) {
              setPickupCharacters(Object.fromEntries(
                result.data.map((character) => [character.id, { name: character.name, iconUrl: character.default_icon_url ?? null }]),
              ))
            }
          } catch {
            // Schedules without avatars are still fully usable.
          }
        }
      }
      setIsSchedulesLoading(false)
    }
    // Spending is a best-effort extra: a failed or unavailable query never blocks the schedule list.
    const fetchExpenses = async () => {
      if (!userId) {
        setGameExpenses([])
        return
      }
      try {
        const result = await supabase
          .from("expenses")
          .select("id, title, final_amount, status, target_date, end_date, pickup_schedule_id")
          .eq("user_id", userId)
          .eq("game_id", selectedGame.id)
        setGameExpenses(!result || result.error || !Array.isArray(result.data) ? [] : (result.data as GameExpenseRow[]))
      } catch {
        setGameExpenses([])
      }
    }
    void fetchSchedules()
    void fetchExpenses()
  }, [selectedGame, isSheetOpen, showUnofficialSchedules, userId])

  // Returns the error text for the dialog (null = saved); the blob is either 256x256 WebP or original GIF (R122).
  const handleIconUpload = async (gameId: string, iconBlob: Blob): Promise<string | null> => {
    if (!user) return "로그인이 필요합니다."
    setUploadingGameId(gameId)
    try {
      const uploadedPath = await uploadUserIcon(user.id, gameId, iconBlob)
      await supabase
        .from("user_games")
        .update({ custom_icon_path: uploadedPath })
        .eq("user_id", user.id)
        .eq("game_id", gameId)
      const newUrl = (await downloadUserIcon(user.id, gameId, uploadedPath)) ?? URL.createObjectURL(iconBlob)
      setUserGames((prev) =>
        prev.map((row) => (row.game_id === gameId ? { ...row, custom_icon_path: uploadedPath } : row)),
      )
      setGameIcons((prev) => ({ ...prev, [gameId]: newUrl }))
      setAlertDialog({ title: "아이콘 변경 완료", description: "게임 아이콘이 성공적으로 변경되었습니다." })
      return null
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "알 수 없는 오류"
      return `아이콘 업로드에 실패했습니다: ${message}`
    } finally {
      setUploadingGameId(null)
    }
  }

  // Storage goes first: downloadUserIcon still shows a leftover object even when custom_icon_path is null.
  const handleRestoreIcon = async (gameId: string) => {
    if (!user) return
    setIconDialogGame(null)
    if (isOffline()) {
      setAlertDialog({ title: "아이콘 복원 실패", description: OFFLINE_WRITE_MESSAGE })
      return
    }
    setUploadingGameId(gameId)
    try {
      await deleteUserIcon(user.id, gameId)
      setGameIcons((prev) => {
        const next = { ...prev }
        delete next[gameId]
        return next
      })
      const { error } = await supabase
        .from("user_games")
        .update({ custom_icon_path: null })
        .eq("user_id", user.id)
        .eq("game_id", gameId)
      if (error) throw error
      setUserGames((prev) => prev.map((row) => (row.game_id === gameId ? { ...row, custom_icon_path: null } : row)))
      setAlertDialog({ title: "아이콘 복원 완료", description: "게임 아이콘을 기본 아이콘으로 되돌렸습니다." })
    } catch {
      setAlertDialog({ title: "아이콘 복원 실패", description: "아이콘 복원에 실패했습니다. 잠시 후 다시 시도해 주세요." })
    } finally {
      setUploadingGameId(null)
    }
  }

  const handleUnsubscribe = (userGameId: string, gameId: string, gameName: string) => {
    setUnsubscribeTarget({ userGameId, gameId, gameName })
  }

  const confirmUnsubscribe = async () => {
    if (!unsubscribeTarget) return
    const { userGameId, gameId } = unsubscribeTarget
    setIsUnsubscribing(true)
    try {
      const { error } = await supabase.from("user_games").delete().eq("id", userGameId)
      if (error) throw error
      if (user) {
        const filteredOrder = loadGameOrder(user.id).filter((id) => id !== gameId)
        saveGameOrder(user.id, filteredOrder)
        setGameOrder(filteredOrder)
      }
      try {
        if (user) await deleteUserIcon(user.id, gameId)
      } catch {
        // 아이콘 삭제 실패는 무시
      }
      setUnsubscribeTarget(null)
      await loadGames()
    } catch {
      setUnsubscribeTarget(null)
      setAlertDialog({ title: "구독 해제 실패", description: "게임 구독 해제 중 오류가 발생했습니다." })
    } finally {
      setIsUnsubscribing(false)
    }
  }

  const iconDialogCustomSrc = iconDialogGame ? gameIcons[iconDialogGame.id] : undefined
  const canRestoreIcon =
    iconDialogGame !== null &&
    (!!iconDialogCustomSrc || userGames.some((g) => g.game_id === iconDialogGame.id && !!g.custom_icon_path))

  const budgetEditingGame = useMemo(
    () => userGames.find((g) => g.id === budgetGameId) ?? null,
    [userGames, budgetGameId]
  )

  // 모달은 열 때만 현재 값으로 초기화한다(배경 재조회가 입력을 지우지 않게 함).
  const handleStartEditBudget = (ug: UserGameRow) => {
    setBudgetGameId(ug.id)
    setBudgetInput(ug.monthly_budget ? String(ug.monthly_budget) : "")
    setBudgetError(null)
  }

  const handleCancelEditBudget = () => {
    setBudgetGameId(null)
    setBudgetInput("")
    setBudgetError(null)
  }

  const handleSaveBudget = async (ug: UserGameRow) => {
    if (!user) return
    if (isOffline()) {
      setBudgetError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const parsed = parseGameBudgetInput(budgetInput)
    if ("error" in parsed) {
      setBudgetError(parsed.error)
      return
    }
    setIsSavingBudget(true)
    const { error } = await supabase
      .from("user_games")
      .update({ monthly_budget: parsed.value })
      .eq("id", ug.id)
      .eq("user_id", user.id)
    setIsSavingBudget(false)
    if (error) {
      setBudgetError(`월 예산을 저장하지 못했습니다: ${error.message}`)
      return
    }
    setUserGames((prev) => prev.map((item) => (item.id === ug.id ? { ...item, monthly_budget: parsed.value } : item)))
    handleCancelEditBudget()
  }

  const handleStartEditMemo = (ug: UserGameRow) => {
    setEditingGameId(ug.id)
    setMemoInput(ug.memo || "")
  }

  const handleCancelEditMemo = () => {
    setEditingGameId(null)
    setMemoInput("")
  }

  const handleSaveMemo = async (ug: UserGameRow) => {
    if (!user) return
    const trimmed = memoInput.trim()
    const nextMemo = trimmed ? trimmed : null
    setIsSavingMemo(true)
    try {
      const { error } = await supabase
        .from("user_games")
        .update({ memo: nextMemo })
        .eq("id", ug.id)
        .eq("user_id", user.id)

      if (error) throw error

      setUserGames((prev) =>
        prev.map((item) => (item.id === ug.id ? { ...item, memo: nextMemo } : item))
      )
      setEditingGameId(null)
      setMemoInput("")
    } catch (err: unknown) {
      const errObj = err as Record<string, unknown> | null
      const message =
        err instanceof Error
          ? err.message
          : typeof errObj?.message === "string"
          ? errObj.message
          : "알 수 없는 오류"
      const code = typeof errObj?.code === "string" ? errObj.code : ""
      const fullErrorText = `${code} ${message} ${typeof errObj?.details === "string" ? errObj.details : ""}`.toLowerCase()

      const isMemoColumnMissing =
        fullErrorText.includes("pgrst204") ||
        (fullErrorText.includes("column") && fullErrorText.includes("does not exist")) ||
        (fullErrorText.includes("memo") && (fullErrorText.includes("column") || fullErrorText.includes("does not exist")))

      if (isMemoColumnMissing) {
        setAlertDialog({
          title: "DB 마이그레이션 필요",
          description: "DB에 memo 컬럼이 아직 추가되지 않았습니다. Supabase SQL Editor에서 sql/migrations/MIGRATION_USER_GAME_MEMO.sql을 실행해 주세요.",
        })
      } else {
        setAlertDialog({ title: "메모 저장 실패", description: `메모 저장에 실패했습니다: ${message}` })
      }
    } finally {
      setIsSavingMemo(false)
    }
  }

  if (isLoading && !hasLoadedInitialRef.current) return <GamesPageSkeleton />
  if (!user) {
    return (
      <div className="space-y-4 animate-fade-in">
        <header className="border-b border-line pb-4">
          <h1 className="text-2xl font-bold text-primary">게임 일정</h1>
          <p className="mt-1 text-sm text-content-secondary">게스트 모드에서는 승인된 게임의 공식 일정만 열람할 수 있습니다.</p>
        </header>
        <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm text-content">
          내 구독 게임과 개인 메모를 관리하려면 <a href="/auth" className="font-semibold text-primary underline">로그인</a>해 주세요.
        </div>
        <Card className="border-line bg-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-content">전체 게임</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalogGames.map((game) => (
                <div
                  key={game.id}
                  className="flex flex-col justify-between p-4 rounded-lg border border-line bg-surface-2 hover:border-line-control transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative w-14 h-14 rounded-lg border border-line bg-surface-3 flex items-center justify-center overflow-hidden shrink-0">
                      <GameIcon
                        src={game.default_icon_url}
                        alt={game.name}
                        fallbackIcon={<Gamepad2 className="w-7 h-7 text-content-secondary" />}
                        priority
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-content text-base truncate">{game.name}</h3>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-line flex items-center">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs border-line-control hover:bg-surface-3 text-content"
                      onClick={() => {
                        setSelectedGame({ id: game.id, name: game.name })
                        setIsSheetOpen(true)
                      }}
                    >
                      <Calendar className="mr-1 h-3.5 w-3.5 text-primary" />
                      일정 보기
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {catalogGames.length === 0 && <p className="py-8 text-center text-sm text-content-secondary">등록된 게임이 없습니다.</p>}
          </CardContent>
        </Card>
        <ScheduleDialog
          selectedGame={selectedGame}
          isSheetOpen={isSheetOpen}
          setIsSheetOpen={setIsSheetOpen}
          setSelectedGame={setSelectedGame}
          schedulePreferenceNotice={schedulePreferenceNotice}
          scheduleError={scheduleError}
          isSchedulesLoading={isSchedulesLoading}
          schedules={schedules}
          expenses={userId ? gameExpenses : null}
          pickupCharacters={pickupCharacters}
          {...favoriteControls}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* 상단 헤더 */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">게임</h1>
          <p className="mt-1 text-sm text-content-secondary">
            {isAdmin
              ? "내가 구독 중인 게임을 관리합니다."
              : "내가 구독 중인 게임을 관리하고, 새로운 게임 및 일정을 요청합니다."}
          </p>
        </div>
        <div className="flex items-center gap-2" data-tour="games-actions">
          <GameSelectModal onGameAdded={() => void loadGames()} triggerText="구독 추가" className="h-10 bg-primary hover:bg-primary-hover text-primary-foreground font-medium" />
          {!isAdmin && <RequestSubmissionModal triggerText="+ 추가 요청" className="h-10 border-line text-content hover:bg-surface-2 font-medium" />}
        </div>
      </header>

      {pageError && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {pageError}
        </p>
      )}

      {/* 내 구독 게임 그리드 섹션 */}
      <Card className="border-line bg-surface" data-tour="games-list">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-lg font-bold text-content">내 구독 게임</CardTitle>
            <p className="text-xs text-content-secondary mt-1">
              구독 중인 게임의 일정을 확인하거나 커스텀 아이콘을 등록할 수 있습니다.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
            {userGames.length}개 구독 중
          </span>
        </CardHeader>
        <CardContent className="pt-4">
          {userGames.length === 0 ? (
            <EmptyState
              message="구독 중인 게임이 없습니다."
              hint="상단의 '+ 구독 추가' 버튼으로 카탈로그에서 게임을 구독해보세요."
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedUserGames.map((ug) => {
                  const gameName = ug.games?.name || "알 수 없는 게임"
                  const iconSrc = gameIcons[ug.game_id] || ug.games?.default_icon_url || null
                  const isUploading = uploadingGameId === ug.game_id

                  return (
                    <div
                      key={ug.id}
                      className="flex flex-col justify-between p-4 rounded-lg border border-line bg-surface-2 hover:border-line-control transition-all"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                        {/* 게임 아이콘 */}
                        <div className="relative w-14 h-14 rounded-lg border border-line bg-surface-3 flex items-center justify-center overflow-hidden shrink-0">
                          <GameIcon
                            src={iconSrc}
                            alt={gameName}
                            fallbackIcon={<Gamepad2 className="w-7 h-7 text-content-secondary" />}
                            priority
                          />
                          {isUploading && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <Loader2 className="w-5 h-5 text-primary-foreground animate-spin" />
                            </div>
                          )}
                        </div>

                        {/* 게임 명칭 및 구독 정보 */}
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-content text-base truncate">{gameName}</h3>
                          <p className="text-xs text-content-secondary mt-0.5">공용 일정 연동 중</p>
                        </div>

                        {/* 내 게임 표시 순서 변경 (전체 목록 기준) */}
                        <div className="flex shrink-0 flex-col">
                          <Button
                            data-track="btn:game.reorder"
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            aria-label={`순서 위로: ${gameName}`}
                            disabled={sortedUserGames[0]?.id === ug.id}
                            onClick={() => handleMoveGame(ug.game_id, "up")}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            data-track="btn:game.reorder"
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            aria-label={`순서 아래로: ${gameName}`}
                            disabled={sortedUserGames[sortedUserGames.length - 1]?.id === ug.id}
                            onClick={() => handleMoveGame(ug.game_id, "down")}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                        {/* 게임별 상시 메모 영역 (고정 높이 h-20 + 스크롤) */}
                        <div className="mt-3 pt-3 border-t border-line/60">
                          {ug.memo ? (
                            <div className="rounded-md bg-surface/60 border border-line/70 p-2.5 h-20 flex flex-col">
                              <div className="flex items-start justify-between gap-2 shrink-0">
                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary shrink-0">
                                  <FileText className="w-3 h-3" />
                                  <span>상시 메모</span>
                                </div>
                                <Button
                                  data-track="btn:game.memo_edit"
                                  size="sm"
                                  variant="ghost"
                                  className="h-5 px-1.5 text-[11px] text-content-secondary hover:text-content hover:bg-surface-3 -mr-1 -mt-0.5 shrink-0"
                                  onClick={() => handleStartEditMemo(ug)}
                                  title="메모 수정"
                                >
                                  <Edit3 className="w-3 h-3 mr-1" />
                                  메모 수정
                                </Button>
                              </div>
                              <p className="mt-1 text-xs text-content break-words whitespace-pre-wrap leading-relaxed overflow-y-auto flex-1 pr-1">
                                {ug.memo}
                              </p>
                            </div>
                          ) : (
                            <Button
                              data-track="btn:game.memo_edit"
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleStartEditMemo(ug)}
                              className="w-full h-20 text-xs border-dashed border-line/80 text-content-muted hover:text-content-secondary hover:border-line-control hover:bg-surface/50 font-normal flex flex-col items-center justify-center gap-1.5"
                            >
                              <FileText className="w-4 h-4 text-content-muted" />
                              <span>메모 작성</span>
                            </Button>
                          )}
                          {isBudgetSupported && (
                            <Button
                              data-track="btn:game.budget_edit"
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleStartEditBudget(ug)}
                              className="mt-2 h-7 w-full justify-start px-2 text-[11px] text-content-secondary hover:text-content hover:bg-surface-3"
                            >
                              <Wallet className="w-3.5 h-3.5 mr-1.5 text-primary" />
                              {ug.monthly_budget ? `월 예산 ${ug.monthly_budget.toLocaleString("ko-KR")}원` : "월 예산 설정"}
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* 액션 버튼 그룹 */}
                      <div className="mt-4 pt-3 border-t border-line flex items-center justify-between gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs border-line-control hover:bg-surface-3 text-content"
                          onClick={() => {
                            setSelectedGame({ id: ug.game_id, name: gameName })
                            setIsSheetOpen(true)
                          }}
                        >
                          <Calendar className="w-3.5 h-3.5 mr-1 text-primary" />
                          일정 보기
                        </Button>

                        {/* 커스텀 아이콘 등록/변경 */}
                        <Button
                          data-track="btn:game.icon_change"
                          size="sm"
                          variant="outline"
                          className="text-xs border-line-control hover:bg-surface-3 text-content px-2.5"
                          disabled={isUploading}
                          onClick={() => setIconDialogGame({ id: ug.game_id, name: gameName })}
                          title="아이콘 등록/변경"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                        </Button>

                        {/* 구독 해제 버튼 */}
                        <Button
                          data-track="btn:game.unsubscribe"
                          size="sm"
                          variant="outline"
                          className="text-xs border-danger/40 text-danger hover:bg-danger/10 px-2.5"
                          onClick={() => void handleUnsubscribe(ug.id, ug.game_id, gameName)}
                          title="구독 해제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* 페이지네이션 바 */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-content-secondary mt-4">
                <div data-testid="pagination-info">
                  총 <span className="font-semibold text-content">{sortedUserGames.length.toLocaleString()}</span>개 중{" "}
                  <span className="font-semibold text-content">
                    {(currentPage - 1) * GAMES_PER_PAGE + 1} - {Math.min(currentPage * GAMES_PER_PAGE, sortedUserGames.length)}
                  </span>
                  개 표시 (페이지 <span className="font-semibold text-content">{currentPage}</span> / {totalGamePages})
                </div>

                {totalGamePages > 1 && (
                  <div className="flex items-center gap-1 flex-wrap justify-center">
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

                    <div className="flex items-center gap-1 flex-wrap justify-center">
                      {getPaginationRange(currentPage, totalGamePages).map((p, idx) =>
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
                        )
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentPage((p) => Math.min(totalGamePages, p + 1))}
                      disabled={currentPage === totalGamePages}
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
      </Card>



      {userId && (
        <GameOnboardingModal
          open={!isLoading && !scheduleError && userGames.length === 0 && onboardingDismissed === false}
          userId={userId}
          onClose={() => setOnboardingDismissed(true)}
          onSubscribed={() => {
            setOnboardingDismissed(true)
            setGameOrder(loadGameOrder(userId))
            void loadGames()
          }}
        />
      )}

      {/* 공식 일정 중앙 팝업 다이얼로그 */}
      <ConfirmDialog
        open={unsubscribeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isUnsubscribing) setUnsubscribeTarget(null)
        }}
        variant="danger"
        title="게임 구독 해제"
        description={
          unsubscribeTarget
            ? `'${unsubscribeTarget.gameName}' 게임 구독을 해제하시겠습니까?\n(안내: 기존 지출 및 정기 구독 내역은 삭제되지 않고 안전하게 보존됩니다)`
            : ""
        }
        confirmLabel="구독 해제"
        isBusy={isUnsubscribing}
        onConfirm={confirmUnsubscribe}
      />
      <ConfirmDialog
        open={alertDialog !== null}
        onOpenChange={(open) => {
          if (!open) setAlertDialog(null)
        }}
        mode="alert"
        title={alertDialog?.title ?? "안내"}
        description={alertDialog?.description ?? ""}
      />
      <ScheduleDialog
        selectedGame={selectedGame}
        isSheetOpen={isSheetOpen}
        setIsSheetOpen={setIsSheetOpen}
        setSelectedGame={setSelectedGame}
        schedulePreferenceNotice={schedulePreferenceNotice}
        scheduleError={scheduleError}
        isSchedulesLoading={isSchedulesLoading}
        schedules={schedules}
        expenses={userId ? gameExpenses : null}
        pickupCharacters={pickupCharacters}
        {...favoriteControls}
      />
      {/* 게임별 상시 메모 작성/수정 중앙 팝업 모달 */}
      <Dialog
        open={editingGameId !== null}
        onOpenChange={(open) => {
          if (!open) handleCancelEditMemo()
        }}
      >
        <DialogContent className="max-w-md bg-surface text-content border-line">
          <DialogHeader>
            <DialogTitle className="text-content">
              {memoEditingGame?.games?.name || "게임"} 상시 메모
            </DialogTitle>
            <DialogDescription className="text-content-secondary">
              특정 일정과 무관하게 해당 게임의 육성 목표, 과금 계획 등을 자유롭게 기록합니다.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-2">
            <Textarea
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              onKeyDown={(e) => insertTabOnKeyDown(e, setMemoInput)}
              placeholder="상시 메모를 입력하세요 (예: 육성 목표, 과금 계획 등)"
              maxLength={1000}
              className="w-full h-56 max-h-56 resize-none overflow-y-auto text-xs leading-relaxed bg-surface-2 border-line-control p-3 text-content placeholder:text-content-muted"
              autoFocus
              aria-label={`${memoEditingGame?.games?.name || "게임"} 메모 입력`}
            />
            <div className="flex items-center justify-between text-[11px] text-content-muted px-0.5">
              <span>최대 1,000자</span>
              <span>{memoInput.length} / 1,000</span>
            </div>
          </div>

          <DialogFooter className="mt-4 flex flex-row items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelEditMemo}
              disabled={isSavingMemo}
              className="text-xs border-line-control hover:bg-surface-3 text-content"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              취소
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => memoEditingGame && void handleSaveMemo(memoEditingGame)}
              disabled={isSavingMemo}
              className="text-xs bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
            >
              {isSavingMemo ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5 mr-1" />
              )}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* R114: 게임별 월 예산(경고·알림만, 등록은 막지 않음) */}
      <Dialog
        open={budgetGameId !== null}
        onOpenChange={(open) => {
          if (!open) handleCancelEditBudget()
        }}
      >
        <DialogContent className="max-w-sm bg-surface text-content border-line">
          <DialogHeader>
            <DialogTitle className="text-content">{budgetEditingGame?.games?.name || "게임"} 월 예산</DialogTitle>
            <DialogDescription className="text-content-secondary">
              매달 같은 한도로 예정+확정 지출을 합산해 80%·100%에 알림을 보냅니다. 지출 등록은 막지 않습니다. 비우면 예산을 해제합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-3 space-y-2">
            <Input
              value={budgetInput}
              onChange={(e) => {
                setBudgetInput(e.target.value)
                setBudgetError(null)
              }}
              inputMode="numeric"
              placeholder="예: 50000"
              className="bg-surface-2 border-line-control text-content"
              aria-label={`${budgetEditingGame?.games?.name || "게임"} 월 예산 입력`}
              autoFocus
            />
            {budgetError && (
              <p role="alert" className="text-xs text-danger">
                {budgetError}
              </p>
            )}
          </div>
          <DialogFooter className="mt-4 flex flex-row items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelEditBudget}
              disabled={isSavingBudget}
              className="text-xs border-line-control hover:bg-surface-3 text-content"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              취소
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => budgetEditingGame && void handleSaveBudget(budgetEditingGame)}
              disabled={isSavingBudget}
              className="text-xs bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
            >
              {isSavingBudget ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Check className="w-3.5 h-3.5 mr-1" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImageSourceDialog<Blob>
        open={iconDialogGame !== null}
        onOpenChange={(open) => { if (!open) setIconDialogGame(null) }}
        title={iconDialogGame ? `${iconDialogGame.name} 아이콘 등록` : "게임 아이콘 등록"}
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록합니다. PNG·JPG·WebP는 256×256 WebP로 변환되고 GIF(2MB 이하)는 애니메이션 원본이 유지됩니다."
        allowGif
        header={
          iconDialogGame && canRestoreIcon ? (
            <div className="flex items-center gap-3 rounded-md border border-line bg-surface-2 p-2.5">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded border border-line">
                <GameIcon
                  src={iconDialogCustomSrc ?? null}
                  alt={`${iconDialogGame.name} 현재 아이콘`}
                  fallbackIcon={<Gamepad2 className="h-6 w-6 text-content-secondary" />}
                />
              </div>
              <p className="min-w-0 flex-1 text-xs text-content-secondary">현재 커스텀 아이콘 사용 중</p>
              <Button type="button" variant="ghost" size="sm" className="shrink-0 text-xs" onClick={() => void handleRestoreIcon(iconDialogGame.id)}>
                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                기본 아이콘 복원
              </Button>
            </div>
          ) : null
        }
        convert={async (file) => (await preparePersonalImageBlob(file)).blob}
        previewSrc={(blob) => URL.createObjectURL(blob)}
        onRegister={(blob) => (iconDialogGame ? handleIconUpload(iconDialogGame.id, blob) : Promise.resolve("게임을 선택해 주세요."))}
      />
    </div>
  )
}
