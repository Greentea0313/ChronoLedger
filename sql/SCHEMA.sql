-- ==============================================================================
-- SCHEMA.sql (통합 마스터: 핵심 테이블, RPC, 트리거, RLS, pg_cron 스케줄)
-- 신규(빈) Supabase 프로젝트 전용. 기존 DB에 재실행하지 말고 sql/migrations/를 사용한다.
-- 실행 순서와 분류는 sql/README.md 참고.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. 사용자 재정 상태 (총 자산 및 기본 예산, 음수 자산 허용)
CREATE TABLE public.user_finances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    total_asset BIGINT NOT NULL DEFAULT 0, -- 음수 잔고 허용
    default_budget BIGINT NOT NULL DEFAULT 0 CHECK (default_budget >= 0),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1-1. 유저별 수익 내역 (R93). 쓰기는 record_income/delete_income RPC로만 하여 total_asset과 함께 바뀜.
CREATE TABLE public.incomes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL CHECK (category IN ('급여', '용돈', '상여금', '금융수익', '기타')),
    title VARCHAR(150) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 100),
    amount BIGINT NOT NULL CHECK (amount > 0),
    income_date DATE NOT NULL,
    memo TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_incomes_user_date ON public.incomes(user_id, income_date DESC, created_at DESC);

-- 1-2. 기타 건의 요청 (R84). 일반 사용자는 PENDING 등록·본인 조회만 가능하며 답변/상태 변경은 관리자/RPC로 처리.
CREATE TABLE public.feedback_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category VARCHAR(30) NOT NULL CHECK (category IN ('기능 제안', '오류 신고', '기타')),
    title VARCHAR(100) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 100),
    content TEXT NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 2000),
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'ANSWERED', 'CLOSED')),
    admin_answer TEXT CHECK (admin_answer IS NULL OR length(btrim(admin_answer)) <= 2000),
    answered_at TIMESTAMPTZ,
    answered_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_feedback_requests_status ON public.feedback_requests(request_status);
CREATE INDEX idx_feedback_requests_user_id ON public.feedback_requests(user_id, created_at DESC);

-- 1-3. 앱 내 알림함 (R84). 클라이언트 직접 쓰기 금지(RPC·DB 함수 전용), 본인 조회만 허용.
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kind VARCHAR(40) NOT NULL CONSTRAINT notifications_kind_check CHECK (
        kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1', 'EXPENSE_DUE_TODAY', 'EXPENSE_AUTO_CONFIRMED', 'GAME_BUDGET_80', 'GAME_BUDGET_100', 'MONTHLY_REPORT', 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'FEEDBACK_ANSWERED', 'GALAXY_STORE_ATTENDANCE', 'ADMIN_REQUEST_SUBMITTED')
    ),
    title VARCHAR(120) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
    body VARCHAR(300) NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 300),
    link_path TEXT NOT NULL CHECK (link_path ~ '^/' AND link_path !~ '^//' AND length(link_path) <= 200),
    source_id UUID,
    scheduled_for DATE,
    push_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (push_status IN ('PENDING', 'SENT', 'SKIPPED', 'FAILED')),
    push_attempts SMALLINT NOT NULL DEFAULT 0 CHECK (push_attempts >= 0),
    pushed_at TIMESTAMPTZ,
    push_claimed_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE UNIQUE INDEX uq_notifications_daily_source
    ON public.notifications(user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL;

-- 1-4. 사용자별 알림 설정 (R39). 행이 없으면 각 알림 기본값 true(push_enabled·galaxy_store_attendance만 false)로 간주. 본인 조회·등록·수정만 허용(DELETE 불가).
CREATE TABLE public.notification_settings (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    favorite_schedule_start BOOLEAN NOT NULL DEFAULT true,
    favorite_schedule_end_d1 BOOLEAN NOT NULL DEFAULT true,
    planned_expense_d1 BOOLEAN NOT NULL DEFAULT true,
    expense_due_today BOOLEAN NOT NULL DEFAULT true,
    request_result BOOLEAN NOT NULL DEFAULT true,
    game_budget_alert BOOLEAN NOT NULL DEFAULT true, -- R114
    monthly_report BOOLEAN NOT NULL DEFAULT true, -- R114
    galaxy_store_attendance BOOLEAN NOT NULL DEFAULT false, -- R119
    galaxy_store_attendance_url TEXT NULL CONSTRAINT chk_notification_settings_galaxy_url CHECK (
        galaxy_store_attendance_url IS NULL OR (
            length(galaxy_store_attendance_url) BETWEEN 1 AND 500
            AND galaxy_store_attendance_url !~ '\s'
            AND galaxy_store_attendance_url ~* '^https://([a-z0-9-]+\.)*(samsung|samsungapps)\.com([/?#]|$)'
        )
    ),
    galaxy_store_url_updated_at TIMESTAMPTZ NULL,
    push_enabled BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- 1-5. 사용자별 Web Push 기기 구독 (R96). 본인 조회 전용, 등록/해제는 전용 RPC로만 처리.
CREATE TABLE public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(btrim(endpoint)) BETWEEN 12 AND 2048),
    p256dh TEXT NOT NULL CHECK (length(btrim(p256dh)) BETWEEN 40 AND 256),
    auth TEXT NOT NULL CHECK (length(btrim(auth)) BETWEEN 16 AND 128),
    platform VARCHAR(20) NOT NULL DEFAULT 'web' CHECK (platform IN ('web', 'ios_pwa', 'android_pwa')),
    user_agent_label VARCHAR(100) NOT NULL DEFAULT '웹 브라우저' CHECK (length(btrim(user_agent_label)) BETWEEN 1 AND 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_success_at TIMESTAMPTZ
);
CREATE INDEX idx_push_subscriptions_user_id ON public.push_subscriptions(user_id, created_at DESC);

-- 1-5a. Zero-PII access-platform summary (R135), at most one row per platform/user.
CREATE TABLE public.user_client_platforms (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_user_client_platforms_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, client_platform),
    CONSTRAINT chk_user_client_platforms_seen_order CHECK (last_seen_at >= first_seen_at)
);

-- 1-5b. Zero-PII guest access summary (R139); visitor and daily IP hashes are never linked to accounts.
CREATE TABLE public.guest_client_visits (
    visitor_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_client_visits_hash_hex CHECK (visitor_hash ~ '^[0-9a-f]{64}$'),
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_guest_client_visits_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (visitor_hash, client_platform),
    CONSTRAINT chk_guest_client_visits_seen_order CHECK (last_seen_at >= first_seen_at)
);
CREATE INDEX idx_guest_client_visits_last_seen_at ON public.guest_client_visits (last_seen_at DESC);
CREATE INDEX idx_guest_client_visits_first_seen_at ON public.guest_client_visits (first_seen_at); -- R139-REV-002: daily cap count

CREATE TABLE public.guest_visit_daily_rate_limits (
    kst_date DATE NOT NULL,
    ip_day_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_visit_rate_limits_hash_hex CHECK (ip_day_hash ~ '^[0-9a-f]{64}$'),
    new_visit_count INTEGER NOT NULL DEFAULT 1
        CONSTRAINT chk_guest_visit_rate_limits_count_positive CHECK (new_visit_count >= 1),
    PRIMARY KEY (kst_date, ip_day_hash)
);

-- 1-5c. Usage analytics (R146): allowlisted keys and per-user KST daily aggregates (90-day retention, Zero-PII).
CREATE TABLE public.usage_event_keys (
    target_key VARCHAR(64) PRIMARY KEY
        CONSTRAINT chk_usage_event_keys_format CHECK (target_key ~ '^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$'),
    label TEXT NOT NULL
        CONSTRAINT chk_usage_event_keys_label CHECK (char_length(btrim(label)) BETWEEN 1 AND 60),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_usage_daily (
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
CREATE INDEX idx_user_usage_daily_date_key ON public.user_usage_daily (kst_date, event_type, target_key);

-- 1-6. Web Push 웹훅 비공개 단일 행 설정 (R96-REV-07). PostgREST 모든 역할 접근 차단, DB 소유자/SQL Editor 전용.
CREATE TABLE public.push_webhook_config (
    id BOOLEAN PRIMARY KEY DEFAULT true
        CONSTRAINT chk_push_webhook_config_singleton CHECK (id = true),
    url TEXT NOT NULL
        CONSTRAINT chk_push_webhook_config_url CHECK (
            char_length(btrim(url)) BETWEEN 12 AND 2048
            AND btrim(url) ~ '^https://'
        ),
    secret TEXT NULL
        CONSTRAINT chk_push_webhook_config_secret CHECK (
            secret IS NULL OR char_length(btrim(secret)) BETWEEN 32 AND 512
        ),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1-7. 익명 오류 기록·디스코드 웹훅 설정 (R164). 계정·IP·기기 칼럼 없음. 모든 API 역할 직접 접근 차단, RPC 전용.
CREATE TABLE public.error_logs (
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

CREATE TABLE public.error_webhook_config (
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

-- 신규 가입 시 기본 재정 및 스토어 지갑을 무음 생성한다.
CREATE OR REPLACE FUNCTION public.handle_new_user_setup()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_finances(user_id, total_asset, default_budget)
    VALUES (NEW.id, 0, 0) ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.store_wallets(user_id, platform, current_balance, earn_rate, user_tier)
    VALUES
        (NEW.id, 'GOOGLE_PLAY', 0, 0.10, 'BRONZE'),
        (NEW.id, 'GALAXY_STORE', 0, 0.10, 'GENERAL')
    ON CONFLICT (user_id, platform) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_handle_new_user_setup
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_setup();

-- 1-1. 사용자 프로필 (역할 및 닉네임). 관리자 RLS 정책이 참조하므로 정책보다 먼저 생성한다.
-- (출처: archive/PHASE9_ADMIN_AND_USERS.sql + archive/FIX_USERS_RLS.sql 최종 정책)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  nickname TEXT CONSTRAINT chk_users_nickname_length
    CHECK (nickname IS NULL OR (char_length(nickname) <= 64 AND btrim(nickname) <> '')),
  show_unofficial_schedules BOOLEAN NOT NULL DEFAULT false,
  usage_analytics_opt_out BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 본인 행만 조회 허용(MIGRATION_USERS_PROFILE_PRIVACY.sql). 다른 테이블의 관리자 판정 EXISTS도 본인 행만 읽는다.
CREATE POLICY "Users read own profile"
ON public.users FOR SELECT TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
ON public.users FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- R170: 관리자 판정은 이 함수 하나로만 한다(근거: 서버만 바꾸는 JWT app_metadata.role, NULL 없이 true/false).
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$ LANGUAGE sql STABLE SET search_path = public;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- R170: users.role은 auth.users.raw_app_meta_data.role의 사본(화면 표시용)이다. 누가 바꾸든 근거와 다른 값은 UPDATE면 거부하고 INSERT면 근거 값으로 맞춘다.
CREATE OR REPLACE FUNCTION public.prevent_users_role_self_change()
RETURNS TRIGGER AS $$
DECLARE
    v_role TEXT := CASE WHEN EXISTS (
        SELECT 1 FROM auth.users au WHERE au.id = NEW.id AND au.raw_app_meta_data ->> 'role' = 'admin'
    ) THEN 'admin' ELSE 'user' END;
BEGIN
    -- INSERT only aligns the value: BEFORE INSERT also fires for upserts that hit an existing admin row.
    IF TG_OP = 'INSERT' THEN
        NEW.role := v_role;
    ELSIF NEW.role IS DISTINCT FROM v_role THEN
        RAISE EXCEPTION '사용자 역할은 변경할 수 없습니다.'
            USING ERRCODE = 'insufficient_privilege',
                  HINT = '관리자 지정은 auth.users.raw_app_meta_data의 role로만 합니다(sql/README.md A절).';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.prevent_users_role_self_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_prevent_users_role_self_change ON public.users;
CREATE TRIGGER trg_prevent_users_role_self_change
BEFORE INSERT OR UPDATE OF role ON public.users
FOR EACH ROW EXECUTE FUNCTION public.prevent_users_role_self_change();

-- R146: 사용 통계 수집 거부(opt-out) 값은 set_usage_analytics_opt_out RPC로만 바꾼다(끌 때 기존 기록 즉시 삭제, D9-A).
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

-- 신규 가입 시 public.users 레코드 자동 생성 (가입 메타데이터 nickname 최대 20자, 없으면 NULL. 이메일은 쓰지 않는다)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, role, nickname)
  VALUES (new.id, 'user', NULLIF(left(btrim(coalesce(new.raw_user_meta_data ->> 'nickname', '')), 20), ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- R170: 관리자 지정·해제(app_metadata.role 변경)를 users.role 사본에 반영한다.
CREATE OR REPLACE FUNCTION public.sync_users_role_from_auth()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.users
    SET role = CASE WHEN NEW.raw_app_meta_data ->> 'role' = 'admin' THEN 'admin' ELSE 'user' END
    WHERE id = NEW.id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.sync_users_role_from_auth() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_sync_users_role_from_auth ON auth.users;
CREATE TRIGGER trg_sync_users_role_from_auth
AFTER UPDATE OF raw_app_meta_data ON auth.users
FOR EACH ROW
WHEN ((OLD.raw_app_meta_data ->> 'role') IS DISTINCT FROM (NEW.raw_app_meta_data ->> 'role'))
EXECUTE FUNCTION public.sync_users_role_from_auth();

-- 스키마 적용 전에 이미 가입된 auth.users 백필
INSERT INTO public.users (id, role, nickname)
SELECT id, 'user', NULLIF(left(btrim(coalesce(raw_user_meta_data ->> 'nickname', '')), 20), '') FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 2. 월별 소비 예산
CREATE TABLE public.monthly_budgets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    year INT NOT NULL,
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    budget_amount BIGINT NOT NULL DEFAULT 0 CHECK (budget_amount >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, year, month)
);

-- R173: 이 앱의 공개 game-assets 버킷에 있는 정식 아이콘 주소인지 판정한다(경로는 업로드 RLS 정책과 같음).
CREATE OR REPLACE FUNCTION public.is_game_asset_url(p_url TEXT)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
    SELECT p_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/game-assets/(games|characters/[0-9a-f-]{36})/[0-9a-f]{64}\.webp$'
$$;

-- 3. 공용 게임 마스터 카탈로그
CREATE TABLE public.games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    default_icon_url TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'APPROVED' CHECK (status = 'APPROVED'),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    max_breakthrough SMALLINT NOT NULL DEFAULT 6 CHECK (max_breakthrough BETWEEN 0 AND 12),
    daily_reset_time TIME,
    character_source_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_games_default_icon_url CHECK (
        public.is_game_asset_url(default_icon_url)
        OR default_icon_url ~ '^/assets/games/[A-Za-z0-9_.-]+$'
        OR (length(default_icon_url) <= 150000 AND default_icon_url LIKE 'data:image/webp;base64,%')
    ),
    CONSTRAINT chk_games_daily_reset_time_minute CHECK (daily_reset_time IS NULL OR date_trunc('minute', daily_reset_time) = daily_reset_time),
    CONSTRAINT chk_games_character_source_url CHECK (
        character_source_url IS NULL
        OR (
            char_length(character_source_url) <= 2048
            AND character_source_url ~ '^https://[^/\s?#][^\s]*$'
        )
    )
);

CREATE OR REPLACE FUNCTION public.is_valid_classification_schema(p_schema JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path = public
AS $$
DECLARE
    v_rarity JSONB;
    v_axis JSONB;
    v_option JSONB;
    v_seen_keys TEXT[] := ARRAY[]::TEXT[];
    v_seen_options TEXT[];
    v_value TEXT;
BEGIN
    IF jsonb_typeof(p_schema) <> 'object'
       OR jsonb_typeof(p_schema -> 'rarities') <> 'array'
       OR jsonb_typeof(p_schema -> 'axes') <> 'array'
       OR jsonb_array_length(p_schema -> 'rarities') > 10
       OR jsonb_array_length(p_schema -> 'axes') > 3
       OR (p_schema ? 'character_label' AND (jsonb_typeof(p_schema -> 'character_label') <> 'string' OR length(btrim(p_schema ->> 'character_label')) NOT BETWEEN 1 AND 20)) THEN
        RETURN false;
    END IF;

    v_seen_options := ARRAY[]::TEXT[];
    FOR v_rarity IN SELECT value FROM jsonb_array_elements(p_schema -> 'rarities') AS item(value) LOOP
        IF jsonb_typeof(v_rarity) <> 'string' THEN RETURN false; END IF;
        v_value := v_rarity #>> '{}';
        IF length(btrim(v_value)) = 0 OR length(v_value) > 20 OR v_value = ANY(v_seen_options) THEN RETURN false; END IF;
        v_seen_options := array_append(v_seen_options, v_value);
    END LOOP;

    FOR v_axis IN SELECT value FROM jsonb_array_elements(p_schema -> 'axes') AS item(value) LOOP
        IF jsonb_typeof(v_axis) <> 'object'
           OR jsonb_typeof(v_axis -> 'key') <> 'string'
           OR jsonb_typeof(v_axis -> 'label') <> 'string'
           OR jsonb_typeof(v_axis -> 'options') <> 'array' THEN
            RETURN false;
        END IF;
        v_value := v_axis ->> 'key';
        IF v_value !~ '^[a-z0-9_]{1,24}$' OR v_value = ANY(v_seen_keys) THEN RETURN false; END IF;
        v_seen_keys := array_append(v_seen_keys, v_value);
        v_value := v_axis ->> 'label';
        IF length(btrim(v_value)) < 1 OR length(v_value) > 30 THEN RETURN false; END IF;
        IF jsonb_array_length(v_axis -> 'options') < 1 OR jsonb_array_length(v_axis -> 'options') > 20 THEN
            RETURN false;
        END IF;
        v_seen_options := ARRAY[]::TEXT[];
        FOR v_option IN SELECT value FROM jsonb_array_elements(v_axis -> 'options') AS item(value) LOOP
            IF jsonb_typeof(v_option) <> 'string' THEN RETURN false; END IF;
            v_value := v_option #>> '{}';
            IF length(btrim(v_value)) = 0 OR v_value = ANY(v_seen_options) THEN RETURN false; END IF;
            v_seen_options := array_append(v_seen_options, v_value);
        END LOOP;
    END LOOP;
    RETURN true;
EXCEPTION WHEN others THEN
    RETURN false;
END;
$$;

ALTER TABLE public.games
    ADD COLUMN IF NOT EXISTS max_preset_slots SMALLINT NOT NULL DEFAULT 4,
    ADD COLUMN IF NOT EXISTS classification_schema JSONB NOT NULL DEFAULT '{"rarities": [], "axes": []}'::jsonb;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.games'::regclass AND conname = 'games_max_preset_slots_check') THEN
        ALTER TABLE public.games ADD CONSTRAINT games_max_preset_slots_check CHECK (max_preset_slots BETWEEN 1 AND 12);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.games'::regclass AND conname = 'games_classification_schema_check') THEN
        ALTER TABLE public.games ADD CONSTRAINT games_classification_schema_check CHECK (public.is_valid_classification_schema(classification_schema));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.game_characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    default_icon_url TEXT,
    is_pickup_only BOOLEAN NOT NULL DEFAULT false,
    rarity VARCHAR(30),
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_game_characters_game_name UNIQUE (game_id, name),
    CONSTRAINT chk_game_characters_icon_valid CHECK (default_icon_url IS NULL OR (length(default_icon_url) <= 150000 AND (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url))))
);
CREATE INDEX IF NOT EXISTS idx_game_characters_game_id ON public.game_characters(game_id);

CREATE TABLE IF NOT EXISTS public.game_classification_icons (
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    axis_key TEXT NOT NULL,
    option_value TEXT NOT NULL,
    icon_data_url TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (game_id, axis_key, option_value),
    CONSTRAINT chk_game_classification_icons_axis_key CHECK (axis_key ~ '^[a-z0-9_]{1,24}$'),
    CONSTRAINT chk_game_classification_icons_option CHECK (length(btrim(option_value)) BETWEEN 1 AND 100),
    CONSTRAINT chk_game_classification_icons_icon CHECK (length(icon_data_url) <= 20000 AND icon_data_url LIKE 'data:image/webp;base64,%')
);

CREATE OR REPLACE FUNCTION public.validate_game_classification_icon()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_schema JSONB;
BEGIN
    SELECT classification_schema INTO v_schema FROM public.games WHERE id = NEW.game_id FOR SHARE;
    IF NOT FOUND OR NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_schema -> 'axes') AS axis(value)
        WHERE axis.value ->> 'key' = NEW.axis_key AND (axis.value -> 'options') ? NEW.option_value
    ) THEN
        RAISE EXCEPTION 'classification option not found' USING ERRCODE = '23514';
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_game_classification_icon() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cleanup_game_classification_icons()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    DELETE FROM public.game_classification_icons icon
    WHERE icon.game_id = NEW.id
      AND NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(NEW.classification_schema -> 'axes') AS axis(value)
          WHERE axis.value ->> 'key' = icon.axis_key AND (axis.value -> 'options') ? icon.option_value
      );
    RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.cleanup_game_classification_icons() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_game_classification_icon ON public.game_classification_icons;
CREATE TRIGGER trg_validate_game_classification_icon BEFORE INSERT OR UPDATE ON public.game_classification_icons
FOR EACH ROW EXECUTE FUNCTION public.validate_game_classification_icon();
DROP TRIGGER IF EXISTS trg_cleanup_game_classification_icons ON public.games;
CREATE TRIGGER trg_cleanup_game_classification_icons
AFTER UPDATE OF classification_schema ON public.games
FOR EACH ROW WHEN (OLD.classification_schema IS DISTINCT FROM NEW.classification_schema)
EXECUTE FUNCTION public.cleanup_game_classification_icons();

CREATE TABLE IF NOT EXISTS public.character_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    target_character_id UUID REFERENCES public.game_characters(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    default_icon_url TEXT CHECK (default_icon_url IS NULL OR (length(default_icon_url) <= 150000 AND (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url)))),
    rarity VARCHAR(30),
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
    memo VARCHAR(500),
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    admin_memo TEXT,
    approved_character_id UUID REFERENCES public.game_characters(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_character_requests_status ON public.character_requests(request_status);
CREATE INDEX IF NOT EXISTS idx_character_requests_user_id ON public.character_requests(user_id);

CREATE TABLE IF NOT EXISTS public.user_characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    character_id UUID NOT NULL REFERENCES public.game_characters(id) ON DELETE CASCADE,
    is_owned BOOLEAN NOT NULL DEFAULT true,
    is_favorite BOOLEAN NOT NULL DEFAULT false,
    favorite_sort_order INTEGER,
    breakthrough_level SMALLINT NOT NULL DEFAULT 0 CHECK (breakthrough_level BETWEEN 0 AND 12),
    custom_icon_path TEXT,
    CONSTRAINT user_characters_custom_icon_path_check CHECK (custom_icon_path IS NULL OR custom_icon_path IN (
        user_id::text || '/characters/' || character_id::text || '.webp',
        user_id::text || '/characters/' || character_id::text || '.gif'
    )),
    memo VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_characters_user_character UNIQUE (user_id, character_id)
);
CREATE INDEX IF NOT EXISTS idx_user_characters_user_game ON public.user_characters(user_id, game_id);
CREATE INDEX IF NOT EXISTS idx_user_characters_favorite_order
    ON public.user_characters(user_id, game_id, favorite_sort_order)
    WHERE is_favorite;

