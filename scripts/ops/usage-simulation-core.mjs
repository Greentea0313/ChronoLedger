import { randomInt } from "node:crypto"

export const DEFAULT_SIMULATION_UNTIL = "2026-12-31"
export const DEFAULT_SIMULATION_SITE_URL = "https://gacha-note.pages.dev"
export const SIM_MEMO_PREFIX = "[SIM-BOT]"
export const SIM_MEMO_INITIAL = "[SIM-BOT] ping"
export const SIM_MEMO_UPDATED = "[SIM-BOT] updated"
export const SIM_EXPENSE_TITLE = "[SIM-BOT] payment-check"
export const SIM_EXPENSE_MEMO = "[SIM-BOT] roundtrip"
export const SIM_EXPENSE_CATEGORY = "기타"
export const SIM_EXPENSE_PRICE = 1000
export const SIM_EXPENSE_EARNED_POINTS = 10
export const MAX_JITTER_MS = 180_000
export const WEB_CHECK_TIMEOUT_MS = 10_000
export const WEBHOOK_TIMEOUT_MS = 5_000

const NOTIFICATION_OFF_SETTINGS = {
  favorite_schedule_start: false,
  favorite_schedule_end_d1: false,
  planned_expense_d1: false,
  expense_due_today: false,
  request_result: false,
  game_budget_alert: false,
  monthly_report: false,
  galaxy_store_attendance: false,
  push_enabled: false,
}

/**
 * Returns KST (Asia/Seoul) today YYYY-MM-DD and current month [monthStart, monthEnd].
 */
export function getKstTodayAndMonthRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now)
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  const year = Number(map.year)
  const month = Number(map.month)
  const lastDay = String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")
  return {
    kstToday: `${map.year}-${map.month}-${map.day}`,
    monthStart: `${map.year}-${map.month}-01`,
    monthEnd: `${map.year}-${map.month}-${lastDay}`,
  }
}

/**
 * Validates YYYY-MM-DD calendar date format.
 */
export function validateUntilDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("INVALID_UNTIL_DATE")
  }
  const [y, m, d] = value.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new Error("INVALID_UNTIL_DATE")
  }
  return value
}

export function shouldSkipByUntilDate({ kstToday, untilDate, forceRun }) {
  const validUntil = validateUntilDate(untilDate)
  return kstToday > validUntil && !forceRun
}

/**
 * Emits GitHub Actions ::add-mask:: directives for non-empty secret values.
 */
export function emitMasks(values, writeLine = console.log) {
  const seen = new Set()
  for (const raw of values) {
    if (typeof raw !== "string") continue
    const clean = raw.replace(/[\r\n]+/g, "").trim()
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    writeLine(`::add-mask::${clean}`)
  }
}

export function sanitizeReason(err, secrets = []) {
  let text =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "SIMULATION_ERROR"
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.trim()) {
      text = text.split(secret.trim()).join("[REDACTED]")
    }
  }
  text = text
    .replace(/https?:\/\/\S+/gi, "[URL]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[UUID]")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
  return (text || "SIMULATION_ERROR").slice(0, 120)
}

/**
 * Allows only HTTPS Discord or Slack incoming webhook URLs.
 */
export function parseAllowedWebhookTarget(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null
  let parsed
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== "https:") return null
  const host = parsed.hostname.toLowerCase()
  if ((host === "discord.com" || host === "discordapp.com") && parsed.pathname.startsWith("/api/webhooks/")) {
    return { provider: "discord", url: parsed.toString() }
  }
  if (host === "hooks.slack.com" && parsed.pathname.startsWith("/services/")) {
    return { provider: "slack", url: parsed.toString() }
  }
  return null
}

