"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import type { CharacterList } from "@/components/admin/use-character-list"
import type { GameForm } from "@/components/admin/use-game-form"

interface CharacterConfirmDialogsProps {
  characterList: CharacterList
  gameForm: GameForm
}

/** 캐릭터 템플릿 삭제 확인과 캐릭터 삭제 확인. */
export function CharacterConfirmDialogs({ characterList, gameForm }: CharacterConfirmDialogsProps) {
  const { deletingCharacter, setDeletingCharacter, isDeletingCharacter, handleDeleteCharacter, rosterCountOf } = characterList
  const {
    deletingTemplateGame,
    setDeletingTemplateGame,
    isDeletingTemplate,
    templateDeleteError,
    handleDeleteTemplate,
  } = gameForm

  return (
    <>
      <Dialog open={deletingTemplateGame !== null} onOpenChange={(open) => !open && !isDeletingTemplate && setDeletingTemplateGame(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>캐릭터 템플릿 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              템플릿(명칭·등급·분류 기준)을 비우고 기본 슬롯 4·돌파 6으로 되돌립니다. 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          {deletingTemplateGame && (() => {
            const rosterCount = rosterCountOf(deletingTemplateGame.id)
            return (
              <div className="space-y-2 text-sm text-content-secondary">
                <p>
                  <strong className="font-medium text-content">&apos;{deletingTemplateGame.name}&apos;</strong> 캐릭터 템플릿을 정말 삭제하시겠습니까?
                </p>
                {rosterCount > 0 ? (
                  <p role="alert" data-testid="template-delete-warning" className="rounded-md border border-danger/40 bg-danger/10 p-2 text-danger">
                    {`정식 캐릭터 ${rosterCount}명(사용자 보유 체크·프리셋 포함)도 함께 삭제되며, 등록된 픽업 일정과 대기 중 일정 요청에서도 해당 캐릭터가 빠집니다. 픽업 전용 캐릭터는 유지됩니다.`}
                  </p>
                ) : (
                  <p data-testid="template-delete-note">등록된 정식 캐릭터가 없어 템플릿 설정만 초기화됩니다. 픽업 전용 캐릭터는 유지됩니다.</p>
                )}
              </div>
            )
          })()}
          {templateDeleteError && <p role="alert" data-testid="template-delete-error" className="text-xs text-danger">{templateDeleteError}</p>}
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDeletingTemplateGame(null)} disabled={isDeletingTemplate}>취소</Button>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteTemplate()} disabled={isDeletingTemplate}>
              {isDeletingTemplate ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deletingCharacter !== null} onOpenChange={(open) => !open && !isDeletingCharacter && setDeletingCharacter(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>캐릭터 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              캐릭터를 삭제하면 모든 사용자의 보유 정보와 프리셋 슬롯에서도 제거되며 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-content-secondary">
            <strong className="font-medium text-content">&apos;{deletingCharacter?.name}&apos;</strong> 캐릭터를 정말 삭제하시겠습니까?
          </p>
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDeletingCharacter(null)} disabled={isDeletingCharacter}>취소</Button>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteCharacter()} disabled={isDeletingCharacter}>
              {isDeletingCharacter ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
