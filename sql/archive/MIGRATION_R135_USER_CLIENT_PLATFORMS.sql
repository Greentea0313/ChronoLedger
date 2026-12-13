-- R135: Zero-PII client platform tracking and admin distribution.
BEGIN;

CREATE TABLE IF NOT EXISTS public.user_client_platforms (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    client_platform VARCHAR(20) NOT NULL CONSTRAINT chk_user_client_platforms_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, client_platform),
    CONSTRAINT chk_user_client_platforms_seen_order CHECK (last_seen_at >= first_seen_at)
);
ALTER TABLE public.user_client_platforms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_client_platforms FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Block account deletion users from user_client_platforms" ON public.user_client_platforms;
CREATE POLICY "Block account deletion users from user_client_platforms" ON public.user_client_platforms AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.account_deletion_is_pending(auth.uid())) WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()));
DROP TRIGGER IF EXISTS block_pending_account_deletion_user_client_platforms ON public.user_client_platforms;
CREATE TRIGGER block_pending_account_deletion_user_client_platforms BEFORE INSERT OR UPDATE OR DELETE ON public.user_client_platforms FOR EACH ROW EXECUTE FUNCTION public.block_pending_account_data_mutations();

CREATE OR REPLACE FUNCTION public.record_user_client_platform(p_platform VARCHAR)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_platform VARCHAR(20) := lower(btrim(coalesce(p_platform, '')));
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF v_user_id IS NULL OR public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '인증된 활성 사용자만 접속 수단을 기록할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    IF v_platform NOT IN ('web', 'desktop', 'mobile_pwa') THEN
        RAISE EXCEPTION '지원하지 않는 접속 수단입니다.' USING ERRCODE = '23514';
    END IF;
    INSERT INTO public.user_client_platforms(user_id, client_platform, first_seen_at, last_seen_at)
    VALUES (v_user_id, v_platform, v_now, v_now)
    ON CONFLICT (user_id, client_platform) DO UPDATE
       SET first_seen_at = LEAST(user_client_platforms.first_seen_at, EXCLUDED.first_seen_at),
           last_seen_at = GREATEST(user_client_platforms.last_seen_at, EXCLUDED.last_seen_at);
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_client_platform(VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_user_client_platform(VARCHAR) TO authenticated;

-- Backfill only original registration timestamps. Worker activity timestamps are intentionally ignored.
INSERT INTO public.user_client_platforms (user_id, client_platform, first_seen_at, last_seen_at)
SELECT ps.user_id, CASE WHEN ps.platform IN ('android_pwa', 'ios_pwa') THEN 'mobile_pwa' ELSE 'web' END,
       min(ps.created_at), max(ps.created_at)
FROM public.push_subscriptions ps
WHERE NOT public.account_deletion_is_pending(ps.user_id)
GROUP BY ps.user_id, CASE WHEN ps.platform IN ('android_pwa', 'ios_pwa') THEN 'mobile_pwa' ELSE 'web' END
ON CONFLICT (user_id, client_platform) DO UPDATE
SET first_seen_at = LEAST(public.user_client_platforms.first_seen_at, EXCLUDED.first_seen_at),
    last_seen_at = GREATEST(public.user_client_platforms.last_seen_at, EXCLUDED.last_seen_at);

CREATE OR REPLACE FUNCTION public.purge_expired_account_deletion_requests(p_limit INTEGER DEFAULT 10)
RETURNS INTEGER AS $$
DECLARE
    v_req RECORD;
    v_purged_count INTEGER := 0;
BEGIN
    FOR v_req IN
        SELECT id, user_id
        FROM public.account_deletion_requests
        WHERE status IN ('PENDING', 'STORAGE_CLEANUP', 'DATA_CLEANUP', 'AUTH_DELETE_PENDING')
          AND retry_after <= NOW()
          AND (locked_until IS NULL OR locked_until < NOW())
        ORDER BY requested_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT p_limit
    LOOP
        UPDATE public.account_deletion_requests
        SET locked_until = NOW() + INTERVAL '5 minutes',
            attempt_count = attempt_count + 1,
            updated_at = NOW()
        WHERE id = v_req.id;

        IF v_req.user_id IS NOT NULL THEN
            DELETE FROM storage.objects
            WHERE bucket_id = 'user-icons'
              AND (name LIKE v_req.user_id || '/%' OR (path_tokens IS NOT NULL AND path_tokens[1] = v_req.user_id::text));

            DELETE FROM public.push_subscriptions WHERE user_id = v_req.user_id;
            DELETE FROM public.user_client_platforms WHERE user_id = v_req.user_id;
            DELETE FROM public.notification_settings WHERE user_id = v_req.user_id;
            DELETE FROM public.notifications WHERE user_id = v_req.user_id;
            DELETE FROM public.feedback_requests WHERE user_id = v_req.user_id;
            DELETE FROM public.schedule_requests WHERE user_id = v_req.user_id;
            DELETE FROM public.game_requests WHERE user_id = v_req.user_id;
            DELETE FROM public.store_point_transactions WHERE user_id = v_req.user_id;
            DELETE FROM public.user_expense_presets WHERE user_id = v_req.user_id;
            DELETE FROM public.expenses WHERE user_id = v_req.user_id;
            DELETE FROM public.incomes WHERE user_id = v_req.user_id;
            DELETE FROM public.subscription_templates WHERE user_id = v_req.user_id;
            DELETE FROM public.personal_memos WHERE user_id = v_req.user_id;
            DELETE FROM public.user_favorite_schedules WHERE user_id = v_req.user_id;
            DELETE FROM public.user_character_presets WHERE user_id = v_req.user_id;
            DELETE FROM public.user_characters WHERE user_id = v_req.user_id;
            DELETE FROM public.character_requests WHERE user_id = v_req.user_id;
            DELETE FROM public.user_games WHERE user_id = v_req.user_id;
            DELETE FROM public.monthly_budgets WHERE user_id = v_req.user_id;
            DELETE FROM public.store_wallets WHERE user_id = v_req.user_id;
            DELETE FROM public.user_finances WHERE user_id = v_req.user_id;

            DELETE FROM auth.users WHERE id = v_req.user_id;
        END IF;

        UPDATE public.account_deletion_requests
        SET status = 'COMPLETED',
            storage_completed_at = NOW(),
            data_completed_at = NOW(),
            user_id = NULL,
            locked_until = NULL,
            last_error_code = NULL,
            updated_at = NOW()
        WHERE id = v_req.id;

        v_purged_count := v_purged_count + 1;
    END LOOP;

    RETURN v_purged_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, storage;

REVOKE ALL ON FUNCTION public.purge_expired_account_deletion_requests(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_account_deletion_requests(INTEGER) TO service_role;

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
        )
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_user_stats(TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_user_stats(TIMESTAMPTZ) TO authenticated;

COMMIT;
