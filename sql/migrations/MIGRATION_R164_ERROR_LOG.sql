-- R164: anonymous error log (browser errors, swallowed job failures), daily Discord alert and admin report.
-- Decision: docs/spec/revisions_and_decisions.md R164. Requires R107-A, R107-C and R158 (their function bodies are replaced below).
-- Re-runnable. Re-run this file if an older migration that redefines auto_confirm_due_expenses() or
-- run_daily_subscription_automation() (MIGRATION_R107A_..., MIGRATION_R107C_..., MIGRATION_R158_...) is re-applied later.
BEGIN;

-- 1. Tables. No API role has direct access; there is no account, IP or device column by design.
CREATE TABLE IF NOT EXISTS public.error_logs (
    kst_date DATE NOT NULL,
    source VARCHAR(10) NOT NULL
        CONSTRAINT chk_error_logs_source CHECK (source IN ('client', 'job')),
    fingerprint CHAR(64) NOT NULL,
    -- client: allow-listed screen path, job: pg_cron job name.
    origin VARCHAR(64) NOT NULL,
    error_name VARCHAR(64) NOT NULL,
    message VARCHAR(300) NOT NULL DEFAULT '',
    location VARCHAR(160) NULL,
    client_platform VARCHAR(20) NULL
        CONSTRAINT chk_error_logs_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    app_version VARCHAR(20) NULL,
    event_count INTEGER NOT NULL DEFAULT 1
        CONSTRAINT chk_error_logs_count CHECK (event_count BETWEEN 1 AND 100000),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (kst_date, source, fingerprint)
);

