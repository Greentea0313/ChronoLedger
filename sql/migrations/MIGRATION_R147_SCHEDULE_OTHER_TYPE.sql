-- R147: OTHER schedule kind (collabs, offline events and other non-in-game schedules). Safe to reapply.
-- Spec: docs/r147-schedule-other-category-spec.md (D1-A game required, D2-A display only).
BEGIN;
ALTER TABLE public.game_schedules DROP CONSTRAINT IF EXISTS game_schedules_schedule_type_check;
ALTER TABLE public.game_schedules ADD CONSTRAINT game_schedules_schedule_type_check
    CHECK (schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER'));
ALTER TABLE public.schedule_requests DROP CONSTRAINT IF EXISTS schedule_requests_schedule_type_check;
ALTER TABLE public.schedule_requests ADD CONSTRAINT schedule_requests_schedule_type_check
    CHECK (schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER'));

-- Keep "every schedule kind syncs its PLANNED expenses" (body identical to SCHEMA.sql apart from the type list).
CREATE OR REPLACE FUNCTION public.sync_version_expenses_trigger()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER')
       AND (NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date) THEN
        UPDATE public.expenses AS e
        SET start_date = NEW.start_date,
            end_date = NEW.end_date,
            target_date = CASE
                WHEN NEW.schedule_type <> 'VERSION' THEN NEW.end_date
                -- R56 version pass: multi-day period whose due date is the period end.
                WHEN e.start_date IS NOT NULL AND e.end_date IS NOT NULL
                     AND e.start_date <> e.end_date
                     AND (e.target_date = e.end_date OR e.target_date = OLD.end_date) THEN NEW.end_date
                ELSE NEW.start_date
            END
        WHERE e.schedule_id = NEW.id AND e.status = 'PLANNED';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
COMMIT;
