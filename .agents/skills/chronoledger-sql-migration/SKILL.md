---
name: chronoledger-sql-migration
description: Write or review a ChronoLedger Supabase schema change (table, RLS policy, trigger, SECURITY DEFINER RPC) with an idempotent migration, SCHEMA.sql sync, README check queries, a TESTS.sql smoke block and generated types, and run it on a local Supabase. Use for any sql/ or RLS/RPC change.
---

# ChronoLedger SQL Migration

Any change to money, ledger, points, RLS or SQL/RPC is a promotion condition (`.agents/rules/collaboration.md` §1): Claude works as Opus; Gemini implements as Neon (or GPT Codex) and uses Carbon only for pre-design or audit, never for `sql/**` edits; Hydrogen, Sonnet and Copilot hand over. Never touch the production database; migrations are applied by the user in the Supabase SQL Editor.

## 1. Files to change together

1. `sql/migrations/MIGRATION_<topic>.sql`: wrap in `BEGIN; … COMMIT;`, re-runnable (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY/TRIGGER IF EXISTS` before `CREATE`). If a function signature changes, `DROP FUNCTION IF EXISTS` the old one first. Right before `COMMIT;` record the run: `INSERT INTO public.schema_migration_log (name) VALUES ('<file name without .sql>');` (R169; Vitest fails without it).
2. `sql/SCHEMA.sql`: the same change for fresh installs. Place tables before the shared pending-deletion loops if you add them to those loops. Then rebuild `sql/checks/CHECK_SCHEMA_DRIFT.sql` on a database that only ran the new `SCHEMA.sql`: `node scripts/ops/build-schema-check.mjs docker exec -i supabase_db_chronoledger-local psql -U postgres -d postgres` (Vitest fails while it is stale). When the local run is deferred (§4), build it on a temporary PostgreSQL with Supabase stubs instead; the local run must still return no rows from it before merge.
3. `sql/README.md` section B: one row with the file, what it does, and check queries with expected results.
4. `sql/tests/TESTS.sql`: a rollback-only smoke block plus its line in the header table.
5. `src/types/database.types.ts`: `Row`/`Insert`/`Update`/`Relationships` for new tables and `Args`/`Returns` for new RPCs; then `npx tsc --noEmit`.
6. If this change makes an older migration stale (superseded), move it to `sql/archive/` in the same change (and move its `sql/README.md` section B row to `sql/archive/README.md`). When the user confirms that a migration was applied to the production DB, the session recording it adds `✅ 운영 적용 YYYY-MM-DD` (the confirmation date) at the start of that row's 내용 cell in the same commit; the weekly audit (`chronoledger-weekly-doc-audit`) moves rows whose marker is 7+ days old, so authors do not move production-applied files themselves (decision 2026-12-13 in `docs/spec/revisions_and_decisions.md`). Never run anything in `sql/archive/`.

## 2. Project rules for personal tables and RPCs

- New `public` tables: `ENABLE ROW LEVEL SECURITY`, then `REVOKE ALL … FROM PUBLIC, anon, authenticated` (Supabase default privileges grant ALL) and grant only what is needed.
- Personal tables also get the pending-deletion block: a `RESTRICTIVE` policy `"Block account deletion users from <table>"` and the `block_pending_account_deletion_<table>` trigger using `public.block_pending_account_data_mutations()`; add the table to both loops in `SCHEMA.sql`.
- Add `DELETE FROM public.<table> WHERE user_id = v_req.user_id;` to `purge_expired_account_deletion_requests`. A migration redefines the whole function from the current `SCHEMA.sql` body; note in the README row that it must be re-run if an older purge migration (`MIGRATION_PG_CRON.sql`, `MIGRATION_R13_CHARACTERS_AND_PRESETS.sql`, `MIGRATION_R35_FAVORITE_SCHEDULES.sql`, …) is re-applied later.
- Money and balance changes go through one `SECURITY DEFINER` RPC with `SET search_path = public`: check `auth.uid()` and `public.account_deletion_is_pending(auth.uid())`, validate input, change rows and balances in the same transaction, then `REVOKE ALL ON FUNCTION … FROM PUBLIC, anon; GRANT EXECUTE … TO authenticated;`. Never split them into client updates.
- Admin checks call `public.is_admin()` (JWT claim `app_metadata.role = 'admin'`, R170; `(SELECT public.is_admin())` in policies); never `public.users.role` (a synced copy for the UI) or `user_metadata`. `TESTS.sql` R170 fails on any other admin expression and on a changed admin policy count.
- Amounts are integer KRW `BIGINT`; points are separate integers.

## 3. TESTS.sql patterns

- Fixtures: user A (`:test_user_id`) and user B (`:other_user_id`). Act as a user with `set_config('request.jwt.claim.sub', …)` and `set_config('request.jwt.claims', …)`, then `SET LOCAL ROLE authenticated`; `RESET ROLE` afterwards.
- User A has a PENDING account deletion request from the pending-deletion block after R63 until the line that deletes it after the R35/R93 blocks; put pending-deletion checks there, and make sure `auth.uid()` is not user A when the fixture role writes user A rows.
- Expected failures: catch `insufficient_privilege` for missing grants, `raise_exception` for RPC errors and check `SQLERRM`; re-raise anything starting with `FAIL:`.
- End each block with `\echo PASS: …`.

## 4. Local run (🐳 Docker Desktop required)

- Check Docker first (PowerShell: `Get-Command docker -ErrorAction SilentlyContinue`; bash: `command -v docker`), then `docker version`:
  - **CLI found but the Server part fails (engine stopped)**: stop and ask the user to start Docker Desktop.
  - **Claude project cloud thread** (Linux container without Docker Desktop, even if a `docker` CLI exists): treat it as no Docker CLI (next bullet). The engine-stopped rule above applies only on the user's desktop PC.
  - **No Docker CLI on this PC**: a Maker finishes every other file and check, commits, and records `⚠️ LOCAL_DB_DEFERRED` (`chronoledger-maker`); a Reviewer applies the local DB merge gate (`chronoledger-reviewer`). Never skip the local run silently.
- Start the local stack outside the repository as described in `sql/README.md` section C (`npx supabase@2.120.0 init/start --workdir <folder>`, `project_id = chronoledger-local`).
- A host `psql` is not required: copy files into the DB container and run them there, which also avoids PowerShell encoding issues:
  - `docker cp sql/SCHEMA.sql supabase_db_chronoledger-local:/tmp/SCHEMA.sql`
  - `docker exec supabase_db_chronoledger-local psql -U postgres -d postgres -X -v ON_ERROR_STOP=1 -f /tmp/SCHEMA.sql`
- Apply the migration twice to prove it is re-runnable, then run `sql/tests/TESTS.sql` the same way and confirm the final rollback `PASS`. On the upgraded database (old schema + migration) also run `sql/checks/CHECK_SCHEMA_DRIFT.sql`: it must return no rows, otherwise the migration and `SCHEMA.sql` differ.
- If the local run was not possible, record it as not run in the handoff record; do not claim the SQL was executed. A Run or PR with `sql/` changes is never merged into `main` without a recorded local pass (the migration applied twice on top of the existing schema, a fresh `SCHEMA.sql` load, and `TESTS.sql` passing on a local Supabase).
- Production is never changed from an agent session: in a Claude project thread, Supabase MCP write tools (`apply_migration`, `deploy_edge_function`, secrets, branches, DDL/DML through `execute_sql`) are forbidden (`.agents/rules/collaboration.md` §5.7).
