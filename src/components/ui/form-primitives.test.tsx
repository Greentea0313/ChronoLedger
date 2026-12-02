import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { Checkbox } from "./checkbox"
import { ConfirmDialog } from "./confirm-dialog"
import { FileUploadField } from "./file-upload-field"
import { Slider } from "./slider"

describe("Checkbox", () => {
  it("preserves real checkbox semantics, label htmlFor association, and toggle behavior", () => {
    const onChange = vi.fn()
    function Harness() {
      const [checked, setChecked] = useState(false)
      return (
        <div>
          <Checkbox
            id="agree-check"
            checked={checked}
            onChange={(event) => {
              onChange(event.target.checked)
              setChecked(event.target.checked)
            }}
          />
          <label htmlFor="agree-check">알림 수신 동의</label>
        </div>
      )
    }

    render(<Harness />)
    const box = screen.getByLabelText("알림 수신 동의") as HTMLInputElement
    expect(box.type).toBe("checkbox")
    expect(box.checked).toBe(false)

    fireEvent.click(box)
    expect(onChange).toHaveBeenCalledWith(true)
    expect(box.checked).toBe(true)
  })
})

describe("Slider", () => {
  it("applies .gachanote-slider class and computes --slider-progress CSS variable", () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <Slider aria-label="배경 밝기" min={20} max={100} value={60} onChange={onChange} />,
    )

    const slider = screen.getByRole("slider", { name: "배경 밝기" }) as HTMLInputElement
    expect(slider.className).toContain("gachanote-slider")
    expect(slider.style.getPropertyValue("--slider-progress")).toBe("50%")

    rerender(<Slider aria-label="배경 밝기" min={20} max={100} value={100} onChange={onChange} />)
    expect(slider.style.getPropertyValue("--slider-progress")).toBe("100%")

    fireEvent.change(slider, { target: { value: "80" } })
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})

describe("FileUploadField", () => {
  it("keeps hidden file input compatible with fireEvent.change, shows filename, and resets on inputKey change", () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <FileUploadField
        aria-label="이미지 파일"
        accept="image/png,image/webp"
        inputKey={0}
        onChange={onChange}
      />,
    )

    const fileInput = screen.getByLabelText("이미지 파일") as HTMLInputElement
    expect(fileInput.type).toBe("file")
    expect(fileInput.accept).toBe("image/png,image/webp")
    expect(screen.getByText("선택된 파일 없음")).toBeTruthy()

    const clickSpy = vi.spyOn(fileInput, "click")
    fireEvent.click(screen.getByRole("button", { name: "파일 선택" }))
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const file = new File(["img"], "banner.png", { type: "image/png" })
    fireEvent.change(fileInput, { target: { files: [file] } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByText("banner.png")).toBeTruthy()

    rerender(
      <FileUploadField
        aria-label="이미지 파일"
        accept="image/png,image/webp"
        inputKey={1}
        onChange={onChange}
      />,
    )
    expect(screen.getByLabelText("이미지 파일")).not.toBe(fileInput)
    expect(screen.getByText("선택된 파일 없음")).toBeTruthy()
  })
})

describe("ConfirmDialog", () => {
  it("supports confirm mode with async onConfirm, danger variant, and multiline description", async () => {
    const onConfirm = vi.fn(async () => undefined)
    const onCancel = vi.fn()

    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          mode="confirm"
          variant="danger"
          title="데이터 삭제"
          description={"정말 삭제하시겠습니까?\n복구할 수 없습니다."}
          confirmLabel="삭제"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )
    }

    render(<Harness />)
    expect(screen.getByText("데이터 삭제")).toBeTruthy()
    expect(screen.getByText(/정말 삭제하시겠습니까/)).toBeTruthy()
    expect(screen.getByRole("button", { name: "취소" })).toBeTruthy()

    const confirmBtn = screen.getByRole("button", { name: "삭제" })
    expect(confirmBtn.className).toContain("bg-danger")

    fireEvent.click(confirmBtn)
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByText("데이터 삭제")).toBeNull())
    expect(onCancel).not.toHaveBeenCalled()
  })

  it("calls onCancel and closes when cancel button is clicked", () => {
    const onCancel = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="취소 테스트"
          description="취소 확인"
          onCancel={onCancel}
        />
      )
    }

    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "취소" }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(screen.queryByText("취소 테스트")).toBeNull()
  })

  it("renders a single confirm button in alert mode", async () => {
    const onConfirm = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          mode="alert"
          title="안내"
          description="처리가 완료되었습니다."
          onConfirm={onConfirm}
        />
      )
    }

    render(<Harness />)
    expect(screen.queryByRole("button", { name: "취소" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "확인" }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByText("안내")).toBeNull())
  })
})
