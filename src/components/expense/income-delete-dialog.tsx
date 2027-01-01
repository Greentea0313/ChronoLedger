"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import type { IncomeHistory } from "@/components/expense/use-income-history"

interface IncomeDeleteDialogProps {
  incomeHistory: IncomeHistory
}

export function IncomeDeleteDialog({ incomeHistory }: IncomeDeleteDialogProps) {
  const { deletingIncome, setDeletingIncome, isDeletingIncome, incomeDeleteError, handleDeleteIncome } = incomeHistory

  return (
    <Dialog open={deletingIncome !== null} onOpenChange={(open) => !open && !isDeletingIncome && setDeletingIncome(null)}>
      <DialogContent className="max-w-md border-line bg-surface text-content">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-danger">수익 내역 삭제</DialogTitle>
          <DialogDescription className="text-sm text-content-secondary">
            {deletingIncome
              ? `'${deletingIncome.title}' 수익 내역을 삭제하시겠습니까? 삭제 시 총 자산에서 ${deletingIncome.amount.toLocaleString()}원이 차감됩니다.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {incomeDeleteError && <p role="alert" className="text-xs text-danger">{incomeDeleteError}</p>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => setDeletingIncome(null)} disabled={isDeletingIncome}>취소</Button>
          <Button type="button" variant="destructive" onClick={() => void handleDeleteIncome()} disabled={isDeletingIncome}>
            {isDeletingIncome ? "삭제 중..." : "삭제"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
