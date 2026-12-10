-- R146: per-user daily usage analytics (screens, tabs, dwell time, allowlisted buttons).
-- Spec: docs/r146-usage-analytics-spec.md §4~§5, §8 (D1-A daily upsert, D4-A 90-day delete, D5-A opt-out, D9-A delete on opt-out).
-- Zero-PII: allowlisted keys only, KST day granularity, no amounts/IDs/free text/IP/UA.
-- Re-runnable. Re-run this file if an older purge migration (MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql, ...) is re-applied later.
BEGIN;

-- 1. Allowlist of collectable keys (admin/migration managed; no client access).
CREATE TABLE IF NOT EXISTS public.usage_event_keys (
    target_key VARCHAR(64) PRIMARY KEY
        CONSTRAINT chk_usage_event_keys_format CHECK (target_key ~ '^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$'),
    label TEXT NOT NULL
        CONSTRAINT chk_usage_event_keys_label CHECK (char_length(btrim(label)) BETWEEN 1 AND 60),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Per-user daily aggregate (90-day retention).
CREATE TABLE IF NOT EXISTS public.user_usage_daily (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kst_date DATE NOT NULL,
    event_type VARCHAR(16) NOT NULL
        CONSTRAINT chk_user_usage_daily_type CHECK (event_type IN ('screen_view', 'tab_view', 'screen_dwell', 'ui_click')),
    target_key VARCHAR(64) NOT NULL REFERENCES public.usage_event_keys(target_key) ON UPDATE CASCADE,
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_user_usage_daily_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    event_count INTEGER NOT NULL DEFAULT 0
        CONSTRAINT chk_user_usage_daily_count CHECK (event_count BETWEEN 0 AND 1000),
    duration_ms BIGINT NOT NULL DEFAULT 0
        CONSTRAINT chk_user_usage_daily_duration CHECK (duration_ms BETWEEN 0 AND 86400000),
    CONSTRAINT chk_user_usage_daily_positive CHECK (event_count > 0 OR duration_ms > 0),
    CONSTRAINT chk_user_usage_daily_type_key CHECK (
        (event_type = 'screen_view'  AND target_key LIKE 'screen:%' AND duration_ms = 0)
     OR (event_type = 'tab_view'     AND target_key LIKE 'tab:%'    AND duration_ms = 0)
     OR (event_type = 'ui_click'     AND target_key LIKE 'btn:%'    AND duration_ms = 0)
     OR (event_type = 'screen_dwell' AND target_key LIKE 'screen:%' AND duration_ms >= 1000)
    ),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, kst_date, event_type, target_key, client_platform)
);
CREATE INDEX IF NOT EXISTS idx_user_usage_daily_date_key ON public.user_usage_daily (kst_date, event_type, target_key);

-- 3. Opt-out flag (D5-A). Readable through the existing "Users read own profile" policy; writable only through the RPC.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS usage_analytics_opt_out BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.prevent_users_usage_opt_out_direct_change()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.usage_analytics_opt_out IS DISTINCT FROM OLD.usage_analytics_opt_out AND current_user IN ('authenticated', 'anon') THEN
        RAISE EXCEPTION '사용 통계 수집 설정은 전용 기능으로만 변경할 수 있습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_users_usage_opt_out_direct_change ON public.users;
CREATE TRIGGER trg_prevent_users_usage_opt_out_direct_change
BEFORE UPDATE OF usage_analytics_opt_out ON public.users
FOR EACH ROW EXECUTE FUNCTION public.prevent_users_usage_opt_out_direct_change();

-- 4. Privileges: no direct table access for any API role (service_role included, CREV-007).
ALTER TABLE public.usage_event_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usage_event_keys FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.user_usage_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_usage_daily FROM PUBLIC, anon, authenticated, service_role;

-- 5. Pending account deletion guards (R135 P4 pattern).
DROP POLICY IF EXISTS "Block account deletion users from user_usage_daily" ON public.user_usage_daily;
CREATE POLICY "Block account deletion users from user_usage_daily" ON public.user_usage_daily
    AS RESTRICTIVE FOR ALL TO authenticated
    USING (NOT public.account_deletion_is_pending(auth.uid()))
    WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()));
DROP TRIGGER IF EXISTS block_pending_account_deletion_user_usage_daily ON public.user_usage_daily;
CREATE TRIGGER block_pending_account_deletion_user_usage_daily
    BEFORE INSERT OR UPDATE OR DELETE ON public.user_usage_daily
    FOR EACH ROW EXECUTE FUNCTION public.block_pending_account_data_mutations();

