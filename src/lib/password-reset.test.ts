import { beforeEach, describe, expect, it, vi } from "vitest"
import { requestPasswordResetCode, resetPassword, type RecoveryClient } from "./password-reset"

const { resetPasswordForEmail, verifyOtp, updateUser, signOut } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}))

const client = { auth: { resetPasswordForEmail, verifyOtp, updateUser, signOut } }

vi.mock("@/lib/supabase/client", () => ({ createRecoveryClient: () => client }))

const recoveryClient = client as unknown as RecoveryClient
const input = { email: "user@example.com", code: "123456", password: "new-secret", codeUsed: false }

describe("password reset (R162)", () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset().mockResolvedValue({ error: null })
    verifyOtp.mockReset().mockResolvedValue({ error: null })
    updateUser.mockReset().mockResolvedValue({ error: null })
    signOut.mockReset().mockResolvedValue({ error: null })
  })

  it("requests a code and maps rate limits and unknown failures to Korean messages", async () => {
    expect(await requestPasswordResetCode("user@example.com")).toBeNull()
    expect(resetPasswordForEmail).toHaveBeenCalledWith("user@example.com")

    resetPasswordForEmail.mockResolvedValue({ error: { code: "over_email_send_rate_limit" } })
    expect(await requestPasswordResetCode("user@example.com")).toContain("잠시 후")

    // The built-in mail service refuses non-team addresses; the raw server text must not leak.
    resetPasswordForEmail.mockResolvedValue({ error: { code: "email_address_not_authorized", message: "raw text" } })
    expect(await requestPasswordResetCode("user@example.com")).toBe("인증번호를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.")
  })

  it("verifies the code, changes the password, then ends the recovery session in order", async () => {
    expect(await resetPassword(recoveryClient, input)).toEqual({ status: "success" })
    expect(verifyOtp).toHaveBeenCalledWith({ email: "user@example.com", token: "123456", type: "recovery" })
    expect(updateUser).toHaveBeenCalledWith({ password: "new-secret" })
    expect(signOut).toHaveBeenCalledWith({ scope: "local" })
    expect(verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(updateUser.mock.invocationCallOrder[0])
    expect(updateUser.mock.invocationCallOrder[0]).toBeLessThan(signOut.mock.invocationCallOrder[0])
  })

  it("never touches the password when the code is wrong or expired", async () => {
    verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } })
    const result = await resetPassword(recoveryClient, input)
    expect(result).toMatchObject({ status: "error", codeUsed: false })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it.each([
    ["same_password", "이전과 다른"],
    ["weak_password", "너무 약합니다"],
  ])("keeps the spent code when the password is rejected (%s)", async (errorCode, text) => {
    updateUser.mockResolvedValueOnce({ error: { code: errorCode } })
    const rejected = await resetPassword(recoveryClient, input)
    expect(rejected).toMatchObject({ status: "error", codeUsed: true })
    expect(rejected.status === "error" && rejected.message).toContain(text)

    expect(await resetPassword(recoveryClient, { ...input, codeUsed: true })).toEqual({ status: "success" })
    expect(verifyOtp).toHaveBeenCalledTimes(1)
  })

  it("asks for a new code when the recovery session is gone", async () => {
    updateUser.mockResolvedValue({ error: { name: "AuthSessionMissingError" } })
    expect(await resetPassword(recoveryClient, { ...input, codeUsed: true })).toMatchObject({
      status: "error",
      codeUsed: false,
    })
  })

  it("still succeeds when ending the recovery session fails", async () => {
    signOut.mockRejectedValue(new Error("network"))
    expect(await resetPassword(recoveryClient, input)).toEqual({ status: "success" })
  })
})