export async function sendFailureWebhook({
  webhookUrl,
  runNumber = "0",
  eventName = "unknown",
  failedStep = "unknown",
  reason = "SIMULATION_ERROR",
  runUrl = "",
  fetchImpl = fetch,
  warn = console.warn,
}) {
  if (typeof webhookUrl !== "string" || !webhookUrl.trim()) {
    return { sent: false, skipped: "empty" }
  }
  const target = parseAllowedWebhookTarget(webhookUrl)
  if (!target) {
    warn("SIMULATION_ALERT_WEBHOOK_URL rejected by allowlist.")
    return { sent: false, skipped: "disallowed_url" }
  }
  const safeReason = sanitizeReason(reason, [webhookUrl])
  const parts = [
    `🚨 [가챠노트 실사용 시뮬레이션 실패] 실행 #${runNumber} (${eventName})`,
    `단계: ${failedStep}`,
    `사유: ${safeReason}`,
  ]
  if (runUrl) parts.push(`로그: ${runUrl}`)
  const message = parts.join(" · ")
  const payload = target.provider === "discord" ? { content: message } : { text: message }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS)
  try {
    const res = await fetchImpl(target.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    return { sent: res.ok, status: res.status, provider: target.provider }
  } catch (err) {
    warn(`Webhook delivery error: ${sanitizeReason(err, [webhookUrl])}`)
    return { sent: false, error: true }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchWithTimeout(url, fetchImpl, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, { method: "GET", signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function assertNoDbError(result, stepCode) {
  if (result && result.error) {
    const code = result.error.code ? `:${result.error.code}` : ""
    throw new Error(`${stepCode}${code}`)
  }
}

export async function runUsageSimulation(deps) {
  const {
    env = process.env,
    createSupabaseClient,
    fetchImpl = fetch,
    sleepImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    randomIntImpl = randomInt,
    nowImpl = () => new Date(),
    log = console.log,
    setOutput = () => {},
  } = deps

  let currentStep = "period_guard"
  const secretsToMask = [
    env.SIMULATION_BOT_EMAIL,
    env.SIMULATION_BOT_PASSWORD,
    env.SIMULATION_ALERT_WEBHOOK_URL,
  ]
  emitMasks(secretsToMask, log)

  const untilDate = (env.SIMULATION_UNTIL || DEFAULT_SIMULATION_UNTIL).trim()
  const forceRun = String(env.FORCE_RUN || "").toLowerCase() === "true"
  const { kstToday, monthStart, monthEnd } = getKstTodayAndMonthRange(nowImpl())

  let supabase = null
  let userId = null
  let createdMemoId = null
  let createdFavoriteScheduleId = null
  let createdExpenseId = null
  let createdExpenseState = null

  try {
    // 1. Period guard
    if (shouldSkipByUntilDate({ kstToday, untilDate, forceRun })) {
      log(`Simulation period ended (until ${untilDate}). Skipping.`)
      return { status: "skipped", untilDate, kstToday }
    }

    // 2. Schedule jitter (0..180s)
    currentStep = "jitter_wait"
    if (env.GITHUB_EVENT_NAME === "schedule") {
      const jitterMs = randomIntImpl(0, MAX_JITTER_MS + 1)
      log(`step=jitter_wait ms=${jitterMs}`)
      if (jitterMs > 0) await sleepImpl(jitterMs)
    }

    // 3. Deployed web HTTP check
    currentStep = "web_check"
    const siteUrl = (env.SIMULATION_SITE_URL || DEFAULT_SIMULATION_SITE_URL).replace(/\/+$/, "")
    for (const path of ["/", "/games"]) {
      const res = await fetchWithTimeout(`${siteUrl}${path}`, fetchImpl, WEB_CHECK_TIMEOUT_MS)
      log(`step=web_check path=${path} status=${res.status}`)
      if (res.status !== 200) {
        throw new Error(`WEB_CHECK_FAILED_${res.status}`)
      }
    }

    // 4. Dedicated bot sign-in + admin guard
    currentStep = "auth_sign_in"
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const email = env.SIMULATION_BOT_EMAIL
    const password = env.SIMULATION_BOT_PASSWORD
    if (!supabaseUrl || !anonKey || !email || !password) {
      throw new Error("MISSING_REQUIRED_ENV")
    }

    supabase = createSupabaseClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const authRes = await supabase.auth.signInWithPassword({ email, password })
    if (authRes.error || !authRes.data?.user || !authRes.data?.session) {
      throw new Error("AUTH_SIGN_IN_FAILED")
    }

    userId = authRes.data.user.id
    secretsToMask.push(authRes.data.session.access_token, authRes.data.session.refresh_token, userId)
    emitMasks([authRes.data.session.access_token, authRes.data.session.refresh_token, userId], log)

    // B4: Admin account guard
    const appRole = authRes.data.user.app_metadata?.role
    const userRowRes = await supabase
      .from("users")
      .select("role")
      .eq("id", userId)
      .maybeSingle()
    assertNoDbError(userRowRes, "USER_ROLE_CHECK_FAILED")
    if (appRole === "admin" || userRowRes.data?.role === "admin") {
      throw new Error("ADMIN_ACCOUNT_FORBIDDEN")
    }
    log("step=auth_sign_in status=ok")

    // 5. Mute all daily notifications
    currentStep = "mute_notifications"
    const muteRes = await supabase
      .from("notification_settings")
      .upsert({ user_id: userId, ...NOTIFICATION_OFF_SETTINGS }, { onConflict: "user_id" })
    assertNoDbError(muteRes, "MUTE_NOTIFICATIONS_FAILED")
    log("step=mute_notifications status=ok")

    // 6. Pre-cleanup leftover bot data
    currentStep = "pre_cleanup"
    const preCleanMemoRes = await supabase
      .from("personal_memos")
      .delete()
      .eq("user_id", userId)
      .like("content", `${SIM_MEMO_PREFIX}%`)
    assertNoDbError(preCleanMemoRes, "PRE_CLEANUP_FAILED")

    const preCleanExpensesRes = await supabase
      .from("expenses")
      .select("id, status")
      .eq("user_id", userId)
      .eq("title", SIM_EXPENSE_TITLE)
      .eq("memo", SIM_EXPENSE_MEMO)
      .in("status", ["PLANNED", "CONFIRMED"])
      .limit(20)
    assertNoDbError(preCleanExpensesRes, "PRE_CLEANUP_EXPENSES_FAILED")
    for (const expense of preCleanExpensesRes.data ?? []) {
      if (expense.status === "CONFIRMED") {
        const refundRes = await supabase.rpc("refund_expense_payment", { p_expense_id: expense.id })
        assertNoDbError(refundRes, "PRE_CLEANUP_REFUND_FAILED")
      } else if (expense.status === "PLANNED") {
        const cancelRes = await supabase.rpc("cancel_planned_expense", { p_expense_id: expense.id })
        assertNoDbError(cancelRes, "PRE_CLEANUP_CANCEL_FAILED")
      }
    }
    log("step=pre_cleanup status=ok")

    // 7. Read dashboard & expense paths (5 reads)
    currentStep = "read_dashboard"
    const [gamesRes, schedulesRes, userGamesRes, expensesRes, notifRes] = await Promise.all([
      supabase.from("games").select("id, name").limit(20),
      supabase
        .from("game_schedules")
        .select("id, game_id, schedule_type, start_date, end_date")
        .gte("end_date", monthStart)
        .lte("start_date", monthEnd)
        .limit(50),
      supabase.from("user_games").select("game_id, monthly_budget"),
      supabase
        .from("expenses")
        .select("id, status, final_amount, target_date")
        .gte("target_date", monthStart)
        .lte("target_date", monthEnd)
        .limit(50),
      supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    ])
    assertNoDbError(gamesRes, "READ_GAMES_FAILED")
    assertNoDbError(schedulesRes, "READ_SCHEDULES_FAILED")
    assertNoDbError(userGamesRes, "READ_USER_GAMES_FAILED")
    assertNoDbError(expensesRes, "READ_EXPENSES_FAILED")
    assertNoDbError(notifRes, "READ_NOTIFICATIONS_FAILED")
    log(
      `step=read_dashboard games=${gamesRes.data?.length ?? 0} schedules=${schedulesRes.data?.length ?? 0} user_games=${userGamesRes.data?.length ?? 0} expenses=${expensesRes.data?.length ?? 0} unread=${notifRes.count ?? 0}`,
    )

    // 8. Memo round-trip (INSERT -> UPDATE -> SELECT -> DELETE -> verify null)
    currentStep = "memo_roundtrip"
    const memoInsert = await supabase
      .from("personal_memos")
      .insert({ user_id: userId, memo_date: kstToday, content: SIM_MEMO_INITIAL })
      .select("id")
      .single()
    assertNoDbError(memoInsert, "MEMO_INSERT_FAILED")
    createdMemoId = memoInsert.data?.id
    if (!createdMemoId) throw new Error("MEMO_INSERT_NO_ID")

    const memoUpdate = await supabase
      .from("personal_memos")
      .update({ content: SIM_MEMO_UPDATED })
      .eq("id", createdMemoId)
      .eq("user_id", userId)
    assertNoDbError(memoUpdate, "MEMO_UPDATE_FAILED")

    const memoSelect = await supabase
      .from("personal_memos")
      .select("id, content")
      .eq("id", createdMemoId)
      .eq("user_id", userId)
      .single()
    assertNoDbError(memoSelect, "MEMO_SELECT_FAILED")
    if (memoSelect.data?.content !== SIM_MEMO_UPDATED) {
      throw new Error("MEMO_VERIFY_MISMATCH")
    }

    const memoDelete = await supabase
      .from("personal_memos")
      .delete()
      .eq("id", createdMemoId)
      .eq("user_id", userId)
    assertNoDbError(memoDelete, "MEMO_DELETE_FAILED")

    const memoAfter = await supabase
      .from("personal_memos")
      .select("id")
      .eq("id", createdMemoId)
      .eq("user_id", userId)
      .maybeSingle()
    assertNoDbError(memoAfter, "MEMO_AFTER_CHECK_FAILED")
    if (memoAfter.data !== null) throw new Error("MEMO_NOT_DELETED")
    createdMemoId = null
    log("step=memo_roundtrip status=ok")

    // 9. Favorite schedule round-trip
    currentStep = "favorite_roundtrip"
    const firstScheduleId = schedulesRes.data?.[0]?.id
    if (firstScheduleId) {
      const existingFav = await supabase
        .from("user_favorite_schedules")
        .select("schedule_id")
        .eq("user_id", userId)
        .eq("schedule_id", firstScheduleId)
        .maybeSingle()
      assertNoDbError(existingFav, "FAVORITE_CHECK_FAILED")

      if (!existingFav.data) {
        const favInsert = await supabase
          .from("user_favorite_schedules")
          .insert({ user_id: userId, schedule_id: firstScheduleId })
        assertNoDbError(favInsert, "FAVORITE_INSERT_FAILED")
        createdFavoriteScheduleId = firstScheduleId

        const favSelect = await supabase
          .from("user_favorite_schedules")
          .select("schedule_id")
          .eq("user_id", userId)
          .eq("schedule_id", firstScheduleId)
          .maybeSingle()
        assertNoDbError(favSelect, "FAVORITE_SELECT_FAILED")
        if (!favSelect.data) throw new Error("FAVORITE_VERIFY_MISSING")

        const favDelete = await supabase
          .from("user_favorite_schedules")
          .delete()
          .eq("user_id", userId)
          .eq("schedule_id", firstScheduleId)
        assertNoDbError(favDelete, "FAVORITE_DELETE_FAILED")

        const favAfter = await supabase
          .from("user_favorite_schedules")
          .select("schedule_id")
          .eq("user_id", userId)
          .eq("schedule_id", firstScheduleId)
          .maybeSingle()
        assertNoDbError(favAfter, "FAVORITE_AFTER_CHECK_FAILED")
        if (favAfter.data !== null) throw new Error("FAVORITE_NOT_DELETED")
        createdFavoriteScheduleId = null
      }
    }
    log("step=favorite_roundtrip status=ok")

    // 10. Payment/refund ledger round-trip, scoped to the bot's exact marker pair.
    currentStep = "payment_roundtrip"
    const financeRes = await supabase
      .from("user_finances")
      .select("total_asset, default_budget")
      .eq("user_id", userId)
      .maybeSingle()
    assertNoDbError(financeRes, "PAYMENT_FINANCE_READ_FAILED")
    let assetBefore = 0
    if (financeRes.data === null) {
      const initializeRes = await supabase.rpc("set_user_finance_settings", {
        p_total_asset: 0,
        p_default_budget: 0,
      })
      assertNoDbError(initializeRes, "PAYMENT_FINANCE_INIT_FAILED")
    } else {
      assetBefore = Number(financeRes.data.total_asset)
      if (!Number.isSafeInteger(assetBefore)) throw new Error("PAYMENT_ASSET_NOT_SAFE_INTEGER")
    }

    const walletRes = await supabase
      .from("store_wallets")
      .select("current_balance")
      .eq("user_id", userId)
      .eq("platform", "GOOGLE_PLAY")
      .maybeSingle()
    assertNoDbError(walletRes, "PAYMENT_POINTS_READ_FAILED")
    const pointsBefore = Number(walletRes.data?.current_balance ?? 0)
    if (!Number.isSafeInteger(pointsBefore)) throw new Error("PAYMENT_POINTS_NOT_SAFE_INTEGER")

    const expenseInsert = await supabase
      .from("expenses")
      .insert({
        user_id: userId,
        title: SIM_EXPENSE_TITLE,
        category: SIM_EXPENSE_CATEGORY,
        status: "PLANNED",
        target_date: kstToday,
        original_price: SIM_EXPENSE_PRICE,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: SIM_EXPENSE_PRICE,
        payment_method: "WALLET",
        deduct_from_asset: true,
        memo: SIM_EXPENSE_MEMO,
      })
      .select("id, status")
      .single()
    assertNoDbError(expenseInsert, "PAYMENT_EXPENSE_INSERT_FAILED")
    createdExpenseId = expenseInsert.data?.id ?? null
    createdExpenseState = "PLANNED"
    if (!createdExpenseId) throw new Error("PAYMENT_EXPENSE_INSERT_NO_ID")

    const paymentRes = await supabase.rpc("process_expense_payment", {
      p_expense_id: createdExpenseId,
      p_original_price: SIM_EXPENSE_PRICE,
      p_discount_amount: 0,
      p_point_discount_amount: 0,
      p_used_points: 0,
      p_point_platform: "GOOGLE_PLAY",
      p_payment_method: "WALLET",
      p_deduct_asset: true,
      p_payment_date: kstToday,
      p_custom_earned_points: SIM_EXPENSE_EARNED_POINTS,
      p_memo: SIM_EXPENSE_MEMO,
    })
    assertNoDbError(paymentRes, "PAYMENT_CONFIRM_FAILED")
    createdExpenseState = "CONFIRMED"

    const [confirmedExpenseRes, confirmedFinanceRes, confirmedWalletRes] = await Promise.all([
      supabase
        .from("expenses")
        .select("status, final_amount, earned_points, point_platform, deduct_from_asset")
        .eq("id", createdExpenseId)
        .eq("user_id", userId)
        .single(),
      supabase.from("user_finances").select("total_asset").eq("user_id", userId).single(),
      supabase
        .from("store_wallets")
        .select("current_balance")
        .eq("user_id", userId)
        .eq("platform", "GOOGLE_PLAY")
        .single(),
    ])
    assertNoDbError(confirmedExpenseRes, "PAYMENT_CONFIRM_EXPENSE_READ_FAILED")
    assertNoDbError(confirmedFinanceRes, "PAYMENT_CONFIRM_ASSET_READ_FAILED")
    assertNoDbError(confirmedWalletRes, "PAYMENT_CONFIRM_POINTS_READ_FAILED")
    if (
      confirmedExpenseRes.data?.status !== "CONFIRMED" ||
      Number(confirmedExpenseRes.data?.final_amount) !== SIM_EXPENSE_PRICE ||
      Number(confirmedExpenseRes.data?.earned_points) !== SIM_EXPENSE_EARNED_POINTS ||
      confirmedExpenseRes.data?.point_platform !== "GOOGLE_PLAY" ||
      confirmedExpenseRes.data?.deduct_from_asset !== true
    ) {
      throw new Error("PAYMENT_CONFIRM_VERIFY_MISMATCH")
    }
    if (Number(confirmedFinanceRes.data?.total_asset) !== assetBefore - SIM_EXPENSE_PRICE) {
      throw new Error("PAYMENT_ASSET_DEDUCT_MISMATCH")
    }
    if (Number(confirmedWalletRes.data?.current_balance) !== pointsBefore + SIM_EXPENSE_EARNED_POINTS) {
      throw new Error("PAYMENT_POINTS_EARN_MISMATCH")
    }

    const refundRes = await supabase.rpc("refund_expense_payment", { p_expense_id: createdExpenseId })
    assertNoDbError(refundRes, "PAYMENT_REFUND_FAILED")
    createdExpenseState = "CANCELLED"

    const [refundedExpenseRes, refundedFinanceRes, refundedWalletRes] = await Promise.all([
      supabase
        .from("expenses")
        .select("status, cancellation_kind")
        .eq("id", createdExpenseId)
        .eq("user_id", userId)
        .single(),
      supabase.from("user_finances").select("total_asset").eq("user_id", userId).single(),
      supabase
        .from("store_wallets")
        .select("current_balance")
        .eq("user_id", userId)
        .eq("platform", "GOOGLE_PLAY")
        .single(),
    ])
    assertNoDbError(refundedExpenseRes, "PAYMENT_REFUND_EXPENSE_READ_FAILED")
    assertNoDbError(refundedFinanceRes, "PAYMENT_REFUND_ASSET_READ_FAILED")
    assertNoDbError(refundedWalletRes, "PAYMENT_REFUND_POINTS_READ_FAILED")
    if (
      refundedExpenseRes.data?.status !== "CANCELLED" ||
      refundedExpenseRes.data?.cancellation_kind !== "PAYMENT_REFUND"
    ) {
      throw new Error("REFUND_STATUS_VERIFY_MISMATCH")
    }
    if (Number(refundedFinanceRes.data?.total_asset) !== assetBefore) {
      throw new Error("REFUND_ASSET_RESTORE_MISMATCH")
    }
    if (Number(refundedWalletRes.data?.current_balance) !== pointsBefore) {
      throw new Error("REFUND_POINTS_RECLAIM_MISMATCH")
    }
    createdExpenseId = null
    createdExpenseState = null
    log("step=payment_roundtrip status=ok")
    return { status: "ok", kstToday }
  } catch (err) {
    setOutput("failed_step", currentStep)
    setOutput("reason", sanitizeReason(err, secretsToMask))
    throw err
  } finally {
    // 10. Best-effort cleanup & local signOut
    if (supabase && userId) {
      try {
        if (createdMemoId) {
          await supabase
            .from("personal_memos")
            .delete()
            .eq("id", createdMemoId)
            .eq("user_id", userId)
        }
        await supabase
          .from("personal_memos")
          .delete()
          .eq("user_id", userId)
          .like("content", `${SIM_MEMO_PREFIX}%`)
      } catch {
        // Best-effort memo cleanup
      }
      if (createdFavoriteScheduleId) {
        try {
          await supabase
            .from("user_favorite_schedules")
            .delete()
            .eq("user_id", userId)
            .eq("schedule_id", createdFavoriteScheduleId)
        } catch {
          // Best-effort favorite cleanup
        }
      }
      if (createdExpenseId) {
        try {
          const expenseRes = await supabase
            .from("expenses")
            .select("status")
            .eq("id", createdExpenseId)
            .eq("user_id", userId)
            .maybeSingle()
          const expenseState = expenseRes?.error ? createdExpenseState : expenseRes.data?.status ?? createdExpenseState
          if (expenseState === "CONFIRMED") {
            const cleanupRes = await supabase.rpc("refund_expense_payment", { p_expense_id: createdExpenseId })
            if (cleanupRes?.error) {
              log(
                `step=payment_cleanup status=failed reason=${sanitizeReason(cleanupRes.error.message ?? cleanupRes.error.code ?? "PAYMENT_CLEANUP_RPC_FAILED", secretsToMask)}`,
              )
            }
          } else if (expenseState === "PLANNED") {
            const cleanupRes = await supabase.rpc("cancel_planned_expense", { p_expense_id: createdExpenseId })
            if (cleanupRes?.error) {
              log(
                `step=payment_cleanup status=failed reason=${sanitizeReason(cleanupRes.error.message ?? cleanupRes.error.code ?? "PAYMENT_CLEANUP_RPC_FAILED", secretsToMask)}`,
              )
            }
          }
        } catch (err) {
          // Best-effort payment cleanup; pre_cleanup retries the marked row next run.
          log(`step=payment_cleanup status=failed reason=${sanitizeReason(err, secretsToMask)}`)
        }
      }
      try {
        await supabase.auth.signOut({ scope: "local" })
      } catch {
        // Best-effort signOut
      }
    }
  }
}
