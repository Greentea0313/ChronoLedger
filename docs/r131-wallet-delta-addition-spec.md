# R131 스토어 지갑 단순 `+N` 포인트·잔액 추가 방식 명세서 (`r131-wallet-delta-addition`)

- **작성일**: 2026-12-03
- **작성자**: `Gemini 4 Carbon (High)` (`Chief Architect`)
- **상태**: 명세 확정 (`SPEC_NEEDED` 해소 → Orchestrator Run 등록 대기)
- **요구사항 ID**: `R131` (권장 Run ID: `r131-wallet-delta-addition`)
- **DB 변경 여부**: 있음 (**🐳 Docker 로컬 Supabase 검증 필수** — `public.store_point_transactions` 거래 유형 제약 확장 및 `SECURITY DEFINER` RPC `public.add_wallet_balance` 신설)
- **외부 패키지 추가 여부**: 없음
- **데스크톱 릴리스 영향**: 있음 (`src/components/wallet/**` 변경 포함 — Step 3 `main` 병합 시 `🖥️ 데스크톱 릴리스 필요` 고지 대상)

---

## 0. 배경 및 목표

- **현행 한계**:
  - 현재 스토어 지갑 관리(`src/components/wallet/store-wallet-widget.tsx`)는 최종 목표 잔액을 덮어쓰는 `adjust_wallet_balance(p_platform, p_target_balance, p_memo)` 단일 방식만 제공함.
  - Google Play 주간 리워드, Galaxy Store 출석체크/프로모션 포인트, 네이버페이 구매확정·이벤트 적립 등 소액 포인트/머니가 자주 들어올 때마다 사용자가 직접 암산(`기존 잔액 + 적립분`)하여 목표 잔액을 입력해야 하는 불편과 계산 실수 위험이 있음.
  - 클라이언트에서 단순히 화면 잔액에 `+N`을 더해 기존 `adjust_wallet_balance`를 호출하면 다중 기기 동시 조작이나 서버 자동 확정(`auto_confirm_due_expenses`)과 겹칠 때 **덮어쓰기 손실(Lost Update)** 이 발생함.
- **목표**:
  - 서버 트랜잭션 안에서 `FOR UPDATE` 행 잠금으로 현재 잔액에 양의 정수 `+N`을 원자적으로 증액하는 `SECURITY DEFINER` RPC(`public.add_wallet_balance`)를 도입함.
  - 원장(`public.store_point_transactions`) 거래 유형을 수동 추가(`MANUAL_ADD`)와 수동 오차 보정(`MANUAL_ADJUST`)으로 명확히 분리하고 내역 모달에서 시각적으로 구분함.
  - `StoreWalletWidget`의 기본 입력 탭을 `포인트/잔액 추가 (+N)`로 두어 일상 적립 입력을 단순화하되, 소멸·오차 정정을 위한 기존 `목표 잔액 맞추기` 기능도 그대로 유지함.
- **비범위 (Non-Goals)**:
  - 현금 총자산(`public.user_finances.total_asset`) 자동 차감·증액 없음(기존 `adjust_wallet_balance`와 동일하게 지갑 잔액만 변경하며, 결제 시 네이버페이 자동 충전 로직 `RECHARGE`는 무변경 유지).
  - 음수(`-N`) 직접 차감 입력 없음(포인트 소멸·차감 정정은 `목표 잔액 맞추기` 탭을 사용함).
  - 지출 결제·환불 코어 계산 모듈(`src/lib/payment-calculations.ts`) 변경 없음.

---

## 1. 확정된 제품·아키텍처 결정 (`U1`~`U4`)

### `U1` — 대상 지갑 범위 (3개 지갑 공통 적용 · 현금 총자산 비차감)
- `GOOGLE_PLAY`(`P`), `GALAXY_STORE`(`P`), `NAVER_PAY`(`원`) **3개 지갑 모두** 동일한 UI 및 RPC에서 `+N` 추가를 지원함.
- 세 지갑 모두 `public.store_wallets.current_balance`만 `+N` 증가시키며 `public.user_finances.total_asset`은 건드리지 않음.

