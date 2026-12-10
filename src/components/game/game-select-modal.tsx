"use client"

import { useState, useEffect, useCallback } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import { supabase } from "@/lib/supabase/client"
import { useOnlineStatus } from "@/lib/use-online-status"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import { useAuth } from "@/lib/auth-context"
import { resizeImageToWebP } from "@/lib/image-resizer"
import { uploadUserIcon } from "@/lib/storage-upload"
import { ImagePlus, Plus, Loader2 } from "lucide-react"

interface Game {
  id: string
  name: string
}

export function GameSelectModal({
  onGameAdded,
  triggerText = "구독 추가",
  className,
}: {
  onGameAdded: () => void
  triggerText?: string
  className?: string
}) {
  const isOnline = useOnlineStatus()
  const { user } = useAuth()
  const userId = user?.id
  const [isOpen, setIsOpen] = useState(false)
  const [games, setGames] = useState<Game[]>([])
  const [isLoadingGames, setIsLoadingGames] = useState(false)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  // R81: the custom icon is converted to a 256x256 WebP by the shared dialog and uploaded when the game is added.
  const [iconBlob, setIconBlob] = useState<Blob | null>(null)
  const [iconPreviewUrl, setIconPreviewUrl] = useState<string | null>(null)
  const [isIconDialogOpen, setIsIconDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resetState = () => {
    setSelectedGame(null)
    setIconBlob(null)
    setError(null)
  }

  // Object URL of the chosen icon for the small preview; revoked when replaced or cleared.
  useEffect(() => {
    if (!iconBlob) {
      setIconPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(iconBlob)
    setIconPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [iconBlob])

  // user 객체 대신 user?.id에 의존해, 세션 갱신으로 참조만 바뀔 때 목록 재조회·입력 초기화가 일어나지 않게 한다
  const fetchGames = useCallback(async () => {
    if (!userId) {
      setGames([])
      setError("로그인이 필요합니다.")
      return
    }

    setIsLoadingGames(true)
    setError(null)
    try {
      const [gamesResult, subscriptionsResult] = await Promise.all([
        supabase.from("games").select("id, name").order("name"),
        supabase.from("user_games").select("game_id").eq("user_id", userId),
      ])
      if (gamesResult.error) throw gamesResult.error
      if (subscriptionsResult.error) throw subscriptionsResult.error

      const subscribedGameIds = new Set((subscriptionsResult.data ?? []).map((row) => row.game_id))
      setGames((gamesResult.data ?? []).filter((game) => !subscribedGameIds.has(game.id)))
    } catch {
      setGames([])
      setError("등록 가능한 게임 목록을 불러오지 못했습니다.")
    } finally {
      setIsLoadingGames(false)
    }
  }, [userId])

  useEffect(() => {
    if (isOpen) {
      resetState()
      void fetchGames()
    }
  }, [fetchGames, isOpen])

  const handleSubmit = async () => {
    if (!user || !selectedGame) return
    if (isOffline()) {
      setError(OFFLINE_WRITE_MESSAGE)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // 1. 커스텀 아이콘이 등록된 경우: 다이얼로그에서 이미 256x256 WebP로 변환됨 → Storage 업로드
      if (iconBlob) {
        await uploadUserIcon(user.id, selectedGame.id, iconBlob)
      }

      // 2. 내 게임(user_games) 목록에 구독 정보 등록
      const { error: insertError } = await supabase
        .from("user_games")
        .insert({
          user_id: user.id,
          game_id: selectedGame.id,
        })

      if (insertError) {
        // 이미 등록된 게임일 경우 (유니크 제약 조건 위반)
        if (insertError.code === '23505') {
          throw new Error("이미 내 목록에 등록된 게임입니다.")
        }
        throw insertError
      }

      setIsOpen(false)
      onGameAdded() // 부모 컴포넌트(내 게임 목록 화면) 새로고침 트리거
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "알 수 없는 오류"
      setError(`게임 등록 중 오류가 발생했습니다: ${message}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button data-track="btn:game.add" className={className ?? "bg-primary hover:bg-primary-hover text-primary-foreground font-medium"}>
          <Plus className="w-4 h-4 mr-2" /> {triggerText}
        </Button>
      </DialogTrigger>
      <DialogContent className="border-line bg-surface text-content sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>내 게임 등록</DialogTitle>
          <DialogDescription className="text-sm text-content-secondary">
            카탈로그에서 게임을 선택해 내 게임 목록에 추가합니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {!selectedGame ? (
            <div className="space-y-2">
              <p className="text-sm text-content-secondary">카탈로그에서 플레이 중인 게임을 선택하세요.</p>
              <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                {isLoadingGames ? (
                  <p role="status" className="text-sm text-content-muted">게임 목록을 불러오는 중...</p>
                ) : games.map(game => (
                  <Button
                    key={game.id}
                    variant="outline"
                    className="w-full justify-start border-line-control bg-surface-2 text-content hover:bg-surface-3"
                    onClick={() => setSelectedGame(game)}
                  >
                    {game.name}
                  </Button>
                ))}
                {!isLoadingGames && games.length === 0 && !error && <p className="text-sm text-content-muted">등록 가능한 공용 게임이 없습니다.</p>}
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-surface-2 p-3 rounded-md border border-line">
                <span className="font-medium text-content">{selectedGame.name}</span>
                <Button variant="ghost" size="sm" onClick={resetState} className="text-content-secondary hover:text-content">
                  변경
                </Button>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-content">커스텀 아이콘 (선택사항)</label>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    className="w-full border-line-control bg-surface-2 text-content hover:bg-surface-3 justify-start"
                    onClick={() => setIsIconDialogOpen(true)}
                  >
                    {iconPreviewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={iconPreviewUrl} alt="선택한 아이콘 미리보기" width={20} height={20} className="mr-2 h-5 w-5 rounded object-cover" />
                    ) : (
                      <ImagePlus className="w-4 h-4 mr-2 text-content-secondary" />
                    )}
                    <span className="truncate w-48 text-left">
                      {iconBlob ? "아이콘 선택됨 (변경)" : "이미지 선택"}
                    </span>
                  </Button>
                  {iconBlob && (
                    <Button variant="ghost" size="sm" aria-label="선택한 아이콘 제거" onClick={() => setIconBlob(null)}>
                      제거
                    </Button>
                  )}
                </div>
                <p className="text-xs text-content-secondary">설정하지 않으면 시스템 기본 아이콘이 적용됩니다.</p>
              </div>

              {error && <p className="text-sm text-danger">{error}</p>}

              <Button
                className="w-full bg-primary hover:bg-primary-hover text-primary-foreground font-medium"
                onClick={handleSubmit}
                disabled={isLoading || !isOnline}
              >
                {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                {isLoading ? "등록 중..." : "등록 완료"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
      <ImageSourceDialog<Blob>
        open={isIconDialogOpen}
        onOpenChange={setIsIconDialogOpen}
        title="커스텀 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 게임을 추가할 때 저장됨."
        convert={(file) => resizeImageToWebP(file)}
        previewSrc={(blob) => URL.createObjectURL(blob)}
        onRegister={async (blob) => {
          setIconBlob(blob)
          return null
        }}
      />
    </Dialog>
  )
}