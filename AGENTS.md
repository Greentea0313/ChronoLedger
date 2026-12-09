# ChronoLedger Multi-Agent Instructions

Shared guidelines for coding agents (GPT Codex, GitHub Copilot, Gemini, OpenCode, …) working in this repository.

## 1. Always Read (short)

- [.agents/rules/language.md](.agents/rules/language.md) — Always answer the user in Korean itemized style (~함, ~임), including questions and summaries.
- [.agents/rules/agent_rules.md](.agents/rules/agent_rules.md) — Think before coding, simplicity first, surgical changes.
- [.agents/rules/document_location.md](.agents/rules/document_location.md) — Project docs live in `docs/`; finished records in `docs/archive/`.
- **Chief Architect escalation** ([.agents/rules/collaboration.md](.agents/rules/collaboration.md) §2) — Every model except the Chief Architect (Gemini 4 Carbon) and its Fallback 1 (Claude Opus, Gemini 4 Neon) never specifies an out-of-scope requirement itself (open design/product decision, new spec, 3+ module restructuring, money/ledger/RLS/RPC/security design, or acceptance criteria the approved documents cannot settle): record a `📐 SPEC_NEEDED` row with a `요구사항 접수 기록` in `docs/handoff.md` and hand it to the Chief Architect.
- **Direct-request role check** ([.agents/rules/collaboration.md](.agents/rules/collaboration.md) §2.1) — When the user gives a task directly (not `"인수인계 문서를 확인해"`), open the collaboration rules, check the task against your model's role, and start the reply with `역할 확인: <모델 (레벨)> — 범위 안|밖 (<근거>)`. Out-of-scope triggers include money/ledger/points or `expenses` amount fields, RLS/SQL/RPC, browser lifecycle or async concurrency, 3+ module restructuring or open design decisions, rule/skill changes, and `src/**` edits by Gemini 4 Carbon or an Orchestrator/Chief Architect step. If out of scope, do not start it: name the model to switch to or record `📐 SPEC_NEEDED`. Record the model, level and result in the `docs/progress.md` entry. A direct request gets no queue row; Claude project cloud threads follow `collaboration.md` §5.
- **Deploy notice** ([docs/desktop-release.md](docs/desktop-release.md) §1.1, R132) — After committing to `main` a change that needs a release (`src/**` except test-only changes, `public/**`, `src-tauri/**`, build config or runtime dependencies), tell the user `🚀 배포 필요(웹·데스크톱)` and what changed — only that a release is needed, no versions or steps (the user runs the root `release.bat`, which pushes `main`, fast-forwards `release` and pushes the desktop tag). A `main` push builds only a Cloudflare Pages **Preview**; production web is the `release` branch, and the installer bundles `out/`.

## 2. Read Only When Needed (skills)

Do **not** read these up front. Open a skill only when its situation applies; each one is self-contained.

| Situation | Read |
| :--- | :--- |
| The user says **`"인수인계 문서를 확인해"`** or asks to check the handoff document | [.agents/skills/handoff/SKILL.md](.agents/skills/handoff/SKILL.md) |
| Your queue row is Maker | [.agents/skills/chronoledger-maker/SKILL.md](.agents/skills/chronoledger-maker/SKILL.md) |
| Your queue row is Reviewer | [.agents/skills/chronoledger-reviewer/SKILL.md](.agents/skills/chronoledger-reviewer/SKILL.md) |
| You register, route or close out a Run | [.agents/skills/chronoledger-orchestrator/SKILL.md](.agents/skills/chronoledger-orchestrator/SKILL.md) |
| Any `sql/`, RLS, trigger or RPC change | [.agents/skills/chronoledger-sql-migration/SKILL.md](.agents/skills/chronoledger-sql-migration/SKILL.md) |
| After finishing a step: update `docs/` | [.agents/skills/chronoledger-docs-closeout/SKILL.md](.agents/skills/chronoledger-docs-closeout/SKILL.md) |
| Weekly 7-day documentation integrity audit | [.agents/skills/chronoledger-weekly-doc-audit/SKILL.md](.agents/skills/chronoledger-weekly-doc-audit/SKILL.md) |
| Choosing a model or fallback | [.agents/rules/collaboration.md](.agents/rules/collaboration.md) |

Tools with native project-skill support load these on demand: Google Antigravity reads `.agents/skills/` directly; Claude Code reads the copy in `.claude/skills/` (kept in sync by `scripts/collaboration/Sync-Skills.ps1`). GitHub Copilot and GPT Codex support is unconfirmed, so open the files above manually when their situation applies.

## 3. Key Project Documents & Code Paths

- **Specifications & Requirements Authorities**:
  - `docs/spec/SRS.md` (Software Requirements Specification, top-level functional authority)
  - `docs/spec/SPEC.md` (Feature & UI specification summary)
  - `docs/spec/revisions_and_decisions.md` (Product decisions & change history)
  - `docs/spec/ChronoLedger_UI_Design_Sheet.md` (UI design sheet & layout guide)
- **Database Schema & Migrations**:
  - `sql/SCHEMA.sql` (Official baseline DB schema DDL)
  - `sql/*.sql` (Classified migrations, seeds, tests, and archive in `sql/README.md`)
- **Operations & Handoff Documents**:
  - `docs/handoff.md` (Active dispatch queue & session handover checkpoints)
  - `docs/to-do.md` (Full roadmap & step-by-step task backlog)
  - `docs/progress.md` (Development progress & milestone logs)
  - `docs/changelog.md` (Detailed change history)
  - `docs/architecture.md` (System architecture & module structure)
  - `docs/known-pitfalls.md` (Known pitfalls & troubleshooting notes)
  - `docs/archive/*-archive.md` (Finished run records and old log entries; read only when a task points to them)
- **Collaboration Artifacts & Verification Scripts**:
  - `artifacts/schemas/review.schema.json` (Code review JSON schema)
  - `artifacts/schemas/test.schema.json` (Test result JSON schema)
  - `scripts/collaboration/New-CollaborationRun.ps1` (Isolated worktree creation script)
  - `scripts/collaboration/validate_collaboration_artifact.py --artifact <json> --schema <schema>` (Artifact schema validation script)
