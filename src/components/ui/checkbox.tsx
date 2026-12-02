"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Optional class name for the outer inline wrapper. */
  wrapperClassName?: string
}

/**
 * R130: GachaNote custom checkbox that preserves a real `<input type="checkbox">` for
 * `<label htmlFor>`, keyboard Space, form semantics, and `getByRole("checkbox")` tests.
 */
const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, wrapperClassName, ...props }, ref) => (
    <span className={cn("relative inline-flex h-4 w-4 shrink-0 items-center justify-center align-middle", wrapperClassName)}>
      <input
        ref={ref}
        type="checkbox"
        className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...props}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none flex h-4 w-4 items-center justify-center rounded-[4px] border border-line-control bg-surface-2 text-transparent transition-colors duration-fast peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:opacity-50",
          className,
        )}
      >
        <Check className="h-3 w-3 stroke-[3]" />
      </span>
    </span>
  ),
)
Checkbox.displayName = "Checkbox"

export { Checkbox }
