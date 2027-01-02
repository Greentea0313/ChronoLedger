"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { useAuth } from "@/lib/auth-context"
import { getKstToday } from "@/lib/dashboard-date"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { mapPaymentError } from "@/lib/payment-calculations"
import {
  buildPickupExpensePrefill,
  buildPickupSpendReview,
  PICKUP_REVIEW_DAYS,
  type PickupSpendGame,
  type PickupSpendItem,
  type UnlinkedExpense,
} from "@/lib/pickup-forecast"
import { supabase } from "@/lib/supabase/client"
import { ExpenseModal, type ExpensePrefill } from "@/components/expense/expense-modal"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import { usePickupWishlist } from "@/components/expense/use-pickup-wishlist"

const formatKrw = (amount: number) => `${amount.toLocaleString("ko-KR")}원`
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

function GameCard({
  game,
  onAddExpense,
  onLinked,
}: {
  game: PickupSpendGame
  onAddExpense: (pickup: PickupSpendItem) => void
  onLinked: () => Promise<void>
}) {
  const [isUnlinkedOpen, setIsUnlinkedOpen] = useState(false)
  const unlinkedTotal = game.unlinked.reduce((sum, item) => sum + item.expense.final_amount, 0)

  return (
    <Card role="region" aria-label={`${game.gameName} 픽업 지출`}>
      <CardHeader className="pb-1">
        <CardTitle className="text-base">{game.gameName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {game.current.length > 0 && (
          <ul aria-label="지금 픽업" className="divide-y divide-line">
            {game.current.map((pickup) => (
              <CurrentPickupRow key={pickup.id} pickup={pickup} onAddExpense={() => onAddExpense(pickup)} />
            ))}
          </ul>
        )}

        <div className="rounded-lg border border-line bg-surface-2 p-3 text-xs">
          <p className="font-semibold text-content">
            지난 픽업 <span className="font-normal text-content-secondary">연결한 지출 기준</span>
          </p>
          {game.past.length === 0 ? (
            <p className="mt-1.5 text-content-secondary">연결한 지난 픽업 지출이 없습니다.</p>
          ) : (
            <ul aria-label="지난 픽업" className="mt-1.5 space-y-1.5">
              {game.past.map((pickup) => (
                <li key={pickup.id} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-content-secondary">
                    {pickup.title} · {pickup.end_date.replace(/-/g, ".")} 종료
                  </span>
                  <span className="shrink-0 font-medium text-content">{formatKrw(pickup.spentAmount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {game.unlinked.length > 0 && (
          <div>
            <button
              type="button"
              aria-expanded={isUnlinkedOpen}
              onClick={() => setIsUnlinkedOpen((open) => !open)}
              className="flex min-h-10 w-full items-center justify-between gap-3 text-left text-xs text-content-secondary hover:text-content"
            >
              <span>
                픽업 기간에 연결하지 않은 지출 {game.unlinked.length}건 · {formatKrw(unlinkedTotal)}
              </span>
              <span className="shrink-0">{isUnlinkedOpen ? "접기" : "펼치기"}</span>
            </button>
            {isUnlinkedOpen && (
              <>
                <p className="text-xs text-content-secondary">
                  최근 {PICKUP_REVIEW_DAYS}일 지출입니다. 픽업에 쓴 것만 연결하고, 일반 패키지는 그대로 두세요.
                </p>
                <ul aria-label="연결하지 않은 지출" className="divide-y divide-line">
                  {game.unlinked.map((item) => (
                    <UnlinkedExpenseRow key={item.expense.id} item={item} onLinked={onLinked} />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface PickupForecastTabProps {
  data: ExpensesData
}

/** R184: what was actually spent on each pickup, next to the same game's previous pickups. */
export function PickupForecastTab({ data }: PickupForecastTabProps) {
  const { user } = useAuth()
  const today = getKstToday()
  const { expenses, pickupSchedules, loadFailures, loadExpenses } = data
  const { pickups, failed, isLoading, reload } = usePickupWishlist(user?.id, today)
  const [prefill, setPrefill] = useState<ExpensePrefill | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const review = useMemo(
    () => buildPickupSpendReview({ today, wishlist: pickups ?? [], schedules: pickupSchedules, expenses }),
    [today, pickups, pickupSchedules, expenses],
  )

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
      {review.unknownPickupCount > 0 && (
        <p role="status" className="text-xs text-warning">
          픽업 정보를 확인하지 못한 지출 {review.unknownPickupCount}건은 아래 금액에 없습니다.
        </p>
      )}

      {review.games.length === 0
        ? !failed && (
            <EmptyState
              message="표시할 픽업 지출이 없습니다."
              hint="캘린더나 게임 일정에서 픽업의 별표를 누르거나, 지출을 저장할 때 픽업을 고르면 여기에 표시됩니다."
            />
          )
        : review.games.map((game) => (
            <GameCard
              key={game.gameId}
              game={game}
              onAddExpense={(pickup) => {
                setPrefill(buildPickupExpensePrefill(pickup, today))
                setIsModalOpen(true)
              }}
              onLinked={loadExpenses}
            />
          ))}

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
