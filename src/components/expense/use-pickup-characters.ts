"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase/client"

export type PickupCharacterMap = Record<string, { name: string; iconUrl: string | null }>

/** R186: names and catalog icons of one game's characters. `null` until settled; a failed query settles as an empty map. */
export function usePickupCharacters(gameId: string) {
  const [loaded, setLoaded] = useState<{ gameId: string; characters: PickupCharacterMap } | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const characters: PickupCharacterMap = {}
      try {
        const { data, error } = await supabase.from("game_characters").select("id, name, default_icon_url").eq("game_id", gameId)
        if (error) console.error("픽업 캐릭터를 불러오지 못했습니다:", error)
        else (data ?? []).forEach((row) => { characters[row.id] = { name: row.name, iconUrl: row.default_icon_url } })
      } catch (cause) {
        console.error("픽업 캐릭터를 불러오지 못했습니다:", cause)
      }
      if (!cancelled) setLoaded({ gameId, characters })
    })()
    return () => {
      cancelled = true
    }
  }, [gameId])

  return loaded?.gameId === gameId ? loaded.characters : null
}
