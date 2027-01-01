"use client"

import { useState } from "react"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"

/** 픽업 전용 캐릭터 입력값(일정 폼과 캐릭터 탭이 함께 씀). */
export function useNewPickupCharacter(upscale: IconUpscale) {
  const { setIsAiUpscaleCandidate } = upscale

  // Inline "new pickup-only character" registration inside the schedule form (A1 U-04).
  const [isNewPickupOpen, setIsNewPickupOpen] = useState(false)
  const [newPickupName, setNewPickupName] = useState("")
  const [newPickupImageSource, setNewPickupImageSource] = useState("")
  // R81: one shared image dialog serves both new-pickup inputs (schedule form and pickup-only dialog).
  const [isPickupImageDialogOpen, setIsPickupImageDialogOpen] = useState(false)
  const [newPickupError, setNewPickupError] = useState<string | null>(null)
  const [isSavingNewPickup, setIsSavingNewPickup] = useState(false)

  const resetNewPickupForm = () => {
    setNewPickupName("")
    setNewPickupImageSource("")
    setNewPickupError(null)
    setIsAiUpscaleCandidate(false)
  }

  return {
    isNewPickupOpen,
    setIsNewPickupOpen,
    newPickupName,
    setNewPickupName,
    newPickupImageSource,
    setNewPickupImageSource,
    isPickupImageDialogOpen,
    setIsPickupImageDialogOpen,
    newPickupError,
    setNewPickupError,
    isSavingNewPickup,
    setIsSavingNewPickup,
    resetNewPickupForm,
  }
}

export type NewPickupCharacter = ReturnType<typeof useNewPickupCharacter>
