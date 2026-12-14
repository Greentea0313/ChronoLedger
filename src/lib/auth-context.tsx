"use client"

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'
import { setupDeepLink } from '@/lib/tauri-auth'
import { clearUserGameOrderStorage } from '@/lib/game-order-storage'
import { clearUserIconCache } from '@/lib/storage-upload'
import {
  ACCOUNT_DELETION_STATUS_TOKEN_KEY,
  fetchAccountDeletionStatus,
  type AccountDeletionStatus,
} from '@/lib/account-deletion'

interface AuthContextType {
  user: User | null
  session: Session | null
  role: string | null
  nickname: string | null
  isLoading: boolean
  /** R149: true while a signed-in user's `users` row (role, nickname) has not been read yet. */
  isProfileLoading: boolean
  isAccountDeletionStatusLoading: boolean
  accountDeletionStatus: AccountDeletionStatus | null
  refreshAccountDeletionStatus: () => Promise<void>
  beginAccountDeletionTracking: (statusToken: string) => void
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  role: null,
  nickname: null,
  isLoading: true,
  isProfileLoading: false,
  isAccountDeletionStatusLoading: true,
  accountDeletionStatus: null,
  refreshAccountDeletionStatus: async () => {},
  beginAccountDeletionTracking: () => {},
  refreshProfile: async () => {},
})

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter()
  const routerRef = useRef(router)
  routerRef.current = router
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [nickname, setNickname] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAccountDeletionStatusLoading, setIsAccountDeletionStatusLoading] = useState(true)
  const [accountDeletionStatus, setAccountDeletionStatus] = useState<AccountDeletionStatus | null>(null)

  // R149 (Carbon P2-1): the id whose profile read has finished, so guards can wait for `role`
  // instead of treating the not-yet-loaded `null` as "not an admin".
  const [profileUserId, setProfileUserId] = useState<string | null>(null)
  const profileRequestRef = useRef(0)

  // Forget the loaded profile whenever the signed-in user goes away or changes, so a later sign-in
  // (even as the same id) waits for a fresh read and a read still in flight cannot write back.
  const resetProfile = useCallback(() => {
    profileRequestRef.current += 1
    setProfileUserId(null)
    setRole(null)
    setNickname(null)
  }, [])

  const fetchProfile = useCallback(async (userId: string) => {
    const requestId = ++profileRequestRef.current
    try {
      const { data, error } = await supabase.from('users').select('role, nickname').eq('id', userId).maybeSingle()
      // Only the latest read may write; an older response for a previous session must not win.
      if (requestId !== profileRequestRef.current) return
      if (data) {
        setRole(data.role)
        setNickname(data.nickname)
      } else if (!error) {
        setRole(null)
        setNickname(null)
      }
      // On a read error the previous values stay, so a failed token-refresh read does not demote an admin.
    } catch (cause: unknown) {
      console.error("프로필을 불러오지 못했습니다:", cause)
    } finally {
      // Finish even on a missing row or an error so the loading state can never hang.
      if (requestId === profileRequestRef.current) setProfileUserId(userId)
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user) await fetchProfile(user.id)
  }, [user, fetchProfile])

  useEffect(() => {
    let mounted = true
    let cleanupDeepLink: (() => void) | null = null

    void setupDeepLink({
      onSuccess: () => {
        routerRef.current.replace("/dashboard")
      },
      onError: (message) => {
        routerRef.current.replace(`/auth?oauthError=${encodeURIComponent(message)}`)
      },
    })
      .then((unlisten) => {
        if (!mounted) {
          unlisten?.()
          return
        }
        cleanupDeepLink = unlisten ?? null
      })
      .catch((error: unknown) => console.error("딥링크 초기화 실패:", error))

    let authEventReceived = false
    let lastUserId: string | null = null
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      authEventReceived = true
      // Drop the signed-out user's local game order/onboarding keys and cached icon Blob URLs.
      if (event === "SIGNED_OUT") {
        if (lastUserId) clearUserGameOrderStorage(lastUserId)
        clearUserIconCache()
      }
      const nextUserId = nextSession?.user?.id ?? null
      if (nextUserId !== lastUserId) resetProfile()
      lastUserId = nextUserId
      setSession(nextSession)
      setUser((prevUser) => {
        const nextUser = nextSession?.user ?? null
        if (!prevUser && !nextUser) return null
        if (
          prevUser &&
          nextUser &&
          prevUser.id === nextUser.id &&
          prevUser.email === nextUser.email &&
          prevUser.updated_at === nextUser.updated_at
        ) {
          return prevUser
        }
        return nextUser
      })
      if (nextSession?.user) fetchProfile(nextSession.user.id)
      else resetProfile()
      if (event === "SIGNED_OUT" || !nextSession?.user) {
        setIsAccountDeletionStatusLoading(false)
      }
      setIsLoading(false)
    })

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        console.error("세션 에러:", error)
        if (!authEventReceived) {
          if (lastUserId) clearUserGameOrderStorage(lastUserId)
          clearUserIconCache()
          lastUserId = null
          setSession(null)
          setUser(null)
          resetProfile()
          setIsAccountDeletionStatusLoading(false)
        }
        return
      }
      if (!authEventReceived) {
        lastUserId = session?.user?.id ?? null
        setSession(session)
        setUser(session?.user ?? null)
        if (session?.user) fetchProfile(session.user.id)
      }
    }).catch((err) => {
      console.error("Supabase 에러:", err)
      if (!authEventReceived) {
        setSession(null)
        setUser(null)
        resetProfile()
        setIsAccountDeletionStatusLoading(false)
      }
    }).finally(() => {
      setIsLoading(false)
    })

    return () => {
      mounted = false
      cleanupDeepLink?.()
      subscription.unsubscribe()
    }
  }, [fetchProfile, resetProfile])

  const refreshAccountDeletionStatus = useCallback(async () => {
    try {
      if (user) {
        const { data, error } = await supabase
          .from("account_deletion_requests")
          .select("status")
          .maybeSingle()

        if (error) {
          console.error("계정 삭제 상태를 확인하지 못했습니다:", error)
        } else if (data) {
          setAccountDeletionStatus(data.status as AccountDeletionStatus)
          return
        }
      }

      const statusToken = window.localStorage.getItem(ACCOUNT_DELETION_STATUS_TOKEN_KEY)
      if (!statusToken) {
        if (!accountDeletionStatus) setAccountDeletionStatus(null)
        return
      }

      const status = await fetchAccountDeletionStatus(statusToken)
      if (status) {
        setAccountDeletionStatus(status)
      } else if (accountDeletionStatus !== "COMPLETED") {
        window.localStorage.removeItem(ACCOUNT_DELETION_STATUS_TOKEN_KEY)
        setAccountDeletionStatus(null)
      }
    } catch (error) {
      console.error("계정 삭제 진행 상태를 확인하지 못했습니다:", error)
    } finally {
      setIsAccountDeletionStatusLoading(false)
    }
  }, [accountDeletionStatus, user])

  const beginAccountDeletionTracking = useCallback((statusToken: string) => {
    window.localStorage.setItem(ACCOUNT_DELETION_STATUS_TOKEN_KEY, statusToken)
    setAccountDeletionStatus("PENDING")
    setIsAccountDeletionStatusLoading(false)
  }, [])

  useEffect(() => {
    if (isLoading) return

    let active = true
    const refresh = async () => {
      if (!active) return
      await refreshAccountDeletionStatus()
    }
    void refresh()
    const interval = window.setInterval(() => {
      if (window.localStorage.getItem(ACCOUNT_DELETION_STATUS_TOKEN_KEY)) {
        void refresh()
      }
    }, 5_000)
    window.addEventListener("focus", refresh)
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNT_DELETION_STATUS_TOKEN_KEY) void refresh()
    }
    window.addEventListener("storage", handleStorage)

    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener("focus", refresh)
      window.removeEventListener("storage", handleStorage)
    }
  }, [isLoading, refreshAccountDeletionStatus])

  const isProfileLoading = user !== null && profileUserId !== user.id

  return (
    <AuthContext.Provider value={{
      user,
      session,
      role,
      nickname,
      isLoading,
      isProfileLoading,
      isAccountDeletionStatusLoading,
      accountDeletionStatus,
      refreshAccountDeletionStatus,
      beginAccountDeletionTracking,
      refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)