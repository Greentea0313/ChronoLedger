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
  finance?: { total_asset: number | string; default_budget: number | string } | null
  wallet?: { current_balance: number | string } | null
  staleExpenses?: Array<{ id: string; status: string; title?: string; memo?: string; [key: string]: unknown }>
  failOnRpc?: string | string[]
  failOnConfirmedExpenseRead?: boolean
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
  const ledgerState = {
    finance: options?.finance === undefined ? { total_asset: 5000, default_budget: 8000 } : options.finance,
    wallet: options?.wallet === undefined ? { current_balance: 25 } : options.wallet,
    expense: null as null | Record<string, unknown>,
    staleExpenses: options?.staleExpenses ?? [],
  }
  const rpc = vi.fn(async (name: string, args: Record<string, unknown> = {}) => {
    ops.push(`rpc:${name}`)
    if (options?.failOnRpc === name || options?.failOnRpc?.includes?.(name)) {
      return { error: { code: "RPC_FAILED" } }
    }
    if (name === "set_user_finance_settings") {
      ledgerState.finance = {
        total_asset: Number(args.p_total_asset),
        default_budget: Number(args.p_default_budget),
      }
    } else if (name === "process_expense_payment") {
      if (ledgerState.expense) {
        ledgerState.expense.status = "CONFIRMED"
        ledgerState.expense.earned_points = Number(args.p_custom_earned_points)
        ledgerState.expense.point_platform = args.p_point_platform
      }
      if (ledgerState.finance) ledgerState.finance.total_asset = Number(ledgerState.finance.total_asset) - 1000
      if (!ledgerState.wallet) ledgerState.wallet = { current_balance: 0 }
      ledgerState.wallet.current_balance = Number(ledgerState.wallet.current_balance) + 10
    } else if (name === "refund_expense_payment") {
      const expense = [ledgerState.expense, ...ledgerState.staleExpenses].find((row) => row?.id === args.p_expense_id)
      if (expense) {
        expense.status = "CANCELLED"
        expense.cancellation_kind = "PAYMENT_REFUND"
      }
      if (ledgerState.finance) ledgerState.finance.total_asset = Number(ledgerState.finance.total_asset) + 1000
      if (ledgerState.wallet) ledgerState.wallet.current_balance = Number(ledgerState.wallet.current_balance) - 10
    } else if (name === "cancel_planned_expense") {
      const expense = [ledgerState.expense, ...ledgerState.staleExpenses].find((row) => row?.id === args.p_expense_id)
      if (expense) expense.status = "CANCELLED"
    }
    return { error: null }
  })

  const makeTableBuilder = (table: string) => {
    let op = ""
    let isHead = false
    const filters = new Map<string, unknown>()
    const inFilters = new Map<string, unknown[]>()
    const builder: Record<string, unknown> = {
      select: (cols?: string, opts?: { head?: boolean }) => {
        if (!op) op = "select"
        isHead = Boolean(opts?.head)
        void cols
        return builder
      },
      insert: (payload: unknown) => {
        op = "insert"
        ops.push(`${table}.insert`)
        if (table === "personal_memos") memoState.inserted = true
        if (table === "user_favorite_schedules") favState.inserted = true
        if (table === "expenses") {
          ledgerState.expense = { ...(payload as Record<string, unknown>), id: "expense-1", status: "PLANNED" }
        }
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
      eq: (column: string, value: unknown) => {
        filters.set(column, value)
        if (table === "expenses") ops.push(`expenses.eq:${column}:${String(value)}`)
        return builder
      },
      in: (column: string, values: unknown[]) => {
        inFilters.set(column, values)
        if (table === "expenses") ops.push(`expenses.in:${column}:${values.join(",")}`)
        return builder
      },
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
        if (table === "expenses" && op === "insert") return { data: ledgerState.expense, error: null }
        if (table === "expenses" && op === "select") {
          if (options?.failOnConfirmedExpenseRead && ledgerState.expense?.status === "CONFIRMED") {
            return { data: null, error: { code: "READ_FAILED" } }
          }
          return { data: ledgerState.expense, error: null }
        }
        if (table === "user_finances") return { data: ledgerState.finance, error: null }
        if (table === "store_wallets") return { data: ledgerState.wallet, error: null }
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
        if (table === "user_finances") return { data: ledgerState.finance, error: null }
        if (table === "store_wallets") return { data: ledgerState.wallet, error: null }
        if (table === "expenses") {
          const row = ledgerState.expense?.id === filters.get("id")
            ? ledgerState.expense
            : ledgerState.staleExpenses.find((expense) => expense.id === filters.get("id"))
          return { data: row ? { status: row.status } : null, error: null }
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
          if (table === "expenses" && inFilters.has("status")) {
            const allowedStatuses = inFilters.get("status")
            const markedExpenses = ledgerState.staleExpenses.filter(
              (expense) =>
                expense.title === "[SIM-BOT] payment-check" &&
                expense.memo === "[SIM-BOT] roundtrip" &&
                allowedStatuses?.includes(expense.status),
            )
            resolve({ data: markedExpenses, error: null })
            return
          }
          if (table === "game_schedules") {
            resolve({ data: options?.schedules ?? [{ id: "sched-1" }], error: null })
            return
          }
          if (isHead) {
            resolve({ count: 0, error: null })
            return
          }
          if (table === "expenses" && filters.has("id")) {
            resolve({ data: ledgerState.expense, error: null })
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
    rpc,
  }

  return { client, ops, signOut, signInWithPassword, ledgerState, rpc }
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

  it("test_alert sends only the webhook message and never runs the bot (R164)", () => {
    const yml = readFileSync(join(process.cwd(), ".github/workflows/usage-simulation.yml"), "utf8")
    const testStep = yml.slice(yml.indexOf("- name: Send test alert"), yml.indexOf("- name: Run usage simulation"))
    expect(testStep).toMatch(/\n\s+if: inputs\.test_alert\s*\n/)
    expect(testStep).toContain("--notify-failure")
    const simStep = yml.slice(yml.indexOf("- name: Run usage simulation"), yml.indexOf("- name: Notify failure via webhook"))
    expect(simStep).toContain("if: ${{ !inputs.test_alert }}")
  })

  it("skips the webhook request when SIMULATION_ALERT_WEBHOOK_URL is empty (R127-REV-001)", async () => {
    const fetchImpl = vi.fn()
    const res = await sendFailureWebhook({ webhookUrl: "", fetchImpl, warn: vi.fn() })
    expect(res).toEqual({ sent: false, skipped: "empty" })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("simulation scripts use only the four permitted RPCs and avoid direct ledger writes (128-5)", () => {
    const core = readFileSync(join(process.cwd(), "scripts/ops/usage-simulation-core.mjs"), "utf8")
    const entry = readFileSync(join(process.cwd(), "scripts/ops/usage-simulation.mjs"), "utf8")
    const combined = `${core}\n${entry}`
    const compact = combined.replace(/\s+/g, "")
    const rpcNames = Array.from(combined.matchAll(/\.rpc\(["']([^"']+)["']/g), (match) => match[1])
    const rpcCallCount = Array.from(combined.matchAll(/\.rpc\s*\(/g)).length
    expect(rpcNames).toHaveLength(rpcCallCount)
    expect(new Set(rpcNames)).toEqual(
      new Set([
        "set_user_finance_settings",
        "process_expense_payment",
        "refund_expense_payment",
        "cancel_planned_expense",
      ]),
    )
    expect(combined).not.toMatch(/service_role/i)
    expect(compact).not.toMatch(/from\(["']expenses["']\)\.(update|upsert|delete)/i)
    expect(compact).toMatch(/from\("expenses"\)\.insert\(\{user_id:userId,title:SIM_EXPENSE_TITLE,category:SIM_EXPENSE_CATEGORY,status:"PLANNED"/)
    for (const table of [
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
      expect(compact).not.toMatch(writePattern)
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

  it("preserves existing finance settings and completes payment/refund with unchanged balances (128-1, 128-2)", async () => {
    const mock = createMockSupabase({ finance: { total_asset: 25000, default_budget: 45000 }, wallet: { current_balance: 70 } })
    const logs: string[] = []
    const result = await runUsageSimulation({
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
      log: (line: string) => logs.push(line),
    })

    expect(result.status).toBe("ok")
    expect(mock.rpc.mock.calls.map(([name]) => name)).toEqual([
      "process_expense_payment",
      "refund_expense_payment",
    ])
    expect(mock.rpc.mock.calls[0]?.[1]).toMatchObject({
      p_expense_id: "expense-1",
      p_original_price: 1000,
      p_custom_earned_points: 10,
      p_point_platform: "GOOGLE_PLAY",
      p_memo: "[SIM-BOT] roundtrip",
    })
    expect(mock.ledgerState.finance).toEqual({ total_asset: 25000, default_budget: 45000 })
    expect(mock.ledgerState.wallet).toEqual({ current_balance: 70 })
    expect(mock.ledgerState.expense).toMatchObject({
      title: "[SIM-BOT] payment-check",
      memo: "[SIM-BOT] roundtrip",
      status: "CANCELLED",
      cancellation_kind: "PAYMENT_REFUND",
    })
    expect(logs).toContain("step=payment_roundtrip status=ok")
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("initializes finance only when the row is missing (128-1)", async () => {
    const mock = createMockSupabase({ finance: null, wallet: null })
    await runUsageSimulation({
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
    })

    expect(mock.rpc.mock.calls.filter(([name]) => name === "set_user_finance_settings")).toHaveLength(1)
    expect(mock.rpc.mock.calls.find(([name]) => name === "set_user_finance_settings")?.[1]).toEqual({
      p_total_asset: 0,
      p_default_budget: 0,
    })
    expect(mock.ledgerState.finance).toEqual({ total_asset: 0, default_budget: 0 })
    expect(mock.ledgerState.wallet).toEqual({ current_balance: 0 })
  })

  it("pre-cleans only matching bot title and memo rows, refunding confirmed and cancelling planned (128-3)", async () => {
    const mock = createMockSupabase({
      staleExpenses: [
        { id: "old-confirmed", status: "CONFIRMED", title: "[SIM-BOT] payment-check", memo: "[SIM-BOT] roundtrip" },
        { id: "old-planned", status: "PLANNED", title: "[SIM-BOT] payment-check", memo: "[SIM-BOT] roundtrip" },
        { id: "promo-row", status: "CONFIRMED", title: "R123 promo", memo: "[SIM-BOT] roundtrip" },
        { id: "manual-row", status: "PLANNED", title: "[SIM-BOT] payment-check", memo: "manual" },
      ],
    })
    await runUsageSimulation({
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
    })

    expect(mock.rpc.mock.calls.slice(0, 2).map(([name, args]) => [name, args?.p_expense_id])).toEqual([
      ["refund_expense_payment", "old-confirmed"],
      ["cancel_planned_expense", "old-planned"],
    ])
    expect(mock.ops).toContain("expenses.eq:title:[SIM-BOT] payment-check")
    expect(mock.ops).toContain("expenses.eq:memo:[SIM-BOT] roundtrip")
    expect(mock.ops).toContain("expenses.in:status:PLANNED,CONFIRMED")
    expect(mock.rpc.mock.calls.some(([, args]) => args?.p_expense_id === "promo-row")).toBe(false)
    expect(mock.rpc.mock.calls.some(([, args]) => args?.p_expense_id === "manual-row")).toBe(false)
  })

  it("finally refunds a confirmed expense if verification fails after payment (128-4)", async () => {
    const mock = createMockSupabase({ failOnConfirmedExpenseRead: true })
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
      }),
    ).rejects.toThrow("PAYMENT_CONFIRM_EXPENSE_READ_FAILED")

    expect(mock.rpc.mock.calls.map(([name]) => name)).toEqual([
      "process_expense_payment",
      "refund_expense_payment",
    ])
    expect(mock.ledgerState.finance?.total_asset).toBe(5000)
    expect(mock.ledgerState.wallet?.current_balance).toBe(25)
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("finally cancels an unconfirmed planned expense if payment RPC fails (128-4)", async () => {
    const mock = createMockSupabase({ failOnRpc: "process_expense_payment" })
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
      }),
    ).rejects.toThrow("PAYMENT_CONFIRM_FAILED")

    expect(mock.rpc.mock.calls.map(([name]) => name)).toEqual([
      "process_expense_payment",
      "cancel_planned_expense",
    ])
    expect(mock.ledgerState.expense?.status).toBe("CANCELLED")
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("logs a sanitized cleanup warning when the final refund RPC returns an error (R128-REV-001)", async () => {
    const mock = createMockSupabase({ failOnConfirmedExpenseRead: true, failOnRpc: "refund_expense_payment" })
    const logs: string[] = []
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
        log: (line: string) => logs.push(line),
      }),
    ).rejects.toThrow("PAYMENT_CONFIRM_EXPENSE_READ_FAILED")

    expect(logs).toContain("step=payment_cleanup status=failed reason=RPC_FAILED")
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("keeps successful finally cleanup quiet (R128-REV-001)", async () => {
    const mock = createMockSupabase({ failOnConfirmedExpenseRead: true })
    const logs: string[] = []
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
        log: (line: string) => logs.push(line),
      }),
    ).rejects.toThrow("PAYMENT_CONFIRM_EXPENSE_READ_FAILED")

    expect(logs.some((line) => line.startsWith("step=payment_cleanup"))).toBe(false)
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("logs a cleanup warning when the final planned-expense cancellation RPC returns an error (R128-REV-001)", async () => {
    const mock = createMockSupabase({ failOnRpc: ["process_expense_payment", "cancel_planned_expense"] })
    const logs: string[] = []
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
        log: (line: string) => logs.push(line),
      }),
    ).rejects.toThrow("PAYMENT_CONFIRM_FAILED")

    expect(logs).toContain("step=payment_cleanup status=failed reason=RPC_FAILED")
    expect(mock.signOut).toHaveBeenCalledTimes(1)
  })

  it("sanitizes the top-level failure logger (128-6)", () => {
    const entry = readFileSync(join(process.cwd(), "scripts/ops/usage-simulation.mjs"), "utf8")
    expect(entry).toMatch(/sanitizeReason\(err,\s*\[/)
    expect(entry).not.toMatch(/err instanceof Error \? err\.message/)
    expect(sanitizeReason(new Error("https://secret.invalid/account/12345678-1234-1234-1234-123456789abc"))).toBe(
      "[URL]",
    )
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
