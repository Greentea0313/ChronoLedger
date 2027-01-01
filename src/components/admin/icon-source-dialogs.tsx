"use client"

import { assertIconDataUrlSize } from "@/lib/image-resizer"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import { convertIconSourceToDataUrlWithUpscale } from "@/lib/image-upscaler"
import { createClassificationIconDataUrl } from "@/lib/classification-icons"
import { Checkbox } from "@/components/ui/checkbox"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { NewPickupCharacter } from "@/components/admin/use-new-pickup-character"
import type { CharacterForm } from "@/components/admin/use-character-form"
import type { GameForm } from "@/components/admin/use-game-form"
import type { ClassificationIcons } from "@/components/admin/use-classification-icons"

interface IconSourceDialogsProps {
  upscale: IconUpscale
  newPickup: NewPickupCharacter
  characterForm: CharacterForm
  gameForm: GameForm
  optionIcons: ClassificationIcons
}

/** 픽업 캐릭터·캐릭터·게임·분류 선택지 아이콘의 이미지 등록 창. */
export function IconSourceDialogs({ upscale, newPickup, characterForm, gameForm, optionIcons }: IconSourceDialogsProps) {
  const {
    isAiUpscaleVisible,
    useAiUpscale,
    setUseAiUpscale,
    isAiUpscaleCandidate,
    setIsAiUpscaleCandidate,
    aiUpscaleFallbackNotice,
    setAiUpscaleFallbackNotice,
    noteIconCandidate,
  } = upscale
  const { setNewPickupImageSource, isPickupImageDialogOpen, setIsPickupImageDialogOpen } = newPickup
  const {
    setCharacterFormIconUrl,
    isCharacterIconDialogOpen,
    setIsCharacterIconDialogOpen,
    setCharacterFormError,
  } = characterForm
  const { setGameFormIconUrl, isGameIconDialogOpen, setIsGameIconDialogOpen, setGameFormError, setIconError } = gameForm
  const { iconDialog, setIconDialog, handleUploadClassificationIcon } = optionIcons

  // R81: the AI upscale option lives in the shared image dialog (offered only for detected low-resolution images, R60-REV-006).
  const aiUpscaleControl =
    (isAiUpscaleVisible && isAiUpscaleCandidate) || aiUpscaleFallbackNotice ? (
      <div className="space-y-1">
        {isAiUpscaleVisible && isAiUpscaleCandidate && (
          <label className="flex items-center gap-2 text-xs text-content-secondary">
            <Checkbox checked={useAiUpscale} onChange={(event) => setUseAiUpscale(event.target.checked)} />
            AI 고화질 업스케일 (PC 전용)
          </label>
        )}
        {aiUpscaleFallbackNotice && (
          <p role="status" className="text-[11px] text-warning">
            AI 업스케일에 실패해 일반 변환으로 적용됨.
          </p>
        )}
      </div>
    ) : null

  return (
    <>
      <ImageSourceDialog<string>
        open={isPickupImageDialogOpen}
        onOpenChange={(open) => {
          setIsPickupImageDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="픽업 캐릭터 이미지 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
        convert={async (file) => {
          noteIconCandidate(file)
          return assertIconDataUrlSize(
            await convertIconSourceToDataUrlWithUpscale(file, useAiUpscale, {
              onFallback: () => setAiUpscaleFallbackNotice(true),
            }),
          )
        }}
        convertKey={useAiUpscale}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={async (dataUrl) => {
          setNewPickupImageSource(dataUrl)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={isCharacterIconDialogOpen}
        onOpenChange={(open) => {
          setIsCharacterIconDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="캐릭터 기본 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
        convert={async (file) => {
          noteIconCandidate(file)
          return assertIconDataUrlSize(
            await convertIconSourceToDataUrlWithUpscale(file, useAiUpscale, {
              onFallback: () => setAiUpscaleFallbackNotice(true),
            }),
          )
        }}
        convertKey={useAiUpscale}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={async (dataUrl) => {
          setCharacterFormIconUrl(dataUrl)
          setCharacterFormError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={isGameIconDialogOpen}
        onOpenChange={(open) => {
          setIsGameIconDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="게임 기본 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
        convert={async (file) => {
          noteIconCandidate(file)
          return assertIconDataUrlSize(
            await convertIconSourceToDataUrlWithUpscale(file, useAiUpscale, {
              onFallback: () => setAiUpscaleFallbackNotice(true),
            }),
          )
        }}
        convertKey={useAiUpscale}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={async (dataUrl) => {
          setGameFormIconUrl(dataUrl)
          setGameFormError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={iconDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIconDialog(null)
            setIconError(null)
          }
        }}
        title={iconDialog ? `${iconDialog.axisLabel} · ${iconDialog.option} 아이콘 등록` : "분류 아이콘 등록"}
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 64×64 WebP로 변환해 저장합니다."
        fetchSize={64}
        convert={createClassificationIconDataUrl}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={(dataUrl) => (iconDialog ? handleUploadClassificationIcon(iconDialog.axisKey, iconDialog.option, dataUrl) : Promise.resolve("분류 아이콘 대상을 찾을 수 없습니다."))}
      />
    </>
  )
}
