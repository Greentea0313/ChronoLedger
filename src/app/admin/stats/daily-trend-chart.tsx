"use client"

import { useMemo } from "react"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { type AdminDailyCountPoint, buildWeeklyChartTicks } from "@/lib/admin-user-stats"

/** 선이 숫자를 가로질러도 읽히도록 글자 둘레를 카드 배경색으로 둘러 줌. */
const HALO = { stroke: "rgb(var(--surface))", strokeWidth: 4, strokeLinejoin: "round", paintOrder: "stroke" } as const

interface DotProps {
  cx?: number
  cy?: number
  index?: number
}

/** 최근 30일 일별 인원 선 그래프. `count`가 null인 날은 기록이 없는 날이라 선을 잇지 않음. */
export function DailyTrendChart({
  data,
  label,
  seriesName,
}: {
  data: AdminDailyCountPoint[]
  label: string
  seriesName: string
}) {
  const chartData = useMemo(
    () => data.map((point) => ({ ...point, shortDate: point.date.length >= 10 ? point.date.slice(5) : point.date })),
    [data],
  )
  const weeklyTicks = useMemo(() => buildWeeklyChartTicks(chartData.map((point) => point.shortDate)), [chartData])

  // 숫자는 가장 많은 날(같으면 최근 날)과 오늘에만 붙이고 나머지는 툴팁으로 확인함.
  const lastIndex = data.length - 1
  const peakIndex = data.reduce(
    (best, point, index) => ((point.count ?? 0) > 0 && (point.count ?? 0) >= (data[best]?.count ?? 0) ? index : best),
    -1,
  )

  // 가장 많은 날이 오늘과 붙어 있으면 좁은 화면에서 두 숫자가 겹쳐, 그 숫자만 점 왼쪽으로 밀어 줌.
  const isPeakNearLast = peakIndex < lastIndex && lastIndex - peakIndex <= 2

  const renderDot = ({ cx, cy, index }: DotProps) => {
    const count = index === undefined ? null : data[index]?.count
    if (cx === undefined || cy === undefined || index === undefined || count === null || count === undefined) {
      return <g key={`dot-${index}`} />
    }
    const isLabelled = index === lastIndex || index === peakIndex
    const isShiftedPeak = index === peakIndex && isPeakNearLast
    return (
      <g key={`dot-${index}`}>
        <circle
          cx={cx}
          cy={cy}
          r={isLabelled ? 4 : 2}
          fill="rgb(var(--primary))"
          stroke="rgb(var(--surface))"
          strokeWidth={isLabelled ? 2 : 0}
        />
        {isLabelled && (
          <text
            {...HALO}
            x={isShiftedPeak ? cx - 8 : cx}
            y={isShiftedPeak ? cy - 4 : cy - 10}
            textAnchor={isShiftedPeak ? "end" : "middle"}
            fontSize={11}
            fontWeight={600}
            fill="rgb(var(--text-primary))"
          >
            {count}
          </text>
        )}
      </g>
    )
  }

  return (
    <div className="h-[240px] w-full" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart accessibilityLayer={false} data={chartData} margin={{ top: 24, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
          <XAxis
            dataKey="shortDate"
            ticks={weeklyTicks}
            interval={0}
            padding={{ left: 8, right: 8 }}
            axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
            tickLine={{ stroke: "rgb(var(--border))" }}
            tick={{ fill: "rgb(var(--text-secondary))", fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, (dataMax: number) => (dataMax > 0 ? dataMax + 1 : 1)]}
            axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
            tickLine={{ stroke: "rgb(var(--border))" }}
            tick={{ fill: "rgb(var(--text-secondary))", fontSize: 11 }}
          />
          <Tooltip
            cursor={{ stroke: "rgb(var(--border))" }}
            contentStyle={{
              backgroundColor: "rgb(var(--surface))",
              borderColor: "rgb(var(--border))",
              borderRadius: "0.5rem",
              color: "rgb(var(--text-primary))",
              fontSize: "12px",
            }}
            itemStyle={{ color: "rgb(var(--text-primary))" }}
            formatter={(value) => [`${Number(value ?? 0)}명`, seriesName]}
            labelFormatter={(tickLabel, payload) => {
              const first = payload?.[0]?.payload as { date?: string } | undefined
              return first?.date || String(tickLabel)
            }}
          />
          <Line
            dataKey="count"
            stroke="rgb(var(--primary))"
            strokeWidth={2}
            connectNulls={false}
            dot={renderDot}
            activeDot={{ r: 5, fill: "rgb(var(--primary))", stroke: "rgb(var(--text-primary))", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
