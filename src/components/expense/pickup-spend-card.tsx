"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { CustomSelect } from "@/components/ui/custom-select"
import { GAME_CHART_PALETTE } from "@/components/expense/expenses-page-shared"
import { renderMonthSelect } from "@/components/expense/month-select"
import type { ExpenseStats } from "@/components/expense/use-expense-stats"

interface PickupSpendCardProps {
  stats: ExpenseStats
}

export function PickupSpendCard({ stats }: PickupSpendCardProps) {
  const { setPickupGameId, pickupMonth, setPickupMonth, gameMonthOptions, pickupAnalysis } = stats

  return (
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
  )
}
