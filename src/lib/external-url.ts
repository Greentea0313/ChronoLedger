import type { MouseEvent } from "react"
import { isDesktopRuntime } from "@/lib/auth-adapter"

export const CHARACTER_SOURCE_URL_MAX_LENGTH = 2048
export const CHARACTER_SOURCE_URL_ERROR =
  "캐릭터 이미지 출처 링크는 공백 없는 https:// 주소(최대 2,048자)만 입력할 수 있습니다."

/** Validates and trims an optional HTTPS source URL (R176). */
export function normalizeHttpsSourceUrl(raw: string): { value: string | null; error: string | null } {
  const trimmed = raw.trim()
  if (!trimmed) return { value: null, error: null }
  if (trimmed.length > CHARACTER_SOURCE_URL_MAX_LENGTH || /\s/.test(trimmed) || !/^https:\/\/[^/\s?#]/.test(trimmed)) {
    return { value: null, error: CHARACTER_SOURCE_URL_ERROR }
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === "https:" && parsed.hostname.length > 0) {
      return { value: trimmed, error: null }
    }
  } catch {
    // Fall through to validation error.
  }
  return { value: null, error: CHARACTER_SOURCE_URL_ERROR }
}

/** Returns a safe trimmed HTTPS URL for rendering, or null when absent/invalid (R176). */
export function getSafeHttpsUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null
  return normalizeHttpsSourceUrl(raw).value
}

/** Opens an external URL in the OS browser on Tauri desktop without double-triggering target="_blank". */
export async function handleExternalLinkClick(event: MouseEvent<HTMLAnchorElement>, url: string): Promise<void> {
  event.stopPropagation()
  if (!isDesktopRuntime()) return
  event.preventDefault()
  try {
    const { open } = await import("@tauri-apps/plugin-shell")
    await open(url)
  } catch {
    // Ignore shell open failures.
  }
}

/** Detects missing-column errors for unmigrated games.character_source_url (R176). */
export function isMissingCharacterSourceUrlColumnError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false
  return (error.code === "42703" || error.code === "PGRST204") && (error.message ?? "").includes("character_source_url")
}
