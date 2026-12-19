-- R151: notify admins when a user submits a schedule/character/game request or feedback. Safe to reapply.
-- Spec: docs/r151-admin-request-notification-spec.md (D1-A daily bundle per admin, D2-B no toggle: admins always receive it).
BEGIN;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_kind_check CHECK (
        kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1', 'EXPENSE_DUE_TODAY', 'EXPENSE_AUTO_CONFIRMED', 'GAME_BUDGET_80', 'GAME_BUDGET_100', 'MONTHLY_REPORT', 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'FEEDBACK_ANSWERED', 'GALAXY_STORE_ATTENDANCE', 'ADMIN_REQUEST_SUBMITTED')
    );

-- One row per admin per KST day (bundle key = fixed source_id + scheduled_for). Later submissions on the
-- same day refresh the pending counts and mark the row unread again. The refresh keeps push_status, so
-- claim_pending_push_notifications never picks the row again (the statement-level webhook still fires, but finds
-- nothing new) and an admin gets at most one push per day. Titles, contents and submitter identity are never included.
CREATE OR REPLACE FUNCTION public.notify_admins_of_request_submission()
RETURNS TRIGGER AS $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_schedule INTEGER;
    v_character INTEGER;
    v_game INTEGER;
    v_feedback INTEGER;
    v_total INTEGER;
    v_parts TEXT[] := ARRAY[]::TEXT[];
BEGIN
    -- A notification failure must never block the user's submission.
    BEGIN
        SELECT count(*) INTO v_schedule FROM public.schedule_requests WHERE request_status = 'PENDING';
        SELECT count(*) INTO v_character FROM public.character_requests WHERE request_status = 'PENDING';
        SELECT count(*) INTO v_game FROM public.game_requests WHERE request_status = 'PENDING';
        SELECT count(*) INTO v_feedback FROM public.feedback_requests WHERE request_status = 'PENDING';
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
            '새 요청·건의가 접수되었습니다 (대기 ' || v_total::text || '건)',
            '대기 중: ' || array_to_string(v_parts, ' · ') || '. 요청 관리에서 확인하세요.',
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

COMMIT;
