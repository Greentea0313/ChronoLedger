import { getDdayLabel } from "@/lib/calendar-utils"
import { getKstToday } from "@/lib/dashboard-date"
import { getScheduleEndLabel, type ScheduleTimeFields } from "@/lib/schedule-time"

/** R185-05: `종료 D-n`, or `오늘 HH:mm 종료` on the last day of a schedule with an end time. */
export function getEndBadge(schedule: ScheduleTimeFields, now: Date): string {
  const label = getScheduleEndLabel(schedule, { now })
  return label.startsWith("D") ? `종료 ${label}` : label
}

/** R185-05: `시작 D-n`, or `오늘 시작` on the first day. */
export function getStartBadge(schedule: ScheduleTimeFields, now: Date): string {
  const today = getKstToday(now)
  return schedule.start_date === today ? "오늘 시작" : `시작 ${getDdayLabel(today, schedule.start_date)}`
}
