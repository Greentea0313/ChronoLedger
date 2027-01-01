import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import PrivacyPage, { generateMetadata } from "./page"

describe("PrivacyPage (R146, 146-15)", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("비로그인 정적 페이지에 시행일과 최소 항목 7개를 담는다", () => {
    render(<PrivacyPage />)

    expect(screen.getByRole("heading", { level: 1, name: "개인정보 안내" })).toBeInTheDocument()
    expect(screen.getByText("시행일: 2027년 1월 1일")).toBeInTheDocument()
    for (const heading of [
      "1. 수집하는 정보",
      "2. 수집 목적",
      "3. 보관 기간",
      "4. 처리 위탁",
      "5. 사용 통계 끄는 방법",
      "6. 문의처",
      "7. 안내 변경",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: heading })).toBeInTheDocument()
    }
  })

  it("수집 항목 6종·위탁 업체 4곳·문의처 문구를 승인된 본문 그대로 보인다", () => {
    render(<PrivacyPage />)

    for (const name of ["계정 정보", "가계부 데이터", "알림 정보", "접속 수단 기록", "게스트 방문 기록", "사용 통계"]) {
      expect(screen.getByRole("rowheader", { name })).toBeInTheDocument()
    }
    for (const name of ["Supabase", "Cloudflare", "Google", "브라우저 제조사의 푸시 서비스"]) {
      expect(screen.getByRole("rowheader", { name })).toBeInTheDocument()
    }
    // R162: reset codes are sent through Gmail SMTP.
    expect(screen.getByText(/계정 관련 메일 발송\(Gmail\)/)).toBeInTheDocument()
    expect(screen.getByText("문의처: 로그인 후 게임 화면의 「+ 추가 요청」 > 요청 종류 「기타 건의」")).toBeInTheDocument()
    expect(screen.getByText(/끄는 즉시 지금까지 저장된 내 사용 통계도 모두 삭제됩니다/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/사용자 확인 후 추가|자리표시자/)
  })

  it("NEXT_PUBLIC_SITE_URL이 있으면 canonical /privacy URL을 포함한다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gacha-note.pages.dev")
    expect(generateMetadata().alternates?.canonical).toBe("https://gacha-note.pages.dev/privacy")
  })
})