CREATE TABLE IF NOT EXISTS public.user_character_presets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    title VARCHAR(80) NOT NULL CHECK (btrim(title) <> ''),
    character_ids UUID[] NOT NULL CONSTRAINT chk_user_character_presets_character_ids CHECK (cardinality(character_ids) BETWEEN 0 AND 12 AND array_position(character_ids, NULL) IS NULL),
    memo VARCHAR(300),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_character_presets_user_game ON public.user_character_presets(user_id, game_id);

CREATE OR REPLACE FUNCTION public.validate_user_character_game()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_game_id UUID; v_max_breakthrough SMALLINT; v_is_pickup_only BOOLEAN;
BEGIN
    SELECT game_id, is_pickup_only INTO v_game_id, v_is_pickup_only FROM public.game_characters WHERE id = NEW.character_id;
    IF NOT FOUND OR v_game_id IS DISTINCT FROM NEW.game_id OR v_is_pickup_only THEN
        RAISE EXCEPTION '정식 캐릭터만 보유 목록에 등록할 수 있습니다.';
    END IF;
    SELECT max_breakthrough INTO v_max_breakthrough FROM public.games WHERE id = NEW.game_id;
    IF TG_OP = 'INSERT' OR NEW.game_id IS DISTINCT FROM OLD.game_id
       OR NEW.breakthrough_level > OLD.breakthrough_level THEN
        IF NEW.breakthrough_level > v_max_breakthrough THEN
            RAISE EXCEPTION '캐릭터 돌파 단계가 게임의 최대 돌파 단계를 초과합니다.';
        END IF;
    END IF;
    IF NOT NEW.is_owned THEN
        NEW.is_favorite := false;
        NEW.favorite_sort_order := NULL;
    ELSIF NOT NEW.is_favorite THEN
        NEW.favorite_sort_order := NULL;
    ELSIF NEW.favorite_sort_order IS NULL THEN
        SELECT COALESCE(MAX(favorite_sort_order), 0) + 1
        INTO NEW.favorite_sort_order
        FROM public.user_characters
        WHERE user_id = NEW.user_id
          AND game_id = NEW.game_id
          AND is_favorite
          AND id IS DISTINCT FROM NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_user_character_game ON public.user_characters;
CREATE TRIGGER trg_validate_user_character_game BEFORE INSERT OR UPDATE ON public.user_characters
FOR EACH ROW EXECUTE FUNCTION public.validate_user_character_game();

CREATE OR REPLACE FUNCTION public.reorder_favorite_characters(
    p_game_id UUID,
    p_character_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expected UUID[];
    v_requested UUID[];
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인한 사용자만 즐겨찾기 순서를 변경할 수 있습니다.';
    END IF;
    IF p_game_id IS NULL OR p_character_ids IS NULL THEN
        RAISE EXCEPTION '게임과 즐겨찾기 캐릭터 목록이 필요합니다.';
    END IF;
    SELECT COALESCE(array_agg(uc.character_id ORDER BY uc.character_id), '{}'::UUID[])
    INTO v_expected
    FROM public.user_characters uc
    WHERE uc.user_id = v_user_id AND uc.game_id = p_game_id
      AND uc.is_owned AND uc.is_favorite;
    SELECT COALESCE(array_agg(item.character_id ORDER BY item.character_id), '{}'::UUID[])
    INTO v_requested
    FROM unnest(p_character_ids) AS item(character_id);
    IF v_requested IS DISTINCT FROM v_expected THEN
        RAISE EXCEPTION '즐겨찾기 캐릭터 목록이 현재 상태와 일치하지 않습니다.';
    END IF;
    UPDATE public.user_characters uc
    SET favorite_sort_order = ordered.sort_order, updated_at = NOW()
    FROM unnest(p_character_ids) WITH ORDINALITY AS ordered(character_id, sort_order)
    WHERE uc.user_id = v_user_id AND uc.game_id = p_game_id
      AND uc.character_id = ordered.character_id
      AND uc.is_owned AND uc.is_favorite;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_favorite_characters(UUID, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_favorite_characters(UUID, UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_user_character_preset()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_max_slots SMALLINT; v_character_count INTEGER;
BEGIN
    SELECT max_preset_slots INTO v_max_slots FROM public.games WHERE id = NEW.game_id;
    IF NOT FOUND THEN RETURN NEW; END IF; -- game deletion cascade is in progress; FK decides the outcome.
    IF TG_OP = 'INSERT' OR NEW.game_id IS DISTINCT FROM OLD.game_id
       OR cardinality(NEW.character_ids) > cardinality(OLD.character_ids) THEN
        IF cardinality(NEW.character_ids) > v_max_slots THEN
            RAISE EXCEPTION '프리셋 슬롯 수가 게임의 최대 슬롯 수를 초과합니다.';
        END IF;
    END IF;
    IF cardinality(NEW.character_ids) <> cardinality(ARRAY(SELECT DISTINCT item.character_id FROM unnest(NEW.character_ids) AS item(character_id))) THEN
        RAISE EXCEPTION '프리셋에 중복 캐릭터를 추가할 수 없습니다.';
    END IF;
    SELECT count(*) INTO v_character_count FROM public.game_characters
    WHERE game_id = NEW.game_id AND id = ANY(NEW.character_ids) AND NOT is_pickup_only;
    IF v_character_count <> cardinality(NEW.character_ids) THEN
        RAISE EXCEPTION '프리셋에는 같은 게임의 정식 캐릭터만 배치할 수 있습니다.';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_user_character_preset ON public.user_character_presets;
CREATE TRIGGER trg_validate_user_character_preset BEFORE INSERT OR UPDATE ON public.user_character_presets
FOR EACH ROW EXECUTE FUNCTION public.validate_user_character_preset();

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
CREATE OR REPLACE FUNCTION public.update_character_preset_slots(p_changes JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_ids UUID[];
    v_id UUID;
    v_game_id UUID;
    v_first_game_id UUID;
    v_expected UUID[];
    v_next UUID[];
    v_current UUID[];
    v_expected_all UUID[] := '{}'::UUID[];
    v_next_all UUID[] := '{}'::UUID[];
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인한 사용자만 프리셋을 변경할 수 있습니다.';
    END IF;
    IF jsonb_typeof(p_changes) IS DISTINCT FROM 'array' OR jsonb_array_length(p_changes) NOT BETWEEN 1 AND 2 THEN
        RAISE EXCEPTION '프리셋 변경은 1~2개 행이어야 합니다.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_changes) AS item(value)
        WHERE jsonb_typeof(item.value) IS DISTINCT FROM 'object'
           OR jsonb_typeof(item.value -> 'expected') IS DISTINCT FROM 'array'
           OR jsonb_typeof(item.value -> 'next') IS DISTINCT FROM 'array'
    ) THEN
        RAISE EXCEPTION '프리셋 변경 형식이 올바르지 않습니다.' USING ERRCODE = '22023';
    END IF;

    SELECT array_agg(item.id ORDER BY item.id)
    INTO v_ids
    FROM jsonb_to_recordset(p_changes) AS item(id UUID, expected JSONB, next JSONB);
    IF v_ids IS NULL OR array_position(v_ids, NULL) IS NOT NULL
       OR cardinality(v_ids) <> cardinality(ARRAY(SELECT DISTINCT id FROM unnest(v_ids) AS ids(id))) THEN
        RAISE EXCEPTION '프리셋 ID가 중복되었거나 올바르지 않습니다.' USING ERRCODE = '22023';
    END IF;

    -- Lock every target row in id order (PERFORM reads all rows, so both rows are locked; fixed order avoids deadlocks).
    PERFORM 1 FROM public.user_character_presets
    WHERE id = ANY(v_ids) AND user_id = v_user_id
    ORDER BY id
    FOR UPDATE;

    FOR v_id, v_expected, v_next IN
        SELECT item.id,
               ARRAY(SELECT e.value::UUID FROM jsonb_array_elements_text(item.expected) WITH ORDINALITY AS e(value, ord) ORDER BY e.ord),
               ARRAY(SELECT n.value::UUID FROM jsonb_array_elements_text(item.next) WITH ORDINALITY AS n(value, ord) ORDER BY n.ord)
        FROM jsonb_to_recordset(p_changes) AS item(id UUID, expected JSONB, next JSONB)
        ORDER BY item.id
    LOOP
        SELECT character_ids, game_id INTO v_current, v_game_id
        FROM public.user_character_presets
        WHERE id = v_id AND user_id = v_user_id;
        IF NOT FOUND OR v_current IS DISTINCT FROM v_expected THEN
            RAISE EXCEPTION 'preset changed' USING ERRCODE = '40001';
        END IF;
        IF v_first_game_id IS NULL THEN
            v_first_game_id := v_game_id;
        ELSIF v_first_game_id <> v_game_id THEN
            RAISE EXCEPTION '프리셋 간 이동은 같은 게임에서만 가능합니다.' USING ERRCODE = '22023';
        END IF;
        v_expected_all := v_expected_all || v_expected;
        v_next_all := v_next_all || v_next;
    END LOOP;

    -- A two-preset change must be a move: the same characters, only redistributed.
    IF cardinality(v_ids) = 2
       AND ARRAY(SELECT c FROM unnest(v_expected_all) AS a(c) ORDER BY c)
           IS DISTINCT FROM ARRAY(SELECT c FROM unnest(v_next_all) AS b(c) ORDER BY c) THEN
        RAISE EXCEPTION 'invalid move' USING ERRCODE = '22023';
    END IF;

    FOR v_id, v_next IN
        SELECT item.id,
               ARRAY(SELECT n.value::UUID FROM jsonb_array_elements_text(item.next) WITH ORDINALITY AS n(value, ord) ORDER BY n.ord)
        FROM jsonb_to_recordset(p_changes) AS item(id UUID, expected JSONB, next JSONB)
        ORDER BY item.id
    LOOP
        UPDATE public.user_character_presets
        SET character_ids = v_next, updated_at = NOW()
        WHERE id = v_id AND user_id = v_user_id;
    END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.update_character_preset_slots(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_character_preset_slots(JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.reorder_character_presets(p_game_id UUID, p_preset_ids UUID[])
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expected UUID[];
    v_requested UUID[];
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인한 사용자만 프리셋 순서를 변경할 수 있습니다.';
    END IF;
    IF p_game_id IS NULL OR p_preset_ids IS NULL THEN
        RAISE EXCEPTION '게임과 프리셋 목록이 필요합니다.' USING ERRCODE = '22023';
    END IF;
    SELECT COALESCE(array_agg(id ORDER BY id), '{}'::UUID[]) INTO v_expected
    FROM public.user_character_presets WHERE user_id = v_user_id AND game_id = p_game_id;
    SELECT COALESCE(array_agg(id ORDER BY id), '{}'::UUID[]) INTO v_requested
    FROM unnest(p_preset_ids) AS item(id);
    IF v_requested IS DISTINCT FROM v_expected THEN
        RAISE EXCEPTION 'preset list changed' USING ERRCODE = '40001';
    END IF;
    UPDATE public.user_character_presets preset
    SET sort_order = ordered.sort_order, updated_at = NOW()
    FROM unnest(p_preset_ids) WITH ORDINALITY AS ordered(id, sort_order)
    WHERE preset.id = ordered.id AND preset.user_id = v_user_id AND preset.game_id = p_game_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_character_presets(UUID, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_character_presets(UUID, UUID[]) TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_game_character_pickup_only_transition()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NEW.is_pickup_only AND NOT OLD.is_pickup_only
       AND (EXISTS (SELECT 1 FROM public.user_characters WHERE character_id = OLD.id)
            OR EXISTS (SELECT 1 FROM public.user_character_presets WHERE OLD.id = ANY(character_ids))) THEN
        RAISE EXCEPTION '사용자 보유 또는 프리셋에서 참조 중인 정식 캐릭터는 픽업 전용으로 변경할 수 없습니다.';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_game_character_pickup_only_transition ON public.game_characters;
CREATE TRIGGER trg_guard_game_character_pickup_only_transition BEFORE UPDATE OF is_pickup_only ON public.game_characters
FOR EACH ROW EXECUTE FUNCTION public.guard_game_character_pickup_only_transition();

CREATE OR REPLACE FUNCTION public.validate_character_request_target()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_game_id UUID; v_is_pickup_only BOOLEAN;
BEGIN
    IF NEW.target_character_id IS NULL THEN RETURN NEW; END IF;
    SELECT game_id, is_pickup_only INTO v_game_id, v_is_pickup_only FROM public.game_characters WHERE id = NEW.target_character_id;
    IF NOT FOUND OR v_game_id IS DISTINCT FROM NEW.game_id OR v_is_pickup_only THEN
        RAISE EXCEPTION '정식 캐릭터만 수정 요청 대상으로 선택할 수 있습니다.';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_character_request_target ON public.character_requests;
CREATE TRIGGER trg_validate_character_request_target BEFORE INSERT OR UPDATE OF game_id, target_character_id ON public.character_requests
FOR EACH ROW EXECUTE FUNCTION public.validate_character_request_target();

DROP TRIGGER IF EXISTS trg_cleanup_deleted_game_character_presets ON public.game_characters;
CREATE TRIGGER trg_cleanup_deleted_game_character_presets AFTER DELETE ON public.game_characters
FOR EACH ROW EXECUTE FUNCTION public.cleanup_deleted_game_character_presets();

CREATE OR REPLACE FUNCTION public.approve_character_request(p_request_id UUID, p_default_icon_url TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_request public.character_requests%ROWTYPE;
    v_game_schema JSONB;
    v_icon_url TEXT;
    v_character_id UUID;
    v_is_admin BOOLEAN;
    v_attr RECORD;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT * INTO v_request FROM public.character_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '승인 대기 중인 캐릭터 요청이 아닙니다.';
    END IF;
    SELECT classification_schema INTO v_game_schema FROM public.games WHERE id = v_request.game_id;
    IF NOT FOUND THEN RAISE EXCEPTION '게임을 찾을 수 없습니다.'; END IF;

    IF v_request.rarity IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(v_game_schema -> 'rarities') AS rarity(value)
        WHERE rarity.value = v_request.rarity
    ) THEN
        RAISE EXCEPTION '게임 분류 스키마에 없는 성급입니다.';
    END IF;
    FOR v_attr IN SELECT key, value FROM jsonb_each_text(v_request.attributes) LOOP
        IF NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(v_game_schema -> 'axes') AS axis(value)
            CROSS JOIN LATERAL jsonb_array_elements_text(axis.value -> 'options') AS option(value)
            WHERE axis.value ->> 'key' = v_attr.key AND option.value = v_attr.value
        ) THEN
            RAISE EXCEPTION '게임 분류 스키마에 없는 분류 값입니다: %', v_attr.key;
        END IF;
    END LOOP;

    IF v_request.target_character_id IS NULL THEN
        v_icon_url := coalesce(nullif(btrim(p_default_icon_url), ''), nullif(btrim(v_request.default_icon_url), ''));
        INSERT INTO public.game_characters(game_id, name, default_icon_url, rarity, attributes, created_by)
        VALUES (v_request.game_id, v_request.name, v_icon_url, v_request.rarity, v_request.attributes, auth.uid())
        RETURNING id INTO v_character_id;
    ELSE
        UPDATE public.game_characters
        SET name = v_request.name,
            default_icon_url = coalesce(nullif(btrim(p_default_icon_url), ''), nullif(btrim(v_request.default_icon_url), ''), default_icon_url),
            rarity = v_request.rarity,
            attributes = v_request.attributes,
            updated_at = NOW()
        WHERE id = v_request.target_character_id AND game_id = v_request.game_id
        RETURNING id INTO v_character_id;
        IF NOT FOUND THEN RAISE EXCEPTION '요청 대상 캐릭터가 같은 게임에 없습니다.'; END IF;
    END IF;
    UPDATE public.character_requests SET request_status = 'APPROVED', approved_character_id = v_character_id
    WHERE id = p_request_id;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_request.user_id,
        'REQUEST_APPROVED',
        '캐릭터 요청이 승인되었습니다',
        '요청하신 캐릭터가 반영되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        v_request.id
    );
    RETURN v_character_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_character_request(p_request_id UUID, p_admin_memo TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_is_admin BOOLEAN;
    v_user_id UUID;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    UPDATE public.character_requests SET request_status = 'REJECTED', admin_memo = p_admin_memo
    WHERE id = p_request_id AND request_status = 'PENDING'
    RETURNING user_id INTO v_user_id;
    IF NOT FOUND THEN RAISE EXCEPTION '반려할 캐릭터 요청이 아닙니다.'; END IF;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_user_id,
        'REQUEST_REJECTED',
        '캐릭터 요청이 반려되었습니다',
        '요청하신 캐릭터가 반려되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        p_request_id
    );
END;
$$;
REVOKE ALL ON FUNCTION public.approve_character_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_character_request(UUID, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.reject_character_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_character_request(UUID, TEXT) TO authenticated;

-- 게임 추가 요청 (승인된 게임만 games 카탈로그에 생성)
CREATE TABLE public.game_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    memo TEXT,
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    admin_memo TEXT,
    approved_game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. 유저별 구독 게임 및 커스텀 아이콘
CREATE TABLE public.user_games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    custom_icon_path TEXT,
    memo TEXT,
    monthly_budget BIGINT, -- R114: 게임별 월 예산(NULL이면 없음), 경고·알림만
    sort_order INTEGER, -- R129: 사용자별 구독 게임 정렬 순서(NULL은 뒤에 배치)
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, game_id),
    CONSTRAINT chk_user_games_custom_icon_path CHECK (custom_icon_path IS NULL OR custom_icon_path IN (
        user_id::text || '/' || game_id::text || '.webp',
        user_id::text || '/' || game_id::text || '.gif'
    )),
    CONSTRAINT chk_user_games_monthly_budget CHECK (monthly_budget IS NULL OR monthly_budget > 0),
    CONSTRAINT chk_user_games_sort_order CHECK (sort_order IS NULL OR sort_order >= 1)
);

CREATE INDEX IF NOT EXISTS idx_user_games_user_sort_order
    ON public.user_games (user_id, sort_order NULLS LAST);

CREATE OR REPLACE FUNCTION public.reorder_user_games(p_game_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expected UUID[];
    v_requested UUID[];
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인한 사용자만 구독 게임 순서를 변경할 수 있습니다.'
            USING ERRCODE = '42501';
    END IF;

    IF p_game_ids IS NULL THEN
        RAISE EXCEPTION '구독 게임 목록이 필요합니다.' USING ERRCODE = '22023';
    END IF;

    IF array_position(p_game_ids, NULL) IS NOT NULL THEN
        RAISE EXCEPTION '구독 게임 목록에 빈 항목을 포함할 수 없습니다.' USING ERRCODE = '22023';
    END IF;

    IF cardinality(p_game_ids) <> (
        SELECT COUNT(DISTINCT item.game_id)
        FROM unnest(p_game_ids) AS item(game_id)
    ) THEN
        RAISE EXCEPTION '중복된 게임 ID는 허용되지 않습니다.' USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.user_games ug
    WHERE ug.user_id = v_user_id
    ORDER BY ug.id
    FOR UPDATE;

    SELECT COALESCE(array_agg(ug.game_id ORDER BY ug.game_id), '{}'::UUID[])
    INTO v_expected
    FROM public.user_games ug
    WHERE ug.user_id = v_user_id;

    SELECT COALESCE(array_agg(item.game_id ORDER BY item.game_id), '{}'::UUID[])
    INTO v_requested
    FROM unnest(p_game_ids) AS item(game_id);

    IF v_requested IS DISTINCT FROM v_expected THEN
        RAISE EXCEPTION '구독 게임 목록이 현재 상태와 일치하지 않습니다.' USING ERRCODE = '40001';
    END IF;

    UPDATE public.user_games ug
    SET sort_order = ordered.sort_order::INTEGER,
        updated_at = NOW()
    FROM unnest(p_game_ids) WITH ORDINALITY AS ordered(game_id, sort_order)
    WHERE ug.user_id = v_user_id
      AND ug.game_id = ordered.game_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_user_games(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_user_games(UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_schedule_pickup_characters()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ids UUID[];
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.pickup_character_ids IS NOT DISTINCT FROM OLD.pickup_character_ids AND NEW.game_id IS NOT DISTINCT FROM OLD.game_id THEN
        RETURN NEW;
    END IF;
    v_ids := NEW.pickup_character_ids;
    IF array_position(v_ids, NULL) IS NOT NULL
       OR cardinality(v_ids) <> cardinality(ARRAY(SELECT DISTINCT item.id FROM unnest(v_ids) AS item(id)))
       OR EXISTS (SELECT 1 FROM unnest(v_ids) AS item(id) LEFT JOIN public.game_characters c ON c.id=item.id AND c.game_id=NEW.game_id WHERE c.id IS NULL) THEN
        RAISE EXCEPTION '픽업 캐릭터는 같은 게임의 카탈로그에 있어야 합니다.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_valid_pickup_new_characters(p_characters JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v_item JSONB; v_name TEXT; v_icon TEXT; v_names TEXT[] := ARRAY[]::TEXT[];
BEGIN
    IF jsonb_typeof(p_characters) <> 'array' OR jsonb_array_length(p_characters) > 8 THEN RETURN false; END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_characters) AS item(value) LOOP
        IF jsonb_typeof(v_item) <> 'object' OR jsonb_typeof(v_item -> 'name') <> 'string' OR NOT (v_item ? 'icon_url') THEN RETURN false; END IF;
        v_name := btrim(v_item ->> 'name');
        IF length(v_name) < 1 OR length(v_name) > 100 OR v_name = ANY(v_names) THEN RETURN false; END IF;
        v_names := array_append(v_names, v_name);
        IF v_item ? 'icon_url' AND jsonb_typeof(v_item -> 'icon_url') <> 'null' THEN
            IF jsonb_typeof(v_item -> 'icon_url') <> 'string' THEN RETURN false; END IF;
            v_icon := v_item ->> 'icon_url';
            IF length(v_icon) > 150000 OR NOT (v_icon LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(v_icon)) THEN RETURN false; END IF;
        END IF;
    END LOOP;
    RETURN true;
EXCEPTION WHEN others THEN RETURN false;
END;
$$;

-- 5. 게임 공용 일정 (버전 및 픽업 기간 한정)
CREATE TABLE public.game_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    schedule_type VARCHAR(30) NOT NULL CHECK (schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER')),
    is_rerun BOOLEAN NOT NULL DEFAULT false,
    pickup_character_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
    is_official BOOLEAN NOT NULL DEFAULT true,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    start_at TIMESTAMPTZ,
    end_at TIMESTAMPTZ,
    start_at_estimated BOOLEAN NOT NULL DEFAULT false,
    end_at_estimated BOOLEAN NOT NULL DEFAULT false,
    memo TEXT,
    -- R155: admin flag for recurring CONTENTS shown in 상시·주기 콘텐츠 regardless of period.
    is_recurring_content BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_schedule_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_game_schedules_start_at_date CHECK (start_at IS NULL OR (start_at AT TIME ZONE 'Asia/Seoul')::date = start_date),
    CONSTRAINT chk_game_schedules_end_at_date CHECK (end_at IS NULL OR (end_at AT TIME ZONE 'Asia/Seoul')::date = end_date),
    CONSTRAINT chk_game_schedules_at_order CHECK (start_at IS NULL OR end_at IS NULL OR end_at > start_at),
    CONSTRAINT chk_game_schedules_at_minute CHECK (
        (start_at IS NULL OR date_trunc('minute', start_at, 'UTC') = start_at)
        AND (end_at IS NULL OR date_trunc('minute', end_at, 'UTC') = end_at)
    ),
    CONSTRAINT chk_game_schedules_estimated_needs_at CHECK (
        (NOT start_at_estimated OR start_at IS NOT NULL)
        AND (NOT end_at_estimated OR end_at IS NOT NULL)
    ),
    CONSTRAINT chk_game_schedules_rerun_pickup CHECK (is_rerun = false OR schedule_type = 'PICKUP'),
    CONSTRAINT chk_game_schedules_recurring_content_type CHECK (is_recurring_content = false OR schedule_type = 'CONTENTS'),
    CONSTRAINT chk_game_schedules_pickup_characters_only_pickup CHECK (cardinality(pickup_character_ids) = 0 OR (schedule_type = 'PICKUP' AND cardinality(pickup_character_ids) <= 8))
);

-- 5-1. 유저별 관심 일정 즐겨찾기 (R35)
CREATE TABLE public.user_favorite_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    schedule_id UUID NOT NULL REFERENCES public.game_schedules(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_favorite_schedules_user_schedule UNIQUE (user_id, schedule_id)
);
CREATE INDEX idx_user_favorite_schedules_user_id ON public.user_favorite_schedules(user_id);
CREATE INDEX idx_user_favorite_schedules_schedule_id ON public.user_favorite_schedules(schedule_id);

-- 6. 일반 유저 일정 추가/수정 건의 요청 테이블
CREATE TABLE public.schedule_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    target_schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL, -- 수정 요청 시 대상 일정
    title VARCHAR(150) NOT NULL,
    schedule_type VARCHAR(30) NOT NULL CHECK (schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER')),
    is_rerun BOOLEAN NOT NULL DEFAULT false,
    pickup_character_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
    pickup_new_characters JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_official BOOLEAN NOT NULL DEFAULT true,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    start_at TIMESTAMPTZ,
    end_at TIMESTAMPTZ,
    start_at_estimated BOOLEAN NOT NULL DEFAULT false,
    end_at_estimated BOOLEAN NOT NULL DEFAULT false,
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    memo TEXT,
    admin_memo TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_req_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_schedule_requests_start_at_date CHECK (start_at IS NULL OR (start_at AT TIME ZONE 'Asia/Seoul')::date = start_date),
    CONSTRAINT chk_schedule_requests_end_at_date CHECK (end_at IS NULL OR (end_at AT TIME ZONE 'Asia/Seoul')::date = end_date),
    CONSTRAINT chk_schedule_requests_at_order CHECK (start_at IS NULL OR end_at IS NULL OR end_at > start_at),
    CONSTRAINT chk_schedule_requests_at_minute CHECK (
        (start_at IS NULL OR date_trunc('minute', start_at, 'UTC') = start_at)
        AND (end_at IS NULL OR date_trunc('minute', end_at, 'UTC') = end_at)
    ),
    CONSTRAINT chk_schedule_requests_estimated_needs_at CHECK (
        (NOT start_at_estimated OR start_at IS NOT NULL)
        AND (NOT end_at_estimated OR end_at IS NOT NULL)
    ),
    CONSTRAINT chk_schedule_requests_rerun_pickup CHECK (is_rerun = false OR schedule_type = 'PICKUP'),
    CONSTRAINT chk_schedule_requests_pickup_characters_only_pickup CHECK (cardinality(pickup_character_ids) <= 8 AND (cardinality(pickup_character_ids) = 0 OR schedule_type = 'PICKUP')),
    CONSTRAINT chk_schedule_requests_pickup_new_characters_valid CHECK (public.is_valid_pickup_new_characters(pickup_new_characters) AND (schedule_type = 'PICKUP' OR jsonb_array_length(pickup_new_characters) = 0) AND cardinality(pickup_character_ids) + jsonb_array_length(pickup_new_characters) <= 8)
);

DROP TRIGGER IF EXISTS trg_validate_game_schedule_pickup_characters ON public.game_schedules;
CREATE TRIGGER trg_validate_game_schedule_pickup_characters BEFORE INSERT OR UPDATE ON public.game_schedules
FOR EACH ROW EXECUTE FUNCTION public.validate_schedule_pickup_characters();
DROP TRIGGER IF EXISTS trg_validate_schedule_request_pickup_characters ON public.schedule_requests;
CREATE TRIGGER trg_validate_schedule_request_pickup_characters BEFORE INSERT OR UPDATE ON public.schedule_requests
FOR EACH ROW EXECUTE FUNCTION public.validate_schedule_pickup_characters();

-- 7. 유저 개인 캘린더 메모 (타일 도트 힌트용)
CREATE TABLE public.personal_memos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    memo_date DATE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_personal_memos_user_date UNIQUE (user_id, memo_date)
);

-- 8. 정기 구독 결제 템플릿
CREATE TABLE public.subscription_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT '정기 구독',
    cycle_type VARCHAR(20) NOT NULL DEFAULT 'MONTHLY_DAY' CHECK (cycle_type IN ('MONTHLY_DAY', 'INTERVAL_30', 'VERSION_PASS')),
    billing_day SMALLINT DEFAULT 1 CHECK (billing_day BETWEEN 1 AND 31),
    interval_days INTEGER DEFAULT 30 CHECK (interval_days > 0),
    default_price BIGINT NOT NULL DEFAULT 0 CHECK (default_price >= 0),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'WALLET' CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    auto_confirm BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_subscription_template_version_pass CHECK (
        cycle_type <> 'VERSION_PASS' OR (category = '게임' AND game_id IS NOT NULL)
    ),
    -- R107-C (D7): auto confirm only for store payment methods.
    CONSTRAINT chk_subscription_template_auto_confirm_store CHECK (NOT auto_confirm OR payment_method IN ('GOOGLE_PLAY', 'GALAXY_STORE'))
);

-- 9. 스토어 포인트 및 페이 지갑
CREATE TABLE public.store_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform VARCHAR(30) NOT NULL CHECK (platform IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY')),
    current_balance BIGINT NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
    earn_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.10 CHECK (earn_rate BETWEEN 0 AND 100),
    user_tier VARCHAR(30),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, platform),
    CONSTRAINT chk_wallet_platform_settings CHECK (
        (platform = 'GOOGLE_PLAY' AND user_tier IS NOT NULL
            AND user_tier IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND')
            AND earn_rate = CASE user_tier
                WHEN 'BRONZE' THEN 0.10 WHEN 'SILVER' THEN 0.11 WHEN 'GOLD' THEN 0.13
                WHEN 'PLATINUM' THEN 0.16 WHEN 'DIAMOND' THEN 0.20 END)
        OR (platform = 'GALAXY_STORE' AND (
            (user_tier IS NULL AND earn_rate BETWEEN 0 AND 100)
            OR (user_tier IN ('GENERAL', 'STAR', 'PRESTIGE', 'ROYAL_BLUE')
                AND earn_rate = CASE user_tier
                    WHEN 'GENERAL' THEN 0.10 WHEN 'STAR' THEN 0.10
                    WHEN 'PRESTIGE' THEN 1.10 WHEN 'ROYAL_BLUE' THEN 2.10 END)
        ))
        OR (platform = 'NAVER_PAY' AND user_tier IS NULL AND earn_rate = 0)
    )
);

-- 10. 가계부 지출 내역
CREATE TABLE public.expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL,
    pickup_schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL,
    template_id UUID REFERENCES public.subscription_templates(id) ON DELETE SET NULL,
    billing_cycle VARCHAR(7), -- YYYY-MM 형식 정기 구독 식별자
    cancellation_kind VARCHAR(30) CHECK (cancellation_kind IN ('PLANNED_CANCEL', 'TEMPLATE_DEACTIVATION', 'PAYMENT_REFUND')),
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('게임', '정기 구독', '식비', '교통', '생활', '기타')),
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('CONFIRMED', 'PLANNED', 'CANCELLED')),
    target_date DATE NOT NULL,
    start_date DATE,
    end_date DATE,
    original_price BIGINT NOT NULL DEFAULT 0 CHECK (original_price >= 0),
    discount_amount BIGINT NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    point_discount_amount BIGINT NOT NULL DEFAULT 0 CHECK (point_discount_amount >= 0),
    used_points BIGINT NOT NULL DEFAULT 0 CHECK (used_points >= 0),
    earned_points BIGINT NOT NULL DEFAULT 0 CHECK (earned_points >= 0),
    final_amount BIGINT NOT NULL DEFAULT 0 CHECK (final_amount >= 0),
    point_platform VARCHAR(30) CHECK (point_platform IN ('GOOGLE_PLAY', 'GALAXY_STORE')),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'WALLET' CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY')),
    deduct_from_asset BOOLEAN NOT NULL DEFAULT true,
    memo TEXT,
    auto_confirmed_at TIMESTAMPTZ, -- R107-C: set when pg_cron auto confirmed the row (D11)
    auto_confirm_blocked BOOLEAN NOT NULL DEFAULT false, -- R107-C: rolled back or restored rows are never auto confirmed (D11)
    import_batch_id UUID, -- R115: set by import_confirmed_expenses; delete_import_batch undoes one batch (I5)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_expense_period CHECK (
        (start_date IS NULL AND end_date IS NULL) OR 
        (start_date IS NOT NULL AND end_date IS NOT NULL AND end_date >= start_date)
    ),
    CONSTRAINT chk_expense_math CHECK (
        final_amount = original_price - discount_amount - point_discount_amount AND
        point_discount_amount <= (original_price - discount_amount)
    ),
    CONSTRAINT chk_expense_cancellation_kind CHECK (
        (status = 'CANCELLED' AND cancellation_kind IS NOT NULL)
        OR (status <> 'CANCELLED' AND cancellation_kind IS NULL)
    )
);
ALTER TABLE public.expenses ADD CONSTRAINT chk_expense_earned_points_platform
    CHECK (earned_points = 0 OR point_platform IS NOT NULL);
