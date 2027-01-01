"use client"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { isDesktopRuntime } from "@/lib/auth-adapter"
import { getSafeHttpsUrl, handleExternalLinkClick } from "@/lib/external-url"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { GameIcon } from "@/components/ui/game-icon"
import { CustomSelect } from "@/components/ui/custom-select"
import { Checkbox } from "@/components/ui/checkbox"
import { isCharacterTemplateActive, OTHER_FILTER_LABEL } from "@/lib/character-utils"
import { ExternalLink } from "lucide-react"
import { getCharacterLabel } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { CharacterForm } from "@/components/admin/use-character-form"
import type { CharacterList } from "@/components/admin/use-character-list"
import type { GameForm } from "@/components/admin/use-game-form"

interface CharacterFormDialogProps {
  catalog: AdminCatalog
  upscale: IconUpscale
  characterForm: CharacterForm
  characterList: CharacterList
  gameForm: GameForm
}

export function CharacterFormDialog({ catalog, upscale, characterForm, characterList, gameForm }: CharacterFormDialogProps) {
  const { games, characters } = catalog
  const { isProcessingIcon } = upscale
  const {
    isCharacterModalOpen,
    setIsCharacterModalOpen,
    editingCharacter,
    characterFormGameId,
    setCharacterFormGameId,
    characterFormName,
    setCharacterFormName,
    characterFormRarity,
    setCharacterFormRarity,
    characterFormAttributes,
    setCharacterFormAttributes,
    characterFormIconUrl,
    setCharacterFormIconUrl,
    setIsCharacterIconDialogOpen,
    characterFormError,
    isSubmittingCharacter,
    characterFormPromote,
    setCharacterFormPromote,
    handleSaveCharacter,
  } = characterForm
  const { isGameTemplateActive } = characterList
  const { handleOpenTemplate } = gameForm

  return (
    <Dialog open={isCharacterModalOpen} onOpenChange={setIsCharacterModalOpen}>
      <DialogContent className="max-w-lg">
        {(() => {
          const formGame = games.find((game) => game.id === characterFormGameId)
          const formSchema = formGame?.classification_schema ?? { rarities: [], axes: [] }
          const formLabel = getCharacterLabel(formSchema)
          const isPickupOnlyEdit = editingCharacter?.is_pickup_only === true
          const canPromote = isPickupOnlyEdit && isCharacterTemplateActive(formGame, characters.filter((character) => character.game_id === formGame?.id && !character.is_pickup_only).length)
          const showClassification = !isPickupOnlyEdit || characterFormPromote
          // A game without a template cannot get regular characters yet; the template step comes first (R52 §3.2, R57).
          const isGated = !editingCharacter && !!formGame && !isGameTemplateActive(formGame)
          return (
            <>
              <DialogHeader>
                <DialogTitle>{`${formGame ? `${formGame.name} ` : ""}${formLabel} ${editingCharacter ? "수정" : "추가"}`}</DialogTitle>
                <DialogDescription>{`게임별 ${formLabel}와 등급·분류 정보를 등록함.`}</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSaveCharacter} className="space-y-4">
                <div>
                  <label htmlFor="character-form-game" className="mb-1 block text-sm font-medium">대상 게임</label>
                  <CustomSelect id="character-form-game" value={characterFormGameId} onChange={(event) => { setCharacterFormGameId(event.target.value); setCharacterFormRarity(""); setCharacterFormAttributes({}) }}>
                    <option value="">게임을 선택하세요</option>
                    {games.map((game) => <option key={game.id} value={game.id}>{!editingCharacter && !isGameTemplateActive(game) ? `${game.name} (템플릿 없음)` : game.name}</option>)}
                  </CustomSelect>
                </div>
                {isGated && formGame ? (
                  <div className="space-y-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning" data-testid="character-template-gate">
                    <p>{`${formGame.name}은(는) 캐릭터 템플릿이 아직 없습니다. 템플릿(명칭·등급·분류 기준)을 먼저 만들어야 합니다.`}</p>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setIsCharacterModalOpen(false)}>취소</Button>
                      <Button
                        type="button"
                        onClick={() => {
                          setIsCharacterModalOpen(false)
                          handleOpenTemplate(formGame)
                        }}
                      >
                        캐릭터 템플릿 생성
                      </Button>
                    </DialogFooter>
                  </div>
                ) : (
                <>
                <div>
                  <label htmlFor="character-form-name" className="mb-1 block text-sm font-medium">{`${formLabel} 이름 *`}</label>
                  <Input id="character-form-name" maxLength={100} value={characterFormName} onChange={(event) => setCharacterFormName(event.target.value)} />
                </div>
                {isPickupOnlyEdit && (
                  <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                    <p>픽업 전용 캐릭터는 이름과 이미지만 수정할 수 있으며 보유 체크·프리셋에는 쓰이지 않음.</p>
                    {canPromote && (
                      <label className="flex items-center gap-2 text-sm text-content">
                        <Checkbox checked={characterFormPromote} onChange={(event) => setCharacterFormPromote(event.target.checked)} />
                        정식 캐릭터로 승격 (등급·분류 입력)
                      </label>
                    )}
                  </div>
                )}
                {showClassification && <div>
                  <label htmlFor="character-form-rarity" className="mb-1 block text-sm font-medium">등급</label>
                  <CustomSelect id="character-form-rarity" value={characterFormRarity} onChange={(event) => setCharacterFormRarity(event.target.value)}>
                    <option value="">{formSchema.rarities.length >= 1 ? OTHER_FILTER_LABEL : "등급 없음"}</option>
                    {formSchema.rarities.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                  </CustomSelect>
                </div>}
                {showClassification && formSchema.axes.map((axis) => (
                  <div key={axis.key}>
                    <label htmlFor={`character-form-axis-${axis.key}`} className="mb-1 block text-sm font-medium">{axis.label}</label>
                    <CustomSelect id={`character-form-axis-${axis.key}`} value={characterFormAttributes[axis.key] ?? ""} onChange={(event) => setCharacterFormAttributes((current) => ({ ...current, [axis.key]: event.target.value }))}>
                      <option value="">{OTHER_FILTER_LABEL}</option>
                      {axis.options.map((option) => <option key={option} value={option}>{option}</option>)}
                    </CustomSelect>
                  </div>
                ))}
                <div>
                  <label htmlFor="character-form-icon-url" className="mb-1 block text-sm font-medium">{`${formLabel} 아이콘 (선택)`}</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setIsCharacterIconDialogOpen(true)}>
                      {characterFormIconUrl.trim() ? "이미지 변경" : "이미지 선택"}
                    </Button>
                    {(() => {
                      const formSourceUrl = getSafeHttpsUrl(formGame?.character_source_url)
                      if (!formSourceUrl) return null
                      return (
                        <a
                          href={formSourceUrl}
                          target={isDesktopRuntime() ? undefined : "_blank"}
                          rel="noopener noreferrer"
                          onClick={(event) => void handleExternalLinkClick(event, formSourceUrl)}
                          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0 whitespace-nowrap text-primary")}
                        >
                          <ExternalLink className="mr-1 h-3.5 w-3.5 shrink-0" />이미지 출처 열기
                        </a>
                      )
                    })()}
                    {characterFormIconUrl.trim() && (
                      <div className="h-12 w-12 overflow-hidden rounded-lg border border-line">
                        <GameIcon src={characterFormIconUrl.trim()} alt="캐릭터 기본 아이콘 미리보기" />
                      </div>
                    )}
                    {characterFormIconUrl.trim() && (
                      <Button type="button" variant="destructive" onClick={() => setCharacterFormIconUrl("")}>이미지 제거</Button>
                    )}
                  </div>
                </div>
                {characterFormError && <div role="alert" className="rounded border border-danger/30 bg-danger/20 p-3 text-sm text-danger">{characterFormError}</div>}
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCharacterModalOpen(false)}>취소</Button>
                  <Button type="submit" disabled={isSubmittingCharacter || isProcessingIcon}>{isSubmittingCharacter ? "저장 중..." : "저장"}</Button>
                </DialogFooter>
                </>
                )}
              </form>
            </>
          )
        })()}
      </DialogContent>
    </Dialog>
  )
}
