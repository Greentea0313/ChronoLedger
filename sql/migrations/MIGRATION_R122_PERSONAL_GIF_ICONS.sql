BEGIN;

-- Refuse to install stricter constraints over any legacy path that violates
-- the canonical per-user icon layout.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.user_characters
        WHERE custom_icon_path IS NOT NULL
          AND custom_icon_path NOT IN (
              user_id::text || '/characters/' || character_id::text || '.webp',
              user_id::text || '/characters/' || character_id::text || '.gif'
          )
    ) THEN
        RAISE EXCEPTION 'R122: invalid user_characters custom_icon_path rows must be repaired before migration';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.user_games
        WHERE custom_icon_path IS NOT NULL
          AND custom_icon_path NOT IN (
              user_id::text || '/' || game_id::text || '.webp',
              user_id::text || '/' || game_id::text || '.gif'
          )
    ) THEN
        RAISE EXCEPTION 'R122: invalid user_games custom_icon_path rows must be repaired before migration';
    END IF;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('user-icons', 'user-icons', false, 2097152, ARRAY['image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.user_characters
    DROP CONSTRAINT IF EXISTS user_characters_check;
ALTER TABLE public.user_characters
    DROP CONSTRAINT IF EXISTS user_characters_custom_icon_path_check;
ALTER TABLE public.user_characters
    ADD CONSTRAINT user_characters_custom_icon_path_check
    CHECK (
        custom_icon_path IS NULL
        OR custom_icon_path IN (
            user_id::text || '/characters/' || character_id::text || '.webp',
            user_id::text || '/characters/' || character_id::text || '.gif'
        )
    );

ALTER TABLE public.user_games
    DROP CONSTRAINT IF EXISTS chk_user_games_custom_icon_path;
ALTER TABLE public.user_games
    ADD CONSTRAINT chk_user_games_custom_icon_path
    CHECK (
        custom_icon_path IS NULL
        OR custom_icon_path IN (
            user_id::text || '/' || game_id::text || '.webp',
            user_id::text || '/' || game_id::text || '.gif'
        )
    );

DROP POLICY IF EXISTS "Users upload own icons" ON storage.objects;
CREATE POLICY "Users upload own icons" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'user-icons'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND position('..' IN name) = 0
        AND name ~ ('^' || auth.uid()::text || '/(profile|[0-9a-f-]{36}|characters/[0-9a-f-]{36})\.(webp|gif)$')
    );

DROP POLICY IF EXISTS "Users update own icons" ON storage.objects;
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

COMMIT;
