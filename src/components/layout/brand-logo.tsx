"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

export const BRAND_NAME = "가챠노트"

// Wordmark measured with A2Z Black at font-size 100 (ink: x -5..393, baseline 100, ascent 87, descent 14).
const VIEW_BOX = "-6 12 400 103"
const TEXT_PROPS = {
  x: 0,
  y: 100,
  fontFamily: '"A2Z", ui-sans-serif, system-ui, sans-serif',
  fontWeight: 900,
  fontSize: 100,
  letterSpacing: -2,
} as const

/**
 * Brand wordmark with the inline-highlight inner outline (design decision 2026-12-01, option A).
 * Strokes are clipped to the glyphs, so only their inner half shows: a white line 2 units thick,
 * 2.5 units in from the edge. The logo keeps the plain text's size and spacing.
 */
export function BrandLogo({ className }: { className?: string }) {
  const clipId = `brand-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  return (
    <svg
      viewBox={VIEW_BOX}
      role="img"
      aria-label={BRAND_NAME}
      className={cn("inline-block h-[1.03em] w-auto align-middle", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id={clipId}>
          <text {...TEXT_PROPS}>{BRAND_NAME}</text>
        </clipPath>
      </defs>
      <text {...TEXT_PROPS} className="fill-primary">
        {BRAND_NAME}
      </text>
      <g clipPath={`url(#${clipId})`} fill="none" strokeLinejoin="miter">
        <text {...TEXT_PROPS} stroke="#ffffff" strokeOpacity={0.9} strokeWidth={9}>
          {BRAND_NAME}
        </text>
        <text {...TEXT_PROPS} className="stroke-primary" strokeWidth={5}>
          {BRAND_NAME}
        </text>
      </g>
    </svg>
  )
}
