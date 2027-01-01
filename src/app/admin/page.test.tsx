import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import AdminPage from "./page"

const { from, useAuth, mockGetKstToday, convertIconSourceToDataUrl, convertIconSourceToDataUrlWithUpscale, isLowResolutionFile, fetchImageFile, uploadGameAssetFromSource, isDesktopRuntime, shellOpen } = vi.hoisted(() => {
  const convertIconSourceToDataUrl = vi.fn()
  return {
    fetchImageFile: vi.fn(async () => new File(["fetched"], "fetched.png", { type: "image/png" })),
    from: vi.fn(),
    useAuth: vi.fn(),
    mockGetKstToday: vi.fn(() => "2026-09-01"),
    convertIconSourceToDataUrl,
    convertIconSourceToDataUrlWithUpscale: vi.fn((source: File | string) => convertIconSourceToDataUrl(source)),
    isLowResolutionFile: vi.fn(async () => false),
    uploadGameAssetFromSource: vi.fn(),
    isDesktopRuntime: vi.fn(() => false),
    shellOpen: vi.fn(async () => {}),
  }
})

const GAME_ASSET_URL = `https://proj.supabase.co/storage/v1/object/public/game-assets/games/${"a".repeat(64)}.webp`
const charAssetUrl = (gameId: string) =>
  `https://proj.supabase.co/storage/v1/object/public/game-assets/characters/${gameId}/${"b".repeat(64)}.webp`

// game-asset-storage compares asset URLs with NEXT_PUBLIC_SUPABASE_URL; pin it so CI placeholders or a local .env do not change results.
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co")

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: mockGetKstToday }))
vi.mock("@/lib/auth-adapter", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/auth-adapter")>(),
  isDesktopRuntime,
}))
vi.mock("@tauri-apps/plugin-shell", () => ({ open: shellOpen }))
vi.mock("@/lib/image-resizer", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/image-resizer")>(),
  convertIconSourceToDataUrl,
  fetchImageFile,
}))
vi.mock("@/lib/game-asset-storage", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/game-asset-storage")>(),
  uploadGameAssetFromSource,
}))
// jsdom has WebAssembly but cannot decode images, so the AI path is bypassed: icons go straight to the resizer mock.
vi.mock("@/lib/image-upscaler", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/image-upscaler")>(),
  convertIconSourceToDataUrlWithUpscale,
  isLowResolutionFile,
}))

// R81: every image input opens the shared dialog; URL sources are fetched through the (mocked) fetchImageFile.
async function openImageDialog() {
  fireEvent.click(screen.getByRole("button", { name: /^이미지 (선택|변경)$/ }))
  return await screen.findByTestId("image-source-dialog")
}
async function registerImageInDialog(source: { url?: string; file?: File } = { url: "https://example.com/icon.png" }) {
  const dialog = await openImageDialog()
  if (source.url) fireEvent.change(within(dialog).getByPlaceholderText("https://... 또는 이미지 붙여넣기"), { target: { value: source.url } })
  if (source.file) fireEvent.change(within(dialog).getByLabelText("이미지 파일"), { target: { files: [source.file] } })
  fireEvent.click(within(dialog.closest('[role="dialog"]') as HTMLElement).getByRole("button", { name: "등록" }))
  await waitFor(() => expect(screen.queryByTestId("image-source-dialog")).toBeNull())
}

function createQueryBuilder() {
  const query = {
    select: vi.fn(),
    order: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    eq: vi.fn(),
    not: vi.fn(),
    range: vi.fn(),
    gte: vi.fn(),
    lt: vi.fn(),
  }
  query.select.mockReturnValue(query)
  query.order.mockReturnValue(query)
  query.insert.mockReturnValue(query)
  query.update.mockReturnValue(query)
  query.delete.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.not.mockReturnValue(query)
  query.range.mockReturnValue(query)
  query.gte.mockReturnValue(query)
  query.lt.mockReturnValue(query)
  return query
}

