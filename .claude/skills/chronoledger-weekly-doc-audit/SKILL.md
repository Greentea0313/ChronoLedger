---
name: chronoledger-weekly-doc-audit
description: Audit the integrity of ChronoLedger documents updated during the last 7 days (cross-doc consistency, archive rules, Git SHA validity, SQL doc sync, broken markdown links, and Korean itemized style), list merged worktrees and branches and branches of PRs closed without merge as cleanup candidates, move overdue records into docs/archive, commit, and leave a user notice in docs/handoff.md. Use weekly or whenever auditing recent documentation changes.
---

# ChronoLedger Weekly Document Integrity Audit

Audit all project documents (`docs/`, `sql/README.md`, `artifacts/`, `.agents/`) modified within the past 7 days and produce a concise, evidence-based integrity report.

## When to use

- When the user asks to audit documentation updated in the past week, or from a weekly scheduled task.
  - Prefer a **local** scheduled task on the PC that holds the run worktrees (for example a scheduled task in the Claude desktop app). A cloud run (Claude Code `/schedule`) sees only the pushed repository: skip the worktree and local-branch checks there (remote branches are still checked) and say so in the report. Unpushed cloud commits are lost, so a cloud run pushes a `claude/*` branch and opens a PR with the audit commit instead of leaving it local (`.agents/rules/collaboration.md` §5).
- Do **not** modify `src/**` or `sql/**` (migrations, `SCHEMA.sql`, tests) during this audit.

## Workflow

1. **Sync and collect the 7-day change scope**:
   - Run `git fetch --prune origin` first, so branches and SHAs pushed from other PCs are visible and remote branches already deleted on `origin` drop out of the branch check. Do not pull, reset or switch branches; if the local branch is behind or ahead of its remote, note it in the report.
   - Run `git log --since="7 days ago" --name-only --pretty=format:"%h %ad %s" --date=short -- docs/ sql/ artifacts/ .agents/`.
   - Add uncommitted changes from `git status --short -- docs/ sql/ artifacts/ .agents/` and mark them as uncommitted in the report.
   - Deduplicate the file list. If nothing changed in the last 7 days and nothing is uncommitted, report `"최근 7일간 갱신된 문서 없음"` and stop.

