"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: "confirm" | "alert"
  variant?: "default" | "danger"
  title: string
  description: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  isBusy?: boolean
  onConfirm?: () => void | Promise<void>
  onCancel?: () => void
}

/**
 * R130: Shared in-app replacement for browser native `window.confirm()` and `window.alert()`.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  mode = "confirm",
  variant = "default",
  title,
  description,
  confirmLabel = "확인",
  cancelLabel = "취소",
  isBusy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [isPending, setIsPending] = React.useState(false)
  const busy = isBusy || isPending

  const handleCancel = () => {
    if (busy) return
    onCancel?.()
    onOpenChange(false)
  }

  const handleConfirm = async () => {
    if (busy) return
    setIsPending(true)
    try {
      await onConfirm?.()
      onOpenChange(false)
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) {
          if (mode === "confirm") onCancel?.()
          onOpenChange(false)
        }
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="whitespace-pre-line text-sm text-content-secondary">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-2">
          {mode === "confirm" && (
            <Button type="button" variant="outline" disabled={busy} onClick={handleCancel}>
              {cancelLabel}
            </Button>
          )}
          <Button
            type="button"
            variant={variant === "danger" ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void handleConfirm()}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
