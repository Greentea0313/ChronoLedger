-- MIGRATION_R152_SINGLE_SCHEDULE_NO_END_NOTICE.sql
-- R152 (docs/spec/revisions_and_decisions.md R152): FAVORITE_END_D1 skips single schedules (start_date = end_date).
-- Single schedules are mostly permanent openings (shown by start date only) or short official broadcasts, so the
-- "ends tomorrow" notice is noise. FAVORITE_START (clause 1) still covers them. Same-day schedules with a start and
-- end time are excluded too (accepted: they still get the start notice).
-- Also folds in the R145 P4 follow-up R145-XREV-002: the representative-title ORDER BY in clauses 1 and 2 now uses
-- the same btrim/fallback/left expression that is displayed.
-- Only clauses 1 and 2 of enqueue_daily_notifications() change; every other clause is copied verbatim from
-- sql/SCHEMA.sql (= MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql). No table, constraint, index, RLS, cron, toggle
-- or payment RPC change. Already queued FAVORITE_END_D1 rows are kept as they are.
-- Apply after MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql. Re-runnable.
-- Production order: apply this SQL first, then release the web/desktop build. The new end-notice popup also drops
-- single schedules, so a build released before this SQL would show fewer rows than the notice count.

BEGIN;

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

    -- 1) 관심 일정 시작 당일 요약 (FAVORITE_START, R145-A): 사용자·일자당 1건, 일정 제목만 포함하고 민감 메모 제외
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        f.user_id,
        'FAVORITE_START',
        '오늘 시작하는 관심 일정 ' || count(*)::text || '건',
        (array_agg(left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150)
            ORDER BY left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150), s.id))[1]
            || CASE WHEN count(*) = 1 THEN ' 일정이 오늘 시작합니다.'
                    ELSE ' 외 ' || (count(*) - 1)::text || '건이 오늘 시작합니다.' END,
        '/dashboard?date=' || to_char(v_today, 'YYYY-MM-DD'),
        f.user_id,
        v_today
    FROM public.user_favorite_schedules f
    JOIN public.game_schedules s ON s.id = f.schedule_id
    LEFT JOIN public.notification_settings ns ON ns.user_id = f.user_id
    WHERE s.start_date = v_today
      AND coalesce(ns.favorite_schedule_start, true) = true
      AND NOT public.account_deletion_is_pending(f.user_id)
    GROUP BY f.user_id
    ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_inserted_count := v_inserted_count + v_rows;

    -- 2) 관심 일정 종료 1일 전 요약 (FAVORITE_END_D1, R145-A): 사용자·일자당 1건, 일정 제목만 포함하고 민감 메모 제외
    --    R152: 단일 일정(start_date = end_date, 영구 개방·짧은 방송 등)은 종료 알림에서 제외함. 시작 알림(1번 절)은 그대로 받음.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
    SELECT
        f.user_id,
        'FAVORITE_END_D1',
        '내일 종료되는 관심 일정 ' || count(*)::text || '건',
        (array_agg(left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150)
            ORDER BY left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150), s.id))[1]
            || CASE WHEN count(*) = 1 THEN ' 일정이 내일 종료합니다.'
                    ELSE ' 외 ' || (count(*) - 1)::text || '건이 내일 종료합니다.' END,
        '/dashboard?date=' || to_char(v_tomorrow, 'YYYY-MM-DD'),
        f.user_id,
        v_tomorrow
    FROM public.user_favorite_schedules f
    JOIN public.game_schedules s ON s.id = f.schedule_id
    LEFT JOIN public.notification_settings ns ON ns.user_id = f.user_id
    WHERE s.end_date = v_tomorrow
      AND s.start_date < s.end_date
      AND coalesce(ns.favorite_schedule_end_d1, true) = true
      AND NOT public.account_deletion_is_pending(f.user_id)
    GROUP BY f.user_id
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

COMMIT;
