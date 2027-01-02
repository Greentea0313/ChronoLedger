import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  addMonthsToDateString,
  fetchPublicCharacters,
  fetchPublicGames,
  EMPTY_CATALOG_PLACEHOLDER_ID,
  fetchPublicSchedules,
  getPublicCatalog,
  getStaticGameIds,
  getSiteUrl,
  groupSchedulesByScope,
  isEmptyCatalogAllowed,
  latestUpdatedAt,
  resetPublicCatalogCacheForTests,
  resolveOgImage,
  summarizePickups,
  type PublicSchedule,
} from "./public-catalog"

function schedule(overrides: Partial<PublicSchedule> & Pick<PublicSchedule, "id" | "start_date" | "end_date">): PublicSchedule {
  return {
    game_id: "g1",
    title: overrides.id,
    schedule_type: "PICKUP",
    is_rerun: false,
    start_at: null,
    end_at: null,
    start_at_estimated: false,
    end_at_estimated: false,
    pickup_character_ids: [],
    ...overrides,
  }
}

describe("groupSchedulesByScope (P4, 116-3)", () => {
  const now = new Date("2026-11-30T10:00:00+09:00")

  it("진행 중은 시작일·종료일 당일을 포함한다", () => {
    const groups = groupSchedulesByScope(
      [
        schedule({ id: "starts-today", start_date: "2026-11-30", end_date: "2026-12-05" }),
        schedule({ id: "ends-today", start_date: "2026-11-20", end_date: "2026-11-30" }),
      ],
      now,
    )
    expect(groups.ongoing.map((item) => item.id).sort()).toEqual(["ends-today", "starts-today"])
    expect(groups.upcoming).toHaveLength(0)
    expect(groups.recentlyEnded).toHaveLength(0)
  })

  it("시작일이 내일이면 예정, 어제 끝났으면 최근 종료다", () => {
    const groups = groupSchedulesByScope(
      [
        schedule({ id: "tomorrow", start_date: "2026-12-01", end_date: "2026-12-10" }),
        schedule({ id: "yesterday", start_date: "2026-11-10", end_date: "2026-11-29" }),
      ],
      now,
    )
    expect(groups.upcoming.map((item) => item.id)).toEqual(["tomorrow"])
    expect(groups.recentlyEnded.map((item) => item.id)).toEqual(["yesterday"])
  })

  it("종료일이 정확히 3개월 전이면 포함하고 하루 더 지나면 뺀다", () => {
    const groups = groupSchedulesByScope(
      [
        schedule({ id: "exactly-3-months", start_date: "2026-08-01", end_date: "2026-08-30" }),
        schedule({ id: "3-months-plus-1", start_date: "2026-08-01", end_date: "2026-08-29" }),
      ],
      now,
    )
    expect(groups.recentlyEnded.map((item) => item.id)).toEqual(["exactly-3-months"])
  })

  it("3개월 전 날짜가 없는 달은 그 달 마지막 날로 맞춘다", () => {
    expect(addMonthsToDateString("2026-05-31", -3)).toBe("2026-02-28")
    expect(addMonthsToDateString("2024-05-31", -3)).toBe("2024-02-29")
    expect(addMonthsToDateString("2026-02-15", -3)).toBe("2025-11-15")
    expect(addMonthsToDateString("2026-01-31", -3)).toBe("2025-10-31")
  })

  it("그룹 안 정렬: 진행 중은 종료 임박순, 예정은 시작순, 최근 종료는 최근순", () => {
    const groups = groupSchedulesByScope(
      [
        schedule({ id: "o-late", start_date: "2026-11-01", end_date: "2026-12-20" }),
        schedule({ id: "o-soon", start_date: "2026-11-01", end_date: "2026-12-01" }),
        schedule({ id: "u-late", start_date: "2026-12-20", end_date: "2026-12-30" }),
        schedule({ id: "u-soon", start_date: "2026-12-02", end_date: "2026-12-30" }),
        schedule({ id: "r-old", start_date: "2026-09-01", end_date: "2026-09-10" }),
        schedule({ id: "r-new", start_date: "2026-11-01", end_date: "2026-11-20" }),
      ],
      now,
    )
    expect(groups.ongoing.map((item) => item.id)).toEqual(["o-soon", "o-late"])
    expect(groups.upcoming.map((item) => item.id)).toEqual(["u-soon", "u-late"])
    expect(groups.recentlyEnded.map((item) => item.id)).toEqual(["r-new", "r-old"])
  })

  it("시각이 있으면 시각으로 판정한다: 오늘 새벽에 끝난 픽업은 최근 종료, 오늘 밤에 시작하면 예정 (R185-04)", () => {
    const groups = groupSchedulesByScope(
      [
        schedule({ id: "ended-0359", start_date: "2026-11-16", end_date: "2026-11-30", end_at: "2026-11-30T03:59:00+09:00" }),
        schedule({ id: "ends-2359", start_date: "2026-11-16", end_date: "2026-11-30", end_at: "2026-11-30T23:59:00+09:00" }),
        schedule({ id: "starts-2000", start_date: "2026-11-30", end_date: "2026-12-10", start_at: "2026-11-30T20:00:00+09:00" }),
      ],
      now,
    )
    expect(groups.recentlyEnded.map((item) => item.id)).toEqual(["ended-0359"])
    expect(groups.ongoing.map((item) => item.id)).toEqual(["ends-2359"])
    expect(groups.upcoming.map((item) => item.id)).toEqual(["starts-2000"])
  })

  it("예상 배지·재복각 정보를 그대로 유지한다", () => {
    const groups = groupSchedulesByScope(
      [schedule({ id: "x", start_date: "2026-12-01", end_date: "2026-12-10", is_rerun: true, start_at_estimated: true })],
      now,
    )
    expect(groups.upcoming[0].is_rerun).toBe(true)
    expect(groups.upcoming[0].start_at_estimated).toBe(true)
  })
})

