// Per-user "my games" display order and onboarding dismissal, kept in localStorage (no DB migration needed).

const ORDER_KEY_PREFIX = "gachanote:game-order:"
const ONBOARDING_KEY_PREFIX = "gachanote:game-onboarding-dismissed:"
const LANDING_GAME_KEY = "gachanote:landing-game"

function getStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

function unique(ids: readonly string[]): string[] {
  return Array.from(new Set(ids))
}

export function loadGameOrder(userId: string | null | undefined): string[] {
  if (!userId) return []
  try {
    const raw = getStorage()?.getItem(`${ORDER_KEY_PREFIX}${userId}`)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return unique(parsed.filter((item): item is string => typeof item === "string"))
  } catch {
    return []
  }
}

export function saveGameOrder(userId: string | null | undefined, orderedGameIds: string[]): void {
  if (!userId) return
  try {
    getStorage()?.setItem(`${ORDER_KEY_PREFIX}${userId}`, JSON.stringify(unique(orderedGameIds)))
  } catch {
    // Storage may be full or blocked; the order then falls back to name sorting.
  }
}

/** Ordered ids first (by their index), the rest afterwards in Korean name order. Returns a new array. */
export function sortByGameOrder<T>(
  items: readonly T[],
  orderedGameIds: readonly string[],
  getId: (item: T) => string,
  getName: (item: T) => string,
): T[] {
  const indexById = new Map<string, number>()
  orderedGameIds.forEach((id, index) => {
    if (!indexById.has(id)) indexById.set(id, index)
  })
  return [...items].sort((a, b) => {
    const indexA = indexById.get(getId(a))
    const indexB = indexById.get(getId(b))
    if (indexA !== undefined && indexB !== undefined) return indexA - indexB
    if (indexA !== undefined) return -1
    if (indexB !== undefined) return 1
    return getName(a).localeCompare(getName(b), "ko")
  })
}

/**
 * Tie-break comparator that follows the user's game order: ordered games first (by position),
 * then games not in the order, then items without a game. Returns 0 for equal rank so a stable sort keeps the input order.
 */
export function compareByGameOrder(
  orderedGameIds: readonly string[],
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  const rank = (id: string | null | undefined) => {
    if (!id) return Number.MAX_SAFE_INTEGER
    const index = orderedGameIds.indexOf(id)
    return index < 0 ? Number.MAX_SAFE_INTEGER - 1 : index
  }
  return rank(a) - rank(b)
}

/** Swaps `gameId` with its neighbour; out-of-range or unknown ids return an unchanged copy. */
export function moveGameInOrder(currentOrderedIds: readonly string[], gameId: string, direction: "up" | "down"): string[] {
  const next = [...currentOrderedIds]
  const index = next.indexOf(gameId)
  const target = direction === "up" ? index - 1 : index + 1
  if (index < 0 || target < 0 || target >= next.length) return next
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Removes this user's order and onboarding-dismissed keys (logout / account deletion on a shared device). */
export function clearUserGameOrderStorage(userId: string | null | undefined): void {
  if (!userId) return
  try {
    const storage = getStorage()
    storage?.removeItem(`${ORDER_KEY_PREFIX}${userId}`)
    storage?.removeItem(`${ONBOARDING_KEY_PREFIX}${userId}`)
  } catch {
    // Blocked storage has nothing to clear.
  }
}

export function isGameOnboardingDismissed(userId: string | null | undefined): boolean {
  if (!userId) return false
  try {
    return getStorage()?.getItem(`${ONBOARDING_KEY_PREFIX}${userId}`) === "1"
  } catch {
    return false
  }
}

export function dismissGameOnboarding(userId: string | null | undefined): void {
  if (!userId) return
  try {
    getStorage()?.setItem(`${ONBOARDING_KEY_PREFIX}${userId}`, "1")
  } catch {
    // Without storage the modal may reappear on the next visit.
  }
}

/** R185-08: game page the visitor came from before signing up; the onboarding modal preselects it. */
export function saveLandingGame(gameId: string): void {
  try {
    getStorage()?.setItem(LANDING_GAME_KEY, gameId)
  } catch {
    // Without storage the onboarding modal keeps its default selection.
  }
}

export function loadLandingGame(): string | null {
  try {
    return getStorage()?.getItem(LANDING_GAME_KEY) ?? null
  } catch {
    return null
  }
}

export function clearLandingGame(): void {
  try {
    getStorage()?.removeItem(LANDING_GAME_KEY)
  } catch {
    // Blocked storage has nothing to clear.
  }
}

export interface UserGameOrderRow {
  game_id: string
  sort_order?: number | null
}

/** Extracts valid `sort_order >= 1` rows sorted ascending (tie-break by `game_id`). */
export function extractDbGameOrder(rows: readonly UserGameOrderRow[]): string[] {
  const ordered = rows
    .filter(
      (row): row is UserGameOrderRow & { sort_order: number } =>
        typeof row.sort_order === "number" && Number.isFinite(row.sort_order) && row.sort_order >= 1,
    )
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.game_id.localeCompare(b.game_id))
  return unique(ordered.map((row) => row.game_id))
}

