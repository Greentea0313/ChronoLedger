# R131 iteration-01 review notes

Scope: Base 4d3761a ↔ Target 841f5da (Step 1 c85d5ea SQL/types, Step 2 841f5da wallet UI).

- add_wallet_balance: SECURITY DEFINER, search_path=public, auth.uid() and account_deletion_is_pending checks before any write, platform whitelist, amount > 0, missing wallet created with the same defaults as adjust_wallet_balance, row locked FOR UPDATE before a single UPDATE, MANUAL_ADD ledger row with balance_after equal to the new balance, total_asset untouched, EXECUTE revoked from PUBLIC/anon and granted to authenticated. Migration body matches SCHEMA.sql (whitespace only differs for adjust_wallet_balance).
- Constraint swap drops every CHECK whose definition mentions transaction_type; SCHEMA.sql and the migrations folder hold only one such CHECK, so nothing else is lost. Only the history modal reads transaction_type on the client; the R113 export copies rows as-is.
- adjust_wallet_balance keeps its signature and behaviour and gains the pending-deletion guard.
- Widget: add tab default, safe-integer >= 1 validation including current + amount, preview, offline guard, no fallback to adjust_wallet_balance on PGRST202/42883; adjust tab unchanged. History modal queries both types with distinct badges and labels.
- No blocking findings.
