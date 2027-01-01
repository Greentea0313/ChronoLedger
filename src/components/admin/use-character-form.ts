"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { uploadGameAssetFromSource } from "@/lib/game-asset-storage"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { ICON_MIGRATION_PENDING_MESSAGE, isIconRequiredByUnappliedMigration } from "@/lib/pickup-character-registration"
import { getCharacterLabel, type CharacterItem } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"

/** 캐릭터 등록·수정 폼의 입력값과 저장. */
export function useCharacterForm(catalog: AdminCatalog, upscale: IconUpscale) {
  const { games, setMessage, fetchCharacters, fetchPendingCharacterAssetCount, getGameSchema } = catalog
  const { useAiUpscale, isProcessingIcon, setIsProcessingIcon } = upscale

  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState<CharacterItem | null>(null)
  const [characterFormGameId, setCharacterFormGameId] = useState("")
  const [characterFormName, setCharacterFormName] = useState("")
  const [characterFormRarity, setCharacterFormRarity] = useState("")
  const [characterFormAttributes, setCharacterFormAttributes] = useState<Record<string, string>>({})
  const [characterFormIconUrl, setCharacterFormIconUrl] = useState("")
  const [isCharacterIconDialogOpen, setIsCharacterIconDialogOpen] = useState(false)
  const [characterFormError, setCharacterFormError] = useState<string | null>(null)
  const [isSubmittingCharacter, setIsSubmittingCharacter] = useState(false)
  const [characterFormPromote, setCharacterFormPromote] = useState(false)

  const handleOpenAddCharacter = (targetGameId?: string) => {
    const firstGame = games[0]
    setEditingCharacter(null)
    setCharacterFormGameId(targetGameId ?? firstGame?.id ?? "")
    setCharacterFormName("")
    setCharacterFormRarity("")
    setCharacterFormAttributes({})
    setCharacterFormIconUrl("")
    setCharacterFormPromote(false)
    setCharacterFormError(null)
    setIsCharacterModalOpen(true)
  }

  const handleOpenEditCharacter = (character: CharacterItem) => {
    setEditingCharacter(character)
    setCharacterFormGameId(character.game_id)
    setCharacterFormName(character.name)
    setCharacterFormRarity(character.rarity ?? "")
    setCharacterFormAttributes(character.attributes)
    setCharacterFormIconUrl(character.default_icon_url ?? "")
    setCharacterFormPromote(false)
    setCharacterFormError(null)
    setIsCharacterModalOpen(true)
  }

  const handleSaveCharacter = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isProcessingIcon) return
    const name = characterFormName.trim()
    if (!characterFormGameId || !name || name.length > 100) {
      setCharacterFormError("대상 게임과 캐릭터 이름(1~100자)을 입력해 주세요.")
      return
    }
    // Editing a pickup-only character without promoting it changes only name and image (A1 U-05).
    const pickupOnlyEdit = editingCharacter?.is_pickup_only === true && !characterFormPromote
    // R88: the icon is optional for regular characters too (no icon -> default avatar).
    const hasIconSource = !!characterFormIconUrl.trim()
    // R98: a pickup-only character that had an icon and lost it sends an explicit null; one that never had an icon sends no icon key.
    const iconRemoved = !hasIconSource && !!editingCharacter?.default_icon_url
    if (isOffline()) {
      setCharacterFormError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const schema = getGameSchema(characterFormGameId)
    const characterLabel = getCharacterLabel(schema)
    if (!pickupOnlyEdit) {
      if (characterFormRarity && !schema.rarities.includes(characterFormRarity)) {
        setCharacterFormError("선택한 등급이 해당 게임 설정에 없습니다.")
        return
      }
      // 등급·분류는 비워 두면 미정(`미분류`)으로 저장·표시한다(2026-12-08 사용자 결정).
    }
    const attributes = Object.fromEntries(
      Object.entries(characterFormAttributes).filter(([, value]) => value.trim()),
    )
    setIsSubmittingCharacter(true)
    setCharacterFormError(null)
    setIsProcessingIcon(true)
    try {
      const iconUrl = hasIconSource
        ? await uploadGameAssetFromSource(
            { kind: "character", gameId: characterFormGameId },
            characterFormIconUrl.trim(),
            { useAiUpscale },
          )
        : null
      const payload: {
        game_id: string
        name: string
        rarity?: string | null
        attributes?: Record<string, string>
        default_icon_url?: string | null
        is_pickup_only?: boolean
      } = pickupOnlyEdit
        ? { game_id: characterFormGameId, name, ...(iconUrl ? { default_icon_url: iconUrl } : iconRemoved ? { default_icon_url: null } : {}) }
        : {
            game_id: characterFormGameId,
            name,
            rarity: characterFormRarity || null,
            attributes,
            default_icon_url: iconUrl,
            ...(editingCharacter?.is_pickup_only ? { is_pickup_only: false } : {}),
          }
      const result = editingCharacter
        ? await supabase.from("game_characters").update(payload).eq("id", editingCharacter.id)
        : await supabase.from("game_characters").insert(payload)
      if (result.error) throw result.error
      setIsCharacterModalOpen(false)
      setMessage({
        type: "success",
        text: editingCharacter?.is_pickup_only && characterFormPromote
          ? `픽업 전용 '${name}'을(를) 정식 ${characterLabel}(으)로 승격했습니다.`
          : `${characterLabel} '${name}'을(를) 저장했습니다.`,
      })
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
    } catch (error: unknown) {
      setCharacterFormError(
        isIconRequiredByUnappliedMigration(error)
          ? ICON_MIGRATION_PENDING_MESSAGE
          : error instanceof Error ? error.message : "캐릭터 저장에 실패했습니다.",
      )
    } finally {
      setIsSubmittingCharacter(false)
      setIsProcessingIcon(false)
    }
  }

  return {
    isCharacterModalOpen,
    setIsCharacterModalOpen,
    editingCharacter,
    characterFormGameId,
    setCharacterFormGameId,
    characterFormName,
    setCharacterFormName,
    characterFormRarity,
    setCharacterFormRarity,
    characterFormAttributes,
    setCharacterFormAttributes,
    characterFormIconUrl,
    setCharacterFormIconUrl,
    isCharacterIconDialogOpen,
    setIsCharacterIconDialogOpen,
    characterFormError,
    setCharacterFormError,
    isSubmittingCharacter,
    characterFormPromote,
    setCharacterFormPromote,
    handleOpenAddCharacter,
    handleOpenEditCharacter,
    handleSaveCharacter,
  }
}

export type CharacterForm = ReturnType<typeof useCharacterForm>
