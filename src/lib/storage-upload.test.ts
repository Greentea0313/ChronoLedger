import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { upload, download, remove, from, fromResult } = vi.hoisted(() => {
  const upload = vi.fn()
  const download = vi.fn()
  const remove = vi.fn()
  // Without `list` the module falls back to downloading directly (the pre-listing behavior).
  const fromResult: Record<string, unknown> = { upload, download, remove }
  const from = vi.fn(() => fromResult)
  return { upload, download, remove, from, fromResult }
})

vi.mock("@/lib/supabase/client", () => ({ supabase: { storage: { from } } }))

import {
  clearUserIconCache,
  deleteCustomCharacterIcon,
  deleteProfileAvatar,
  deleteUserIcon,
  downloadProfileAvatar,
  downloadUserIcon,
  getCustomCharacterIconPath,
  getCustomCharacterIconUrl,
  getUserIconPath,
  uploadCustomCharacterIcon,
  uploadProfileAvatar,
  uploadUserIcon,
} from "./storage-upload"

const USER_ID = "user-1"
const CHARACTER_ID = "char-1"
const CHARACTER_PATH = `${USER_ID}/characters/${CHARACTER_ID}.webp`

describe("storage-upload (R13 custom character icons)", () => {
  let objectUrlCounter = 0
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL

  beforeEach(() => {
    objectUrlCounter = 0
    URL.createObjectURL = vi.fn(() => `blob:mock-${++objectUrlCounter}`)
    URL.revokeObjectURL = vi.fn()
    upload.mockResolvedValue({ error: null })
    remove.mockResolvedValue({ error: null })
    download.mockResolvedValue({ data: new Blob(["x"]), error: null })
  })

  afterEach(() => {
    clearUserIconCache()
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    vi.clearAllMocks()
  })

  it("builds the character icon path as {userId}/characters/{characterId}.webp", () => {
    expect(getCustomCharacterIconPath(USER_ID, CHARACTER_ID)).toBe(CHARACTER_PATH)
  })

  it("uploads a character icon to the private user-icons bucket with upsert", async () => {
    const blob = new Blob(["webp"], { type: "image/webp" })
    await uploadCustomCharacterIcon(USER_ID, CHARACTER_ID, blob)

    expect(from).toHaveBeenCalledWith("user-icons")
    expect(upload).toHaveBeenCalledWith(CHARACTER_PATH, blob, { contentType: "image/webp", upsert: true })
  })

  it("keeps the game icon path unchanged", async () => {
    const blob = new Blob(["webp"], { type: "image/webp" })
    await uploadUserIcon(USER_ID, "game-1", blob)

    expect(upload).toHaveBeenCalledWith(`${USER_ID}/game-1.webp`, blob, { contentType: "image/webp", upsert: true })
  })

  it("downloads a character icon by its full object path and caches the object URL", async () => {
    const first = await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)
    const second = await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)

    expect(download).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledWith(CHARACTER_PATH)
    expect(first).toBe("blob:mock-1")
    expect(second).toBe(first)
  })

  it("does not share cache entries between a game icon and a character icon", async () => {
    // A game id equal to a character id must not collide because character keys use the full object path.
    const gameUrl = await downloadUserIcon(USER_ID, CHARACTER_ID)
    const characterUrl = await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)

    expect(download).toHaveBeenCalledTimes(2)
    expect(download).toHaveBeenNthCalledWith(1, `${USER_ID}/${CHARACTER_ID}.webp`)
    expect(download).toHaveBeenNthCalledWith(2, CHARACTER_PATH)
    expect(gameUrl).not.toBe(characterUrl)
  })

  it("returns null and caches the miss when the object does not exist", async () => {
    download.mockResolvedValue({ data: null, error: { name: "StorageApiError", message: "Object not found" } })

    expect(await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)).toBeNull()
    expect(await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)).toBeNull()
    expect(download).toHaveBeenCalledTimes(1)
  })

  it("throws on unexpected download errors", async () => {
    download.mockResolvedValue({ data: null, error: { name: "Other", message: "boom" } })

    await expect(getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)).rejects.toThrow("이미지 다운로드에 실패했습니다")
  })

  it("replaces the cached object URL after a re-upload", async () => {
    const before = await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)
    await uploadCustomCharacterIcon(USER_ID, CHARACTER_ID, new Blob(["new"]))
    const after = await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(before)
    expect(after).not.toBe(before)
    expect(download).toHaveBeenCalledTimes(1)
  })

  it("removes the character icon object and clears its cache entry", async () => {
    await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)
    await deleteCustomCharacterIcon(USER_ID, CHARACTER_ID)

    expect(remove).toHaveBeenCalledWith([CHARACTER_PATH, `${USER_ID}/characters/${CHARACTER_ID}.gif`])

    await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)
    expect(download).toHaveBeenCalledTimes(2)
  })

  it("keeps the game icon delete path covering both .webp and .gif when listing is unavailable", async () => {
    await deleteUserIcon(USER_ID, "game-1")

    expect(remove).toHaveBeenCalledWith([`${USER_ID}/game-1.webp`, `${USER_ID}/game-1.gif`])
  })

  describe("folder listing before download", () => {
    afterEach(() => {
      delete (fromResult as { list?: unknown }).list
    })

    it("skips the download when the folder listing has no such object", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: "game-1.webp" }], error: null })
      ;(fromResult as { list?: unknown }).list = list

      expect(await downloadUserIcon(USER_ID, "game-2")).toBeNull()
      expect(await downloadUserIcon(USER_ID, "game-3")).toBeNull()
      expect(await downloadUserIcon(USER_ID, "game-1")).toBe("blob:mock-1")

      expect(list).toHaveBeenCalledTimes(1)
      expect(list).toHaveBeenCalledWith(USER_ID, { limit: 1000 })
      expect(download).toHaveBeenCalledTimes(1)
      expect(download).toHaveBeenCalledWith(`${USER_ID}/game-1.webp`)
    })

    it("lists the characters folder separately from game icons", async () => {
      const list = vi.fn().mockResolvedValue({ data: [], error: null })
      ;(fromResult as { list?: unknown }).list = list

      expect(await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)).toBeNull()
      expect(list).toHaveBeenCalledWith(`${USER_ID}/characters`, { limit: 1000 })
      expect(download).not.toHaveBeenCalled()
    })

    it("falls back to downloading when the listing fails or may be truncated", async () => {
      const list = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: { message: "boom" } })
        .mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => ({ name: `${i}.webp` })), error: null })
      ;(fromResult as { list?: unknown }).list = list

      await downloadUserIcon(USER_ID, "game-1")
      await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID)

      expect(download).toHaveBeenCalledTimes(2)
    })

    it("drops a deleted icon from the cached listing", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: "game-1.webp" }], error: null })
      ;(fromResult as { list?: unknown }).list = list

      await downloadUserIcon(USER_ID, "game-1")
      await deleteUserIcon(USER_ID, "game-1")

      expect(await downloadUserIcon(USER_ID, "game-1")).toBeNull()
      expect(download).toHaveBeenCalledTimes(1)
      expect(list).toHaveBeenCalledTimes(1)
    })

    it("R122: uploads .gif, cleans up opposite .webp, and cleans up .gif when switching back to .webp", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: "game-1.webp" }], error: null })
      ;(fromResult as { list?: unknown }).list = list

      const gifBlob = new Blob(["GIF89a"], { type: "image/gif" })
      const uploadedGifPath = await uploadUserIcon(USER_ID, "game-1", gifBlob)
      expect(uploadedGifPath).toBe(getUserIconPath(USER_ID, "game-1", "gif"))
      expect(upload).toHaveBeenCalledWith(`${USER_ID}/game-1.gif`, gifBlob, { contentType: "image/gif", upsert: true })
      expect(remove).toHaveBeenCalledWith([`${USER_ID}/game-1.webp`])

      remove.mockClear()
      const webpBlob = new Blob(["webp"], { type: "image/webp" })
      const uploadedWebpPath = await uploadUserIcon(USER_ID, "game-1", webpBlob)
      expect(uploadedWebpPath).toBe(`${USER_ID}/game-1.webp`)
      expect(upload).toHaveBeenCalledWith(`${USER_ID}/game-1.webp`, webpBlob, { contentType: "image/webp", upsert: true })
      expect(remove).toHaveBeenCalledWith([`${USER_ID}/game-1.gif`])
    })

    it("R122: prefers .gif over .webp when downloading profile avatar without an explicit path, and deletes all existing extensions", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: "profile.webp" }, { name: "profile.gif" }], error: null })
      ;(fromResult as { list?: unknown }).list = list

      expect(await downloadProfileAvatar(USER_ID)).toBe("blob:mock-1")
      expect(download).toHaveBeenCalledWith(`${USER_ID}/profile.gif`)

      await deleteProfileAvatar(USER_ID)
      expect(remove).toHaveBeenCalledWith([`${USER_ID}/profile.webp`, `${USER_ID}/profile.gif`])
      expect(await downloadProfileAvatar(USER_ID)).toBeNull()
    })

    it("R122: prioritizes explicit customIconPath on download and handles character .gif replacement", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: `${CHARACTER_ID}.webp` }], error: null })
      ;(fromResult as { list?: unknown }).list = list

      const gifBlob = new Blob(["GIF89a"], { type: "image/gif" })
      const path = await uploadCustomCharacterIcon(USER_ID, CHARACTER_ID, gifBlob)
      expect(path).toBe(getCustomCharacterIconPath(USER_ID, CHARACTER_ID, "gif"))
      expect(remove).toHaveBeenCalledWith([CHARACTER_PATH])

      clearUserIconCache()
      const listAfter = vi.fn().mockResolvedValue({ data: [{ name: `${CHARACTER_ID}.gif` }], error: null })
      ;(fromResult as { list?: unknown }).list = listAfter

      expect(await getCustomCharacterIconUrl(USER_ID, CHARACTER_ID, path)).toBe("blob:mock-2")
      expect(download).toHaveBeenCalledWith(`${USER_ID}/characters/${CHARACTER_ID}.gif`)
    })

    it("R122: does not fail upload when opposite-extension cleanup errors", async () => {
      const list = vi.fn().mockResolvedValue({ data: [{ name: "profile.webp" }], error: null })
      ;(fromResult as { list?: unknown }).list = list
      remove.mockRejectedValueOnce(new Error("temporary cleanup failure"))

      const gifBlob = new Blob(["GIF89a"], { type: "image/gif" })
      await expect(uploadProfileAvatar(USER_ID, gifBlob)).resolves.toBe(`${USER_ID}/profile.gif`)
    })

    it("R122-REV-001: shows the newer avatar when a failed cleanup left both .gif and .webp", async () => {
      const list = vi.fn().mockResolvedValue({
        data: [
          { name: "profile.gif", updated_at: "2026-11-29T10:00:00.000Z" },
          { name: "profile.webp", updated_at: "2026-11-30T10:00:00.000Z" },
        ],
        error: null,
      })
      ;(fromResult as { list?: unknown }).list = list

      expect(await downloadProfileAvatar(USER_ID)).toBe("blob:mock-1")
      expect(download).toHaveBeenCalledWith(`${USER_ID}/profile.webp`)

      clearUserIconCache()
      download.mockClear()
      list.mockResolvedValue({
        data: [
          { name: "profile.gif", updated_at: "2026-11-30T11:00:00.000Z" },
          { name: "profile.webp", updated_at: "2026-11-30T10:00:00.000Z" },
        ],
        error: null,
      })
      await downloadProfileAvatar(USER_ID)
      expect(download).toHaveBeenCalledWith(`${USER_ID}/profile.gif`)
    })
  })

  it("surfaces upload and delete errors", async () => {
    upload.mockResolvedValue({ error: { message: "denied" } })
    remove.mockResolvedValue({ error: { message: "denied" } })

    await expect(uploadCustomCharacterIcon(USER_ID, CHARACTER_ID, new Blob(["x"]))).rejects.toThrow("이미지 업로드에 실패했습니다")
    await expect(deleteCustomCharacterIcon(USER_ID, CHARACTER_ID)).rejects.toThrow("이미지 삭제에 실패했습니다")
  })
})
