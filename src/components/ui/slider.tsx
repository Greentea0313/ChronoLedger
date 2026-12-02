"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type SliderProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">

/**
 * R130: GachaNote themed range slider styled via `.gachanote-slider` in globals.css
 * with dynamic `--slider-progress` fill.
 */
const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  ({ className, style, min = 0, max = 100, value, defaultValue, ...props }, ref) => {
    const numericMin = Number(min)
    const numericMax = Number(max)
    const rawValue = value !== undefined ? Number(value) : defaultValue !== undefined ? Number(defaultValue) : numericMin
    const span = numericMax - numericMin
    const progress =
      Number.isFinite(rawValue) && Number.isFinite(span) && span > 0
        ? Math.min(100, Math.max(0, ((rawValue - numericMin) / span) * 100))
        : 0

    return (
      <input
        ref={ref}
        type="range"
        min={min}
        max={max}
        value={value}
        defaultValue={defaultValue}
        style={{
          ...style,
          ["--slider-progress" as string]: `${progress}%`,
        }}
        className={cn("gachanote-slider w-full", className)}
        {...props}
      />
    )
  },
)
Slider.displayName = "Slider"

export { Slider }
