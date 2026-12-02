import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { Simulate } from "react-dom/test-utils"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RequestSubmissionModal } from "./request-submission-modal"

const { from, useAuth, insertGame, insertSchedule, insertCharacter, insertFeedback, feedbackResult } = vi.hoisted(() => ({
  from: vi.fn(),
  useAuth: vi.fn(),
  insertGame: vi.fn(),
  insertSchedule: vi.fn(),
  insertCharacter: vi.fn(),
  insertFeedback: vi.fn(),
  feedbackResult: { current: { data: [] as unknown[], error: null as { code?: string; message: string } | null } },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
// jsdom has WebAssembly but cannot decode images: delegate to the real converter with AI upscaling off,
// while letting a test hold a conversion open.
const { convertWithUpscale } = vi.hoisted(() => ({ convertWithUpscale: vi.fn() }))
vi.mock("@/lib/image-upscaler", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/image-upscaler")>()
  convertWithUpscale.mockImplementation((source: File | string) => original.convertIconSourceToDataUrlWithUpscale(source, false))
  return {
    ...original,
    convertIconSourceToDataUrlWithUpscale: convertWithUpscale,
    isDesktopAiUpscaleAvailable: () => false,
    isLowResolutionFile: async () => false,
  }
})
vi.mock("@/lib/supabase/client", () => ({ supabase: { from } }))

const games = [{
  id: "game-1",
  name: "Sample RPG",
  classification_schema: {
    rarities: ["5★", "4★"],
    axes: [{ key: "element", label: "속성", options: ["불", "물"] }],
  },
}]
const characters = [
  { id: "char-1", game_id: "game-1", name: "Alice", rarity: "5★", attributes: { element: "불" } },
  { id: "char-2", game_id: "game-1", name: "Legacy", rarity: "3★", attributes: { element: "바람" } },
  { id: "char-po", game_id: "game-1", name: "Guest Star", rarity: null, attributes: {}, is_pickup_only: true },
]
const schedules = [{
  id: "schedule-1",
  game_id: "game-1",
  title: "Version 1.0",
  schedule_type: "VERSION",
  start_date: "2026-01-10",
  end_date: "2026-01-20",
  memo: "Existing memo",
  is_official: true,
}, {
  id: "schedule-2",
  game_id: "game-1",
  title: "Rerun Pickup",
  schedule_type: "PICKUP",
  is_rerun: true,
  start_date: "2026-03-01",
  end_date: "2026-03-10",
  memo: null,
  is_official: true,
}]

function createQuery(table: string) {
  const query = { select: vi.fn(), order: vi.fn(), eq: vi.fn(), insert: vi.fn() }
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  if (table === "feedback_requests") {
    query.order.mockResolvedValue(feedbackResult.current)
    query.insert = insertFeedback
    return query
  }
  query.order.mockResolvedValue({
    data: table === "games" ? games : table === "game_schedules" ? schedules : table === "game_characters" ? characters : [],
    error: null,
  })
  query.insert = table === "game_requests"
    ? insertGame
    : table === "schedule_requests"
      ? insertSchedule
      : table === "character_requests"
        ? insertCharacter
        : vi.fn()
  return query
}

describe("RequestSubmissionModal", () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    useAuth.mockReturnValue({ user: { id: "authenticated-user" } })
    insertGame.mockResolvedValue({ error: null })
    insertSchedule.mockResolvedValue({ error: null })
    insertCharacter.mockResolvedValue({ error: null })
    insertFeedback.mockResolvedValue({ error: null })
    feedbackResult.current = { data: [], error: null }
    from.mockImplementation((table: string) => createQuery(table))  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.clearAllMocks()
  })

  async function openModal() {
    await act(async () => root.render(<RequestSubmissionModal />))
    const trigger = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "+ 추가 요청" || button.textContent === "게임·일정 요청")
    expect(trigger).toBeDefined()
    await act(async () => {
      Simulate.click(trigger!)
      await Promise.resolve()
      await Promise.resolve()
    })
  }

  async function change(selector: string, value: string) {
    const element = document.body.querySelector(selector)
    expect(element).not.toBeNull()
    // R130-A: CustomSelect replaces <select> with a <button role="combobox"> whose native `change` listener bridges tests.
    if (element instanceof HTMLButtonElement && element.getAttribute("role") === "combobox") {
      await act(async () => {
        element.value = value
        element.dispatchEvent(new Event("change", { bubbles: true }))
      })
      return
    }
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) {
      throw new Error(`Unsupported form control: ${selector}`)
    }
    await act(async () => {
      element.value = value
      Simulate.change(element)
    })
  }

  // R130-A: native <option> DOM no longer exists; open the CustomSelect trigger, read the listbox options, then close it again.
  async function optionLabels(selector: string): Promise<(string | null)[]> {
    const trigger = document.body.querySelector(selector) as HTMLButtonElement
    expect(trigger).not.toBeNull()
    await act(async () => {
      Simulate.click(trigger)
    })
    const labels = Array.from(document.body.querySelectorAll('[role="listbox"] [role="option"]')).map((option) => option.textContent)
    await act(async () => {
      Simulate.click(trigger)
    })
    return labels
  }

  async function submit() {
    const form = document.body.querySelector("form")
    expect(form).not.toBeNull()
    await act(async () => {
      Simulate.submit(form!)
      await Promise.resolve()
      await Promise.resolve()
    })
  }

  // R81: icons and proposal images are registered through the shared image dialog (portal in document.body).
  const imageDialog = () => document.body.querySelector('[data-testid="image-source-dialog"]') as HTMLElement | null
  const imageDialogButton = (name: string) =>
    Array.from(imageDialog()!.closest('[role="dialog"]')!.querySelectorAll("button")).find((button) => button.textContent === name) as HTMLButtonElement
  const flushTasks = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
  async function openImageDialog() {
    const open = Array.from(document.body.querySelectorAll("button")).find((button) => /^이미지 (선택|변경)$/.test(button.textContent ?? "")) as HTMLElement
    expect(open).toBeDefined()
    await act(async () => {
      Simulate.click(open)
    })
    expect(imageDialog()).not.toBeNull()
  }
  /** Registers an image whose conversion result is `converted` (the site converter is mocked). Returns whether the dialog closed. */
  async function registerImage(converted: string) {
    convertWithUpscale.mockResolvedValueOnce(converted)
    await openImageDialog()
    await change("#image-source-url", "data:image/webp;base64,source")
    await flushTasks()
    await act(async () => {
      Simulate.click(imageDialogButton("등록"))
    })
    await flushTasks()
    return imageDialog() === null
  }

  it("keeps the dialog register button disabled while an image is still converting (R60-REV-004)", async () => {
    convertWithUpscale.mockImplementationOnce(() => new Promise<string>(() => {}))
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "New Hero")
    await openImageDialog()
    const file = new File(["png"], "icon.png", { type: "image/png" })
    await act(async () => {
      Simulate.paste(document.body.querySelector("#image-source-url")!, { clipboardData: { files: [file], items: [] } as unknown as DataTransfer })
    })
    expect(imageDialogButton("등록").disabled).toBe(true)
    expect(document.body.querySelector('[role="status"]')?.textContent).toContain("이미지 변환 중")
    expect(insertCharacter).not.toHaveBeenCalled()
  })

  it("submits a game request using the authenticated user and schema fields only", async () => {
    await openModal()
    await change("#game-name", " New Game ")
    await submit()

    expect(insertGame).toHaveBeenCalledWith({
      user_id: "authenticated-user",
      name: "New Game",
      memo: null,
    })
    expect(document.body.textContent).toContain("요청을 제출했습니다.")
  })

  it("renders the schedule request form with custom controls only: no native select, date or time (R130-A)", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-game", "game-1")
    await change("#schedule-type", "PICKUP")

    expect(document.body.querySelectorAll("select")).toHaveLength(0)
    expect(document.body.querySelectorAll('input[type="date"], input[type="time"]')).toHaveLength(0)
    expect(document.body.querySelector("#schedule-game")?.getAttribute("role")).toBe("combobox")
    expect(document.body.querySelector("#schedule-start-date")?.getAttribute("type")).toBe("text")
    expect(document.body.querySelector("#schedule-start-time")?.getAttribute("placeholder")).toBe("HH:MM")
    // checkboxes keep a real input (label click, Space key, getByRole) under the custom box
    expect(document.body.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThanOrEqual(3)
  })

  it("submits an add-schedule request with schema enum values and null target", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-game", "game-1")
    await change("#schedule-title", "Version 2.0")
    await change("#schedule-type", "PICKUP")
    await change("#schedule-official", "unofficial")
    await change("#schedule-start-date", "2026-02-01")
    await change("#schedule-end-date", "2026-02-03")
    await submit()

    expect(insertSchedule).toHaveBeenCalledWith({
      user_id: "authenticated-user",
      game_id: "game-1",
      target_schedule_id: null,
      title: "Version 2.0",
      schedule_type: "PICKUP",
      is_official: false,
      start_date: "2026-02-01",
      end_date: "2026-02-03",
      memo: null,
    })
  })

  describe("schedule request times (R85)", () => {
    const kst = (date: string, time: string) => new Date(`${date}T${time}:00+09:00`).toISOString()
    async function fillBase() {
      await openModal()
      await change("#request-kind", "schedule")
      await change("#schedule-game", "game-1")
      await change("#schedule-title", "Timed 2.0")
      await change("#schedule-type", "CONTENTS")
      await change("#schedule-start-date", "2026-02-01")
      await change("#schedule-end-date", "2026-02-03")
    }

    it("sends optional start/end times with estimate flags as KST timestamps", async () => {
      await fillBase()
      await change("#schedule-start-time", "11:00")
      await change("#schedule-end-time", "04:59")
      const estimate = Array.from(document.body.querySelectorAll('[data-testid="request-time-fields"] input[type="checkbox"]'))[1] as HTMLInputElement
      await act(async () => {
        Simulate.change(estimate, { target: { checked: true } } as never)
      })
      await submit()

      expect(insertSchedule).toHaveBeenCalledWith(
        expect.objectContaining({
          start_date: "2026-02-01",
          end_date: "2026-02-03",
          start_at: kst("2026-02-01", "11:00"),
          end_at: kst("2026-02-03", "04:59"),
          start_at_estimated: false,
          end_at_estimated: true,
        }),
      )
    })

    it("keeps the date-only payload free of time keys when no time is entered", async () => {
      await fillBase()
      await submit()

      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("start_at")
      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("end_at_estimated")
    })

    it("disables an estimate checkbox until its time is entered", async () => {
      await fillBase()
      const boxes = Array.from(document.body.querySelectorAll('[data-testid="request-time-fields"] input[type="checkbox"]')) as HTMLInputElement[]
      expect(boxes.map((box) => box.disabled)).toEqual([true, true])
      await change("#schedule-start-time", "11:00")
      expect(boxes[0].disabled).toBe(false)
      expect(boxes[1].disabled).toBe(true)
    })

    it("blocks a same-day end time that is not later than the start time", async () => {
      await fillBase()
      await change("#schedule-end-date", "2026-02-01")
      await change("#schedule-start-time", "20:00")
      await change("#schedule-end-time", "19:00")
      await submit()

      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("종료 시각은 시작 시각보다 늦어야 합니다.")
      expect(insertSchedule).not.toHaveBeenCalled()
    })

    it("resubmits without the time columns when the R85 migration is not applied and says so", async () => {
      insertSchedule
        .mockResolvedValueOnce({ error: { code: "42703", message: 'column "end_at" of relation "schedule_requests" does not exist' } })
        .mockResolvedValueOnce({ error: null })
      await fillBase()
      await change("#schedule-end-time", "04:59")
      await submit()

      expect(insertSchedule).toHaveBeenCalledTimes(2)
      expect(insertSchedule.mock.calls[0][0]).toHaveProperty("end_at")
      expect(insertSchedule.mock.calls[1][0]).not.toHaveProperty("end_at")
      expect(insertSchedule.mock.calls[1][0]).not.toHaveProperty("end_at_estimated")
      expect(document.body.textContent).toContain("DB 업데이트(R85) 적용 전이라 시각 없이 저장함")
    })

    it("does not treat unrelated column errors as a missing time column", async () => {
      insertSchedule.mockResolvedValue({ error: { code: "42703", message: 'column "pickup_character_ids" does not exist' } })
      await fillBase()
      await change("#schedule-end-time", "04:59")
      await submit()

      expect(insertSchedule).toHaveBeenCalledTimes(1)
    })
  })

  it("supports BROADCAST and resets the rerun flag when the type changes", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-game", "game-1")
    await change("#schedule-title", "특별 방송")
    await change("#schedule-type", "PICKUP")

    const rerunCheckbox = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(rerunCheckbox).not.toBeNull()
    await act(async () => {
      rerunCheckbox.click()
    })
    await change("#schedule-type", "BROADCAST")
    expect(document.body.textContent).not.toContain("복각 일정")
    await change("#schedule-start-date", "2026-02-01")
    await change("#schedule-end-date", "2026-02-01")
    await submit()

    expect(insertSchedule).toHaveBeenCalledWith(expect.objectContaining({
      schedule_type: "BROADCAST",
      is_official: true,
    }))
    expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("is_rerun")
  })

  it("uses target_schedule_id for edits and prepopulates the selected schedule", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#request-mode", "EDIT")
    await change("#schedule-game", "game-1")
    await change("#target-schedule", "schedule-1")
    await act(async () => Promise.resolve())
    await change("#schedule-title", "Version 1.1")
    await submit()

    expect(insertSchedule).toHaveBeenCalledWith(expect.objectContaining({
      user_id: "authenticated-user",
      game_id: "game-1",
      target_schedule_id: "schedule-1",
      title: "Version 1.1",
      schedule_type: "VERSION",
      is_official: true,
      start_date: "2026-01-10",
      end_date: "2026-01-20",
      memo: "Existing memo",
    }))
  })

  it("sends is_rerun: false when an edit request clears the rerun flag of the original schedule", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#request-mode", "EDIT")
    await change("#schedule-game", "game-1")
    await change("#target-schedule", "schedule-2")
    await act(async () => Promise.resolve())

    const rerunCheckbox = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(rerunCheckbox.checked).toBe(true)
    await act(async () => {
      rerunCheckbox.click()
    })
    await submit()

    expect(insertSchedule).toHaveBeenCalledWith(expect.objectContaining({
      target_schedule_id: "schedule-2",
      schedule_type: "PICKUP",
      is_rerun: false,
    }))
  })

  it("keeps is_rerun: true for a rerun original in edit requests", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#request-mode", "EDIT")
    await change("#schedule-game", "game-1")
    await change("#target-schedule", "schedule-2")
    await act(async () => Promise.resolve())
    await submit()

    expect(insertSchedule.mock.calls[0][0]).toMatchObject({ target_schedule_id: "schedule-2", is_rerun: true })
  })

  it("omits the is_rerun key for a non-rerun original in edit requests", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#request-mode", "EDIT")
    await change("#schedule-game", "game-1")
    await change("#target-schedule", "schedule-1")
    await act(async () => Promise.resolve())
    await submit()

    expect(insertSchedule.mock.calls[0][0]).toMatchObject({ target_schedule_id: "schedule-1" })
    expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("is_rerun")
  })

  it.each(["42703", "PGRST204", "23514"])("shows the R33 migration guidance for error code %s", async (code) => {
    insertSchedule.mockResolvedValue({ error: { code, message: "boom" } })
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-game", "game-1")
    await change("#schedule-title", "복각 요청")
    await change("#schedule-type", "PICKUP")
    await change("#schedule-start-date", "2026-02-01")
    await change("#schedule-end-date", "2026-02-03")
    await submit()

    expect(document.body.textContent).toContain("R33 마이그레이션이 적용되지 않았거나")
    expect(document.body.textContent).not.toContain("요청을 제출했습니다.")
  })

  it("shows the generic save error for other failures", async () => {
    insertSchedule.mockResolvedValue({ error: { code: "42501", message: "denied" } })
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-game", "game-1")
    await change("#schedule-title", "일반 오류")
    await change("#schedule-start-date", "2026-02-01")
    await change("#schedule-end-date", "2026-02-03")
    await submit()

    expect(document.body.textContent).toContain("요청을 저장하지 못했습니다.")
    expect(document.body.textContent).not.toContain("R33 마이그레이션")
  })

  it("inserts a tab character into the schedule memo when Tab is pressed", async () => {
    await openModal()
    await change("#request-kind", "schedule")
    await change("#schedule-memo", "ab")
    const textarea = document.body.querySelector("#schedule-memo") as HTMLTextAreaElement
    textarea.setSelectionRange(1, 1)
    const preventDefault = vi.fn()

    await act(async () => {
      Simulate.keyDown(textarea, { key: "Tab", preventDefault })
    })

    expect(preventDefault).toHaveBeenCalled()
    expect(textarea.value).toBe("a	b")
  })

  it("rejects missing values and reversed schedule dates before inserting", async () => {
    await openModal()
    await submit()
    expect(document.body.textContent).toContain("게임 이름을 입력해 주세요.")
    expect(insertGame).not.toHaveBeenCalled()

    await change("#request-kind", "schedule")
    await submit()
    expect(document.body.textContent).toContain("게임을 선택해 주세요.")
    await change("#schedule-game", "game-1")
    await change("#schedule-title", "Version 2.0")
    await change("#schedule-start-date", "2026-02-03")
    await change("#schedule-end-date", "2026-02-01")
    await submit()

    expect(document.body.textContent).toContain("종료일은 시작일보다 빠를 수 없습니다.")
    expect(insertSchedule).not.toHaveBeenCalled()
  })

  it("prefills name, rarity and classification when an UPDATE target character is selected", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-request-mode", "UPDATE")
    await change("#character-game", "game-1")
    await change("#target-character", "char-1")

    expect((document.body.querySelector("#character-name") as HTMLInputElement).value).toBe("Alice")
    expect((document.body.querySelector("#character-rarity") as HTMLSelectElement).value).toBe("5★")
    expect((document.body.querySelector("#character-axis-element") as HTMLSelectElement).value).toBe("불")

    await submit()

    expect(insertCharacter).toHaveBeenCalledWith({
      user_id: "authenticated-user",
      game_id: "game-1",
      target_character_id: "char-1",
      name: "Alice",
      rarity: "5★",
      attributes: { element: "불" },
      default_icon_url: null,
      memo: null,
    })
  })

  it("drops prefilled values that are no longer in the game classification schema so they must be re-selected", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-request-mode", "UPDATE")
    await change("#character-game", "game-1")
    await change("#target-character", "char-2")

    expect((document.body.querySelector("#character-rarity") as HTMLSelectElement).value).toBe("")
    expect((document.body.querySelector("#character-axis-element") as HTMLSelectElement).value).toBe("")
    await submit()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("캐릭터 등급을 선택해 주세요.")
    expect(insertCharacter).not.toHaveBeenCalled()

    await change("#character-rarity", "4★")
    await change("#character-axis-element", "물")
    await submit()
    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({
      target_character_id: "char-2",
      name: "Legacy",
      rarity: "4★",
      attributes: { element: "물" },
    }))
  })

  it("submits an ADD character request without an icon (icon is optional, R88)", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "No Icon Hero")
    await change("#character-rarity", "5★")
    await change("#character-axis-element", "불")
    expect(document.body.textContent).toContain("아이콘 (선택)")
    await submit()

    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({ name: "No Icon Hero", target_character_id: null, default_icon_url: null }))
  })

  it("removes a registered character icon with 이미지 제거 and submits default_icon_url null (R98)", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "Remove Hero")
    await change("#character-rarity", "5★")
    await change("#character-axis-element", "불")
    const removeButton = () => Array.from(document.body.querySelectorAll("button")).find((button) => button.textContent === "이미지 제거")
    expect(removeButton()).toBeUndefined()

    expect(await registerImage("data:image/webp;base64,toremove")).toBe(true)
    expect(document.body.querySelector('img[alt="캐릭터 아이콘 미리보기"]')).not.toBeNull()
    await act(async () => {
      Simulate.click(removeButton()!)
    })

    expect(document.body.querySelector('img[alt="캐릭터 아이콘 미리보기"]')).toBeNull()
    expect(removeButton()).toBeUndefined()
    await submit()
    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({ name: "Remove Hero", default_icon_url: null }))
  })

  it("registers a character icon through the shared image dialog and submits it as default_icon_url", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "New Hero")
    await change("#character-rarity", "5★")
    await change("#character-axis-element", "불")
    expect(await registerImage("data:image/webp;base64,iconreg")).toBe(true)

    expect(document.body.querySelector('img[alt="캐릭터 아이콘 미리보기"]')?.getAttribute("src")).toBe("data:image/webp;base64,iconreg")
    await submit()

    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({ name: "New Hero", default_icon_url: "data:image/webp;base64,iconreg" }))
  })

  it("shows a dedicated message when an UPDATE request has no target character", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-request-mode", "UPDATE")
    await change("#character-game", "game-1")
    await change("#character-name", "Alice")
    await submit()

    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("수정할 캐릭터를 선택해 주세요.")
    expect(insertCharacter).not.toHaveBeenCalled()
  })

  it("requires rank and every classification axis before a character request is submitted", async () => {
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "Bob")
    await submit()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("캐릭터 등급을 선택해 주세요.")

    await change("#character-rarity", "5★")
    await submit()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("속성을(를) 선택해 주세요.")

    // Resetting an axis to "no selection" blocks the submission again.
    await change("#character-axis-element", "물")
    await change("#character-axis-element", "")
    await submit()
    expect(insertCharacter).not.toHaveBeenCalled()

    await change("#character-axis-element", "물")
    await submit()
    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({
      target_character_id: null,
      name: "Bob",
      rarity: "5★",
      attributes: { element: "물" },
    }))
  })

  it("requires and submits all three classification axes (R117)", async () => {
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "games") {
        q.order.mockResolvedValue({
          data: [{
            id: "game-1",
            name: "Sample RPG",
            classification_schema: {
              rarities: ["5★"],
              axes: [
                { key: "element", label: "속성", options: ["불", "물"] },
                { key: "weapon", label: "무기", options: ["검", "활"] },
                { key: "role", label: "역할", options: ["딜러", "힐러"] },
              ],
            },
          }],
          error: null,
        })
      }
      return q
    })
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")
    await change("#character-name", "Cleric")
    await change("#character-rarity", "5★")
    await change("#character-axis-element", "물")
    await change("#character-axis-weapon", "활")
    await submit()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("역할을(를) 선택해 주세요.")
    expect(insertCharacter).not.toHaveBeenCalled()

    await change("#character-axis-role", "힐러")
    await submit()
    expect(insertCharacter).toHaveBeenCalledWith(expect.objectContaining({
      name: "Cleric",
      rarity: "5★",
      attributes: { element: "물", weapon: "활", role: "힐러" },
    }))
  })

  it("lists only games with an active character template in the character request form", async () => {
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "games") {
        q.order.mockResolvedValue({
          data: [
            ...games,
            { id: "game-empty", name: "Empty RPG", classification_schema: { rarities: [], axes: [] } },
            { id: "game-legacy", name: "Legacy RPG", classification_schema: { rarities: [], axes: [] } },
          ],
          error: null,
        })
      }
      if (table === "game_characters") {
        q.order.mockResolvedValue({ data: [...characters, { id: "legacy-1", game_id: "game-legacy", name: "Old", rarity: null, attributes: {} }], error: null })
      }
      return q
    })
    await openModal()
    await change("#request-kind", "character")

    const options = await optionLabels("#character-game")
    expect(options).toEqual(["게임을 선택하세요", "Sample RPG", "Legacy RPG"])
  })

  it("uses the game's character_label in the character form", async () => {
    from.mockImplementation((table: string) => {
      const q = createQuery(table)
      if (table === "games") {
        q.order.mockResolvedValue({
          data: [{ id: "game-1", name: "Sample RPG", classification_schema: { character_label: "공명자", rarities: ["5성"], axes: [] } }],
          error: null,
        })
      }
      return q
    })
    await openModal()
    await change("#request-kind", "character")
    await change("#character-game", "game-1")

    expect(document.body.querySelector('label[for="character-name"]')?.textContent).toBe("공명자 이름 *")
    expect(document.body.querySelector('label[for="character-rarity"]')?.textContent).toBe("등급 *")
  })

  describe("pickup characters and new character proposals (R52 A1)", () => {
    const click = async (el: Element) => {
      await act(async () => {
        Simulate.click(el)
      })
    }
    const pickerButton = (name: string) =>
      Array.from(document.body.querySelectorAll('[data-testid="pickup-character-picker"] button')).find((b) => b.textContent === name) as HTMLButtonElement

    async function openPickupForm(gameValue = "game-1") {
      await openModal()
      await change("#request-kind", "schedule")
      await change("#schedule-game", gameValue)
      await change("#schedule-type", "PICKUP")
    }

    it("shows the character picker for games with characters and auto-completes the title", async () => {
      await openPickupForm()

      expect(document.body.textContent).toContain("픽업 캐릭터 선택 (단일 또는 복수)")
      expect(document.body.querySelector("#pickup-image-url")).toBeNull()
      await click(pickerButton("Alice"))
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("Alice")
      await click(pickerButton("Legacy"))
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("Alice / Legacy")

      await change("#schedule-title", "내 제목")
      await click(pickerButton("Alice"))
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("내 제목")
    })

    it("submits the selected character ids in order and no image", async () => {
      await openPickupForm()
      await click(pickerButton("Legacy"))
      await click(pickerButton("Alice"))
      await change("#schedule-start-date", "2026-02-01")
      await change("#schedule-end-date", "2026-02-03")
      await submit()

      expect(insertSchedule.mock.calls[0][0]).toMatchObject({ schedule_type: "PICKUP", pickup_character_ids: ["char-2", "char-1"] })
      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("pickup_image_url")
    })

    const typeProposal = async (name: string, imageSource = "") => {
      const openButton = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "+ 새 캐릭터 제안") as HTMLElement
      await click(openButton)
      await change("#proposal-name", name)
      if (imageSource) expect(await registerImage(imageSource)).toBe(true)
      const add = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "제안 추가") as HTMLElement
      await click(add)
    }

    it("lists regular and pickup-only characters together and badges the pickup-only ones", async () => {
      await openPickupForm()

      expect(pickerButton("Guest Star")).toBeUndefined()
      const guest = Array.from(document.body.querySelectorAll('[data-testid="pickup-character-picker"] button')).find((b) => b.textContent?.startsWith("Guest Star")) as HTMLElement
      expect(guest.textContent).toContain("픽업 전용")
    })

    it("offers the picker and the proposal button even for a game without any character", async () => {
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "game_characters") q.order.mockResolvedValue({ data: [], error: null })
        return q
      })
      await openPickupForm()

      expect(document.body.textContent).toContain("등록된 캐릭터가 없습니다. 아래에서 새 캐릭터를 제안해 주세요.")
      expect(Array.from(document.body.querySelectorAll("button")).some((b) => b.textContent === "+ 새 캐릭터 제안")).toBe(true)
      expect(document.body.querySelector("#pickup-image-url")).toBeNull()
    })

    it("adds a proposal with an optional image, auto-completes the title and submits pickup_new_characters", async () => {
      await openPickupForm()
      await click(pickerButton("Alice"))
      await typeProposal("신규 캐릭터", "data:image/webp;base64,prop")
      await change("#schedule-start-date", "2026-02-01")
      await change("#schedule-end-date", "2026-02-03")

      expect(document.body.querySelector('[data-testid="pickup-proposals"]')?.textContent).toContain("신규 캐릭터")
      expect(document.body.querySelector('[data-testid="pickup-proposals"]')?.textContent).toContain("신규 제안")
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("Alice / 신규 캐릭터")
      expect(document.body.textContent).toContain("2 / 8")
      await submit()

      expect(insertSchedule.mock.calls[0][0]).toMatchObject({
        schedule_type: "PICKUP",
        pickup_character_ids: ["char-1"],
        pickup_new_characters: [{ name: "신규 캐릭터", icon_url: "data:image/webp;base64,prop" }],
      })
      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("pickup_image_url")
    })

    it("accepts a proposal without an image (icon_url null)", async () => {
      await openPickupForm()
      await typeProposal("이미지 없음")
      await change("#schedule-start-date", "2026-02-01")
      await change("#schedule-end-date", "2026-02-03")
      await submit()

      expect(insertSchedule.mock.calls[0][0]).toMatchObject({ pickup_new_characters: [{ name: "이미지 없음", icon_url: null }] })
      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("pickup_character_ids")
    })

    it("validates proposals: required name, existing name, duplicate proposal and the 8 total limit", async () => {
      await openPickupForm()
      await click(Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "+ 새 캐릭터 제안") as HTMLElement)
      const add = () => Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "제안 추가") as HTMLElement

      await click(add())
      expect(document.body.querySelector('[data-testid="pickup-proposal-form"] [role="alert"]')?.textContent).toBe("캐릭터 이름을 1~100자로 입력해 주세요.")

      await change("#proposal-name", "Alice")
      await click(add())
      expect(document.body.querySelector('[data-testid="pickup-proposal-form"] [role="alert"]')?.textContent).toBe("이미 등록된 캐릭터입니다. 목록에서 선택해 주세요.")

      await change("#proposal-name", "새로운")
      await click(add())
      await typeProposal("새로운")
      expect(document.body.querySelector('[data-testid="pickup-proposal-form"] [role="alert"]')?.textContent).toBe("이미 제안한 이름입니다.")
    })

    it("counts selected characters and proposals together against the 8 limit", async () => {
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "game_characters") {
          q.order.mockResolvedValue({
            data: Array.from({ length: 8 }, (_, index) => ({ id: `m${index}`, game_id: "game-1", name: `캐릭${index}`, rarity: null, attributes: {} })),
            error: null,
          })
        }
        return q
      })
      await openPickupForm()
      for (let index = 0; index < 7; index += 1) await click(pickerButton(`캐릭${index}`))
      await typeProposal("여덟번째")

      expect(document.body.textContent).toContain("8 / 8")
      expect(pickerButton("캐릭7").disabled).toBe(true)
      expect(document.body.textContent).toContain("합쳐서 최대 8명까지 가능합니다")
      await click(Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "+ 새 캐릭터 제안") as HTMLElement)
      await change("#proposal-name", "아홉번째")
      await click(Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "제안 추가") as HTMLElement)
      expect(document.body.querySelector('[data-testid="pickup-proposal-form"] [role="alert"]')?.textContent).toContain("합쳐서 최대 8명")
    })

    it("lets the user remove a proposal and rolls the auto title back", async () => {
      await openPickupForm()
      await typeProposal("지울 캐릭터")
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("지울 캐릭터")
      await click(document.body.querySelector('button[aria-label="지울 캐릭터 제안 취소"]') as HTMLElement)

      expect(document.body.querySelector('[data-testid="pickup-proposals"]')).toBeNull()
      expect((document.body.querySelector("#schedule-title") as HTMLInputElement).value).toBe("")
    })

    it("blocks an oversized proposal image with an image-size message (R52-REV-004)", async () => {
      await openPickupForm()
      const openButton = Array.from(document.body.querySelectorAll("button")).find((b) => b.textContent === "+ 새 캐릭터 제안") as HTMLElement
      await click(openButton)
      await change("#proposal-name", "큰 이미지")
      expect(await registerImage(`data:image/webp;base64,${"A".repeat(150_000)}`)).toBe(false)

      expect(imageDialog()?.querySelector('[role="alert"]')?.textContent).toContain("이미지 용량이 너무 큽니다")
      expect(document.body.querySelector('[data-testid="pickup-proposals"]')).toBeNull()
    })

    it("excludes pickup-only characters from character UPDATE targets and from the supported-game count", async () => {
      await openModal()
      await change("#request-kind", "character")
      await change("#character-request-mode", "UPDATE")
      await change("#character-game", "game-1")

      const options = await optionLabels("#target-character")
      expect(options).toEqual(["캐릭터를 선택하세요", "Alice", "Legacy"])
    })

    it("treats a game with only pickup-only characters as having no character template", async () => {
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "games") q.order.mockResolvedValue({ data: [{ id: "game-x", name: "Pickup Only RPG", classification_schema: { rarities: [], axes: [] } }], error: null })
        if (table === "game_characters") q.order.mockResolvedValue({ data: [{ id: "x1", game_id: "game-x", name: "Guest", rarity: null, attributes: {}, is_pickup_only: true }], error: null })
        return q
      })
      await openModal()
      await change("#request-kind", "character")

      expect(await optionLabels("#character-game")).toEqual(["게임을 선택하세요"])
      expect(document.body.textContent).toContain("관리자가 캐릭터 템플릿을 만든 게임이 아직 없어")
    })

    it("falls back to a catalog query without is_pickup_only when the column is missing (D-08)", async () => {
      const selects: string[] = []
      from.mockImplementation((table: string) => {
        const q = createQuery(table)
        if (table === "game_characters") {
          q.select.mockImplementation((columns: string) => {
            selects.push(columns)
            q.order.mockResolvedValue(columns.includes("is_pickup_only")
              ? { data: null, error: { code: "42703", message: "no column" } }
              : { data: characters, error: null })
            return q
          })
        }
        return q
      })
      await openPickupForm()

      expect(selects.some((columns) => columns.includes("is_pickup_only"))).toBe(true)
      expect(selects.some((columns) => !columns.includes("is_pickup_only"))).toBe(true)
      expect(pickerButton("Alice")).toBeDefined()
    })

    it("blocks an oversized character request icon before the database is called", async () => {
      await openModal()
      await change("#request-kind", "character")
      await change("#character-game", "game-1")
      await change("#character-name", "큰 아이콘")
      await change("#character-rarity", "5★")
      await change("#character-axis-element", "불")
      expect(await registerImage(`data:image/webp;base64,${"A".repeat(150_000)}`)).toBe(false)

      expect(imageDialog()?.querySelector('[role="alert"]')?.textContent).toContain("이미지 용량이 너무 큽니다")
      expect(insertCharacter).not.toHaveBeenCalled()
    })

    it("clears the original pickup characters on an edit request when the user removes them", async () => {
      await openModal()
      await change("#request-kind", "schedule")
      await change("#request-mode", "EDIT")
      await change("#schedule-game", "game-1")
      await change("#target-schedule", "schedule-2")
      await act(async () => Promise.resolve())

      expect(pickerButton("Alice")).toBeDefined()
      await submit()
      expect(insertSchedule.mock.calls[0][0]).not.toHaveProperty("pickup_character_ids")
    })

    it("shows the R52 guidance when a pickup submission fails with a migration or trigger error", async () => {
      insertSchedule.mockResolvedValue({ error: { code: "P0001", message: "픽업 캐릭터는 같은 게임의 카탈로그에 있어야 합니다." } })
      await openPickupForm()
      await click(pickerButton("Alice"))
      await change("#schedule-start-date", "2026-02-01")
      await change("#schedule-end-date", "2026-02-03")
      await submit()

      expect(document.body.textContent).toContain("R52 마이그레이션이 적용되지 않았거나 픽업 캐릭터 조건")
    })
  })

  describe("기타 건의 (R84)", () => {
    const selectKind = async () => {
      await openModal()
      await change("#request-kind", "feedback")
    }

    it("offers 기타 건의 and submits category, title and content for the authenticated user", async () => {
      await selectKind()
      expect(await optionLabels("#request-kind")).toContain("기타 건의")
      await change("#feedback-category", "오류 신고")
      await change("#feedback-title", " 달력이 안 열림 ")
      await change("#feedback-content", " 모바일에서 달력이 열리지 않습니다. ")
      await submit()

      expect(insertFeedback).toHaveBeenCalledWith({
        user_id: "authenticated-user",
        category: "오류 신고",
        title: "달력이 안 열림",
        content: "모바일에서 달력이 열리지 않습니다.",
      })
      expect(document.body.textContent).toContain("요청을 제출했습니다.")
      expect((document.body.querySelector("#feedback-title") as HTMLInputElement).value).toBe("")
      expect((document.body.querySelector("#feedback-category") as HTMLSelectElement).value).toBe("기능 제안")
    })

    it("rejects an empty title or empty content before inserting", async () => {
      await selectKind()
      await change("#feedback-content", "내용")
      await submit()
      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("건의 제목")

      await change("#feedback-title", "제목")
      await change("#feedback-content", "   ")
      await submit()
      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("건의 내용")
      expect(insertFeedback).not.toHaveBeenCalled()
    })

    it("limits the title to 100 and the content to 2000 characters", async () => {
      await selectKind()
      expect((document.body.querySelector("#feedback-title") as HTMLInputElement).maxLength).toBe(100)
      expect((document.body.querySelector("#feedback-content") as HTMLTextAreaElement).maxLength).toBe(2000)
    })

    it("shows the migration hint when the table is missing and a generic error otherwise", async () => {
      await selectKind()
      await change("#feedback-title", "제목")
      await change("#feedback-content", "내용")
      insertFeedback.mockResolvedValueOnce({ error: { code: "42P01", message: "missing" } })
      await submit()
      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("R84 마이그레이션")

      insertFeedback.mockResolvedValueOnce({ error: { message: "RLS denied" } })
      await submit()
      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("건의를 저장하지 못했습니다.")
    })

    it("shows the user's feedback in the 내 요청 tab with status and the admin answer", async () => {
      feedbackResult.current = {
        data: [
          { id: "f1", category: "기능 제안", title: "다크 모드", content: "다크 모드가 필요함", request_status: "ANSWERED", admin_answer: "다음 버전에 반영함" },
          { id: "f2", category: "기타", title: "문의", content: "대기 중 건의", request_status: "PENDING", admin_answer: null },
          { id: "f3", category: "오류 신고", title: "종료 건", content: "중복 신고", request_status: "CLOSED", admin_answer: null },
        ],
        error: null,
      }
      await openModal()
      const historyTab = Array.from(document.body.querySelectorAll('[role="tab"]')).find((tab) => tab.textContent === "내 요청") as HTMLElement
      await act(async () => {
        Simulate.mouseDown(historyTab, { button: 0, ctrlKey: false })
        Simulate.click(historyTab)
      })

      const items = Array.from(document.body.querySelectorAll('[data-testid="feedback-history-item"]'))
      expect(items).toHaveLength(3)
      expect(items[0].textContent).toContain("건의 · 기능 제안: 다크 모드")
      expect(items[0].textContent).toContain("답변 완료")
      expect(items[0].textContent).toContain("관리자 답변: 다음 버전에 반영함")
      expect(items[1].textContent).toContain("검토 대기")
      expect(items[1].textContent).not.toContain("관리자 답변")
      expect(items[2].textContent).toContain("종료")
      expect(document.body.textContent).not.toContain("제출한 요청이 없습니다.")
    })

    it("treats a missing feedback table as an empty history without an error", async () => {
      feedbackResult.current = { data: [], error: { code: "PGRST205", message: "missing" } }
      await openModal()
      const historyTab = Array.from(document.body.querySelectorAll('[role="tab"]')).find((tab) => tab.textContent === "내 요청") as HTMLElement
      await act(async () => {
        Simulate.mouseDown(historyTab, { button: 0, ctrlKey: false })
        Simulate.click(historyTab)
      })

      expect(document.body.querySelector('[role="alert"]')).toBeNull()
      expect(document.body.textContent).toContain("제출한 요청이 없습니다.")
    })

    it("shows KST daily remaining count and disables submit at 3 feedback requests without affecting game requests (R120-C)", async () => {
      const kstNowIso = new Date().toISOString()
      feedbackResult.current = {
        data: [
          { id: "f1", category: "기능 제안", title: "1", content: "1", request_status: "PENDING", admin_answer: null, created_at: kstNowIso },
          { id: "f2", category: "오류 신고", title: "2", content: "2", request_status: "ANSWERED", admin_answer: "답변", created_at: kstNowIso },
          { id: "f3", category: "기타", title: "3", content: "3", request_status: "CLOSED", admin_answer: null, created_at: kstNowIso },
        ],
        error: null,
      }
      await selectKind()

      const banner = document.body.querySelector('[data-testid="feedback-daily-limit-banner"]')
      expect(banner?.textContent).toContain("오늘 남은 건의 횟수: 0 / 3건")
      expect(banner?.textContent).toContain("오늘 등록 가능한 건의 횟수(3건)를 모두 사용했습니다.")
      const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement
      expect(submitBtn.disabled).toBe(true)

      await change("#request-kind", "game")
      expect((document.body.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false)
    })
  })

  it("surfaces database submission failures", async () => {
    await openModal()
    await change("#game-name", "New Game")
    insertGame.mockResolvedValue({ error: { message: "RLS denied" } })
    await submit()

    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("요청을 저장하지 못했습니다.")
    expect(document.body.textContent).not.toContain("요청을 제출했습니다.")
  })
})