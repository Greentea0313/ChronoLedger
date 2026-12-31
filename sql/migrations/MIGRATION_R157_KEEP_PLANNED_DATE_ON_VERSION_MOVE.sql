-- MIGRATION_R157_KEEP_PLANNED_DATE_ON_VERSION_MOVE.sql
-- R157 (docs/spec/revisions_and_decisions.md R157): moving a VERSION schedule no longer overwrites the due date the user
-- chose for a linked PLANNED expense.
--   Single-day expense: due on the old start -> new start, due on the old end -> new end, any other date -> kept.
--   Expense covering the version period (version pass, generated pass, period package): follows the new period as before.
--   Expense with another multi-day period (e.g. a pickup period): kept.
-- Only the body of sync_version_expenses_trigger() changes: no table, trigger, RLS, amount or payment RPC change.
-- Other schedule types and CONFIRMED/CANCELLED rows behave as before.
-- Due dates that were already overwritten are not restored (the original dates are not stored).
-- Re-runnable.

BEGIN;

CREATE OR REPLACE FUNCTION public.sync_version_expenses_trigger()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER')
       AND (NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date) THEN
        IF NEW.schedule_type = 'VERSION' THEN
            -- R157: only dates taken from the version move with it. Any other due date was chosen by the user and is kept.
            UPDATE public.expenses AS e
            SET start_date = CASE WHEN c.covers_version THEN NEW.start_date ELSE c.next_target END,
                end_date = CASE WHEN c.covers_version THEN NEW.end_date ELSE c.next_target END,
                target_date = c.next_target
            FROM (
                SELECT x.id,
                    COALESCE(x.start_date = OLD.start_date AND x.end_date = OLD.end_date, false) AS covers_version,
                    CASE x.target_date
                        WHEN OLD.start_date THEN NEW.start_date
                        WHEN OLD.end_date THEN NEW.end_date -- R56 version pass: due on the period end.
                        ELSE x.target_date
                    END AS next_target
                FROM public.expenses AS x
                WHERE x.schedule_id = NEW.id AND x.status = 'PLANNED'
            ) AS c
            WHERE e.id = c.id AND e.status = 'PLANNED'
              -- A multi-day period other than the version period (e.g. a pickup period) is left as it is.
              AND (c.covers_version OR e.start_date IS NOT DISTINCT FROM e.end_date);
        ELSE
            UPDATE public.expenses
            SET start_date = NEW.start_date, end_date = NEW.end_date, target_date = NEW.end_date
            WHERE schedule_id = NEW.id AND status = 'PLANNED';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMIT;
