import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import RootPage, { generateMetadata } from "./page"

describe("RootPage (R133)", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("앱 이름 h1, 소개, 핵심 기능 4개, 버튼 3개(/games·/dashboard·/auth)를 렌더링한다", () => {
    render(<RootPage />)

    expect(screen.getByRole("heading", { level: 1, name: "가챠노트" })).toBeInTheDocument()
    expect(screen.getByText(/게임 픽업·버전 일정과 과금 내역/)).toBeInTheDocument()

    expect(screen.getByRole("heading", { level: 2, name: "일정 캘린더" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "과금 가계부" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "일정·결제 알림" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "데스크톱 앱" })).toBeInTheDocument()

    const browseLink = screen.getByRole("link", { name: "게임 일정 둘러보기" })
    expect(browseLink).toHaveAttribute("href", "/games")
    expect(browseLink).toHaveClass("bg-primary", "text-primary-foreground")
    expect(screen.getByRole("link", { name: "게스트로 둘러보기" })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/auth")
    expect(screen.getByRole("link", { name: "개인정보 안내" })).toHaveAttribute("href", "/privacy")
  })

  it("베타 채널에서는 게스트로 둘러보기 링크를 숨긴다 (R149 G3)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    render(<RootPage />)
    expect(screen.queryByRole("link", { name: "게스트로 둘러보기" })).toBeNull()
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute("href", "/auth")
  })

  it("NEXT_PUBLIC_SITE_URL이 있으면 canonical 루트 URL을 포함한다", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gacha-note.pages.dev")
    const meta = await generateMetadata()
    expect(meta.title).toBe("가챠노트 — 게임 일정·과금 기록")
    expect(meta.alternates?.canonical).toBe("https://gacha-note.pages.dev/")
  })

  it("NEXT_PUBLIC_SITE_URL이 있으면 검색 결과 사이트 이름(WebSite JSON-LD·og:site_name)을 넣는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gacha-note.pages.dev")
    const { container } = render(<RootPage />)
    const jsonLd = container.querySelector('script[type="application/ld+json"]')
    expect(JSON.parse(jsonLd?.textContent ?? "null")).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "가챠노트",
      alternateName: ["GachaNote", "gacha-note", "gacha-note.pages.dev"],
      url: "https://gacha-note.pages.dev/",
    })
    expect((await generateMetadata()).openGraph).toMatchObject({ siteName: "가챠노트" })
  })

  it("NEXT_PUBLIC_SITE_URL이 없으면 WebSite JSON-LD를 넣지 않는다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    const { container } = render(<RootPage />)
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull()
  })
})
