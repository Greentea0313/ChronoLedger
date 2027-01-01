-- ============================================================================
-- MIGRATION_R109_CLEANUP_CATALOG_DATA_URL.sql
-- R109-CLEANUP: 공용 카탈로그(games·game_characters) 아이콘의 이미지 본문(data:image) 저장 차단
--   - 먼저 필요한 것: MIGRATION_R169_SCHEMA_MIGRATION_LOG.sql(적용 이력), MIGRATION_R173_ICON_URL_HOSTS.sql(is_game_asset_url)
--   - games: game-assets 정식 주소 또는 앱 내장 그림(/assets/games/)만 허용
--   - game_characters: game-assets 정식 주소 또는 아이콘 없음(NULL)만 허용
--   - 요청(character_requests·pickup_new_characters)과 분류 아이콘은 바꾸지 않음
--   - 어긋나는 행이 있으면 건수를 알리고 전체를 되돌림. 행은 고치거나 지우지 않음
--   - RLS·함수·트리거·금액·원장 변경 없음 / 재실행 안전(idempotent)
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_games BIGINT;
    v_characters BIGINT;
BEGIN
    SELECT count(*) INTO v_games FROM public.games
    WHERE NOT (public.is_game_asset_url(default_icon_url) OR default_icon_url ~ '^/assets/games/[A-Za-z0-9_.-]+$');
    SELECT count(*) INTO v_characters FROM public.game_characters
    WHERE NOT public.is_game_asset_url(default_icon_url);

    IF v_games + v_characters > 0 THEN
        RAISE EXCEPTION 'R109-CLEANUP 중단: 저장소로 옮기지 않은 아이콘이 남아 있음 (games %, game_characters %). 아무것도 바꾸지 않음.',
            v_games, v_characters
            USING HINT = '/admin 「아이콘 Storage 일괄 이전」 후 다시 실행함.';
    END IF;
END $$;

ALTER TABLE public.games DROP CONSTRAINT IF EXISTS chk_games_default_icon_url;
ALTER TABLE public.games ADD CONSTRAINT chk_games_default_icon_url CHECK (
        public.is_game_asset_url(default_icon_url)
        OR default_icon_url ~ '^/assets/games/[A-Za-z0-9_.-]+$'
    );

ALTER TABLE public.game_characters DROP CONSTRAINT IF EXISTS chk_game_characters_icon_valid;
ALTER TABLE public.game_characters ADD CONSTRAINT chk_game_characters_icon_valid CHECK (default_icon_url IS NULL OR public.is_game_asset_url(default_icon_url));

INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R109_CLEANUP_CATALOG_DATA_URL');

COMMIT;
