import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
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
  initialCharacterNames: { c1: "빌드 캐릭터" },
  initialToday: "2026-11-30",
}

describe("PublicGameSchedules (P5, 116-4)", () => {
  beforeEach(() => {
    from.mockReset()
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  it("빌드 데이터로 먼저 그리고 재복각·예상 배지와 픽업 이름을 보인다", async () => {
    mockSupabase({ schedules: { data: null, error: { message: "x" } } })
    render(<PublicGameSchedules {...baseProps} />)
    expect(screen.getByText("빌드 일정")).toBeTruthy()
    expect(screen.getByText("재복각")).toBeTruthy()
    expect(screen.getByText("예상")).toBeTruthy()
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
})
