-- R137: allow post-payment game and pickup reassignment without touching ledger fields.
-- Re-runnable: remove the legacy 5-argument signature before creating one canonical 8-argument RPC.
BEGIN;

-- R137: confirmed-expense metadata and game/pickup links are edited atomically.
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

REVOKE ALL ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) TO authenticated;

COMMIT;
