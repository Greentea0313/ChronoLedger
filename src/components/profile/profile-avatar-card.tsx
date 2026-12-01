"use client"

import { useEffect, useRef, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { useOnlineStatus } from "@/lib/use-online-status"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import { preparePersonalImageBlob } from "@/lib/image-resizer"
import { deleteProfileAvatar, downloadProfileAvatar, uploadProfileAvatar } from "@/lib/storage-upload"

export function ProfileAvatarCard() {
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const userId = user?.id
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [hasCustom, setHasCustom] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null)
  // Tracks only a locally created fallback Blob URL (never a shared cache URL from downloadProfileAvatar).
  const localPreviewUrlRef = useRef<string | null>(null)

  const clearLocalPreviewUrl = () => {
    if (localPreviewUrlRef.current) {
      URL.revokeObjectURL(localPreviewUrlRef.current)
      localPreviewUrlRef.current = null
    }
  }

  useEffect(() => () => clearLocalPreviewUrl(), [])

  // The downloaded URL belongs to the shared user-icons cache (Topbar shows the same one), so it is never revoked here.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    downloadProfileAvatar(userId)
      .then((next) => {
        if (cancelled) return
        clearLocalPreviewUrl()
        setPreviewUrl(next)
        setHasCustom(next !== null)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [userId])

  // R81/R122: the blob is either 256x256 WebP or GIF from the shared image dialog; returns error text (null = saved).
  const handleRegister = async (blob: Blob): Promise<string | null> => {
    if (!userId) return "로그인이 필요합니다."
    setIsBusy(true)
    setMessage(null)
    try {
      await uploadProfileAvatar(userId, blob)
      clearLocalPreviewUrl()
      const cachedUrl = await downloadProfileAvatar(userId).catch(() => null)
      if (cachedUrl) {
        setPreviewUrl(cachedUrl)
      } else {
        const localUrl = URL.createObjectURL(blob)
        localPreviewUrlRef.current = localUrl
        setPreviewUrl(localUrl)
      }
      setHasCustom(true)
      setMessage({ kind: "success", text: "프로필 사진을 변경했습니다." })
      return null
    } catch (cause: unknown) {
      return cause instanceof Error ? cause.message : "프로필 사진을 변경하지 못했습니다."
    } finally {
      setIsBusy(false)
    }
  }

  const handleRemove = async () => {
    if (!userId) return
    setIsBusy(true)
    setMessage(null)
    try {
      await deleteProfileAvatar(userId)
      clearLocalPreviewUrl()
      setPreviewUrl(null)
      setHasCustom(false)
      setMessage({ kind: "success", text: "직접 올린 사진을 삭제했습니다. 기본 프로필 사진이 표시됩니다." })
    } catch (cause: unknown) {
      setMessage({ kind: "error", text: cause instanceof Error ? cause.message : "사진을 삭제하지 못했습니다." })
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>프로필 사진</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="현재 프로필 사진" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <p className="text-sm text-content-secondary">직접 올린 사진이 없습니다. Google 프로필 사진 또는 이름 첫 글자가 표시됩니다.</p>
        )}
        <Button type="button" variant="outline" className="min-h-[44px]" disabled={isBusy || !isOnline} onClick={() => setIsDialogOpen(true)}>
          {previewUrl ? "사진 변경" : "사진 선택"}
        </Button>
        <p className="text-xs text-content-secondary">URL·붙여넣기·파일(PNG, JPG, WebP 5MB 이하 · GIF 2MB 이하)로 등록함.</p>
        {hasCustom && (
          <Button type="button" variant="outline" disabled={isBusy || !isOnline} onClick={() => void handleRemove()}>
            직접 올린 사진 삭제
          </Button>
        )}
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-danger" : "text-sm text-success"}>
            {message.text}
          </p>
        )}
      </CardContent>
      <ImageSourceDialog<Blob>
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        title="프로필 사진 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록합니다. PNG·JPG·WebP는 256×256 WebP로 변환되고 GIF(2MB 초과 시 자동 압축)·MP4(15MB·15초 이하)는 GIF로 저장됩니다."
        allowGif
        convert={async (file) => (await preparePersonalImageBlob(file)).blob}
        previewSrc={(blob) => URL.createObjectURL(blob)}
        onRegister={handleRegister}
      />
    </Card>
  )
}
