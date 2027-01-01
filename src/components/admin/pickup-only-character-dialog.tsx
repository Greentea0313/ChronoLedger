"use client"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { isDesktopRuntime } from "@/lib/auth-adapter"
import { getSafeHttpsUrl, handleExternalLinkClick } from "@/lib/external-url"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { GameIcon } from "@/components/ui/game-icon"
import { ExternalLink } from "lucide-react"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { NewPickupCharacter } from "@/components/admin/use-new-pickup-character"
import type { CharacterList } from "@/components/admin/use-character-list"

interface PickupOnlyCharacterDialogProps {
  upscale: IconUpscale
  newPickup: NewPickupCharacter
  characterList: CharacterList
}

export function PickupOnlyCharacterDialog({ upscale, newPickup, characterList }: PickupOnlyCharacterDialogProps) {
  const { isProcessingIcon } = upscale
  const {
    newPickupName,
    setNewPickupName,
    newPickupImageSource,
    setNewPickupImageSource,
    setIsPickupImageDialogOpen,
    newPickupError,
    isSavingNewPickup,
  } = newPickup
  const {
    isPickupOnlyDialogOpen,
    selectedCharacterGame,
    handleClosePickupOnlyDialog,
    handleRegisterPickupOnlyCharacter,
  } = characterList

  return (
    <Dialog open={isPickupOnlyDialogOpen} onOpenChange={(open) => { if (!open) handleClosePickupOnlyDialog() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{`${selectedCharacterGame?.name ?? ""} 픽업 전용 캐릭터 추가`.trim()}</DialogTitle>
          <DialogDescription className="text-sm text-content-secondary">
            캐릭터 템플릿이 없는 게임에는 픽업 일정에 표시할 캐릭터 이름과 이미지(선택)만 등록할 수 있습니다.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2" data-testid="pickup-only-character-form">
          <label htmlFor="pickup-only-name" className="block text-sm font-medium">캐릭터 이름 *</label>
          <Input id="pickup-only-name" maxLength={100} value={newPickupName} onChange={(event) => setNewPickupName(event.target.value)} />
          <p className="block text-sm font-medium">이미지 (선택)</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" disabled={isSavingNewPickup} onClick={() => setIsPickupImageDialogOpen(true)}>
              {newPickupImageSource ? "이미지 변경" : "이미지 선택"}
            </Button>
            {(() => {
              const pickupSourceUrl = getSafeHttpsUrl(selectedCharacterGame?.character_source_url)
              if (!pickupSourceUrl) return null
              return (
                <a
                  href={pickupSourceUrl}
                  target={isDesktopRuntime() ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  onClick={(event) => void handleExternalLinkClick(event, pickupSourceUrl)}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0 whitespace-nowrap text-primary")}
                >
                  <ExternalLink className="mr-1 h-3.5 w-3.5 shrink-0" />이미지 출처 열기
                </a>
              )
            })()}
            {newPickupImageSource && (
              <>
                <div className="h-12 w-12 overflow-hidden rounded-lg border border-line">
                  <GameIcon src={newPickupImageSource} alt="픽업 전용 캐릭터 이미지 미리보기" />
                </div>
                <Button type="button" size="sm" variant="ghost" disabled={isSavingNewPickup} onClick={() => setNewPickupImageSource("")}>제거</Button>
              </>
            )}
          </div>
          {newPickupError && <p role="alert" className="text-xs text-danger">{newPickupError}</p>}
        </div>
        <DialogFooter className="gap-2 pt-2">
          <Button type="button" variant="outline" disabled={isSavingNewPickup} onClick={handleClosePickupOnlyDialog}>취소</Button>
          <Button type="button" disabled={isSavingNewPickup || isProcessingIcon} onClick={() => void handleRegisterPickupOnlyCharacter()}>
            {isSavingNewPickup ? "등록 중..." : "등록"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
