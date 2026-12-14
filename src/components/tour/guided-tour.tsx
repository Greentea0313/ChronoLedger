"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { findTourAnchor, getTourAnchorState, hasOtherOpenDialog, type GuidedTourStep } from "@/lib/guided-tour"

interface GuidedTourProps {
  step: GuidedTourStep
  index: number
  total: number
  onNext: () => void
  onPrev: () => void
  /** 완료·건너뛰기·이탈 모두 호출함. */
  onClose: () => void
  /** 앵커가 숨겨졌거나 끝내 나타나지 않아 이 단계를 건너뜀. */
  onSkipStep: () => void
}

interface AnchorRect {
  top: number
  left: number
  width: number
  height: number
}

type Status = "waiting" | "ready"

const MOBILE_BREAKPOINT = 900
const HIGHLIGHT_PADDING = 6
const CARD_GAP = 12
const CARD_WIDTH = 360
const CARD_EST_HEIGHT = 220
const VIEWPORT_MARGIN = 12
const ANCHOR_POLL_MS = 100
export const ANCHOR_WAIT_MS = 5000
/** 화면 이동을 요청한 뒤 이 시간 안에 도착하지 못하면 투어를 끝냄. */
export const ROUTE_WAIT_MS = 5000
const FOCUSABLE_SELECTOR = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

function normalizePath(pathname: string | null): string {
  if (!pathname) return ""
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname
}

function measure(anchor: string | null): AnchorRect | null {
  if (!anchor) return null
  const element = findTourAnchor(anchor)
  if (getTourAnchorState(element) !== "visible" || !element) return null
  const rect = element.getBoundingClientRect()
  return {
    top: rect.top - HIGHLIGHT_PADDING,
    left: rect.left - HIGHLIGHT_PADDING,
    width: rect.width + HIGHLIGHT_PADDING * 2,
    height: rect.height + HIGHLIGHT_PADDING * 2,
  }
}

