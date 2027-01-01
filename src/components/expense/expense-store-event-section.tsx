"use client"

import type { Dispatch, SetStateAction } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { StoreEventEarnResult } from "@/lib/payment-calculations"
import { type PaymentPlatform, PLATFORM_LABELS } from "@/components/expense/expense-modal-shared"

interface ExpenseStoreEventSectionProps {
  paymentPlatform: PaymentPlatform
  isGoogleBoostEnabled: boolean
  setIsGoogleBoostEnabled: Dispatch<SetStateAction<boolean>>
  googleBoostMultiplier: string
  setGoogleBoostMultiplier: Dispatch<SetStateAction<string>>
  isGalaxyPaybackEnabled: boolean
  setIsGalaxyPaybackEnabled: Dispatch<SetStateAction<boolean>>
  galaxyPaybackRate: string
  setGalaxyPaybackRate: Dispatch<SetStateAction<string>>
  earnedPointsInput: string
  setEarnedPointsInput: Dispatch<SetStateAction<string>>
  isEarnedPointsManual: boolean
  setIsEarnedPointsManual: Dispatch<SetStateAction<boolean>>
  baseEarnRate: number
  storeEventResult: StoreEventEarnResult
}

/** 스토어 포인트 적립과 부스트·페이백 입력. 계산은 지출 창이 함. */
export function ExpenseStoreEventSection({
  paymentPlatform,
  isGoogleBoostEnabled,
  setIsGoogleBoostEnabled,
  googleBoostMultiplier,
  setGoogleBoostMultiplier,
  isGalaxyPaybackEnabled,
  setIsGalaxyPaybackEnabled,
  galaxyPaybackRate,
  setGalaxyPaybackRate,
  earnedPointsInput,
  setEarnedPointsInput,
  isEarnedPointsManual,
  setIsEarnedPointsManual,
  baseEarnRate,
  storeEventResult,
}: ExpenseStoreEventSectionProps) {
  return (
    <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 space-y-2.5 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-primary">
          {PLATFORM_LABELS[paymentPlatform]} 포인트 적립
        </span>
        <span className="text-xs text-content-secondary">
          기본 적립률: {baseEarnRate}%
        </span>
      </div>

      {/* Google Play 포인트 부스트 이벤트 */}
      {paymentPlatform === "GOOGLE_PLAY" && (
        <div className="space-y-1.5 pt-1 border-t border-primary/20">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-content">
            <Checkbox
              id="expense-google-boost-toggle"
              checked={isGoogleBoostEnabled}
              onChange={(e) => {
                setIsGoogleBoostEnabled(e.target.checked)
                setIsEarnedPointsManual(false)
              }}
            />
            <span className="font-medium text-primary">포인트 부스트 이벤트 적용</span>
          </label>

          {isGoogleBoostEnabled && (
            <div className="pl-5 space-y-1">
              <div className="flex items-center gap-2">
                <label htmlFor="expense-google-multiplier" className="text-xs text-content-secondary whitespace-nowrap">
                  부스트 배율:
                </label>
                <div className="flex items-center gap-1">
                  <Input
                    id="expense-google-multiplier"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="1"
                    value={googleBoostMultiplier}
                    onChange={(e) => {
                      setGoogleBoostMultiplier(e.target.value)
                      setIsEarnedPointsManual(false)
                    }}
                    className="h-7 w-20 px-2 text-xs bg-surface-2 border-line text-content"
                  />
                  <span className="text-xs text-content-secondary">배</span>
                </div>
              </div>
              <p className="text-[11px] text-primary">
                이벤트 고정: 1,000원당 {Number(googleBoostMultiplier) || 1}P ({storeEventResult.effectiveRate}%)
                <span className="block text-content-secondary">등급별 기본 적립률과 무관하게 기본 1P(0.1%) × 부스트 배율로 적립됩니다.</span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Galaxy Store 페이백 이벤트 */}
      {paymentPlatform === "GALAXY_STORE" && (
        <div className="space-y-1.5 pt-1 border-t border-primary/20">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-content">
            <Checkbox
              id="expense-galaxy-payback-toggle"
              checked={isGalaxyPaybackEnabled}
              onChange={(e) => {
                setIsGalaxyPaybackEnabled(e.target.checked)
                setIsEarnedPointsManual(false)
              }}
            />
            <span className="font-medium text-primary">페이백 이벤트 적용</span>
          </label>

          {isGalaxyPaybackEnabled && (
            <div className="pl-5 space-y-1">
              <div className="flex items-center gap-2">
                <label htmlFor="expense-galaxy-payback-rate" className="text-xs text-content-secondary whitespace-nowrap">
                  페이백률:
                </label>
                <div className="flex items-center gap-1">
                  <Input
                    id="expense-galaxy-payback-rate"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.1"
                    max="100"
                    value={galaxyPaybackRate}
                    onChange={(e) => {
                      setGalaxyPaybackRate(e.target.value)
                      setIsEarnedPointsManual(false)
                    }}
                    className="h-7 w-20 px-2 text-xs bg-surface-2 border-line text-content"
                  />
                  <span className="text-xs text-content-secondary">%</span>
                </div>
              </div>
              <p className="text-[11px] text-primary">
                적립률: {galaxyPaybackRate || 0}% (기본 등급 적립률 대체)
              </p>
            </div>
          )}
        </div>
      )}

      {/* 예상 적립 포인트 표시 및 수동 오버라이드 */}
      <div className="pt-1.5 border-t border-primary/20">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="expense-earned-points" className="text-xs text-content-secondary whitespace-nowrap">
            예상 적립 포인트 (P):
          </label>
          <div className="flex items-center gap-1">
            <Input
              id="expense-earned-points"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={earnedPointsInput}
              onChange={(e) => {
                setEarnedPointsInput(e.target.value)
                setIsEarnedPointsManual(true)
              }}
              className="h-7 w-28 px-2 text-right text-xs bg-surface-2 border-line text-content"
            />
            <span className="text-xs text-content-secondary">P</span>
          </div>
        </div>
        <div className="flex justify-between items-center mt-1 text-[11px] text-content-secondary">
          <span>※ 영수증과 다르면 실결제액 이하로 직접 수정할 수 있습니다.</span>
          {isEarnedPointsManual && (
            <button
              type="button"
              className="text-primary underline hover:opacity-80 text-[11px]"
              onClick={() => {
                setIsEarnedPointsManual(false)
                setEarnedPointsInput(storeEventResult.earnedPoints > 0 ? String(storeEventResult.earnedPoints) : "")
              }}
            >
              자동 계산값 복원
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
