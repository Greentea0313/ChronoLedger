/** R164: response of `get_admin_error_report` and its display helpers. */

export interface ErrorReportItem {
  source: "client" | "job"
  origin: string
  name: string
  message: string
  events: number
  last_seen_at: string
  locations: string[]
  platforms: string[]
  versions: string[]
}

export interface ErrorReportJob {
  name: string
  last_run_at: string | null
  last_success_at: string | null
  failed_runs: number
  last_error: string | null
}

export interface AdminErrorReport {
  generated_at: string
  period_start: string
  webhook_configured: boolean
  webhook_last_sent_at: string | null
  client_event_total: number
  errors: ErrorReportItem[]
  jobs: ErrorReportJob[]
}

export const ERROR_PERIOD_OPTIONS = [7, 30, 90] as const
export type ErrorPeriodDays = (typeof ERROR_PERIOD_OPTIONS)[number]

export const MISSING_ERROR_REPORT_MESSAGE = "오류 기록 DB 업데이트(R164)를 적용한 뒤 조회할 수 있습니다."

const JOB_LABELS: Record<string, string> = {
  "chronoledger-account-purge": "계정 탈퇴 처리",
  "chronoledger-daily-notifications": "일일 알림 생성",
  "chronoledger-error-check": "오류 확인·알림",
  "chronoledger-galaxy-url-weekly-reset": "갤럭시 출석 링크 초기화",
  "chronoledger-guest-visits-cleanup": "게스트 방문 기록 정리",
  "chronoledger-notifications-purge": "지난 알림 정리",
  "chronoledger-push-retry": "푸시 재전송",
  "chronoledger-subscription-daily": "정기 구독 생성·자동 확정",
  "chronoledger-usage-purge": "사용 통계 정리",
}

export function getJobLabel(name: string): string {
  return JOB_LABELS[name] ?? name
}

const text = (value: unknown): string => (typeof value === "string" ? value : "")
const textOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null)
const count = (value: unknown): number => Math.max(0, Math.trunc(Number(value) || 0))
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []

export function parseAdminErrorReport(raw: unknown): AdminErrorReport | null {
  if (!raw || typeof raw !== "object") return null
  const data = raw as Record<string, unknown>
  if (!Array.isArray(data.errors) || !Array.isArray(data.jobs)) return null
  return {
    generated_at: text(data.generated_at),
    period_start: text(data.period_start),
    webhook_configured: data.webhook_configured === true,
    webhook_last_sent_at: textOrNull(data.webhook_last_sent_at),
    client_event_total: count(data.client_event_total),
    errors: (data.errors as Record<string, unknown>[]).map((row) => ({
      source: row.source === "job" ? "job" : "client",
      origin: text(row.origin),
      name: text(row.name),
      message: text(row.message),
      events: count(row.events),
      last_seen_at: text(row.last_seen_at),
      locations: texts(row.locations),
      platforms: texts(row.platforms),
      versions: texts(row.versions),
    })),
    jobs: (data.jobs as Record<string, unknown>[]).map((row) => ({
      name: text(row.name),
      last_run_at: textOrNull(row.last_run_at),
      last_success_at: textOrNull(row.last_success_at),
      failed_runs: count(row.failed_runs),
      last_error: textOrNull(row.last_error),
    })),
  }
}
