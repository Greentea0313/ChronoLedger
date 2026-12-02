import { fireEvent, render, screen, within } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { CustomSelect } from "./custom-select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./dialog"

describe("CustomSelect", () => {
  it("parses <option> and <optgroup> JSX children, supports empty string value, and selects via click", () => {
    const onChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState("")
      return (
        <div>
          <label htmlFor="game-select">게임 선택</label>
          <CustomSelect
            id="game-select"
            name="game"
            value={value}
            onChange={(event) => {
              onChange(event.target.value, event.target.name)
              setValue(event.target.value)
            }}
          >
            <option value="">전체 게임</option>
            <optgroup label="호요버스">
              <option value="genshin">원신</option>
              <option value="starrail">붕괴: 스타레일</option>
            </optgroup>
            <optgroup label="비활성" disabled>
              <option value="archived">종료 게임</option>
            </optgroup>
          </CustomSelect>
        </div>
      )
    }

    render(<Harness />)
    const trigger = screen.getByLabelText("게임 선택") as HTMLButtonElement
    expect(trigger.getAttribute("role")).toBe("combobox")
    expect(trigger.value).toBe("")
    expect(trigger.textContent).toContain("전체 게임")

    fireEvent.click(trigger)
    const listbox = screen.getByRole("listbox")
    expect(listbox.getAttribute("data-gachanote-floating-portal")).toBe("true")
    expect(within(listbox).getByText("호요버스")).toBeTruthy()

    const disabledOpt = within(listbox).getByRole("option", { name: "종료 게임" }) as HTMLButtonElement
    expect(disabledOpt.disabled).toBe(true)

    fireEvent.click(within(listbox).getByRole("option", { name: "붕괴: 스타레일" }))
    expect(screen.queryByRole("listbox")).toBeNull()
    expect(onChange).toHaveBeenCalledWith("starrail", "game")
    expect(trigger.value).toBe("starrail")
    expect(trigger.textContent).toContain("붕괴: 스타레일")
  })

  it("supports options array prop and keyboard navigation skipping disabled items", () => {
    const onValueChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState("a")
      return (
        <CustomSelect
          aria-label="카테고리"
          value={value}
          onValueChange={(next) => {
            onValueChange(next)
            setValue(next)
          }}
          options={[
            { value: "a", label: "항목 A" },
            { value: "b", label: "항목 B", disabled: true },
            { value: "c", label: "항목 C" },
          ]}
        />
      )
    }

    render(<Harness />)
    const trigger = screen.getByRole("combobox", { name: "카테고리" })

    fireEvent.keyDown(trigger, { key: "ArrowDown" })
    expect(screen.getByRole("listbox")).toBeTruthy()

    // Initial active is index 0 ("a"); ArrowDown skips disabled "b" and lands on "c".
    fireEvent.keyDown(document, { key: "ArrowDown" })
    fireEvent.keyDown(document, { key: "Enter" })

    expect(onValueChange).toHaveBeenCalledWith("c")
    expect(trigger.textContent).toContain("항목 C")
    expect(screen.queryByRole("listbox")).toBeNull()
  })

  it("supports native fireEvent.change on the trigger for existing test compatibility", () => {
    const onChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState("normal")
      return (
        <div>
          <label htmlFor="tier-select">구분</label>
          <CustomSelect
            id="tier-select"
            value={value}
            onChange={(event) => {
              onChange(event.target.value)
              setValue(event.target.value)
            }}
          >
            <option value="normal">일반</option>
            <option value="planned">예정</option>
          </CustomSelect>
        </div>
      )
    }

    render(<Harness />)
    const trigger = screen.getByLabelText("구분") as HTMLButtonElement
    fireEvent.change(trigger, { target: { value: "planned" } })

    expect(onChange).toHaveBeenCalledWith("planned")
    expect(trigger.value).toBe("planned")
    expect(trigger.textContent).toContain("예정")
  })

  it("does not close parent Radix Dialog when clicking options or pressing Escape while listbox is open (130A-2)", () => {
    function ModalHarness() {
      const [dialogOpen, setDialogOpen] = useState(true)
      const [selected, setSelected] = useState("krw")
      return (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent data-testid="parent-dialog">
            <DialogHeader>
              <DialogTitle>결제 통화 설정</DialogTitle>
              <DialogDescription>통화를 선택합니다.</DialogDescription>
            </DialogHeader>
            <CustomSelect
              aria-label="통화"
              value={selected}
              onValueChange={setSelected}
            >
              <option value="krw">KRW</option>
              <option value="usd">USD</option>
            </CustomSelect>
          </DialogContent>
        </Dialog>
      )
    }

    render(<ModalHarness />)
    const trigger = screen.getByRole("combobox", { name: "통화" })

    // Open listbox and select an option inside the floating portal.
    fireEvent.click(trigger)
    const usdOption = within(screen.getByRole("listbox")).getByRole("option", { name: "USD" })
    fireEvent.pointerDown(usdOption)
    fireEvent.mouseDown(usdOption)
    fireEvent.click(usdOption)

    expect(screen.getByTestId("parent-dialog")).toBeTruthy()
    expect(screen.queryByRole("listbox")).toBeNull()
    expect(trigger.textContent).toContain("USD")

    // Re-open listbox and press Escape: closes ONLY the listbox and keeps parent Dialog open.
    fireEvent.click(trigger)
    expect(screen.getByRole("listbox")).toBeTruthy()

    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("listbox")).toBeNull()
    expect(screen.getByTestId("parent-dialog")).toBeTruthy()
    expect(document.activeElement).toBe(trigger)

    // Pressing Escape again while no floating portal is open closes the Dialog.
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByTestId("parent-dialog")).toBeNull()
  })
})
