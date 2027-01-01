"use client"

import { Input } from "@/components/ui/input"
import { type PaymentPlatform, labelClassName, inputClassName } from "@/components/expense/expense-modal-shared"

interface ExpenseAmountFieldsProps {
  originalPrice: string
  discountAmount: string
  couponPercent: string
  usedPoints: string
  paymentPlatform: PaymentPlatform
  finalAmountInput: string
  isEditMode: boolean
  handlePriceChange: (val: string) => void
  handleCouponChange: (val: string) => void
  handleDiscountChange: (val: string) => void
  handleUsedPointsChange: (val: string) => void
  handleFinalAmountChange: (val: string) => void
}

/** 정가·쿠폰·할인·사용 포인트·최종 실결제액 입력. 계산은 지출 창이 함. */
export function ExpenseAmountFields({
  originalPrice,
  discountAmount,
  couponPercent,
  usedPoints,
  paymentPlatform,
  finalAmountInput,
  isEditMode,
  handlePriceChange,
  handleCouponChange,
  handleDiscountChange,
  handleUsedPointsChange,
  handleFinalAmountChange,
}: ExpenseAmountFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="expense-price" className={labelClassName}>정가 (원)</label>
          <Input id="expense-price" type="number" inputMode="numeric" min={0} step={1} value={originalPrice} onChange={(event) => handlePriceChange(event.target.value)} className={inputClassName} />
        </div>
        <div>
          <label htmlFor="expense-coupon" className={labelClassName}>쿠폰 (%)</label>
          <Input id="expense-coupon" type="number" inputMode="numeric" min={0} max={100} step={1} placeholder={isEditMode ? "결제 확정 때 입력" : "선택 사항"} disabled={isEditMode} value={couponPercent} onChange={(event) => handleCouponChange(event.target.value)} className={inputClassName} />
        </div>
        <div>
          <label htmlFor="expense-discount" className={labelClassName}>할인 (원)</label>
          <Input id="expense-discount" type="number" inputMode="numeric" min={0} step={1} placeholder={isEditMode ? "결제 확정 때 입력" : undefined} disabled={isEditMode} value={discountAmount} onChange={(event) => handleDiscountChange(event.target.value)} className={inputClassName} />
        </div>
        <div>
          <label htmlFor="expense-used-points" className={labelClassName}>사용 포인트 (P)</label>
          <Input
            id="expense-used-points"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={usedPoints}
            disabled={isEditMode || paymentPlatform === "OTHER"}
            placeholder={isEditMode ? "결제 확정 때 입력" : paymentPlatform === "OTHER" ? "스토어 외 포인트 사용 불가" : undefined}
            onChange={(event) => handleUsedPointsChange(event.target.value)}
            className={inputClassName}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="expense-final-amount" className={labelClassName}>최종 실결제액 (원)</label>
          <span className="text-[11px] text-info">
            {isEditMode ? "예정 지출은 정가로 저장됩니다. 할인·포인트는 결제 확정 때 입력합니다" : "수동 수정 시 할인이 자동 역산됩니다"}
          </span>
        </div>
        <Input
          id="expense-final-amount"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          disabled={isEditMode}
          value={finalAmountInput}
          onChange={(event) => handleFinalAmountChange(event.target.value)}
          className={inputClassName}
        />
      </div>
    </>
  )
}