### `U2` — 모드 전환 탭 UI 및 양수(`+N`) 추가 전용
- `StoreWalletWidget` 하단 섹션을 **2단 모드 전환 탭**으로 구성함:
  1. **`포인트/잔액 추가` (기본 활성 탭)**:
     - 양의 안전 정수(`>= 1`)만 입력받아 현재 잔액에 `+N`을 더함(`0` 이하·소수·빈 문자열 입력 거부).
     - 유효한 양수 입력 시 `현재 1,200 P → 추가 후 1,215 P`(네이버페이는 `원` 단위) 형태의 예상 잔액 미리보기를 표시해 입력 실수를 방지함.
  2. **`목표 잔액 맞추기` (보조 탭)**:
     - 기존 `adjust_wallet_balance` 동작(`>= 0` 목표 잔액 덮어쓰기)과 검증 규칙을 그대로 유지함.
- 지갑 선택 드롭다운(`adjustPlatform`, `CustomSelect`)은 두 탭이 상태를 공유하여 탭을 전환해도 선택 중인 지갑이 유지됨.
- **미적용 DB 안전 가드 (Lost Update 방지)**:
  - 운영 DB에 `MIGRATION_R131_WALLET_ADD_BALANCE.sql`이 적용되기 전 `add_wallet_balance` 호출 시 함수 미존재 오류(`PGRST202` / `42883`)가 반환되면, **절대 클라이언트 덧셈으로 `adjust_wallet_balance`를 대신 호출하지 않고** `"잔액 추가 기능 DB 마이그레이션이 아직 적용되지 않았습니다. 목표 잔액 맞추기 탭을 이용해 주세요."` 오류 안내를 표시함.

### `U3` — 원장 거래 유형 분리 (`MANUAL_ADD` / `MANUAL_ADJUST`) 및 내역 모달 배지 구분
- `public.store_point_transactions.transaction_type` 허용 값에 **`'MANUAL_ADD'`** 를 추가함(`VARCHAR(20)` 컬럼이므로 ENUM 타입 변경 없이 `CHECK` 제약만 갱신됨).
- `add_wallet_balance`는 `transaction_type = 'MANUAL_ADD'`, `amount = +p_amount`(`> 0`), `balance_after = v_new_balance`, `expense_id = NULL`로 기록함.
- `StoreWalletAdjustHistoryModal`:
  - 모달 제목을 기존 `"포인트/페이 수동 보정 내역"`에서 **`"포인트/페이 수동 내역"`** 으로 다듬고(위젯 열기 버튼 라벨은 `"수동 내역 보기"` 또는 `"수동 추가·보정 내역"`으로 표기하되 접근성·테스트 일관성 유지), `.in("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"])`로 두 유형을 통합 조회함(`VARCHAR` 조건이므로 구버전 DB에서도 쿼리 오류 없이 동작함).
  - 각 내역 행에 거래 유형 배지를 구분 표시함:
    - `MANUAL_ADD`: **`추가`** 배지 (`bg-primary/10 text-primary border-primary/25`), 우측 하단 `"추가 후 {balance_after} {unit}"`
    - `MANUAL_ADJUST`: **`보정`** 배지 (`bg-surface-2 text-content-secondary border-line-control`), 우측 하단 `"보정 후 {balance_after} {unit}"`

### `U4` — 실행 기준선 및 도메인 역할 배정
- 원격 `origin/main` 확인 결과 `R130-B`(`01c0c37`, `custom-ui-audit.test.ts` 포함) 및 데스크톱 `desktop-v0.5.7`(`4c784e0`)까지 배포·릴리스가 완료되어 로컬 `main`(`4eed0b2`)에 동기화됨.
- 따라서 `R131`은 단독 신규 Run `r131-wallet-delta-addition`(🐳)으로 진행함.
- `.agents/rules/collaboration.md` §2.1(지갑 잔액·포인트·원장 변경은 `GPT Codex` / `Gemini 4 Neon High` / `Claude Opus High` 전용)에 따라 SQL Step 1은 `GPT Codex`, UI Step 2는 `Gemini 4 Neon (High)`, 통합 리뷰 Step 3는 `Claude Opus (High)`에 배정함.

