import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { reportMock } = vi.hoisted(() => ({ reportMock: vi.fn() }))
vi.mock("@/lib/error-reporter", () => ({ reportClientError: reportMock }))

import NotFound from "@/app/not-found"
import { ErrorScreen } from "./error-screen"

describe("ErrorScreen", () => {
  beforeEach(() => reportMock.mockReset())

  it("reports the error and retries in place", () => {
    const reset = vi.fn()
    const error = new Error("boom")
    render(<ErrorScreen error={error} reset={reset} />)
    expect(reportMock).toHaveBeenCalledWith(error)
    expect(screen.queryByText(/boom/)).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }))
    expect(reset).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("link", { name: "처음으로" })).toHaveAttribute("href", "/dashboard")
  })
})

describe("NotFound", () => {
  it("explains in Korean and links back into the app", () => {
    render(<NotFound />)
    expect(screen.getByRole("heading", { name: "페이지를 찾을 수 없습니다" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "캘린더로 가기" })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: "게임 일정 보기" })).toHaveAttribute("href", "/games")
  })
})