-- R107C-REV-002: auto confirm timestamps only exist on CONFIRMED rows (and CANCELLED after a refund).
ALTER TABLE public.expenses ADD CONSTRAINT chk_expense_auto_confirmed_status
    CHECK (auto_confirmed_at IS NULL OR status <> 'PLANNED');

-- 구독 템플릿 비활성화 시 미결제 예정 회차를 제거한다.
CREATE OR REPLACE FUNCTION public.delete_planned_expenses_on_template_deactivation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.is_active = true AND NEW.is_active = false THEN
        DELETE FROM public.expenses
        WHERE template_id = NEW.id AND status = 'PLANNED';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_delete_planned_expenses_on_template_deactivation
AFTER UPDATE OF is_active ON public.subscription_templates
FOR EACH ROW EXECUTE FUNCTION public.delete_planned_expenses_on_template_deactivation();

-- 멱등성 보장 인덱스: 동일 구독 템플릿의 같은 월 중복 생성 원천 차단
CREATE UNIQUE INDEX idx_expenses_template_billing_cycle 
    ON public.expenses(template_id, billing_cycle) 
    WHERE template_id IS NOT NULL AND billing_cycle IS NOT NULL;

-- 버전 패스 멱등성 인덱스: 동일 템플릿-버전 중복 회차 생성 방지
CREATE UNIQUE INDEX idx_expenses_template_schedule_id 
    ON public.expenses(template_id, schedule_id) 
    WHERE template_id IS NOT NULL AND schedule_id IS NOT NULL;

-- 누적 충전형(INTERVAL_30) 멱등성 인덱스 (R107-A): 템플릿당 PLANNED 1건. MONTHLY_DAY는 billing_cycle, VERSION_PASS는 schedule_id가 항상 있어 제외됨
CREATE UNIQUE INDEX idx_expenses_interval_single_planned
    ON public.expenses(template_id)
    WHERE status = 'PLANNED' AND template_id IS NOT NULL AND billing_cycle IS NULL AND schedule_id IS NULL;

-- 픽업별 지출 조회 인덱스
CREATE INDEX idx_expenses_pickup_schedule_id 
    ON public.expenses(pickup_schedule_id) 
    WHERE pickup_schedule_id IS NOT NULL;

ALTER TABLE public.expenses ADD CONSTRAINT chk_expenses_billing_cycle
    CHECK (billing_cycle IS NULL OR billing_cycle ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
ALTER TABLE public.expenses ADD CONSTRAINT chk_expenses_point_platform
    CHECK ((used_points = 0 AND point_discount_amount = 0)
        OR (used_points > 0 AND point_discount_amount > 0 AND point_platform IS NOT NULL));
ALTER TABLE public.subscription_templates ADD CONSTRAINT chk_subscription_payment_method
    CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE'));
ALTER TABLE public.personal_memos ADD CONSTRAINT chk_personal_memo_content
    CHECK (length(btrim(content)) > 0);

-- 10-1. 사용자별 자주 쓰는 과금 프리셋 (R102, 사용자당 최대 20개 상한)
CREATE TABLE public.user_expense_presets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 150),
    category VARCHAR(50) NOT NULL DEFAULT '게임' CHECK (category IN ('게임', '식비', '교통', '생활', '기타')),
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    original_price BIGINT NOT NULL CHECK (original_price >= 0),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'WALLET' CHECK (payment_method IN ('WALLET', 'NAVER_PAY')),
    point_platform VARCHAR(30) CHECK (point_platform IS NULL OR point_platform IN ('GOOGLE_PLAY', 'GALAXY_STORE')),
    deduct_from_asset BOOLEAN NOT NULL DEFAULT true,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_user_expense_presets_user_sort
    ON public.user_expense_presets(user_id, sort_order ASC, created_at ASC);

CREATE OR REPLACE FUNCTION public.enforce_user_expense_presets_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('user_expense_presets:' || NEW.user_id::text));

    SELECT count(*) INTO v_count
    FROM public.user_expense_presets
    WHERE user_id = NEW.user_id;

    IF v_count >= 20 THEN
        RAISE EXCEPTION '과금 프리셋은 최대 20개까지 저장할 수 있습니다.' USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enforce_user_expense_presets_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_user_expense_presets_limit ON public.user_expense_presets;
CREATE TRIGGER trg_enforce_user_expense_presets_limit
    BEFORE INSERT ON public.user_expense_presets
    FOR EACH ROW EXECUTE FUNCTION public.enforce_user_expense_presets_limit();

-- 11. 스토어 포인트 및 페이 거래 원장 (Ledger)
CREATE TABLE public.store_point_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform VARCHAR(30) NOT NULL CHECK (platform IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY')),
    expense_id UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('USE', 'EARN', 'MANUAL_ADJUST', 'MANUAL_ADD', 'REFUND', 'RECHARGE')),
    amount BIGINT NOT NULL,
    balance_after BIGINT NOT NULL CHECK (balance_after >= 0),
    memo TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스 보강
CREATE INDEX idx_expenses_user_target_date ON public.expenses(user_id, target_date);
CREATE INDEX idx_expenses_schedule_id ON public.expenses(schedule_id);
CREATE INDEX idx_expenses_user_import_batch ON public.expenses(user_id, import_batch_id) WHERE import_batch_id IS NOT NULL;
CREATE INDEX idx_game_schedules_dates ON public.game_schedules(start_date, end_date);
CREATE INDEX idx_personal_memos_user_date ON public.personal_memos(user_id, memo_date);
CREATE INDEX idx_store_point_transactions_user_platform ON public.store_point_transactions(user_id, platform);
CREATE INDEX idx_schedule_requests_status ON public.schedule_requests(request_status);
CREATE INDEX idx_game_requests_status ON public.game_requests(request_status);

-- ==============================================================================
-- 결제/환불, 지갑, 요청 승인 RPC 및 일정 동기화 트리거
-- ==============================================================================

