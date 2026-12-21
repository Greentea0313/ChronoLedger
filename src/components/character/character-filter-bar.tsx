"use client"

import { Check } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  type CharacterFilters,
  type ClassificationSchema,
  type OwnershipFilter,
} from "@/lib/character-utils"
import { ClassificationOptionIcon, type ClassificationIconMap } from "./classification-option-icon"

const OWNERSHIP_OPTIONS: { value: OwnershipFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "owned", label: "보유" },
  { value: "unowned", label: "미보유" },
]

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "filter-chip min-h-[32px] rounded-full border px-3 text-xs font-medium transition-colors duration-fast",
        active
          ? "border-chip-active-border bg-chip-active text-chip-active-foreground"
          : "border-chip-border bg-chip text-chip-foreground hover:text-content",
      )}
    >
      {/* R154: non-colour selected cue (check + semibold); globals.css shows it only under the beta tone. */}
      {active && <Check aria-hidden="true" data-testid="chip-selected-check" className="chip-selected-check mr-1 h-3 w-3" />}
      {children}
    </button>
  )
}

/**
 * One filter group: the label sits left of the chips, or on its own line above them when `stacked`
 * (narrow panels such as the preset sidebar and picker, where a left label leaves chips wrapping under it).
 */
function FilterRow({ label, stacked, testId, children }: { label: string; stacked: boolean; testId?: string; children: React.ReactNode }) {
  if (stacked) {
    return (
      <div className="space-y-1.5" data-testid={testId}>
        <span className="block truncate text-xs text-content-muted" title={label}>{label}</span>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    )
  }
  return (
    // The label keeps its own column; only the chips wrap, so wrapped chips stay aligned instead of starting under the label.
    <div className="flex items-start gap-2" data-testid={testId}>
      <span className="flex min-h-8 w-14 shrink-0 items-center text-xs text-content-muted" title={label}>
        <span className="truncate">{label}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

interface CharacterFilterBarProps {
  schema: ClassificationSchema
  filters: CharacterFilters
  onChange: (next: CharacterFilters) => void
  idPrefix: string
  /** Optional option icons (R64); only the roster passes them. Missing icon = text-only chip. */
  classificationIcons?: ClassificationIconMap
  /** Put each group label on its own line above its chips (narrow panels). */
  stacked?: boolean
}

/**
 * Ownership, rarity, classification-axis and name filters shared by the roster and the preset picker.
 * Pressing an already selected chip again resets that group to `전체`.
 */
export function CharacterFilterBar({ schema, filters, onChange, idPrefix, classificationIcons, stacked = false }: CharacterFilterBarProps) {
  const setRarity = (value: string) => onChange({ ...filters, rarity: filters.rarity === value ? "" : value })

  return (
    <div className={stacked ? "space-y-3" : "space-y-2"} data-testid={`${idPrefix}-filter-bar`}>
      <FilterRow label="보유 여부" stacked={stacked}>
        {OWNERSHIP_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            active={filters.ownership === option.value}
            onClick={() => onChange({ ...filters, ownership: filters.ownership === option.value ? "all" : option.value })}
          >
            {option.label}
          </Chip>
        ))}
      </FilterRow>

      {schema.rarities.length > 0 && (
        <FilterRow label="희귀도" stacked={stacked} testId={`${idPrefix}-rarity-filter`}>
          <Chip active={filters.rarity === ""} onClick={() => setRarity("")}>전체</Chip>
          {schema.rarities.map((rarity) => (
            <Chip key={rarity} active={filters.rarity === rarity} onClick={() => setRarity(rarity)}>
              {rarity}
            </Chip>
          ))}
        </FilterRow>
      )}

      {schema.axes.map((axis) => {
        const selected = filters.axes[axis.key] ?? ""
        const setAxis = (value: string) =>
          onChange({ ...filters, axes: { ...filters.axes, [axis.key]: selected === value ? "" : value } })
        return (
          <FilterRow key={axis.key} label={axis.label} stacked={stacked} testId={`${idPrefix}-axis-${axis.key}`}>
            <Chip active={selected === ""} onClick={() => setAxis("")}>전체</Chip>
            {axis.options.map((option) => (
              <Chip key={option} active={selected === option} onClick={() => setAxis(option)}>
                <span className="inline-flex items-center gap-1">
                  <ClassificationOptionIcon icons={classificationIcons} axisKey={axis.key} option={option} className="chip-option-icon" />
                  {option}
                </span>
              </Chip>
            ))}
          </FilterRow>
        )
      })}

      <Input
        type="search"
        aria-label="캐릭터 이름 검색"
        placeholder="검색"
        value={filters.query}
        onChange={(event) => onChange({ ...filters, query: event.target.value })}
        className="h-10 max-w-sm bg-surface-2"
      />
    </div>
  )
}
