"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AlertCircle, Clock, MonitorX, RefreshCw } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import {
  type AdminErrorReport,
  ERROR_PERIOD_OPTIONS,
  type ErrorPeriodDays,
  type ErrorReportItem,
  getJobLabel,
  MISSING_ERROR_REPORT_MESSAGE,
  parseAdminErrorReport,
} from "@/lib/admin-error-report"
import { CLIENT_PLATFORM_LABELS, formatKstDateTime } from "@/lib/admin-user-stats"
import type { ClientPlatform } from "@/lib/client-platform"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function ErrorItem({ item }: { item: ErrorReportItem }) {
  const details = [
    item.platforms.map((platform) => CLIENT_PLATFORM_LABELS[platform as ClientPlatform] ?? platform).join(", "),
    item.versions.length > 0 ? `버전 ${item.versions.join(", ")}` : "",
    `마지막 ${formatKstDateTime(item.last_seen_at)}`,
  ].filter(Boolean)
  return (
    <li className="space-y-1 rounded-lg border border-line bg-surface-2 p-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words text-sm font-semibold text-content">
          {item.name} · {item.source === "job" ? getJobLabel(item.origin) : item.origin}
        </p>
        <span className="shrink-0 text-sm font-bold text-danger">{item.events}회</span>
      </div>
      {item.message && <p className="break-words text-sm text-content-secondary">{item.message}</p>}
      <p className="text-xs text-content-secondary">{details.join(" · ")}</p>
      {item.locations.length > 0 && (
        <p className="break-all font-mono text-xs text-content-secondary">{item.locations.join(", ")}</p>
      )}
    </li>
  )
}

export default function AdminErrorsPage() {
  const { user, role, isLoading: isAuthLoading } = useAuth()
  const canLoad = !isAuthLoading && Boolean(user?.id) && role === "admin"
  const [days, setDays] = useState<ErrorPeriodDays>(7)
  const [report, setReport] = useState<AdminErrorReport | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const requestIdRef = useRef(0)

  const load = useCallback(async (periodDays: ErrorPeriodDays) => {
    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setMessage(null)
    try {
      const { data, error } = await supabase.rpc("get_admin_error_report", { p_days: periodDays })
      if (requestId !== requestIdRef.current) return
      if (error) {
        const isMissing = error.code === "PGRST202" || error.code === "42883"
        setMessage(isMissing ? MISSING_ERROR_REPORT_MESSAGE : `오류 기록을 불러오지 못했습니다: ${error.message}`)
        return
      }
      const parsed = parseAdminErrorReport(data)
      if (!parsed) {
        setMessage("오류 기록 응답 형식이 올바르지 않습니다.")
        return
      }
      setReport(parsed)
    } catch (cause: unknown) {
      if (requestId !== requestIdRef.current) return
      setMessage(`오류 기록을 불러오지 못했습니다: ${cause instanceof Error ? cause.message : String(cause)}`)
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canLoad) void load(days)
  }, [canLoad, days, load])

  const clientErrors = report?.errors.filter((item) => item.source === "client") ?? []
  const jobErrors = report?.errors.filter((item) => item.source === "job") ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-content">오류 기록</h2>
          <p className="text-xs text-content-secondary">
            {report
              ? `${report.period_start}부터 · 디스코드 알림 ${
                  report.webhook_configured
                    ? `켜짐(마지막 전송 ${report.webhook_last_sent_at ? formatKstDateTime(report.webhook_last_sent_at) : "없음"})`
                    : "미등록"
                }`
              : "-"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="조회 기간" className="flex gap-1">
            {ERROR_PERIOD_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={days === option}
                onClick={() => setDays(option)}
                className={`h-9 rounded-md border px-3 text-xs font-medium transition-colors ${
                  days === option
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-line bg-surface-2 text-content-secondary hover:text-content"
                }`}
              >
                {option}일
              </button>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void load(days)} disabled={isLoading}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            새로고침
          </Button>
        </div>
      </div>

      {message && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {isLoading && !report && <p className="py-12 text-center text-sm text-content-secondary">오류 기록을 불러오는 중입니다...</p>}

      {report && (
        <>
          <section aria-label="화면 오류">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MonitorX className="h-4 w-4 text-primary" />
                  화면 오류 {report.client_event_total}회
                </CardTitle>
                <p className="text-xs text-content-secondary">
                  같은 화면을 새로고침하기 전까지 같은 오류는 한 번만 셉니다. 누가 겪었는지는 기록하지 않습니다.
                </p>
              </CardHeader>
              <CardContent>
                {clientErrors.length === 0 ? (
                  <p className="py-3 text-center text-sm text-content-secondary">기간 내 화면 오류가 없습니다.</p>
                ) : (
                  <ul className="space-y-2">
                    {clientErrors.map((item) => (
                      <ErrorItem key={`${item.origin}|${item.name}|${item.message}`} item={item} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-label="예약 작업">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="h-4 w-4 text-primary" />
                  예약 작업
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {jobErrors.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-content">작업 중 건너뛴 실패</h3>
                    <ul className="space-y-2">
                      {jobErrors.map((item) => (
                        <ErrorItem key={`${item.origin}|${item.name}|${item.message}`} item={item} />
                      ))}
                    </ul>
                  </div>
                )}
                <ul className="divide-y divide-line">
                  {report.jobs.map((job) => (
                    <li key={job.name} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-content">{getJobLabel(job.name)}</p>
                        {job.last_error && <p className="break-words text-xs text-danger">{job.last_error}</p>}
                      </div>
                      <p className="shrink-0 text-xs text-content-secondary">
                        마지막 실행 {job.last_run_at ? formatKstDateTime(job.last_run_at) : "기록 없음"} ·{" "}
                        <span className={job.failed_runs > 0 ? "font-semibold text-danger" : ""}>실패 {job.failed_runs}회</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  )
}
