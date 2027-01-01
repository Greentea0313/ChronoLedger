-- R180: bring the production schema back in line with sql/SCHEMA.sql (16 rows of the first CHECK_SCHEMA_DRIFT.sql run).
-- Decision: docs/spec/revisions_and_decisions.md R180. Needs MIGRATION_R169_SCHEMA_MIGRATION_LOG.sql and
-- MIGRATION_R158_SUBSCRIPTION_DUE_DATES.sql first. Re-runnable. sql/SCHEMA.sql already has every definition below.
BEGIN;

-- 1. FR-052: pausing a subscription deletes its unpaid planned cycles. The legacy trigger cancelled them instead, and the
--    cancelled rows kept the same month or version from being generated again after a resume.
DROP TRIGGER IF EXISTS trg_cancel_planned_expenses_on_template_deactivation ON public.subscription_templates;
DROP FUNCTION IF EXISTS public.cancel_planned_expenses_on_template_deactivation();

CREATE OR REPLACE FUNCTION public.delete_planned_expenses_on_template_deactivation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.is_active = true AND NEW.is_active = false THEN
        DELETE FROM public.expenses
        WHERE template_id = NEW.id AND status = 'PLANNED';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_delete_planned_expenses_on_template_deactivation ON public.subscription_templates;
CREATE TRIGGER trg_delete_planned_expenses_on_template_deactivation
AFTER UPDATE OF is_active ON public.subscription_templates
FOR EACH ROW EXECUTE FUNCTION public.delete_planned_expenses_on_template_deactivation();

-- 2. Legacy 9-argument payment RPC with the old payment rules. The app calls the 11-argument one.
DROP FUNCTION IF EXISTS public.process_expense_payment(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE);

-- 3. Column defaults and constraints.
ALTER TABLE public.account_deletion_requests ALTER COLUMN id SET DEFAULT uuid_generate_v4();
ALTER TABLE public.subscription_templates ALTER COLUMN billing_day SET DEFAULT 1;

DO $$
DECLARE
    v_count BIGINT;
BEGIN
    SELECT count(*) INTO v_count
    FROM public.subscription_templates
    WHERE cycle_type = 'VERSION_PASS' AND (category <> '게임' OR game_id IS NULL);
    IF v_count > 0 THEN
        RAISE EXCEPTION 'R180 중단: 분류가 게임이 아닌 버전 패스 구독이 %건 있음. 아무것도 바꾸지 않음.', v_count;
    END IF;
END $$;

ALTER TABLE public.subscription_templates DROP CONSTRAINT IF EXISTS chk_subscription_template_cycle_type;
ALTER TABLE public.subscription_templates DROP CONSTRAINT IF EXISTS subscription_templates_cycle_type_check;
ALTER TABLE public.subscription_templates ADD CONSTRAINT subscription_templates_cycle_type_check
    CHECK (cycle_type IN ('MONTHLY_DAY', 'INTERVAL_30', 'VERSION_PASS'));

ALTER TABLE public.subscription_templates DROP CONSTRAINT IF EXISTS chk_subscription_template_version_pass;
ALTER TABLE public.subscription_templates ADD CONSTRAINT chk_subscription_template_version_pass
    CHECK (cycle_type <> 'VERSION_PASS' OR (category = '게임' AND game_id IS NOT NULL));

ALTER TABLE public.schedule_requests DROP CONSTRAINT IF EXISTS chk_schedule_requests_pickup_characters_only_pickup;
ALTER TABLE public.schedule_requests ADD CONSTRAINT chk_schedule_requests_pickup_characters_only_pickup
    CHECK (cardinality(pickup_character_ids) <= 8 AND (cardinality(pickup_character_ids) = 0 OR schedule_type = 'PICKUP'));

-- 4. Same behavior, text aligned with sql/SCHEMA.sql so the drift check stays at no rows.
CREATE OR REPLACE FUNCTION public.dedupe_monthly_planned_expenses(p_template_id UUID)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_deleted_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    PERFORM 1
    FROM public.subscription_templates
    WHERE id = p_template_id
      AND user_id = v_user_id
      AND is_active = true
      AND COALESCE(cycle_type, 'MONTHLY_DAY') = 'MONTHLY_DAY'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '정리할 수 있는 본인 소유의 활성 월간 구독 템플릿이 아닙니다.';
    END IF;

    WITH ranked_planned AS (
        SELECT e.id,
               ROW_NUMBER() OVER (ORDER BY e.target_date ASC, e.id ASC) AS rn
        FROM public.expenses AS e
        WHERE e.user_id = v_user_id
          AND e.template_id = p_template_id
          AND e.status = 'PLANNED'
    ), deleted AS (
        DELETE FROM public.expenses AS e
        USING ranked_planned AS r
        WHERE e.id = r.id AND r.rn > 1
        RETURNING e.id
    )
    SELECT COUNT(*)::INTEGER INTO v_deleted_count FROM deleted;

    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.validate_game_classification_icon()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_schema JSONB;
BEGIN
    SELECT classification_schema INTO v_schema FROM public.games WHERE id = NEW.game_id FOR SHARE;
    IF NOT FOUND OR NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_schema -> 'axes') AS axis(value)
        WHERE axis.value ->> 'key' = NEW.axis_key AND (axis.value -> 'options') ? NEW.option_value
    ) THEN
        RAISE EXCEPTION 'classification option not found' USING ERRCODE = '23514';
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

-- 5. Rows the legacy trigger left behind (unpaid planned cycles, no ledger rows). Without them the daily job or the next
--    calendar visit generates a running version pass again.
DO $$
DECLARE
    v_templates UUID[];
BEGIN
    SELECT array_agg(DISTINCT template_id) INTO v_templates
    FROM public.expenses
    WHERE status = 'CANCELLED' AND cancellation_kind = 'TEMPLATE_DEACTIVATION' AND template_id IS NOT NULL;

    DELETE FROM public.expenses
    WHERE status = 'CANCELLED' AND cancellation_kind = 'TEMPLATE_DEACTIVATION';

    -- A monthly subscription resumed meanwhile already has a later planned cycle: move it back to the cycle the generator
    -- would pick now. A date the user chose stays, as in _move_planned_cycle (R158).
    UPDATE public.expenses AS e
    SET target_date = n.next_date,
        start_date = CASE WHEN e.start_date IS NULL THEN NULL ELSE n.next_date END,
        end_date = CASE WHEN e.end_date IS NULL THEN NULL ELSE n.next_date END,
        billing_cycle = to_char(n.next_date, 'YYYY-MM')
    FROM (
        SELECT p.id, public._next_monthly_billing_date(t.id, t.billing_day, (NOW() AT TIME ZONE 'Asia/Seoul')::date, p.id) AS next_date
        FROM (
            -- Only the earliest one: the generator removes any other PLANNED row.
            SELECT DISTINCT ON (template_id) * FROM public.expenses
            WHERE template_id = ANY (v_templates) AND status = 'PLANNED'
            ORDER BY template_id, target_date, id
        ) AS p
        JOIN public.subscription_templates AS t ON t.id = p.template_id
        WHERE t.is_active AND t.cycle_type = 'MONTHLY_DAY'
          AND p.target_date = public._monthly_billing_date(to_date(p.billing_cycle, 'YYYY-MM'), t.billing_day)
          AND COALESCE(p.start_date, p.target_date) = p.target_date
          AND COALESCE(p.end_date, p.target_date) = p.target_date
    ) AS n
    WHERE e.id = n.id AND to_char(n.next_date, 'YYYY-MM') < e.billing_cycle;
END $$;

INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R180_ALIGN_PRODUCTION_SCHEMA');
COMMIT;