-- R107-C (D6): payment body shared by process_expense_payment (auth.uid()) and auto_confirm_due_expenses (pg_cron).
--    Internal only: PUBLIC/anon/authenticated cannot execute it.
CREATE OR REPLACE FUNCTION public._process_expense_payment_core(
    p_user_id UUID,
    p_expense_id UUID,
    p_original_price BIGINT,
    p_discount_amount BIGINT,
    p_point_discount_amount BIGINT,
    p_used_points BIGINT,
    p_point_platform VARCHAR(30),
    p_payment_method VARCHAR(30),
    p_deduct_asset BOOLEAN,
    p_payment_date DATE,
    p_custom_earned_points BIGINT DEFAULT NULL,
    p_memo TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := p_user_id;
    v_expense public.expenses%ROWTYPE;
    v_wallet_balance BIGINT;
    v_earn_rate NUMERIC(5, 2);
    v_earned_points BIGINT := 0;
    v_new_balance BIGINT;
    v_final_amount BIGINT;
    v_np_balance BIGINT;
    v_np_shortage BIGINT;
    v_np_recharge BIGINT;
    v_effective_method VARCHAR;
    v_store_platform VARCHAR;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    SELECT * INTO v_expense
    FROM public.expenses
    WHERE id = p_expense_id AND user_id = v_user_id
    FOR UPDATE;
    IF NOT FOUND OR v_expense.status <> 'PLANNED' THEN
        RAISE EXCEPTION '결제할 수 있는 본인 소유의 예정 지출이 아닙니다.';
    END IF;

    IF p_original_price IS NULL OR p_discount_amount IS NULL OR p_point_discount_amount IS NULL
       OR p_used_points IS NULL OR p_deduct_asset IS NULL OR p_payment_date IS NULL
       OR p_original_price < 0 OR p_discount_amount < 0 OR p_point_discount_amount < 0 OR p_used_points < 0
       OR p_discount_amount + p_point_discount_amount > p_original_price THEN
        RAISE EXCEPTION '결제 금액 입력이 올바르지 않습니다.';
    END IF;

    IF p_payment_method IS NULL OR p_payment_method NOT IN ('WALLET', 'NAVER_PAY', 'GOOGLE_PLAY', 'GALAXY_STORE') THEN
        RAISE EXCEPTION '지원하지 않는 결제 수단입니다.';
    END IF;

    -- 하위 호환: 구버전 GOOGLE_PLAY, GALAXY_STORE가 넘어오면 실결제 수단은 WALLET으로, 플랫폼은 해당 스토어로 매핑
    IF p_payment_method IN ('GOOGLE_PLAY', 'GALAXY_STORE') THEN
        v_effective_method := 'WALLET';
        v_store_platform := p_payment_method;
    ELSE
        v_effective_method := p_payment_method;
        v_store_platform := p_point_platform;
    END IF;

    IF p_payment_date > (NOW() AT TIME ZONE 'Asia/Seoul')::date THEN
        RAISE EXCEPTION '미래 날짜로 결제할 수 없습니다.';
    END IF;

    IF p_used_points = 0 AND p_point_discount_amount <> 0 THEN
        RAISE EXCEPTION '포인트 사용 정보가 서로 일치하지 않습니다.';
    END IF;
    IF p_used_points > 0 AND (p_point_discount_amount = 0 OR v_store_platform IS NULL OR v_store_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE')) THEN
        RAISE EXCEPTION '포인트 플랫폼과 할인 금액을 확인해 주세요.';
    END IF;
    IF v_store_platform IS NOT NULL AND v_store_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE') THEN
        RAISE EXCEPTION '지원하지 않는 포인트 플랫폼입니다.';
    END IF;

    -- 최종 실결제액 산출 (최대 100% 할인 가능, 0원 미만 불가)
    v_final_amount := p_original_price - p_discount_amount - p_point_discount_amount;
    IF v_final_amount < 0 THEN
        v_final_amount := 0;
    END IF;

    -- 1. 네이버페이 결제 처리 (실결제액이 존재할 때 부족 시 10,000원 단위 올림 자동 충전 및 결제 차감)
    IF v_effective_method = 'NAVER_PAY' THEN
        INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
        VALUES (v_user_id, 'NAVER_PAY', NULL, 0)
        ON CONFLICT (user_id, platform) DO NOTHING;

        IF v_final_amount > 0 THEN
            SELECT current_balance INTO v_np_balance
            FROM public.store_wallets
            WHERE user_id = v_user_id AND platform = 'NAVER_PAY'
            FOR UPDATE;

            v_np_balance := coalesce(v_np_balance, 0);

            IF v_np_balance < v_final_amount THEN
                v_np_shortage := v_final_amount - v_np_balance;
                v_np_recharge := CEIL(v_np_shortage::numeric / 10000.0) * 10000;

                -- 총 자산에서 10,000원 단위 올림 충전액 차감 (R172: WALLET 결제와 같이 총 자산이 부족해도 음수로 차감)
                UPDATE public.user_finances
                SET total_asset = total_asset - v_np_recharge, updated_at = NOW()
                WHERE user_id = v_user_id;
                IF NOT FOUND THEN RAISE EXCEPTION '사용자 자산 설정이 없습니다.'; END IF;

                -- 네이버페이 지갑에 충전액 증액
                v_np_balance := v_np_balance + v_np_recharge;
                UPDATE public.store_wallets
                SET current_balance = v_np_balance, updated_at = NOW()
                WHERE user_id = v_user_id AND platform = 'NAVER_PAY';

                -- 충전 원장 트랜잭션 기록
                INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
                VALUES (v_user_id, 'NAVER_PAY', p_expense_id, 'RECHARGE', v_np_recharge, v_np_balance, '네이버페이 자동 충전');
            END IF;

            -- 네이버페이 지갑에서 결제액 차감
            v_np_balance := v_np_balance - v_final_amount;
            UPDATE public.store_wallets
            SET current_balance = v_np_balance, updated_at = NOW()
            WHERE user_id = v_user_id AND platform = 'NAVER_PAY';

            -- 결제 사용 원장 트랜잭션 기록
            INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
            VALUES (v_user_id, 'NAVER_PAY', p_expense_id, 'USE', -v_final_amount, v_np_balance, '네이버페이 결제');
        END IF;
    END IF;

    -- 1-1. 포인트 미사용 스토어 결제: 지갑 행이 아직 없으면 기본 등급으로 자동 생성하여 적립 누락/지갑 미생성 오류 방지
    IF v_store_platform IN ('GOOGLE_PLAY', 'GALAXY_STORE') AND p_used_points = 0 THEN
        INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
        VALUES (
            v_user_id,
            v_store_platform,
            CASE WHEN v_store_platform = 'GOOGLE_PLAY' THEN 'BRONZE' ELSE 'GENERAL' END,
            0.10
        )
        ON CONFLICT (user_id, platform) DO NOTHING;
    END IF;

    -- 2. 사용 포인트 차감 및 스토어 적립률 잠금 조회
    IF v_store_platform IS NOT NULL THEN
        SELECT current_balance, earn_rate INTO v_wallet_balance, v_earn_rate
        FROM public.store_wallets
        WHERE user_id = v_user_id AND platform = v_store_platform
        FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION '포인트 지갑 설정이 없습니다.'; END IF;
    END IF;

    IF p_used_points > 0 THEN
        IF v_wallet_balance IS NULL OR v_wallet_balance < p_used_points THEN
            RAISE EXCEPTION '포인트 잔액이 부족합니다.';
        END IF;

        v_new_balance := v_wallet_balance - p_used_points;
        UPDATE public.store_wallets 
        SET current_balance = v_new_balance, updated_at = NOW()
        WHERE user_id = v_user_id AND platform = v_store_platform;

        INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
        VALUES (v_user_id, v_store_platform, p_expense_id, 'USE', -p_used_points, v_new_balance, '결제 포인트 사용');
        
        v_wallet_balance := v_new_balance;
    END IF;

    -- 3. 포인트 적립: 결제 플랫폼이 스토어이고 실결제액이 있는 경우
    --    (커스텀 적립 포인트 p_custom_earned_points가 주어지면 해당 값 우선 적용)
    IF v_store_platform IN ('GOOGLE_PLAY', 'GALAXY_STORE') AND v_final_amount > 0 THEN
        IF p_custom_earned_points IS NOT NULL AND p_custom_earned_points >= 0 THEN
            -- R160: 오입력 방지. 한 결제의 적립 포인트는 실결제액을 넘을 수 없음
            IF p_custom_earned_points > v_final_amount THEN
                RAISE EXCEPTION '적립 포인트는 실결제액을 넘을 수 없습니다.';
            END IF;
            v_earned_points := p_custom_earned_points;
        ELSE
            v_earned_points := FLOOR(v_final_amount * coalesce(v_earn_rate, 0) / 100);
        END IF;
    END IF;

    IF v_earned_points > 0 THEN
        v_new_balance := coalesce(v_wallet_balance, 0) + v_earned_points;
        
        UPDATE public.store_wallets
        SET current_balance = v_new_balance, updated_at = NOW()
        WHERE user_id = v_user_id AND platform = v_store_platform;

        INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
        VALUES (v_user_id, v_store_platform, p_expense_id, 'EARN', v_earned_points, v_new_balance, '결제 적립 포인트');
    END IF;

    -- 4. 총 자산 차감 처리 ('내 지갑' 결제이고 자산 차감 선택 시 실결제액 차감)
    IF p_deduct_asset AND v_effective_method = 'WALLET' AND v_final_amount > 0 THEN
        UPDATE public.user_finances
        SET total_asset = total_asset - v_final_amount, updated_at = NOW()
        WHERE user_id = v_user_id;
        IF NOT FOUND THEN RAISE EXCEPTION '사용자 자산 설정이 없습니다.'; END IF;
    END IF;

    -- 5. expenses 상태 CONFIRMED 원자적 갱신
    UPDATE public.expenses
    SET status = 'CONFIRMED',
        original_price = p_original_price,
        discount_amount = p_discount_amount,
        point_discount_amount = p_point_discount_amount,
        used_points = p_used_points,
        payment_method = v_effective_method,
        deduct_from_asset = CASE WHEN v_effective_method = 'NAVER_PAY' THEN FALSE ELSE p_deduct_asset END,
        target_date = p_payment_date,
        point_platform = v_store_platform,
        earned_points = v_earned_points,
        final_amount = v_final_amount,
        memo = coalesce(p_memo, memo)
    WHERE id = p_expense_id AND user_id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._process_expense_payment_core(UUID, UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._process_expense_payment_core(UUID, UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE, BIGINT, TEXT) TO service_role;

-- 1. 결제 전담 RPC (IDOR 방어 및 expenses 상태 갱신 일원화). R107-C: 본문은 _process_expense_payment_core로 옮기고 auth.uid()만 넘긴다.
CREATE OR REPLACE FUNCTION public.process_expense_payment(
    p_expense_id UUID,
    p_original_price BIGINT,
    p_discount_amount BIGINT,
    p_point_discount_amount BIGINT,
    p_used_points BIGINT,
    p_point_platform VARCHAR(30),
    p_payment_method VARCHAR(30),
    p_deduct_asset BOOLEAN,
    p_payment_date DATE,
    p_custom_earned_points BIGINT DEFAULT NULL,
    p_memo TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    PERFORM public._process_expense_payment_core(
        auth.uid(), p_expense_id, p_original_price, p_discount_amount, p_point_discount_amount, p_used_points,
        p_point_platform, p_payment_method, p_deduct_asset, p_payment_date, p_custom_earned_points, p_memo
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. 결제 취소/환불 전담 RPC (포인트 회수 검증 및 자산 복원)
-- R107-C: user-scoped INTERVAL_30 rollback shared by refund_expense_payment (atomic, D12) and the legacy RPC below.
--    The rolled-back PLANNED row is marked auto_confirm_blocked so the next pg_cron run does not pay it again (D11).
CREATE OR REPLACE FUNCTION public._rollback_interval_subscription_core(p_user_id UUID, p_template_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_tpl public.subscription_templates%ROWTYPE;
BEGIN
    SELECT * INTO v_tpl
    FROM public.subscription_templates
    WHERE id = p_template_id AND user_id = p_user_id AND cycle_type = 'INTERVAL_30'
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;

    UPDATE public.expenses
    SET target_date = target_date - COALESCE(NULLIF(v_tpl.interval_days, 0), 30),
        auto_confirm_blocked = true
    WHERE user_id = p_user_id AND template_id = v_tpl.id AND status = 'PLANNED';

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._rollback_interval_subscription_core(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._rollback_interval_subscription_core(UUID, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.refund_expense_payment(
    p_expense_id UUID
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expense public.expenses%ROWTYPE;
    v_wallet_balance BIGINT;
    v_np_balance BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    SELECT * INTO v_expense FROM public.expenses 
    WHERE id = p_expense_id AND user_id = v_user_id FOR UPDATE;

    IF v_expense.id IS NULL OR v_expense.status <> 'CONFIRMED' THEN
        RAISE EXCEPTION '취소할 수 있는 확정 결제 내역이 아닙니다.';
    END IF;

    -- R107-C: lock the template before wallets/assets, the same order as auto_confirm_due_expenses (template -> expense -> wallet).
    IF v_expense.template_id IS NOT NULL THEN
        PERFORM 1 FROM public.subscription_templates
        WHERE id = v_expense.template_id AND user_id = v_user_id
        FOR UPDATE;
    END IF;

    -- 네이버페이 환불 처리 (네이버페이 지갑 잔액으로 실결제액 복원)
    IF v_expense.payment_method = 'NAVER_PAY' AND v_expense.final_amount > 0 THEN
        SELECT current_balance INTO v_np_balance
        FROM public.store_wallets
        WHERE user_id = v_user_id AND platform = 'NAVER_PAY'
        FOR UPDATE;

        v_np_balance := coalesce(v_np_balance, 0) + v_expense.final_amount;
        UPDATE public.store_wallets
        SET current_balance = v_np_balance, updated_at = NOW()
        WHERE user_id = v_user_id AND platform = 'NAVER_PAY';

        INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
        VALUES (v_user_id, 'NAVER_PAY', p_expense_id, 'REFUND', v_expense.final_amount, v_np_balance, '결제 취소 네이버페이 환불');
    END IF;

    -- 포인트 롤백 (적립 포인트 기사용 시 취소 거부)
    IF (v_expense.used_points > 0 OR v_expense.earned_points > 0) AND v_expense.point_platform IS NOT NULL THEN
        SELECT current_balance INTO v_wallet_balance 
        FROM public.store_wallets 
        WHERE user_id = v_user_id AND platform = v_expense.point_platform FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION '환불 대상 포인트 지갑이 없습니다.';
        END IF;

        v_wallet_balance := coalesce(v_wallet_balance, 0);
        IF v_wallet_balance + v_expense.used_points - v_expense.earned_points < 0 THEN
            RAISE EXCEPTION '적립 포인트를 이미 사용하여 환불을 진행할 수 없습니다.';
        END IF;

        IF v_expense.used_points > 0 THEN
            v_wallet_balance := v_wallet_balance + v_expense.used_points;
            UPDATE public.store_wallets SET current_balance = v_wallet_balance, updated_at = NOW()
            WHERE user_id = v_user_id AND platform = v_expense.point_platform;
            INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
            VALUES (v_user_id, v_expense.point_platform, p_expense_id, 'REFUND', v_expense.used_points, v_wallet_balance, '결제 취소 포인트 반환');
        END IF;

        IF v_expense.earned_points > 0 THEN
            v_wallet_balance := v_wallet_balance - v_expense.earned_points;
            UPDATE public.store_wallets SET current_balance = v_wallet_balance, updated_at = NOW()
            WHERE user_id = v_user_id AND platform = v_expense.point_platform;
            INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
            VALUES (v_user_id, v_expense.point_platform, p_expense_id, 'REFUND', -v_expense.earned_points, v_wallet_balance, '결제 취소 적립 포인트 회수');
        END IF;
    END IF;

    -- 총 자산 복원 처리 (네이버페이 결제는 네이버페이 잔액으로 복원되므로 총 자산 이중 복원 방지)
    IF v_expense.deduct_from_asset AND v_expense.payment_method <> 'NAVER_PAY' AND v_expense.final_amount > 0 THEN
        UPDATE public.user_finances
        SET total_asset = total_asset + v_expense.final_amount, updated_at = NOW()
        WHERE user_id = v_user_id;
        IF NOT FOUND THEN RAISE EXCEPTION '사용자 자산 설정이 없습니다.'; END IF;
    END IF;

    UPDATE public.expenses SET status = 'CANCELLED', cancellation_kind = 'PAYMENT_REFUND'
    WHERE id = p_expense_id AND user_id = v_user_id;

    -- R107-C (D12, R107A-REV-002): INTERVAL_30 rollback in the same transaction. Only an active template's latest CONFIRMED
    -- payment moves the PLANNED row back; an inactive template has no PLANNED row (deleted on deactivation) and is skipped.
    IF v_expense.template_id IS NOT NULL
       AND EXISTS (
           SELECT 1 FROM public.subscription_templates AS t
           WHERE t.id = v_expense.template_id AND t.user_id = v_user_id AND t.cycle_type = 'INTERVAL_30' AND t.is_active
       )
       AND NOT EXISTS (
           SELECT 1 FROM public.expenses AS o
           WHERE o.user_id = v_user_id AND o.template_id = v_expense.template_id AND o.status = 'CONFIRMED'
             AND o.id <> v_expense.id
             AND (o.target_date, coalesce(o.created_at, '-infinity'::timestamptz), o.id)
                 > (v_expense.target_date, coalesce(v_expense.created_at, '-infinity'::timestamptz), v_expense.id)
       ) THEN
        PERFORM public._rollback_interval_subscription_core(v_user_id, v_expense.template_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 결제 완료된 지출의 비회계 메타데이터와 게임·픽업 연결을 수정하는 함수
DROP FUNCTION IF EXISTS public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE);

CREATE OR REPLACE FUNCTION public.update_confirmed_expense_metadata(
    p_expense_id UUID,
    p_title VARCHAR(150),
    p_category VARCHAR(50),
    p_memo TEXT DEFAULT NULL,
    p_target_date DATE DEFAULT NULL,
    p_game_id UUID DEFAULT NULL,
    p_pickup_schedule_id UUID DEFAULT NULL,
    p_update_links BOOLEAN DEFAULT false
)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expense public.expenses%ROWTYPE;
    v_next_game_id UUID;
    v_next_schedule_id UUID;
    v_next_pickup_schedule_id UUID;
    v_next_target_date DATE;
    v_pickup_game_id UUID;
    v_links_changed BOOLEAN;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 지출을 수정할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_title IS NULL OR btrim(p_title) = '' THEN
        RAISE EXCEPTION '항목명을 입력해 주세요.';
    END IF;

    IF p_category NOT IN ('게임', '정기 구독', '식비', '교통', '생활', '기타') THEN
        RAISE EXCEPTION '올바르지 않은 카테고리입니다.';
    END IF;

    IF p_target_date IS NOT NULL AND p_target_date > (NOW() AT TIME ZONE 'Asia/Seoul')::date THEN
        RAISE EXCEPTION '미래 날짜로 결제일을 설정할 수 없습니다.';
    END IF;

    SELECT * INTO v_expense
    FROM public.expenses
    WHERE id = p_expense_id AND user_id = v_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION '지출 내역을 찾을 수 없습니다.';
    END IF;

    IF v_expense.status <> 'CONFIRMED' THEN
        RAISE EXCEPTION '결제 완료된 지출만 메타데이터를 수정할 수 있습니다.';
    END IF;

    v_next_target_date := coalesce(p_target_date, v_expense.target_date);
    v_next_game_id := v_expense.game_id;
    v_next_schedule_id := v_expense.schedule_id;
    v_next_pickup_schedule_id := v_expense.pickup_schedule_id;

    IF p_update_links THEN
        IF v_expense.template_id IS NOT NULL THEN
            IF p_game_id IS DISTINCT FROM v_expense.game_id THEN
                RAISE EXCEPTION '정기 구독으로 생성된 지출의 소속 게임은 변경할 수 없습니다.' USING ERRCODE = 'check_violation';
            END IF;
            v_next_game_id := v_expense.game_id;
            v_next_schedule_id := v_expense.schedule_id;
            IF p_category = '게임' THEN
                v_next_pickup_schedule_id := p_pickup_schedule_id;
            ELSE
                v_next_pickup_schedule_id := NULL;
            END IF;
        ELSIF p_category <> '게임' THEN
            IF p_game_id IS NOT NULL OR p_pickup_schedule_id IS NOT NULL THEN
                RAISE EXCEPTION '게임 카테고리 지출에만 게임·픽업 일정을 연결할 수 있습니다.' USING ERRCODE = 'check_violation';
            END IF;
            v_next_game_id := NULL;
            v_next_schedule_id := NULL;
            v_next_pickup_schedule_id := NULL;
        ELSE
            v_next_game_id := p_game_id;
            v_next_pickup_schedule_id := p_pickup_schedule_id;

            IF v_next_game_id IS NULL THEN
                IF v_next_pickup_schedule_id IS NOT NULL THEN
                    RAISE EXCEPTION '픽업 일정을 연결하려면 게임을 먼저 선택해야 합니다.' USING ERRCODE = 'check_violation';
                END IF;
                v_next_schedule_id := NULL;
            ELSE
                IF NOT EXISTS (SELECT 1 FROM public.games WHERE id = v_next_game_id) THEN
                    RAISE EXCEPTION '게임을 찾을 수 없습니다.' USING ERRCODE = 'check_violation';
                END IF;

                IF v_next_pickup_schedule_id IS NOT NULL THEN
                    SELECT game_id INTO v_pickup_game_id
                    FROM public.game_schedules
                    WHERE id = v_next_pickup_schedule_id AND schedule_type = 'PICKUP';
                    IF NOT FOUND OR v_pickup_game_id IS DISTINCT FROM v_next_game_id THEN
                        RAISE EXCEPTION '같은 게임의 픽업 일정만 연결할 수 있습니다.' USING ERRCODE = 'check_violation';
                    END IF;
                END IF;

                IF v_expense.game_id IS DISTINCT FROM v_next_game_id
                   OR v_expense.target_date IS DISTINCT FROM v_next_target_date
                   OR v_expense.schedule_id IS NULL THEN
                    SELECT id INTO v_next_schedule_id
                    FROM public.game_schedules
                    WHERE game_id = v_next_game_id
                      AND schedule_type = 'VERSION'
                      AND start_date <= v_next_target_date
                      AND v_next_target_date <= end_date
                    ORDER BY start_date DESC, id ASC
                    LIMIT 1;
                END IF;
            END IF;
        END IF;
    ELSIF v_expense.template_id IS NULL AND p_category <> '게임' THEN
        -- E2/E4: keep the legacy RPC behavior except clear stale game links on ordinary expenses.
        v_next_game_id := NULL;
        v_next_schedule_id := NULL;
        v_next_pickup_schedule_id := NULL;
    END IF;

    v_links_changed := ROW(v_next_game_id, v_next_schedule_id, v_next_pickup_schedule_id)
        IS DISTINCT FROM ROW(v_expense.game_id, v_expense.schedule_id, v_expense.pickup_schedule_id);

    IF v_links_changed THEN
        UPDATE public.expenses
        SET title = btrim(p_title),
            category = p_category,
            memo = p_memo,
            target_date = v_next_target_date,
            game_id = v_next_game_id,
            schedule_id = v_next_schedule_id,
            pickup_schedule_id = v_next_pickup_schedule_id
        WHERE id = p_expense_id AND user_id = v_user_id;
    ELSE
        -- Do not mention link columns in UPDATE unless their values change: UPDATE OF triggers
        -- fire based on the SET list and can reject historical template rows after template edits.
        UPDATE public.expenses
        SET title = btrim(p_title),
            category = p_category,
            memo = p_memo,
            target_date = v_next_target_date
        WHERE id = p_expense_id AND user_id = v_user_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 예정 취소와 복구는 전용 경로로 수행한다. 구독 비활성화 취소는 복구 가능하지만 환불은 불가하다.
CREATE OR REPLACE FUNCTION public.cancel_planned_expense(p_expense_id UUID)
RETURNS VOID AS $$
DECLARE v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    UPDATE public.expenses
    SET status = 'CANCELLED', cancellation_kind = 'PLANNED_CANCEL'
    WHERE id = p_expense_id AND user_id = v_user_id AND status = 'PLANNED';
    IF NOT FOUND THEN RAISE EXCEPTION '취소할 수 있는 예정 지출이 아닙니다.'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.restore_cancelled_expense(p_expense_id UUID)
RETURNS VOID AS $$
DECLARE v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    UPDATE public.expenses AS e
    SET status = 'PLANNED', cancellation_kind = NULL, auto_confirm_blocked = true
    WHERE e.id = p_expense_id AND e.user_id = v_user_id AND e.status = 'CANCELLED'
      AND (
          e.cancellation_kind = 'PLANNED_CANCEL'
      );
    IF NOT FOUND THEN RAISE EXCEPTION '복구 가능한 예정 취소 항목이 아닙니다.'; END IF;
EXCEPTION WHEN unique_violation THEN
    -- R107-C: an INTERVAL_30 template keeps one PLANNED row (idx_expenses_interval_single_planned).
    RAISE EXCEPTION '같은 구독의 예정 지출이 이미 있어 복구할 수 없습니다.' USING ERRCODE = 'unique_violation';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 일정 및 구독 템플릿 참조는 본인 소유와 게임 관계가 일치해야 한다.
CREATE OR REPLACE FUNCTION public.validate_expense_references()
RETURNS TRIGGER AS $$
DECLARE v_schedule_game UUID; v_pickup_game UUID; v_template_user UUID; v_template_game UUID;
BEGIN
    IF NEW.schedule_id IS NOT NULL THEN
        SELECT game_id INTO v_schedule_game FROM public.game_schedules WHERE id = NEW.schedule_id;
        IF NOT FOUND OR NEW.game_id IS DISTINCT FROM v_schedule_game THEN
            RAISE EXCEPTION '지출 게임과 일정 게임이 일치해야 합니다.';
        END IF;
    END IF;
    IF NEW.pickup_schedule_id IS NOT NULL THEN
        SELECT game_id INTO v_pickup_game FROM public.game_schedules WHERE id = NEW.pickup_schedule_id;
        IF NOT FOUND OR NEW.game_id IS DISTINCT FROM v_pickup_game THEN
            RAISE EXCEPTION '지출 게임과 픽업 일정 게임이 일치해야 합니다.';
        END IF;
    END IF;
    IF NEW.template_id IS NOT NULL THEN
        SELECT user_id, game_id INTO v_template_user, v_template_game
        FROM public.subscription_templates WHERE id = NEW.template_id;
        IF NOT FOUND OR v_template_user IS DISTINCT FROM NEW.user_id THEN
            RAISE EXCEPTION '본인 소유의 구독 템플릿만 연결할 수 있습니다.';
        END IF;
        IF v_template_game IS NOT NULL AND NEW.game_id IS DISTINCT FROM v_template_game THEN
            RAISE EXCEPTION '지출 게임과 구독 템플릿 게임이 일치해야 합니다.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_validate_expense_references
BEFORE INSERT OR UPDATE OF user_id, game_id, schedule_id, pickup_schedule_id, template_id ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.validate_expense_references();

-- Account deletion requests remain readable to their owner while personal data
-- access is blocked. The service role owns request/worker state transitions.
CREATE TABLE public.account_deletion_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE,
    status_token_hash CHAR(64) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'STORAGE_CLEANUP', 'DATA_CLEANUP', 'EMAIL_PENDING', 'AUTH_DELETE_PENDING', 'MANUAL_REVIEW', 'COMPLETED')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    retry_after TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_until TIMESTAMPTZ,
    last_error_code VARCHAR(50),
    storage_completed_at TIMESTAMPTZ,
    data_completed_at TIMESTAMPTZ,
    email_attempted_at TIMESTAMPTZ,
    email_sent_at TIMESTAMPTZ,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE INDEX idx_account_deletion_requests_due
    ON public.account_deletion_requests(retry_after)
    WHERE status <> 'COMPLETED';

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_deletion_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT (status, requested_at, updated_at)
    ON public.account_deletion_requests TO authenticated;
GRANT ALL ON public.account_deletion_requests TO service_role;

CREATE POLICY "Users read own account deletion status"
    ON public.account_deletion_requests FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.account_deletion_is_pending(p_user_id UUID)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.account_deletion_requests
        WHERE user_id = p_user_id AND status <> 'COMPLETED'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.account_deletion_is_pending(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.account_deletion_is_pending(UUID) TO authenticated;

ALTER TABLE public.user_client_platforms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_client_platforms FROM PUBLIC, anon, authenticated;

ALTER TABLE public.guest_client_visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_client_visits FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.guest_visit_daily_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_visit_daily_rate_limits FROM PUBLIC, anon, authenticated, service_role;

-- R146: 사용 통계 테이블은 모든 API 역할의 직접 접근을 막고 RPC로만 읽고 쓴다(탈퇴 대기 차단 정책·트리거는 공통 루프에서 생성).
ALTER TABLE public.usage_event_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usage_event_keys FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.user_usage_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_usage_daily FROM PUBLIC, anon, authenticated, service_role;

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

CREATE POLICY "Block account deletion users from storage"
    ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
    USING (NOT public.account_deletion_is_pending(auth.uid()))
    WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()));

DO $$
DECLARE
    v_table TEXT;
BEGIN
    FOREACH v_table IN ARRAY ARRAY[
        'user_finances', 'monthly_budgets', 'game_requests', 'user_games',
        'schedule_requests', 'character_requests', 'user_characters', 'user_character_presets',
        'personal_memos', 'subscription_templates', 'store_wallets', 'expenses', 'store_point_transactions',
        'incomes', 'feedback_requests', 'notifications', 'notification_settings', 'push_subscriptions', 'user_expense_presets', 'user_client_platforms',
        'user_usage_daily'
    ] LOOP
        EXECUTE format(
            'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.account_deletion_is_pending(auth.uid())) WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()))',
            'Block account deletion users from ' || v_table,
            v_table
        );
    END LOOP;
END;
$$;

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

-- [계정 탈퇴 상태 조회 RPC] 불투명 토큰 해시 기반 상태 조회
CREATE OR REPLACE FUNCTION public.get_account_deletion_status(p_status_token TEXT)
RETURNS JSONB AS $$
DECLARE
    v_token_hash CHAR(64);
    v_status VARCHAR(30);
    v_updated_at TIMESTAMPTZ;
BEGIN
    IF p_status_token IS NULL OR TRIM(p_status_token) = '' THEN
        RETURN NULL;
    END IF;

    v_token_hash := encode(sha256(convert_to(p_status_token, 'UTF8')), 'hex');

    SELECT status, updated_at INTO v_status, v_updated_at
    FROM public.account_deletion_requests
    WHERE status_token_hash = v_token_hash;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'status', v_status,
        'updatedAt', v_updated_at
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.get_account_deletion_status(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_account_deletion_status(TEXT) TO authenticated, anon;

CREATE OR REPLACE FUNCTION public.block_pending_account_data_mutations()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_user_id := OLD.user_id;
    ELSE
        v_user_id := NEW.user_id;
    END IF;

    IF auth.uid() = v_user_id AND public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$
DECLARE
    v_table TEXT;
BEGIN
    FOREACH v_table IN ARRAY ARRAY[
        'user_finances', 'monthly_budgets', 'game_requests', 'user_games',
        'schedule_requests', 'character_requests', 'user_characters', 'user_character_presets',
        'personal_memos', 'subscription_templates', 'store_wallets', 'expenses', 'store_point_transactions',
        'incomes', 'feedback_requests', 'notifications', 'notification_settings', 'push_subscriptions', 'user_expense_presets', 'user_client_platforms',
        'user_usage_daily'
    ] LOOP
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.block_pending_account_data_mutations()',
            'block_pending_account_deletion_' || v_table,
            v_table
        );
    END LOOP;
END;
$$;

ALTER TABLE public.game_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_classification_icons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_character_presets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_characters, public.character_requests, public.user_characters, public.user_character_presets TO authenticated;
REVOKE ALL ON public.game_classification_icons FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.game_classification_icons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.game_classification_icons TO authenticated;

REVOKE ALL ON public.game_characters FROM anon;
GRANT SELECT (id, game_id, name, default_icon_url, rarity, attributes, is_pickup_only) ON public.game_characters TO anon;
REVOKE ALL ON public.user_characters, public.user_character_presets, public.character_requests, public.schedule_requests FROM anon;
DROP POLICY IF EXISTS "Allow anon read game characters" ON public.game_characters;
CREATE POLICY "Allow anon read game characters" ON public.game_characters FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "Users read game characters" ON public.game_characters;
CREATE POLICY "Users read game characters" ON public.game_characters FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admin manage game characters" ON public.game_characters;
CREATE POLICY "Admin manage game characters" ON public.game_characters FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "Read icons of approved games" ON public.game_classification_icons;
CREATE POLICY "Read icons of approved games" ON public.game_classification_icons FOR SELECT TO anon, authenticated
    USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_id AND g.status = 'APPROVED'));
DROP POLICY IF EXISTS "Admin manage classification icons" ON public.game_classification_icons;
CREATE POLICY "Admin manage classification icons" ON public.game_classification_icons FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "Users insert own character requests" ON public.character_requests;
CREATE POLICY "Users insert own character requests" ON public.character_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL AND approved_character_id IS NULL);
DROP POLICY IF EXISTS "Users read own character requests" ON public.character_requests;
CREATE POLICY "Users read own character requests" ON public.character_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Admin manage character requests" ON public.character_requests;
CREATE POLICY "Admin manage character requests" ON public.character_requests FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "Manage own user characters" ON public.user_characters;
CREATE POLICY "Manage own user characters" ON public.user_characters FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Manage own character presets" ON public.user_character_presets;
CREATE POLICY "Manage own character presets" ON public.user_character_presets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DO $$
DECLARE v_table TEXT; v_policy TEXT;
BEGIN
    FOREACH v_table IN ARRAY ARRAY['character_requests', 'user_characters', 'user_character_presets'] LOOP
        v_policy := 'Block account deletion users from ' || v_table;
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_policy, v_table);
        EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.account_deletion_is_pending(auth.uid())) WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()))', v_policy, v_table);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'block_pending_account_deletion_' || v_table, v_table);
        EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.block_pending_account_data_mutations()', 'block_pending_account_deletion_' || v_table, v_table);
    END LOOP;