-- 6. Phase-1 allowlist seed (5 screens, 9 tabs, 35 buttons). Step 3 data-track values must match 1:1 (146-10).
-- Adding a key later: ship an INSERT ... ON CONFLICT migration to production before the app release that uses it.
INSERT INTO public.usage_event_keys (target_key, label) VALUES
    ('screen:calendar', '캘린더'),
    ('screen:expenses', '지출'),
    ('screen:games', '게임'),
    ('screen:characters', '캐릭터'),
    ('screen:settings', '설정'),
    ('tab:calendar.sidebar_schedule', '캘린더 > 상세 일정'),
    ('tab:calendar.sidebar_expense', '캘린더 > 상세 지출'),
    ('tab:calendar.sidebar_memo', '캘린더 > 상세 메모'),
    ('tab:expenses.expenses', '지출 > 지출 내역'),
    ('tab:expenses.subscriptions', '지출 > 정기 구독'),
    ('tab:characters.roster', '캐릭터 > 보유 현황'),
    ('tab:characters.presets', '캐릭터 > 프리셋'),
    ('tab:settings.personal', '설정 > 개인'),
    ('tab:settings.notifications', '설정 > 알림'),
    ('btn:calendar.month_prev', '캘린더 이전 달'),
    ('btn:calendar.month_next', '캘린더 다음 달'),
    ('btn:calendar.today', '캘린더 오늘'),
    ('btn:calendar.view_mode', '캘린더 보기 방식 전환'),
    ('btn:calendar.game_filter', '캘린더 게임 필터'),
    ('btn:calendar.weekly_favorites', '이번 주 관심 일정'),
    ('btn:calendar.weekly_planned', '이번 주 예정 지출'),
    ('btn:calendar.register_expense', '캘린더에서 지출 등록'),
    ('btn:calendar.memo_edit', '캘린더 메모 편집'),
    ('btn:calendar.favorite_toggle', '관심 일정 등록·해제'),
    ('btn:expense.add', '지출 추가'),
    ('btn:expense.import', '지출 가져오기'),
    ('btn:expense.confirm_payment', '결제 확정'),
    ('btn:expense.edit', '지출 수정'),
    ('btn:expense.refund', '환불·취소'),
    ('btn:expense.show_past', '지난 지출 보기'),
    ('btn:expense.category_filter', '지출 분류 필터'),
    ('btn:income.add', '수익 추가'),
    ('btn:subscription.add', '정기 구독 추가'),
    ('btn:subscription.edit', '정기 구독 수정'),
    ('btn:subscription.delete', '정기 구독 삭제'),
    ('btn:subscription.interval_edit', '충전형 구독 회차 조정'),
    ('btn:wallet.adjust', '포인트 보정'),
    ('btn:wallet.add_balance', '포인트 추가'),
    ('btn:wallet.history', '포인트 내역'),
    ('btn:game.add', '게임 추가'),
    ('btn:game.unsubscribe', '게임 구독 해제'),
    ('btn:game.budget_edit', '게임 예산 편집'),
    ('btn:game.memo_edit', '게임 메모 편집'),
    ('btn:game.reorder', '게임 순서 변경'),
    ('btn:game.icon_change', '게임 아이콘 변경'),
    ('btn:game.request', '게임·일정 등록 요청'),
    ('btn:character.preset_add', '프리셋 추가'),
    ('btn:export.csv', 'CSV 내보내기'),
    ('btn:notification.open', '알림함 열기')
ON CONFLICT (target_key) DO UPDATE SET label = EXCLUDED.label;

