"use client"

import { useSyncExternalStore } from "react"
import { isBetaChannel } from "@/lib/app-channel"
import { useAuth } from "@/lib/auth-context"

/** R149 D9: per-device opt-in for admins on the production build (no DB change). */
export const ADMIN_BETA_PREVIEW_STORAGE_KEY = "chronoledger:admin-beta-preview:v1"
const CHANGE_EVENT = "chronoledger:admin-beta-preview-change"

function readAdminBetaPreview(): boolean {
  try {
    return window.localStorage.getItem(ADMIN_BETA_PREVIEW_STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

export function setAdminBetaPreview(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    else window.localStorage.removeItem(ADMIN_BETA_PREVIEW_STORAGE_KEY)
  } catch {
    // Storage may be unavailable (private mode); the switch then simply stays off.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ADMIN_BETA_PREVIEW_STORAGE_KEY) onChange()
  }
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", handleStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", handleStorage)
  }
}

/** The stored switch value, kept in sync across components and tabs. */
export function useAdminBetaPreviewSetting(): boolean {
  return useSyncExternalStore(subscribe, readAdminBetaPreview, () => false)
}

/**
 * R149 D8·D9: true when a production-build admin may switch beta preview on — a signed-in user whose
 * profile read has finished with `users.role = 'admin'`. Never true on the beta build (always on there).
 */
export function useCanPreviewBeta(): boolean {
  const { user, role, isLoading, isProfileLoading } = useAuth()
  return !isBetaChannel() && !isLoading && user !== null && !isProfileLoading && role === "admin"
}

/**
 * R149 D8·D9: whether beta-only features are shown. Always on in the beta build; on the production
 * build only for a loaded admin who switched preview on. UX gate only — admin-only data or writes stay
 * behind RLS/RPC checks. Wrap features with `<BetaFeatureGate>` rather than calling this directly.
 */
export function useBetaFeatures(): boolean {
  const canPreview = useCanPreviewBeta()
  const previewOn = useAdminBetaPreviewSetting()
  if (isBetaChannel()) return true
  return canPreview && previewOn
}
