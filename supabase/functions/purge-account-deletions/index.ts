/**
 * Supabase Edge Function: purge-account-deletions (R142)
 * Self-contained zero-dependency worker (pure fetch + Web Crypto / TextEncoder).
 *
 * Required secrets:
 * - SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 * - ACCOUNT_DELETION_WEBHOOK_SECRET (minimum 32 chars, matched against x-webhook-secret)
 */

declare const Deno:
  | {
      env: { get(key: string): string | undefined }
      serve: (handler: (req: Request) => Response | Promise<Response>) => void
    }
  | undefined

const textEncoder = new TextEncoder()

const USER_ICONS_BUCKET = "user-icons"
const MIN_WEBHOOK_SECRET_LENGTH = 32
const CLAIM_BATCH_LIMIT = 5
const PURGE_BATCH_LIMIT = 10
const STORAGE_LIST_LIMIT = 100
const STORAGE_REMOVE_CHUNK_SIZE = 100
const MAX_STORAGE_FOLDERS = 50
const MAX_STORAGE_DEPTH = 5
const MAX_STORAGE_PAGES = 50
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface PurgeAccountDeletionsEnv {
  supabaseUrl: string
  serviceRoleKey: string
  webhookSecret?: string
}

interface ClaimedDeletionRequest {
  id: string
  user_id: string | null
  status: string
  attempt_count: number
  storage_completed_at: string | null
}

interface StorageListEntry {
  name?: unknown
  id?: unknown
}

export class PurgeWorkerError extends Error {
  readonly code: string

  constructor(code: string) {
    super(code)
    this.name = "PurgeWorkerError"
    this.code = sanitizeErrorCode(code)
  }
}

function sanitizeErrorCode(code: string): string {
  const cleaned = code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_")
    .slice(0, 50)
  return cleaned || "WORKER_FAILED"
}

function timingSafeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a)
  const bBytes = textEncoder.encode(b)
  const maxLen = Math.max(aBytes.length, bBytes.length)
  let diff = aBytes.length ^ bBytes.length
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0)
  }
  return diff === 0
}

function readEnvFromDeno(): PurgeAccountDeletionsEnv {
  const get = (key: string) => Deno?.env.get(key)?.trim() ?? ""
  return {
    supabaseUrl: get("SUPABASE_URL").replace(/\/+$/, ""),
    serviceRoleKey: get("SUPABASE_SERVICE_ROLE_KEY"),
    webhookSecret: get("ACCOUNT_DELETION_WEBHOOK_SECRET") || undefined,
  }
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function buildServiceHeaders(serviceRoleKey: string): Record<string, string> {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json",
  }
}

async function scanUserIconsTree(
  rootPrefix: string,
  env: PurgeAccountDeletionsEnv,
  fetchImpl: typeof fetch,
): Promise<string[]> {
  const baseUrl = env.supabaseUrl.replace(/\/+$/, "")
  const headers = buildServiceHeaders(env.serviceRoleKey)
  const queue: string[] = [rootPrefix]
  const visited = new Set<string>([rootPrefix])
  const filePaths: string[] = []
  let foldersScanned = 0

  while (queue.length > 0) {
    const folder = queue.shift()!
    foldersScanned += 1
    if (foldersScanned > MAX_STORAGE_FOLDERS) {
      throw new PurgeWorkerError("STORAGE_TREE_LIMIT_EXCEEDED")
    }

    const folderDepth = folder.split("/").length - 1
    if (folderDepth > MAX_STORAGE_DEPTH) {
      throw new PurgeWorkerError("STORAGE_TREE_LIMIT_EXCEEDED")
    }

    for (let page = 0; ; page += 1) {
      if (page >= MAX_STORAGE_PAGES) {
        throw new PurgeWorkerError("STORAGE_TREE_LIMIT_EXCEEDED")
      }

      const offset = page * STORAGE_LIST_LIMIT
      let listRes: Response
      try {
        listRes = await fetchImpl(`${baseUrl}/storage/v1/object/list/${USER_ICONS_BUCKET}`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            prefix: folder,
            limit: STORAGE_LIST_LIMIT,
            offset,
            sortBy: { column: "name", order: "asc" },
          }),
        })
      } catch {
        throw new PurgeWorkerError("STORAGE_LIST_NETWORK_ERROR")
      }

      if (!listRes.ok) {
        throw new PurgeWorkerError(`STORAGE_LIST_HTTP_${listRes.status}`)
      }

      let entries: unknown
      try {
        entries = await listRes.json()
      } catch {
        throw new PurgeWorkerError("STORAGE_LIST_INVALID_JSON")
      }

      if (!Array.isArray(entries)) {
        throw new PurgeWorkerError("STORAGE_LIST_INVALID_RESPONSE")
      }

      for (const rawEntry of entries as StorageListEntry[]) {
        const name = typeof rawEntry?.name === "string" ? rawEntry.name : ""
        if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) {
          throw new PurgeWorkerError("INVALID_STORAGE_ENTRY")
        }

        const entryPath = `${folder}/${name}`
        if (!entryPath.startsWith(`${rootPrefix}/`) || entryPath.includes("..")) {
          throw new PurgeWorkerError("INVALID_STORAGE_ENTRY")
        }

        // Supabase Storage returns virtual subdirectories with id === null; actual objects carry a UUID id.
        if (rawEntry.id === null && name !== ".emptyFolderPlaceholder") {
          const nextDepth = entryPath.split("/").length - 1
          if (nextDepth > MAX_STORAGE_DEPTH) {
            throw new PurgeWorkerError("STORAGE_TREE_LIMIT_EXCEEDED")
          }
          if (!visited.has(entryPath)) {
            if (visited.size >= MAX_STORAGE_FOLDERS) {
              throw new PurgeWorkerError("STORAGE_TREE_LIMIT_EXCEEDED")
            }
            visited.add(entryPath)
            queue.push(entryPath)
          }
        } else {
          filePaths.push(entryPath)
        }
      }

      if (entries.length < STORAGE_LIST_LIMIT) {
        break
      }
    }
  }

  return filePaths
}

