import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { Simulate } from "react-dom/test-utils"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import GamesPage from "./page"
import { buildScheduleTree } from "@/lib/schedule-version-tree"
import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"

const { from, rpc, useAuth, downloadUserIcon, deleteUserIcon, uploadUserIcon, preparePersonalImageBlob, loadSchedulePreference, getKstToday } = vi.hoisted(() => ({
  uploadUserIcon: vi.fn(),
  preparePersonalImageBlob: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn().mockResolvedValue({ error: null }),
  getKstToday: vi.fn(),
  useAuth: vi.fn(),
  downloadUserIcon: vi.fn(),
  deleteUserIcon: vi.fn(),
  loadSchedulePreference: vi.fn(),
}))

// R149 D9: pin the beta features as not graduated so releasing (graduating) them does not change this page's beta-vs-production assertions.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/storage-upload", () => ({
  downloadUserIcon,
  deleteUserIcon,
  uploadUserIcon,
}))
vi.mock("@/lib/image-resizer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/image-resizer")>()),
  preparePersonalImageBlob,
}))
vi.mock("@/lib/schedule-preferences", () => ({ loadSchedulePreference }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday }))
// R153: spy wrapper so one test can make the tree throw (the real function stays the default).
vi.mock("@/lib/schedule-version-tree", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/schedule-version-tree")>()
  return { ...actual, buildScheduleTree: vi.fn(actual.buildScheduleTree) }
})

const mockUserGames = [
  {
    id: "user-game-1",
    game_id: "game-1",
    custom_icon_path: null,
    games: { id: "game-1", name: "원신", default_icon_url: "https://example.com/icon1.png" },
  },
  {
    id: "user-game-2",
    game_id: "game-2",
    custom_icon_path: null,
    games: { id: "game-2", name: "붕괴: 스타레일", default_icon_url: null },
  },
]

const mockSchedules = [
  {
    id: "sch-1",
    game_id: "game-1",
    title: "5.1 버전 업데이트",
    schedule_type: "VERSION",
    start_date: "2026-10-09",
    end_date: "2026-11-20",
    memo: "공식 5.1 패치",
  },
]

function createQuery(table: string) {
  const getResult = () => {
    if (table === "user_games") return { data: mockUserGames, error: null }
    if (table === "game_schedules") return { data: mockSchedules, error: null }
    if (table === "games") return { data: [{ id: "game-1", name: "원신" }], error: null }
    return { data: [], error: null }
  }

  type MockQuery = {
    select: ReturnType<typeof vi.fn>
    eq: ReturnType<typeof vi.fn>
    gte: ReturnType<typeof vi.fn>
    in: ReturnType<typeof vi.fn>
    order: ReturnType<typeof vi.fn>
    delete: ReturnType<typeof vi.fn>
    insert: ReturnType<typeof vi.fn>
    upsert: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    then: ReturnType<typeof vi.fn>
  }
  const query: Partial<MockQuery> = {}
  const select = vi.fn().mockReturnValue(query)
  const eq = vi.fn().mockReturnValue(query)
  const gte = vi.fn().mockReturnValue(query)
  const inFilter = vi.fn().mockReturnValue(query)
  const order = vi.fn().mockReturnValue(query)
  const del = vi.fn().mockReturnValue(query)
  const insert = vi.fn()
  const upsert = vi.fn()
  const update = vi.fn().mockReturnValue(query)
  const then = vi.fn((resolve: (val: unknown) => unknown) => Promise.resolve(getResult()).then(resolve))
  Object.assign(query, { select, eq, gte, in: inFilter, order, delete: del, insert, upsert, update, then })
  return query as MockQuery
}

const countOccurrences = (text: string) => (document.body.textContent ?? "").split(text).length - 1

