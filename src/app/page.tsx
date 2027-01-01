import type { Metadata } from "next"
import Link from "next/link"
import { Bell, CalendarDays, Monitor, Wallet } from "lucide-react"
import { LANDING_REDIRECT_SCRIPT } from "@/components/landing/landing-redirect"
import { getSiteUrl } from "@/lib/public-catalog"
import { isBetaChannel } from "@/lib/app-channel"

const SITE_NAME = "가챠노트"
const TITLE = "가챠노트 — 게임 일정·과금 기록"
const DESCRIPTION = "게임 픽업·버전 일정과 과금 내역을 한곳에서 관리하는 가계부·일정 캘린더"

const FEATURES = [
  {
    icon: CalendarDays,
    title: "일정 캘린더",
    description: "게임별 공식 버전·픽업·복각 일정을 달력과 타임라인으로 한눈에 확인합니다.",
  },
  {
    icon: Wallet,
    title: "과금 가계부",
    description: "예정·확정 지출과 스토어 지갑·포인트·예산을 깔끔하게 기록하고 집계합니다.",
  },
  {
    icon: Bell,
    title: "일정·결제 알림",
    description: "결제 예정일과 관심 일정의 시작·종료를 미리 알려 놓치지 않게 돕습니다.",
  },
  {
    icon: Monitor,
    title: "데스크톱 앱",
    description: "웹과 동일한 데이터를 Windows 데스크톱 앱에서도 빠르게 열람·관리합니다.",
  },
] as const

export async function generateMetadata(): Promise<Metadata> {
  const site = getSiteUrl()
  return {
    title: TITLE,
    description: DESCRIPTION,
    ...(site ? { metadataBase: new URL(site), alternates: { canonical: `${site}/` } } : {}),
    openGraph: { siteName: SITE_NAME, title: TITLE, description: DESCRIPTION, type: "website", images: site ? ["/icons/icon-512.png"] : undefined },
  }
}

/** WebSite structured data: the name Google shows above search results. Needs an absolute home URL. */
function buildSiteNameJsonLd(site: string): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: ["GachaNote", "gacha-note", new URL(site).host],
    url: `${site}/`,
  })
}

export default function RootPage() {
  const site = getSiteUrl()
  return (
    <main className="min-h-screen bg-app text-content">
      <script dangerouslySetInnerHTML={{ __html: LANDING_REDIRECT_SCRIPT }} />
      {site && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildSiteNameJsonLd(site) }} />}
      <div className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
        <header className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">가챠노트</h1>
          <p className="max-w-2xl text-base leading-relaxed text-content-secondary sm:text-lg">
            {DESCRIPTION}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/games"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              게임 일정 둘러보기
            </Link>
            {!isBetaChannel() && (
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-content transition-colors hover:bg-surface-2"
              >
                게스트로 둘러보기
              </Link>
            )}
            <Link
              href="/auth"
              className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-content transition-colors hover:bg-surface-2"
            >
              로그인
            </Link>
          </div>
        </header>

        <section aria-label="핵심 기능" className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-xl border border-line bg-surface p-5 shadow-card"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-surface-2 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-content">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-content-secondary">{description}</p>
            </article>
          ))}
        </section>

        <footer className="border-t border-line pt-6 text-sm text-content-secondary">
          <Link href="/games" className="text-info underline-offset-4 hover:underline">
            지원 게임별 공식 일정 목록 보기
          </Link>
          <Link href="/privacy" className="ml-4 text-info underline-offset-4 hover:underline">
            개인정보 안내
          </Link>
        </footer>
      </div>
    </main>
  )
}
