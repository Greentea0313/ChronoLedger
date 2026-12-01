import type { Metadata } from "next"
import Link from "next/link"
import { getKstToday } from "@/lib/dashboard-date"
import { getPublicCatalog, getSiteUrl, groupSchedulesByScope } from "@/lib/public-catalog"

const TITLE = "게임 일정·픽업 정보 | ChronoLedger"
const DESCRIPTION = "ChronoLedger가 모은 게임별 공식 버전·픽업 일정을 한곳에서 확인하세요."

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteUrl()
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...(site ? { metadataBase: new URL(site), alternates: { canonical: `${site}/games` } } : {}),
    openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: ["/icons/icon-512.png"] },
  }
}

export default async function PublicGamesPage() {
  const { games, schedulesByGame } = await getPublicCatalog()
  const today = getKstToday()

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-content">
      <header>
        <h1 className="text-2xl font-bold text-primary">게임 일정</h1>
        <p className="mt-1 text-sm text-content-secondary">{DESCRIPTION}</p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {games.map((game) => {
          const groups = groupSchedulesByScope(schedulesByGame.get(game.id) ?? [], today)
          return (
            <li key={game.id}>
              <Link
                href={`/games/${game.id}`}
                className="block rounded-lg border border-line bg-surface p-4 transition-colors hover:bg-surface-2"
              >
                <span className="block text-base font-semibold text-content">{game.name}</span>
                <span className="mt-1 block text-sm text-content-secondary">
                  진행 중 {groups.ongoing.length}건 · 예정 {groups.upcoming.length}건
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-content-secondary">
        <Link href="/auth" className="text-info underline-offset-4 hover:underline">
          ChronoLedger에서 과금·일정 관리하기
        </Link>
      </p>
    </main>
  )
}
