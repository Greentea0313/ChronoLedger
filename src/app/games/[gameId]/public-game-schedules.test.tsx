import { render, screen, waitFor } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { PublicSchedule } from "@/lib/public-catalog"

const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))

import { PublicGameSchedules } from "./public-game-schedules"

function schedule(id: string, title: string, overrides: Partial<PublicSchedule> = {}): PublicSchedule {
  return {
    id,
    game_id: "g1",
    title,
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

interface Responses {
  game?: { data: unknown; error: unknown }
  schedules?: { data: unknown; error: unknown }
  characters?: { data: unknown; error: unknown }
}

function mockSupabase(responses: Responses) {
  from.mockImplementation((table: string) => {
    const result =
      table === "games"
        ? responses.game ?? { data: { id: "g1" }, error: null }
        : table === "game_schedules"
          ? responses.schedules ?? { data: [], error: null }
          : responses.characters ?? { data: [], error: null }
    const builder: Record<string, unknown> = {}
    const chain = () => builder
    builder.select = chain
    builder.eq = chain
    builder.in = () => Promise.resolve(result)
    builder.maybeSingle = () => Promise.resolve(result)
    builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject)
    return builder
  })
}

const baseProps = {
  gameId: "g1",
  gameName: "게임A",
  initialSchedules: [schedule("s1", "빌드 일정", { pickup_character_ids: ["c1"], is_rerun: true, start_at_estimated: true })],
  initialCharacters: { c1: { name: "빌드 캐릭터", iconUrl: null } },
  initialNow: "2026-11-30T10:00:00+09:00",
}

describe("PublicGameSchedules (P5, 116-4)", () => {
  beforeEach(() => {
    from.mockReset()
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-30T10:00:00+09:00") })
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  afterEach(() => vi.useRealTimers())

  it("빌드 데이터로 먼저 그리고 복각 배지와 픽업 이름을 보인다", async () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(<PublicGameSchedules {...baseProps} />)
    expect(screen.getByText("빌드 일정")).toBeTruthy()
    expect(screen.getByText("복각")).toBeTruthy()
    expect(screen.getByText("픽업: 빌드 캐릭터")).toBeTruthy()
    expect(screen.getByText("진행 중")).toBeTruthy()
  })

  it("최신 조회에 성공하면 일정을 교체한다", async () => {
    mockSupabase({
      schedules: { data: [schedule("s2", "최신 일정", { pickup_character_ids: ["c2"] })], error: null },
      characters: { data: [{ id: "c2", name: "최신 캐릭터" }], error: null },
    })
    render(<PublicGameSchedules {...baseProps} />)
    expect(await screen.findByText("최신 일정")).toBeTruthy()
    expect(screen.queryByText("빌드 일정")).toBeNull()
    expect(screen.getByText("픽업: 최신 캐릭터")).toBeTruthy()
  })

  it("최신 조회가 실패하면 빌드 데이터를 유지한다", async () => {
    mockSupabase({ schedules: { data: null, error: { message: "boom" } } })
    render(<PublicGameSchedules {...baseProps} />)
    await waitFor(() => expect(from).toHaveBeenCalledWith("game_schedules"))
    expect(screen.getByText("빌드 일정")).toBeTruthy()
  })

  it("조회 중 예외가 나도 빌드 데이터를 유지한다", async () => {
    from.mockImplementation(() => {
      throw new Error("network")
    })
    render(<PublicGameSchedules {...baseProps} />)
    await waitFor(() => expect(from).toHaveBeenCalled())
    expect(screen.getByText("빌드 일정")).toBeTruthy()
  })

  it("게임이 없으면 '게임을 찾을 수 없습니다.'로 바꾼다", async () => {
    mockSupabase({ game: { data: null, error: null } })
    render(<PublicGameSchedules {...baseProps} />)
    expect(await screen.findByText("게임을 찾을 수 없습니다.")).toBeTruthy()
    expect(screen.queryByText("빌드 일정")).toBeNull()
  })

  it("공식 일정만 조회한다(is_official 조건)", async () => {
    const eq = vi.fn()
    from.mockImplementation((table: string) => {
      const builder: Record<string, unknown> = {}
      builder.select = () => builder
      builder.eq = (column: string, value: unknown) => {
        eq(table, column, value)
        return builder
      }
      builder.maybeSingle = () => Promise.resolve({ data: { id: "g1" }, error: null })
      builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve)
      return builder
    })
    render(<PublicGameSchedules {...baseProps} />)
    await waitFor(() => expect(eq).toHaveBeenCalledWith("game_schedules", "is_official", true))
    expect(eq).toHaveBeenCalledWith("game_schedules", "game_id", "g1")
  })

  it("오프라인이면 조회하지 않는다", async () => {
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    mockSupabase({})
    render(<PublicGameSchedules {...baseProps} />)
    await Promise.resolve()
    expect(from).not.toHaveBeenCalled()
    expect(screen.getByText("빌드 일정")).toBeTruthy()
  })

  it("표시할 일정이 없으면 안내 문구를 보인다", async () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(<PublicGameSchedules {...baseProps} initialSchedules={[]} />)
    expect(screen.getByText("게임A의 공개 일정이 아직 없습니다.")).toBeTruthy()
  })

  it("남은 날짜는 서버 HTML에 없고 연 뒤에만 보인다 (R185-05)", () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    const html = renderToString(<PublicGameSchedules {...baseProps} />)
    expect(html).toContain("빌드 일정")
    expect(html).not.toContain("D-")
    render(<PublicGameSchedules {...baseProps} />)
    expect(screen.getByText("종료 D-10")).toBeTruthy()
  })

  it("마지막 날은 종료 시각을, 시작 전은 시작까지 남은 날을 보인다 (R185-05)", () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(
      <PublicGameSchedules
        {...baseProps}
        initialSchedules={[
          schedule("a", "오늘 끝", { end_date: "2026-11-30", end_at: "2026-11-30T23:59:00+09:00" }),
          schedule("b", "시각 없이 오늘 끝", { end_date: "2026-11-30" }),
          schedule("c", "곧 시작", { start_date: "2026-12-03" }),
          schedule("d", "밤에 시작", { start_date: "2026-11-30", start_at: "2026-11-30T20:00:00+09:00" }),
        ]}
      />,
    )
    expect(screen.getByText("오늘 23:59 종료")).toBeTruthy()
    expect(screen.getByText("종료 D-Day")).toBeTruthy()
    expect(screen.getByText("시작 D-3")).toBeTruthy()
    expect(screen.getByText("오늘 시작")).toBeTruthy()
  })

  it("최신 조회가 실패해도 빌드 뒤에 끝난 일정은 최근 종료로 옮긴다 (R185-05)", async () => {
    vi.setSystemTime(new Date("2026-12-11T10:00:00+09:00"))
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(<PublicGameSchedules {...baseProps} />)
    await waitFor(() => expect(from).toHaveBeenCalledWith("game_schedules"))
    expect(screen.getByText("최근 종료 1건")).toBeTruthy()
    expect(screen.queryByText("진행 중")).toBeNull()
  })

  it("캐릭터 이름이 제목에 모두 있으면 픽업 줄을 생략한다 (R185-06)", () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(<PublicGameSchedules {...baseProps} initialSchedules={[schedule("s1", "빌드 캐릭터 픽업", { pickup_character_ids: ["c1"] })]} />)
    expect(screen.queryByText("픽업: 빌드 캐릭터")).toBeNull()
    expect(screen.getByTestId("pickup-avatars")).toBeTruthy()
  })
})
