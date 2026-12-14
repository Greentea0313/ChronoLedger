import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NotificationSettingsCard } from "./notification-settings-card"

const {
  from,
  rpc,
  getPushSupportState,
  getCurrentDevicePushEndpoint,
  subscribeCurrentDevicePush,
  unsubscribeBrowserPushIfMatching,
  getTauriOsNotificationsEnabled,
  setTauriOsNotificationsEnabled,
  getTauriCloseToTray,
  setTauriCloseToTray,
  syncTauriCloseToTray,
  getTauriNotificationPermissionState,
  sendTestTauriNotification,
} = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  getPushSupportState: vi.fn(),
  getCurrentDevicePushEndpoint: vi.fn(),
  subscribeCurrentDevicePush: vi.fn(),
  unsubscribeBrowserPushIfMatching: vi.fn(),
  getTauriOsNotificationsEnabled: vi.fn(),
  setTauriOsNotificationsEnabled: vi.fn(),
  getTauriCloseToTray: vi.fn(),
  setTauriCloseToTray: vi.fn(),
  syncTauriCloseToTray: vi.fn(),
  getTauriNotificationPermissionState: vi.fn(),
  sendTestTauriNotification: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/push-notifications", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push-notifications")>()),
  getPushSupportState,
  getCurrentDevicePushEndpoint,
  subscribeCurrentDevicePush,
  unsubscribeBrowserPushIfMatching,
}))
vi.mock("@/lib/tauri-notifications", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tauri-notifications")>()),
  getTauriOsNotificationsEnabled,
  setTauriOsNotificationsEnabled,
  getTauriCloseToTray,
  setTauriCloseToTray,
  syncTauriCloseToTray,
  getTauriNotificationPermissionState,
  sendTestTauriNotification,
}))

function setupSettingsMocks(options?: {
  row?: Record<string, unknown> | null
  upsertError?: { code?: string; message: string } | null
}) {
  const settingsBuilder = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue({ data: options?.row ?? null, error: null }),
    upsert: vi.fn().mockResolvedValue({ error: options?.upsertError ?? null }),
  }
  settingsBuilder.select.mockReturnValue(settingsBuilder)
  settingsBuilder.eq.mockReturnValue(settingsBuilder)

  const subsBuilder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
  }
  subsBuilder.select.mockReturnValue(subsBuilder)
  subsBuilder.eq.mockReturnValue(subsBuilder)

  from.mockImplementation((table: string) =>
    table === "notification_settings" ? settingsBuilder : subsBuilder,
  )
  return { settingsBuilder, subsBuilder }
}

