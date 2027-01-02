import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PublicStartActions } from "@/components/public/public-start-actions"
import { PublicTopbar } from "@/components/public/public-topbar"
import { GameIcon } from "@/components/ui/game-icon"
import {
  EMPTY_CATALOG_PLACEHOLDER_ID,
  getPublicCatalog,
  getPickupNames,
  getSiteUrl,
  getStaticGameIds,
  groupSchedulesByScope,
  isEmptyCatalogAllowed,
  resolveOgImage,
  type PublicCharacters,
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
  const { ongoing } = groupSchedulesByScope(catalog.schedulesByGame.get(game.id) ?? [], new Date())
  const pickupNames = getPickupNames(ongoing.filter((schedule) => schedule.schedule_type === "PICKUP"), catalog.characters)
  const title = `${game.name} 픽업·버전 일정 | 가챠노트`
  // R185-10: no counts here. Search results keep this text long after the build day.
  const description = `${game.name} 공식 픽업·버전 일정의 시작일과 종료일을 한국 시간으로 확인하세요.${
    pickupNames.length > 0 ? ` 진행 중 픽업: ${pickupNames.slice(0, 3).join(", ")}` : ""
  }`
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
  const characters: PublicCharacters = {}
  schedules.forEach((schedule) => {
    ;(schedule.pickup_character_ids ?? []).forEach((id) => {
      if (catalog.characters[id]) characters[id] = catalog.characters[id]
    })
  })

  return (
    <>
      <PublicTopbar showListLink />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 text-content">
        <header className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-line">
              <GameIcon src={game.default_icon_url} priority />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-primary sm:text-2xl">{game.name} 픽업·버전 일정</h1>
              <p className="mt-0.5 text-sm text-content-secondary">공식 일정 · 한국 시간 기준</p>
            </div>
          </div>
          <PublicStartActions gameId={game.id} />
        </header>
        <PublicGameSchedules
          gameId={game.id}
          gameName={game.name}
          initialSchedules={schedules}
          initialCharacters={characters}
          initialNow={new Date().toISOString()}
        />
      </main>
    </>
  )
}
