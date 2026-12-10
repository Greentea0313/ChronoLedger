import { detectClientPlatform, isAutomatedClientEnvironment, type ClientPlatform } from "@/lib/client-platform"
import { isOffline } from "@/lib/offline-guard"
import { supabase } from "@/lib/supabase/client"
import type { Json } from "@/types/database.types"

/**
 * R146 usage analytics collector (spec §4·§6·§6.1).
 * Buffers screen/tab views, screen dwell time and allow-listed button clicks in memory only,
 * and sends them in batches to `record_usage_events` as the owning user. The buffer is never
 * persisted and is discarded on sign-out, account switch, opt-out or stop (NFR-006 exception).
 */

type UsageEventType = "screen_view" | "tab_view" | "screen_dwell" | "ui_click"

interface UsageEvent {
  t: UsageEventType
  k: string
  c: number
  d: number
}

const KEY_PATTERN = /^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$/
const PREFIX_BY_TYPE: Record<UsageEventType, string> = {
  screen_view: "screen:",
  tab_view: "tab:",
  screen_dwell: "screen:",
  ui_click: "btn:",
}

export const USAGE_FLUSH_INTERVAL_MS = 2 * 60 * 1000
export const USAGE_IDLE_MS = 5 * 60 * 1000
export const USAGE_SEGMENT_CAP_MS = 30 * 60 * 1000
export const USAGE_MIN_DWELL_MS = 1000
export const USAGE_MAX_BUFFER_ENTRIES = 100
export const USAGE_MAX_FAILURES = 3
export const USAGE_KEEPALIVE_MAX_BYTES = 16 * 1024
const MAX_COUNT_PER_EVENT = 200
const MAX_DURATION_PER_EVENT = 1_800_000
const INPUT_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const

interface ActiveState {
  ownerUserId: string
  platform: ClientPlatform
  buffer: Map<string, { c: number; d: number }>
  intervalId: ReturnType<typeof setInterval>
  unsubscribeAuth: () => void
  segmentStart: number | null
  lastInputAt: number
  focused: boolean
  pendingScreenView: boolean
  pendingTabView: boolean
  failures: number
  flushInFlight: boolean
}

let generation = 0
let active: ActiveState | null = null
let disabledForRun = false
let currentScreen: string | null = null
let currentTab: string | null = null

const now = () => performance.now()

function isVisible(): boolean {
  return typeof document !== "undefined" && document.visibilityState === "visible"
}

function isValidKey(type: UsageEventType, key: string): boolean {
  return key.length <= 64 && KEY_PATTERN.test(key) && key.startsWith(PREFIX_BY_TYPE[type])
}

/** `tab:<screen>.<tab>` → `<screen>`, `screen:<screen>` → `<screen>`. */
function screenPart(key: string): string {
  return key.slice(key.indexOf(":") + 1).split(".")[0]
}

function addEvent(state: ActiveState, type: UsageEventType, key: string, count: number, durationMs = 0): void {
  if (!isValidKey(type, key)) return
  const bufferKey = `${type}|${key}`
  const entry = state.buffer.get(bufferKey)
  if (entry) {
    entry.c += count
    entry.d += durationMs
  } else {
    state.buffer.set(bufferKey, { c: count, d: durationMs })
  }
  if (state.buffer.size > USAGE_MAX_BUFFER_ENTRIES) void flushBuffer(false)
}

// ---- dwell segments ------------------------------------------------------

function startSegment(state: ActiveState): void {
  if (state.segmentStart !== null || !currentScreen || !isVisible() || !state.focused) return
  const t = now()
  state.segmentStart = t
  state.lastInputAt = t
}

function closeSegment(state: ActiveState, at = now()): void {
  if (state.segmentStart === null) return
  const end = Math.min(at, state.lastInputAt + USAGE_IDLE_MS)
  const duration = Math.min(Math.max(0, end - state.segmentStart), USAGE_SEGMENT_CAP_MS)
  state.segmentStart = null
  if (currentScreen && duration >= USAGE_MIN_DWELL_MS) {
    addEvent(state, "screen_dwell", currentScreen, 1, Math.round(duration))
  }
}

/** Records views deferred while the tracker was inactive or the page was hidden (CREV-003). */
function recordPendingViews(state: ActiveState): void {
  if (!isVisible()) return
  if (state.pendingScreenView && currentScreen) addEvent(state, "screen_view", currentScreen, 1)
  if (state.pendingTabView && currentTab && currentScreen && screenPart(currentTab) === screenPart(currentScreen)) {
    addEvent(state, "tab_view", currentTab, 1)
  }
  state.pendingScreenView = false
  state.pendingTabView = false
}

// ---- public tracking API -------------------------------------------------

export function trackScreen(screenKey: string): void {
  if (screenKey === currentScreen) return
  const state = active
  if (state) closeSegment(state)
  currentScreen = screenKey
  if (currentTab && screenPart(currentTab) !== screenPart(screenKey)) currentTab = null
  if (!state) return
  state.pendingScreenView = true
  recordPendingViews(state)
  startSegment(state)
}

