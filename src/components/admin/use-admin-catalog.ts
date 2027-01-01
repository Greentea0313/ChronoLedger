"use client"

import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { getKstToday } from "@/lib/dashboard-date"
import { isMissingCharacterSourceUrlColumnError } from "@/lib/external-url"
import { fetchRecurringContentKeys } from "@/lib/recurring-content"
import { isMissingScheduleTimeColumnError } from "@/lib/schedule-time"
import type { ClassificationSchema } from "@/lib/character-utils"
import { type GameOption, normalizeGameRow, type CharacterItem, type ScheduleItem } from "@/components/admin/admin-shared"

/** 관리자 화면 공용 목록(게임·캐릭터·일정)의 조회와 상단 알림 메시지. */
export function useAdminCatalog() {
  const { role } = useAuth()

  const [games, setGames] = useState<GameOption[]>([])
  const [schedules, setSchedules] = useState<ScheduleItem[]>([])
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false)
  const [isLoadingGames, setIsLoadingGames] = useState(false)
  const [characters, setCharacters] = useState<CharacterItem[]>([])
  const [pendingCharacterAssetCount, setPendingCharacterAssetCount] = useState<number | null>(null)
  const [recurringKeys, setRecurringKeys] = useState<Set<string>>(() => new Set())
  const [pastSchedules, setPastSchedules] = useState<ScheduleItem[]>([])
  const [isLoadingPastSchedules, setIsLoadingPastSchedules] = useState(false)

  // 전역 알림 메시지
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null)

  const fetchGames = useCallback(async () => {
    setIsLoadingGames(true)
    const gameColumns = "id, name, default_icon_url, created_at, max_preset_slots, max_breakthrough, classification_schema"
    const first = await supabase.from("games").select(`${gameColumns}, daily_reset_time, character_source_url`).order("name")
    let rows: Parameters<typeof normalizeGameRow>[0][] | null = first.data
    let error = first.error
    // R176 migration not applied yet: retry with daily_reset_time preserved first.
    if (error && isMissingCharacterSourceUrlColumnError(error)) {
      const retryWithReset = await supabase.from("games").select(`${gameColumns}, daily_reset_time`).order("name")
      rows = retryWithReset.data
      error = retryWithReset.error
    }
    // R85 migration not applied yet: read the games again without daily_reset_time.
    if (error && isMissingScheduleTimeColumnError(error)) {
      const retry = await supabase.from("games").select(gameColumns).order("name")
      rows = retry.data
      error = retry.error
    }
    if (error) {
      setMessage({ type: "error", text: "게임 목록을 불러오지 못했습니다: " + error.message })
    } else if (rows) {
      setGames(rows.map(normalizeGameRow))
    }
    setIsLoadingGames(false)
  }, [])

  const fetchCharacters = useCallback(async () => {
    const columns = "id, game_id, name, rarity, attributes, default_icon_url"
    let result = await supabase.from("game_characters").select(`${columns}, is_pickup_only`).order("name")
    // Not migrated yet (D-08): every character is a regular roster character.
    if (result.error && (result.error.code === "42703" || result.error.code === "PGRST204")) {
      result = (await supabase.from("game_characters").select(columns).order("name")) as typeof result
    }
    const { data, error } = result
    if (error) {
      setMessage({ type: "error", text: "캐릭터 목록을 불러오지 못했습니다: " + error.message })
    } else {
      setCharacters((data ?? []).map((item) => ({
        ...item,
        is_pickup_only: (item as { is_pickup_only?: boolean }).is_pickup_only === true,
        attributes: (item.attributes && typeof item.attributes === "object" && !Array.isArray(item.attributes))
          ? item.attributes as Record<string, string>
          : {},
      })))
    }
  }, [])

  const fetchSchedules = useCallback(async () => {
    setIsLoadingSchedules(true)
    const today = getKstToday()
    const { data, error } = await supabase
      .from("game_schedules")
      .select("*, games(id, name)")
      .gte("end_date", today)
      .order("start_date", { ascending: true })

    if (error) {
      setMessage({ type: "error", text: "일정 목록을 불러오지 못했습니다: " + error.message })
    } else if (data) {
      const activeSchedules = (data as unknown as ScheduleItem[])
        .filter((s) => s.end_date >= today)
        .sort((a, b) => {
          if (a.start_date !== b.start_date) return a.start_date.localeCompare(b.start_date)
          return a.end_date.localeCompare(b.end_date)
        })
      setSchedules(activeSchedules)
    }
    setIsLoadingSchedules(false)
  }, [])

  const fetchPastSchedules = useCallback(async () => {
    setIsLoadingPastSchedules(true)
    const today = getKstToday()
    const { data, error } = await supabase
      .from("game_schedules")
      .select("*, games(id, name, default_icon_url)")
      .lt("end_date", today)
      .order("end_date", { ascending: false })

    if (error) {
      setMessage({ type: "error", text: "지난 일정 목록을 불러오지 못했습니다: " + error.message })
    } else if (data) {
      setPastSchedules(data as unknown as ScheduleItem[])
    }
    setIsLoadingPastSchedules(false)
  }, [])

  const fetchPendingCharacterAssetCount = useCallback(async () => {
    try {
      const query = supabase.from("game_characters").select("id", { count: "exact", head: true })
      if (typeof (query as { not?: unknown }).not !== "function") return
      const res = await query
        .not("default_icon_url", "is", null)
        .not("default_icon_url", "like", "%/storage/v1/object/public/game-assets/%")
      if (!res.error && typeof res.count === "number") {
        setPendingCharacterAssetCount(res.count)
      }
    } catch {
      // Keep fallback count when query fails or test mock omits filter methods.
    }
  }, [])

  const refreshRecurringKeys = useCallback(async () => {
    setRecurringKeys(await fetchRecurringContentKeys())
  }, [])

  useEffect(() => {
    if (role === "admin") {
      void fetchGames()
      void fetchCharacters()
      void fetchPendingCharacterAssetCount()
      void fetchSchedules()
      void refreshRecurringKeys()
    }
  }, [fetchCharacters, fetchGames, fetchPendingCharacterAssetCount, fetchSchedules, refreshRecurringKeys, role])

  const getGameSchema = (gameId: string): ClassificationSchema =>
    games.find((game) => game.id === gameId)?.classification_schema ?? { rarities: [], axes: [] }

  return {
    games,
    setGames,
    schedules,
    isLoadingSchedules,
    isLoadingGames,
    characters,
    setCharacters,
    pendingCharacterAssetCount,
    setPendingCharacterAssetCount,
    recurringKeys,
    pastSchedules,
    isLoadingPastSchedules,
    message,
    setMessage,
    fetchGames,
    fetchCharacters,
    fetchSchedules,
    fetchPastSchedules,
    fetchPendingCharacterAssetCount,
    refreshRecurringKeys,
    getGameSchema,
  }
}

export type AdminCatalog = ReturnType<typeof useAdminCatalog>
