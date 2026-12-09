import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  compareByGameOrder,
  clearMigratedUserOrderMemory,
  clearUserGameOrderStorage,
  dismissGameOnboarding,
  extractDbGameOrder,
  isGameOnboardingDismissed,
  isReorderRpcMissingError,
  isSortOrderColumnMissingError,
  loadGameOrder,
  migrateLocalGameOrderToDbIfNeeded,
  moveGameInOrder,
  resolveEffectiveGameOrder,
  saveGameOrder,
  sortByGameOrder,
} from "./game-order-storage"

describe("game order storage", () => {
  beforeEach(() => {
    window.localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("round-trips a de-duplicated order per user", () => {
    saveGameOrder("u1", ["b", "a", "b"])
    saveGameOrder("u2", ["x"])
    expect(loadGameOrder("u1")).toEqual(["b", "a"])
    expect(loadGameOrder("u2")).toEqual(["x"])
    expect(window.localStorage.getItem("gachanote:game-order:u1")).toBe('["b","a"]')
  })

  it("returns [] for anonymous users, missing keys and corrupted data", () => {
    expect(loadGameOrder(null)).toEqual([])
    expect(loadGameOrder(undefined)).toEqual([])
    expect(loadGameOrder("u1")).toEqual([])
    window.localStorage.setItem("gachanote:game-order:u1", "{not json")
    expect(loadGameOrder("u1")).toEqual([])
    window.localStorage.setItem("gachanote:game-order:u1", '{"a":1}')
    expect(loadGameOrder("u1")).toEqual([])
    window.localStorage.setItem("gachanote:game-order:u1", '["a",1,null,"a","b"]')
    expect(loadGameOrder("u1")).toEqual(["a", "b"])
  })

  it("does nothing without a user id", () => {
    saveGameOrder(null, ["a"])
    dismissGameOnboarding(undefined)
    expect(window.localStorage.length).toBe(0)
  })

  it("survives storage failures", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota")
    })
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    expect(() => saveGameOrder("u1", ["a"])).not.toThrow()
    expect(() => dismissGameOnboarding("u1")).not.toThrow()
    expect(loadGameOrder("u1")).toEqual([])
    expect(isGameOnboardingDismissed("u1")).toBe(false)
  })

  it("clears only the given user's order and onboarding keys", () => {
    saveGameOrder("u1", ["a"])
    dismissGameOnboarding("u1")
    saveGameOrder("u2", ["x"])
    dismissGameOnboarding("u2")
    window.localStorage.setItem("unrelated", "keep")

    clearUserGameOrderStorage("u1")

    expect(loadGameOrder("u1")).toEqual([])
    expect(isGameOnboardingDismissed("u1")).toBe(false)
    expect(loadGameOrder("u2")).toEqual(["x"])
    expect(isGameOnboardingDismissed("u2")).toBe(true)
    expect(window.localStorage.getItem("unrelated")).toBe("keep")
    expect(() => clearUserGameOrderStorage(null)).not.toThrow()
  })

  it("does not throw when clearing fails", () => {
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    expect(() => clearUserGameOrderStorage("u1")).not.toThrow()
  })

  it("tracks onboarding dismissal per user", () => {
    expect(isGameOnboardingDismissed("u1")).toBe(false)
    dismissGameOnboarding("u1")
    expect(window.localStorage.getItem("gachanote:game-onboarding-dismissed:u1")).toBe("1")
    expect(isGameOnboardingDismissed("u1")).toBe(true)
    expect(isGameOnboardingDismissed("u2")).toBe(false)
    expect(isGameOnboardingDismissed(null)).toBe(false)
  })
})

describe("sortByGameOrder", () => {
  const games = [
    { id: "1", name: "다라" },
    { id: "2", name: "가나" },
    { id: "3", name: "나다" },
    { id: "4", name: "라마" },
  ]
  const sort = (order: string[]) => sortByGameOrder(games, order, (g) => g.id, (g) => g.name).map((g) => g.id)

  it("puts ordered items first by index, then the rest by Korean name", () => {
    expect(sort(["4", "1"])).toEqual(["4", "1", "2", "3"])
  })

  it("ignores unknown ids and falls back to name order when the order is empty", () => {
    expect(sort(["zzz", "3"])).toEqual(["3", "2", "1", "4"])
    expect(sort([])).toEqual(["2", "3", "1", "4"])
  })

  it("returns a new array without mutating the input", () => {
    const before = games.map((g) => g.id)
    const result = sortByGameOrder(games, [], (g) => g.id, (g) => g.name)
    expect(result).not.toBe(games)
    expect(games.map((g) => g.id)).toEqual(before)
  })
})

