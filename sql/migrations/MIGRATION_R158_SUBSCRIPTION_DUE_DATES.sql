-- MIGRATION_R158_SUBSCRIPTION_DUE_DATES.sql
-- R158·R159 (docs/spec/revisions_and_decisions.md): due dates of subscription expenses.
--   R158 (MONTHLY_DAY): a changed billing day moves the upcoming PLANNED cycle unless the new day has passed in its month; a cycle moved to another month settles as that
--     month; the generator never goes back before a CONFIRMED cycle. A cycle paid or cancelled ahead no longer comes back.
--   R159 (VERSION_PASS): auto confirm pays on the version end date instead of the start date.
-- Prerequisite: R107-A and R107-C applied. If their migrations are re-run later, re-run this file.
-- No table, RLS, amount, point or payment RPC change. Existing rows are not rewritten.
-- Re-runnable.

BEGIN;

-- R158: MONTHLY_DAY date rules shared by the generator and the two triggers below. Internal, service_role only.
-- Billing date of a month: the billing day clamped to the month's last day (FR-051).
CREATE OR REPLACE FUNCTION public._monthly_billing_date(p_month DATE, p_billing_day INTEGER)
RETURNS DATE AS $$
    SELECT date_trunc('month', p_month)::date
        + (LEAST(
            COALESCE(NULLIF(p_billing_day, 0), 1),
            EXTRACT(DAY FROM (date_trunc('month', p_month) + INTERVAL '1 month' - INTERVAL '1 day'))::INTEGER
        ) - 1);
$$ LANGUAGE sql STABLE SET search_path = public;

