import { isBetaChannel } from "@/lib/app-channel"
import { getAppVersion } from "@/lib/app-version"
import type { ClientPlatform } from "@/lib/client-platform"
import { isOffline } from "@/lib/offline-guard"

/**
 * R164 anonymous error reports (docs/spec/revisions_and_decisions.md R164).
 * Sends the error type, a masked message, an allow-listed screen path and the app file position.
 * Requests carry only the public key, never the user's token, so the server cannot tell who reported.
 */

export const MAX_REPORTS_PER_LOAD = 10
const MAX_MESSAGE_LENGTH = 300

const SCREENS = new Set([
  "/",
  "/admin",
  "/admin/errors",
  "/admin/requests",
  "/admin/stats",
  "/auth",
  "/auth/callback",
  "/auth/reset-password",
  "/auth/signup",
  "/dashboard",
  "/dashboard/auth",
  "/dashboard/characters",
  "/dashboard/expenses",
  "/dashboard/games",
  "/dashboard/open-galaxy-store",
  "/dashboard/settings",
  "/games",
  "/privacy",
])

const APP_FRAME = /\/_next\/static\/chunks\/([^\s:?)]+)(?:\?[^\s:)]*)?:(\d+):(\d+)/
// postgrest-js returns a lost connection as { message: "TypeError: Failed to fetch", code: "" }.
const IGNORED_MESSAGE = /^(?:\w*Error: )?(Failed to fetch|Load failed|NetworkError when attempting|Network request failed|The network connection was lost|ResizeObserver loop)|^AbortError:/

interface ErrorLike {
  name?: unknown
  message?: unknown
  stack?: unknown
  code?: unknown
  digest?: unknown
}

/** Handed in by the root mount: importing the detection here would pull the Supabase client into every error boundary. */
export interface ErrorReporterRuntime {
  platform: ClientPlatform
  isAutomated: boolean
}

const reported = new Set<string>()
let disabled = false
let runtime: ErrorReporterRuntime | null = null

/** Replaces anything that could be personal: URLs, emails, IDs, tokens, numbers, quoted values and non-ASCII text. */
export function maskErrorMessage(message: string): string {
  return message
    .slice(0, 1000)
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s'"<>]+/gi, "<url>")
    .replace(/[^\s@'"<>()]+@[^\s@'"<>()]+\.[^\s@'"<>()]+/g, "<email>")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    // Code names such as 'map' or "user.id" stay; any other quoted value may be user input, also one cut off before its end.
    .replace(/(["'`])((?:(?!\1)[\s\S])*)\1|["`][\s\S]*$/g, (match, quote?: string, inner = "") =>
      !quote ? `${match[0]}<text>` : /^[A-Za-z_$][\w$.()[\]]*$/.test(inner) ? match : `${quote}<text>${quote}`,
    )
    .replace(/(?=[A-Za-z_-]*\d)[\w-]{32,}/g, "<token>")
    .replace(/[^\x20-\x7e]+/g, (run) => (/^\s+$/.test(run) ? " " : "<text>"))
    // "error #418" is the only readable part of a minified React error.
    .replace(/(error #)?\d[\d,.]*/g, (match, prefix?: string) => (prefix ? match : "#"))
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH)
}

/** Allow-listed path only: no query, and a game ID becomes `:id`. */
export function getErrorScreen(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  if (SCREENS.has(path)) return path
  return /^\/games\/[^/]+$/.test(path) ? "/games/:id" : "other"
}

/**
 * Reports an error once per page load. Errors caught by our own boundaries are always ours;
 * `fromWindow` errors must point at an app file, because extensions and injected scripts share the page.
 */
export function reportClientError(error: unknown, { fromWindow = false }: { fromWindow?: boolean } = {}): void {
  try {
    if (disabled || reported.size >= MAX_REPORTS_PER_LOAD) return
    if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return
    if (!error || typeof error !== "object" || isOffline() || runtime?.isAutomated) return

    const { name, message, stack, code, digest } = error as ErrorLike
    const rawMessage = typeof message === "string" ? message : ""
    if (name === "AbortError" || IGNORED_MESSAGE.test(rawMessage)) return
    // Next.js redirect()/notFound() control flow.
    if (typeof digest === "string" && digest.startsWith("NEXT_")) return

    const frame = typeof stack === "string" ? APP_FRAME.exec(stack) : null
    // A rejected Supabase error object has a code but no stack.
    if (fromWindow && !frame && !(stack === undefined && typeof code === "string" && rawMessage)) return

    const body = {
      p_name: typeof name === "string" && name ? name : "Error",
      p_message: maskErrorMessage(rawMessage),
      p_screen: getErrorScreen(window.location.pathname),
      p_location: frame ? `${frame[1]}:${frame[2]}:${frame[3]}` : null,
      p_platform: runtime?.platform ?? null,
      p_app_version: `${getAppVersion()}${isBetaChannel() ? "-beta" : ""}`,
    }
    const key = JSON.stringify(body)
    if (reported.has(key)) return
    reported.add(key)
    void send(key)
  } catch {
    // Reporting must never cause another error.
  }
}

async function send(body: string): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey) return
  try {
    const response = await fetch(`${baseUrl}/rest/v1/rpc/record_client_error`, {
      method: "POST",
      keepalive: true,
      credentials: "omit",
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, "Content-Type": "application/json" },
      body,
    })
    // The migration is not applied yet: stop asking until the next load.
    if (response.status === 404) disabled = true
  } catch {
    // Lost reports are acceptable.
  }
}

/** Uncaught exceptions and unhandled promise rejections. Returns the cleanup. */
export function listenForClientErrors(detected: ErrorReporterRuntime): () => void {
  runtime = detected
  const onError = (event: ErrorEvent) => reportClientError(event.error, { fromWindow: true })
  const onRejection = (event: PromiseRejectionEvent) => reportClientError(event.reason, { fromWindow: true })
  window.addEventListener("error", onError)
  window.addEventListener("unhandledrejection", onRejection)
  return () => {
    window.removeEventListener("error", onError)
    window.removeEventListener("unhandledrejection", onRejection)
  }
}

export function resetErrorReporterForTests(): void {
  reported.clear()
  disabled = false
  runtime = null
}