END $$;

-- R35 관심 일정: 본인 소유 행만 조회/등록/삭제, anon 차단, 계정 삭제 대기 사용자 차단
ALTER TABLE public.user_favorite_schedules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_favorite_schedules FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.user_favorite_schedules TO authenticated;
DROP POLICY IF EXISTS "Manage own favorite schedules" ON public.user_favorite_schedules;
CREATE POLICY "Manage own favorite schedules" ON public.user_favorite_schedules FOR ALL TO authenticated
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Block account deletion users from user_favorite_schedules" ON public.user_favorite_schedules;
CREATE POLICY "Block account deletion users from user_favorite_schedules" ON public.user_favorite_schedules
    AS RESTRICTIVE FOR ALL TO authenticated
    USING (NOT public.account_deletion_is_pending(auth.uid()))
    WITH CHECK (NOT public.account_deletion_is_pending(auth.uid()));
DROP TRIGGER IF EXISTS block_pending_account_deletion_user_favorite_schedules ON public.user_favorite_schedules;
CREATE TRIGGER block_pending_account_deletion_user_favorite_schedules
    BEFORE INSERT OR UPDATE OR DELETE ON public.user_favorite_schedules
    FOR EACH ROW EXECUTE FUNCTION public.block_pending_account_data_mutations();

-- R93 수익 내역: 본인 행만 조회, 직접 쓰기 권한 없음(RPC 전용), anon 차단.
-- 계정 삭제 대기 사용자 차단 정책·트리거는 위 공통 루프 목록('incomes')에서 생성됨.
ALTER TABLE public.incomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incomes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.incomes TO authenticated;
DROP POLICY IF EXISTS "Read own incomes" ON public.incomes;
CREATE POLICY "Read own incomes" ON public.incomes FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- R120-C: 기타 건의만 KST 날짜별 3건 제한. 같은 사용자의 INSERT는 트랜잭션 잠금으로 직렬화함.
CREATE OR REPLACE FUNCTION public.enforce_daily_feedback_request_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_count INTEGER;
    v_kst_today DATE;
    v_day_start TIMESTAMPTZ;
    v_day_end TIMESTAMPTZ;
BEGIN
    IF public.is_admin() THEN
        RETURN NEW;
    END IF;

    NEW.created_at := NOW();
    PERFORM pg_advisory_xact_lock(hashtext('feedback_daily_limit:' || NEW.user_id::text));
    v_kst_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_day_start := v_kst_today::timestamp AT TIME ZONE 'Asia/Seoul';
    v_day_end := (v_kst_today + 1)::timestamp AT TIME ZONE 'Asia/Seoul';

    SELECT count(*) INTO v_count
    FROM public.feedback_requests
    WHERE user_id = NEW.user_id
      AND created_at >= v_day_start
      AND created_at < v_day_end;

    IF v_count >= 3 THEN
        RAISE EXCEPTION '하루 최대 3건까지만 건의를 등록할 수 있습니다.' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enforce_daily_feedback_request_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_daily_feedback_limit ON public.feedback_requests;
CREATE TRIGGER trg_enforce_daily_feedback_limit
BEFORE INSERT ON public.feedback_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_daily_feedback_request_limit();

-- R171: 게임·일정·캐릭터 요청은 사용자·종류별 검토 대기(PENDING) 건수를 제한한다. 인자: 상한, 안내 문구의 종류 이름.
CREATE OR REPLACE FUNCTION public.enforce_pending_request_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_limit INTEGER := TG_ARGV[0]::integer;
    v_label TEXT := TG_ARGV[1];
    v_count INTEGER;
