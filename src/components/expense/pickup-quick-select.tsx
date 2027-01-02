"use client"

import { useState, type ReactNode } from "react"
import { labelClassName } from "@/components/expense/expense-modal-shared"
import { isOngoingOn, type PickupScheduleLike } from "@/lib/pickup-expense-utils"
import { cn } from "@/lib/utils"

interface PickupQuickSelectProps {
  candidates: readonly PickupScheduleLike[]
  /** Payment date the running pickups are picked for. */
  date: string
  value: string
  onChange: (pickupId: string) => void
  /** The existing select, used for the pickups without a button. */
  children: ReactNode
}

const buttonClassName = (isSelected: boolean) =>
  cn(
    "min-h-10 max-w-full break-words rounded-md border px-3 py-1.5 text-left text-xs transition-colors",
    isSelected ? "border-primary bg-primary/15 font-semibold text-primary" : "border-line bg-surface-2 text-content hover:bg-surface",
  )

/** R184-01~03: one tap per running pickup, with 일반 과금 selected until the user picks one. */
export function PickupQuickSelect({ candidates, date, value, onChange, children }: PickupQuickSelectProps) {
  const [isSelectOpen, setIsSelectOpen] = useState(false)
  const ongoing = candidates.filter((pickup) => isOngoingOn(pickup, date))
  if (ongoing.length === 0) return <>{children}</>

  const hasOtherValue = value !== "" && !ongoing.some((pickup) => pickup.id === value)
  const isExpanded = isSelectOpen || hasOtherValue

  return (
    <div className="space-y-2">
      <div role="group" aria-labelledby="expense-pickup-quick-label">
        <p id="expense-pickup-quick-label" className={labelClassName}>진행 중인 픽업</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={value === ""} onClick={() => onChange("")} className={buttonClassName(value === "")}>
            일반 과금
          </button>
          {ongoing.map((pickup) => (
            <button
              key={pickup.id}
              type="button"
              aria-pressed={value === pickup.id}
              onClick={() => onChange(pickup.id)}
              className={buttonClassName(value === pickup.id)}
            >
              {pickup.title}
              <span className="ml-1.5 font-normal text-content-secondary">
                ~{Number(pickup.end_date.slice(5, 7))}/{Number(pickup.end_date.slice(8, 10))}
              </span>
            </button>
          ))}
          {!isExpanded && candidates.length > ongoing.length && (
            <button type="button" onClick={() => setIsSelectOpen(true)} className={buttonClassName(false)}>
              다른 픽업
            </button>
          )}
        </div>
      </div>
      {isExpanded && children}
    </div>
  )
}