describe("summarizePickups (R185-09)", () => {
  const now = new Date("2026-11-30T10:00:00+09:00")
  const characters = { c1: { name: "가", iconUrl: null }, c2: { name: "나", iconUrl: null } }

  it("픽업만 모아 진행 중은 먼저 끝나는 순, 다음 픽업은 가장 가까운 시작일만 이름으로 돌려준다", () => {
    const summary = summarizePickups(
      [
        schedule({ id: "late", start_date: "2026-11-01", end_date: "2026-12-20", pickup_character_ids: ["c1", "c2"] }),
        schedule({ id: "soon", start_date: "2026-11-01", end_date: "2026-12-01", pickup_character_ids: ["c2"] }),
        schedule({ id: "version", start_date: "2026-11-01", end_date: "2026-11-30", schedule_type: "VERSION" }),
        schedule({ id: "next-unknown", start_date: "2026-12-02", end_date: "2026-12-30", pickup_character_ids: ["deleted"] }),
        schedule({ id: "after-next", start_date: "2026-12-09", end_date: "2026-12-30", pickup_character_ids: ["c1"] }),
      ],
      characters,
      now,
    )
    expect(summary).toMatchObject({ ongoingCount: 3, upcomingCount: 2, currentNames: ["나", "가"], nextNames: ["next-unknown"] })
    expect(summary.endingFirst?.id).toBe("soon")
  })

  it("같은 날 끝나는 픽업은 종료 시각이 빠른 것이 먼저다. 시각이 없으면 그날 끝으로 본다", () => {
    const ending = (id: string, end_at: string | null) => schedule({ id, start_date: "2026-11-01", end_date: "2026-11-30", end_at })
    const summary = summarizePickups(
      [ending("a-none", null), ending("b-2359", "2026-11-30T23:59:00+09:00"), ending("c-1800", "2026-11-30T18:00:00+09:00")],
      characters,
      now,
    )
    expect(summary.endingFirst?.id).toBe("c-1800")
    expect(summary.currentNames).toEqual(["c-1800", "b-2359", "a-none"])
  })

  it("픽업이 없으면 이름은 비고 건수만 남는다", () => {
    const summary = summarizePickups(
      [schedule({ id: "v", start_date: "2026-11-01", end_date: "2026-12-01", schedule_type: "VERSION" })],
      characters,
      now,
    )
    expect(summary).toEqual({ ongoingCount: 1, upcomingCount: 0, currentNames: [], nextNames: [], endingFirst: null })
  })
})

