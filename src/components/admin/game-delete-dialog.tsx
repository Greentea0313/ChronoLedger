"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { GameList } from "@/components/admin/use-game-list"

interface GameDeleteDialogProps {
  gameList: GameList
}

export function GameDeleteDialog({ gameList }: GameDeleteDialogProps) {
  const { deletingGame, setDeletingGame, isDeletingGame, handleDeleteGame } = gameList

  return (
    <Dialog open={deletingGame !== null} onOpenChange={(open) => !open && setDeletingGame(null)}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>게임 삭제 확인</DialogTitle>
          <DialogDescription className="text-sm text-content-secondary">
            게임을 삭제하면 연결된 데이터도 함께 삭제되며 복구할 수 없습니다.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <p className="text-sm text-content-secondary">
            <strong className="text-content font-medium">&apos;{deletingGame?.name}&apos;</strong> 게임을 정말 삭제하시겠습니까?
          </p>
          <p className="text-xs text-danger leading-relaxed">
            게임이 삭제되면 연결된 공식 일정 및 사용자들의 게임 구독 정보가 함께 삭제됩니다. 삭제된 데이터는 복구할 수 없습니다.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingGame(null)}
              disabled={isDeletingGame}
              className="border-line-control text-content hover:bg-surface-2"
            >
              취소
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteGame}
              disabled={isDeletingGame}
            >
              {isDeletingGame ? "삭제 중..." : "삭제"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
