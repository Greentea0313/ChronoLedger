"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { isBetaChannel } from "@/lib/app-channel"
import { useAuth } from "@/lib/auth-context"
import { saveLandingGame } from "@/lib/game-order-storage"

/** R185-02: entry buttons of a public game page. The guest calendar comes first (user decision U1). */
export function PublicStartActions({ gameId }: { gameId: string }) {
  const { user } = useAuth()

  if (user) {
    return (
      <Button asChild className="w-full sm:w-auto">
        <Link href="/dashboard">내 캘린더 열기</Link>
      </Button>
    )
  }

  const rememberGame = () => saveLandingGame(gameId)
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {/* R149 (G3): the beta channel has no guest mode. */}
      {!isBetaChannel() && (
        <Button asChild>
          <Link href={`/dashboard?game=${gameId}`} onClick={rememberGame}>
            가입 없이 캘린더로 보기
          </Link>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href="/auth" onClick={rememberGame}>
          가입하고 종료 알림 받기
        </Link>
      </Button>
    </div>
  )
}
