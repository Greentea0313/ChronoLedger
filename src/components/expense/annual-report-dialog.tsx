"use client"

import { useMemo, useState } from "react"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { CustomSelect } from "@/components/ui/custom-select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { buildAnnualReport, getAnnualReportYears, type AnnualMonth } from "@/lib/annual-report"
import { formatAmountAxisTick, formatAmountPointLabel } from "@/lib/chart-format"
import { getKstToday } from "@/lib/dashboard-date"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

const LINE_COLOR = "rgb(var(--primary))"
const AXIS_TICK = { fill: "rgb(var(--text-secondary))", fontSize: 12 }
const AXIS_LINE = { stroke: "rgb(var(--border))", strokeWidth: 1 }

const formatKrw = (amount: number) => `${amount.toLocaleString("ko-KR")}원`
const formatDay = (date: string) => date.replace(/-/g, ".")
/** The end year is written only when it differs, so the period fits on one line on a phone. */
const formatPeriod = (start: string, end: string) =>
  `${formatDay(start)} ~ ${formatDay(start.slice(0, 4) === end.slice(0, 4) ? end.slice(5) : end)}`

interface MonthPointProps {
  cx?: number
  cy?: number
  payload?: AnnualMonth
  isPeak: boolean
}

/** Only the biggest month carries its amount: twelve labels would collide on a phone. */
function MonthPoint({ cx, cy, payload, isPeak }: MonthPointProps) {
  if (typeof cx !== "number" || typeof cy !== "number" || !payload || payload.amount === null) return null
  // The outermost months sit next to the plot edge, so their label grows inwards.
  const textAnchor = payload.month === 1 ? "start" : payload.month === 12 ? "end" : "middle"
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
      {isPeak && (
        <text x={cx} y={cy - 10} textAnchor={textAnchor} fontSize={12} fontWeight={600} fill="rgb(var(--text-primary))">
          {formatAmountPointLabel(payload.amount)}
        </text>
      )}
    </g>
  )
}

function MonthTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: AnnualMonth }> }) {
  const point = payload?.[0]?.payload
  if (!active || !point || point.amount === null) return null
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content">
      <div>{point.inProgress ? `${point.label} (진행 중)` : point.label}</div>
      <div className="text-sm font-semibold">{formatKrw(point.amount)}</div>
    </div>
  )
}

