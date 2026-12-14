---
name: handoff
description: Execute the active ChronoLedger Dispatch Queue task when the user says "인수인계 문서를 확인해" (or asks to check the handoff document), record queue milestones so a sudden stop can be resumed, and write a handover checkpoint when the budget is visibly running low. Use in any coding agent working in this repository.
license: MIT
---

# ChronoLedger Handoff Protocol

`docs/handoff.md` is the shared blackboard for multi-model work. Its top section `## 🎯 Active AI Collaboration Dispatch Queue` holds the active Run, the handover checkpoint, a reservation summary and the latest finished Run. Finished Run records live in `docs/archive/handoff-archive.md`; read that file only when a task points to one of its sections. The active area holds only Runs with a model Step left; a Run whose remaining Steps are all user Steps is one row of the reservation table (`.agents/rules/collaboration.md` §5.2).

## 1. "인수인계 문서를 확인해" trigger

Run these steps immediately, without clarifying questions:

1. **Read the queue**: read only the top of the root `docs/handoff.md` (it is short by design).
   - **User notices first**: if `### 📣 사용자 알림 대기` has lines other than `현재 알림 없음`, open your reply with a separate `📣 알림` item that tells the user each notice (what happened, what needs their check, the link, `push 필요` if stated). In the same turn, remove those lines (leave `- **현재 알림 없음**` when none remain) and commit `docs/handoff.md` on its own (`git commit --only docs/handoff.md`), so the next model does not repeat them. Then continue with step 2.
2. **Pick the task**: `⚠️ HANDOVER_NEEDED` first (resume from `### 📌 중단 체크포인트`, skip finished parts), then a `🔄 IN_PROGRESS` row left by a stopped model (step 3), then a `📐 SPEC_NEEDED` row, otherwise the single `▶ READY` row. A `🔄 IN_PROGRESS (리뷰 대기)` row is a normal wait for a pre-merge review, not a stopped row: skip it and pick the `▶ READY` Reviewer row. Rows in the reservation summary (`📝 AGENDA`, 보류, 예약) are never auto-started.
   - `📐 SPEC_NEEDED` is a Chief Architect escalation (`.agents/rules/collaboration.md` §2). Only `Gemini 4 Carbon` or its Fallback 1 (`Claude Opus`, `Gemini 4 Neon`) executes it: read its `요구사항 접수 기록`, write the spec/decision and per-Step acceptance criteria (question cards for product decisions, no `src/**` edits), set it to `✅ DONE` and set the returned `Gemini 4 Hydrogen` Orchestrator row to `▶ READY`. Any other model that finds this row stops and tells the user to switch to `Gemini 4 Carbon` (or `Claude Opus` / `Gemini 4 Neon`).
3. **Hard-cutoff recovery**: if a previous model stopped without finishing its row (still `▶ READY` or `🔄 IN_PROGRESS`), run `git status --short` and `git diff` in the target workspace (`.worktrees/<run_id>` or `main`) and preserve its uncommitted changes before continuing. A `🔄 IN_PROGRESS (...)` milestone note (step 7) says what is already done: confirm its SHA with `git log` (and a recorded merge with `git branch --merged main`), then resume after that milestone instead of redoing it. Without a note, compare `git log` of the workspace and `main` with the row to find where it stopped.
3a. **Cloud-registered Run** (Run block marked `클라우드 등록`, no worktree or `run.json`): follow `.agents/rules/collaboration.md` §5.1 instead of steps 5–8 below. Edit only the files your Step row allows, against its acceptance criteria. Read an earlier Step's branch with `git fetch origin <branch>` (branch, PR and Target SHA are in the row's note), push your result on a `claude/*` or `collab/<run_id>` branch and hand it over as a PR (a review as a PR comment), and put milestones in the PR body or comments; for hard-cutoff recovery (step 3) look for them there. Never merge or push to `main`. Your Step PR does not edit `docs/handoff.md`; row status changes only in a separate queue-update PR, which the Step's own assignee may open (the step 1 notice cleanup is unchanged). A missing `.worktrees/<run_id>` or `collab/<run_id>` is not a blocker for such a Run.
4. **Load the role skill** for the row: Maker → `chronoledger-maker`, Reviewer → `chronoledger-reviewer`, Orchestrator → `chronoledger-orchestrator`. For SQL/RPC/RLS work also load `chronoledger-sql-migration`.
5. **Restore the workspace** (multi-PC): if `.worktrees/<run_id>` or the recorded Target SHA is missing locally, run `git fetch origin collab/<run_id>` before blocking. If the remote branch exists, recreate the worktree with `git worktree add --track -b collab/<run_id> .worktrees/<run_id> origin/collab/<run_id>` (when the local branch is missing too), or update an existing clean worktree with `git -C .worktrees/<run_id> pull --ff-only`. Never reset, force or overwrite local changes; a dirty worktree or a non-fast-forward pull is `🛑 BLOCKED`. If the remote branch or Target SHA is still missing, set `🛑 BLOCKED` and ask the user to run `git -C .worktrees/<run_id> push -u origin collab/<run_id>` on the previous PC.
6. **Respect scope**: work only in the row's worktree and allowed files, against its acceptance criteria. Edits, tests and commits happen inside `.worktrees/<run_id>`; queue updates go to the root `docs/handoff.md`.
7. **Milestone records**: you cannot see your remaining token or quota budget, so a run can stop without warning. Right after each milestone that is hard to redo, update your row's status cell in the root `docs/handoff.md` and commit that file alone (`git commit --only docs/handoff.md`) before starting the next part:
   - Maker implementation commit → `✅ DONE (SHA: <sha>)` and the next row `▶ READY` (the detailed record may follow in a later commit);
   - Reviewer artifact commit → `🔄 IN_PROGRESS (산출물 커밋 <sha>, 병합 전)`;
   - merge into `main` → `🔄 IN_PROGRESS (main 병합 <sha>, 재검증·문서 마감 남음)`.
   One status line is enough; the full record still comes in step 9.
