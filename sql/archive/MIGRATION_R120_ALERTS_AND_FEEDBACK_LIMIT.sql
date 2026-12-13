-- R120: Galaxy Store weekly reset, confirmed-only game budget alerts, and daily feedback limit.
-- Apply after MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql. Re-runnable.
BEGIN;

ALTER TABLE public.notification_settings
    ADD COLUMN IF NOT EXISTS galaxy_store_url_updated_at TIMESTAMPTZ;
UPDATE public.notification_settings
SET galaxy_store_url_updated_at = COALESCE(updated_at, NOW())
WHERE galaxy_store_attendance_url IS NOT NULL AND galaxy_store_url_updated_at IS NULL;

CREATE OR REPLACE FUNCTION public.sync_galaxy_store_url_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.galaxy_store_attendance_url IS NULL THEN
        NEW.galaxy_store_url_updated_at := NULL;
    ELSIF TG_OP = 'INSERT' OR NEW.galaxy_store_attendance_url IS DISTINCT FROM OLD.galaxy_store_attendance_url THEN
        NEW.galaxy_store_url_updated_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_notification_settings_galaxy_url_timestamp ON public.notification_settings;
CREATE TRIGGER trg_notification_settings_galaxy_url_timestamp
BEFORE INSERT OR UPDATE ON public.notification_settings
FOR EACH ROW EXECUTE FUNCTION public.sync_galaxy_store_url_updated_at();

CREATE OR REPLACE FUNCTION public.reset_weekly_galaxy_store_attendance_urls()
RETURNS INTEGER AS $$
DECLARE
    v_rows INTEGER := 0;
BEGIN
    UPDATE public.notification_settings
    SET galaxy_store_attendance_url = NULL,
        galaxy_store_url_updated_at = NULL,
        updated_at = NOW()
    WHERE galaxy_store_attendance_url IS NOT NULL;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.reset_weekly_galaxy_store_attendance_urls() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_weekly_galaxy_store_attendance_urls() TO service_role;
CREATE OR REPLACE FUNCTION public.enforce_daily_feedback_request_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_count INTEGER;
    v_kst_today DATE;
    v_day_start TIMESTAMPTZ;
    v_day_end TIMESTAMPTZ;
BEGIN
    IF coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
       OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.user_id AND u.role = 'admin') THEN
        RETURN NEW;
    END IF;

    NEW.created_at := NOW();
    PERFORM pg_advisory_xact_lock(hashtext('feedback_daily_limit:' || NEW.user_id::text));
    v_kst_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_day_start := v_kst_today::timestamp AT TIME ZONE 'Asia/Seoul';
    v_day_end := (v_kst_today + 1)::timestamp AT TIME ZONE 'Asia/Seoul';

    SELECT count(*) INTO v_count FROM public.feedback_requests
    WHERE user_id = NEW.user_id AND created_at >= v_day_start AND created_at < v_day_end;
    IF v_count >= 3 THEN
        RAISE EXCEPTION '하루 최대 3건까지만 건의를 등록할 수 있습니다.' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
REVOKE ALL ON FUNCTION public.enforce_daily_feedback_request_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_daily_feedback_limit ON public.feedback_requests;
CREATE TRIGGER trg_enforce_daily_feedback_limit BEFORE INSERT ON public.feedback_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_daily_feedback_request_limit();

CREATE OR REPLACE FUNCTION public.enqueue_game_budget_notifications(p_today DATE)
RETURNS INTEGER AS $$
DECLARE
    v_month_start DATE := date_trunc('month', p_today)::date;
    v_next_month DATE := (date_trunc('month', p_today) + INTERVAL '1 month')::date;
    v_rows INTEGER := 0;
