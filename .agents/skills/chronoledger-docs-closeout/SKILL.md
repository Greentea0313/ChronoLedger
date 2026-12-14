---
name: chronoledger-docs-closeout
description: Update ChronoLedger operating documents (docs/handoff.md, progress.md, changelog.md, to-do.md, architecture.md, known-pitfalls.md) after finishing a Dispatch Queue step or other meaningful work, and move finished records into docs/archive. Use at the end of a task, not at the start.
---

# ChronoLedger Docs Closeout

Write every operating document in Korean itemized style (`~함`, `~임`, `~됨`). Keep entries short, factual and useful to the next agent. Do not claim work is complete unless it was verified; mark anything uncertain as needing verification.

## 1. What to write after a queue step

| File | When | What |
| :--- | :--- | :--- |
| `docs/handoff.md` | every step | Update your row status and add one `#### 📝 <run> Step N 완료 기록` block (Target SHA, changed files, decisions, checks actually run, what is left). This is the only detailed record. Cloud-registered Run (`클라우드 등록`): do not edit it in the Step PR; row status goes in the queue-update PR and the detailed record in the PR body (`.agents/rules/collaboration.md` §5.1). |
| `docs/progress.md` | every step | One short entry at the top: who, result, next step (3–5 lines). Do not copy the handoff record. For a direct (non-queue) request, the entry also names the model, level and role-check result (`역할 확인: 범위 안` or `범위 밖 — 사용자 지시, 리뷰: <모델>`; `.agents/rules/collaboration.md` §2.1). A Claude project cloud thread adds `(PR #N)` or `(PR #N, 리뷰: <모델>)`; the review details live only in the PR comment (§5.4). |
| `docs/changelog.md` | only when work is merged into `main` (or a `main` direct fix) | One entry at the top describing user-visible or structural changes. |
| `docs/to-do.md` | when an item is finished or a new follow-up appears | Tick or add the `R` item; keep the label short. A ticked item with no open child moves to the top of `docs/archive/to-do-archive.md` in the same commit (§2). If a user check is still pending, add it as an open child `- [ ] 사용자 확인: …` instead of writing `남음` inside a ticked item. |
| `docs/architecture.md` | when files, modules or responsibilities change | Update the affected section only. |
| `docs/known-pitfalls.md` | when a repeated failure or useful workaround is found | Add one item. |
| `sql/README.md` | when the user confirms a migration was applied to the production DB | Add `✅ 운영 적용 YYYY-MM-DD` (the confirmation date) at the start of that file's Table B 내용 cell. The weekly audit moves the file to `sql/archive/` once the marker is 7+ days old (`chronoledger-sql-migration` §1-6). |

Prepend new entries at the top of each file, preserve each file's existing format, and never rewrite a whole document. If parallel PRs conflict at the top of `progress.md`/`changelog.md`, the PR merged later merges the base and keeps both entries, newest first (`.agents/rules/collaboration.md` §5.10).

## 2. Keep the documents small (archive rules)

- `docs/handoff.md` keeps only: the active Run table and its acceptance criteria, `### 📌 중단 체크포인트`, the reservation/hold/agenda summary table, and the **latest** finished Run record.
- When a Run's remaining Steps are all user Steps (release, device checks), move it out of the active area into one row of the reservation table with its user instructions, Run ID and branch or worktree names, and move its records to the top of `docs/archive/handoff-archive.md` (`.agents/rules/collaboration.md` §5.2, D5). For a cloud-registered Run do this in the queue-update PR.
- When a Run is closed out (merged or abandoned), move the previous "직전 완료 Run" block to the top of `docs/archive/handoff-archive.md` (right under its header) and put the newly finished Run in its place.
- `docs/progress.md` and `docs/changelog.md`: keep about two weeks of entries. Move older entries to the top of `docs/archive/progress-archive.md` / `docs/archive/changelog-archive.md`.
- `docs/to-do.md`: move finished `R` items (and sections with no open item) to the top of `docs/archive/to-do-archive.md` in the same step that ticks them. Never move an item that still has an open child. The weekly audit (`chronoledger-weekly-doc-audit`) moves anything left behind.
- **Finished spec documents** (R140): in the same commit that ticks an `R` item, check the spec or design document it points to (`docs/r*-spec.md`, `docs/r*-design.md`, `docs/t*-spec.md` — files named after an R/T item, directly under `docs/`). Move it with `git mv` to `docs/archive/specs/` only when **every** R item it covers is either `[x]` or `[ ]` with only optional follow-ups open (`후속(P4, 선택)`, `*-CLEANUP`, items marked `사용자 지목 시`). Do not move it while any covered item still has a user wait (`사용자 확인:`, Step 4, production DB apply, index request), an open question, an active Run or a `📐 SPEC_NEEDED` row pointing to it; a bundle spec (`r113-r116-…`) moves only when its last R item qualifies. Review, research and comparison documents (`*-review.md`, `*-research.md`, `competitive-analysis-*.md`) are not moved automatically.
- After a spec move, fix the links: ① relative links inside the moved file (it is now two levels deeper, so `../src/…` becomes `../../../src/…` and `r136-….md` siblings left in `docs/` become `../../r136-….md`), ② inbound markdown links in `docs/**/*.md` (archive included), `.agents/**` and `CLAUDE.md`. Leave old paths in `artifacts/**` (historical records), `sql/**`, `src/**` and `scripts/**` unchanged. Confirm with `git grep -n "<old file name>" -- docs .agents CLAUDE.md` that only intended mentions remain.
- Archive files are not read during normal work; search them only when a task points to a section.
- When archiving a finished Run, keep its step table and completion records; replace long acceptance-criteria blocks with the design-document pointer or a 1–3 line summary.
- Archive moves are plain cut-and-paste and may be delegated to a lightweight subagent (Antigravity `invoke_subagent` with `Model: "flash_lite"` or `"inherit"`); check the moved text with `git diff` before committing.

## 3. Final report

Always re-read the active queue in the root `docs/handoff.md` right before reporting the next step—never rely on earlier conversation context, because another agent or session may have updated or closed a Run in parallel. Report the queue state, the next model to call with `"인수인계 문서를 확인해"`, which documents were updated, follow-ups added, and which expected documents were not updated and why.

**Deploy notice (R132)**: a `main` push builds only a Cloudflare Pages Preview; production web is the `release` branch and the installer bundles the web build (`frontendDist: ../out`), so neither reaches users until a release. If this step committed to `main` (merge or direct fix), or opened a PR whose merge would do so (Claude project cloud thread), a change that `docs/desktop-release.md` §1.1 marks as needing a release (`src/**` except test-only changes, `public/**`, `src-tauri/**`, build config, runtime dependencies), add a `🚀 배포 필요(웹·데스크톱)` line with the reason (what changed) to the final report and to the step's `docs/handoff.md`/`docs/progress.md` record. State only that a release is needed: the user releases web and desktop together with the root `release.bat`, so do not list versions or release steps. Check pending changes since the last `desktop-v*` tag with the command in §1.1. Docs-, SQL-, Edge Function-, workflow- or test-only steps need no notice.
