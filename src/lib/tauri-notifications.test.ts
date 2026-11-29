import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  GALAXY_ATTENDANCE_NOTIFICATION_KIND,
  TAURI_CLOSE_TO_TRAY_KEY,
  TAURI_OS_NOTIFICATIONS_ENABLED_KEY,
  getTauriCloseToTray,
  getTauriNotificationPermissionState,
  getTauriOsNotificationsEnabled,
  notifyNewTauriNotifications,
  sendTestTauriNotification,
  setTauriCloseToTray,
  setTauriOsNotificationsEnabled,
  syncTauriCloseToTray,
} from "./tauri-notifications"

const { invoke, isTauri, isPermissionGranted, requestPermission, sendNotification } = vi.hoisted(() => ({
  invoke: vi.fn(),
  isTauri: vi.fn(),
  isPermissionGranted: vi.fn(),
  requestPermission: vi.fn(),
  sendNotification: vi.fn(),
}))

vi.mock("@tauri-apps/api/core", () => ({ invoke, isTauri }))
vi.mock("@tauri-apps/plugin-notification", () => ({
  isPermissionGranted,
  requestPermission,
  sendNotification,
}))

const item = (id: string, read_at: string | null = null, kind?: string) => ({
  id,
  title: `제목 ${id}`,
  body: `본문 ${id}`,
  read_at,
  kind,
})

