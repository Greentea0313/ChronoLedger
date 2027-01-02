"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { GameIcon } from "@/components/ui/game-icon"
import { getKstToday } from "@/lib/dashboard-date"
import {
  PUBLIC_CHARACTER_COLUMNS,
  PUBLIC_SCHEDULE_COLUMNS,
  summarizePickups,
  toPublicCharacters,
  type PublicCharacterRow,
  type PublicCharacters,
  type PublicGame,
  type PublicSchedule,
} from "@/lib/public-catalog"
import { getEndBadge } from "@/lib/public-schedule-badge"
import { supabase } from "@/lib/supabase/client"

const MAX_NAMES = 2

function joinNames(names: string[]): string {
  const extra = names.length - MAX_NAMES
  return names.slice(0, MAX_NAMES).join(", ") + (extra > 0 ? ` 외\u00a0${extra}` : "")
}

interface PublicGameListProps {
  games: PublicGame[]
  initialSchedules: PublicSchedule[]
  initialCharacters: PublicCharacters
  /** Build time (ISO); replaced by the visitor's clock after mount. */
  initialNow: string
}

/** R185-09: draws the build data first, then swaps in the latest official schedules. A failed read keeps the build data. */
export function PublicGameList({ games, initialSchedules, initialCharacters, initialNow }: PublicGameListProps) {
  const [schedules, setSchedules] = useState(initialSchedules)
  const [characters, setCharacters] = useState(initialCharacters)
  const [visitedAt, setVisitedAt] = useState<Date | null>(null)

  useEffect(() => {
    setVisitedAt(new Date())
    if (navigator.onLine === false) return
    let cancelled = false
    const refresh = async () => {
      try {
        const { data, error } = await supabase
          .from("game_schedules")
          .select(PUBLIC_SCHEDULE_COLUMNS)
          .eq("is_official", true)
          .gte("end_date", getKstToday())
        if (error || !data) return
        const latest = data as unknown as PublicSchedule[]
        const missingIds = Array.from(
          new Set(latest.flatMap((schedule) => schedule.pickup_character_ids ?? []).filter((id) => !initialCharacters[id])),
        )
        let added: PublicCharacters = {}
        if (missingIds.length > 0) {
          const result = await supabase.from("game_characters").select(PUBLIC_CHARACTER_COLUMNS).in("id", missingIds)
          if (result.error || !result.data) return
          added = toPublicCharacters(result.data as unknown as PublicCharacterRow[])
        }
        if (cancelled) return
        setSchedules(latest)
        setCharacters({ ...initialCharacters, ...added })
      } catch {
        // Keep the build data.
      }
    }
    void refresh()
    return () => {
      cancelled = true
    }
  }, [initialCharacters])

  const items = useMemo(() => {
    const now = visitedAt ?? new Date(initialNow)
    return games.map((game) => ({
      game,
      summary: summarizePickups(schedules.filter((schedule) => schedule.game_id === game.id), characters, now),
    }))
  }, [games, schedules, characters, visitedAt, initialNow])

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map(({ game, summary }) => (
        <li key={game.id}>
          <Link
            href={`/games/${game.id}`}
            className="flex h-full items-center gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:bg-surface-2"
          >
            <span className="block h-11 w-11 shrink-0 overflow-hidden rounded-md border border-line">
              <GameIcon src={game.default_icon_url} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-content">{game.name}</span>
              {summary.currentNames.length > 0 && (
                <span className="mt-0.5 block text-sm text-content-secondary">픽업 중: {joinNames(summary.currentNames)}</span>
              )}
              {summary.nextNames.length > 0 && (
                <span className="mt-0.5 block text-sm text-content-secondary">다음 픽업: {joinNames(summary.nextNames)}</span>
              )}
              {summary.currentNames.length === 0 && summary.nextNames.length === 0 && (
                <span className="mt-0.5 block text-sm text-content-secondary">
                  {`진행 중 ${summary.ongoingCount}건 · 예정 ${summary.upcomingCount}건`}
                </span>
              )}
            </span>
            {visitedAt && summary.endingFirst && (
              <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-warning">
                {getEndBadge(summary.endingFirst, visitedAt)}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}
