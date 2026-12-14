---
name: chronoledger-weekly-doc-audit
description: Audit the integrity of ChronoLedger documents updated during the last 7 days (cross-doc consistency, archive rules, Git SHA validity, SQL doc sync, broken markdown links, and Korean itemized style), list merged worktrees and branches and branches of PRs closed without merge as cleanup candidates, move overdue records into docs/archive and production-applied SQL migrations into sql/archive, commit, and leave a user notice in docs/handoff.md. Use weekly or whenever auditing recent documentation changes.
---

# ChronoLedger Weekly Document Integrity Audit

Audit all project documents (`docs/`, `sql/README.md`, `artifacts/`, `.agents/`) modified within the past 7 days and produce a concise, evidence-based integrity report.

## When to use

- When the user asks to audit documentation updated in the past week, or from a weekly scheduled task.
  - Prefer a **local** scheduled task on the PC that holds the run worktrees (for example a scheduled task in the Claude desktop app). A cloud run (Claude Code `/schedule`) sees only the pushed repository: skip the worktree and local-branch checks there (remote branches are still checked) and say so in the report. Unpushed cloud commits are lost, so a cloud run pushes a `claude/*` branch and opens a PR with the audit commit instead of leaving it local (`.agents/rules/collaboration.md` §5).
- Do **not** modify `src/**` or `sql/**` (migrations, `SCHEMA.sql`, tests) during this audit. The only `sql/**` exception is the SQL archive move in step 3: `git mv sql/migrations/<file> sql/archive/<file>` with no content change, and cutting that file's `sql/README.md` Table B row verbatim into `sql/archive/README.md` (decision 2026-12-13 D2 in `docs/spec/revisions_and_decisions.md`).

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
     - **SQL archive candidates (outside the 7-day scope)**: judge every `sql/migrations/*.sql` file by its `sql/README.md` Table B row (decision 2026-12-13 D1–D4).
       - **Evidence**: only the marker `✅ 운영 적용 YYYY-MM-DD` at the start of the row's 내용 cell counts. Do not infer an application date from `handoff.md`, `to-do.md` or `progress.md` prose. A row without the marker whose R item records a production apply is a `표지 추가 후보` (report the evidence file and line); a file that only looks superseded (stale) is `확인 필요`. Neither is moved.
       - **Move candidate**: marker date is 7+ days before the audit date (KST) and no guard below applies.
       - **Guards (skip and report the reason)**: ① the row, the R item's `docs/to-do.md` line or a `docs/handoff.md` row for it mentions `LOCAL_DB_DEFERRED`, or that R item's Run is still active in `docs/handoff.md`. Take the R number only from the file name (`MIGRATION_R<n>[letter]_…`); if it has none, skip. Match case-insensitively, drop any `_REV…` suffix and allow a hyphen before the letter (`R107C` = `R107-C` = Run ID `r107c-…`). If no line for that R item exists in `docs/to-do.md` or `docs/archive/to-do-archive.md`, skip (fail-closed). ② Any part of `sql/README.md` other than the rows moved in this audit (staying Table B rows and every other section such as §A, §C, §D) names this file; rows moved together may name each other, so repeat until nothing staying names a candidate. A prerequisite written as an R number (`R107A 적용 후 실행함`) is not a mention, since it presumes production application. ③ `git grep -n "<file name>" -- src scripts .github supabase sql/tests sql/seed` finds a reference (a comment-only reference also blocks; label it `코드 주석 참조` in the report). ④ The file, `sql/README.md` or `sql/archive/README.md` has uncommitted changes.
   - **Git SHA, worktree & branch reality check**:
     - Verify cited commit SHAs in the 7-day doc diff exist (`git cat-file -t <sha>`). If a SHA is missing, check whether the doc says its branch was not pushed (`원격 미push`, `push 안 함`); report that case as "다른 PC에만 있음(push 필요)", not as a broken SHA.
     - **Merged worktree & branch cleanup candidates (report only)**: list what is already merged into `origin/main` and could be removed.
       - Worktrees (local runs only): Run worktrees in `git worktree list` whose branch is merged.
       - Branches: local (`git branch --merged origin/main`, local runs only) and remote (`git branch -r --merged origin/main`), including `collab/<run_id>`, `claude/*` and other topic branches.
       - Exclude `main`, `release`, the branch checked out in any worktree that is not itself a candidate, every branch or worktree of a Run still listed as active in `docs/handoff.md` or kept as a user-confirmation row in the `docs/handoff.md` reservation table (even when merged, for example while a user step is open, `.agents/rules/collaboration.md` §5.2; match the row by its Run ID — `collab/<run_id>`, `.worktrees/<run_id>` — and any branch named in the row or its archived record, and report `확인 필요` instead of a candidate when the match is uncertain), any branch with an open PR, and every unmerged branch except the closed-PR candidates below (an unmerged branch with no PR is never a candidate). A branch whose PR GitHub shows as merged but that `--merged` does not list (squash or rebase merge) is `확인 필요`, not a candidate.
       - For each candidate report the name, local or remote, the merge evidence (`git merge-base --is-ancestor <branch> origin/main`) and its last commit date.
     - **Closed-PR (unmerged) branch candidates (report only)**: list unmerged branches whose PR was closed without merge (for example a rejected PR), so the user can decide whether to discard them.
       - Find them with the GitHub PR list (`gh api "repos/{owner}/{repo}/pulls?state=all&head={owner}:<branch>"`). A branch qualifies only when it has at least one PR, every PR for it is closed with no `merged_at`, and none is open. Apply the same exclusions as above (`main`, `release`, active Run, user-confirmation reservation row, open PR, branch checked out in a non-candidate worktree).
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
   - Move the SQL archive candidates from step 2:
     - `git mv sql/migrations/<file> sql/archive/<file>` for each; never edit the file.
     - Cut each file's Table B row from `sql/README.md` and paste it unchanged into a new section `## 운영 적용 완료 후 이관된 마이그레이션 (YYYY-MM-DD 주간 감사 이관, N건)` in `sql/archive/README.md`, placed right above the newest existing 이관 section, with the same header and separator rows (`| 파일 | 내용 | 확인 쿼리 → 기대 결과 |`). If a section with today's date already exists, append to its table and update only its count. Keep the Table B order; change no other line of either README.
     - Check that each pasted row has 4 `|` (`docs/known-pitfalls.md` #41) and that `git diff -M --stat` shows each move as a 100% rename.
     - Fix markdown links (`](…migrations/<file>)`) to the moved file in `docs/**/*.md`, `.agents/**` and `CLAUDE.md`; leave backticked paths and `artifacts/**` history unchanged. Confirm with `git grep -n "migrations/<file>" -- src scripts .github supabase sql` that nothing executable still points to the old path.
   - Every other finding (inconsistency, broken link, style, SHA, worktree, branch, SQL sync, SQL `표지 추가 후보` and stale `확인 필요`) stays report-only; fixing those needs judgment and is done only when the user asks.

4. **Write the report and the user notice, then commit**:
   - Write the report to `docs/doc-audit-report.md` (overwrite the previous one) in Korean itemized style (`~함`, `~임`): 대상 기간, 갱신 파일 수(미커밋 포함 여부), 원격 동기화 상태, 통과 항목, 경고·불일치 항목(파일·라인·근거), 이관한 항목(SQL 이관은 파일·표지 날짜), SQL 보관 판정(이관 제외 사유, `표지 추가 후보`와 근거 위치, stale `확인 필요`), 정리 후보(병합된 worktree·브랜치와 `닫힌 PR(미병합)` 브랜치를 구역으로 나눔), 확인 필요 항목.
   - Unattended runs add one line under `### 📣 사용자 알림 대기` near the top of `docs/handoff.md`: date, `주간 문서 감사`, what was moved, how many items need the user's check, a link to `doc-audit-report.md`, and `push 필요` for a local run (a local audit never pushes) or the PR link for a cloud run (it pushes a `claude/*` branch and opens a PR, see above). Replace the `현재 알림 없음` line if it is there; keep any other pending notice.
   - Verify with `git diff --check`, then commit only the files this audit touched (`git commit --only <files>`, both paths of each `git mv`), with a message such as `docs(audit): weekly doc audit YYYY-MM-DD and archive moves`. Do not push from a local run; the user decides when to push (cloud runs open a PR as above). An audit PR whose only `sql/**` changes are 100% renames and README row moves needs no independent Opus review or local DB gate and is merged after the user confirms; any other `sql/**` change in it removes that exemption (decision 2026-12-13 D5).
   - When the user ran the audit in a conversation, report the result in the reply and skip the notice line, since the user has already been told. Scheduled or unattended runs always write it.
