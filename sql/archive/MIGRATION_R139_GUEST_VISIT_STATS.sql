-- R139: Zero-PII guest visit statistics, abuse guards, retention cleanup and admin summary.
BEGIN;

-- 1-5b. Zero-PII guest access summary (R139); visitor and daily IP hashes are never linked to accounts.
CREATE TABLE IF NOT EXISTS public.guest_client_visits (
    visitor_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_client_visits_hash_hex CHECK (visitor_hash ~ '^[0-9a-f]{64}$'),
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_guest_client_visits_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (visitor_hash, client_platform),
    CONSTRAINT chk_guest_client_visits_seen_order CHECK (last_seen_at >= first_seen_at)
);
CREATE INDEX IF NOT EXISTS idx_guest_client_visits_last_seen_at ON public.guest_client_visits (last_seen_at DESC);

CREATE TABLE IF NOT EXISTS public.guest_visit_daily_rate_limits (
    kst_date DATE NOT NULL,
    ip_day_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_visit_rate_limits_hash_hex CHECK (ip_day_hash ~ '^[0-9a-f]{64}$'),
    new_visit_count INTEGER NOT NULL DEFAULT 1
        CONSTRAINT chk_guest_visit_rate_limits_count_positive CHECK (new_visit_count >= 1),
    PRIMARY KEY (kst_date, ip_day_hash)
);

ALTER TABLE public.guest_client_visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_client_visits FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.guest_visit_daily_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_visit_daily_rate_limits FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_guest_client_visit(p_visitor_token TEXT, p_platform VARCHAR)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_platform VARCHAR(20) := lower(btrim(coalesce(p_platform, '')));
    v_token TEXT := lower(btrim(coalesce(p_visitor_token, '')));
    v_hash CHAR(64);
    v_headers JSONB;
    v_ua TEXT;
    v_ip TEXT;
    v_ip_hash CHAR(64);
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_bucket_count INTEGER;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        RETURN false;
    END IF;
    IF v_platform NOT IN ('web', 'desktop', 'mobile_pwa') THEN
        RAISE EXCEPTION '지원하지 않는 접속 수단입니다.' USING ERRCODE = '23514';
    END IF;
    IF v_token !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION '방문 토큰 형식이 올바르지 않습니다.' USING ERRCODE = '22023';
    END IF;

    BEGIN
        v_headers := coalesce(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
    EXCEPTION WHEN OTHERS THEN
        v_headers := '{}'::jsonb;
    END;
    v_ua := lower(coalesce(v_headers ->> 'user-agent', ''));
    IF v_ua ~ '(bot|crawl|spider|slurp|headless|lighthouse|playwright|puppeteer|selenium|curl|wget|python|httpie|postman)' THEN
        RETURN false;
    END IF;

    v_hash := encode(sha256(convert_to('chronoledger-guest-v1:' || v_token, 'UTF8')), 'hex');
    UPDATE public.guest_client_visits
    SET last_seen_at = GREATEST(last_seen_at, NOW())
    WHERE visitor_hash = v_hash AND client_platform = v_platform;
    IF FOUND THEN
        RETURN true;
    END IF;

    -- Serialize only first-time registrations to keep the global cap exact and duplicate calls idempotent.
    PERFORM pg_advisory_xact_lock(hashtext('chronoledger'), hashtext('guest-visit-registration'));
    UPDATE public.guest_client_visits
    SET last_seen_at = GREATEST(last_seen_at, NOW())
    WHERE visitor_hash = v_hash AND client_platform = v_platform;
    IF FOUND THEN
        RETURN true;
    END IF;

    DELETE FROM public.guest_visit_daily_rate_limits WHERE kst_date < v_today;
    IF (SELECT count(*) FROM public.guest_client_visits
        WHERE (first_seen_at AT TIME ZONE 'Asia/Seoul')::date = v_today) >= 5000 THEN
        RETURN false;
    END IF;

    v_ip := btrim(coalesce(
        NULLIF(v_headers ->> 'cf-connecting-ip', ''),
        split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)
    ));
    IF v_ip <> '' THEN
        v_ip_hash := encode(sha256(convert_to(v_today::text || ':guest-rl:' || v_ip, 'UTF8')), 'hex');
        INSERT INTO public.guest_visit_daily_rate_limits(kst_date, ip_day_hash, new_visit_count)
        VALUES (v_today, v_ip_hash, 1)
        ON CONFLICT (kst_date, ip_day_hash) DO UPDATE
            SET new_visit_count = public.guest_visit_daily_rate_limits.new_visit_count + 1
            WHERE public.guest_visit_daily_rate_limits.new_visit_count < 20
        RETURNING new_visit_count INTO v_bucket_count;
        IF v_bucket_count IS NULL THEN
            RETURN false;
        END IF;
    END IF;

    INSERT INTO public.guest_client_visits(visitor_hash, client_platform, first_seen_at, last_seen_at)
    VALUES (v_hash, v_platform, NOW(), NOW())
    ON CONFLICT (visitor_hash, client_platform) DO UPDATE
        SET first_seen_at = LEAST(public.guest_client_visits.first_seen_at, EXCLUDED.first_seen_at),
            last_seen_at = GREATEST(public.guest_client_visits.last_seen_at, EXCLUDED.last_seen_at);
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.record_guest_client_visit(TEXT, VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_guest_client_visit(TEXT, VARCHAR) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.record_user_client_platform(VARCHAR);
CREATE OR REPLACE FUNCTION public.record_user_client_platform(p_platform VARCHAR, p_guest_visitor_token TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_platform VARCHAR(20) := lower(btrim(coalesce(p_platform, '')));
    v_now TIMESTAMPTZ := NOW();
    v_guest_token TEXT := lower(btrim(coalesce(p_guest_visitor_token, '')));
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

    IF v_guest_token ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
        DELETE FROM public.guest_client_visits
        WHERE visitor_hash = encode(sha256(convert_to('chronoledger-guest-v1:' || v_guest_token, 'UTF8')), 'hex');
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_client_platform(VARCHAR, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_user_client_platform(VARCHAR, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_expired_guest_visits(p_retention_days INTEGER DEFAULT 90)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted INTEGER;
BEGIN
    IF p_retention_days IS NULL OR p_retention_days < 1 THEN
        RAISE EXCEPTION '보관 기간은 1일 이상이어야 합니다.' USING ERRCODE = '22023';
    END IF;

    DELETE FROM public.guest_visit_daily_rate_limits
    WHERE kst_date < (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    DELETE FROM public.guest_client_visits
    WHERE last_seen_at < NOW() - make_interval(days => p_retention_days);
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_guest_visits(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_guest_visits(INTEGER) TO service_role;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-guest-visits-cleanup') THEN
            PERFORM cron.unschedule('chronoledger-guest-visits-cleanup');
        END IF;
        PERFORM cron.schedule(
            'chronoledger-guest-visits-cleanup',
            '15 19 * * *',
            'SELECT public.purge_expired_guest_visits(90);'
        );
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
