"use client"

import { EmptyState } from "@/components/ui/empty-state"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { INCOMES_PER_PAGE } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import type { IncomeHistory } from "@/components/expense/use-income-history"

interface IncomeHistoryListProps {
  data: ExpensesData
  incomeHistory: IncomeHistory
}

export function IncomeHistoryList({ data, incomeHistory }: IncomeHistoryListProps) {
  const { loadFailures, incomes } = data
  const { incomePage, setIncomePage, setDeletingIncome, setIncomeDeleteError, totalIncomePages, paginatedIncomes } = incomeHistory

  return (
    <>
      {incomes.length === 0 ? (
        <EmptyState
          message={loadFailures.incomes ? "수익 내역을 불러오지 못했습니다." : "등록된 수익 내역이 없습니다."}
          hint={loadFailures.incomes ? "위의 '다시 시도' 버튼을 눌러 주세요." : "우측 상단 '+ 수익 추가' 버튼으로 새 수익을 등록해 보세요."}
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto">
            <table data-testid="income-table" className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-content-muted">
                <tr>
                  <th className="pb-3 font-medium">입금일</th>
                  <th className="pb-3 font-medium">항목명</th>
                  <th className="pb-3 font-medium">수익 유형</th>
                  <th className="pb-3 font-medium text-right">입금 금액</th>
                  <th className="pb-3 font-medium text-right">액션</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paginatedIncomes.map((income) => (
                  <tr key={income.id} data-testid="income-row">
                    <td className="py-3 text-content-secondary">{income.income_date}</td>
                    <td className="py-3 font-medium">{income.title}</td>
                    <td className="py-3">
                      <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-xs text-content-secondary">{income.category}</span>
                    </td>
                    <td className="py-3 text-right font-semibold text-success">{`+${income.amount.toLocaleString()} 원`}</td>
                    <td className="py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`${income.title} 삭제`}
                        onClick={() => {
                          setIncomeDeleteError(null)
                          setDeletingIncome(income)
                        }}
                        className="h-8 px-2 text-xs text-danger"
                      >
                        삭제
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden space-y-2">
            {paginatedIncomes.map((income) => (
              <div key={income.id} data-testid="income-card" className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{income.title}</p>
                  <p className="text-xs text-content-muted">{`${income.income_date} · ${income.category}`}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold text-success">{`+${income.amount.toLocaleString()} 원`}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`${income.title} 삭제`}
                    onClick={() => {
                      setIncomeDeleteError(null)
                      setDeletingIncome(income)
                    }}
                    className="h-8 px-2 text-xs text-danger"
                  >
                    삭제
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-content-secondary">
            <div data-testid="income-pagination-info">
              총 <span className="font-semibold text-content">{incomes.length.toLocaleString()}</span>건 중{" "}
              <span className="font-semibold text-content">
                {(incomePage - 1) * INCOMES_PER_PAGE + 1} - {Math.min(incomePage * INCOMES_PER_PAGE, incomes.length)}
              </span>
              건 표시 (페이지 <span className="font-semibold text-content">{incomePage}</span> / {totalIncomePages})
            </div>
            {totalIncomePages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIncomePage((p) => Math.max(1, p - 1))}
                  disabled={incomePage === 1}
                  aria-label="수익 이전 페이지"
                  className="h-8 px-2 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIncomePage((p) => Math.min(totalIncomePages, p + 1))}
                  disabled={incomePage === totalIncomePages}
                  aria-label="수익 다음 페이지"
                  className="h-8 px-2 text-xs"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}
