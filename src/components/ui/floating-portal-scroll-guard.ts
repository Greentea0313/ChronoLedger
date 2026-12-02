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