BEGIN
    IF p_today IS NULL THEN
        RAISE EXCEPTION 'p_today is required' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        u.user_id,
        'GAME_BUDGET_100',
        '게임 월 예산을 모두 사용했습니다',
        left(coalesce(nullif(btrim(u.game_name), ''), '게임'), 100) || ' 이번 달 확정 지출이 월 예산에 도달했습니다. 지출 관리에서 확인하세요.',
        '/dashboard/expenses',
        u.game_id,
        v_month_start
    FROM (
        SELECT ug.user_id, ug.game_id, ug.monthly_budget, g.name AS game_name, coalesce(sum(e.final_amount), 0) AS used
        FROM public.user_games ug
        JOIN public.games g ON g.id = ug.game_id
        LEFT JOIN public.notification_settings ns ON ns.user_id = ug.user_id
        LEFT JOIN public.expenses e
            ON e.user_id = ug.user_id
           AND e.game_id = ug.game_id
           AND e.status = 'CONFIRMED'
           AND e.target_date >= v_month_start
           AND e.target_date < v_next_month
        WHERE ug.monthly_budget IS NOT NULL
          AND coalesce(ns.game_budget_alert, true) = true
          AND NOT public.account_deletion_is_pending(ug.user_id)
        GROUP BY ug.user_id, ug.game_id, ug.monthly_budget, g.name
    ) AS u
    WHERE u.used >= u.monthly_budget
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enqueue_game_budget_notifications(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_game_budget_notifications(DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_monthly_report_notifications(p_today DATE)
RETURNS INTEGER AS $$
DECLARE
    v_month_start DATE := date_trunc('month', p_today)::date;
    v_prev_start DATE := (date_trunc('month', p_today) - INTERVAL '1 month')::date;
    v_prev2_start DATE := (date_trunc('month', p_today) - INTERVAL '2 month')::date;
    v_rows INTEGER := 0;
BEGIN
    IF p_today IS NULL THEN
        RAISE EXCEPTION 'p_today is required' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF extract(day FROM p_today) <> 1 THEN
        RETURN 0;
    END IF;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        r.user_id,
        'MONTHLY_REPORT',
        extract(month FROM v_prev_start)::int::text || '월 지출 리포트',
        extract(month FROM v_prev_start)::int::text || '월 확정 지출 ' || to_char(r.prev_total, 'FM999,999,999,999,990') || '원('
            || CASE
                   WHEN r.prev2_total = 0 THEN '전월 기록 없음'
                   ELSE '전월 대비 '
                        || CASE WHEN round((r.prev_total - r.prev2_total) * 100.0 / r.prev2_total) > 0 THEN '+' ELSE '' END
                        || round((r.prev_total - r.prev2_total) * 100.0 / r.prev2_total)::bigint::text || '%'
               END
            || ') · 예산 초과 게임 ' || r.over_count::text || '개',
        '/dashboard/expenses',
        r.user_id,
        v_prev_start
    FROM (
        SELECT
            p.user_id,
            p.prev_total,
            coalesce((
                SELECT sum(e2.final_amount) FROM public.expenses e2
                WHERE e2.user_id = p.user_id AND e2.status = 'CONFIRMED'
                  AND e2.target_date >= v_prev2_start AND e2.target_date < v_prev_start
            ), 0) AS prev2_total,
            (
                SELECT count(*) FROM (
                    SELECT ug.game_id
                    FROM public.user_games ug
                    LEFT JOIN public.expenses e3
                        ON e3.user_id = ug.user_id
                       AND e3.game_id = ug.game_id
                       AND e3.status = 'CONFIRMED'
                       AND e3.target_date >= v_prev_start
                       AND e3.target_date < v_month_start
                    WHERE ug.user_id = p.user_id AND ug.monthly_budget IS NOT NULL
                    GROUP BY ug.game_id, ug.monthly_budget
                    HAVING coalesce(sum(e3.final_amount), 0) > ug.monthly_budget
                ) AS over_games
            ) AS over_count
        FROM (
            SELECT e.user_id, sum(e.final_amount) AS prev_total
            FROM public.expenses e
            WHERE e.status = 'CONFIRMED' AND e.target_date >= v_prev_start AND e.target_date < v_month_start
            GROUP BY e.user_id
        ) AS p
        LEFT JOIN public.notification_settings ns ON ns.user_id = p.user_id
        WHERE coalesce(ns.monthly_report, true) = true
          AND NOT public.account_deletion_is_pending(p.user_id)
    ) AS r
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enqueue_monthly_report_notifications(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_monthly_report_notifications(DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_daily_notifications()
RETURNS INTEGER AS $$
DECLARE
    v_today DATE;
    v_tomorrow DATE;
    v_rows INTEGER := 0;
    v_inserted_count INTEGER := 0;
BEGIN
    v_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow := v_today + 1;

    -- 1) 관심 일정 시작 당일 (FAVORITE_START): 일정 제목만 포함하고 민감 메모 제외
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        f.user_id,
        'FAVORITE_START',
        '오늘 시작하는 관심 일정이 있습니다',
        left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150) || ' 일정이 오늘 시작합니다.',
        '/dashboard?date=' || to_char(v_today, 'YYYY-MM-DD'),
        s.id,
        v_today
    FROM public.user_favorite_schedules f
    JOIN public.game_schedules s ON s.id = f.schedule_id
    LEFT JOIN public.notification_settings ns ON ns.user_id = f.user_id
    WHERE s.start_date = v_today
      AND coalesce(ns.favorite_schedule_start, true) = true
      AND NOT public.account_deletion_is_pending(f.user_id)
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 2) 관심 일정 종료 1일 전 (FAVORITE_END_D1): 일정 제목만 포함하고 민감 메모 제외
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        f.user_id,
        'FAVORITE_END_D1',
        '내일 종료되는 관심 일정이 있습니다',
        left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150) || ' 일정이 내일 종료합니다.',
        '/dashboard?date=' || to_char(v_tomorrow, 'YYYY-MM-DD'),
        s.id,
        v_tomorrow
    FROM public.user_favorite_schedules f
    JOIN public.game_schedules s ON s.id = f.schedule_id
    LEFT JOIN public.notification_settings ns ON ns.user_id = f.user_id
    WHERE s.end_date = v_tomorrow
      AND coalesce(ns.favorite_schedule_end_d1, true) = true
      AND NOT public.account_deletion_is_pending(f.user_id)
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 3) 내일 결제 예정 지출 요약 (EXPENSE_D1, R118-A): 사용자·결제일당 1건, 금액·항목명·메모 원문 미포함
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        e.user_id,
        'EXPENSE_D1',
        '내일 결제 예정 ' || count(*)::text || '건',
        '내일 결제 예정인 지출을 지출 관리에서 확인하세요.',
        '/dashboard/expenses',
        e.user_id,
        v_tomorrow
    FROM public.expenses e
    LEFT JOIN public.notification_settings ns ON ns.user_id = e.user_id
    WHERE e.status = 'PLANNED'
      AND e.target_date = v_tomorrow
      AND coalesce(ns.planned_expense_d1, true) = true
      AND NOT public.account_deletion_is_pending(e.user_id)
    GROUP BY e.user_id
    HAVING count(*) >= 1
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 4) 오늘 결제 예정 지출 요약 (EXPENSE_DUE_TODAY, R107-B): 사용자·일자당 1건, 금액·항목명·메모 원문 미포함
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        e.user_id,
        'EXPENSE_DUE_TODAY',
        '오늘 결제 예정 ' || count(*)::text || '건',
        '오늘 결제 예정인 지출을 지출 관리에서 확인하세요.',
        '/dashboard/expenses',
        e.user_id,
        v_today
    FROM public.expenses e
    LEFT JOIN public.notification_settings ns ON ns.user_id = e.user_id
    WHERE e.status = 'PLANNED'
      AND e.target_date = v_today
      AND coalesce(ns.expense_due_today, true) = true
      AND NOT public.account_deletion_is_pending(e.user_id)
    GROUP BY e.user_id
    HAVING count(*) >= 1
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 5) 오늘 자동 확정된 결제 요약 (EXPENSE_AUTO_CONFIRMED, R107-C): 사용자·일자당 1건, 금액·항목명·메모 원문 미포함
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        e.user_id,
        'EXPENSE_AUTO_CONFIRMED',
        '오늘 자동 확정된 결제 ' || count(*)::text || '건',
        '자동 확정된 결제를 지출 관리에서 확인하세요. 잘못된 항목은 환불할 수 있습니다.',
        '/dashboard/expenses',
        e.user_id,
        v_today
    FROM public.expenses e
    LEFT JOIN public.notification_settings ns ON ns.user_id = e.user_id
    WHERE e.auto_confirmed_at IS NOT NULL
      AND (e.auto_confirmed_at AT TIME ZONE 'Asia/Seoul')::date = v_today
      AND coalesce(ns.expense_due_today, true) = true
      AND NOT public.account_deletion_is_pending(e.user_id)
    GROUP BY e.user_id
    HAVING count(*) >= 1
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 6) 게임별 월 예산 100% (GAME_BUDGET_100, R120) / 7) 매월 1일 월간 리포트 (MONTHLY_REPORT, R114)
    v_inserted_count := v_inserted_count + public.enqueue_game_budget_notifications(v_today);
    v_inserted_count := v_inserted_count + public.enqueue_monthly_report_notifications(v_today);

    -- R120-A: 크론 지연 시 이번 KST 주 시작 전 링크도 정리함.
    UPDATE public.notification_settings
    SET galaxy_store_attendance_url = NULL,
        galaxy_store_url_updated_at = NULL,
        updated_at = NOW()
    WHERE galaxy_store_attendance_url IS NOT NULL
      AND (galaxy_store_url_updated_at IS NULL OR galaxy_store_url_updated_at <
           (date_trunc('week', NOW() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul'));

    -- 8) Galaxy Store attendance reminder (GALAXY_STORE_ATTENDANCE, R119): mobile-only, opt-in.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        ns.user_id,
        'GALAXY_STORE_ATTENDANCE',
        '갤럭시 스토어 출석체크 알림',
        '오늘의 갤럭시 스토어 출석체크를 진행하세요.',
        '/dashboard/open-galaxy-store',
        ns.user_id,
        v_today
    FROM public.notification_settings ns
    WHERE ns.galaxy_store_attendance = true
      AND NOT public.account_deletion_is_pending(ns.user_id)
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    RETURN v_inserted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enqueue_daily_notifications() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_daily_notifications() TO service_role;

-- R120-A: 매주 일요일 15:00 UTC(월요일 00:00 KST)에 Galaxy Store 링크 초기화.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-galaxy-url-weekly-reset') THEN
        PERFORM cron.unschedule('chronoledger-galaxy-url-weekly-reset');
    END IF;
    PERFORM cron.schedule(
        'chronoledger-galaxy-url-weekly-reset',
        '0 15 * * 0',
        'SELECT public.reset_weekly_galaxy_store_attendance_urls();'
    );
END;
$$;

COMMIT;
