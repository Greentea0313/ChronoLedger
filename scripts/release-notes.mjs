// R177 §6.1: release notes and version suggestion for release.bat and desktop-release.yml.
//   preview      --graduating=<ids>            print outgoing and held notes; exit 3 when a note may be missing
//   next-version --graduating=<ids>            print the suggested version (ASCII, one line)
//   stamp <X.Y.Z> --graduating=<ids> [--dry-run]  move outgoing notes into `releases`
//   body <X.Y.Z> [--github-output]             print the GitHub release body, or write it as the `body` step output
// Korean text goes straight from Node to the console: Windows PowerShell 5.1 would decode captured output as CP949.
import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import {
  formatPreview,
  isNoteMissing,
  pickNotableCommits,
  releaseBody,
  serializeNotes,
  splitUnreleased,
  stampNotes,
  suggestVersion,
} from "./release-notes-core.mjs"

const EXIT_NOTE_MISSING = 3
const root = fileURLToPath(new URL("..", import.meta.url))
const notesFile = new URL("../src/lib/release-notes.json", import.meta.url)

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"))
const gitLines = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\n")
    .filter(Boolean)

/** The current version counts as released when its tag exists locally or on origin. */
function isTagged(version) {
  const tag = `desktop-v${version}`
  return (
    gitLines("tag", "-l", tag).length > 0 ||
    gitLines("ls-remote", "--tags", "origin", `refs/tags/${tag}`).length > 0
  )
}

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      graduating: { type: "string", default: "" },
      "dry-run": { type: "boolean", default: false },
      "github-output": { type: "boolean", default: false },
    },
  })
  const [command, version] = positionals
  const notes = readJson("../src/lib/release-notes.json")

  if (command === "body") {
    const body = releaseBody(notes, version)
    if (values["github-output"]) {
      const delimiter = `EOF_${randomUUID()}`
      appendFileSync(process.env.GITHUB_OUTPUT, `body<<${delimiter}\n${body}\n${delimiter}\n`, "utf8")
    } else {
      console.log(body)
    }
    return
  }

  const graduating = values.graduating.split(",").map((id) => id.trim()).filter(Boolean)
  const { outgoing, held } = splitUnreleased(notes, readJson("../src/lib/beta-features.json"), graduating)

  if (command === "stamp") {
    const stamped = stampNotes(notes, { version, outgoing, held, now: new Date() })
    if (stamped && !values["dry-run"]) writeFileSync(notesFile, serializeNotes(stamped), "utf8")
    return
  }

  const current = readJson("../package.json").version
  const currentTagged = isTagged(current)
  if (command === "next-version") {
    console.log(suggestVersion({ current, outgoing, currentTagged }))
    return
  }
  if (command === "preview") {
    // Same base tag as release-desktop.ps1.
    const [lastTag] = gitLines("tag", "-l", "--merged", "HEAD", "--sort=-v:refname", "desktop-v*")
    const range = lastTag ? `${lastTag}..HEAD` : "HEAD"
    const subjects = gitLines("log", "--no-merges", "--format=%s", range, "--", "src", "public", "src-tauri")
    const commits = pickNotableCommits(subjects)
    console.log(formatPreview({ outgoing, held, commits, lastTag }))
    if (isNoteMissing({ outgoing, commits, notes, current, currentTagged })) process.exitCode = EXIT_NOTE_MISSING
    return
  }
  throw new Error(`Unknown command '${command ?? ""}'. Use preview, next-version, stamp or body.`)
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
