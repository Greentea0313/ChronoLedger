import { getKstToday } from "@/lib/dashboard-date"
import { isOffline } from "@/lib/offline-guard"
import { detectPushPlatform, isTauriRuntime } from "@/lib/push-notifications"
import { supabase } from "@/lib/supabase/client"

export type ClientPlatform = "web" | "desktop" | "mobile_pwa"

export interface ClientPlatformEnvOverrides {
  isTauri?: boolean
  userAgent?: string
  platform?: string
  maxTouchPoints?: number
  isStandalone?: boolean
  referrer?: string
}

const STORAGE_KEY_PREFIX = "chronoledger:client-platform-synced"
const inFlightSyncKeys = new Set<string>()

function isAndroidAppReferrer(referrer?: string): boolean {
  const value =
    referrer ?? (typeof document !== "undefined" ? document.referrer : "")
  return value.startsWith("android-app://")
}

/**
 * Classifies the current runtime into `desktop` (Tauri), `mobile_pwa` (Android/iOS standalone),
 * or `web` (all regular desktop/mobile browsers and desktop-mode PWAs).
 */
export function detectClientPlatform(
  overrides?: ClientPlatformEnvOverrides,
): ClientPlatform {
  if (overrides?.isTauri ?? isTauriRuntime()) {
    return "desktop"
  }

  const standalone =
    overrides?.isStandalone ??
    (isAndroidAppReferrer(overrides?.referrer) ? true : undefined)

  const pushPlatform = detectPushPlatform({
    userAgent: overrides?.userAgent,
    platform: overrides?.platform,
    maxTouchPoints: overrides?.maxTouchPoints,
    isStandalone: standalone,
  })

  if (pushPlatform === "android_pwa" || pushPlatform === "ios_pwa") {
    return "mobile_pwa"
  }
  return "web"
}

export function buildClientPlatformStorageKey(
  userId: string,
  platform: ClientPlatform,
): string {
  return `${STORAGE_KEY_PREFIX}:${userId}:${platform}`
}

/**
 * Records the active user's client platform at most once per KST day per platform.
 * Fails silently on offline, missing RPC, or network errors so dashboard UX is never blocked.
 */
export async function syncUserClientPlatform(
  userId: string,
  options?: { platform?: ClientPlatform; todayKst?: string },
): Promise<boolean> {
  if (!userId || isOffline()) return false

  const platform = options?.platform ?? detectClientPlatform()
  const today = options?.todayKst ?? getKstToday()
  const storageKey = buildClientPlatformStorageKey(userId, platform)
  const inFlightKey = `${storageKey}:${today}`

  try {
    if (typeof window !== "undefined" && window.localStorage?.getItem(storageKey) === today) {
      return false
    }
  } catch {
    // Ignore storage read failures in restricted modes and proceed with in-flight guard.
  }

  if (inFlightSyncKeys.has(inFlightKey)) return false
  inFlightSyncKeys.add(inFlightKey)

  try {
    const { error } = await supabase.rpc("record_user_client_platform", {
      p_platform: platform,
    })
    if (error) return false

    try {
      if (typeof window !== "undefined") {
        window.localStorage?.setItem(storageKey, today)
      }
    } catch {
      // Ignore storage write failures.
    }
    return true
  } catch {
    return false
  } finally {
    inFlightSyncKeys.delete(inFlightKey)
  }
}

export function resetClientPlatformSyncStateForTests(): void {
  inFlightSyncKeys.clear()
}
