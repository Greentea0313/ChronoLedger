import { render, screen, waitFor } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { PublicSchedule } from "@/lib/public-catalog"

const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))

import { PublicGameList } from "./public-game-list"

function schedule(id: string, overrides: Partial<PublicSchedule> = {}): PublicSchedule {
  return {
    id,
    game_id: "g1",
    title: id,
    schedule_type: "PICKUP",
    is_rerun: false,
    start_date: "2026-11-25",
    end_date: "2026-12-10",
    start_at: null,
    end_at: null,
    start_at_estimated: false,
    end_at_estimated: false,
    pickup_character_ids: [],
    ...overrides,
  }
}

function mockSupabase(schedules: { data: unknown; error: unknown }, characters: { data: unknown; error: unknown } = { data: [], error: null }) {
  const calls: unknown[][] = []
  from.mockImplementation((table: string) => {
    const builder: Record<string, unknown> = {}
    builder.select = () => builder
    builder.eq = (...args: unknown[]) => {
      calls.push([table, "eq", ...args])
      return builder
    }
    builder.gte = (...args: unknown[]) => {
      calls.push([table, "gte", ...args])
      return Promise.resolve(schedules)
    }
    builder.in = (...args: unknown[]) => {
      calls.push([table, "in", ...args])
      return Promise.resolve(characters)
    }
    return builder
  })
  return calls
}

const baseProps = {
  games: [
    { id: "g1", name: "게임A", default_icon_url: null },
    { id: "g2", name: "게임B", default_icon_url: null },
  ],
  initialSchedules: [
    schedule("p1", { pickup_character_ids: ["c1", "c2", "c3"] }),
    schedule("p2", { start_date: "2026-12-11", end_date: "2026-12-30" }),
    schedule("v1", { game_id: "g2", schedule_type: "VERSION" }),
  ],
  initialCharacters: {
    c1: { name: "가", iconUrl: null },
    c2: { name: "나", iconUrl: null },
    c3: { name: "다", iconUrl: null },
  },
  initialNow: "2026-11-30T10:00:00+09:00",
}

describe("PublicGameList (R185-09)", () => {
  beforeEach(() => {
    from.mockReset()
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-30T10:00:00+09:00") })
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })
  afterEach(() => vi.useRealTimers())

  it("픽업 이름과 남은 날짜를 보이고, 픽업이 없는 게임은 건수를 보인다", async () => {
    mockSupabase({ data: null, error: { message: "x" } })
    render(<PublicGameList {...baseProps} />)
    await waitFor(() => expect(from).toHaveBeenCalled())
    expect(screen.getByText("픽업 중: 가, 나 외 1")).toBeTruthy()
    expect(screen.getByText("다음 픽업: p2")).toBeTruthy()
    expect(screen.getByText("종료 D-10")).toBeTruthy()
    expect(screen.getByText("진행 중 1건 · 예정 0건")).toBeTruthy()
  })

  it("서버 HTML에는 이름이 있고 남은 날짜는 없다", () => {
    const html = renderToString(<PublicGameList {...baseProps} />)
    expect(html).toContain("게임A")
    expect(html).not.toContain("D-")
  })

  it("최신 공식 일정으로 바꾸고 처음 보는 캐릭터만 더 읽는다", async () => {
    const calls = mockSupabase(
      { data: [schedule("n1", { pickup_character_ids: ["c1", "c9"] })], error: null },
      { data: [{ id: "c9", name: "새 캐릭터", default_icon_url: null }], error: null },
    )
    render(<PublicGameList {...baseProps} />)
    expect(await screen.findByText("픽업 중: 가, 새 캐릭터")).toBeTruthy()
    expect(calls).toContainEqual(["game_schedules", "eq", "is_official", true])
    expect(calls).toContainEqual(["game_schedules", "gte", "end_date", "2026-11-30"])
    expect(calls).toContainEqual(["game_characters", "in", "id", ["c9"]])
  })

  it("배포 뒤 시간이 지나면 조회에 실패해도 지금 기준으로 다시 센다", async () => {
    vi.setSystemTime(new Date("2026-12-15T10:00:00+09:00"))
    mockSupabase({ data: null, error: { message: "x" } })
    render(<PublicGameList {...baseProps} />)
    expect(await screen.findByText("픽업 중: p2")).toBeTruthy()
    expect(screen.getByText("종료 D-15")).toBeTruthy()
    expect(screen.getByText("진행 중 0건 · 예정 0건")).toBeTruthy()
  })
})
