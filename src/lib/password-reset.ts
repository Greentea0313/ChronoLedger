import { createRecoveryClient } from "@/lib/supabase/client"

export type PasswordResetResult =
  | { status: "success" }
  /** `codeUsed`: the code was accepted and spent, so only the new password has to be sent again. */
  | { status: "error"; message: string; codeUsed: boolean }

let recoveryClient: ReturnType<typeof createRecoveryClient> | null = null

/** One instance for the whole flow: it holds the recovery session between a spent code and a retried password. */
function getRecoveryAuth() {
  recoveryClient ??= createRecoveryClient()
  return recoveryClient.auth
}

const NETWORK_MESSAGE = "서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요."

function describeError(error: { code?: string; name?: string; status?: number }, fallback: string): string {
  switch (error.code) {
    case "otp_expired":
      return "인증번호가 틀렸거나 만료되었습니다. 다시 확인하거나 새 인증번호를 받아 주세요."
    case "over_request_rate_limit":
      return "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요."
    case "weak_password":
      return "비밀번호가 너무 약합니다. 더 길거나 복잡한 비밀번호를 입력해 주세요."
    case "same_password":
      return "이전과 다른 비밀번호를 입력해 주세요."
    default:
      // auth-js uses the same error for 5xx answers (e.g. broken SMTP); only status 0 never reached the server.
      return error.name === "AuthRetryableFetchError" && error.status === 0 ? NETWORK_MESSAGE : fallback
  }
}

/**
 * Sends the code. The server also reports success for an email that has no account, but only a
 * registered one can hit the send interval, so that error is treated as sent to not reveal accounts.
 */
export async function requestPasswordResetCode(email: string): Promise<string | null> {
  const { error } = await getRecoveryAuth().resetPasswordForEmail(email)
  if (!error || error.code === "over_email_send_rate_limit") return null
  return describeError(error, "인증번호를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.")
}

/** Spends the emailed code unless `codeUsed`, sets the new password, then drops the recovery session. */
export async function resetPassword(input: {
  email: string
  code: string
  password: string
  codeUsed: boolean
}): Promise<PasswordResetResult> {
  const auth = getRecoveryAuth()
  if (!input.codeUsed) {
    const { error } = await auth.verifyOtp({ email: input.email, token: input.code, type: "recovery" })
    if (error) {
      return {
        status: "error",
        message: describeError(error, "인증번호를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요."),
        codeUsed: false,
      }
    }
  }

  const { error } = await auth.updateUser({ password: input.password })
  if (error) {
    // The recovery session is gone (expired or revoked): only a new code can continue.
    if (
      error.name === "AuthSessionMissingError" ||
      error.code === "session_not_found" ||
      error.code === "refresh_token_not_found"
    ) {
      return {
        status: "error",
        message: "인증 시간이 지났습니다. 새 인증번호를 받아 주세요.",
        codeUsed: false,
      }
    }
    return {
      status: "error",
      // Supabase refuses passwords over 72 bytes with the generic validation code.
      message: error.code === "validation_failed"
        ? "비밀번호가 너무 깁니다. 더 짧은 비밀번호를 입력해 주세요."
        : describeError(error, "비밀번호를 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요."),
      codeUsed: true,
    }
  }

  // The password is already changed, so a failed sign-out must not be reported as a failure.
  await auth.signOut({ scope: "local" }).catch(() => undefined)
  return { status: "success" }
}
