import packageJson from "../../package.json"

/** The version of this build. `next.config.mjs` injects it; tests fall back to package.json. */
export function getAppVersion(): string {
  return process.env.NEXT_PUBLIC_APP_VERSION || packageJson.version
}