describe("notifyNewTauriNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    isTauri.mockReturnValue(true)
    invoke.mockResolvedValue(undefined)
    isPermissionGranted.mockResolvedValue(true)
    requestPermission.mockResolvedValue("granted")
  })

  it("does nothing outside Tauri", async () => {
    isTauri.mockReturnValue(false)
    expect(await notifyNewTauriNotifications("u1", [item("n1")])).toBe(0)
    expect(sendNotification).not.toHaveBeenCalled()
  })

  it("seeds seen ids on the first load without bursting old unread notifications", async () => {
    expect(await notifyNewTauriNotifications("u1", [item("n1"), item("n2")])).toBe(0)
    expect(sendNotification).not.toHaveBeenCalled()
    expect(isPermissionGranted).not.toHaveBeenCalled()
  })

  it("sends OS notifications only for newly arrived unread items after seeding", async () => {
    await notifyNewTauriNotifications("u1", [item("n1")])

    const sent = await notifyNewTauriNotifications("u1", [item("n2"), item("n3", "2026-11-23T00:00:00Z"), item("n1")])
    expect(sent).toBe(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "제목 n2", body: "본문 n2" })
  })

  it("requests permission when not yet granted and skips sending if denied", async () => {
    await notifyNewTauriNotifications("u1", [item("n1")])
    isPermissionGranted.mockResolvedValue(false)
    requestPermission.mockResolvedValue("denied")

    expect(await notifyNewTauriNotifications("u1", [item("n2"), item("n1")])).toBe(0)
    expect(requestPermission).toHaveBeenCalledTimes(1)
    expect(sendNotification).not.toHaveBeenCalled()
  })

  it("seeds empty initial inbox so the very first arriving notification still fires", async () => {
    expect(await notifyNewTauriNotifications("u1", [])).toBe(0)

    const sent = await notifyNewTauriNotifications("u1", [item("n1")])
    expect(sent).toBe(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "제목 n1", body: "본문 n1" })
  })

  it("serializes concurrent calls for the same user to avoid duplicate OS notifications", async () => {
    await notifyNewTauriNotifications("u1", [])
    let resolvePermission!: (granted: boolean) => void
    isPermissionGranted.mockImplementationOnce(
      () => new Promise<boolean>((resolve) => { resolvePermission = resolve }),
    )

    const first = notifyNewTauriNotifications("u1", [item("n1")])
    const second = notifyNewTauriNotifications("u1", [item("n1")])
    await vi.waitFor(() => expect(resolvePermission).toBeTypeOf("function"))
    resolvePermission(true)

    const [sentFirst, sentSecond] = await Promise.all([first, second])
    expect(sentFirst + sentSecond).toBe(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it("falls back to default title when title is blank and omits blank body", async () => {
    await notifyNewTauriNotifications("u1", [])

    const sent = await notifyNewTauriNotifications("u1", [
      { id: "n1", title: "   ", body: "   ", read_at: null },
    ])
    expect(sent).toBe(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "ChronoLedger" })
  })

  it("R97-REV-001: does not mark items as seen when ensurePermission throws so the next poll retries", async () => {
    await notifyNewTauriNotifications("u1", [])
    isPermissionGranted.mockRejectedValueOnce(new Error("ipc timeout"))

    expect(await notifyNewTauriNotifications("u1", [item("n1")])).toBe(0)
    expect(sendNotification).not.toHaveBeenCalled()

    isPermissionGranted.mockResolvedValueOnce(true)
    expect(await notifyNewTauriNotifications("u1", [item("n1")])).toBe(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "제목 n1", body: "본문 n1" })
  })

  it("R119 (119B-2): persists OS notification toggle and records seenIds while OFF to prevent burst on re-enable", async () => {
    expect(getTauriOsNotificationsEnabled()).toBe(true)
    await notifyNewTauriNotifications("u1", [])

    setTauriOsNotificationsEnabled(false)
    expect(getTauriOsNotificationsEnabled()).toBe(false)
    expect(window.localStorage.getItem(TAURI_OS_NOTIFICATIONS_ENABLED_KEY)).toBe("false")

    expect(await notifyNewTauriNotifications("u1", [item("n1"), item("n2")])).toBe(0)
    expect(sendNotification).not.toHaveBeenCalled()

    // Re-enable: n1 and n2 were recorded as seen, only brand-new n3 fires.
    setTauriOsNotificationsEnabled(true)
    expect(getTauriOsNotificationsEnabled()).toBe(true)
    expect(await notifyNewTauriNotifications("u1", [item("n3"), item("n2"), item("n1")])).toBe(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "제목 n3", body: "본문 n3" })
  })

  it("R119 (119B-2 / A9): excludes GALAXY_STORE_ATTENDANCE from desktop OS toast notifications", async () => {
    await notifyNewTauriNotifications("u1", [])

    const sent = await notifyNewTauriNotifications("u1", [
      item("g1", null, GALAXY_ATTENDANCE_NOTIFICATION_KIND),
      item("n1", null, "FAVORITE_START"),
    ])
    expect(sent).toBe(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    expect(sendNotification).toHaveBeenCalledWith({ title: "제목 n1", body: "본문 n1" })
  })

  it("R119 (119B-2): sendTestTauriNotification handles granted, denied, non-Tauri, and error states", async () => {
    expect(await sendTestTauriNotification()).toBe("ok")
    expect(sendNotification).toHaveBeenCalledWith({
      title: "ChronoLedger 테스트 알림",
      body: "데스크톱 OS 알림이 정상적으로 동작합니다.",
    })

    sendNotification.mockClear()
    isPermissionGranted.mockResolvedValueOnce(false)
    requestPermission.mockResolvedValueOnce("denied")
    expect(await sendTestTauriNotification()).toBe("permission_denied")
    expect(sendNotification).not.toHaveBeenCalled()

    isPermissionGranted.mockRejectedValueOnce(new Error("ipc fail"))
    expect(await sendTestTauriNotification()).toBe("error")

    isTauri.mockReturnValue(false)
    expect(await sendTestTauriNotification()).toBe("not_tauri")
    expect(await getTauriNotificationPermissionState()).toBe("not_tauri")
  })

  it("R119 (119B-2): syncTauriCloseToTray persists preference and invokes set_close_to_tray only in Tauri", async () => {
    expect(getTauriCloseToTray()).toBe(true)
    expect(await syncTauriCloseToTray(false)).toBe(true)
    expect(window.localStorage.getItem(TAURI_CLOSE_TO_TRAY_KEY)).toBe("false")
    expect(getTauriCloseToTray()).toBe(false)
    expect(invoke).toHaveBeenCalledWith("set_close_to_tray", { enabled: false })

    invoke.mockClear()
    setTauriCloseToTray(true)
    expect(await syncTauriCloseToTray()).toBe(true)
    expect(invoke).toHaveBeenCalledWith("set_close_to_tray", { enabled: true })

    invoke.mockClear()
    isTauri.mockReturnValue(false)
    expect(await syncTauriCloseToTray(false)).toBe(false)
    expect(invoke).not.toHaveBeenCalled()
  })
})
