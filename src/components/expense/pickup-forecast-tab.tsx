"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { Progress } from "@/components/ui/progress"
import { useAuth } from "@/lib/auth-context"
import { getKstToday } from "@/lib/dashboard-date"
import { buildPickupExpensePrefill, buildPickupForecast, type ForecastMonth, type ForecastPickup } from "@/lib/pickup-forecast"
import { cn } from "@/lib/utils"
import { ExpenseModal, type ExpensePrefill } from "@/components/expense/expense-modal"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import { usePickupWishlist } from "@/components/expense/use-pickup-wishlist"

const formatKrw = (amount: number) => `${amount.toLocaleString("ko-KR")}원`
const formatDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`

function formatMonth(yearMonth: string, currentYear: string): string {
  const month = `${Number(yearMonth.slice(5, 7))}월`
  return yearMonth.slice(0, 4) === currentYear ? month : `${yearMonth.slice(0, 4)}년 ${month}`
}

/** Without the wishlist the planned amount cannot be split, so it is shown as one line instead of a false 0 won. */
function MonthCard({ data, canSplitPlanned }: { data: ForecastMonth; canSplitPlanned: boolean }) {
  const hasBudget = data.budgetAmount > 0
  const rate = hasBudget ? Math.round((data.totalExpectedAmount / data.budgetAmount) * 100) : 0
  const isCaution = hasBudget && !data.isOverBudget && data.totalExpectedAmount >= data.budgetAmount * 0.8
  const title = `${data.month.year}년 ${data.month.month}월`
  const rows: Array<[string, number]> = [
    ["확정 지출", data.confirmedAmount],
    ["고정 구독 예정", data.plannedFixedAmount],
    ...(canSplitPlanned
      ? ([["관심 픽업 예정", data.pickupPlannedAmount], ["그 밖의 예정", data.otherPlannedAmount]] as Array<[string, number]>)
      : ([["일반 예정", data.plannedVariableAmount]] as Array<[string, number]>)),
  ]

  return (
    <section aria-label={`${title} 전망`} className="space-y-2.5 rounded-lg border border-line bg-surface-2 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-content">{title}</h3>
        {data.isOverBudget && (
          <span className="rounded-full bg-danger/15 px-2 py-0.5 text-xs font-semibold text-danger">예산 초과</span>
        )}
        {isCaution && (
          <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">예산 주의</span>
        )}
      </div>

      <div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-bold text-content">{formatKrw(data.totalExpectedAmount)}</span>
          {data.undecidedCount > 0 && (
            <span className="text-xs font-semibold text-warning">미정 {data.undecidedCount}건 제외</span>
          )}
        </p>
        <p className="text-xs text-content-secondary">
          {hasBudget ? `예산 ${formatKrw(data.budgetAmount)} 중 ${rate}%` : "예산 미설정"}
        </p>
      </div>

      {hasBudget && (
        <Progress
          value={Math.min(100, rate)}
          aria-label={`${title} 예산 사용 전망 ${rate}%`}
          className="bg-surface"
          indicatorClassName={data.isOverBudget ? "bg-danger" : isCaution ? "bg-warning" : undefined}
        />
      )}

      <dl className="space-y-1.5 text-xs">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="text-content-secondary">{label}</dt>
            <dd className="font-medium text-content">{formatKrw(amount)}</dd>
          </div>
        ))}
        {hasBudget && (
          <div className="flex items-center justify-between gap-2 border-t border-line pt-1.5">
            <dt className="text-content-secondary">{data.remainingBudget >= 0 ? "남는 예산" : "넘는 금액"}</dt>
            <dd className={cn("font-bold", data.isOverBudget ? "text-danger" : "text-primary")}>
              {formatKrw(Math.abs(data.remainingBudget))}
            </dd>
          </div>
        )}
      </dl>
    </section>
  )
}

function PickupRow({
  pickup,
  currentYear,
  onEnterAmount,
}: {
  pickup: ForecastPickup
  currentYear: string
  onEnterAmount: () => void
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-32">
        <p className="break-words text-sm font-semibold text-content">{pickup.title}</p>
        <p className="text-xs text-content-secondary">
          {pickup.game_name} · {formatDay(pickup.start_date)} ~ {formatDay(pickup.end_date)}
        </p>
      </div>
      <div className="text-right text-xs">
        {pickup.isUndecided && (
          <>
            <p className="text-sm font-semibold text-warning">미정</p>
            <p className="text-content-secondary">{formatMonth(pickup.end_date, currentYear)} 합계에서 제외</p>
          </>
        )}
        {pickup.plannedCount > 0 && (
          <>
            <p className="text-sm font-semibold text-content">예정 {formatKrw(pickup.plannedAmount)}</p>
            <p className="text-content-secondary">
              {pickup.plannedMonths.map((month) => formatMonth(month, currentYear)).join("·")} 예산
              {pickup.plannedCount > 1 && ` · ${pickup.plannedCount}건`}
            </p>
          </>
        )}
        {pickup.confirmedCount > 0 && <p className="text-content-secondary">결제 완료 {formatKrw(pickup.confirmedAmount)}</p>}
      </div>
      {pickup.isUndecided && (
        <Button variant="outline" onClick={onEnterAmount} aria-label={`${pickup.title} 예정액 입력`} className="h-10 w-full sm:w-auto">
          예정액 입력
        </Button>
      )}
    </li>
  )
}

interface PickupForecastTabProps {
  data: ExpensesData
}

/** R181: favourite pickups with their planned amounts and the monthly totals against the budget, on one screen. */
export function PickupForecastTab({ data }: PickupForecastTabProps) {
  const { user } = useAuth()
  const today = getKstToday()
  const { expenses, templates, defaultBudget, monthlyBudgetMap, loadFailures, loadExpenses } = data
  const { pickups, failed, isLoading, reload } = usePickupWishlist(user?.id, today)
  const [prefill, setPrefill] = useState<ExpensePrefill | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const forecast = useMemo(
    () =>
      buildPickupForecast({
        today,
        pickups: pickups ?? [],
        expenses,
        templates,
        defaultBudget,
        monthlyBudgets: monthlyBudgetMap,
      }),
    [today, pickups, expenses, templates, defaultBudget, monthlyBudgetMap],
  )

  // Without the expense list every pickup would look undecided; the page banner already offers the retry.
  if (loadFailures.expenses) return <EmptyState message="지출 내역을 불러오지 못해 전망을 계산하지 못했습니다." />
  if (isLoading && !pickups && !failed) return <p className="text-sm text-content-secondary">불러오는 중...</p>

  return (
    <div className="space-y-4">
      {failed && (
        <LoadErrorBanner
          message="관심 픽업을 불러오지 못했습니다. 금액을 정하지 않은 픽업이 있어도 아래 합계에 표시되지 않습니다."
          isRetrying={isLoading}
          onRetry={reload}
        />
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">월별 지출 전망</CardTitle>
          <p className="text-xs text-content-secondary">
            확정 지출과 예정 지출, 매월 정기 구독을 더한 금액입니다. 예정 지출은 종료일이 있는 달의 예산에 들어갑니다.
          </p>
          {forecast.pastOverdueCount > 0 && (
            <p className="text-xs text-warning">
              지난달까지 기한이 지난 예정 지출 {forecast.pastOverdueCount}건은 합계에 없습니다. 지출 내역에서 결제하거나 취소해 주세요.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {forecast.months.map((month) => (
              <MonthCard key={`${month.month.year}-${month.month.month}`} data={month} canSplitPlanned={!failed} />
            ))}
          </div>
        </CardContent>
      </Card>

      {!failed && (
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-base">관심 픽업</CardTitle>
            <p className="text-xs text-content-secondary">
              별표로 등록한 픽업 중 끝나지 않은 일정입니다. 지출에 픽업을 연결하면 금액이 표시됩니다.
            </p>
          </CardHeader>
          <CardContent>
            {forecast.pickups.length === 0 ? (
              <EmptyState
                className="mt-3"
                message="등록한 관심 픽업이 없습니다."
                hint="캘린더나 게임 일정에서 픽업의 별표를 누르면 여기에 표시됩니다."
              />
            ) : (
              <ul className="divide-y divide-line">
                {forecast.pickups.map((pickup) => (
                  <PickupRow
                    key={pickup.id}
                    pickup={pickup}
                    currentYear={today.slice(0, 4)}
                    onEnterAmount={() => {
                      setPrefill(buildPickupExpensePrefill(pickup, today))
                      setIsModalOpen(true)
                    }}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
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
