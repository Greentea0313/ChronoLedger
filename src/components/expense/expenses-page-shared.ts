import type { SubscriptionCycleType } from "@/lib/subscription-sync"

export const EXPENSES_PER_PAGE = 10

/** PostgREST 기본 최대 행 수. 지출은 이 단위로 끝까지 나눠 읽는다(R114-REV-001). */
export const EXPENSE_FETCH_PAGE_SIZE = 1000
export const INCOMES_PER_PAGE = 10

export interface IncomeRow {
  id: string
  category: string
  title: string
  amount: number
  income_date: string
  memo: string | null
  created_at: string
}

/** `incomes` not migrated yet (R93): behave as an empty income history instead of failing the page. */
export function isMissingIncomesTable(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42P01" || code === "PGRST205"
}
export const SUBSCRIPTIONS_PER_PAGE = 12

export const LOAD_SECTION_LABELS = {
  expenses: "지출 내역",
  subscriptions: "정기 구독",
  incomes: "수익 내역",
  budgets: "예산",
} as const
export type LoadSection = keyof typeof LOAD_SECTION_LABELS

export const EXPENSE_COLUMNS =
  "id, title, final_amount, status, cancellation_kind, target_date, start_date, end_date, game_id, schedule_id, pickup_schedule_id, template_id, billing_cycle, category, original_price, discount_amount, point_discount_amount, used_points, earned_points, payment_method, point_platform, deduct_from_asset, memo, games(name, default_icon_url)"

export interface ExpenseRow {
  id: string
  title: string
  final_amount: number
  status: "PLANNED" | "CONFIRMED" | "CANCELLED"
  cancellation_kind?: "PLANNED_CANCEL" | "TEMPLATE_DEACTIVATION" | "PAYMENT_REFUND" | null
  target_date: string
  start_date?: string | null
  end_date: string | null
  game_id: string | null
  schedule_id?: string | null
  pickup_schedule_id?: string | null
  template_id?: string | null
  billing_cycle?: string | null
  category: string
  original_price: number
  discount_amount?: number
  point_discount_amount?: number
  used_points?: number
  earned_points?: number
  payment_method: string
  point_platform?: string | null
  deduct_from_asset?: boolean
  memo?: string | null
  games?: { name?: string; default_icon_url?: string } | null
}

export interface SubscriptionTemplateRow {
  id: string
  title: string
  category: string
  cycle_type?: SubscriptionCycleType
  billing_day: number
  interval_days?: number
  default_price: number
  payment_method: string
  auto_confirm?: boolean
  is_active: boolean
  game_id: string | null
  games?: { name?: string; default_icon_url?: string } | null
}

export const CATEGORY_COLORS: Record<string, string> = {
  게임: "#6366F1",
  "정기 구독": "#10B981",
  식비: "#F59E0B",
  교통: "#06B6D4",
  생활: "#EC4899",
  기타: "#8B5CF6",
}

// 게임별 과금 분석 차트용 다중 컬러 팔레트 (게임 간 명확한 시각적 구분)
export const GAME_CHART_PALETTE: Array<{ base: string; active: string }> = [
  { base: "#6366F1", active: "#818CF8" }, // Indigo
  { base: "#10B981", active: "#34D399" }, // Emerald
  { base: "#F59E0B", active: "#FBBF24" }, // Amber
  { base: "#EC4899", active: "#F472B6" }, // Pink
  { base: "#06B6D4", active: "#22D3EE" }, // Cyan
  { base: "#8B5CF6", active: "#A78BFA" }, // Violet
  { base: "#F97316", active: "#FB923C" }, // Orange
  { base: "#14B8A6", active: "#2DD4BF" }, // Teal
]

export const MONTH_CURRENT = "CURRENT"
export const MONTH_ALL = "ALL"

// 모바일 터치 시 Tooltip이 카드 밖으로 벗어나지 않도록 너비를 제한하고 줄바꿈 허용
export const TOOLTIP_WRAPPER_STYLE = { maxWidth: "min(240px, 70vw)", whiteSpace: "normal", zIndex: 20 } as const

const formatMonthLabel = (monthKey: string) => {
  const [year, month] = monthKey.split("-")
  return `${year}년 ${parseInt(month, 10)}월`
}

export interface MonthOption {
  value: string
  label: string
}

// 이번 달(자동 갱신) + 기록이 있는 다른 연·월(최신순) + 전체 기간
export const buildMonthOptions = (targetDates: string[], currentMonthKey: string): MonthOption[] => {
  const months = Array.from(new Set(targetDates.map((d) => d.slice(0, 7))))
    .filter((m) => m !== currentMonthKey)
    .sort((a, b) => b.localeCompare(a))
  return [
    { value: MONTH_CURRENT, label: `이번 달 (${formatMonthLabel(currentMonthKey)})` },
    ...months.map((m) => ({ value: m, label: formatMonthLabel(m) })),
    { value: MONTH_ALL, label: "전체 기간" },
  ]
}

export interface GameBudgetRow {
  game_id: string
  monthly_budget: number
  name: string
}

/** 이전 달 키(YYYY-MM). */
export const previousMonthKey = (monthKey: string) => {
  const [year, month] = monthKey.split("-").map(Number)
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`
}

export const matchesMonth = (selected: string, targetDate: string, currentMonthKey: string) => {
  if (selected === MONTH_ALL) return true
  return targetDate.slice(0, 7) === (selected === MONTH_CURRENT ? currentMonthKey : selected)
}

export const METHOD_LABELS: Record<string, string> = {
  WALLET: "내 지갑",
  NAVER_PAY: "네이버페이",
  GOOGLE_PLAY: "Google Play",
  GALAXY_STORE: "Galaxy Store",
}

const STORE_PLATFORM_LABELS: Record<string, string> = {
  GOOGLE_PLAY: "Google Play",
  GALAXY_STORE: "Galaxy Store",
}

export function formatExpensePaymentLabel(expense: Pick<ExpenseRow, "payment_method" | "point_platform">): string {
  const methodLabel = METHOD_LABELS[expense.payment_method] || expense.payment_method
  const platform = expense.point_platform
  if (platform && STORE_PLATFORM_LABELS[platform] && expense.payment_method !== platform) {
    return `${methodLabel} · ${STORE_PLATFORM_LABELS[platform]}`
  }
  return methodLabel
}

export const STATUS_LABELS: Record<string, string> = {
  PLANNED: "예정",
  CONFIRMED: "확정",
  CANCELLED: "취소됨",
}
