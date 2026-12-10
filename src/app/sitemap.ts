import type { MetadataRoute } from "next"
import { getPublicCatalog, getSiteUrl, latestUpdatedAt } from "@/lib/public-catalog"

export const dynamic = "force-static"

// P7·P8: 사이트 주소가 없으면 항목을 만들지 않고 경고만 남긴다(빌드 실패 아님).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl()
  if (!site) {
    console.warn("[R116] NEXT_PUBLIC_SITE_URL is not set: sitemap.xml entries and canonical URLs are skipped.")
    return []
  }
  const { games, schedulesByGame } = await getPublicCatalog()
  const entries: MetadataRoute.Sitemap = [{ url: `${site}/` }, { url: `${site}/games` }, { url: `${site}/privacy` }]
  games.forEach((game) => {
    const lastModified = latestUpdatedAt(schedulesByGame.get(game.id) ?? [])
    entries.push({ url: `${site}/games/${game.id}`, ...(lastModified ? { lastModified } : {}) })
  })
  return entries
}
