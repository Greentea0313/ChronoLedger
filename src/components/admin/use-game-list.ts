"use client"

import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { needsGameAssetMigration, uploadGameAssetFromSource } from "@/lib/game-asset-storage"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { GAMES_PER_PAGE, type GameOption } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"

/** 게임 목록의 검색·페이지, 게임 삭제와 아이콘 Storage 이전. */
export function useGameList(catalog: AdminCatalog) {
  const {
    games,
    setGames,
    characters,
    setCharacters,
    pendingCharacterAssetCount,
    setPendingCharacterAssetCount,
    setMessage,
    fetchGames,
    fetchSchedules,
    fetchPastSchedules,
    fetchPendingCharacterAssetCount,
  } = catalog

  // 게임 관리 탭 상태
  const [gamesSearchQuery, setGamesSearchQuery] = useState("")
  const [currentGamePage, setCurrentGamePage] = useState(1)
  const [deletingGame, setDeletingGame] = useState<GameOption | null>(null)
  const [isDeletingGame, setIsDeletingGame] = useState(false)
  const [resavingGameIds, setResavingGameIds] = useState<string[]>([])
  const [isMigratingAssets, setIsMigratingAssets] = useState(false)
  const [assetMigrationProgress, setAssetMigrationProgress] = useState<{ done: number; total: number } | null>(null)

  const filteredGames = useMemo(() => {
    const query = gamesSearchQuery.trim().toLowerCase()
    if (!query) return games
    return games.filter((g) => g.name.toLowerCase().includes(query))
  }, [games, gamesSearchQuery])

  const totalGamePages = Math.max(1, Math.ceil(filteredGames.length / GAMES_PER_PAGE))

  useEffect(() => {
    if (currentGamePage > totalGamePages) {
      setCurrentGamePage(totalGamePages)
    }
  }, [currentGamePage, totalGamePages])

  const paginatedGames = useMemo(() => {
    const start = (currentGamePage - 1) * GAMES_PER_PAGE
    return filteredGames.slice(start, start + GAMES_PER_PAGE)
  }, [filteredGames, currentGamePage])

  const needsGameIconMigration = (game: GameOption) => needsGameAssetMigration(game.default_icon_url)

  // R109: 단일 게임 아이콘을 공개 game-assets Storage 버킷으로 이전하고 DB 및 로컬 목록에 반영
  const migrateSingleGameIcon = async (game: GameOption) => {
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    if (!needsGameIconMigration(game) || !game.default_icon_url) return
    setResavingGameIds((prev) => [...prev, game.id])
    try {
      const publicUrl = await uploadGameAssetFromSource({ kind: "game" }, game.default_icon_url)
      const { error } = await supabase.from("games").update({ default_icon_url: publicUrl }).eq("id", game.id)
      if (error) throw error
      setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, default_icon_url: publicUrl } : g)))
      setMessage({ type: "success", text: `'${game.name}' 아이콘을 Storage로 이전했습니다.` })
    } catch {
      setMessage({
        type: "error",
        text: `아이콘 Storage 이전 실패: ${game.name}. 파일 업로드나 이미지 붙여넣기로 수정해 주세요.`,
      })
    } finally {
      setResavingGameIds((prev) => prev.filter((id) => id !== game.id))
    }
  }

  // R109: 전체 게임 + 전체 캐릭터의 미이전(Data URL/외부 URL) 아이콘을 공개 game-assets 버킷으로 멱등 일괄 이전
  const handleBulkMigrateGameAssets = async () => {
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    setIsMigratingAssets(true)
    setAssetMigrationProgress(null)
    try {
      const BULK_MIGRATION_PAGE_SIZE = 1000
      const gamesRes = await supabase.from("games").select("id, name, default_icon_url").order("name", { ascending: true })
      if (gamesRes.error) throw new Error(`게임 목록 조회 실패: ${gamesRes.error.message}`)

      const characterRows: Array<{ id: string; game_id: string; name: string; default_icon_url?: string | null }> = []
      for (let offset = 0; ; offset += BULK_MIGRATION_PAGE_SIZE) {
        const charactersRes = await supabase
          .from("game_characters")
          .select("id, game_id, name, default_icon_url")
          .order("name", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + BULK_MIGRATION_PAGE_SIZE - 1)
        if (charactersRes.error) throw new Error(`캐릭터 목록 조회 실패: ${charactersRes.error.message}`)
        const page = (charactersRes.data ?? []) as Array<{
          id: string
          game_id: string
          name: string
          default_icon_url?: string | null
        }>
        characterRows.push(...page)
        if (page.length < BULK_MIGRATION_PAGE_SIZE) break
      }

      const gameTargets = ((gamesRes.data ?? []) as Array<{ id: string; name: string; default_icon_url?: string | null }>).filter(
        (game) => needsGameAssetMigration(game.default_icon_url),
      )
      const characterTargets = characterRows.filter((character) => needsGameAssetMigration(character.default_icon_url))

      const total = gameTargets.length + characterTargets.length
      if (total === 0) {
        setMessage({ type: "success", text: "이전할 아이콘이 없습니다." })
        return
      }

      setAssetMigrationProgress({ done: 0, total })
      let done = 0
      let migratedGames = 0
      let migratedCharacters = 0
      const failedLabels: string[] = []

      for (const game of gameTargets) {
        try {
          const publicUrl = await uploadGameAssetFromSource({ kind: "game" }, game.default_icon_url as string)
          const { error } = await supabase.from("games").update({ default_icon_url: publicUrl }).eq("id", game.id)
          if (error) throw error
          migratedGames += 1
          setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, default_icon_url: publicUrl } : g)))
        } catch {
          failedLabels.push(`게임: ${game.name}`)
        }
        done += 1
        setAssetMigrationProgress({ done, total })
      }

      for (const character of characterTargets) {
        try {
          const publicUrl = await uploadGameAssetFromSource(
            { kind: "character", gameId: character.game_id },
            character.default_icon_url as string,
          )
          const { error } = await supabase
            .from("game_characters")
            .update({ default_icon_url: publicUrl })
            .eq("id", character.id)
          if (error) throw error
          migratedCharacters += 1
          setCharacters((prev) =>
            prev.map((c) => (c.id === character.id ? { ...c, default_icon_url: publicUrl } : c)),
          )
        } catch {
          failedLabels.push(`캐릭터: ${character.name}`)
        }
        done += 1
        setAssetMigrationProgress({ done, total })
      }

      if (migratedCharacters > 0) {
        setPendingCharacterAssetCount((prev) => (prev === null ? null : Math.max(0, prev - migratedCharacters)))
      }
      void fetchPendingCharacterAssetCount()

      if (failedLabels.length === 0) {
        setMessage({
          type: "success",
          text: `아이콘 Storage 이전 완료: 게임 ${migratedGames}건·캐릭터 ${migratedCharacters}건 이전됨.`,
        })
      } else {
        setMessage({
          type: "error",
          text: `아이콘 Storage 이전 완료: 게임 ${migratedGames}건·캐릭터 ${migratedCharacters}건 성공, 실패 ${failedLabels.length}건 (${failedLabels.join(", ")}). 실패 항목은 원본이 보존되었습니다.`,
        })
      }
    } catch (error: unknown) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "아이콘 Storage 일괄 이전에 실패했습니다.",
      })
    } finally {
      setIsMigratingAssets(false)
      setAssetMigrationProgress(null)
    }
  }

  const handleDeleteGame = async () => {
    if (!deletingGame) return
    setIsDeletingGame(true)

    const { error } = await supabase
      .from("games")
      .delete()
      .eq("id", deletingGame.id)

    setIsDeletingGame(false)

    if (error) {
      setMessage({ type: "error", text: "게임 삭제에 실패했습니다: " + error.message })
    } else {
      setMessage({ type: "success", text: `'${deletingGame.name}' 게임이 삭제되었습니다.` })
      setDeletingGame(null)
      void fetchGames()
      void fetchSchedules()
      void fetchPastSchedules()
    }
  }

  const fallbackPendingCharacterCount = characters.filter((character) =>
    needsGameAssetMigration(character.default_icon_url),
  ).length
  const pendingAssetMigrationCount =
    games.filter(needsGameIconMigration).length + (pendingCharacterAssetCount ?? fallbackPendingCharacterCount)

  return {
    gamesSearchQuery,
    setGamesSearchQuery,
    currentGamePage,
    setCurrentGamePage,
    deletingGame,
    setDeletingGame,
    isDeletingGame,
    resavingGameIds,
    isMigratingAssets,
    assetMigrationProgress,
    filteredGames,
    totalGamePages,
    paginatedGames,
    needsGameIconMigration,
    migrateSingleGameIcon,
    handleBulkMigrateGameAssets,
    handleDeleteGame,
    pendingAssetMigrationCount,
  }
}

export type GameList = ReturnType<typeof useGameList>