---

## 2. 데이터베이스 스키마 및 RPC 설계 (`sql/`)

### 2.1 동기화 필수 파일 (`.agents/skills/chronoledger-sql-migration/SKILL.md` 준수)
1. `sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`: `BEGIN; ... COMMIT;` 트랜잭션 래핑 및 2회 이상 재실행 멱등 보장
2. `sql/SCHEMA.sql`: `store_point_transactions` `CHECK` 제약, `adjust_wallet_balance` 탈퇴 대기 가드 보강, 신규 `add_wallet_balance` 함수 및 `REVOKE`/`GRANT` 반영
3. `sql/README.md`: 섹션 B에 마이그레이션 행 및 운영 적용 확인 쿼리(제약 정의·함수 시그니처·`prosecdef = true`·권한 확인) 추가
4. `sql/tests/TESTS.sql`: `R131-01` 롤백 스모크 테스트 블록 추가
5. `src/types/database.types.ts`: `Functions`에 `add_wallet_balance: { Args: { p_platform: string; p_amount: number; p_memo?: string | null }; Returns: number }` 추가

### 2.2 `public.store_point_transactions` 거래 유형 `CHECK` 제약 확장
기존 DB의 인라인 또는 명시적 `transaction_type` `CHECK` 제약 이름 차이에 영향받지 않도록 동적 정리 후 명시적 제약명(`store_point_transactions_transaction_type_check`)으로 재생성함:

```sql
DO $$
DECLARE
    v_con RECORD;
BEGIN
    FOR v_con IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.store_point_transactions'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%transaction_type%'
    LOOP
        EXECUTE format('ALTER TABLE public.store_point_transactions DROP CONSTRAINT IF EXISTS %I', v_con.conname);
    END LOOP;

    ALTER TABLE public.store_point_transactions
        ADD CONSTRAINT store_point_transactions_transaction_type_check
        CHECK (transaction_type IN ('USE', 'EARN', 'MANUAL_ADJUST', 'MANUAL_ADD', 'REFUND', 'RECHARGE'));
END;
$$;
```

### 2.3 신규 원자적 증액 RPC (`public.add_wallet_balance`) 및 기존 보정 가드 정렬
```sql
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

    -- 지갑 행이 아직 없는 사용자의 초기 기본 설정 보장 (chk_wallet_platform_settings 준수)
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

    -- 행 잠금 후 원자적 덧셈 수행 (동시 결제·자동확정·중복 요청과의 Lost Update 방지)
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
```

- **기존 `public.adjust_wallet_balance` 보강**:
  - 기존 시그니처(`(VARCHAR, BIGINT, TEXT) RETURNS VOID`)와 동작(`>= 0` 목표 잔액, `'MANUAL_ADJUST'`, 빈/공백 메모 시 `'수동 잔액 보정'`)은 유지하되, 함수 입구에 `IF public.account_deletion_is_pending(v_user_id) THEN RAISE EXCEPTION '계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.'; END IF;`를 명시적으로 추가해 프로젝트 RPC 보안 표준(`chronoledger-sql-migration` §2)과 일치시킴.

