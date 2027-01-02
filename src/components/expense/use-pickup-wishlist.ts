"use client"

import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import type { WishlistPickup } from "@/lib/pickup-forecast"

interface PickupQueryRow {
  id: string
  game_id: string
  title: string
  start_date: string
  end_date: string
  games?: { name?: string | null } | { name?: string | null }[] | null
}

/** R181 D4: the signed-in user's favourite official PICKUP schedules ending today or later. `null` until loaded. */
export function usePickupWishlist(userId: string | undefined, today: string) {
  const [pickups, setPickups] = useState<WishlistPickup[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    setIsLoading(true)
    void (async () => {
      let rows: PickupQueryRow[] | null = null
      try {
        const { data, error } = await supabase
          .from("game_schedules")
          .select("id, game_id, title, start_date, end_date, games(name), user_favorite_schedules!inner(user_id)")
          .eq("user_favorite_schedules.user_id", userId)
          .eq("schedule_type", "PICKUP")
          .eq("is_official", true)
          .gte("end_date", today)
        if (!error && Array.isArray(data)) rows = data as unknown as PickupQueryRow[]
        else console.error("관심 픽업을 불러오지 못했습니다:", error)
      } catch (cause) {
        console.error("관심 픽업을 불러오지 못했습니다:", cause)
      }
      if (cancelled) return
      setFailed(rows === null)
      setPickups(
        rows?.map((row) => ({
          id: row.id,
          game_id: row.game_id,
          game_name: (Array.isArray(row.games) ? row.games[0] : row.games)?.name || "게임",
          title: row.title,
          start_date: row.start_date,
          end_date: row.end_date,
        })) ?? null,
      )
      setIsLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [userId, today, attempt])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  return { pickups, failed, isLoading, reload }
}
