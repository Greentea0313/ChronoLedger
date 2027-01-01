"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { DefaultGamepadIcon } from "@/components/ui/game-icon"
import { formatAmountAxisTick, getGameTooltipLabel } from "@/lib/chart-format"
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { TOOLTIP_WRAPPER_STYLE } from "@/components/expense/expenses-page-shared"
import { renderMonthSelect } from "@/components/expense/month-select"
import type { ExpenseStats } from "@/components/expense/use-expense-stats"

interface GameSpendCardProps {
  stats: ExpenseStats
}

export function GameSpendCard({ stats }: GameSpendCardProps) {
  const {
    activeGameIndex,
    setActiveGameIndex,
    gameMonth,
    setGameMonth,
    gameMonthOptions,
    gameStatsData,
    gameBudgetSummary,
  } = stats

  return (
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
  )
}