### 2.4 `sql/tests/TESTS.sql` 스모크 검증 시나리오 (`R131-01`)
1. **지갑 미생성 상태 첫 `+N` 추가**: 지갑 행이 없던 플랫폼에 `add_wallet_balance('GOOGLE_PLAY', 15, '주간 리워드')` 호출 시 기본 등급(`BRONZE`, `0.10`)으로 지갑이 생성되고 `current_balance = 15` 반환 및 `store_point_transactions`에 `transaction_type = 'MANUAL_ADD'`, `amount = 15`, `balance_after = 15`, `memo = '주간 리워드'`가 기록되는지 확인.
2. **연속 누적 증액 및 기본 메모**: 이어서 `add_wallet_balance('GOOGLE_PLAY', 35, '   ')` 호출 시 `current_balance = 50`으로 누적되고 빈 공백 메모가 `'수동 포인트 추가'`로 정규화되는지 확인.
3. **네이버페이(`NAVER_PAY`) 추가 및 `total_asset` 불변성 검증**: 사용자 `user_finances.total_asset`이 `100,000`원일 때 `add_wallet_balance('NAVER_PAY', 3000, NULL)` 호출 시 네이버페이 잔액만 `+3,000`원 증가(`memo = '수동 잔액 추가'`)하고 **`user_finances.total_asset`은 `100,000`원 그대로 불변**임을 단언함.
4. **입력·권한·계정삭제 대기 차단**:
   - `anon` 호출 시 권한 거부(`insufficient_privilege`), `auth.uid() IS NULL` 시 거부 확인.
   - `p_amount = 0`, `p_amount = -10`, `p_amount = NULL`, 잘못된 `p_platform` 전달 시 예외 발생 및 잔액 무변경 확인.
   - 계정 삭제 대기(`account_deletion_requests` `PENDING`) 상태에서 `add_wallet_balance` 및 `adjust_wallet_balance` 호출 시 차단 확인.
   - 사용자 A의 호출이 사용자 B의 지갑 잔액과 원장에 영향을 주지 않음을 확인.

---

## 3. 프론트엔드 상세 설계 (`src/components/wallet/`)

### 3.1 `StoreWalletWidget` (`src/components/wallet/store-wallet-widget.tsx`)
1. **섹션 헤더 및 내역 버튼**:
   - 섹션 제목: `"지갑 잔액 추가 · 보정"`
   - 우측 상단 버튼: `"수동 내역 보기"` (`History` 아이콘 포함, 클릭 시 `StoreWalletAdjustHistoryModal` 열기).
2. **모드 전환 탭 (`mode: "add" | "adjust"`, 초기값 `"add"`)**:
   - 접근성 `role="tablist"` + 2개 `role="tab"` 버튼(`aria-selected`):
     - 탭 1 (기본): **`포인트/잔액 추가`**
     - 탭 2: **`목표 잔액 맞추기`**
   - 가챠노트 시맨틱 토큰 스타일(`bg-surface-2 p-1 rounded-md border border-line`, 활성 탭 `bg-primary text-primary-foreground font-semibold`, 비활성 탭 `text-content-secondary hover:text-content`) 적용.
   - **`R130B-3` 준수**: `custom-ui-audit.test.ts`가 금지하는 네이티브 `<select>`, 노출 특수 `<input>`, `alert`/`confirm` 사용 절대 금지(`CustomSelect`, `Input`, `Button`만 사용).
3. **탭별 입력·검증·실행 흐름**:
   - **공통 지갑 선택 (`id="adjust-platform"`, 라벨 `"지갑"`)**: `GOOGLE_PLAY`, `GALAXY_STORE`, `NAVER_PAY` (`CustomSelect`).
   - **`mode === "add"` (`포인트/잔액 추가`)**:
     - 수량 입력(`id="add-amount"`): 라벨은 `NAVER_PAY`일 때 `"추가할 금액 (원)"`, 그 외 `"추가할 포인트 (P)"`; 플레이스홀더는 `"예: 1000"` / `"예: 15"`; `min={1}`, `step={1}`, `inputMode="numeric"`.
     - 클라이언트 검증: `addAmount.trim() === ""` 이거나 `!Number.isSafeInteger(parsed)` 이거나 `parsed < 1`이면 `"추가할 포인트(또는 금액)는 1 이상의 정수로 입력해 주세요."` 오류 메시지 표시.
     - 실시간 미리보기 문구(`data-testid="wallet-add-preview"`): 입력값이 1 이상의 안전 정수일 때 `"현재 {current.toLocaleString()} {unit} → 추가 후 {(current + parsed).toLocaleString()} {unit}"` 표시(미입력 시에는 `"현재 잔액: {current.toLocaleString()} {unit}"` 표시).
     - 메모 입력(`id="add-memo"`, 라벨 `"메모 (선택)"`): 플레이스홀더 `NAVER_PAY`는 `"예: 구매확정 적립, 이벤트 머니"`, 스토어는 `"예: 주간 리워드, 출석체크 적립"`.
     - 제출 버튼: `NAVER_PAY`면 `"잔액 추가"`, 스토어면 `"포인트 추가"` (`disabled={isSaving || !isOnline}`).
     - RPC 호출: `supabase.rpc("add_wallet_balance", { p_platform: adjustPlatform, p_amount: parsed, p_memo: addMemo.trim() || null })`.
     - 성공 시 `addAmount`/`addMemo` 초기화, `load()` 및 `onChanged?.()` 호출, 상태 메시지 `"{플랫폼명}에 {parsed.toLocaleString()} {unit}을(를) 추가했습니다."`(또는 간결한 성공 문구) 표시.
     - 미적용 RPC 오류(`PGRST202` / `42883` 또는 메시지에 `add_wallet_balance` 포함) 시 `U2`의 마이그레이션 미적용 안내 문구를 표시하고 중단함.
   - **`mode === "adjust"` (`목표 잔액 맞추기`)**:
     - 기존 `targetBalance` (`id="adjust-target"`, 라벨 `"목표 잔액 (P)"` / `"목표 잔액 (원)"`), `adjustMemo` (`id="adjust-memo"`), `"잔액 보정"` 버튼 및 `adjust_wallet_balance` RPC 호출 흐름을 그대로 유지함.

