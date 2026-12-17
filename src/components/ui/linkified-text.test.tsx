import { describe, expect, it, vi, beforeEach } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

const isDesktop = vi.hoisted(() => vi.fn(() => false))
const open = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth-adapter", () => ({ isDesktopRuntime: isDesktop }))
vi.mock("@tauri-apps/plugin-shell", () => ({ open }))

import { LinkifiedText, splitLinks } from "./linkified-text"

describe("LinkifiedText", () => {
  beforeEach(() => {
    isDesktop.mockReturnValue(false)
    open.mockClear()
  })

  it("http(s) 주소만 새 탭 링크로 렌더링함", () => {
    render(<LinkifiedText text="예매 https://www.ticketlink.co.kr/product/67585 참고" />)
    const link = screen.getByRole("link")
    expect(link.getAttribute("href")).toBe("https://www.ticketlink.co.kr/product/67585")
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toBe("noopener noreferrer")
  })

  it("javascript:, ftp: 등 비허용 스킴과 일반 텍스트는 링크로 만들지 않음", () => {
    render(<LinkifiedText text="javascript:alert(1) ftp://a.com 그냥 글" />)
    expect(screen.queryByRole("link")).toBeNull()
    expect(splitLinks("a.com 만")).toEqual([{ type: "text", value: "a.com 만" }])
  })

  it("끝 문장부호는 링크에서 제외하고 클릭이 부모로 전파되지 않음", () => {
    const onParent = vi.fn()
    render(
      <div onClick={onParent}>
        <LinkifiedText text="(https://a.com/x)." />
      </div>,
    )
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://a.com/x")
    fireEvent.click(screen.getByRole("link"))
    expect(onParent).not.toHaveBeenCalled()
  })

  it("데스크톱에서는 기본 이동을 막고 외부 브라우저로 염", async () => {
    isDesktop.mockReturnValue(true)
    render(<LinkifiedText text="https://a.com" />)
    const notPrevented = fireEvent.click(screen.getByRole("link"))
    expect(notPrevented).toBe(false)
    // 플러그인 자동 열기와 중복되지 않도록 target=_blank 없음.
    expect(screen.getByRole("link").getAttribute("target")).toBeNull()
    await vi.waitFor(() => expect(open).toHaveBeenCalledWith("https://a.com"))
    expect(open).toHaveBeenCalledTimes(1)
  })
})
