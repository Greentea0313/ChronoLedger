BEGIN;

ALTER TABLE public.user_games
    ADD COLUMN IF NOT EXISTS sort_order INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_user_games_sort_order'
          AND conrelid = 'public.user_games'::regclass
    ) THEN
        ALTER TABLE public.user_games
            ADD CONSTRAINT chk_user_games_sort_order
            CHECK (sort_order IS NULL OR sort_order >= 1);
    END IF;
END;
$$;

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

COMMIT;
