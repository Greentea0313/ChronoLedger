import { useSyncExternalStore } from "react"

/**
 * R177: shared state of the release news screen. Seen versions are per device (localStorage); the open
 * flag lets the profile menu and the settings card drive the single dialog mounted by the top bar.
 */
export const releaseNewsSeenKey = (userId: string) => `chronoledger:release-news-seen:v1:${userId}`
const SEEN_CHANGE_EVENT = "chronoledger:release-news-seen-change"

function readSeen(userId: string): string | null | undefined {
  try {
    return window.localStorage.getItem(releaseNewsSeenKey(userId))
  } catch {
    return undefined
  }
}

export function setReleaseNewsSeen(userId: string, version: string): void {
  try {
    window.localStorage.setItem(releaseNewsSeenKey(userId), version)
  } catch {
    // Storage may be unavailable (private mode); no dot is shown in that case anyway.
  }
  window.dispatchEvent(new Event(SEEN_CHANGE_EVENT))
}

function subscribeSeen(onChange: () => void): () => void {
  window.addEventListener(SEEN_CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SEEN_CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

/** `undefined` for guests and unreadable storage, `null` when nothing is stored yet. */
export function useReleaseNewsSeen(userId: string | undefined): string | null | undefined {
  return useSyncExternalStore(
    subscribeSeen,
    () => (userId ? readSeen(userId) : undefined),
    () => undefined,
  )
}

let dialogOpen = false
const openListeners = new Set<() => void>()

export function setReleaseNewsOpen(open: boolean): void {
  dialogOpen = open
  openListeners.forEach((listener) => listener())
}

function subscribeOpen(onChange: () => void): () => void {
  openListeners.add(onChange)
  return () => {
    openListeners.delete(onChange)
  }
}

export function useReleaseNewsOpen(): boolean {
  return useSyncExternalStore(
    subscribeOpen,
    () => dialogOpen,
    () => false,
  )
}
