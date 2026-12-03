import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CustomSelect } from "./custom-select"
import { DatePicker } from "./date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./dialog"
import { TimePicker } from "./time-picker"

// R130A-REV-001: Radix Dialog locks scrolling with react-remove-scroll, whose document-level wheel/touchmove listeners call
// preventDefault() for events raised inside a portal that is not part of the Dialog's DOM shard. The floating popovers
// (CustomSelect listbox, DatePicker calendar, TimePicker columns) render into document.body, so their own scrolling must not
// reach that listener.

function makeScrollable(element: HTMLElement) {
  element.style.overflowY = "auto"
  Object.defineProperty(element, "scrollHeight", { configurable: true, value: 600 })
  Object.defineProperty(element, "clientHeight", { configurable: true, value: 200 })
  Object.defineProperty(element, "scrollTop", { configurable: true, writable: true, value: 100 })
}

function wheelIsPrevented(element: HTMLElement): boolean {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 60 })
  element.dispatchEvent(event)
  return event.defaultPrevented
}

function touchEvent(type: "touchstart" | "touchmove", y: number): Event {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const touch = [{ clientX: 10, clientY: y, target: null }]
  Object.defineProperty(event, "touches", { value: touch })
  Object.defineProperty(event, "changedTouches", { value: touch })
  return event
}

function touchMoveIsPrevented(element: HTMLElement): boolean {
  element.dispatchEvent(touchEvent("touchstart", 100))
  const move = touchEvent("touchmove", 60)
  element.dispatchEvent(move)
  return move.defaultPrevented
}

function ModalShell({ children }: { children: React.ReactNode }) {
  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>스크롤 시험</DialogTitle>
          <DialogDescription>포털 팝오버 스크롤을 확인합니다.</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

describe("floating portal popovers inside a Radix Dialog (R130A-REV-001)", () => {
  it("harness: a scrollable element inside DialogContent is not prevented, so the Dialog lock itself does not block normal scrolling", () => {
    render(
      <ModalShell>
        <div data-testid="inner-scroll">목록</div>
      </ModalShell>,
    )
    const inner = screen.getByTestId("inner-scroll")
    makeScrollable(inner)
    expect(wheelIsPrevented(inner)).toBe(false)
    expect(touchMoveIsPrevented(inner)).toBe(false)
  })

  it("CustomSelect listbox: wheel and touch scrolling are not prevented by the Dialog scroll lock", () => {
    render(
      <ModalShell>
        <CustomSelect aria-label="게임">
          {Array.from({ length: 12 }, (_, index) => (
            <option key={index} value={`g${index}`}>{`게임 ${index}`}</option>
          ))}
        </CustomSelect>
      </ModalShell>,
    )
    fireEvent.click(screen.getByRole("combobox", { name: "게임" }))
    const listbox = screen.getByRole("listbox")
    makeScrollable(listbox)

    expect(wheelIsPrevented(listbox)).toBe(false)
    expect(touchMoveIsPrevented(listbox)).toBe(false)
    // an option inside the list scrolls the list, so events raised on options must pass as well
    const option = within(listbox).getAllByRole("option")[3]
    expect(wheelIsPrevented(option)).toBe(false)
  })

  it("DatePicker calendar popover: wheel and touch scrolling are not prevented by the Dialog scroll lock", () => {
    render(
      <ModalShell>
        <DatePicker aria-label="결제일" value="2026-12-02" onValueChange={() => undefined} />
      </ModalShell>,
    )
    fireEvent.click(screen.getByRole("button", { name: /달력|날짜/ }))
    const popover = screen.getByRole("dialog", { name: "날짜 선택" })
    makeScrollable(popover)

    expect(wheelIsPrevented(popover)).toBe(false)
    expect(touchMoveIsPrevented(popover)).toBe(false)
  })

  it("TimePicker hour and minute columns: wheel and touch scrolling are not prevented by the Dialog scroll lock", () => {
    render(
      <ModalShell>
        <TimePicker aria-label="시작 시각" value="11:00" onValueChange={() => undefined} />
      </ModalShell>,
    )
    fireEvent.click(screen.getByRole("button", { name: /시계|시각 선택/ }))
    const popover = screen.getByRole("dialog", { name: "시각 선택" })
    const column = popover.querySelector<HTMLElement>(".overflow-y-auto") ?? popover
    makeScrollable(column)

    expect(wheelIsPrevented(column)).toBe(false)
    expect(touchMoveIsPrevented(column)).toBe(false)
  })

  it("without a Dialog the popovers are never prevented (control)", () => {
    render(
      <CustomSelect aria-label="게임">
        <option value="a">A</option>
        <option value="b">B</option>
      </CustomSelect>,
    )
    fireEvent.click(screen.getByRole("combobox", { name: "게임" }))
    const listbox = screen.getByRole("listbox")
    makeScrollable(listbox)
    expect(wheelIsPrevented(listbox)).toBe(false)
  })

  it("anchors upward popovers via bottom and detects offscreen triggers", async () => {
    const { computeFloatingPopoverPosition, isAnchorOffscreen } = await import("@/components/ui/floating-portal-scroll-guard")
    const originalHeight = window.innerHeight
    Object.defineProperty(window, "innerHeight", { value: 768, configurable: true })

    const el = document.createElement("button")
    el.getBoundingClientRect = () => ({ top: 680, bottom: 716, left: 20, right: 220, width: 200, height: 36 } as DOMRect)
    const bottomOnly = computeFloatingPopoverPosition(el, { desiredHeight: 260, placement: "bottom" })
    expect(bottomOnly.top).toBe(716 + 4)
    expect(bottomOnly.bottom).toBeUndefined()

    const autoPos = computeFloatingPopoverPosition(el, { desiredHeight: 260 })
    expect(autoPos.top).toBeUndefined()
    expect(autoPos.bottom).toBe(768 - 680 + 4)
    expect(isAnchorOffscreen(el)).toBe(false)

    el.getBoundingClientRect = () => ({ top: -40, bottom: -4, left: 20, right: 220, width: 200, height: 36 } as DOMRect)
    expect(isAnchorOffscreen(el)).toBe(true)

    Object.defineProperty(window, "innerHeight", { value: originalHeight, configurable: true })
  })
})
