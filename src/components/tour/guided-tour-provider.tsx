"use client"

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"

interface GuidedTourContextValue {
  /** 투어 호스트(BetaFeatureGate 안)가 마운트됐을 때만 true. false면 진입점·자동 시작을 모두 숨김. */
  isTourAvailable: boolean
  isTourOpen: boolean
  /** null = 확인 전·비로그인·저장소 사용 불가·호스트 없음(자동 시작 안 함). */
  tourCompleted: boolean | null
  startTour: () => void
}

interface GuidedTourHostHandle {
  start: () => void
}

interface GuidedTourHostBridge {
  /** 호스트 등록. 돌려받은 함수로 해제하면 열림·완료 상태도 초기화함. */
  register: (handle: GuidedTourHostHandle) => () => void
  setOpen: (open: boolean) => void
  setCompleted: (completed: boolean | null) => void
}

const NOOP_CONTEXT: GuidedTourContextValue = {
  isTourAvailable: false,
  isTourOpen: false,
  tourCompleted: null,
  startTour: () => {},
}

const GuidedTourContext = createContext<GuidedTourContextValue>(NOOP_CONTEXT)
const GuidedTourHostContext = createContext<GuidedTourHostBridge | null>(null)

/** Provider 밖(단위 테스트 등)에서는 아무것도 하지 않는 기본값을 돌려줌. */
export function useGuidedTour(): GuidedTourContextValue {
  return useContext(GuidedTourContext)
}

/** 투어 호스트 전용. */
export function useGuidedTourHostBridge(): GuidedTourHostBridge | null {
  return useContext(GuidedTourHostContext)
}

/**
 * R148: 화면을 옮겨 다녀도 투어 진입점이 상태를 볼 수 있게 dashboard 레이아웃에 두는 얇은 Context.
 * R149 D9: 효과·전역 리스너·저장소 접근은 두지 않음. 투어 본체는 BetaFeatureGate 안 GuidedTourHost에 있음.
 */
export function GuidedTourProvider({ children }: { children: React.ReactNode }) {
  const [isTourAvailable, setIsTourAvailable] = useState(false)
  const [isTourOpen, setIsTourOpen] = useState(false)
  const [tourCompleted, setTourCompleted] = useState<boolean | null>(null)
  const hostRef = useRef<GuidedTourHostHandle | null>(null)

  const register = useCallback((handle: GuidedTourHostHandle) => {
    hostRef.current = handle
    setIsTourAvailable(true)
    return () => {
      if (hostRef.current === handle) hostRef.current = null
      setIsTourAvailable(false)
      setIsTourOpen(false)
      setTourCompleted(null)
    }
  }, [])

  const startTour = useCallback(() => hostRef.current?.start(), [])

  const bridge = useMemo<GuidedTourHostBridge>(
    () => ({ register, setOpen: setIsTourOpen, setCompleted: setTourCompleted }),
    [register],
  )
  const value = useMemo(
    () => ({ isTourAvailable, isTourOpen, tourCompleted, startTour }),
    [isTourAvailable, isTourOpen, startTour, tourCompleted],
  )

  return (
    <GuidedTourHostContext.Provider value={bridge}>
      <GuidedTourContext.Provider value={value}>{children}</GuidedTourContext.Provider>
    </GuidedTourHostContext.Provider>
  )
}
