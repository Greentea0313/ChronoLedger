"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScheduleTypeBadge, type ScheduleType } from "@/components/calendar/schedule-type-badge"
import type { NotificationPopupProps } from "./notification-payment-popup"

export const SCHEDULE_POPUP_KINDS = ["FAVORITE_START", "FAVORITE_END_D1"] as const
export type SchedulePopupKind = (typeof SCHEDULE_POPUP_KINDS)[number]

export interface SchedulePopupRow {
  id: string
  title: string
  schedule_type: ScheduleType
  is_rerun: boolean
  start_date: string
  end_date: string
  game_name: string
}

interface ScheduleQueryRow {
  id: string
  title: string
  schedule_type: ScheduleType
  is_rerun: boolean | null
  start_date: string
  end_date: string
  games: { name: string } | { name: string }[] | null
}

/** 게임 이름 오름차순, 같으면 일정 제목 오름차순(R145 B3). */
export function sortSchedulePopupRows<T extends { game_name: string; title: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.game_name.localeCompare(b.game_name, "ko") || a.title.localeCompare(b.title, "ko"))
}

function formatMonthDay(date: string): string {
  const [, month, day] = date.split("-").map(Number)
  return `${month}/${day}`
}

export function formatSchedulePeriod(startDate: string, endDate: string): string {
  return startDate === endDate ? formatMonthDay(startDate) : `${formatMonthDay(startDate)} ~ ${formatMonthDay(endDate)}`
}

export function formatSchedulePopupTitle(kind: SchedulePopupKind, scheduledFor: string): string {
  const [, month, day] = scheduledFor.split("-").map(Number)
  return `${month}월 ${day}일 ${kind === "FAVORITE_START" ? "시작하는" : "종료되는"} 관심 일정`
}

/** 관심 일정 알림(`FAVORITE_START`·`FAVORITE_END_D1`) 팝업(R145-B). 읽기 전용이며 열릴 때 1회만 조회함. */
export function NotificationSchedulePopup({
  userId,
  kind,
  scheduledFor,
  onNavigate,
  onClose,
  onCloseAutoFocus,
}: NotificationPopupProps & { kind: SchedulePopupKind }) {
  const [rows, setRows] = useState<SchedulePopupRow[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setRows(null)
    setFailed(false)
    void (async () => {
      try {
        const { data, error } = await supabase
          .from("game_schedules")
          .select("id, title, schedule_type, is_rerun, start_date, end_date, games(name), user_favorite_schedules!inner(user_id)")
          .eq("user_favorite_schedules.user_id", userId)
          .eq(kind === "FAVORITE_START" ? "start_date" : "end_date", scheduledFor)
        if (cancelled) return
        if (error) {
          setFailed(true)
          return
        }
        // R152: the end notice skips single schedules (start = end), so the popup lists the same set.
        const queried = (data ?? []) as unknown as ScheduleQueryRow[]
        const visible = kind === "FAVORITE_END_D1" ? queried.filter((row) => row.start_date < row.end_date) : queried
        const mapped = visible.map((row) => {
          const game = Array.isArray(row.games) ? row.games[0] : row.games
          return {
            id: row.id,
            title: row.title,
            schedule_type: row.schedule_type,
            is_rerun: row.is_rerun === true,
            start_date: row.start_date,
            end_date: row.end_date,
            game_name: game?.name ?? "",
          }
        })
        setRows(sortSchedulePopupRows(mapped))
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, kind, scheduledFor])

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-w-md">
        <DialogHeader>
          <DialogTitle>{formatSchedulePopupTitle(kind, scheduledFor)}</DialogTitle>
          <DialogDescription>알림 이후 바뀐 내용이 반영됨.</DialogDescription>
        </DialogHeader>
        {failed ? (
          <p role="alert" className="text-sm text-danger">
            일정을 불러오지 못함.
          </p>
        ) : rows === null ? (
          <p className="text-sm text-content-muted">불러오는 중...</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-content-muted">이 날짜에 해당하는 관심 일정이 없음.</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
            {rows.map((row) => (
              <li key={row.id} data-testid="schedule-popup-row" className="flex items-center gap-2 py-2 text-sm">
                <ScheduleTypeBadge type={row.schedule_type} isRerun={row.is_rerun} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col">
                  {row.game_name && <span className="truncate text-xs text-content-secondary">{row.game_name}</span>}
                  <span className="truncate text-content">{row.title}</span>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-content-secondary">
                  {formatSchedulePeriod(row.start_date, row.end_date)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter className="gap-2 sm:gap-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-md px-3 text-sm text-content-secondary hover:bg-surface-2"
          >
            닫기
          </button>
          <button
            type="button"
            onClick={onNavigate}
            className="min-h-[40px] rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            캘린더에서 보기
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