/** R148: 화면 이동형 단계 투어 오버레이. 단계 화면으로 이동해 앵커가 나타나면 짚고, 언제든 건너뛸 수 있음(FR-001 비차단). */
export function GuidedTour({ step, index, total, onNext, onPrev, onClose, onSkipStep }: GuidedTourProps) {
  const router = useRouter()
  const pathname = normalizePath(usePathname())
  const [status, setStatus] = useState<Status>("waiting")
  const [rect, setRect] = useState<AnchorRect | null>(null)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const cardRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  // 투어 밖 대화상자(기한 지난 지출 모달 등)가 열려 있으면 숨기고 대기함(Radix 모달은 body 클릭·포커스를 막음).
  const [isSuspended, setIsSuspended] = useState(false)
  // 단계마다 경로 이동은 1회만 하고, 도착한 뒤 경로가 바뀌면(뒤로 가기 등) 사용자 이탈로 보고 종료함.
  const pushedIndexRef = useRef<number | null>(null)
  const arrivedIndexRef = useRef<number | null>(null)

  const { route, anchor } = step
  // 단계 판정 effect는 단계·경로가 바뀔 때만 다시 돌고, 콜백은 항상 최신 값을 씀.
  const callbacksRef = useRef({ onClose, onSkipStep, router })
  callbacksRef.current = { onClose, onSkipStep, router }

  useEffect(() => {
    if (pathname !== route) {
      if (arrivedIndexRef.current === index) {
        callbacksRef.current.onClose()
        return
      }
      setStatus("waiting")
      setRect(null)
      if (pushedIndexRef.current !== index) {
        pushedIndexRef.current = index
        callbacksRef.current.router.push(route)
      }
      // 이동 실패·이동 중 뒤로 가기로 도착하지 못하면 대기 화면에 멈추지 않게 끝냄.
      const routeTimer = setTimeout(() => callbacksRef.current.onClose(), ROUTE_WAIT_MS)
      return () => clearTimeout(routeTimer)
    }
    arrivedIndexRef.current = index

    if (anchor === null) {
      setRect(null)
      setStatus("ready")
      return
    }

    setStatus("waiting")
    setRect(null)
    const deadline = Date.now() + ANCHOR_WAIT_MS
    let timer: ReturnType<typeof setInterval> | null = null
    const check = (): boolean => {
      const element = findTourAnchor(anchor)
      const state = getTourAnchorState(element)
      if (state === "visible" && element) {
        element.scrollIntoView?.({ block: "center", inline: "nearest" })
        setViewport({ width: window.innerWidth, height: window.innerHeight })
        setRect(measure(anchor))
        setStatus("ready")
        return true
      }
      if (state === "hidden" || Date.now() >= deadline) {
        callbacksRef.current.onSkipStep()
        return true
      }
      return false
    }
    if (check()) return
    timer = setInterval(() => {
      if (check() && timer) {
        clearInterval(timer)
        timer = null
      }
    }, ANCHOR_POLL_MS)
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [anchor, index, pathname, route])

  useEffect(() => {
    const update = () => setIsSuspended(hasOtherOpenDialog(rootRef.current))
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state", "role"] })
    return () => observer.disconnect()
  }, [])

  // 대기 중 화면이 다시 보이면(모달 닫힘) 카드에 포커스를 줌. 단계 진입 시에도 같음.
  useEffect(() => {
    if (!isSuspended) cardRef.current?.focus()
  }, [isSuspended, status])

  const updateRect = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight })
    setRect(measure(anchor))
  }, [anchor])

  useEffect(() => {
    if (status !== "ready") return
    setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener("resize", updateRect)
    window.addEventListener("scroll", updateRect, true)
    return () => {
      window.removeEventListener("resize", updateRect)
      window.removeEventListener("scroll", updateRect, true)
    }
  }, [status, updateRect])

  const isLast = index >= total - 1
  const isReady = status === "ready"

  useEffect(() => {
    if (isSuspended) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        // 포커스 트랩: 카드 안 버튼 사이에서만 순환함.
        const card = cardRef.current
        if (!card) return
        const focusables = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        if (focusables.length === 0) {
          event.preventDefault()
          card.focus()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement
        if (event.shiftKey && (active === first || active === card || !card.contains(active))) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (active === last || !card.contains(active))) {
          event.preventDefault()
          first.focus()
        }
      } else if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      } else if (event.key === "ArrowRight" && isReady) {
        event.preventDefault()
        onNext()
      } else if (event.key === "ArrowLeft" && isReady && index > 0) {
        event.preventDefault()
        onPrev()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [index, isReady, isSuspended, onClose, onNext, onPrev])

  // 카드 밖으로 빠진 포커스(마우스·스크립트)는 카드로 되돌림.
  useEffect(() => {
    if (isSuspended) return
    const handleFocusIn = (event: FocusEvent) => {
      const card = cardRef.current
      if (card && event.target instanceof Node && !card.contains(event.target)) card.focus()
    }
    document.addEventListener("focusin", handleFocusIn)
    return () => document.removeEventListener("focusin", handleFocusIn)
  }, [isSuspended])

  const isMobile = viewport.width > 0 && viewport.width < MOBILE_BREAKPOINT
  let cardStyle: React.CSSProperties
  if (!rect) {
    cardStyle = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" }
  } else if (isMobile) {
    // 좁은 화면: 아래 고정, 앵커가 화면 아래 절반이면 위 고정.
    const anchorCenter = rect.top + rect.height / 2
    cardStyle = anchorCenter > viewport.height / 2
      ? { left: VIEWPORT_MARGIN, right: VIEWPORT_MARGIN, top: VIEWPORT_MARGIN }
      : { left: VIEWPORT_MARGIN, right: VIEWPORT_MARGIN, bottom: VIEWPORT_MARGIN }
  } else {
    const width = Math.min(CARD_WIDTH, viewport.width - VIEWPORT_MARGIN * 2)
    const left = Math.min(Math.max(rect.left, VIEWPORT_MARGIN), viewport.width - width - VIEWPORT_MARGIN)
    const spaceBelow = viewport.height - (rect.top + rect.height) - CARD_GAP
    const spaceAbove = rect.top - CARD_GAP
    if (spaceBelow >= CARD_EST_HEIGHT) {
      cardStyle = { left, width, top: rect.top + rect.height + CARD_GAP }
    } else if (spaceAbove >= CARD_EST_HEIGHT) {
      cardStyle = { left, width, bottom: viewport.height - rect.top + CARD_GAP }
    } else {
      // 앵커가 화면을 거의 다 차지하면(캘린더 등) 오른쪽 아래 모서리에 겹쳐 표시함.
      cardStyle = { width, right: VIEWPORT_MARGIN * 2, bottom: VIEWPORT_MARGIN * 2 }
    }
  }

  return (
    <div ref={rootRef} className={`fixed inset-0 z-[60]${isSuspended ? " hidden" : ""}`} data-testid="guided-tour" data-suspended={isSuspended ? "true" : undefined}>
      {/* 바깥 클릭을 막는 막. 하이라이트가 있으면 그 바깥 그림자가 화면을 어둡게 함. */}
      <div className={`absolute inset-0 ${rect ? "" : "bg-black/60"}`} aria-hidden="true" />
      {rect && (
        <div
          aria-hidden="true"
          data-testid="guided-tour-highlight"
          className="pointer-events-none absolute rounded-lg ring-2 ring-primary transition-all duration-fast"
          style={{ ...rect, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.6)" }}
        />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-title"
        aria-describedby="guided-tour-body"
        tabIndex={-1}
        className="absolute max-w-[calc(100vw-24px)] rounded-xl border border-line bg-surface p-4 text-content shadow-modal focus:outline-none md:w-[360px]"
        style={cardStyle}
      >
        <p className="text-xs text-content-secondary" data-testid="guided-tour-progress">{`${index + 1} / ${total}`}</p>
        <h2 id="guided-tour-title" className="mt-1 text-base font-semibold">{step.title}</h2>
        {isReady ? (
          <p id="guided-tour-body" className="mt-2 text-sm leading-relaxed text-content-secondary">{step.body}</p>
        ) : (
          <p id="guided-tour-body" role="status" className="mt-2 text-sm text-content-secondary">화면 불러오는 중...</p>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} className="text-content-secondary">
            건너뛰기
          </Button>
          <div className="flex gap-2">
            {index > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={onPrev} disabled={!isReady}>
                이전
              </Button>
            )}
            <Button type="button" size="sm" onClick={onNext} disabled={!isReady}>
              {isLast ? "완료" : "다음"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
