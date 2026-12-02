"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react"
import { getKstToday } from "@/lib/dashboard-date"
import { cn } from "@/lib/utils"

import { floatingPortalScrollGuardProps } from "@/components/ui/floating-portal-scroll-guard"
export interface DatePickerChangeEvent {
  target: {
    value: string
    name: string
  }
  currentTarget: {
    value: string
    name: string
  }
}

export interface DatePickerProps {
  id?: string
  name?: string
  value?: string
  onChange?: (event: DatePickerChangeEvent) => void
  onValueChange?: (value: string) => void
  min?: string
  max?: string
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

interface CalendarCell {
  date: string
  day: number
  inCurrentMonth: boolean
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const VIEWPORT_MARGIN = 8
const POPOVER_GAP = 4
const POPOVER_WIDTH = 280
const POPOVER_ESTIMATED_HEIGHT = 328

export function isValidIsoDate(raw: string): boolean {
  const match = ISO_DATE_PATTERN.exec(raw)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const check = new Date(Date.UTC(year, month - 1, day))
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  )
}

function isDateWithinRange(date: string, min?: string, max?: string): boolean {
  if (min && isValidIsoDate(min) && date < min) return false
  if (max && isValidIsoDate(max) && date > max) return false
  return true
}

function parseYearMonth(date: string): { year: number; month: number } {
  if (isValidIsoDate(date)) {
    return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) }
  }
  const today = getKstToday()
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }
}

function formatDateYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const startDate = new Date(Date.UTC(year, month - 1, 1 - firstDayOfWeek))
  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i += 1) {
    const current = new Date(startDate.getTime() + i * 86_400_000)
    const y = current.getUTCFullYear()
    const m = current.getUTCMonth() + 1
    const d = current.getUTCDate()
    cells.push({
      date: formatDateYmd(y, m, d),
      day: d,
      inCurrentMonth: y === year && m === month,
    })
  }
  return cells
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
 * R130: GachaNote hybrid DatePicker (`type="text"` YYYY-MM-DD direct typing + custom calendar popover).
 * Never uses native `<input type="date">` so OS date popups cannot appear.
 */
const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  (
    {
      id,
      name = "",
      value = "",
      onChange,
      onValueChange,
      min,
      max,
      disabled = false,
      required = false,
      placeholder = "YYYY-MM-DD",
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
    const [view, setView] = React.useState(() => parseYearMonth(value))
    const [coords, setCoords] = React.useState({ top: 0, left: 0 })

    const containerRef = React.useRef<HTMLDivElement | null>(null)
    const inputRef = React.useRef<HTMLInputElement | null>(null)
    const popoverRef = React.useRef<HTMLDivElement | null>(null)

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
      if (isValidIsoDate(value)) {
        setView(parseYearMonth(value))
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

    const openCalendar = React.useCallback(() => {
      if (disabled) return
      setView(parseYearMonth(isValidIsoDate(draft) ? draft : value))
      updatePosition()
      setOpen(true)
    }, [disabled, draft, updatePosition, value])

    const closeCalendar = React.useCallback((returnFocus = false) => {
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

      const handleOutside = (event: Event) => {
        const target = event.target as Node | null
        if (!target) return
        if (containerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
        closeCalendar(false)
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          closeCalendar(true)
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
    }, [closeCalendar, open, updatePosition])

    const handleInputChange: React.ChangeEventHandler<HTMLInputElement> = (event) => {
      const next = event.target.value
      setDraft(next)
      if (next === "") {
        emitChange("")
        return
      }
      if (isValidIsoDate(next) && isDateWithinRange(next, min, max)) {
        setView(parseYearMonth(next))
        emitChange(next)
      }
    }

    const handleBlur = () => {
      if (draft === "") {
        if (value !== "") emitChange("")
        return
      }
      if (!isValidIsoDate(draft) || !isDateWithinRange(draft, min, max)) {
        setDraft(value)
      }
    }

    const handleSelectDate = (date: string) => {
      if (!isDateWithinRange(date, min, max)) return
      setDraft(date)
      emitChange(date)
      closeCalendar(true)
    }

    const today = getKstToday()
    const isTodaySelectable = isDateWithinRange(today, min, max)
    const cells = React.useMemo(() => buildMonthGrid(view.year, view.month), [view.year, view.month])

    const stepMonth = (delta: -1 | 1) => {
      setView((prev) => {
        const nextMonth = prev.month + delta
        if (nextMonth < 1) return { year: prev.year - 1, month: 12 }
        if (nextMonth > 12) return { year: prev.year + 1, month: 1 }
        return { year: prev.year, month: nextMonth }
      })
    }

    const portal =
      open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="날짜 선택"
              data-gachanote-floating-portal="true"
              {...floatingPortalScrollGuardProps}
              style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${POPOVER_WIDTH}px`,
              }}
              onMouseDown={(event) => {
                // Keep focus inside Radix Dialog when clicking calendar buttons.
                event.preventDefault()
              }}
              className="pointer-events-auto fixed z-[80] rounded-lg border border-line bg-surface p-3 text-content shadow-modal"
            >
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="이전 달"
                  onClick={() => stepMonth(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface-2 text-content hover:border-line-control"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="text-sm font-semibold text-content">{`${view.year}년 ${view.month}월`}</span>
                <button
                  type="button"
                  aria-label="다음 달"
                  onClick={() => stepMonth(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface-2 text-content hover:border-line-control"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold">
                {WEEKDAYS.map((dayLabel, idx) => (
                  <span
                    key={dayLabel}
                    className={cn(
                      "py-1",
                      idx === 0 ? "text-danger" : idx === 6 ? "text-info" : "text-content-muted",
                    )}
                  >
                    {dayLabel}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((cell) => {
                  const outOfRange = !isDateWithinRange(cell.date, min, max)
                  const isSelected = cell.date === value
                  const isToday = cell.date === today
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={outOfRange}
                      aria-label={cell.date}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectDate(cell.date)}
                      className={cn(
                        "flex h-8 w-full items-center justify-center rounded-md text-xs transition-colors duration-fast",
                        isSelected
                          ? "bg-primary font-bold text-primary-foreground"
                          : cell.inCurrentMonth
                            ? "text-content hover:bg-surface-2"
                            : "text-content-muted/50 hover:bg-surface-2",
                        isToday && !isSelected && "border border-primary/60 font-semibold",
                        outOfRange && "cursor-not-allowed opacity-35 hover:bg-transparent",
                      )}
                    >
                      {cell.day}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                <button
                  type="button"
                  disabled={!isTodaySelectable}
                  onClick={() => handleSelectDate(today)}
                  className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-content hover:border-line-control disabled:cursor-not-allowed disabled:opacity-45"
                >
                  오늘
                </button>
                {!required && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft("")
                      emitChange("")
                      closeCalendar(true)
                    }}
                    className="rounded-md px-2 py-1 text-xs text-content-secondary hover:bg-surface-2 hover:text-content"
                  >
                    지우기
                  </button>
                )}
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
            if (!open) openCalendar()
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
          aria-label="달력 열기"
          aria-expanded={open}
          onClick={() => {
            if (open) closeCalendar(false)
            else openCalendar()
          }}
          className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-md text-content-secondary hover:bg-surface hover:text-content disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
        </button>
        {portal}
      </div>
    )
  },
)
DatePicker.displayName = "DatePicker"

export { DatePicker }