export function trackTab(tabKey: string): void {
  currentTab = tabKey
  const state = active
  if (!state) return
  if (isVisible()) {
    addEvent(state, "tab_view", tabKey, 1)
  } else {
    state.pendingTabView = true
  }
}

export function trackClick(key: string): void {
  const state = active
  if (!state) return
  addEvent(state, "ui_click", key, 1)
}

// ---- DOM listeners -------------------------------------------------------

function handleClick(event: Event): void {
  const target = event.target
  if (!(target instanceof Element)) return
  const element = target.closest("[data-track]")
  if (!element) return
  if (element.getAttribute("aria-disabled") === "true" || element.matches(":disabled")) return
  const key = element.getAttribute("data-track")
  if (key) trackClick(key)
}

function handleInput(): void {
  const state = active
  if (!state) return
  const t = now()
  if (state.segmentStart !== null && t - state.lastInputAt > USAGE_IDLE_MS) {
    closeSegment(state, t)
    startSegment(state)
    return
  }
  state.lastInputAt = t
  startSegment(state)
}

function handleVisibilityChange(): void {
  const state = active
  if (!state) return
  if (isVisible()) {
    recordPendingViews(state)
    startSegment(state)
  } else {
    closeSegment(state)
    void sendKeepalive(state, false)
  }
}

function handlePageHide(): void {
  const state = active
  if (!state) return
  closeSegment(state)
  void sendKeepalive(state, true)
}

function handleBlur(): void {
  const state = active
  if (!state) return
  state.focused = false
  closeSegment(state)
}

function handleFocus(): void {
  const state = active
  if (!state) return
  state.focused = true
  startSegment(state)
}

function attachListeners(): void {
  document.addEventListener("click", handleClick, { capture: true, passive: true })
  INPUT_EVENTS.forEach((type) => document.addEventListener(type, handleInput, { capture: true, passive: true }))
  document.addEventListener("visibilitychange", handleVisibilityChange)
  window.addEventListener("pagehide", handlePageHide)
  window.addEventListener("blur", handleBlur)
  window.addEventListener("focus", handleFocus)
}

function detachListeners(): void {
  document.removeEventListener("click", handleClick, { capture: true })
  INPUT_EVENTS.forEach((type) => document.removeEventListener(type, handleInput, { capture: true }))
  document.removeEventListener("visibilitychange", handleVisibilityChange)
  window.removeEventListener("pagehide", handlePageHide)
  window.removeEventListener("blur", handleBlur)
  window.removeEventListener("focus", handleFocus)
}

// ---- lifecycle -----------------------------------------------------------

/**
 * Starts collection for `userId`. The caller decides login / deletion-pending / auth-loading
 * conditions; this checks the automated environment and the user's role and opt-out flag.
 * Resolves true when collection is active for `userId`.
 */
export async function startUsageTracking(userId: string): Promise<boolean> {
  if (!userId || typeof window === "undefined" || typeof document === "undefined") return false
  if (active?.ownerUserId === userId) return true
  stopUsageTracking()
  if (disabledForRun || isAutomatedClientEnvironment()) return false

  const startGeneration = generation
  let row: { role: string; usage_analytics_opt_out: boolean } | null
  try {
    const { data, error } = await supabase
      .from("users")
      .select("role, usage_analytics_opt_out")
      .eq("id", userId)
      .maybeSingle()
    if (startGeneration !== generation) return false
    if (error) {
      // 42703: opt-out column missing (migration not applied) → stay off for this run (CREV-004).
      if (error.code === "42703") disabledForRun = true
      return false
    }
    row = data
  } catch {
    return false
  }
  if (startGeneration !== generation || disabledForRun) return false
  if (row?.role === "admin" || row?.usage_analytics_opt_out === true) return false

  const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
    const state = active
    if (!state || state.ownerUserId !== userId) return
    const sessionUserId = session?.user?.id
    if (event === "SIGNED_OUT" || (sessionUserId && sessionUserId !== userId)) stopUsageTracking()
  })

  generation += 1
  const state: ActiveState = {
    ownerUserId: userId,
    platform: detectClientPlatform(),
    buffer: new Map(),
    intervalId: setInterval(() => {
      if (isVisible()) void flushBuffer(false)
    }, USAGE_FLUSH_INTERVAL_MS),
    unsubscribeAuth: () => authListener.subscription.unsubscribe(),
    segmentStart: null,
    lastInputAt: now(),
    focused: true,
    pendingScreenView: currentScreen !== null,
    pendingTabView: currentTab !== null,
    failures: 0,
    flushInFlight: false,
  }
  active = state
  attachListeners()
  recordPendingViews(state)
  startSegment(state)
  return true
}

/** Stops collection and always discards the unsent buffer and any open dwell segment. */
export function stopUsageTracking(): void {
  generation += 1
  const state = active
  if (!state) return
  active = null
  clearInterval(state.intervalId)
  detachListeners()
  state.unsubscribeAuth()
  state.buffer.clear()
}

