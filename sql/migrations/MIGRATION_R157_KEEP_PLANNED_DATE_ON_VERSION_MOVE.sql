-- MIGRATION_R157_KEEP_PLANNED_DATE_ON_VERSION_MOVE.sql
-- R157 (docs/spec/revisions_and_decisions.md R157): moving a VERSION schedule no longer overwrites the due date the user
-- chose for a linked PLANNED expense.
--   Single-day expense: due on the old start -> new start, due on the old end -> new end, any other date -> kept.
--   Expense covering the version period and every version pass (generated or due on its period end): follows the new period.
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
            -- Dates are computed from the updated row itself (no self join), so a date saved concurrently is not lost.
            UPDATE public.expenses AS e
            SET (start_date, end_date, target_date) = (
                SELECT
                    CASE WHEN k.follows_version THEN NEW.start_date WHEN k.is_period THEN e.start_date ELSE k.due_date END,
                    CASE WHEN k.follows_version THEN NEW.end_date WHEN k.is_period THEN e.end_date ELSE k.due_date END,
                    CASE
                        WHEN NOT k.follows_version AND k.is_period THEN e.target_date
                        WHEN k.is_period AND e.target_date = e.end_date THEN NEW.end_date -- R56 version pass: due on the period end.
                        WHEN k.is_period AND e.target_date = e.start_date THEN NEW.start_date
                        ELSE k.due_date
                    END
                FROM (
                    SELECT p.is_period,
                        CASE
                            -- A pass (generated, or due on its period end) follows even if its period is stale, e.g. restored
                            -- after a cancel. Another period, such as a pickup period, is not the version's to move
                            -- (a pass never links a pickup, R136).
                            WHEN p.is_period THEN p.is_version_period OR e.template_id IS NOT NULL
                                OR (e.target_date = e.end_date AND e.pickup_schedule_id IS NULL)
                            -- One-day version: only a generated pass covers it, anything else is a single-day expense.
                            ELSE p.is_version_period AND e.template_id IS NOT NULL
                        END AS follows_version,
                        CASE e.target_date
                            WHEN OLD.start_date THEN NEW.start_date
                            WHEN OLD.end_date THEN NEW.end_date
                            ELSE e.target_date
                        END AS due_date
                    FROM (
                        SELECT COALESCE(e.start_date <> e.end_date, false) AS is_period,
                            COALESCE(e.start_date = OLD.start_date AND e.end_date = OLD.end_date, false) AS is_version_period
                    ) AS p
                ) AS k
            )
            WHERE e.schedule_id = NEW.id AND e.status = 'PLANNED';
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