describe("moveGameInOrder", () => {
  it("swaps with the neighbour", () => {
    expect(moveGameInOrder(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"])
    expect(moveGameInOrder(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"])
  })

  it("returns an unchanged copy at the boundaries or for unknown ids", () => {
    const input = ["a", "b"]
    expect(moveGameInOrder(input, "a", "up")).toEqual(["a", "b"])
    expect(moveGameInOrder(input, "b", "down")).toEqual(["a", "b"])
    expect(moveGameInOrder(input, "z", "up")).toEqual(["a", "b"])
    expect(moveGameInOrder(input, "a", "up")).not.toBe(input)
  })
})

describe("DB game order helpers (R129)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearMigratedUserOrderMemory()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("extractDbGameOrder sorts valid sort_order >= 1 ascending and ignores null/invalid", () => {
    expect(
      extractDbGameOrder([
        { game_id: "g3", sort_order: null },
        { game_id: "g2", sort_order: 2 },
        { game_id: "g0", sort_order: 0 },
        { game_id: "g1", sort_order: 1 },
        { game_id: "g2b", sort_order: 2 },
      ]),
    ).toEqual(["g1", "g2", "g2b"])
  })

  it("resolveEffectiveGameOrder uses DB order as SSOT, syncs localStorage, and does not migrate when any sort_order exists", () => {
    saveGameOrder("u1", ["g3", "g1", "g2"])
    const result = resolveEffectiveGameOrder({
      userId: "u1",
      rows: [
        { game_id: "g1", sort_order: 2, name: "가" },
        { game_id: "g2", sort_order: 1, name: "나" },
        { game_id: "g3", sort_order: null, name: "다" },
      ],
      getName: (row) => row.name,
    })
    expect(result).toEqual({
      orderedIds: ["g2", "g1"],
      shouldMigrateLocalToDb: false,
    })
    expect(loadGameOrder("u1")).toEqual(["g2", "g1"])
  })

  it("resolveEffectiveGameOrder requests 1-time migration when all DB sort_order are null and localStorage overlaps", () => {
    saveGameOrder("u1", ["g2", "stale"])
    const result = resolveEffectiveGameOrder({
      userId: "u1",
      rows: [
        { game_id: "g1", sort_order: null, name: "나다" },
        { game_id: "g2", sort_order: null, name: "다라" },
        { game_id: "g3", sort_order: null, name: "가나" },
      ],
      getName: (row) => row.name,
    })
    expect(result).toEqual({
      orderedIds: ["g2", "stale"],
      shouldMigrateLocalToDb: true,
      migrationIds: ["g2", "g3", "g1"],
    })
  })

  it("resolveEffectiveGameOrder skips migration when localStorage has no intersection", () => {
    saveGameOrder("u1", ["stale-only"])
    const result = resolveEffectiveGameOrder({
      userId: "u1",
      rows: [{ game_id: "g1", sort_order: null, name: "원신" }],
      getName: (row) => row.name,
    })
    expect(result).toEqual({ orderedIds: [], shouldMigrateLocalToDb: false })
  })

  it("detects missing column/RPC errors", () => {
    expect(isSortOrderColumnMissingError({ code: "42703" })).toBe(true)
    expect(isSortOrderColumnMissingError({ code: "PGRST204" })).toBe(true)
    expect(isSortOrderColumnMissingError({ message: "column sort_order does not exist" })).toBe(true)
    expect(isSortOrderColumnMissingError({ code: "40001" })).toBe(false)
    expect(isReorderRpcMissingError({ code: "PGRST202" })).toBe(true)
    expect(isReorderRpcMissingError({ code: "42883" })).toBe(true)
    expect(isReorderRpcMissingError({ message: "Could not find the function public.reorder_user_games" })).toBe(true)
    expect(isReorderRpcMissingError({ code: "40001" })).toBe(false)
  })

  it("migrateLocalGameOrderToDbIfNeeded deduplicates calls per user in memory and skips when unsupported or offline", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null })
    await migrateLocalGameOrderToDbIfNeeded({ rpc }, "u1", ["g1", "g2"], { isSortOrderSupported: false })
    expect(rpc).not.toHaveBeenCalled()

    await migrateLocalGameOrderToDbIfNeeded({ rpc }, "u1", ["g1", "g2"], { isSortOrderSupported: true })
    await migrateLocalGameOrderToDbIfNeeded({ rpc }, "u1", ["g1", "g2"], { isSortOrderSupported: true })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith("reorder_user_games", { p_game_ids: ["g1", "g2"] })
  })
})

describe("compareByGameOrder", () => {
  it("orders by position in the user's game order, then unlisted games, then no game", () => {
    const order = ["g2", "g1"]
    const items = [null, "g3", "g1", "g2"]
    expect([...items].sort((a, b) => compareByGameOrder(order, a, b))).toEqual(["g2", "g1", "g3", null])
  })

  it("returns 0 for equal rank so the input order is kept", () => {
    expect(compareByGameOrder([], "g1", "g2")).toBe(0)
    expect(compareByGameOrder(["g1"], "x", "y")).toBe(0)
  })
})
