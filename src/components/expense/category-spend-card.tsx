"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { Button } from "@/components/ui/button"
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import { TOOLTIP_WRAPPER_STYLE } from "@/components/expense/expenses-page-shared"
import { renderMonthSelect } from "@/components/expense/month-select"
import type { ExpenseStats } from "@/components/expense/use-expense-stats"
import type { ExpenseActions } from "@/components/expense/use-expense-actions"

interface CategorySpendCardProps {
  stats: ExpenseStats
  actions: ExpenseActions
}

export function CategorySpendCard({ stats, actions }: CategorySpendCardProps) {
  const {
    activeCategoryIndex,
    setActiveCategoryIndex,
    selectedCategory,
    setSelectedCategory,
    categoryMonth,
    setCategoryMonth,
    categoryMonthOptions,
    categoryData,
    selectedCategoryExpenses,
    toggleSelectedCategory,
  } = stats
  const { handleOpenRefund } = actions

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>카테고리별 지출 비중</CardTitle>
        {renderMonthSelect("category-month-select", "카테고리별 지출 비중 기간 선택", categoryMonth, setCategoryMonth, categoryMonthOptions)}
      </CardHeader>
      <CardContent className="flex-1 flex flex-col justify-between min-h-[300px]">
        {categoryData.length === 0 ? (
          <EmptyState message="확정된 지출 내역이 없습니다." hint="결제 완료된 지출만 통계에 집계됩니다. 다른 기간을 선택해 보세요." />
        ) : (
          <>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart accessibilityLayer={false}>
                  <Pie
                    data={categoryData}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    onMouseLeave={() => setActiveCategoryIndex(null)}
                  >
                    {categoryData.map((entry, index) => {
                      const isHovered = activeCategoryIndex === index
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.color}
                          stroke={isHovered ? "#FFFFFF" : "rgb(var(--surface))"}
                          strokeWidth={isHovered ? 3 : 2}
                          cursor="pointer"
                          onMouseEnter={() => setActiveCategoryIndex(index)}
                          onClick={() => toggleSelectedCategory(entry.category)}
                          style={{
                            transition: "all 0.15s ease",
                            outline: "none",
                          }}
                        />
                      )
                    })}
                  </Pie>
                  <Tooltip
                    wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                    contentStyle={{
                      backgroundColor: "rgb(var(--surface))",
                      borderColor: "rgb(var(--border))",
                      borderRadius: "8px",
                      color: "rgb(var(--text-primary))",
                    }}
                    itemStyle={{ color: "rgb(var(--text-primary))" }}
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    formatter={(value: any, _name: any, props: any) => {
                      const percent = props.payload.percent ?? 0
                      return [`${Number(value).toLocaleString()} 원 (${percent}%)`, props.payload.category]
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 pt-3 border-t border-line">
              {categoryData.map((item, index) => {
                const isHovered = activeCategoryIndex === index
                return (
                  <button
                    data-track="btn:expense.category_filter"
                    type="button"
                    key={item.category}
                    aria-expanded={selectedCategory === item.category}
                    className={`flex items-center gap-2 text-xs p-1.5 rounded-md transition-all cursor-pointer text-left ${
                      isHovered || selectedCategory === item.category
                        ? "bg-surface-2 ring-1 ring-primary/50 shadow-sm"
                        : "hover:bg-surface-2/60"
                    }`}
                    onMouseEnter={() => setActiveCategoryIndex(index)}
                    onMouseLeave={() => setActiveCategoryIndex(null)}
                    onClick={() => toggleSelectedCategory(item.category)}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 transition-all"
                      style={{
                        backgroundColor: item.color,
                        boxShadow: isHovered ? `0 0 8px ${item.color}` : "none",
                        transform: isHovered ? "scale(1.2)" : "scale(1)",
                      }}
                    />
                    <span className={`truncate transition-colors ${isHovered ? "text-content font-medium" : "text-content-secondary"}`}>
                      {item.category}
                    </span>
                    <span className={`font-semibold ml-auto transition-colors ${isHovered ? "text-primary" : "text-content"}`}>
                      {item.percent}%
                    </span>
                  </button>
                )
              })}
            </div>
            {selectedCategory && selectedCategoryExpenses && (
              <div
                className="mt-3 rounded-md border border-line bg-surface-2/40"
                data-testid="category-expense-accordion"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-line">
                  <div className="min-w-0 text-sm font-semibold text-content truncate">
                    {selectedCategory}
                    <span className="ml-2 text-xs font-normal text-content-secondary">
                      {selectedCategoryExpenses.items.length}건 · {selectedCategoryExpenses.total.toLocaleString()} 원
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="카테고리 내역 닫기"
                    onClick={() => setSelectedCategory(null)}
                  >
                    닫기
                  </Button>
                </div>
                <ul className="max-h-60 overflow-y-auto divide-y divide-line">
                  {selectedCategoryExpenses.items.map((exp) => (
                    <li key={exp.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-surface-2"
                        onClick={() => handleOpenRefund(exp)}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-content">{exp.title}</span>
                          <span className="block text-content-secondary">{exp.target_date}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-content">
                          {exp.final_amount.toLocaleString()} 원
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
