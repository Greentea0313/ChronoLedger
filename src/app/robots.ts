import type { MetadataRoute } from "next"
import { getSiteUrl } from "@/lib/public-catalog"

export const dynamic = "force-static"

// P8: 공개 일정 페이지만 허용하고 앱 화면은 검색 대상에서 뺀다.
export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl()
  return {
    rules: { userAgent: "*", allow: ["/games"], disallow: ["/dashboard", "/admin", "/auth"] },
    ...(site ? { sitemap: `${site}/sitemap.xml` } : {}),
  }
}
