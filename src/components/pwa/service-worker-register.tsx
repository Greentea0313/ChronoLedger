"use client"

import { useEffect } from "react"
import { isDesktopRuntime } from "@/lib/auth-adapter"
import { useAuth } from "@/lib/auth-context"
import { isBetaChannel } from "@/lib/app-channel"

export async function clearAppCaches() {
  if (typeof caches === "undefined") return
  const keys = await caches.keys()
  await Promise.all(keys.map((key) => caches.delete(key)))
}

export function ServiceWorkerRegister() {
  const { user, isLoading } = useAuth()

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || isDesktopRuntime() || !("serviceWorker" in navigator)) return
    // R149 (D7): the beta (behind Cloudflare Access) runs without a service worker and drops any earlier one.
    if (isBetaChannel()) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .then(() => clearAppCaches())
        .catch(() => undefined)
      return
    }
    const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
    void navigator.serviceWorker
      .register(`/sw.js?supabaseOrigin=${encodeURIComponent(supabaseOrigin)}`)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (isLoading || user) return
    void clearAppCaches()
  }, [isLoading, user])

  return null
}