export interface EffectiveGameOrderResult {
  orderedIds: string[]
  shouldMigrateLocalToDb: boolean
  migrationIds?: string[]
}

/**
 * Resolves effective game order from DB `sort_order` (SSOT) or conditional 1-time localStorage fallback.
 * - If any row has `sort_order >= 1`, syncs localStorage cache to `dbOrder` and returns `shouldMigrateLocalToDb: false`.
 * - If all rows have `sort_order` null/unset and localStorage overlaps current rows, computes full `migrationIds`.
 */
export function resolveEffectiveGameOrder<T extends UserGameOrderRow>({
  userId,
  rows,
  getName,
}: {
  userId: string | null | undefined
  rows: readonly T[]
  getName: (row: T) => string
}): EffectiveGameOrderResult {
  const dbOrder = extractDbGameOrder(rows)
  if (dbOrder.length > 0) {
    saveGameOrder(userId, dbOrder)
    return { orderedIds: dbOrder, shouldMigrateLocalToDb: false }
  }

  if (rows.length > 0) {
    const localOrder = loadGameOrder(userId)
    if (localOrder.length > 0) {
      const rowIds = new Set(rows.map((row) => row.game_id))
      if (localOrder.some((id) => rowIds.has(id))) {
        const migrationIds = sortByGameOrder(rows, localOrder, (row) => row.game_id, getName).map((row) => row.game_id)
        return { orderedIds: localOrder, shouldMigrateLocalToDb: true, migrationIds }
      }
    }
  }

  return { orderedIds: [], shouldMigrateLocalToDb: false }
}

export function isSortOrderColumnMissingError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.code === "42703" || error.code === "PGRST204" || /sort_order/i.test(error.message ?? "")
}

export function isReorderRpcMissingError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.code === "PGRST202" || error.code === "42883" || /reorder_user_games/i.test(error.message ?? "")
}

const migratedUsersInMemory = new Set<string>()

export function clearMigratedUserOrderMemory(userId?: string): void {
  if (userId) {
    migratedUsersInMemory.delete(userId)
  } else {
    migratedUsersInMemory.clear()
  }
}

export async function migrateLocalGameOrderToDbIfNeeded(
  rpcCaller: { rpc: (fn: "reorder_user_games", args: { p_game_ids: string[] }) => PromiseLike<{ error: { code?: string; message?: string } | null }> },
  userId: string | null | undefined,
  migrationIds: readonly string[] | undefined,
  options?: { isSortOrderSupported?: boolean },
): Promise<void> {
  if (!userId || !migrationIds || migrationIds.length === 0) return
  if (options?.isSortOrderSupported === false) return
  if (typeof navigator !== "undefined" && navigator.onLine === false) return
  if (migratedUsersInMemory.has(userId)) return

  migratedUsersInMemory.add(userId)
  try {
    const { error } = await rpcCaller.rpc("reorder_user_games", { p_game_ids: [...migrationIds] })
    if (error && !isReorderRpcMissingError(error)) {
      migratedUsersInMemory.delete(userId)
    }
  } catch {
    migratedUsersInMemory.delete(userId)
  }
}
