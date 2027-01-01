"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { Button } from "@/components/ui/button"
import { CustomSelect } from "@/components/ui/custom-select"
import { TabsContent } from "@/components/ui/tabs"
import { getKstToday } from "@/lib/dashboard-date"
import { GameIcon } from "@/components/ui/game-icon"
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react"
import { getPaginationRange } from "@/lib/pagination"
import { METHOD_LABELS } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import type { SubscriptionManagement } from "@/components/expense/use-subscription-management"

interface SubscriptionsTabProps {
  data: ExpensesData
  subscriptions: SubscriptionManagement
}

export function SubscriptionsTab({ data, subscriptions }: SubscriptionsTabProps) {
  const { expenses, templates, loadFailures, gameIcons } = data
  const {
    sortedTemplates,
    subscriptionFilter,
    setSubscriptionFilter,
    filteredTemplates,
    currentSubscriptionPage,
    setCurrentSubscriptionPage,
    totalSubscriptionPages,
    paginatedTemplates,
    activeTemplateSummary,
    handleOpenIntervalEdit,
    handleOpenEditTemplate,
    handleOpenDeleteTemplate,
    handleToggleTemplateActive,
  } = subscriptions

  return (
    <TabsContent value="subscriptions" className="space-y-4 mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-content">정기 구독</h2>
          <p className="text-xs text-content-secondary mt-0.5">
            매월 고정 결제, 누적 충전형, 게임 버전 패스를 관리합니다.
          </p>
        </div>
        {templates.length > 0 && (
          <div className="flex items-center gap-2 self-start sm:self-center">
            <label htmlFor="subscription-filter" className="text-xs text-content-secondary whitespace-nowrap">
              카테고리:
            </label>
            <CustomSelect
              id="subscription-filter"
              size="sm"
              value={subscriptionFilter}
              onValueChange={(v) => setSubscriptionFilter(v as "ALL" | "GAME" | "OTHER")}
              aria-label="정기 구독 카테고리 필터"
              options={[
                { value: "ALL", label: `전체 (${sortedTemplates.length})` },
                { value: "GAME", label: `게임 (${sortedTemplates.filter((t) => t.category === "게임" || Boolean(t.game_id)).length})` },
                { value: "OTHER", label: `기타 (${sortedTemplates.filter((t) => t.category !== "게임" && !t.game_id).length})` },
              ]}
            />
          </div>
        )}
      </div>

      {activeTemplateSummary.count > 0 && (
        <Card>
          <CardContent className="p-4 space-y-1.5" data-testid="active-subscription-total">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-content-secondary">활성 구독 총액 ({activeTemplateSummary.count}건)</span>
              <span className="text-base font-bold text-info">{activeTemplateSummary.total.toLocaleString()} 원</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-secondary">
              {activeTemplateSummary.byCycle.map((c) => (
                <span key={c.label}>{`${c.label} ${c.amount.toLocaleString()} 원 (${c.count}건)`}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {filteredTemplates.length === 0 ? (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              message={loadFailures.subscriptions ? "정기 구독을 불러오지 못했습니다." : templates.length === 0 ? "등록된 정기 구독이 없습니다." : "선택한 카테고리의 정기 구독이 없습니다."}
              hint={loadFailures.subscriptions ? "위의 '다시 시도' 버튼을 눌러 주세요." : templates.length === 0 ? "우측 상단 '+ 구독 추가' 버튼을 눌러 정기 결제 항목을 등록하세요." : "카테고리 필터를 '전체'로 변경해 보세요."}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedTemplates.map((tpl) => (
              <Card
                key={tpl.id}
                className={`flex flex-col justify-between transition-all border ${
                  tpl.is_active ? "border-line bg-surface" : "border-line/50 bg-surface/50 opacity-60"
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary">
                        {tpl.category}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-surface-2 text-content-secondary border border-line">
                        {tpl.cycle_type === "INTERVAL_30"
                          ? `누적 충전형 (${tpl.interval_days || 30}일)`
                          : tpl.cycle_type === "VERSION_PASS"
                          ? "버전 패스형"
                          : `매월 ${tpl.billing_day}일`}
                      </span>
                      {tpl.cycle_type === "INTERVAL_30" && (() => {
                        const plannedExp = expenses.find((e) => e.template_id === tpl.id && e.status === "PLANNED")
                        if (!plannedExp) return null
                        const today = getKstToday()
                        const todayMs = new Date(today + "T00:00:00+09:00").getTime()
                        const targetMs = new Date(plannedExp.target_date + "T00:00:00+09:00").getTime()
                        const diffDays = Math.max(0, Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24)))
                        return (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-info/10 text-info font-medium border border-info/30">
                            {diffDays}일
                          </span>
                        )
                      })()}
                    </div>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded shrink-0 ${
                        tpl.is_active
                          ? "bg-success/15 text-success"
                          : "bg-content-muted/20 text-content-muted"
                      }`}
                    >
                      {tpl.is_active ? "이용 중" : "중지됨"}
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold text-content mt-2 flex items-center gap-2">
                    {(() => {
                      const iconUrl =
                        (tpl.game_id ? gameIcons[tpl.game_id] : undefined) ||
                        tpl.games?.default_icon_url
                      if (!iconUrl) return null
                      return (
                        <div className="h-5 w-5 rounded overflow-hidden shrink-0">
                          <GameIcon
                            src={iconUrl}
                            alt=""
                          />
                        </div>
                      )
                    })()}
                    <span className="truncate">{tpl.title}</span>
                  </CardTitle>
                  {tpl.games?.name && (
                    <p className="text-xs text-content-secondary">{tpl.games.name}</p>
                  )}
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-baseline justify-between pt-2 border-t border-line text-sm">
                    <div>
                      <p className="text-xs text-content-muted">기본 금액</p>
                      <p className="font-bold text-info text-base">
                        {(tpl.default_price ?? 0).toLocaleString()} 원
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-content-muted">결제수단</p>
                      <p className="text-xs text-content font-medium">
                        {METHOD_LABELS[tpl.payment_method] || tpl.payment_method}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        data-track="btn:subscription.edit"
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenEditTemplate(tpl)}
                        className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                      >
                        수정
                      </Button>
                      {tpl.cycle_type === "INTERVAL_30" && (
                        <Button
                          data-track="btn:subscription.interval_edit"
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenIntervalEdit(tpl)}
                          className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                        >
                          남은 날짜 수정
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleTemplateActive(tpl)}
                        className={`h-7 px-2.5 text-xs border-line-control ${
                          tpl.is_active
                            ? "text-content-secondary hover:text-danger hover:border-danger/50"
                            : "text-primary hover:bg-primary/10"
                        }`}
                      >
                        {tpl.is_active ? "구독 중지" : "구독 재개"}
                      </Button>
                      <Button
                        data-track="btn:subscription.delete"
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenDeleteTemplate(tpl)}
                        aria-label={`${tpl.title} 구독 삭제`}
                        title="구독 삭제"
                        className="h-7 w-7 p-0 text-content-secondary hover:text-danger hover:bg-danger/10 hover:border-danger/50 border-line-control"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalSubscriptionPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
              <p className="text-xs text-content-secondary">
                전체 {filteredTemplates.length}개 구독 중{" "}
                <span className="font-semibold text-content">
                  {currentSubscriptionPage} / {totalSubscriptionPages}
                </span>{" "}
                페이지
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentSubscriptionPage((p) => Math.max(1, p - 1))}
                  disabled={currentSubscriptionPage === 1}
                  aria-label="이전 페이지"
                  className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="ml-1">이전</span>
                </Button>

                <div className="flex items-center gap-1">
                  {getPaginationRange(currentSubscriptionPage, totalSubscriptionPages).map((p, idx) =>
                    p === "..." ? (
                      <span key={`sub-ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                        ...
                      </span>
                    ) : (
                      <Button
                        key={`sub-page-${p}`}
                        size="sm"
                        variant={p === currentSubscriptionPage ? "default" : "outline"}
                        onClick={() => setCurrentSubscriptionPage(p as number)}
                        aria-label={`${p} 페이지로 이동`}
                        aria-current={p === currentSubscriptionPage ? "page" : undefined}
                        className={`h-8 w-8 p-0 text-xs ${
                          p === currentSubscriptionPage
                            ? "bg-primary text-primary-foreground font-semibold hover:bg-primary-hover"
                            : "bg-surface border-line-control text-content hover:bg-surface-2"
                        }`}
                      >
                        {p}
                      </Button>
                    ),
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentSubscriptionPage((p) => Math.min(totalSubscriptionPages, p + 1))}
                  disabled={currentSubscriptionPage === totalSubscriptionPages}
                  aria-label="다음 페이지"
                  className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <span className="mr-1">다음</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </TabsContent>
  )
}
