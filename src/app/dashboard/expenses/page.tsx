"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useAuth } from "@/lib/auth-context"
import { trackTab } from "@/lib/usage-tracker"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { LoadErrorBanner } from "@/components/ui/load-error-banner"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { ExpenseModal } from "@/components/expense/expense-modal"
import { ExpenseDetailModal } from "@/components/expense/expense-detail-modal"
import { SubscriptionModal } from "@/components/subscription/subscription-modal"
import { ExpensesPageSkeleton } from "@/components/ui/page-skeletons"
import { IncomeModal } from "@/components/finance/income-modal"
import { ExpenseImportModal } from "@/components/expense/expense-import-modal"
import { TwoMonthBudgetCard } from "@/components/finance/two-month-budget-card"
import { MonthlyTrendChart } from "@/components/finance/monthly-trend-chart"
import { LOAD_SECTION_LABELS } from "@/components/expense/expenses-page-shared"
import { useExpensesData } from "@/components/expense/use-expenses-data"
import { useSubscriptionManagement } from "@/components/expense/use-subscription-management"
import { useExpenseStats } from "@/components/expense/use-expense-stats"
import { useExpenseHistory } from "@/components/expense/use-expense-history"
import { useIncomeHistory } from "@/components/expense/use-income-history"
import { useExpenseActions } from "@/components/expense/use-expense-actions"
import { CategorySpendCard } from "@/components/expense/category-spend-card"
import { CumulativeSpendCard } from "@/components/expense/cumulative-spend-card"
import { GameSpendCard } from "@/components/expense/game-spend-card"
import { PickupSpendCard } from "@/components/expense/pickup-spend-card"
import { ExpenseHistoryCard } from "@/components/expense/expense-history-card"
import { SubscriptionsTab } from "@/components/expense/subscriptions-tab"
import { IncomeDeleteDialog } from "@/components/expense/income-delete-dialog"
import { SubscriptionDialogs } from "@/components/expense/subscription-dialogs"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

// R181 beta: the forecast chunk is only fetched once the gate is open and the tab is selected (R149 D9).
const PickupForecastTab = dynamic(
  () => import("@/components/expense/pickup-forecast-tab").then((mod) => mod.PickupForecastTab),
  { ssr: false, loading: () => <p className="text-sm text-content-secondary">불러오는 중...</p> },
)

// R183 beta: same split, fetched on the first opening.
const AnnualReportDialog = dynamic(
  () => import("@/components/expense/annual-report-dialog").then((mod) => mod.AnnualReportDialog),
  { ssr: false },
)

type ExpensesTab = "expenses" | "subscriptions" | "forecast"

