import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { getKstToday } from "@/lib/dashboard-date"
import {
  EMPTY_CATALOG_PLACEHOLDER_ID,
  getPublicCatalog,
  getSiteUrl,
  getStaticGameIds,
  groupSchedulesByScope,
  isEmptyCatalogAllowed,
  resolveOgImage,
} from "@/lib/public-catalog"
import { PublicGameSchedules } from "./public-game-schedules"

// P1: 빌드 시점에 전체 게임 페이지를 만들고, 이후 추가된 게임은 다음 배포 때 생긴다.
export const dynamicParams = false

interface PageProps {
  params: { gameId: string }
}

export async function generateStaticParams() {
  const { games } = await getPublicCatalog()
  return getStaticGameIds({ games }).map((gameId) => ({ gameId }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const catalog = await getPublicCatalog()
  const game = catalog.games.find((item) => item.id === params.gameId)
  if (!game) return { title: "게임을 찾을 수 없음 | 가챠노트" }
  const groups = groupSchedulesByScope(catalog.schedulesByGame.get(game.id) ?? [], getKstToday())
  const title = `${game.name} 픽업·버전 일정 | 가챠노트`
  const description = `${game.name}의 진행 중 일정 ${groups.ongoing.length}건, 예정 일정 ${groups.upcoming.length}건을 한눈에 확인하세요.`
  const site = getSiteUrl()
  // R116-REV-001: without a site URL a relative image would be published as `localhost`, so it is left out.
  const image = resolveOgImage(game.default_icon_url)
  const images = site || image.startsWith("https://") ? [image] : undefined
  return {
    title,
    description,
    ...(site ? { metadataBase: new URL(site), alternates: { canonical: `${site}/games/${game.id}` } } : {}),
    openGraph: { title, description, type: "website", images },
  }
}

export default async function PublicGamePage({ params }: PageProps) {
  const catalog = await getPublicCatalog()
  const game = catalog.games.find((item) => item.id === params.gameId)
  if (!game) {
    // CI 옵트아웃 빌드의 자리표시 경로만 빈 안내를 그린다. 그 밖의 없는 게임은 404다.
    if (isEmptyCatalogAllowed() && params.gameId === EMPTY_CATALOG_PLACEHOLDER_ID) {
      return <main className="mx-auto max-w-3xl px-4 py-8 text-content-secondary">공개 게임 데이터를 불러오지 못한 빌드입니다.</main>
    }
    notFound()
  }
  const schedules = catalog.schedulesByGame.get(game.id) ?? []
  const characterNames: Record<string, string> = {}
  schedules.forEach((schedule) => {
    ;(schedule.pickup_character_ids ?? []).forEach((id) => {
      const name = catalog.characterNames.get(id)
      if (name) characterNames[id] = name
    })
  })

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-content">
      <nav aria-label="경로" className="text-sm text-content-secondary">
        <Link href="/games" className="underline-offset-4 hover:underline">
          게임 일정
        </Link>
      </nav>
      <header>
        <h1 className="text-2xl font-bold text-primary">{game.name} 픽업·버전 일정</h1>
        <p className="mt-1 text-sm text-content-secondary">공식 일정만 보여 줍니다.</p>
      </header>
      <PublicGameSchedules
        gameId={game.id}
        gameName={game.name}
        initialSchedules={schedules}
        initialCharacterNames={characterNames}
        initialToday={getKstToday()}
      />
    </main>
  )
}
