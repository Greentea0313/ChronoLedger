"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink, Settings, Smartphone } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import {
  GALAXY_STORE_APP_SCHEME,
  GALAXY_STORE_WEB_FALLBACK_URL,
  isValidGalaxyStoreAttendanceUrl,
} from "@/lib/push-notifications"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

type BridgeState =
  | { status: "loading" }
  | { status: "saved_link"; url: string }
  | { status: "fallback_app" }

function openGalaxyStoreApp(): void {
  if (typeof window === "undefined") return
  try {
    window.location.assign(GALAXY_STORE_APP_SCHEME)
  } catch {
    // Ignore navigation errors in restricted browser/test environments; manual fallback buttons remain available.
  }
}

export default function OpenGalaxyStorePage() {
  const { user, isLoading: isAuthLoading } = useAuth()
  const [state, setState] = useState<BridgeState>({ status: "loading" })

  useEffect(() => {
    if (isAuthLoading) return

    let cancelled = false

    const resolveTarget = async () => {
      if (!user?.id) {
        if (cancelled) return
        setState({ status: "fallback_app" })
        openGalaxyStoreApp()
        return
      }

      try {
        const { data, error } = await supabase
          .from("notification_settings")
          .select("galaxy_store_attendance_url")
          .eq("user_id", user.id)
          .maybeSingle()

        if (cancelled) return

        const candidate = !error ? data?.galaxy_store_attendance_url : null
        if (isValidGalaxyStoreAttendanceUrl(candidate)) {
          // R119 A10-R1: no automatic redirect. Samsung share links open the in-app attendance page via an
          // intent:// launch that Chrome only allows after a user gesture, so the user taps the button instead.
          setState({ status: "saved_link", url: candidate })
          return
        }
      } catch {
        if (cancelled) return
      }

      setState({ status: "fallback_app" })
      openGalaxyStoreApp()
    }

    void resolveTarget()
    return () => {
      cancelled = true
    }
  }, [isAuthLoading, user?.id])

  if (state.status === "loading") {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="border-line text-content">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
              갤럭시 스토어 연결 준비 중
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p role="status" className="text-sm text-content-secondary">
              등록된 주간 출석체크 링크를 확인하고 있습니다...
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (state.status === "saved_link") {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="border-line text-content">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ExternalLink className="h-5 w-5 text-primary" aria-hidden="true" />
              갤럭시 스토어 출석체크
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-content-secondary">
              아래 버튼을 누르면 등록해 둔 주간 출석체크가 갤럭시 스토어 앱에서 열립니다.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="lg">
                <a href={state.url} rel="noopener noreferrer">
                  출석체크 열기
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/settings?tab=notifications">
                  <Settings className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  알림 설정으로 이동
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card className="border-line text-content">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            갤럭시 스토어 열기
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-content-secondary">
            등록된 주간 출석체크 링크가 없어 갤럭시 스토어 앱 실행을 시도했습니다. 앱이 자동으로 열리지 않거나 지원하지 않는 기기라면 아래 버튼을 이용해 주세요.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href={GALAXY_STORE_APP_SCHEME}>갤럭시 스토어 앱 열기</a>
            </Button>
            <Button asChild variant="outline">
              <a href={GALAXY_STORE_WEB_FALLBACK_URL} rel="noopener noreferrer">
                갤럭시 스토어 웹 열기
              </a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/settings?tab=notifications">
                <Settings className="mr-1.5 h-4 w-4" aria-hidden="true" />
                알림 설정에서 주간 링크 등록
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
