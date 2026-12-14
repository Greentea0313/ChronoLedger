-- R142 account deletion Storage API orchestration and retry state machine.
BEGIN;

-- R142: private Edge Function webhook configuration; no client or service-role access.
CREATE TABLE IF NOT EXISTS public.account_deletion_webhook_config (
    id BOOLEAN PRIMARY KEY DEFAULT true CONSTRAINT chk_account_deletion_webhook_config_singleton CHECK (id = true),
    url TEXT NOT NULL CONSTRAINT chk_account_deletion_webhook_config_url CHECK (
        char_length(btrim(url)) BETWEEN 12 AND 2048 AND btrim(url) ~ '^https://'
    ),
    secret TEXT NULL CONSTRAINT chk_account_deletion_webhook_config_secret CHECK (
        secret IS NULL OR char_length(btrim(secret)) BETWEEN 32 AND 512
    ),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.account_deletion_webhook_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_deletion_webhook_config FROM PUBLIC, anon, authenticated, service_role;


-- R142: private webhook configuration; owner-only management through SQL Editor.
CREATE OR REPLACE FUNCTION public.set_account_deletion_webhook_config(p_url TEXT, p_secret TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
    v_url TEXT := nullif(btrim(p_url), '');
    v_secret TEXT := nullif(btrim(p_secret), '');
BEGIN
    IF v_url IS NULL OR char_length(v_url) NOT BETWEEN 12 AND 2048 OR v_url !~ '^https://' THEN
        RAISE EXCEPTION 'Invalid account deletion webhook URL' USING ERRCODE = '23514';
    END IF;
    IF v_secret IS NOT NULL AND char_length(v_secret) NOT BETWEEN 32 AND 512 THEN
        RAISE EXCEPTION 'Invalid account deletion webhook secret' USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.account_deletion_webhook_config(id, url, secret, updated_at)
    VALUES (true, v_url, v_secret, NOW())
    ON CONFLICT (id) DO UPDATE SET url = EXCLUDED.url, secret = EXCLUDED.secret, updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.set_account_deletion_webhook_config(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.invoke_account_deletion_webhook()
RETURNS VOID AS $$
DECLARE
    v_url TEXT;
    v_secret TEXT;
BEGIN
    SELECT url, secret INTO v_url, v_secret
    FROM public.account_deletion_webhook_config
    WHERE id = true;

    IF (v_url IS NULL OR v_secret IS NULL) AND to_regclass('vault.decrypted_secrets') IS NOT NULL THEN
        BEGIN
            EXECUTE $vault$
                SELECT
                    (SELECT nullif(btrim(decrypted_secret), '') FROM vault.decrypted_secrets
                     WHERE name = 'account_deletion_webhook_url' ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST LIMIT 1),
                    (SELECT nullif(btrim(decrypted_secret), '') FROM vault.decrypted_secrets
                     WHERE name = 'account_deletion_webhook_secret' ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST LIMIT 1)
            $vault$ INTO v_url, v_secret;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END IF;

    IF v_url IS NULL THEN
        v_url := nullif(btrim(coalesce(current_setting('app.settings.account_deletion_webhook_url', true), '')), '');
    END IF;
    IF v_secret IS NULL THEN
        v_secret := nullif(btrim(coalesce(current_setting('app.settings.account_deletion_webhook_secret', true), '')), '');
    END IF;

    IF v_url IS NULL OR v_secret IS NULL OR to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
        RETURN;
    END IF;

    PERFORM net.http_post(
        url := v_url,
        body := jsonb_build_object('source', 'db_dispatch'),
        params := '{}'::jsonb,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
        timeout_milliseconds := 5000
    );
EXCEPTION WHEN OTHERS THEN
    RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.invoke_account_deletion_webhook() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dispatch_due_account_deletions()
RETURNS INTEGER AS $$
DECLARE
    v_due_count INTEGER;
BEGIN
    UPDATE public.account_deletion_requests
    SET status = 'MANUAL_REVIEW',
        locked_until = NULL,
        last_error_code = COALESCE(last_error_code, 'MAX_ATTEMPTS_EXCEEDED'),
        updated_at = NOW()
    WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
      AND attempt_count >= 10
      AND (locked_until IS NULL OR locked_until < NOW());

    SELECT count(*)::INTEGER INTO v_due_count
    FROM public.account_deletion_requests
    WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
      AND attempt_count < 10
      AND retry_after <= NOW()
      AND (locked_until IS NULL OR locked_until < NOW());

    IF v_due_count > 0 THEN
        PERFORM public.invoke_account_deletion_webhook();
    END IF;
    RETURN v_due_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.dispatch_due_account_deletions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_due_account_deletions() TO service_role;

CREATE OR REPLACE FUNCTION public.claim_account_deletion_requests(p_limit INTEGER DEFAULT 5)
RETURNS SETOF public.account_deletion_requests AS $$
BEGIN
    IF p_limit IS NULL OR p_limit < 1 OR p_limit > 20 THEN
        RAISE EXCEPTION 'p_limit must be between 1 and 20';
    END IF;

    UPDATE public.account_deletion_requests
    SET status = 'MANUAL_REVIEW',
        locked_until = NULL,
        last_error_code = COALESCE(last_error_code, 'MAX_ATTEMPTS_EXCEEDED'),
        updated_at = NOW()
    WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
      AND attempt_count >= 10
      AND (locked_until IS NULL OR locked_until < NOW());

    RETURN QUERY
    WITH due AS (
        SELECT id
        FROM public.account_deletion_requests
        WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
          AND attempt_count < 10
          AND retry_after <= NOW()
          AND (locked_until IS NULL OR locked_until < NOW())
        ORDER BY requested_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT p_limit
    )
    UPDATE public.account_deletion_requests AS request
    SET status = CASE WHEN request.storage_completed_at IS NULL THEN 'STORAGE_CLEANUP' ELSE 'DATA_CLEANUP' END,
        locked_until = NOW() + INTERVAL '5 minutes',
        attempt_count = request.attempt_count + 1,
        updated_at = NOW()
    FROM due
    WHERE request.id = due.id
    RETURNING request.*;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.claim_account_deletion_requests(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_account_deletion_requests(INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.mark_account_deletion_storage_completed(p_request_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_req RECORD;
BEGIN
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION 'p_request_id is required';
    END IF;

    SELECT id, user_id, status INTO v_req
    FROM public.account_deletion_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND OR v_req.status IN ('COMPLETED', 'MANUAL_REVIEW') THEN
        RETURN false;
    END IF;

    IF v_req.user_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM storage.objects
        WHERE bucket_id = 'user-icons'
          AND (name LIKE v_req.user_id::text || '/%'
               OR (path_tokens IS NOT NULL AND path_tokens[1] = v_req.user_id::text))
    ) THEN
        RAISE EXCEPTION 'STORAGE_NOT_EMPTY';
    END IF;

    UPDATE public.account_deletion_requests
    SET status = 'DATA_CLEANUP',
        storage_completed_at = COALESCE(storage_completed_at, NOW()),
        retry_after = NOW(),
        locked_until = NULL,
        updated_at = NOW()
    WHERE id = p_request_id;
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, storage;

REVOKE ALL ON FUNCTION public.mark_account_deletion_storage_completed(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_account_deletion_storage_completed(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.fail_account_deletion_request(
    p_request_id UUID,
    p_error_code VARCHAR(50) DEFAULT 'WORKER_FAILED',
    p_storage_completed BOOLEAN DEFAULT false
)
RETURNS VARCHAR AS $$
DECLARE
    v_req RECORD;
    v_code VARCHAR(50);
    v_next_status VARCHAR(30);
    v_next_retry TIMESTAMPTZ;
    v_backoff_mins INTEGER;
    v_storage_done BOOLEAN;
BEGIN
    IF p_request_id IS NULL THEN
        RAISE EXCEPTION 'p_request_id is required';
    END IF;
    v_code := left(regexp_replace(upper(coalesce(nullif(btrim(p_error_code), ''), 'WORKER_FAILED')), '[^A-Z0-9_]', '_', 'g'), 50);

    SELECT id, status, attempt_count, retry_after, storage_completed_at INTO v_req
    FROM public.account_deletion_requests
    WHERE id = p_request_id AND status <> 'COMPLETED'
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    v_storage_done := v_req.storage_completed_at IS NOT NULL;
    IF COALESCE(p_storage_completed, false) AND NOT v_storage_done THEN
        p_storage_completed := false;
    END IF;
    v_storage_done := v_storage_done OR COALESCE(p_storage_completed, false);

    IF v_req.attempt_count >= 10 THEN
        v_next_status := 'MANUAL_REVIEW';
        v_next_retry := v_req.retry_after;
    ELSE
        v_backoff_mins := LEAST(30, POWER(2, GREATEST(v_req.attempt_count - 1, 0))::INTEGER);
        v_next_status := CASE WHEN v_storage_done THEN 'DATA_CLEANUP' ELSE 'PENDING' END;
        v_next_retry := NOW() + make_interval(mins => v_backoff_mins);
    END IF;

    -- A worker's boolean alone is not proof; only the DB-verified timestamp may skip Storage cleanup.
    UPDATE public.account_deletion_requests
    SET status = v_next_status,
        retry_after = v_next_retry,
        locked_until = NULL,
        last_error_code = v_code,
        updated_at = NOW()
    WHERE id = p_request_id;
    RETURN v_next_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.fail_account_deletion_request(UUID, VARCHAR, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_account_deletion_request(UUID, VARCHAR, BOOLEAN) TO service_role;

-- [pg_cron 백그라운드 워커] Storage API 검증 완료 건의 DB 정리만 원자적으로 수행함.
CREATE OR REPLACE FUNCTION public.purge_expired_account_deletion_requests(p_limit INTEGER DEFAULT 10)
RETURNS INTEGER AS $$
DECLARE
    v_req RECORD;
    v_purged_count INTEGER := 0;
    v_error_code TEXT;
    v_error_state TEXT;
    v_error_message TEXT;
    v_attempt INTEGER;
    v_backoff_mins INTEGER;
BEGIN
    FOR v_req IN
        SELECT id, user_id, attempt_count
        FROM public.account_deletion_requests
        WHERE status = 'DATA_CLEANUP'
          AND storage_completed_at IS NOT NULL
          AND retry_after <= NOW()
          AND (locked_until IS NULL OR locked_until < NOW())
        ORDER BY requested_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT p_limit
    LOOP
        BEGIN
            IF v_req.user_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM storage.objects
                WHERE bucket_id = 'user-icons'
                  AND (name LIKE v_req.user_id::text || '/%'
                       OR (path_tokens IS NOT NULL AND path_tokens[1] = v_req.user_id::text))
            ) THEN
                RAISE EXCEPTION 'STORAGE_NOT_EMPTY';
            END IF;

            IF v_req.user_id IS NOT NULL THEN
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
                storage_completed_at = COALESCE(storage_completed_at, NOW()),
                data_completed_at = NOW(),
                user_id = NULL,
                locked_until = NULL,
                last_error_code = NULL,
                updated_at = NOW()
            WHERE id = v_req.id;

            v_purged_count := v_purged_count + 1;
        EXCEPTION WHEN OTHERS THEN
            v_error_state := SQLSTATE;
            v_error_message := SQLERRM;
            v_attempt := GREATEST(v_req.attempt_count, 1);
            v_error_code := CASE WHEN v_error_message = 'STORAGE_NOT_EMPTY'
                THEN 'STORAGE_NOT_EMPTY' ELSE 'DB_PURGE_FAILED_' || v_error_state END;

            UPDATE public.account_deletion_requests
            SET storage_completed_at = CASE WHEN v_error_message = 'STORAGE_NOT_EMPTY' THEN NULL ELSE storage_completed_at END,
                status = CASE WHEN v_attempt >= 10 THEN 'MANUAL_REVIEW'
                              WHEN v_error_message = 'STORAGE_NOT_EMPTY' THEN 'PENDING'
                              ELSE 'DATA_CLEANUP' END,
                attempt_count = GREATEST(attempt_count, 1),
                retry_after = CASE WHEN v_attempt >= 10 THEN retry_after
                    ELSE NOW() + make_interval(mins => LEAST(30, POWER(2, GREATEST(v_req.attempt_count - 1, 0))::INTEGER)) END,
                locked_until = NULL,
                last_error_code = v_error_code,
                updated_at = NOW()
            WHERE id = v_req.id;
        END;
    END LOOP;

    RETURN v_purged_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, storage;

REVOKE ALL ON FUNCTION public.purge_expired_account_deletion_requests(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_account_deletion_requests(INTEGER) TO service_role;

-- [계정 탈퇴 요청 RPC] 확인 이메일 검증, 토큰 발급 및 즉시 웹훅 디스패치
CREATE OR REPLACE FUNCTION public.request_account_deletion(p_confirmation_email TEXT)
RETURNS TEXT AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_user_email TEXT;
    v_token TEXT;
    v_token_hash CHAR(64);
    v_status VARCHAR(30);
    v_attempt_count INTEGER;
    v_retry_after TIMESTAMPTZ;
    v_locked_until TIMESTAMPTZ;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED'; END IF;

    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
    IF v_user_email IS NULL THEN RAISE EXCEPTION 'AUTHENTICATION_REQUIRED'; END IF;
    IF p_confirmation_email IS NULL OR LOWER(TRIM(p_confirmation_email)) <> LOWER(TRIM(v_user_email)) THEN
        RAISE EXCEPTION 'CONFIRMATION_REQUIRED';
    END IF;

    v_token := gen_random_uuid()::text;
    v_token_hash := encode(sha256(convert_to(v_token, 'UTF8')), 'hex');

    INSERT INTO public.account_deletion_requests (
        user_id, status_token_hash, status, attempt_count, retry_after, locked_until, last_error_code, requested_at, updated_at
    ) VALUES (v_user_id, v_token_hash, 'PENDING', 0, NOW(), NULL, NULL, NOW(), NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET status_token_hash = EXCLUDED.status_token_hash,
        updated_at = NOW()
    RETURNING status, attempt_count, retry_after, locked_until
    INTO v_status, v_attempt_count, v_retry_after, v_locked_until;

    IF v_status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
       AND v_attempt_count < 10
       AND v_retry_after <= NOW()
       AND (v_locked_until IS NULL OR v_locked_until < NOW()) THEN
        PERFORM public.invoke_account_deletion_webhook();
    END IF;

    RETURN v_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

REVOKE ALL ON FUNCTION public.request_account_deletion(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_account_deletion(TEXT) TO authenticated;


-- Replace legacy purge with conditional webhook dispatch.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-account-purge') THEN
        PERFORM cron.unschedule('chronoledger-account-purge');
    END IF;
    PERFORM cron.schedule('chronoledger-account-purge', '*/5 * * * *', 'SELECT public.dispatch_due_account_deletions();');
END;
$$;
COMMIT;
