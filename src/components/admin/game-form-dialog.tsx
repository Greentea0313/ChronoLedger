"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CHARACTER_SOURCE_URL_MAX_LENGTH } from "@/lib/external-url"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { GameIcon } from "@/components/ui/game-icon"
import { classificationIconKey } from "@/lib/classification-icons"
import { ClassificationOptionIcon } from "@/components/character/classification-option-icon"
import { TimePicker } from "@/components/ui/time-picker"
import { assignAxisKey, TEMPLATE_AXIS_MAX_COUNT } from "@/lib/character-utils"
import { Loader2 } from "lucide-react"
import { nextAxisRowId } from "@/components/admin/admin-shared"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { GameForm } from "@/components/admin/use-game-form"
import type { ClassificationIcons } from "@/components/admin/use-classification-icons"

interface GameFormDialogProps {
  upscale: IconUpscale
  gameForm: GameForm
  optionIcons: ClassificationIcons
}

export function GameFormDialog({ upscale, gameForm, optionIcons }: GameFormDialogProps) {
  const { isProcessingIcon } = upscale
  const {
    isGameModalOpen,
    setIsGameModalOpen,
    editingGame,
    gameFormName,
    setGameFormName,
    gameFormResetTime,
    setGameFormResetTime,
    gameFormCharacterSourceUrl,
    setGameFormCharacterSourceUrl,
    gameFormIconUrl,
    setIsGameIconDialogOpen,
    gameFormError,
    gameFormMaxPresetSlots,
    setGameFormMaxPresetSlots,
    gameFormMaxBreakthrough,
    setGameFormMaxBreakthrough,
    gameFormRarities,
    setGameFormRarities,
    gameFormCharacterLabel,
    setGameFormCharacterLabel,
    setTemplateFlowGameId,
    gameFormAxes,
    setGameFormAxes,
    gameFormWarning,
    iconError,
    isSubmittingGame,
    handleSaveGame,
    isTemplateFlow,
  } = gameForm
  const {
    pendingIconKeys,
    iconDialog,
    openIconDialog,
    handleDeleteClassificationIcon,
    editorIconSet,
    editorIconAxes,
  } = optionIcons

  return (
    <Dialog open={isGameModalOpen} onOpenChange={(open) => { setIsGameModalOpen(open); if (!open) setTemplateFlowGameId(null) }}>
      {/* No overflow override: the shared DialogContent scrolls vertically within the viewport height. */}
      <DialogContent className="max-w-md w-full">
        <DialogHeader>
          <DialogTitle>
            {isTemplateFlow && editingGame
              ? `${editingGame.name} 캐릭터 템플릿 ${editingGame.classification_schema.rarities.length >= 1 ? "수정" : "생성"}`
              : editingGame ? "게임 정보 수정" : "새 게임 등록"}
          </DialogTitle>
          <DialogDescription className="text-xs text-content-secondary">
            {isTemplateFlow
              ? `캐릭터 시스템 명칭·등급·분류 기준(최대 ${TEMPLATE_AXIS_MAX_COUNT}개)·최대 프리셋 슬롯·최대 돌파 단계를 설정함.`
              : editingGame
              ? "게임 명칭 및 기본 대표 아이콘 URL을 변경합니다."
              : "공식 마스터 카탈로그에 새로운 게임을 등록합니다."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveGame} className="space-y-4 pt-2 w-full min-w-0">
          {/* The template flow targets an already registered game, so its name and icon are not edited here. */}
          {!isTemplateFlow && (
          <>
          <div className="w-full min-w-0">
            <label htmlFor="game-form-name" className="block text-sm font-medium mb-1">
              게임 이름 *
            </label>
            <Input
              id="game-form-name"
              type="text"
              value={gameFormName}
              onChange={(e) => setGameFormName(e.target.value)}
              placeholder="예: 원신, 붕괴: 스타레일"
              required
              className="bg-surface-2 border-line text-content truncate"
            />
          </div>

          <div className="w-full min-w-0">
            <p className="block text-sm font-medium mb-1">기본 아이콘</p>
            <Button type="button" variant="outline" onClick={() => setIsGameIconDialogOpen(true)}>
              {gameFormIconUrl.trim() ? "이미지 변경" : "이미지 선택"}
            </Button>
            <p className="text-[11px] text-content-muted mt-1">
              URL은 직접 가져오기를 우선 시도하고, 실패하면 wsrv.nl에 전달해 변환합니다. 이미지 복사 후 붙여넣기 또는 파일 업로드도 가능합니다.
            </p>
          </div>

          <div className="w-full min-w-0">
            <label htmlFor="game-form-reset-time" className="block text-sm font-medium mb-1">서버 초기화 시각 (KST, 선택)</label>
            <TimePicker
              id="game-form-reset-time"
              value={gameFormResetTime}
              onChange={(e) => setGameFormResetTime(e.target.value)}
            />
            <p className="text-[11px] text-content-muted mt-1">
              공지 시각이 서버 시간이면 한국 시간으로 바꿔 입력함. 일정 폼의 [초기화 시각으로 종료] 버튼에만 쓰임.
            </p>
          </div>

          <div className="w-full min-w-0">
            <label htmlFor="game-form-character-source-url" className="block text-sm font-medium mb-1">캐릭터 이미지 출처 링크 (선택)</label>
            <Input
              id="game-form-character-source-url"
              type="url"
              maxLength={CHARACTER_SOURCE_URL_MAX_LENGTH}
              value={gameFormCharacterSourceUrl}
              onChange={(e) => setGameFormCharacterSourceUrl(e.target.value)}
              placeholder="https://..."
            />
            <p className="text-[11px] text-content-muted mt-1">
              캐릭터 관리 탭과 캐릭터 등록 모달에서 바로 열 외부 위키·자료실 주소(https://)임. 비우면 해제됨.
            </p>
          </div>

          {/* 실시간 아이콘 미리보기 */}
          {gameFormIconUrl.trim() && (
            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-line bg-surface-2 w-full min-w-0 overflow-hidden">
              <div className="h-10 w-10 rounded-lg overflow-hidden border border-line bg-surface flex items-center justify-center shrink-0">
                <GameIcon
                  src={gameFormIconUrl.trim()}
                  alt=""
                  fallbackIcon={<span className="text-base">🎮</span>}
                />
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <p className="text-xs font-semibold text-content truncate">
                  {gameFormName.trim() || "아이콘 미리보기"}
                </p>
                <p className="text-[11px] text-content-muted truncate">
                  {gameFormIconUrl.startsWith("data:image/webp;base64,")
                    ? "클립보드 이미지 (WebP)"
                    : gameFormIconUrl.trim()}
                </p>
              </div>
            </div>
          )}
          </>
          )}

          {(isTemplateFlow || !editingGame) && (
          <>
          <div>
            <label htmlFor="game-form-character-label" className="block text-sm font-medium mb-1">캐릭터 시스템 명칭</label>
            <Input
              id="game-form-character-label"
              maxLength={20}
              value={gameFormCharacterLabel}
              onChange={(event) => setGameFormCharacterLabel(event.target.value)}
              placeholder="공명자, 오퍼레이터, 에이전트 (비우면 '캐릭터')"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="game-form-max-slots" className="block text-sm font-medium mb-1">최대 프리셋 슬롯</label>
              <Input id="game-form-max-slots" type="number" min={1} max={12} value={gameFormMaxPresetSlots} onChange={(event) => setGameFormMaxPresetSlots(event.target.value)} />
            </div>
            <div>
              <label htmlFor="game-form-max-breakthrough" className="block text-sm font-medium mb-1">최대 돌파 단계</label>
              <Input id="game-form-max-breakthrough" type="number" min={0} max={12} value={gameFormMaxBreakthrough} onChange={(event) => setGameFormMaxBreakthrough(event.target.value)} />
            </div>
            <div>
              <label htmlFor="game-form-rarities" className="block text-sm font-medium mb-1">{isTemplateFlow ? "등급 목록 (최고 등급부터) *" : "희귀도 목록"}</label>
              <Input id="game-form-rarities" value={gameFormRarities} onChange={(event) => setGameFormRarities(event.target.value)} placeholder="5★, 4★ (최고 등급부터)" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium">{`분류 기준 (최대 ${TEMPLATE_AXIS_MAX_COUNT}개)`}</label>
              <Button type="button" size="sm" variant="outline" onClick={() => setGameFormAxes((current) => current.length >= TEMPLATE_AXIS_MAX_COUNT ? current : [...current, { rowId: nextAxisRowId(), key: assignAxisKey(current.map((item) => item.key)), label: "", options: "" }])}>축 추가</Button>
            </div>
            {gameFormAxes.map((axis, index) => (
              <div key={axis.rowId} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                <Input aria-label={`분류 축 ${index + 1} 이름`} placeholder="표시명" value={axis.label} onChange={(event) => setGameFormAxes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} />
                <Input aria-label={`분류 축 ${index + 1} 옵션`} placeholder="옵션1, 옵션2" value={axis.options} onChange={(event) => setGameFormAxes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, options: event.target.value } : item))} />
                <Button type="button" variant="ghost" onClick={() => setGameFormAxes((current) => current.filter((_, itemIndex) => itemIndex !== index))}>삭제</Button>
              </div>
            ))}
          </div>
          </>
          )}

          {editorIconSet && editorIconAxes.length >= 1 && (
            <section aria-label="분류 아이콘" className="space-y-2" data-testid="classification-icon-editor">
              <h3 className="text-sm font-medium">분류 아이콘</h3>
              <p className="text-[11px] text-content-muted">
                분류 기준·선택지를 바꾼 경우 먼저 [수정 저장]한 뒤 아이콘을 등록함. 이름을 바꾸거나 지운 선택지의 아이콘은 자동으로 삭제됨.
              </p>
              {editorIconAxes.map((axis) => (
                <div key={axis.key} className="space-y-1">
                  <p className="text-xs font-semibold text-content-secondary">{axis.label}</p>
                  <ul className="space-y-1">
                    {axis.options.map((option) => {
                      const key = classificationIconKey(axis.key, option)
                      const hasIcon = editorIconSet.icons.has(key)
                      const pending = pendingIconKeys.includes(key)
                      return (
                        <li key={key} className="flex items-center gap-2" data-testid="classification-icon-row">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line bg-surface-2">
                            <ClassificationOptionIcon icons={editorIconSet.icons} axisKey={axis.key} option={option} size={24} />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm text-content">{option}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            aria-label={`${axis.label} ${option} 아이콘 이미지 선택`}
                            onClick={() => openIconDialog(axis.key, axis.label, option)}
                          >
                            {pending ? "저장 중..." : "이미지 선택"}
                          </Button>
                          {hasIcon && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={pending}
                              aria-label={`${axis.label} ${option} 아이콘 삭제`}
                              onClick={() => void handleDeleteClassificationIcon(axis.key, option)}
                            >
                              삭제
                            </Button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
              {iconError && !iconDialog && (
                <p role="alert" className="rounded border border-danger/30 bg-danger/20 p-2 text-xs text-danger">{iconError}</p>
              )}
            </section>
          )}

          {gameFormWarning && (
            <div role="alert" className="p-3 bg-warning/15 text-warning rounded text-sm border border-warning/30">
              {gameFormWarning}
            </div>
          )}

          {gameFormError && (
            <div role="alert" className="p-3 bg-danger/20 text-danger rounded text-sm border border-danger/30">
              {gameFormError}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsGameModalOpen(false)}
              disabled={isSubmittingGame}
              className="border-line-control text-content hover:bg-surface-2"
            >
              취소
            </Button>
            <Button type="submit" disabled={isSubmittingGame || isProcessingIcon}>
              {isSubmittingGame ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  저장 중...
                </span>
              ) : editingGame ? (
                "수정 저장"
              ) : (
                "게임 등록"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