-- 7. Write RPC: batch of client-side pre-aggregated events.
CREATE OR REPLACE FUNCTION public.record_usage_events(p_platform VARCHAR, p_events JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_platform VARCHAR(20) := lower(btrim(coalesce(p_platform, '')));
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_elem JSONB;
    v_type TEXT;
    v_key TEXT;
    v_c_num NUMERIC;
    v_d_num NUMERIC;
    v_c INTEGER;
    v_d BIGINT;
    v_saved INTEGER := 0;
    v_skip BOOLEAN;
BEGIN
    IF v_user_id IS NULL OR public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '인증된 활성 사용자만 사용 통계를 기록할 수 있습니다.' USING ERRCODE = '42501';
    END IF;

    -- Opted-out users, admins and simulation bots: store nothing, not an error (CREV-007).
    -- FOR SHARE serializes with set_usage_analytics_opt_out's row update, so a batch racing an opt-out
    -- either finishes before the opt-out deletes its rows or sees the new flag (D9-A, PR 15 review P3-1).
    SELECT coalesce(u.role = 'admin' OR u.usage_analytics_opt_out, false) INTO v_skip
    FROM public.users u WHERE u.id = v_user_id
    FOR SHARE;
    IF coalesce(v_skip, false)
       OR coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
       OR EXISTS (SELECT 1 FROM auth.users au WHERE au.id = v_user_id
                  AND lower(btrim(coalesce(au.raw_app_meta_data ->> 'is_simulation_bot', ''))) = 'true') THEN
        RETURN 0;
    END IF;

    IF v_platform NOT IN ('web', 'desktop', 'mobile_pwa') THEN
        RAISE EXCEPTION '지원하지 않는 접속 수단입니다.' USING ERRCODE = '23514';
    END IF;
    IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array' OR jsonb_array_length(p_events) > 100 THEN
        RAISE EXCEPTION '사용 통계 이벤트는 100개 이하 배열이어야 합니다.' USING ERRCODE = '22023';
    END IF;

    FOR v_elem IN SELECT value FROM jsonb_array_elements(p_events) LOOP
        -- Invalid elements are skipped silently so one bad element never drops the whole batch.
        CONTINUE WHEN jsonb_typeof(v_elem) <> 'object';
        CONTINUE WHEN jsonb_typeof(v_elem -> 't') IS DISTINCT FROM 'string'
                   OR jsonb_typeof(v_elem -> 'k') IS DISTINCT FROM 'string';
        CONTINUE WHEN (v_elem ? 'c' AND jsonb_typeof(v_elem -> 'c') <> 'number')
                   OR (v_elem ? 'd' AND jsonb_typeof(v_elem -> 'd') <> 'number');

        v_type := v_elem ->> 't';
        v_key := v_elem ->> 'k';
        v_c_num := coalesce((v_elem ->> 'c')::numeric, 0);
        v_d_num := coalesce((v_elem ->> 'd')::numeric, 0);
        CONTINUE WHEN v_c_num <> trunc(v_c_num) OR v_d_num <> trunc(v_d_num);

        CONTINUE WHEN v_type NOT IN ('screen_view', 'tab_view', 'screen_dwell', 'ui_click');
        CONTINUE WHEN char_length(v_key) > 64
                   OR v_key !~ '^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$';
        -- Type/prefix/value matrix (CREV-001), same as chk_user_usage_daily_type_key.
        CONTINUE WHEN NOT (
            (v_type = 'screen_view'  AND v_key LIKE 'screen:%' AND v_d_num = 0)
         OR (v_type = 'tab_view'     AND v_key LIKE 'tab:%'    AND v_d_num = 0)
         OR (v_type = 'ui_click'     AND v_key LIKE 'btn:%'    AND v_d_num = 0)
         OR (v_type = 'screen_dwell' AND v_key LIKE 'screen:%')
        );
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM public.usage_event_keys k WHERE k.target_key = v_key AND k.is_active);

        v_c := LEAST(GREATEST(v_c_num, 0), 200)::INTEGER;
        v_d := LEAST(GREATEST(v_d_num, 0), 1800000)::BIGINT;
        -- No effective increment -> no ghost zero rows (CREV-002).
        CONTINUE WHEN v_c <= 0 OR (v_type = 'screen_dwell' AND v_d < 1000);

        INSERT INTO public.user_usage_daily AS uud
            (user_id, kst_date, event_type, target_key, client_platform, event_count, duration_ms, updated_at)
        VALUES (v_user_id, v_today, v_type, v_key, v_platform, v_c, v_d, NOW())
        ON CONFLICT (user_id, kst_date, event_type, target_key, client_platform) DO UPDATE
            SET event_count = LEAST(1000, uud.event_count + EXCLUDED.event_count),
                duration_ms = LEAST(86400000, uud.duration_ms + EXCLUDED.duration_ms),
                updated_at = NOW();
        v_saved := v_saved + 1;
    END LOOP;

    RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.record_usage_events(VARCHAR, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_usage_events(VARCHAR, JSONB) TO authenticated;

-- 8. Opt-out RPC: turning collection off deletes the caller's existing rows in the same transaction (D9-A).
CREATE OR REPLACE FUNCTION public.set_usage_analytics_opt_out(p_opt_out BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL OR public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '인증된 활성 사용자만 사용 통계 수집 설정을 바꿀 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    IF p_opt_out IS NULL THEN
        RAISE EXCEPTION '사용 통계 수집 설정 값이 필요합니다.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.users (id, role, usage_analytics_opt_out)
    VALUES (v_user_id, 'user', p_opt_out)
    ON CONFLICT (id) DO UPDATE SET usage_analytics_opt_out = EXCLUDED.usage_analytics_opt_out;

    IF p_opt_out THEN
        DELETE FROM public.user_usage_daily WHERE user_id = v_user_id;
    END IF;

    RETURN p_opt_out;
END;
$$;

REVOKE ALL ON FUNCTION public.set_usage_analytics_opt_out(BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_usage_analytics_opt_out(BOOLEAN) TO authenticated;

-- 9. Retention purge (service_role / pg_cron only): keep exactly the last p_retention_days KST days.
CREATE OR REPLACE FUNCTION public.purge_expired_usage(p_retention_days INTEGER DEFAULT 90)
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

    DELETE FROM public.user_usage_daily
    WHERE kst_date < (NOW() AT TIME ZONE 'Asia/Seoul')::date - (p_retention_days - 1);
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_usage(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_usage(INTEGER) TO service_role;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-usage-purge') THEN
        PERFORM cron.unschedule('chronoledger-usage-purge');
    END IF;
    PERFORM cron.schedule(
        'chronoledger-usage-purge',
        '30 19 * * *',
        'SELECT public.purge_expired_usage(90);'
    );
END;
$$;

-- 10. Admin read RPC (R134 exclusion rules: admins, [SIM-BOT], pending deletion).
CREATE OR REPLACE FUNCTION public.get_admin_usage_stats(p_days INTEGER DEFAULT 30, p_reference_at TIMESTAMPTZ DEFAULT NOW())
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_today DATE;
    v_start DATE;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
           coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
           OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')
       ) THEN
        RAISE EXCEPTION '관리자만 사용 통계를 조회할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    IF p_days IS NULL OR p_days NOT IN (7, 30, 90) THEN
        RAISE EXCEPTION '조회 기간은 7, 30, 90일만 허용됩니다.' USING ERRCODE = '22023';
    END IF;
    IF p_reference_at IS NULL THEN
        RAISE EXCEPTION '기준 시각이 필요합니다.' USING ERRCODE = '22023';
    END IF;

    v_today := (p_reference_at AT TIME ZONE 'Asia/Seoul')::date;
    v_start := v_today - (p_days - 1);

    WITH period_rows AS (
        SELECT uud.*
        FROM public.user_usage_daily uud
        WHERE uud.kst_date BETWEEN v_start AND v_today
    ),
    eligible_users AS (
        SELECT au.id
        FROM auth.users au
        LEFT JOIN public.users pu ON pu.id = au.id
        WHERE au.id IN (SELECT DISTINCT user_id FROM period_rows)
          AND NOT coalesce(pu.role = 'admin' OR au.raw_app_meta_data ->> 'role' = 'admin', false)
          AND NOT (
              lower(btrim(coalesce(au.raw_app_meta_data ->> 'is_simulation_bot', ''))) = 'true'
              OR EXISTS (
                  SELECT 1 FROM public.expenses e
                  WHERE e.user_id = au.id
                    AND e.title = '[SIM-BOT] payment-check'
                    AND e.memo = '[SIM-BOT] roundtrip'
              )
              OR EXISTS (
                  SELECT 1 FROM public.personal_memos pm
                  WHERE pm.user_id = au.id AND pm.content LIKE '[SIM-BOT]%'
              )
          )
          AND NOT EXISTS (
              SELECT 1 FROM public.account_deletion_requests adr
              WHERE adr.user_id = au.id AND adr.status <> 'COMPLETED'
          )
    ),
    rows_in AS (
        SELECT pr.* FROM period_rows pr JOIN eligible_users eu ON eu.id = pr.user_id
    ),
    screen_stats AS (
        SELECT k.target_key, k.label,
            coalesce(sum(r.event_count) FILTER (WHERE r.event_type = 'screen_view'), 0)::BIGINT AS views,
            count(DISTINCT r.user_id) FILTER (WHERE r.event_type IN ('screen_view', 'screen_dwell'))::INTEGER AS unique_users,
            coalesce(sum(r.duration_ms) FILTER (WHERE r.event_type = 'screen_dwell'), 0)::BIGINT AS total_dwell_ms,
            count(DISTINCT (r.user_id, r.kst_date)) FILTER (WHERE r.event_type = 'screen_dwell')::INTEGER AS dwell_user_days,
            k.is_active
        FROM public.usage_event_keys k
        LEFT JOIN rows_in r ON r.target_key = k.target_key
        WHERE k.target_key LIKE 'screen:%'
        GROUP BY k.target_key, k.label, k.is_active
    ),
    tab_stats AS (
        SELECT k.target_key, k.label,
            coalesce(sum(r.event_count) FILTER (WHERE r.event_type = 'tab_view'), 0)::BIGINT AS views,
            count(DISTINCT r.user_id) FILTER (WHERE r.event_type = 'tab_view')::INTEGER AS unique_users,
            k.is_active
        FROM public.usage_event_keys k
        LEFT JOIN rows_in r ON r.target_key = k.target_key
        WHERE k.target_key LIKE 'tab:%'
        GROUP BY k.target_key, k.label, k.is_active
    ),
    button_stats AS (
        SELECT k.target_key, k.label,
            coalesce(sum(r.event_count) FILTER (WHERE r.event_type = 'ui_click'), 0)::BIGINT AS clicks,
            count(DISTINCT r.user_id) FILTER (WHERE r.event_type = 'ui_click')::INTEGER AS unique_users,
            k.is_active
        FROM public.usage_event_keys k
        LEFT JOIN rows_in r ON r.target_key = k.target_key
        WHERE k.target_key LIKE 'btn:%'
        GROUP BY k.target_key, k.label, k.is_active
    )
    SELECT jsonb_build_object(
        'generated_at', p_reference_at,
        'kst_today', to_char(v_today, 'YYYY-MM-DD'),
        'period_days', p_days,
        'period_start', to_char(v_start, 'YYYY-MM-DD'),
        'active_tracked_users', (SELECT count(DISTINCT user_id)::INTEGER FROM rows_in),
        'screens', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'key', s.target_key,
                'label', s.label,
                'views', s.views,
                'unique_users', s.unique_users,
                'total_dwell_ms', s.total_dwell_ms,
                'avg_dwell_ms_per_user_day', CASE WHEN s.dwell_user_days > 0 THEN round(s.total_dwell_ms::NUMERIC / s.dwell_user_days)::BIGINT ELSE 0 END
            ) ORDER BY s.total_dwell_ms DESC, s.views DESC, s.target_key ASC)
            FROM screen_stats s
            WHERE s.is_active OR s.views > 0 OR s.total_dwell_ms > 0
        ), '[]'::jsonb),
        'tabs', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'key', t.target_key,
                'label', t.label,
                'views', t.views,
                'unique_users', t.unique_users
            ) ORDER BY t.target_key ASC)
            FROM tab_stats t
            WHERE t.is_active OR t.views > 0
        ), '[]'::jsonb),
        'buttons', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
                'key', b.target_key,
                'label', b.label,
                'clicks', b.clicks,
                'unique_users', b.unique_users
            ) ORDER BY b.unique_users DESC, b.clicks DESC, b.target_key ASC)
            FROM (
                SELECT * FROM button_stats
                WHERE clicks > 0
                ORDER BY unique_users DESC, clicks DESC, target_key ASC
                LIMIT 20
            ) b
        ), '[]'::jsonb),
        'unused_buttons', coalesce((
            SELECT jsonb_agg(jsonb_build_object('key', b.target_key, 'label', b.label) ORDER BY b.target_key ASC)
            FROM button_stats b
            WHERE b.is_active AND b.clicks = 0
        ), '[]'::jsonb),
        'by_platform', (
            SELECT jsonb_agg(jsonb_build_object(
                'platform', platforms.platform,
                'views', coalesce(counts.views, 0),
                'unique_users', coalesce(counts.unique_users, 0)
            ) ORDER BY platforms.ordinal)
            FROM (VALUES ('web', 1), ('desktop', 2), ('mobile_pwa', 3)) AS platforms(platform, ordinal)
            LEFT JOIN LATERAL (
                SELECT sum(r.event_count)::BIGINT AS views, count(DISTINCT r.user_id)::INTEGER AS unique_users
                FROM rows_in r
                WHERE r.event_type = 'screen_view' AND r.client_platform = platforms.platform
            ) counts ON true
        )
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_usage_stats(INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_usage_stats(INTEGER, TIMESTAMPTZ) TO authenticated;

-- 11. Account deletion purge: full body from SCHEMA.sql (R142) plus user_usage_daily.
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
                DELETE FROM public.user_usage_daily WHERE user_id = v_req.user_id;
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

COMMIT;
