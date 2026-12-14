import { BETA_DENIED_QUERY } from "@/lib/app-channel"
import { supabase } from "@/lib/supabase/client"
import { stopUsageTracking } from "@/lib/usage-tracker"

/**
 * R149 (Carbon P3-2): sign a non-admin account out of the beta channel. Unlike the regular logout it
 * discards the usage buffer instead of flushing it and leaves push subscriptions alone (beta never
 * registers one). Returns the path the caller should replace the route with.
 */
export async function signOutFromBeta(): Promise<string> {
  stopUsageTracking()
  try {
    await supabase.auth.signOut()
  } catch {
    // The session is dropped locally either way; the redirect still keeps the beta screens hidden.
  }
  return `/auth?${BETA_DENIED_QUERY}=1`
}
