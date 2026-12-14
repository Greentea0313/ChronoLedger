-- R119-A: opt-in Galaxy Store attendance reminders and mobile-only push delivery.
-- Apply after MIGRATION_R118_EXPENSE_D1_SUMMARY.sql. Re-runnable.
BEGIN;

ALTER TABLE public.notification_settings
    ADD COLUMN IF NOT EXISTS galaxy_store_attendance BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.notification_settings
    ADD COLUMN IF NOT EXISTS galaxy_store_attendance_url TEXT;

ALTER TABLE public.notification_settings
    DROP CONSTRAINT IF EXISTS chk_notification_settings_galaxy_url;
ALTER TABLE public.notification_settings
    ADD CONSTRAINT chk_notification_settings_galaxy_url CHECK (
        galaxy_store_attendance_url IS NULL OR (
            length(galaxy_store_attendance_url) BETWEEN 1 AND 500
            AND galaxy_store_attendance_url !~ '\s'
            AND galaxy_store_attendance_url ~* '^https://([a-z0-9-]+\.)*(samsung|samsungapps)\.com([/?#]|$)'
        )
    );

ALTER TABLE public.notifications
    DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_kind_check CHECK (
        kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1', 'EXPENSE_DUE_TODAY',
                 'EXPENSE_AUTO_CONFIRMED', 'GAME_BUDGET_80', 'GAME_BUDGET_100', 'MONTHLY_REPORT',
                 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'FEEDBACK_ANSWERED', 'GALAXY_STORE_ATTENDANCE')
    );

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

    -- 6) 게임별 월 예산 80%·100% (GAME_BUDGET_80·GAME_BUDGET_100, R114) / 7) 매월 1일 월간 리포트 (MONTHLY_REPORT, R114)
    v_inserted_count := v_inserted_count + public.enqueue_game_budget_notifications(v_today);
    v_inserted_count := v_inserted_count + public.enqueue_monthly_report_notifications(v_today);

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

CREATE OR REPLACE FUNCTION public.claim_pending_push_notifications(p_limit INTEGER DEFAULT 50)
RETURNS TABLE (
    notification_id UUID,
    user_id UUID,
    kind VARCHAR,
    title VARCHAR,
    body VARCHAR,
    link_path TEXT,
    push_attempts SMALLINT
) AS $$
DECLARE
    v_notif public.notifications%ROWTYPE;
    v_push_enabled BOOLEAN;
    v_request_result BOOLEAN;
    v_has_subscription BOOLEAN;
    v_first_subscribed_at TIMESTAMPTZ;
    v_next_attempts SMALLINT;
BEGIN
    IF p_limit IS NULL OR p_limit < 1 OR p_limit > 200 THEN
        RAISE EXCEPTION 'p_limit must be between 1 and 200' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    FOR v_notif IN
        SELECT n.*
        FROM public.notifications n
        WHERE n.push_status = 'PENDING'
          AND (n.push_claimed_at IS NULL OR n.push_claimed_at < NOW() - INTERVAL '5 minutes')
        ORDER BY n.created_at ASC, n.id ASC
        FOR UPDATE SKIP LOCKED
        LIMIT p_limit
    LOOP
        IF v_notif.push_attempts >= 3 THEN
            UPDATE public.notifications AS target
            SET push_status = 'FAILED',
                pushed_at = NOW()
            WHERE target.id = v_notif.id;
            CONTINUE;
        END IF;

        v_push_enabled := NULL;
        v_request_result := NULL;
        SELECT ns.push_enabled, ns.request_result
        INTO v_push_enabled, v_request_result
        FROM public.notification_settings ns
        WHERE ns.user_id = v_notif.user_id;

        IF v_notif.kind = 'GALAXY_STORE_ATTENDANCE' THEN
            SELECT EXISTS (
                SELECT 1 FROM public.push_subscriptions ps
                WHERE ps.user_id = v_notif.user_id
                  AND (
                      ps.platform IN ('android_pwa', 'ios_pwa')
                      OR ps.user_agent_label ~* '(^|[^a-z])(android|iphone|ipad)([^a-z]|$)'
                  )
            ) INTO v_has_subscription;

            SELECT min(ps.created_at) INTO v_first_subscribed_at
            FROM public.push_subscriptions ps
            WHERE ps.user_id = v_notif.user_id
              AND (
                  ps.platform IN ('android_pwa', 'ios_pwa')
                  OR ps.user_agent_label ~* '(^|[^a-z])(android|iphone|ipad)([^a-z]|$)'
              );
        ELSE
            SELECT EXISTS (
                SELECT 1 FROM public.push_subscriptions ps WHERE ps.user_id = v_notif.user_id
            ) INTO v_has_subscription;

            -- Never push a backlog: rows older than the push TTL (1 day) or created before the
            -- user's first device subscription stay in the in-app inbox only.
            SELECT min(ps.created_at) INTO v_first_subscribed_at
            FROM public.push_subscriptions ps WHERE ps.user_id = v_notif.user_id;
        END IF;

        IF public.account_deletion_is_pending(v_notif.user_id)
           OR v_notif.created_at < NOW() - INTERVAL '1 day'
           OR v_notif.created_at < v_first_subscribed_at
           OR NOT coalesce(v_push_enabled, false)
           OR (
               v_notif.kind IN ('REQUEST_APPROVED', 'REQUEST_REJECTED', 'FEEDBACK_ANSWERED')
               AND NOT coalesce(v_request_result, true)
           )
           OR NOT v_has_subscription THEN
            UPDATE public.notifications AS target
            SET push_status = 'SKIPPED',
                pushed_at = NOW()
            WHERE target.id = v_notif.id;
            CONTINUE;
        END IF;

        -- Lease the row for 5 minutes so a concurrent worker does not claim it again.
        UPDATE public.notifications AS target
        SET push_attempts = target.push_attempts + 1,
            push_claimed_at = NOW()
        WHERE target.id = v_notif.id
        RETURNING target.push_attempts INTO v_next_attempts;

        notification_id := v_notif.id;
        user_id := v_notif.user_id;
        kind := v_notif.kind;
        title := v_notif.title;
        body := v_notif.body;
        link_path := v_notif.link_path;
        push_attempts := v_next_attempts;
        RETURN NEXT;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.claim_pending_push_notifications(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_pending_push_notifications(INTEGER) TO service_role;

COMMIT;
