"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { getKstToday } from "@/lib/dashboard-date"
import {
  groupSchedulesByScope,
  PUBLIC_SCHEDULE_COLUMNS,
  type PublicSchedule,
} from "@/lib/public-catalog"
import { supabase } from "@/lib/supabase/client"

const TYPE_LABELS: Record<PublicSchedule["schedule_type"], string> = {
  VERSION: "버전",
  PICKUP: "픽업",
  CONTENTS: "콘텐츠",
  BROADCAST: "방송",
  OTHER: "기타",
}

interface PublicGameSchedulesProps {
  gameId: string
  gameName: string
  initialSchedules: PublicSchedule[]
  initialCharacterNames: Record<string, string>
  initialToday: string
}

function formatTime(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
}

function formatPeriod(schedule: PublicSchedule): string {
  const start = [schedule.start_date, formatTime(schedule.start_at)].filter(Boolean).join(" ")
  const end = [schedule.end_date, formatTime(schedule.end_at)].filter(Boolean).join(" ")
  return start === end ? start : `${start} ~ ${end}`
}

function ScheduleItem({ schedule, characterNames }: { schedule: PublicSchedule; characterNames: Record<string, string> }) {
  const pickups = (schedule.pickup_character_ids ?? []).map((id) => characterNames[id]).filter(Boolean)
  return (
    <li className="rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-surface-2 px-2 py-0.5 text-xs text-content-secondary">{TYPE_LABELS[schedule.schedule_type]}</span>
        {schedule.is_rerun && <span className="rounded bg-surface-2 px-2 py-0.5 text-xs text-content-secondary">재복각</span>}
        {(schedule.start_at_estimated || schedule.end_at_estimated) && (
          <span className="rounded bg-surface-2 px-2 py-0.5 text-xs text-content-secondary">예상</span>
        )}
        <h3 className="text-base font-semibold text-content">{schedule.title}</h3>
      </div>
      <p className="mt-1 text-sm text-content-secondary">{formatPeriod(schedule)}</p>
      {pickups.length > 0 && <p className="mt-1 text-sm text-content">픽업: {pickups.join(", ")}</p>}
    </li>
  )
}

export function PublicGameSchedules({
  gameId,
  gameName,
  initialSchedules,
  initialCharacterNames,
  initialToday,
}: PublicGameSchedulesProps) {
  const [schedules, setSchedules] = useState(initialSchedules)
  const [characterNames, setCharacterNames] = useState(initialCharacterNames)
  const [today, setToday] = useState(initialToday)
  const [isMissing, setIsMissing] = useState(false)

  // P5: 빌드 데이터로 먼저 그리고, 온라인이면 같은 게임의 최신 공식 일정으로 교체한다. 실패하면 빌드 데이터를 유지한다.
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return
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
        const names: Record<string, string> = {}
        if (ids.length > 0) {
          const { data: characters, error: characterError } = await supabase
            .from("game_characters")
            .select("id, name")
            .in("id", ids)
          if (characterError || !characters) return
          characters.forEach((character) => {
            names[character.id] = character.name
          })
        }
        if (cancelled) return
        setSchedules(latest)
        setCharacterNames(names)
        setToday(getKstToday())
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

  const groups = groupSchedulesByScope(schedules, today)
  const sections: { key: string; title: string; items: PublicSchedule[] }[] = [
    { key: "ongoing", title: "진행 중", items: groups.ongoing },
    { key: "upcoming", title: "예정", items: groups.upcoming },
    { key: "recent", title: "최근 종료", items: groups.recentlyEnded },
  ]

  return (
    <div className="space-y-8">
      {sections.every((section) => section.items.length === 0) && (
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
                <ScheduleItem key={schedule.id} schedule={schedule} characterNames={characterNames} />
              ))}
            </ul>
          </section>
        ))}
      <p className="text-sm text-content-secondary">
        <Link href="/auth" className="text-info underline-offset-4 hover:underline">
          가챠노트에서 과금·일정 관리하기
        </Link>
      </p>
    </div>
  )
}