2. **Run the 6-point integrity audit**:
   - **Cross-doc consistency (`handoff.md` ↔ `to-do.md` ↔ `progress.md` ↔ `changelog.md`)**:
     - Verify every Run, status, and merge SHA mentioned in `docs/handoff.md` matches `docs/to-do.md` (`[x]`/`[ ]`), `docs/progress.md`, and `docs/changelog.md`.
     - Flag finished or already-applied items lingering in the `handoff.md` reservation/agenda summary table.
   - **Archive & size hygiene (`chronoledger-docs-closeout` §2 & `chronoledger-sql-migration` §1-6)**:
     - `docs/handoff.md` must keep only the active Run table(s), handover checkpoint, reservation/agenda summary, and **one** latest finished Run record.
     - `docs/progress.md` and `docs/changelog.md` should keep roughly two weeks of entries; flag older entries for `docs/archive/` migration.
     - Flag fully completed `R` items in `docs/to-do.md` (with no open children) that are ready for `docs/archive/to-do-archive.md`.
     - **Finished spec documents (R140, outside the 7-day scope)**: list every R/T spec or design document directly under `docs/` (`r*-spec.md`, `r*-design.md`, `t*-spec.md`) and judge each against `docs/to-do.md` / `docs/archive/to-do-archive.md` with the `chronoledger-docs-closeout` §2 rule (every covered R item `[x]` or open only for optional follow-ups; no user wait, open question, active Run or `📐 SPEC_NEEDED` row). Those that qualify are archive candidates for `docs/archive/specs/`. List review/research documents (`*-review.md`, `*-research.md`, `competitive-analysis-*.md`) whose topic looks finished as `확인 필요` only.
     - Flag `sql/migrations/*.sql` files that have been applied to production for 7+ days without pending local/production checks (`⚠️ LOCAL_DB_DEFERRED` etc.) as candidates to move to `sql/archive/` (along with their `sql/README.md` Table B rows to `sql/archive/README.md`).
   - **Git SHA, worktree & branch reality check**:
     - Verify cited commit SHAs in the 7-day doc diff exist (`git cat-file -t <sha>`). If a SHA is missing, check whether the doc says its branch was not pushed (`원격 미push`, `push 안 함`); report that case as "다른 PC에만 있음(push 필요)", not as a broken SHA.
     - **Merged worktree & branch cleanup candidates (report only)**: list what is already merged into `origin/main` and could be removed.
       - Worktrees (local runs only): Run worktrees in `git worktree list` whose branch is merged.
       - Branches: local (`git branch --merged origin/main`, local runs only) and remote (`git branch -r --merged origin/main`), including `collab/<run_id>`, `claude/*` and other topic branches.
       - Exclude `main`, `release`, the branch checked out in any worktree that is not itself a candidate, every branch or worktree of a Run still listed as active in `docs/handoff.md` (even when merged, for example while a user step is open), any branch with an open PR, and every unmerged branch except the closed-PR candidates below (an unmerged branch with no PR is never a candidate). A branch whose PR GitHub shows as merged but that `--merged` does not list (squash or rebase merge) is `확인 필요`, not a candidate.
       - For each candidate report the name, local or remote, the merge evidence (`git merge-base --is-ancestor <branch> origin/main`) and its last commit date.
     - **Closed-PR (unmerged) branch candidates (report only)**: list unmerged branches whose PR was closed without merge (for example a rejected PR), so the user can decide whether to discard them.
       - Find them with the GitHub PR list (`gh api "repos/{owner}/{repo}/pulls?state=all&head={owner}:<branch>"`). A branch qualifies only when it has at least one PR, every PR for it is closed with no `merged_at`, and none is open. Apply the same exclusions as above (`main`, `release`, active Run, open PR, branch checked out in a non-candidate worktree).
       - Remote branches are the main target; in local runs also include a local branch or Run worktree on the same branch. If GitHub cannot be queried, skip this check and say so in the report.
       - If the branch tip is not the head SHA of its last closed PR (`head.sha`), commits were added after closing: report it as `확인 필요`, not as a candidate.
       - For each candidate report the name, local or remote, the PR number and closing date, the commits not in `origin/main` (`git rev-list --count origin/main..<branch>`) and the last commit date.
       - Show these in a separate `닫힌 PR(미병합)` section of the report, apart from the merged candidates: deleting them discards work that never reached `main`, and a local branch needs `git branch -D` instead of `-d`.
     - **Deletion (both kinds)**: never delete during the audit. Remove a worktree or branch (`git worktree remove`, `git branch -d` or `-D` for a closed-PR branch, `git push origin --delete`) only after the user confirms the exact list in the conversation; unattended runs never delete (`chronoledger-orchestrator` step 9).
   - **SQL doc sync (when `sql/` changed in the last 7 days)**:
     - Cross-check new/updated `sql/migrations/*.sql` against `sql/SCHEMA.sql`, `sql/README.md` Table B (check query + ordering notes), and `sql/tests/TESTS.sql`.
     - Count `|` in each changed Table B row: it must equal the column count + 1. A `|` inside a check query (for example a regex alternation) splits the cell (`docs/known-pitfalls.md` #41).
     - For every function that several migrations redefine in full (for example `purge_expired_account_deletion_requests`), compare the body in the most recently added migration with `sql/SCHEMA.sql`. A difference means a later migration would drop another run's change when applied in order (R102-REV-01). Also check that the README rows state the required application order.
   - **Markdown link & path check**:
     - Inspect relative links (`[text](path)`) in the modified `docs/**/*.md` files and verify target files exist in the repository.
   - **Language & location rules (`.agents/rules/language.md`, `document_location.md`)**:
     - Verify operating docs (`handoff.md`, `progress.md`, `changelog.md`, `to-do.md`) use Korean itemized style (`~함`, `~임`, `~됨`) without polite declarative endings (`~습니다`, `~해요`, `~입니다`).
     - Skip text inside backticks or quotation marks before checking: records often quote UI messages verbatim (for example `"DB 업데이트(R39) 적용 후 알림 설정을 저장할 수 있습니다."`), and those are not violations.
     - Confirm no external session paths (e.g., `brain/...`) were written into `docs/`.

3. **Apply archive moves (the only automatic edit)**:
   - Move the archive candidates found in step 2 following `chronoledger-docs-closeout` §2: extra finished Run records from `docs/handoff.md` to the top of `docs/archive/handoff-archive.md`, entries older than about two weeks from `docs/progress.md` / `docs/changelog.md` to their archive files, and finished `R` items with no open child from `docs/to-do.md` to `docs/archive/to-do-archive.md`. Cut and paste only; never reword, merge or drop text.
   - Move qualifying finished spec documents with `git mv` to `docs/archive/specs/` and fix their links as `chronoledger-docs-closeout` §2 describes (links inside the moved file, inbound links in `docs/**/*.md`, `.agents/**`, `CLAUDE.md`; never `artifacts/**`, `sql/**`, `src/**`, `scripts/**`). Then re-run the markdown link check on the moved files and every file whose links changed, and list each move in the report.
   - Skip the moves (report them as candidates instead) when any of `docs/handoff.md`, `docs/progress.md`, `docs/changelog.md`, `docs/to-do.md`, `docs/archive/*` or a spec document to be moved (or a file whose links would change) already has uncommitted changes, because another session or the user may be editing them.
   - Every other finding (inconsistency, broken link, style, SHA, worktree, branch, SQL sync) stays report-only; fixing those needs judgment and is done only when the user asks.

4. **Write the report and the user notice, then commit**:
   - Write the report to `docs/doc-audit-report.md` (overwrite the previous one) in Korean itemized style (`~함`, `~임`): 대상 기간, 갱신 파일 수(미커밋 포함 여부), 원격 동기화 상태, 통과 항목, 경고·불일치 항목(파일·라인·근거), 이관한 항목, 정리 후보(병합된 worktree·브랜치와 `닫힌 PR(미병합)` 브랜치를 구역으로 나눔), 확인 필요 항목.
   - Unattended runs add one line under `### 📣 사용자 알림 대기` near the top of `docs/handoff.md`: date, `주간 문서 감사`, what was moved, how many items need the user's check, a link to `doc-audit-report.md`, and `push 필요` for a local run (a local audit never pushes) or the PR link for a cloud run (it pushes a `claude/*` branch and opens a PR, see above). Replace the `현재 알림 없음` line if it is there; keep any other pending notice.
   - Verify with `git diff --check`, then commit only the files this audit touched (`git commit --only <files>`), with a message such as `docs(audit): weekly doc audit YYYY-MM-DD and archive moves`. Do not push from a local run; the user decides when to push (cloud runs open a PR as above).
   - When the user ran the audit in a conversation, report the result in the reply and skip the notice line, since the user has already been told. Scheduled or unattended runs always write it.