### 3.2 `StoreWalletAdjustHistoryModal` (`src/components/wallet/store-wallet-adjust-history-modal.tsx`)
1. **모달 헤더**:
   - `DialogTitle`: **`포인트/페이 수동 내역`**
   - `DialogDescription`: `"지갑에서 직접 추가하거나 목표 잔액으로 보정한 내역을 확인합니다. (5개 단위 페이지)"`
2. **조회 쿼리**:
   - `.from("store_point_transactions").select("id, platform, transaction_type, amount, balance_after, memo, created_at").eq("user_id", user.id).in("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"]).order("created_at", { ascending: false })` (플랫폼 필터 동일 유지).
3. **행 배지 및 문구 구분**:
   - 플랫폼 배지 옆에 거래 유형 배지 렌더링:
     - `record.transaction_type === "MANUAL_ADD"`: **`추가`** (`px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-primary/10 text-primary border-primary/25`)
     - `record.transaction_type === "MANUAL_ADJUST"`: **`보정`** (`px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-surface-2 text-content-secondary border-line-control`)
   - 사유 기본값 폴백: `record.memo || (record.transaction_type === "MANUAL_ADD" ? (meta.unit === "원" ? "수동 잔액 추가" : "수동 포인트 추가") : "수동 잔액 보정")`
   - 우측 잔액 보조 문구: `record.transaction_type === "MANUAL_ADD"`이면 `"추가 후 {balance_after} {unit}"`, 그 외 `"보정 후 {balance_after} {unit}"`.
   - 빈 상태 안내 문구도 `"수동 추가·보정 내역이 없습니다."`로 자연스럽게 갱신함.

---

## 4. 인수 기준 (`Acceptance Criteria`)

