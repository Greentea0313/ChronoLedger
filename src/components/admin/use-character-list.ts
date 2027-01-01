"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { registerPickupOnlyCharacter } from "@/lib/pickup-character-registration"
import { isCharacterTemplateActive, sortCharactersByClassification } from "@/lib/character-utils"
import { CHARACTER_PAGE_SIZE, type GameOption, getCharacterLabel, type CharacterItem } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { NewPickupCharacter } from "@/components/admin/use-new-pickup-character"

/** 캐릭터 탭의 게임 선택·필터·페이지, 캐릭터 삭제와 픽업 전용 등록. */
export function useCharacterList(catalog: AdminCatalog, upscale: IconUpscale, newPickup: NewPickupCharacter) {
  const {
    games,
    characters,
    setCharacters,
    setMessage,
    fetchCharacters,
    fetchPendingCharacterAssetCount,
    getGameSchema,
  } = catalog
  const { useAiUpscale, isProcessingIcon, setIsProcessingIcon } = upscale
  const {
    newPickupName,
    newPickupImageSource,
    setNewPickupError,
    isSavingNewPickup,
    setIsSavingNewPickup,
    resetNewPickupForm,
  } = newPickup

  const [characterGameFilter, setCharacterGameFilter] = useState("")
  const [characterSearchQuery, setCharacterSearchQuery] = useState("")
  const [characterRarityFilter, setCharacterRarityFilter] = useState("")
  const [currentCharacterPage, setCurrentCharacterPage] = useState(1)
  const [deletingCharacter, setDeletingCharacter] = useState<CharacterItem | null>(null)
  const [isDeletingCharacter, setIsDeletingCharacter] = useState(false)
  const [characterKindFilter, setCharacterKindFilter] = useState<"" | "roster" | "pickup">("")
  // R66: pickup-only character dialog of the character tab (template-less games). Reuses the new-pickup form state above.
  const [isPickupOnlyDialogOpen, setIsPickupOnlyDialogOpen] = useState(false)

  const activeCharacterGameId = games.some((game) => game.id === characterGameFilter) ? characterGameFilter : (games[0]?.id ?? "")

  const handleDeleteCharacter = async () => {
    if (!deletingCharacter) return
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      setDeletingCharacter(null)
      return
    }
    setIsDeletingCharacter(true)
    const { error } = await supabase.from("game_characters").delete().eq("id", deletingCharacter.id)
    setIsDeletingCharacter(false)
    if (error) {
      setMessage({ type: "error", text: "캐릭터 삭제에 실패했습니다: " + error.message })
    } else {
      setMessage({ type: "success", text: `캐릭터 '${deletingCharacter.name}'을(를) 삭제했습니다.` })
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
    }
    setDeletingCharacter(null)
  }

  // R65: the character tab always shows one game (no 모든 게임). Fall back to the first game while the list is still
  // loading or when the selected game was deleted; the rarity filter only offers the selected game's own ranks.
  const activeRarityFilter = getGameSchema(activeCharacterGameId).rarities.includes(characterRarityFilter) ? characterRarityFilter : ""
  const filteredCharacters = characters.filter((character) => {
    if (character.game_id !== activeCharacterGameId) return false
    if (activeRarityFilter && character.rarity !== activeRarityFilter) return false
    if (characterKindFilter === "roster" && character.is_pickup_only) return false
    if (characterKindFilter === "pickup" && !character.is_pickup_only) return false
    return !characterSearchQuery.trim() || character.name.toLowerCase().includes(characterSearchQuery.trim().toLowerCase())
  })

  const rosterCountOf = (id: string) => characters.filter((character) => character.game_id === id && !character.is_pickup_only).length
  const isGameTemplateActive = (game: GameOption | undefined | null) => (game ? isCharacterTemplateActive(game, rosterCountOf(game.id)) : true)
  const selectedCharacterGame = games.find((game) => game.id === activeCharacterGameId) ?? null
  const selectedSchema = selectedCharacterGame?.classification_schema
  // Template/support checks count regular roster characters only; pickup-only ones do not activate a template (D-06).
  const selectedRosterCount = selectedCharacterGame
    ? characters.filter((character) => character.game_id === selectedCharacterGame.id && !character.is_pickup_only).length
    : 0
  const isSelectedTemplateActive = selectedCharacterGame ? isCharacterTemplateActive(selectedCharacterGame, selectedRosterCount) : false
  const selectedCharacterLabel = getCharacterLabel(selectedSchema)
  // R83: the admin table uses the same default order as the user screens (first classification axis, then name).
  const tableCharacters = sortCharactersByClassification(filteredCharacters, selectedSchema)
  const totalCharacters = tableCharacters.length
  const totalCharacterPages = Math.max(1, Math.ceil(totalCharacters / CHARACTER_PAGE_SIZE))
  const safeCharacterPage = Math.min(currentCharacterPage, totalCharacterPages)
  const characterStartIndex = (safeCharacterPage - 1) * CHARACTER_PAGE_SIZE
  const characterEndIndex = Math.min(characterStartIndex + CHARACTER_PAGE_SIZE, totalCharacters)
  const paginatedCharacters = tableCharacters.slice(characterStartIndex, characterEndIndex)

  const handleOpenPickupOnlyDialog = () => {
    resetNewPickupForm()
    setIsPickupOnlyDialogOpen(true)
  }

  const handleClosePickupOnlyDialog = () => {
    if (isSavingNewPickup) return
    setIsPickupOnlyDialogOpen(false)
    resetNewPickupForm()
  }

  // Registers a pickup-only character for the game selected in the character tab (R66).
  const handleRegisterPickupOnlyCharacter = async () => {
    if (isProcessingIcon || !selectedCharacterGame) return
    setIsSavingNewPickup(true)
    setNewPickupError(null)
    setIsProcessingIcon(true)
    try {
      const created = await registerPickupOnlyCharacter({
        gameId: selectedCharacterGame.id,
        name: newPickupName,
        imageSource: newPickupImageSource,
        existingCharacters: characters,
        useAiUpscale,
      })
      setCharacters((prev) => [...prev, created])
      setMessage({ type: "success", text: `'${created.name}' 픽업 전용 캐릭터를 등록했습니다.` })
      setIsPickupOnlyDialogOpen(false)
      resetNewPickupForm()
    } catch (error: unknown) {
      setNewPickupError(error instanceof Error ? error.message : "픽업 캐릭터를 등록하지 못했습니다.")
    } finally {
      setIsSavingNewPickup(false)
      setIsProcessingIcon(false)
    }
  }

  return {
    setCharacterGameFilter,
    characterSearchQuery,
    setCharacterSearchQuery,
    setCharacterRarityFilter,
    setCurrentCharacterPage,
    deletingCharacter,
    setDeletingCharacter,
    isDeletingCharacter,
    characterKindFilter,
    setCharacterKindFilter,
    isPickupOnlyDialogOpen,
    activeCharacterGameId,
    handleDeleteCharacter,
    activeRarityFilter,
    filteredCharacters,
    rosterCountOf,
    isGameTemplateActive,
    selectedCharacterGame,
    selectedSchema,
    isSelectedTemplateActive,
    selectedCharacterLabel,
    totalCharacters,
    totalCharacterPages,
    safeCharacterPage,
    characterStartIndex,
    characterEndIndex,
    paginatedCharacters,
    handleOpenPickupOnlyDialog,
    handleClosePickupOnlyDialog,
    handleRegisterPickupOnlyCharacter,
  }
}

export type CharacterList = ReturnType<typeof useCharacterList>
