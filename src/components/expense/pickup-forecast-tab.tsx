"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CustomSelect } from "@/components/ui/custom-select"
import { EmptyState } from "@/components/ui/empty-state"
import { GameIcon } from "@/components/ui/game-icon"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { useAuth } from "@/lib/auth-context"
import { getKstToday } from "@/lib/dashboard-date"
import { sortByGameOrder } from "@/lib/game-order-storage"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { mapPaymentError } from "@/lib/payment-calculations"
import {
  buildPickupExpensePrefill,
  buildPickupSpendChart,
  buildPickupSpendReview,
  getPickupSpendGames,
  PICKUP_REVIEW_DAYS,
  type PickupChartView,
  type PickupSpendItem,
  type UnlinkedExpense,
} from "@/lib/pickup-forecast"
import { UNASSIGNED_PICKUP_LABEL } from "@/lib/pickup-expense-utils"
import { supabase } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { ExpenseModal, type ExpensePrefill } from "@/components/expense/expense-modal"
import { PickupSpendChart } from "@/components/expense/pickup-spend-chart"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import { usePickupCharacters } from "@/components/expense/use-pickup-characters"
import { usePickupWishlist } from "@/components/expense/use-pickup-wishlist"

const formatKrw = (amount: number) => `${amount.toLocaleString("ko-KR")}원`
const CHART_VIEWS: { value: PickupChartView; label: string; emptyMessage: string }[] = [
  { value: "quarter", label: "최근 3개월", emptyMessage: "최근 3개월에 픽업에 연결한 지출이 없습니다." },
  { value: "year", label: "1년", emptyMessage: "최근 1년에 픽업에 연결한 지출이 없습니다." },
  { value: "amount", label: "금액순", emptyMessage: "최근 1년에 픽업에 연결한 지출이 없습니다." },
]

const formatDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`

function CurrentPickupRow({ pickup, onAddExpense }: { pickup: PickupSpendItem; onAddExpense: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-32">
        <p className="break-words text-sm font-semibold text-content">{pickup.title}</p>
        <p className="text-xs text-content-secondary">
          {!pickup.isOngoing && "시작 전 · "}
          {formatDay(pickup.start_date)} ~ {formatDay(pickup.end_date)}
        </p>
      </div>
      <div className="text-right text-xs text-content-secondary">
        {pickup.spentCount > 0 ? (
          <>
            <p className="text-sm font-semibold text-content">{formatKrw(pickup.spentAmount)}</p>
            <p>{pickup.spentCount}건</p>
          </>
        ) : (
          <p>아직 쓴 기록 없음</p>
        )}
        {pickup.plannedAmount > 0 && <p>예정 {formatKrw(pickup.plannedAmount)}</p>}
      </div>
      {pickup.isOngoing && (
        <Button variant="outline" onClick={onAddExpense} aria-label={`${pickup.title} 지출 추가`} className="h-10 w-full sm:w-auto">
          지출 추가
        </Button>
      )}
    </li>
  )
}

function UnlinkedExpenseRow({ item, onLinked }: { item: UnlinkedExpense; onLinked: () => Promise<void> }) {
  const { expense, pickups } = item
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const link = async (pickupId: string) => {
    if (isOffline()) {
      setError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsSaving(true)
    setError(null)
    // R137 RPC: every other field is sent back unchanged, so only the pickup link moves.
    const { error: rpcError } = await supabase.rpc("update_confirmed_expense_metadata", {
      p_expense_id: expense.id,
      p_title: expense.title,
      p_category: expense.category,
      p_memo: expense.memo ?? null,
      p_target_date: expense.target_date,
      p_game_id: expense.game_id,
      p_pickup_schedule_id: pickupId,
      p_update_links: true,
    })
    if (rpcError) setError(mapPaymentError(rpcError.message, "픽업을 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."))
    else await onLinked()
    setIsSaving(false)
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words text-sm text-content">
          <span className="mr-2 text-xs text-content-secondary">{formatDay(expense.target_date)}</span>
          {expense.title}
        </p>
        <p className="shrink-0 text-sm font-medium text-content">{formatKrw(expense.final_amount)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {pickups.map((pickup) => (
          <Button
            key={pickup.id}
            variant="outline"
            disabled={isSaving}
            onClick={() => void link(pickup.id)}
            aria-label={`${expense.title} 지출을 ${pickup.title}에 연결`}
            className="h-auto min-h-10 max-w-full whitespace-normal text-left text-xs [overflow-wrap:anywhere]"
          >
            {pickup.title}에 연결
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </li>
  )
}

function UnlinkedExpenses({ items, onLinked }: { items: UnlinkedExpense[]; onLinked: () => Promise<void> }) {
  const [isOpen, setIsOpen] = useState(false)
  const total = items.reduce((sum, item) => sum + item.expense.final_amount, 0)

  return (
    <Card>
      <CardContent className="p-4">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="flex min-h-10 w-full items-center justify-between gap-3 text-left text-xs text-content-secondary hover:text-content"
        >
          <span>
            픽업 기간에 연결하지 않은 지출 {items.length}건 · {formatKrw(total)}
          </span>
          <span className="shrink-0">{isOpen ? "접기" : "펼치기"}</span>
        </button>
        {isOpen && (
          <>
            <p className="text-xs text-content-secondary">
              최근 {PICKUP_REVIEW_DAYS}일 지출입니다. 픽업에 쓴 것만 연결하고, 일반 패키지는 그대로 두세요.
            </p>
            <ul aria-label="연결하지 않은 지출" className="divide-y divide-line">
              {items.map((item) => (
                <UnlinkedExpenseRow key={item.expense.id} item={item} onLinked={onLinked} />
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}

interface GameSpendingProps {
  gameId: string
  view: PickupChartView
  spending: Pick<Parameters<typeof buildPickupSpendReview>[0], "today" | "wishlist" | "schedules" | "expenses">
  onAddExpense: (pickup: PickupSpendItem) => void
  onLinked: () => Promise<void>
}

/** One game: the chart on top, then the running pickups and the payments that can still be linked. */
function GameSpending({ gameId, view, spending, onAddExpense, onLinked }: GameSpendingProps) {
  const characters = usePickupCharacters(gameId)
  const review = useMemo(() => buildPickupSpendReview({ ...spending, gameId }), [spending, gameId])
  const chart = useMemo(() => buildPickupSpendChart({ ...spending, gameId, view }), [spending, gameId, view])
  const hasCurrent = review.current.length > 0
  const hasUnlinked = review.unlinked.length > 0

  return (
    <>
      {review.unknownPickupCount > 0 && (
        <p role="status" className="text-xs text-warning">
          픽업 정보를 확인하지 못한 지출 {review.unknownPickupCount}건은 아래 금액에 없습니다.
        </p>
      )}
      <Card role="region" aria-label="캐릭터별 지출">
        <CardContent className="p-4 md:p-6">
          {characters === null ? (
            <p className="text-sm text-content-secondary">불러오는 중...</p>
          ) : chart.bars.length === 0 ? (
            <EmptyState message={CHART_VIEWS.find((item) => item.value === view)!.emptyMessage} />
          ) : (
            <PickupSpendChart key={view} chart={chart} view={view} characters={characters} />
          )}
          {characters !== null && chart.general.count > 0 && (
            <p className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-xs text-content-secondary">
              <span>{UNASSIGNED_PICKUP_LABEL} · {chart.general.count}건</span>
              <span className="shrink-0 text-sm font-semibold text-content">{formatKrw(chart.general.amount)}</span>
            </p>
          )}
        </CardContent>
      </Card>
      {(hasCurrent || hasUnlinked) && (
        <div className={cn("grid items-start gap-4", hasCurrent && hasUnlinked && "lg:grid-cols-2")}>
          {hasCurrent && (
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardTitle className="text-base">지금 픽업</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <ul aria-label="지금 픽업" className="divide-y divide-line">
                  {review.current.map((pickup) => (
                    <CurrentPickupRow key={pickup.id} pickup={pickup} onAddExpense={() => onAddExpense(pickup)} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {hasUnlinked && <UnlinkedExpenses items={review.unlinked} onLinked={onLinked} />}
        </div>
      )}
    </>
  )
}

interface PickupForecastTabProps {
  data: ExpensesData
}

/** R186: pick a game, then see what was spent on each pickup character. Neither the game nor the view is remembered. */
export function PickupForecastTab({ data }: PickupForecastTabProps) {
  const { user } = useAuth()
  const today = getKstToday()
  const { expenses, pickupSchedules, gameIcons, loadCustomIconsForGameIds, gameOrderIds, loadFailures, loadExpenses } = data
  const { pickups, failed, isLoading, reload } = usePickupWishlist(user?.id, today)
  // The page loads the user's own icons only for games with spending or subscriptions.
  useEffect(() => {
    if (pickups) void loadCustomIconsForGameIds(pickups.map((pickup) => pickup.game_id))
  }, [pickups, loadCustomIconsForGameIds])
  const [gameId, setGameId] = useState("")
  const [view, setView] = useState<PickupChartView>("quarter")
  const [prefill, setPrefill] = useState<ExpensePrefill | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const spending = useMemo(
    () => ({ today, wishlist: pickups ?? [], schedules: pickupSchedules, expenses }),
    [today, pickups, pickupSchedules, expenses],
  )
  const games = useMemo(
    () => sortByGameOrder(getPickupSpendGames(spending.wishlist, spending.expenses), gameOrderIds, (game) => game.id, (game) => game.name),
    [spending, gameOrderIds],
  )
  const isGameSelected = games.some((game) => game.id === gameId)

  // Without the expense list every pickup would look unspent; the page banner already offers the retry.
  if (loadFailures.expenses) return <EmptyState message="지출 내역을 불러오지 못해 픽업 지출을 계산하지 못했습니다." />
  if (isLoading && !pickups && !failed) return <p className="text-sm text-content-secondary">불러오는 중...</p>

  return (
    <div className="space-y-4">
      {failed && (
        <LoadErrorBanner
          message="관심 픽업을 불러오지 못했습니다. 아래에는 지출 기록이 있는 픽업만 표시됩니다."
          isRetrying={isLoading}
          onRetry={reload}
        />
      )}

      {games.length === 0 && !failed && (
        <EmptyState
          message="표시할 픽업 지출이 없습니다."
          hint="캘린더나 게임 일정에서 픽업의 별표를 누르거나, 지출을 저장할 때 픽업을 고르면 여기에 표시됩니다."
        />
      )}

      {games.length > 0 && !isGameSelected && (
        <Card>
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-base">어떤 게임을 볼까요?</CardTitle>
            <p className="text-xs text-content-secondary">게임을 고르면 캐릭터별로 쓴 금액이 나옵니다.</p>
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <ul aria-label="게임" className="grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
              {games.map((game) => (
                <li key={game.id}>
                  <button
                    type="button"
                    onClick={() => setGameId(game.id)}
                    className="flex h-full w-full flex-col items-center gap-2 rounded-lg border border-line bg-surface-2 px-1 py-3 text-xs text-content transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span aria-hidden="true" className="h-11 w-11 shrink-0 overflow-hidden rounded-lg">
                      <GameIcon src={gameIcons[game.id] || game.iconUrl} />
                    </span>
                    <span className="line-clamp-2 max-w-full [overflow-wrap:anywhere]">{game.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {isGameSelected && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1 basis-32 sm:max-w-52">
              <CustomSelect
                aria-label="게임 선택"
                value={gameId}
                onValueChange={setGameId}
                options={games.map((game) => ({ value: game.id, label: game.name }))}
              />
            </div>
            <div role="group" aria-label="보기 선택" className="flex shrink-0 overflow-hidden rounded-md border border-input text-sm">
              {CHART_VIEWS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={view === item.value}
                  onClick={() => setView(item.value)}
                  className={cn(
                    "h-10 px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    view === item.value ? "bg-primary font-semibold text-primary-foreground" : "text-content-secondary hover:text-content",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <GameSpending
            key={gameId}
            gameId={gameId}
            view={view}
            spending={spending}
            onAddExpense={(pickup) => {
              setPrefill(buildPickupExpensePrefill(pickup, today))
              setIsModalOpen(true)
            }}
            onLinked={loadExpenses}
          />
        </>
      )}

      {/* Reload on every close, not only on completion: a failed payment still leaves a saved planned expense. */}
      <ExpenseModal
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open)
          if (!open) void loadExpenses()
        }}
        prefill={prefill}
      />
    </div>
  )
}
