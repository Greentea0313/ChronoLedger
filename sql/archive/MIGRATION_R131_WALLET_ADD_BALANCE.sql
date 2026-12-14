BEGIN;

DO $$
DECLARE
    v_constraint RECORD;
BEGIN
    FOR v_constraint IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.store_point_transactions'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%transaction_type%'
    LOOP
        EXECUTE format(
            'ALTER TABLE public.store_point_transactions DROP CONSTRAINT IF EXISTS %I',
            v_constraint.conname
        );
    END LOOP;

    ALTER TABLE public.store_point_transactions
        ADD CONSTRAINT store_point_transactions_transaction_type_check
        CHECK (transaction_type IN ('USE', 'EARN', 'MANUAL_ADJUST', 'MANUAL_ADD', 'REFUND', 'RECHARGE'));
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_wallet_balance(
    p_platform VARCHAR(30),
    p_target_balance BIGINT,
    p_memo TEXT
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_diff BIGINT;
    v_current BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;
    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY')
       OR p_target_balance IS NULL OR p_target_balance < 0 THEN
        RAISE EXCEPTION '플랫폼 또는 목표 잔액이 올바르지 않습니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
    VALUES (v_user_id, p_platform,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL' ELSE NULL END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END)
    ON CONFLICT (user_id, platform) DO NOTHING;
    SELECT current_balance INTO v_current
    FROM public.store_wallets
    WHERE user_id = v_user_id AND platform = p_platform FOR UPDATE;

    v_diff := p_target_balance - v_current;

    INSERT INTO public.store_wallets(user_id, platform, current_balance, user_tier, earn_rate, updated_at)
    VALUES (v_user_id, p_platform, p_target_balance,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL' ELSE NULL END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END, NOW())
    ON CONFLICT (user_id, platform)
    DO UPDATE SET current_balance = p_target_balance, updated_at = NOW();

    INSERT INTO public.store_point_transactions(user_id, platform, transaction_type, amount, balance_after, memo)
    VALUES (v_user_id, p_platform, 'MANUAL_ADJUST', v_diff, p_target_balance, coalesce(p_memo, '수동 잔액 보정'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.add_wallet_balance(
    p_platform VARCHAR(30),
    p_amount BIGINT,
    p_memo TEXT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_current BIGINT;
    v_new_balance BIGINT;
    v_default_memo TEXT;
    v_memo TEXT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    IF public.account_deletion_is_pending(v_user_id) THEN
        RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.';
    END IF;

    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE', 'NAVER_PAY') THEN
        RAISE EXCEPTION '플랫폼이 올바르지 않습니다.';
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION '추가할 포인트 또는 금액은 1 이상의 정수여야 합니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
    VALUES (
        v_user_id,
        p_platform,
        CASE
            WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE'
            WHEN p_platform = 'GALAXY_STORE' THEN 'GENERAL'
            ELSE NULL
        END,
        CASE WHEN p_platform = 'NAVER_PAY' THEN 0.00 ELSE 0.10 END
    )
    ON CONFLICT (user_id, platform) DO NOTHING;

    SELECT current_balance INTO v_current
    FROM public.store_wallets
    WHERE user_id = v_user_id AND platform = p_platform
    FOR UPDATE;

    v_new_balance := COALESCE(v_current, 0) + p_amount;

    UPDATE public.store_wallets
    SET current_balance = v_new_balance,
        updated_at = NOW()
    WHERE user_id = v_user_id AND platform = p_platform;

    v_default_memo := CASE
        WHEN p_platform = 'NAVER_PAY' THEN '수동 잔액 추가'
        ELSE '수동 포인트 추가'
    END;
    v_memo := COALESCE(NULLIF(btrim(p_memo), ''), v_default_memo);

    INSERT INTO public.store_point_transactions(
        user_id, platform, transaction_type, amount, balance_after, memo
    )
    VALUES (
        v_user_id, p_platform, 'MANUAL_ADD', p_amount, v_new_balance, v_memo
    );

    RETURN v_new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.add_wallet_balance(VARCHAR, BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_wallet_balance(VARCHAR, BIGINT, TEXT) TO authenticated;

COMMIT;
