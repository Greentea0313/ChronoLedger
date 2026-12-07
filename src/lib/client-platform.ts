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
const GUEST_VISITOR_ID_KEY = "chronoledger:guest-visitor-id"
const GUEST_SYNC_KEY_PREFIX = "chronoledger:guest-visit-synced"
const GUEST_BOT_UA_PATTERN =
  /(bot|crawl|spider|slurp|headless|lighthouse|playwright|puppeteer|selenium|curl|wget|python|httpie|postman)/i
const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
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

  // R139 G6: a leftover guest token must be cleaned up once even when today's platform throttle is already set.
  const pendingGuestToken = readLocalItem(GUEST_VISITOR_ID_KEY)
  if (!pendingGuestToken && readLocalItem(storageKey) === today) return false

  if (inFlightSyncKeys.has(inFlightKey)) return false
  inFlightSyncKeys.add(inFlightKey)

  try {
    let { error } = await supabase.rpc("record_user_client_platform", {
      p_platform: platform,
      p_guest_visitor_token: pendingGuestToken ?? null,
    })
    // R139 G9: before the migration the function only accepts p_platform; retry once with the old signature.
    if (error && isMissingRpcError(error)) {
      ;({ error } = await supabase.rpc("record_user_client_platform", { p_platform: platform }))
    }
    if (error) return false
    if (pendingGuestToken) clearGuestLocalState()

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

function isMissingRpcError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === "42883" || error?.code === "PGRST202"
}

function readLocalItem(key: string): string | null {
  try {
    return typeof window !== "undefined" ? (window.localStorage?.getItem(key) ?? null) : null
  } catch {
    return null
  }
}

/** Removes the anonymous guest token and every guest throttle key (R139 G5). */
function clearGuestLocalState(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return
    const storage = window.localStorage
    const keys: string[] = []
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)
      if (key && (key === GUEST_VISITOR_ID_KEY || key.startsWith(`${GUEST_SYNC_KEY_PREFIX}:`))) keys.push(key)
    }
    keys.forEach((key) => storage.removeItem(key))
  } catch {
    // Ignore storage failures.
  }
}

export function isAutomatedClientEnvironment(overrides?: { webdriver?: boolean; userAgent?: string }): boolean {
  const webdriver = overrides?.webdriver ?? (typeof navigator !== "undefined" && navigator.webdriver === true)
  if (webdriver) return true
  const userAgent = overrides?.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "")
  return GUEST_BOT_UA_PATTERN.test(userAgent ?? "")
}

function generateUuidV4(): string | null {
  const cryptoApi = typeof globalThis !== "undefined" ? globalThis.crypto : undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID()
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
  return null
}

/** Returns the stored anonymous visitor token, creating one when absent; null when storage or crypto is unavailable. */
function getOrCreateGuestToken(): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null
    const stored = window.localStorage.getItem(GUEST_VISITOR_ID_KEY)
    if (stored && UUID_V4_PATTERN.test(stored)) return stored.toLowerCase()
    const created = generateUuidV4()
    if (!created) return null
    window.localStorage.setItem(GUEST_VISITOR_ID_KEY, created)
    return created
  } catch {
    return null
  }
}

/**
 * R139: records an anonymous guest dashboard visit at most once per KST day per platform.
 * Call only after auth has finished loading with no user. Fails silently so guest UX is never blocked.
 */
export async function syncGuestClientPlatform(
  options?: { platform?: ClientPlatform; todayKst?: string; automated?: boolean },
): Promise<boolean> {
  if (isOffline()) return false
  if (options?.automated ?? isAutomatedClientEnvironment()) return false

  const platform = options?.platform ?? detectClientPlatform()
  const today = options?.todayKst ?? getKstToday()
  const throttleKey = `${GUEST_SYNC_KEY_PREFIX}:${platform}`
  if (readLocalItem(throttleKey) === today) return false

  const inFlightKey = `guest:${throttleKey}:${today}`
  if (inFlightSyncKeys.has(inFlightKey)) return false

  const token = getOrCreateGuestToken()
  if (!token) return false

  inFlightSyncKeys.add(inFlightKey)
  try {
    const { data, error } = await supabase.rpc("record_guest_client_visit", {
      p_visitor_token: token,
      p_platform: platform,
    })
    if (error || data !== true) return false
    try {
      window.localStorage?.setItem(throttleKey, today)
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
