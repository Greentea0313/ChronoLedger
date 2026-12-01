import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import {
  DEFAULT_SIMULATION_UNTIL,
  emitMasks,
  getKstTodayAndMonthRange,
  parseAllowedWebhookTarget,
  runUsageSimulation,
  sanitizeReason,
  sendFailureWebhook,
  shouldSkipByUntilDate,
  validateUntilDate,
} from "./usage-simulation-core.mjs"

function createMockSupabase(options?: {
  appRole?: string
  dbRole?: string
  failOnMemoUpdate?: boolean
  schedules?: Array<{ id: string }>
}) {
  const ops: string[] = []
  const signOut = vi.fn(async () => {
    ops.push("auth.signOut")
    return { error: null }
  })
  const signInWithPassword = vi.fn(async () => {
    ops.push("auth.signInWithPassword")
    return {
      data: {
        user: {
          id: "bot-user-uuid-1234",
          app_metadata: options?.appRole ? { role: options.appRole } : {},
        },
        session: {
          access_token: "secret-access-token-xyz",
          refresh_token: "secret-refresh-token-xyz",
        },
      },
      error: null,
    }
  })

  const memoState = { inserted: false, updated: false, deleted: false }
  const favState = { inserted: false, deleted: false }

  const makeTableBuilder = (table: string) => {
    let op = ""
    let isHead = false
    const builder: Record<string, unknown> = {
      select: (_cols?: string, opts?: { head?: boolean }) => {
        if (!op) op = "select"
        isHead = Boolean(opts?.head)
        return builder
      },
      insert: (payload: unknown) => {
        op = "insert"
        ops.push(`${table}.insert`)
        if (table === "personal_memos") memoState.inserted = true
        if (table === "user_favorite_schedules") favState.inserted = true
        void payload
        return builder
      },
      update: () => {
        op = "update"
        ops.push(`${table}.update`)
        if (table === "personal_memos" && !options?.failOnMemoUpdate) {
          memoState.updated = true
        }
        return builder
      },
      upsert: () => {
        op = "upsert"
        ops.push(`${table}.upsert`)
        return Promise.resolve({ error: null })
      },
      delete: () => {
        op = "delete"
        ops.push(`${table}.delete`)
        if (table === "personal_memos") memoState.deleted = true
        if (table === "user_favorite_schedules") favState.deleted = true
        return builder
      },
      eq: () => builder,
      gte: () => builder,
      lte: () => builder,
      is: () => builder,
      like: () => builder,
      limit: () => builder,
      single: async () => {
        if (table === "personal_memos" && op === "insert") {
          return { data: { id: "memo-1" }, error: null }
        }
        if (table === "personal_memos" && op === "select") {
          return { data: { id: "memo-1", content: "[SIM-BOT] updated" }, error: null }
        }
        return { data: null, error: null }
      },
      maybeSingle: async () => {
        if (table === "users") {
          ops.push("users.select")
          return { data: { role: options?.dbRole ?? "user" }, error: null }
        }
        if (table === "personal_memos") {
          ops.push("personal_memos.verify_deleted")
          return { data: memoState.deleted ? null : { id: "memo-1" }, error: null }
        }
        if (table === "user_favorite_schedules") {
          if (!favState.inserted) {
            ops.push("user_favorite_schedules.check_existing")
            return { data: null, error: null }
          }
          if (!favState.deleted) {
            ops.push("user_favorite_schedules.verify_inserted")
            return { data: { schedule_id: "sched-1" }, error: null }
          }
          ops.push("user_favorite_schedules.verify_deleted")
          return { data: null, error: null }
        }
        return { data: null, error: null }
      },
      then: (resolve: (val: unknown) => void) => {
        if (op === "update" && table === "personal_memos" && options?.failOnMemoUpdate) {
          resolve({ error: { code: "PGRST_ERR" } })
          return
        }
        if (op === "select") {
          ops.push(`${table}.select`)
          if (table === "game_schedules") {
            resolve({ data: options?.schedules ?? [{ id: "sched-1" }], error: null })
            return
          }
          if (isHead) {
            resolve({ count: 0, error: null })
            return
          }
          resolve({ data: [], error: null })
          return
        }
        resolve({ data: null, error: null })
      },
    }
    return builder
  }

  const client = {
    auth: { signInWithPassword, signOut },
    from: (table: string) => makeTableBuilder(table),
  }

  return { client, ops, signOut, signInWithPassword }
}

