"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getAppVersion } from "@/lib/app-version"
import { setReleaseNewsOpen } from "@/lib/release-news-store"

/** R177: 설정 → 개인 탭 「앱 정보」. 호출부가 `release-news` 베타 게이트로 감쌈. */
export function AppInfoCard() {
  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>앱 정보</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-content-secondary">현재 버전 {getAppVersion()}</p>
        <Button type="button" variant="outline" onClick={() => setReleaseNewsOpen(true)}>
          새 소식 보기
        </Button>
      </CardContent>
    </Card>
  )
}
