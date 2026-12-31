-- R179: 관리자 유저 통계에 최근 30일 일별 접속 유저 수(daily_active_users_30d)를 추가함.
-- 결정: docs/spec/revisions_and_decisions.md R179. 선행: MIGRATION_R146_USAGE_ANALYTICS.sql(user_usage_daily).
-- get_admin_user_stats 본문만 교체함(시그니처·권한·기존 응답 키 불변, 테이블·RLS 변경 없음). 재실행 안전.
BEGIN;

DO $$
BEGIN
    IF to_regclass('public.user_usage_daily') IS NULL THEN
        RAISE EXCEPTION 'R179: MIGRATION_R146_USAGE_ANALYTICS.sql을 먼저 적용해야 합니다.';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_user_stats(p_reference_at TIMESTAMPTZ DEFAULT NOW())
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
           coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
           OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
       ) THEN
        RAISE EXCEPTION '관리자만 유저 통계를 조회할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    IF p_reference_at IS NULL THEN
        RAISE EXCEPTION '기준 시각이 필요합니다.' USING ERRCODE = '22023';
    END IF;

    v_today := (p_reference_at AT TIME ZONE 'Asia/Seoul')::date;

    WITH classified_users AS (
        SELECT
            au.id,
            au.created_at,
            CASE
                WHEN pu.role = 'admin' OR au.raw_app_meta_data ->> 'role' = 'admin' THEN 'admin'
                WHEN lower(btrim(coalesce(au.raw_app_meta_data ->> 'is_simulation_bot', ''))) = 'true'
                    OR EXISTS (
                        SELECT 1 FROM public.expenses e
                        WHERE e.user_id = au.id
                          AND e.title = '[SIM-BOT] payment-check'
                          AND e.memo = '[SIM-BOT] roundtrip'
                    )
                    OR EXISTS (
                        SELECT 1 FROM public.personal_memos pm
                        WHERE pm.user_id = au.id AND pm.content LIKE '[SIM-BOT]%'
                    ) THEN 'bot'
                WHEN EXISTS (
                    SELECT 1 FROM public.account_deletion_requests adr
                    WHERE adr.user_id = au.id AND adr.status <> 'COMPLETED'
                ) THEN 'pending_deletion'
                ELSE 'eligible'
            END AS account_class
        FROM auth.users au
        LEFT JOIN public.users pu ON pu.id = au.id
        WHERE au.created_at <= p_reference_at
    ),
    eligible_users AS (
        SELECT id, created_at FROM classified_users WHERE account_class = 'eligible'
    ),
    activity_events AS (
        SELECT eu.id AS user_id, au.last_sign_in_at AS occurred_at
        FROM eligible_users eu JOIN auth.users au ON au.id = eu.id
        WHERE au.last_sign_in_at IS NOT NULL
        UNION ALL
        SELECT e.user_id, e.created_at FROM public.expenses e
        JOIN eligible_users eu ON eu.id = e.user_id
        WHERE e.template_id IS NULL
        UNION ALL
        SELECT i.user_id, i.created_at FROM public.incomes i
        JOIN eligible_users eu ON eu.id = i.user_id
        UNION ALL
        SELECT st.user_id, st.created_at FROM public.subscription_templates st
        JOIN eligible_users eu ON eu.id = st.user_id
        UNION ALL
        SELECT ug.user_id, ug.created_at FROM public.user_games ug
        JOIN eligible_users eu ON eu.id = ug.user_id
        UNION ALL
        SELECT ug.user_id, ug.updated_at FROM public.user_games ug
        JOIN eligible_users eu ON eu.id = ug.user_id
        UNION ALL
        SELECT uc.user_id, uc.created_at FROM public.user_characters uc
        JOIN eligible_users eu ON eu.id = uc.user_id
        UNION ALL
        SELECT uc.user_id, uc.updated_at FROM public.user_characters uc
        JOIN eligible_users eu ON eu.id = uc.user_id
        UNION ALL
        SELECT up.user_id, up.created_at FROM public.user_character_presets up
        JOIN eligible_users eu ON eu.id = up.user_id
        UNION ALL
        SELECT up.user_id, up.updated_at FROM public.user_character_presets up
        JOIN eligible_users eu ON eu.id = up.user_id
        UNION ALL
        SELECT fs.user_id, fs.created_at FROM public.user_favorite_schedules fs
        JOIN eligible_users eu ON eu.id = fs.user_id
        UNION ALL
        SELECT pm.user_id, pm.created_at FROM public.personal_memos pm
        JOIN eligible_users eu ON eu.id = pm.user_id
        UNION ALL
        SELECT gr.user_id, gr.created_at FROM public.game_requests gr
        JOIN eligible_users eu ON eu.id = gr.user_id
        UNION ALL
        SELECT sr.user_id, sr.created_at FROM public.schedule_requests sr
        JOIN eligible_users eu ON eu.id = sr.user_id
        UNION ALL
        SELECT cr.user_id, cr.created_at FROM public.character_requests cr
        JOIN eligible_users eu ON eu.id = cr.user_id
        UNION ALL
        SELECT fr.user_id, fr.created_at FROM public.feedback_requests fr
        JOIN eligible_users eu ON eu.id = fr.user_id
        UNION ALL
        SELECT ps.user_id, ps.created_at FROM public.push_subscriptions ps
        JOIN eligible_users eu ON eu.id = ps.user_id
        UNION ALL
        SELECT ucp.user_id, ucp.first_seen_at FROM public.user_client_platforms ucp
        JOIN eligible_users eu ON eu.id = ucp.user_id
        UNION ALL
        SELECT ucp.user_id, ucp.last_seen_at FROM public.user_client_platforms ucp
        JOIN eligible_users eu ON eu.id = ucp.user_id
    ),
    latest_activity AS (
        SELECT user_id, max(occurred_at) AS last_active_at
        FROM activity_events
        WHERE occurred_at IS NOT NULL AND occurred_at <= p_reference_at
        GROUP BY user_id
    ),
    daily_signups AS (
        SELECT days.signup_date::date AS signup_date, count(eu.id)::INTEGER AS signup_count
        FROM generate_series(v_today - 29, v_today, INTERVAL '1 day') AS days(signup_date)
        LEFT JOIN eligible_users eu ON (eu.created_at AT TIME ZONE 'Asia/Seoul')::date = days.signup_date::date
        GROUP BY days.signup_date::date
        ORDER BY days.signup_date::date
    ),
    -- R179: distinct members seen per KST day (R146 rows). Days before the first kept record are NULL, not 0.
    usage_start AS (
        SELECT min(kst_date) AS first_date FROM public.user_usage_daily WHERE kst_date <= v_today
    ),
    daily_active AS (
        SELECT days.active_date::date AS active_date,
            CASE WHEN days.active_date::date >= us.first_date THEN count(DISTINCT eu.id)::INTEGER END AS active_count
        FROM generate_series(v_today - 29, v_today, INTERVAL '1 day') AS days(active_date)
        CROSS JOIN usage_start us
        LEFT JOIN public.user_usage_daily uud ON uud.kst_date = days.active_date::date
        LEFT JOIN eligible_users eu ON eu.id = uud.user_id
        GROUP BY days.active_date::date, us.first_date
    ),
    game_counts AS (
        SELECT g.id AS game_id, g.name AS game_name, g.default_icon_url,
            (SELECT count(DISTINCT ug.user_id)::INTEGER
             FROM public.user_games ug JOIN eligible_users eu ON eu.id = ug.user_id
             WHERE ug.game_id = g.id) AS subscriber_count,
            (SELECT count(DISTINCT uc.user_id)::INTEGER
             FROM public.user_characters uc JOIN eligible_users eu ON eu.id = uc.user_id
             WHERE uc.game_id = g.id AND uc.is_owned = true) AS character_user_count
        FROM public.games g
        WHERE g.status = 'APPROVED'
    ),
    guest_visit_rows AS (
        SELECT
            gcv.visitor_hash,
            gcv.client_platform,
            CASE WHEN gcv.last_seen_at <= p_reference_at THEN gcv.last_seen_at ELSE gcv.first_seen_at END AS effective_seen_at
        FROM public.guest_client_visits gcv
        WHERE gcv.first_seen_at <= p_reference_at
          AND ((CASE WHEN gcv.last_seen_at <= p_reference_at THEN gcv.last_seen_at ELSE gcv.first_seen_at END AT TIME ZONE 'Asia/Seoul')::date) >= v_today - 89
    )
    SELECT jsonb_build_object(
        'generated_at', p_reference_at,
        'kst_today', to_char(v_today, 'YYYY-MM-DD'),
        'summary', jsonb_build_object(
            'total_users', (SELECT count(*)::INTEGER FROM eligible_users),
            'new_users_today', (SELECT count(*)::INTEGER FROM eligible_users WHERE (created_at AT TIME ZONE 'Asia/Seoul')::date = v_today),
            'new_users_7d', (SELECT count(*)::INTEGER FROM eligible_users WHERE (created_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 6 AND v_today),
            'new_users_30d', (SELECT count(*)::INTEGER FROM eligible_users WHERE (created_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today),
            'pending_deletions', (SELECT count(*)::INTEGER FROM classified_users WHERE account_class = 'pending_deletion'),
            'dau', (SELECT count(*)::INTEGER FROM latest_activity WHERE (last_active_at AT TIME ZONE 'Asia/Seoul')::date = v_today),
            'wau', (SELECT count(*)::INTEGER FROM latest_activity WHERE (last_active_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 6 AND v_today),
            'mau', (SELECT count(*)::INTEGER FROM latest_activity WHERE (last_active_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today),
            'excluded_admins', (SELECT count(*)::INTEGER FROM classified_users WHERE account_class = 'admin'),
            'excluded_bots', (SELECT count(*)::INTEGER FROM classified_users WHERE account_class = 'bot'),
            'tracked_platform_users', (SELECT count(DISTINCT ucp.user_id)::INTEGER FROM public.user_client_platforms ucp JOIN eligible_users eu ON eu.id = ucp.user_id WHERE ucp.first_seen_at <= p_reference_at)
        ),
        'daily_signups_30d', coalesce((
            SELECT jsonb_agg(jsonb_build_object('date', to_char(signup_date, 'YYYY-MM-DD'), 'count', signup_count) ORDER BY signup_date)
            FROM daily_signups
        ), '[]'::jsonb),
        'daily_active_users_30d', (
            SELECT jsonb_agg(jsonb_build_object('date', to_char(active_date, 'YYYY-MM-DD'), 'count', active_count) ORDER BY active_date)
            FROM daily_active
        ),
        'games_ranking', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'game_id', game_id,
                'game_name', game_name,
                'default_icon_url', default_icon_url,
                'subscriber_count', subscriber_count,
                'character_user_count', character_user_count
            ) ORDER BY subscriber_count DESC, character_user_count DESC, game_name ASC, game_id ASC)
            FROM game_counts
        ), '[]'::jsonb),
        'client_platforms', (
            SELECT jsonb_agg(jsonb_build_object(
                'platform', platforms.platform,
                'total_users', coalesce(counts.total_users, 0),
                'active_users_30d', coalesce(counts.active_users_30d, 0)
            ) ORDER BY platforms.ordinal)
            FROM (VALUES ('web', 1), ('desktop', 2), ('mobile_pwa', 3)) AS platforms(platform, ordinal)
            LEFT JOIN LATERAL (
                SELECT (count(*) FILTER (WHERE (CASE WHEN ucp.last_seen_at <= p_reference_at THEN ucp.last_seen_at ELSE ucp.first_seen_at END AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today))::INTEGER AS active_users_30d,
                       count(*)::INTEGER AS total_users
                FROM public.user_client_platforms ucp
                JOIN eligible_users eu ON eu.id = ucp.user_id
                WHERE ucp.client_platform = platforms.platform
                  AND ucp.first_seen_at <= p_reference_at
            ) counts ON true
        ),
        'guest_stats', jsonb_build_object(
            'dau', (SELECT count(DISTINCT visitor_hash)::INTEGER FROM guest_visit_rows WHERE (effective_seen_at AT TIME ZONE 'Asia/Seoul')::date = v_today),
            'wau', (SELECT count(DISTINCT visitor_hash)::INTEGER FROM guest_visit_rows WHERE (effective_seen_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 6 AND v_today),
            'mau', (SELECT count(DISTINCT visitor_hash)::INTEGER FROM guest_visit_rows WHERE (effective_seen_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today),
            'tracked_guests_90d', (SELECT count(DISTINCT visitor_hash)::INTEGER FROM guest_visit_rows),
            'platforms_30d', (
                SELECT jsonb_agg(jsonb_build_object(
                    'platform', platforms.platform,
                    'active_guests_30d', coalesce(counts.active_guests_30d, 0),
                    'total_guests_90d', coalesce(counts.total_guests_90d, 0)
                ) ORDER BY platforms.ordinal)
                FROM (VALUES ('web', 1), ('desktop', 2), ('mobile_pwa', 3)) AS platforms(platform, ordinal)
                LEFT JOIN LATERAL (
                    SELECT
                        count(*) FILTER (WHERE (gvr.effective_seen_at AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today)::INTEGER AS active_guests_30d,
                        count(*)::INTEGER AS total_guests_90d
                    FROM guest_visit_rows gvr
                    WHERE gvr.client_platform = platforms.platform
                ) counts ON true
            )
        )
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_user_stats(TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_user_stats(TIMESTAMPTZ) TO authenticated;

COMMIT;
