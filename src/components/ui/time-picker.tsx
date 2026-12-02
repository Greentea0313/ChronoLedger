"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"

import { floatingPortalScrollGuardProps } from "@/components/ui/floating-portal-scroll-guard"
export interface TimePickerChangeEvent {
  target: {
    value: string
    name: string
  }
  currentTarget: {
    value: string
    name: string
  }
}

export interface TimePickerProps {
  id?: string
  name?: string
  value?: string
  onChange?: (event: TimePickerChangeEvent) => void
  onValueChange?: (value: string) => void
  disabled?: boolean
  required?: boolean
  placeholder?: string
  className?: string
  inputClassName?: string
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "data-testid"?: string
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))
const QUICK_MINUTES = ["00", "30"] as const
const VIEWPORT_MARGIN = 8
const POPOVER_GAP = 4
const POPOVER_WIDTH = 228
const POPOVER_ESTIMATED_HEIGHT = 276

export function isValidTimeString(raw: string): boolean {
  return TIME_PATTERN.test(raw)
}

function parseTimeParts(value: string): { hour: string; minute: string } {
  const match = TIME_PATTERN.exec(value)
  if (!match) return { hour: "00", minute: "00" }
  return { hour: match[1], minute: match[2] }
}

function computePopoverCoords(anchorEl: HTMLElement): { top: number; left: number } {
  const rect = anchorEl.getBoundingClientRect()
  const vw = window.innerWidth || 1024
  const vh = window.innerHeight || 768
  const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN - POPOVER_GAP
  const spaceAbove = rect.top - VIEWPORT_MARGIN - POPOVER_GAP
  const openBelow = spaceBelow >= POPOVER_ESTIMATED_HEIGHT || spaceBelow >= spaceAbove
  const top = openBelow
    ? rect.bottom + POPOVER_GAP
    : Math.max(VIEWPORT_MARGIN, rect.top - POPOVER_GAP - POPOVER_ESTIMATED_HEIGHT)
  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, rect.left),
    Math.max(VIEWPORT_MARGIN, vw - VIEWPORT_MARGIN - POPOVER_WIDTH),
  )
  return { top, left }
}

/**
 * R130: GachaNote hybrid TimePicker (`type="text"` HH:MM direct typing + 2-column hour/minute popover).
 * Never uses native `<input type="time">` so OS time spin popups cannot appear.
 */
