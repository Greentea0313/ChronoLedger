"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { History } from "lucide-react"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import type { ExpenseHistory } from "@/components/expense/use-expense-history"
import type { IncomeHistory } from "@/components/expense/use-income-history"
import type { ExpenseActions } from "@/components/expense/use-expense-actions"
import { IncomeHistoryList } from "@/components/expense/income-history-list"
import { ExpenseHistoryList } from "@/components/expense/expense-history-list"

interface ExpenseHistoryCardProps {
  data: ExpensesData
  expenseHistory: ExpenseHistory
  incomeHistory: IncomeHistory
  actions: ExpenseActions
}

export function ExpenseHistoryCard({ data, expenseHistory, incomeHistory, actions }: ExpenseHistoryCardProps) {
  const { incomes } = data
  const {
    historyView,
    setHistoryView,
    activeExpenses,
    pastExpenses,
    showPastExpenses,
    setShowPastExpenses,
    hideCancelledExpenses,
    setHideCancelledExpenses,
  } = expenseHistory
  const { totalIncomeAmount } = incomeHistory

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
        <div role="group" aria-label="내역 구분" className="flex basis-full gap-1.5">
          {([["expenses", "지출 내역"], ["incomes", "수익 내역"]] as const).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={historyView === value ? "default" : "outline"}
              aria-pressed={historyView === value}
              onClick={() => setHistoryView(value)}
              className="h-8 px-3 text-xs"
            >
              {label}
            </Button>
          ))}
        </div>
        {historyView === "incomes" && (
          <div>
            <CardTitle>수익 내역</CardTitle>
            <p data-testid="income-summary" className="text-xs text-content-secondary mt-1">
              {`등록된 수익 ${incomes.length.toLocaleString()}건 · 총 수익 +${totalIncomeAmount.toLocaleString()} 원`}
            </p>
          </div>
        )}
        {historyView === "expenses" && (<>
        <div>
          <CardTitle>{showPastExpenses ? "과거 지출 기록" : "전체 지출 내역"}</CardTitle>
          <p className="text-xs text-content-secondary mt-1">
            {showPastExpenses
              ? `종료일 기준 7일이 경과한 지난 지출 내역입니다. (총 ${pastExpenses.length}건)`
              : `진행 중이거나 최근 7일 이내 및 예정 지출 내역입니다. (총 ${activeExpenses.length}건)`}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <label className="flex items-center gap-1.5 text-xs text-content-secondary cursor-pointer select-none">
            <Checkbox
              checked={hideCancelledExpenses}
              onChange={(e) => setHideCancelledExpenses(e.target.checked)}
            />
            <span>취소 내역 숨기기</span>
          </label>
          <Button
            data-track="btn:expense.show_past"
            variant="outline"
            size="sm"
            onClick={() => setShowPastExpenses((prev) => !prev)}
            className="text-xs h-8 px-2.5 flex items-center gap-1.5 shrink-0"
          >
            <History className="h-3.5 w-3.5" />
            {showPastExpenses ? "최근 내역 보기" : `과거 기록 (${pastExpenses.length})`}
          </Button>
        </div>
        </>)}
      </CardHeader>
      {historyView === "incomes" ? (
      <CardContent className="pt-4">
        <IncomeHistoryList data={data} incomeHistory={incomeHistory} />
      </CardContent>
      ) : (
      <CardContent className="pt-4">
        <ExpenseHistoryList data={data} expenseHistory={expenseHistory} actions={actions} />
      </CardContent>
      )}
    </Card>
  )
}
