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
  | { status: "redirect_link"; url: string }
  | { status: "fallback_app" }

function navigateToTarget(mode: "replace" | "assign", targetUrl: string): void {
  if (typeof window === "undefined") return
  try {
    if (mode === "replace") {
      window.location.replace(targetUrl)
    } else {
      window.location.assign(targetUrl)
    }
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
        navigateToTarget("assign", GALAXY_STORE_APP_SCHEME)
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
          setState({ status: "redirect_link", url: candidate })
          navigateToTarget("replace", candidate)
          return
        }
      } catch {
        if (cancelled) return
      }

      setState({ status: "fallback_app" })
      navigateToTarget("assign", GALAXY_STORE_APP_SCHEME)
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

  if (state.status === "redirect_link") {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="border-line text-content">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ExternalLink className="h-5 w-5 text-primary" aria-hidden="true" />
              갤럭시 스토어 출석체크로 이동 중
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-content-secondary">
              등록해 둔 주간 출석체크 페이지로 이동하고 있습니다. 자동으로 열리지 않으면 아래 버튼을 눌러 열어 주세요.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a href={state.url} rel="noopener noreferrer">
                  출석체크 페이지 열기
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/settings">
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
              <Link href="/dashboard/settings">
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