/** Closes the current dwell segment and sends the buffer once (logout path, tests). */
export async function flushUsageNow(): Promise<void> {
  const state = active
  if (!state) return
  closeSegment(state)
  startSegment(state)
  await flushBuffer(true)
}

// ---- sending -------------------------------------------------------------

function takeEvents(state: ActiveState): UsageEvent[] {
  const events: UsageEvent[] = []
  state.buffer.forEach((value, bufferKey) => {
    const separator = bufferKey.indexOf("|")
    events.push({
      t: bufferKey.slice(0, separator) as UsageEventType,
      k: bufferKey.slice(separator + 1),
      c: Math.min(value.c, MAX_COUNT_PER_EVENT),
      d: Math.min(value.d, MAX_DURATION_PER_EVENT),
    })
  })
  state.buffer.clear()
  return events
}

/** Counts a failed send and puts the batch back, or drops everything on the third consecutive failure. */
function restoreEvents(state: ActiveState, events: UsageEvent[]): void {
  state.failures += 1
  if (state.failures >= USAGE_MAX_FAILURES) {
    state.failures = 0
    state.buffer.clear()
    return
  }
  mergeEvents(state, events)
}

function mergeEvents(state: ActiveState, events: UsageEvent[]): void {
  events.forEach((event) => {
    const bufferKey = `${event.t}|${event.k}`
    const entry = state.buffer.get(bufferKey)
    if (entry) {
      entry.c += event.c
      entry.d += event.d
    } else {
      state.buffer.set(bufferKey, { c: event.c, d: event.d })
    }
  })
}

/** Returns true when the error ended collection (missing RPC or permission denied). */
function handleFatalError(code: string | null | undefined): boolean {
  if (code === "42883" || code === "PGRST202") {
    disabledForRun = true
    stopUsageTracking()
    return true
  }
  if (code === "42501") {
    stopUsageTracking()
    return true
  }
  return false
}

/** Resolves the current session only when it still belongs to the buffer owner. */
async function getOwnerAccessToken(state: ActiveState): Promise<string | null> {
  const ownerGeneration = generation
  try {
    const { data } = await supabase.auth.getSession()
    if (ownerGeneration !== generation || active !== state) return null
    const session = data.session
    if (!session || session.user.id !== state.ownerUserId) {
      stopUsageTracking()
      return null
    }
    return session.access_token
  } catch {
    return null
  }
}

async function flushBuffer(force: boolean): Promise<void> {
  const state = active
  if (!state || state.buffer.size === 0 || isOffline()) return
  if (state.flushInFlight && !force) return
  state.flushInFlight = true
  const sendGeneration = generation
  try {
    const token = await getOwnerAccessToken(state)
    if (!token || sendGeneration !== generation) return
    const events = takeEvents(state)
    if (events.length === 0) return
    try {
      // Pin the owner's verified token: supabase-js only adds its own Authorization when none is set,
      // so a session swapped by another tab between the check and the request cannot re-attribute the batch.
      const { error } = await supabase
        .rpc("record_usage_events", {
          p_platform: state.platform,
          p_events: events as unknown as Json,
        })
        .setHeader("Authorization", `Bearer ${token}`)
      if (sendGeneration !== generation) return
      if (!error) {
        state.failures = 0
        return
      }
      if (handleFatalError(error.code)) return
      restoreEvents(state, events)
    } catch {
      if (sendGeneration === generation) restoreEvents(state, events)
    }
  } finally {
    state.flushInFlight = false
  }
}

/**
 * Hidden / pagehide path: `fetch(..., { keepalive: true })` with the owner's bearer token (CREV-008).
 * `pagehide` is one-shot: failures are not restored.
 */
async function sendKeepalive(state: ActiveState, oneShot: boolean): Promise<void> {
  if (state.buffer.size === 0 || isOffline()) return
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey) return
  const sendGeneration = generation
  const token = await getOwnerAccessToken(state)
  if (!token || sendGeneration !== generation || state.buffer.size === 0) return

  const events = takeEvents(state)
  const body = JSON.stringify({ p_platform: state.platform, p_events: events })
  if (new TextEncoder().encode(body).length > USAGE_KEEPALIVE_MAX_BYTES) {
    if (oneShot) return
    mergeEvents(state, events)
    await flushBuffer(false)
    return
  }

  try {
    const response = await fetch(`${baseUrl}/rest/v1/rpc/record_usage_events`, {
      method: "POST",
      keepalive: true,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body,
    })
    if (sendGeneration !== generation) return
    if (response.ok) {
      state.failures = 0
      return
    }
    let code: string | undefined
    try {
      code = ((await response.json()) as { code?: string })?.code
    } catch {
      code = undefined
    }
    if (sendGeneration !== generation || handleFatalError(code) || oneShot) return
    restoreEvents(state, events)
  } catch {
    if (!oneShot && sendGeneration === generation) restoreEvents(state, events)
  }
}

export function resetUsageTrackerForTests(): void {
  stopUsageTracking()
  disabledForRun = false
  currentScreen = null
  currentTab = null
}
