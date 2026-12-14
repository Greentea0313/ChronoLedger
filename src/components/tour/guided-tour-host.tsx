"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { GuidedTour } from "@/components/tour/guided-tour"
import { useGuidedTourHostBridge } from "@/components/tour/guided-tour-provider"
import { getTourSteps, markGuidedTourCompleted, readGuidedTourCompleted } from "@/lib/guided-tour"

interface GuidedTourHostProps {
  userId: string | null
}

/**
 * R148 투어 본체. R149 D9에 따라 BetaFeatureGate 안에서 next/dynamic으로만 마운트됨.
 * 언마운트(플래그 꺼짐·예외)되면 Provider 등록이 풀리며 열린 투어도 함께 닫힘(완료로 기록하지 않음).
 */
export function GuidedTourHost({ userId }: GuidedTourHostProps) {
  const bridge = useGuidedTourHostBridge()
  const [isOpen, setIsOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const directionRef = useRef<1 | -1>(1)
  // 투어가 끝나면 시작 전에 포커스가 있던 요소(시작 버튼 등)로 되돌림.
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const steps = useMemo(() => getTourSteps(Boolean(userId)), [userId])

  const start = useCallback(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    directionRef.current = 1
    setIndex(0)
    setIsOpen(true)
  }, [])

  useEffect(() => bridge?.register({ start }), [bridge, start])

  useEffect(() => {
    setIsOpen(false)
    bridge?.setCompleted(userId ? readGuidedTourCompleted(userId) : null)
  }, [bridge, userId])

  useEffect(() => {
    bridge?.setOpen(isOpen)
  }, [bridge, isOpen])

  const closeTour = useCallback(() => {
    setIsOpen(false)
    const returnTarget = returnFocusRef.current
    returnFocusRef.current = null
    // 투어가 사라진 뒤에 옮겨야 카드의 포커스 되돌림 처리와 겹치지 않음.
    if (returnTarget) setTimeout(() => {
      if (returnTarget.isConnected) returnTarget.focus()
    }, 0)
    if (userId) {
      markGuidedTourCompleted(userId)
      bridge?.setCompleted(true)
    }
  }, [bridge, userId])

  const isLast = index >= steps.length - 1
  const goNext = useCallback(() => {
    directionRef.current = 1
    if (isLast) closeTour()
    else setIndex((value) => value + 1)
  }, [closeTour, isLast])

  const goPrev = useCallback(() => {
    directionRef.current = -1
    setIndex((value) => Math.max(0, value - 1))
  }, [])

  const skipStep = useCallback(() => {
    if (directionRef.current === -1 && index > 0) {
      setIndex(index - 1)
    } else if (isLast) {
      closeTour()
    } else {
      directionRef.current = 1
      setIndex(index + 1)
    }
  }, [closeTour, index, isLast])

  const step = isOpen ? steps[index] : undefined
  if (!step) return null

  return (
    <GuidedTour
      key={step.id}
      step={step}
      index={index}
      total={steps.length}
      onNext={goNext}
      onPrev={goPrev}
      onClose={closeTour}
      onSkipStep={skipStep}
    />
  )
}
