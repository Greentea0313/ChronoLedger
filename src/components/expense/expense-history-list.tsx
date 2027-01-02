"use client"

import { EmptyState } from "@/components/ui/empty-state"
import { Button } from "@/components/ui/button"
import { GameIcon } from "@/components/ui/game-icon"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { getPaginationRange } from "@/lib/pagination"
import { EXPENSES_PER_PAGE, METHOD_LABELS, STATUS_LABELS } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"
import type { ExpenseHistory } from "@/components/expense/use-expense-history"
import type { ExpenseActions } from "@/components/expense/use-expense-actions"

interface ExpenseHistoryListProps {
  data: ExpensesData
  expenseHistory: ExpenseHistory
  actions: ExpenseActions
  /** R182: 검색 결과 목록이면 빈 목록 안내를 검색용으로 바꿈. */
  isSearchResult?: boolean
}

export function ExpenseHistoryList({ data, expenseHistory, actions, isSearchResult = false }: ExpenseHistoryListProps) {
  const { loadFailures, autoConfirmedMap, gameIcons } = data
  const {
    currentPage,
    setCurrentPage,
    getPickupTitle,
    getExpenseEffectiveDate,
    showPastExpenses,
    displayedExpenses,
    totalExpensePages,
    paginatedExpenses,
  } = expenseHistory
  const {
    restoreError,
    handleConfirmPlanned,
    handleEditPlanned,
    handleCancelPlanned,
    handleRestoreCancelled,
    handleOpenRefund,
  } = actions

  return (
    <>
      {restoreError && (
        <p role="alert" className="mb-3 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {restoreError}
        </p>
      )}
      {displayedExpenses.length === 0 ? (
        <EmptyState
          message={loadFailures.expenses ? "지출 내역을 불러오지 못했습니다." : isSearchResult ? "조건에 맞는 지출이 없습니다." : showPastExpenses ? "과거 지출 내역이 없습니다." : "최근 지출 내역이 없습니다."}
          hint={loadFailures.expenses ? "위의 '다시 시도' 버튼을 눌러 주세요." : isSearchResult ? "검색어나 필터를 바꾸거나 '초기화'를 눌러 보세요." : showPastExpenses ? "'최근 내역 보기'를 눌러 돌아갈 수 있습니다." : "우측 상단 '+ 지출 추가' 버튼으로 새 지출을 등록해 보세요."}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-content-muted">
                <tr>
                  <th className="pb-3 font-medium">날짜</th>
                  <th className="pb-3 font-medium">항목명</th>
                  <th className="pb-3 font-medium">카테고리</th>
                  <th className="pb-3 font-medium">결제수단</th>
                  <th className="pb-3 font-medium text-right">결제금액</th>
                  <th className="pb-3 font-medium text-center">상태</th>
                  <th className="pb-3 font-medium text-right">액션</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paginatedExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 text-content-secondary whitespace-nowrap">
                      {getExpenseEffectiveDate(expense)}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {(() => {
                          const iconUrl =
                            (expense.game_id ? gameIcons[expense.game_id] : undefined) ||
                            expense.games?.default_icon_url
                          if (!iconUrl) return null
                          return (
                            <div className="h-6 w-6 rounded overflow-hidden shrink-0">
                              <GameIcon
                                src={iconUrl}
                                alt=""
                                priority
                              />
                            </div>
                          )
                        })()}
                        <span className="font-medium text-content">{expense.title}</span>
                        {getPickupTitle(expense) && (
                          <span
                            data-testid="expense-pickup-badge"
                            className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                          >
                            {getPickupTitle(expense)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-content-secondary">{expense.category}</td>
                    <td className="py-3 text-content-secondary whitespace-nowrap">
                      {METHOD_LABELS[expense.payment_method] || expense.payment_method}
                    </td>
                    <td className="py-3 text-right font-semibold text-info whitespace-nowrap">
                      {expense.final_amount.toLocaleString()} 원
                    </td>
                    <td className="py-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1 flex-wrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                            expense.status === "CONFIRMED"
                              ? "bg-success/15 text-success"
                              : expense.status === "PLANNED"
                              ? "bg-warning/15 text-warning"
                              : "bg-danger/15 text-danger"
                          }`}
                        >
                          {STATUS_LABELS[expense.status] || expense.status}
                        </span>
                        {expense.status === "CONFIRMED" && autoConfirmedMap[expense.id] && (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-medium bg-primary/15 text-primary">
                            자동 확정
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {expense.status === "PLANNED" && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            data-track="btn:expense.confirm_payment"
                            size="sm"
                            onClick={() => handleConfirmPlanned(expense)}
                            className="h-7 px-2.5 text-xs bg-primary hover:bg-primary-hover text-primary-foreground"
                          >
                            확정
                          </Button>
                          <Button
                            data-track="btn:expense.edit"
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditPlanned(expense)}
                            className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                          >
                            수정
                          </Button>
                          <Button
                            data-track="btn:expense.refund"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleCancelPlanned(expense.id)}
                            className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                          >
                            취소
                          </Button>
                        </div>
                      )}
                      {expense.status === "CONFIRMED" && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            data-track="btn:expense.edit"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenRefund(expense)}
                            className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                          >
                            상세 / 수정
                          </Button>
                          <Button
                            data-track="btn:expense.refund"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenRefund(expense)}
                            className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                          >
                            환불
                          </Button>
                        </div>
                      )}
                      {expense.status === "CANCELLED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleRestoreCancelled(expense.id)}
                          className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                        >
                          되돌리기
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {paginatedExpenses.map((expense) => (
              <div
                key={expense.id}
                className="relative overflow-hidden p-3.5 rounded-lg border border-line bg-surface-2 text-sm space-y-2.5"
              >
                {(() => {
                  const iconUrl =
                    (expense.game_id ? gameIcons[expense.game_id] : undefined) ||
                    expense.games?.default_icon_url
                  if (!iconUrl) return null
                  return (
                    <div
                      className="absolute right-0 top-0 bottom-0 w-28 bg-no-repeat bg-right bg-cover z-0 pointer-events-none"
                      style={{
                        backgroundImage: `url(${iconUrl})`,
                        maskImage: "linear-gradient(to right, transparent, black)",
                        WebkitMaskImage: "linear-gradient(to right, transparent, black)",
                        opacity: 0.2,
                      }}
                    />
                  )
                })()}
                <div className="flex justify-between items-start relative z-10">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-content">{expense.title}</p>
                      {getPickupTitle(expense) && (
                        <span
                          data-testid="expense-pickup-badge"
                          className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                        >
                          {getPickupTitle(expense)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-content-secondary mt-0.5">
                      {getExpenseEffectiveDate(expense)} · {expense.category} ·{" "}
                      {METHOD_LABELS[expense.payment_method] || expense.payment_method}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                        expense.status === "CONFIRMED"
                          ? "bg-success/15 text-success"
                          : expense.status === "PLANNED"
                          ? "bg-warning/15 text-warning"
                          : "bg-danger/15 text-danger"
                      }`}
                    >
                      {STATUS_LABELS[expense.status] || expense.status}
                    </span>
                    {expense.status === "CONFIRMED" && autoConfirmedMap[expense.id] && (
                      <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-medium bg-primary/15 text-primary">
                        자동 확정
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-line/60 relative z-10">
                  <p className="font-bold text-info text-base">
                    {expense.final_amount.toLocaleString()} 원
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {expense.status === "PLANNED" && (
                      <>
                        <Button
                          data-track="btn:expense.confirm_payment"
                          size="sm"
                          onClick={() => handleConfirmPlanned(expense)}
                          className="h-7 px-2.5 text-xs bg-primary hover:bg-primary-hover text-primary-foreground"
                        >
                          확정
                        </Button>
                        <Button
                          data-track="btn:expense.edit"
                          size="sm"
                          variant="outline"
                          onClick={() => handleEditPlanned(expense)}
                          className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                        >
                          수정
                        </Button>
                        <Button
                          data-track="btn:expense.refund"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCancelPlanned(expense.id)}
                          className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                        >
                          취소
                        </Button>
                      </>
                    )}
                    {expense.status === "CONFIRMED" && (
                      <>
                        <Button
                          data-track="btn:expense.edit"
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenRefund(expense)}
                          className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                        >
                          상세 / 수정
                        </Button>
                        <Button
                          data-track="btn:expense.refund"
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenRefund(expense)}
                          className="h-7 px-2.5 text-xs text-danger hover:text-danger hover:bg-danger/10 border-line-control"
                        >
                          환불
                        </Button>
                      </>
                    )}
                    {expense.status === "CANCELLED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRestoreCancelled(expense.id)}
                        className="h-7 px-2.5 text-xs text-content-secondary hover:text-content hover:bg-surface-2 border-line-control"
                      >
                        되돌리기
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 페이지네이션 바 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line text-xs text-content-secondary">
            <div data-testid="pagination-info">
              총 <span className="font-semibold text-content">{displayedExpenses.length.toLocaleString()}</span>건 중{" "}
              <span className="font-semibold text-content">
                {(currentPage - 1) * EXPENSES_PER_PAGE + 1} - {Math.min(currentPage * EXPENSES_PER_PAGE, displayedExpenses.length)}
              </span>
              건 표시 (페이지 <span className="font-semibold text-content">{currentPage}</span> / {totalExpensePages})
            </div>

            {totalExpensePages > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  aria-label="이전 페이지"
                  className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline ml-1">이전</span>
                </Button>

                <div className="flex items-center gap-1">
                  {getPaginationRange(currentPage, totalExpensePages).map((p, idx) =>
                    p === "..." ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                        ...
                      </span>
                    ) : (
                      <Button
                        key={`page-${p}`}
                        size="sm"
                        variant={p === currentPage ? "default" : "outline"}
                        onClick={() => setCurrentPage(p as number)}
                        aria-label={`${p} 페이지로 이동`}
                        aria-current={p === currentPage ? "page" : undefined}
                        className={`h-8 w-8 p-0 text-xs ${
                          p === currentPage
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
                  onClick={() => setCurrentPage((p) => Math.min(totalExpensePages, p + 1))}
                  disabled={currentPage === totalExpensePages}
                  aria-label="다음 페이지"
                  className="h-8 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <span className="hidden sm:inline mr-1">다음</span>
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