describe("public-catalog 조회 (116-2)", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    resetPublicCatalogCacheForTests()
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co/")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
    // ci.yml이 작업 전체에 PUBLIC_CATALOG_ALLOW_EMPTY=1을 켜 두므로, 옵트아웃 "꺼짐"을 가정하는 테스트가 CI에서 깨지지 않게 비운다.
    vi.stubEnv("PUBLIC_CATALOG_ALLOW_EMPTY", "")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  function ok(rows: unknown[]) {
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(rows) })
  }

  it("anon 키로 공개 조건(APPROVED·is_official)을 붙여 요청하고 개인 테이블은 부르지 않는다", async () => {
    fetchMock.mockImplementation((url: string) => ok(url.includes("/game_schedules") ? [{ id: "s1", game_id: "g1", pickup_character_ids: ["c1"] }] : url.includes("/game_characters") ? [{ id: "c1", name: "캐릭터" }] : [{ id: "g1", name: "게임A" }]))
    const catalog = await getPublicCatalog()
    expect(catalog.games).toHaveLength(1)
    expect(catalog.characters.c1).toEqual({ name: "캐릭터", iconUrl: null })

    const urls = fetchMock.mock.calls.map((call) => call[0] as string)
    expect(urls.every((url) => url.startsWith("https://example.supabase.co/rest/v1/"))).toBe(true)
    expect(urls.some((url) => url.includes("/games?") && url.includes("status=eq.APPROVED"))).toBe(true)
    expect(urls.some((url) => url.includes("/game_schedules?") && url.includes("is_official=eq.true"))).toBe(true)
    const tables = urls.map((url) => /\/rest\/v1\/([a-z_]+)\?/.exec(url)?.[1])
    expect(new Set(tables)).toEqual(new Set(["games", "game_schedules", "game_characters"]))
    fetchMock.mock.calls.forEach((call) => {
      const headers = (call[1] as { headers: Record<string, string> }).headers
      expect(headers.apikey).toBe("anon-key")
      expect(headers.Authorization).toBe("Bearer anon-key")
    })
  })

  it("앱 소스(테스트 제외)에 service role 키 참조가 없다", () => {
    const files: string[] = []
    const walk = (dir: string) => {
      readdirSync(dir).forEach((name) => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path)
      })
    }
    walk(join(process.cwd(), "src"))
    expect(files.length).toBeGreaterThan(50)
    const offenders = files.filter((file) => /service[_-]?role/i.test(readFileSync(file, "utf8")))
    expect(offenders).toEqual([])
  })

  it("1,000건을 넘으면 offset으로 끝까지 읽는다", async () => {
    const full = Array.from({ length: 1000 }, (_, index) => ({ id: `g${index}`, name: "n", default_icon_url: null }))
    fetchMock
      .mockImplementationOnce(() => ok(full))
      .mockImplementationOnce(() => ok([{ id: "last", name: "n", default_icon_url: null }]))
    const games = await fetchPublicGames()
    expect(games).toHaveLength(1001)
    expect((fetchMock.mock.calls[1][0] as string)).toContain("offset=1000")
  })

  it("HTTP 오류는 던진다 (P9: 빌드 실패)", async () => {
    fetchMock.mockImplementation(() => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve([]) }))
    await expect(fetchPublicSchedules()).rejects.toThrow("HTTP 401")
  })

  it("PUBLIC_CATALOG_ALLOW_EMPTY=1이면 조회 실패 때 빈 카탈로그로 계속 진행하고 경고한다 (CI 전용)", async () => {
    vi.stubEnv("PUBLIC_CATALOG_ALLOW_EMPTY", "1")
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")))
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const catalog = await getPublicCatalog()
    expect(catalog.games).toEqual([])
    expect(catalog.schedulesByGame.size).toBe(0)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("PUBLIC_CATALOG_ALLOW_EMPTY"))
    warn.mockRestore()
  })

  it("옵트아웃은 정확히 1일 때만 켜지고 그 밖의 값에서는 네트워크 오류도 던진다", async () => {
    vi.stubEnv("PUBLIC_CATALOG_ALLOW_EMPTY", "true")
    expect(isEmptyCatalogAllowed()).toBe(false)
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")))
    await expect(getPublicCatalog()).rejects.toThrow("fetch failed")
  })

  it("정적 경로: 게임이 있으면 그 ID, 비었으면 옵트아웃일 때만 자리표시 경로 1개", () => {
    expect(getStaticGameIds({ games: [{ id: "g1", name: "n", default_icon_url: null }] })).toEqual(["g1"])
    expect(getStaticGameIds({ games: [] })).toEqual([])
    vi.stubEnv("PUBLIC_CATALOG_ALLOW_EMPTY", "1")
    expect(getStaticGameIds({ games: [] })).toEqual([EMPTY_CATALOG_PLACEHOLDER_ID])
    expect(getStaticGameIds({ games: [{ id: "g1", name: "n", default_icon_url: null }] })).toEqual(["g1"])
  })

  it("환경 변수가 없으면 던진다", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    await expect(fetchPublicGames()).rejects.toThrow("NEXT_PUBLIC_SUPABASE_URL")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("캐릭터는 100개씩 나눠 조회한다", async () => {
    fetchMock.mockImplementation(() => ok([]))
    await fetchPublicCharacters(Array.from({ length: 250 }, (_, index) => `c${index}`))
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("실패한 조회 결과는 캐시하지 않고 성공한 결과는 재사용한다", async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve([]) }))
    await expect(getPublicCatalog()).rejects.toThrow()
    fetchMock.mockImplementation(() => ok([]))
    await getPublicCatalog()
    const callsAfterFirstSuccess = fetchMock.mock.calls.length
    await getPublicCatalog()
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstSuccess)
  })
})

