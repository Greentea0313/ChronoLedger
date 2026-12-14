"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AlertCircle, ChevronLeft, ChevronRight, MousePointerClick } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { CLIENT_PLATFORM_LABELS, formatSharePercent } from "@/lib/admin-user-stats"
import {
  type AdminUsageStats,
  DEFAULT_USAGE_PERIOD_DAYS,
  formatDwellDuration,
  groupTabsByScreen,
  isLowSample,
  isMissingAdminUsageStatsRpcError,
  LOW_SAMPLE_USER_THRESHOLD,
  MISSING_ADMIN_USAGE_STATS_MESSAGE,
  parseAdminUsageStats,
  USAGE_PERIOD_OPTIONS,
  type UsagePeriodDays,
} from "@/lib/admin-usage-stats"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const BUTTON_PAGE_SIZE = 5

function LowSampleBadge({ uniqueUsers }: { uniqueUsers: number }) {
  if (!isLowSample(uniqueUsers)) return null
  return (
    <span className="ml-1.5 rounded border border-warning/40 bg-warning/10 px-1 py-0.5 text-[10px] font-medium text-warning">
      표본 적음
    </span>
  )
}

function ShareBar({ percent }: { percent: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, percent)}%` }} />
    </div>
  )
}

export function UsageStatsSection() {
  const [days, setDays] = useState<UsagePeriodDays>(DEFAULT_USAGE_PERIOD_DAYS)
  const [stats, setStats] = useState<AdminUsageStats | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isMissingRpc, setIsMissingRpc] = useState(false)
  const [buttonPage, setButtonPage] = useState(1)
  const requestIdRef = useRef(0)

  const load = useCallback(async (periodDays: UsagePeriodDays) => {
    const requestId = ++requestIdRef.current
    if (isOffline()) {
      setMessage(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsLoading(true)
    setMessage(null)
    setIsMissingRpc(false)
    try {
      const { data, error } = await supabase.rpc("get_admin_usage_stats", { p_days: periodDays })
      if (requestId !== requestIdRef.current) return
      if (error) {
        if (isMissingAdminUsageStatsRpcError(error)) {
          setIsMissingRpc(true)
          setStats(null)
          setMessage(MISSING_ADMIN_USAGE_STATS_MESSAGE)
          return
        }
        setMessage(`사용 현황을 불러오지 못했음: ${error.message}`)
        return
      }
      const parsed = parseAdminUsageStats(data)
      if (!parsed) {
        setMessage("사용 현황 응답 형식이 올바르지 않음.")
        return
      }
      setStats(parsed)
      setButtonPage(1)
    } catch (cause: unknown) {
      if (requestId !== requestIdRef.current) return
      setMessage(`사용 현황을 불러오는 중 오류가 발생함: ${cause instanceof Error ? cause.message : String(cause)}`)
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(days)
  }, [days, load])

  const maxDwell = stats ? Math.max(...stats.screens.map((s) => s.total_dwell_ms), 0) : 0
  const tabGroups = stats ? groupTabsByScreen(stats.tabs) : []
  const buttonTotalPages = stats ? Math.max(1, Math.ceil(stats.buttons.length / BUTTON_PAGE_SIZE)) : 1
  const currentButtonPage = Math.min(buttonPage, buttonTotalPages)
  const pagedButtons = stats
    ? stats.buttons.slice((currentButtonPage - 1) * BUTTON_PAGE_SIZE, currentButtonPage * BUTTON_PAGE_SIZE)
    : []
  const totalPlatformViews = stats ? stats.by_platform.reduce((sum, p) => sum + p.views, 0) : 0

  return (
    <section aria-label="화면·기능 사용 현황">
      <Card className="border-line bg-surface">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <MousePointerClick className="h-4 w-4 text-primary" />
              화면 · 기능 사용 현황
            </CardTitle>
            <div role="group" aria-label="조회 기간" className="flex gap-1">
              {USAGE_PERIOD_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={days === option}
                  onClick={() => setDays(option)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    days === option
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-line bg-surface-2 text-content-secondary hover:text-content"
                  }`}
                >
                  {option}일
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-content-secondary">
            한국 시간(KST) 일 단위 집계 · 수집에 동의한 일반 유저만 포함(관리자·시뮬레이션 봇·탈퇴 처리 제외) · 금액·메모·게임명은 수집하지 않음
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {message && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
                isMissingRpc
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-danger/40 bg-danger/10 text-danger"
              }`}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {isLoading && !stats && !message ? (
            <p className="py-6 text-center text-sm text-content-secondary">사용 현황을 집계하는 중임...</p>
          ) : null}

          {stats && (
            <>
              <p className="text-xs text-content-secondary" data-testid="usage-meta">
                {stats.period_start && stats.kst_today ? `${stats.period_start} ~ ${stats.kst_today} · ` : ""}
                기록이 있는 유저 {stats.active_tracked_users}명
                {isLoading ? " · 갱신 중..." : ""}
              </p>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-content">화면별 이용</h3>
                {stats.screens.length === 0 ? (
                  <p className="py-3 text-center text-sm text-content-secondary">기간 내 화면 기록이 없음.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-content-secondary">
                          <th className="py-1.5 pr-2 font-medium">화면</th>
                          <th className="px-2 py-1.5 text-right font-medium">조회</th>
                          <th className="px-2 py-1.5 text-right font-medium">사용자</th>
                          <th className="py-1.5 pl-2 font-medium">하루 평균 체류(사용자당)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.screens.map((screen) => (
                          <tr key={screen.key} data-testid={`usage-screen-${screen.key}`} className="border-b border-line/60">
                            <td className="py-2 pr-2 font-medium text-content">
                              {screen.label}
                              <LowSampleBadge uniqueUsers={screen.unique_users} />
                            </td>
                            <td className="px-2 py-2 text-right text-content">{screen.views}</td>
                            <td className="px-2 py-2 text-right text-content">{screen.unique_users}명</td>
                            <td className="py-2 pl-2">
                              <div className="space-y-1">
                                <span className="text-xs text-content">
                                  {formatDwellDuration(screen.avg_dwell_ms_per_user_day)}
                                </span>
                                <ShareBar percent={maxDwell > 0 ? Math.round((screen.total_dwell_ms / maxDwell) * 100) : 0} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-content">탭 이용 비율</h3>
                {tabGroups.length === 0 ? (
                  <p className="py-3 text-center text-sm text-content-secondary">기간 내 탭 기록이 없음.</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {tabGroups.map((group) => {
                      const groupLabel = group.tabs[0].label.split(" > ")[0]
                      return (
                        <div
                          key={group.screenKey}
                          data-testid={`usage-tab-group-${group.screenKey}`}
                          className="space-y-2 rounded-lg border border-line bg-surface-2 p-3"
                        >
                          <p className="text-xs font-medium text-content-secondary">{groupLabel}</p>
                          {group.tabs.map((tab) => (
                            <div key={tab.key} className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="text-content">
                                  {tab.label.includes(" > ") ? tab.label.split(" > ").slice(1).join(" > ") : tab.label}
                                  <LowSampleBadge uniqueUsers={tab.unique_users} />
                                </span>
                                <span className="whitespace-nowrap text-content-secondary">
                                  {tab.sharePercent}% · {tab.views}회 · {tab.unique_users}명
                                </span>
                              </div>
                              <ShareBar percent={tab.sharePercent} />
                            </div>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-content">버튼 상위 20개</h3>
                {stats.buttons.length === 0 ? (
                  <p className="py-3 text-center text-sm text-content-secondary">기간 내 버튼 클릭 기록이 없음.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[360px] text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-content-secondary">
                          <th className="py-1.5 pr-2 font-medium">버튼</th>
                          <th className="px-2 py-1.5 text-right font-medium">클릭</th>
                          <th className="py-1.5 pl-2 text-right font-medium">사용자</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedButtons.map((button) => (
                          <tr key={button.key} data-testid={`usage-button-${button.key}`} className="border-b border-line/60">
                            <td className="py-2 pr-2 text-content">
                              {button.label}
                              <LowSampleBadge uniqueUsers={button.unique_users} />
                            </td>
                            <td className="px-2 py-2 text-right text-content">{button.clicks}</td>
                            <td className="py-2 pl-2 text-right text-content">{button.unique_users}명</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {buttonTotalPages > 1 && (
                  <div className="flex items-center justify-center gap-2" data-testid="usage-button-pagination">
                    <button
                      type="button"
                      aria-label="이전 페이지"
                      disabled={currentButtonPage === 1}
                      onClick={() => setButtonPage(currentButtonPage - 1)}
                      className="rounded-md border border-line bg-surface-2 p-1 text-content-secondary hover:text-content disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="text-xs text-content-secondary">
                      {currentButtonPage} / {buttonTotalPages} 페이지
                    </span>
                    <button
                      type="button"
                      aria-label="다음 페이지"
                      disabled={currentButtonPage === buttonTotalPages}
                      onClick={() => setButtonPage(currentButtonPage + 1)}
                      className="rounded-md border border-line bg-surface-2 p-1 text-content-secondary hover:text-content disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <details className="rounded-lg border border-line bg-surface-2 p-3 text-sm" data-testid="usage-unused-buttons">
                  <summary className="cursor-pointer text-xs font-medium text-content-secondary">
                    사용 기록 없는 버튼 ({stats.unused_buttons.length}개)
                  </summary>
                  {stats.unused_buttons.length === 0 ? (
                    <p className="mt-2 text-xs text-content-secondary">모든 버튼에 기록이 있음.</p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {stats.unused_buttons.map((button) => (
                        <li
                          key={button.key}
                          className="rounded border border-line bg-surface px-1.5 py-0.5 text-xs text-content-secondary"
                        >
                          {button.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-content">접속 수단별 조회 비율</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {stats.by_platform.map((item) => (
                    <div
                      key={item.platform}
                      data-testid={`usage-platform-${item.platform}`}
                      className="space-y-2 rounded-lg border border-line bg-surface-2 p-3"
                    >
                      <p className="text-xs font-medium text-content-secondary">
                        {CLIENT_PLATFORM_LABELS[item.platform]}
                        <LowSampleBadge uniqueUsers={item.unique_users} />
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-bold text-content">{item.views}회</span>
                        <span className="text-xs font-medium text-primary">
                          {formatSharePercent(item.views, totalPlatformViews)}
                        </span>
                      </div>
                      <ShareBar percent={totalPlatformViews > 0 ? Math.round((item.views / totalPlatformViews) * 100) : 0} />
                      <p className="text-xs text-content-secondary">사용자 {item.unique_users}명</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-content-secondary">
                  여러 수단을 함께 쓰는 유저는 각 수단에 중복 집계됨 · 사용자 수가 {LOW_SAMPLE_USER_THRESHOLD}명 미만인 항목은 표본이 적어 해석에 주의 필요.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