describe("AdminPage - 일정 관리", () => {
  const mockGames = [
    { id: "game-1", name: "원신" },
    { id: "game-2", name: "붕괴: 스타레일" },
  ]

  const mockSchedules = [
    {
      id: "schedule-1",
      game_id: "game-1",
      schedule_type: "VERSION",
      title: "5.0 버전 업데이트",
      start_date: "2026-08-28",
      end_date: "2026-10-08",
      memo: "나타 신규 지역",
      games: { id: "game-1", name: "원신" },
    },
    {
      id: "schedule-2",
      game_id: "game-2",
      schedule_type: "PICKUP",
      title: "아케론 복각",
      start_date: "2026-09-01",
      end_date: "2026-09-21",
      memo: null,
      games: { id: "game-2", name: "붕괴: 스타레일" },
    },
  ]

  let gamesBuilder: ReturnType<typeof createQueryBuilder>
  let schedulesBuilder: ReturnType<typeof createQueryBuilder>

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetKstToday.mockReturnValue("2026-09-01")
    convertIconSourceToDataUrl.mockResolvedValue("data:image/webp;base64,converted")
    uploadGameAssetFromSource.mockImplementation(
      async (target: { kind: "game" } | { kind: "character"; gameId: string }) =>
        target.kind === "game" ? GAME_ASSET_URL : charAssetUrl(target.gameId),
    )
    useAuth.mockReturnValue({
      user: { id: "admin-1", app_metadata: { role: "admin" } },
      role: "admin",
      isLoading: false,
    })

    gamesBuilder = createQueryBuilder()
    gamesBuilder.order.mockResolvedValue({ data: mockGames, error: null })

    schedulesBuilder = createQueryBuilder()
    schedulesBuilder.order.mockResolvedValue({ data: mockSchedules, error: null })

    from.mockImplementation((table: string) => {
      if (table === "games") return gamesBuilder
      if (table === "game_schedules") return schedulesBuilder
      return createQueryBuilder()
    })
  })

  it("비관리자 접근 시 차단 메시지를 렌더링한다", () => {
    useAuth.mockReturnValue({
      user: { id: "user-1", app_metadata: { role: "user" } },
      role: "user",
      isLoading: false,
    })

    render(<AdminPage />)
    const alert = screen.getByRole("alert")
    expect(alert.textContent).toContain("접근 권한이 없습니다. 관리자만 이용 가능합니다.")
    expect(alert.className).toContain("text-danger")
    expect(alert.className).not.toContain("text-red-500")
  })

  it("등록된 일정 목록을 정상적으로 렌더링하고 게임별 필터링을 지원한다", async () => {
    render(<AdminPage />)

    expect(await screen.findByText("등록된 일정")).toBeTruthy()
    expect(screen.getByText("5.0 버전 업데이트")).toBeTruthy()
    expect(screen.getByText("아케론 복각")).toBeTruthy()
    expect(screen.getByText(/나타 신규 지역/)).toBeTruthy()

    // 게임 필터 선택
    const filterSelect = screen.getByLabelText("게임 필터 선택")
    fireEvent.change(filterSelect, { target: { value: "game-1" } })

    expect(screen.getByText("5.0 버전 업데이트")).toBeTruthy()
    expect(screen.queryByText("아케론 복각")).toBeNull()
  })

  it("비공식 일정에만 공식 전환 버튼이 있고 확인 후 is_official=true로 갱신한다", async () => {
    schedulesBuilder.order.mockResolvedValue({
      data: [{ ...mockSchedules[0], is_official: false }, { ...mockSchedules[1], is_official: true }],
      error: null,
    })
    schedulesBuilder.eq.mockResolvedValue({ error: null })
    render(<AdminPage />)

    await screen.findByText("등록된 일정")
    expect(screen.queryByRole("button", { name: "공식 전환: 아케론 복각" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "공식 전환: 5.0 버전 업데이트" }))

    // 확인창에서 취소하면 갱신하지 않음
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("공식 전환 확인")).toBeTruthy()
    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }))
    expect(schedulesBuilder.update).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "공식 전환: 5.0 버전 업데이트" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "공식으로 전환" }))

    await waitFor(() =>
      expect(schedulesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ is_official: true })),
    )
    expect(schedulesBuilder.eq).toHaveBeenCalledWith("id", "schedule-1")
    expect(await screen.findByText("일정이 공식으로 전환되었습니다.")).toBeTruthy()
  })

  it("end_date가 오늘(today)보다 이전(end_date < today)인 만료된 일정은 목록 및 카운트에서 제외된다", async () => {
    mockGetKstToday.mockReturnValue("2026-10-01")

    render(<AdminPage />)

    expect(await screen.findByText("등록된 일정")).toBeTruthy()
    expect(schedulesBuilder.gte).toHaveBeenCalledWith("end_date", "2026-10-01")
    expect(screen.getByText("5.0 버전 업데이트")).toBeTruthy()
    expect(screen.queryByText("아케론 복각")).toBeNull()
    expect(screen.getByText("일정 관리 (1)")).toBeTruthy()
    expect(screen.getByText("1개의 일정")).toBeTruthy()
  })

  it("새 일정 등록 모달을 열고 일정을 추가할 수 있다", async () => {
    schedulesBuilder.insert.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 새 일정 등록 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "새 일정 등록" }))

    expect(screen.getByRole("heading", { name: "새 일정 등록" })).toBeTruthy()
    expect(screen.getByText("새 게임 일정을 등록합니다.")).toBeTruthy()

    // 폼 입력
    fireEvent.change(screen.getByLabelText(/게임 선택/), {
      target: { value: "game-1" },
    })
    fireEvent.change(screen.getByPlaceholderText("일정 제목을 입력하세요"), {
      target: { value: "5.1 신규 버전" },
    })
    fireEvent.change(screen.getByLabelText(/시작일/), {
      target: { value: "2026-10-09" },
    })
    fireEvent.change(screen.getByLabelText(/종료일/), {
      target: { value: "2026-11-19" },
    })

    // 저장 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

    await waitFor(() => {
      expect(schedulesBuilder.insert).toHaveBeenCalledWith({
        game_id: "game-1",
        schedule_type: "VERSION",
        is_official: true,
        title: "5.1 신규 버전",
        start_date: "2026-10-09",
        end_date: "2026-11-19",
        memo: null,
      })
    })
  })

  describe("일정 시각 (R85)", () => {
    const kst = (date: string, time: string) => new Date(`${date}T${time}:00+09:00`).toISOString()

    async function openNewScheduleForm() {
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "새 일정 등록" }))
      fireEvent.change(screen.getByLabelText(/게임 선택/), { target: { value: "game-1" } })
      fireEvent.change(screen.getByPlaceholderText("일정 제목을 입력하세요"), { target: { value: "시각 일정" } })
    }
    const setDates = (start: string, end: string) => {
      fireEvent.change(screen.getByLabelText(/시작일/), { target: { value: start } })
      fireEvent.change(screen.getByLabelText(/종료일/), { target: { value: end } })
    }

    it("시작·종료 시각과 예상 체크를 KST 날짜와 합쳐 start_at·end_at으로 저장한다", async () => {
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")
      fireEvent.change(screen.getByLabelText("시작 시각 (선택)"), { target: { value: "11:00" } })
      fireEvent.click(screen.getByLabelText("시작 시각 예상"))
      fireEvent.change(screen.getByLabelText("종료 시각 (선택)"), { target: { value: "04:59" } })
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      await waitFor(() => {
        expect(schedulesBuilder.insert).toHaveBeenCalledWith({
          game_id: "game-1",
          schedule_type: "VERSION",
          is_official: true,
          title: "시각 일정",
          start_date: "2026-11-13",
          end_date: "2026-11-27",
          start_at: kst("2026-11-13", "11:00"),
          end_at: kst("2026-11-27", "04:59"),
          start_at_estimated: true,
          end_at_estimated: false,
          memo: null,
        })
      })
    })

    it("시각을 비우면 예상 체크는 꺼지고 날짜만 저장한다(시각 키를 보내지 않음)", async () => {
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")
      expect((screen.getByLabelText("시작 시각 예상") as HTMLInputElement).disabled).toBe(true)
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("start_at")
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("end_at_estimated")
    })

    it("같은 날 종료 시각이 시작 시각보다 빠르거나 같으면 저장을 막는다", async () => {
      await openNewScheduleForm()
      setDates("2026-11-20", "2026-11-20")
      fireEvent.change(screen.getByLabelText("시작 시각 (선택)"), { target: { value: "20:00" } })
      fireEvent.change(screen.getByLabelText("종료 시각 (선택)"), { target: { value: "20:00" } })
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      expect(await screen.findByText("종료 시각은 시작 시각보다 늦어야 합니다.")).toBeTruthy()
      expect(schedulesBuilder.insert).not.toHaveBeenCalled()
    })

    it("서버 초기화 시각이 있는 게임은 [초기화 시각으로 종료]로 종료일 초기화 시각 1분 전을 채운다", async () => {
      gamesBuilder.order.mockResolvedValue({ data: [{ ...mockGames[0], daily_reset_time: "05:00:00" }, mockGames[1]], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")

      expect(screen.getByTestId("reset-end-hint").textContent).toContain("서버 초기화 05:00 → 종료 2026-11-27 04:59")
      fireEvent.click(screen.getByRole("button", { name: "초기화 시각으로 종료" }))

      expect((screen.getByLabelText("종료 시각 (선택)") as HTMLInputElement).value).toBe("04:59")
      expect((screen.getByLabelText(/종료일/) as HTMLInputElement).value).toBe("2026-11-27")
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() =>
        expect(schedulesBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({ end_date: "2026-11-27", end_at: kst("2026-11-27", "04:59"), end_at_estimated: false })),
      )
    })

    it("초기화 시각이 00:00이면 종료일이 하루 앞당겨지고 23:59가 채워지며 미리 안내한다", async () => {
      gamesBuilder.order.mockResolvedValue({ data: [{ ...mockGames[0], daily_reset_time: "00:00" }, mockGames[1]], error: null })
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")

      expect(screen.getByTestId("reset-end-hint").textContent).toContain("종료 2026-11-26 23:59")
      expect(screen.getByTestId("reset-end-hint").textContent).toContain("종료일이 하루 앞당겨짐")
      fireEvent.click(screen.getByRole("button", { name: "초기화 시각으로 종료" }))

      expect((screen.getByLabelText(/종료일/) as HTMLInputElement).value).toBe("2026-11-26")
      expect((screen.getByLabelText("종료 시각 (선택)") as HTMLInputElement).value).toBe("23:59")
    })

    it("서버 초기화 시각이 없는 게임에는 버튼을 보여주지 않는다", async () => {
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")
      expect(screen.queryByRole("button", { name: "초기화 시각으로 종료" })).toBeNull()
    })

    it("R85 마이그레이션 적용 전 DB가 시각 컬럼을 거부하면 시각 없이 다시 저장하고 안내한다", async () => {
      schedulesBuilder.insert
        .mockResolvedValueOnce({ error: { code: "42703", message: 'column "start_at" of relation "game_schedules" does not exist' } })
        .mockResolvedValueOnce({ error: null })
      await openNewScheduleForm()
      setDates("2026-11-13", "2026-11-27")
      fireEvent.change(screen.getByLabelText("종료 시각 (선택)"), { target: { value: "04:59" } })
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalledTimes(2))
      expect(schedulesBuilder.insert.mock.calls[0][0]).toHaveProperty("end_at")
      expect(schedulesBuilder.insert.mock.calls[1][0]).not.toHaveProperty("end_at")
      expect(schedulesBuilder.insert.mock.calls[1][0]).not.toHaveProperty("start_at_estimated")
      expect(await screen.findByText(/DB 업데이트\(R85\) 적용 전이라 시각 없이 저장함/)).toBeTruthy()
    })

    it("수정 모달은 저장된 시각을 채우고 지우면 null과 false로 갱신한다", async () => {
      schedulesBuilder.order.mockResolvedValue({
        data: [{ ...mockSchedules[0], start_at: kst("2026-08-28", "11:00"), start_at_estimated: true, end_at: kst("2026-10-08", "04:59"), end_at_estimated: false }],
        error: null,
      })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      fireEvent.click(screen.getAllByRole("button", { name: /일정 수정:/ })[0])

      expect((screen.getByLabelText("시작 시각 (선택)") as HTMLInputElement).value).toBe("11:00")
      expect((screen.getByLabelText("시작 시각 예상") as HTMLInputElement).checked).toBe(true)
      expect((screen.getByLabelText("종료 시각 (선택)") as HTMLInputElement).value).toBe("04:59")

      fireEvent.change(screen.getByLabelText("시작 시각 (선택)"), { target: { value: "" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalled())
      expect(schedulesBuilder.update).toHaveBeenCalledWith(
        expect.objectContaining({ start_at: null, start_at_estimated: false, end_at: kst("2026-10-08", "04:59"), end_at_estimated: false }),
      )
    })

    it("게임 정보 수정 모달에서 서버 초기화 시각을 저장한다", async () => {
      gamesBuilder.order.mockResolvedValue({ data: [{ ...mockGames[0], default_icon_url: "data:image/webp;base64,own" }, mockGames[1]], error: null })
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.eq.mockResolvedValue({ error: null })
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(screen.getByRole("button", { name: "게임 수정: 원신" }))

      fireEvent.change(screen.getByLabelText("서버 초기화 시각 (KST, 선택)"), { target: { value: "05:00" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ daily_reset_time: "05:00" })))
    })

    it("미적용 DB에서 서버 초기화 시각 저장이 거부되면 이름·아이콘만 저장하고 안내한다", async () => {
      gamesBuilder.order.mockResolvedValue({ data: [{ ...mockGames[0], default_icon_url: "data:image/webp;base64,own" }, mockGames[1]], error: null })
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.eq
        .mockResolvedValueOnce({ error: { code: "PGRST204", message: "Could not find the 'daily_reset_time' column of 'games' in the schema cache" } })
        .mockResolvedValueOnce({ error: null })
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(screen.getByRole("button", { name: "게임 수정: 원신" }))
      fireEvent.change(screen.getByLabelText("서버 초기화 시각 (KST, 선택)"), { target: { value: "05:00" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledTimes(2))
      expect(gamesBuilder.update.mock.calls[1][0]).not.toHaveProperty("daily_reset_time")
      expect(await screen.findByText(/서버 초기화 시각은 저장하지 못함/)).toBeTruthy()
    })

    it("게임 목록 조회가 daily_reset_time 컬럼 오류로 실패하면 컬럼 없이 다시 조회한다", async () => {
      gamesBuilder.order
        .mockResolvedValueOnce({ data: null, error: { code: "42703", message: 'column games.daily_reset_time does not exist' } })
        .mockResolvedValue({ data: mockGames, error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      const selects = gamesBuilder.select.mock.calls.map((call) => String(call[0]))
      expect(selects[0]).toContain("daily_reset_time")
      expect(selects.some((columns) => !columns.includes("daily_reset_time") && columns.includes("default_icon_url"))).toBe(true)
      expect(screen.queryByText(/게임 목록을 불러오지 못했습니다/)).toBeNull()
    })
  })

  it("일정 등록 폼은 가챠노트 커스텀 컨트롤만 쓰고 네이티브 select·date·time은 없다 (R130-A)", async () => {
    render(<AdminPage />)
    await screen.findByText("5.0 버전 업데이트")

    fireEvent.click(screen.getByRole("button", { name: "새 일정 등록" }))
    expect(screen.getByRole("heading", { name: "새 일정 등록" })).toBeTruthy()

    expect(document.body.querySelectorAll("select")).toHaveLength(0)
    expect(document.body.querySelectorAll('input[type="date"], input[type="time"]')).toHaveLength(0)
    // 게임·일정 유형·공식 여부 선택은 combobox 버튼, 날짜·시각은 직접 입력 가능한 텍스트 칸이다.
    expect(screen.getByLabelText(/게임 선택/).getAttribute("role")).toBe("combobox")
    expect(screen.getByLabelText(/시작일/).getAttribute("type")).toBe("text")
    expect(screen.getByLabelText(/시작일/).getAttribute("inputmode")).toBe("numeric")
    expect(screen.getByLabelText("시작 시각 (선택)").getAttribute("type")).toBe("text")
    expect(screen.getByLabelText("시작 시각 (선택)").getAttribute("placeholder")).toBe("HH:MM")
    // 체크박스는 실제 input을 유지한 채 커스텀 표시를 덧씌운다(접근성·테스트 호환).
    expect(screen.getByLabelText("시작 시각 예상").getAttribute("type")).toBe("checkbox")
  })

  it("일정 항목의 버튼이 [복사] [수정] [삭제] 순서로 배치된다", async () => {
    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    const copyBtn = screen.getByRole("button", { name: "일정 복사: 5.0 버전 업데이트" })
    const actionLabels = Array.from(copyBtn.parentElement!.querySelectorAll("button")).map((b) => b.textContent?.trim())
    expect(actionLabels).toEqual(["복사", "수정", "삭제"])
  })

  it("복사 버튼은 기존 값이 채워진 모달을 열고 새 일정으로 저장한다", async () => {
    schedulesBuilder.insert.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "일정 복사: 아케론 복각" }))
    expect(screen.getByRole("heading", { name: "일정 복사" })).toBeTruthy()

    const titleInput = screen.getByPlaceholderText("일정 제목을 입력하세요") as HTMLInputElement
    expect(titleInput.value).toBe("아케론 복각")
    fireEvent.change(titleInput, { target: { value: "블랙스완 복각" } })

    fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

    await waitFor(() => {
      expect(schedulesBuilder.insert).toHaveBeenCalledWith({
        game_id: "game-2",
        schedule_type: "PICKUP",
        is_official: true,
        title: "블랙스완 복각",
        start_date: "2026-09-01",
        end_date: "2026-09-21",
        memo: null,
      })
    })
    expect(schedulesBuilder.update).not.toHaveBeenCalled()
  })

  it("기존 일정의 수정 모달을 열고 데이터를 갱신할 수 있다", async () => {
    schedulesBuilder.update.mockReturnValue(schedulesBuilder)
    schedulesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 첫 번째 일정의 수정 버튼 클릭
    const editButtons = screen.getAllByRole("button", { name: /일정 수정:/ })
    fireEvent.click(editButtons[0])

    expect(screen.getByRole("heading", { name: "일정 수정" })).toBeTruthy()

    const titleInput = screen.getByPlaceholderText("일정 제목을 입력하세요") as HTMLInputElement
    expect(titleInput.value).toBe("5.0 버전 업데이트")

    // 제목 변경
    fireEvent.change(titleInput, { target: { value: "5.0 나타 대형 업데이트 (수정)" } })

    // 수정 저장 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    await waitFor(() => {
      expect(schedulesBuilder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "5.0 나타 대형 업데이트 (수정)",
        })
      )
      expect(schedulesBuilder.eq).toHaveBeenCalledWith("id", "schedule-1")
    })
  })

  describe("픽업 캐릭터 선택·새 픽업 캐릭터 등록 (R52 A1)", () => {
    const pickupCharacters = [
      { id: "c1", game_id: "game-1", name: "카프카", rarity: null, attributes: {}, default_icon_url: "data:image/webp;base64,a", is_pickup_only: false },
      { id: "c2", game_id: "game-1", name: "블랙 스완", rarity: null, attributes: {}, default_icon_url: null, is_pickup_only: true },
    ]
    let charactersBuilder: ReturnType<typeof createQueryBuilder>

    function renderWithCharacters(characters = pickupCharacters, schedules: unknown[] = mockSchedules) {
      charactersBuilder = createQueryBuilder()
      charactersBuilder.order.mockResolvedValue({ data: characters, error: null })
      schedulesBuilder.order.mockResolvedValue({ data: schedules, error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })
      from.mockImplementation((table: string) => {
        if (table === "games") return gamesBuilder
        if (table === "game_schedules") return schedulesBuilder
        if (table === "game_characters") return charactersBuilder
        return createQueryBuilder()
      })
      render(<AdminPage />)
    }

    async function openNewPickupForm(gameValue: string) {
      fireEvent.click(await screen.findByRole("button", { name: "새 일정 등록" }))
      fireEvent.change(screen.getByLabelText("게임 선택 *"), { target: { value: gameValue } })
      fireEvent.change(screen.getByLabelText("일정 타입 *"), { target: { value: "PICKUP" } })
    }
    const fillDates = () => {
      fireEvent.change(screen.getByLabelText("시작일 *"), { target: { value: "2026-10-01" } })
      fireEvent.change(screen.getByLabelText("종료일 *"), { target: { value: "2026-10-20" } })
    }

    it("캐릭터가 등록된 게임은 캐릭터 피커를 보여주고 선택에 맞춰 제목을 자동 완성한다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")

      expect(screen.getByText("픽업 캐릭터 선택 (단일 또는 복수)")).toBeTruthy()
      expect(screen.queryByLabelText("픽업 캐릭터 이미지 파일")).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      expect((screen.getByLabelText("타이틀 *") as HTMLInputElement).value).toBe("카프카")
      fireEvent.click(screen.getByRole("button", { name: /블랙 스완/ }))
      expect((screen.getByLabelText("타이틀 *") as HTMLInputElement).value).toBe("카프카 / 블랙 스완")
      expect(screen.getByRole("button", { name: "카프카" }).getAttribute("aria-pressed")).toBe("true")
    })

    it("제목을 직접 수정하면 이후 선택이 제목을 덮어쓰지 않는다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")

      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fireEvent.change(screen.getByLabelText("타이틀 *"), { target: { value: "직접 입력한 제목" } })
      fireEvent.click(screen.getByRole("button", { name: /블랙 스완/ }))

      expect((screen.getByLabelText("타이틀 *") as HTMLInputElement).value).toBe("직접 입력한 제목")
    })

    it("선택한 캐릭터 ID를 순서대로 저장하고 이미지 키는 보내지 않는다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")
      fireEvent.click(screen.getByRole("button", { name: /블랙 스완/ }))
      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fillDates()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      const payload = schedulesBuilder.insert.mock.calls[0][0]
      expect(payload).toMatchObject({ game_id: "game-1", schedule_type: "PICKUP", pickup_character_ids: ["c2", "c1"] })
      expect(payload).not.toHaveProperty("pickup_image_url")
      expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
    })

    it("픽업 캐릭터는 최대 8명까지만 선택할 수 있다", async () => {
      const many = Array.from({ length: 9 }, (_, index) => ({ ...pickupCharacters[0], id: `m${index}`, name: `캐릭터${index}` }))
      renderWithCharacters(many)
      await openNewPickupForm("game-1")
      many.slice(0, 8).forEach((character) => fireEvent.click(screen.getByRole("button", { name: character.name })))

      expect((screen.getByRole("button", { name: "캐릭터8" }) as HTMLButtonElement).disabled).toBe(true)
      expect(screen.getByText("8 / 8")).toBeTruthy()
    })

    it("정식 캐릭터와 픽업 전용 캐릭터를 함께 보여주고 픽업 전용에는 배지를 붙인다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")

      const picker = screen.getByTestId("pickup-character-picker")
      expect(within(picker).getByRole("button", { name: "카프카" })).toBeTruthy()
      const pickupOnly = within(picker).getByRole("button", { name: /블랙 스완/ })
      expect(pickupOnly.textContent).toContain("픽업 전용")
      expect(within(within(picker).getByRole("button", { name: "카프카" })).queryByText("픽업 전용")).toBeNull()
    })

    it("캐릭터가 없는 게임도 피커와 새 픽업 캐릭터 등록 버튼을 보여준다 (이미지 입력 모드 폐기)", async () => {
      renderWithCharacters([])
      await openNewPickupForm("game-2")

      expect(screen.getByText("픽업 캐릭터 선택 (단일 또는 복수)")).toBeTruthy()
      expect(screen.getByText("등록된 캐릭터가 없습니다. 아래에서 새 픽업 캐릭터를 등록해 주세요.")).toBeTruthy()
      expect(screen.getByRole("button", { name: "+ 새 픽업 캐릭터" })).toBeTruthy()
      expect(screen.queryByLabelText("픽업 캐릭터 이미지 (선택)")).toBeNull()
    })

    function mockNewPickupInsert(result: { data: unknown; error: unknown }) {
      const single = vi.fn().mockResolvedValue(result)
      const select = vi.fn().mockReturnValue({ single })
      charactersBuilder.insert.mockReturnValue({ select })
      return { select, single }
    }

    it("새 픽업 캐릭터를 픽업 전용으로 등록하고 즉시 선택하며 제목을 자동 완성한다", async () => {
      convertIconSourceToDataUrl.mockResolvedValue("data:image/webp;base64,new256")
      renderWithCharacters([])
      const chain = mockNewPickupInsert({
        data: { id: "np1", game_id: "game-2", name: "신규 캐릭", rarity: null, default_icon_url: charAssetUrl("game-2"), is_pickup_only: true },
        error: null,
      })
      await openNewPickupForm("game-2")
      fireEvent.click(screen.getByRole("button", { name: "+ 새 픽업 캐릭터" }))
      fireEvent.change(screen.getByLabelText("새 픽업 캐릭터 이름 *"), { target: { value: " 신규 캐릭 " } })
      await registerImageInDialog({ url: "https://example.com/new.png" })
      fireEvent.click(screen.getByRole("button", { name: "등록" }))

      await waitFor(() => expect(charactersBuilder.insert).toHaveBeenCalled())
      expect(charactersBuilder.insert).toHaveBeenCalledWith({
        game_id: "game-2",
        name: "신규 캐릭",
        default_icon_url: charAssetUrl("game-2"),
        is_pickup_only: true,
      })
      expect(fetchImageFile).toHaveBeenCalledWith("https://example.com/new.png", 256)
      expect(convertIconSourceToDataUrl).toHaveBeenCalledWith(expect.any(File))
      expect(uploadGameAssetFromSource).toHaveBeenCalledWith(
        { kind: "character", gameId: "game-2" },
        "data:image/webp;base64,new256",
        { useAiUpscale: true },
      )
      expect(chain.select).toHaveBeenCalledWith("id, game_id, name, rarity, attributes, default_icon_url, is_pickup_only")
      const added = await screen.findByRole("button", { name: /신규 캐릭/ })
      expect(added.getAttribute("aria-pressed")).toBe("true")
      expect(added.textContent).toContain("픽업 전용")
      expect((screen.getByLabelText("타이틀 *") as HTMLInputElement).value).toBe("신규 캐릭")
      expect(screen.queryByTestId("new-pickup-character-form")).toBeNull()

      fillDates()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      expect(schedulesBuilder.insert.mock.calls[0][0]).toMatchObject({ pickup_character_ids: ["np1"] })
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("pickup_image_url")
    })

    it("이미지 없이도 새 픽업 캐릭터를 등록할 수 있다 (아이콘 null)", async () => {
      renderWithCharacters([])
      mockNewPickupInsert({
        data: { id: "np2", game_id: "game-2", name: "이미지 없음", rarity: null, default_icon_url: null, is_pickup_only: true },
        error: null,
      })
      await openNewPickupForm("game-2")
      fireEvent.click(screen.getByRole("button", { name: "+ 새 픽업 캐릭터" }))
      fireEvent.change(screen.getByLabelText("새 픽업 캐릭터 이름 *"), { target: { value: "이미지 없음" } })
      fireEvent.click(screen.getByRole("button", { name: "등록" }))

      await waitFor(() => expect(charactersBuilder.insert).toHaveBeenCalled())
      expect(charactersBuilder.insert).toHaveBeenCalledWith({ game_id: "game-2", name: "이미지 없음", default_icon_url: null, is_pickup_only: true })
      expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
      expect(await screen.findByRole("button", { name: /이미지 없음/ })).toBeTruthy()
    })

    it("새 픽업 캐릭터 입력 검증: 이름 필수, 중복 이름, 상한 8명, 오프라인", async () => {
      renderWithCharacters()
      mockNewPickupInsert({ data: null, error: null })
      await openNewPickupForm("game-1")
      fireEvent.click(screen.getByRole("button", { name: "+ 새 픽업 캐릭터" }))

      fireEvent.click(screen.getByRole("button", { name: "등록" }))
      expect(await screen.findByText("캐릭터 이름을 1~100자로 입력해 주세요.")).toBeTruthy()

      fireEvent.change(screen.getByLabelText("새 픽업 캐릭터 이름 *"), { target: { value: "카프카" } })
      fireEvent.click(screen.getByRole("button", { name: "등록" }))
      expect(await screen.findByText("같은 이름의 캐릭터가 이미 있습니다. 목록에서 선택해 주세요.")).toBeTruthy()

      fireEvent.change(screen.getByLabelText("새 픽업 캐릭터 이름 *"), { target: { value: "오프라인 캐릭" } })
      Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
      fireEvent.click(screen.getByRole("button", { name: "등록" }))
      expect(await screen.findByText(/오프라인 상태에서는 저장할 수 없습니다/)).toBeTruthy()
      Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
      expect(charactersBuilder.insert).not.toHaveBeenCalled()
    })

    it("새 픽업 캐릭터 등록 실패(중복 키·변환 실패·용량 초과)는 오류를 보여주고 선택하지 않는다", async () => {
      renderWithCharacters([])
      mockNewPickupInsert({ data: null, error: { code: "23505", message: "dup" } })
      await openNewPickupForm("game-2")
      fireEvent.click(screen.getByRole("button", { name: "+ 새 픽업 캐릭터" }))
      fireEvent.change(screen.getByLabelText("새 픽업 캐릭터 이름 *"), { target: { value: "경합" } })
      fireEvent.click(screen.getByRole("button", { name: "등록" }))
      expect(await screen.findByText("같은 이름의 캐릭터가 이미 있습니다.")).toBeTruthy()

      // Conversion errors are shown inside the shared image dialog, which stays open.
      convertIconSourceToDataUrl.mockRejectedValueOnce(new Error("이미지 URL을 가져오지 못했습니다."))
      const imageDialog = await openImageDialog()
      fireEvent.change(within(imageDialog).getByPlaceholderText("https://... 또는 이미지 붙여넣기"), { target: { value: "https://bad.example/x.png" } })
      const registerImage = () => fireEvent.click(within(imageDialog.closest('[role="dialog"]') as HTMLElement).getByRole("button", { name: "등록" }))
      registerImage()
      expect(await within(imageDialog).findByText("이미지 URL을 가져오지 못했습니다.")).toBeTruthy()

      convertIconSourceToDataUrl.mockResolvedValueOnce(`data:image/webp;base64,${"A".repeat(150_000)}`)
      registerImage()
      expect(await within(imageDialog).findByText(/이미지 용량이 너무 큽니다/)).toBeTruthy()
      fireEvent.click(within(imageDialog.closest('[role="dialog"]') as HTMLElement).getByRole("button", { name: "취소" }))
      await waitFor(() => expect(screen.queryByTestId("image-source-dialog")).toBeNull())
      expect(screen.queryByRole("button", { name: /경합/ })).toBeNull()
    })

    it("선택한 캐릭터를 모두 지우고 저장하면 원본에 있던 pickup_character_ids를 빈 배열로 초기화한다", async () => {
      const pickupSchedule = {
        id: "schedule-pk2",
        game_id: "game-1",
        schedule_type: "PICKUP",
        title: "카프카 픽업",
        start_date: "2026-09-01",
        end_date: "2026-09-30",
        memo: null,
        pickup_character_ids: ["c1", "c2"],
        games: { id: "game-1", name: "원신" },
      }
      renderWithCharacters(pickupCharacters, [pickupSchedule])
      fireEvent.click(await screen.findByRole("button", { name: "일정 수정: 카프카 픽업" }))
      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fireEvent.click(screen.getByRole("button", { name: /블랙 스완/ }))
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalled())
      expect(schedulesBuilder.update.mock.calls[0][0]).toMatchObject({ pickup_character_ids: [] })
      expect(schedulesBuilder.update.mock.calls[0][0]).not.toHaveProperty("pickup_image_url")
    })

    it("캐릭터 검색으로 피커 목록을 좁힌다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")
      fireEvent.change(screen.getByLabelText("픽업 캐릭터 검색"), { target: { value: "블랙" } })

      expect(screen.queryByRole("button", { name: "카프카" })).toBeNull()
      expect(screen.getByRole("button", { name: /블랙 스완/ })).toBeTruthy()
    })

    it("PICKUP이 아닌 타입으로 바꾸면 픽업 선택을 비우고 페이로드에서 제외한다", async () => {
      renderWithCharacters()
      await openNewPickupForm("game-1")
      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fireEvent.change(screen.getByLabelText("일정 타입 *"), { target: { value: "CONTENTS" } })
      expect(screen.queryByText("픽업 캐릭터 선택 (단일 또는 복수)")).toBeNull()
      fireEvent.change(screen.getByLabelText("타이틀 *"), { target: { value: "이벤트" } })
      fillDates()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("pickup_character_ids")
    })

    it("수정 시 원본에 있던 픽업 캐릭터를 비우면 빈 배열로 초기화하고, 타입을 바꾸면 함께 비운다", async () => {
      const pickupSchedule = {
        id: "schedule-pk",
        game_id: "game-1",
        schedule_type: "PICKUP",
        title: "카프카 픽업",
        start_date: "2026-09-01",
        end_date: "2026-09-30",
        memo: null,
        pickup_character_ids: ["c1"],
        pickup_image_url: null,
        games: { id: "game-1", name: "원신" },
      }
      renderWithCharacters(pickupCharacters, [pickupSchedule])
      fireEvent.click(await screen.findByRole("button", { name: "일정 수정: 카프카 픽업" }))
      expect(screen.getByRole("button", { name: "카프카" }).getAttribute("aria-pressed")).toBe("true")

      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalled())
      expect(schedulesBuilder.update.mock.calls[0][0]).toMatchObject({ pickup_character_ids: [] })
    })

    it("픽업 필드를 보낸 저장이 마이그레이션 오류나 트리거 예외로 실패하면 R52 안내를 보여준다", async () => {
      renderWithCharacters()
      schedulesBuilder.insert.mockResolvedValue({ error: { code: "P0001", message: "픽업 캐릭터는 같은 게임의 카탈로그에 있어야 합니다." } })
      await openNewPickupForm("game-1")
      fireEvent.click(screen.getByRole("button", { name: "카프카" }))
      fillDates()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))

      expect(await screen.findByText(/R52 마이그레이션이 적용되지 않았거나 픽업 캐릭터 조건/)).toBeTruthy()
    })
  })

  describe("주기 콘텐츠 지정 (R155)", () => {
    const flaggedTower = {
      id: "schedule-tower",
      game_id: "game-1",
      schedule_type: "CONTENTS",
      is_recurring_content: true,
      title: "역경의 탑",
      start_date: "2026-09-01",
      end_date: "2026-09-28",
      memo: null,
      games: { id: "game-1", name: "원신" },
    }
    const plainContent = { ...flaggedTower, id: "schedule-plain", is_recurring_content: false, title: "이벤트 콘텐츠" }

    /** Routes the R155 history lookup (select "game_id, title") to its own builder. */
    function mockRecurringHistory(result: { data: unknown; error: unknown }) {
      const history = createQueryBuilder()
      history.eq.mockReturnValueOnce(history).mockResolvedValueOnce(result)
      schedulesBuilder.select.mockImplementation((columns?: string) => (columns === "game_id, title" ? history : schedulesBuilder))
      return history
    }

    async function openNewContentForm(titleValue: string, gameValue = "game-1") {
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "새 일정 등록" }))
      fireEvent.change(screen.getByLabelText(/게임 선택/), { target: { value: gameValue } })
      fireEvent.change(screen.getByLabelText("일정 타입 *"), { target: { value: "CONTENTS" } })
      fireEvent.change(screen.getByPlaceholderText("일정 제목을 입력하세요"), { target: { value: titleValue } })
      fireEvent.change(screen.getByLabelText(/시작일/), { target: { value: "2026-10-01" } })
      fireEvent.change(screen.getByLabelText(/종료일/), { target: { value: "2026-10-28" } })
    }

    it("CONTENTS일 때만 체크박스가 보이고, 종류를 바꾸면 해제된다", async () => {
      mockRecurringHistory({ data: [], error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "새 일정 등록" }))
      const typeSelect = screen.getByLabelText("일정 타입 *")
      expect(screen.queryByLabelText("주기 콘텐츠")).toBeNull()
      fireEvent.change(typeSelect, { target: { value: "CONTENTS" } })
      fireEvent.click(screen.getByLabelText("주기 콘텐츠"))
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(true)
      expect(screen.getByText("기간과 관계없이 일정 보기의 「상시·주기 콘텐츠」에 모아 보여 줌")).toBeTruthy()
      fireEvent.change(typeSelect, { target: { value: "PICKUP" } })
      expect(screen.queryByLabelText("주기 콘텐츠")).toBeNull()
      fireEvent.change(typeSelect, { target: { value: "CONTENTS" } })
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
    })

    it("같은 게임에 같은 제목 지정 일정이 있으면(종료 회차 포함) 신규 등록을 미리 체크하고 true를 보낸다", async () => {
      // Only an ended round is flagged: it is absent from the active list and found by the history lookup.
      const history = mockRecurringHistory({ data: [{ game_id: "game-1", title: "역경의 탑 " }], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewContentForm(" 역경의 탑")
      expect(history.eq).toHaveBeenCalledWith("schedule_type", "CONTENTS")
      expect(history.eq).toHaveBeenCalledWith("is_recurring_content", true)
      expect(history.gte).not.toHaveBeenCalled()
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(true)
      expect(screen.getByText("같은 이름 일정이 주기 콘텐츠로 지정되어 있어 미리 체크함")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({ title: "역경의 탑", is_recurring_content: true })))
    })

    it("다른 게임의 같은 제목은 미리 체크하지 않고, 키 없이 저장한다", async () => {
      mockRecurringHistory({ data: [{ game_id: "game-2", title: "역경의 탑" }], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewContentForm("역경의 탑")
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("is_recurring_content")
    })

    it("관리자가 미리 체크를 해제한 뒤 제목을 바꿔도 다시 체크하지 않는다", async () => {
      mockRecurringHistory({ data: [{ game_id: "game-1", title: "역경의 탑" }, { game_id: "game-1", title: "종말 매트릭스" }], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      await openNewContentForm("역경의 탑")
      fireEvent.click(screen.getByLabelText("주기 콘텐츠"))
      fireEvent.change(screen.getByPlaceholderText("일정 제목을 입력하세요"), { target: { value: "종말 매트릭스" } })
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
      expect(screen.queryByText("같은 이름 일정이 주기 콘텐츠로 지정되어 있어 미리 체크함")).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalled())
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("is_recurring_content")
    })

    it("지정 이력 조회가 42703으로 실패해도 목록은 정상이고 미리 체크하지 않는다", async () => {
      mockRecurringHistory({ data: null, error: { code: "42703", message: 'column game_schedules.is_recurring_content does not exist' } })
      await openNewContentForm("역경의 탑")
      expect(screen.getByText("5.0 버전 업데이트")).toBeTruthy()
      expect(screen.queryByText(/일정 목록을 불러오지 못했습니다/)).toBeNull()
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
    })

    it("복사는 원본 값을 그대로 쓰고, 원본 false를 미리 체크가 덮지 않는다", async () => {
      mockRecurringHistory({ data: [{ game_id: "game-1", title: "이벤트 콘텐츠" }, { game_id: "game-1", title: "역경의 탑" }], error: null })
      schedulesBuilder.order.mockResolvedValue({ data: [...mockSchedules, flaggedTower, plainContent], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "일정 복사: 이벤트 콘텐츠" }))
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalledTimes(1))
      expect(schedulesBuilder.insert.mock.calls[0][0]).not.toHaveProperty("is_recurring_content")

      fireEvent.click(screen.getByRole("button", { name: "일정 복사: 역경의 탑" }))
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(true)
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      await waitFor(() => expect(schedulesBuilder.insert).toHaveBeenCalledTimes(2))
      expect(schedulesBuilder.insert.mock.calls[1][0]).toMatchObject({ is_recurring_content: true })
    })

    it("수정: 원래 지정된 일정을 끄면 false, 지정 안 된 일정은 키 없음, 목록에 「주기」 배지", async () => {
      mockRecurringHistory({ data: [{ game_id: "game-1", title: "이벤트 콘텐츠" }], error: null })
      schedulesBuilder.order.mockResolvedValue({ data: [...mockSchedules, flaggedTower, plainContent], error: null })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      expect(screen.getAllByText("주기")).toHaveLength(1)

      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 역경의 탑" }))
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(true)
      fireEvent.click(screen.getByLabelText("주기 콘텐츠"))
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalledTimes(1))
      expect(schedulesBuilder.update.mock.calls[0][0]).toMatchObject({ is_recurring_content: false })

      // Edits never get the suggestion, even when a same-titled flagged round exists.
      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 이벤트 콘텐츠" }))
      expect((screen.getByLabelText("주기 콘텐츠") as HTMLInputElement).checked).toBe(false)
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalledTimes(2))
      expect(schedulesBuilder.update.mock.calls[1][0]).not.toHaveProperty("is_recurring_content")
    })

    it("수정: 지정된 콘텐츠를 PICKUP으로 바꾸면 false를 보낸다", async () => {
      mockRecurringHistory({ data: [], error: null })
      schedulesBuilder.order.mockResolvedValue({ data: [...mockSchedules, flaggedTower], error: null })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()
      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 역경의 탑" }))
      fireEvent.change(screen.getByLabelText("일정 타입 *"), { target: { value: "PICKUP" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalled())
      expect(schedulesBuilder.update.mock.calls[0][0]).toMatchObject({ schedule_type: "PICKUP", is_recurring_content: false })
    })

    it.each([
      ["42703", 'column "is_recurring_content" of relation "game_schedules" does not exist'],
      ["PGRST204", "Could not find the 'is_recurring_content' column of 'game_schedules' in the schema cache"],
    ])("저장 오류 %s면 R155 마이그레이션 안내를 보인다", async (code, message) => {
      mockRecurringHistory({ data: [], error: null })
      schedulesBuilder.insert.mockResolvedValue({ error: { code, message } })
      await openNewContentForm("역경의 탑")
      fireEvent.click(screen.getByLabelText("주기 콘텐츠"))
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      expect(await screen.findByText("R155 마이그레이션이 적용되지 않았습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요.")).toBeTruthy()
      expect(screen.queryByText(/R33 마이그레이션/)).toBeNull()
      expect(schedulesBuilder.insert).toHaveBeenCalledTimes(1)
    })

    it("주기 제약 23514면 R33 문구 대신 주기 콘텐츠 문구를 보인다", async () => {
      mockRecurringHistory({ data: [], error: null })
      schedulesBuilder.insert.mockResolvedValue({
        error: { code: "23514", message: 'new row for relation "game_schedules" violates check constraint "chk_game_schedules_recurring_content_type"' },
      })
      await openNewContentForm("역경의 탑")
      fireEvent.click(screen.getByLabelText("주기 콘텐츠"))
      fireEvent.click(screen.getByRole("button", { name: "일정 등록" }))
      expect(await screen.findByText("주기 콘텐츠는 콘텐츠 일정에만 지정할 수 있습니다.")).toBeTruthy()
      expect(screen.queryByText(/R33 마이그레이션/)).toBeNull()
    })
  })

  describe("복각(is_rerun) 처리 (R33 회귀)", () => {
    const rerunSchedule = {
      id: "schedule-3",
      game_id: "game-2",
      schedule_type: "PICKUP",
      is_rerun: true,
      title: "복각 픽업 A",
      start_date: "2026-09-01",
      end_date: "2026-09-30",
      memo: null,
      games: { id: "game-2", name: "붕괴: 스타레일" },
    }

    it("PICKUP을 선택했을 때만 복각 토글이 노출된다", async () => {
      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: /일정 추가|새 일정/ }))
      const typeSelect = screen.getByLabelText("일정 타입 *") as HTMLSelectElement
      expect(screen.queryByLabelText("복각 일정")).toBeNull()

      fireEvent.change(typeSelect, { target: { value: "PICKUP" } })
      expect(screen.getByLabelText("복각 일정")).toBeTruthy()

      fireEvent.change(typeSelect, { target: { value: "CONTENTS" } })
      expect(screen.queryByLabelText("복각 일정")).toBeNull()
    })

    it("원본이 복각이었던 일정을 수정에서 해제하면 is_rerun: false를 전송한다", async () => {
      schedulesBuilder.order.mockResolvedValue({ data: [...mockSchedules, rerunSchedule], error: null })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })

      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 복각 픽업 A" }))
      const toggle = screen.getByLabelText("복각 일정") as HTMLInputElement
      expect(toggle.checked).toBe(true)
      fireEvent.click(toggle)
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => {
        expect(schedulesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ is_rerun: false }))
      })
    })

    it("원본이 복각이 아니면 수정 저장 시 is_rerun 키를 보내지 않는다", async () => {
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })

      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 아케론 복각" }))
      expect((screen.getByLabelText("복각 일정") as HTMLInputElement).checked).toBe(false)
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(schedulesBuilder.update).toHaveBeenCalled())
      expect(schedulesBuilder.update.mock.calls[0][0]).not.toHaveProperty("is_rerun")
    })

    it("복각이 유지된 채 수정하면 is_rerun: true를 전송한다", async () => {
      schedulesBuilder.order.mockResolvedValue({ data: [...mockSchedules, rerunSchedule], error: null })
      schedulesBuilder.update.mockReturnValue(schedulesBuilder)
      schedulesBuilder.eq.mockResolvedValue({ error: null })

      render(<AdminPage />)
      expect(await screen.findByText("등록된 일정")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "일정 수정: 복각 픽업 A" }))
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => {
        expect(schedulesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ is_rerun: true }))
      })
    })
  })

  it("일정 삭제 확인 모달을 통해 일정을 안전하게 삭제할 수 있다", async () => {
    schedulesBuilder.delete.mockReturnValue(schedulesBuilder)
    schedulesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 두 번째 일정의 삭제 버튼 클릭
    const deleteButtons = screen.getAllByRole("button", { name: /일정 삭제:/ })
    fireEvent.click(deleteButtons[1])

    expect(screen.getByRole("heading", { name: "일정 삭제 확인" })).toBeTruthy()
    expect(screen.getByText("선택한 일정은 삭제 후 복구할 수 없습니다.")).toBeTruthy()
    expect(screen.getByText(/'아케론 복각'/)).toBeTruthy()

    // 모달 내 최종 삭제 버튼 클릭
    const confirmDeleteBtn = screen.getByRole("button", { name: "삭제" })
    fireEvent.click(confirmDeleteBtn)

    await waitFor(() => {
      expect(schedulesBuilder.delete).toHaveBeenCalled()
      expect(schedulesBuilder.eq).toHaveBeenCalledWith("id", "schedule-2")
    })
  })

  it("10개를 초과하는 공식 일정은 페이지네이션 바가 렌더링되고 2페이지로 이동할 수 있다", async () => {
    const manySchedules = Array.from({ length: 15 }, (_, i) => ({
      id: `schedule-batch-${i + 1}`,
      game_id: "game-1",
      schedule_type: "VERSION" as const,
      title: `일정 테스트 #${i + 1}`,
      start_date: `2026-10-${String(i + 1).padStart(2, "0")}`,
      end_date: `2026-10-${String(i + 2).padStart(2, "0")}`,
      memo: null,
      games: { id: "game-1", name: "원신" },
    }))

    schedulesBuilder.order.mockResolvedValue({ data: manySchedules, error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 1페이지 항목은 표시되지만 11번째는 1페이지에 없음
    expect(screen.getByText("일정 테스트 #1")).toBeTruthy()
    expect(screen.getByText("일정 테스트 #10")).toBeTruthy()
    expect(screen.queryByText("일정 테스트 #11")).toBeNull()

    // 페이지네이션 바 정보 확인
    expect(screen.getByText(/1 \/ 2/)).toBeTruthy()

    // 2페이지 버튼 클릭
    const page2Button = screen.getByRole("button", { name: "2 페이지로 이동" })
    fireEvent.click(page2Button)

    // 2페이지의 11번째 항목이 표시됨
    expect(screen.getByText("일정 테스트 #11")).toBeTruthy()
    expect(screen.getByText("일정 테스트 #15")).toBeTruthy()
    expect(screen.queryByText("일정 테스트 #1")).toBeNull()
  })

  it("등록된 게임 목록 탭에서 전체 게임을 조회하고 수정할 수 있다", async () => {
    gamesBuilder.update.mockReturnValue(gamesBuilder)
    gamesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)

    // 게임 목록 탭 클릭
    const gamesTab = await screen.findByRole("tab", { name: /등록된 게임 목록/ })
    fireEvent.click(gamesTab)

    expect(screen.getByText("등록된 전체 게임 목록")).toBeTruthy()
    expect(screen.getByText("원신")).toBeTruthy()
    expect(screen.getByText("붕괴: 스타레일")).toBeTruthy()

    // '원신' 게임 수정 버튼 클릭
    const editBtn = screen.getByRole("button", { name: "게임 수정: 원신" })
    fireEvent.click(editBtn)

    expect(screen.getByRole("heading", { name: "게임 정보 수정" })).toBeTruthy()

    const nameInput = screen.getByPlaceholderText("예: 원신, 붕괴: 스타레일") as HTMLInputElement
    expect(nameInput.value).toBe("원신")

    // 이름 및 아이콘 변경
    fireEvent.change(nameInput, { target: { value: "원신 (수정됨)" } })
    await registerImageInDialog({ url: "https://example.com/genshin-new.webp" })

    // 수정 저장
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    await waitFor(() => {
      expect(gamesBuilder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "원신 (수정됨)",
          default_icon_url: GAME_ASSET_URL,
        })
      )
      expect(gamesBuilder.eq).toHaveBeenCalledWith("id", "game-1")
    })
  })

  it("미이전 게임 아이콘에 배지를 표시하고 개별 Storage 이전 시 공개 URL로 DB 갱신 및 배지를 제거한다 (R109)", async () => {
    gamesBuilder.order.mockResolvedValue({
      data: [
        { id: "game-1", name: "원신", default_icon_url: "https://i.namu.wiki/a.png" },
        { id: "game-2", name: "붕괴: 스타레일", default_icon_url: GAME_ASSET_URL },
        { id: "game-3", name: "로컬 아이콘 게임", default_icon_url: "/assets/games/local.webp" },
      ],
      error: null,
    })
    gamesBuilder.update.mockReturnValue(gamesBuilder)
    gamesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))

    expect(screen.getAllByText("외부 URL")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Storage 이전: 붕괴: 스타레일" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Storage 이전: 로컬 아이콘 게임" })).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Storage 이전: 원신" }))

    await waitFor(() => {
      expect(uploadGameAssetFromSource).toHaveBeenCalledWith({ kind: "game" }, "https://i.namu.wiki/a.png")
      expect(gamesBuilder.update).toHaveBeenCalledWith({ default_icon_url: GAME_ASSET_URL })
      expect(gamesBuilder.eq).toHaveBeenCalledWith("id", "game-1")
    })
    await waitFor(() => {
      expect(screen.queryByText("외부 URL")).toBeNull()
      expect(screen.queryByRole("button", { name: "Storage 이전: 원신" })).toBeNull()
    })
  })

  it("아이콘 Storage 일괄 이전 버튼은 게임과 캐릭터의 미이전 아이콘을 이전하고 이미 이전된 항목을 건너뛰며 실패 원본을 보존한다 (R109)", async () => {
    const charactersBuilder = createQueryBuilder()
    const initialChars = [
      { id: "char-1", game_id: "game-1", name: "알리스", default_icon_url: "data:image/webp;base64,char1" },
      { id: "char-2", game_id: "game-1", name: "이미이전됨", default_icon_url: charAssetUrl("game-1") },
      { id: "char-3", game_id: "game-1", name: "아이콘없음", default_icon_url: null },
    ]
    charactersBuilder.order.mockResolvedValueOnce({ data: initialChars, error: null })
    charactersBuilder.range.mockResolvedValueOnce({ data: initialChars, error: null })
    charactersBuilder.update.mockReturnValue(charactersBuilder)
    charactersBuilder.eq.mockResolvedValue({ error: null })

    gamesBuilder.order.mockResolvedValue({
      data: [
        { id: "game-1", name: "원신", default_icon_url: "https://a.example/1.png" },
        { id: "game-2", name: "붕괴: 스타레일", default_icon_url: "data:image/webp;base64,broken" },
        { id: "game-3", name: "로컬 아이콘 게임", default_icon_url: "/assets/games/local.webp" },
        { id: "game-4", name: "이미이전게임", default_icon_url: GAME_ASSET_URL },
      ],
      error: null,
    })
    gamesBuilder.update.mockReturnValue(gamesBuilder)
    gamesBuilder.eq.mockResolvedValue({ error: null })

    from.mockImplementation((table: string) => {
      if (table === "games") return gamesBuilder
      if (table === "game_characters") return charactersBuilder
      if (table === "game_schedules") return schedulesBuilder
      return createQueryBuilder()
    })

    uploadGameAssetFromSource
      .mockResolvedValueOnce(GAME_ASSET_URL)
      .mockRejectedValueOnce(new Error("upload failed"))
      .mockResolvedValueOnce(charAssetUrl("game-1"))

    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
    fireEvent.click(screen.getByRole("button", { name: "아이콘 Storage 일괄 이전 (3)" }))

    expect(
      await screen.findByText(/게임 1건·캐릭터 1건 성공, 실패 1건 \(게임: 붕괴: 스타레일\)\. 실패 항목은 원본이 보존되었습니다/),
    ).toBeTruthy()
    expect(uploadGameAssetFromSource).toHaveBeenCalledTimes(3)
    expect(uploadGameAssetFromSource).toHaveBeenCalledWith({ kind: "game" }, "https://a.example/1.png")
    expect(uploadGameAssetFromSource).toHaveBeenCalledWith({ kind: "game" }, "data:image/webp;base64,broken")
    expect(uploadGameAssetFromSource).toHaveBeenCalledWith(
      { kind: "character", gameId: "game-1" },
      "data:image/webp;base64,char1",
    )
    expect(uploadGameAssetFromSource).not.toHaveBeenCalledWith(expect.anything(), "/assets/games/local.webp")
    expect(uploadGameAssetFromSource).not.toHaveBeenCalledWith(expect.anything(), GAME_ASSET_URL)
    expect(uploadGameAssetFromSource).not.toHaveBeenCalledWith(expect.anything(), charAssetUrl("game-1"))
    expect(gamesBuilder.update).toHaveBeenCalledTimes(1)
    expect(gamesBuilder.update).toHaveBeenCalledWith({ default_icon_url: GAME_ASSET_URL })
    expect(charactersBuilder.update).toHaveBeenCalledTimes(1)
    expect(charactersBuilder.update).toHaveBeenCalledWith({ default_icon_url: charAssetUrl("game-1") })
    expect(screen.getByRole("button", { name: "아이콘 Storage 일괄 이전 (1)" })).toBeTruthy()
  })

  it("아이콘 Storage 일괄 이전 대상이 0건이면 안내 메시지를 표시하고 오프라인에서는 차단한다 (R109)", async () => {
    const charactersBuilder = createQueryBuilder()
    const cleanChars = [{ id: "char-1", game_id: "game-1", name: "이전완료", default_icon_url: charAssetUrl("game-1") }]
    charactersBuilder.order.mockResolvedValueOnce({ data: cleanChars, error: null })
    charactersBuilder.range.mockResolvedValueOnce({ data: cleanChars, error: null })
    gamesBuilder.order.mockResolvedValue({
      data: [
        { id: "game-1", name: "원신", default_icon_url: GAME_ASSET_URL },
        { id: "game-2", name: "로컬", default_icon_url: "/assets/games/genshin.png" },
      ],
      error: null,
    })
    from.mockImplementation((table: string) => {
      if (table === "games") return gamesBuilder
      if (table === "game_characters") return charactersBuilder
      if (table === "game_schedules") return schedulesBuilder
      return createQueryBuilder()
    })

    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
    fireEvent.click(screen.getByRole("button", { name: "아이콘 Storage 일괄 이전" }))

    expect(await screen.findByText("이전할 아이콘이 없습니다.")).toBeTruthy()
    expect(uploadGameAssetFromSource).not.toHaveBeenCalled()

    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    fireEvent.click(screen.getByRole("button", { name: "아이콘 Storage 일괄 이전" }))
    expect(await screen.findByText(/오프라인 상태에서는 저장할 수 없습니다/)).toBeTruthy()
    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  })

  it("1,000행 초과 캐릭터를 .range() 페이지네이션으로 조회하고 선택 게임 밖 미이전 캐릭터 수를 배지에 반영한다 (R109-REV-001·002)", async () => {
    const charactersBuilder = createQueryBuilder()
    const firstPage = Array.from({ length: 1000 }, (_, i) => ({
      id: `char-migrated-${i}`,
      game_id: "game-1",
      name: `캐릭터 ${i}`,
      default_icon_url: charAssetUrl("game-1"),
    }))
    const secondPage = [
      {
        id: "char-beyond-1000",
        game_id: "game-2",
        name: "천번째 이후 캐릭터",
        default_icon_url: "data:image/webp;base64,beyond1000",
      },
    ]
    charactersBuilder.order.mockResolvedValueOnce({ data: firstPage.slice(0, 1), error: null })
    charactersBuilder.not.mockReturnValue({
      not: vi
        .fn()
        .mockResolvedValueOnce({ count: 1, error: null })
        .mockResolvedValueOnce({ count: 0, error: null }),
    })
    charactersBuilder.range
      .mockResolvedValueOnce({ data: firstPage, error: null })
      .mockResolvedValueOnce({ data: secondPage, error: null })
    charactersBuilder.update.mockReturnValue(charactersBuilder)
    charactersBuilder.eq.mockResolvedValue({ error: null })

    gamesBuilder.order.mockResolvedValue({
      data: [
        { id: "game-1", name: "원신", default_icon_url: GAME_ASSET_URL },
        { id: "game-2", name: "스타레일", default_icon_url: GAME_ASSET_URL },
      ],
      error: null,
    })

    from.mockImplementation((table: string) => {
      if (table === "games") return gamesBuilder
      if (table === "game_characters") return charactersBuilder
      if (table === "game_schedules") return schedulesBuilder
      return createQueryBuilder()
    })

    uploadGameAssetFromSource.mockResolvedValueOnce(charAssetUrl("game-2"))

    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
    const bulkBtn = await screen.findByRole("button", { name: "아이콘 Storage 일괄 이전 (1)" })
    fireEvent.click(bulkBtn)

    expect(await screen.findByText(/게임 0건·캐릭터 1건 이전됨/)).toBeTruthy()
    expect(charactersBuilder.range).toHaveBeenNthCalledWith(1, 0, 999)
    expect(charactersBuilder.range).toHaveBeenNthCalledWith(2, 1000, 1999)
    expect(uploadGameAssetFromSource).toHaveBeenCalledTimes(1)
    expect(uploadGameAssetFromSource).toHaveBeenCalledWith(
      { kind: "character", gameId: "game-2" },
      "data:image/webp;base64,beyond1000",
    )
    expect(screen.getByRole("button", { name: "아이콘 Storage 일괄 이전" })).toBeTruthy()
  })

  it("등록된 게임을 삭제 모달을 통해 안전하게 삭제할 수 있다", async () => {
    gamesBuilder.delete.mockReturnValue(gamesBuilder)
    gamesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)

    // 게임 목록 탭 클릭
    const gamesTab = await screen.findByRole("tab", { name: /등록된 게임 목록/ })
    fireEvent.click(gamesTab)

    // '붕괴: 스타레일' 삭제 버튼 클릭
    const deleteBtn = screen.getByRole("button", { name: "게임 삭제: 붕괴: 스타레일" })
    fireEvent.click(deleteBtn)

    expect(screen.getByRole("heading", { name: "게임 삭제 확인" })).toBeTruthy()
    expect(screen.getByText("게임을 삭제하면 연결된 데이터도 함께 삭제되며 복구할 수 없습니다.")).toBeTruthy()
    expect(screen.getByText(/'붕괴: 스타레일'/)).toBeTruthy()

    // 모달 내 최종 삭제 버튼 클릭
    const confirmDeleteBtn = screen.getAllByRole("button", { name: "삭제" })
    fireEvent.click(confirmDeleteBtn[confirmDeleteBtn.length - 1])

    await waitFor(() => {
      expect(gamesBuilder.delete).toHaveBeenCalled()
      expect(gamesBuilder.eq).toHaveBeenCalledWith("id", "game-2")
    })
  })

  it("새 게임 등록 모달을 통해 신규 게임을 등록할 수 있다", async () => {
    gamesBuilder.insert.mockResolvedValue({ error: null })

    render(<AdminPage />)

    // 게임 목록 탭 클릭
    const gamesTab = await screen.findByRole("tab", { name: /등록된 게임 목록/ })
    fireEvent.click(gamesTab)

    // 새 게임 등록 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "새 게임 등록" }))

    expect(screen.getByRole("heading", { name: "새 게임 등록" })).toBeTruthy()

    // 인풋 입력
    fireEvent.change(screen.getByPlaceholderText("예: 원신, 붕괴: 스타레일"), { target: { value: "명조: 워더링 웨이브" } })
    await registerImageInDialog({ url: "https://example.com/wuthering.webp" })

    // 게임 등록 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "게임 등록" }))

    await waitFor(() => {
      expect(gamesBuilder.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "명조: 워더링 웨이브",
          default_icon_url: GAME_ASSET_URL,
          status: "APPROVED",
        })
      )
    })
  })

  it("게임 아이콘 등록 모달은 이미지 붙여넣기를 변환하고 텍스트 붙여넣기는 가로채지 않는다", async () => {
    gamesBuilder.insert.mockResolvedValue({ error: null })

    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
    fireEvent.click(screen.getByRole("button", { name: "새 게임 등록" }))

    const dialog = await openImageDialog()
    const iconInput = within(dialog).getByPlaceholderText("https://... 또는 이미지 붙여넣기")
    expect(fireEvent.paste(iconInput, { clipboardData: { files: [], items: [] } })).toBe(true)

    const imageFile = new File(["image"], "clipboard.png", { type: "image/png" })
    expect(fireEvent.paste(iconInput, { clipboardData: { files: [imageFile], items: [] } })).toBe(false)
    await waitFor(() => expect(convertIconSourceToDataUrl).toHaveBeenCalledWith(imageFile))
    await within(dialog).findByAltText("미리보기")
    fireEvent.click(within(dialog.closest('[role="dialog"]') as HTMLElement).getByRole("button", { name: "등록" }))
    await waitFor(() => expect(screen.queryByTestId("image-source-dialog")).toBeNull())

    fireEvent.change(screen.getByPlaceholderText("예: 원신, 붕괴: 스타레일"), {
      target: { value: "클립보드 테스트 게임" },
    })
    fireEvent.click(screen.getByRole("button", { name: "게임 등록" }))

    await waitFor(() => {
      expect(gamesBuilder.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "클립보드 테스트 게임",
          default_icon_url: GAME_ASSET_URL,
        }),
      )
    })
  })

  it("[지난 일정] 버튼을 클릭하면 지난 일정 모달이 열리고 lt(end_date, today) 조건으로 이전 일정을 조회한다", async () => {
    const mockPastSchedules = [
      {
        id: "past-schedule-1",
        game_id: "game-1",
        schedule_type: "VERSION" as const,
        title: "4.8 여름 이벤트",
        start_date: "2026-07-17",
        end_date: "2026-08-27",
        memo: "시뮬랑카 바다",
        games: { id: "game-1", name: "원신" },
      },
      {
        id: "past-schedule-2",
        game_id: "game-2",
        schedule_type: "PICKUP" as const,
        title: "은랑 픽업",
        start_date: "2026-06-01",
        end_date: "2026-06-21",
        memo: null,
        games: { id: "game-2", name: "붕괴: 스타레일" },
      },
    ]

    schedulesBuilder.order.mockResolvedValue({ data: mockPastSchedules, error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 지난 일정 버튼 클릭
    const pastBtn = screen.getByRole("button", { name: "지난 일정 모아보기" })
    fireEvent.click(pastBtn)

    expect(await screen.findByText("지난 일정 모아보기")).toBeTruthy()
    expect(schedulesBuilder.lt).toHaveBeenCalledWith("end_date", "2026-09-01")
    expect(screen.getByText("4.8 여름 이벤트")).toBeTruthy()
    expect(screen.getByText("은랑 픽업")).toBeTruthy()
    expect(screen.getByText(/시뮬랑카 바다/)).toBeTruthy()

    // 지난 일정 모달 내 게임 필터링
    const pastFilterSelect = screen.getByLabelText("지난 일정 게임 필터 선택")
    fireEvent.change(pastFilterSelect, { target: { value: "game-1" } })

    expect(screen.getByText("4.8 여름 이벤트")).toBeTruthy()
    expect(screen.queryByText("은랑 픽업")).toBeNull()

    // 지난 일정 모달 내 검색
    fireEvent.change(pastFilterSelect, { target: { value: "" } })
    const pastSearchInput = screen.getByLabelText("지난 일정 검색")
    fireEvent.change(pastSearchInput, { target: { value: "은랑" } })

    expect(screen.getByText("은랑 픽업")).toBeTruthy()
    expect(screen.queryByText("4.8 여름 이벤트")).toBeNull()
  })

  it("지난 일정 모달에서 [수정]을 클릭하면 수정 모달이 열리고 저장 시 갱신된다", async () => {
    const mockPastSchedules = [
      {
        id: "past-schedule-1",
        game_id: "game-1",
        schedule_type: "VERSION" as const,
        title: "4.8 여름 이벤트",
        start_date: "2026-07-17",
        end_date: "2026-08-27",
        memo: "시뮬랑카 바다",
        games: { id: "game-1", name: "원신" },
      },
    ]

    schedulesBuilder.order.mockResolvedValue({ data: mockPastSchedules, error: null })
    schedulesBuilder.update.mockReturnValue(schedulesBuilder)
    schedulesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 지난 일정 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "지난 일정 모아보기" }))
    expect(await screen.findByText("4.8 여름 이벤트")).toBeTruthy()

    // 지난 일정 행의 수정 버튼 클릭
    const editBtn = screen.getByRole("button", { name: "지난 일정 수정: 4.8 여름 이벤트" })
    fireEvent.click(editBtn)

    // 수정 모달 열림 확인
    expect(screen.getByRole("heading", { name: "일정 수정" })).toBeTruthy()

    const titleInput = screen.getByPlaceholderText("일정 제목을 입력하세요") as HTMLInputElement
    expect(titleInput.value).toBe("4.8 여름 이벤트")
    fireEvent.change(titleInput, { target: { value: "4.8 여름 바캉스 대작전" } })

    // 수정 저장 클릭
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    await waitFor(() => {
      expect(schedulesBuilder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "4.8 여름 바캉스 대작전",
        })
      )
      expect(schedulesBuilder.eq).toHaveBeenCalledWith("id", "past-schedule-1")
    })
  })

  it("지난 일정 모달에서 [삭제]를 클릭하면 삭제 확인 모달이 열리고 삭제된다", async () => {
    const mockPastSchedules = [
      {
        id: "past-schedule-1",
        game_id: "game-1",
        schedule_type: "VERSION" as const,
        title: "4.8 여름 이벤트",
        start_date: "2026-07-17",
        end_date: "2026-08-27",
        memo: null,
        games: { id: "game-1", name: "원신" },
      },
    ]

    schedulesBuilder.order.mockResolvedValue({ data: mockPastSchedules, error: null })
    schedulesBuilder.delete.mockReturnValue(schedulesBuilder)
    schedulesBuilder.eq.mockResolvedValue({ error: null })

    render(<AdminPage />)
    expect(await screen.findByText("등록된 일정")).toBeTruthy()

    // 지난 일정 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "지난 일정 모아보기" }))
    expect(await screen.findByText("4.8 여름 이벤트")).toBeTruthy()

    // 지난 일정 행의 삭제 버튼 클릭
    const deleteBtn = screen.getByRole("button", { name: "지난 일정 삭제: 4.8 여름 이벤트" })
    fireEvent.click(deleteBtn)

    // 삭제 확인 모달
    expect(screen.getByRole("heading", { name: "일정 삭제 확인" })).toBeTruthy()
    expect(screen.getByText(/'4.8 여름 이벤트'/)).toBeTruthy()

    // 삭제 버튼 클릭
    fireEvent.click(screen.getByRole("button", { name: "삭제" }))

    await waitFor(() => {
      expect(schedulesBuilder.delete).toHaveBeenCalled()
      expect(schedulesBuilder.eq).toHaveBeenCalledWith("id", "past-schedule-1")
    })
  })
})

