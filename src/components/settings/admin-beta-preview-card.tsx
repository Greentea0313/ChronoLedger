"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { setAdminBetaPreview, useAdminBetaPreviewSetting, useCanPreviewBeta } from "@/lib/use-beta-features"

/** R149 D9: production-build admins switch beta preview on this device (off by default). */
export function AdminBetaPreviewCard() {
  const canPreview = useCanPreviewBeta()
  const previewOn = useAdminBetaPreviewSetting()
  if (!canPreview) return null

  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>베타 기능 미리보기 (관리자)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-content-secondary">
          이 기기에서 아직 일반 유저에게 공개하지 않은 베타 기능을 표시합니다. 끄면 일반 유저와 같은 화면으로 돌아갑니다.
        </p>
        <Button
          type="button"
          variant="outline"
          role="switch"
          aria-label="베타 기능 미리보기"
          aria-checked={previewOn}
          onClick={() => setAdminBetaPreview(!previewOn)}
        >
          베타 기능 미리보기: {previewOn ? "켜짐" : "꺼짐"}
        </Button>
      </CardContent>
    </Card>
  )
}
