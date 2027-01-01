"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { classificationIconKey, loadClassificationIcons } from "@/lib/classification-icons"
import { CLASSIFICATION_OPTION_CHANGED_MESSAGE } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { CharacterList } from "@/components/admin/use-character-list"
import type { GameForm } from "@/components/admin/use-game-form"

/** 분류 선택지 아이콘의 조회·저장·삭제(템플릿 편집과 캐릭터 표). */
export function useClassificationIcons(catalog: AdminCatalog, characterList: CharacterList, gameForm: GameForm) {
  const { role } = useAuth()
  const { setMessage } = catalog
  const { activeCharacterGameId } = characterList
  const { editingGame, templateFlowGameId, setIconError, iconRefreshTick, isTemplateFlow } = gameForm

  // R64 classification option icons: `available` is false when the table is not migrated (feature hidden).
  const [classificationIcons, setClassificationIcons] = useState<{ gameId: string; available: boolean; icons: Map<string, string> } | null>(null)
  const [pendingIconKeys, setPendingIconKeys] = useState<string[]>([])

  // R77/R81: target option of the shared image dialog (64x64 WebP classification icon).
  const [iconDialog, setIconDialog] = useState<{ axisKey: string; axisLabel: string; option: string } | null>(null)

  // R64: classification option icons of one game at a time: the open template editor's game, otherwise the character tab's game.
  const iconTargetGameId = templateFlowGameId !== null && editingGame?.id === templateFlowGameId ? editingGame.id : activeCharacterGameId

  useEffect(() => {
    if (role !== "admin" || !iconTargetGameId) return
    let cancelled = false
    void loadClassificationIcons(iconTargetGameId).then((set) => {
      if (!cancelled) setClassificationIcons({ gameId: iconTargetGameId, ...set })
    })
    return () => {
      cancelled = true
    }
  }, [role, iconTargetGameId, iconRefreshTick])

  // R64: each option icon is saved immediately (upload = upsert, remove = delete); one write per option at a time.
  const runIconWrite = async (axisKey: string, option: string, failureText: string, write: (gameId: string) => Promise<string | null>): Promise<string | null> => {
    if (!editingGame) return "게임 정보를 찾을 수 없습니다."
    const targetGameId = editingGame.id
    const key = classificationIconKey(axisKey, option)
    if (pendingIconKeys.includes(key)) return "이미 저장 중입니다."
    if (isOffline()) {
      setIconError(OFFLINE_WRITE_MESSAGE)
      return OFFLINE_WRITE_MESSAGE
    }
    setIconError(null)
    setPendingIconKeys((prev) => [...prev, key])
    try {
      const errorText = await write(targetGameId)
      if (errorText) setIconError(errorText)
      return errorText
    } catch (error: unknown) {
      const text = error instanceof Error ? error.message : failureText
      setIconError(text)
      return text
    } finally {
      setPendingIconKeys((prev) => prev.filter((item) => item !== key))
    }
  }

  // R80: show why an icon write failed (RLS denial, code and message) instead of a bare generic sentence.
  const iconWriteErrorText = (failureText: string, error: { code?: string; message: string }) =>
    error.code === "42501"
      ? `${failureText} 관리자 권한이 확인되지 않았습니다. (42501)`
      : `${failureText} (${error.code ?? "오류"}: ${error.message})`

  const patchClassificationIcon = (targetGameId: string, axisKey: string, option: string, dataUrl: string | null) => {
    setClassificationIcons((prev) => {
      if (!prev || prev.gameId !== targetGameId) return prev
      const icons = new Map(prev.icons)
      if (dataUrl) icons.set(classificationIconKey(axisKey, option), dataUrl)
      else icons.delete(classificationIconKey(axisKey, option))
      return { ...prev, icons }
    })
  }

  const handleUploadClassificationIcon = (axisKey: string, option: string, dataUrl: string) => {
    return runIconWrite(axisKey, option, "분류 아이콘을 저장하지 못했습니다.", async (targetGameId) => {
      const { error } = await supabase
        .from("game_classification_icons")
        .upsert(
          { game_id: targetGameId, axis_key: axisKey, option_value: option, icon_data_url: dataUrl },
          { onConflict: "game_id,axis_key,option_value" },
        )
      if (error) return error.code === "23514" ? CLASSIFICATION_OPTION_CHANGED_MESSAGE : iconWriteErrorText("분류 아이콘을 저장하지 못했습니다.", error)
      patchClassificationIcon(targetGameId, axisKey, option, dataUrl)
      setMessage({ type: "success", text: `'${option}' 분류 아이콘을 저장했습니다.` })
      return null
    })
  }

  const openIconDialog = (axisKey: string, axisLabel: string, option: string) => {
    setIconError(null)
    setIconDialog({ axisKey, axisLabel, option })
  }

  const handleDeleteClassificationIcon = (axisKey: string, option: string) =>
    runIconWrite(axisKey, option, "분류 아이콘을 삭제하지 못했습니다.", async (targetGameId) => {
      const { data, error } = await supabase
        .from("game_classification_icons")
        .delete()
        .eq("game_id", targetGameId)
        .eq("axis_key", axisKey)
        .eq("option_value", option)
        .select("axis_key")
      if (error) return iconWriteErrorText("분류 아이콘을 삭제하지 못했습니다.", error)
      if (!data || data.length === 0) return "삭제할 분류 아이콘을 찾지 못했습니다."
      patchClassificationIcon(targetGameId, axisKey, option, null)
      setMessage({ type: "success", text: `'${option}' 분류 아이콘을 삭제했습니다.` })
      return null
    })

  const tableIcons = classificationIcons?.gameId === activeCharacterGameId ? classificationIcons.icons : undefined
  // The editor lists the SAVED template's options (not the unsaved form text); hidden when the table is not migrated.
  const editorIconSet = isTemplateFlow && editingGame && classificationIcons?.gameId === editingGame.id && classificationIcons.available ? classificationIcons : null
  const editorIconAxes = editorIconSet && editingGame ? editingGame.classification_schema.axes : []

  return {
    pendingIconKeys,
    iconDialog,
    setIconDialog,
    handleUploadClassificationIcon,
    openIconDialog,
    handleDeleteClassificationIcon,
    tableIcons,
    editorIconSet,
    editorIconAxes,
  }
}

export type ClassificationIcons = ReturnType<typeof useClassificationIcons>
