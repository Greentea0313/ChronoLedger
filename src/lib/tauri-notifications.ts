import { invoke, isTauri } from "@tauri-apps/api/core"
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification"

export interface TauriNotificationCandidate {
  id: string
  title: string
  body: string
  read_at: string | null
  kind?: string
}

export const GALAXY_ATTENDANCE_NOTIFICATION_KIND = "GALAXY_STORE_ATTENDANCE"
export const TAURI_OS_NOTIFICATIONS_ENABLED_KEY = "chronoledger:tauri-os-notifications-enabled"
export const TAURI_CLOSE_TO_TRAY_KEY = "chronoledger:tauri-close-to-tray"
export const TAURI_POLL_NOTIFICATIONS_EVENT = "chronoledger://poll-notifications"

export type TauriPermissionStatus = "granted" | "denied" | "prompt" | "not_tauri"
export type TauriTestNotificationResult = "ok" | "permission_denied" | "not_tauri" | "error"

const SEEN_IDS_KEY_PREFIX = "chronoledger:tauri-notified-ids:"
const MAX_STORED_IDS = 100
const DEFAULT_NOTIFICATION_TITLE = "ChronoLedger"
const pendingByUser = new Map<string, Promise<number>>()

function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

function isTauriSafe(): boolean {
  try {
    return isTauri()
  } catch {
    return false
  }
}

/** R119 (B5): 데스크톱 OS 알림 ON/OFF 로컬 설정 (기본 true). */
export function getTauriOsNotificationsEnabled(): boolean {
  const storage = getStorage()
  if (!storage) return true
  try {
    return storage.getItem(TAURI_OS_NOTIFICATIONS_ENABLED_KEY) !== "false"
  } catch {
    return true
  }
}

export function setTauriOsNotificationsEnabled(enabled: boolean): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(TAURI_OS_NOTIFICATIONS_ENABLED_KEY, enabled ? "true" : "false")
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

/** R119 (B5): 창 닫기(X) 시 시스템 트레이 숨김 로컬 설정 (기본 true). */
export function getTauriCloseToTray(): boolean {
  const storage = getStorage()
  if (!storage) return true
  try {
    return storage.getItem(TAURI_CLOSE_TO_TRAY_KEY) !== "false"
  } catch {
    return true
  }
}

export function setTauriCloseToTray(enabled: boolean): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(TAURI_CLOSE_TO_TRAY_KEY, enabled ? "true" : "false")
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

/**
 * R119 (B3/B5): 저장된(또는 전달된) close-to-tray 설정을 Rust `set_close_to_tray` 커맨드로 동기화함.
 * 비-Tauri 웹 환경에서는 no-op으로 false를 반환함.
 */
export async function syncTauriCloseToTray(enabled?: boolean): Promise<boolean> {
  const next = enabled ?? getTauriCloseToTray()
  if (enabled !== undefined) setTauriCloseToTray(next)
  if (!isTauriSafe()) return false
  try {
    await invoke("set_close_to_tray", { enabled: next })
    return true
  } catch {
    return false
  }
}

export async function getTauriNotificationPermissionState(): Promise<TauriPermissionStatus> {
  if (!isTauriSafe()) return "not_tauri"
  try {
    return (await isPermissionGranted()) ? "granted" : "prompt"
  } catch {
    return "prompt"
  }
}

/** R119 (B7): 설정 화면에서 OS 알림 권한·토스트 동작을 자가 진단하는 테스트 알림 발송. */
export async function sendTestTauriNotification(): Promise<TauriTestNotificationResult> {
  if (!isTauriSafe()) return "not_tauri"
  try {
    const granted = await ensurePermission()
    if (!granted) return "permission_denied"
    sendNotification({
      title: "ChronoLedger 테스트 알림",
      body: "데스크톱 OS 알림이 정상적으로 동작합니다.",
    })
    return "ok"
  } catch {
    return "error"
  }
}

function loadSeenRecord(userId: string): { initialized: boolean; ids: Set<string> } {
  const storage = getStorage()
  if (!storage) return { initialized: false, ids: new Set() }
  try {
    const raw = storage.getItem(`${SEEN_IDS_KEY_PREFIX}${userId}`)
    if (raw === null) return { initialized: false, ids: new Set() }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return { initialized: true, ids: new Set() }
    return {
      initialized: true,
      ids: new Set(parsed.filter((item): item is string => typeof item === "string")),
    }
  } catch {
    return { initialized: false, ids: new Set() }
  }
}

function saveSeenIds(userId: string, ids: Iterable<string>): void {
  const storage = getStorage()
  if (!storage) return
  try {
    const list = Array.from(ids).slice(-MAX_STORED_IDS)
    storage.setItem(`${SEEN_IDS_KEY_PREFIX}${userId}`, JSON.stringify(list))
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

async function ensurePermission(): Promise<boolean> {
  if (await isPermissionGranted()) return true
  const permission = await requestPermission()
  return permission === "granted"
}

async function runNotifyNewTauriNotifications(
  userId: string,
  items: readonly TauriNotificationCandidate[],
): Promise<number> {
  try {
    const { initialized, ids: seenIds } = loadSeenRecord(userId)
    if (!initialized) {
      saveSeenIds(userId, items.map((item) => item.id))
      return 0
    }
    if (items.length === 0) return 0

    // R119 (B6): 데스크톱 OS 알림이 꺼져 있는 동안 유입된 알림도 seenIds에 기록해
    // 나중에 다시 켰을 때 과거 미읽음 알림이 한꺼번에 쏟아지지 않게 함.
    if (!getTauriOsNotificationsEnabled()) {
      for (const item of items) seenIds.add(item.id)
      saveSeenIds(userId, seenIds)
      return 0
    }

    // R119 (A9/B6): 모바일 전용 GALAXY_STORE_ATTENDANCE는 데스크톱 OS 토스트에서 항상 제외함.
    const freshUnread = items.filter(
      (item) =>
        item.read_at === null &&
        item.kind !== GALAXY_ATTENDANCE_NOTIFICATION_KIND &&
        !seenIds.has(item.id),
    )
    for (const item of items) seenIds.add(item.id)
    if (freshUnread.length === 0) {
      saveSeenIds(userId, seenIds)
      return 0
    }

    const granted = await ensurePermission()
    saveSeenIds(userId, seenIds)
    if (!granted) return 0

    let sent = 0
    for (const item of freshUnread) {
      const title = item.title.trim() || DEFAULT_NOTIFICATION_TITLE
      const body = item.body.trim()
      sendNotification(body ? { title, body } : { title })
      sent += 1
    }
    return sent
  } catch {
    return 0
  }
}

/**
 * In Tauri desktop, fires native OS notifications for newly arrived unread rows while the app is running.
 * The first load seeds the seen set so old unread items do not burst on launch. No-op in web browsers.
 */
export function notifyNewTauriNotifications(
  userId: string,
  items: readonly TauriNotificationCandidate[],
): Promise<number> {
  if (!userId || !isTauriSafe()) return Promise.resolve(0)
  const previous = pendingByUser.get(userId) ?? Promise.resolve(0)
  const next = previous.catch(() => 0).then(() => runNotifyNewTauriNotifications(userId, items))
  pendingByUser.set(userId, next)
  return next.finally(() => {
    if (pendingByUser.get(userId) === next) pendingByUser.delete(userId)
  })
}
