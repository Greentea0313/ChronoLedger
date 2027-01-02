import data from "./release-notes.json"

/** R177 §4: `new`·`changed`·`notice` light the dot, `fixed` does not. The version number is decided separately (§3.1). */
export type ReleaseNoteKind = "new" | "changed" | "notice" | "fixed"

export interface ReleaseNoteItem {
  kind: ReleaseNoteKind
  title: string
  body?: string
  /** Beta feature ID; the item stays unreleased until that feature graduates. */
  feature?: string
  /** `new` items only: adds a screen or tab to the main menu, so the release raises the minor version. */
  newScreen?: true
}

export interface Release {
  version: string
  /** KST calendar date. */
  date: string
  /** ISO UTC time of the release; older entries fall back to KST midnight of `date`. */
  releasedAt?: string
  items: ReleaseNoteItem[]
}

export const RELEASE_NOTES = data as { unreleased: ReleaseNoteItem[]; releases: Release[] }

export function compareVersions(a: string, b: string): number {
  const left = a.split(".").map(Number)
  const right = b.split(".").map(Number)
  for (let i = 0; i < 3; i += 1) {
    const diff = (left[i] || 0) - (right[i] || 0)
    if (diff !== 0) return Math.sign(diff)
  }
  return 0
}

interface NewsStateInput {
  /** Stored version: `null` when nothing is stored, `undefined` when storage cannot be read. */
  seen: string | null | undefined
  currentVersion: string
  /** `user.created_at`. */
  createdAt: string | undefined
  releases?: Release[]
}

export interface NewsState {
  hasNews: boolean
  /** A first-time user: store the current version so earlier changes are never announced to them. */
  markSeen: boolean
}

/** R177 §5.1: whether to show the unseen-news dot. `releases` is newest first. */
export function getNewsState({ seen, currentVersion, createdAt, releases = RELEASE_NOTES.releases }: NewsStateInput): NewsState {
  const none = { hasNews: false, markSeen: false }
  if (seen === undefined) return none

  const notable = releases.filter(
    (release) =>
      compareVersions(release.version, currentVersion) <= 0 && release.items.some((item) => item.kind !== "fixed"),
  )

  if (seen !== null) {
    return { hasNews: notable.some((release) => compareVersions(release.version, seen) > 0), markSeen: false }
  }

  const joinedAt = Date.parse(createdAt ?? "")
  if (!Number.isFinite(joinedAt) || notable.length === 0) return none
  const releasedAt = Date.parse(notable[0].releasedAt ?? `${notable[0].date}T00:00:00+09:00`)
  const isExistingUser = joinedAt < releasedAt
  return { hasNews: isExistingUser, markSeen: !isExistingUser }
}
