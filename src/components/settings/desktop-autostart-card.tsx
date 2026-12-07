"use client"

import { useEffect, useState } from "react"
import { isTauri } from "@tauri-apps/api/core"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function isTauriDesktop(): boolean {
  if (typeof window === "undefined") return false
  try {
    return isTauri()
  } catch {
    return false
  }
}

export function DesktopAutostartCard() {
  const [isDesktop, setIsDesktop] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!isTauriDesktop()) return
    setIsDesktop(true)
    let isCurrent = true
    setIsLoading(true)
    void import("@tauri-apps/plugin-autostart")
      .then(({ isEnabled }) => isEnabled())
      .then((saved) => {
        if (!isCurrent) return
        setEnabled(Boolean(saved))
      })
      .catch(() => {
        if (!isCurrent) return
        setEnabled(false)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [])

  if (!isDesktop) {
    return null
  }

  const handleToggle = async () => {
    if (isSaving || isLoading) return
    const next = !enabled
    setIsSaving(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const { enable, disable } = await import("@tauri-apps/plugin-autostart")
      if (next) {
        await enable()
      } else {
        await disable()
      }
      setEnabled(next)
      setStatusMessage(
        next ? "부팅 시 자동 실행을 켰습니다." : "부팅 시 자동 실행을 껐습니다.",
      )
    } catch {
      setEnabled(!next)
      setErrorMessage("부팅 시 자동 실행 설정을 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>부팅 시 자동 실행</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-content-secondary">
          PC 부팅 시 가챠노트를 창 없이 시스템 트레이에 자동 실행해 알림을 백그라운드로 확인합니다.
        </p>
        <Button
          type="button"
          variant="outline"
          role="switch"
          aria-label="부팅 시 자동 실행"
          aria-checked={enabled}
          disabled={isLoading || isSaving}
          onClick={() => void handleToggle()}
        >
          부팅 시 자동 실행: {enabled ? "켜짐" : "꺼짐"}
        </Button>
        {statusMessage && (
          <p role="status" className="text-xs text-content-secondary">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="text-xs text-danger">
            {errorMessage}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
