"use client"

import { Component, type ErrorInfo, type ReactNode } from "react"
import { isBetaFeatureGraduated, type BetaFeatureId } from "@/lib/beta-features"
import { reportClientError } from "@/lib/error-reporter"
import { useBetaFeatures } from "@/lib/use-beta-features"

class BetaErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[R149] 베타 기능 오류로 숨김 처리함:", error, info.componentStack)
    reportClientError(error) // R164: hidden failures are otherwise invisible
  }

  render() {
    // R153-CREV-001: a feature that is the whole screen body passes `fallback` so a failure shows the alpha version, not a blank.
    return this.state.failed ? <>{this.props.fallback ?? null}</> : this.props.children
  }
}

interface BetaFeatureGateProps {
  /** Registry ID in src/lib/beta-features.json (R149 D10). */
  feature: BetaFeatureId
  children: ReactNode
  /** Rendered when beta features are off (e.g. a redirect for a beta-only page) and when the children throw. */
  fallback?: ReactNode
}

/**
 * R149 D9: the only way to show a beta feature. Children mount only while beta features are on, and an
 * error thrown inside them renders nothing instead of taking down the surrounding alpha screen.
 * R149 D10: a feature whose registry status is "alpha" has graduated and renders for everyone.
 */
export function BetaFeatureGate({ feature, children, fallback = null }: BetaFeatureGateProps) {
  const enabled = useBetaFeatures()
  if (!enabled && !isBetaFeatureGraduated(feature)) return <>{fallback}</>
  return <BetaErrorBoundary fallback={fallback}>{children}</BetaErrorBoundary>
}