describe("R127 usage-simulation workflow & security invariants", () => {
  it("workflow triggers only schedule + workflow_dispatch and avoids pull_request and service role (127-1)", () => {
    const yml = readFileSync(join(process.cwd(), ".github/workflows/usage-simulation.yml"), "utf8")
    expect(yml).toContain("cron: '17 5 * * *'")
    expect(yml).toContain("workflow_dispatch:")
    expect(yml).toContain("contents: read")
    expect(yml).not.toMatch(/pull_request/i)
    expect(yml).not.toMatch(/issue_comment/i)
    expect(yml).not.toMatch(/service_role/i)
  })

  it("gates the failure notification on failure() only, not on the step's own env (R127-REV-001)", () => {
    const yml = readFileSync(join(process.cwd(), ".github/workflows/usage-simulation.yml"), "utf8")
    const notifyStep = yml.slice(yml.indexOf("- name: Notify failure via webhook"))
    expect(notifyStep).toMatch(/\n\s+if: failure\(\)\s*\n/)
    expect(notifyStep).not.toMatch(/if:[^\n]*env\./)
  })

  it("skips the webhook request when SIMULATION_ALERT_WEBHOOK_URL is empty (R127-REV-001)", async () => {
    const fetchImpl = vi.fn()
    const res = await sendFailureWebhook({ webhookUrl: "", fetchImpl, warn: vi.fn() })
    expect(res).toEqual({ sent: false, skipped: "empty" })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("simulation scripts contain no .rpc(), service_role, or ledger/request writes (127-5)", () => {
    const core = readFileSync(join(process.cwd(), "scripts/ops/usage-simulation-core.mjs"), "utf8")
    const entry = readFileSync(join(process.cwd(), "scripts/ops/usage-simulation.mjs"), "utf8")
    const combined = `${core}\n${entry}`
    expect(combined).not.toContain(".rpc(")
    expect(combined).not.toMatch(/service_role/i)
    for (const table of [
      "expenses",
      "incomes",
      "store_wallets",
      "store_point_transactions",
      "subscription_templates",
      "feedback_requests",
      "game_requests",
      "schedule_requests",
      "character_requests",
    ]) {
      const writePattern = new RegExp(`from\\(["']${table}["']\\)\\.(insert|update|upsert|delete)`, "i")
      expect(combined).not.toMatch(writePattern)
    }
  })

  it("validates untilDate and KST period guard skip behavior (127-2)", async () => {
    expect(DEFAULT_SIMULATION_UNTIL).toBe("2026-12-31")
    expect(() => validateUntilDate("2026-02-30")).toThrow("INVALID_UNTIL_DATE")
    expect(() => validateUntilDate("invalid")).toThrow("INVALID_UNTIL_DATE")
    expect(shouldSkipByUntilDate({ kstToday: "2026-12-31", untilDate: "2026-12-31", forceRun: false })).toBe(false)
    expect(shouldSkipByUntilDate({ kstToday: "2027-01-01", untilDate: "2026-12-31", forceRun: false })).toBe(true)
    expect(shouldSkipByUntilDate({ kstToday: "2027-01-01", untilDate: "2026-12-31", forceRun: true })).toBe(false)

    const { kstToday, monthStart, monthEnd } = getKstTodayAndMonthRange(new Date("2026-12-01T00:00:00+09:00"))
    expect(kstToday).toBe("2026-12-01")
    expect(monthStart).toBe("2026-12-01")
    expect(monthEnd).toBe("2026-12-31")

    const fetchMock = vi.fn()
    const createClientMock = vi.fn()
    const logs: string[] = []
    const res = await runUsageSimulation({
      env: { SIMULATION_UNTIL: "2026-12-31", FORCE_RUN: "false" },
      createSupabaseClient: createClientMock,
      fetchImpl: fetchMock,
      nowImpl: () => new Date("2027-01-01T01:00:00+09:00"),
      log: (line: string) => logs.push(line),
    })

    expect(res.status).toBe("skipped")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(createClientMock).not.toHaveBeenCalled()
    expect(logs.some((l) => l.includes("Skipping."))).toBe(true)
  })

  it("runs full non-ledger round-trip in order and masks secrets without leaking them (127-3, 127-6)", async () => {
    const mock = createMockSupabase()
    const logs: string[] = []
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }))
    const env = {
      NEXT_PUBLIC_SUPABASE_URL: "https://proj.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      SIMULATION_BOT_EMAIL: "bot@example.com",
      SIMULATION_BOT_PASSWORD: "super-secret-password",
      SIMULATION_ALERT_WEBHOOK_URL: "https://discord.com/api/webhooks/123/abc",
      SIMULATION_UNTIL: "2026-12-31",
      GITHUB_EVENT_NAME: "workflow_dispatch",
    }

    const res = await runUsageSimulation({
      env,
      createSupabaseClient: () => mock.client,
      fetchImpl: fetchMock,
      nowImpl: () => new Date("2026-12-01T14:00:00+09:00"),
      log: (line: string) => logs.push(line),
    })

    expect(res.status).toBe("ok")
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(mock.ops).toContain("auth.signInWithPassword")
    expect(mock.ops).toContain("users.select")
    expect(mock.ops).toContain("notification_settings.upsert")
    expect(mock.ops).toContain("personal_memos.insert")
    expect(mock.ops).toContain("personal_memos.update")
    expect(mock.ops).toContain("personal_memos.verify_deleted")
    expect(mock.ops).toContain("user_favorite_schedules.insert")
    expect(mock.ops).toContain("user_favorite_schedules.verify_deleted")
    expect(mock.ops[mock.ops.length - 1]).toBe("auth.signOut")

    expect(logs.some((l) => l === "::add-mask::bot@example.com")).toBe(true)
    expect(logs.some((l) => l === "::add-mask::super-secret-password")).toBe(true)
    expect(logs.some((l) => l === "::add-mask::secret-access-token-xyz")).toBe(true)

    const nonMaskLogs = logs.filter((l) => !l.startsWith("::add-mask::")).join("\n")
    expect(nonMaskLogs).not.toContain("bot@example.com")
    expect(nonMaskLogs).not.toContain("super-secret-password")
    expect(nonMaskLogs).not.toContain("secret-access-token-xyz")
  })

  it("blocks admin accounts immediately and signs out without writes (B4)", async () => {
    const mock = createMockSupabase({ dbRole: "admin" })
    await expect(
      runUsageSimulation({
        env: {
          NEXT_PUBLIC_SUPABASE_URL: "https://proj.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
          SIMULATION_BOT_EMAIL: "admin@example.com",
          SIMULATION_BOT_PASSWORD: "pw",
          SIMULATION_UNTIL: "2026-12-31",
        },
        createSupabaseClient: () => mock.client,
        fetchImpl: async () => ({ ok: true, status: 200 }),
        nowImpl: () => new Date("2026-12-01T14:00:00+09:00"),
        log: () => {},
      }),
    ).rejects.toThrow("ADMIN_ACCOUNT_FORBIDDEN")

    expect(mock.ops).not.toContain("notification_settings.upsert")
    expect(mock.ops).not.toContain("personal_memos.insert")
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("runs finally cleanup and signOut when an intermediate step fails (127-4)", async () => {
    const mock = createMockSupabase({ failOnMemoUpdate: true })
    const outputs: Record<string, string> = {}

    await expect(
      runUsageSimulation({
        env: {
          NEXT_PUBLIC_SUPABASE_URL: "https://proj.supabase.co",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
          SIMULATION_BOT_EMAIL: "bot@example.com",
          SIMULATION_BOT_PASSWORD: "pw",
          SIMULATION_UNTIL: "2026-12-31",
        },
        createSupabaseClient: () => mock.client,
        fetchImpl: async () => ({ ok: true, status: 200 }),
        nowImpl: () => new Date("2026-12-01T14:00:00+09:00"),
        log: () => {},
        setOutput: (k: string, v: string) => {
          outputs[k] = v
        },
      }),
    ).rejects.toThrow("MEMO_UPDATE_FAILED")

    expect(outputs.failed_step).toBe("memo_roundtrip")
    expect(mock.ops.filter((op) => op === "personal_memos.delete").length).toBeGreaterThanOrEqual(2)
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("validates Discord/Slack webhook allowlist, payloads, and masking (127-6)", async () => {
    expect(parseAllowedWebhookTarget("https://discord.com/api/webhooks/1/tok")?.provider).toBe("discord")
    expect(parseAllowedWebhookTarget("https://discordapp.com/api/webhooks/1/tok")?.provider).toBe("discord")
    expect(parseAllowedWebhookTarget("https://hooks.slack.com/services/T0/B0/X0")?.provider).toBe("slack")
    expect(parseAllowedWebhookTarget("http://discord.com/api/webhooks/1/tok")).toBeNull()
    expect(parseAllowedWebhookTarget("https://evil.example/api/webhooks/1/tok")).toBeNull()
    expect(parseAllowedWebhookTarget("https://discord.com/other")).toBeNull()

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }))
    const warnMock = vi.fn()

    const blocked = await sendFailureWebhook({
      webhookUrl: "https://127.0.0.1/hook",
      fetchImpl: fetchMock as typeof fetch,
      warn: warnMock,
    })
    expect(blocked.skipped).toBe("disallowed_url")
    expect(fetchMock).not.toHaveBeenCalled()

    await sendFailureWebhook({
      webhookUrl: "https://discord.com/api/webhooks/1/tok",
      runNumber: "12",
      eventName: "schedule",
      failedStep: "web_check",
      reason: "WEB_CHECK_FAILED_503",
      runUrl: "https://github.com/org/repo/actions/runs/99",
      fetchImpl: fetchMock as typeof fetch,
    })
    const discordBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"))
    expect(discordBody.content).toContain("실사용 시뮬레이션 실패")
    expect(discordBody.content).not.toContain("https://discord.com/api/webhooks")

    await sendFailureWebhook({
      webhookUrl: "https://hooks.slack.com/services/T0/B0/X0",
      runNumber: "13",
      eventName: "workflow_dispatch",
      failedStep: "memo_roundtrip",
      reason: "MEMO_UPDATE_FAILED",
      fetchImpl: fetchMock as typeof fetch,
    })
    const slackBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body ?? "{}"))
    expect(slackBody.text).toContain("실사용 시뮬레이션 실패")

    const maskLines: string[] = []
    emitMasks(["a\nb", "", "token-1"], (l: string) => maskLines.push(l))
    expect(maskLines).toEqual(["::add-mask::ab", "::add-mask::token-1"])
    expect(sanitizeReason("fail https://secret.url bot@example.com", ["bot@example.com"])).toBe(
      "fail [URL] [REDACTED]",
    )
  })
})
