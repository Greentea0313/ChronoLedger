"use client"

import { Component, type ErrorInfo, type ReactNode } from "react"
import { useBetaFeatures } from "@/lib/use-beta-features"

class BetaErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[R149] 베타 기능 오류로 숨김 처리함:", error, info.componentStack)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

interface BetaFeatureGateProps {
  children: ReactNode
  /** Rendered when beta features are off (e.g. a redirect for a beta-only page). */
  fallback?: ReactNode
}

/**
 * R149 D9: the only way to show a beta feature. Children mount only while beta features are on, and an
 * error thrown inside them renders nothing instead of taking down the surrounding alpha screen.
 */
export function BetaFeatureGate({ children, fallback = null }: BetaFeatureGateProps) {
  const enabled = useBetaFeatures()
  if (!enabled) return <>{fallback}</>
  return <BetaErrorBoundary>{children}</BetaErrorBoundary>
}