- **`131-1` (스키마·제약·멱등성 🐳)**: `MIGRATION_R131_WALLET_ADD_BALANCE.sql`과 `SCHEMA.sql`이 일치하며, 임시 로컬 Supabase에서 업그레이드 경로(기준 `SCHEMA.sql` → 마이그레이션 2회 연속 적용 → `SEED` → `TESTS.sql`)와 신규 설치 경로(신규 `SCHEMA.sql` → `SEED` → `TESTS.sql`) 모두 오류 없이 통과함.
- **`131-2` (원자적 증액·자산 불변·보안 격리 🐳)**: `public.add_wallet_balance`가 `SECURITY DEFINER` + `FOR UPDATE` 잠금으로 3개 지갑(`GOOGLE_PLAY`, `GALAXY_STORE`, `NAVER_PAY`) 잔액을 정확히 `+N` 증액하고 `MANUAL_ADD` 원장을 남기며, `user_finances.total_asset`을 변경하지 않고, 미인증·`<= 0` 입력·타 사용자·계정 삭제 대기 호출을 차단함을 `TESTS.sql`(`R131-01`)로 검증함.
- **`131-3` (2단 모드 전환 UI 및 예상 잔액 미리보기)**: `StoreWalletWidget`이 기본 탭 `포인트/잔액 추가`에서 3개 지갑 `+N` 추가(`>= 1` 정수 검증, 현재→추가 후 예상 잔액 미리보기, 오프라인 차단)를 수행하고, `목표 잔액 맞추기` 탭 전환 시 기존 `adjust_wallet_balance`(`>= 0`) 동작이 회귀 없이 유지됨을 단위 테스트로 검증함.
- **`131-4` (미적용 RPC 안전 가드)**: `add_wallet_balance`가 미적용(`PGRST202`/`42883`) 오류를 반환할 때 `adjust_wallet_balance`로 임의 폴백하지 않고 안내 메시지를 노출함을 단위 테스트로 검증함.
- **`131-5` (수동 내역 모달 통합 조회 및 배지 구분)**: `StoreWalletAdjustHistoryModal`(`포인트/페이 수동 내역`)이 `MANUAL_ADD`와 `MANUAL_ADJUST`를 함께 조회하고 각각 `[추가]`/`추가 후 ...`와 `[보정]`/`보정 후 ...`로 구분 렌더링함을 단위 테스트로 검증함.
- **`131-6` (커스텀 UI 감사 무결성)**: `custom-ui-audit.test.ts`(`R130B-3`)를 포함한 전체 Vitest, `npx tsc --noEmit`, `npm run lint`, `npm run build`(`check-public-pages` 및 CSP 주입 포함) 전 항목이 통과함.

---

## 5. 권장 Run 단계 및 모델 배정 (`r131-wallet-delta-addition`, 🐳)

- **격리 워크트리**: `.worktrees/r131-wallet-delta-addition` (브랜치 `collab/r131-wallet-delta-addition`, `New-CollaborationRun.ps1`로 생성)
- **로컬 DB 게이트**: **필수 (`🐳`)**

| Step | 역할 | 담당 모델 (Level) 및 대체 체인 | 수행 범위 | 검증 게이트 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | `Maker (SQL·RPC·Types 🐳)` | **`GPT Codex`** *(Fallback 1: `Gemini 4 Neon (High — 도구에서 High 선택)` / `Claude Opus (High — 도구에서 High 선택)`)* | `sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`(`R131-01`), `src/types/database.types.ts` 동기화 | 🐳 임시 로컬 Supabase 업그레이드(마이그레이션 2회)·신규 2경로 + `TESTS.sql` 전체 PASS, `npx tsc --noEmit` |
| **2** | `Maker (Wallet UI·Tests)` | **`Gemini 4 Neon (`High` — 도구에서 High 선택)`** *(Fallback 1: `Claude Opus (High — 도구에서 High 선택)`, Fallback 2: `GPT Codex` — 포인트·지갑 도메인 소유 규칙 §2.1 적용)* | `src/components/wallet/store-wallet-widget.tsx`·`.test.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.tsx`(+ 신규 `.test.tsx`) 구현 (`sql/**` 및 `payment-calculations.ts` 수정 금지) | `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(`custom-ui-audit` 포함), `npm run build` |
| **3** | `Reviewer & Gatekeeper (🐳)` | **`Claude Opus (`High` — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon (High — 도구에서 High 선택)`)* | Base ↔ Target 통합 정적 리뷰(`review.json`), 🐳 로컬 DB 2경로 재검증 및 전체 테스트·빌드(`test.json`), 통과 시 `main` 병합·운영 문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | `validate_collaboration_artifact.py` 통과, 차단 결함 0건, 🐳 DB 게이트 + 빌드 통과 |
| **4** | `사용자 (운영 반영)` | **사용자** | ① 운영 Supabase SQL Editor에 `MIGRATION_R131_WALLET_ADD_BALANCE.sql` 적용 및 `sql/README.md` 확인 쿼리 실행 → ② `git push origin main` 웹 배포 → ③ 루트 `release.bat` 데스크톱 설치본 릴리스 → ④ `+N` 추가 및 내역 배지 동작 확인 | 운영 확인 쿼리 일치 및 실기기 동작 확인 |
