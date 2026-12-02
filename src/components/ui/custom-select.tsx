"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

import { floatingPortalScrollGuardProps } from "@/components/ui/floating-portal-scroll-guard"
export interface CustomSelectOption {
  value: string
  label: React.ReactNode
  disabled?: boolean
  group?: string
}

export interface CustomSelectChangeEvent {
  target: {
    value: string
    name: string
  }
  currentTarget: {
    value: string
    name: string
  }
}

export interface CustomSelectProps {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  onChange?: (event: CustomSelectChangeEvent) => void
  onValueChange?: (value: string) => void
  options?: readonly CustomSelectOption[]
  children?: React.ReactNode
  placeholder?: string
  disabled?: boolean
  required?: boolean
  size?: "default" | "sm"
  className?: string
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "data-testid"?: string
  /** Any other `data-*` attribute (for example `data-vaul-no-drag`) is forwarded to the trigger button (R130A-REV-003). */
  [dataAttribute: `data-${string}`]: string | undefined
}

interface ParsedOption {
  value: string
  label: React.ReactNode
  disabled: boolean
  group?: string
}

interface FloatingStyle {
  top: number
  left: number
  width: number
  maxHeight: number
}

const VIEWPORT_MARGIN = 8
const POPOVER_GAP = 4
const MAX_LIST_HEIGHT = 260

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(extractText).join("")
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ""
}

function parseOptionsFromChildren(children: React.ReactNode, group?: string): ParsedOption[] {
  const result: ParsedOption[] = []
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    if (child.type === React.Fragment) {
      const fragmentProps = child.props as { children?: React.ReactNode }
      result.push(...parseOptionsFromChildren(fragmentProps.children, group))
      return
    }
    if (child.type === "optgroup") {
      const optgroupProps = child.props as { label?: string; disabled?: boolean; children?: React.ReactNode }
      const nested = parseOptionsFromChildren(optgroupProps.children, optgroupProps.label)
      if (optgroupProps.disabled) {
        result.push(...nested.map((item) => ({ ...item, disabled: true })))
      } else {
        result.push(...nested)
      }
      return
    }
    if (child.type === "option") {
      const optionProps = child.props as {
        value?: string | number
        disabled?: boolean
        children?: React.ReactNode
      }
      const optionValue =
        optionProps.value !== undefined ? String(optionProps.value) : extractText(optionProps.children)
      result.push({
        value: optionValue,
        label: optionProps.children ?? optionValue,
        disabled: Boolean(optionProps.disabled),
        group,
      })
    }
  })
  return result
}

function computeFloatingPosition(triggerEl: HTMLElement): FloatingStyle {
  const rect = triggerEl.getBoundingClientRect()
  const vw = window.innerWidth || 1024
  const vh = window.innerHeight || 768
  const spaceBelow = Math.max(0, vh - rect.bottom - VIEWPORT_MARGIN - POPOVER_GAP)
  const spaceAbove = Math.max(0, rect.top - VIEWPORT_MARGIN - POPOVER_GAP)
  const desiredHeight = MAX_LIST_HEIGHT

  const openBelow = spaceBelow >= desiredHeight || spaceBelow >= spaceAbove
  const maxHeight = Math.min(desiredHeight, Math.max(120, openBelow ? spaceBelow : spaceAbove))
  const top = openBelow
    ? rect.bottom + POPOVER_GAP
    : Math.max(VIEWPORT_MARGIN, rect.top - POPOVER_GAP - maxHeight)

  const maxWidth = Math.max(160, vw - VIEWPORT_MARGIN * 2)
  const width = Math.min(Math.max(rect.width, 160), maxWidth)
  const left = Math.min(Math.max(VIEWPORT_MARGIN, rect.left), Math.max(VIEWPORT_MARGIN, vw - VIEWPORT_MARGIN - width))

  return { top, left, width, maxHeight }
}

function findNextEnabledIndex(items: readonly ParsedOption[], startIndex: number, step: 1 | -1): number {
  if (items.length === 0) return -1
  let idx = startIndex
  for (let count = 0; count < items.length; count += 1) {
    idx = (idx + step + items.length) % items.length
    if (!items[idx].disabled) return idx
  }
  return -1
}