describe("사이트 주소·OG 이미지·갱신 시각 (116-5)", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("NEXT_PUBLIC_SITE_URL이 있으면 오리진만, 없거나 잘못되면 null", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gachanote.example/some/path/")
    expect(getSiteUrl()).toBe("https://gachanote.example")
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    expect(getSiteUrl()).toBeNull()
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "not a url")
    expect(getSiteUrl()).toBeNull()
  })

  it("OG 이미지는 game-assets 공개 URL만 쓰고 그 밖은 앱 기본 아이콘이다", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co")
    expect(resolveOgImage("https://example.supabase.co/storage/v1/object/public/game-assets/games/abc.webp")).toBe(
      "https://example.supabase.co/storage/v1/object/public/game-assets/games/abc.webp",
    )
    expect(resolveOgImage("data:image/webp;base64,AAAA")).toBe("/icons/icon-512.png")
    expect(resolveOgImage("https://evil.example/x.png")).toBe("/icons/icon-512.png")
    expect(resolveOgImage(null)).toBe("/icons/icon-512.png")
  })

  it("최신 updated_at을 고른다", () => {
    expect(
      latestUpdatedAt([
        schedule({ id: "a", start_date: "2026-01-01", end_date: "2026-01-02", updated_at: "2026-02-01T00:00:00Z" }),
        schedule({ id: "b", start_date: "2026-01-01", end_date: "2026-01-02", updated_at: "2026-03-01T00:00:00Z" }),
        schedule({ id: "c", start_date: "2026-01-01", end_date: "2026-01-02", updated_at: null }),
      ]),
    ).toBe("2026-03-01T00:00:00Z")
    expect(latestUpdatedAt([])).toBeUndefined()
  })
})