describe("AdminPage - 게임 분류 설정 및 캐릭터 관리 (Phase 13.2)", () => {
  const schemaGame = {
    id: "game-1",
    name: "원신",
    default_icon_url: "data:image/webp;base64,own",
    max_preset_slots: 4,
    max_breakthrough: 5,
    classification_schema: {
      rarities: ["5★", "4★"],
      axes: [{ key: "element", label: "속성", options: ["불", "물"] }],
    },
  }
  const mockCharacters = [
    { id: "char-1", game_id: "game-1", name: "알리스", rarity: "5★", attributes: { element: "불" }, default_icon_url: "data:image/webp;base64,a" },
    { id: "char-2", game_id: "game-1", name: "보리스", rarity: "4★", attributes: { element: "물" }, default_icon_url: "data:image/webp;base64,b" },
    { id: "char-3", game_id: "game-1", name: "카린", rarity: "4★", attributes: { element: "불" }, default_icon_url: "data:image/webp;base64,c" },
  ]

  let gamesBuilder: ReturnType<typeof createQueryBuilder>
  let charactersBuilder: ReturnType<typeof createQueryBuilder>

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetKstToday.mockReturnValue("2026-09-01")
    convertIconSourceToDataUrl.mockResolvedValue("data:image/webp;base64,converted")
    uploadGameAssetFromSource.mockImplementation(
      async (target: { kind: "game" } | { kind: "character"; gameId: string }) =>
        target.kind === "game" ? GAME_ASSET_URL : charAssetUrl(target.gameId),
    )
    useAuth.mockReturnValue({
      user: { id: "admin-1", app_metadata: { role: "admin" } },
      role: "admin",
      isLoading: false,
    })
    gamesBuilder = createQueryBuilder()
    gamesBuilder.order.mockResolvedValue({ data: [schemaGame], error: null })
    gamesBuilder.eq.mockResolvedValue({ error: null })
    charactersBuilder = createQueryBuilder()
    charactersBuilder.order.mockResolvedValue({ data: mockCharacters, error: null })
    const schedulesBuilder = createQueryBuilder()
    schedulesBuilder.order.mockResolvedValue({ data: [], error: null })
    from.mockImplementation((table: string) => {
      if (table === "games") return gamesBuilder
      if (table === "game_characters") return charactersBuilder
      if (table === "game_schedules") return schedulesBuilder
      return createQueryBuilder()
    })
  })

  async function openGameEditModal() {
    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
    fireEvent.click(await screen.findByRole("button", { name: "게임 수정: 원신" }))
    expect(screen.getByRole("heading", { name: "게임 정보 수정" })).toBeTruthy()
  }

  async function openTemplateEditModal() {
    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
    fireEvent.change(await screen.findByLabelText("캐릭터 게임 필터"), { target: { value: "game-1" } })
    fireEvent.click(await screen.findByRole("button", { name: "템플릿 설정 수정" }))
    expect(screen.getByRole("heading", { name: "원신 캐릭터 템플릿 수정" })).toBeTruthy()
  }

  async function openCharacterTab() {
    render(<AdminPage />)
    fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
    expect(await screen.findByText("알리스")).toBeTruthy()
  }

  it("템플릿 수정 모달이 슬롯·희귀도·분류 축을 불러오고 변경값을 classification_schema로 저장한다", async () => {
    await openTemplateEditModal()

    expect((screen.getByLabelText("최대 프리셋 슬롯") as HTMLInputElement).value).toBe("4")
    expect((screen.getByLabelText("등급 목록 (최고 등급부터) *") as HTMLInputElement).value).toBe("5★, 4★")
    // The internal axis key is no longer editable (R57): it stays hidden and is preserved on save.
    expect(screen.queryByLabelText("분류 축 1 키")).toBeNull()
    expect((screen.getByLabelText("분류 축 1 옵션") as HTMLInputElement).value).toBe("불, 물")

    fireEvent.change(screen.getByLabelText("최대 프리셋 슬롯"), { target: { value: "6" } })
    fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "5★, 4★, 3★" } })
    fireEvent.change(screen.getByLabelText("분류 축 1 옵션"), { target: { value: "불, 물, 바람" } })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    await waitFor(() => {
      expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
        max_preset_slots: 6,
        classification_schema: {
          rarities: ["5★", "4★", "3★"],
          axes: [{ key: "element", label: "속성", options: ["불", "물", "바람"] }],
        },
      }))
    })
  })

  it("템플릿 수정 모달이 최대 돌파 단계를 불러오고 저장하며 범위를 벗어나면 저장하지 않는다", async () => {
    await openTemplateEditModal()

    expect((screen.getByLabelText("최대 돌파 단계") as HTMLInputElement).value).toBe("5")

    fireEvent.change(screen.getByLabelText("최대 돌파 단계"), { target: { value: "13" } })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
    expect(gamesBuilder.update).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText("최대 돌파 단계"), { target: { value: "0" } })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
    await waitFor(() => {
      expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ max_breakthrough: 0 }))
    })
  })

  it("희귀도가 10개를 초과하면 저장하지 않는다", async () => {
    await openTemplateEditModal()

    fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), {
      target: { value: "1★, 2★, 3★, 4★, 5★, 6★, 7★, 8★, 9★, 10★, 11★" },
    })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    expect(await screen.findByText("희귀도는 비어 있지 않은 문자열을 최대 10개까지 입력할 수 있습니다.")).toBeTruthy()
    expect(gamesBuilder.update).not.toHaveBeenCalled()
  })

  it("분류 축 이름을 입력해도 입력란이 다시 마운트되지 않는다 (안정적인 행 key)", async () => {
    await openTemplateEditModal()

    const nameInput = screen.getByLabelText("분류 축 1 이름") as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: "원소" } })
    fireEvent.change(nameInput, { target: { value: "원소 속성" } })

    const afterInput = screen.getByLabelText("분류 축 1 이름") as HTMLInputElement
    expect(afterInput).toBe(nameInput)
    expect(nameInput.isConnected).toBe(true)
    expect(afterInput.value).toBe("원소 속성")
  })

  it("기존 캐릭터가 쓰는 희귀도·분류 옵션을 제거하면 사용 인원 경고를 보이고 재확인 후 저장한다 (§7.3.4)", async () => {
    await openTemplateEditModal()

    fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "5★" } })
    fireEvent.change(screen.getByLabelText("분류 축 1 옵션"), { target: { value: "불" } })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    const warning = await screen.findByText(/제거되는 분류 값을 사용 중인 캐릭터가 있음/)
    expect(warning.textContent).toContain("희귀도 '4★' 2명")
    expect(warning.textContent).toContain("속성 '물' 1명")
    expect(gamesBuilder.update).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
    await waitFor(() => {
      expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
        classification_schema: {
          rarities: ["5★"],
          axes: [{ key: "element", label: "속성", options: ["불"] }],
        },
      }))
    })
  })

  it("사용 중이지 않은 옵션만 변경하면 경고 없이 바로 저장한다", async () => {
    await openTemplateEditModal()

    fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "5★, 4★, 3★" } })
    fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

    await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalled())
    expect(screen.queryByText(/제거되는 분류 값을 사용 중인 캐릭터가 있음/)).toBeNull()
  })

  it("캐릭터 관리 탭에서 희귀도 필터와 이름 검색으로 목록을 좁힌다", async () => {
    await openCharacterTab()
    expect(screen.getByText("보리스")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("캐릭터 희귀도 필터"), { target: { value: "4★" } })
    expect(screen.queryByText("알리스")).toBeNull()
    expect(screen.getByText("보리스")).toBeTruthy()
    expect(screen.getByText("카린")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("캐릭터 이름 검색"), { target: { value: "카" } })
    expect(screen.queryByText("보리스")).toBeNull()
    expect(screen.getByText("카린")).toBeTruthy()
  })

  it("캐릭터 삭제는 영향 안내가 포함된 확인 다이얼로그를 거친 뒤에만 실행된다", async () => {
    charactersBuilder.delete.mockReturnValue(charactersBuilder)
    charactersBuilder.eq.mockResolvedValue({ error: null })
    await openCharacterTab()

    const characterRow = screen.getByText("알리스").closest("tr") as HTMLElement
    fireEvent.click(within(characterRow).getByRole("button", { name: "알리스 삭제" }))

    expect(screen.getByRole("heading", { name: "캐릭터 삭제 확인" })).toBeTruthy()
    expect(screen.getByText(/보유 정보와 프리셋 슬롯에서도 제거되며 복구할 수 없습니다/)).toBeTruthy()
    expect(charactersBuilder.delete).not.toHaveBeenCalled()

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "삭제" }))

    await waitFor(() => {
      expect(charactersBuilder.delete).toHaveBeenCalled()
      expect(charactersBuilder.eq).toHaveBeenCalledWith("id", "char-1")
    })
  })

  it("캐릭터 삭제 성공 후 일괄 이전 대상 건수를 다시 조회해 배지를 갱신한다 (R109-REV-003)", async () => {
    charactersBuilder.delete.mockReturnValue(charactersBuilder)
    charactersBuilder.eq.mockResolvedValue({ error: null })
    await openCharacterTab()

    const countCalls = () =>
      charactersBuilder.select.mock.calls.filter(
        (args: unknown[]) => (args[1] as { head?: boolean } | undefined)?.head === true,
      ).length
    const before = countCalls()

    const characterRow = screen.getByText("알리스").closest("tr") as HTMLElement
    fireEvent.click(within(characterRow).getByRole("button", { name: "알리스 삭제" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "삭제" }))

    await waitFor(() => expect(countCalls()).toBeGreaterThan(before))
  })

  it("캐릭터 삭제 확인에서 취소하면 삭제하지 않는다", async () => {
    charactersBuilder.delete.mockReturnValue(charactersBuilder)
    await openCharacterTab()

    const characterRow = screen.getByText("알리스").closest("tr") as HTMLElement
    fireEvent.click(within(characterRow).getByRole("button", { name: "알리스 삭제" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "취소" }))

    await waitFor(() => expect(screen.queryByRole("heading", { name: "캐릭터 삭제 확인" })).toBeNull())
    expect(charactersBuilder.delete).not.toHaveBeenCalled()
  })

  it("아이콘 없이도 캐릭터를 저장하고 아이콘 필드는 선택 사항으로 표시한다 (R88)", async () => {
    charactersBuilder.insert.mockResolvedValue({ error: null })
    await openCharacterTab()

    fireEvent.click(screen.getByRole("button", { name: "캐릭터 추가" }))
    fireEvent.change(screen.getByLabelText("캐릭터 이름 *"), { target: { value: "신규" } })
    fireEvent.change(screen.getByLabelText("등급"), { target: { value: "5★" } })
    fireEvent.change(screen.getByLabelText("속성"), { target: { value: "물" } })
    expect(screen.getByText("캐릭터 아이콘 (선택)")).toBeTruthy()
    expect(screen.queryByText("캐릭터 아이콘 *")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => {
      expect(charactersBuilder.insert).toHaveBeenCalledWith({
        game_id: "game-1",
        name: "신규",
        rarity: "5★",
        attributes: { element: "물" },
        default_icon_url: null,
      })
    })
    expect(screen.queryByText("캐릭터 기본 아이콘 파일을 업로드하거나 URL을 입력해 주세요.")).toBeNull()
    expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
  })

  it("R88 마이그레이션 적용 전 DB가 아이콘 없는 캐릭터를 거부하면 업데이트 안내를 보여준다", async () => {
    charactersBuilder.insert.mockResolvedValue({
      error: { code: "23514", message: 'new row for relation "game_characters" violates check constraint "chk_game_characters_icon_or_pickup_only"' },
    })
    await openCharacterTab()

    fireEvent.click(screen.getByRole("button", { name: "캐릭터 추가" }))
    fireEvent.change(screen.getByLabelText("캐릭터 이름 *"), { target: { value: "신규" } })
    fireEvent.change(screen.getByLabelText("등급"), { target: { value: "5★" } })
    fireEvent.change(screen.getByLabelText("속성"), { target: { value: "물" } })
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    expect((await screen.findByRole("alert")).textContent).toContain("업데이트 적용 전에는 아이콘이 필요합니다.")
  })

  it("아이콘 URL이 있으면 캐릭터를 WebP Data URL·희귀도·분류와 함께 등록한다", async () => {
    charactersBuilder.insert.mockResolvedValue({ error: null })
    await openCharacterTab()

    fireEvent.click(screen.getByRole("button", { name: "캐릭터 추가" }))
    fireEvent.change(screen.getByLabelText("캐릭터 이름 *"), { target: { value: "신규" } })
    fireEvent.change(screen.getByLabelText("등급"), { target: { value: "5★" } })
    fireEvent.change(screen.getByLabelText("속성"), { target: { value: "물" } })
    await registerImageInDialog({ url: "https://example.com/new.png" })
    fireEvent.click(screen.getByRole("button", { name: "저장" }))

    await waitFor(() => {
      expect(charactersBuilder.insert).toHaveBeenCalledWith({
        game_id: "game-1",
        name: "신규",
        rarity: "5★",
        attributes: { element: "물" },
        default_icon_url: charAssetUrl("game-1"),
      })
    })
    expect(fetchImageFile).toHaveBeenCalledWith("https://example.com/new.png", 256)
    expect(convertIconSourceToDataUrl).toHaveBeenCalledWith(expect.any(File))
    expect(uploadGameAssetFromSource).toHaveBeenCalledWith(
      { kind: "character", gameId: "game-1" },
      "data:image/webp;base64,converted",
      { useAiUpscale: true },
    )
  })

  describe("R52 동적 캐릭터 템플릿", () => {
    const labeledGame = {
      ...schemaGame,
      classification_schema: {
        character_label: "공명자",
        rarities: ["5성", "4성"],
        axes: [
          { key: "element", label: "속성", options: ["기류", "전도"] },
          { key: "weapon", label: "무기", options: ["직검", "권총"] },
        ],
      },
    }
    const labeledCharacters = [
      { id: "c-low", game_id: "game-1", name: "가 낮은 등급", rarity: "4성", attributes: { element: "기류", weapon: "직검" }, default_icon_url: "data:image/webp;base64,a" },
      { id: "c-high", game_id: "game-1", name: "나 높은 등급", rarity: "5성", attributes: { element: "전도", weapon: "권총" }, default_icon_url: "data:image/webp;base64,b" },
    ]
    const emptyGame = { id: "game-2", name: "신규게임", default_icon_url: "data:image/webp;base64,own", max_preset_slots: 4, max_breakthrough: 6, classification_schema: { rarities: [], axes: [] } }

    async function openCharacterTabWith(games: unknown[], characters: unknown[]) {
      gamesBuilder.order.mockResolvedValue({ data: games, error: null })
      charactersBuilder.order.mockResolvedValue({ data: characters, error: null })
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
      await screen.findByLabelText("캐릭터 게임 필터")
    }
    const selectGame = (id: string) => fireEvent.change(screen.getByLabelText("캐릭터 게임 필터"), { target: { value: id } })

    it("게임을 선택하면 character_label 이름·등급·분류 컬럼의 동적 테이블을 등급 순서대로 보여준다", async () => {
      await openCharacterTabWith([labeledGame], labeledCharacters)
      selectGame("game-1")

      const table = await screen.findByTestId("character-table")
      const headers = Array.from(table.querySelectorAll("th")).map((th) => th.textContent)
      expect(headers).toEqual(["아이콘", "공명자 이름", "등급", "속성", "무기", "관리"])
      const names = Array.from(table.querySelectorAll("tbody tr td:nth-child(2)")).map((td) => td.textContent)
      // R83: default order is the first classification axis (속성 option order), then name - not rarity.
      expect(names).toEqual(["가 낮은 등급", "나 높은 등급"])
      expect(screen.getByRole("button", { name: "공명자 추가" })).toBeTruthy()
      expect(screen.getByRole("button", { name: "템플릿 설정 수정" })).toBeTruthy()
    })

    it("설정되지 않은 분류 기준 컬럼은 숨기고 character_label이 없으면 캐릭터를 쓴다", async () => {
      await openCharacterTabWith([schemaGame], mockCharacters)
      selectGame("game-1")

      const table = await screen.findByTestId("character-table")
      expect(Array.from(table.querySelectorAll("th")).map((th) => th.textContent)).toEqual(["아이콘", "캐릭터 이름", "등급", "속성", "관리"])
    })

    it("템플릿 설정 수정과 템플릿 삭제 버튼은 카탈로그 카드 헤더 내부에 배치된다", async () => {
      await openCharacterTabWith([labeledGame], labeledCharacters)
      selectGame("game-1")

      const catalogTitle = await screen.findByText("공명자 카탈로그")
      const cardHeader = catalogTitle.closest("div")
      expect(cardHeader).toBeTruthy()
      expect(within(cardHeader!).getByRole("button", { name: "템플릿 설정 수정" })).toBeTruthy()
      expect(within(cardHeader!).getByRole("button", { name: "템플릿 삭제" })).toBeTruthy()
    })

    it("캐릭터 목록을 20개 단위로 페이지네이션하고 이전/다음 페이지 이동 및 범위 안내를 제공한다", async () => {
      const manyCharacters = Array.from({ length: 25 }, (_, idx) => ({
        id: `char-${idx + 1}`,
        game_id: "game-1",
        name: `캐릭터_${String(idx + 1).padStart(2, "0")}`,
        rarity: "5성",
        attributes: { element: "기류", weapon: "직검" },
        default_icon_url: "data:image/webp;base64,icon",
        is_pickup_only: false,
      }))

      await openCharacterTabWith([labeledGame], manyCharacters)
      selectGame("game-1")

      const table = await screen.findByTestId("character-table")
      let rows = table.querySelectorAll("tbody tr")
      expect(rows).toHaveLength(20)
      expect(screen.getByText("캐릭터_01")).toBeTruthy()
      expect(screen.getByText("캐릭터_20")).toBeTruthy()
      expect(screen.queryByText("캐릭터_21")).toBeNull()

      expect(screen.getByText(/전체 25개 공명자 중/)).toBeTruthy()
      expect(screen.getByText("1-20개")).toBeTruthy()
      expect(screen.getByText(/1 \/ 2 페이지/)).toBeTruthy()

      const nextButton = screen.getByRole("button", { name: "다음 페이지" })
      expect(nextButton).toBeTruthy()
      fireEvent.click(nextButton)

      rows = table.querySelectorAll("tbody tr")
      expect(rows).toHaveLength(5)
      expect(screen.queryByText("캐릭터_01")).toBeNull()
      expect(screen.getByText("캐릭터_21")).toBeTruthy()
      expect(screen.getByText("캐릭터_25")).toBeTruthy()
      expect(screen.getByText("21-25개")).toBeTruthy()
      expect(screen.getByText(/2 \/ 2 페이지/)).toBeTruthy()

      const prevButton = screen.getByRole("button", { name: "이전 페이지" })
      fireEvent.click(prevButton)
      rows = table.querySelectorAll("tbody tr")
      expect(rows).toHaveLength(20)
      expect(screen.getByText("캐릭터_01")).toBeTruthy()

      fireEvent.click(screen.getByRole("button", { name: "다음 페이지" }))
      expect(screen.getByText("21-25개")).toBeTruthy()
      fireEvent.change(screen.getByLabelText("캐릭터 이름 검색"), { target: { value: "캐릭터" } })
      expect(screen.getByText("1-20개")).toBeTruthy()
    })

    it("템플릿이 없고 캐릭터도 없는 게임은 안내 카드와 캐릭터 템플릿 생성 버튼만 보여준다", async () => {
      await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
      selectGame("game-2")

      expect(await screen.findByText("신규게임의 캐릭터 테이블이 아직 생성되지 않았습니다.")).toBeTruthy()
      expect(screen.getByRole("button", { name: "캐릭터 템플릿 생성" })).toBeTruthy()
      expect(screen.queryByTestId("character-table")).toBeNull()
      // 정식 캐릭터 추가·템플릿 수정은 숨기고 R66 픽업 전용 추가 버튼만 남는다.
      expect(screen.queryByRole("button", { name: "템플릿 설정 수정" })).toBeNull()
      expect(screen.getAllByRole("button", { name: "캐릭터 추가" })).toHaveLength(1)
    })

    describe("캐릭터 템플릿 삭제 (R92)", () => {
      const pickupOnly = { id: "po-1", game_id: "game-1", name: "픽업 전용", rarity: null, attributes: {}, default_icon_url: null, is_pickup_only: true }
      const regular = mockCharacters.map((character) => ({ ...character, is_pickup_only: false }))
      const openDialog = async (characters: unknown[], games: unknown[] = [schemaGame]) => {
        await openCharacterTabWith(games, characters)
        selectGame("game-1")
        fireEvent.click(await screen.findByRole("button", { name: "템플릿 삭제" }))
        return screen.getByRole("heading", { name: "캐릭터 템플릿 삭제 확인" }).closest("[role=dialog]") as HTMLElement
      }
      const confirm = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole("button", { name: "삭제" }))
      const mockRosterDelete = (result: { error: { code?: string; message: string } | null }) => {
        charactersBuilder.delete.mockReturnValue(charactersBuilder)
        // .delete().eq("game_id").eq("is_pickup_only") - the last eq resolves.
        charactersBuilder.eq.mockReturnValueOnce(charactersBuilder).mockResolvedValueOnce(result)
      }
      const defaultTemplate = { classification_schema: { rarities: [], axes: [] }, max_preset_slots: 4, max_breakthrough: 6 }

      it("템플릿이 있는 게임에만 템플릿 삭제 버튼을 보여준다", async () => {
        await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
        selectGame("game-1")
        expect(screen.getByRole("button", { name: "템플릿 삭제" })).toBeTruthy()
        selectGame("game-2")
        await screen.findByText("신규게임의 캐릭터 테이블이 아직 생성되지 않았습니다.")
        expect(screen.queryByRole("button", { name: "템플릿 삭제" })).toBeNull()
      })

      it("정식 캐릭터 수를 경고하고 확인 전에는 아무것도 쓰지 않는다", async () => {
        const dialog = await openDialog([...regular, pickupOnly])
        expect(within(dialog).getByTestId("template-delete-warning").textContent).toContain("정식 캐릭터 3명")
        expect(within(dialog).getByTestId("template-delete-warning").textContent).toContain("등록된 픽업 일정과 대기 중 일정 요청에서도 해당 캐릭터가 빠집니다")
        expect(within(dialog).getByTestId("template-delete-warning").textContent).toContain("픽업 전용 캐릭터는 유지")
        expect(charactersBuilder.delete).not.toHaveBeenCalled()
        expect(gamesBuilder.update).not.toHaveBeenCalled()

        fireEvent.click(within(dialog).getByRole("button", { name: "취소" }))
        await waitFor(() => expect(screen.queryByRole("heading", { name: "캐릭터 템플릿 삭제 확인" })).toBeNull())
        expect(charactersBuilder.delete).not.toHaveBeenCalled()
        expect(gamesBuilder.update).not.toHaveBeenCalled()
      })

      it("확인하면 정식 캐릭터만 먼저 삭제한 뒤 템플릿을 기본값으로 초기화한다", async () => {
        mockRosterDelete({ error: null })
        const dialog = await openDialog([...regular, pickupOnly])
        confirm(dialog)

        await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledWith(defaultTemplate))
        expect(charactersBuilder.eq).toHaveBeenNthCalledWith(1, "game_id", "game-1")
        expect(charactersBuilder.eq).toHaveBeenNthCalledWith(2, "is_pickup_only", false)
        expect(gamesBuilder.eq).toHaveBeenCalledWith("id", "game-1")
        expect(charactersBuilder.delete.mock.invocationCallOrder[0]).toBeLessThan(gamesBuilder.update.mock.invocationCallOrder[0])
        await waitFor(() => expect(screen.queryByRole("heading", { name: "캐릭터 템플릿 삭제 확인" })).toBeNull())
        expect(await screen.findByText("'원신' 캐릭터 템플릿을 삭제했습니다.")).toBeTruthy()
      })

      it("정식 캐릭터가 화면상 0명이어도 안전하게 정식 캐릭터 삭제를 시도한 뒤 템플릿을 초기화한다", async () => {
        mockRosterDelete({ error: null })
        const dialog = await openDialog([pickupOnly])
        expect(within(dialog).getByTestId("template-delete-note")).toBeTruthy()
        confirm(dialog)

        await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledWith(defaultTemplate))
        expect(charactersBuilder.delete).toHaveBeenCalled()
        expect(charactersBuilder.eq).toHaveBeenNthCalledWith(1, "game_id", "game-1")
        expect(charactersBuilder.eq).toHaveBeenNthCalledWith(2, "is_pickup_only", false)
      })

      it("정식 캐릭터 삭제가 실패하면 오류를 보여주고 템플릿은 건드리지 않으며 다시 시도할 수 있다", async () => {
        mockRosterDelete({ error: { message: "denied" } })
        const dialog = await openDialog(regular)
        confirm(dialog)

        expect((await within(dialog).findByTestId("template-delete-error")).textContent).toContain("정식 캐릭터 삭제에 실패했습니다: denied")
        expect(gamesBuilder.update).not.toHaveBeenCalled()

        mockRosterDelete({ error: null })
        confirm(dialog)
        await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledWith(defaultTemplate))
      })

      it("템플릿 초기화가 실패하면 안내 오류를 보여주고 다이얼로그를 유지한다", async () => {
        mockRosterDelete({ error: null })
        gamesBuilder.eq.mockResolvedValue({ error: { message: "boom" } })
        const dialog = await openDialog(regular)
        confirm(dialog)

        expect((await within(dialog).findByTestId("template-delete-error")).textContent).toContain("템플릿 초기화에 실패했습니다")
        expect(screen.getByRole("heading", { name: "캐릭터 템플릿 삭제 확인" })).toBeTruthy()
      })

      it("is_pickup_only 컬럼이 없는 DB에서는 필터 없이 게임의 캐릭터를 삭제한다", async () => {
        charactersBuilder.delete.mockReturnValue(charactersBuilder)
        charactersBuilder.eq
          .mockReturnValueOnce(charactersBuilder)
          .mockResolvedValueOnce({ error: { code: "42703", message: "column does not exist" } })
          .mockResolvedValueOnce({ error: null })
        const dialog = await openDialog(regular)
        confirm(dialog)

        await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledWith(defaultTemplate))
        expect(charactersBuilder.delete).toHaveBeenCalledTimes(2)
      })

      it("오프라인에서는 쓰기 없이 오프라인 안내를 보여준다", async () => {
        const dialog = await openDialog(regular)
        Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
        try {
          confirm(dialog)
          expect((await within(dialog).findByTestId("template-delete-error")).textContent).toContain("오프라인")
          expect(charactersBuilder.delete).not.toHaveBeenCalled()
          expect(gamesBuilder.update).not.toHaveBeenCalled()
        } finally {
          Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
        }
      })
    })

    describe("캐릭터 탭 게임 필터 (R65)", () => {
      const secondGame = {
        id: "game-3",
        name: "다른게임",
        default_icon_url: "data:image/webp;base64,own",
        max_preset_slots: 4,
        max_breakthrough: 6,
        classification_schema: { rarities: ["S급", "A급"], axes: [] },
      }
      const secondGameCharacter = { id: "s-1", game_id: "game-3", name: "에스급 캐릭", rarity: "S급", attributes: {}, default_icon_url: "data:image/webp;base64,s" }
      const gameSelect = () => screen.getByLabelText("캐릭터 게임 필터") as HTMLSelectElement
      // R130-A: CustomSelect has no native <option> DOM; open the trigger, read the listbox, close it again.
      const optionTexts = async (label: string) => {
        const trigger = screen.getByLabelText(label) as HTMLButtonElement
        fireEvent.click(trigger)
        const texts = within(await screen.findByRole("listbox")).getAllByRole("option").map((option) => option.textContent)
        fireEvent.click(trigger)
        return texts
      }

      it("모든 게임 옵션 없이 첫 번째 게임을 기본 선택하고 그 게임의 캐릭터만 보여준다", async () => {
        await openCharacterTabWith([schemaGame, secondGame], [...mockCharacters, secondGameCharacter])

        expect(await optionTexts("캐릭터 게임 필터")).toEqual(["원신", "다른게임"])
        expect(gameSelect().value).toBe("game-1")
        expect(await screen.findByTestId("character-table")).toBeTruthy()
        expect(screen.getByText("알리스")).toBeTruthy()
        expect(screen.queryByText("에스급 캐릭")).toBeNull()
      })

      it("희귀도 필터는 선택한 게임의 등급만 나열하고 게임을 바꾸면 초기화한다", async () => {
        await openCharacterTabWith([schemaGame, secondGame], [...mockCharacters, secondGameCharacter])
        expect(await optionTexts("캐릭터 희귀도 필터")).toEqual(["모든 희귀도", "5★", "4★"])

        fireEvent.change(screen.getByLabelText("캐릭터 희귀도 필터"), { target: { value: "4★" } })
        expect(screen.queryByText("알리스")).toBeNull()

        selectGame("game-3")
        expect(await optionTexts("캐릭터 희귀도 필터")).toEqual(["모든 희귀도", "S급", "A급"])
        expect((screen.getByLabelText("캐릭터 희귀도 필터") as HTMLSelectElement).value).toBe("")
        expect(await screen.findByText("에스급 캐릭")).toBeTruthy()
      })

      it("등록된 게임이 없으면 안내 문구만 보여주고 추가 버튼을 숨긴다", async () => {
        await openCharacterTabWith([], [])

        expect(await screen.findByText("등록된 게임이 없습니다. 게임을 먼저 등록해 주세요.")).toBeTruthy()
        expect(screen.queryByRole("button", { name: /추가$/ })).toBeNull()
        expect(screen.queryByTestId("character-table")).toBeNull()
      })
    })

    describe("템플릿 없는 게임의 픽업 전용 캐릭터 추가 (R66)", () => {
      function mockPickupOnlyInsert(result: { data: unknown; error: unknown }) {
        const single = vi.fn().mockResolvedValue(result)
        const select = vi.fn().mockReturnValue({ single })
        charactersBuilder.insert.mockReturnValue({ select })
        return { select, single }
      }
      const openDialog = async () => {
        selectGame("game-2")
        fireEvent.click(await screen.findByRole("button", { name: "캐릭터 추가" }))
        return await screen.findByRole("dialog")
      }

      it("템플릿이 있는 게임에는 [+ 캐릭터 추가]를 보이지 않고 게임별 명칭 정식 캐릭터 추가만 제공한다", async () => {
        await openCharacterTabWith([labeledGame], labeledCharacters)

        expect(screen.getByRole("button", { name: "공명자 추가" })).toBeTruthy()
        expect(screen.queryByRole("button", { name: "캐릭터 추가" })).toBeNull()
      })

      it("이름만으로 is_pickup_only=true 캐릭터를 등록하고 목록에 즉시 보여준다", async () => {
        await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
        const chain = mockPickupOnlyInsert({
          data: { id: "po-9", game_id: "game-2", name: "신규 픽업", rarity: null, default_icon_url: null, is_pickup_only: true },
          error: null,
        })
        const dialog = await openDialog()
        expect(within(dialog).getByRole("heading", { name: "신규게임 픽업 전용 캐릭터 추가" })).toBeTruthy()

        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "신규 픽업" } })
        fireEvent.click(within(dialog).getByRole("button", { name: "등록" }))

        await waitFor(() => expect(charactersBuilder.insert).toHaveBeenCalledWith({ game_id: "game-2", name: "신규 픽업", default_icon_url: null, is_pickup_only: true }))
        expect(chain.select).toHaveBeenCalled()
        expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
        const list = await screen.findByTestId("pickup-only-list")
        expect(within(list).getByText("신규 픽업")).toBeTruthy()
        expect(screen.getByText("'신규 픽업' 픽업 전용 캐릭터를 등록했습니다.")).toBeTruthy()
        expect(screen.queryByRole("dialog")).toBeNull()
      })

      it("이미지 URL은 256×256 WebP Storage 공개 URL로 업로드해 저장한다", async () => {
        await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
        mockPickupOnlyInsert({
          data: { id: "po-10", game_id: "game-2", name: "이미지 캐릭", rarity: null, default_icon_url: charAssetUrl("game-2"), is_pickup_only: true },
          error: null,
        })
        const dialog = await openDialog()

        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "이미지 캐릭" } })
        await registerImageInDialog({ url: "https://example.com/p.png" })
        fireEvent.click(within(dialog).getByRole("button", { name: "등록" }))

        await waitFor(() => expect(charactersBuilder.insert).toHaveBeenCalledWith({ game_id: "game-2", name: "이미지 캐릭", default_icon_url: charAssetUrl("game-2"), is_pickup_only: true }))
        expect(fetchImageFile).toHaveBeenCalledWith("https://example.com/p.png", 256)
        expect(convertIconSourceToDataUrl).toHaveBeenCalledWith(expect.any(File))
        expect(uploadGameAssetFromSource).toHaveBeenCalledWith(
          { kind: "character", gameId: "game-2" },
          "data:image/webp;base64,converted",
          { useAiUpscale: true },
        )
      })

      it("이름 필수·같은 게임 내 중복 이름·오프라인·중복 키 오류를 막고 저장하지 않는다", async () => {
        await openCharacterTabWith([schemaGame, emptyGame], [...mockCharacters, { id: "po-1", game_id: "game-2", name: "기존 픽업", rarity: null, attributes: {}, default_icon_url: null, is_pickup_only: true }])
        mockPickupOnlyInsert({ data: null, error: { code: "23505", message: "dup" } })
        const dialog = await openDialog()
        const submit = () => fireEvent.click(within(dialog).getByRole("button", { name: "등록" }))

        submit()
        expect(await within(dialog).findByText("캐릭터 이름을 1~100자로 입력해 주세요.")).toBeTruthy()

        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "기존 픽업" } })
        submit()
        expect(await within(dialog).findByText("같은 이름의 캐릭터가 이미 있습니다.")).toBeTruthy()
        expect(within(dialog).queryByText(/목록에서 선택해 주세요/)).toBeNull()

        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "오프라인 캐릭" } })
        Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
        try {
          submit()
          expect(await within(dialog).findByText(/오프라인 상태에서는 저장할 수 없습니다/)).toBeTruthy()
        } finally {
          Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
        }
        expect(charactersBuilder.insert).not.toHaveBeenCalled()

        submit()
        expect(await within(dialog).findByText("같은 이름의 캐릭터가 이미 있습니다.")).toBeTruthy()
        expect(screen.getByRole("dialog")).toBeTruthy()
      })

      it("다른 게임의 같은 이름은 허용하고, 취소하면 입력값을 비운다", async () => {
        await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
        let dialog = await openDialog()
        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "알리스" } })
        fireEvent.click(within(dialog).getByRole("button", { name: "취소" }))
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
        expect(charactersBuilder.insert).not.toHaveBeenCalled()

        // 다시 열면 이전 입력이 남아 있지 않고, game-1에 있는 '알리스'는 game-2에서 중복이 아니다.
        dialog = await openDialog()
        expect((within(dialog).getByLabelText("캐릭터 이름 *") as HTMLInputElement).value).toBe("")
        mockPickupOnlyInsert({ data: { id: "po-11", game_id: "game-2", name: "알리스", rarity: null, default_icon_url: null, is_pickup_only: true }, error: null })
        fireEvent.change(within(dialog).getByLabelText("캐릭터 이름 *"), { target: { value: "알리스" } })
        fireEvent.click(within(dialog).getByRole("button", { name: "등록" }))
        await waitFor(() => expect(charactersBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({ game_id: "game-2", name: "알리스" })))
      })
    })

    it("등급 없이 캐릭터만 있는 기존 게임은 템플릿 활성으로 보고 설정 유도 배너를 보여준다 (NR-09)", async () => {
      const legacyGame = { ...schemaGame, classification_schema: { rarities: [], axes: [] } }
      await openCharacterTabWith([legacyGame], [{ ...mockCharacters[0], rarity: null, attributes: {} }])
      selectGame("game-1")

      expect(await screen.findByTestId("character-table")).toBeTruthy()
      expect(screen.getByRole("status").textContent).toContain("등급이 설정되지 않은 게임입니다")
      expect(screen.getByRole("button", { name: "캐릭터 추가" })).toBeTruthy()
    })

    it("템플릿 생성 후 저장하면 character_label을 포함한 스키마를 저장하고 첫 캐릭터 폼을 자동으로 연다", async () => {
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
      selectGame("game-2")
      fireEvent.click(await screen.findByRole("button", { name: "캐릭터 템플릿 생성" }))

      expect(screen.getByRole("heading", { name: "신규게임 캐릭터 템플릿 생성" })).toBeTruthy()
      fireEvent.change(screen.getByLabelText("캐릭터 시스템 명칭"), { target: { value: "오퍼레이터" } })
      fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "S급, A급" } })
      fireEvent.click(screen.getByRole("button", { name: "축 추가" }))
      fireEvent.change(screen.getByLabelText("분류 축 1 이름"), { target: { value: "직군" } })
      fireEvent.change(screen.getByLabelText("분류 축 1 옵션"), { target: { value: "선봉, 중무장" } })
      // The refetch after saving returns the persisted template.
      gamesBuilder.order.mockResolvedValue({
        data: [schemaGame, { ...emptyGame, classification_schema: { character_label: "오퍼레이터", rarities: ["S급", "A급"], axes: [{ key: "class1", label: "직군", options: ["선봉", "중무장"] }] } }],
        error: null,
      })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => {
        expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
          classification_schema: {
            character_label: "오퍼레이터",
            rarities: ["S급", "A급"],
            axes: [{ key: "class1", label: "직군", options: ["선봉", "중무장"] }],
          },
        }))
      })
      expect(await screen.findByRole("heading", { name: "신규게임 오퍼레이터 추가" })).toBeTruthy()
      expect(screen.getByLabelText("오퍼레이터 이름 *")).toBeTruthy()
      expect(screen.getByLabelText("직군")).toBeTruthy()
    })

    it("템플릿 모달은 게임 이름·아이콘 입력 없이 템플릿 컬럼만 저장하고, 상대 경로 아이콘 게임도 저장된다", async () => {
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      const seedGame = { ...emptyGame, default_icon_url: "/assets/games/endfield.png" }
      await openCharacterTabWith([schemaGame, seedGame], mockCharacters)
      selectGame("game-2")
      fireEvent.click(await screen.findByRole("button", { name: "캐릭터 템플릿 생성" }))

      expect(screen.queryByLabelText("게임 이름 *")).toBeNull()
      expect(screen.queryByLabelText("기본 아이콘 URL")).toBeNull()
      expect(screen.queryByLabelText("기본 아이콘 파일")).toBeNull()
      fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "6성, 5성" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledTimes(1))
      const payload = gamesBuilder.update.mock.calls[0][0] as Record<string, unknown>
      expect(Object.keys(payload).sort()).toEqual(["classification_schema", "max_breakthrough", "max_preset_slots"])
      expect(payload.classification_schema).toEqual({ rarities: ["6성", "5성"], axes: [] })
      expect(screen.queryByText("아이콘 URL이 올바른 주소 형식이 아닙니다.")).toBeNull()
    })

    it("템플릿 생성 모달을 저장 없이 닫으면 첫 캐릭터 폼을 열지 않는다", async () => {
      await openCharacterTabWith([schemaGame, emptyGame], mockCharacters)
      selectGame("game-2")
      fireEvent.click(await screen.findByRole("button", { name: "캐릭터 템플릿 생성" }))
      fireEvent.click(screen.getByRole("button", { name: "취소" }))

      await waitFor(() => expect(screen.queryByRole("heading", { name: "신규게임 캐릭터 템플릿 생성" })).toBeNull())
      expect(screen.queryByRole("heading", { name: /캐릭터 추가/ })).toBeNull()
    })

    it("기존 character_label은 템플릿 수정 시 그대로 불러오고 유지한다", async () => {
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.order.mockResolvedValue({ data: [labeledGame], error: null })
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
      fireEvent.change(await screen.findByLabelText("캐릭터 게임 필터"), { target: { value: "game-1" } })
      fireEvent.click(await screen.findByRole("button", { name: "템플릿 설정 수정" }))

      expect((screen.getByLabelText("캐릭터 시스템 명칭") as HTMLInputElement).value).toBe("공명자")
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => {
        expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
          classification_schema: expect.objectContaining({
            character_label: "공명자",
            axes: [
              { key: "element", label: "속성", options: ["기류", "전도"] },
              { key: "weapon", label: "무기", options: ["직검", "권총"] },
            ],
          }),
        }))
      })
    })

    describe("템플릿 게이트와 입력 검증 (R57)", () => {
      const addButton = () => screen.getByRole("button", { name: "캐릭터 추가" })
      const gateGames = [schemaGame, emptyGame]

      it("전체 필터에서 템플릿 없는 게임을 고르면 입력·저장을 숨기고 템플릿 생성 안내를 보여준다", async () => {
        await openCharacterTabWith(gateGames, mockCharacters)
        fireEvent.click(addButton())
        const dialog = screen.getByRole("dialog")
        fireEvent.change(within(dialog).getByLabelText("대상 게임"), { target: { value: "game-2" } })

        expect(within(dialog).getByText("신규게임은(는) 캐릭터 템플릿이 아직 없습니다. 템플릿(명칭·등급·분류 기준)을 먼저 만들어야 합니다.")).toBeTruthy()
        expect(within(dialog).queryByLabelText("캐릭터 이름 *")).toBeNull()
        expect(within(dialog).queryByRole("button", { name: "저장" })).toBeNull()
        expect(within(dialog).queryByLabelText("기본 아이콘 URL")).toBeNull()
        expect(within(dialog).getByRole("button", { name: "캐릭터 템플릿 생성" })).toBeTruthy()
      })

      it("게임 선택 목록의 템플릿 없는 게임에 (템플릿 없음)을 붙인다", async () => {
        await openCharacterTabWith(gateGames, mockCharacters)
        fireEvent.click(addButton())

        const gameTrigger = within(screen.getByRole("dialog")).getByLabelText("대상 게임")
        fireEvent.click(gameTrigger)
        const options = within(await screen.findByRole("listbox")).getAllByRole("option").map((option) => option.textContent)
        fireEvent.click(gameTrigger)
        expect(options).toEqual(["게임을 선택하세요", "원신", "신규게임 (템플릿 없음)"])
      })

      it("[캐릭터 템플릿 생성]은 추가 모달을 닫고 템플릿 모달을 열며, 저장하면 첫 캐릭터 폼이 이어서 열린다", async () => {
        gamesBuilder.update.mockReturnValue(gamesBuilder)
        await openCharacterTabWith(gateGames, mockCharacters)
        fireEvent.click(addButton())
        fireEvent.change(within(screen.getByRole("dialog")).getByLabelText("대상 게임"), { target: { value: "game-2" } })
        fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "캐릭터 템플릿 생성" }))

        expect(await screen.findByRole("heading", { name: "신규게임 캐릭터 템플릿 생성" })).toBeTruthy()
        expect(screen.queryByRole("heading", { name: /캐릭터 추가/ })).toBeNull()
        gamesBuilder.order.mockResolvedValue({
          data: [schemaGame, { ...emptyGame, classification_schema: { rarities: ["S급"], axes: [] } }],
          error: null,
        })
        fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "S급" } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        expect(await screen.findByRole("heading", { name: "신규게임 캐릭터 추가" })).toBeTruthy()
        expect(screen.getByLabelText("캐릭터 이름 *")).toBeTruthy()
      })

      it("템플릿이 있는 게임과 기존 캐릭터 수정은 게이트 대상이 아니다", async () => {
        await openCharacterTabWith([schemaGame, { ...emptyGame }], [...mockCharacters, { id: "po-x", game_id: "game-2", name: "픽업 전용", rarity: null, attributes: {}, default_icon_url: null, is_pickup_only: true }])
        selectGame("game-2")
        fireEvent.click(await screen.findByRole("button", { name: "픽업 전용 수정" }))

        expect(screen.queryByTestId("character-template-gate")).toBeNull()
        expect(screen.getByLabelText("캐릭터 이름 *")).toBeTruthy()
      })

      it("등급이 하나도 없으면 템플릿 흐름에서는 저장을 막고 일반 게임 수정에서는 허용한다", async () => {
        gamesBuilder.update.mockReturnValue(gamesBuilder)
        await openCharacterTabWith(gateGames, mockCharacters)
        selectGame("game-2")
        fireEvent.click(await screen.findByRole("button", { name: "캐릭터 템플릿 생성" }))
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        expect(await screen.findByText("등급 목록을 1개 이상 입력해 주세요.")).toBeTruthy()
        expect(gamesBuilder.update).not.toHaveBeenCalled()
      })

      it("중복 등급·중복 선택지·선택지 21개를 항목별 오류로 막는다", async () => {
        await openTemplateEditModal()

        fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "5★, 4★, 5★" } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
        expect(await screen.findByText("등급 '5★'이(가) 중복되었습니다.")).toBeTruthy()

        fireEvent.change(screen.getByLabelText("등급 목록 (최고 등급부터) *"), { target: { value: "5★, 4★" } })
        fireEvent.change(screen.getByLabelText("분류 축 1 옵션"), { target: { value: "불, 물, 불" } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
        expect(await screen.findByText("분류 기준 1(속성)의 선택지 '불'이(가) 중복되었습니다.")).toBeTruthy()

        fireEvent.change(screen.getByLabelText("분류 축 1 옵션"), { target: { value: Array.from({ length: 21 }, (_, i) => `옵션${i}`).join(", ") } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
        expect(await screen.findByText("분류 기준 1(속성)의 선택지는 최대 20개까지 입력할 수 있습니다.")).toBeTruthy()
        expect(gamesBuilder.update).not.toHaveBeenCalled()
      })

      it("분류 기준 이름이 비어 있으면 저장하지 않는다", async () => {
        await openTemplateEditModal()
        fireEvent.change(screen.getByLabelText("분류 축 1 이름"), { target: { value: "  " } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        expect(await screen.findByText("분류 기준 1의 이름을 1~30자로 입력해 주세요.")).toBeTruthy()
        expect(gamesBuilder.update).not.toHaveBeenCalled()
      })

      it("축을 삭제한 뒤 다시 추가해도 내부 키가 중복되지 않고 기존 축 키는 유지된다", async () => {
        gamesBuilder.update.mockReturnValue(gamesBuilder)
        const twoAxisGame = {
          ...schemaGame,
          classification_schema: {
            rarities: ["5★"],
            axes: [
              { key: "class1", label: "속성", options: ["불"] },
              { key: "class2", label: "무기", options: ["검"] },
            ],
          },
        }
        gamesBuilder.order.mockResolvedValue({ data: [twoAxisGame], error: null })
        render(<AdminPage />)
        fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
        fireEvent.change(await screen.findByLabelText("캐릭터 게임 필터"), { target: { value: "game-1" } })
        fireEvent.click(await screen.findByRole("button", { name: "템플릿 설정 수정" }))

        // Delete axis 1 (class1), keep axis 2 (class2), add a new one: it must take class1, not a second class2.
        fireEvent.click(screen.getAllByRole("button", { name: "삭제" }).find((button) => button.closest(".grid")) as HTMLElement)
        fireEvent.click(screen.getByRole("button", { name: "축 추가" }))
        fireEvent.change(screen.getByLabelText("분류 축 2 이름"), { target: { value: "역할" } })
        fireEvent.change(screen.getByLabelText("분류 축 2 옵션"), { target: { value: "딜러" } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalled())
        const saved = gamesBuilder.update.mock.calls[0][0].classification_schema
        expect(saved.axes).toEqual([
          { key: "class2", label: "무기", options: ["검"] },
          { key: "class1", label: "역할", options: ["딜러"] },
        ])
      })

      it("템플릿 흐름이 아닌 일반 게임 수정 모달은 이름과 아이콘만 표시하고 템플릿 필드는 숨긴다", async () => {
        await openGameEditModal()

        expect(screen.getByRole("heading", { name: "게임 정보 수정" })).toBeTruthy()
        expect(screen.getByText("게임 명칭 및 기본 대표 아이콘 URL을 변경합니다.")).toBeTruthy()
        expect(screen.getByLabelText("게임 이름 *")).toBeTruthy()
        expect(screen.getByText("기본 아이콘")).toBeTruthy()
        expect(screen.queryByLabelText("캐릭터 시스템 명칭")).toBeNull()
        expect(screen.queryByLabelText("최대 프리셋 슬롯")).toBeNull()
        expect(screen.queryByLabelText("최대 돌파 단계")).toBeNull()
        expect(screen.queryByLabelText("희귀도 목록")).toBeNull()
        expect(screen.queryByText("분류 기준 (최대 3개)")).toBeNull()

        fireEvent.change(screen.getByLabelText("게임 이름 *"), { target: { value: "원신 리뉴얼" } })
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        await waitFor(() => {
          expect(gamesBuilder.update).toHaveBeenCalledWith({
            name: "원신 리뉴얼",
            default_icon_url: GAME_ASSET_URL,
          })
        })
      })

      it("템플릿 모달의 제목은 기존 템플릿이 있으면 수정, 없으면 생성이며 설명을 바꾼다", async () => {
        await openCharacterTabWith([labeledGame, emptyGame], labeledCharacters)
        selectGame("game-1")
        fireEvent.click(await screen.findByRole("button", { name: "템플릿 설정 수정" }))

        expect(screen.getByRole("heading", { name: "원신 캐릭터 템플릿 수정" })).toBeTruthy()
        expect(screen.getByText("캐릭터 시스템 명칭·등급·분류 기준(최대 3개)·최대 프리셋 슬롯·최대 돌파 단계를 설정함.")).toBeTruthy()
        expect(screen.getByLabelText("등급 목록 (최고 등급부터) *")).toBeTruthy()
      })

      it.each([
        ["23514 + 제약명", { code: "23514", message: 'new row violates check constraint "games_classification_schema_check"' }],
        ["제약명만", { code: "XX000", message: "games_classification_schema_check failed" }],
        ["23514 코드만", { code: "23514", message: "check failed" }],
      ])("DB 템플릿 CHECK 위반(%s)은 원문 대신 형식 안내를 보여준다", async (_label, error) => {
        gamesBuilder.update.mockReturnValue(gamesBuilder)
        gamesBuilder.eq.mockResolvedValue({ error })
        await openTemplateEditModal()
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        expect(await screen.findByText("캐릭터 템플릿 형식이 올바르지 않습니다(등급·분류 기준 개수와 길이를 확인해 주세요).")).toBeTruthy()
        expect(screen.queryByText(/violates check constraint/)).toBeNull()
      })

      it("다른 CHECK 제약 위반은 원문을 그대로 보여준다", async () => {
        gamesBuilder.update.mockReturnValue(gamesBuilder)
        gamesBuilder.eq.mockResolvedValue({ error: { code: "23514", message: 'violates check constraint "games_max_breakthrough_check"' } })
        await openTemplateEditModal()
        fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

        expect(await screen.findByText(/games_max_breakthrough_check/)).toBeTruthy()
      })
    })

    it("분류 기준은 최대 3개까지만 추가할 수 있다 (R117)", async () => {
      await openTemplateEditModal()
      // Four clicks: the fourth must be ignored whatever the starting axis count is.
      for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByRole("button", { name: "축 추가" }))

      expect(screen.getByLabelText("분류 축 3 이름")).toBeTruthy()
      expect(screen.queryByLabelText("분류 축 4 이름")).toBeNull()
      expect(screen.getByText("분류 기준 (최대 3개)")).toBeTruthy()
    })

    it("캐릭터 시스템 명칭이 20자를 넘으면 저장하지 않는다", async () => {
      await openTemplateEditModal()
      fireEvent.change(screen.getByLabelText("캐릭터 시스템 명칭"), { target: { value: "가".repeat(21) } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      expect(await screen.findByText("캐릭터 시스템 명칭은 20자 이내로 입력해 주세요.")).toBeTruthy()
      expect(gamesBuilder.update).not.toHaveBeenCalled()
    })

    describe("픽업 전용 캐릭터 (A1 U-05)", () => {
      const pickupOnly = { id: "po-1", game_id: "game-1", name: "픽업 전용 캐릭", rarity: null, attributes: {}, default_icon_url: null, is_pickup_only: true }

      it("동적 테이블에 픽업 전용 배지를 보여주고 구분 필터로 정식/픽업 전용을 나눈다", async () => {
        await openCharacterTabWith([labeledGame], [...labeledCharacters, pickupOnly])
        selectGame("game-1")
        const table = await screen.findByTestId("character-table")

        expect(within(table).getByText("픽업 전용")).toBeTruthy()
        // 첫 번째 분류 축 순서 기준이며, 축 값이 없는 픽업 전용은 마지막에 온다.
        expect(Array.from(table.querySelectorAll("tbody tr td:nth-child(2)")).map((td) => td.textContent)).toEqual([
          "가 낮은 등급",
          "나 높은 등급",
          "픽업 전용 캐릭픽업 전용",
        ])

        fireEvent.change(screen.getByLabelText("캐릭터 구분 필터"), { target: { value: "pickup" } })
        expect(screen.queryByText("나 높은 등급")).toBeNull()
        expect(screen.getByText("픽업 전용 캐릭")).toBeTruthy()

        fireEvent.change(screen.getByLabelText("캐릭터 구분 필터"), { target: { value: "roster" } })
        expect(screen.getByText("나 높은 등급")).toBeTruthy()
        expect(screen.queryByText("픽업 전용 캐릭")).toBeNull()
      })

      it("픽업 전용 캐릭터만 있는 게임은 템플릿 미생성 카드와 픽업 전용 목록을 함께 보여준다 (정식 캐릭터 수 기준)", async () => {
        const onlyPickupGame = { ...emptyGame }
        await openCharacterTabWith([schemaGame, onlyPickupGame], [...mockCharacters, { ...pickupOnly, game_id: "game-2" }])
        selectGame("game-2")

        expect(await screen.findByText("신규게임의 캐릭터 테이블이 아직 생성되지 않았습니다.")).toBeTruthy()
        expect(screen.getByRole("button", { name: "캐릭터 템플릿 생성" })).toBeTruthy()
        expect(screen.queryByTestId("character-table")).toBeNull()
        const list = screen.getByTestId("pickup-only-list")
        expect(within(list).getByText("픽업 전용 캐릭")).toBeTruthy()
        expect(within(list).getByText("픽업 전용")).toBeTruthy()
      })

      it("픽업 전용 캐릭터는 이름·이미지만 수정하고 등급·분류 입력과 승격 옵션은 템플릿이 없으면 숨긴다", async () => {
        charactersBuilder.update.mockReturnValue(charactersBuilder)
        charactersBuilder.eq.mockResolvedValue({ error: null })
        await openCharacterTabWith([schemaGame, emptyGame], [...mockCharacters, { ...pickupOnly, game_id: "game-2" }])
        selectGame("game-2")
        fireEvent.click(await screen.findByRole("button", { name: "픽업 전용 캐릭 수정" }))

        expect(screen.getByText(/이름과 이미지만 수정할 수 있으며/)).toBeTruthy()
        expect(screen.queryByLabelText("등급")).toBeNull()
        expect(screen.queryByLabelText(/정식 캐릭터로 승격/)).toBeNull()
        fireEvent.change(screen.getByLabelText("캐릭터 이름 *"), { target: { value: "이름 변경" } })
        fireEvent.click(screen.getByRole("button", { name: "저장" }))

        await waitFor(() => expect(charactersBuilder.update).toHaveBeenCalled())
        expect(charactersBuilder.update).toHaveBeenCalledWith({ game_id: "game-2", name: "이름 변경" })
        expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
      })

      it("이미지 제거 버튼은 아이콘이 있을 때만 보이고 누르면 미리보기를 숨긴다 (R98)", async () => {
        await openCharacterTabWith([labeledGame], labeledCharacters)
        selectGame("game-1")
        fireEvent.click(await screen.findByRole("button", { name: "공명자 추가" }))
        expect(screen.queryByRole("button", { name: "이미지 제거" })).toBeNull()

        await registerImageInDialog({ url: "https://example.com/new.png" })
        expect(screen.getByAltText("캐릭터 기본 아이콘 미리보기")).toBeTruthy()
        fireEvent.click(screen.getByRole("button", { name: "이미지 제거" }))

        expect(screen.queryByAltText("캐릭터 기본 아이콘 미리보기")).toBeNull()
        expect(screen.queryByRole("button", { name: "이미지 제거" })).toBeNull()
        expect(screen.getByRole("button", { name: "이미지 선택" })).toBeTruthy()
      })

      it("정식 캐릭터의 아이콘을 제거하고 저장하면 default_icon_url을 null로 보낸다 (R98)", async () => {
        charactersBuilder.update.mockReturnValue(charactersBuilder)
        charactersBuilder.eq.mockResolvedValue({ error: null })
        await openCharacterTabWith([labeledGame], labeledCharacters)
        selectGame("game-1")
        fireEvent.click(await screen.findByRole("button", { name: "가 낮은 등급 수정" }))
        fireEvent.click(screen.getByRole("button", { name: "이미지 제거" }))
        fireEvent.click(screen.getByRole("button", { name: "저장" }))

        await waitFor(() => expect(charactersBuilder.update).toHaveBeenCalled())
        expect(charactersBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ name: "가 낮은 등급", default_icon_url: null }))
        expect(convertIconSourceToDataUrl).not.toHaveBeenCalled()
      })

      it("아이콘이 있던 픽업 전용 캐릭터는 제거할 때만 default_icon_url null을 보내고, 원래 없던 경우는 키를 보내지 않는다 (R98)", async () => {
        charactersBuilder.update.mockReturnValue(charactersBuilder)
        charactersBuilder.eq.mockResolvedValue({ error: null })
        await openCharacterTabWith([schemaGame, emptyGame], [...mockCharacters, { ...pickupOnly, game_id: "game-2", default_icon_url: "data:image/webp;base64,po" }])
        selectGame("game-2")
        fireEvent.click(await screen.findByRole("button", { name: "픽업 전용 캐릭 수정" }))
        fireEvent.click(screen.getByRole("button", { name: "이미지 제거" }))
        fireEvent.click(screen.getByRole("button", { name: "저장" }))

        await waitFor(() => expect(charactersBuilder.update).toHaveBeenCalledWith({ game_id: "game-2", name: "픽업 전용 캐릭", default_icon_url: null }))
      })

      it("템플릿이 활성인 게임에서는 등급·분류를 채워 정식 캐릭터로 승격할 수 있다", async () => {
        charactersBuilder.update.mockReturnValue(charactersBuilder)
        charactersBuilder.eq.mockResolvedValue({ error: null })
        await openCharacterTabWith([labeledGame], [...labeledCharacters, { ...pickupOnly, default_icon_url: "data:image/webp;base64,po" }])
        selectGame("game-1")
        fireEvent.click(await screen.findByRole("button", { name: "픽업 전용 캐릭 수정" }))

        expect(screen.queryByLabelText("등급")).toBeNull()
        fireEvent.click(screen.getByLabelText(/정식 캐릭터로 승격/))

        fireEvent.change(screen.getByLabelText("등급"), { target: { value: "4성" } })
        fireEvent.change(screen.getByLabelText("속성"), { target: { value: "기류" } })
        fireEvent.change(screen.getByLabelText("무기"), { target: { value: "권총" } })
        fireEvent.click(screen.getByRole("button", { name: "저장" }))

        await waitFor(() => expect(charactersBuilder.update).toHaveBeenCalled())
        expect(charactersBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
          game_id: "game-1",
          name: "픽업 전용 캐릭",
          rarity: "4성",
          attributes: { element: "기류", weapon: "권총" },
          is_pickup_only: false,
          default_icon_url: charAssetUrl("game-1"),
        }))
        expect(await screen.findByText(/정식 공명자\(으\)로 승격했습니다/)).toBeTruthy()
      })
    })

    it("is_pickup_only 컬럼이 없는 미적용 DB에서는 컬럼 없이 다시 조회하고 모든 캐릭터를 정식으로 본다 (D-08)", async () => {
      gamesBuilder.order.mockResolvedValue({ data: [labeledGame], error: null })
      charactersBuilder.order
        .mockResolvedValueOnce({ data: null, error: { code: "42703", message: 'column "is_pickup_only" does not exist' } })
        .mockResolvedValue({ data: labeledCharacters, error: null })
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
      selectGame("game-1")

      const table = await screen.findByTestId("character-table")
      expect(within(table).queryByText("픽업 전용")).toBeNull()
      expect(charactersBuilder.select).toHaveBeenCalledWith(expect.stringContaining("is_pickup_only"))
      expect(charactersBuilder.select).toHaveBeenCalledWith("id, game_id, name, rarity, attributes, default_icon_url")
      expect(screen.queryByText(/캐릭터 목록을 불러오지 못했습니다/)).toBeNull()
    })

    it("용량이 너무 큰 아이콘은 DB 오류 전에 이미지 용량 안내로 막는다 (R52-REV-004)", async () => {
      charactersBuilder.insert.mockResolvedValue({ error: null })
      convertIconSourceToDataUrl.mockResolvedValue(`data:image/webp;base64,${"A".repeat(150_000)}`)
      await openCharacterTabWith([labeledGame], labeledCharacters)
      selectGame("game-1")
      fireEvent.click(await screen.findByRole("button", { name: "공명자 추가" }))
      fireEvent.change(screen.getByLabelText("공명자 이름 *"), { target: { value: "큰 이미지" } })
      fireEvent.change(screen.getByLabelText("등급"), { target: { value: "5성" } })
      fireEvent.change(screen.getByLabelText("속성"), { target: { value: "기류" } })
      fireEvent.change(screen.getByLabelText("무기"), { target: { value: "직검" } })
      const imageDialog = await openImageDialog()
      fireEvent.change(within(imageDialog).getByPlaceholderText("https://... 또는 이미지 붙여넣기"), { target: { value: "data:image/webp;base64,big" } })
      fireEvent.click(within(imageDialog.closest('[role="dialog"]') as HTMLElement).getByRole("button", { name: "등록" }))

      expect(await within(imageDialog).findByText(/이미지 용량이 너무 큽니다/)).toBeTruthy()
      expect(charactersBuilder.insert).not.toHaveBeenCalled()
    })

    it("탭 목록은 모바일에서 가로 스크롤되고 탭과 게임 필터 라벨은 줄바꿈하지 않는다 (U-01)", async () => {
      await openCharacterTabWith([schemaGame], mockCharacters)

      const tabs = screen.getAllByRole("tab")
      expect(screen.getByRole("tablist").className).toContain("overflow-x-auto")
      expect(tabs.every((tab) => tab.className.includes("shrink-0") && tab.className.includes("whitespace-nowrap"))).toBe(true)
      fireEvent.click(screen.getByRole("tab", { name: /일정 관리/ }))
      expect((await screen.findByText("게임 필터:")).className).toContain("whitespace-nowrap")
    })

    it("등급·분류를 비워 두면 미분류(미정)로 저장된다 (2026-12-08)", async () => {
      charactersBuilder.insert.mockResolvedValue({ error: null })
      await openCharacterTabWith([labeledGame], labeledCharacters)
      selectGame("game-1")
      fireEvent.click(await screen.findByRole("button", { name: "공명자 추가" }))

      expect(screen.getByRole("heading", { name: "원신 공명자 추가" })).toBeTruthy()
      expect(screen.getByLabelText("등급").textContent).toContain("미분류")
      expect(screen.getByLabelText("속성").textContent).toContain("미분류")
      fireEvent.change(screen.getByLabelText("공명자 이름 *"), { target: { value: "신규" } })
      await registerImageInDialog({ url: "https://example.com/new.png" })
      fireEvent.click(screen.getByRole("button", { name: "저장" }))
      await waitFor(() => {
        expect(charactersBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({
          game_id: "game-1",
          name: "신규",
          rarity: null,
          attributes: {},
        }))
      })
    })

    it("게임 기본 아이콘 등록 모달에서도 저해상도 이미지 감지 시 AI 업스케일 토글을 표시하고 업스케일 파이프라인을 탄다", async () => {
      isLowResolutionFile.mockResolvedValueOnce(true)
      convertIconSourceToDataUrl.mockResolvedValueOnce("data:image/webp;base64,upscaled")
      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(screen.getByRole("button", { name: "게임 수정: 원신" }))

      const dialog = await openImageDialog()
      expect(within(dialog.closest('[role="dialog"]') as HTMLElement).getByText("게임 기본 아이콘 등록")).toBeTruthy()
      const smallFile = new File(["small"], "game-small.png", { type: "image/png" })
      fireEvent.change(within(dialog).getByLabelText("이미지 파일"), { target: { files: [smallFile] } })

      await waitFor(() => {
        expect(screen.getByText("AI 고화질 업스케일 (PC 전용)")).toBeTruthy()
      })
      expect(convertIconSourceToDataUrlWithUpscale).toHaveBeenCalledWith(smallFile, true, expect.objectContaining({ onFallback: expect.any(Function) }))

      convertIconSourceToDataUrlWithUpscale.mockImplementationOnce(async (_src: File | string, _useAi?: boolean, options?: { onFallback?: (error: unknown) => void }) => {
        options?.onFallback?.(new Error("upscale failed"))
        return "data:image/webp;base64,fallback"
      })
      const retryFile = new File(["small2"], "game-small-2.png", { type: "image/png" })
      fireEvent.change(within(dialog).getByLabelText("이미지 파일"), { target: { files: [retryFile] } })
      expect(await screen.findByText(/일반 변환으로 적용/)).toBeTruthy()
    })

    it("게임 모달에서 출처 링크를 입력·수정·해제하고 잘못된 URL과 템플릿 저장 덮어쓰기를 막는다 (R176)", async () => {
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.eq.mockResolvedValue({ error: null })
      gamesBuilder.insert.mockResolvedValue({ error: null })

      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(screen.getByRole("button", { name: "게임 수정: 원신" }))

      const sourceInput = screen.getByLabelText("캐릭터 이미지 출처 링크 (선택)") as HTMLInputElement
      fireEvent.change(sourceInput, { target: { value: "http://insecure.example.com" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      expect(await screen.findByText(/공백 없는 https:\/\/ 주소/)).toBeTruthy()
      expect(gamesBuilder.update).not.toHaveBeenCalled()
      expect(uploadGameAssetFromSource).not.toHaveBeenCalled()

      fireEvent.change(sourceInput, { target: { value: "  https://wiki.example.com/genshin  " } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => {
        expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({
          character_source_url: "https://wiki.example.com/genshin",
        }))
      })

      // 템플릿 저장 경로는 character_source_url을 덮어쓰지 않음.
      gamesBuilder.update.mockClear()
      fireEvent.click(await screen.findByRole("tab", { name: /캐릭터 관리/ }))
      fireEvent.click(await screen.findByRole("button", { name: "템플릿 설정 수정" }))
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))
      await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledTimes(1))
      expect(gamesBuilder.update.mock.calls[0][0]).not.toHaveProperty("character_source_url")
    })

    it("등록된 출처 링크를 비우면 null로 저장한다 (R176-REV-002)", async () => {
      gamesBuilder.order.mockResolvedValue({
        data: [{ id: "game-1", name: "원신", default_icon_url: GAME_ASSET_URL, character_source_url: "https://wiki.example.com/genshin" }],
        error: null,
      })
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.eq.mockResolvedValue({ error: null })

      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(await screen.findByRole("button", { name: "게임 수정: 원신" }))
      fireEvent.change(screen.getByLabelText("캐릭터 이미지 출처 링크 (선택)"), { target: { value: "" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => {
        expect(gamesBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ character_source_url: null }))
      })
    })

    it("R176 미적용 DB(42703/PGRST204)에서 daily_reset_time을 보존해 조회·저장 폴백한다", async () => {
      gamesBuilder.order
        .mockResolvedValueOnce({ data: null, error: { code: "42703", message: 'column "character_source_url" does not exist' } })
        .mockResolvedValueOnce({
          data: [{ id: "game-1", name: "원신", default_icon_url: GAME_ASSET_URL, daily_reset_time: "05:00:00", classification_schema: { character_label: "공명자", rarities: ["5성"], axes: [] } }],
          error: null,
        })
      gamesBuilder.update.mockReturnValue(gamesBuilder)
      gamesBuilder.eq
        .mockResolvedValueOnce({ error: { code: "PGRST204", message: "Could not find the 'character_source_url' column" } })
        .mockResolvedValueOnce({ error: null })

      render(<AdminPage />)
      fireEvent.click(await screen.findByRole("tab", { name: /등록된 게임 목록/ }))
      fireEvent.click(await screen.findByRole("button", { name: "게임 수정: 원신" }))
      expect(gamesBuilder.select).toHaveBeenNthCalledWith(2, expect.stringContaining("daily_reset_time"))
      expect((await screen.findByDisplayValue("05:00"))).toBeTruthy()
      fireEvent.change(screen.getByLabelText("캐릭터 이미지 출처 링크 (선택)"), { target: { value: "https://wiki.example.com/genshin" } })
      fireEvent.click(screen.getByRole("button", { name: "수정 저장" }))

      await waitFor(() => expect(gamesBuilder.update).toHaveBeenCalledTimes(2))
      expect(await screen.findByText(/DB 업데이트\(R176\) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함/)).toBeTruthy()
    })

    it("캐릭터 관리 툴바 고정 폭·미등록 비활성 툴팁·웹/데스크톱 링크 열기와 모달 보조 링크를 제공한다 (R176)", async () => {
      const sourcedGames = [
        { ...labeledGame, character_source_url: "https://wiki.example.com/wuwa" },
        { id: "game-2", name: "아주긴게임이름테스트", default_icon_url: null, max_preset_slots: 4, max_breakthrough: 6, classification_schema: { character_label: "오퍼레이터", rarities: [], axes: [] }, character_source_url: null },
      ]
      await openCharacterTabWith(sourcedGames, labeledCharacters)

      expect((screen.getByLabelText("캐릭터 게임 필터") as HTMLElement).className).toContain("sm:w-48")
      expect((screen.getByLabelText("캐릭터 희귀도 필터") as HTMLElement).className).toContain("sm:w-32")
      expect((screen.getByLabelText("캐릭터 구분 필터") as HTMLElement).className).toContain("sm:w-32")
      expect((screen.getByLabelText("캐릭터 이름 검색") as HTMLElement).className).toContain("sm:flex-1")
      expect(screen.getByRole("button", { name: "공명자 추가" })).toBeTruthy()

      const webLink = screen.getByRole("link", { name: "이미지 출처 열기" }) as HTMLAnchorElement
      expect(webLink.getAttribute("href")).toBe("https://wiki.example.com/wuwa")
      expect(webLink.getAttribute("target")).toBe("_blank")
      expect(webLink.className).toContain("w-28")

      // 정식 캐릭터 모달 내부 보조 링크 및 대상 게임 전환 시 갱신 확인.
      fireEvent.click(screen.getByRole("button", { name: "공명자 추가" }))
      expect(screen.getByRole("heading", { name: "원신 공명자 추가" })).toBeTruthy()
      expect(within(screen.getByRole("dialog")).getByRole("link", { name: "이미지 출처 열기" }).getAttribute("href")).toBe("https://wiki.example.com/wuwa")
      fireEvent.change(screen.getByLabelText("대상 게임"), { target: { value: "game-2" } })
      expect(within(screen.getByRole("dialog")).queryByRole("link", { name: "이미지 출처 열기" })).toBeNull()
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "취소" }))

      // 미등록 게임 선택 시 툴바 버튼 disabled + 툴팁 래퍼, 픽업 전용 모달에도 미노출.
      selectGame("game-2")
      const disabledBtn = screen.getByRole("button", { name: "이미지 출처 (미등록)" }) as HTMLButtonElement
      expect(disabledBtn.disabled).toBe(true)
      expect(disabledBtn.parentElement?.getAttribute("title")).toContain("게임 정보 수정에서")

      // 데스크톱 런타임에서는 target 없이 plugin-shell open 1회만 호출.
      isDesktopRuntime.mockReturnValue(true)
      shellOpen.mockClear()
      try {
        selectGame("game-1")
        const desktopLink = screen.getByRole("link", { name: "이미지 출처 열기" }) as HTMLAnchorElement
        expect(desktopLink.getAttribute("target")).toBeNull()
        fireEvent.click(desktopLink)
        await waitFor(() => expect(shellOpen).toHaveBeenCalledWith("https://wiki.example.com/wuwa"))
        expect(shellOpen).toHaveBeenCalledTimes(1)
      } finally {
        isDesktopRuntime.mockReturnValue(false)
      }
    })
  })
})
