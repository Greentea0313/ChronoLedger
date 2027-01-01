"use client"

import type { Dispatch, SetStateAction } from "react"
import { Button } from "@/components/ui/button"
import { CustomSelect } from "@/components/ui/custom-select"
import type { PresetMessage } from "@/components/expense/expense-modal-shared"
import type { ExpensePreset } from "@/components/expense/use-expense-presets"

interface ExpensePresetSectionProps {
  isOnline: boolean
  presetMessage: PresetMessage | null
  isSavingPreset: boolean
  deletingPresetId: string | null
  setSelectedPresetId: Dispatch<SetStateAction<string>>
  visiblePresets: ExpensePreset[]
  selectedPreset: ExpensePreset | null
  handleDeletePreset: (preset: ExpensePreset) => Promise<void>
  handleSavePreset: () => Promise<void>
  applyPreset: (preset: ExpensePreset) => void
}

/** 지출 창의 「자주 쓰는 과금」 프리셋 구역(R102). */
export function ExpensePresetSection({
  isOnline,
  presetMessage,
  isSavingPreset,
  deletingPresetId,
  setSelectedPresetId,
  visiblePresets,
  selectedPreset,
  handleDeletePreset,
  handleSavePreset,
  applyPreset,
}: ExpensePresetSectionProps) {
  return (
    <section aria-label="자주 쓰는 과금 프리셋" data-testid="expense-presets" className="space-y-2 rounded-md border border-line bg-surface-2 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-content">자주 쓰는 과금</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleSavePreset()}
          disabled={isSavingPreset || !isOnline}
          className="h-7 px-2 text-xs"
        >
          {isSavingPreset ? "저장 중..." : "프리셋 저장"}
        </Button>
      </div>
      {visiblePresets.length > 0 ? (
        <div className="flex items-center gap-1.5">
          <CustomSelect
            aria-label="자주 쓰는 과금 프리셋 선택"
            size="sm"
            value={selectedPreset?.id ?? ""}
            placeholder="프리셋 선택..."
            onValueChange={(nextId) => {
              setSelectedPresetId(nextId)
              const found = visiblePresets.find((preset) => preset.id === nextId)
              if (found) applyPreset(found)
            }}
            options={visiblePresets.map((preset) => ({
              value: preset.id,
              label: `${preset.title} (${preset.original_price.toLocaleString()}원)`,
            }))}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => selectedPreset && void handleDeletePreset(selectedPreset)}
            disabled={!selectedPreset || deletingPresetId !== null}
            aria-label={selectedPreset ? `${selectedPreset.title} 프리셋 삭제` : "선택된 프리셋 삭제"}
            className="h-8 shrink-0 px-2.5 text-xs text-content-secondary hover:text-danger"
          >
            삭제
          </Button>
        </div>
      ) : (
        <p className="text-[11px] text-content-muted">저장된 프리셋이 없습니다. 항목을 입력한 뒤 [프리셋 저장]으로 등록해 보세요.</p>
      )}
      {presetMessage && (
        <p role={presetMessage.type === "error" ? "alert" : "status"} className={presetMessage.type === "error" ? "text-xs text-danger" : "text-xs text-success"}>
          {presetMessage.text}
        </p>
      )}
    </section>
  )
}
