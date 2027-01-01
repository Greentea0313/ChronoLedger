export interface GameOption {
  id: string
  name: string
}

export interface ScheduleOption {
  id: string
  game_id: string
  title: string
  schedule_type: "VERSION" | "PICKUP"
  start_date: string
  end_date: string
  is_official?: boolean
}

export type PaymentPlatform = "GOOGLE_PLAY" | "GALAXY_STORE" | "OTHER"

export const CATEGORIES = ["게임", "식비", "교통", "생활", "기타"] as const

export const PLATFORM_LABELS: Record<PaymentPlatform, string> = {
  GOOGLE_PLAY: "Google Play",
  GALAXY_STORE: "Galaxy Store",
  OTHER: "기타 (스토어 외)",
}
export const labelClassName = "block text-xs text-content-secondary"
export const inputClassName = "bg-surface-2 text-content border-line-control"

export function toAmount(value: string): number {
  return value.trim() === "" ? 0 : Number(value)
}

export type ExpenseCategory = (typeof CATEGORIES)[number]
export type PresetMessage = { type: "error" | "success"; text: string }