8. **Baton touch**: when done, set your row to `✅ DONE (SHA: <sha>)` and the next `⏳ WAITING` row to `▶ READY`. On an unresolvable blocker set `🛑 BLOCKED` and report.
9. **Close out docs** with the `chronoledger-docs-closeout` skill, then report: what was done, verification evidence, the deploy notice `🚀 배포 필요(웹·데스크톱)` when the step put a release-requiring change on `main` (closeout §3, `docs/desktop-release.md` §1.1), and the next model (with fallbacks and target reasoning level, adding `"도구에서 High 선택"` when the target level is `High` or `XHigh`) to call with `"인수인계 문서를 확인해"`.

## 2. Docker Desktop precheck

For tasks that need local Supabase (marked `🐳`), check Docker before starting (`chronoledger-sql-migration` §4):

- **Claude project cloud thread** (Linux container without Docker Desktop, even if a `docker` CLI exists): count it as no Docker and follow the next bullet (`.agents/rules/collaboration.md` §5.8).
- **Docker installed on the user's desktop PC, engine stopped** (`docker version` has no Server part): stop immediately and tell the user "Docker Desktop을 켜고 `Engine running` 확인 필요" instead of doing other work while waiting.
- **No Docker CLI on this PC**: a Maker continues without the local DB run and records `⚠️ LOCAL_DB_DEFERRED`; a Reviewer writes the artifacts but does not merge (`🛑 BLOCKED (로컬 DB 검증 대기)`). Tell the user that the remaining step needs a PC with Docker.

## 3. Planned handover (budget visibly running low)

- Milestone records (§1 step 7) are the main defense: a model usually cannot see its quota, and a sudden stop is resumed by hard-cutoff recovery (§1 step 3). Never claim an exact remaining amount.
- **Claude project cloud threads** do not use this section for direct requests: commit and push the branch, then ask the coordinator for a reassignment with the 4-part summary (done, remaining work, decisions/assumptions, verification state; `.agents/rules/collaboration.md` §5.3). Inside a multi-model Run, still update the queue row as below; for a cloud-registered Run, push your work branch and put the `⚠️ HANDOVER_NEEDED` row and checkpoint in a separate short-lived queue-update PR so they reach `main`.
- Use this section only when you can tell in advance that the step will not finish (for example a very long session, a harness warning, or a promotion condition you are not tier-assigned for). It adds what milestones cannot: uncommitted work, assumptions, and the next model.
- Tell the user early, save all file edits, then in `docs/handoff.md`:
  1. set the row to `⚠️ HANDOVER_NEEDED`;
  2. change the assigned model to `~~Current Model~~ ➡️ [Fallback Model (Level)]` (fallback chain: `.agents/rules/collaboration.md` §1 — **when handing over due to quota exhaustion, skip models in the same exhausted quota pool**, e.g. if `Gemini Models` shared quota is exhausted, do not hand over from `Hydrogen`/`Neon`/`Carbon` to another Gemini model; route directly to the cross-pool Fallback such as `Claude Sonnet (Medium)`, `Claude Opus (High)`, `GPT Codex`, or `GitHub Copilot`);
  3. under `### 📌 중단 체크포인트 (Handover Checkpoint)` record ① completed files/tasks, ② remaining concrete tasks, ③ decisions/assumptions, ④ tests run.
- Final message: "토큰/컨텍스트 한도로 체크포인트 남김. **[대체 모델명 (추론 수준 — High/XHigh면 '도구에서 High 선택' 병기)]**으로 전환 후 `'인수인계 문서를 확인해'` 입력 필요."
