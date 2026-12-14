/**
 * R149: build-time release channel. Cloudflare Pages Production (`release`) builds alpha and
 * Preview (`main`, PR branches) builds the admin-only beta. Anything other than "beta" — including
 * an unset value in CI and desktop tag builds — is alpha, so beta-only code never ships by accident.
 */
export type AppChannel = "alpha" | "beta"

export function getAppChannel(): AppChannel {
  return process.env.NEXT_PUBLIC_APP_CHANNEL === "beta" ? "beta" : "alpha"
}

export function isBetaChannel(): boolean {
  return getAppChannel() === "beta"
}

/** `/auth` query flag set after a non-admin account is signed out of the beta channel. */
export const BETA_DENIED_QUERY = "betaDenied"
export const BETA_DENIED_MESSAGE = "베타 버전은 관리자 계정만 이용할 수 있습니다. 운영 주소에서 이용해 주세요."
