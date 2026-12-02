import type * as React from "react"

/**
 * R130A-REV-001: Radix `Dialog` locks body scrolling with `react-remove-scroll`, which listens for `wheel`/`touchmove` on
 * `document` and calls `preventDefault()` for any event raised outside the Dialog's own DOM shard. Floating popovers
 * (`CustomSelect`, `DatePicker`, `TimePicker`) are portaled into `document.body`, so their own scrolling would be blocked.
 *
 * Spread these handlers onto the popover root: stopping propagation keeps the event from reaching that document-level
 * listener, while the popover's native scrolling (no `preventDefault`) and the Dialog's lock for everything else stay intact.
 */
export const floatingPortalScrollGuardProps = {
  onWheel: (event: React.WheelEvent<HTMLElement>) => event.stopPropagation(),
  onTouchMove: (event: React.TouchEvent<HTMLElement>) => event.stopPropagation(),
} as const

export interface FloatingPopoverPosition {
  top?: number
  bottom?: number
  left: number
  width: number
  maxHeight: number
}

export function isAnchorOffscreen(anchorEl: HTMLElement): boolean {
  const rect = anchorEl.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return false
  const vh = window.innerHeight || 768
  return rect.bottom < 0 || rect.top > vh
}

/**
 * Anchors a fixed-position portal popover below or above its trigger.
 * When opening above, uses `bottom` instead of `top` so shorter popovers stay flush above the trigger.
 */
export function computeFloatingPopoverPosition(
  anchorEl: HTMLElement,
  options: {
    desiredHeight: number
    width?: number
    minWidth?: number
    minHeight?: number
    gap?: number
    margin?: number
    placement?: "auto" | "bottom"
  },
): FloatingPopoverPosition {
  const gap = options.gap ?? 4
  const margin = options.margin ?? 8
  const minHeight = options.minHeight ?? 120
  const placement = options.placement ?? "auto"
  const rect = anchorEl.getBoundingClientRect()
  const vw = window.innerWidth || 1024
  const vh = window.innerHeight || 768

  const spaceBelow = Math.max(0, vh - rect.bottom - margin - gap)
  const spaceAbove = Math.max(0, rect.top - margin - gap)
  const openBelow = placement === "bottom" ? true : spaceBelow >= options.desiredHeight || spaceBelow >= spaceAbove
  const maxHeight = Math.min(options.desiredHeight, Math.max(minHeight, openBelow ? spaceBelow : spaceAbove))

  const maxWidth = Math.max(160, vw - margin * 2)
  const width = options.width ?? Math.min(Math.max(rect.width, options.minWidth ?? 160), maxWidth)
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, vw - margin - width))

  if (openBelow) {
    return { top: rect.bottom + gap, left, width, maxHeight }
  }
  return { bottom: Math.max(margin, vh - rect.top + gap), left, width, maxHeight }
}
