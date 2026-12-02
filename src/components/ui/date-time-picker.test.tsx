import { fireEvent, render, screen, within } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { DatePicker, isValidIsoDate } from "./date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./dialog"
import { TimePicker, isValidTimeString } from "./time-picker"

describe("DatePicker", () => {
  it("validates ISO calendar dates including leap years", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true)
    expect(isValidIsoDate("2025-02-29")).toBe(false)
    expect(isValidIsoDate("2026-04-31")).toBe(false)
    expect(isValidIsoDate("2026-13-01")).toBe(false)
    expect(isValidIsoDate("2026-5-1")).toBe(false)
  })

  it("renders type='text', supports direct typing, reverts invalid input on blur, and enforces min/max", () => {
    const onChange = vi.fn()
    function Harness() {
      const [date, setDate] = useState("2026-05-10")
      return (
        <div>
          <label htmlFor="start-date">시작일</label>
          <DatePicker
            id="start-date"
            name="startDate"
            value={date}
            min="2026-05-05"
            max="2026-05-20"
            onChange={(event) => {
              onChange(event.target.value, event.target.name)
              setDate(event.target.value)
            }}
          />
        </div>
      )
    }

    render(<Harness />)
    const input = screen.getByLabelText("시작일") as HTMLInputElement
    expect(input.type).toBe("text")
    expect(input.value).toBe("2026-05-10")

    // Valid in-range direct typing updates immediately.
    fireEvent.change(input, { target: { value: "2026-05-15" } })
    expect(onChange).toHaveBeenCalledWith("2026-05-15", "startDate")
    expect(input.value).toBe("2026-05-15")

    // Out-of-range typing is rejected and reverts on blur.
    onChange.mockClear()
    fireEvent.change(input, { target: { value: "2026-05-25" } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(input.value).toBe("2026-05-15")

    // Invalid calendar date reverts on blur.
    fireEvent.change(input, { target: { value: "2026-02-30" } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(input.value).toBe("2026-05-15")

    // Calendar popover disables out-of-range days and selects valid days.
    fireEvent.click(screen.getByRole("button", { name: "달력 열기" }))
    const popover = screen.getByRole("dialog", { name: "날짜 선택" })
    expect(popover.getAttribute("data-gachanote-floating-portal")).toBe("true")
    expect((within(popover).getByRole("button", { name: "2026-05-04" }) as HTMLButtonElement).disabled).toBe(true)
    expect((within(popover).getByRole("button", { name: "2026-05-21" }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(within(popover).getByRole("button", { name: "2026-05-18" }))
    expect(onChange).toHaveBeenCalledWith("2026-05-18", "startDate")
    expect(screen.queryByRole("dialog", { name: "날짜 선택" })).toBeNull()
  })

  it("supports month navigation and clear button when not required", () => {
    function Harness() {
      const [date, setDate] = useState("2026-12-10")
      return <DatePicker aria-label="일정 날짜" value={date} onValueChange={setDate} />
    }

    render(<Harness />)
    const input = screen.getByLabelText("일정 날짜") as HTMLInputElement
    fireEvent.click(screen.getByRole("button", { name: "달력 열기" }))
    const popover = screen.getByRole("dialog", { name: "날짜 선택" })
    expect(within(popover).getByText("2026년 12월")).toBeTruthy()

    fireEvent.click(within(popover).getByRole("button", { name: "다음 달" }))
    expect(within(popover).getByText("2027년 1월")).toBeTruthy()

    fireEvent.click(within(popover).getByRole("button", { name: "이전 달" }))
    expect(within(popover).getByText("2026년 12월")).toBeTruthy()

    fireEvent.click(within(popover).getByRole("button", { name: "지우기" }))
    expect(input.value).toBe("")
    expect(screen.queryByRole("dialog", { name: "날짜 선택" })).toBeNull()
  })

  it("keeps parent Radix Dialog open when picking a date or pressing Escape on calendar popover (130A-2)", () => {
    function ModalHarness() {
      const [open, setOpen] = useState(true)
      const [date, setDate] = useState("2026-06-01")
      return (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent data-testid="date-parent-dialog">
            <DialogHeader>
              <DialogTitle>지출 등록</DialogTitle>
              <DialogDescription>결제일을 선택합니다.</DialogDescription>
            </DialogHeader>
            <DatePicker aria-label="결제일" value={date} onValueChange={setDate} />
          </DialogContent>
        </Dialog>
      )
    }

    render(<ModalHarness />)
    const input = screen.getByLabelText("결제일") as HTMLInputElement

    fireEvent.click(screen.getByRole("button", { name: "달력 열기" }))
    const popover = screen.getByRole("dialog", { name: "날짜 선택" })
    const dayBtn = within(popover).getByRole("button", { name: "2026-06-12" })
    fireEvent.pointerDown(dayBtn)
    fireEvent.mouseDown(dayBtn)
    fireEvent.click(dayBtn)

    expect(screen.getByTestId("date-parent-dialog")).toBeTruthy()
    expect(screen.queryByRole("dialog", { name: "날짜 선택" })).toBeNull()
    expect(input.value).toBe("2026-06-12")

    // Re-open calendar and press Escape: closes ONLY calendar, keeps Dialog open.
    fireEvent.click(screen.getByRole("button", { name: "달력 열기" }))
    expect(screen.getByRole("dialog", { name: "날짜 선택" })).toBeTruthy()

    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("dialog", { name: "날짜 선택" })).toBeNull()
    expect(screen.getByTestId("date-parent-dialog")).toBeTruthy()
    expect(document.activeElement).toBe(input)
  })
})

describe("TimePicker", () => {
  it("validates 24-hour HH:MM strings", () => {
    expect(isValidTimeString("00:00")).toBe(true)
    expect(isValidTimeString("23:59")).toBe(true)
    expect(isValidTimeString("24:00")).toBe(false)
    expect(isValidTimeString("12:60")).toBe(false)
    expect(isValidTimeString("9:00")).toBe(false)
  })

  it("renders type='text', supports direct typing, reverts invalid time on blur, and selects via popover", () => {
    const onChange = vi.fn()
    function Harness() {
      const [time, setTime] = useState("10:00")
      return (
        <div>
          <label htmlFor="start-time">시작 시각</label>
          <TimePicker
            id="start-time"
            name="startTime"
            value={time}
            onChange={(event) => {
              onChange(event.target.value, event.target.name)
              setTime(event.target.value)
            }}
          />
        </div>
      )
    }

    render(<Harness />)
    const input = screen.getByLabelText("시작 시각") as HTMLInputElement
    expect(input.type).toBe("text")
    expect(input.value).toBe("10:00")

    fireEvent.change(input, { target: { value: "14:45" } })
    expect(onChange).toHaveBeenCalledWith("14:45", "startTime")

    onChange.mockClear()
    fireEvent.change(input, { target: { value: "25:99" } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(input.value).toBe("14:45")

    fireEvent.click(screen.getByRole("button", { name: "시각 선택 열기" }))
    const popover = screen.getByRole("dialog", { name: "시각 선택" })
    expect(popover.getAttribute("data-gachanote-floating-portal")).toBe("true")

    const hourList = within(popover).getByRole("listbox", { name: "시 선택" })
    fireEvent.click(within(hourList).getByRole("option", { name: "18" }))
    fireEvent.click(within(popover).getByRole("button", { name: "30분" }))
    fireEvent.click(within(popover).getByRole("button", { name: "확인" }))

    expect(input.value).toBe("18:30")
    expect(screen.queryByRole("dialog", { name: "시각 선택" })).toBeNull()
  })

  it("keeps parent Radix Dialog open when selecting time or pressing Escape on time popover (130A-2)", () => {
    function ModalHarness() {
      const [open, setOpen] = useState(true)
      const [time, setTime] = useState("11:00")
      return (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent data-testid="time-parent-dialog">
            <DialogHeader>
              <DialogTitle>일정 등록</DialogTitle>
              <DialogDescription>시각을 선택합니다.</DialogDescription>
            </DialogHeader>
            <TimePicker aria-label="일정 시각" value={time} onValueChange={setTime} />
          </DialogContent>
        </Dialog>
      )
    }

    render(<ModalHarness />)
    const input = screen.getByLabelText("일정 시각") as HTMLInputElement

    fireEvent.click(screen.getByRole("button", { name: "시각 선택 열기" }))
    const popover = screen.getByRole("dialog", { name: "시각 선택" })
    const minuteList = within(popover).getByRole("listbox", { name: "분 선택" })
    const minOption = within(minuteList).getByRole("option", { name: "15" })
    fireEvent.pointerDown(minOption)
    fireEvent.mouseDown(minOption)
    fireEvent.click(minOption)

    expect(screen.getByTestId("time-parent-dialog")).toBeTruthy()
    expect(input.value).toBe("11:15")

    // Pressing Escape closes ONLY the time popover and returns focus to the input.
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("dialog", { name: "시각 선택" })).toBeNull()
    expect(screen.getByTestId("time-parent-dialog")).toBeTruthy()
    expect(document.activeElement).toBe(input)
  })
})
