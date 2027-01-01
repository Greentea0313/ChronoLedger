-- ============================================================================
-- MIGRATION_R173_ICON_URL_HOSTS.sql
-- R173: 게임·캐릭터 아이콘의 임의 외부 https:// 주소 차단
--   - is_game_asset_url(TEXT): game-assets 공개 버킷의 정식 경로인지 판정
--   - games(새 제약)·game_characters·character_requests 제약과 is_valid_pickup_new_characters가 사용
--   - data:image/webp;base64,는 계속 허용(제거 여부는 R109-CLEANUP)
--   - 어긋나는 행이 있으면 건수를 알리고 전체를 되돌림. 행은 고치거나 지우지 않음
--   - R169(적용 이력 표) 적용 후 실행함
--   - RLS·트리거·금액·원장 변경 없음 / 재실행 안전(idempotent)
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.is_game_asset_url(p_url TEXT)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
    SELECT p_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/game-assets/(games|characters/[0-9a-f-]{36})/[0-9a-f]{64}\.webp$'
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

DO $$
DECLARE
    v_games BIGINT;
    v_characters BIGINT;
    v_character_requests BIGINT;
    v_schedule_requests BIGINT;
BEGIN
    SELECT count(*) INTO v_games FROM public.games
    WHERE NOT (
        public.is_game_asset_url(default_icon_url)
        OR default_icon_url ~ '^/assets/games/[A-Za-z0-9_.-]+$'
        OR (length(default_icon_url) <= 150000 AND default_icon_url LIKE 'data:image/webp;base64,%')
    );
    SELECT count(*) INTO v_characters FROM public.game_characters
    WHERE NOT (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url));
    SELECT count(*) INTO v_character_requests FROM public.character_requests
    WHERE NOT (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url));
    SELECT count(*) INTO v_schedule_requests FROM public.schedule_requests
    WHERE NOT public.is_valid_pickup_new_characters(pickup_new_characters);

    IF v_games + v_characters + v_character_requests + v_schedule_requests > 0 THEN
        RAISE EXCEPTION 'R173 중단: 허용하지 않는 아이콘 주소가 남아 있음 (games %, game_characters %, character_requests %, schedule_requests %). 아무것도 바꾸지 않음.',
            v_games, v_characters, v_character_requests, v_schedule_requests
            USING HINT = '게임·캐릭터는 /admin 「아이콘 Storage 일괄 이전」 후 다시 실행함. 요청 표는 행을 확인한 뒤 정리 방법을 정함.';
    END IF;
END $$;

ALTER TABLE public.games DROP CONSTRAINT IF EXISTS chk_games_default_icon_url;
ALTER TABLE public.games ADD CONSTRAINT chk_games_default_icon_url CHECK (
        public.is_game_asset_url(default_icon_url)
        OR default_icon_url ~ '^/assets/games/[A-Za-z0-9_.-]+$'
        OR (length(default_icon_url) <= 150000 AND default_icon_url LIKE 'data:image/webp;base64,%')
    );

ALTER TABLE public.game_characters DROP CONSTRAINT IF EXISTS chk_game_characters_icon_valid;
ALTER TABLE public.game_characters ADD CONSTRAINT chk_game_characters_icon_valid CHECK (default_icon_url IS NULL OR (length(default_icon_url) <= 150000 AND (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url))));

ALTER TABLE public.character_requests DROP CONSTRAINT IF EXISTS character_requests_default_icon_url_check;
ALTER TABLE public.character_requests ADD CONSTRAINT character_requests_default_icon_url_check CHECK (default_icon_url IS NULL OR (length(default_icon_url) <= 150000 AND (default_icon_url LIKE 'data:image/webp;base64,%' OR public.is_game_asset_url(default_icon_url))));

INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R173_ICON_URL_HOSTS');

COMMIT;
