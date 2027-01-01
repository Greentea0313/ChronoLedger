"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { addDays } from "@/lib/subscription-sync"
import { getKstToday } from "@/lib/dashboard-date"
import type { SubscriptionManagement } from "@/components/expense/use-subscription-management"

interface SubscriptionDialogsProps {
  subscriptions: SubscriptionManagement
}

/** 누적 충전형 남은 날짜 수정, 구독 삭제 확인, 삭제 실패 안내. */
export function SubscriptionDialogs({ subscriptions }: SubscriptionDialogsProps) {
  const {
    deletingTemplate,
    setDeletingTemplate,
    isDeletingTemplate,
    alertMessage,
    setAlertMessage,
    editingIntervalTemplate,
    setEditingIntervalTemplate,
    intervalRemainingDays,
    setIntervalRemainingDays,
    isSavingIntervalDays,
    handleSaveIntervalDays,
    handleConfirmDeleteTemplate,
  } = subscriptions

  return (
    <>
      <Dialog
        open={Boolean(editingIntervalTemplate)}
        onOpenChange={(open) => {
          if (!open) setEditingIntervalTemplate(null)
        }}
      >
        <DialogContent className="max-w-md border-line bg-surface text-content">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-content">
              {editingIntervalTemplate?.title} - 남은 날짜 수정
            </DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              현재 남은 충전일수를 입력하면 다음 결제 예정일(D-day)이 자동으로 계산되어 반영됩니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label htmlFor="interval-remaining-days" className="block text-xs font-medium text-content-secondary mb-1.5">
                현재 남은 일수 (일)
              </label>
              <Input
                id="interval-remaining-days"
                type="number"
                min="0"
                max="365"
                value={intervalRemainingDays}
                onChange={(e) => setIntervalRemainingDays(e.target.value)}
                placeholder="예: 25"
                className="bg-surface-2 border-line text-content"
              />
            </div>
            {(() => {
              const days = parseInt(intervalRemainingDays, 10)
              if (isNaN(days) || days < 0) return null
              const nextDate = addDays(getKstToday(), days)
              return (
                <p className="text-xs text-primary font-medium">
                  오늘({getKstToday()}) 기준 {days}일 후인 <span className="font-bold underline">{nextDate}</span>에 다음 결제가 예정됩니다.
                </p>
              )
            })()}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingIntervalTemplate(null)}
              className="border-line-control text-content-secondary hover:text-content"
            >
              취소
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveIntervalDays()}
              disabled={
                isSavingIntervalDays ||
                isNaN(parseInt(intervalRemainingDays, 10)) ||
                parseInt(intervalRemainingDays, 10) < 0
              }
              className="bg-primary hover:bg-primary-hover text-primary-foreground"
            >
              {isSavingIntervalDays ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 정기 구독 삭제 확인 다이얼로그 */}
      <Dialog
        open={Boolean(deletingTemplate)}
        onOpenChange={(open) => {
          if (!open) setDeletingTemplate(null)
        }}
      >
        <DialogContent className="max-w-md border-line bg-surface text-content">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-danger">
              정기 구독 삭제
            </DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              정말로 <span className="font-semibold text-content">&quot;{deletingTemplate?.title}&quot;</span> 구독을 삭제하시겠습니까?
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 text-xs text-content-secondary space-y-2">
            <p>
              • 삭제 시 아직 결제되지 않은 <span className="text-warning font-medium">예정(PLANNED)</span> 상태의 회차가 함께 정리됩니다.
            </p>
            <p>
              • 이미 결제가 완료된 과거 지출 내역은 삭제되지 않고 안전하게 보존됩니다.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingTemplate(null)}
              disabled={isDeletingTemplate}
              className="border-line-control text-content-secondary hover:text-content"
            >
              취소
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmDeleteTemplate()}
              disabled={isDeletingTemplate}
              className="bg-danger hover:bg-danger/90 text-primary-foreground"
            >
              {isDeletingTemplate ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={alertMessage !== null}
        onOpenChange={(open) => {
          if (!open) setAlertMessage(null)
        }}
        mode="alert"
        title="구독 템플릿 삭제 실패"
        description={alertMessage ?? ""}
      />
    </>
  )
}
