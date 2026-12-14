'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { unsubscribeCurrentDevicePush } from '@/lib/push-notifications'
import { syncTauriCloseToTray } from '@/lib/tauri-notifications'
import { syncGuestClientPlatform, syncUserClientPlatform } from '@/lib/client-platform'
import { supabase } from '@/lib/supabase/client'
import { isBetaChannel } from '@/lib/app-channel'
import { signOutFromBeta } from '@/lib/beta-guard'
import { flushUsageNow, startUsageTracking, stopUsageTracking, trackScreen } from '@/lib/usage-tracker'
import { getUsageScreenKey } from '@/lib/usage-screens'
import { AccountDeletionStatusScreen } from '@/components/auth/account-deletion-status'
import { Topbar } from '@/components/layout/topbar'
import { GuidedTourMount } from '@/components/tour/guided-tour-mount'
import { GuidedTourProvider } from '@/components/tour/guided-tour-provider'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const {
    user,
    role,
    isLoading,
    isProfileLoading,
    isAccountDeletionStatusLoading,
    accountDeletionStatus,
  } = useAuth()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  // R149 (G1): the beta channel admits only a signed-in admin whose profile read has finished.
  // Until then nothing below mounts and no platform/usage write fires; guests and non-admins leave.
  const isBeta = isBetaChannel()
  const isBetaBlocked = isBeta && (!user || isProfileLoading || role !== 'admin')
  const betaEjectStartedRef = useRef(false)

  useEffect(() => {
    if (!isBeta || isLoading || accountDeletionStatus) return
    if (!user) {
      // After our own beta sign-out the eject path owns the redirect (keeps `?betaDenied=1`).
      if (!betaEjectStartedRef.current) router.replace('/auth')
      return
    }
    if (isProfileLoading || role === 'admin' || betaEjectStartedRef.current) return
    betaEjectStartedRef.current = true
    void signOutFromBeta().then((path) => router.replace(path))
  }, [isBeta, isLoading, accountDeletionStatus, user, isProfileLoading, role, router])

  // R119 (B5): Tauri 데스크톱 진입 시 저장된 트레이 숨김 설정을 Rust 상태와 1회 동기화함(웹에서는 no-op).
  useEffect(() => {
    void syncTauriCloseToTray()
  }, [])

  // R135 (P7): 인증된 활성 로그인 유저의 접속 수단을 KST 1일 1회 경량 기록함(게스트·탈퇴대기 제외).
  useEffect(() => {
    if (isBetaBlocked) return
    if (!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && user?.id) {
      void syncUserClientPlatform(user.id)
    }
  }, [isBetaBlocked, isLoading, isAccountDeletionStatusLoading, accountDeletionStatus, user?.id])

  // R139: 인증 로딩이 끝난 뒤에도 로그인 세션이 없는 게스트 진입만 익명 기기 단위로 KST 1일 1회 기록함.
  useEffect(() => {
    if (isBeta) return
    if (!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && !user) {
      void syncGuestClientPlatform()
    }
  }, [isBeta, isLoading, isAccountDeletionStatusLoading, accountDeletionStatus, user])

  // R146: 사용 통계 수집기는 R135와 같은 조건(인증 완료·탈퇴 대기 아님·로그인)에서만 시작하고 조건이 깨지면 버퍼를 폐기하고 정지함.
  useEffect(() => {
    if (isBetaBlocked || isLoading || isAccountDeletionStatusLoading || accountDeletionStatus || !user?.id) return
    void startUsageTracking(user.id)
    return () => stopUsageTracking()
  }, [isBetaBlocked, isLoading, isAccountDeletionStatusLoading, accountDeletionStatus, user?.id])

  // R146: 경로는 고정 별칭으로만 바꿔 기록함(동적 세그먼트·쿼리 수집 금지).
  useEffect(() => {
    const screenKey = getUsageScreenKey(pathname)
    if (screenKey) trackScreen(screenKey)
  }, [pathname])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    setLogoutError(null)

    try {
      // R146: 로그아웃 직전에 한해 남은 사용 통계를 1회 보내 봄(실패해도 로그아웃은 계속 진행함).
      try {
        await flushUsageNow()
      } catch {
        // 손실 허용 통계이므로 무시함.
      }
      await unsubscribeCurrentDevicePush()
      const { error } = await supabase.auth.signOut()
      if (error) {
        setLogoutError(`로그아웃하지 못했습니다: ${error.message}`)
        return
      }
      router.replace('/auth')
    } catch (cause: unknown) {
      const description = cause instanceof Error ? cause.message : String(cause)
      setLogoutError(`로그아웃 중 오류가 발생했습니다: ${description}`)
    } finally {
      setIsLoggingOut(false)
    }
  }

  const hasMountedChildren = useRef(false)

  if (accountDeletionStatus) {
    return <AccountDeletionStatusScreen />
  }

  if (isBetaBlocked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-app text-content">
        <p role="status">베타 접근 권한 확인 중...</p>
      </main>
    )
  }

  if (!hasMountedChildren.current) {
    if (isLoading || isAccountDeletionStatusLoading) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-app text-content">
          <p role="status">인증 확인 중...</p>
        </main>
      )
    }
    hasMountedChildren.current = true
  }

  return (
    <GuidedTourProvider>
      <div className="flex min-h-screen flex-col bg-app text-content">
        <Topbar onLogout={handleLogout} isLoggingOut={isLoggingOut} logoutError={logoutError} />

        <main className="flex-1 bg-app p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-content">{children}</div>
        </main>
      </div>
      <GuidedTourMount userId={user?.id ?? null} />
    </GuidedTourProvider>
  )
}