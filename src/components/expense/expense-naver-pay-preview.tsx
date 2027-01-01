"use client"

interface ExpenseNaverPayPreviewProps {
  totalAsset: number
  finalAmount: number
  naverBalance: number
  naverCalc: { shortage: number; rechargeAmount: number; isRechargeNeeded: boolean; finalBalance: number; assetDeduction: number; } | null
}

/** 네이버페이 머니 충전·결제 미리보기. 계산은 지출 창이 함. */
export function ExpenseNaverPayPreview({ totalAsset, finalAmount, naverBalance, naverCalc }: ExpenseNaverPayPreviewProps) {
  return (
    <div className="rounded-lg border border-success/30 bg-success/10 p-3 space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-success flex items-center gap-1.5">
          <span className="inline-block w-2 h-2 rounded-full bg-success animate-pulse" />
          네이버페이 머니 결제 프리뷰
        </span>
        <span className="text-xs text-content-secondary">보유 머니: {naverBalance.toLocaleString()} 원</span>
      </div>

      {finalAmount <= 0 ? (
        <div className="text-xs text-success py-1">
          할인 및 포인트로 전액 결제되어 추가 충전 및 결제액이 없습니다 (0원 결제).
        </div>
      ) : naverCalc && naverCalc.isRechargeNeeded ? (
        <div className="rounded bg-surface-2 border border-line p-2.5 text-xs space-y-1.5">
          <div className="flex justify-between text-content">
            <span>결제 필요 부족액</span>
            <span className="text-warning font-semibold">{naverCalc.shortage.toLocaleString()} 원</span>
          </div>
          <div className="flex justify-between text-content">
            <span>10,000원 단위 자동 충전액</span>
            <span className="text-success font-semibold">+{naverCalc.rechargeAmount.toLocaleString()} 원</span>
          </div>
          <div className="flex justify-between text-content-secondary border-t border-line pt-1">
            <span>충전 및 결제 후 예상 잔액</span>
            <span className="text-content font-medium">{naverCalc.finalBalance.toLocaleString()} 원</span>
          </div>
          <p className="text-[11px] text-content-secondary mt-1">
            * 총 자산({totalAsset.toLocaleString()}원)에서 {naverCalc.rechargeAmount.toLocaleString()}원이 차감되어 충전 후 결제됩니다.
          </p>
          {totalAsset < naverCalc.assetDeduction && (
            <p className="text-[11px] text-warning">
              결제 후 총 자산은 {(totalAsset - naverCalc.assetDeduction).toLocaleString()}원이 됩니다.
            </p>
          )}
        </div>
      ) : (
        <div className="text-xs text-success flex justify-between items-center py-1">
          <span>머니 잔액이 충분하여 추가 충전 없이 결제됩니다.</span>
          <span className="text-content">결제 후: {(naverBalance - finalAmount).toLocaleString()} 원</span>
        </div>
      )}
    </div>
  )
}
