import { act, fireEvent, render, screen, cleanup } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import AuthPage from "./page"

const { signInWithPassword, signInWithOAuth, useAuth, replace, push } = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  useAuth: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push }),
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: { signInWithPassword, signInWithOAuth },
  },
}))

describe("AuthPage", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: null, isLoading: false })
    signInWithPassword.mockReset()
    signInWithOAuth.mockReset()
    replace.mockReset()
    push.mockReset()
    window.history.replaceState({}, "", "/auth")
  })

  afterEach(() => cleanup())

  it("names the card heading 가챠노트 once after the wordmark became an SVG (R126-REV-001)", () => {
    render(<AuthPage />)
    expect(screen.getByRole("heading", { name: "가챠노트" })).toBeTruthy()
    expect(screen.getAllByRole("img", { name: "가챠노트" })).toHaveLength(1)
  })

  it("submits email/password login and navigates on success", async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    render(<AuthPage />)
    fireEvent.change(screen.getByLabelText("이메일"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "secret123" } })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "이메일 로그인" }))
    })

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "secret123",
    })
    expect(replace).toHaveBeenCalledWith("/dashboard")
  })

  it("shows an actionable error when login fails", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    })
    render(<AuthPage />)

    await act(async () => {
      fireEvent.submit(screen.getByLabelText("이메일").closest("form")!)
    })

    expect(screen.getByRole("alert").textContent).toContain("이메일이나 비밀번호")
    expect(replace).not.toHaveBeenCalled()
  })

  it("navigates to signup page when signup button is clicked", async () => {
    render(<AuthPage />)

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "회원가입" }))
    })

    expect(push).toHaveBeenCalledWith("/auth/signup")
  })

  it("links to the password reset page (R162)", () => {
    render(<AuthPage />)
    expect(screen.getByRole("link", { name: "비밀번호를 잊으셨나요?" }).getAttribute("href")).toBe("/auth/reset-password")
  })

  it("requests Google OAuth with the Web/PWA callback", async () => {
    signInWithOAuth.mockResolvedValue({ data: { url: "https://provider.invalid" }, error: null })
    render(<AuthPage />)

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Google 계정으로 로그인" }))
      await Promise.resolve()
    })

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        skipBrowserRedirect: false,
      },
    })
  })

  it("shows loading spinner and text, and disables the button when Google login is clicked", async () => {
    let resolveOAuth!: (value: unknown) => void
    signInWithOAuth.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveOAuth = resolve
        }),
    )
    render(<AuthPage />)

    const googleButton = screen.getByRole("button", { name: "Google 계정으로 로그인" })

    await act(async () => {
      fireEvent.click(googleButton)
    })

    expect(screen.getByText("Google 연결 중...")).toBeDefined()
    expect(googleButton.querySelector(".animate-spin")).not.toBeNull()
    expect((googleButton as HTMLButtonElement).disabled).toBe(true)

    await act(async () => {
      resolveOAuth({ data: { url: "https://provider.invalid" }, error: null })
      await Promise.resolve()
    })
  })

  it("shows oauthError query parameter and deep-link error event in an alert banner", async () => {
    window.history.replaceState({}, "", `/auth?oauthError=${encodeURIComponent("Google 로그인이 취소되었습니다.")}`)
    render(<AuthPage />)

    expect(screen.getByRole("alert").textContent).toContain("Google 로그인이 취소되었습니다.")

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("gachanote:oauth-callback-error", {
          detail: { message: "인증 응답에 코드가 없습니다." },
        }),
      )
    })

    expect(screen.getByRole("alert").textContent).toContain("인증 응답에 코드가 없습니다.")
  })

  it("hides guest entry and sign-up on the beta channel and explains a beta denial (R149 G3)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
    window.history.replaceState({}, "", "/auth?betaDenied=1")
    try {
      render(<AuthPage />)
      expect(screen.queryByRole("button", { name: "게스트로 일정 둘러보기" })).toBeNull()
      expect(screen.queryByRole("button", { name: "회원가입" })).toBeNull()
      expect(screen.getByText(/베타 버전은 관리자 계정만/)).toBeTruthy()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

