"use client"

import { useCallback, useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import {
  getCurrentDevicePushEndpoint,
  getPushSupportState,
  extractGalaxyStoreUrlFromShareText,
  normalizeAndValidateGalaxyStoreUrl,
  subscribeCurrentDevicePush,
  unsubscribeBrowserPushIfMatching,
  type PushPlatform,
  type PushSupportState,
} from "@/lib/push-notifications"
import { isBetaChannel } from "@/lib/app-channel"
import {
  getTauriCloseToTray,
  getTauriNotificationPermissionState,
  getTauriOsNotificationsEnabled,
  sendTestTauriNotification,
  setTauriCloseToTray,
  setTauriOsNotificationsEnabled,
  syncTauriCloseToTray,
  type TauriPermissionStatus,
} from "@/lib/tauri-notifications"

type SettingKey =
  | "favorite_schedule_start"
  | "favorite_schedule_end_d1"
  | "planned_expense_d1"
  | "expense_due_today"
  | "game_budget_alert"
  | "monthly_report"
  | "galaxy_store_attendance"
  | "request_result"
  | "push_enabled"
type SettingValues = Record<SettingKey, boolean>

interface PushSubscriptionItem {
  id: string
  endpoint: string
  platform: PushPlatform
  user_agent_label: string
  created_at: string
  last_success_at: string | null
}

const DAILY_AND_EVENT_OPTIONS: { key: Exclude<SettingKey, "push_enabled">; label: string; description: string }[] = [
  {
    key: "favorite_schedule_start",
    label: "관심 일정 시작 당일",
    description: "관심 일정으로 등록한 일정이 시작하는 날 오전 9시(KST)에 알림함으로 알려줌. 여러 건이면 N건으로 묶어 1번 알려줌.",
  },
  {
    key: "favorite_schedule_end_d1",
    label: "관심 일정 종료 1일 전",
    description: "관심 일정이 내일 종료되면 오늘 오전 9시(KST)에 알려줌. 여러 건이면 N건으로 묶어 1번 알려줌. 시작일과 종료일이 같은 단일 일정은 제외함.",
  },
  {
    key: "planned_expense_d1",
    label: "예정 지출 결제일 1일 전",
    description: "내일 결제 예정인 지출이 있으면 오늘 오전 9시(KST)에 건수만 요약해 1번 알려줌. 금액과 항목명은 표시하지 않음.",
  },
  {
    key: "expense_due_today",
    label: "오늘 결제 예정",
    description: "오늘 결제 예정인 지출이 있으면 오전 9시(KST)에 요약 알림으로 알려줌. 금액과 항목명은 표시하지 않음.",
  },
  {
    key: "game_budget_alert",
    label: "게임 예산 알림",
    description: "구독 게임의 이번 달 확정 지출이 설정한 월 예산(100%)에 도달하면 알림을 받습니다.",
  },
  {
    key: "monthly_report",
    label: "월간 지출 리포트",
    description: "매월 1일 오전 9시(KST)에 전월 확정 지출 합계·전월 대비 변화·예산 초과 게임 수를 알려줌.",
  },
  {
    key: "galaxy_store_attendance",
    label: "갤럭시 스토어 출석체크",
    description: "매일 오전 9시(KST)에 모바일 기기로 출석체크 알림을 보냄. PC에서는 설정과 주간 링크 편집만 가능함.",
  },
  {
    key: "request_result",
    label: "요청 처리 결과 알림",
    description: "요청 승인·반려 및 건의 답변 시 웹 푸시 알림을 받습니다. (앱 내 알림함에는 항상 표시됨)",
  },
]

const DEFAULT_VALUES: SettingValues = {
  favorite_schedule_start: true,
  favorite_schedule_end_d1: true,
  planned_expense_d1: true,
  expense_due_today: true,
  game_budget_alert: true,
  monthly_report: true,
  galaxy_store_attendance: false,
  request_result: true,
  push_enabled: false,
}

const BASE_SETTINGS_COLUMNS = "favorite_schedule_start, favorite_schedule_end_d1, planned_expense_d1, request_result, push_enabled"
const EXTENDED_SETTINGS_COLUMNS =
  "favorite_schedule_start, favorite_schedule_end_d1, planned_expense_d1, expense_due_today, request_result, push_enabled"

// R114: 게임 예산·월간 리포트 토글 열. 없으면(마이그레이션 미적용) 두 토글을 숨긴다.
const R114_SETTINGS_COLUMNS = `${EXTENDED_SETTINGS_COLUMNS}, game_budget_alert, monthly_report`
const R114_SETTING_KEYS: readonly SettingKey[] = ["game_budget_alert", "monthly_report"]

// R119: 갤럭시 스토어 출석체크 토글 및 주간 링크 열. 없으면(마이그레이션 미적용) 해당 영역만 숨긴다.
const R119_SETTINGS_COLUMNS = `${R114_SETTINGS_COLUMNS}, galaxy_store_attendance, galaxy_store_attendance_url`

const MIGRATION_PENDING_MESSAGE = "DB 업데이트(R39) 적용 후 알림 설정을 저장할 수 있습니다."
const PUSH_MIGRATION_PENDING_MESSAGE = "DB 업데이트(R96) 적용 후 웹 푸시 기기를 관리할 수 있습니다."

const PLATFORM_LABELS: Record<PushPlatform, string> = {
  web: "웹",
  ios_pwa: "iOS PWA",
  android_pwa: "Android PWA",
}

const TAURI_PERMISSION_LABELS: Record<TauriPermissionStatus, string> = {
  granted: "허용됨",
  denied: "차단됨",
  prompt: "권한 필요",
  not_tauri: "권한 필요",
}

function isMissingTableOrFunction(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42P01" || code === "PGRST205" || code === "42883" || code === "PGRST202"
}

function isMissingColumn(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42703" || code === "PGRST204"
}

function formatKstDate(value: string | null): string {
  if (!value) return "없음"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "없음"
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function readNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported"
  return window.Notification.permission
}

/** Notification settings, Galaxy Store attendance link, Web Push devices & Tauri desktop controls (R39 + R96 + R119). */
export function NotificationSettingsCard({ userId }: { userId: string }) {
  const [values, setValues] = useState<SettingValues>(DEFAULT_VALUES)
  const [isLoading, setIsLoading] = useState(true)
  const [isAvailable, setIsAvailable] = useState(true)
  const [isExpenseDueTodayAvailable, setIsExpenseDueTodayAvailable] = useState(true)
  const [isGameBudgetSettingsAvailable, setIsGameBudgetSettingsAvailable] = useState(true)
  const [isGalaxyAttendanceAvailable, setIsGalaxyAttendanceAvailable] = useState(true)
  const [savingKey, setSavingKey] = useState<SettingKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [savedGalaxyUrl, setSavedGalaxyUrl] = useState<string | null>(null)
  const [galaxyUrlInput, setGalaxyUrlInput] = useState("")
  const [isSavingGalaxyUrl, setIsSavingGalaxyUrl] = useState(false)
  const [galaxyUrlMessage, setGalaxyUrlMessage] = useState<string | null>(null)
  const [galaxyUrlError, setGalaxyUrlError] = useState<string | null>(null)

  const [supportState, setSupportState] = useState<PushSupportState>("unsupported")
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported")
  const [subscriptions, setSubscriptions] = useState<PushSubscriptionItem[]>([])
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null)
  const [isPushTableAvailable, setIsPushTableAvailable] = useState(true)
  const [isSubscribing, setIsSubscribing] = useState(false)
  const [removingSubId, setRemovingSubId] = useState<string | null>(null)
  const [pushMessage, setPushMessage] = useState<string | null>(null)
  const [pushError, setPushError] = useState<string | null>(null)

  const [tauriOsNotificationsEnabled, setTauriOsNotificationsEnabledState] = useState(true)
  const [tauriCloseToTray, setTauriCloseToTrayState] = useState(true)
  const [tauriPermission, setTauriPermission] = useState<TauriPermissionStatus>("prompt")
  const [isSendingTestNotification, setIsSendingTestNotification] = useState(false)
  const [tauriTestMessage, setTauriTestMessage] = useState<string | null>(null)
  const [tauriTestError, setTauriTestError] = useState<string | null>(null)

  const loadSubscriptions = useCallback(async () => {
    try {
      const [subsRes, endpoint] = await Promise.all([
        supabase
          .from("push_subscriptions")
          .select("id, endpoint, platform, user_agent_label, created_at, last_success_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        getCurrentDevicePushEndpoint(),
      ])
      setCurrentEndpoint(endpoint)
      if (subsRes.error) {
        if (isMissingTableOrFunction(subsRes.error)) {
          setIsPushTableAvailable(false)
          setPushError(PUSH_MIGRATION_PENDING_MESSAGE)
        } else {
          setPushError("등록된 푸시 기기 목록을 불러오지 못했습니다.")
        }
        setSubscriptions([])
        return
      }
      setIsPushTableAvailable(true)
      setSubscriptions((subsRes.data ?? []) as PushSubscriptionItem[])
    } catch {
      setPushError("등록된 푸시 기기 목록을 불러오지 못했습니다.")
      setSubscriptions([])
    }
  }, [userId])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setPushError(null)
    const nextSupport = getPushSupportState()
    setSupportState(nextSupport)
    setPermission(readNotificationPermission())
    if (nextSupport === "tauri_desktop") {
      setTauriOsNotificationsEnabledState(getTauriOsNotificationsEnabled())
      setTauriCloseToTrayState(getTauriCloseToTray())
      void getTauriNotificationPermissionState().then(setTauriPermission)
    }

    try {
      let { data, error: loadError } = await supabase
        .from("notification_settings")
        .select(R119_SETTINGS_COLUMNS)
        .eq("user_id", userId)
        .maybeSingle()

      if (loadError && isMissingColumn(loadError)) {
        setIsGalaxyAttendanceAvailable(false)
        const r114Res = await supabase
          .from("notification_settings")
          .select(R114_SETTINGS_COLUMNS)
          .eq("user_id", userId)
          .maybeSingle()
        data = r114Res.data
          ? { ...r114Res.data, galaxy_store_attendance: false, galaxy_store_attendance_url: null }
          : null
        loadError = r114Res.error
      } else if (!loadError) {
        setIsGalaxyAttendanceAvailable(true)
      }

      if (loadError && isMissingColumn(loadError)) {
        setIsGameBudgetSettingsAvailable(false)
        const extendedRes = await supabase
          .from("notification_settings")
          .select(EXTENDED_SETTINGS_COLUMNS)
          .eq("user_id", userId)
          .maybeSingle()
        data = extendedRes.data
          ? {
              ...extendedRes.data,
              game_budget_alert: true,
              monthly_report: true,
              galaxy_store_attendance: false,
              galaxy_store_attendance_url: null,
            }
          : null
        loadError = extendedRes.error
      } else if (!loadError) {
        setIsGameBudgetSettingsAvailable(true)
      }

      if (loadError && isMissingColumn(loadError)) {
        setIsExpenseDueTodayAvailable(false)
        const fallbackRes = await supabase
          .from("notification_settings")
          .select(BASE_SETTINGS_COLUMNS)
          .eq("user_id", userId)
          .maybeSingle()
        data = fallbackRes.data
          ? {
              ...fallbackRes.data,
              expense_due_today: true,
              game_budget_alert: true,
              monthly_report: true,
              galaxy_store_attendance: false,
              galaxy_store_attendance_url: null,
            }
          : null
        loadError = fallbackRes.error
      } else if (!loadError) {
        setIsExpenseDueTodayAvailable(true)
      }

      if (loadError) {
        if (isMissingTableOrFunction(loadError)) {
          setIsAvailable(false)
          setError(MIGRATION_PENDING_MESSAGE)
        } else {
          setError("알림 설정을 불러오지 못했습니다.")
        }
        setValues(DEFAULT_VALUES)
        setSavedGalaxyUrl(null)
        setGalaxyUrlInput("")
      } else {
        setIsAvailable(true)
        setValues({
          favorite_schedule_start: data?.favorite_schedule_start ?? true,
          favorite_schedule_end_d1: data?.favorite_schedule_end_d1 ?? true,
          planned_expense_d1: data?.planned_expense_d1 ?? true,
          expense_due_today: data?.expense_due_today ?? true,
          game_budget_alert: data?.game_budget_alert ?? true,
          monthly_report: data?.monthly_report ?? true,
          galaxy_store_attendance: data?.galaxy_store_attendance ?? false,
          request_result: data?.request_result ?? true,
          push_enabled: data?.push_enabled ?? false,
        })
        const nextUrl = typeof data?.galaxy_store_attendance_url === "string" ? data.galaxy_store_attendance_url : null
        setSavedGalaxyUrl(nextUrl)
        setGalaxyUrlInput(nextUrl ?? "")
      }
      await loadSubscriptions()
    } catch {
      setError("알림 설정을 불러오지 못했습니다.")
    } finally {
      setIsLoading(false)
    }
  }, [userId, loadSubscriptions])

  useEffect(() => {
    void load()
  }, [load])

  const handleToggle = async (key: SettingKey) => {
    if (savingKey !== null || !isAvailable) return
    if (isOffline()) {
      setError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const previous = values[key]
    const next = !previous
    setSavingKey(key)
    setError(null)
    setValues((prev) => ({ ...prev, [key]: next }))
    try {
      // Only the toggled column is sent so untouched columns of an existing row stay intact.
      const { error: saveError } = await supabase
        .from("notification_settings")
        .upsert(
          { user_id: userId, ...({ [key]: next } as Partial<SettingValues>), updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        )
      if (saveError) {
        setValues((prev) => ({ ...prev, [key]: previous }))
        if (key === "expense_due_today" && isMissingColumn(saveError)) {
          setIsExpenseDueTodayAvailable(false)
        } else if (R114_SETTING_KEYS.includes(key) && isMissingColumn(saveError)) {
          setIsGameBudgetSettingsAvailable(false)
        } else if (key === "galaxy_store_attendance" && isMissingColumn(saveError)) {
          setIsGalaxyAttendanceAvailable(false)
        } else if (isMissingTableOrFunction(saveError)) {
          setIsAvailable(false)
          setError(MIGRATION_PENDING_MESSAGE)
        } else {
          setError("알림 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        }
      }
    } catch {
      setValues((prev) => ({ ...prev, [key]: previous }))
      setError("알림 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setSavingKey(null)
    }
  }

  const persistGalaxyUrl = async (rawValue: string) => {
    if (isSavingGalaxyUrl || !isAvailable || !isGalaxyAttendanceAvailable) return
    setGalaxyUrlMessage(null)
    setGalaxyUrlError(null)
    if (isOffline()) {
      setGalaxyUrlError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const validated = normalizeAndValidateGalaxyStoreUrl(extractGalaxyStoreUrlFromShareText(rawValue))
    if (!validated.ok) {
      setGalaxyUrlError(validated.error)
      return
    }

    setIsSavingGalaxyUrl(true)
    try {
      const { error: saveError } = await supabase
        .from("notification_settings")
        .upsert(
          {
            user_id: userId,
            galaxy_store_attendance_url: validated.value,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        )
      if (saveError) {
        if (isMissingColumn(saveError)) {
          setIsGalaxyAttendanceAvailable(false)
        } else if (saveError.code === "23514") {
          setGalaxyUrlError("삼성 공식 도메인(samsung.com, samsungapps.com)의 https:// 링크만 저장할 수 있습니다.")
        } else if (isMissingTableOrFunction(saveError)) {
          setIsAvailable(false)
          setError(MIGRATION_PENDING_MESSAGE)
        } else {
          setGalaxyUrlError("주간 출석체크 링크를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        }
        return
      }
      setSavedGalaxyUrl(validated.value)
      setGalaxyUrlInput(validated.value ?? "")
      setGalaxyUrlMessage(
        validated.value ? "주간 출석체크 링크를 저장했습니다." : "주간 출석체크 링크를 비웠습니다.",
      )
    } catch {
      setGalaxyUrlError("주간 출석체크 링크를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsSavingGalaxyUrl(false)
    }
  }

  const handleToggleTauriOsNotifications = () => {
    const next = !tauriOsNotificationsEnabled
    setTauriOsNotificationsEnabled(next)
    setTauriOsNotificationsEnabledState(next)
    setTauriTestMessage(null)
    setTauriTestError(null)
  }

  const handleToggleTauriCloseToTray = async () => {
    const next = !tauriCloseToTray
    setTauriCloseToTray(next)
    setTauriCloseToTrayState(next)
    setTauriTestMessage(null)
    setTauriTestError(null)
    await syncTauriCloseToTray(next)
  }

  const handleSendTestTauriNotification = async () => {
    if (isSendingTestNotification) return
    setIsSendingTestNotification(true)
    setTauriTestMessage(null)
    setTauriTestError(null)
    try {
      const result = await sendTestTauriNotification()
      if (result === "ok") {
        setTauriPermission("granted")
        setTauriTestMessage("테스트 알림을 보냈습니다. Windows 알림 센터를 확인해 주세요.")
      } else if (result === "permission_denied") {
        setTauriPermission("denied")
        setTauriTestError("OS 알림 권한이 거부되어 있습니다. Windows 설정에서 가챠노트 알림을 허용해 주세요.")
      } else {
        setTauriTestError("테스트 알림을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.")
      }
    } finally {
      setIsSendingTestNotification(false)
    }
  }

  const handleSubscribeDevice = async () => {
    if (isSubscribing || !isPushTableAvailable) return
    if (isOffline()) {
      setPushError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsSubscribing(true)
    setPushError(null)
    setPushMessage(null)
    try {
      await subscribeCurrentDevicePush()
      setPermission(readNotificationPermission())
      setValues((prev) => ({ ...prev, push_enabled: true }))
      setPushMessage("이 기기에서 웹 푸시 알림을 켰습니다.")
      await loadSubscriptions()
    } catch (cause: unknown) {
      setPermission(readNotificationPermission())
      setPushError(cause instanceof Error ? cause.message : "푸시 알림을 켜지 못했습니다.")
    } finally {
      setIsSubscribing(false)
    }
  }

  const handleRemoveSubscription = async (sub: PushSubscriptionItem) => {
    if (removingSubId !== null || !isPushTableAvailable) return
    if (isOffline()) {
      setPushError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setRemovingSubId(sub.id)
    setPushError(null)
    setPushMessage(null)
    try {
      const { error: rpcError } = await supabase.rpc("delete_push_subscription", { p_subscription_id: sub.id })
      if (rpcError) {
        if (isMissingTableOrFunction(rpcError)) {
          setIsPushTableAvailable(false)
          setPushError(PUSH_MIGRATION_PENDING_MESSAGE)
        } else {
          setPushError("기기 구독을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        }
        return
      }
      if (currentEndpoint && sub.endpoint === currentEndpoint) {
        await unsubscribeBrowserPushIfMatching(sub.endpoint)
        setCurrentEndpoint(null)
      }
      const remaining = subscriptions.filter((item) => item.id !== sub.id)
      setSubscriptions(remaining)
      if (remaining.length === 0) {
        setValues((prev) => ({ ...prev, push_enabled: false }))
      }
      setPushMessage("기기 푸시 구독을 해제했습니다.")
    } catch {
      setPushError("기기 구독을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setRemovingSubId(null)
    }
  }

  const isCurrentDeviceRegistered = Boolean(currentEndpoint && subscriptions.some((s) => s.endpoint === currentEndpoint))
  const showGalaxyUrlEditor = isGalaxyAttendanceAvailable && (values.galaxy_store_attendance || Boolean(savedGalaxyUrl))

  return (
    <Card className="border-line text-content">
      <CardHeader>
        <CardTitle>알림 설정</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          <p className="text-sm text-content-secondary">
            매일 오전 9시(KST)에 앱 안의 알림함(상단 벨)으로 전달되는 일일 알림과 요청 결과 웹 푸시 알림을 종류별로 켜고 끕니다.
          </p>
          <ul className="space-y-3">
            {DAILY_AND_EVENT_OPTIONS.filter(
              (option) =>
                (option.key !== "expense_due_today" || isExpenseDueTodayAvailable) &&
                (!R114_SETTING_KEYS.includes(option.key) || isGameBudgetSettingsAvailable) &&
                (option.key !== "galaxy_store_attendance" || isGalaxyAttendanceAvailable),
            ).map((option) => (
              <li key={option.key} className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-content">{option.label}</p>
                    <p className="text-xs text-content-secondary">{option.description}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    role="switch"
                    aria-label={option.label.endsWith("알림") ? option.label : `${option.label} 알림`}
                    aria-checked={values[option.key]}
                    onClick={() => void handleToggle(option.key)}
                    disabled={isLoading || !isAvailable || savingKey !== null}
                    className="shrink-0"
                  >
                    {values[option.key] ? "켜짐" : "꺼짐"}
                  </Button>
                </div>

                {option.key === "galaxy_store_attendance" && showGalaxyUrlEditor && (
                  <div className="space-y-2 rounded-md border border-line bg-surface-2 p-3">
                    <label htmlFor="galaxy-attendance-url" className="block text-xs font-medium text-content">
                      주간 출석체크 링크
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="galaxy-attendance-url"
                        type="url"
                        value={galaxyUrlInput}
                        onChange={(event) => {
                          setGalaxyUrlInput(extractGalaxyStoreUrlFromShareText(event.target.value))
                          setGalaxyUrlError(null)
                          setGalaxyUrlMessage(null)
                        }}
                        placeholder="https://gmp.samsungapps.com/..."
                        disabled={isLoading || !isAvailable || isSavingGalaxyUrl}
                        className="flex-1 bg-surface text-xs"
                      />
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void persistGalaxyUrl(galaxyUrlInput)}
                          disabled={isLoading || !isAvailable || isSavingGalaxyUrl}
                        >
                          {isSavingGalaxyUrl ? "저장 중..." : "링크 저장"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void persistGalaxyUrl("")}
                          disabled={isLoading || !isAvailable || isSavingGalaxyUrl || (!savedGalaxyUrl && !galaxyUrlInput)}
                        >
                          비우기
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-content-secondary">
                      삼성 공식 도메인(https://*.samsung.com, https://*.samsungapps.com)만 저장할 수 있습니다. 비워 두면 알림 클릭 시 갤럭시 스토어 앱을 실행합니다.
                    </p>
                    {galaxyUrlMessage && (
                      <p role="status" className="text-xs text-content-secondary">
                        {galaxyUrlMessage}
                      </p>
                    )}
                    {galaxyUrlError && (
                      <p role="alert" className="text-xs text-danger">
                        {galaxyUrlError}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {isLoading && (
            <p role="status" className="text-xs text-content-secondary">
              알림 설정을 불러오는 중...
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-content">웹 푸시 알림 (외부 기기 알림)</h3>
              <p className="text-xs text-content-secondary">
                앱을 닫아 두어도 등록된 브라우저·PWA 기기로 알림을 받습니다. 잠금 화면 보호를 위해 금액과 메모 원문은 전송하지 않습니다.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              role="switch"
              aria-label="웹 푸시 전체 수신 알림"
              aria-checked={values.push_enabled}
              onClick={() => void handleToggle("push_enabled")}
              disabled={isLoading || !isAvailable || savingKey !== null}
              className="shrink-0"
            >
              {values.push_enabled ? "켜짐" : "꺼짐"}
            </Button>
          </div>

          {/* R149 (G5): the beta registers no service worker, so device web push is unavailable there. */}
          {isBetaChannel() ? (
            <p data-testid="beta-push-disabled" className="rounded-md bg-surface-2 px-3 py-2 text-xs text-content-secondary">
              베타 버전에서는 이 기기 웹 푸시 등록을 사용하지 않습니다. 알림 종류 설정은 그대로 적용됩니다.
            </p>
          ) : (
            <>
            {supportState === "tauri_desktop" && (
              <div
                data-testid="tauri-desktop-notification-controls"
                className="space-y-3 rounded-md border border-line bg-surface-2 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-content">데스크톱 앱 알림 설정</p>
                  <span
                    data-testid="tauri-permission-badge"
                    className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-content-secondary"
                  >
                    OS 권한: {TAURI_PERMISSION_LABELS[tauriPermission]}
                  </span>
                </div>
                <p className="text-xs text-content-secondary">
                  Windows 데스크톱 앱에서는 웹 푸시 대신 앱 실행 중 OS 네이티브 알림을 사용합니다. 창 닫기 시 시스템 트레이에 상주해 백그라운드에서도 알림을 받을 수 있습니다.
                </p>

                <div className="space-y-2.5 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-content">데스크톱 OS 알림</p>
                      <p className="text-xs text-content-secondary">
                        앱이 켜져 있거나 시스템 트레이에 숨겨져 있을 때 새 알림을 Windows 토스트로 표시합니다.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      role="switch"
                      aria-label="데스크톱 OS 알림"
                      aria-checked={tauriOsNotificationsEnabled}
                      onClick={handleToggleTauriOsNotifications}
                      className="shrink-0"
                    >
                      {tauriOsNotificationsEnabled ? "켜짐" : "꺼짐"}
                    </Button>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-content">창 닫기(X) 시 시스템 트레이로 숨기기</p>
                      <p className="text-xs text-content-secondary">
                        창을 닫아도 앱을 시스템 트레이에 유지합니다. 트레이 아이콘 우클릭 → &apos;종료&apos;로 완전히 종료할 수 있습니다.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      role="switch"
                      aria-label="창 닫기(X) 시 시스템 트레이로 숨기기"
                      aria-checked={tauriCloseToTray}
                      onClick={() => void handleToggleTauriCloseToTray()}
                      className="shrink-0"
                    >
                      {tauriCloseToTray ? "켜짐" : "꺼짐"}
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSendTestTauriNotification()}
                      disabled={isSendingTestNotification}
                    >
                      {isSendingTestNotification ? "테스트 알림 전송 중..." : "테스트 알림 보내기"}
                    </Button>
                  </div>

                  {tauriTestMessage && (
                    <p role="status" className="text-xs text-content-secondary">
                      {tauriTestMessage}
                    </p>
                  )}
                  {tauriTestError && (
                    <p role="alert" className="text-xs text-danger">
                      {tauriTestError}
                    </p>
                  )}
                </div>
              </div>
            )}
            {supportState === "ios_install_required" && (
              <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-content-secondary">
                iPhone/iPad에서는 Safari 공유 버튼 → &apos;홈 화면에 추가&apos;로 설치한 웹 앱에서만 푸시 알림을 켤 수 있습니다.
              </p>
            )}
            {supportState === "unsupported" && (
              <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-content-secondary">
                현재 브라우저는 웹 푸시 알림을 지원하지 않습니다. 앱 내 알림함(상단 벨)은 계속 이용할 수 있습니다.
              </p>
            )}
            {supportState === "unconfigured" && (
              <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-content-secondary">
                웹 푸시 공개키가 아직 설정되지 않았습니다. 환경 변수 적용 후 이 기기에서 푸시 알림을 켤 수 있습니다.
              </p>
            )}
            {supportState === "supported" && permission === "denied" && (
              <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-danger">
                브라우저에서 알림 권한이 차단되어 있습니다. 브라우저 사이트 설정에서 알림 권한을 허용한 뒤 다시 시도해 주세요.
              </p>
            )}

            {supportState === "supported" && permission !== "denied" && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleSubscribeDevice()}
                  disabled={isLoading || !isPushTableAvailable || isSubscribing || isCurrentDeviceRegistered}
                >
                  {isSubscribing
                    ? "푸시 알림 등록 중..."
                    : isCurrentDeviceRegistered
                      ? "이 기기에서 푸시 알림 사용 중"
                      : "이 기기에서 푸시 알림 켜기"}
                </Button>
              </div>
            )}

            {pushMessage && (
              <p role="status" className="text-xs text-content-secondary">
                {pushMessage}
              </p>
            )}
            {pushError && (
              <p role="alert" className="text-sm text-danger">
                {pushError}
              </p>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-content-secondary">등록된 푸시 기기 ({subscriptions.length})</p>
              {subscriptions.length === 0 ? (
                <p className="text-xs text-content-secondary">등록된 기기가 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {subscriptions.map((sub) => {
                    const isCurrent = Boolean(currentEndpoint && sub.endpoint === currentEndpoint)
                    return (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-content">
                            {sub.user_agent_label}
                            <span className="ml-2 text-xs font-normal text-content-secondary">
                              {PLATFORM_LABELS[sub.platform] ?? sub.platform}
                            </span>
                            {isCurrent && (
                              <span className="ml-1.5 text-xs font-normal text-primary">(현재 기기)</span>
                            )}
                          </p>
                          <p className="text-xs text-content-secondary">
                            등록 {formatKstDate(sub.created_at)} · 최근 발송 {formatKstDate(sub.last_success_at)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`${sub.user_agent_label} 기기 해제`}
                          onClick={() => void handleRemoveSubscription(sub)}
                          disabled={removingSubId !== null || !isPushTableAvailable}
                          className="shrink-0"
                        >
                          {removingSubId === sub.id ? "해제 중..." : "해제"}
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
