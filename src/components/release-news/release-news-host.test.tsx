import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ user: null, isLoading: false }) }))
vi.mock("@/lib/release-notes.json", () => ({
  default: {
    unreleased: [{ kind: "new", title: "예정 기능" }],
    releases: Array.from({ length: 11 }, (_, i) => ({
      version: `0.0.${11 - i}`,
      date: "2026-12-01",
      items: [{ kind: "new", title: `항목 ${11 - i}` }],
    })),
  },
}))

import { ReleaseNewsHost } from "@/components/release-news/release-news-host"
import { setReleaseNewsOpen } from "@/lib/release-news-store"

const versions = () => screen.getAllByRole("heading", { level: 3 }).map((node) => node.firstChild?.textContent)
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement

describe("R177 새 소식 페이지 나누기", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
  })

  afterEach(() => {
    act(() => setReleaseNewsOpen(false))
    vi.unstubAllEnvs()
  })

  it("배포를 5개씩 보여 주고 예정 항목은 1쪽에만 둠", () => {
    render(<ReleaseNewsHost onNewsChange={vi.fn()} />)
    act(() => setReleaseNewsOpen(true))
    expect(versions()).toEqual(["다음 업데이트 예정", "0.0.11", "0.0.10", "0.0.9", "0.0.8", "0.0.7"])
    expect(button("이전").disabled).toBe(true)

    fireEvent.click(button("다음"))
    expect(versions()).toEqual(["0.0.6", "0.0.5", "0.0.4", "0.0.3", "0.0.2"])
    fireEvent.click(button("다음"))
    expect(versions()).toEqual(["0.0.1"])
    expect(screen.getByText("3 / 3")).toBeTruthy()
    expect(button("다음").disabled).toBe(true)
  })

  it("닫았다 다시 열면 1쪽으로 돌아옴", () => {
    render(<ReleaseNewsHost onNewsChange={vi.fn()} />)
    act(() => setReleaseNewsOpen(true))
    fireEvent.click(button("다음"))
    act(() => setReleaseNewsOpen(false))
    act(() => setReleaseNewsOpen(true))
    expect(screen.getByText("1 / 3")).toBeTruthy()
  })
})
