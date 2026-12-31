import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ResetPasswordPage from "./page"

const { requestPasswordResetCode, resetPassword, createRecoveryClient, useAuth, replace } = vi.hoisted(() => ({
  requestPasswordResetCode: vi.fn(),
  resetPassword: vi.fn(),
  createRecoveryClient: vi.fn(),
  useAuth: vi.fn(),
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ createRecoveryClient }))
vi.mock("@/lib/password-reset", () => ({ requestPasswordResetCode, resetPassword }))

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }))
  })
}

const goToReset = async () => {
  render(<ResetPasswordPage />)
  type("이메일", " user@example.com ")
  await click("인증번호 받기")
}

describe("ResetPasswordPage (R162)", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: null, isLoading: false })
    requestPasswordResetCode.mockReset().mockResolvedValue(null)
    resetPassword.mockReset().mockResolvedValue({ status: "success" })
    createRecoveryClient.mockReset().mockImplementation(() => ({}))
    replace.mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("sends a code without revealing whether the email has an account", async () => {
    await goToReset()
    expect(requestPasswordResetCode).toHaveBeenCalledWith("user@example.com")
    expect(screen.getByRole("status").textContent).toContain("가입된 이메일이면")
    expect(screen.getByLabelText("인증번호")).toBeTruthy()
  })

  it("stays on the email step when sending fails", async () => {
    requestPasswordResetCode.mockResolvedValue("보내지 못함")
    await goToReset()
    expect(screen.getByRole("alert").textContent).toBe("보내지 못함")
    expect(screen.queryByLabelText("인증번호")).toBeNull()
  })

  it("lets a returning user enter a code without requesting another", async () => {
    render(<ResetPasswordPage />)
    await click("이미 인증번호를 받았어요")
    expect(screen.queryByLabelText("인증번호")).toBeNull()

    type("이메일", "user@example.com")
    await click("이미 인증번호를 받았어요")
    expect(screen.getByLabelText("인증번호")).toBeTruthy()
    expect(requestPasswordResetCode).not.toHaveBeenCalled()
  })

  it("changes the password and points to the login screen", async () => {
    await goToReset()
    type("인증번호", "123 456")
    type("새 비밀번호", "new-secret")
    type("새 비밀번호 확인", "new-secret")
    await click("비밀번호 변경")

    expect(resetPassword).toHaveBeenCalledWith(expect.anything(), {
      email: "user@example.com",
      code: "123456",
      password: "new-secret",
      codeUsed: false,
    })
    expect(screen.getByText(/비밀번호를 변경했습니다/)).toBeTruthy()
    expect(screen.getByRole("link", { name: "로그인하기" }).getAttribute("href")).toBe("/auth")
  })

  it("does not call the server when the two passwords differ", async () => {
    await goToReset()
    type("인증번호", "123456")
    type("새 비밀번호", "new-secret")
    type("새 비밀번호 확인", "other-secret")
    await click("비밀번호 변경")
    expect(screen.getByRole("alert").textContent).toContain("서로 다릅니다")
    expect(resetPassword).not.toHaveBeenCalled()
  })

  it("retries only the password on the same recovery client once the code is spent", async () => {
    resetPassword.mockResolvedValueOnce({ status: "error", message: "이전과 다른 비밀번호", codeUsed: true })
    await goToReset()
    type("인증번호", "123456")
    type("새 비밀번호", "old-secret")
    type("새 비밀번호 확인", "old-secret")
    await click("비밀번호 변경")
    expect((screen.getByLabelText("인증번호") as HTMLInputElement).disabled).toBe(true)
    expect(screen.queryByRole("button", { name: "인증번호 다시 받기" })).toBeNull()

    await click("비밀번호 변경")
    expect(resetPassword.mock.calls[1][1].codeUsed).toBe(true)
    expect(resetPassword.mock.calls[1][0]).toBe(resetPassword.mock.calls[0][0])
    expect(createRecoveryClient).toHaveBeenCalledTimes(1)
  })

  it("drops the spent code when the email is entered again", async () => {
    resetPassword.mockResolvedValueOnce({ status: "error", message: "거절", codeUsed: true })
    await goToReset()
    type("인증번호", "123456")
    type("새 비밀번호", "new-secret")
    type("새 비밀번호 확인", "new-secret")
    await click("비밀번호 변경")
    await click("이메일 다시 입력")
    type("이메일", "other@example.com")
    await click("인증번호 받기")
    type("인증번호", "654321")
    await click("비밀번호 변경")
    expect(resetPassword.mock.calls[1][1]).toMatchObject({ email: "other@example.com", code: "654321", codeUsed: false })
    expect(createRecoveryClient).toHaveBeenCalledTimes(2)
  })

  it("sends nothing while offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    await goToReset()
    expect(screen.getByRole("alert").textContent).toContain("오프라인")
    expect(requestPasswordResetCode).not.toHaveBeenCalled()
  })

  it("sends signed-in users to the dashboard", () => {
    useAuth.mockReturnValue({ user: { id: "u1" }, isLoading: false })
    render(<ResetPasswordPage />)
    expect(replace).toHaveBeenCalledWith("/dashboard")
  })
})
