import { appendFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"
import { emitMasks, runUsageSimulation, sanitizeReason, sendFailureWebhook } from "./usage-simulation-core.mjs"

function setGitHubOutput(name, value) {
  const outPath = process.env.GITHUB_OUTPUT
  if (!outPath) return
  const clean = String(value).replace(/[\r\n]+/g, " ").trim()
  appendFileSync(outPath, `${name}=${clean}\n`, "utf8")
}

async function main() {
  if (process.argv.includes("--notify-failure")) {
    const webhookUrl = process.env.SIMULATION_ALERT_WEBHOOK_URL || ""
    emitMasks([webhookUrl])
    const runUrl =
      process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID
        ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
        : ""
    const result = await sendFailureWebhook({
      webhookUrl,
      runNumber: process.env.GITHUB_RUN_NUMBER || "0",
      eventName: process.env.GITHUB_EVENT_NAME || "unknown",
      failedStep: process.env.FAILED_STEP || "unknown",
      reason: process.env.FAILURE_REASON || "WORKFLOW_STEP_FAILED",
      runUrl,
    })
    console.log(`webhook sent=${result.sent} status=${result.status ?? result.skipped ?? "error"}`)
    return
  }

  try {
    await runUsageSimulation({
      env: process.env,
      createSupabaseClient: createClient,
      setOutput: setGitHubOutput,
    })
  } catch (err) {
    const reason = sanitizeReason(err, [
      process.env.SIMULATION_BOT_EMAIL,
      process.env.SIMULATION_BOT_PASSWORD,
      process.env.SIMULATION_ALERT_WEBHOOK_URL,
    ])
    console.error(`Usage simulation failed: ${reason}`)
    process.exitCode = 1
  }
}

void main()
