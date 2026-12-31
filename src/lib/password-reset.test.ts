import { beforeEach, describe, expect, it, vi } from "vitest"
import { requestPasswordResetCode, resetPassword } from "./password-reset"

const { resetPasswordForEmail, verifyOtp, updateUser, signOut } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  createRecoveryClient: () => ({ auth: { resetPasswordForEmail, verifyOtp, updateUser, signOut } }),
}))

const input = { email: "user@example.com", code: "123456", password: "new-secret", codeUsed: false }

describe("password reset (R162)", () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset().mockResolvedValue({ error: null })
    verifyOtp.mockReset().mockResolvedValue({ error: null })
    updateUser.mockReset().mockResolvedValue({ error: null })
    signOut.mockReset().mockResolvedValue({ error: null })
  })

  it("requests a code and maps failures to Korean messages", async () => {
    expect(await requestPasswordResetCode("user@example.com")).toBeNull()
    expect(resetPasswordForEmail).toHaveBeenCalledWith("user@example.com")

    resetPasswordForEmail.mockResolvedValue({ error: { code: "over_request_rate_limit" } })
    expect(await requestPasswordResetCode("user@example.com")).toContain("잠시 후")

    // The built-in mail service refuses non-team addresses; the raw server text must not leak.
    resetPasswordForEmail.mockResolvedValue({ error: { code: "email_address_not_authorized", message: "raw text" } })
    expect(await requestPasswordResetCode("user@example.com")).toBe("인증번호를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.")
  })

  it("hides the send interval that only a registered email can hit", async () => {
    resetPasswordForEmail.mockResolvedValue({ error: { code: "over_email_send_rate_limit" } })
    expect(await requestPasswordResetCode("user@example.com")).toBeNull()
  })

  it.each([
    [0, "인터넷 연결"],
    [500, "인증번호를 보내지 못했습니다"],
  ])("blames the network only when the server was never reached (status %i)", async (status, text) => {
    resetPasswordForEmail.mockResolvedValue({ error: { name: "AuthRetryableFetchError", status } })
    expect(await requestPasswordResetCode("user@example.com")).toContain(text)
  })

  it("verifies the code, changes the password, then ends the recovery session in order", async () => {
    expect(await resetPassword(input)).toEqual({ status: "success" })
    expect(verifyOtp).toHaveBeenCalledWith({ email: "user@example.com", token: "123456", type: "recovery" })
    expect(updateUser).toHaveBeenCalledWith({ password: "new-secret" })
    expect(signOut).toHaveBeenCalledWith({ scope: "local" })
    expect(verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(updateUser.mock.invocationCallOrder[0])
    expect(updateUser.mock.invocationCallOrder[0]).toBeLessThan(signOut.mock.invocationCallOrder[0])
  })

  it("never touches the password when the code is wrong or expired", async () => {
    verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } })
    const result = await resetPassword(input)
    expect(result).toMatchObject({ status: "error", codeUsed: false })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it.each([
    ["same_password", "이전과 다른"],
    ["weak_password", "너무 약합니다"],
    ["validation_failed", "너무 깁니다"],
  ])("keeps the spent code when the password is rejected (%s)", async (errorCode, text) => {
    updateUser.mockResolvedValueOnce({ error: { code: errorCode } })
    const rejected = await resetPassword(input)
    expect(rejected).toMatchObject({ status: "error", codeUsed: true })
    expect(rejected.status === "error" && rejected.message).toContain(text)

    expect(await resetPassword({ ...input, codeUsed: true })).toEqual({ status: "success" })
    expect(verifyOtp).toHaveBeenCalledTimes(1)
  })

  it.each([
    { name: "AuthSessionMissingError" },
    { code: "session_not_found" },
    { code: "refresh_token_not_found" },
  ])("asks for a new code when the recovery session is gone (%o)", async (error) => {
    updateUser.mockResolvedValue({ error })
    expect(await resetPassword({ ...input, codeUsed: true })).toMatchObject({
      status: "error",
      codeUsed: false,
    })
  })

  it("still succeeds when ending the recovery session fails", async () => {
    signOut.mockRejectedValue(new Error("network"))
    expect(await resetPassword(input)).toEqual({ status: "success" })
  })
})
