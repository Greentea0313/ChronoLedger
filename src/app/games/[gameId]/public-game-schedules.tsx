"use client"

import { useEffect, useState } from "react"
import { ChevronDown } from "lucide-react"
import { getPickupAvatars, PickupAvatars } from "@/components/calendar/pickup-avatars"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import {
  groupSchedulesByScope,
  PUBLIC_CHARACTER_COLUMNS,
  PUBLIC_SCHEDULE_COLUMNS,
  toPublicCharacters,
  type PublicCharacterRow,
  type PublicCharacters,
  type PublicSchedule,
} from "@/lib/public-catalog"
import { getEndBadge, getStartBadge } from "@/lib/public-schedule-badge"
import { formatSchedulePeriod } from "@/lib/schedule-time"
import { supabase } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

interface PublicGameSchedulesProps {
  gameId: string
  gameName: string
  initialSchedules: PublicSchedule[]
  initialCharacters: PublicCharacters
  /** Build time (ISO); replaced by the visitor's clock after mount. */
  initialNow: string
}

function ScheduleItem({
  schedule,
  characters,
  badge,
}: {
  schedule: PublicSchedule
  characters: PublicCharacters
  badge?: { text: string; className: string }
}) {
  const avatars = getPickupAvatars(schedule, characters)
  const isNamedInTitle = avatars.every((avatar) => schedule.title.includes(avatar.name))
  return (
    <li
      className={cn(
        "flex gap-3 rounded-lg border border-line bg-surface p-4",
        // Several portraits would squeeze a long title on a phone, so they move above it there.
        avatars.length > 1 ? "flex-col sm:flex-row sm:items-center" : "items-center",
      )}
    >
      <PickupAvatars avatars={avatars} size={36} loading="lazy" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <ScheduleTypeBadge type={schedule.schedule_type} isRerun={schedule.is_rerun} />
            <h3 className="min-w-0 break-words text-base font-semibold text-content">{schedule.title}</h3>
          </div>
          {badge && (
            <span className={cn("shrink-0 whitespace-nowrap text-xs font-semibold leading-6", badge.className)}>{badge.text}</span>
          )}
        </div>
        <p className="mt-1 text-sm text-content-secondary">{formatSchedulePeriod(schedule)}</p>
        {!isNamedInTitle && (
          <p className="mt-1 text-sm text-content">픽업: {avatars.map((avatar) => avatar.name).join(", ")}</p>
        )}
      </div>
    </li>
  )
}

export function PublicGameSchedules({
  gameId,
  gameName,
  initialSchedules,
  initialCharacters,
  initialNow,
}: PublicGameSchedulesProps) {
  const [schedules, setSchedules] = useState(initialSchedules)
  const [characters, setCharacters] = useState(initialCharacters)
  // R185-05: null until mounted, so day counts never end up in the exported HTML.
  const [visitedAt, setVisitedAt] = useState<Date | null>(null)
  const [isMissing, setIsMissing] = useState(false)

  // P5: 빌드 데이터로 먼저 그리고, 온라인이면 같은 게임의 최신 공식 일정으로 교체한다. 실패하면 빌드 데이터를 유지한다.
  useEffect(() => {
    setVisitedAt(new Date())
    if (navigator.onLine === false) return
    let cancelled = false
    const refresh = async () => {
      try {
        const { data: game, error: gameError } = await supabase
          .from("games")
          .select("id")
          .eq("id", gameId)
          .eq("status", "APPROVED")
          .maybeSingle()
        if (gameError) return
        if (!game) {
          if (!cancelled) setIsMissing(true)
          return
        }
        const { data, error } = await supabase
          .from("game_schedules")
          .select(PUBLIC_SCHEDULE_COLUMNS)
          .eq("game_id", gameId)
          .eq("is_official", true)
        if (error || !data) return
        const latest = data as unknown as PublicSchedule[]
        const ids = Array.from(new Set(latest.flatMap((schedule) => schedule.pickup_character_ids ?? [])))
        let latestCharacters: PublicCharacters = {}
        if (ids.length > 0) {
          const { data: rows, error: characterError } = await supabase
            .from("game_characters")
            .select(PUBLIC_CHARACTER_COLUMNS)
            .in("id", ids)
          if (characterError || !rows) return
          latestCharacters = toPublicCharacters(rows as unknown as PublicCharacterRow[])
        }
        if (cancelled) return
        setSchedules(latest)
        setCharacters(latestCharacters)
      } catch {
        // 조회에 실패하면 빌드 데이터를 그대로 둔다.
      }
    }
    void refresh()
    return () => {
      cancelled = true
    }
  }, [gameId])

  if (isMissing) {
    return (
      <p role="status" className="text-content-secondary">
        게임을 찾을 수 없습니다.
      </p>
    )
  }

  const { ongoing, upcoming, recentlyEnded } = groupSchedulesByScope(schedules, visitedAt ?? new Date(initialNow))
  const sections = [
    { key: "ongoing", title: "진행 중", items: ongoing, getBadge: getEndBadge, badgeClass: "text-warning" },
    { key: "upcoming", title: "예정", items: upcoming, getBadge: getStartBadge, badgeClass: "text-content-secondary" },
  ]

  return (
    <div className="space-y-8">
      {ongoing.length + upcoming.length + recentlyEnded.length === 0 && (
        <p className="text-content-secondary">{gameName}의 공개 일정이 아직 없습니다.</p>
      )}
      {sections
        .filter((section) => section.items.length > 0)
        .map((section) => (
          <section key={section.key} aria-labelledby={`schedules-${section.key}`}>
            <h2 id={`schedules-${section.key}`} className="mb-3 text-lg font-bold text-primary">
              {section.title}
            </h2>
            <ul className="space-y-3">
              {section.items.map((schedule) => (
                <ScheduleItem
                  key={schedule.id}
                  schedule={schedule}
                  characters={characters}
                  badge={visitedAt ? { text: section.getBadge(schedule, visitedAt), className: section.badgeClass } : undefined}
                />
              ))}
            </ul>
          </section>
        ))}
      {recentlyEnded.length > 0 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-content-secondary transition-colors hover:bg-surface-2 hover:text-content">
            {`최근 종료 ${recentlyEnded.length}건`}
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="mt-3 space-y-3">
            {recentlyEnded.map((schedule) => (
              <ScheduleItem key={schedule.id} schedule={schedule} characters={characters} />
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