describe("GamesPage", () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    window.localStorage.clear()
    ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    getKstToday.mockReturnValue("2026-11-09")
    useAuth.mockReturnValue({ user: { id: "test-user-id" } })
    downloadUserIcon.mockResolvedValue(null)
    deleteUserIcon.mockResolvedValue(undefined)
    loadSchedulePreference.mockResolvedValue({ showUnofficialSchedules: false, isAvailable: true })
    from.mockImplementation((table: string) => createQuery(table))
    vi.spyOn(window, "confirm").mockReturnValue(true)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    document.body.querySelectorAll('[role="dialog"]').forEach((el) => el.remove())
    vi.clearAllMocks()
  })

  it("renders page header and action buttons (+ 구독 추가, + 추가 요청)", async () => {
    await act(async () => root.render(<GamesPage />))
    expect(container.textContent).toContain("게임")
    expect(container.textContent).toContain("내가 구독 중인 게임을 관리하고")

    const subscribeButtons = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.includes("구독 추가")
    )
    expect(subscribeButtons.length).toBe(1)

    const requestButtons = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.includes("+ 추가 요청")
    )
    expect(requestButtons.length).toBe(1)
  })

  it("registers a custom game icon (WebP and GIF) through the shared image dialog", async () => {
    const gif = new Blob(["GIF89a"], { type: "image/gif" })
    preparePersonalImageBlob.mockResolvedValue({ blob: gif, contentType: "image/gif", ext: "gif" })
    uploadUserIcon.mockResolvedValue("test-user-id/game-2.gif")
    vi.spyOn(window, "alert").mockImplementation(() => undefined)
    URL.createObjectURL = vi.fn(() => "blob:preview")
    URL.revokeObjectURL = vi.fn()

    const updateSpy = vi.fn(() => ({
      eq: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    }))
    const baseFrom = from.getMockImplementation()!
    from.mockImplementation((table: string) => {
      const q = baseFrom(table)
      if (table === "user_games") {
        q.update = updateSpy
      }
      return q
    })

    await act(async () => root.render(<GamesPage />))

    const trigger = container.querySelector('button[title="아이콘 등록/변경"]') as HTMLButtonElement
    await act(async () => {
      Simulate.click(trigger)
    })
    const dialog = document.body.querySelector('[data-testid="image-source-dialog"]') as HTMLElement
    expect(dialog).toBeTruthy()
    expect(document.body.textContent).toContain("붕괴: 스타레일 아이콘 등록")

    const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement
    expect(fileInput.accept).toContain("image/gif")

    const file = new File(["GIF89a"], "icon.gif", { type: "image/gif" })
    await act(async () => {
      Simulate.change(fileInput, { target: { files: [file] } } as never)
    })
    const register = Array.from(document.body.querySelectorAll("button")).find((button) => button.textContent === "등록") as HTMLButtonElement
    await act(async () => {
      Simulate.click(register)
    })

    expect(preparePersonalImageBlob).toHaveBeenCalledWith(file)
    expect(uploadUserIcon).toHaveBeenCalledWith("test-user-id", "game-2", gif)
    expect(updateSpy).toHaveBeenCalledWith({ custom_icon_path: "test-user-id/game-2.gif" })
    expect(document.body.querySelector('[data-testid="image-source-dialog"]')).toBeNull()
  })

  it("restores the default icon from the icon dialog (storage delete, then custom_icon_path null)", async () => {
    downloadUserIcon.mockImplementation(async (_userId: string, gameId: string) => (gameId === "game-2" ? "blob:custom" : null))
    const updateEq = vi.fn().mockResolvedValue({ error: null })
    const updateSpy = vi.fn(() => ({ eq: vi.fn(() => ({ eq: updateEq })) }))
    const baseFrom = from.getMockImplementation()!
    from.mockImplementation((table: string) => {
      const q = baseFrom(table)
      if (table === "user_games") q.update = updateSpy
      return q
    })
    await act(async () => root.render(<GamesPage />))

    const triggers = () => Array.from(container.querySelectorAll('button[title="아이콘 등록/변경"]')) as HTMLButtonElement[]
    const restoreButton = () =>
      Array.from(document.body.querySelectorAll("button")).find((button) => button.textContent === "기본 아이콘 복원")

    await act(async () => {
      Simulate.click(triggers()[0])
    })
    await act(async () => {
      Simulate.click(restoreButton()!)
    })

    expect(deleteUserIcon).toHaveBeenCalledWith("test-user-id", "game-2")
    expect(updateSpy).toHaveBeenCalledWith({ custom_icon_path: null })
    expect(deleteUserIcon.mock.invocationCallOrder[0]).toBeLessThan(updateSpy.mock.invocationCallOrder[0])
    expect(document.body.querySelector('[data-testid="image-source-dialog"]')).toBeNull()
    expect(container.querySelector('img[src="blob:custom"]')).toBeNull()
    expect(document.body.textContent).toContain("아이콘 복원 완료")
  })

  it("does not offer icon restore for a game without a custom icon", async () => {
    await act(async () => root.render(<GamesPage />))
    await act(async () => {
      Simulate.click(container.querySelector('button[title="아이콘 등록/변경"]') as HTMLButtonElement)
    })
    expect(document.body.querySelector('[data-testid="image-source-dialog"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain("기본 아이콘 복원")
  })

  it("keeps custom_icon_path when the stored icon cannot be deleted", async () => {
    downloadUserIcon.mockResolvedValue("blob:custom")
    deleteUserIcon.mockRejectedValue(new Error("remove failed"))
    const updateSpy = vi.fn()
    const baseFrom = from.getMockImplementation()!
    from.mockImplementation((table: string) => {
      const q = baseFrom(table)
      if (table === "user_games") q.update = updateSpy
      return q
    })
    await act(async () => root.render(<GamesPage />))
    await act(async () => {
      Simulate.click(container.querySelector('button[title="아이콘 등록/변경"]') as HTMLButtonElement)
    })
    await act(async () => {
      Simulate.click(Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "기본 아이콘 복원")!)
    })

    expect(updateSpy).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain("아이콘 복원 실패")
    expect(container.querySelector('img[src="blob:custom"]')).not.toBeNull()
  })

  it("hides game request button for admin users", async () => {
    useAuth.mockReturnValue({ user: { id: "admin-id" }, role: "admin" })
    await act(async () => root.render(<GamesPage />))

    expect(container.textContent).toContain("내가 구독 중인 게임을 관리합니다.")
    const requestButtons = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.includes("+ 추가 요청")
    )
    expect(requestButtons.length).toBe(0)

    const subscribeButtons = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.includes("구독 추가")
    )
    expect(subscribeButtons.length).toBe(1)
  })

  it("renders subscribed games list and cards", async () => {
    await act(async () => root.render(<GamesPage />))
    expect(container.textContent).toContain("원신")
    expect(container.textContent).toContain("붕괴: 스타레일")
    expect(container.textContent).toContain("2개 구독 중")
  })

  it("handles game unsubscription when confirm is accepted", async () => {
    const deleteQuery = createQuery("user_games")
    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        deleteQuery.delete.mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        })
        return deleteQuery
      }
      return createQuery(table)
    })

    await act(async () => root.render(<GamesPage />))
    const unsubscribeBtn = container.querySelector('button[title="구독 해제"]')
    expect(unsubscribeBtn).not.toBeNull()

    await act(async () => {
      Simulate.click(unsubscribeBtn!)
      await Promise.resolve()
    })

    const confirmBtn = Array.from(document.body.querySelectorAll('[role="dialog"] button')).find(
      (b) => b.textContent?.trim() === "구독 해제"
    )
    expect(confirmBtn).toBeTruthy()
    await act(async () => {
      Simulate.click(confirmBtn!)
      await Promise.resolve()
    })

    expect(deleteQuery.delete).toHaveBeenCalled()
  })

  it("opens the schedule sheet when clicking schedule button", async () => {
    await act(async () => root.render(<GamesPage />))
    const scheduleBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("일정 보기")
    )
    expect(scheduleBtn).toBeDefined()

    await act(async () => {
      Simulate.click(scheduleBtn!)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(document.body.textContent).toContain("붕괴: 스타레일 일정")
  })

  it("includes unofficial schedules and labels them when the user preference is enabled", async () => {
    loadSchedulePreference.mockResolvedValueOnce({ showUnofficialSchedules: true, isAvailable: true })
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "game_schedules") {
        q.then = vi.fn((resolve: (val: unknown) => unknown) =>
          Promise.resolve({
            data: [
              { ...mockSchedules[0], is_official: true },
              { ...mockSchedules[0], id: "sch-unofficial", title: "테스트 서버 일정", is_official: false },
            ],
            error: null,
          }).then(resolve)
        )
      }
      return q
    })

    await act(async () => {
      root.render(<GamesPage />)
      await Promise.resolve()
      await Promise.resolve()
    })
    const scheduleBtn = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("일정 보기")
    )
    expect(scheduleBtn).toBeDefined()

    await act(async () => {
      Simulate.click(scheduleBtn!)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(document.body.textContent).toContain("테스트 서버 일정")
    expect(document.body.textContent).toContain("[비공식]")
  })

  it("renders schedule title and memo with slash separated into block elements for line breaks", async () => {
    getKstToday.mockReturnValue("2026-10-15")
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "game_schedules") {
        q.then = vi.fn((resolve: (val: unknown) => unknown) =>
          Promise.resolve({
            data: [
              {
                id: "sch-slash",
                game_id: "game-1",
                title: "전반 픽업 캐릭터 / 후반 픽업 캐릭터",
                schedule_type: "PICKUP",
                start_date: "2026-10-09",
                end_date: "2026-10-29",
                memo: "전반 메모 / 후반 메모",
              },
            ],
            error: null,
          }).then(resolve)
        )
      }
      return q
    })

    await act(async () => root.render(<GamesPage />))
    const scheduleBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("일정 보기")
    )
    expect(scheduleBtn).toBeDefined()

    await act(async () => {
      Simulate.click(scheduleBtn!)
      await Promise.resolve()
      await Promise.resolve()
    })

    const blockSpans = Array.from(
      document.body.querySelectorAll("span.block")
    ).map((el) => el.textContent)

    expect(blockSpans).toContain("전반 픽업 캐릭터")
    expect(blockSpans).toContain("후반 픽업 캐릭터")
    expect(blockSpans).toContain("전반 메모")
    expect(blockSpans).toContain("후반 메모")
  })

  it("sorts subscribed games in Korean alphabetical order (붕괴: 스타레일 before 원신)", async () => {
    await act(async () => root.render(<GamesPage />))
    const headings = Array.from(container.querySelectorAll("h3")).map((h) => h.textContent)
    expect(headings).toEqual(["붕괴: 스타레일", "원신"])
  })

  it("paginates games with 12 items per page and renders pagination bar", async () => {
    const manyGames = Array.from({ length: 15 }, (_, i) => ({
      id: `user-game-${i + 1}`,
      game_id: `game-${i + 1}`,
      custom_icon_path: null,
      games: {
        id: `game-${i + 1}`,
        name: `게임 ${String(i + 1).padStart(2, "0")}`,
        default_icon_url: null,
      },
    }))

    from.mockImplementation((table: string) => {
      if (table === "user_games") {
        const query = createQuery("user_games")
        const then = vi.fn((resolve: (val: unknown) => unknown) =>
          Promise.resolve({ data: manyGames, error: null }).then(resolve)
        )
        query.then = then
        return query
      }
      return createQuery(table)
    })

    await act(async () => root.render(<GamesPage />))

    const paginationInfo = container.querySelector('[data-testid="pagination-info"]')
    expect(paginationInfo?.textContent).toContain("총 15개 중 1 - 12개 표시 (페이지 1 / 2)")

    // 1페이지에는 12개 카드만 렌더링되어야 함
    const headingsPage1 = Array.from(container.querySelectorAll("h3"))
    expect(headingsPage1.length).toBe(12)

    // 2페이지 버튼 클릭
    const page2Btn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-label") === "2 페이지로 이동"
    )
    expect(page2Btn).toBeDefined()

    await act(async () => {
      Simulate.click(page2Btn!)
      await Promise.resolve()
    })

    expect(paginationInfo?.textContent).toContain("총 15개 중 13 - 15개 표시 (페이지 2 / 2)")
    const headingsPage2 = Array.from(container.querySelectorAll("h3"))
    expect(headingsPage2.length).toBe(3)
  })

  describe("게임별 상시 메모", () => {
    const gamesWithMemo = [
      { ...mockUserGames[0], memo: "40연차 모으는 중" },
      { ...mockUserGames[1], memo: null },
    ]

    function mockUserGamesWithUpdate(updateResult: { error: unknown } = { error: null }) {
      const secondEq = vi.fn().mockResolvedValue(updateResult)
      const firstEq = vi.fn().mockReturnValue({ eq: secondEq })
      const update = vi.fn().mockReturnValue({ eq: firstEq })
      from.mockImplementation((table: string) => {
        if (table === "user_games") {
          const query = createQuery("user_games") as ReturnType<typeof createQuery> & { update?: typeof update }
          query.then = vi.fn((resolve: (val: unknown) => unknown) =>
            Promise.resolve({ data: gamesWithMemo, error: null }).then(resolve)
          )
          query.update = update
          return query
        }
        return createQuery(table)
      })
      return { update, firstEq, secondEq }
    }

    const buttonsByText = (text: string) =>
      Array.from(document.body.querySelectorAll("button")).filter((b) => b.textContent?.trim() === text)

    async function click(el: Element) {
      await act(async () => {
        Simulate.click(el)
        await Promise.resolve()
      })
    }

    async function typeMemo(gameName: string, value: string) {
      const textarea = (document.body.querySelector(`textarea[aria-label="${gameName} 메모 입력"]`) || container.querySelector(`textarea[aria-label="${gameName} 메모 입력"]`)) as HTMLTextAreaElement
      expect(textarea).not.toBeNull()
      await act(async () => {
        Simulate.change(textarea, { target: { value } as unknown as EventTarget })
      })
      return textarea
    }

    it("renders the saved memo with an edit button and a write button for games without a memo", async () => {
      mockUserGamesWithUpdate()
      await act(async () => root.render(<GamesPage />))

      expect(container.textContent).toContain("40연차 모으는 중")
      expect(container.textContent).toContain("상시 메모")
      expect(buttonsByText("메모 수정")).toHaveLength(1)
      expect(buttonsByText("메모 작성")).toHaveLength(1)
    })

    it("saves a trimmed new memo scoped to the user's row and updates the card immediately", async () => {
      const { update, firstEq, secondEq } = mockUserGamesWithUpdate()
      await act(async () => root.render(<GamesPage />))

      await click(buttonsByText("메모 작성")[0])
      await typeMemo("붕괴: 스타레일", "  주간 보스 파밍  ")
      await click(buttonsByText("저장")[0])

      expect(update).toHaveBeenCalledWith({ memo: "주간 보스 파밍" })
      expect(firstEq).toHaveBeenCalledWith("id", "user-game-2")
      expect(secondEq).toHaveBeenCalledWith("user_id", "test-user-id")
      expect(document.body.querySelector("textarea")).toBeNull()
      expect(container.textContent).toContain("주간 보스 파밍")
      expect(buttonsByText("메모 수정")).toHaveLength(2)
      expect(buttonsByText("메모 작성")).toHaveLength(0)
    })

    it("prefills the existing memo on edit and stores null when the memo is cleared", async () => {
      const { update, firstEq } = mockUserGamesWithUpdate()
      await act(async () => root.render(<GamesPage />))

      await click(buttonsByText("메모 수정")[0])
      const textarea = (document.body.querySelector('textarea[aria-label="원신 메모 입력"]') || container.querySelector('textarea[aria-label="원신 메모 입력"]')) as HTMLTextAreaElement
      expect(textarea.value).toBe("40연차 모으는 중")

      await typeMemo("원신", "   ")
      await click(buttonsByText("저장")[0])

      expect(update).toHaveBeenCalledWith({ memo: null })
      expect(firstEq).toHaveBeenCalledWith("id", "user-game-1")
      expect(container.textContent).not.toContain("40연차 모으는 중")
      expect(buttonsByText("메모 작성")).toHaveLength(2)
    })

    it("inserts a tab character instead of moving focus when Tab is pressed in the memo textarea", async () => {
      mockUserGamesWithUpdate()
      await act(async () => root.render(<GamesPage />))

      await click(buttonsByText("메모 수정")[0])
      const textarea = await typeMemo("원신", "ab")
      textarea.setSelectionRange(1, 1)
      const preventDefault = vi.fn()
      await act(async () => {
        Simulate.keyDown(textarea, { key: "Tab", preventDefault })
      })

      expect(preventDefault).toHaveBeenCalled()
      expect(textarea.value).toBe("a	b")
    })

    it("discards edits on cancel without calling the server", async () => {
      const { update } = mockUserGamesWithUpdate()
      await act(async () => root.render(<GamesPage />))

      await click(buttonsByText("메모 수정")[0])
      await typeMemo("원신", "바뀐 내용")
      await click(buttonsByText("취소")[0])

      expect(update).not.toHaveBeenCalled()
      expect(document.body.querySelector("textarea")).toBeNull()
      expect(container.textContent).toContain("40연차 모으는 중")
      expect(container.textContent).not.toContain("바뀐 내용")
    })

    it("alerts and keeps the editor open when saving fails", async () => {
      mockUserGamesWithUpdate({ error: new Error("network down") })
      await act(async () => root.render(<GamesPage />))

      await click(buttonsByText("메모 작성")[0])
      await typeMemo("붕괴: 스타레일", "저장 실패 테스트")
      await click(buttonsByText("저장")[0])

      expect(document.body.textContent).toContain("메모 저장에 실패했습니다")
      const okBtn = Array.from(document.body.querySelectorAll('[role="dialog"] button')).find(
        (b) => b.textContent?.trim() === "확인"
      )
      if (okBtn) await click(okBtn)
      expect(document.body.querySelector('textarea[aria-label="붕괴: 스타레일 메모 입력"]')).not.toBeNull()
      expect(buttonsByText("메모 수정")).toHaveLength(1)
    })
  })

  it("renders R42 schedule tree with ON AIR, version accordion toggle, and standalone schedules", async () => {
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "game_schedules") {
        q.then = vi.fn((resolve: (val: unknown) => unknown) =>
          Promise.resolve({
            data: [
              {
                id: "ver-1",
                game_id: "game-1",
                title: "1.0 버전 업데이트",
                schedule_type: "VERSION",
                start_date: "2026-11-01",
                end_date: "2026-11-20",
                memo: "1.0 패치",
              },
              {
                id: "pickup-1",
                game_id: "game-1",
                title: "픽업 캐릭터 A",
                schedule_type: "PICKUP",
                start_date: "2026-11-15",
                end_date: "2026-11-20",
                memo: "후반 픽업",
              },
              {
                id: "ver-2",
                game_id: "game-1",
                title: "2.0 버전 업데이트",
                schedule_type: "VERSION",
                start_date: "2026-12-01",
                end_date: "2026-12-31",
                memo: "2.0 패치",
              },
              {
                id: "contents-2",
                game_id: "game-1",
                title: "신규 지역 탐험",
                schedule_type: "CONTENTS",
                start_date: "2026-12-05",
                end_date: "2026-12-25",
                memo: "겨울 이벤트",
              },
              {
                id: "standalone-1",
                game_id: "game-1",
                title: "새해 특별 이벤트",
                schedule_type: "CONTENTS",
                start_date: "2027-01-01",
                end_date: "2027-01-10",
                memo: "단독 이벤트",
              },
            ],
            error: null,
          }).then(resolve)
        )
      }
      return q
    })

    await act(async () => root.render(<GamesPage />))

    const scheduleBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("일정 보기")
    )
    expect(scheduleBtn).toBeDefined()

    await act(async () => {
      Simulate.click(scheduleBtn!)
      await Promise.resolve()
      await Promise.resolve()
    })

    // 1. 진행 중인 일정 · ON AIR
    expect(document.body.textContent).toContain("진행 중인 일정 · ON AIR")

    // 2. 별도 버전별 일정 아코디언 중복 섹션은 없고, 모든 비과거 일정은 ON AIR / 다음 예정 일정에 1번씩만 나온다
    expect(document.body.textContent).not.toContain("버전별 일정")
    expect(countOccurrences("1.0 버전 업데이트")).toBe(1)
    expect(countOccurrences("2.0 버전 업데이트")).toBe(1)
    expect(countOccurrences("픽업 캐릭터 A")).toBe(1)
    expect(countOccurrences("신규 지역 탐험")).toBe(1)

    // 3. R83: 기타 일정 영역도 없고, 어느 버전에도 속하지 않는 일정도 다음 예정 일정에 한 번만 나온다
    expect(document.body.textContent).not.toContain("기타 일정")
    expect(countOccurrences("새해 특별 이벤트")).toBe(1)
    expect(document.body.querySelector('section[aria-label="다음 예정 일정"]')?.textContent).toContain("새해 특별 이벤트")
  })

  it("R85: splits 진행 중 / 다음 예정 / 지난 일정 by start and end times and shows the time period", async () => {
    // KST today is mocked as 2026-11-09; pin the clock to 10:00 KST that day.
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-11-09T10:00:00+09:00"))
    const at = (time: string) => new Date(`2026-11-09T${time}:00+09:00`).toISOString()
    try {
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "game_schedules") {
          q.then = vi.fn((resolve: (val: unknown) => unknown) =>
            Promise.resolve({
              data: [
                { id: "t-ended", game_id: "game-1", title: "새벽에 끝난 이벤트", schedule_type: "CONTENTS", start_date: "2026-11-05", end_date: "2026-11-09", end_at: at("04:59"), memo: null },
                { id: "t-ongoing", game_id: "game-1", title: "진행 중 이벤트", schedule_type: "CONTENTS", start_date: "2026-11-05", end_date: "2026-11-09", end_at: at("23:59"), end_at_estimated: true, memo: null },
                { id: "t-later", game_id: "game-1", title: "저녁에 시작하는 이벤트", schedule_type: "CONTENTS", start_date: "2026-11-09", end_date: "2026-11-12", start_at: at("20:00"), memo: null },
              ],
              error: null,
            }).then(resolve),
          )
        }
        return q
      })

      await act(async () => root.render(<GamesPage />))
      const scheduleBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("일정 보기"))
      await act(async () => {
        Simulate.click(scheduleBtn!)
        await Promise.resolve()
        await Promise.resolve()
      })

      const onAir = document.body.querySelector('section[aria-label="진행 중인 일정"]')
      const upcoming = document.body.querySelector('section[aria-label="다음 예정 일정"]')
      const past = document.body.querySelector('section[aria-label="지난 일정 기록"]')
      expect(onAir?.textContent).toContain("진행 중 이벤트")
      expect(onAir?.textContent).toContain("2026-11-05 ~ 2026-11-09 23:59(예상)")
      expect(onAir?.textContent).toContain("오늘 23:59 종료")
      expect(onAir?.textContent).not.toContain("새벽에 끝난 이벤트")
      expect(onAir?.textContent).not.toContain("저녁에 시작하는 이벤트")
      expect(upcoming?.textContent).toContain("저녁에 시작하는 이벤트")
      expect(upcoming?.textContent).toContain("2026-11-09 20:00 ~ 2026-11-12")
      expect(past?.textContent).toContain("지난 일정 기록 (1건)")
    } finally {
      vi.useRealTimers()
    }
  })

  it("renders guest mode notice when user is unauthenticated", async () => {
    useAuth.mockReturnValue({ user: null, role: null })
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "games") {
        q.then = vi.fn((resolve: (val: unknown) => unknown) =>
          Promise.resolve({
            data: [{ id: "game-guest-1", name: "게스트 게임", default_icon_url: null }],
            error: null,
          }).then(resolve)
        )
      }
      return q
    })

    await act(async () => root.render(<GamesPage />))

    expect(container.textContent).toContain("게임 일정")
    expect(container.textContent).toContain(
      "게스트 모드에서는 승인된 게임의 공식 일정만 열람할 수 있습니다."
    )
    expect(container.textContent).toContain("게스트 게임")

    // 게스트 카드 레이아웃 및 w-14 h-14 아이콘 래퍼 검증
    const iconWrapper = container.querySelector(".w-14.h-14")
    expect(iconWrapper).not.toBeNull()
    expect(iconWrapper?.className).toContain("overflow-hidden")

    // 게임 이름이 h3.truncate 태그로 렌더링되는지 검증
    const gameHeading = container.querySelector("h3.truncate")
    expect(gameHeading?.textContent).toBe("게스트 게임")

    // 풀폭 일정 보기 버튼 검증
    const scheduleBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("일정 보기")
    )
    expect(scheduleBtn).toBeDefined()
    expect(scheduleBtn?.className).toContain("flex-1")

    // 메모, 순서 이동, 아이콘 커스터마이징, 구독 해제 등 로그인 전용 액션 미노출 검증
    expect(container.textContent).not.toContain("상시 메모")
    expect(container.textContent).not.toContain("메모 작성")
    expect(container.textContent).not.toContain("공용 일정 연동 중")
    expect(container.querySelector('button[title="아이콘 등록/변경"]')).toBeNull()
    expect(container.querySelector('button[aria-label*="순서"]')).toBeNull()
    expect(container.querySelector('button[aria-label*="구독 해제"]')).toBeNull()

    await act(async () => {
      Simulate.click(scheduleBtn!)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(document.body.textContent).toContain("게스트 게임 일정")
    expect(document.body.textContent).toContain(
      "관리자가 등록한 픽업, 버전 및 콘텐츠 업데이트 일정입니다."
    )
  })

  describe("R38 game order and onboarding", () => {
    const cardTitles = () => Array.from(container.querySelectorAll("h3.truncate")).map((el) => el.textContent)
    const orderButton = (kind: "위로" | "아래로", name: string) =>
      container.querySelector(`button[aria-label="순서 ${kind}: ${name}"]`) as HTMLButtonElement

    it("sorts my games by name by default and disables the outer move buttons", async () => {
      await act(async () => root.render(<GamesPage />))

      expect(cardTitles()).toEqual(["붕괴: 스타레일", "원신"])
      expect(orderButton("위로", "붕괴: 스타레일").disabled).toBe(true)
      expect(orderButton("아래로", "붕괴: 스타레일").disabled).toBe(false)
      expect(orderButton("위로", "원신").disabled).toBe(false)
      expect(orderButton("아래로", "원신").disabled).toBe(true)
    })

    it("moves a game and persists the new order for the user", async () => {
      await act(async () => root.render(<GamesPage />))
      await act(async () => {
        Simulate.click(orderButton("위로", "원신"))
      })

      expect(cardTitles()).toEqual(["원신", "붕괴: 스타레일"])
      expect(JSON.parse(window.localStorage.getItem("gachanote:game-order:test-user-id") ?? "[]")).toEqual(["game-1", "game-2"])
    })

    it("applies a stored order on load and keeps unlisted games after it by name", async () => {
      window.localStorage.setItem("gachanote:game-order:test-user-id", JSON.stringify(["game-1"]))
      await act(async () => root.render(<GamesPage />))

      expect(cardTitles()).toEqual(["원신", "붕괴: 스타레일"])
    })

    describe("onboarding modal", () => {
      const withNoSubscriptions = () => {
        const insert = vi.fn().mockResolvedValue({ error: null })
        from.mockImplementation((table: string) => {
          const q = createQuery(table)
          if (table === "user_games") {
            q.then = vi.fn((resolve: (val: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve))
            q.upsert = insert
          }
          if (table === "games") {
            q.order = vi.fn().mockResolvedValue({ data: [{ id: "game-1", name: "원신", default_icon_url: null }], error: null })
          }
          return q
        })
        return insert
      }
      const flushAll = async () => {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0))
        })
      }

      beforeEach(() => {
        window.localStorage.clear()
      })

      it("opens automatically for a signed-in user without subscriptions", async () => {
        withNoSubscriptions()
        await act(async () => root.render(<GamesPage />))
        await flushAll()

        expect(document.body.textContent).toContain("구독할 게임을 선택하세요")
      })

      it("stays closed once dismissed", async () => {
        withNoSubscriptions()
        window.localStorage.setItem("gachanote:game-onboarding-dismissed:test-user-id", "1")
        await act(async () => root.render(<GamesPage />))
        await flushAll()

        expect(document.body.textContent).not.toContain("구독할 게임을 선택하세요")
      })

      it("stays closed when the user already has subscriptions", async () => {
        await act(async () => root.render(<GamesPage />))
        await flushAll()

        expect(document.body.textContent).not.toContain("구독할 게임을 선택하세요")
      })

      it("does not open for guests", async () => {
        useAuth.mockReturnValue({ user: null, role: null })
        await act(async () => root.render(<GamesPage />))
        await flushAll()

        expect(document.body.textContent).not.toContain("구독할 게임을 선택하세요")
      })

      it("subscribes in bulk, saves the order, closes and reloads the games", async () => {
        const insert = withNoSubscriptions()
        await act(async () => root.render(<GamesPage />))
        await flushAll()
        const userGamesLoadsBefore = from.mock.calls.filter(([table]) => table === "user_games").length

        const start = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent?.includes("선택한 게임 구독 시작")) as HTMLButtonElement
        await act(async () => {
          Simulate.click(start)
        })
        await flushAll()

        expect(insert).toHaveBeenCalledWith([{ user_id: "test-user-id", game_id: "game-1", sort_order: 1 }], { onConflict: "user_id,game_id", ignoreDuplicates: true })
        expect(window.localStorage.getItem("gachanote:game-order:test-user-id")).toBe('["game-1"]')
        expect(document.body.textContent).not.toContain("구독할 게임을 선택하세요")
        expect(from.mock.calls.filter(([table]) => table === "user_games").length).toBeGreaterThan(userGamesLoadsBefore)
      })

      it("dismisses via 나중에 직접 선택 and does not reopen", async () => {
        withNoSubscriptions()
        await act(async () => root.render(<GamesPage />))
        await flushAll()
        const later = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent?.trim() === "나중에 직접 선택") as HTMLButtonElement
        await act(async () => {
          Simulate.click(later)
        })
        await flushAll()

        expect(window.localStorage.getItem("gachanote:game-onboarding-dismissed:test-user-id")).toBe("1")
        expect(document.body.textContent).not.toContain("구독할 게임을 선택하세요")
      })
    })
  })

  describe("R36 game detail view", () => {
    let pickupLookup: { select: ReturnType<typeof vi.fn>; in: ReturnType<typeof vi.fn> }
    const scheduleRows = [
      { id: "ver-now", game_id: "game-1", title: "1.0 버전", schedule_type: "VERSION", start_date: "2026-11-01", end_date: "2026-11-30", memo: null },
      { id: "air-1", game_id: "game-1", title: "진행 픽업", schedule_type: "PICKUP", is_rerun: true, start_date: "2026-11-05", end_date: "2026-11-15", memo: null },
      { id: "next-b", game_id: "game-1", title: "예정 B", schedule_type: "BROADCAST", start_date: "2026-11-25", end_date: "2026-11-25", memo: null },
      { id: "next-a", game_id: "game-1", title: "예정 A", schedule_type: "CONTENTS", start_date: "2026-11-12", end_date: "2026-11-14", memo: null },
      { id: "old-1", game_id: "game-1", title: "지난 픽업", schedule_type: "PICKUP", start_date: "2026-10-01", end_date: "2026-10-10", memo: null },
      { id: "old-2", game_id: "game-1", title: "더 지난 콘텐츠", schedule_type: "CONTENTS", start_date: "2026-08-01", end_date: "2026-08-20", memo: null },
    ]
    const expenseRows = [
      { id: "e1", title: "이번 달 확정", final_amount: 10000, status: "CONFIRMED", target_date: "2026-11-03", end_date: null },
      { id: "e2", title: "지난달 확정", final_amount: 5000, status: "CONFIRMED", target_date: "2026-10-20", end_date: null },
      { id: "e3", title: "예정 결제", final_amount: 7000, status: "PLANNED", target_date: "2026-11-20", end_date: "2026-11-22" },
      { id: "e4", title: "취소됨", final_amount: 99999, status: "CANCELLED", target_date: "2026-11-04", end_date: null },
    ]

    async function openSchedules(options: { expenses?: unknown; schedules?: unknown[]; characters?: unknown[] | Error; favorites?: unknown } = {}) {
      const queries: Record<string, ReturnType<typeof createQuery>> = {}
      const characterLookup = { select: vi.fn(), in: vi.fn() }
      characterLookup.select.mockReturnValue(characterLookup)
      characterLookup.in.mockImplementation(() =>
        options.characters instanceof Error
          ? Promise.reject(options.characters)
          : Promise.resolve({ data: options.characters ?? [], error: null }))
      pickupLookup = characterLookup
      from.mockImplementation((table: string) => {
        if (table === "game_characters") return characterLookup
        if (table === "user_favorite_schedules" && options.favorites) return options.favorites
        const q = createQuery(table)
        queries[table] = q
        if (table === "game_schedules") {
          q.then = vi.fn((resolve: (val: unknown) => unknown) =>
            Promise.resolve({ data: options.schedules ?? scheduleRows, error: null }).then(resolve))
        }
        if (table === "expenses" && options.expenses !== undefined) {
          q.then = vi.fn((resolve: (val: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
            options.expenses instanceof Error
              ? Promise.reject(options.expenses).then(resolve, reject)
              : Promise.resolve({ data: options.expenses, error: null }).then(resolve))
        }
        return q
      })
      await act(async () => root.render(<GamesPage />))
      const scheduleBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("일정 보기"))
      expect(scheduleBtn).toBeDefined()
      await act(async () => {
        Simulate.click(scheduleBtn!)
        await Promise.resolve()
        await Promise.resolve()
        await Promise.resolve()
      })
      return queries
    }

    const byTestId = (id: string) => Array.from(document.body.querySelectorAll(`[data-testid="${id}"]`))

    it("queries schedules from 180 days before KST today and the user's expenses for the game", async () => {
      const queries = await openSchedules({ expenses: expenseRows })

      const scheduleCalls = (queries.game_schedules.gte as ReturnType<typeof vi.fn>).mock.calls
      expect(scheduleCalls).toContainEqual(["end_date", "2026-05-13"])
      expect(queries.expenses.select).toHaveBeenCalledWith("id, title, final_amount, status, target_date, end_date, pickup_schedule_id")
      expect(queries.expenses.eq).toHaveBeenCalledWith("user_id", "test-user-id")
      const gameId = (queries.game_schedules.eq as ReturnType<typeof vi.fn>).mock.calls.find(([column]) => column === "game_id")?.[1]
      expect(gameId).toEqual(expect.any(String))
      expect(queries.expenses.eq).toHaveBeenCalledWith("game_id", gameId)
    })

    it("shows the D-n badge and progress bar only for ON AIR schedules", async () => {
      await openSchedules({ expenses: [] })

      const onAir = document.body.querySelector('section[aria-label="진행 중인 일정"]') as HTMLElement
      expect(onAir.textContent).toContain("진행 픽업")
      const card = Array.from(onAir.querySelectorAll("div.rounded-lg")).find((el) => el.textContent?.includes("진행 픽업")) as HTMLElement
      expect(card.querySelector('[data-testid="dday-badge"]')?.textContent).toBe("D-6")
      expect(card.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("40")
      // 1.0 버전(11-01~11-30)도 진행 중이므로 ON AIR 카드는 2개, 그 외 섹션에는 배지가 없다
      expect(byTestId("dday-badge")).toHaveLength(2)
    })

    it("lists upcoming schedules by start date ascending", async () => {
      await openSchedules({ expenses: [] })

      const upcoming = document.body.querySelector('section[aria-label="다음 예정 일정"]') as HTMLElement
      expect(upcoming).not.toBeNull()
      const titles = Array.from(upcoming.querySelectorAll("span.break-words")).map((el) => el.textContent)
      expect(titles).toEqual(["예정 A", "예정 B"])
      expect(upcoming.textContent).not.toContain("진행 픽업")
    })

    it("separates past schedules into a collapsed record that expands on click", async () => {
      await openSchedules({ expenses: [] })

      const record = document.body.querySelector('section[aria-label="지난 일정 기록"]') as HTMLElement
      const toggle = record.querySelector("button") as HTMLButtonElement
      expect(toggle.textContent).toContain("지난 일정 기록 (2건)")
      expect(toggle.getAttribute("aria-expanded")).toBe("false")
      expect(record.textContent).not.toContain("지난 픽업")
      expect(countOccurrences("지난 픽업")).toBe(0)

      await act(async () => {
        Simulate.click(toggle)
      })
      expect(toggle.getAttribute("aria-expanded")).toBe("true")
      const titles = Array.from(record.querySelectorAll("span.break-words")).map((el) => el.textContent)
      expect(titles).toEqual(["지난 픽업", "더 지난 콘텐츠"])
    })

    it("hides the past record when there are no past schedules", async () => {
      await openSchedules({ expenses: [], schedules: scheduleRows.slice(0, 4) })
      expect(document.body.querySelector('section[aria-label="지난 일정 기록"]')).toBeNull()
    })

    it("shows the game billing summary and per-version subtotals for logged-in users", async () => {
      await openSchedules({ expenses: expenseRows })

      const summary = byTestId("game-expense-summary")[0] as HTMLElement
      expect(summary.querySelector('[data-testid="summary-month-confirmed"]')?.textContent).toBe("10,000원")
      expect(summary.querySelector('[data-testid="summary-total-confirmed"]')?.textContent).toBe("15,000원")
      expect(summary.querySelector('[data-testid="summary-planned"]')?.textContent).toBe("7,000원")
      // 1.0 버전(11-01~11-30): 확정은 target_date, 예정은 end_date 기준
      expect(byTestId("version-expense-summary").map((el) => el.textContent)).toEqual(["확정 10,000원 · 예정 7,000원"])
    })

    it("shows the per-version subtotal on upcoming VERSION cards too, and 0원 when a version has no expenses (RC-REV-003)", async () => {
      const upcomingVersion = { id: "ver-next", game_id: "game-1", title: "2.0 버전", schedule_type: "VERSION", start_date: "2026-12-10", end_date: "2027-01-20", memo: null }
      await openSchedules({
        schedules: [...scheduleRows, upcomingVersion],
        expenses: [
          ...expenseRows,
          { id: "n1", title: "다음 버전 확정", final_amount: 3000, status: "CONFIRMED", target_date: "2026-12-15", end_date: null },
          { id: "n2", title: "다음 버전 예정", final_amount: 2000, status: "PLANNED", target_date: "2026-12-20", end_date: "2026-12-22" },
        ],
      })

      const onAir = document.body.querySelector('section[aria-label="진행 중인 일정"]') as HTMLElement
      const upcoming = document.body.querySelector('section[aria-label="다음 예정 일정"]') as HTMLElement
      expect(onAir.querySelector('[data-testid="version-expense-summary"]')?.textContent).toBe("확정 10,000원 · 예정 7,000원")
      expect(upcoming.querySelector('[data-testid="version-expense-summary"]')?.textContent).toBe("확정 3,000원 · 예정 2,000원")
      // 버전이 아닌 일정 카드에는 합계가 붙지 않는다
      expect(byTestId("version-expense-summary")).toHaveLength(2)
    })

    it("shows the linked pickup spending on PICKUP cards only when expenses are linked, leaving VERSION cards unchanged (R136)", async () => {
      await openSchedules({
        expenses: [
          ...expenseRows,
          { id: "p1", title: "픽업 확정", final_amount: 30000, status: "CONFIRMED", target_date: "2026-11-06", end_date: null, pickup_schedule_id: "air-1" },
          { id: "p2", title: "픽업 예정", final_amount: 12000, status: "PLANNED", target_date: "2026-11-08", end_date: null, pickup_schedule_id: "air-1" },
          { id: "p3", title: "픽업 취소", final_amount: 55555, status: "CANCELLED", target_date: "2026-11-07", end_date: null, pickup_schedule_id: "air-1" },
        ],
      })

      // 연결 지출이 있는 진행 픽업 카드에만 표시되고, 연결이 없는 지난 픽업(접힘)·다른 일정에는 없다
      expect(byTestId("pickup-expense-summary").map((el) => el.textContent)).toEqual(["픽업 과금: 확정 30,000원 · 예정 12,000원"])
      // 버전 요약은 기존 규칙(기간 내 모든 지출) 그대로다
      expect(byTestId("version-expense-summary")).toHaveLength(1)
    })

    it("omits the pickup summary when no expense is linked to any pickup (R136)", async () => {
      await openSchedules({ expenses: expenseRows })
      expect(byTestId("pickup-expense-summary")).toHaveLength(0)
    })

    it("shows 확정 0원 · 예정 0원 on a VERSION card when the game has no expenses (RC-REV-003)", async () => {
      await openSchedules({ expenses: [] })
      expect(byTestId("version-expense-summary").map((el) => el.textContent)).toEqual(["확정 0원 · 예정 0원"])
    })

    it("keeps past VERSION subtotals inside the collapsed past record until it is expanded (RC-REV-003)", async () => {
      const pastVersion = { id: "ver-old", game_id: "game-1", title: "0.9 버전", schedule_type: "VERSION", start_date: "2026-09-01", end_date: "2026-10-15", memo: null }
      await openSchedules({
        schedules: [...scheduleRows, pastVersion],
        expenses: [
          ...expenseRows,
          { id: "o1", title: "지난 버전 확정", final_amount: 4000, status: "CONFIRMED", target_date: "2026-09-10", end_date: null },
        ],
      })

      const record = document.body.querySelector('section[aria-label="지난 일정 기록"]') as HTMLElement
      expect(record.querySelector('[data-testid="version-expense-summary"]')).toBeNull()
      // 접힌 동안에는 진행 중 버전의 합계 1건만 화면에 있다
      expect(byTestId("version-expense-summary")).toHaveLength(1)

      await act(async () => {
        Simulate.click(record.querySelector("button") as HTMLElement)
      })
      expect(record.querySelector('[data-testid="version-expense-summary"]')?.textContent).toBe("확정 4,000원 · 예정 0원")
    })

    it("hides the billing summary and subtotals in guest mode and skips the expenses query", async () => {
      useAuth.mockReturnValue({ user: null, role: null })
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "games") {
          q.then = vi.fn((resolve: (val: unknown) => unknown) =>
            Promise.resolve({ data: [{ id: "game-1", name: "원신", default_icon_url: null }], error: null }).then(resolve))
        }
        if (table === "game_schedules") {
          q.then = vi.fn((resolve: (val: unknown) => unknown) => Promise.resolve({ data: scheduleRows, error: null }).then(resolve))
        }
        return q
      })
      await act(async () => root.render(<GamesPage />))
      const scheduleBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("일정 보기"))
      await act(async () => {
        Simulate.click(scheduleBtn!)
        await Promise.resolve()
        await Promise.resolve()
      })

      expect(document.body.textContent).toContain("1.0 버전")
      expect(byTestId("game-expense-summary")).toHaveLength(0)
      expect(byTestId("version-expense-summary")).toHaveLength(0)
      expect(from).not.toHaveBeenCalledWith("expenses")
    })

    it.each([["rejected query", new Error("boom")], ["non-array data", null]])("keeps showing schedules when the expenses query fails (%s)", async (_label, failure) => {
      await openSchedules({ expenses: failure })

      expect(document.body.textContent).toContain("1.0 버전")
      expect(byTestId("game-expense-summary")[0]?.querySelector('[data-testid="summary-total-confirmed"]')?.textContent).toBe("0원")
    })

    it("renders 특별방송 and 복각 badges inside the schedule tree", async () => {
      await openSchedules({ expenses: [] })

      const labels = byTestId("schedule-type-badge").map((el) => el.textContent)
      expect(labels).toContain("특별방송")
      expect(labels).toContain("픽업복각")
    })

    describe("favourite schedules (R35)", () => {
      function createFavorites(rows: { schedule_id: string }[], overrides: { insertResult?: unknown } = {}) {
        const insert = vi.fn().mockResolvedValue(overrides.insertResult ?? { error: null })
        const deleteEq = vi.fn().mockResolvedValue({ error: null })
        return {
          select: vi.fn().mockResolvedValue({ data: rows, error: null }),
          insert,
          delete: vi.fn().mockReturnValue({ eq: deleteEq }),
          deleteEq,
        }
      }
      const ariaButton = (label: string) =>
        document.body.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null
      const filterButton = () =>
        Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "관심 일정만") as HTMLButtonElement | undefined
      const flushAll = async () => {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0))
        })
      }

      it("marks favourites with aria-pressed and has no planned-expense button", async () => {
        const favorites = createFavorites([{ schedule_id: "air-1" }])
        await openSchedules({ expenses: [], favorites })
        await flushAll()

        expect(favorites.select).toHaveBeenCalledWith("schedule_id")
        expect(ariaButton("진행 픽업 관심 일정 해제")?.getAttribute("aria-pressed")).toBe("true")
        expect(ariaButton("예정 A 관심 일정 등록")?.getAttribute("aria-pressed")).toBe("false")
        expect(ariaButton("진행 픽업 예정 지출 추가")).toBeNull()
        expect(ariaButton("예정 A 예정 지출 추가")).toBeNull()
      })

      it("filters the schedule tree with 관심 일정만 and explains an empty result", async () => {
        const favorites = createFavorites([{ schedule_id: "air-1" }])
        await openSchedules({ expenses: [], favorites })
        await flushAll()
        expect(document.body.textContent).toContain("예정 A")

        await act(async () => {
          Simulate.click(filterButton()!)
        })
        expect(filterButton()!.getAttribute("aria-pressed")).toBe("true")
        expect(document.body.textContent).toContain("진행 픽업")
        expect(document.body.textContent).not.toContain("예정 A")
      })

      it("shows the empty-favourites message when nothing is favourited", async () => {
        await openSchedules({ expenses: [], favorites: createFavorites([]) })
        await flushAll()
        await act(async () => {
          Simulate.click(filterButton()!)
        })

        expect(document.body.textContent).toContain("관심 일정으로 등록한 일정이 없습니다.")
      })

      it("inserts on toggle, deletes on a second toggle and rolls back with an error when saving fails", async () => {
        const favorites = createFavorites([])
        await openSchedules({ expenses: [], favorites })
        await flushAll()

        await act(async () => {
          Simulate.click(ariaButton("예정 A 관심 일정 등록")!)
        })
        await flushAll()
        expect(favorites.insert).toHaveBeenCalledWith({ user_id: "test-user-id", schedule_id: "next-a" })
        expect(ariaButton("예정 A 관심 일정 해제")?.getAttribute("aria-pressed")).toBe("true")

        await act(async () => {
          Simulate.click(ariaButton("예정 A 관심 일정 해제")!)
        })
        await flushAll()
        expect(favorites.deleteEq).toHaveBeenCalledWith("schedule_id", "next-a")
        expect(ariaButton("예정 A 관심 일정 등록")).not.toBeNull()

        favorites.insert.mockResolvedValue({ error: { code: "42501" } })
        await act(async () => {
          Simulate.click(ariaButton("예정 B 관심 일정 등록")!)
        })
        await flushAll()
        expect(document.body.textContent).toContain("관심 일정을 저장하지 못했습니다.")
        expect(ariaButton("예정 B 관심 일정 등록")).not.toBeNull()
      })

      it("falls back to no favourites when the table is not migrated", async () => {
        const favorites = createFavorites([])
        favorites.select.mockResolvedValue({ data: null, error: { code: "PGRST205", message: "missing" } })
        await openSchedules({ expenses: [], favorites })
        await flushAll()

        expect(ariaButton("진행 픽업 관심 일정 등록")).not.toBeNull()
        expect(document.body.textContent).not.toContain("관심 일정을 저장하지 못했습니다.")
      })

      it("hides the toggles, the expense action and the filter for guests", async () => {
        useAuth.mockReturnValue({ user: null, role: null })
        await openSchedules({ expenses: [], favorites: createFavorites([{ schedule_id: "air-1" }]) })
        await flushAll()

        expect(document.body.textContent).toContain("진행 픽업")
        expect(document.body.querySelector('button[aria-label*="관심 일정"]')).toBeNull()
        expect(document.body.querySelector('button[aria-label*="예정 지출 추가"]')).toBeNull()
        expect(filterButton()).toBeUndefined()
      })
    })

    describe("pickup avatars (R52)", () => {
      const pickupSchedules = [
        { id: "pk1", game_id: "game-1", title: "카프카 · 블랙 스완 픽업", schedule_type: "PICKUP", start_date: "2026-11-05", end_date: "2026-11-15", memo: null, pickup_character_ids: ["c1", "c2"] },
        { id: "pk2", game_id: "game-1", title: "아이콘 없는 픽업", schedule_type: "PICKUP", start_date: "2026-11-20", end_date: "2026-11-25", memo: null, pickup_character_ids: ["c3"] },
        { id: "pk3", game_id: "game-1", title: "레거시 픽업", schedule_type: "PICKUP", start_date: "2026-11-26", end_date: "2026-11-28", memo: null },
      ]
      const characters = [
        { id: "c1", name: "카프카", default_icon_url: "data:image/webp;base64,a" },
        { id: "c2", name: "블랙 스완", default_icon_url: "data:image/webp;base64,b" },
        { id: "c3", name: "노이콘", default_icon_url: null },
      ]

      it("looks up only the referenced characters with explicit columns and shows their avatars on PICKUP cards", async () => {
        await openSchedules({ schedules: pickupSchedules, characters, expenses: [] })

        expect(pickupLookup.select).toHaveBeenCalledWith("id, name, default_icon_url")
        expect(pickupLookup.in).toHaveBeenCalledWith("id", ["c1", "c2", "c3"])
        expect(document.body.querySelectorAll('img[alt="카프카"]').length).toBeGreaterThan(0)
        expect(document.body.querySelectorAll('img[alt="블랙 스완"]').length).toBeGreaterThan(0)
        expect((document.body.querySelector('img[alt="카프카"]') as HTMLImageElement).style.width).toBe("28px")
      })

      it("shows the default avatar for characters without an icon and leaves legacy PICKUP cards plain", async () => {
        await openSchedules({ schedules: pickupSchedules, characters, expenses: [] })

        const initial = document.body.querySelector('[data-testid="pickup-avatar-default"]') as HTMLElement
        expect(initial.querySelector('[data-testid="default-avatar"]')).not.toBeNull()
        expect(initial.getAttribute("aria-label")).toBe("노이콘")
        const legacyCard = Array.from(document.body.querySelectorAll("div.rounded-lg")).find((el) => el.textContent?.includes("레거시 픽업")) as HTMLElement
        expect(legacyCard.querySelector('[data-testid="pickup-avatars"]')).toBeNull()
      })

      it("does not query characters when no schedule references one", async () => {
        await openSchedules({ schedules: scheduleRows, expenses: [] })
        expect(pickupLookup.in).not.toHaveBeenCalled()
      })

      it("keeps the schedules usable when the character lookup fails", async () => {
        await openSchedules({ schedules: pickupSchedules, characters: new Error("network"), expenses: [] })

        expect(document.body.textContent).toContain("카프카 · 블랙 스완 픽업")
        expect(document.body.querySelector('img[alt="카프카"]')).toBeNull()
      })
    })
  })

  describe("게임별 월 예산 (R114)", () => {
    const gamesWithBudget = [
      { ...mockUserGames[0], memo: null, monthly_budget: 50000 },
      { ...mockUserGames[1], memo: null, monthly_budget: null },
    ]

    function mockBudgetGames(options: { selectError?: { code: string; message: string } } = {}) {
      const secondEq = vi.fn().mockResolvedValue({ error: null })
      const firstEq = vi.fn().mockReturnValue({ eq: secondEq })
      const update = vi.fn().mockReturnValue({ eq: firstEq })
      const selects: string[] = []
      from.mockImplementation((table: string) => {
        if (table === "user_games") {
          const query = createQuery("user_games") as ReturnType<typeof createQuery> & { update?: typeof update }
          let columns = ""
          query.select = vi.fn((cols: string) => {
            columns = cols
            selects.push(cols)
            return query
          })
          query.then = vi.fn((resolve: (val: unknown) => unknown) => {
            if (options.selectError && columns.includes("monthly_budget")) {
              return Promise.resolve({ data: null, error: options.selectError }).then(resolve)
            }
            const rows = columns.includes("monthly_budget") ? gamesWithBudget : mockUserGames
            return Promise.resolve({ data: rows, error: null }).then(resolve)
          })
          query.update = update
          return query
        }
        return createQuery(table)
      })
      return { update, firstEq, secondEq, selects }
    }

    const buttonsByText = (text: string) =>
      Array.from(document.body.querySelectorAll("button")).filter((b) => b.textContent?.trim() === text)

    async function click(el: Element) {
      await act(async () => {
        Simulate.click(el)
        await Promise.resolve()
      })
    }

    async function typeBudget(gameName: string, value: string) {
      const input = document.body.querySelector(`input[aria-label="${gameName} 월 예산 입력"]`) as HTMLInputElement
      expect(input).not.toBeNull()
      await act(async () => {
        Simulate.change(input, { target: { value } as unknown as EventTarget })
      })
    }

    it("114-4: 예산을 저장하고 비우면 해제하며 카드에 바로 반영한다", async () => {
      const { update, firstEq, secondEq } = mockBudgetGames()
      await act(async () => root.render(<GamesPage />))

      expect(buttonsByText("월 예산 50,000원")).toHaveLength(1)
      await click(buttonsByText("월 예산 설정")[0])
      await typeBudget("붕괴: 스타레일", "30,000")
      await click(buttonsByText("저장")[0])
      expect(update).toHaveBeenCalledWith({ monthly_budget: 30000 })
      expect(firstEq).toHaveBeenCalledWith("id", "user-game-2")
      expect(secondEq).toHaveBeenCalledWith("user_id", "test-user-id")
      expect(buttonsByText("월 예산 30,000원")).toHaveLength(1)

      await click(buttonsByText("월 예산 50,000원")[0])
      await typeBudget("원신", "")
      await click(buttonsByText("저장")[0])
      expect(update).toHaveBeenLastCalledWith({ monthly_budget: null })
      expect(buttonsByText("월 예산 설정")).toHaveLength(1)
    })

    it("114-4: 범위 밖·숫자가 아닌 값은 저장 요청 없이 거부한다", async () => {
      const { update } = mockBudgetGames()
      await act(async () => root.render(<GamesPage />))
      await click(buttonsByText("월 예산 설정")[0])

      await typeBudget("붕괴: 스타레일", "0")
      await click(buttonsByText("저장")[0])
      expect(document.body.textContent).toContain("1원 이상 1,000억 원 이하로 입력하세요.")
      await typeBudget("붕괴: 스타레일", "100000000001")
      await click(buttonsByText("저장")[0])
      expect(document.body.textContent).toContain("1원 이상 1,000억 원 이하로 입력하세요.")
      await typeBudget("붕괴: 스타레일", "12.5")
      await click(buttonsByText("저장")[0])
      expect(document.body.textContent).toContain("숫자만 입력하세요.")
      expect(update).not.toHaveBeenCalled()
    })

    it("114-4: 오프라인이면 저장을 막는다", async () => {
      const { update } = mockBudgetGames()
      await act(async () => root.render(<GamesPage />))
      await click(buttonsByText("월 예산 설정")[0])
      await typeBudget("붕괴: 스타레일", "1000")
      Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
      try {
        await click(buttonsByText("저장")[0])
      } finally {
        Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
      }
      expect(update).not.toHaveBeenCalled()
      expect(document.body.textContent).toContain("오프라인 상태에서는 저장할 수 없습니다.")
    })

    it("114-6: monthly_budget 열이 없으면(42703) 열 없이 다시 조회하고 예산 UI만 숨긴다", async () => {
      const { selects } = mockBudgetGames({ selectError: { code: "42703", message: "column user_games.monthly_budget does not exist" } })
      await act(async () => root.render(<GamesPage />))

      expect(selects.some((cols) => cols.includes("monthly_budget"))).toBe(true)
      expect(selects.some((cols) => !cols.includes("monthly_budget") && cols.includes("memo"))).toBe(true)
      expect(container.textContent).toContain("원신")
      expect(buttonsByText("월 예산 설정")).toHaveLength(0)
      expect(Array.from(document.body.querySelectorAll("button")).some((b) => b.textContent?.includes("월 예산"))).toBe(false)
    })
  })

  describe("R153 일정 보기 버전 트리 (베타)", () => {
    const row = (id: string, type: string, title: string, start: string, end: string) => ({
      id, game_id: "game-1", title, schedule_type: type, start_date: start, end_date: end, memo: null,
    })
    const treeRows = [
      row("ver-now", "VERSION", "1.0", "2026-11-01", "2026-11-30"),
      row("pk-a", "PICKUP", "픽업 A", "2026-11-05", "2026-11-20"),
      row("pk-b", "PICKUP", "픽업 B", "2026-11-05", "2026-11-20"),
      row("pk-c", "PICKUP", "픽업 C", "2026-11-05", "2026-11-20"),
      row("ct-in", "CONTENTS", "콘텐츠 안", "2026-11-10", "2026-11-25"),
      // R155: only flagged contents go to 상시·주기; an unflagged straddling one goes to 버전 밖 일정.
      { ...row("ct-out", "CONTENTS", "상시 콘텐츠", "2026-11-10", "2026-12-20"), is_recurring_content: true },
      row("ct-straddle", "CONTENTS", "걸친 콘텐츠", "2026-11-15", "2026-12-10"),
      row("ended", "PICKUP", "끝난 픽업", "2026-11-02", "2026-11-08"),
      row("old", "PICKUP", "지난 픽업", "2026-10-01", "2026-10-10"),
      row("ver-next", "VERSION", "12월", "2026-12-01", "2026-12-31"),
      row("nx-fav", "PICKUP", "예정 픽업", "2026-12-05", "2026-12-20"),
      row("nx-b", "PICKUP", "예정 B", "2026-12-06", "2026-12-20"),
      row("nx-c", "BROADCAST", "예정 방송", "2026-12-10", "2026-12-10"),
      row("outside", "PICKUP", "밖 픽업", "2027-03-01", "2027-03-10"),
    ]
    const flush = async () => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    }
    const body = () => document.body
    const versionButton = (id: string) => body().querySelector(`button[aria-controls="tree-${id}"]`) as HTMLButtonElement | null
    const star = (label: string) => body().querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null
    const filterButton = () => Array.from(body().querySelectorAll("button")).find((b) => b.textContent === "관심 일정만") as HTMLButtonElement | undefined
    const favoritesFor = (ids: string[]) => ({
      select: vi.fn().mockResolvedValue({ data: ids.map((schedule_id) => ({ schedule_id })), error: null }),
      insert: vi.fn().mockResolvedValue({ error: null }),
      delete: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
    })

    async function openTree(options: { schedules?: unknown[]; favorites?: string[]; expenses?: unknown[]; waitForTree?: boolean; characters?: unknown[] } = {}) {
      const favorites = favoritesFor(options.favorites ?? [])
      const characterLookup = { select: vi.fn(), in: vi.fn() }
      characterLookup.select.mockReturnValue(characterLookup)
      characterLookup.in.mockResolvedValue({ data: options.characters ?? [], error: null })
      from.mockImplementation((table: string) => {
        if (table === "game_characters") return characterLookup
        if (table === "user_favorite_schedules") return favorites
        const q = createQuery(table)
        if (table === "game_schedules") {
          q.then = vi.fn((resolve: (val: unknown) => unknown) => Promise.resolve({ data: options.schedules ?? treeRows, error: null }).then(resolve))
        }
        if (table === "expenses" && options.expenses) {
          q.then = vi.fn((resolve: (val: unknown) => unknown) => Promise.resolve({ data: options.expenses, error: null }).then(resolve))
        }
        return q
      })
      await act(async () => root.render(<GamesPage />))
      const scheduleBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("일정 보기"))
      await act(async () => {
        Simulate.click(scheduleBtn!)
        await Promise.resolve()
        await Promise.resolve()
      })
      // Wall-clock bound (performance.now is not faked): a cold next/dynamic import on a loaded CI runner can take
      // longer than a fixed number of macrotask flushes (R155: the first test of this block failed once that way).
      const deadline = performance.now() + 5000
      while (options.waitForTree !== false && !body().querySelector('button[aria-controls^="tree-"]') && performance.now() < deadline) await flush()
      await flush()
      return favorites
    }

    beforeAll(async () => {
      // Warm the lazily imported tree view so the first test does not pay the module transform inside its wait.
      await import("@/components/game/schedule-version-tree-view")
    })

    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    })
    afterEach(() => {
      vi.unstubAllEnvs()
      window.localStorage.clear()
    })

    it("opens the running version and folds the upcoming one; clicks and favourite toggles keep the choice", async () => {
      await openTree({ favorites: [] })
      expect(versionButton("ver-now")?.getAttribute("aria-expanded")).toBe("true")
      expect(versionButton("ver-next")?.getAttribute("aria-expanded")).toBe("false")
      expect(body().textContent).toContain("월 단위")

      await act(async () => Simulate.click(versionButton("ver-next")!))
      expect(versionButton("ver-next")?.getAttribute("aria-expanded")).toBe("true")
      await act(async () => Simulate.click(versionButton("ver-now")!))
      expect(versionButton("ver-now")?.getAttribute("aria-expanded")).toBe("false")

      await act(async () => Simulate.click(star("예정 B 관심 일정 등록")!))
      await flush()
      expect(versionButton("ver-next")?.getAttribute("aria-expanded")).toBe("true")
      expect(versionButton("ver-now")?.getAttribute("aria-expanded")).toBe("false")
    })

    it("shows a favourite of a folded version outside the hidden list and omits its other children", async () => {
      await openTree({ favorites: ["nx-fav"] })
      const list = body().querySelector("#tree-ver-next") as HTMLElement
      expect(list.hidden).toBe(true)
      expect(list.children).toHaveLength(0)
      const preview = body().querySelector('[role="group"][aria-label="12월 관심 일정"]') as HTMLElement
      expect(preview.textContent).toContain("예정 픽업")
      expect(preview.textContent).toContain("접힘 · 관심 일정만 보임 (나머지 1개)")
      expect(list.contains(preview)).toBe(false)
      expect(body().textContent).not.toContain("예정 B")
      expect(versionButton("ver-next")?.textContent).toContain("하위 2개 · 관심 1개")
    })

    it("writes one date line for schedules with the same period and none on their rows", async () => {
      await openTree()
      const group = Array.from(body().querySelectorAll("ul[aria-labelledby]")).find((ul) => ul.textContent?.includes("픽업 A")) as HTMLElement
      expect(group.querySelectorAll(":scope > li")).toHaveLength(3)
      expect(group.textContent).not.toContain("2026-11-05")
      const dateLine = body().querySelector(`#${group.getAttribute("aria-labelledby")}`)
      expect(dateLine?.textContent).toContain("2026-11-05 ~ 2026-11-20")
    })

    it("places every non-past schedule once, sorts the rest into 상시·주기 / 버전 밖, and keeps past ones in the record", async () => {
      await openTree({ favorites: [] })
      await act(async () => Simulate.click(versionButton("ver-next")!))
      ;["픽업 A", "콘텐츠 안", "상시 콘텐츠", "걸친 콘텐츠", "예정 B", "예정 방송", "밖 픽업"].forEach((title) => expect(countOccurrences(title)).toBe(1))
      expect(body().querySelector('section[aria-label="상시·주기 콘텐츠"]')?.textContent).toContain("상시 콘텐츠")
      expect(body().querySelector('section[aria-label="상시·주기 콘텐츠"]')?.textContent).not.toContain("걸친 콘텐츠")
      expect(body().querySelector('section[aria-label="버전 밖 일정"]')?.textContent).toContain("밖 픽업")
      expect(body().querySelector('section[aria-label="버전 밖 일정"]')?.textContent).toContain("걸친 콘텐츠")
      expect(body().textContent).toContain("지난 일정 기록 (2건)")
      expect(body().textContent).not.toContain("끝난 픽업")
      expect(countOccurrences("끝난 픽업")).toBe(0)
    })

    it("shows version totals for members, the version's own progress bar and linked pickup spending", async () => {
      await openTree({
        favorites: [],
        expenses: [
          { id: "e1", title: "a", final_amount: 5000, status: "CONFIRMED", target_date: "2026-11-03", end_date: null, pickup_schedule_id: "pk-a" },
          { id: "e2", title: "b", final_amount: 7000, status: "PLANNED", target_date: "2026-11-20", end_date: "2026-11-22", pickup_schedule_id: null },
        ],
      })
      const totals = Array.from(body().querySelectorAll('[data-testid="version-expense-summary"]')).map((el) => el.textContent)
      expect(totals).toEqual(["확정 5,000원 · 예정 7,000원", "확정 0원 · 예정 0원"])
      expect(body().querySelector('[data-testid="pickup-expense-summary"]')?.textContent).toBe("픽업 과금: 확정 5,000원 · 예정 0원")
      expect(body().querySelectorAll('[role="progressbar"]')).toHaveLength(1)
      expect(body().querySelector('[data-testid="dday-badge"]')?.textContent).toBe("D-21")
      expect(versionButton("ver-now")?.textContent).toContain("하위 4개")
    })

    it("R153 개선: puts BROADCAST/OTHER in an 이벤트 section instead of under the version, excluded from 하위 N개", async () => {
      await openTree({
        schedules: [
          row("v", "VERSION", "1.0", "2026-11-01", "2026-11-30"),
          row("pk", "PICKUP", "픽업", "2026-11-05", "2026-11-20"),
          row("ev1", "OTHER", "콜라보 이벤트", "2026-11-10", "2026-11-25"),
          row("ev2", "BROADCAST", "특별방송", "2026-11-12", "2026-11-12"),
        ],
      })
      const events = body().querySelector('section[aria-label="이벤트"]') as HTMLElement
      expect(events.textContent).toContain("콜라보 이벤트")
      expect(events.textContent).toContain("특별방송")
      expect(body().querySelector("#tree-v")?.textContent).not.toContain("콜라보 이벤트")
      expect(versionButton("v")?.textContent).toContain("하위 1개")
    })

    it("R153 개선: merges same-titled 상시·주기 콘텐츠 into one row with period lines and one row-level star", async () => {
      const { insert } = await openTree({
        schedules: [
          row("v", "VERSION", "1.0", "2026-11-01", "2026-11-30"),
          { ...row("r1", "CONTENTS", "바닷속 폐허", "2026-10-20", "2026-11-28"), is_recurring_content: true },
          { ...row("r2", "CONTENTS", "바닷속 폐허", "2026-11-20", "2026-12-05"), is_recurring_content: true },
        ],
      })
      const section = body().querySelector('section[aria-label="상시·주기 콘텐츠"]') as HTMLElement
      expect(section.textContent?.match(/바닷속 폐허/g)).toHaveLength(1)
      expect(section.querySelectorAll("li li")).toHaveLength(2)
      expect(section.querySelectorAll('button[aria-pressed]')).toHaveLength(1)
      await act(async () => Simulate.click(star("바닷속 폐허 관심 일정 등록")!))
      await flush()
      expect(insert).toHaveBeenCalledTimes(2)
    })

    const mergedRows = [
      row("v", "VERSION", "1.0", "2026-11-01", "2026-11-30"),
      { ...row("r1", "CONTENTS", "바닷속 폐허", "2026-10-20", "2026-11-28"), is_official: false, is_recurring_content: true },
      { ...row("r2", "CONTENTS", "바닷속 폐허", "2026-11-20", "2026-12-05"), is_recurring_content: true },
    ]

    it("R155: keeps both flagged rounds of 역경의 탑 in one 상시·주기 row even when one fits inside the next version", async () => {
      await openTree({
        schedules: [
          row("v38", "VERSION", "3.8", "2026-10-01", "2026-11-12"),
          row("v40", "VERSION", "4.0", "2026-11-12", "2026-12-24"),
          { ...row("t1", "CONTENTS", "역경의 탑", "2026-10-26", "2026-11-23"), is_recurring_content: true },
          { ...row("t2", "CONTENTS", "역경의 탑", "2026-11-23", "2026-12-21"), is_recurring_content: true },
        ],
      })
      await act(async () => Simulate.click(versionButton("v40")!))
      const section = body().querySelector('section[aria-label="상시·주기 콘텐츠"]') as HTMLElement
      expect(section.textContent?.match(/역경의 탑/g)).toHaveLength(1)
      expect(section.querySelectorAll("li li")).toHaveLength(2)
      expect(countOccurrences("역경의 탑")).toBe(1)
      expect(body().querySelector("#tree-v40")?.textContent ?? "").not.toContain("역경의 탑")
      expect(body().querySelector('section[aria-label="버전 밖 일정"]')).toBeNull()
    })

    it("R153 개선: marks only the unofficial period line of a merged row", async () => {
      loadSchedulePreference.mockResolvedValueOnce({ showUnofficialSchedules: true, isAvailable: true })
      await openTree({ schedules: mergedRows })
      const lines = Array.from(body().querySelectorAll('section[aria-label="상시·주기 콘텐츠"] li li'))
      expect(lines).toHaveLength(2)
      expect(lines.filter((line) => line.textContent?.includes("[비공식]"))).toHaveLength(1)
    })

    it("R153 개선: row star removes every favourite when all are favourites", async () => {
      loadSchedulePreference.mockResolvedValueOnce({ showUnofficialSchedules: true, isAvailable: true })
      const { delete: del } = await openTree({ schedules: mergedRows, favorites: ["r1", "r2"] })
      await act(async () => Simulate.click(star("바닷속 폐허 관심 일정 해제")!))
      await flush()
      expect(del).toHaveBeenCalledTimes(2)
    })

    it("R153 개선: row star registers only the missing one when mixed, and marks the favourite period", async () => {
      loadSchedulePreference.mockResolvedValueOnce({ showUnofficialSchedules: true, isAvailable: true })
      const { insert, delete: del } = await openTree({ schedules: mergedRows, favorites: ["r1"] })
      const section = body().querySelector('section[aria-label="상시·주기 콘텐츠"]') as HTMLElement
      expect(section.querySelectorAll('svg[aria-label="관심 일정"]')).toHaveLength(1)
      await act(async () => Simulate.click(star("바닷속 폐허 관심 일정 등록")!))
      await flush()
      expect(insert).toHaveBeenCalledTimes(1)
      expect(del).not.toHaveBeenCalled()
    })

    it("R153 개선: draws pickup avatars at 44px", async () => {
      await openTree({
        schedules: [
          row("v", "VERSION", "1.0", "2026-11-01", "2026-11-30"),
          { ...row("pk", "PICKUP", "픽업", "2026-11-05", "2026-11-20"), pickup_character_ids: ["c1"] },
        ],
        characters: [{ id: "c1", name: "카프카", default_icon_url: "data:image/webp;base64,a" }],
      })
      expect((body().querySelector('img[alt="카프카"]') as HTMLImageElement).style.width).toBe("44px")
    })

    it("shows the memo of a version without children and marks its fold button aria-disabled", async () => {
      await openTree({
        schedules: [
          { ...row("lone", "VERSION", "4주년", "2026-11-20", "2026-11-20"), memo: "공지 메모" },
        ],
      })
      expect(versionButton("lone")?.getAttribute("aria-disabled")).toBe("true")
      expect(body().textContent).toContain("공지 메모")
    })

    it("hides amounts for guests and keeps only the child count", async () => {
      useAuth.mockReturnValue({ user: null, role: null })
      await openTree()
      expect(body().querySelectorAll('[data-testid="version-expense-summary"]')).toHaveLength(0)
      expect(versionButton("ver-now")?.textContent).toContain("하위 4개")
      expect(versionButton("ver-now")?.textContent).not.toContain("원")
    })

    it("관심 일정만: keeps a non-favourite version holding a favourite open, with N/M text and no 버전 밖 spill", async () => {
      await openTree({ favorites: ["nx-fav"] })
      await act(async () => Simulate.click(filterButton()!))
      expect(versionButton("ver-next")?.getAttribute("aria-expanded")).toBe("true")
      expect(versionButton("ver-next")?.textContent).toContain("하위 2개 중 관심 1개")
      expect(body().textContent).toContain("예정 픽업")
      expect(versionButton("ver-now")).toBeNull()
      expect(body().querySelector('section[aria-label="버전 밖 일정"]')).toBeNull()
      expect(body().textContent).not.toContain("지난 일정 기록")
    })

    it("관심 일정만 with no favourites keeps the empty message, and past-only favourites show just the record", async () => {
      await openTree({ favorites: [] })
      await act(async () => Simulate.click(filterButton()!))
      expect(body().textContent).toContain("관심 일정으로 등록한 일정이 없습니다.")
      await act(async () => root.unmount())
      root = createRoot(container)
      await openTree({ favorites: ["old"] })
      await act(async () => Simulate.click(filterButton()!))
      expect(body().querySelector('section[aria-label="진행 중인 일정"]')).toBeNull()
      expect(body().textContent).toContain("지난 일정 기록 (1건)")
    })

    it("keeps a flat grouped list for a game without versions", async () => {
      await openTree({ schedules: [row("p1", "PICKUP", "픽업 A", "2026-11-05", "2026-11-20"), row("c1", "CONTENTS", "콘텐츠 B", "2026-11-05", "2026-11-20")], waitForTree: false })
      await flush()
      expect(body().textContent).toContain("진행 중인 일정 · ON AIR")
      expect(body().textContent).toContain("픽업 A")
      expect(body().textContent).not.toContain("상시·주기 콘텐츠")
      expect(body().textContent).not.toContain("버전 밖 일정")
      expect(body().querySelector('button[aria-controls^="tree-"]')).toBeNull()
    })

    it("R149 ①: production regular users and guests keep the current list", async () => {
      vi.unstubAllEnvs()
      for (const auth of [{ user: { id: "test-user-id" }, role: "user" }, { user: null, role: null }]) {
        useAuth.mockReturnValue(auth)
        await openTree({ waitForTree: false })
        expect(body().textContent).toContain("픽업 A")
        expect(body().querySelector('button[aria-controls^="tree-"]')).toBeNull()
        await act(async () => root.unmount())
        body().querySelectorAll('[role="dialog"]').forEach((el) => el.remove())
        root = createRoot(container)
      }
    })

    it("R149 ②: an admin with the preview switch off keeps the current list", async () => {
      vi.unstubAllEnvs()
      useAuth.mockReturnValue({ user: { id: "test-user-id" }, role: "admin", isLoading: false, isProfileLoading: false })
      await openTree({ waitForTree: false })
      expect(body().textContent).toContain("픽업 A")
      expect(body().querySelector('button[aria-controls^="tree-"]')).toBeNull()
    })

    it("R149 ③: the beta build shows the tree, and a tree that throws falls back to the current list", async () => {
      await openTree()
      expect(versionButton("ver-now")).not.toBeNull()
      await act(async () => root.unmount())
      body().querySelectorAll('[role="dialog"]').forEach((el) => el.remove())
      root = createRoot(container)

      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      const actual = await vi.importActual<typeof import("@/lib/schedule-version-tree")>("@/lib/schedule-version-tree")
      vi.mocked(buildScheduleTree).mockImplementation(() => {
        throw new Error("boom")
      })
      try {
        await openTree({ waitForTree: false })
        for (let i = 0; i < 10; i += 1) await flush()
        expect(body().textContent).toContain("진행 중인 일정 · ON AIR")
        expect(body().textContent).toContain("픽업 A")
        expect(body().querySelector('button[aria-controls^="tree-"]')).toBeNull()
        expect(errorSpy).toHaveBeenCalled()
      } finally {
        vi.mocked(buildScheduleTree).mockImplementation(actual.buildScheduleTree)
        errorSpy.mockRestore()
      }
    })

    it("R149 ③: a production admin with the switch on sees the tree", async () => {
      vi.unstubAllEnvs()
      window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
      useAuth.mockReturnValue({ user: { id: "test-user-id" }, role: "admin", isLoading: false, isProfileLoading: false })
      await openTree()
      expect(versionButton("ver-now")).not.toBeNull()
    })
  })
})
