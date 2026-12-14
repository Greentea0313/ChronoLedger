"use client"

import { isBetaChannel } from "@/lib/app-channel"
import { useAuth } from "@/lib/auth-context"

/**
 * R149 D8: whether beta-only features are shown. Always on in the beta build; on the production
 * (alpha) address only for a signed-in admin whose profile read has finished, so a regular user never
 * sees a beta screen even for a moment. UX gate only — new data or privileges stay behind the DB check.
 */
export function useBetaFeatures(): boolean {
  const { user, role, isProfileLoading } = useAuth()
  if (isBetaChannel()) return true
  return user !== null && !isProfileLoading && role === "admin"
}
