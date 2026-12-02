"use client"

import * as React from "react"
import { Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface FileUploadFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  buttonLabel?: string
  placeholder?: string
  /** Optional controlled file name display (overrides internal selected file name). */
  fileName?: string | null
  /** Optional key passed to the hidden `<input type="file">` to force reset/remount. */
  inputKey?: React.Key
  wrapperClassName?: string
}

/**
 * R130: GachaNote custom file upload field keeping an accessible hidden `<input type="file">`
 * so `aria-label`, `accept`, `disabled`, and `fireEvent.change` tests keep working seamlessly.
 */
const FileUploadField = React.forwardRef<HTMLInputElement, FileUploadFieldProps>(
  (
    {
      buttonLabel = "파일 선택",
      placeholder = "선택된 파일 없음",
      fileName,
      inputKey,
      wrapperClassName,
      className,
      disabled,
      onChange,
      "aria-label": ariaLabel = "파일 선택",
      ...props
    },
    forwardedRef,
  ) => {
    const internalRef = React.useRef<HTMLInputElement | null>(null)
    const [selectedName, setSelectedName] = React.useState<string | null>(null)

    React.useEffect(() => {
      setSelectedName(null)
    }, [inputKey])

    const setRefs = React.useCallback(
      (node: HTMLInputElement | null) => {
        internalRef.current = node
        if (typeof forwardedRef === "function") {
          forwardedRef(node)
        } else if (forwardedRef) {
          forwardedRef.current = node
        }
      },
      [forwardedRef],
    )

    const handleChange: React.ChangeEventHandler<HTMLInputElement> = (event) => {
      const picked = event.target.files?.[0]
      setSelectedName(picked ? picked.name : null)
      onChange?.(event)
    }

    const shownName = fileName !== undefined ? fileName : selectedName

    return (
      <div
        className={cn(
          "flex min-h-10 w-full items-center gap-2 rounded-md border border-line-control bg-surface-2 px-2.5 py-1.5 text-sm text-content",
          disabled && "opacity-50",
          wrapperClassName,
        )}
      >
        <input
          key={inputKey}
          ref={setRefs}
          type="file"
          aria-label={ariaLabel}
          disabled={disabled}
          onChange={handleChange}
          className={cn("sr-only", className)}
          {...props}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => internalRef.current?.click()}
          className="h-7 shrink-0 px-2.5 text-xs"
        >
          <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {buttonLabel}
        </Button>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-xs",
            shownName ? "text-content" : "text-content-muted",
          )}
        >
          {shownName || placeholder}
        </span>
      </div>
    )
  },
)
FileUploadField.displayName = "FileUploadField"

export { FileUploadField }
