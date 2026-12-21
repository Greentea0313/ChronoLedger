"use client"

import { useEffect } from "react"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

/** R154: value of `html[data-tone]` that switches globals.css to the adjusted dark/light tone tokens. */
export const DEFAULT_TONE_V2 = "v2"

/** Marks the document while mounted; renders nothing and adds no listeners. */
function DefaultToneAttribute() {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.tone = DEFAULT_TONE_V2
    return () => {
      delete root.dataset.tone
    }
  }, [])
  return null
}

/** R154 beta (R149 D9): the adjusted default tone applies only while the beta gate is on. */
export function DefaultToneMount() {
  return (
    <BetaFeatureGate feature="default-tone-v2">
      <DefaultToneAttribute />
    </BetaFeatureGate>
  )
}
