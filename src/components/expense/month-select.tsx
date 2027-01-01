import { CustomSelect } from "@/components/ui/custom-select"
import type { MonthOption } from "@/components/expense/expenses-page-shared"

export const renderMonthSelect = (id: string, ariaLabel: string, value: string, onChange: (v: string) => void, options: MonthOption[]) => (
  <CustomSelect
    id={id}
    aria-label={ariaLabel}
    size="sm"
    value={value}
    onValueChange={onChange}
    options={options.map((o) => ({ value: o.value, label: o.label }))}
  />
)