/**
 * Recursively lists and deletes every private object under `user-icons/{userId}/**` via Storage REST API,
 * then re-scans to verify zero objects remain. Strictly validates UUID prefix to isolate tenants.
 */
export async function purgeUserIconsStorage(
  userId: string,
  env: PurgeAccountDeletionsEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<number> {
  const rootPrefix = typeof userId === "string" ? userId.trim() : ""
  if (!UUID_PATTERN.test(rootPrefix)) {
    throw new PurgeWorkerError("INVALID_USER_ID")
  }

  const baseUrl = env.supabaseUrl.replace(/\/+$/, "")
  const headers = buildServiceHeaders(env.serviceRoleKey)
  const filePaths = await scanUserIconsTree(rootPrefix, env, fetchImpl)

  if (filePaths.length === 0) {
    return 0
  }

  for (const filePath of filePaths) {
    if (!filePath.startsWith(`${rootPrefix}/`) || filePath.includes("..")) {
      throw new PurgeWorkerError("INVALID_STORAGE_ENTRY")
    }
  }

  for (let i = 0; i < filePaths.length; i += STORAGE_REMOVE_CHUNK_SIZE) {
    const chunk = filePaths.slice(i, i + STORAGE_REMOVE_CHUNK_SIZE)
    let removeRes: Response
    try {
      removeRes = await fetchImpl(`${baseUrl}/storage/v1/object/${USER_ICONS_BUCKET}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({ prefixes: chunk }),
      })
    } catch {
      throw new PurgeWorkerError("STORAGE_REMOVE_FAILED")
    }
    if (!removeRes.ok) {
      throw new PurgeWorkerError("STORAGE_REMOVE_FAILED")
    }
  }

  const remainingFiles = await scanUserIconsTree(rootPrefix, env, fetchImpl)
  if (remainingFiles.length !== 0) {
    throw new PurgeWorkerError("STORAGE_NOT_EMPTY")
  }

  return filePaths.length
}

async function recordDeletionFailure(
  baseUrl: string,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
  requestId: string,
  errorCode: string,
  storageCompleted: boolean,
): Promise<void> {
  const safeCode = sanitizeErrorCode(errorCode)
  try {
    const failRes = await fetchImpl(`${baseUrl}/rest/v1/rpc/fail_account_deletion_request`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        p_request_id: requestId,
        p_error_code: safeCode,
        p_storage_completed: storageCompleted,
      }),
    })
    if (!failRes.ok) {
      console.error(
        `purge-account-deletions: fail RPC failed (request_id=${requestId}, status=${failRes.status}, code=${safeCode})`,
      )
    }
  } catch {
    console.error(`purge-account-deletions: fail RPC network error (request_id=${requestId}, code=${safeCode})`)
  }
}

export async function handlePurgeAccountDeletionsRequest(
  req: Request,
  options?: {
    env?: PurgeAccountDeletionsEnv
    fetchImpl?: typeof fetch
  },
): Promise<Response> {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405)
  }

  const env = options?.env ?? readEnvFromDeno()
  const baseUrl = (env.supabaseUrl ?? "").trim().replace(/\/+$/, "")
  const serviceRoleKey = (env.serviceRoleKey ?? "").trim()
  const configuredSecret = (env.webhookSecret ?? "").trim()

  if (!baseUrl || !serviceRoleKey || configuredSecret.length < MIN_WEBHOOK_SECRET_LENGTH) {
    console.error("purge-account-deletions: missing or invalid environment secrets")
    return jsonResponse({ error: "Server configuration unavailable" }, 503)
  }

  const providedSecret = req.headers.get("x-webhook-secret")?.trim() ?? ""
  if (!providedSecret || !timingSafeEqual(providedSecret, configuredSecret)) {
    return jsonResponse({ error: "Unauthorized" }, 401)
  }

  const fetchImpl = options?.fetchImpl ?? fetch
  const normalizedEnv: PurgeAccountDeletionsEnv = {
    supabaseUrl: baseUrl,
    serviceRoleKey,
    webhookSecret: configuredSecret,
  }
  const serviceHeaders = buildServiceHeaders(serviceRoleKey)

  // 1) Claim due deletion requests in a separate durable transaction.
  let claimRes: Response
  try {
    claimRes = await fetchImpl(`${baseUrl}/rest/v1/rpc/claim_account_deletion_requests`, {
      method: "POST",
      headers: serviceHeaders,
      body: JSON.stringify({ p_limit: CLAIM_BATCH_LIMIT }),
    })
  } catch {
    console.error("purge-account-deletions: claim RPC network error")
    return jsonResponse({ error: "Failed to claim account deletions" }, 502)
  }

  if (!claimRes.ok) {
    console.error(`purge-account-deletions: claim RPC failed (status=${claimRes.status})`)
    return jsonResponse({ error: "Failed to claim account deletions" }, 502)
  }

  let claimed: unknown
  try {
    claimed = await claimRes.json()
  } catch {
    console.error("purge-account-deletions: claim RPC returned invalid JSON")
    return jsonResponse({ error: "Failed to parse claimed requests" }, 502)
  }

  if (!Array.isArray(claimed) || claimed.length === 0) {
    return jsonResponse({ claimed: 0, storageCleaned: 0, completed: 0, failed: 0 })
  }

  const claimedRequests = claimed as ClaimedDeletionRequest[]
  const storageCleanedIds: string[] = []
  let storageCleaned = 0
  let failed = 0

  // 2) Clean private user-icons via Storage API, then mark storage completed with DB cross-check.
  for (const item of claimedRequests) {
    if (item.user_id !== null && item.storage_completed_at === null) {
      try {
        await purgeUserIconsStorage(item.user_id, normalizedEnv, fetchImpl)
      } catch (err) {
        const errorCode = err instanceof PurgeWorkerError ? err.code : "STORAGE_CLEANUP_FAILED"
        console.warn(`purge-account-deletions: storage cleanup failed (request_id=${item.id}, code=${errorCode})`)
        await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, item.id, errorCode, false)
        failed += 1
        continue
      }
    }

    let markRes: Response
    try {
      markRes = await fetchImpl(`${baseUrl}/rest/v1/rpc/mark_account_deletion_storage_completed`, {
        method: "POST",
        headers: serviceHeaders,
        body: JSON.stringify({ p_request_id: item.id }),
      })
    } catch {
      console.warn(`purge-account-deletions: mark storage RPC network error (request_id=${item.id})`)
      await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, item.id, "STORAGE_VERIFY_FAILED", false)
      failed += 1
      continue
    }

    if (!markRes.ok) {
      let errorCode = "STORAGE_VERIFY_FAILED"
      try {
        const text = await markRes.text()
        if (text.includes("STORAGE_NOT_EMPTY")) {
          errorCode = "STORAGE_NOT_EMPTY"
        }
      } catch {
        // Keep generic code; never log response body.
      }
      console.warn(
        `purge-account-deletions: mark storage RPC failed (request_id=${item.id}, status=${markRes.status}, code=${errorCode})`,
      )
      await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, item.id, errorCode, false)
      failed += 1
      continue
    }

    let marked: unknown = false
    try {
      marked = await markRes.json()
    } catch {
      marked = false
    }

    if (marked !== true) {
      console.warn(`purge-account-deletions: mark storage RPC returned false (request_id=${item.id})`)
      await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, item.id, "STORAGE_VERIFY_FAILED", false)
      failed += 1
      continue
    }

    storageCleaned += 1
    storageCleanedIds.push(item.id)
  }

  // 3) Execute DB purge RPC for verified DATA_CLEANUP rows.
  let completed = 0
  if (storageCleaned > 0) {
    let purgeRes: Response | null = null
    try {
      purgeRes = await fetchImpl(`${baseUrl}/rest/v1/rpc/purge_expired_account_deletion_requests`, {
        method: "POST",
        headers: serviceHeaders,
        body: JSON.stringify({ p_limit: PURGE_BATCH_LIMIT }),
      })
    } catch {
      console.error("purge-account-deletions: DB purge RPC network error")
      for (const reqId of storageCleanedIds) {
        await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, reqId, "DB_PURGE_RPC_FAILED", true)
        failed += 1
      }
      return jsonResponse({ claimed: claimedRequests.length, storageCleaned, completed, failed })
    }

    if (!purgeRes.ok) {
      console.error(`purge-account-deletions: DB purge RPC failed (status=${purgeRes.status})`)
      for (const reqId of storageCleanedIds) {
        await recordDeletionFailure(baseUrl, serviceHeaders, fetchImpl, reqId, "DB_PURGE_RPC_FAILED", true)
        failed += 1
      }
    } else {
      try {
        const parsed = await purgeRes.json()
        completed = typeof parsed === "number" && Number.isFinite(parsed) ? parsed : 0
      } catch {
        completed = 0
      }
    }
  }

  return jsonResponse({
    claimed: claimedRequests.length,
    storageCleaned,
    completed,
    failed,
  })
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
  Deno.serve((req) => handlePurgeAccountDeletionsRequest(req))
}
