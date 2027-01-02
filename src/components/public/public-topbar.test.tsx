import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ user: null as { id: string } | null }))
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ user: mocks.user }) }))

import { PublicTopbar } from "./public-topbar"

describe("PublicTopbar (R185-01)", () => {
  beforeEach(() => {
    mocks.user = null
  })

  it("게임 목록에서는 자기 자신으로 가는 링크를 두지 않는다", () => {
    const { container } = render(<PublicTopbar />)
    expect(container.querySelector('a[href="/games"]')).toBeNull()
    expect(screen.getByRole("link", { name: "로그인" }).getAttribute("href")).toBe("/auth")
  })

  it("게임별 화면에서는 「다른 게임 일정」으로 목록에 간다", () => {
    mocks.user = { id: "u1" }
    render(<PublicTopbar showListLink />)
    expect(screen.getByRole("link", { name: "다른 게임 일정" }).getAttribute("href")).toBe("/games")
    expect(screen.getByRole("link", { name: "내 캘린더" }).getAttribute("href")).toBe("/dashboard")
  })
})
