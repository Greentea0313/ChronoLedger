// R177 §6.1: pure logic behind scripts/release-notes.mjs (no file, Git or network access).

const KIND_LABELS = { new: "새 기능", changed: "달라진 점", notice: "꼭 확인", fixed: "개선·수정" }

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? "")
  if (!match) throw new Error(`Invalid version '${version}'. Expected X.Y.Z.`)
  return match.slice(1).map(Number)
}

export function compareVersions(a, b) {
  const left = parseVersion(a)
  const right = parseVersion(b)
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1
  }
  return 0
}

/** Splits `unreleased` into items this release ships and items held because their feature stays in beta. */
export function splitUnreleased(notes, registry, graduating = []) {
  for (const id of graduating) {
    if (!Object.hasOwn(registry, id)) throw new Error(`Unknown beta feature '${id}'.`)
  }
  const ships = (item) =>
    !item.feature || graduating.includes(item.feature) || registry[item.feature]?.status === "alpha"
  return {
    outgoing: notes.unreleased.filter(ships),
    held: notes.unreleased.filter((item) => !ships(item)),
  }
}

/** §3.1: a new main-menu screen or tab (`newScreen`), or something users must act on (`notice`), raises Y. */
const raisesMinor = (item) => item.newScreen === true || item.kind === "notice"

/** §3: everything else raises Z. An untagged version with nothing new to ship is a retry and is kept. */
export function suggestVersion({ current, outgoing, currentTagged }) {
  const [major, minor, patch] = parseVersion(current)
  if (!currentTagged && outgoing.length === 0) return current
  if (outgoing.some(raisesMinor)) return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

/** Moves outgoing items into a new release. Returns `null` when there is nothing to move (retry or no news). */
export function stampNotes(notes, { version, outgoing, held, now }) {
  parseVersion(version)
  if (outgoing.length === 0) return null
  const latest = notes.releases[0]?.version
  if (latest && compareVersions(version, latest) <= 0) {
    throw new Error(`Version ${version} must be higher than ${latest}, the latest release in release-notes.json.`)
  }
  const release = {
    version,
    date: new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10), // KST
    releasedAt: now.toISOString(),
    items: outgoing.map(({ kind, title, body }) => ({ kind, title, body })),
  }
  return { ...notes, unreleased: held, releases: [release, ...notes.releases] }
}

/** Two-space JSON with one note per line, the layout the file is written in by hand. */
export function serializeNotes(notes) {
  const text = JSON.stringify(notes, null, 2)
  return `${text.replace(/\{\n\s+"kind":[^\n]*(?:\n\s+"[^\n]*)*\n\s+\}/g, (item) => item.replace(/\n\s+/g, " "))}\n`
}

/** §6.3: GitHub release body, also used as the `latest.json` notes. */
export function releaseBody(notes, version) {
  parseVersion(version)
  const footer = `Windows 데스크톱 앱 v${version}. 설치된 앱은 다음 실행 때 업데이트 배너로 이 버전을 안내함.`
  const items = notes.releases.find((release) => release.version === version)?.items ?? []
  const sections = Object.entries(KIND_LABELS).flatMap(([kind, label]) => {
    const lines = items
      .filter((item) => item.kind === kind)
      .map((item) => (item.body ? `- **${item.title}**: ${item.body}` : `- **${item.title}**`))
    return lines.length > 0 ? [`### ${label}\n\n${lines.join("\n")}`] : []
  })
  return [...sections, footer].join("\n\n")
}

/** `feat`·`fix` subjects, the commits that may deserve a note. */
export function pickNotableCommits(subjects) {
  return subjects.filter((subject) => /^(feat|fix)(\([^)]*\))?!?:/.test(subject))
}

/** A release with `feat` commits but no outgoing note may have forgotten one. A retry already stamped its notes. */
export function isNoteMissing({ outgoing, commits, notes, current, currentTagged }) {
  if (outgoing.length > 0) return false
  if (!currentTagged && notes.releases[0]?.version === current) return false
  return commits.some((subject) => subject.startsWith("feat"))
}

export function formatPreview({ outgoing, held, commits, lastTag }) {
  const list = (items, format) => (items.length > 0 ? items.map((item) => `  - ${format(item)}`) : ["  (없음)"])
  const note = (item, mark = "") =>
    `[${KIND_LABELS[item.kind] ?? item.kind}${mark}] ${item.title}${item.body ? ` — ${item.body}` : ""}`
  return [
    `이번 배포에 나갈 새 소식 (${outgoing.length}건)`,
    ...list(outgoing, (item) => note(item, raisesMinor(item) ? " · 가운데 자리" : "")),
    `베타라 다음으로 남는 새 소식 (${held.length}건)`,
    ...list(held, (item) => `${note(item)} (${item.feature})`),
    `${lastTag ? `${lastTag} 이후` : "전체"} feat·fix 커밋 (${commits.length}건)`,
    ...list(commits, (subject) => subject),
  ].join("\n")
}
