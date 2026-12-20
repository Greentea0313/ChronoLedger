import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NotificationBell } from "./notification-bell"
import { formatSchedulePeriod, sortSchedulePopupRows } from "./notification-schedule-popup"

const { from, rpc, push } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), push: vi.fn() }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))

const notification = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  title: `알림 ${id}`,
  body: `본문 ${id}`,
  link_path: "/dashboard?date=2026-12-10",
  read_at: null,
  created_at: "2026-12-10T00:00:00Z",
  kind: "FAVORITE_START",
  scheduled_for: "2026-12-10",
  ...overrides,
})

/** `notifications` inbox query + thenable `game_schedules` query builder resolving to the given result. */
function mockTables(inbox: unknown[], scheduleResult: { data: unknown[] | null; error: { message: string } | null }) {
  const scheduleBuilder: Record<string, unknown> & { select: ReturnType<typeof vi.fn>; eq: ReturnType<typeof vi.fn> } = {
    select: vi.fn(),
    eq: vi.fn(),
    then: (resolve: (v: unknown) => unknown) => Promise.resolve(scheduleResult).then(resolve),
  }
  scheduleBuilder.select.mockReturnValue(scheduleBuilder)
  scheduleBuilder.eq.mockReturnValue(scheduleBuilder)
  const inboxBuilder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn().mockResolvedValue({ data: inbox, error: null }),
  }
  inboxBuilder.select.mockReturnValue(inboxBuilder)
  inboxBuilder.eq.mockReturnValue(inboxBuilder)
  inboxBuilder.order.mockReturnValue(inboxBuilder)
  from.mockImplementation((table: string) => (table === "game_schedules" ? scheduleBuilder : inboxBuilder))
  return scheduleBuilder
}

async function clickNotification(title: string) {
  fireEvent.click(screen.getByRole("button", { name: /^알림/ }))
  fireEvent.click(await screen.findByText(title))
}

describe("schedule popup helpers (R145-B)", () => {
  it("sorts by game name, then schedule title", () => {
    const sorted = sortSchedulePopupRows([
      { game_name: "나게임", title: "가" },
      { game_name: "가게임", title: "다" },
      { game_name: "가게임", title: "나" },
    ])
    expect(sorted.map((r) => `${r.game_name}/${r.title}`)).toEqual(["가게임/나", "가게임/다", "나게임/가"])
  })

  it("formats a period and collapses a single day", () => {
    expect(formatSchedulePeriod("2026-12-10", "2026-12-31")).toBe("12/10 ~ 12/31")
    expect(formatSchedulePeriod("2026-12-10", "2026-12-10")).toBe("12/10")
  })
})