const TimePicker = React.forwardRef<HTMLInputElement, TimePickerProps>(
  (
    {
      id,
      name = "",
      value = "",
      onChange,
      onValueChange,
      disabled = false,
      required = false,
      placeholder = "HH:MM",
      className,
      inputClassName,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      "data-testid": dataTestId,
    },
    forwardedRef,
  ) => {
    const [draft, setDraft] = React.useState(value)
    const [open, setOpen] = React.useState(false)
    const [selectedHour, setSelectedHour] = React.useState(() => parseTimeParts(value).hour)
    const [selectedMinute, setSelectedMinute] = React.useState(() => parseTimeParts(value).minute)
    const [coords, setCoords] = React.useState({ top: 0, left: 0 })

    const containerRef = React.useRef<HTMLDivElement | null>(null)
    const inputRef = React.useRef<HTMLInputElement | null>(null)
    const popoverRef = React.useRef<HTMLDivElement | null>(null)
    const activeHourRef = React.useRef<HTMLButtonElement | null>(null)
    const activeMinuteRef = React.useRef<HTMLButtonElement | null>(null)

    const setInputRefs = React.useCallback(
      (node: HTMLInputElement | null) => {
        inputRef.current = node
        if (typeof forwardedRef === "function") {
          forwardedRef(node)
        } else if (forwardedRef) {
          forwardedRef.current = node
        }
      },
      [forwardedRef],
    )

    React.useEffect(() => {
      setDraft(value)
      if (isValidTimeString(value)) {
        const parts = parseTimeParts(value)
        setSelectedHour(parts.hour)
        setSelectedMinute(parts.minute)
      }
    }, [value])

    const emitChange = React.useCallback(
      (nextValue: string) => {
        onValueChange?.(nextValue)
        onChange?.({
          target: { value: nextValue, name },
          currentTarget: { value: nextValue, name },
        })
      },
      [name, onChange, onValueChange],
    )

    const updatePosition = React.useCallback(() => {
      if (!containerRef.current) return
      setCoords(computePopoverCoords(containerRef.current))
    }, [])

    const openPicker = React.useCallback(() => {
      if (disabled) return
      const parts = parseTimeParts(isValidTimeString(draft) ? draft : value)
      setSelectedHour(parts.hour)
      setSelectedMinute(parts.minute)
      updatePosition()
      setOpen(true)
    }, [disabled, draft, updatePosition, value])

    const closePicker = React.useCallback((returnFocus = false) => {
      setOpen(false)
      if (returnFocus) {
        inputRef.current?.focus()
      }
    }, [])

    React.useLayoutEffect(() => {
      if (!open) return
      updatePosition()
    }, [open, updatePosition])

    React.useEffect(() => {
      if (!open) return
      activeHourRef.current?.scrollIntoView?.({ block: "nearest" })
      activeMinuteRef.current?.scrollIntoView?.({ block: "nearest" })
    }, [open])

    React.useEffect(() => {
      if (!open) return

      const handleOutside = (event: Event) => {
        const target = event.target as Node | null
        if (!target) return
        if (containerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
        closePicker(false)
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          closePicker(true)
        }
      }

      const handleScroll = (event: Event) => {
        if (popoverRef.current && event.target instanceof Node && popoverRef.current.contains(event.target)) {
          return
        }
        updatePosition()
      }

      document.addEventListener("pointerdown", handleOutside, true)
      document.addEventListener("mousedown", handleOutside, true)
      document.addEventListener("keydown", handleKeyDown, true)
      window.addEventListener("resize", updatePosition)
      window.addEventListener("scroll", handleScroll, true)

      return () => {
        document.removeEventListener("pointerdown", handleOutside, true)
        document.removeEventListener("mousedown", handleOutside, true)
        document.removeEventListener("keydown", handleKeyDown, true)
        window.removeEventListener("resize", updatePosition)
        window.removeEventListener("scroll", handleScroll, true)
      }
    }, [closePicker, open, updatePosition])

    const handleInputChange: React.ChangeEventHandler<HTMLInputElement> = (event) => {
      const next = event.target.value
      setDraft(next)
      if (next === "") {
        emitChange("")
        return
      }
      if (isValidTimeString(next)) {
        const parts = parseTimeParts(next)
        setSelectedHour(parts.hour)
        setSelectedMinute(parts.minute)
        emitChange(next)
      }
    }

    const handleBlur = () => {
      if (draft === "") {
        if (value !== "") emitChange("")
        return
      }
      if (!isValidTimeString(draft)) {
        setDraft(value)
      }
    }

    const applyParts = (hour: string, minute: string) => {
      const formatted = `${hour}:${minute}`
      setSelectedHour(hour)
      setSelectedMinute(minute)
      setDraft(formatted)
      emitChange(formatted)
    }

    const portal =
      open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="시각 선택"
              data-gachanote-floating-portal="true"
              {...floatingPortalScrollGuardProps}
              style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${POPOVER_WIDTH}px`,
              }}
              onMouseDown={(event) => {
                // Keep focus inside Radix Dialog while selecting time options.
                event.preventDefault()
              }}
              className="pointer-events-auto fixed z-[80] rounded-lg border border-line bg-surface p-2.5 text-content shadow-modal"
            >
              <div className="mb-2 flex items-center justify-between gap-1.5 border-b border-line pb-2">
                <span className="text-xs font-semibold tabular-nums text-primary">{`${selectedHour}:${selectedMinute}`}</span>
                <div className="flex items-center gap-1">
                  {QUICK_MINUTES.map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => applyParts(selectedHour, min)}
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors duration-fast",
                        selectedMinute === min
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-line bg-surface-2 text-content-secondary hover:border-line-control hover:text-content",
                      )}
                    >
                      {`${min}분`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-center text-[11px] font-semibold text-content-muted">시</div>
                  <div
                    role="listbox"
                    aria-label="시 선택"
                    className="h-40 overflow-y-auto rounded-md border border-line bg-surface-2 p-1"
                  >
                    {HOURS.map((hour) => {
                      const active = hour === selectedHour
                      return (
                        <button
                          key={hour}
                          ref={active ? activeHourRef : undefined}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => applyParts(hour, selectedMinute)}
                          className={cn(
                            "block w-full rounded px-2 py-1 text-center text-xs tabular-nums transition-colors duration-fast",
                            active
                              ? "bg-primary font-bold text-primary-foreground"
                              : "text-content hover:bg-surface",
                          )}
                        >
                          {hour}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-center text-[11px] font-semibold text-content-muted">분</div>
                  <div
                    role="listbox"
                    aria-label="분 선택"
                    className="h-40 overflow-y-auto rounded-md border border-line bg-surface-2 p-1"
                  >
                    {MINUTES.map((minute) => {
                      const active = minute === selectedMinute
                      return (
                        <button
                          key={minute}
                          ref={active ? activeMinuteRef : undefined}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => applyParts(selectedHour, minute)}
                          className={cn(
                            "block w-full rounded px-2 py-1 text-center text-xs tabular-nums transition-colors duration-fast",
                            active
                              ? "bg-primary font-bold text-primary-foreground"
                              : "text-content hover:bg-surface",
                          )}
                        >
                          {minute}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                {!required ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft("")
                      emitChange("")
                      closePicker(true)
                    }}
                    className="rounded-md px-2 py-1 text-xs text-content-secondary hover:bg-surface-2 hover:text-content"
                  >
                    지우기
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => {
                    applyParts(selectedHour, selectedMinute)
                    closePicker(true)
                  }}
                  className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  확인
                </button>
              </div>
            </div>,
            document.body,
          )
        : null

    return (
      <div ref={containerRef} className={cn("relative flex w-full items-center", className)}>
        <input
          ref={setInputRefs}
          id={id}
          name={name || undefined}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={draft}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          data-testid={dataTestId}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onClick={() => {
            if (!open) openPicker()
          }}
          className={cn(
            "flex h-10 w-full min-w-0 rounded-md border border-line-control bg-surface-2 py-2 pl-3 pr-9 text-sm text-content ring-offset-background transition-colors duration-fast placeholder:text-content-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            inputClassName,
          )}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="시각 선택 열기"
          aria-expanded={open}
          onClick={() => {
            if (open) closePicker(false)
            else openPicker()
          }}
          className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-md text-content-secondary hover:bg-surface hover:text-content disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
        </button>
        {portal}
      </div>
    )
  },
)
TimePicker.displayName = "TimePicker"

export { TimePicker }
