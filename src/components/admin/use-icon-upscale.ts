"use client"

import { useEffect, useState } from "react"
import { isDesktopAiUpscaleAvailable, isLowResolutionFile } from "@/lib/image-upscaler"

/** 아이콘 변환 진행 상태와 PC 전용 AI 업스케일 선택(아이콘 등록 창 공용). */
export function useIconUpscale() {
  const [isAiUpscaleVisible, setIsAiUpscaleVisible] = useState(false)
  const [useAiUpscale, setUseAiUpscale] = useState(true)
  const [isProcessingIcon, setIsProcessingIcon] = useState(false)
  // The AI toggle is offered only after a selected/pasted image is detected below 256px (R60-REV-006).
  const [isAiUpscaleCandidate, setIsAiUpscaleCandidate] = useState(false)
  const [aiUpscaleFallbackNotice, setAiUpscaleFallbackNotice] = useState(false)
  const noteIconCandidate = (file: File | null | undefined) => {
    setAiUpscaleFallbackNotice(false)
    if (!file) {
      setIsAiUpscaleCandidate(false)
      return
    }
    void isLowResolutionFile(file).then(setIsAiUpscaleCandidate)
  }

  useEffect(() => {
    setIsAiUpscaleVisible(isDesktopAiUpscaleAvailable())
  }, [])

  return {
    isAiUpscaleVisible,
    useAiUpscale,
    setUseAiUpscale,
    isProcessingIcon,
    setIsProcessingIcon,
    isAiUpscaleCandidate,
    setIsAiUpscaleCandidate,
    aiUpscaleFallbackNotice,
    setAiUpscaleFallbackNotice,
    noteIconCandidate,
  }
}

export type IconUpscale = ReturnType<typeof useIconUpscale>
