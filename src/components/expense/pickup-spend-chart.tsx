"use client"

import { useState, type CSSProperties } from "react"
import { getPickupAvatars, PickupAvatars } from "@/components/calendar/pickup-avatars"
import { DefaultAvatar } from "@/components/character/default-avatar"
import { Button } from "@/components/ui/button"
import type { buildPickupSpendChart, PickupChartBar, PickupChartView } from "@/lib/pickup-forecast"
import { cn } from "@/lib/utils"
import type { PickupCharacterMap } from "@/components/expense/use-pickup-characters"

const TOP_COUNT = 5

const formatKrw = (amount: number) => `${amount.toLocaleString("ko-KR")}원`
const formatDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
/** Keeps one to three faces (and the `+n` counter) inside the same column width. */
const avatarSize = (count: number) => [40, 40, 30, 22][count] ?? 18

interface ChartBarProps {
  bar: PickupChartBar
  max: number
  view: PickupChartView
  characters: PickupCharacterMap
}

/**
 * One list item for both layouts, so a screen reader meets it once: a row with a horizontal bar below 900px and a column
 * with a vertical bar above it. `--ratio` is the bar's share of the largest amount.
 */
function ChartBar({ bar, max, view, characters }: ChartBarProps) {
  const avatars = getPickupAvatars({ schedule_type: "PICKUP", pickup_character_ids: bar.characterIds }, characters)
  const names = avatars.map((avatar) => avatar.name)
  const label = names.length === 0 ? bar.title : names.slice(0, 2).join(" · ")
  const details = [
    view !== "amount" && `${formatDay(bar.startDate)} 시작`,
    `${bar.count}건`,
    view === "amount" && bar.pickupCount > 1 && `픽업 ${bar.pickupCount}회`,
  ].filter((detail): detail is string => Boolean(detail))

  return (
    <li
      style={{ "--ratio": max > 0 ? bar.amount / max : 0 } as CSSProperties}
      className={cn(
        "grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1",
        "md:min-w-[80px] md:max-w-[170px] md:flex-1 md:grid-cols-[minmax(0,1fr)] md:grid-rows-[14rem_2.75rem_auto] md:content-start md:justify-items-center md:gap-x-0 md:gap-y-2",
        // By date the newest item comes first in the DOM but sits on the right; the margin keeps a short chart on the left.
        view !== "amount" && "md:first:mr-auto",
      )}
    >
      <span aria-hidden="true" className="row-span-2 flex justify-center md:col-start-1 md:row-span-1 md:row-start-2">
        {avatars.length > 0 ? (
          <PickupAvatars avatars={avatars} size={avatarSize(avatars.length)} loading="lazy" />
        ) : (
          <span className="h-10 w-10 overflow-hidden rounded-full border border-line">
            <DefaultAvatar />
          </span>
        )}
      </span>
      <div className="min-w-0 text-sm md:col-start-1 md:row-start-3 md:w-full md:px-1 md:text-center">
        {/* With a 외 N명 count only two names are written, so nothing has to be cut off. */}
        <p
          title={names.length > 0 ? names.join(", ") : bar.title}
          className={cn("break-keep text-content [overflow-wrap:anywhere]", names.length <= 2 && "line-clamp-2")}
        >
          {label}
          {names.length > 2 && <span className="md:block"> 외 {names.length - 2}명</span>}
        </p>
        <p className="text-xs text-content-secondary">
          {details.map((detail, index) => (
            <span key={detail} className="md:block">
              {index > 0 && <span className="md:hidden"> · </span>}
              {detail}
            </span>
          ))}
        </p>
      </div>
      <p className="whitespace-nowrap text-right text-sm font-semibold text-content md:z-10 md:col-start-1 md:row-start-1 md:mb-[calc(12rem*var(--ratio)+0.375rem)] md:self-end md:text-center md:text-xs">
        {formatKrw(bar.amount)}
      </p>
      <span
        aria-hidden="true"
        className="col-span-2 h-3 rounded-r bg-surface-2 md:col-span-1 md:col-start-1 md:row-start-1 md:flex md:h-full md:w-full md:items-end md:justify-center md:rounded-none md:border-b md:border-input md:bg-transparent"
      >
        <span className="block h-full w-[calc(100%*var(--ratio))] rounded-r bg-primary md:h-[calc(12rem*var(--ratio))] md:w-10 md:rounded-b-none md:rounded-t" />
      </span>
    </li>
  )
}

interface PickupSpendChartProps {
  chart: ReturnType<typeof buildPickupSpendChart>
  view: PickupChartView
  characters: PickupCharacterMap
}

export function PickupSpendChart({ chart, view, characters }: PickupSpendChartProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const { bars } = chart
  const rest = view === "amount" ? bars.slice(TOP_COUNT) : []
  const visible = rest.length > 0 && !isExpanded ? bars.slice(0, TOP_COUNT) : bars
  const max = Math.max(...bars.map((bar) => bar.amount))

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-content-secondary">캐릭터별 지출 합계</p>
          <p className="text-xl font-semibold text-content">{formatKrw(chart.total)}</p>
        </div>
        <p className="text-right text-xs text-content-secondary">
          {chart.from.replace(/-/g, ".")}부터
          <br />
          {chart.count}건
        </p>
      </div>
      {/* By date the row is reversed: time runs left to right and an overflowing chart opens at its newest end. */}
      <ol
        aria-label="캐릭터별 지출"
        className={cn("space-y-4 md:flex md:space-y-0 md:overflow-x-auto md:pb-2", view !== "amount" && "md:flex-row-reverse")}
      >
        {visible.map((bar) => (
          <ChartBar key={bar.key} bar={bar} max={max} view={view} characters={characters} />
        ))}
      </ol>
      {rest.length > 0 && (
        <div className="flex justify-center">
          <Button variant="outline" aria-expanded={isExpanded} onClick={() => setIsExpanded((open) => !open)} className="h-10">
            {isExpanded
              ? "접기"
              : `더보기 · 나머지 ${rest.length}명 ${formatKrw(rest.reduce((sum, bar) => sum + bar.amount, 0))}`}
          </Button>
        </div>
      )}
    </div>
  )
}
