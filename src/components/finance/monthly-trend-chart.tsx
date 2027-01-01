"use client"

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatAmountAxisTick, formatAmountPointLabel, formatMonthChange } from "@/lib/chart-format"
import type { MonthlyTrendPoint } from "@/lib/monthly-report"

const LINE_COLOR = "rgb(var(--primary))"
/** 선이 라벨을 가로질러도 읽히도록 글자 둘레를 카드 배경색으로 둘러 줌. */
const HALO = { stroke: "rgb(var(--surface))", strokeWidth: 4, strokeLinejoin: "round", paintOrder: "stroke" } as const

/** 소비가 늘면 danger, 줄면 success. 진행 중인 달은 아직 합계가 확정되지 않아 중립색으로 둠. */
function changeColor(point: MonthlyTrendPoint): string {
  if (point.inProgress || !point.change) return "rgb(var(--text-secondary))"
  return point.change > 0 ? "rgb(var(--danger))" : "rgb(var(--success))"
}

interface PointProps {
  cx?: number
  cy?: number
  index?: number
  payload?: MonthlyTrendPoint
}

function TrendPoint({ cx, cy, payload }: PointProps) {
  if (cx === undefined || cy === undefined || !payload) return null
  const change = formatMonthChange(payload.change, payload.changePercent)
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill={payload.inProgress ? "rgb(var(--surface))" : LINE_COLOR}
        stroke={payload.inProgress ? LINE_COLOR : "rgb(var(--surface))"}
        strokeWidth={2}
      />
      <text {...HALO} x={cx} y={cy - (change ? 24 : 10)} textAnchor="middle" fontSize={12} fontWeight={600} fill="rgb(var(--text-primary))">
        {formatAmountPointLabel(payload.amount)}
      </text>
      {change && (
        <text {...HALO} x={cx} y={cy - 10} textAnchor="middle" fontSize={11} fill={changeColor(payload)}>
          {change}
        </text>
      )}
    </g>
  )
}

function TrendTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: MonthlyTrendPoint }> }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  const change = formatMonthChange(point.change, point.changePercent)
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content">
      <div>{point.inProgress ? `${point.label} (진행 중)` : point.label}</div>
      <div className="text-sm font-semibold">{point.amount.toLocaleString()} 원</div>
      {change && <div style={{ color: changeColor(point) }}>전월 대비 {change}</div>}
    </div>
  )
}

export function MonthlyTrendChart({ data }: { data: MonthlyTrendPoint[] }) {
  const hasInProgress = data.some((point) => point.inProgress)
  const summary = data
    .map((point) => {
      const change = formatMonthChange(point.change, point.changePercent)
      return `${point.label}${point.inProgress ? "(진행 중)" : ""} ${point.amount.toLocaleString()}원${change ? ` ${change}` : ""}`
    })
    .join(", ")

  return (
    <div role="img" aria-label={`월별 소비 추이 선 그래프: ${summary}`} className="w-full">
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart accessibilityLayer={false} data={data} margin={{ top: 36, right: 16, left: -10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
            <XAxis
              dataKey="label"
              padding={{ left: 24, right: 24 }}
              axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
              tickLine={{ stroke: "rgb(var(--border))" }}
              tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
            />
            <YAxis
              domain={[0, "auto"]}
              axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
              tickLine={{ stroke: "rgb(var(--border))" }}
              tick={{ fill: "rgb(var(--text-secondary))", fontSize: 12 }}
              tickFormatter={formatAmountAxisTick}
            />
            <Tooltip
              wrapperStyle={{ zIndex: 20 }}
              cursor={{ stroke: "rgb(var(--border))" }}
              content={<TrendTooltip />}
            />
            <Line dataKey="closedAmount" stroke={LINE_COLOR} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
            <Line dataKey="openAmount" stroke={LINE_COLOR} strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />
            {/* 점·라벨·툴팁 전용 (선은 위 두 계열이 그림) */}
            <Line
              dataKey="amount"
              stroke="none"
              dot={(props) => <TrendPoint key={props.index} cx={props.cx} cy={props.cy} payload={props.payload} />}
              activeDot={{ r: 6, fill: LINE_COLOR, stroke: "rgb(var(--text-primary))", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {hasInProgress && <p className="mt-1 text-right text-xs text-content-secondary">점선: 진행 중인 달</p>}
    </div>
  )
}
