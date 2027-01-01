import { getSafeHttpsUrl } from "@/lib/external-url"
import { normalizeTimeInput } from "@/lib/schedule-time"
import { normalizeClassificationSchema, normalizeMaxBreakthrough, type ClassificationSchema } from "@/lib/character-utils"

export const SCHEDULES_PER_PAGE = 10
export const GAMES_PER_PAGE = 10
export const PAST_SCHEDULES_PER_PAGE = 8
export const CHARACTER_PAGE_SIZE = 20

export interface GameOption {
  id: string
  name: string
  default_icon_url?: string | null
  created_at?: string | null
  max_preset_slots: number
  max_breakthrough: number
  classification_schema: ClassificationSchema
  /** R85 server reset time (KST, `HH:mm`); null/absent when unset or the migration is not applied. */
  daily_reset_time?: string | null
  /** R176 character image source link (`https://`); null/absent when unset or not migrated yet. */
  character_source_url?: string | null
}

export const DEFAULT_MAX_PRESET_SLOTS = 4
export const MAX_PICKUP_CHARACTERS = 8
export const DEFAULT_CHARACTER_LABEL = "캐릭터"

export const CLASSIFICATION_OPTION_CHANGED_MESSAGE = "선택지가 변경되었습니다. 창을 다시 열어 주세요."

export const getCharacterLabel = (schema: ClassificationSchema | undefined) => schema?.character_label || DEFAULT_CHARACTER_LABEL

export type GameFormAxis = { rowId: string; key: string; label: string; options: string }

// Stable React key for axis rows so editing `key` does not remount (and blur) the input.
let axisRowSequence = 0
export const nextAxisRowId = () => `axis-row-${++axisRowSequence}`

export function normalizeGameRow(row: {
  id: string
  name: string
  default_icon_url?: string | null
  created_at?: string | null
  max_preset_slots?: number | null
  max_breakthrough?: number | null
  classification_schema?: unknown
  daily_reset_time?: string | null
  character_source_url?: string | null
}): GameOption {
  return {
    id: row.id,
    name: row.name,
    default_icon_url: row.default_icon_url ?? null,
    created_at: row.created_at ?? null,
    max_preset_slots:
      typeof row.max_preset_slots === "number" && row.max_preset_slots >= 1
        ? row.max_preset_slots
        : DEFAULT_MAX_PRESET_SLOTS,
    max_breakthrough: normalizeMaxBreakthrough(row.max_breakthrough),
    classification_schema: normalizeClassificationSchema(row.classification_schema),
    daily_reset_time: normalizeTimeInput(row.daily_reset_time),
    character_source_url: getSafeHttpsUrl(row.character_source_url),
  }
}

export interface CharacterItem {
  id: string
  game_id: string
  name: string
  rarity: string | null
  attributes: Record<string, string>
  default_icon_url: string | null
  /** Characters registered only to show on pickup schedules (no roster/preset use); false when the column is not migrated yet. */
  is_pickup_only: boolean
}

export interface ScheduleItem {
  id: string
  game_id: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  title: string
  start_date: string
  end_date: string
  /** R85 optional KST times; absent on a database without the migration. */
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  memo: string | null
  is_official?: boolean
  is_rerun?: boolean
  /** R155 admin flag; absent on a database without the migration. */
  is_recurring_content?: boolean | null
  pickup_character_ids?: string[] | null
  games?: { id?: string; name?: string; default_icon_url?: string | null } | null
}
