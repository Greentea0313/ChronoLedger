"use client"

import dynamic from "next/dynamic"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

// R149 D9: 게이트가 꺼진 사용자는 투어 청크를 받지 않음. 로더를 게이트 안쪽에 둬 청크 로드 실패도 게이트 ErrorBoundary가 잡음.
const GuidedTourHost = dynamic(
  () => import("@/components/tour/guided-tour-host").then((mod) => mod.GuidedTourHost),
  { ssr: false },
)

/** R148 투어 진입점. 베타 기능 게이트 안에서만 투어 호스트를 마운트함. */
export function GuidedTourMount({ userId }: { userId: string | null }) {
  return (
    <BetaFeatureGate feature="guided-tour">
      <GuidedTourHost userId={userId} />
    </BetaFeatureGate>
  )
}
