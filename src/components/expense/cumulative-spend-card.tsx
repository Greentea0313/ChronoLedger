"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { formatAmountAxisTick } from "@/lib/chart-format"
import { getPreviousMonthKey } from "@/lib/monthly-report"
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { TOOLTIP_WRAPPER_STYLE } from "@/components/expense/expenses-page-shared"
import { renderMonthSelect } from "@/components/expense/month-select"
import type { ExpenseStats } from "@/components/expense/use-expense-stats"

interface CumulativeSpendCardProps {
  stats: ExpenseStats
}

export function CumulativeSpendCard({ stats }: CumulativeSpendCardProps) {
  const { cumulativeMonth, setCumulativeMonth, cumulativeMonthOptions, cumulativeMonthKey, cumulativeData } = stats

  return (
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
                  stroke="rgb(var(--primary))"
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
  )
}
