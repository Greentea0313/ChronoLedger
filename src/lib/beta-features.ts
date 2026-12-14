import registry from "./beta-features.json"

/**
 * R149 D10: the one list of beta features. `release.bat` flips `status` to "alpha" to graduate a feature,
 * so keep each entry a flat object in beta-features.json (the release script edits it with a regex).
 */
export type BetaFeatureStatus = "beta" | "alpha"

export interface BetaFeatureEntry {
  status: BetaFeatureStatus
  /** Ready to graduate on the next release. `false` keeps the feature out of the release prompt. */
  ready: boolean
  /** Migration the feature depends on; the release script warns to confirm it on the production DB. */
  sql?: string
  note: string
}

export type BetaFeatureId = keyof typeof registry

export const BETA_FEATURES: Record<BetaFeatureId, BetaFeatureEntry> = registry as Record<BetaFeatureId, BetaFeatureEntry>

/** True once the feature has graduated to alpha: shown to every user on every build. */
export function isBetaFeatureGraduated(id: BetaFeatureId): boolean {
  return BETA_FEATURES[id]?.status === "alpha"
}
