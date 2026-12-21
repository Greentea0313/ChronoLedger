import { supabase } from "@/lib/supabase/client"

/**
 * R155: helpers for the admin-only 「주기 콘텐츠」 flag (`game_schedules.is_recurring_content`).
 * Spec: docs/r155-recurring-content-flag-spec.md §4.2.
 */

export const RECURRING_CONTENT_CONSTRAINT = "chk_game_schedules_recurring_content_type"

export const RECURRING_CONTENT_MIGRATION_MESSAGE =
  "R155 마이그레이션이 적용되지 않았습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."

export const RECURRING_CONTENT_TYPE_MESSAGE = "주기 콘텐츠는 콘텐츠 일정에만 지정할 수 있습니다."

export const RECURRING_CONTENT_SUGGESTED_HINT = "같은 이름 일정이 주기 콘텐츠로 지정되어 있어 미리 체크함"

/** Same game + trimmed title (spec §4.2, E12: never across games). */
export function recurringContentKey(gameId: string, title: string): string {
  return JSON.stringify([gameId, title.trim()])
}

/**
 * Keys of every flagged CONTENTS, ended rounds included (R155-CREV-002), for the 「미리 체크」 suggestion.
 * A database without the column (42703/PGRST204) or any failure gives an empty set and never blocks the caller.
 */
export async function fetchRecurringContentKeys(): Promise<Set<string>> {
  try {
    const { data, error } = await supabase
      .from("game_schedules")
      .select("game_id, title")
      .eq("schedule_type", "CONTENTS")
      .eq("is_recurring_content", true)
    if (error || !Array.isArray(data)) return new Set()
    return new Set(
      (data as Array<{ game_id?: unknown; title?: unknown }>).flatMap((row) =>
        typeof row.game_id === "string" && typeof row.title === "string" ? [recurringContentKey(row.game_id, row.title)] : [],
      ),
    )
  } catch {
    return new Set()
  }
}

/** Write rejected because the R155 column is missing (pre-migration database). */
export function isMissingRecurringContentColumnError(error: { code?: string } | null | undefined): boolean {
  return error?.code === "42703" || error?.code === "PGRST204"
}
