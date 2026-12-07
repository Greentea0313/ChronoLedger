import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  handlePurgeAccountDeletionsRequest,
  purgeUserIconsStorage,
  type PurgeAccountDeletionsEnv,
} from "../../supabase/functions/purge-account-deletions/index"

const VALID_SECRET = "r142-account-deletion-webhook-secret-32-chars-minimum"
const VALID_USER_ID = "11111111-2222-3333-4444-555555555555"
const VALID_REQUEST_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"

const baseEnv: PurgeAccountDeletionsEnv = {
  supabaseUrl: "https://example.supabase.co",
  serviceRoleKey: "sb-service-role-secret-key-do-not-log",
  webhookSecret: VALID_SECRET,
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function makeRequest(options?: { method?: string; secret?: string | null }): Request {
  const headers = new Headers()
  if (options?.secret !== null) {
    headers.set("x-webhook-secret", options?.secret ?? VALID_SECRET)
  }
  return new Request("https://example.supabase.co/functions/v1/purge-account-deletions", {
    method: options?.method ?? "POST",
    headers,
  })
}

describe("purge-account-deletions Edge Function (R142 142-8)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("rejects non-POST (405), missing/short webhook secret config (503), and missing/mismatched header (401)", async () => {
    const fetchMock = vi.fn()

    const getRes = await handlePurgeAccountDeletionsRequest(makeRequest({ method: "GET" }), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(getRes.status).toBe(405)

    const shortSecretRes = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: { ...baseEnv, webhookSecret: "too-short-secret" },
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(shortSecretRes.status).toBe(503)

    const missingSecretConfigRes = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: { ...baseEnv, webhookSecret: "" },
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(missingSecretConfigRes.status).toBe(503)

    const missingHeaderRes = await handlePurgeAccountDeletionsRequest(makeRequest({ secret: null }), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })
    expect(missingHeaderRes.status).toBe(401)

    const wrongSecretRes = await handlePurgeAccountDeletionsRequest(
      makeRequest({ secret: `${VALID_SECRET}-wrong` }),
      {
        env: baseEnv,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    )
    expect(wrongSecretRes.status).toBe(401)

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("returns zero counts immediately when no deletion requests are claimed", async () => {
    const fetchMock = vi.fn(async () => jsonRes([]))

    const res = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ claimed: 0, storageCleaned: 0, completed: 0, failed: 0 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("recursively scans root + characters subfolder + >100 pagination, deletes in 100-item chunks, verifies empty, and calls mark + purge RPCs", async () => {
    const rootPage1 = [
      { id: "obj-profile", name: "profile.webp" },
      { id: "obj-game-1", name: "game-1.gif" },
      { id: null, name: "characters" },
      ...Array.from({ length: 97 }, (_, idx) => ({ id: `obj-root-${idx}`, name: `game-${idx + 2}.webp` })),
    ]
    const rootPage2 = [{ id: "obj-root-extra", name: "game-99.webp" }]
    const charactersPage1 = [
      { id: "obj-char-1", name: "char-1.webp" },
      { id: "obj-char-2", name: "char-2.gif" },
    ]

    let deletedAll = false
    const removedChunks: string[][] = []
    const rpcOrder: string[] = []

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? "GET"
      const body = init?.body ? JSON.parse(String(init.body)) : null

      if (url.endsWith("/rest/v1/rpc/claim_account_deletion_requests")) {
        rpcOrder.push("claim")
        return jsonRes([
          {
            id: VALID_REQUEST_ID,
            user_id: VALID_USER_ID,
            status: "STORAGE_CLEANUP",
            attempt_count: 1,
            storage_completed_at: null,
          },
        ])
      }

      if (url.endsWith("/storage/v1/object/list/user-icons") && method === "POST") {
        if (deletedAll) return jsonRes([])
        if (body.prefix === VALID_USER_ID && body.offset === 0) return jsonRes(rootPage1)
        if (body.prefix === VALID_USER_ID && body.offset === 100) return jsonRes(rootPage2)
        if (body.prefix === `${VALID_USER_ID}/characters` && body.offset === 0) return jsonRes(charactersPage1)
        return jsonRes([])
      }

      if (url.endsWith("/storage/v1/object/user-icons") && method === "DELETE") {
        removedChunks.push(body.prefixes as string[])
        if (removedChunks.reduce((acc, c) => acc + c.length, 0) === 102) {
          deletedAll = true
        }
        return jsonRes([])
      }

      if (url.endsWith("/rest/v1/rpc/mark_account_deletion_storage_completed")) {
        rpcOrder.push("mark_storage")
        expect(body).toEqual({ p_request_id: VALID_REQUEST_ID })
        return jsonRes(true)
      }

      if (url.endsWith("/rest/v1/rpc/purge_expired_account_deletion_requests")) {
        rpcOrder.push("purge")
        expect(body).toEqual({ p_limit: 10 })
        return jsonRes(1)
      }

      throw new Error(`Unexpected fetch call: ${method} ${url}`)
    })

    const res = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      claimed: 1,
      storageCleaned: 1,
      completed: 1,
      failed: 0,
    })

    // 102 objects total (99 root files + 1 page-2 root file + 2 characters files) deleted in 100 + 2 chunks
    expect(removedChunks.map((chunk) => chunk.length)).toEqual([100, 2])
    const allDeleted = removedChunks.flat()
    expect(allDeleted).toContain(`${VALID_USER_ID}/profile.webp`)
    expect(allDeleted).toContain(`${VALID_USER_ID}/game-1.gif`)
    expect(allDeleted).toContain(`${VALID_USER_ID}/game-99.webp`)
    expect(allDeleted).toContain(`${VALID_USER_ID}/characters/char-1.webp`)
    expect(allDeleted).toContain(`${VALID_USER_ID}/characters/char-2.gif`)
    expect(allDeleted.every((p) => p.startsWith(`${VALID_USER_ID}/`))).toBe(true)
    expect(rpcOrder).toEqual(["claim", "mark_storage", "purge"])
  })

  it("blocks invalid non-UUID user_id before calling Storage API (tenant isolation)", async () => {
    const fetchMock = vi.fn()

    await expect(
      purgeUserIconsStorage("../other-user", baseEnv, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow("INVALID_USER_ID")
    await expect(
      purgeUserIconsStorage("", baseEnv, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow("INVALID_USER_ID")
    await expect(
      purgeUserIconsStorage("not-a-uuid", baseEnv, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow("INVALID_USER_ID")

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("records failure via fail_account_deletion_request on Storage API error and emits Zero-PII logs", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const failCalls: unknown[] = []

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? JSON.parse(String(init.body)) : null

      if (url.endsWith("/rest/v1/rpc/claim_account_deletion_requests")) {
        return jsonRes([
          {
            id: VALID_REQUEST_ID,
            user_id: VALID_USER_ID,
            status: "STORAGE_CLEANUP",
            attempt_count: 1,
            storage_completed_at: null,
          },
        ])
      }

      if (url.endsWith("/storage/v1/object/list/user-icons")) {
        return jsonRes([{ id: "obj-1", name: "secret-profile-name.webp" }])
      }

      if (url.endsWith("/storage/v1/object/user-icons") && init?.method === "DELETE") {
        return jsonRes({ error: "storage outage" }, 500)
      }

      if (url.endsWith("/rest/v1/rpc/fail_account_deletion_request")) {
        failCalls.push(body)
        return jsonRes("PENDING")
      }

      throw new Error(`Unexpected fetch call: ${url}`)
    })

    const res = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      claimed: 1,
      storageCleaned: 0,
      completed: 0,
      failed: 1,
    })

    expect(failCalls).toEqual([
      {
        p_request_id: VALID_REQUEST_ID,
        p_error_code: "STORAGE_REMOVE_FAILED",
        p_storage_completed: false,
      },
    ])

    // Zero-PII log verification: request_id allowed; user_id, filenames, webhook URL, secrets, and service key forbidden.
    const allLogText = [...warnSpy.mock.calls, ...errorSpy.mock.calls].flat().join(" ")
    expect(allLogText).toContain(VALID_REQUEST_ID)
    expect(allLogText).not.toContain(VALID_USER_ID)
    expect(allLogText).not.toContain("secret-profile-name.webp")
    expect(allLogText).not.toContain(VALID_SECRET)
    expect(allLogText).not.toContain(baseEnv.serviceRoleKey)
    expect(allLogText).not.toContain(baseEnv.supabaseUrl)
  })

  it("skips Storage API deletion when storage_completed_at is already set and records DB_PURGE_RPC_FAILED if purge RPC fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const failCalls: unknown[] = []
    let storageCalled = false

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? JSON.parse(String(init.body)) : null

      if (url.includes("/storage/v1/object/")) {
        storageCalled = true
      }

      if (url.endsWith("/rest/v1/rpc/claim_account_deletion_requests")) {
        return jsonRes([
          {
            id: VALID_REQUEST_ID,
            user_id: VALID_USER_ID,
            status: "DATA_CLEANUP",
            attempt_count: 2,
            storage_completed_at: "2026-12-07T06:00:00Z",
          },
        ])
      }

      if (url.endsWith("/rest/v1/rpc/mark_account_deletion_storage_completed")) {
        return jsonRes(true)
      }

      if (url.endsWith("/rest/v1/rpc/purge_expired_account_deletion_requests")) {
        return jsonRes({ message: "db error" }, 500)
      }

      if (url.endsWith("/rest/v1/rpc/fail_account_deletion_request")) {
        failCalls.push(body)
        return jsonRes("DATA_CLEANUP")
      }

      throw new Error(`Unexpected fetch call: ${url}`)
    })

    const res = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: baseEnv,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(storageCalled).toBe(false)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      claimed: 1,
      storageCleaned: 1,
      completed: 0,
      failed: 1,
    })
    expect(failCalls).toEqual([
      {
        p_request_id: VALID_REQUEST_ID,
        p_error_code: "DB_PURGE_RPC_FAILED",
        p_storage_completed: true,
      },
    ])
    expect(errorSpy).toHaveBeenCalled()
  })

  it("rejects path traversal entries from Storage list (INVALID_STORAGE_ENTRY) and fails with STORAGE_NOT_EMPTY if files remain after delete", async () => {
    const traversalFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith("/storage/v1/object/list/user-icons")) {
        return jsonRes([{ id: "obj-bad", name: "../victim/profile.webp" }])
      }
      throw new Error(`Unexpected fetch call: ${url}`)
    })

    await expect(
      purgeUserIconsStorage(VALID_USER_ID, baseEnv, traversalFetch as unknown as typeof fetch),
    ).rejects.toThrow("INVALID_STORAGE_ENTRY")

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    const failCalls: unknown[] = []
    const remainingFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const body = init?.body ? JSON.parse(String(init.body)) : null

      if (url.endsWith("/rest/v1/rpc/claim_account_deletion_requests")) {
        return jsonRes([
          {
            id: VALID_REQUEST_ID,
            user_id: VALID_USER_ID,
            status: "STORAGE_CLEANUP",
            attempt_count: 1,
            storage_completed_at: null,
          },
        ])
      }
      if (url.endsWith("/storage/v1/object/list/user-icons")) {
        return jsonRes([{ id: "obj-stubborn", name: "stubborn.webp" }])
      }
      if (url.endsWith("/storage/v1/object/user-icons") && init?.method === "DELETE") {
        return jsonRes([])
      }
      if (url.endsWith("/rest/v1/rpc/fail_account_deletion_request")) {
        failCalls.push(body)
        return jsonRes("PENDING")
      }
      throw new Error(`Unexpected fetch call: ${url}`)
    })

    const res = await handlePurgeAccountDeletionsRequest(makeRequest(), {
      env: baseEnv,
      fetchImpl: remainingFetch as unknown as typeof fetch,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ claimed: 1, storageCleaned: 0, completed: 0, failed: 1 })
    expect(failCalls).toEqual([
      {
        p_request_id: VALID_REQUEST_ID,
        p_error_code: "STORAGE_NOT_EMPTY",
        p_storage_completed: false,
      },
    ])
    expect(warnSpy).toHaveBeenCalled()
  })
})
