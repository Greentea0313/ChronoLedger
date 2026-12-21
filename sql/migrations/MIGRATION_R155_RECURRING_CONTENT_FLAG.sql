-- MIGRATION_R155_RECURRING_CONTENT_FLAG.sql
-- R155 (docs/r155-recurring-content-flag-spec.md §3·§4.1): admin flag for recurring CONTENTS.
-- 1) game_schedules.is_recurring_content BOOLEAN NOT NULL DEFAULT false + CHECK (CONTENTS only).
--    ADD COLUMN ... NOT NULL DEFAULT false is metadata-only on PostgreSQL 11+ (no table rewrite). Existing rows stay false;
--    backfill is a separate, admin-chosen step (spec §8.2 candidate queries, §8.3 template). No automatic flagging.
-- 2) approve_schedule_request gains p_is_recurring_content BOOLEAN DEFAULT NULL (single overload kept):
--    new request: COALESCE(p, false); edit request: COALESCE(p, target's current flag if the request type is CONTENTS,
--    otherwise false). An explicit true on a non-CONTENTS request fails with the CHECK (23514) and the whole approval rolls
--    back (request stays PENDING). Old 1/2-argument calls keep working through the defaults.
-- No RLS policy, trigger, money/ledger or point change. sync_version_expenses_trigger only reacts to date changes,
-- so a flag-only UPDATE leaves PLANNED expenses untouched.
-- Re-runnable. If an older migration that redefines approve_schedule_request with the (UUID) or (UUID, JSONB) signature
-- (R109, R85, R84, R52, R33, UNOFFICIAL_SCHEDULES, all in sql/archive) is re-run later, re-run this file to remove the
-- duplicate overload.
-- Production order (spec §8.1): apply this SQL → check queries → backfill chosen ids → merge the app PR (beta) → release.bat.

BEGIN;

ALTER TABLE public.game_schedules
    ADD COLUMN IF NOT EXISTS is_recurring_content BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.game_schedules
    DROP CONSTRAINT IF EXISTS chk_game_schedules_recurring_content_type;
ALTER TABLE public.game_schedules
    ADD CONSTRAINT chk_game_schedules_recurring_content_type
    CHECK (is_recurring_content = false OR schedule_type = 'CONTENTS');

DROP FUNCTION IF EXISTS public.approve_schedule_request(UUID);
DROP FUNCTION IF EXISTS public.approve_schedule_request(UUID, JSONB);

-- Same body as sql/SCHEMA.sql (R109 + R85 + R84), plus the R155 flag.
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
    v_is_admin := (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
        OR EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin');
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

REVOKE ALL ON FUNCTION public.approve_schedule_request(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_schedule_request(UUID, JSONB, BOOLEAN) TO authenticated;

COMMIT;