export default function ExpensesPage() {
  const { user } = useAuth()
  const data = useExpensesData()
  const subscriptions = useSubscriptionManagement(data)
  const stats = useExpenseStats(data)
  const expenseHistory = useExpenseHistory(data)
  const incomeHistory = useIncomeHistory(data)
  const actions = useExpenseActions(data, expenseHistory)
  const {
    expenses,
    isLoading,
    hasLoadedInitialRef,
    isRetrying,
    loadExpenses,
    loadIncomes,
    loadSubscriptions,
    failedSections,
    handleRetryLoad,
    twoMonthComparison,
  } = data
  const {
    isSubscriptionModalOpen,
    setIsSubscriptionModalOpen,
    editingTemplate,
    setEditingTemplate,
    handleAddSubscription,
  } = subscriptions
  const { monthlyData } = stats
  const {
    isExpenseModalOpen,
    setIsExpenseModalOpen,
    payingExpense,
    setPayingExpense,
    editingPlannedExpense,
    setEditingPlannedExpense,
    detailExpense,
    setDetailExpense,
    handleAddExpense,
    handleModalCompleted,
    handleRefundCompleted,
  } = actions

  const [activeTab, setActiveTab] = useState<ExpensesTab>("expenses")
  // R146: 탭이 실제로 바뀔 때(최초 표시 포함)만 조회 1회 기록함.
  // R181: 지출 전망 탭은 서버 허용 목록(SQL)에 없어 기록하지 않음.
  useEffect(() => {
    if (activeTab === "forecast") return
    trackTab(`tab:expenses.${activeTab}`)
  }, [activeTab])
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [isAnnualReportOpen, setIsAnnualReportOpen] = useState(false)

  if (!user) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-2xl font-bold text-primary">소비</h1>
        <EmptyState
          message="소비 기록은 로그인 후 이용할 수 있습니다."
          hint="로그인하면 지출, 정기 구독, 예산 및 통계를 관리할 수 있습니다."
        />
        <div className="flex justify-center">
          <Button onClick={() => { window.location.href = "/auth" }}>로그인하러 가기</Button>
        </div>
      </div>
    )
  }
  if (isLoading && !hasLoadedInitialRef.current) return <ExpensesPageSkeleton />
  return (
    <div className="w-full overflow-x-hidden space-y-4 animate-fade-in">
      {/* 헤더 */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-bold text-primary">소비</h1>
          <p className="mt-1 text-sm text-content-secondary">카테고리별 지출 통계 및 전체 내역</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-tour="expenses-actions">
          {activeTab !== "subscriptions" ? (
            <>
              <Button
                data-track="btn:expense.import"
                variant="outline"
                onClick={() => setIsImportModalOpen(true)}
                className="h-10 font-medium"
              >
                CSV 가져오기
              </Button>
              <Button
                data-track="btn:income.add"
                onClick={() => setIsIncomeModalOpen(true)}
                className="h-10 bg-success hover:bg-success/90 text-primary-foreground font-medium"
              >
                + 수익 추가
              </Button>
              <Button
                data-track="btn:expense.add"
                onClick={handleAddExpense}
                className="h-10 bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
              >
                + 지출 추가
              </Button>
            </>
          ) : (
            <Button
              data-track="btn:subscription.add"
              onClick={handleAddSubscription}
              className="h-10 bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
            >
              + 구독 추가
            </Button>
          )}
        </div>
      </header>

      {failedSections.length > 0 && (
        <LoadErrorBanner
          message={`${failedSections.map((key) => LOAD_SECTION_LABELS[key]).join(" · ")} 정보를 불러오지 못했습니다. 화면의 목록과 금액이 실제와 다를 수 있습니다.`}
          isRetrying={isRetrying}
          onRetry={() => void handleRetryLoad()}
        />
      )}

      {/* 뷰 전환 서브 탭 */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as ExpensesTab)}
        className="w-full"
      >
        <TabsList className="bg-surface-2 border border-line" data-tour="expenses-tabs">
          <TabsTrigger value="expenses" onClick={() => setActiveTab("expenses")}>
            지출 내역 및 통계
          </TabsTrigger>
          <TabsTrigger value="subscriptions" onClick={() => setActiveTab("subscriptions")}>
            정기 구독
          </TabsTrigger>
          <BetaFeatureGate feature="pickup-forecast">
            <TabsTrigger value="forecast" onClick={() => setActiveTab("forecast")}>
              지출 전망
            </TabsTrigger>
          </BetaFeatureGate>
        </TabsList>

        {/* 탭 1: 지출 내역 및 통계 */}
        <TabsContent value="expenses" className="space-y-4 mt-4">
          <div data-tour="expenses-budget">
            <TwoMonthBudgetCard comparison={twoMonthComparison} />
          </div>
          {/* 연간 결산 (R183 베타) */}
          <BetaFeatureGate feature="annual-report">
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setIsAnnualReportOpen(true)} className="h-10 font-medium">
                연간 결산
              </Button>
            </div>
            {isAnnualReportOpen && <AnnualReportDialog data={data} onClose={() => setIsAnnualReportOpen(false)} />}
          </BetaFeatureGate>
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 카테고리별 지출 비중 (원그래프) */}
            <CategorySpendCard stats={stats} actions={actions} />

            {/* 월별 소비 추이 (선 그래프) */}
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>월별 소비 추이</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 min-h-[300px]">
                {monthlyData.length === 0 ? (
                  <EmptyState message="확정된 소비 추이 데이터가 없습니다." hint="결제 완료된 지출만 추이에 반영됩니다." />
                ) : (
                  <MonthlyTrendChart data={monthlyData} />
                )}
              </CardContent>
            </Card>

            {/* 일별 누적 확정 지출 (R118-C) */}
            <CumulativeSpendCard stats={stats} />
          </div>

          {/* 게임별 과금 분석 (Phase 12.21) */}
          <GameSpendCard stats={stats} />

          {/* 픽업별 과금 분석 (R136 K10): 게임별 과금 분석은 그대로 두고, 게임·기간별 픽업 배너 소비를 일반 과금과 분리해 보여 줌 */}
          <PickupSpendCard stats={stats} />

          {/* 전체 지출 내역 목록 영역 */}
          <ExpenseHistoryCard data={data} expenseHistory={expenseHistory} incomeHistory={incomeHistory} actions={actions} />
        </TabsContent>

        {/* 탭 2: 정기 구독 탭 */}
        <SubscriptionsTab data={data} subscriptions={subscriptions} />

        {/* 탭 3: 지출 전망 (R181 베타) */}
        <TabsContent value="forecast" className="mt-4">
          <BetaFeatureGate
            feature="pickup-forecast"
            fallback={<EmptyState message="지출 전망을 표시하지 못했습니다." hint="다른 탭은 그대로 이용할 수 있습니다." />}
          >
            <PickupForecastTab data={data} />
          </BetaFeatureGate>
        </TabsContent>
      </Tabs>

      {/* 새 지출 등록 및 결제 확정 / 수정 모달 */}
      <ExpenseModal
        open={isExpenseModalOpen}
        onOpenChange={(open) => {
          setIsExpenseModalOpen(open)
          if (!open) {
            setPayingExpense(null)
            setEditingPlannedExpense(null)
          }
        }}
        onCompleted={handleModalCompleted}
        plannedExpense={payingExpense}
        editingExpense={editingPlannedExpense}
      />

      {/* R115: CSV 결제 내역 가져오기 */}
      <ExpenseImportModal
        open={isImportModalOpen}
        onOpenChange={setIsImportModalOpen}
        existingExpenses={expenses}
        onChanged={() => void loadExpenses()}
      />

      {/* 수익(자산 증액) 추가 모달 */}
      <IncomeModal
        open={isIncomeModalOpen}
        onOpenChange={setIsIncomeModalOpen}
        onCompleted={() => {
          void loadExpenses()
          void loadIncomes()
        }}
      />

      {/* R93: 수익 내역 삭제 확인 */}
      <IncomeDeleteDialog incomeHistory={incomeHistory} />

      {/* 결제 상세/수정/취소 모달 */}
      <ExpenseDetailModal
        expense={detailExpense}
        onOpenChange={(open) => {
          if (!open) setDetailExpense(null)
        }}
        onRefunded={handleRefundCompleted}
        onUpdated={() => {
          void loadExpenses()
        }}
      />

      {/* 정기 구독 추가/수정 모달 */}
      <SubscriptionModal
        open={isSubscriptionModalOpen}
        onOpenChange={(open) => {
          setIsSubscriptionModalOpen(open)
          if (!open) setEditingTemplate(null)
        }}
        editingTemplate={editingTemplate}
        onCreated={() => {
          void loadSubscriptions()
          void loadExpenses()
        }}
      />

      {/* 누적 충전형 남은 날짜 수정 다이얼로그 */}
      <SubscriptionDialogs subscriptions={subscriptions} />
    </div>
  )
}
