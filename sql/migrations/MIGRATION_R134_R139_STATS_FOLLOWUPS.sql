-- R134-REV-001 / R139-REV-002: admin stats follow-ups.
--   1) Deleting a catalog character no longer bumps user_character_presets.updated_at, so an admin action
--      is not counted as user activity in get_admin_user_stats.
--   2) The daily guest registration cap counts an indexed KST time range instead of casting every row.
-- Requires R52 (or later), R139 and R169. Function bodies and one index only: no signature, grant, RLS, limit or amount change.
-- Re-runnable. Re-run this file if MIGRATION_R13/R52/R76 or MIGRATION_R139 is ever re-applied.
BEGIN;

CREATE OR REPLACE FUNCTION public.cleanup_deleted_game_character_presets()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    -- R134-REV-001: keep preset updated_at; it means "the user edited it" and feeds the admin activity stats.
    UPDATE public.user_character_presets
    SET character_ids = array_remove(character_ids, OLD.id)
    WHERE game_id = OLD.game_id AND OLD.id = ANY(character_ids);
    UPDATE public.game_schedules SET pickup_character_ids = array_remove(pickup_character_ids, OLD.id), updated_at = NOW()
    WHERE game_id = OLD.game_id AND OLD.id = ANY(pickup_character_ids);
    UPDATE public.schedule_requests SET pickup_character_ids = array_remove(pickup_character_ids, OLD.id)
    WHERE game_id = OLD.game_id AND request_status = 'PENDING' AND OLD.id = ANY(pickup_character_ids);
    RETURN OLD;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_guest_client_visits_first_seen_at ON public.guest_client_visits (first_seen_at);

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
    v_day_start TIMESTAMPTZ := v_today::timestamp AT TIME ZONE 'Asia/Seoul';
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
        WHERE first_seen_at >= v_day_start AND first_seen_at < v_day_start + INTERVAL '1 day') >= 5000 THEN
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

INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R134_R139_STATS_FOLLOWUPS');

COMMIT;
