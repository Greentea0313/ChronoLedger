"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { ScheduleList } from "@/components/admin/use-schedule-list"

interface ScheduleConfirmDialogsProps {
  scheduleList: ScheduleList
}

/** 일정 삭제 확인과 공식 전환 확인. */
export function ScheduleConfirmDialogs({ scheduleList }: ScheduleConfirmDialogsProps) {
  const {
    deletingSchedule,
    isDeleting,
    publishingSchedule,
    setPublishingSchedule,
    isPublishing,
    handleCancelDelete,
    handlePublishSchedule,
    handleDelete,
  } = scheduleList

  return (
    <>
      <Dialog open={deletingSchedule !== null} onOpenChange={(open) => !open && handleCancelDelete()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>일정 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              선택한 일정은 삭제 후 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-content-secondary">
              <strong className="text-content font-medium">&apos;{deletingSchedule?.title}&apos;</strong> 일정을 정말 삭제하시겠습니까?
            </p>
            <p className="text-xs text-danger">
              삭제된 일정은 복구할 수 없습니다.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancelDelete}
                disabled={isDeleting}
              >
                취소
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "삭제 중..." : "삭제"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={publishingSchedule !== null} onOpenChange={(open) => !open && !isPublishing && setPublishingSchedule(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>공식 전환 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              전환 후에는 모든 사용자와 게스트에게 공식 일정으로 표시됩니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-content-secondary">
              <strong className="text-content font-medium">&apos;{publishingSchedule?.title}&apos;</strong> 일정을 공식으로 전환하시겠습니까?
            </p>
            <p className="text-xs text-warning">
              비공식 일정 표시를 끈 사용자에게도 노출되며, 되돌리려면 일정 수정에서 직접 변경해야 합니다.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPublishingSchedule(null)} disabled={isPublishing}>
                취소
              </Button>
              <Button type="button" onClick={handlePublishSchedule} disabled={isPublishing}>
                {isPublishing ? "전환 중..." : "공식으로 전환"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
