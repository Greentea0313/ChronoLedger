"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import type { PaymentMethod } from "@/lib/payment-calculations"
import { toAmount, type ExpenseCategory, type PaymentPlatform, type PresetMessage } from "@/components/expense/expense-modal-shared"

/** R102: saved expense preset (a user's frequently used purchase). */
export interface ExpensePreset {
  id: string
  title: string
  category: "게임" | "식비" | "교통" | "생활" | "기타"
  game_id: string | null
  original_price: number
  payment_method: PaymentMethod
  point_platform: "GOOGLE_PLAY" | "GALAXY_STORE" | null
  deduct_from_asset: boolean
}

const PRESET_COLUMNS = "id, title, category, game_id, original_price, payment_method, point_platform, deduct_from_asset"
const PRESET_LIMIT = 20
const PRESET_LIMIT_MESSAGE = "과금 프리셋은 최대 20개까지 저장할 수 있습니다. 사용하지 않는 프리셋을 삭제해 주세요."
const PRESET_MIGRATION_MESSAGE = "DB 업데이트(R102) 적용 후 프리셋을 저장할 수 있습니다."

/** `user_expense_presets` not migrated yet (R102): the preset UI stays hidden instead of failing the modal. */
function isMissingPresetTable(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42P01" || code === "PGRST205"
}

interface ExpensePresetOptions {
  open: boolean
  userId: string | undefined
  isNewRegistration: boolean
  /** The message state stays in the modal, which clears it whenever the form is opened again. */
  setPresetMessage: (message: PresetMessage | null) => void
  title: string
  category: ExpenseCategory
  gameId: string
  originalPrice: string
  paymentMethod: PaymentMethod
  paymentPlatform: PaymentPlatform
  deductAsset: boolean
}

/** 지출 창의 과금 프리셋 조회·저장·삭제(R102). 선택한 프리셋을 폼에 채우는 일은 지출 창이 함. */
export function useExpensePresets({
  open,
  userId,
  isNewRegistration,
  setPresetMessage,
  title,
  category,
  gameId,
  originalPrice,
  paymentMethod,
  paymentPlatform,
  deductAsset,
}: ExpensePresetOptions) {
  const [selectedPresetId, setSelectedPresetId] = useState("")
  const [presets, setPresets] = useState<ExpensePreset[]>([])
  const [arePresetsAvailable, setArePresetsAvailable] = useState(true)
  const [isSavingPreset, setIsSavingPreset] = useState(false)
  const [deletingPresetId, setDeletingPresetId] = useState<string | null>(null)

  const loadPresets = async (): Promise<boolean> => {
    if (!userId) return true
    try {
      const { data, error: loadError } = await supabase
        .from("user_expense_presets")
        .select(PRESET_COLUMNS)
        .eq("user_id", userId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
      if (loadError) {
        if (isMissingPresetTable(loadError)) setArePresetsAvailable(false)
        else console.error("과금 프리셋을 불러오지 못했습니다:", loadError)
        setPresets([])
        return false
      }
      setArePresetsAvailable(true)
      setPresets(Array.isArray(data) ? (data as ExpensePreset[]).filter((preset) => typeof preset?.id === "string") : [])
      return true
    } catch (cause) {
      console.error("과금 프리셋을 불러오지 못했습니다:", cause)
      setPresets([])
      return false
    }
  }

  useEffect(() => {
    if (!open || !userId || !isNewRegistration) return
    void loadPresets()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId, isNewRegistration])

  const visiblePresets = presets.filter((preset) => preset.game_id === null || preset.game_id === gameId)
  const selectedPreset = visiblePresets.find((preset) => preset.id === selectedPresetId) ?? null

  const handleDeletePreset = async (preset: ExpensePreset) => {
    if (deletingPresetId !== null) return
    if (isOffline()) {
      setPresetMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    setDeletingPresetId(preset.id)
    setPresetMessage(null)
    try {
      const { error: deleteError } = await supabase.from("user_expense_presets").delete().eq("id", preset.id)
      if (deleteError) {
        setPresetMessage({ type: "error", text: "프리셋을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요." })
      } else {
        setPresets((prev) => prev.filter((item) => item.id !== preset.id))
      }
    } catch {
      setPresetMessage({ type: "error", text: "프리셋을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요." })
    } finally {
      setDeletingPresetId(null)
    }
  }

  const handleSavePreset = async () => {
    if (!userId || isSavingPreset) return
    setPresetMessage(null)
    const trimmedTitle = title.trim()
    const price = toAmount(originalPrice)
    if (trimmedTitle.length < 1 || trimmedTitle.length > 150) {
      setPresetMessage({ type: "error", text: "프리셋 항목명을 1~150자로 입력해 주세요." })
      return
    }
    if (!Number.isInteger(price) || price < 0) {
      setPresetMessage({ type: "error", text: "프리셋 금액은 0원 이상의 정수로 입력해 주세요." })
      return
    }
    if (isOffline()) {
      setPresetMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    if (presets.length >= PRESET_LIMIT) {
      setPresetMessage({ type: "error", text: PRESET_LIMIT_MESSAGE })
      return
    }
    setIsSavingPreset(true)
    try {
      const { error: insertError } = await supabase.from("user_expense_presets").insert({
        user_id: userId,
        title: trimmedTitle,
        category,
        game_id: category === "게임" && gameId ? gameId : null,
        original_price: price,
        payment_method: paymentMethod,
        point_platform: paymentPlatform === "GOOGLE_PLAY" || paymentPlatform === "GALAXY_STORE" ? paymentPlatform : null,
        deduct_from_asset: deductAsset,
        sort_order: presets.length,
      })
      if (insertError) {
        setPresetMessage({
          type: "error",
          text: isMissingPresetTable(insertError)
            ? PRESET_MIGRATION_MESSAGE
            : insertError.code === "23514"
              ? PRESET_LIMIT_MESSAGE
              : "프리셋을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        })
        return
      }
      await loadPresets()
      setPresetMessage({ type: "success", text: "프리셋을 저장했습니다." })
    } catch {
      setPresetMessage({ type: "error", text: "프리셋을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." })
    } finally {
      setIsSavingPreset(false)
    }
  }

  return {
    arePresetsAvailable,
    isSavingPreset,
    deletingPresetId,
    setSelectedPresetId,
    visiblePresets,
    selectedPreset,
    handleDeletePreset,
    handleSavePreset,
  }
}