function AnnualTrendChart({ year, months }: { year: string; months: AnnualMonth[] }) {
  const peak = months.reduce((best, item) => ((item.amount ?? 0) > (best?.amount ?? 0) ? item : best), undefined as AnnualMonth | undefined)
  const summary = months
    .filter((item) => item.amount !== null)
    .map((item) => `${item.label}${item.inProgress ? "(진행 중)" : ""} ${formatKrw(item.amount ?? 0)}`)
    .join(", ")
  return (
    <div>
      <div role="img" aria-label={`${year}년 월별 게임 과금 선 그래프: ${summary}`} className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart accessibilityLayer={false} data={months} margin={{ top: 24, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
            <XAxis
              dataKey="label"
              interval="equidistantPreserveStart"
              padding={{ left: 8, right: 8 }}
              axisLine={AXIS_LINE}
              tickLine={{ stroke: "rgb(var(--border))" }}
              tick={AXIS_TICK}
            />
            <YAxis
              domain={[0, "auto"]}
              axisLine={AXIS_LINE}
              tickLine={{ stroke: "rgb(var(--border))" }}
              tick={AXIS_TICK}
              tickFormatter={formatAmountAxisTick}
            />
            <Tooltip wrapperStyle={{ zIndex: 20 }} cursor={{ stroke: "rgb(var(--border))" }} content={<MonthTooltip />} />
            <Line dataKey="closedAmount" stroke={LINE_COLOR} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
            <Line dataKey="openAmount" stroke={LINE_COLOR} strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />
            {/* Points, label and tooltip only; the two series above draw the line. */}
            <Line
              dataKey="amount"
              stroke="none"
              dot={(props) => (
                <MonthPoint key={props.index} cx={props.cx} cy={props.cy} payload={props.payload} isPeak={props.payload?.month === peak?.month} />
              )}
              activeDot={{ r: 6, fill: LINE_COLOR, stroke: "rgb(var(--text-primary))", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {months.some((item) => item.inProgress) && <p className="mt-1 text-right text-xs text-content-secondary">점선: 진행 중인 달</p>}
    </div>
  )
}

interface AmountRowProps {
  name: string
  detail?: string
  amount: number
  count: number
  total: number
  /** Ranked entries get a bar; leftover groups are plain rows. */
  ranked?: boolean
}

function AmountRow({ name, detail, amount, count, total, ranked = false }: AmountRowProps) {
  const percent = total > 0 ? Math.round((amount / total) * 100) : 0
  return (
    <li className="space-y-1">
      <div className="flex items-start justify-between gap-3 text-sm">
        <div className="min-w-0">
          <p className={ranked ? "break-words font-medium text-content" : "break-words text-content-secondary"}>{name}</p>
          {detail && <p className="text-xs text-content-secondary">{detail}</p>}
        </div>
        <p className="shrink-0 text-right">
          <span className="font-semibold text-content">{formatKrw(amount)}</span>
          <span className="block text-xs text-content-secondary">{`${percent === 0 && amount > 0 ? "1% 미만" : `${percent}%`} · ${count.toLocaleString()}건`}</span>
        </p>
      </div>
      {ranked && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      )}
    </li>
  )
}

interface AnnualReportDialogProps {
  data: ExpensesData
  onClose: () => void
}

/** R183 beta: mounted only while open, so every opening starts from the default year. */
export function AnnualReportDialog({ data, onClose }: AnnualReportDialogProps) {
  const { expenses, pickupSchedules, loadFailures, isRetrying, handleRetryLoad } = data
  const today = getKstToday()
  const { years, defaultYear } = useMemo(() => getAnnualReportYears(expenses, today), [expenses, today])
  const [pickedYear, setPickedYear] = useState<string | null>(null)
  // A refund made elsewhere can empty the picked year, so fall back instead of showing a year that is not in the list.
  const year = pickedYear && years.includes(pickedYear) ? pickedYear : defaultYear
  const report = useMemo(() => buildAnnualReport(expenses, pickupSchedules, year, today), [expenses, pickupSchedules, year, today])
  const { totalAmount, totalCount, games, pickups, cancelledPlans, overduePlannedCount } = report
  const hasFailed = Boolean(loadFailures.expenses)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>연간 결산</DialogTitle>
          <DialogDescription>결제한 게임 지출을 현재 기록 기준으로 계산합니다. 나만 볼 수 있습니다.</DialogDescription>
        </DialogHeader>

        {hasFailed && (
          <LoadErrorBanner
            message="지출 내역을 불러오지 못했습니다. 금액이 실제와 다를 수 있습니다."
            isRetrying={isRetrying}
            onRetry={() => void handleRetryLoad()}
          />
        )}

        {(!hasFailed || expenses.length > 0) && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div data-testid="annual-total">
                <p className="text-xs text-content-secondary">{`${year}년 게임 과금`}</p>
                <p className="text-2xl font-bold text-content">{formatKrw(totalAmount)}</p>
                <p className="text-xs text-content-secondary">{`결제 ${totalCount.toLocaleString()}건`}</p>
              </div>
              <CustomSelect
                id="annual-report-year"
                aria-label="결산 연도 선택"
                size="sm"
                className="w-28"
                value={year}
                onValueChange={setPickedYear}
                options={years.map((value) => ({ value, label: `${value}년` }))}
              />
            </div>

            {overduePlannedCount > 0 && (
              <p className="text-xs font-medium text-warning">
                {`정리하지 않은 예정 ${overduePlannedCount.toLocaleString()}건은 합계에 없습니다. 지출 내역에서 결제하거나 취소해 주세요.`}
              </p>
            )}

            {totalCount === 0 ? (
              <EmptyState message={`${year}년에 결제한 게임 지출이 없습니다.`} hint="게임 카테고리의 결제 완료 지출만 셉니다." />
            ) : (
              <>
                <section aria-label="월별 게임 과금" className="space-y-2">
                  <h3 className="text-sm font-semibold text-content">월별 게임 과금</h3>
                  <AnnualTrendChart year={year} months={report.months} />
                </section>

                <div className="grid gap-6 md:grid-cols-2">
                  <section aria-label="게임 상위" className="min-w-0 space-y-3">
                    <h3 className="text-sm font-semibold text-content">많이 쓴 게임</h3>
                    <ul className="space-y-3">
                      {games.top.map((game) => (
                        <AmountRow key={game.key} ranked name={game.name} amount={game.amount} count={game.count} total={totalAmount} />
                      ))}
                      {games.others.entries > 0 && (
                        <AmountRow name={`그 밖의 게임 ${games.others.entries}개`} {...games.others} total={totalAmount} />
                      )}
                      {games.unlinked.count > 0 && <AmountRow name="게임 미연결" {...games.unlinked} total={totalAmount} />}
                    </ul>
                  </section>

                  <section aria-label="픽업 상위" className="min-w-0 space-y-3">
                    <h3 className="text-sm font-semibold text-content">많이 쓴 픽업</h3>
                    <ul className="space-y-3">
                      {pickups.top.map((pickup) => (
                        <AmountRow
                          key={pickup.key}
                          ranked
                          name={pickup.name}
                          detail={`${pickup.gameName} · ${formatPeriod(pickup.startDate, pickup.endDate)}`}
                          amount={pickup.amount}
                          count={pickup.count}
                          total={totalAmount}
                        />
                      ))}
                      {pickups.others.entries > 0 && (
                        <AmountRow name={`그 밖의 픽업 ${pickups.others.entries}개`} {...pickups.others} total={totalAmount} />
                      )}
                      {pickups.unresolved.count > 0 && (
                        <AmountRow name="픽업 정보 확인 불가" {...pickups.unresolved} total={totalAmount} />
                      )}
                      <AmountRow
                        name="픽업 미지정"
                        detail={pickups.unassigned.count > 0 ? "지출 상세에서 픽업을 연결할 수 있습니다." : undefined}
                        {...pickups.unassigned}
                        total={totalAmount}
                      />
                    </ul>
                  </section>
                </div>
              </>
            )}

            <section aria-label="취소한 예정" className="space-y-1 rounded-lg border border-line bg-surface-2 p-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-content">취소한 예정</h3>
                <p className="text-sm font-semibold text-content">
                  {`${formatKrw(cancelledPlans.amount)} `}
                  <span className="text-xs font-normal text-content-secondary">{`${cancelledPlans.count.toLocaleString()}건`}</span>
                </p>
              </div>
              <p className="text-xs text-content-secondary">
                결제하기 전에 취소한 게임 예정 지출입니다. 취소한 뒤 다시 등록한 지출도 들어 있을 수 있고, 환불은 세지 않습니다.
              </p>
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
