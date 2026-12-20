-- R151 N2 follow-up: the admin submission notice counts today's (KST) submissions instead of the PENDING total,
-- so approving/rejecting/answering never leaves a stale "pending N" number, and pins created_at on non-admin
-- schedule/character/game request inserts (feedback is already pinned) so a backdated row cannot hide the notice.
-- Notify triggers, kind constraint and bundling are unchanged. Run after MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql
-- (re-run this file if R151 is re-applied later: R151 redefines the notify function with the old wording). Safe to reapply.
-- Decision: docs/spec/revisions_and_decisions.md "R151 후속 N2" (2026-12-20).
BEGIN;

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
            UNION
            SELECT pu.id FROM public.users pu WHERE pu.role = 'admin'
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

-- R151 N2 (PR #50 review P3): the admin notice counts today's submissions by created_at, so non-admin inserts
-- must not backdate it. Same admin rule as enforce_daily_feedback_request_limit(), which already pins feedback.
CREATE OR REPLACE FUNCTION public.pin_request_created_at()
RETURNS TRIGGER AS $$
BEGIN
    IF coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
       OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.user_id AND u.role = 'admin') THEN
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

COMMIT;
