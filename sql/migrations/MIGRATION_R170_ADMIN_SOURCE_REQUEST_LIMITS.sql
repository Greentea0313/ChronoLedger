-- R170: single admin source. Admin = JWT app_metadata.role = 'admin' (auth.users.raw_app_meta_data.role), read only
--       through public.is_admin(). public.users.role becomes a read-only copy kept in sync by triggers.
-- R171: cap on PENDING game/schedule/character requests per user.
-- Decisions: docs/spec/revisions_and_decisions.md (R170·R171). Requires R146, R151B, R155, R164, R169, R179.
-- Re-runnable. Any unexpected admin check left behind aborts and rolls back the whole file.
-- The admin must sign out and in once afterwards so the login token carries app_metadata.role.

BEGIN;

-- 1. The only admin check.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$ LANGUAGE sql STABLE SET search_path = public;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- 2. Accounts that are admin by either old source stay admin in both (nobody gains or loses the role).
DO $$
DECLARE
    v_to_auth INTEGER;
    v_to_profile INTEGER;
BEGIN
    UPDATE auth.users au
    SET raw_app_meta_data = coalesce(au.raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
    FROM public.users u
    WHERE u.id = au.id AND u.role = 'admin' AND au.raw_app_meta_data ->> 'role' IS DISTINCT FROM 'admin';
    GET DIAGNOSTICS v_to_auth = ROW_COUNT;

    UPDATE public.users u
    SET role = 'admin'
    FROM auth.users au
    WHERE au.id = u.id AND au.raw_app_meta_data ->> 'role' = 'admin' AND u.role <> 'admin';
    GET DIAGNOSTICS v_to_profile = ROW_COUNT;

    RAISE NOTICE 'R170 admin backfill: app_metadata %, users.role %', v_to_auth, v_to_profile;
END $$;

-- 3. users.role is a copy: inserts are aligned, updates that differ from app_metadata are rejected, app_metadata changes follow.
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

-- 4. RLS policies (roles and commands unchanged).
ALTER POLICY "Admin manage game characters" ON public.game_characters
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admin manage classification icons" ON public.game_classification_icons
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admin manage character requests" ON public.character_requests
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins manage all feedback requests" ON public.feedback_requests
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Allow admin manage games" ON public.games
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admins insert game assets" ON storage.objects
    WITH CHECK (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    );

ALTER POLICY "Admins update game assets" ON storage.objects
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

ALTER POLICY "Admins delete game assets" ON storage.objects
    USING (
        bucket_id = 'game-assets'
        AND (SELECT public.is_admin())
        AND position('..' IN name) = 0
        AND (((storage.foldername(name))[1] = 'games' AND array_length(storage.foldername(name), 1) = 1 AND name ~ '^games/[0-9a-f]{64}\.webp$')
             OR ((storage.foldername(name))[1] = 'characters' AND array_length(storage.foldername(name), 1) = 2 AND name ~ '^characters/[0-9a-f-]{36}/[0-9a-f]{64}\.webp$'))
    );

ALTER POLICY "Admin manage game requests" ON public.game_requests
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Allow admin manage schedules" ON public.game_schedules
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

ALTER POLICY "Admin manage requests" ON public.schedule_requests
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- 5. Function bodies: replace only the admin expressions in whatever body is deployed, so unrelated changes survive.
DO $$
DECLARE
    v_jwt CONSTANT TEXT := $re$(?:coalesce\(\(auth\.jwt\(\) -> 'app_metadata' ->> 'role'\) = 'admin', false\)|\(\(auth\.jwt\(\) -> 'app_metadata' ->> 'role'\) = 'admin'\)|\(auth\.jwt\(\) -> 'app_metadata' ->> 'role' = 'admin'\))$re$;
    v_profile CONSTANT TEXT := $re$\s+OR EXISTS \(SELECT 1 FROM public\.users (?:u )?WHERE (?:u\.)?id = (?:auth\.uid\(\)|NEW\.user_id) AND (?:u\.)?role = 'admin'\)$re$;
    v_fn RECORD;
    v_old TEXT;
    v_new TEXT;
    v_left TEXT;
BEGIN
    FOR v_fn IN
        SELECT p.oid, p.proname FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'
          AND p.proname <> 'is_admin' AND p.prosrc LIKE '%''admin''%'
        ORDER BY p.oid
    LOOP
        v_old := pg_get_functiondef(v_fn.oid);
        v_new := regexp_replace(v_old, v_jwt || v_profile, 'public.is_admin()', 'g');
        v_new := regexp_replace(v_new, v_jwt, 'public.is_admin()', 'g');
        -- Account classification (not the caller): app_metadata only.
        v_new := replace(v_new, $t$coalesce(u.role = 'admin' OR u.usage_analytics_opt_out, false)$t$, 'coalesce(u.usage_analytics_opt_out, false)');
        v_new := replace(v_new, $t$pu.role = 'admin' OR au.raw_app_meta_data ->> 'role' = 'admin'$t$, $t$au.raw_app_meta_data ->> 'role' = 'admin'$t$);
        v_new := regexp_replace(v_new, $re$\s+UNION\s+SELECT pu\.id FROM public\.users pu WHERE pu\.role = 'admin'$re$, '', 'g');
        IF v_new <> v_old THEN
            EXECUTE v_new;
            RAISE NOTICE 'R170 updated function: %', v_fn.proname;
        END IF;
    END LOOP;

    SELECT string_agg(x.name, ', ') INTO v_left FROM (
        SELECT 'function ' || p.proname AS name FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f' AND p.prosrc LIKE '%''admin''%'
          -- Allowed: is_admin() itself, the users.role copy, and account classification by raw_app_meta_data.
          AND (p.proname NOT IN ('is_admin', 'prevent_users_role_self_change', 'sync_users_role_from_auth',
                                'notify_admins_of_request_submission', 'get_admin_user_stats', 'get_admin_usage_stats')
               OR p.prosrc ~ $re$\mrole\M\s*=\s*'admin'$re$)
        UNION ALL
        SELECT 'policy ' || pp.policyname FROM pg_policies pp
        WHERE pp.schemaname IN ('public', 'storage')
          AND coalesce(pp.qual, '') || coalesce(pp.with_check, '') LIKE '%''admin''%'
    ) x;
    IF v_left IS NOT NULL THEN
        RAISE EXCEPTION 'R170: admin checks outside is_admin() remain: %', v_left;
    END IF;
END $$;

-- 6. R171 pending request limits. TG_ARGV: limit, request label used in the message.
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

INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R170_ADMIN_SOURCE_REQUEST_LIMITS');

COMMIT;
