"use client"

import dynamic from "next/dynamic"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

// R149 D9: 게이트가 꺼진 사용자는 새 소식 청크(데이터 포함)를 받지 않음.
const ReleaseNewsHost = dynamic(
  () => import("@/components/release-news/release-news-host").then((mod) => mod.ReleaseNewsHost),
  { ssr: false },
)

/** R177 새 소식 진입점. 베타 기능 게이트 안에서만 목록·점 상태를 마운트함. */
export function ReleaseNewsMount({ onNewsChange }: { onNewsChange: (hasNews: boolean) => void }) {
  return (
    <BetaFeatureGate feature="release-news">
      <ReleaseNewsHost onNewsChange={onNewsChange} />
    </BetaFeatureGate>
  )
}