function findFirstEnabledIndex(items: readonly ParsedOption[]): number {
  return items.findIndex((item) => !item.disabled)
}

function findLastEnabledIndex(items: readonly ParsedOption[]): number {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    if (!items[i].disabled) return i
  }
  return -1
}

/**
 * R130: GachaNote themed dropdown replacement for native `<select>`.
 * Supports empty string (`value=""`), `<option>`/`<optgroup>` JSX children or `options` array,
 * floating portal above Radix `Dialog`, keyboard navigation, and a native `change` bridge for tests.
 */
const CustomSelect = React.forwardRef<HTMLButtonElement, CustomSelectProps>(
  (
    {
      id,
      name = "",
      value,
      defaultValue,
      onChange,
      onValueChange,
      options,
      children,
      placeholder = "선택",
      disabled = false,
      required = false,
      size = "default",
      className,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      "data-testid": dataTestId,
      ...rest
    },
    forwardedRef,
  ) => {
    const items = React.useMemo<ParsedOption[]>(() => {
      if (options) {
        return options.map((opt) => ({
          value: opt.value,
          label: opt.label,
          disabled: Boolean(opt.disabled),
          group: opt.group,
        }))
      }
      return parseOptionsFromChildren(children)
    }, [options, children])

    const isControlled = value !== undefined
    const [uncontrolledValue, setUncontrolledValue] = React.useState<string>(
      () => defaultValue ?? items[0]?.value ?? "",
    )
    const currentValue = isControlled ? value : uncontrolledValue

    const [open, setOpen] = React.useState(false)
    const [activeIndex, setActiveIndex] = React.useState(-1)
    const [floatingStyle, setFloatingStyle] = React.useState<FloatingStyle>({
      top: 0,
      left: 0,
      width: 200,
      maxHeight: MAX_LIST_HEIGHT,
    })

    const listboxId = React.useId()
    const dataAttributes = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("data-")))
    const triggerRef = React.useRef<HTMLButtonElement | null>(null)
    const popoverRef = React.useRef<HTMLDivElement | null>(null)
    const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([])

    const setTriggerRefs = React.useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node
        if (typeof forwardedRef === "function") {
          forwardedRef(node)
        } else if (forwardedRef) {
          forwardedRef.current = node
        }
      },
      [forwardedRef],
    )

    const onChangeRef = React.useRef(onChange)
    const onValueChangeRef = React.useRef(onValueChange)
    onChangeRef.current = onChange
    onValueChangeRef.current = onValueChange

    const commitValue = React.useCallback(
      (nextValue: string) => {
        if (!isControlled) {
          setUncontrolledValue(nextValue)
        }
        onValueChangeRef.current?.(nextValue)
        onChangeRef.current?.({
          target: { value: nextValue, name },
          currentTarget: { value: nextValue, name },
        })
      },
      [isControlled, name],
    )

    // Keep native `fireEvent.change(getByLabelText(...), { target: { value } })` tests working without OS `<select>`.
    React.useEffect(() => {
      const el = triggerRef.current
      if (!el) return
      const handleNativeChange = (event: Event) => {
        if (disabled) return
        const target = event.target as HTMLButtonElement | null
        if (target && typeof target.value === "string") {
          commitValue(target.value)
        }
      }
      el.addEventListener("change", handleNativeChange)
      return () => {
        el.removeEventListener("change", handleNativeChange)
      }
    }, [commitValue, disabled])

    const updatePosition = React.useCallback(() => {
      if (!triggerRef.current) return
      setFloatingStyle(computeFloatingPosition(triggerRef.current))
    }, [])

    const openMenu = React.useCallback(() => {
      if (disabled) return
      const selectedIdx = items.findIndex((item) => item.value === currentValue && !item.disabled)
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : findFirstEnabledIndex(items))
      updatePosition()
      setOpen(true)
    }, [currentValue, disabled, items, updatePosition])

    const closeMenu = React.useCallback((returnFocus = false) => {
      setOpen(false)
      if (returnFocus) {
        triggerRef.current?.focus()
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
        if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
        closeMenu(false)
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          closeMenu(true)
        } else if (event.key === "ArrowDown") {
          event.preventDefault()
          setActiveIndex((prev) =>
            prev < 0 ? findFirstEnabledIndex(items) : findNextEnabledIndex(items, prev, 1),
          )
        } else if (event.key === "ArrowUp") {
          event.preventDefault()
          setActiveIndex((prev) =>
            prev < 0 ? findLastEnabledIndex(items) : findNextEnabledIndex(items, prev, -1),
          )
        } else if (event.key === "Home") {
          event.preventDefault()
          setActiveIndex(findFirstEnabledIndex(items))
        } else if (event.key === "End") {
          event.preventDefault()
          setActiveIndex(findLastEnabledIndex(items))
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          if (activeIndex >= 0 && items[activeIndex] && !items[activeIndex].disabled) {
            commitValue(items[activeIndex].value)
            closeMenu(true)
          }
        } else if (event.key === "Tab") {
          closeMenu(false)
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
    }, [activeIndex, closeMenu, commitValue, items, open, updatePosition])

    React.useEffect(() => {
      if (!open || activeIndex < 0) return
      optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" })
    }, [open, activeIndex])

    const selectedItem = items.find((item) => item.value === currentValue)

    const handleTriggerKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
      if (disabled || open) return
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        openMenu()
      }
    }

    const portalContent =
      open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              id={listboxId}
              role="listbox"
              data-gachanote-floating-portal="true"
              {...floatingPortalScrollGuardProps}
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              style={{
                top: `${floatingStyle.top}px`,
                left: `${floatingStyle.left}px`,
                width: `${floatingStyle.width}px`,
                maxHeight: `${floatingStyle.maxHeight}px`,
              }}
              className="pointer-events-auto fixed z-[80] overflow-y-auto rounded-lg border border-line bg-surface p-1 text-content shadow-modal"
            >
              {items.length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-content-muted">선택 항목 없음</div>
              ) : (
                items.map((item, index) => {
                  const isSelected = item.value === currentValue
                  const isActive = index === activeIndex
                  const showGroupHeader = item.group !== undefined && item.group !== items[index - 1]?.group

                  return (
                    <React.Fragment key={`${item.group ?? ""}:${item.value}:${index}`}>
                      {showGroupHeader && (
                        <div
                          role="presentation"
                          className="px-2.5 pb-1 pt-2 text-[11px] font-semibold text-content-muted first:pt-1"
                        >
                          {item.group}
                        </div>
                      )}
                      <button
                        ref={(node) => {
                          optionRefs.current[index] = node
                        }}
                        id={`${listboxId}-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={item.disabled || undefined}
                        disabled={item.disabled}
                        onMouseEnter={() => {
                          if (!item.disabled) setActiveIndex(index)
                        }}
                        onMouseDown={(event) => {
                          // Prevent losing focus inside Radix Dialog while clicking an option.
                          event.preventDefault()
                        }}
                        onClick={() => {
                          if (item.disabled) return
                          commitValue(item.value)
                          closeMenu(true)
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors duration-fast",
                          isActive && !item.disabled && "bg-surface-2",
                          isSelected && "font-semibold text-primary",
                          item.disabled && "cursor-not-allowed opacity-45",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />}
                      </button>
                    </React.Fragment>
                  )
                })
              )}
            </div>,
            document.body,
          )
        : null

    return (
      <>
        <button
          ref={setTriggerRefs}
          id={id}
          name={name || undefined}
          type="button"
          role="combobox"
          value={currentValue}
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={open && activeIndex >= 0 && activeIndex < items.length ? `${listboxId}-option-${activeIndex}` : undefined}
          aria-required={required || undefined}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          data-testid={dataTestId}
          {...dataAttributes}
          onClick={() => {
            if (open) closeMenu(false)
            else openMenu()
          }}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            "flex w-full min-w-0 items-center justify-between gap-2 rounded-md border border-line-control bg-surface-2 px-3 text-left text-content ring-offset-background transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            size === "sm" ? "h-8 py-1 text-xs" : "h-10 py-2 text-sm",
            className,
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selectedItem && "text-content-muted")}>
            {selectedItem ? selectedItem.label : placeholder}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-content-secondary transition-transform duration-fast",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
        {portalContent}
      </>
    )
  },
)
CustomSelect.displayName = "CustomSelect"

export { CustomSelect }
