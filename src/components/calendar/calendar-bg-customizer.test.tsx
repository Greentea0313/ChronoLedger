import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CalendarBgCustomizer } from "./calendar-bg-customizer"

describe("CalendarBgCustomizer", () => {
  it("배경 커스텀 설정 버튼 클릭 시 컨트롤 패널이 열리고 배경 투명도/타일 투명도/블러/초기화 동작이 정상 호출된다", () => {
    const onUploadBlob = vi.fn()
    const onChangeOpacity = vi.fn()
    const onChangeTileOpacity = vi.fn()
    const onChangeBlur = vi.fn()
    const onReset = vi.fn()

    render(
      <CalendarBgCustomizer
        hasCustomImage={true}
        opacity={30}
        tileOpacity={20}
        blur="LOW"
        onUploadBlob={onUploadBlob}
        onChangeOpacity={onChangeOpacity}
        onChangeTileOpacity={onChangeTileOpacity}
        onChangeBlur={onChangeBlur}
        onReset={onReset}
      />,
    )

    // 커스텀 이미지 활성화 표시 점 확인
    expect(screen.getByTestId("calendar-bg-active-dot")).toBeTruthy()

    const triggerBtn = screen.getByRole("button", { name: "배경 커스텀 설정" })
    fireEvent.click(triggerBtn)

    // 패널 오픈 확인
    expect(screen.getByRole("dialog", { name: "배경 커스텀 설정 패널" })).toBeTruthy()
    expect(screen.getByText("배경 이미지 변경")).toBeTruthy()

    // 배경 투명도 슬라이더 (10% ~ 90% 상한 검증)
    const slider = screen.getByLabelText("배경 투명도 조절") as HTMLInputElement
    expect(slider.min).toBe("10")
    expect(slider.max).toBe("90")
    expect(slider.value).toBe("30")

    fireEvent.change(slider, { target: { value: "45" } })
    expect(onChangeOpacity).toHaveBeenCalledWith(45)

    // 날짜 타일 투명도 슬라이더 (0% ~ 90% 검증)
    const tileSlider = screen.getByLabelText("날짜 타일 투명도 조절") as HTMLInputElement
    expect(tileSlider.min).toBe("0")
    expect(tileSlider.max).toBe("90")
    expect(tileSlider.value).toBe("20")

    fireEvent.change(tileSlider, { target: { value: "50" } })
    expect(onChangeTileOpacity).toHaveBeenCalledWith(50)

    // 블러 단계 토글 버튼 검증 (Off / 약함 / 보통)
    const mediumBlurBtn = screen.getByRole("button", { name: "보통" })
    fireEvent.click(mediumBlurBtn)
    expect(onChangeBlur).toHaveBeenCalledWith("MEDIUM")

    // 기본 배경 초기화 버튼 클릭
    const resetBtn = screen.getByRole("button", { name: "기본 배경 초기화" })
    fireEvent.click(resetBtn)
    expect(onReset).toHaveBeenCalledTimes(1)

    // Escape 키로 패널 닫기
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("dialog", { name: "배경 커스텀 설정 패널" })).toBeNull()
  })

  it("모바일에서는 패널을 버튼 왼쪽 기준으로 펼쳐 화면 좌측 바깥으로 잘리지 않고, sm 이상에서는 오른쪽 기준으로 정렬한다", () => {
    render(
      <CalendarBgCustomizer
        hasCustomImage={false}
        opacity={40}
        tileOpacity={15}
        blur="OFF"
        onUploadBlob={vi.fn()}
        onChangeOpacity={vi.fn()}
        onChangeTileOpacity={vi.fn()}
        onChangeBlur={vi.fn()}
        onReset={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "배경 커스텀 설정" }))
    const panel = screen.getByRole("dialog", { name: "배경 커스텀 설정 패널" })

    expect(panel.className).toContain("left-0")
    expect(panel.className).toContain("sm:left-auto")
    expect(panel.className).toContain("sm:right-0")
    expect(panel.className).not.toMatch(/(^|\s)right-0(\s|$)/)
    expect(panel.className).toContain("max-w-[calc(100vw-2rem)]")
  })

  it("배경 파일 입력이 GIF 형식을 허용한다 (R122)", () => {
    render(
      <CalendarBgCustomizer
        hasCustomImage={false}
        opacity={40}
        tileOpacity={15}
        blur="OFF"
        onUploadBlob={vi.fn()}
        onChangeOpacity={vi.fn()}
        onChangeTileOpacity={vi.fn()}
        onChangeBlur={vi.fn()}
        onReset={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "배경 커스텀 설정" }))
    const fileInput = screen.getByTestId("calendar-bg-file-input") as HTMLInputElement
    expect(fileInput.accept).toContain("image/gif")
  })
})