CREATE TABLE IF NOT EXISTS public.error_webhook_config (
    id BOOLEAN PRIMARY KEY DEFAULT true
        CONSTRAINT chk_error_webhook_config_singleton CHECK (id = true),
    url TEXT NOT NULL
        CONSTRAINT chk_error_webhook_config_url CHECK (
            char_length(url) <= 300
            AND url ~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$'
        ),
    last_sent_at TIMESTAMPTZ NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.error_logs FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.error_webhook_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.error_webhook_config FROM PUBLIC, anon, authenticated, service_role;

-- 2. Writers.
-- R164-1. Masking shared by every writer: URLs, emails, UUIDs, long tokens and numbers never reach the table.
-- The number after "error #" stays, because it is the only way to read a minified React error.
CREATE OR REPLACE FUNCTION public._mask_error_text(p_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
    v_text TEXT := left(coalesce(p_text, ''), 1000);
BEGIN
    v_text := regexp_replace(v_text, '[[:cntrl:]]+', ' ', 'g');
    v_text := regexp_replace(v_text, '[a-z][a-z0-9+.-]*://[^\s''"<>]+', '<url>', 'gi');
    v_text := regexp_replace(v_text, '[^\s@''"<>()]+@[^\s@''"<>()]+\.[^\s@''"<>()]+', '<email>', 'g');
    v_text := regexp_replace(v_text, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '<id>', 'gi');
    v_text := regexp_replace(v_text, '(?=[A-Za-z_-]*[0-9])[A-Za-z0-9_-]{32,}', '<token>', 'g');
    v_text := regexp_replace(v_text, '(?<!error #[0-9]*)[0-9][0-9,.]*', '#', 'g');
    RETURN btrim(v_text);
END;
$$;

REVOKE ALL ON FUNCTION public._mask_error_text(TEXT) FROM PUBLIC, anon, authenticated;

-- R164-2. One row per distinct error, source and KST day. New rows stop at 200 per source and day.
CREATE OR REPLACE FUNCTION public._upsert_error_log(
    p_source TEXT,
    p_origin TEXT,
    p_name TEXT,
    p_message TEXT,
    p_location TEXT DEFAULT NULL,
    p_platform TEXT DEFAULT NULL,
    p_version TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_fingerprint CHAR(64) := encode(sha256(convert_to(
        jsonb_build_array(p_origin, p_name, p_message, p_location, p_platform, p_version)::text, 'UTF8')), 'hex');
BEGIN
    UPDATE public.error_logs
    SET event_count = LEAST(event_count + 1, 100000), last_seen_at = NOW()
    WHERE kst_date = v_today AND source = p_source AND fingerprint = v_fingerprint;
    IF FOUND THEN
        RETURN true;
    END IF;

    IF (SELECT count(*) FROM public.error_logs WHERE kst_date = v_today AND source = p_source) >= 200 THEN
        RETURN false;
    END IF;

    INSERT INTO public.error_logs AS el
        (kst_date, source, fingerprint, origin, error_name, message, location, client_platform, app_version)
    VALUES (v_today, p_source, v_fingerprint, p_origin, p_name, p_message, p_location, p_platform, p_version)
    ON CONFLICT (kst_date, source, fingerprint) DO UPDATE
        SET event_count = LEAST(el.event_count + 1, 100000), last_seen_at = NOW();
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public._upsert_error_log(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- R164-3. Browser reports. anon only: the app sends the public key without the user's token, so the account stays unknown.
CREATE OR REPLACE FUNCTION public.record_client_error(
    p_name TEXT,
    p_message TEXT,
    p_screen TEXT,
    p_location TEXT DEFAULT NULL,
    p_platform TEXT DEFAULT NULL,
    p_app_version TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN public._upsert_error_log(
        'client',
        CASE WHEN p_screen ~ '^/[a-z/:-]{0,39}$' THEN p_screen ELSE 'other' END,
        CASE WHEN p_name ~ '^[A-Za-z][A-Za-z0-9_]{0,63}$' THEN p_name ELSE 'Error' END,
        -- Non-ASCII text can only be user content or our own Korean copy: drop it.
        left(regexp_replace(public._mask_error_text(p_message), '[^\x01-\x7f]+', '<text>', 'g'), 300),
        CASE WHEN p_location ~ '^[A-Za-z0-9_./%-]{1,140}:[0-9]{1,7}:[0-9]{1,7}$' THEN p_location END,
        CASE WHEN p_platform IN ('web', 'desktop', 'mobile_pwa') THEN p_platform END,
        CASE WHEN p_app_version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}(-beta)?$' THEN p_app_version END
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_client_error(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon;

-- R164-4. Failures a job swallowed to keep going. Never raises, so logging cannot break the job.
CREATE OR REPLACE FUNCTION public._record_job_error(p_job_name TEXT, p_step TEXT, p_sqlstate TEXT, p_message TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public._upsert_error_log(
        'job', p_job_name, 'SQLSTATE ' || p_sqlstate,
        left(p_step || ': ' || public._mask_error_text(p_message), 300)
    );
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'R164: job error not recorded (SQLSTATE %)', SQLSTATE;
END;
$$;

REVOKE ALL ON FUNCTION public._record_job_error(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- 3. Daily subscription job: same bodies as before plus _record_job_error() in the three EXCEPTION branches.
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
            PERFORM public._record_job_error('chronoledger-subscription-daily', '자동 확정', SQLSTATE, SQLERRM); -- R164
        END;
    END LOOP;

    RETURN v_confirmed;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auto_confirm_due_expenses(UUID, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_confirm_due_expenses(UUID, DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.run_daily_subscription_automation()
RETURNS INTEGER AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_user_id UUID;
    v_total INTEGER := 0;
BEGIN
    FOR v_user_id IN
        SELECT DISTINCT t.user_id
        FROM public.subscription_templates AS t
        WHERE t.is_active = true
          AND NOT public.account_deletion_is_pending(t.user_id)
    LOOP
        BEGIN
            v_total := v_total + public.generate_subscription_expenses_core(v_user_id, v_today);
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'R107-A: subscription generation failed for user % (SQLSTATE %)', v_user_id, SQLSTATE;
            PERFORM public._record_job_error('chronoledger-subscription-daily', '구독 회차 생성', SQLSTATE, SQLERRM); -- R164
        END;
    END LOOP;

    -- R107-C: auto confirm runs after generation (D2) for users with an active auto_confirm template.
    FOR v_user_id IN
        SELECT DISTINCT t.user_id
        FROM public.subscription_templates AS t
        WHERE t.is_active = true AND t.auto_confirm = true
          AND NOT public.account_deletion_is_pending(t.user_id)
    LOOP
        BEGIN
            v_total := v_total + public.auto_confirm_due_expenses(v_user_id, v_today);
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'R107-C: auto confirm failed for user % (SQLSTATE %)', v_user_id, SQLSTATE;
            PERFORM public._record_job_error('chronoledger-subscription-daily', '자동 확정', SQLSTATE, SQLERRM); -- R164
        END;
    END LOOP;
    RETURN v_total;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.run_daily_subscription_automation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_daily_subscription_automation() TO service_role;

-- 4. Alert and admin report.
-- R164-5. Discord delivery. Returns false when no webhook is registered or pg_net is not installed.
CREATE OR REPLACE FUNCTION public._send_error_webhook(p_content TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_url TEXT;
BEGIN
    SELECT url INTO v_url FROM public.error_webhook_config WHERE id = true;
    IF v_url IS NULL OR to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
        RETURN false;
    END IF;
    PERFORM net.http_post(
        url := v_url,
        body := jsonb_build_object('content', left(p_content, 1900), 'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb)),
        params := '{}'::jsonb,
        headers := jsonb_build_object('Content-Type', 'application/json'),
        timeout_milliseconds := 5000
    );
    UPDATE public.error_webhook_config SET last_sent_at = NOW() WHERE id = true;
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public._send_error_webhook(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- SQL Editor only. Registering sends one test message; NULL or '' turns the alert off.
CREATE OR REPLACE FUNCTION public.set_error_webhook_config(p_url TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_url TEXT := nullif(btrim(coalesce(p_url, '')), '');
BEGIN
    IF v_url IS NULL THEN
        DELETE FROM public.error_webhook_config WHERE id = true;
        RETURN;
    END IF;
    IF char_length(v_url) > 300 OR v_url !~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' THEN
        RAISE EXCEPTION '디스코드 웹훅 주소 형식이 아닙니다.' USING ERRCODE = '23514';
    END IF;
    IF to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
        RAISE EXCEPTION 'pg_net 확장이 꺼져 있어 알림을 보낼 수 없습니다. Database > Extensions에서 켜세요.' USING ERRCODE = '55000';
    END IF;
    INSERT INTO public.error_webhook_config(id, url, updated_at)
    VALUES (true, v_url, NOW())
    ON CONFLICT (id) DO UPDATE SET url = EXCLUDED.url, last_sent_at = NULL, updated_at = NOW();
    PERFORM public._send_error_webhook('[가챠노트] 오류 알림이 연결됐습니다. 오류가 있는 날 오전 9시 20분에 한 번 알립니다.');
END;
$$;

REVOKE ALL ON FUNCTION public.set_error_webhook_config(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- R164-6. Daily: drop rows past 90 KST days, then send one message when yesterday had screen errors or a job failed
-- in the last 24 hours. Only counts and job names leave the database.
CREATE OR REPLACE FUNCTION public.run_daily_error_check(p_now TIMESTAMPTZ DEFAULT NOW())
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE := (p_now AT TIME ZONE 'Asia/Seoul')::date;
    -- Whole minutes, so consecutive daily windows neither overlap nor leave a gap.
    v_until TIMESTAMPTZ := date_trunc('minute', p_now);
    v_since TIMESTAMPTZ := date_trunc('minute', p_now) - INTERVAL '24 hours';
    v_client BIGINT;
    v_jobs TEXT;
    v_lines TEXT[] := ARRAY[]::TEXT[];
BEGIN
    DELETE FROM public.error_logs WHERE kst_date < v_today - 89;

    SELECT coalesce(sum(event_count), 0) INTO v_client
    FROM public.error_logs WHERE source = 'client' AND kst_date = v_today - 1;

    -- Runs are bounded by runid, because a run that failed to start has no start_time.
    SELECT string_agg(f.job || ' ' || f.failures || '건', ', ' ORDER BY f.job) INTO v_jobs
    FROM (
        SELECT x.job, sum(x.failures) AS failures
        FROM (
            SELECT j.jobname::text AS job, count(*) AS failures
            FROM cron.job_run_details d
            JOIN cron.job j ON j.jobid = d.jobid
            WHERE d.status = 'failed'
              AND d.runid > coalesce((SELECT max(runid) FROM cron.job_run_details WHERE start_time < v_since), 0)
              AND d.runid <= coalesce((SELECT max(runid) FROM cron.job_run_details WHERE start_time < v_until), 0)
            GROUP BY j.jobname
            UNION ALL
            SELECT el.origin, sum(el.event_count)
            FROM public.error_logs el
            WHERE el.source = 'job' AND el.last_seen_at >= v_since AND el.last_seen_at < v_until
            GROUP BY el.origin
        ) x
        GROUP BY x.job
    ) f;

    IF v_jobs IS NOT NULL THEN
        v_lines := v_lines || ('- 예약 작업 실패(최근 24시간): ' || v_jobs);
    END IF;
    IF v_client > 0 THEN
        v_lines := v_lines || ('- 화면 오류(어제): ' || v_client::text || '건');
    END IF;
    IF cardinality(v_lines) = 0 THEN
        RETURN false;
    END IF;

    RETURN public._send_error_webhook(
        '[가챠노트] 오류가 기록됐습니다.' || E'\n' || array_to_string(v_lines, E'\n') || E'\n' || '관리자 센터의 「오류 기록」에서 확인하세요.'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.run_daily_error_check(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_daily_error_check(TIMESTAMPTZ) TO service_role;

-- 00:20 UTC = 09:20 KST, after chronoledger-subscription-daily (08:50) and chronoledger-daily-notifications (09:00).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-error-check') THEN
        PERFORM cron.unschedule('chronoledger-error-check');
    END IF;
    PERFORM cron.schedule(
        'chronoledger-error-check',
        '20 0 * * *',
        'SELECT public.run_daily_error_check();'
    );
END;
$$;

-- R164-7. Admin read RPC.
CREATE OR REPLACE FUNCTION public.get_admin_error_report(p_days INTEGER DEFAULT 7, p_reference_at TIMESTAMPTZ DEFAULT NOW())
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_start DATE;
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
           coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
           OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
       ) THEN
        RAISE EXCEPTION '관리자만 오류 기록을 조회할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    IF p_days IS NULL OR p_days NOT IN (7, 30, 90) THEN
        RAISE EXCEPTION '조회 기간은 7, 30, 90일만 허용됩니다.' USING ERRCODE = '22023';
    END IF;
    IF p_reference_at IS NULL THEN
        RAISE EXCEPTION '기준 시각이 필요합니다.' USING ERRCODE = '22023';
    END IF;

    v_start := (p_reference_at AT TIME ZONE 'Asia/Seoul')::date - (p_days - 1);

    RETURN (
        WITH grouped AS (
            SELECT el.source, el.origin, el.error_name, el.message,
                sum(el.event_count)::BIGINT AS events,
                max(el.last_seen_at) AS last_seen_at,
                array_agg(DISTINCT el.location) FILTER (WHERE el.location IS NOT NULL) AS locations,
                array_agg(DISTINCT el.client_platform) FILTER (WHERE el.client_platform IS NOT NULL) AS platforms,
                array_agg(DISTINCT el.app_version) FILTER (WHERE el.app_version IS NOT NULL) AS versions
            FROM public.error_logs el
            WHERE el.kst_date >= v_start
            GROUP BY el.source, el.origin, el.error_name, el.message
        ),
        ranked AS (
            SELECT g.*, row_number() OVER (PARTITION BY g.source ORDER BY g.last_seen_at DESC, g.events DESC, g.origin, g.message) AS rn
            FROM grouped g
        ),
        runs AS (
            SELECT d.jobid,
                max(d.start_time) AS last_run_at,
                max(d.start_time) FILTER (WHERE d.status = 'succeeded') AS last_success_at,
                count(*) FILTER (WHERE d.status = 'failed' AND d.runid > coalesce((
                    SELECT max(runid) FROM cron.job_run_details WHERE start_time < v_start::timestamp AT TIME ZONE 'Asia/Seoul'
                ), 0))::INTEGER AS failed_runs,
                -- First line only: DETAIL and CONTEXT lines can quote row contents.
                (array_agg(split_part(d.return_message, E'\n', 1) ORDER BY d.runid DESC) FILTER (WHERE d.status = 'failed'))[1] AS last_error
            FROM cron.job_run_details d
            GROUP BY d.jobid
        )
        SELECT jsonb_build_object(
            'generated_at', p_reference_at,
            'period_days', p_days,
            'period_start', to_char(v_start, 'YYYY-MM-DD'),
            'webhook_configured', EXISTS (SELECT 1 FROM public.error_webhook_config),
            'webhook_last_sent_at', (SELECT c.last_sent_at FROM public.error_webhook_config c),
            'client_event_total', (SELECT coalesce(sum(events), 0) FROM grouped WHERE source = 'client'),
            'errors', coalesce((
                SELECT jsonb_agg(jsonb_build_object(
                    'source', r.source,
                    'origin', r.origin,
                    'name', r.error_name,
                    'message', r.message,
                    'events', r.events,
                    'last_seen_at', r.last_seen_at,
                    'locations', to_jsonb(coalesce(r.locations[1:5], '{}')),
                    'platforms', to_jsonb(coalesce(r.platforms, '{}')),
                    'versions', to_jsonb(coalesce(r.versions, '{}'))
                ) ORDER BY r.source DESC, r.rn)
                FROM ranked r WHERE r.rn <= 100
            ), '[]'::jsonb),
            'jobs', coalesce((
                SELECT jsonb_agg(jsonb_build_object(
                    'name', j.jobname,
                    'last_run_at', runs.last_run_at,
                    'last_success_at', runs.last_success_at,
                    'failed_runs', coalesce(runs.failed_runs, 0),
                    'last_error', CASE WHEN coalesce(runs.failed_runs, 0) > 0 THEN left(public._mask_error_text(runs.last_error), 300) END
                ) ORDER BY j.jobname)
                FROM cron.job j LEFT JOIN runs ON runs.jobid = j.jobid
                WHERE j.jobname LIKE 'chronoledger-%'
            ), '[]'::jsonb)
        )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_error_report(INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_error_report(INTEGER, TIMESTAMPTZ) TO authenticated;

COMMIT;
