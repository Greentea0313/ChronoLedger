import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { loadLandingGame } from "@/lib/game-order-storage"
import { PublicStartActions } from "./public-start-actions"
import { PublicTopbar } from "./public-topbar"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))

describe("공개 페이지 시작 버튼과 상단 줄 (R185-01·02)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    useAuth.mockReturnValue({ user: null })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
  })

  it("로그인 전에는 그 게임만 켠 캘린더와 가입 버튼을 보이고 누르면 게임을 기억한다", () => {
    render(<PublicStartActions gameId="g1" />)
    const guest = screen.getByRole("link", { name: "가입 없이 캘린더로 보기" })
    expect(guest.getAttribute("href")).toBe("/dashboard?game=g1")
    const signUp = screen.getByRole("link", { name: "가입하고 종료 알림 받기" })
    expect(signUp.getAttribute("href")).toBe("/auth")
    expect(loadLandingGame()).toBeNull()
    signUp.addEventListener("click", (event) => event.preventDefault())
    fireEvent.click(signUp)
    expect(loadLandingGame()).toBe("g1")
  })

  it("로그인한 방문자에게는 내 캘린더만 보인다", () => {
    useAuth.mockReturnValue({ user: { id: "u1" } })
    render(
      <>
        <PublicTopbar />
        <PublicStartActions gameId="g1" />
      </>,
    )
    expect(screen.getByRole("link", { name: "내 캘린더 열기" }).getAttribute("href")).toBe("/dashboard")
    expect(screen.getByRole("link", { name: "내 캘린더" }).getAttribute("href")).toBe("/dashboard")
    expect(screen.queryByText("가입 없이 캘린더로 보기")).toBeNull()
    expect(screen.queryByText("로그인")).toBeNull()
  })

  it("베타 주소에서는 가입 없이 보기 버튼을 숨긴다 (R149 G3)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    render(<PublicStartActions gameId="g1" />)
    expect(screen.queryByText("가입 없이 캘린더로 보기")).toBeNull()
    expect(screen.getByText("가입하고 종료 알림 받기")).toBeTruthy()
  })
})