describe("NotificationSettingsCard (R119 119A-9 & 119B-4)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
    Object.defineProperty(window, "Notification", {
      value: { permission: "default", requestPermission: vi.fn().mockResolvedValue("granted") },
      configurable: true,
    })
    getPushSupportState.mockReturnValue("supported")
    getCurrentDevicePushEndpoint.mockResolvedValue(null)
    getTauriOsNotificationsEnabled.mockReturnValue(true)
    getTauriCloseToTray.mockReturnValue(true)
    syncTauriCloseToTray.mockResolvedValue(true)
    getTauriNotificationPermissionState.mockResolvedValue("granted")
    sendTestTauriNotification.mockResolvedValue("ok")
    rpc.mockResolvedValue({ error: null })
  })

  it("119A-9: defaults Galaxy attendance OFF, toggles ON to show URL editor, validates/saves/clears Samsung URL", async () => {
    const { settingsBuilder } = setupSettingsMocks({ row: null })
    render(<NotificationSettingsCard userId="user-1" />)

    const attendanceSwitch = await screen.findByRole("switch", { name: "갤럭시 스토어 출석체크 알림" })
    await waitFor(() => expect((attendanceSwitch as HTMLButtonElement).disabled).toBe(false))
    expect(attendanceSwitch.getAttribute("aria-checked")).toBe("false")
    expect(screen.queryByLabelText("주간 출석체크 링크")).toBeNull()

    // Toggle ON -> upserts galaxy_store_attendance: true and reveals URL editor
    fireEvent.click(attendanceSwitch)
    await waitFor(() => expect(attendanceSwitch.getAttribute("aria-checked")).toBe("true"))
    expect(settingsBuilder.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-1", galaxy_store_attendance: true }),
      { onConflict: "user_id" },
    )

    const urlInput = screen.getByLabelText("주간 출석체크 링크") as HTMLInputElement
    const saveBtn = screen.getByRole("button", { name: "링크 저장" })

    // Invalid spoofed URL -> client validation rejects without upsert
    fireEvent.change(urlInput, { target: { value: "https://samsung.com.evil.kr/check" } })
    fireEvent.click(saveBtn)
    expect((await screen.findByRole("alert")).textContent).toContain("삼성 공식 도메인")
    expect(settingsBuilder.upsert).toHaveBeenCalledTimes(1)

    // Valid Samsung URL -> saves cleanly
    fireEvent.change(urlInput, { target: { value: "https://gmp.samsungapps.com/s/week1" } })
    fireEvent.click(saveBtn)
    await waitFor(() => expect(settingsBuilder.upsert).toHaveBeenCalledTimes(2))
    expect(settingsBuilder.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        galaxy_store_attendance_url: "https://gmp.samsungapps.com/s/week1",
      }),
      { onConflict: "user_id" },
    )
    expect(await screen.findByText("주간 출석체크 링크를 저장했습니다.")).toBeTruthy()

    // Clear button -> upserts null
    fireEvent.click(screen.getByRole("button", { name: "비우기" }))
    await waitFor(() => expect(settingsBuilder.upsert).toHaveBeenCalledTimes(3))
    expect(settingsBuilder.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        galaxy_store_attendance_url: null,
      }),
      { onConflict: "user_id" },
    )
    expect(await screen.findByText("주간 출석체크 링크를 비웠습니다.")).toBeTruthy()
    expect(urlInput.value).toBe("")
  })

  it.each(["42703", "PGRST204"])(
    "119A-9: hides Galaxy attendance toggle and URL editor cleanly when R119 columns are missing (%s)",
    async (code) => {
      const { settingsBuilder } = setupSettingsMocks()
      settingsBuilder.maybeSingle
        .mockResolvedValueOnce({ data: null, error: { code, message: "missing R119 columns" } })
        .mockResolvedValueOnce({
          data: {
            favorite_schedule_start: true,
            favorite_schedule_end_d1: true,
            planned_expense_d1: true,
            expense_due_today: true,
            game_budget_alert: true,
            monthly_report: false,
            request_result: true,
            push_enabled: false,
          },
          error: null,
        })

      render(<NotificationSettingsCard userId="user-1" />)

      const monthlyReport = await screen.findByRole("switch", { name: "월간 지출 리포트 알림" })
      expect(monthlyReport.getAttribute("aria-checked")).toBe("false")
      expect(screen.queryByRole("switch", { name: "갤럭시 스토어 출석체크 알림" })).toBeNull()
      expect(screen.queryByLabelText("주간 출석체크 링크")).toBeNull()
      expect(screen.queryByRole("alert")).toBeNull()
    },
  )

  it("119B-4: renders desktop OS controls only in tauri_desktop and handles switches & test notification", async () => {
    setupSettingsMocks({ row: null })

    // Standard web -> desktop controls hidden
    getPushSupportState.mockReturnValue("supported")
    const { unmount } = render(<NotificationSettingsCard userId="user-1" />)
    await screen.findByRole("switch", { name: "갤럭시 스토어 출석체크 알림" })
    expect(screen.queryByTestId("tauri-desktop-notification-controls")).toBeNull()
    unmount()

    // Tauri desktop -> desktop controls rendered and interactive
    getPushSupportState.mockReturnValue("tauri_desktop")
    render(<NotificationSettingsCard userId="user-1" />)

    expect(await screen.findByTestId("tauri-desktop-notification-controls")).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByTestId("tauri-permission-badge").textContent).toContain("허용됨"),
    )

    const osSwitch = screen.getByRole("switch", { name: "데스크톱 OS 알림" })
    expect(osSwitch.getAttribute("aria-checked")).toBe("true")
    fireEvent.click(osSwitch)
    expect(setTauriOsNotificationsEnabled).toHaveBeenCalledWith(false)
    expect(osSwitch.getAttribute("aria-checked")).toBe("false")

    const traySwitch = screen.getByRole("switch", { name: "창 닫기(X) 시 시스템 트레이로 숨기기" })
    expect(traySwitch.getAttribute("aria-checked")).toBe("true")
    fireEvent.click(traySwitch)
    expect(setTauriCloseToTray).toHaveBeenCalledWith(false)
    await waitFor(() => expect(syncTauriCloseToTray).toHaveBeenCalledWith(false))
    expect(traySwitch.getAttribute("aria-checked")).toBe("false")

    // Test notification: granted -> success message
    fireEvent.click(screen.getByRole("button", { name: "테스트 알림 보내기" }))
    await waitFor(() => expect(sendTestTauriNotification).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/테스트 알림을 보냈습니다/)).toBeTruthy()

    // Test notification: denied -> error alert and badge updates to 차단됨
    sendTestTauriNotification.mockResolvedValueOnce("permission_denied")
    fireEvent.click(screen.getByRole("button", { name: "테스트 알림 보내기" }))
    expect(await screen.findByText(/OS 알림 권한이 거부되어 있습니다/)).toBeTruthy()
    expect(screen.getByTestId("tauri-permission-badge").textContent).toContain("차단됨")
  })

  it("shows updated 100% confirmed expense description for game budget alert (R120-B)", async () => {
    render(<NotificationSettingsCard userId="user-1" />)
    expect(
      await screen.findByText("구독 게임의 이번 달 확정 지출이 설정한 월 예산(100%)에 도달하면 알림을 받습니다."),
    ).toBeTruthy()
  })

  it("replaces only the device web push section on the beta channel (R149 G5)", async () => {
    setupSettingsMocks({ row: null })
    getPushSupportState.mockReturnValue("supported")
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    try {
      render(<NotificationSettingsCard userId="user-1" />)
      expect(await screen.findByTestId("beta-push-disabled")).toBeTruthy()
      expect(screen.getByRole("switch", { name: "갤럭시 스토어 출석체크 알림" })).toBeTruthy()
      expect(screen.queryByRole("button", { name: "이 기기에서 푸시 알림 켜기" })).toBeNull()
      expect(screen.queryByText(/등록된 푸시 기기/)).toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
