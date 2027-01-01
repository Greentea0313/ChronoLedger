"use client"

import { useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { isMissingCharacterSourceUrlColumnError, normalizeHttpsSourceUrl } from "@/lib/external-url"
import { isLocalStaticGameAssetUrl, uploadGameAssetFromSource } from "@/lib/game-asset-storage"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { isMissingScheduleTimeColumnError, normalizeTimeInput } from "@/lib/schedule-time"
import {
  DEFAULT_MAX_BREAKTHROUGH,
  normalizeClassificationSchema,
  splitCommaList,
  validateClassificationTemplate,
  type ClassificationAxis,
  type ClassificationSchema,
} from "@/lib/character-utils"
import {
  type GameOption,
  DEFAULT_MAX_PRESET_SLOTS,
  DEFAULT_CHARACTER_LABEL,
  type GameFormAxis,
  nextAxisRowId,
} from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { CharacterForm } from "@/components/admin/use-character-form"

/** 게임 정보와 캐릭터 템플릿 폼의 입력값·저장, 템플릿 삭제. */
export function useGameForm(catalog: AdminCatalog, upscale: IconUpscale, characterForm: CharacterForm) {
  const { user } = useAuth()
  const { setGames, characters, setMessage, fetchGames, fetchCharacters, fetchPendingCharacterAssetCount } = catalog
  const { isProcessingIcon, setIsProcessingIcon } = upscale
  const { handleOpenAddCharacter } = characterForm

  const [isGameModalOpen, setIsGameModalOpen] = useState(false)
  const [editingGame, setEditingGame] = useState<GameOption | null>(null)
  const [gameFormName, setGameFormName] = useState("")
  const [gameFormResetTime, setGameFormResetTime] = useState("")
  const [gameFormCharacterSourceUrl, setGameFormCharacterSourceUrl] = useState("")
  const [gameFormIconUrl, setGameFormIconUrl] = useState("")
  const [isGameIconDialogOpen, setIsGameIconDialogOpen] = useState(false)
  const [gameFormError, setGameFormError] = useState<string | null>(null)
  const [gameFormMaxPresetSlots, setGameFormMaxPresetSlots] = useState("4")
  const [gameFormMaxBreakthrough, setGameFormMaxBreakthrough] = useState("6")
  const [gameFormRarities, setGameFormRarities] = useState("")
  const [gameFormCharacterLabel, setGameFormCharacterLabel] = useState("")
  // Game whose "create template" flow is open: after saving, the first character form opens automatically.
  const [templateFlowGameId, setTemplateFlowGameId] = useState<string | null>(null)
  const [gameFormAxes, setGameFormAxes] = useState<GameFormAxis[]>([])
  const [acknowledgedRemovalWarning, setAcknowledgedRemovalWarning] = useState<string | null>(null)
  const [gameFormWarning, setGameFormWarning] = useState<string | null>(null)

  // R92: game whose character template is being deleted (confirm dialog), with its own busy/error state.
  const [deletingTemplateGame, setDeletingTemplateGame] = useState<GameOption | null>(null)
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false)
  const [templateDeleteError, setTemplateDeleteError] = useState<string | null>(null)
  const [iconError, setIconError] = useState<string | null>(null)
  const [iconRefreshTick, setIconRefreshTick] = useState(0)
  const [isSubmittingGame, setIsSubmittingGame] = useState(false)

  const handleOpenAddGame = () => {
    setEditingGame(null)
    setGameFormName("")
    setGameFormResetTime("")
    setGameFormCharacterSourceUrl("")
    setGameFormIconUrl("")
    setGameFormError(null)
    setGameFormMaxPresetSlots("4")
    setGameFormMaxBreakthrough("6")
    setGameFormRarities("")
    setGameFormCharacterLabel("")
    setGameFormAxes([])
    setGameFormWarning(null)
    setAcknowledgedRemovalWarning(null)
    setIsGameModalOpen(true)
  }

  const handleOpenEditGame = (game: GameOption) => {
    setEditingGame(game)
    setGameFormName(game.name)
    setGameFormResetTime(game.daily_reset_time ?? "")
    setGameFormCharacterSourceUrl(game.character_source_url ?? "")
    setGameFormIconUrl(game.default_icon_url || "")
    setGameFormError(null)
    const schema = game.classification_schema ?? { rarities: [], axes: [] }
    setGameFormCharacterLabel(schema.character_label && schema.character_label !== DEFAULT_CHARACTER_LABEL ? schema.character_label : "")
    setGameFormMaxPresetSlots(String(game.max_preset_slots ?? 4))
    setGameFormMaxBreakthrough(String(game.max_breakthrough ?? 6))
    setGameFormRarities(schema.rarities.join(", "))
    setGameFormAxes(schema.axes.map((axis) => ({
      rowId: nextAxisRowId(),
      key: axis.key,
      label: axis.label,
      options: axis.options.join(", "),
    })))
    setGameFormWarning(null)
    setAcknowledgedRemovalWarning(null)
    setIconError(null)
    setIsGameModalOpen(true)
  }

  // "Create template" / "edit template" both reuse the game form, which holds label, ranks, classes, slots and breakthrough.
  const handleOpenTemplate = (game: GameOption) => {
    handleOpenEditGame(game)
    setTemplateFlowGameId(game.id)
  }

  // Lists removed rarities/axis options that existing catalog characters still use (spec §7.3.4).
  const describeRemovedOptionUsage = (game: GameOption, nextRarities: string[], nextAxes: ClassificationAxis[]) => {
    const usage: string[] = []
    const gameCharacters = characters.filter((character) => character.game_id === game.id)
    game.classification_schema.rarities.forEach((rarity) => {
      if (nextRarities.includes(rarity)) return
      const count = gameCharacters.filter((character) => character.rarity === rarity).length
      if (count > 0) usage.push(`희귀도 '${rarity}' ${count}명`)
    })
    game.classification_schema.axes.forEach((axis) => {
      const nextAxis = nextAxes.find((item) => item.key === axis.key)
      axis.options.forEach((option) => {
        if (nextAxis?.options.includes(option)) return
        const count = gameCharacters.filter((character) => character.attributes[axis.key] === option).length
        if (count > 0) usage.push(`${axis.label} '${option}' ${count}명`)
      })
    })
    return usage
  }

  // R92: delete the regular roster (pickup-only characters stay), then reset the template to the empty default.
  // Two writes without a transaction: a failure after the first leaves an empty roster with the old template, and the
  // same action can simply be run again (the roster delete is then a no-op).
  const handleDeleteTemplate = async () => {
    const game = deletingTemplateGame
    if (!game || isDeletingTemplate) return
    if (isOffline()) {
      setTemplateDeleteError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsDeletingTemplate(true)
    setTemplateDeleteError(null)
    try {
      // Always issue the roster delete even when the client list shows 0, in case another session added characters.
      let deleted = await supabase.from("game_characters").delete().eq("game_id", game.id).eq("is_pickup_only", false)
      // Not migrated yet (D-08): every character is a regular roster character.
      if (deleted.error && (deleted.error.code === "42703" || deleted.error.code === "PGRST204")) {
        deleted = await supabase.from("game_characters").delete().eq("game_id", game.id)
      }
      if (deleted.error) {
        setTemplateDeleteError("정식 캐릭터 삭제에 실패했습니다: " + deleted.error.message)
        return
      }
      const { error } = await supabase
        .from("games")
        .update({ classification_schema: { rarities: [], axes: [] }, max_preset_slots: DEFAULT_MAX_PRESET_SLOTS, max_breakthrough: DEFAULT_MAX_BREAKTHROUGH })
        .eq("id", game.id)
      if (error) {
        setTemplateDeleteError("정식 캐릭터는 삭제했지만 템플릿 초기화에 실패했습니다. 다시 시도해 주세요: " + error.message)
        await fetchCharacters()
        return
      }
      setMessage({ type: "success", text: `'${game.name}' 캐릭터 템플릿을 삭제했습니다.` })
      setDeletingTemplateGame(null)
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
      void fetchGames()
      setIconRefreshTick((prev) => prev + 1)
    } catch (cause) {
      setTemplateDeleteError(cause instanceof Error ? cause.message : "템플릿 삭제 중 오류가 발생했습니다.")
    } finally {
      setIsDeletingTemplate(false)
    }
  }

  // games_classification_schema_check (23514): show a template-specific hint instead of the raw database message.
  const describeGameSaveError = (error: { code?: string; message?: string }, fallback: string) => {
    const message = error.message ?? ""
    const isTemplateCheck =
      message.includes("games_classification_schema_check") || (error.code === "23514" && !message.includes("constraint"))
    return isTemplateCheck
      ? "캐릭터 템플릿 형식이 올바르지 않습니다(등급·분류 기준 개수와 길이를 확인해 주세요)."
      : fallback + message
  }

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isProcessingIcon) return
    const trimmedName = gameFormName.trim()
    const trimmedIconUrl = gameFormIconUrl.trim()

    if (!trimmedName) {
      setGameFormError("게임 이름을 입력해주세요.")
      return
    }
    // The template flow edits only template columns of an existing game; its name and icon are left untouched
    // (seed games keep relative /assets/... icons that the URL check below would reject).
    const isTemplateSave = !!editingGame && templateFlowGameId === editingGame.id
    const isGameInfoEdit = !!editingGame && !isTemplateSave

    let maxPresetSlots = DEFAULT_MAX_PRESET_SLOTS
    let maxBreakthrough = DEFAULT_MAX_BREAKTHROUGH
    let characterLabel = ""
    let rarities: string[] = []
    let axes: ClassificationAxis[] = []
    let classificationSchema: ClassificationSchema = { rarities: [], axes: [] }

    if (!isGameInfoEdit) {
      maxPresetSlots = Number(gameFormMaxPresetSlots)
      if (!Number.isInteger(maxPresetSlots) || maxPresetSlots < 1 || maxPresetSlots > 12) {
        setGameFormError("프리셋 슬롯 수는 1~12 사이의 정수여야 합니다.")
        return
      }
      maxBreakthrough = Number(gameFormMaxBreakthrough)
      if (gameFormMaxBreakthrough.trim() === "" || !Number.isInteger(maxBreakthrough) || maxBreakthrough < 0 || maxBreakthrough > 12) {
        setGameFormError("최대 돌파 단계는 0~12 사이의 정수여야 합니다.")
        return
      }
      characterLabel = gameFormCharacterLabel.trim()
      rarities = splitCommaList(gameFormRarities)
      // Axis keys are managed automatically (kept for existing axes, class1/class2 for new ones); the user never types them.
      axes = gameFormAxes.map((axis) => ({
        key: axis.key,
        label: axis.label.trim(),
        options: splitCommaList(axis.options),
      }))
      // Same limits as the DB is_valid_classification_schema; the template flow additionally needs at least one rank.
      const templateError = validateClassificationTemplate(
        { characterLabel, rarities, axes },
        { requireRarities: isTemplateSave },
      )
      if (templateError) {
        setGameFormError(templateError)
        return
      }
      classificationSchema = { ...(characterLabel ? { character_label: characterLabel } : {}), rarities, axes }
      if (editingGame) {
        const removedUsage = describeRemovedOptionUsage(editingGame, rarities, axes)
        if (removedUsage.length > 0) {
          const warning = `제거되는 분류 값을 사용 중인 캐릭터가 있음: ${removedUsage.join(", ")}. 해당 캐릭터의 값은 그대로 남으며 로스터에서 '미분류'로 표시됨. 계속하려면 [수정 저장]을 다시 누름.`
          if (acknowledgedRemovalWarning !== warning) {
            setGameFormError(null)
            setGameFormWarning(warning)
            setAcknowledgedRemovalWarning(warning)
            return
          }
        }
      }
    }
    setGameFormWarning(null)
    if (!isTemplateSave && !trimmedIconUrl) {
      setGameFormError("게임 기본 아이콘 파일을 업로드하거나 URL을 입력해주세요.")
      return
    }
    if (
      !isTemplateSave &&
      !trimmedIconUrl.startsWith("data:image/webp;base64,") &&
      !isLocalStaticGameAssetUrl(trimmedIconUrl)
    ) {
      try {
        const parsed = new URL(trimmedIconUrl)
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setGameFormError("아이콘 URL은 http 또는 https 형식이어야 합니다.")
          return
        }
      } catch {
        setGameFormError("아이콘 URL이 올바른 주소 형식이 아닙니다.")
        return
      }
    }

    // R176-REV-001: check the link before the icon upload, so a rejected save leaves no unreferenced icon.
    let sourceUrl: string | null = null
    if (!isTemplateSave) {
      const sourceCheck = normalizeHttpsSourceUrl(gameFormCharacterSourceUrl)
      if (sourceCheck.error) {
        setGameFormError(sourceCheck.error)
        return
      }
      sourceUrl = sourceCheck.value
    }

    setIsSubmittingGame(true)
    setGameFormError(null)
    setIsProcessingIcon(true)
    let defaultIconUrl = ""
    if (!isTemplateSave) {
      try {
        defaultIconUrl = await uploadGameAssetFromSource({ kind: "game" }, trimmedIconUrl)
      } catch (error: unknown) {
        setIsSubmittingGame(false)
        setIsProcessingIcon(false)
        setGameFormError(error instanceof Error ? error.message : "아이콘 이미지를 업로드하지 못했습니다.")
        return
      }
    }

    const resetValue = normalizeTimeInput(gameFormResetTime)
    let resetTimeDropped = false
    let sourceUrlDropped = false
    if (editingGame) {
      // 게임 수정 (게임 정보 수정은 이름·아이콘·캐릭터 이미지 출처·초기화시각, 템플릿 흐름은 템플릿 컬럼만 갱신)
      const updatePayload = isTemplateSave
        ? {
            max_preset_slots: maxPresetSlots,
            max_breakthrough: maxBreakthrough,
            classification_schema: classificationSchema,
          }
        : {
            name: trimmedName,
            default_icon_url: defaultIconUrl,
            // R85: sent only when set (or when an existing value may be cleared) so an unmigrated database keeps working.
            ...(resetValue || editingGame.daily_reset_time ? { daily_reset_time: resetValue } : {}),
            ...(sourceUrl !== null || Boolean(editingGame.character_source_url) ? { character_source_url: sourceUrl } : {}),
          }
      let { error } = await supabase
        .from("games")
        .update(updatePayload)
        .eq("id", editingGame.id)
      let retryPayload = updatePayload
      if (error && isMissingCharacterSourceUrlColumnError(error) && "character_source_url" in retryPayload) {
        sourceUrlDropped = true
        const { character_source_url: _removedSourceUrl, ...withoutSourceUrl } = retryPayload
        void _removedSourceUrl
        retryPayload = withoutSourceUrl
        ;({ error } = await supabase.from("games").update(retryPayload).eq("id", editingGame.id))
      }
      if (error && isMissingScheduleTimeColumnError(error) && "daily_reset_time" in retryPayload) {
        resetTimeDropped = true
        const { daily_reset_time: _removedResetTime, ...withoutResetTime } = retryPayload
        void _removedResetTime
        retryPayload = withoutResetTime
        ;({ error } = await supabase.from("games").update(retryPayload).eq("id", editingGame.id))
      }

      setIsSubmittingGame(false)
      setIsProcessingIcon(false)

      if (error) {
        setGameFormError(describeGameSaveError(error, isTemplateSave ? "캐릭터 템플릿 저장에 실패했습니다: " : "게임 수정에 실패했습니다: "))
      } else {
        setMessage({
          type: "success",
          text: isTemplateSave
            ? `'${editingGame.name}' 캐릭터 템플릿이 저장되었습니다.`
            : `'${trimmedName}' 게임 정보가 수정되었습니다.${resetTimeDropped ? " DB 업데이트(R85) 적용 전이라 서버 초기화 시각은 저장하지 못함." : ""}${sourceUrlDropped ? " DB 업데이트(R176) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함." : ""}`,
        })
        setIsGameModalOpen(false)
        const continueWithFirstCharacter = templateFlowGameId === editingGame.id && rarities.length >= 1
        // The cleanup trigger may have deleted icons of removed/renamed options: reload this game's icons via effect.
        if (isTemplateSave) setIconRefreshTick((prev) => prev + 1)
        setTemplateFlowGameId(null)
        if (continueWithFirstCharacter) {
          // Reflect the new template locally so the first character form already uses it.
          setGames((prev) => prev.map((game) => (game.id === editingGame.id
            ? { ...game, max_preset_slots: maxPresetSlots, max_breakthrough: maxBreakthrough, classification_schema: normalizeClassificationSchema(classificationSchema) }
            : game)))
          handleOpenAddCharacter(editingGame.id)
        }
        void fetchGames()
      }
    } else {
      // 새 게임 등록
      const insertPayload = {
        name: trimmedName,
        default_icon_url: defaultIconUrl,
        max_preset_slots: maxPresetSlots,
        max_breakthrough: maxBreakthrough,
        classification_schema: classificationSchema,
        status: "APPROVED",
        created_by: user?.id ?? null,
        ...(resetValue ? { daily_reset_time: resetValue } : {}),
        ...(sourceUrl !== null ? { character_source_url: sourceUrl } : {}),
      }
      let { error } = await supabase.from("games").insert(insertPayload)
      let retryPayload = insertPayload
      if (error && sourceUrl !== null && isMissingCharacterSourceUrlColumnError(error)) {
        sourceUrlDropped = true
        const { character_source_url: _removedSourceUrl, ...withoutSourceUrl } = retryPayload
        void _removedSourceUrl
        retryPayload = withoutSourceUrl
        ;({ error } = await supabase.from("games").insert(retryPayload))
      }
      if (error && resetValue && isMissingScheduleTimeColumnError(error)) {
        resetTimeDropped = true
        const { daily_reset_time: _removedResetTime, ...withoutResetTime } = retryPayload
        void _removedResetTime
        retryPayload = withoutResetTime
        ;({ error } = await supabase.from("games").insert(retryPayload))
      }

      setIsSubmittingGame(false)

      if (error) {
        if (
          error.code === "23505" ||
          error.message?.includes("unique") ||
          error.message?.includes("games_name_key")
        ) {
          setGameFormError("이미 등록된 게임 이름입니다.")
        } else {
          setGameFormError(describeGameSaveError(error, "게임 등록에 실패했습니다: "))
        }
      } else {
        setMessage({
          type: "success",
          text: `'${trimmedName}' 게임이 성공적으로 등록되었습니다.${resetTimeDropped ? " DB 업데이트(R85) 적용 전이라 서버 초기화 시각은 저장하지 못함." : ""}${sourceUrlDropped ? " DB 업데이트(R176) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함." : ""}`,
        })
        setIsGameModalOpen(false)
        void fetchGames()
      }
    }
  }

  const isTemplateFlow = templateFlowGameId !== null && editingGame?.id === templateFlowGameId

  return {
    isGameModalOpen,
    setIsGameModalOpen,
    editingGame,
    gameFormName,
    setGameFormName,
    gameFormResetTime,
    setGameFormResetTime,
    gameFormCharacterSourceUrl,
    setGameFormCharacterSourceUrl,
    gameFormIconUrl,
    setGameFormIconUrl,
    isGameIconDialogOpen,
    setIsGameIconDialogOpen,
    gameFormError,
    setGameFormError,
    gameFormMaxPresetSlots,
    setGameFormMaxPresetSlots,
    gameFormMaxBreakthrough,
    setGameFormMaxBreakthrough,
    gameFormRarities,
    setGameFormRarities,
    gameFormCharacterLabel,
    setGameFormCharacterLabel,
    templateFlowGameId,
    setTemplateFlowGameId,
    gameFormAxes,
    setGameFormAxes,
    gameFormWarning,
    deletingTemplateGame,
    setDeletingTemplateGame,
    isDeletingTemplate,
    templateDeleteError,
    setTemplateDeleteError,
    iconError,
    setIconError,
    iconRefreshTick,
    isSubmittingGame,
    handleOpenAddGame,
    handleOpenEditGame,
    handleOpenTemplate,
    handleDeleteTemplate,
    handleSaveGame,
    isTemplateFlow,
  }
}

export type GameForm = ReturnType<typeof useGameForm>
