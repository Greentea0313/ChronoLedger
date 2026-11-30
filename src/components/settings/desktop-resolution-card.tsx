"use client"

import { useEffect, useState } from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export type StartupResolution = "720p" | "900p"

interface ResolutionOption {
  value: StartupResolution
  label: string
  hint: string
}

const RESOLUTION_OPTIONS: readonly ResolutionOption[] = [
  { value: "720p", label: "720p (1280×720)", hint: "작은 화면·노트북 권장" },
  { value: "900p", label: "900p (1600×900)", hint: "기본값" },
]

export function isTauriDesktop(): boolean {
  if (typeof window === "undefined") return false
  try {
    return isTauri()
  } catch {
    return false
  }
}

function normalizeResolution(value: unknown): StartupResolution {
  return value === "720p" ? "720p" : "900p"
}

export function DesktopResolutionCard() {
  const [isDesktop, setIsDesktop] = useState(false)
  const [resolution, setResolution] = useState<StartupResolution>("900p")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!isTauriDesktop()) return
    setIsDesktop(true)
    let isCurrent = true
    setIsLoading(true)
    void invoke<string>("get_startup_resolution")
      .then((saved) => {
        if (!isCurrent) return
        setResolution(normalizeResolution(saved))
      })
      .catch(() => {
        if (!isCurrent) return
        setResolution("900p")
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

  const handleSelect = async (next: StartupResolution) => {
    if (isSaving || isLoading) return
    setIsSaving(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const applied = await invoke<string>("set_startup_resolution", { resolution: next })
      const normalized = normalizeResolution(applied)
      setResolution(normalized)
      const option = RESOLUTION_OPTIONS.find((item) => item.value === normalized)
      setStatusMessage(`시작 기본 해상도를 ${option?.label ?? normalized}로 적용했습니다.`)
    } catch {
      setErrorMessage("시작 기본 해상도를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>시작 기본 해상도</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-content-secondary">
          데스크톱 앱 실행 시 기본 창 크기를 선택합니다. 변경 시 즉시 적용되며 재시작 후에도 유지됩니다.
        </p>
        <div role="radiogroup" aria-label="시작 기본 해상도 선택" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {RESOLUTION_OPTIONS.map((option) => {
            const selected = resolution === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isLoading || isSaving}
                onClick={() => void handleSelect(option.value)}
                className={cn(
                  "flex flex-col items-start rounded-md border px-3 py-2.5 text-left transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50",
                  selected
                    ? "border-primary bg-primary/10 text-content"
                    : "border-line bg-surface-2 text-content-secondary hover:border-line-control hover:text-content",
                )}
              >
                <span className="text-sm font-semibold">{option.label}</span>
                <span className="text-xs text-content-muted">{option.hint}</span>
              </button>
            )
          })}
        </div>
        {statusMessage && (
          <p role="status" className="text-xs text-primary">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="text-sm text-danger">
            {errorMessage}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
