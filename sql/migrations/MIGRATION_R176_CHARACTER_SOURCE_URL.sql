-- ============================================================================
-- MIGRATION_R176_CHARACTER_SOURCE_URL.sql
-- R176: 관리자 게임별 캐릭터 이미지 출처 바로가기 링크
--   - public.games.character_source_url TEXT NULL 추가
--   - chk_games_character_source_url (NULL 또는 공백 없는 https:// 2,048자 이하) 추가
--   - RLS·트리거·금액·원장 변경 없음 / 재실행 안전(idempotent)
-- ============================================================================

BEGIN;

ALTER TABLE public.games
    ADD COLUMN IF NOT EXISTS character_source_url TEXT;

ALTER TABLE public.games
    DROP CONSTRAINT IF EXISTS chk_games_character_source_url;
ALTER TABLE public.games
    ADD CONSTRAINT chk_games_character_source_url
    CHECK (
        character_source_url IS NULL
        OR (
            char_length(character_source_url) <= 2048
            AND character_source_url ~ '^https://[^/\s?#][^\s]*$'
        )
    );

COMMIT;
