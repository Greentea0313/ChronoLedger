"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { supabase } from "@/lib/supabase/client"
import { startUsageTracking, stopUsageTracking } from "@/lib/usage-tracker"

/** R146: 설정 > 개인 탭 「사용 통계 수집」 스위치와 수집 고지(명세 §8, D5-A·D9-A). */
export function UsageAnalyticsCard({ userId }: { userId: string }) {
  const [optOut, setOptOut] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isAvailable, setIsAvailable] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null)

  useEffect(() => {
    let isCurrent = true
    setIsLoading(true)
    void Promise.resolve(
      supabase.from("users").select("usage_analytics_opt_out").eq("id", userId).maybeSingle(),
    )
      .then(({ data, error }) => {
        if (!isCurrent) return
        if (error) {
          // 42703: 마이그레이션 미적용(열 없음) → 토글을 사용할 수 없음.
          setIsAvailable(false)
          if (error.code !== "42703") setMessage({ kind: "error", text: "사용 통계 설정을 불러오지 못했습니다." })
          return
        }
        setOptOut(data?.usage_analytics_opt_out === true)
        setIsAvailable(true)
      })
      .catch(() => {
        if (isCurrent) setMessage({ kind: "error", text: "사용 통계 설정을 불러오지 못했습니다." })
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [userId])

  const collecting = !optOut

  const handleToggle = async () => {
    if (isSaving || isLoading || !isAvailable) return
    if (isOffline()) {
      setMessage({ kind: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    const nextOptOut = collecting
    setIsSaving(true)
    setMessage(null)
    try {
      const { error } = await supabase.rpc("set_usage_analytics_opt_out", { p_opt_out: nextOptOut })
      if (error) throw error
      setOptOut(nextOptOut)
      if (nextOptOut) {
        stopUsageTracking()
        setMessage({ kind: "success", text: "사용 통계 수집을 껐고 저장된 내 사용 통계를 삭제했습니다." })
      } else {
        void startUsageTracking(userId)
        setMessage({ kind: "success", text: "사용 통계 수집을 켰습니다." })
      }
    } catch {
      setMessage({ kind: "error", text: "사용 통계 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>사용 통계 수집</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-content-secondary">
          서비스 개선을 위해 앱 안에서 어떤 화면·탭을 열었는지, 화면에 머문 시간, 주요 버튼을 누른 횟수를 접속 수단(웹·데스크톱·모바일 앱)별로 하루 단위로 모아 저장함. 입력한 금액·메모·게임 정보와 IP·기기 고유 식별정보는 수집하지 않음. 계정과 연결된 기록은 90일 뒤 자동 삭제되며, 계정 탈퇴 처리 완료 시 함께 영구 삭제됨. 설정에서 언제든 수집을 끌 수 있음.
        </p>
        <p className="text-sm text-content-secondary">
          수집을 끄면 지금까지 저장된 내 사용 통계가 즉시 모두 삭제됨. 다시 켜면 그때부터 새로 모으기 시작함.
        </p>
        <Button
          type="button"
          variant="outline"
          role="switch"
          aria-label="사용 통계 수집"
          aria-checked={collecting}
          onClick={() => void handleToggle()}
          disabled={isLoading || !isAvailable || isSaving}
        >
          사용 통계 수집: {collecting ? "켜짐" : "꺼짐"}
        </Button>
        {!isLoading && !isAvailable && !message && (
          <p className="text-xs text-content-secondary">DB 업데이트(R146) 적용 후 사용할 수 있음.</p>
        )}
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-danger" : "text-sm text-success"}>
            {message.text}
          </p>
        )}
        <p className="text-xs text-content-secondary">
          <Link href="/privacy" className="text-info underline-offset-4 hover:underline">
            개인정보 안내 보기
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
