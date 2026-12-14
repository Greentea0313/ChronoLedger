"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { GuidedTour } from "@/components/tour/guided-tour"
import { getTourSteps, isGuidedTourEnabled, markGuidedTourCompleted, readGuidedTourCompleted } from "@/lib/guided-tour"

interface GuidedTourContextValue {
  /** 베타 채널에서만 true(R148 베타 한정). false면 진입점·자동 시작을 모두 숨김. */
  isTourAvailable: boolean
  isTourOpen: boolean
  /** null = 확인 전·비로그인·저장소 사용 불가(자동 시작 안 함). */
  tourCompleted: boolean | null
  startTour: () => void
}

const NOOP_CONTEXT: GuidedTourContextValue = {
  isTourAvailable: false,
  isTourOpen: false,
  tourCompleted: null,
  startTour: () => {},
}

const GuidedTourContext = createContext<GuidedTourContextValue>(NOOP_CONTEXT)

/** Provider 밖(단위 테스트 등)에서는 아무것도 하지 않는 기본값을 돌려줌. */
export function useGuidedTour(): GuidedTourContextValue {
  return useContext(GuidedTourContext)
}

interface GuidedTourProviderProps {
  userId: string | null
  children: React.ReactNode
}

/** R148: 화면을 옮겨 다녀도 투어 상태가 유지되도록 dashboard 레이아웃에 둠. */
export function GuidedTourProvider({ userId, children }: GuidedTourProviderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const [tourCompleted, setTourCompleted] = useState<boolean | null>(null)
  const directionRef = useRef<1 | -1>(1)
  const steps = useMemo(() => getTourSteps(Boolean(userId)), [userId])

  useEffect(() => {
    setIsOpen(false)
    setTourCompleted(userId ? readGuidedTourCompleted(userId) : null)
  }, [userId])

  const isTourAvailable = isGuidedTourEnabled()
  // 투어가 끝나면 시작 전에 포커스가 있던 요소(시작 버튼 등)로 되돌림.
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const startTour = useCallback(() => {
    if (!isTourAvailable) return
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    directionRef.current = 1
    setIndex(0)
    setIsOpen(true)
  }, [isTourAvailable])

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
      setTourCompleted(true)
    }
  }, [userId])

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

  const value = useMemo(
    () => ({ isTourAvailable, isTourOpen: isOpen, tourCompleted, startTour }),
    [isOpen, isTourAvailable, startTour, tourCompleted],
  )

  const step = isOpen ? steps[index] : undefined

  return (
    <GuidedTourContext.Provider value={value}>
      {children}
      {step && (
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
      )}
    </GuidedTourContext.Provider>
  )
}
