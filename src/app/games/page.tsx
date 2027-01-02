import type { Metadata } from "next"
import Link from "next/link"
import { PublicTopbar } from "@/components/public/public-topbar"
import { getPublicCatalog, getSiteUrl, groupSchedulesByScope, type PublicCharacters } from "@/lib/public-catalog"
import { PublicGameList } from "./public-game-list"

const TITLE = "게임 일정·픽업 정보 | 가챠노트"
const DESCRIPTION = "가챠노트가 모은 게임별 공식 버전·픽업 일정을 한곳에서 확인하세요."

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteUrl()
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...(site ? { metadataBase: new URL(site), alternates: { canonical: `${site}/games` } } : {}),
    openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: site ? ["/icons/icon-512.png"] : undefined },
  }
}

export default async function PublicGamesPage() {
  const { games, schedulesByGame, characters } = await getPublicCatalog()
  const now = new Date()
  // Only schedules that have not ended reach the page; the list never shows past ones.
  const schedules = games.flatMap((game) => {
    const { ongoing, upcoming } = groupSchedulesByScope(schedulesByGame.get(game.id) ?? [], now)
    return [...ongoing, ...upcoming]
  })
  const listCharacters: PublicCharacters = {}
  schedules.forEach((schedule) => {
    ;(schedule.pickup_character_ids ?? []).forEach((id) => {
      if (characters[id]) listCharacters[id] = characters[id]
    })
  })

  return (
    <>
      <PublicTopbar />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-content">
        <header>
          <h1 className="text-2xl font-bold text-primary">게임 일정</h1>
          <p className="mt-1 text-sm text-content-secondary">{DESCRIPTION}</p>
        </header>
        <PublicGameList
          games={games}
          initialSchedules={schedules}
          initialCharacters={listCharacters}
          initialNow={now.toISOString()}
        />
        <p className="text-sm text-content-secondary">
          <Link href="/auth" className="text-info underline-offset-4 hover:underline">
            가챠노트에서 과금·일정 관리하기
          </Link>
        </p>
      </main>
    </>
  )
}