BEGIN
    -- Another user's id is left to RLS (no hint about their count); server-side inserts without a token are trusted.
    IF public.is_admin() OR NEW.user_id IS DISTINCT FROM auth.uid() OR NEW.request_status IS DISTINCT FROM 'PENDING' THEN
        RETURN NEW;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('pending_request_limit:' || TG_TABLE_NAME || ':' || NEW.user_id::text));
    EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = $1 AND request_status = ''PENDING''', TG_TABLE_NAME)
    INTO v_count USING NEW.user_id;

    -- Not check_violation: older clients read 23514 on these tables as "migration not applied".
    IF v_count >= v_limit THEN
        RAISE EXCEPTION '검토 대기 중인 % 요청은 최대 %건까지 등록할 수 있습니다. 검토가 끝나면 다시 제출해 주세요.', v_label, v_limit;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.enforce_pending_request_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_pending_request_limit ON public.game_requests;
CREATE TRIGGER trg_enforce_pending_request_limit
BEFORE INSERT ON public.game_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_pending_request_limit('5', '게임');

DROP TRIGGER IF EXISTS trg_enforce_pending_request_limit ON public.schedule_requests;
CREATE TRIGGER trg_enforce_pending_request_limit
BEFORE INSERT ON public.schedule_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_pending_request_limit('20', '일정');

DROP TRIGGER IF EXISTS trg_enforce_pending_request_limit ON public.character_requests;
CREATE TRIGGER trg_enforce_pending_request_limit
BEFORE INSERT ON public.character_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_pending_request_limit('20', '캐릭터');

-- R84 기타 건의 요청: 본인 조회/PENDING 등록, 관리자 전체 조회/관리, 직접 UPDATE/DELETE 차단.
ALTER TABLE public.feedback_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feedback_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.feedback_requests TO authenticated;
DROP POLICY IF EXISTS "Read own feedback requests" ON public.feedback_requests;
CREATE POLICY "Read own feedback requests" ON public.feedback_requests FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Create own feedback requests" ON public.feedback_requests;
CREATE POLICY "Create own feedback requests" ON public.feedback_requests FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = user_id
        AND request_status = 'PENDING'
        AND admin_answer IS NULL
        AND answered_at IS NULL
        AND answered_by IS NULL
    );
DROP POLICY IF EXISTS "Admins manage all feedback requests" ON public.feedback_requests;
CREATE POLICY "Admins manage all feedback requests" ON public.feedback_requests FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- R84 앱 내 알림함: 본인 조회만 허용, 직접 쓰기 권한 없음(RPC·DB 함수 전용), anon 차단.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
DROP POLICY IF EXISTS "Read own notifications" ON public.notifications;
CREATE POLICY "Read own notifications" ON public.notifications FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.purge_expired_notifications()
RETURNS INTEGER AS $$
DECLARE
    v_deleted_count INTEGER := 0;
BEGIN
    DELETE FROM public.notifications
    WHERE created_at < NOW() - INTERVAL '30 days';
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.purge_expired_notifications() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_notifications() TO service_role;

-- R39 일일 정기 알림 설정: 본인 조회·등록·수정만 허용(DELETE 권한 없음), anon 차단.
-- 계정 삭제 대기 사용자 차단 정책·트리거는 위 공통 루프 목록('notification_settings')에서 생성됨.
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notification_settings TO authenticated;
DROP POLICY IF EXISTS "Read own notification settings" ON public.notification_settings;
CREATE POLICY "Read own notification settings" ON public.notification_settings FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Insert own notification settings" ON public.notification_settings;
CREATE POLICY "Insert own notification settings" ON public.notification_settings FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Update own notification settings" ON public.notification_settings;
CREATE POLICY "Update own notification settings" ON public.notification_settings FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- R120: 게임별 월 예산 알림. p_today(KST)가 속한 달의 CONFIRMED final_amount 합만
--   user_games.monthly_budget과 비교함. 100% 이상일 때 GAME_BUDGET_100만 적재함.
--   source_id = game_id, scheduled_for = 이번 달 1일로 종류별 한 달 1회. 금액은 본문에 넣지 않음(잠금 화면 보호).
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

-- R114/R120: 월간 리포트. p_today(KST)가 1일일 때만 전월 CONFIRMED 지출이 1건 이상인 사용자에게 1건.
--   본문: 'N월 확정 지출 X원(전월 대비 ±Y%) · 예산 초과 게임 K개'. 전전월 확정 합이 0이면 '(전월 기록 없음)'.
--   예산 초과 = 전월 귀속 CONFIRMED 합 > monthly_budget(R120). source_id = user_id, scheduled_for = 전월 1일.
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
    --    R156: 결제일은 화면·예산(getBudgetDate)과 같이 기간의 종료일, 없으면 target_date임. 4번 절도 같음.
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
      AND COALESCE(e.end_date, e.target_date) = v_tomorrow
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
      AND COALESCE(e.end_date, e.target_date) = v_today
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

-- R96 Web Push 기기 구독: 본인 조회 전용, 등록/해제는 SECURITY DEFINER RPC로만 처리, anon 차단.
-- 계정 삭제 대기 사용자 차단 정책·트리거는 위 공통 루프 목록('push_subscriptions')에서 생성됨.
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.push_subscriptions TO authenticated;
DROP POLICY IF EXISTS "Read own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Read own push subscriptions" ON public.push_subscriptions FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.upsert_push_subscription(
    p_endpoint TEXT,
    p_p256dh TEXT,
    p_auth TEXT,
    p_platform VARCHAR DEFAULT 'web',
    p_user_agent_label VARCHAR DEFAULT '웹 브라우저'
)
RETURNS UUID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_endpoint TEXT;
    v_p256dh TEXT;
    v_auth TEXT;
    v_platform TEXT;
    v_label TEXT;
    v_sub_id UUID;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제 대기 중에는 푸시 구독을 등록할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_endpoint := btrim(coalesce(p_endpoint, ''));
    v_p256dh := btrim(coalesce(p_p256dh, ''));
    v_auth := btrim(coalesce(p_auth, ''));
    v_platform := btrim(coalesce(p_platform, 'web'));
    v_label := coalesce(nullif(btrim(coalesce(p_user_agent_label, '')), ''), '웹 브라우저');

    IF v_endpoint !~ '^https://' OR length(v_endpoint) NOT BETWEEN 12 AND 2048 THEN
        RAISE EXCEPTION '유효하지 않은 푸시 endpoint입니다.' USING ERRCODE = 'check_violation';
    END IF;
    IF length(v_p256dh) NOT BETWEEN 40 AND 256 THEN
        RAISE EXCEPTION '유효하지 않은 p256dh 키입니다.' USING ERRCODE = 'check_violation';
    END IF;
    IF length(v_auth) NOT BETWEEN 16 AND 128 THEN
        RAISE EXCEPTION '유효하지 않은 auth 키입니다.' USING ERRCODE = 'check_violation';
    END IF;
    IF v_platform NOT IN ('web', 'ios_pwa', 'android_pwa') THEN
        RAISE EXCEPTION '허용되지 않은 플랫폼 값입니다.' USING ERRCODE = 'check_violation';
    END IF;
    IF length(v_label) NOT BETWEEN 1 AND 100 THEN
        RAISE EXCEPTION '기기 라벨은 1~100자여야 합니다.' USING ERRCODE = 'check_violation';
    END IF;

    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label, updated_at)
    VALUES (v_user_id, v_endpoint, v_p256dh, v_auth, v_platform, v_label, NOW())
    ON CONFLICT (endpoint) DO UPDATE
    SET user_id = v_user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        platform = EXCLUDED.platform,
        user_agent_label = EXCLUDED.user_agent_label,
        updated_at = NOW()
    RETURNING id INTO v_sub_id;

    INSERT INTO public.notification_settings(user_id, push_enabled, updated_at)
    VALUES (v_user_id, true, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET push_enabled = true,
        updated_at = NOW();

    RETURN v_sub_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, VARCHAR, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, VARCHAR, VARCHAR) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_push_subscription(
    p_endpoint TEXT DEFAULT NULL,
    p_subscription_id UUID DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_endpoint TEXT := nullif(btrim(coalesce(p_endpoint, '')), '');
    v_deleted_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF v_endpoint IS NULL AND p_subscription_id IS NULL THEN
        RAISE EXCEPTION '삭제할 구독 대상(endpoint 또는 subscription_id)이 필요합니다.' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    DELETE FROM public.push_subscriptions
    WHERE user_id = v_user_id
      AND (v_endpoint IS NULL OR endpoint = v_endpoint)
      AND (p_subscription_id IS NULL OR id = p_subscription_id);
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    IF v_deleted_count > 0 AND NOT EXISTS (
        SELECT 1 FROM public.push_subscriptions WHERE user_id = v_user_id
    ) THEN
        UPDATE public.notification_settings
        SET push_enabled = false,
            updated_at = NOW()
        WHERE user_id = v_user_id;
    END IF;

    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.delete_push_subscription(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(TEXT, UUID) TO authenticated;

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

CREATE OR REPLACE FUNCTION public.complete_push_notification_delivery(
    p_notification_id UUID,
    p_status VARCHAR,
    p_expired_endpoints TEXT[] DEFAULT '{}'::TEXT[],
    p_succeeded_endpoints TEXT[] DEFAULT '{}'::TEXT[]
)
RETURNS VOID AS $$
DECLARE
    v_notif public.notifications%ROWTYPE;
    v_final_status VARCHAR(20);
    v_affected_user_ids UUID[];
BEGIN
    IF p_notification_id IS NULL THEN
        RAISE EXCEPTION 'p_notification_id is required' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF p_status IS NULL OR p_status NOT IN ('SENT', 'SKIPPED', 'FAILED', 'PENDING') THEN
        RAISE EXCEPTION 'Invalid push status: %', p_status USING ERRCODE = 'check_violation';
    END IF;

    SELECT * INTO v_notif FROM public.notifications WHERE id = p_notification_id FOR UPDATE;
    IF NOT FOUND THEN
        -- R106-REV-002: Notification was deleted before worker completion; still clean endpoints and return quietly.
        IF p_expired_endpoints IS NOT NULL AND cardinality(p_expired_endpoints) > 0 THEN
            WITH deleted_subs AS (
                DELETE FROM public.push_subscriptions
                WHERE endpoint = ANY(p_expired_endpoints)
                RETURNING user_id
            )
            SELECT array_agg(DISTINCT user_id) INTO v_affected_user_ids FROM deleted_subs;

            IF v_affected_user_ids IS NOT NULL AND cardinality(v_affected_user_ids) > 0 THEN
                UPDATE public.notification_settings ns
                SET push_enabled = false,
                    updated_at = NOW()
                WHERE ns.user_id = ANY(v_affected_user_ids)
                  AND NOT EXISTS (
                      SELECT 1 FROM public.push_subscriptions ps WHERE ps.user_id = ns.user_id
                  );
            END IF;
        END IF;

        IF p_succeeded_endpoints IS NOT NULL AND cardinality(p_succeeded_endpoints) > 0 THEN
            UPDATE public.push_subscriptions
            SET last_success_at = NOW(),
                updated_at = NOW()
            WHERE endpoint = ANY(p_succeeded_endpoints);
        END IF;

        RETURN;
    END IF;

    IF p_status = 'PENDING' AND v_notif.push_attempts >= 3 THEN
        v_final_status := 'FAILED';
    ELSE
        v_final_status := p_status;
    END IF;

    IF p_expired_endpoints IS NOT NULL AND cardinality(p_expired_endpoints) > 0 THEN
        DELETE FROM public.push_subscriptions
        WHERE user_id = v_notif.user_id
          AND endpoint = ANY(p_expired_endpoints);

        IF NOT EXISTS (
            SELECT 1 FROM public.push_subscriptions WHERE user_id = v_notif.user_id
        ) THEN
            UPDATE public.notification_settings
            SET push_enabled = false,
                updated_at = NOW()
            WHERE user_id = v_notif.user_id;
        END IF;
    END IF;

    IF p_succeeded_endpoints IS NOT NULL AND cardinality(p_succeeded_endpoints) > 0 THEN
        UPDATE public.push_subscriptions
        SET last_success_at = NOW(),
            updated_at = NOW()
        WHERE user_id = v_notif.user_id
          AND endpoint = ANY(p_succeeded_endpoints);
    END IF;

    UPDATE public.notifications
    SET push_status = v_final_status,
        push_claimed_at = NULL,
        pushed_at = CASE
            WHEN v_final_status IN ('SENT', 'SKIPPED', 'FAILED') THEN NOW()
            ELSE pushed_at
        END
    WHERE id = p_notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.complete_push_notification_delivery(UUID, VARCHAR, TEXT[], TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_push_notification_delivery(UUID, VARCHAR, TEXT[], TEXT[]) TO service_role;

-- R96-REV-07: Private singleton webhook config RLS/ACL and SQL Editor helper.
ALTER TABLE public.push_webhook_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_webhook_config FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_push_webhook_config(
    p_url TEXT,
    p_secret TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_url TEXT := nullif(btrim(coalesce(p_url, '')), '');
    v_secret TEXT := nullif(btrim(coalesce(p_secret, '')), '');
BEGIN
    IF v_url IS NULL OR char_length(v_url) NOT BETWEEN 12 AND 2048 OR v_url !~ '^https://' THEN
        RAISE EXCEPTION '유효하지 않은 웹훅 URL입니다. https://로 시작하는 12~2048자 URL이 필요합니다.'
            USING ERRCODE = '23514';
    END IF;
    IF v_secret IS NOT NULL AND char_length(v_secret) NOT BETWEEN 32 AND 512 THEN
        RAISE EXCEPTION '웹훅 시크릿은 NULL이거나 32~512자여야 합니다.'
            USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.push_webhook_config(id, url, secret, updated_at)
    VALUES (true, v_url, v_secret, NOW())
    ON CONFLICT (id) DO UPDATE
    SET url = EXCLUDED.url,
        secret = EXCLUDED.secret,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.set_push_webhook_config(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- Shared webhook caller for the AFTER INSERT trigger and the retry pg_cron job.
-- Lookup priority: 1) public.push_webhook_config, 2) vault.decrypted_secrets (dynamic/isolated),
-- 3) session GUC app.settings.send_notifications_* fallback.
-- Every failure is swallowed so a notification INSERT or a cron run never fails because of it.
CREATE OR REPLACE FUNCTION public.invoke_send_notifications_webhook()
RETURNS VOID AS $$
DECLARE
    v_url TEXT;
    v_secret TEXT;
    v_vault_val TEXT;
BEGIN
    -- 1) Private singleton config table (primary for hosted Supabase)
    SELECT nullif(btrim(url), ''), nullif(btrim(secret), '')
    INTO v_url, v_secret
    FROM public.push_webhook_config
    WHERE id = true;

    -- 2) Supabase Vault fallback (R96-REV-06) isolated against missing extension or pgsodium key issues
    IF (v_url IS NULL OR v_secret IS NULL)
       AND to_regclass('vault.decrypted_secrets') IS NOT NULL THEN
        BEGIN
            IF v_url IS NULL THEN
                EXECUTE $vault$
                    SELECT nullif(btrim(decrypted_secret), '')
                    FROM vault.decrypted_secrets
                    WHERE name = 'send_notifications_url'
                    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
                    LIMIT 1
                $vault$ INTO v_vault_val;
                IF v_vault_val IS NOT NULL THEN
                    v_url := v_vault_val;
                END IF;
            END IF;

            IF v_secret IS NULL THEN
                EXECUTE $vault$
                    SELECT nullif(btrim(decrypted_secret), '')
                    FROM vault.decrypted_secrets
                    WHERE name = 'send_notifications_secret'
                    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
                    LIMIT 1
                $vault$ INTO v_vault_val;
                IF v_vault_val IS NOT NULL THEN
                    v_secret := v_vault_val;
                END IF;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END IF;

    -- 3) Session GUC fallback (kept for local TESTS.sql set_config compatibility)
    IF v_url IS NULL THEN
        v_url := nullif(btrim(coalesce(current_setting('app.settings.send_notifications_url', true), '')), '');
    END IF;
    IF v_secret IS NULL THEN
        v_secret := nullif(btrim(coalesce(current_setting('app.settings.send_notifications_secret', true), '')), '');
    END IF;

    IF v_url IS NULL OR v_secret IS NULL THEN
        RETURN;
    END IF;

    IF to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
        RETURN;
    END IF;

    PERFORM net.http_post(
        url := v_url,
        body := jsonb_build_object('source', 'db_trigger'),
        params := '{}'::jsonb,
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'x-webhook-secret', v_secret
        ),
        timeout_milliseconds := 5000
    );
EXCEPTION WHEN OTHERS THEN
    RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.invoke_send_notifications_webhook() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trigger_send_notifications_webhook()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM public.invoke_send_notifications_webhook();
    RETURN NULL;
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.trigger_send_notifications_webhook() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notifications_send_webhook ON public.notifications;
CREATE TRIGGER trg_notifications_send_webhook
    AFTER INSERT ON public.notifications
    FOR EACH STATEMENT
    EXECUTE FUNCTION public.trigger_send_notifications_webhook();

-- R102 과금 프리셋: 본인 행만 조회·등록·수정·삭제 허용, anon 차단.
-- 계정 삭제 대기 사용자 차단 정책·트리거는 위 공통 루프 목록('user_expense_presets')에서 생성됨.
ALTER TABLE public.user_expense_presets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_expense_presets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_expense_presets TO authenticated;
DROP POLICY IF EXISTS "Manage own expense presets" ON public.user_expense_presets;
CREATE POLICY "Manage own expense presets" ON public.user_expense_presets FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_notification_ids UUID[] DEFAULT NULL)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_updated_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제 대기 중에는 알림 상태를 변경할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_notification_ids IS NULL THEN
        UPDATE public.notifications
        SET read_at = NOW()
        WHERE user_id = v_user_id AND read_at IS NULL;
    ELSE
        UPDATE public.notifications
        SET read_at = NOW()
        WHERE user_id = v_user_id
          AND read_at IS NULL
          AND id = ANY(p_notification_ids);
    END IF;
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    RETURN v_updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.mark_notifications_read(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_notifications(p_notification_ids UUID[] DEFAULT NULL)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_deleted_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제 대기 중에는 알림을 삭제할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_notification_ids IS NULL THEN
        DELETE FROM public.notifications
        WHERE user_id = v_user_id;
    ELSE
        DELETE FROM public.notifications
        WHERE user_id = v_user_id
          AND id = ANY(p_notification_ids);
    END IF;
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.delete_notifications(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_notifications(UUID[]) TO authenticated;

-- R151 관리자 요청·건의 접수 알림 (docs/r151-admin-request-notification-spec.md).
-- One row per admin per KST day (bundle key = fixed source_id + scheduled_for). Later submissions on the
-- same day refresh today's submission counts (R151 N2) and mark the row unread again. The refresh keeps push_status, so
-- claim_pending_push_notifications never picks the row again (the statement-level webhook still fires, but finds
-- nothing new) and an admin gets at most one push per day. Titles, contents and submitter identity are never included.
CREATE OR REPLACE FUNCTION public.notify_admins_of_request_submission()
RETURNS TRIGGER AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_day_start TIMESTAMPTZ := (NOW() AT TIME ZONE 'Asia/Seoul')::date::timestamp AT TIME ZONE 'Asia/Seoul';
    v_schedule INTEGER;
    v_character INTEGER;
    v_game INTEGER;
    v_feedback INTEGER;
    v_total INTEGER;
    v_parts TEXT[] := ARRAY[]::TEXT[];
BEGIN
    -- A notification failure must never block the user's submission.
    BEGIN
        -- R151 N2: count today's (KST) submissions regardless of their current status, so the number never
        -- goes stale when admins approve, reject or answer them. The row is not refreshed on processing.
        SELECT count(*) INTO v_schedule FROM public.schedule_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day';
        SELECT count(*) INTO v_character FROM public.character_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day';
        SELECT count(*) INTO v_game FROM public.game_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day';
        SELECT count(*) INTO v_feedback FROM public.feedback_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day';
        v_total := v_schedule + v_character + v_game + v_feedback;
        IF v_total < 1 THEN
            RETURN NULL;
        END IF;

        IF v_schedule > 0 THEN v_parts := v_parts || ('일정 ' || v_schedule::text); END IF;
        IF v_character > 0 THEN v_parts := v_parts || ('캐릭터 ' || v_character::text); END IF;
        IF v_game > 0 THEN v_parts := v_parts || ('게임 ' || v_game::text); END IF;
        IF v_feedback > 0 THEN v_parts := v_parts || ('건의 ' || v_feedback::text); END IF;

        INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, scheduled_for)
        SELECT
            a.id,
            'ADMIN_REQUEST_SUBMITTED',
            '오늘 요청·건의 ' || v_total::text || '건 접수됨',
            '오늘 접수: ' || array_to_string(v_parts, ' · ') || '. 요청 관리에서 확인하세요.',
            '/admin/requests',
            '00000000-0000-0000-0000-000000000151'::uuid,
            v_today
        FROM (
            SELECT au.id FROM auth.users au WHERE au.raw_app_meta_data ->> 'role' = 'admin'
        ) a
        WHERE a.id IS DISTINCT FROM NEW.user_id
          AND NOT public.account_deletion_is_pending(a.id)
        ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL
        DO UPDATE SET
            title = EXCLUDED.title,
            body = EXCLUDED.body,
            read_at = NULL,
            created_at = NOW();
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'R151 admin request notification skipped: %', SQLERRM;
    END;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.notify_admins_of_request_submission() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notify_admins_request_submitted ON public.schedule_requests;
CREATE TRIGGER trg_notify_admins_request_submitted
AFTER INSERT ON public.schedule_requests
FOR EACH ROW WHEN (NEW.request_status = 'PENDING')
EXECUTE FUNCTION public.notify_admins_of_request_submission();

DROP TRIGGER IF EXISTS trg_notify_admins_request_submitted ON public.character_requests;
CREATE TRIGGER trg_notify_admins_request_submitted
AFTER INSERT ON public.character_requests
FOR EACH ROW WHEN (NEW.request_status = 'PENDING')
EXECUTE FUNCTION public.notify_admins_of_request_submission();

DROP TRIGGER IF EXISTS trg_notify_admins_request_submitted ON public.game_requests;
CREATE TRIGGER trg_notify_admins_request_submitted
AFTER INSERT ON public.game_requests
FOR EACH ROW WHEN (NEW.request_status = 'PENDING')
EXECUTE FUNCTION public.notify_admins_of_request_submission();

DROP TRIGGER IF EXISTS trg_notify_admins_request_submitted ON public.feedback_requests;
CREATE TRIGGER trg_notify_admins_request_submitted
AFTER INSERT ON public.feedback_requests
FOR EACH ROW WHEN (NEW.request_status = 'PENDING')
EXECUTE FUNCTION public.notify_admins_of_request_submission();

-- R151 N2 (PR #50 review P3): the admin notice counts today's submissions by created_at, so non-admin inserts
-- must not backdate it. Same admin rule as enforce_daily_feedback_request_limit(), which already pins feedback.
CREATE OR REPLACE FUNCTION public.pin_request_created_at()
RETURNS TRIGGER AS $$
BEGIN
    IF public.is_admin() THEN
        RETURN NEW;
    END IF;
    NEW.created_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.pin_request_created_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_pin_request_created_at ON public.schedule_requests;
CREATE TRIGGER trg_pin_request_created_at
BEFORE INSERT ON public.schedule_requests
FOR EACH ROW EXECUTE FUNCTION public.pin_request_created_at();

DROP TRIGGER IF EXISTS trg_pin_request_created_at ON public.character_requests;
CREATE TRIGGER trg_pin_request_created_at
BEFORE INSERT ON public.character_requests
FOR EACH ROW EXECUTE FUNCTION public.pin_request_created_at();

DROP TRIGGER IF EXISTS trg_pin_request_created_at ON public.game_requests;
CREATE TRIGGER trg_pin_request_created_at
BEFORE INSERT ON public.game_requests
FOR EACH ROW EXECUTE FUNCTION public.pin_request_created_at();

CREATE OR REPLACE FUNCTION public.answer_feedback_request(
    p_request_id UUID,
    p_admin_answer TEXT DEFAULT NULL,
    p_status VARCHAR DEFAULT 'ANSWERED'
)
RETURNS VOID AS $$
DECLARE
    v_is_admin BOOLEAN;
    v_request public.feedback_requests%ROWTYPE;
    v_trimmed_answer TEXT;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_status NOT IN ('ANSWERED', 'CLOSED') THEN
        RAISE EXCEPTION '허용되지 않은 건의 상태입니다.';
    END IF;

    v_trimmed_answer := nullif(btrim(coalesce(p_admin_answer, '')), '');
    IF p_status = 'ANSWERED' AND v_trimmed_answer IS NULL THEN
        RAISE EXCEPTION '답변 내용을 입력해 주세요.';
    END IF;
    IF v_trimmed_answer IS NOT NULL AND length(v_trimmed_answer) > 2000 THEN
        RAISE EXCEPTION '답변 내용은 2000자 이하여야 합니다.';
    END IF;

    SELECT * INTO v_request FROM public.feedback_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '검토 대기 중인 건의 요청이 아닙니다.';
    END IF;

    UPDATE public.feedback_requests
    SET request_status = p_status,
        admin_answer = coalesce(v_trimmed_answer, admin_answer),
        answered_at = NOW(),
        answered_by = auth.uid(),
        updated_at = NOW()
    WHERE id = p_request_id;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_request.user_id,
        'FEEDBACK_ANSWERED',
        CASE WHEN p_status = 'CLOSED' THEN '건의 검토가 종료되었습니다' ELSE '건의에 답변이 등록되었습니다' END,
        CASE
            WHEN p_status = 'CLOSED' THEN '등록하신 건의가 검토 종료되었습니다. 내 요청 현황에서 확인하세요.'
            ELSE '등록하신 건의에 관리자 답변이 등록되었습니다. 내 요청 현황에서 확인하세요.'
        END,
        '/dashboard/games',
        v_request.id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.answer_feedback_request(UUID, TEXT, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_feedback_request(UUID, TEXT, VARCHAR) TO authenticated;

-- 3. 지갑 설정 변경 RPC (등급 및 적립률)
CREATE OR REPLACE FUNCTION public.update_store_wallet_settings(
    p_platform VARCHAR(30),
    p_tier VARCHAR(30),
    p_earn_rate NUMERIC(5, 2)
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE') OR p_earn_rate IS NULL OR p_earn_rate < 0 THEN
        RAISE EXCEPTION '지갑 플랫폼 또는 적립률이 올바르지 않습니다.';
    END IF;
    IF p_platform = 'GOOGLE_PLAY' AND (
        p_tier NOT IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND') OR
        p_earn_rate IS DISTINCT FROM CASE p_tier
            WHEN 'BRONZE' THEN 0.10 WHEN 'SILVER' THEN 0.11 WHEN 'GOLD' THEN 0.13
            WHEN 'PLATINUM' THEN 0.16 WHEN 'DIAMOND' THEN 0.20 END
    ) THEN
        RAISE EXCEPTION 'Google Play 등급 또는 공식 적립률이 올바르지 않습니다.';
    END IF;
    IF p_platform = 'GALAXY_STORE' AND (
        (p_tier IS NOT NULL AND (
            p_tier NOT IN ('GENERAL', 'STAR', 'PRESTIGE', 'ROYAL_BLUE') OR
            p_earn_rate IS DISTINCT FROM CASE p_tier
                WHEN 'GENERAL' THEN 0.10 WHEN 'STAR' THEN 0.10
                WHEN 'PRESTIGE' THEN 1.10 WHEN 'ROYAL_BLUE' THEN 2.10 END
        )) OR (p_tier IS NULL AND p_earn_rate > 100)
    ) THEN
        RAISE EXCEPTION 'Galaxy Store 등급 또는 적립률이 올바르지 않습니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate, updated_at)
    VALUES (v_user_id, p_platform, p_tier, p_earn_rate, NOW())
    ON CONFLICT (user_id, platform) 
    DO UPDATE SET user_tier = p_tier, earn_rate = p_earn_rate, updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. 지갑 잔액 수동 보정 RPC
CREATE OR REPLACE FUNCTION public.adjust_wallet_balance(
    p_platform VARCHAR(30),
    p_target_balance BIGINT,
    p_memo TEXT
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_diff BIGINT;
    v_current BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY')
       OR p_target_balance IS NULL OR p_target_balance < 0 THEN
        RAISE EXCEPTION '플랫폼 또는 목표 잔액이 올바르지 않습니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
    VALUES (v_user_id, p_platform,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL' ELSE NULL END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END)
    ON CONFLICT (user_id, platform) DO NOTHING;
    SELECT current_balance INTO v_current
    FROM public.store_wallets 
    WHERE user_id = v_user_id AND platform = p_platform FOR UPDATE;

    v_diff := p_target_balance - v_current;

    INSERT INTO public.store_wallets(user_id, platform, current_balance, user_tier, earn_rate, updated_at)
    VALUES (v_user_id, p_platform, p_target_balance,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL' ELSE NULL END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END, NOW())
    ON CONFLICT (user_id, platform) 
    DO UPDATE SET current_balance = p_target_balance, updated_at = NOW();

    INSERT INTO public.store_point_transactions(user_id, platform, transaction_type, amount, balance_after, memo)
    VALUES (v_user_id, p_platform, 'MANUAL_ADJUST', v_diff, p_target_balance, coalesce(p_memo, '수동 잔액 보정'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- R131: add a positive amount atomically without changing total_asset.
CREATE OR REPLACE FUNCTION public.add_wallet_balance(
    p_platform VARCHAR(30),
    p_amount BIGINT,
    p_memo TEXT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_current BIGINT;
    v_new_balance BIGINT;
    v_default_memo TEXT;
    v_memo TEXT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;

    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY') THEN
        RAISE EXCEPTION '플랫폼이 올바르지 않습니다.';
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION '추가할 포인트 또는 금액은 1 이상의 정수여야 합니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
    VALUES (
        v_user_id,
        p_platform,
        CASE
            WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE'
            WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL'
            ELSE NULL
        END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END
    )
    ON CONFLICT (user_id, platform) DO NOTHING;

    SELECT current_balance INTO v_current
    FROM public.store_wallets
    WHERE user_id = v_user_id AND platform = p_platform
    FOR UPDATE;

    v_new_balance := COALESCE(v_current, 0) + p_amount;

    UPDATE public.store_wallets
    SET current_balance = v_new_balance,
        updated_at = NOW()
    WHERE user_id = v_user_id AND platform = p_platform;

    v_default_memo := CASE
        WHEN p_platform = 'NAVER_PAY' THEN '수동 잔액 추가'
        ELSE '수동 포인트 추가'
    END;
    v_memo := COALESCE(NULLIF(btrim(p_memo), ''), v_default_memo);

    INSERT INTO public.store_point_transactions(
        user_id, platform, transaction_type, amount, balance_after, memo
    )
    VALUES (
        v_user_id, p_platform, 'MANUAL_ADD', p_amount, v_new_balance, v_memo
    );

    RETURN v_new_balance;
END;
$$;

-- 자산과 기본 예산 초기 설정/정정 RPC
CREATE OR REPLACE FUNCTION public.set_user_finance_settings(
    p_total_asset BIGINT,
    p_default_budget BIGINT
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    IF p_total_asset IS NULL OR p_default_budget IS NULL OR p_default_budget < 0 THEN
        RAISE EXCEPTION '자산 또는 기본 예산 입력이 올바르지 않습니다.';
    END IF;
    INSERT INTO public.user_finances(user_id, total_asset, default_budget, updated_at)
    VALUES (v_user_id, p_total_asset, p_default_budget, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET total_asset = EXCLUDED.total_asset,
        default_budget = EXCLUDED.default_budget,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- R93 수익 등록 RPC: 수익 행 INSERT와 total_asset 증액을 한 트랜잭션에서 처리
CREATE OR REPLACE FUNCTION public.record_income(
    p_category VARCHAR(50),
    p_title VARCHAR(150),
    p_amount BIGINT,
    p_income_date DATE,
    p_memo TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_income_id UUID;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF p_category IS NULL OR p_category NOT IN ('급여', '용돈', '상여금', '금융수익', '기타') THEN
        RAISE EXCEPTION '수익 유형이 올바르지 않습니다.';
    END IF;
    IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 100 THEN
        RAISE EXCEPTION '수익 항목명은 1자 이상 100자 이하로 입력해야 합니다.';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION '수익 금액은 0보다 커야 합니다.';
    END IF;
    IF p_income_date IS NULL THEN
        RAISE EXCEPTION '입금일을 입력해야 합니다.';
    END IF;

    INSERT INTO public.incomes(user_id, category, title, amount, income_date, memo)
    VALUES (v_user_id, p_category, btrim(p_title), p_amount, p_income_date, p_memo)
    RETURNING id INTO v_income_id;

    INSERT INTO public.user_finances(user_id, total_asset, default_budget, updated_at)
    VALUES (v_user_id, p_amount, 0, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET total_asset = public.user_finances.total_asset + EXCLUDED.total_asset,
        updated_at = NOW();

    RETURN v_income_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- R93 수익 삭제 RPC: 본인 수익 행 DELETE와 total_asset 차감 복원을 한 트랜잭션에서 처리
CREATE OR REPLACE FUNCTION public.delete_income(p_income_id UUID)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_income public.incomes%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;

    SELECT * INTO v_income
    FROM public.incomes
    WHERE id = p_income_id AND user_id = v_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION '삭제할 수 있는 본인 소유의 수익 내역이 아닙니다.';
    END IF;

    DELETE FROM public.incomes WHERE id = p_income_id AND user_id = v_user_id;

    UPDATE public.user_finances
    SET total_asset = total_asset - v_income.amount,
        updated_at = NOW()
    WHERE user_id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. 버전/픽업 일정 날짜 변경에 따른 예정 지출 동기화 트리거 함수
CREATE OR REPLACE FUNCTION public.sync_version_expenses_trigger()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.schedule_type IN ('VERSION', 'PICKUP', 'CONTENTS', 'BROADCAST', 'OTHER')
       AND (NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date) THEN
        IF NEW.schedule_type = 'VERSION' THEN
            -- R157: only dates taken from the version move with it. Any other due date was chosen by the user and is kept.
            -- Dates are computed from the updated row itself (no self join), so a date saved concurrently is not lost.
            UPDATE public.expenses AS e
            SET (start_date, end_date, target_date) = (
                SELECT
                    CASE WHEN k.follows_version THEN NEW.start_date WHEN k.is_period THEN e.start_date ELSE k.due_date END,
                    CASE WHEN k.follows_version THEN NEW.end_date WHEN k.is_period THEN e.end_date ELSE k.due_date END,
                    CASE
                        WHEN NOT k.follows_version AND k.is_period THEN e.target_date
                        WHEN k.is_period AND e.target_date = e.end_date THEN NEW.end_date -- R56 version pass: due on the period end.
                        WHEN k.is_period AND e.target_date = e.start_date THEN NEW.start_date
                        ELSE k.due_date
                    END
                FROM (
                    SELECT p.is_period,
                        CASE
                            -- A pass (generated, or due on its period end) follows even if its period is stale, e.g. restored
                            -- after a cancel. Another period, such as a pickup period, is not the version's to move
                            -- (a pass never links a pickup, R136).
                            WHEN p.is_period THEN p.is_version_period OR e.template_id IS NOT NULL
                                OR (e.target_date = e.end_date AND e.pickup_schedule_id IS NULL)
                            -- One-day version: only a generated pass covers it, anything else is a single-day expense.
                            ELSE p.is_version_period AND e.template_id IS NOT NULL
                        END AS follows_version,
                        CASE e.target_date
                            WHEN OLD.start_date THEN NEW.start_date
                            WHEN OLD.end_date THEN NEW.end_date
                            ELSE e.target_date
                        END AS due_date
                    FROM (
                        SELECT COALESCE(e.start_date <> e.end_date, false) AS is_period,
                            COALESCE(e.start_date = OLD.start_date AND e.end_date = OLD.end_date, false) AS is_version_period
                    ) AS p
                ) AS k
            )
            WHERE e.schedule_id = NEW.id AND e.status = 'PLANNED';
        ELSE
            UPDATE public.expenses
            SET start_date = NEW.start_date, end_date = NEW.end_date, target_date = NEW.end_date
            WHERE schedule_id = NEW.id AND status = 'PLANNED';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_sync_version_expenses
AFTER UPDATE ON public.game_schedules
FOR EACH ROW EXECUTE FUNCTION public.sync_version_expenses_trigger();

-- 관리자 전용 요청 승인/반려 RPC. 일정 반영과 요청 상태 전환은 한 트랜잭션으로 처리한다.
-- R155: p_is_recurring_content NULL = new schedule false / edit keeps the target's flag (false if the type leaves CONTENTS).
CREATE OR REPLACE FUNCTION public.approve_schedule_request(
    p_request_id UUID,
    p_pickup_icon_overrides JSONB DEFAULT NULL,
    p_is_recurring_content BOOLEAN DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_request public.schedule_requests%ROWTYPE;
    v_is_admin BOOLEAN;
    v_pickup_character_ids UUID[] := '{}'::uuid[];
    v_proposal JSONB;
    v_character_id UUID;
    v_character_name TEXT;
    v_icon_url TEXT;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;

    SELECT * INTO v_request FROM public.schedule_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '승인 대기 중인 일정 요청이 아닙니다.';
    END IF;

    IF v_request.schedule_type = 'PICKUP' THEN
        SELECT coalesce(array_agg(c.id ORDER BY u.ord), '{}'::uuid[]) INTO v_pickup_character_ids
        FROM unnest(v_request.pickup_character_ids) WITH ORDINALITY AS u(id, ord)
        JOIN public.game_characters c ON c.id = u.id AND c.game_id = v_request.game_id;

        FOR v_proposal IN SELECT value FROM jsonb_array_elements(v_request.pickup_new_characters) AS item(value) LOOP
            v_character_name := btrim(v_proposal ->> 'name');
            -- R109: an admin-uploaded Storage URL replaces the proposal's Data URL icon.
            IF jsonb_typeof(p_pickup_icon_overrides) = 'object'
               AND jsonb_typeof(p_pickup_icon_overrides -> v_character_name) = 'string' THEN
                v_icon_url := nullif(p_pickup_icon_overrides ->> v_character_name, '');
                IF v_icon_url IS NOT NULL AND NOT (
                    length(v_icon_url) <= 150000
                    AND (v_icon_url LIKE 'https://%' OR v_icon_url LIKE 'data:image/webp;base64,%')
                ) THEN
                    RAISE EXCEPTION '픽업 캐릭터 아이콘 주소가 올바르지 않습니다.' USING ERRCODE = 'check_violation';
                END IF;
            ELSE
                v_icon_url := v_proposal ->> 'icon_url';
            END IF;
            SELECT id INTO v_character_id FROM public.game_characters
            WHERE game_id = v_request.game_id AND name = v_character_name;
            IF NOT FOUND THEN
                INSERT INTO public.game_characters(game_id, name, default_icon_url, is_pickup_only, created_by)
                VALUES (v_request.game_id, v_character_name, v_icon_url, true, auth.uid())
                ON CONFLICT (game_id, name) DO NOTHING
                RETURNING id INTO v_character_id;
                IF v_character_id IS NULL THEN
                    SELECT id INTO v_character_id FROM public.game_characters
                    WHERE game_id = v_request.game_id AND name = v_character_name;
                END IF;
            END IF;
            IF NOT (v_character_id = ANY(v_pickup_character_ids)) THEN
                v_pickup_character_ids := array_append(v_pickup_character_ids, v_character_id);
            END IF;
        END LOOP;
        IF cardinality(v_pickup_character_ids) > 8 THEN
            RAISE EXCEPTION '픽업 캐릭터는 최대 8명까지 연결할 수 있습니다.' USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    IF v_request.target_schedule_id IS NULL THEN
        INSERT INTO public.game_schedules(
            game_id, title, schedule_type, start_date, end_date,
            start_at, end_at, start_at_estimated, end_at_estimated,
            memo, is_official, is_rerun, pickup_character_ids, is_recurring_content
        )
        VALUES (
            v_request.game_id, v_request.title, v_request.schedule_type, v_request.start_date, v_request.end_date,
            v_request.start_at, v_request.end_at, v_request.start_at_estimated, v_request.end_at_estimated,
            v_request.memo, v_request.is_official, v_request.is_rerun, v_pickup_character_ids,
            COALESCE(p_is_recurring_content, false)
        );
    ELSE
        UPDATE public.game_schedules
        SET title = v_request.title, schedule_type = v_request.schedule_type,
            start_date = v_request.start_date, end_date = v_request.end_date,
            start_at = v_request.start_at, end_at = v_request.end_at,
            start_at_estimated = v_request.start_at_estimated, end_at_estimated = v_request.end_at_estimated,
            memo = v_request.memo,
            is_official = v_request.is_official, is_rerun = v_request.is_rerun,
            pickup_character_ids = v_pickup_character_ids,
            is_recurring_content = COALESCE(
                p_is_recurring_content,
                CASE WHEN v_request.schedule_type = 'CONTENTS' THEN game_schedules.is_recurring_content ELSE false END
            ),
            updated_at = NOW()
        WHERE id = v_request.target_schedule_id AND game_id = v_request.game_id;
        IF NOT FOUND THEN RAISE EXCEPTION '요청 대상 일정이 없거나 게임이 일치하지 않습니다.'; END IF;
    END IF;
    UPDATE public.schedule_requests SET request_status = 'APPROVED' WHERE id = p_request_id;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_request.user_id,
        'REQUEST_APPROVED',
        '일정 요청이 승인되었습니다',
        '요청하신 일정이 반영되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        v_request.id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.reject_schedule_request(p_request_id UUID, p_admin_memo TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
    v_is_admin BOOLEAN;
    v_user_id UUID;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;

    UPDATE public.schedule_requests SET request_status = 'REJECTED', admin_memo = p_admin_memo
    WHERE id = p_request_id AND request_status = 'PENDING'
    RETURNING user_id INTO v_user_id;
    IF NOT FOUND THEN RAISE EXCEPTION '반려할 일정 요청이 아닙니다.'; END IF;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_user_id,
        'REQUEST_REJECTED',
        '일정 요청이 반려되었습니다',
        '요청하신 일정이 반려되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        p_request_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.approve_game_request(p_request_id UUID, p_default_icon_url TEXT)
RETURNS UUID AS $$
DECLARE
    v_request public.game_requests%ROWTYPE;
    v_game_id UUID;
    v_is_admin BOOLEAN;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;

    SELECT * INTO v_request FROM public.game_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '승인 대기 중인 게임 요청이 아닙니다.';
    END IF;
    IF p_default_icon_url IS NULL OR btrim(p_default_icon_url) = '' THEN
        RAISE EXCEPTION '게임 기본 아이콘이 필요합니다.';
    END IF;
    INSERT INTO public.games(name, default_icon_url, created_by)
    VALUES (v_request.name, p_default_icon_url, auth.uid())
    RETURNING id INTO v_game_id;
    UPDATE public.game_requests SET request_status = 'APPROVED', approved_game_id = v_game_id
    WHERE id = p_request_id;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_request.user_id,
        'REQUEST_APPROVED',
        '게임 요청이 승인되었습니다',
        '요청하신 게임이 카탈로그에 등록되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        v_request.id
    );
    RETURN v_game_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.reject_game_request(p_request_id UUID, p_admin_memo TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
    v_is_admin BOOLEAN;
    v_user_id UUID;
BEGIN
    v_is_admin := public.is_admin();
    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;

    UPDATE public.game_requests SET request_status = 'REJECTED', admin_memo = p_admin_memo
    WHERE id = p_request_id AND request_status = 'PENDING'
    RETURNING user_id INTO v_user_id;
    IF NOT FOUND THEN RAISE EXCEPTION '반려할 게임 요청이 아닙니다.'; END IF;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id)
    VALUES (
        v_user_id,
        'REQUEST_REJECTED',
        '게임 요청이 반려되었습니다',
        '요청하신 게임이 반려되었습니다. 내 요청 현황에서 확인하세요.',
        '/dashboard/games',
        p_request_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.admin_create_game(p_name TEXT, p_default_icon_url TEXT)
RETURNS UUID AS $$
DECLARE
    v_game_id UUID;
    v_name TEXT := btrim(p_name);
    v_url TEXT := btrim(p_default_icon_url);
    v_is_admin BOOLEAN;
BEGIN
    v_is_admin := public.is_admin();

    IF NOT coalesce(v_is_admin, false) THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;

    IF v_name IS NULL OR v_name = '' THEN
        RAISE EXCEPTION '게임 이름을 입력해 주세요.';
    END IF;

    IF v_url IS NULL OR v_url = '' THEN
        RAISE EXCEPTION '게임 기본 아이콘 URL을 입력해 주세요.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.games WHERE name = v_name) THEN
        RAISE EXCEPTION '이미 등록된 게임 이름입니다.';
    END IF;

    INSERT INTO public.games(name, default_icon_url, created_by)
    VALUES (v_name, v_url, auth.uid())
    RETURNING id INTO v_game_id;

    RETURN v_game_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.delete_subscription_template(p_template_id UUID)
RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.subscription_templates
        WHERE id = p_template_id AND user_id = v_user_id
    ) THEN
        RAISE EXCEPTION '삭제할 수 있는 본인 소유의 구독 템플릿이 아닙니다.';
    END IF;

    DELETE FROM public.expenses
    WHERE template_id = p_template_id
      AND user_id = v_user_id
      AND status = 'PLANNED';

    DELETE FROM public.subscription_templates
    WHERE id = p_template_id AND user_id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.dedupe_monthly_planned_expenses(p_template_id UUID)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_deleted_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    PERFORM 1
    FROM public.subscription_templates
    WHERE id = p_template_id
      AND user_id = v_user_id
      AND is_active = true
      AND COALESCE(cycle_type, 'MONTHLY_DAY') = 'MONTHLY_DAY'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '정리할 수 있는 본인 소유의 활성 월간 구독 템플릿이 아닙니다.';
    END IF;

    WITH ranked_planned AS (
        SELECT e.id,
               ROW_NUMBER() OVER (ORDER BY e.target_date ASC, e.id ASC) AS rn
        FROM public.expenses AS e
        WHERE e.user_id = v_user_id
          AND e.template_id = p_template_id
          AND e.status = 'PLANNED'
    ), deleted AS (
        DELETE FROM public.expenses AS e
        USING ranked_planned AS r
        WHERE e.id = r.id AND r.rn > 1
        RETURNING e.id
    )
    SELECT COUNT(*)::INTEGER INTO v_deleted_count FROM deleted;

    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================== 
-- RLS 격리 및 보안 정책
-- ==============================================================================

ALTER TABLE public.user_finances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_memos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_point_transactions ENABLE ROW LEVEL SECURITY;

-- games 정책
CREATE POLICY "Allow public read approved games" ON public.games FOR SELECT USING (status = 'APPROVED');
GRANT SELECT ON public.games TO anon;
CREATE POLICY "Allow admin manage games" ON public.games FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- 개인 아이콘은 비공개 버킷이며 원본 WebP/GIF(최대 2 MiB)를 저장한다.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('user-icons', 'user-icons', false, 2097152, ARRAY['image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 정책은 사용자 소유 폴더의 프로필·게임·캐릭터 아이콘 파일만 쓰도록 제한한다.
CREATE POLICY "Users read own icons" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users upload own icons" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'user-icons'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND position('..' IN name) = 0
        AND name ~ ('^' || auth.uid()::text || '/(profile|[0-9a-f-]{36}|characters/[0-9a-f-]{36})\.(webp|gif)$')
    );
CREATE POLICY "Users update own icons" ON storage.objects FOR UPDATE TO authenticated
    USING (
        bucket_id = 'user-icons'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND position('..' IN name) = 0
        AND name ~ ('^' || auth.uid()::text || '/(profile|[0-9a-f-]{36}|characters/[0-9a-f-]{36})\.(webp|gif)$')
    )
    WITH CHECK (
        bucket_id = 'user-icons'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND position('..' IN name) = 0
        AND name ~ ('^' || auth.uid()::text || '/(profile|[0-9a-f-]{36}|characters/[0-9a-f-]{36})\.(webp|gif)$')
    );
CREATE POLICY "Users delete own icons" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);

-- R109: 공용 게임·캐릭터 기본 아이콘 버킷 game-assets는 공개 읽기(getPublicUrl 허용)이며 관리자만 쓴다.
-- 경로: games/{sha256}.webp, characters/{game_id}/{sha256}.webp. 설정: 최대 102,400 bytes, 허용 MIME `image/webp`.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('game-assets', 'game-assets', true, 102400, ARRAY['image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read game assets" ON storage.objects FOR SELECT TO anon, authenticated
    USING (bucket_id = 'game-assets');

CREATE POLICY "Admins insert game assets" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    );

CREATE POLICY "Admins update game assets" ON storage.objects FOR UPDATE TO authenticated
    USING (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    )
    WITH CHECK (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    );

CREATE POLICY "Admins delete game assets" ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    );

CREATE POLICY "Users insert own game requests" ON public.game_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL AND approved_game_id IS NULL);
CREATE POLICY "Users read own game requests" ON public.game_requests FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
CREATE POLICY "Admin manage game requests" ON public.game_requests FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- game_schedules 정책 (공용 읽기, 관리자만 쓰기)
CREATE POLICY "Allow public read schedules" ON public.game_schedules FOR SELECT TO authenticated USING (true);
GRANT SELECT ON public.game_schedules TO anon;
CREATE POLICY "Allow anon read official schedules" ON public.game_schedules FOR SELECT TO anon USING (is_official = true);
CREATE POLICY "Allow admin manage schedules" ON public.game_schedules FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- schedule_requests 정책 (유저는 본인 등록/조회만, 관리자는 전체 검토)
CREATE POLICY "Users insert own requests" ON public.schedule_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL);
CREATE POLICY "Users read own requests" ON public.schedule_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admin manage requests" ON public.schedule_requests FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- 개인 데이터 기본 격리 (auth.uid() = user_id)
CREATE POLICY "Read own finances" ON public.user_finances FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Manage own budgets" ON public.monthly_budgets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Manage own user_games" ON public.user_games FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Manage own memos" ON public.personal_memos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Read own templates" ON public.subscription_templates FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
CREATE POLICY "Insert own templates" ON public.subscription_templates FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Update own templates" ON public.subscription_templates FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
-- 구독 종료는 비활성화(is_active=false) 또는 템플릿 삭제로 처리한다.
-- 템플릿 삭제는 PLANNED 회차를 함께 정리하는 delete_subscription_template RPC로만 허용하며, 직접 DELETE 정책은 두지 않는다.
CREATE POLICY "Read own expenses" ON public.expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Insert own planned expenses" ON public.expenses FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND status = 'PLANNED' AND earned_points = 0 AND used_points = 0);
CREATE POLICY "Update own planned expenses" ON public.expenses FOR UPDATE TO authenticated
    USING (auth.uid() = user_id AND status = 'PLANNED')
    WITH CHECK (auth.uid() = user_id AND status = 'PLANNED' AND earned_points = 0 AND used_points = 0);
-- expenses는 물리 삭제를 허용하지 않는다. 예정 취소/복구는 전용 RPC로 수행한다.

-- 원장 및 지갑: 일반 유저는 직접 수정 불가, 오직 SELECT만 허용 (RPC를 통해서만 쓰기 허용)
CREATE POLICY "Read own wallets" ON public.store_wallets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Read own point transactions" ON public.store_point_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- SECURITY DEFINER 함수는 기본 PUBLIC 실행 권한을 회수하고 필요한 인증 사용자에게만 허용한다.
REVOKE ALL ON FUNCTION public.process_expense_payment(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE, BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_expense_payment(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE, BIGINT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.refund_expense_payment(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_planned_expense(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restore_cancelled_expense(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_store_wallet_settings(VARCHAR, VARCHAR, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.adjust_wallet_balance(VARCHAR, BIGINT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_wallet_balance(VARCHAR, BIGINT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_user_finance_settings(BIGINT, BIGINT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_income(VARCHAR, VARCHAR, BIGINT, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_income(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_schedule_request(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_schedule_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_game_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_game_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_create_game(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_subscription_template(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.dedupe_monthly_planned_expenses(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refund_expense_payment(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_planned_expense(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_cancelled_expense(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_store_wallet_settings(VARCHAR, VARCHAR, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_wallet_balance(VARCHAR, BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_wallet_balance(VARCHAR, BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_finance_settings(BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_income(VARCHAR, VARCHAR, BIGINT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_income(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_schedule_request(UUID, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_schedule_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_game_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_game_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_game(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_subscription_template(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dedupe_monthly_planned_expenses(UUID) TO authenticated;

-- R115 (MIGRATION_R115_EXPENSE_IMPORT.sql): CSV import of confirmed expense records (spec docs/r113-r116-data-budget-public-spec.md §5, I1~I6).
-- Imported rows are always CONFIRMED + WALLET + deduct_from_asset = false with no discount or points (I1), so neither this RPC
-- nor a later refund_expense_payment touches total_asset, store_wallets or store_point_transactions. One invalid row rejects the whole call (I4).
CREATE OR REPLACE FUNCTION public.import_confirmed_expenses(p_rows JSONB)
RETURNS JSONB AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_batch_id UUID := gen_random_uuid();
    v_row JSONB;
    v_index BIGINT;
    v_text TEXT;
    v_date DATE;
    v_amount BIGINT;
    v_title TEXT;
    v_category TEXT;
    v_game_id UUID;
    v_memo TEXT;
    v_count INTEGER := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION '가져올 행 목록 형식이 올바르지 않습니다.';
    END IF;
    IF jsonb_array_length(p_rows) < 1 OR jsonb_array_length(p_rows) > 1000 THEN
        RAISE EXCEPTION '한 번에 1행부터 1,000행까지 가져올 수 있습니다.';
    END IF;

    FOR v_row, v_index IN SELECT e.value, e.ordinality FROM jsonb_array_elements(p_rows) WITH ORDINALITY AS e LOOP
        IF jsonb_typeof(v_row) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION '%번째 행: 형식이 올바르지 않습니다.', v_index;
        END IF;

        -- Date: YYYY-MM-DD between 2000-01-01 and today (KST).
        v_text := v_row->>'target_date';
        IF v_text IS NULL OR v_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
            RAISE EXCEPTION '%번째 행: 날짜 형식이 올바르지 않습니다.', v_index;
        END IF;
        BEGIN
            v_date := v_text::date;
        EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
            RAISE EXCEPTION '%번째 행: 날짜 형식이 올바르지 않습니다.', v_index;
        END;
        IF v_date < DATE '2000-01-01' OR v_date > v_today THEN
            RAISE EXCEPTION '%번째 행: 날짜는 2000-01-01부터 오늘까지만 가져올 수 있습니다.', v_index;
        END IF;

        -- Amount: JSON integer 1 ~ 10,000,000,000.
        v_text := v_row->>'amount';
        IF jsonb_typeof(v_row->'amount') IS DISTINCT FROM 'number' OR v_text !~ '^[0-9]{1,11}$' THEN
            RAISE EXCEPTION '%번째 행: 금액은 1원 이상 100억 원 이하 정수여야 합니다.', v_index;
        END IF;
        v_amount := v_text::bigint;
        IF v_amount < 1 OR v_amount > 10000000000 THEN
            RAISE EXCEPTION '%번째 행: 금액은 1원 이상 100억 원 이하 정수여야 합니다.', v_index;
        END IF;

        v_title := btrim(coalesce(v_row->>'title', ''));
        IF char_length(v_title) < 1 OR char_length(v_title) > 150 THEN
            RAISE EXCEPTION '%번째 행: 항목명은 1자 이상 150자 이하여야 합니다.', v_index;
        END IF;

        v_category := v_row->>'category';
        IF v_category IS NULL OR v_category NOT IN ('게임', '정기 구독', '식비', '교통', '생활', '기타') THEN
            RAISE EXCEPTION '%번째 행: 분류가 올바르지 않습니다.', v_index;
        END IF;

        v_text := v_row->>'game_id';
        IF v_text IS NULL THEN
            v_game_id := NULL;
        ELSIF v_text ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
              AND EXISTS (SELECT 1 FROM public.games AS g WHERE g.id = v_text::uuid) THEN
            v_game_id := v_text::uuid;
        ELSE
            RAISE EXCEPTION '%번째 행: 존재하지 않는 게임입니다.', v_index;
        END IF;

        v_memo := nullif(v_row->>'memo', '');
        IF v_memo IS NOT NULL AND char_length(v_memo) > 500 THEN
            RAISE EXCEPTION '%번째 행: 메모는 500자 이하여야 합니다.', v_index;
        END IF;

        INSERT INTO public.expenses (
            user_id, game_id, title, category, status, target_date,
            original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
            point_platform, payment_method, deduct_from_asset, memo, import_batch_id
        ) VALUES (
            v_user_id, v_game_id, v_title, v_category, 'CONFIRMED', v_date,
            v_amount, 0, 0, 0, 0, v_amount,
            NULL, 'WALLET', false, v_memo, v_batch_id
        );
        v_count := v_count + 1;
    END LOOP;

    RETURN jsonb_build_object('batch_id', v_batch_id, 'inserted', v_count);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- R115 (I6): undo one import batch. Only the caller's rows that still carry the I1 values (no ledger trace) are deleted,
-- including rows already refunded to CANCELLED/PAYMENT_REFUND. Another user's batch id deletes nothing.
CREATE OR REPLACE FUNCTION public.delete_import_batch(p_batch_id UUID)
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_count INTEGER;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF p_batch_id IS NULL THEN
        RETURN 0;
    END IF;

    DELETE FROM public.expenses AS e
    WHERE e.user_id = v_user_id
      AND e.import_batch_id = p_batch_id
      AND e.payment_method = 'WALLET'
      AND e.deduct_from_asset = false
      AND e.original_price = e.final_amount
      AND e.discount_amount = 0
      AND e.point_discount_amount = 0
      AND e.used_points = 0
      AND e.earned_points = 0
      AND e.point_platform IS NULL
      AND e.template_id IS NULL
      AND e.schedule_id IS NULL
      AND e.pickup_schedule_id IS NULL
      AND (e.status = 'CONFIRMED' OR (e.status = 'CANCELLED' AND e.cancellation_kind = 'PAYMENT_REFUND'));
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.import_confirmed_expenses(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_confirmed_expenses(JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.delete_import_batch(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_import_batch(UUID) TO authenticated;

-- R158: MONTHLY_DAY date rules shared by the generator and the two triggers below. Internal, service_role only.
-- Billing date of a month: the billing day clamped to the month's last day (FR-051).
CREATE OR REPLACE FUNCTION public._monthly_billing_date(p_month DATE, p_billing_day INTEGER)
RETURNS DATE AS $$
    SELECT date_trunc('month', p_month)::date
        + (LEAST(
            COALESCE(NULLIF(p_billing_day, 0), 1),
            EXTRACT(DAY FROM (date_trunc('month', p_month) + INTERVAL '1 month' - INTERVAL '1 day'))::INTEGER
        ) - 1);
$$ LANGUAGE sql STABLE SET search_path = public;

REVOKE ALL ON FUNCTION public._monthly_billing_date(DATE, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._monthly_billing_date(DATE, INTEGER) TO service_role;

-- Next billing date on or after p_today whose month has no row yet (any status) and is later than every CONFIRMED cycle,
-- so a cycle paid ahead never brings an earlier one back. p_ignore_expense_id: the PLANNED row being moved.
CREATE OR REPLACE FUNCTION public._next_monthly_billing_date(
    p_template_id UUID, p_billing_day INTEGER, p_today DATE, p_ignore_expense_id UUID DEFAULT NULL
)
RETURNS DATE AS $$
DECLARE
    v_month DATE;
    v_date DATE;
BEGIN
    SELECT GREATEST(
        date_trunc('month', p_today)::date,
        (to_date(max(billing_cycle), 'YYYY-MM') + INTERVAL '1 month')::date
    ) INTO v_month
    FROM public.expenses
    WHERE template_id = p_template_id AND status = 'CONFIRMED' AND billing_cycle IS NOT NULL;

    LOOP
        v_date := public._monthly_billing_date(v_month, p_billing_day);
        EXIT WHEN v_date >= p_today AND NOT EXISTS (
            SELECT 1 FROM public.expenses
            WHERE template_id = p_template_id AND billing_cycle = to_char(v_month, 'YYYY-MM')
              AND id IS DISTINCT FROM p_ignore_expense_id
        );
        v_month := (v_month + INTERVAL '1 month')::date;
    END LOOP;
    RETURN v_date;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._next_monthly_billing_date(UUID, INTEGER, DATE, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._next_monthly_billing_date(UUID, INTEGER, DATE, UUID) TO service_role;

-- R158: a changed billing day also moves the upcoming PLANNED cycle. It stays when the user chose its date, when it is overdue,
-- or when the new day has already passed in its month (that month keeps the old date, the new day applies from the next cycle).
CREATE OR REPLACE FUNCTION public._move_planned_cycle(p_template_id UUID, p_old_day INTEGER, p_new_day INTEGER, p_today DATE)
RETURNS VOID AS $$
DECLARE
    v_exp public.expenses%ROWTYPE;
    v_month DATE;
    v_date DATE;
BEGIN
    -- The generator keeps the earliest PLANNED row, so only that one matters.
    SELECT * INTO v_exp
    FROM public.expenses
    WHERE template_id = p_template_id AND status = 'PLANNED'
    ORDER BY target_date ASC, id ASC
    LIMIT 1
    FOR UPDATE;

    v_month := to_date(v_exp.billing_cycle, 'YYYY-MM');
    IF v_month IS NULL OR v_exp.target_date < p_today
       OR v_exp.target_date <> public._monthly_billing_date(v_month, p_old_day)
       OR public._monthly_billing_date(v_month, p_new_day) < p_today
       OR COALESCE(v_exp.start_date, v_exp.target_date) <> v_exp.target_date
       OR COALESCE(v_exp.end_date, v_exp.target_date) <> v_exp.target_date THEN
        RETURN;
    END IF;

    v_date := public._next_monthly_billing_date(p_template_id, p_new_day, p_today, v_exp.id);
    UPDATE public.expenses
    SET target_date = v_date,
        start_date = CASE WHEN start_date IS NULL THEN NULL ELSE v_date END,
        end_date = CASE WHEN end_date IS NULL THEN NULL ELSE v_date END,
        billing_cycle = to_char(v_date, 'YYYY-MM')
    WHERE id = v_exp.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._move_planned_cycle(UUID, INTEGER, INTEGER, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._move_planned_cycle(UUID, INTEGER, INTEGER, DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.move_planned_cycle_on_billing_day_change()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM public._move_planned_cycle(NEW.id, OLD.billing_day, NEW.billing_day, (NOW() AT TIME ZONE 'Asia/Seoul')::date);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.move_planned_cycle_on_billing_day_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_move_planned_cycle_on_billing_day_change ON public.subscription_templates;
CREATE TRIGGER trg_move_planned_cycle_on_billing_day_change
AFTER UPDATE OF billing_day ON public.subscription_templates
FOR EACH ROW
WHEN (OLD.billing_day IS DISTINCT FROM NEW.billing_day AND OLD.cycle_type = 'MONTHLY_DAY' AND NEW.cycle_type = 'MONTHLY_DAY')
EXECUTE FUNCTION public.move_planned_cycle_on_billing_day_change();

-- R158: a PLANNED cycle whose date was moved to another month settles (paid or cancelled) as the month of the billing date
-- within 7 days of that planned date. The payment date is not used: an unmoved cycle paid early keeps its own month.
CREATE OR REPLACE FUNCTION public.align_billing_cycle_on_settle()
RETURNS TRIGGER AS $$
DECLARE
    v_billing_day INTEGER;
    v_cycle VARCHAR(7);
BEGIN
    SELECT billing_day INTO v_billing_day
    FROM public.subscription_templates
    WHERE id = NEW.template_id AND cycle_type = 'MONTHLY_DAY';
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    SELECT to_char(c.billing_date, 'YYYY-MM') INTO v_cycle
    FROM (
        SELECT public._monthly_billing_date((date_trunc('month', OLD.target_date) + make_interval(months => o))::date, v_billing_day) AS billing_date
        FROM generate_series(-1, 1) AS o
    ) AS c
    WHERE abs(c.billing_date - OLD.target_date) <= 7;

    IF v_cycle IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = NEW.template_id AND billing_cycle = v_cycle AND id <> NEW.id
    ) THEN
        NEW.billing_cycle := v_cycle;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.align_billing_cycle_on_settle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_align_billing_cycle_on_settle ON public.expenses;
CREATE TRIGGER trg_align_billing_cycle_on_settle
BEFORE UPDATE OF status ON public.expenses
FOR EACH ROW
WHEN (OLD.status = 'PLANNED' AND NEW.status <> 'PLANNED' AND NEW.template_id IS NOT NULL
      AND NEW.billing_cycle IS NOT NULL AND to_char(OLD.target_date, 'YYYY-MM') <> NEW.billing_cycle)
EXECUTE FUNCTION public.align_billing_cycle_on_settle();

-- R107-A (MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql): single implementation of the subscription generation rules (D1). Called by ensure_subscription_expenses (lazy, per user)
--    and run_daily_subscription_automation (pg_cron). Templates are locked FOR UPDATE so both paths serialize (D3).
CREATE OR REPLACE FUNCTION public.generate_subscription_expenses_core(p_user_id UUID, p_today DATE)
RETURNS INTEGER AS $$
DECLARE
    v_tpl public.subscription_templates%ROWTYPE;
    v_created INTEGER := 0;
    v_rows INTEGER;
    v_next_date DATE;
    v_latest_confirmed DATE;
    v_step INTEGER;
    v_point_platform VARCHAR(30);
BEGIN
    IF p_user_id IS NULL OR p_today IS NULL THEN
        RAISE EXCEPTION 'p_user_id and p_today are required' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF public.account_deletion_is_pending(p_user_id) THEN
        RETURN 0;
    END IF;

    FOR v_tpl IN
        SELECT *
        FROM public.subscription_templates
        WHERE user_id = p_user_id AND is_active = true
        ORDER BY created_at ASC, id ASC
        FOR UPDATE
    LOOP
        v_point_platform := CASE WHEN v_tpl.payment_method = 'WALLET' THEN NULL ELSE v_tpl.payment_method END;

        IF COALESCE(v_tpl.cycle_type, 'MONTHLY_DAY') = 'MONTHLY_DAY' THEN
            -- Same cleanup as dedupe_monthly_planned_expenses: keep the earliest PLANNED row.
            WITH ranked AS (
                SELECT e.id, ROW_NUMBER() OVER (ORDER BY e.target_date ASC, e.id ASC) AS rn
                FROM public.expenses AS e
                WHERE e.user_id = p_user_id AND e.template_id = v_tpl.id AND e.status = 'PLANNED'
            )
            DELETE FROM public.expenses AS e
            USING ranked AS r
            WHERE e.id = r.id AND r.rn > 1;

            CONTINUE WHEN EXISTS (
                SELECT 1 FROM public.expenses
                WHERE user_id = p_user_id AND template_id = v_tpl.id AND status = 'PLANNED'
            );

            -- This month first, next month when the date has passed; months with a cycle are skipped (R158: shared helper).
            v_next_date := public._next_monthly_billing_date(v_tpl.id, v_tpl.billing_day, p_today);

            INSERT INTO public.expenses(
                user_id, template_id, game_id, billing_cycle, title, category, status, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            ) VALUES (
                p_user_id, v_tpl.id, v_tpl.game_id, to_char(v_next_date, 'YYYY-MM'), v_tpl.title, v_tpl.category, 'PLANNED', v_next_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;

        ELSIF v_tpl.cycle_type = 'INTERVAL_30' THEN
            CONTINUE WHEN EXISTS (
                SELECT 1 FROM public.expenses
                WHERE user_id = p_user_id AND template_id = v_tpl.id AND status = 'PLANNED'
            );

            -- Next date is the latest CONFIRMED target_date + interval_days, or today when nothing was paid yet.
            -- Early-payment accumulation is handled by advance_interval_subscription (spec section 9 item 5).
            v_step := COALESCE(NULLIF(v_tpl.interval_days, 0), 30);
            SELECT e.target_date INTO v_latest_confirmed
            FROM public.expenses AS e
            WHERE e.user_id = p_user_id AND e.template_id = v_tpl.id AND e.status = 'CONFIRMED'
            ORDER BY e.target_date DESC
            LIMIT 1;
            v_next_date := CASE WHEN v_latest_confirmed IS NULL THEN p_today ELSE v_latest_confirmed + v_step END;

            INSERT INTO public.expenses(
                user_id, template_id, game_id, title, category, status, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            ) VALUES (
                p_user_id, v_tpl.id, v_tpl.game_id, v_tpl.title, v_tpl.category, 'PLANNED', v_next_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;

        ELSIF v_tpl.cycle_type = 'VERSION_PASS' AND v_tpl.game_id IS NOT NULL THEN
            -- One row per official VERSION schedule of the template's game that has not ended yet.
            INSERT INTO public.expenses(
                user_id, template_id, game_id, schedule_id, title, category, status, start_date, end_date, target_date,
                original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
                payment_method, point_platform, deduct_from_asset
            )
            SELECT
                p_user_id, v_tpl.id, v_tpl.game_id, s.id, LEFT(v_tpl.title || ' (' || s.title || ')', 150), v_tpl.category,
                'PLANNED', s.start_date, s.end_date, s.start_date,
                v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
                v_tpl.payment_method, v_point_platform, true
            FROM public.game_schedules AS s
            WHERE s.game_id = v_tpl.game_id
              AND s.schedule_type = 'VERSION'
              AND s.is_official = true
              AND s.end_date >= p_today
              AND NOT EXISTS (
                  SELECT 1 FROM public.expenses AS e
                  WHERE e.template_id = v_tpl.id AND e.schedule_id = s.id
              )
            ON CONFLICT DO NOTHING;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            v_created := v_created + v_rows;
        END IF;
    END LOOP;

    RETURN v_created;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.generate_subscription_expenses_core(UUID, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_subscription_expenses_core(UUID, DATE) TO service_role;

-- 4. Client lazy path: the server decides "today" in KST; the client passes nothing.
CREATE OR REPLACE FUNCTION public.ensure_subscription_expenses()
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN public.generate_subscription_expenses_core(v_user_id, (NOW() AT TIME ZONE 'Asia/Seoul')::date);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.ensure_subscription_expenses() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_subscription_expenses() TO authenticated;

-- 5. INTERVAL_30 next cycle after a payment (calculateNextIntervalTargetDate): an early payment keeps the remaining days
--    (original date + interval), otherwise payment date + interval. No amount arguments; the template price is used.
-- R107-C: user-scoped body of advance_interval_subscription, also called by auto_confirm_due_expenses (pg_cron).
CREATE OR REPLACE FUNCTION public._advance_interval_subscription_core(
    p_user_id UUID,
    p_template_id UUID,
    p_original_target_date DATE,
    p_payment_date DATE
)
RETURNS BOOLEAN AS $$
DECLARE
    v_user_id UUID := p_user_id;
    v_tpl public.subscription_templates%ROWTYPE;
    v_step INTEGER;
    v_next_date DATE;
BEGIN
    IF p_payment_date IS NULL THEN
        RAISE EXCEPTION 'p_payment_date is required' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    SELECT * INTO v_tpl
    FROM public.subscription_templates
    WHERE id = p_template_id AND user_id = v_user_id AND is_active = true AND cycle_type = 'INTERVAL_30'
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.expenses
        WHERE user_id = v_user_id AND template_id = v_tpl.id AND status = 'PLANNED'
    ) THEN
        RETURN false;
    END IF;

    v_step := COALESCE(NULLIF(v_tpl.interval_days, 0), 30);
    v_next_date := CASE
        WHEN p_original_target_date IS NOT NULL AND p_original_target_date > p_payment_date THEN p_original_target_date + v_step
        ELSE p_payment_date + v_step
    END;

    INSERT INTO public.expenses(
        user_id, template_id, game_id, title, category, status, target_date,
        original_price, discount_amount, point_discount_amount, used_points, earned_points, final_amount,
        payment_method, point_platform, deduct_from_asset
    ) VALUES (
        v_user_id, v_tpl.id, v_tpl.game_id, v_tpl.title, v_tpl.category, 'PLANNED', v_next_date,
        v_tpl.default_price, 0, 0, 0, 0, v_tpl.default_price,
        v_tpl.payment_method, CASE WHEN v_tpl.payment_method = 'WALLET' THEN NULL ELSE v_tpl.payment_method END, true
    )
    ON CONFLICT DO NOTHING;

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public._advance_interval_subscription_core(UUID, UUID, DATE, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._advance_interval_subscription_core(UUID, UUID, DATE, DATE) TO service_role;

CREATE OR REPLACE FUNCTION public.advance_interval_subscription(
    p_template_id UUID,
    p_original_target_date DATE,
    p_payment_date DATE
)
RETURNS BOOLEAN AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제 대기 중에는 구독 회차를 변경할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF p_payment_date IS NULL THEN
        RAISE EXCEPTION 'p_payment_date is required' USING ERRCODE = 'invalid_parameter_value';
    END IF;

    RETURN public._advance_interval_subscription_core(v_user_id, p_template_id, p_original_target_date, p_payment_date);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.advance_interval_subscription(UUID, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_interval_subscription(UUID, DATE, DATE) TO authenticated;

-- 6. INTERVAL_30 refund rollback (calculateRollbackIntervalTargetDate): move the template's PLANNED row back by interval_days.
CREATE OR REPLACE FUNCTION public.rollback_interval_subscription(p_expense_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_template_id UUID;
    v_status VARCHAR(20);
    v_cancellation_kind VARCHAR(30);
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제 대기 중에는 구독 회차를 변경할 수 없습니다.' USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT template_id, status, cancellation_kind INTO v_template_id, v_status, v_cancellation_kind
    FROM public.expenses
    WHERE id = p_expense_id AND user_id = v_user_id;
    IF v_template_id IS NULL THEN
        RETURN false;
    END IF;
    -- R107-C: refund_expense_payment already rolled back in the same transaction; older clients still call this
    -- RPC after a refund, so a refunded expense must not be rolled back a second time.
    IF v_status = 'CANCELLED' AND v_cancellation_kind = 'PAYMENT_REFUND' THEN
        RETURN false;
    END IF;

    RETURN public._rollback_interval_subscription_core(v_user_id, v_template_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.rollback_interval_subscription(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rollback_interval_subscription(UUID) TO authenticated;

-- 7. Daily batch for every user with an active template; one user's failure never stops the others (A-5).
-- R107-C (§5.1-4): confirm due PLANNED rows of auto_confirm store templates for one user (D7-D10). Internal, service_role only.
--    Lock order template -> expense -> wallet/assets matches generate_subscription_expenses_core and refund_expense_payment.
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

-- 계정 탈퇴 만료 요청 5분 주기 정리 (pg_cron). purge 함수는 위 계정 삭제 절에서 정의한다.
-- (출처: migrations/MIGRATION_PG_CRON.sql)
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-account-purge') THEN
        PERFORM cron.unschedule('chronoledger-account-purge');
    END IF;

    PERFORM cron.schedule(
        'chronoledger-account-purge',
        '*/5 * * * *',
        'SELECT public.dispatch_due_account_deletions();'
    );

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-notifications-purge') THEN
        PERFORM cron.unschedule('chronoledger-notifications-purge');
    END IF;

    PERFORM cron.schedule(
        'chronoledger-notifications-purge',
        '15 0 * * *',
        'SELECT public.purge_expired_notifications();'
    );

    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-daily-notifications') THEN
        PERFORM cron.unschedule('chronoledger-daily-notifications');
    END IF;

    PERFORM cron.schedule(
        'chronoledger-daily-notifications',
        '0 0 * * *',
        'SELECT public.enqueue_daily_notifications();'
    );

    -- R96: re-run the worker every 5 minutes while recent PENDING rows exist (429/5xx retries, missed webhooks).
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-push-retry') THEN
        PERFORM cron.unschedule('chronoledger-push-retry');
    END IF;

    PERFORM cron.schedule(
        'chronoledger-push-retry',
        '*/5 * * * *',
        $cron$SELECT public.invoke_send_notifications_webhook() WHERE EXISTS (SELECT 1 FROM public.notifications WHERE push_status = 'PENDING' AND created_at >= NOW() - INTERVAL '1 day');$cron$
    );

    -- R107-A: daily subscription expense generation at 23:50 UTC (= 08:50 KST), before chronoledger-daily-notifications.
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-subscription-daily') THEN
        PERFORM cron.unschedule('chronoledger-subscription-daily');
    END IF;

    PERFORM cron.schedule(
        'chronoledger-subscription-daily',
        '50 23 * * *',
        'SELECT public.run_daily_subscription_automation();'
    );
END;
$$;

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
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-guest-visits-cleanup') THEN
        PERFORM cron.unschedule('chronoledger-guest-visits-cleanup');
    END IF;
    PERFORM cron.schedule(
        'chronoledger-guest-visits-cleanup',
        '15 19 * * *',
        'SELECT public.purge_expired_guest_visits(90);'
    );
END;
$$;


-- R134: 관리자 전용 Zero-PII 가입·활성도·게임 통계 조회 RPC.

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
           public.is_admin()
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
                WHEN au.raw_app_meta_data ->> 'role' = 'admin' THEN 'admin'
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


-- R146: 사용 통계 허용 키 시드, 쓰기·수집 거부·보존 정리·관리자 조회 RPC와 pg_cron 정리 작업.
-- R146-6. Phase-1 allowlist seed (5 screens, 9 tabs, 35 buttons). Step 3 data-track values must match 1:1 (146-10).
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

-- R146-7. Write RPC: batch of client-side pre-aggregated events.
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
    SELECT coalesce(u.usage_analytics_opt_out, false) INTO v_skip
    FROM public.users u WHERE u.id = v_user_id
    FOR SHARE;
    IF coalesce(v_skip, false)
       OR public.is_admin()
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

-- R146-8. Opt-out RPC: turning collection off deletes the caller's existing rows in the same transaction (D9-A).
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

-- R146-9. Retention purge (service_role / pg_cron only): keep exactly the last p_retention_days KST days.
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

-- R146-10. Admin read RPC (R134 exclusion rules: admins, [SIM-BOT], pending deletion).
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
           public.is_admin()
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
          AND NOT coalesce(au.raw_app_meta_data ->> 'role' = 'admin', false)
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

-- R164 오류 기록·알림·관리자 조회 (결정: docs/spec/revisions_and_decisions.md R164).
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
           public.is_admin()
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

-- ==============================================================================
-- SQL 적용 이력 (R169). 실행 1회당 1행. API 역할 접근 없음, SQL Editor에서만 읽음.
-- SCHEMA 행은 이 파일로 설치했고 그 시점까지의 변경이 모두 들어 있다는 뜻임.
-- ==============================================================================
CREATE TABLE public.schema_migration_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL
        CONSTRAINT chk_schema_migration_log_name CHECK (name ~ '^[A-Z0-9_]+$'),
    applied_at TIMESTAMPTZ NULL DEFAULT NOW(),
    is_backfilled BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT chk_schema_migration_log_applied_at CHECK (is_backfilled OR applied_at IS NOT NULL)
);

ALTER TABLE public.schema_migration_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schema_migration_log FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO public.schema_migration_log (name) VALUES ('SCHEMA');
