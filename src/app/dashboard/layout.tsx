'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { unsubscribeCurrentDevicePush } from '@/lib/push-notifications'
import { syncTauriCloseToTray } from '@/lib/tauri-notifications'
import { syncGuestClientPlatform, syncUserClientPlatform } from '@/lib/client-platform'
import { supabase } from '@/lib/supabase/client'
import { AccountDeletionStatusScreen } from '@/components/auth/account-deletion-status'
import { Topbar } from '@/components/layout/topbar'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const {
    user,
    isLoading,
    isAccountDeletionStatusLoading,
    accountDeletionStatus,
  } = useAuth()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  // R119 (B5): Tauri 데스크톱 진입 시 저장된 트레이 숨김 설정을 Rust 상태와 1회 동기화함(웹에서는 no-op).
  useEffect(() => {
    void syncTauriCloseToTray()
  }, [])

  // R135 (P7): 인증된 활성 로그인 유저의 접속 수단을 KST 1일 1회 경량 기록함(게스트·탈퇴대기 제외).
  useEffect(() => {
    if (!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && user?.id) {
      void syncUserClientPlatform(user.id)
    }
  }, [isLoading, isAccountDeletionStatusLoading, accountDeletionStatus, user?.id])

  // R139: 인증 로딩이 끝난 뒤에도 로그인 세션이 없는 게스트 진입만 익명 기기 단위로 KST 1일 1회 기록함.
  useEffect(() => {
    if (!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && !user) {
      void syncGuestClientPlatform()
    }
  }, [isLoading, isAccountDeletionStatusLoading, accountDeletionStatus, user])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    setLogoutError(null)

    try {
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
    <div className="flex min-h-screen flex-col bg-app text-content">
      <Topbar onLogout={handleLogout} isLoggingOut={isLoggingOut} logoutError={logoutError} />

      <main className="flex-1 bg-app p-4 md:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-content">{children}</div>
      </main>
    </div>
  )
}