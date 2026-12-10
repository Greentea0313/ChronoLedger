"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Activity, AlertCircle, BarChart3, Laptop, RefreshCw, Trophy, Users } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import {
  type AdminUserStats,
  buildWeeklyChartTicks,
  CLIENT_PLATFORM_LABELS,
  formatKstDateTime,
  formatSharePercent,
  isMissingAdminStatsRpcError,
  MISSING_ADMIN_STATS_RPC_MESSAGE,
  MISSING_CLIENT_PLATFORM_STATS_MESSAGE,
  MISSING_GUEST_STATS_MESSAGE,
  parseAdminUserStats,
} from "@/lib/admin-user-stats"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { GameIcon } from "@/components/ui/game-icon"
import { UsageStatsSection } from "./usage-stats-section"

export default function AdminStatsPage() {
  const { user, role, isLoading: isAuthLoading } = useAuth()
  const [stats, setStats] = useState<AdminUserStats | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isMissingRpc, setIsMissingRpc] = useState(false)

  const loadStats = useCallback(async () => {
    if (isOffline()) {
      setErrorMessage(OFFLINE_WRITE_MESSAGE)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)
    setIsMissingRpc(false)

    try {
      const { data, error } = await supabase.rpc("get_admin_user_stats")
      if (error) {
        if (isMissingAdminStatsRpcError(error)) {
          setIsMissingRpc(true)
          setErrorMessage(MISSING_ADMIN_STATS_RPC_MESSAGE)
          return
        }
        setErrorMessage(`유저 통계를 불러오지 못했습니다: ${error.message}`)
        return
      }

      const parsed = parseAdminUserStats(data)
      if (!parsed) {
        setErrorMessage("유저 통계 응답 형식이 올바르지 않습니다.")
        return
      }
      setStats(parsed)
    } catch (cause: unknown) {
      const description = cause instanceof Error ? cause.message : String(cause)
      setErrorMessage(`유저 통계를 불러오는 중 오류가 발생했습니다: ${description}`)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isAuthLoading && user && role === "admin") {
      void loadStats()
    }
  }, [isAuthLoading, user, role, loadStats])

  const chartData = useMemo(
    () =>
      (stats?.daily_signups_30d ?? []).map((point) => ({
        ...point,
        shortDate: point.date.length >= 10 ? point.date.slice(5) : point.date,
      })),
    [stats],
  )
  const weeklyTicks = useMemo(
    () => buildWeeklyChartTicks(chartData.map((point) => point.shortDate)),
    [chartData],
  )

  const totalUsers = stats?.summary.total_users ?? 0
  const maxGameSubscribers = useMemo(() => {
    if (!stats || stats.games_ranking.length === 0) return 0
    return Math.max(...stats.games_ranking.map((item) => item.subscriber_count), 0)
  }, [stats])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-content">서비스 유저 통계</h2>
          <p className="text-xs text-content-secondary">
            기준: {stats ? formatKstDateTime(stats.generated_at) : "-"}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadStats()}
          disabled={isLoading}
          className="self-start sm:self-auto"
        >
          <RefreshCw className={`mr-1.5 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          새로고침
        </Button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            isMissingRpc
              ? "border-warning/40 bg-warning/10 text-warning"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading && !stats ? (
        <Card className="border-line bg-surface">
          <CardContent className="py-12 text-center text-sm text-content-secondary">
            유저 통계를 집계하는 중입니다...
          </CardContent>
        </Card>
      ) : null}

      {stats && (
        <>
          <section aria-label="가입 및 유지 현황">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  가입 · 유지 현황
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="rounded-lg border border-line bg-surface-2 p-3">
                    <p className="text-xs text-content-secondary">총 가입자</p>
                    <p className="mt-1 text-xl font-bold text-content">{stats.summary.total_users}명</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2 p-3">
                    <p className="text-xs text-content-secondary">오늘 신규 가입</p>
                    <p className="mt-1 text-xl font-bold text-primary">{stats.summary.new_users_today}명</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2 p-3">
                    <p className="text-xs text-content-secondary">최근 7일 신규</p>
                    <p className="mt-1 text-xl font-bold text-content">{stats.summary.new_users_7d}명</p>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2 p-3">
                    <p className="text-xs text-content-secondary">최근 30일 신규</p>
                    <p className="mt-1 text-xl font-bold text-content">{stats.summary.new_users_30d}명</p>
                  </div>
                  <div className="col-span-2 rounded-lg border border-line bg-surface-2 p-3 sm:col-span-1">
                    <p className="text-xs text-content-secondary">탈퇴 처리</p>
                    <p className="mt-1 text-xl font-bold text-warning">{stats.summary.pending_deletions}명</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <section aria-label="실사용 활성도">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-primary" />
                  실사용 활성도 (DAU · WAU · MAU)
                </CardTitle>
                <p className="text-xs text-content-secondary">
                  한국 시간(KST) 기준 · 로그인·대시보드 접속 및 직접 활동(가계부·구독·게임·캐릭터·관심일정·메모·요청·푸시 등록) 통합 집계
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-line bg-surface-2 p-4">
                    <p className="text-xs text-content-secondary">오늘 활성 (DAU)</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-content">{stats.summary.dau}명</span>
                      <span className="text-xs font-medium text-primary">
                        {formatSharePercent(stats.summary.dau, totalUsers)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2 p-4">
                    <p className="text-xs text-content-secondary">최근 7일 활성 (WAU)</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-content">{stats.summary.wau}명</span>
                      <span className="text-xs font-medium text-primary">
                        {formatSharePercent(stats.summary.wau, totalUsers)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2 p-4">
                    <p className="text-xs text-content-secondary">최근 30일 활성 (MAU)</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-content">{stats.summary.mau}명</span>
                      <span className="text-xs font-medium text-primary">
                        {formatSharePercent(stats.summary.mau, totalUsers)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <section aria-label="게스트 및 로그인 접속 비율">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  게스트 · 로그인 접속 비율
                </CardTitle>
                <p className="text-xs text-content-secondary">
                  한국 시간(KST) · 대시보드 진입 고유 익명 기기(게스트) 대비 로그인 활성 유저 비율 (같은 기기 로그인 전환 시 게스트에서 자동 제외)
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats.guest_stats === null ? (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{MISSING_GUEST_STATS_MESSAGE}</span>
                  </div>
                ) : (
                  (() => {
                    const guestStats = stats.guest_stats
                    const periods = [
                      { key: "dau", label: "오늘 접속 비율 (1일)", guests: guestStats.dau, members: stats.summary.dau },
                      { key: "wau", label: "최근 7일 비율", guests: guestStats.wau, members: stats.summary.wau },
                      { key: "mau", label: "최근 30일 비율", guests: guestStats.mau, members: stats.summary.mau },
                    ]
                    return (
                      <>
                        <div className="grid gap-3 sm:grid-cols-3">
                          {periods.map((period) => {
                            const total = period.guests + period.members
                            const guestWidth = total > 0 ? (period.guests / total) * 100 : 0
                            const memberWidth = total > 0 ? 100 - guestWidth : 0
                            return (
                              <div
                                key={period.key}
                                data-testid={`guest-ratio-${period.key}`}
                                className="space-y-2 rounded-lg border border-line bg-surface-2 p-4"
                              >
                                <p className="text-xs font-medium text-content-secondary">{period.label}</p>
                                <p className="text-2xl font-bold text-content">총 {total}명</p>
                                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface">
                                  <div className="h-full bg-warning transition-all" style={{ width: `${guestWidth}%` }} />
                                  <div className="h-full bg-primary transition-all" style={{ width: `${memberWidth}%` }} />
                                </div>
                                <p className="text-xs text-warning">
                                  게스트 {period.guests}명 ({formatSharePercent(period.guests, total)})
                                </p>
                                <p className="text-xs text-primary">
                                  로그인 {period.members}명 ({formatSharePercent(period.members, total)})
                                </p>
                              </div>
                            )
                          })}
                        </div>
                        <div className="space-y-2 border-t border-line pt-3">
                          <p className="text-xs font-medium text-content-secondary">최근 30일 게스트 접속 수단</p>
                          <div className="grid gap-3 sm:grid-cols-3">
                            {guestStats.platforms_30d.map((item) => (
                              <div
                                key={item.platform}
                                data-testid={`guest-platform-${item.platform}`}
                                className="rounded-lg border border-line bg-surface-2 p-3"
                              >
                                <p className="text-xs text-content-secondary">{CLIENT_PLATFORM_LABELS[item.platform]}</p>
                                <div className="mt-1 flex items-baseline gap-2">
                                  <span className="text-xl font-bold text-content">{item.active_guests_30d}명</span>
                                  <span className="text-xs font-medium text-warning">
                                    {formatSharePercent(item.active_guests_30d, guestStats.mau)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                          <p className="text-xs text-content-secondary">
                            최근 90일 보관 중인 순수 게스트 기기 {guestStats.tracked_guests_90d}대 (90일 경과 자동 삭제 · 원문 IP/기기정보 미수집)
                          </p>
                        </div>
                      </>
                    )
                  })()
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-label="접속 수단별 이용 분포">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Laptop className="h-4 w-4 text-primary" />
                  접속 수단별 이용 분포
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {stats.client_platforms === null ? (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{MISSING_CLIENT_PLATFORM_STATS_MESSAGE}</span>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {stats.client_platforms.map((item) => {
                        const sharePercent =
                          totalUsers > 0
                            ? Math.min(100, Math.round((item.total_users / totalUsers) * 100))
                            : 0
                        return (
                          <div
                            key={item.platform}
                            className="space-y-2 rounded-lg border border-line bg-surface-2 p-4"
                          >
                            <p className="text-xs font-medium text-content-secondary">
                              {CLIENT_PLATFORM_LABELS[item.platform]}
                            </p>
                            <div className="flex items-baseline gap-2">
                              <span className="text-2xl font-bold text-content">{item.total_users}명</span>
                              <span className="text-xs font-medium text-primary">
                                {formatSharePercent(item.total_users, totalUsers)}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${sharePercent}%` }}
                              />
                            </div>
                            <p className="text-xs text-content-secondary">
                              최근 30일 활성 {item.active_users_30d}명
                            </p>
                          </div>
                        )
                      })}
                    </div>
                    {(() => {
                      const trackedUsers = stats.summary.tracked_platform_users ?? 0
                      const untrackedUsers = Math.max(totalUsers - trackedUsers, 0)
                      return (
                        <p className="text-xs text-content-secondary">
                          여러 수단을 함께 쓰는 유저는 각 수단에 중복 집계됨 · 수단 확인 유저 {trackedUsers}명 / 총
                          가입자 {totalUsers}명
                          {untrackedUsers > 0 ? ` (업데이트 후 미접속 ${untrackedUsers}명)` : ""}
                        </p>
                      )
                    })()}
                  </>
                )}
              </CardContent>
            </Card>
          </section>

          <UsageStatsSection />

          <section aria-label="최근 30일 일별 신규 가입 추이">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  최근 30일 일별 신규 가입 추이
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[240px] w-full" aria-label="최근 30일 일별 신규 가입 추이 차트">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      accessibilityLayer={false}
                      data={chartData}
                      margin={{ top: 20, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke="rgb(var(--border))" strokeDasharray="3 3" opacity={0.6} />
                      <XAxis
                        dataKey="shortDate"
                        ticks={weeklyTicks}
                        interval={0}
                        axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                        tickLine={{ stroke: "rgb(var(--border))" }}
                        tick={{ fill: "rgb(var(--text-secondary))", fontSize: 11 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        domain={[0, (dataMax: number) => (dataMax > 0 ? dataMax + 1 : 1)]}
                        axisLine={{ stroke: "rgb(var(--border))", strokeWidth: 1 }}
                        tickLine={{ stroke: "rgb(var(--border))" }}
                        tick={{ fill: "rgb(var(--text-secondary))", fontSize: 11 }}
                      />
                      <Tooltip
                        cursor={{ fill: "rgb(var(--surface-2))", opacity: 0.5 }}
                        contentStyle={{
                          backgroundColor: "rgb(var(--surface))",
                          borderColor: "rgb(var(--border))",
                          borderRadius: "0.5rem",
                          color: "rgb(var(--text-primary))",
                          fontSize: "12px",
                        }}
                        formatter={(value) => [`${Number(value ?? 0)}명`, "신규 가입"]}
                        labelFormatter={(label, payload) => {
                          const first = payload?.[0]?.payload as { date?: string } | undefined
                          return first?.date || String(label)
                        }}
                      />
                      <Bar dataKey="count" fill="rgb(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={24}>
                        <LabelList
                          dataKey="count"
                          position="top"
                          formatter={(value: unknown) => {
                            const num = Number(value)
                            return Number.isFinite(num) && num > 0 ? `${num}` : ""
                          }}
                          fill="rgb(var(--text-secondary))"
                          fontSize={11}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {stats.summary.new_users_30d === 0 && (
                  <p className="mt-2 text-center text-xs text-content-secondary">
                    최근 30일간 신규 가입자가 없습니다.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-label="게임별 인기 순위">
            <Card className="border-line bg-surface">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-primary" />
                  승인 게임별 인기 순위
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.games_ranking.length === 0 ? (
                  <p className="py-6 text-center text-sm text-content-secondary">승인된 게임이 없습니다.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {stats.games_ranking.map((game, index) => {
                      const barWidth =
                        maxGameSubscribers > 0
                          ? Math.round((game.subscriber_count / maxGameSubscribers) * 100)
                          : 0
                      return (
                        <li key={game.game_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-2 text-xs font-bold text-content-secondary">
                              {index + 1}
                            </span>
                            <div className="h-7 w-7 shrink-0 overflow-hidden rounded-md border border-line bg-surface-2">
                              <GameIcon
                                src={game.default_icon_url}
                                alt={`${game.game_name} 아이콘`}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <span className="truncate text-sm font-medium text-content">{game.game_name}</span>
                          </div>
                          <div className="flex shrink-0 flex-col gap-1 sm:w-64 sm:items-end">
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs sm:justify-end">
                              <span className="whitespace-nowrap font-semibold text-content">
                                구독 {game.subscriber_count}명 ({formatSharePercent(game.subscriber_count, totalUsers)})
                              </span>
                              <span className="whitespace-nowrap text-content-secondary">
                                캐릭터 등록 {game.character_user_count}명
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>

          <p className="text-xs leading-relaxed text-content-secondary">
            순수 일반 유저 기준 집계임 (제외 계정: 관리자 {stats.summary.excluded_admins}명 · 시뮬레이션 봇{" "}
            {stats.summary.excluded_bots}명 · 탈퇴 처리 {stats.summary.pending_deletions}명). 비로그인 게스트 열람 및 개인
            식별정보·과금 금액은 포함하지 않음.
          </p>
        </>
      )}
    </div>
  )
}