REVOKE ALL ON FUNCTION public._monthly_billing_date(DATE, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._monthly_billing_date(DATE, INTEGER) TO service_role;

-- Next billing date on or after p_today whose month has no row yet (any status) and is later than every CONFIRMED cycle,
-- so a cycle paid ahead never brings an earlier one back. p_ignore_expense_id: the PLANNED row being moved.
CREATE OR REPLACE FUNCTION public._next_monthly_billing_date(
    p_template_id UUID, p_billing_day INTEGER, p_today DATE, p_ignore_expense_id UUID DEFAULT NULL
)
RETURNS DATE AS $$
DECLARE
    v_month DATE;
    v_date DATE;
BEGIN
    SELECT GREATEST(
        date_trunc('month', p_today)::date,
        (to_date(max(billing_cycle), 'YYYY-MM') + INTERVAL '1 month')::date
    ) INTO v_month
    FROM public.expenses
    WHERE template_id = p_template_id AND status = 'CONFIRMED' AND billing_cycle IS NOT NULL;

    LOOP
        v_date := public._monthly_billing_date(v_month, p_billing_day);
        EXIT WHEN v_date >= p_today AND NOT EXISTS (
            SELECT 1 FROM public.expenses
            WHERE template_id = p_template_id AND billing_cycle = to_char(v_month, 'YYYY-MM')
              AND id IS DISTINCT FROM p_ignore_expense_id
        );
        v_month := (v_month + INTERVAL '1 month')::date;
    END LOOP;
    RETURN v_date;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._next_monthly_billing_date(UUID, INTEGER, DATE, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._next_monthly_billing_date(UUID, INTEGER, DATE, UUID) TO service_role;

-- R158: a changed billing day also moves the upcoming PLANNED cycle. It stays when the user chose its date, when it is overdue,
-- or when the new day has already passed in its month (that month keeps the old date, the new day applies from the next cycle).
CREATE OR REPLACE FUNCTION public._move_planned_cycle(p_template_id UUID, p_old_day INTEGER, p_new_day INTEGER, p_today DATE)
RETURNS VOID AS $$
DECLARE
    v_exp public.expenses%ROWTYPE;
    v_month DATE;
    v_date DATE;
BEGIN
    -- The generator keeps the earliest PLANNED row, so only that one matters.
    SELECT * INTO v_exp
    FROM public.expenses
    WHERE template_id = p_template_id AND status = 'PLANNED'
    ORDER BY target_date ASC, id ASC
    LIMIT 1
    FOR UPDATE;

    v_month := to_date(v_exp.billing_cycle, 'YYYY-MM');
    IF v_month IS NULL OR v_exp.target_date < p_today
       OR v_exp.target_date <> public._monthly_billing_date(v_month, p_old_day)
       OR public._monthly_billing_date(v_month, p_new_day) < p_today
       OR COALESCE(v_exp.start_date, v_exp.target_date) <> v_exp.target_date
       OR COALESCE(v_exp.end_date, v_exp.target_date) <> v_exp.target_date THEN
        RETURN;
    END IF;

    v_date := public._next_monthly_billing_date(p_template_id, p_new_day, p_today, v_exp.id);
    UPDATE public.expenses
    SET target_date = v_date,
        start_date = CASE WHEN start_date IS NULL THEN NULL ELSE v_date END,
        end_date = CASE WHEN end_date IS NULL THEN NULL ELSE v_date END,
        billing_cycle = to_char(v_date, 'YYYY-MM')
    WHERE id = v_exp.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._move_planned_cycle(UUID, INTEGER, INTEGER, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._move_planned_cycle(UUID, INTEGER, INTEGER, DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.move_planned_cycle_on_billing_day_change()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM public._move_planned_cycle(NEW.id, OLD.billing_day, NEW.billing_day, (NOW() AT TIME ZONE 'Asia/Seoul')::date);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.move_planned_cycle_on_billing_day_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_move_planned_cycle_on_billing_day_change ON public.subscription_templates;
CREATE TRIGGER trg_move_planned_cycle_on_billing_day_change
AFTER UPDATE OF billing_day ON public.subscription_templates
FOR EACH ROW
WHEN (OLD.billing_day IS DISTINCT FROM NEW.billing_day AND OLD.cycle_type = 'MONTHLY_DAY' AND NEW.cycle_type = 'MONTHLY_DAY')
EXECUTE FUNCTION public.move_planned_cycle_on_billing_day_change();

-- R158: a PLANNED cycle whose date was moved to another month settles (paid or cancelled) as the month of the billing date
-- within 7 days of that planned date. The payment date is not used: an unmoved cycle paid early keeps its own month.
CREATE OR REPLACE FUNCTION public.align_billing_cycle_on_settle()
RETURNS TRIGGER AS $$
DECLARE
    v_billing_day INTEGER;
    v_cycle VARCHAR(7);
BEGIN
    SELECT billing_day INTO v_billing_day
    FROM public.subscription_templates
    WHERE id = NEW.template_id AND cycle_type = 'MONTHLY_DAY';
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    SELECT to_char(c.billing_date, 'YYYY-MM') INTO v_cycle
    FROM (
        SELECT public._monthly_billing_date((date_trunc('month', OLD.target_date) + make_interval(months => o))::date, v_billing_day) AS billing_date
        FROM generate_series(-1, 1) AS o
    ) AS c
    WHERE abs(c.billing_date - OLD.target_date) <= 7;

    IF v_cycle IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = NEW.template_id AND billing_cycle = v_cycle AND id <> NEW.id
    ) THEN
        NEW.billing_cycle := v_cycle;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.align_billing_cycle_on_settle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_align_billing_cycle_on_settle ON public.expenses;
CREATE TRIGGER trg_align_billing_cycle_on_settle
BEFORE UPDATE OF status ON public.expenses
FOR EACH ROW
WHEN (OLD.status = 'PLANNED' AND NEW.status <> 'PLANNED' AND NEW.template_id IS NOT NULL
      AND NEW.billing_cycle IS NOT NULL AND to_char(OLD.target_date, 'YYYY-MM') <> NEW.billing_cycle)
EXECUTE FUNCTION public.align_billing_cycle_on_settle();

-- R107-A (MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql): single implementation of the subscription generation rules (D1). Called by ensure_subscription_expenses (lazy, per user)
--    and run_daily_subscription_automation (pg_cron). Templates are locked FOR UPDATE so both paths serialize (D3).
CREATE OR REPLACE FUNCTION public.generate_subscription_expenses_core(p_user_id UUID, p_today DATE)
RETURNS INTEGER AS $$
DECLARE
    v_tpl public.subscription_templates%ROWTYPE;
    v_created INTEGER := 0;
    v_rows INTEGER;
    v_next_date DATE;
    v_latest_confirmed DATE;
    v_step INTEGER;
    v_point_platform VARCHAR(30);
BEGIN
    IF p_user_id IS NULL OR p_today IS NULL THEN
        RAISE EXCEPTION 'p_user_id and p_today are required' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF public.account_deletion_is_pending(p_user_id) THEN
        RETURN 0;
    END IF;

    FOR v_tpl IN
        SELECT *
        FROM public.subscription_templates
        WHERE user_id = p_user_id AND is_active = true
        ORDER BY created_at ASC, id ASC
        FOR UPDATE
    LOOP
        v_point_platform := CASE WHEN v_tpl.payment_method = 'WALLET' THEN NULL ELSE v_tpl.payment_method END;

        IF COALESCE(v_tpl.cycle_type, 'MONTHLY_DAY') = 'MONTHLY_DAY' THEN
            -- Same cleanup as dedupe_monthly_planned_expenses: keep the earliest PLANNED row.
            WITH ranked AS (
                SELECT e.id, ROW_NUMBER() OVER (ORDER BY e.target_date ASC, e.id ASC) AS rn
                FROM public.expenses AS e
                WHERE e.user_id = p_user_id AND e.template_id = v_tpl.id AND e.status = 'PLANNED'
            )
            DELETE FROM public.expenses AS e
            USING ranked AS r
            WHERE e.id = r.id AND r.rn > 1;

            CONTINUE WHEN EXISTS (
                SELECT 1 FROM public.expenses
                WHERE user_id = p_user_id AND template_id = v_tpl.id AND status = 'PLANNED'
            );

            -- This month first, next month when the date has passed; months with a cycle are skipped (R158: shared helper).
            v_next_date := public._next_monthly_billing_date(v_tpl.id, v_tpl.billing_day, p_today);

            INSERT INTO public.expenses(
                user_id, template_id, game_id, billing_cycle, title, category, status, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            ) VALUES (
                p_user_id, v_tpl.id, v_tpl.game_id, to_char(v_next_date, 'YYYY-MM'), v_tpl.title, v_tpl.category, 'PLANNED', v_next_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;

        ELSIF v_tpl.cycle_type = 'INTERVAL_30' THEN
            CONTINUE WHEN EXISTS (
                SELECT 1 FROM public.expenses
                WHERE user_id = p_user_id AND template_id = v_tpl.id AND status = 'PLANNED'
            );

            -- Next date is the latest CONFIRMED target_date + interval_days, or today when nothing was paid yet.
            -- Early-payment accumulation is handled by advance_interval_subscription (spec section 9 item 5).
            v_step := COALESCE(NULLIF(v_tpl.interval_days, 0), 30);
            SELECT e.target_date INTO v_latest_confirmed
            FROM public.expenses AS e
            WHERE e.user_id = p_user_id AND e.template_id = v_tpl.id AND e.status = 'CONFIRMED'
            ORDER BY e.target_date DESC
            LIMIT 1;
            v_next_date := CASE WHEN v_latest_confirmed IS NULL THEN p_today ELSE v_latest_confirmed + v_step END;

            INSERT INTO public.expenses(
                user_id, template_id, game_id, title, category, status, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            ) VALUES (
                p_user_id, v_tpl.id, v_tpl.game_id, v_tpl.title, v_tpl.category, 'PLANNED', v_next_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;

        ELSIF v_tpl.cycle_type = 'VERSION_PASS' AND v_tpl.game_id IS NOT NULL THEN
            -- One row per official VERSION schedule of the template's game that has not ended yet.
            INSERT INTO public.expenses(
                user_id, template_id, game_id, schedule_id, title, category, status, start_date, end_date, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            )
            SELECT
                p_user_id, v_tpl.id, v_tpl.game_id, s.id, LEFT(v_tpl.title || ' (' || s.title || ')', 150), v_tpl.category,
                'PLANNED', s.start_date, s.end_date, s.start_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            FROM public.game_schedules AS s
            WHERE s.game_id = v_tpl.game_id
              AND s.schedule_type = 'VERSION'
              AND s.is_official = true
              AND s.end_date >= p_today
              AND NOT EXISTS (
                  SELECT 1 FROM public.expenses AS e
                  WHERE e.template_id = v_tpl.id AND e.schedule_id = s.id
              )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;
        END IF;
    END LOOP;

    RETURN v_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.generate_subscription_expenses_core(UUID, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_subscription_expenses_core(UUID, DATE) TO service_role;

-- R107-C (§5.1-4): confirm due PLANNED rows of auto_confirm store templates for one user (D7-D10). Internal, service_role only.
--    Lock order template -> expense -> wallet/assets matches generate_subscription_expenses_core and refund_expense_payment.
CREATE OR REPLACE FUNCTION public.auto_confirm_due_expenses(p_user_id UUID, p_today DATE)
RETURNS INTEGER AS $$
DECLARE
    v_candidate_id UUID;
    v_exp public.expenses%ROWTYPE;
    v_tpl public.subscription_templates%ROWTYPE;
    v_cutoff TIMESTAMPTZ;
    v_due DATE;
    v_confirmed INTEGER := 0;
BEGIN
    IF p_user_id IS NULL OR p_today IS NULL THEN
        RAISE EXCEPTION 'p_user_id and p_today are required' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF public.account_deletion_is_pending(p_user_id) THEN
        RETURN 0;
    END IF;
    -- Rows created on p_today (KST) or later are skipped (D9).
    v_cutoff := p_today::timestamp AT TIME ZONE 'Asia/Seoul';

    PERFORM 1
    FROM public.subscription_templates
    WHERE user_id = p_user_id AND is_active = true
    ORDER BY created_at ASC, id ASC
    FOR UPDATE;

    FOR v_candidate_id IN
        SELECT e.id
        FROM public.expenses AS e
        JOIN public.subscription_templates AS t ON t.id = e.template_id AND t.user_id = e.user_id
        WHERE e.user_id = p_user_id
          AND e.status = 'PLANNED'
          AND NOT e.auto_confirm_blocked
          AND t.auto_confirm
          AND t.is_active
          AND t.payment_method IN ('GOOGLE_PLAY', 'GALAXY_STORE')
          -- R159: a version pass is due on the version end date, like the screens, budget and notices (R156).
          AND CASE WHEN t.cycle_type = 'VERSION_PASS' THEN COALESCE(e.end_date, e.target_date) ELSE e.target_date END
              BETWEEN p_today - 2 AND p_today
          AND e.created_at < v_cutoff
        ORDER BY e.target_date ASC, e.id ASC
    LOOP
        BEGIN
            -- A concurrent manual payment holds the row: skip it, the other side wins (§5.3).
            SELECT * INTO v_exp
            FROM public.expenses
            WHERE id = v_candidate_id AND user_id = p_user_id
            FOR UPDATE SKIP LOCKED;
            CONTINUE WHEN NOT FOUND OR v_exp.status <> 'PLANNED' OR v_exp.auto_confirm_blocked;

            SELECT * INTO v_tpl FROM public.subscription_templates WHERE id = v_exp.template_id;
            v_due := CASE WHEN v_tpl.cycle_type = 'VERSION_PASS' THEN COALESCE(v_exp.end_date, v_exp.target_date) ELSE v_exp.target_date END;

            -- D8: pay on the due date with the generated snapshot price, no discount or point use; earn by the store rate.
            PERFORM public._process_expense_payment_core(
                p_user_id, v_exp.id, v_exp.original_price, 0, 0, 0,
                v_tpl.payment_method, v_tpl.payment_method, v_exp.deduct_from_asset, v_due, NULL, NULL
            );
            UPDATE public.expenses SET auto_confirmed_at = NOW() WHERE id = v_exp.id;

            -- Next cycle in the same subtransaction (C-6).
            IF v_tpl.cycle_type = 'INTERVAL_30' THEN
                PERFORM public._advance_interval_subscription_core(p_user_id, v_tpl.id, v_exp.target_date, v_exp.target_date);
            ELSE
                PERFORM public.generate_subscription_expenses_core(p_user_id, p_today);
            END IF;

            v_confirmed := v_confirmed + 1;
        EXCEPTION WHEN OTHERS THEN
            -- D10: one failing row stays PLANNED and does not stop the others; it is retried while inside the window.
            RAISE WARNING 'R107-C: auto confirm failed for expense % (SQLSTATE %)', v_candidate_id, SQLSTATE;
        END;
    END LOOP;

    RETURN v_confirmed;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auto_confirm_due_expenses(UUID, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_confirm_due_expenses(UUID, DATE) TO service_role;

COMMIT;