describe("NotificationBell schedule popup (R145-B)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rpc.mockResolvedValue({ data: 1, error: null })
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  it("opens the popup for FAVORITE_START without navigating and queries own favourites by start_date", async () => {
    const schedules = mockTables([notification("a")], {
      data: [
        { id: "s1", title: "B 픽업", schedule_type: "PICKUP", is_rerun: true, start_date: "2026-12-10", end_date: "2026-12-31", games: { name: "나게임" } },
        { id: "s2", title: "A 버전", schedule_type: "VERSION", is_rerun: false, start_date: "2026-12-10", end_date: "2027-01-20", games: { name: "가게임" } },
      ],
      error: null,
    })
    render(<NotificationBell userId="u1" />)
    await clickNotification("알림 a")

    const dialog = await screen.findByRole("dialog", { name: "12월 10일 시작하는 관심 일정" })
    await waitFor(() => expect(within(dialog).getAllByTestId("schedule-popup-row")).toHaveLength(2))
    expect(rpc).toHaveBeenCalledWith("mark_notifications_read", { p_notification_ids: ["a"] })
    expect(push).not.toHaveBeenCalled()
    expect(from).toHaveBeenCalledWith("game_schedules")
    expect(schedules.select.mock.calls[0][0]).toContain("user_favorite_schedules!inner(user_id)")
    expect(schedules.eq).toHaveBeenCalledWith("user_favorite_schedules.user_id", "u1")
    expect(schedules.eq).toHaveBeenCalledWith("start_date", "2026-12-10")
    const rows = within(dialog).getAllByTestId("schedule-popup-row").map((li) => li.textContent ?? "")
    expect(rows[0]).toContain("가게임")
    expect(rows[0]).toContain("A 버전")
    expect(rows[0]).toContain("12/10 ~ 1/20")
    expect(rows[1]).toContain("나게임")
    expect(rows[1]).toContain("복각")
  })

  it("queries by end_date for FAVORITE_END_D1 and navigates to the calendar with the move button", async () => {
    const schedules = mockTables(
      [notification("e", { kind: "FAVORITE_END_D1", scheduled_for: "2026-12-11", link_path: "/dashboard?date=2026-12-11" })],
      { data: [], error: null },
    )
    render(<NotificationBell userId="u1" />)
    await clickNotification("알림 e")

    const dialog = await screen.findByRole("dialog", { name: "12월 11일 종료되는 관심 일정" })
    expect(await within(dialog).findByText("이 날짜에 해당하는 관심 일정이 없음.")).toBeTruthy()
    expect(schedules.eq).toHaveBeenCalledWith("end_date", "2026-12-11")
    fireEvent.click(within(dialog).getByRole("button", { name: "캘린더에서 보기" }))
    expect(push).toHaveBeenCalledWith("/dashboard?date=2026-12-11")
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /관심 일정/ })).toBeNull())
  })

  it("leaves single schedules out of the FAVORITE_END_D1 list but keeps them for FAVORITE_START (R152)", async () => {
    const data = [
      { id: "s1", title: "영구 개방", schedule_type: "OTHER", is_rerun: false, start_date: "2026-12-11", end_date: "2026-12-11", games: { name: "가게임" } },
      { id: "s2", title: "픽업 종료", schedule_type: "PICKUP", is_rerun: false, start_date: "2026-12-01", end_date: "2026-12-11", games: { name: "나게임" } },
    ]
    mockTables(
      [
        notification("e", { kind: "FAVORITE_END_D1", scheduled_for: "2026-12-11", link_path: "/dashboard?date=2026-12-11" }),
      ],
      { data, error: null },
    )
    const { unmount } = render(<NotificationBell userId="u1" />)
    await clickNotification("알림 e")
    const endDialog = await screen.findByRole("dialog", { name: "12월 11일 종료되는 관심 일정" })
    await waitFor(() => expect(within(endDialog).getAllByTestId("schedule-popup-row")).toHaveLength(1))
    expect(within(endDialog).getByTestId("schedule-popup-row").textContent).toContain("픽업 종료")
    unmount()

    mockTables([notification("s", { scheduled_for: "2026-12-11", link_path: "/dashboard?date=2026-12-11" })], { data, error: null })
    render(<NotificationBell userId="u1" />)
    await clickNotification("알림 s")
    const startDialog = await screen.findByRole("dialog", { name: "12월 11일 시작하는 관심 일정" })
    await waitFor(() => expect(within(startDialog).getAllByTestId("schedule-popup-row")).toHaveLength(2))
  })

  it("shows a failure state and closes without navigating", async () => {
    mockTables([notification("a")], { data: null, error: { message: "boom" } })
    render(<NotificationBell userId="u1" />)
    await clickNotification("알림 a")

    expect(await screen.findByText("일정을 불러오지 못함.")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "닫기" }))
    expect(push).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText("일정을 불러오지 못함.")).toBeNull())
  })

  it("still navigates for a FAVORITE_START row without scheduled_for", async () => {
    mockTables([notification("a", { scheduled_for: null })], { data: [], error: null })
    render(<NotificationBell userId="u1" />)
    await clickNotification("알림 a")
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard?date=2026-12-10"))
    expect(screen.queryByRole("dialog", { name: /관심 일정/ })).toBeNull()
  })
})
