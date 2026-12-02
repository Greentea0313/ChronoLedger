# R129 내 구독 게임 정렬 순서 DB 영구 저장 명세서 (`r129-user-game-sort-order`)

- **작성일**: 2026-12-02
- **작성자**: `Gemini 4 Carbon (High)` (`Chief Architect`)
- **상태**: 명세 확정 (`SPEC_NEEDED` 해소 → Orchestrator Run 등록 대기)
- **요구사항 ID**: `R129` (권장 Run ID: `r129-user-game-sort-order`)
- **DB 변경 여부**: 있음 (**🐳 Docker 로컬 Supabase 검증 필수** — `public.user_games.sort_order` 컬럼 및 `public.reorder_user_games` RPC 추가)
- **데스크톱 릴리스 영향**: 있음 (`src/**` 런타임 코드 변경 포함 — Step 3 `main` 병합 시 `🖥️ 데스크톱 릴리스 필요` 안내 대상)

---

## 0. 배경 및 목표

- **현행 한계**:
  - 내 구독 게임 정렬 순서가 브라우저 `localStorage`(`gachanote:game-order:<userId>`)에만 저장됨(`src/lib/game-order-storage.ts`).
  - 로그아웃 시 `clearUserGameOrderStorage(userId)`가 호출되어 정렬 순서가 초기화되며, 웹 브라우저·모바일 PWA·Windows 데스크톱 앱(Tauri) 간에 순서가 동기화되지 않음.
  - 캐릭터 화면(`/dashboard/characters`)의 구독 게임 가로 막대는 `name.localeCompare("ko")` 고정 가나다순, 지출 화면(`/dashboard/expenses`)의 게임별 월 예산 목록은 DB 임의 조회 순서를 사용하여 화면마다 구독 게임 순서가 어긋남.
- **목표**:
  - `public.user_games` 테이블에 사용자별 정렬 순서(`sort_order`)를 영구 저장하고 원자적 일괄 갱신 RPC(`public.reorder_user_games`)를 도입함.
  - 기존 `localStorage`에만 순서가 저장되어 있던 계정은 첫 조회 시 조건부 1회 자동 이관하여 기존 사용자 설정을 보존함.
  - 구독 게임을 표시하는 주요 화면 4곳의 정렬 기준을 단일 규칙으로 통일함.
- **비범위 (Non-Goals)**:
  - 비로그인 게스트 모드의 전체 카탈로그(`public.games`) 정렬 변경 없음(기존 가나다순 유지).
  - 지출 화면의 게임별 확정 지출 통계 차트(`gameStatsData`, 금액 내림차순) 및 정기 구독 템플릿 목록(`sortedTemplates`) 정렬 규칙 변경 없음.
  - 코어 도메인 계산 모듈(`src/lib/payment-calculations.ts`, `src/lib/budget-calculations.ts`, `src/lib/subscription-sync.ts`) 수정 없음(`calculateGameBudgetUsage`는 이미 입력 `budgets` 배열 순서를 보존함).

---

## 1. 확정된 제품·설계 결정 (`U1`~`U3` 및 아키텍처 결정)

### `U1` — 화면 적용 범위 (구독 게임 주요 화면 4곳 통일)
- 다음 4곳 모두 동일한 구독 게임 정렬 규칙(지정 `sort_order` 오름차순 우선 → 미지정 `sort_order IS NULL` 게임은 뒤에 한국어 가나다순 `localeCompare("ko")`)을 따름:
  1. **내 게임 (`/dashboard/games`)**: 구독 게임 카드 그리드(`sortedUserGames`) 및 위/아래 순서 이동 조작점.
  2. **대시보드 (`/dashboard`)**: 달력 상단 게임 필터 드롭다운(`gameFilterOptions`) 및 날짜 타일 내 게임 아이콘 노출 순서(`dayIcons`).
  3. **캐릭터 (`/dashboard/characters`)**: 로그인 사용자의 상단 구독 게임 선택 가로 막대(`games` 상태 배열).
  4. **지출 (`/dashboard/expenses`)**: 게임별 월 예산 사용 현황 목록(`gameBudgets` → `calculateGameBudgetUsage` 입력 배열).

### `U2` — 기존 `localStorage` 자동 이관 및 로컬 캐시 병행
- **단일 진실 공급원 (SSOT)**: 마이그레이션이 적용된 DB에서는 `public.user_games.sort_order`가 진실 공급원임.
- **기존 계정 1회 자동 이관**:
  - 조회된 `user_games` 행이 1개 이상이고 **모든 행의 `sort_order`가 `NULL`** 이며, 현재 기기 `localStorage`(`gachanote:game-order:<userId>`)에 현재 구독 `game_id`와 1개 이상 교집합을 갖는 순서 배열이 존재할 때만 `sortByGameOrder`로 전체 현재 구독 게임 ID 순서를 확정하여 `reorder_user_games` RPC를 백그라운드에서 1회 호출함.
  - 조회된 행 중 **단 1개라도 `sort_order IS NOT NULL`** 이면 이미 DB에 정렬 순서가 존재하는 계정이므로 로컬 값으로 덮어쓰지 않고 DB 순서로 로컬 캐시(`saveGameOrder`)를 갱신함.
- **로컬 캐시 역할 유지**:
  - `localStorage`(`gachanote:game-order:<userId>`)는 초기 렌더 깜빡임 완화 및 마이그레이션 미적용 DB 폴백용 캐시로 병행 유지함.
  - 로그아웃·계정 탈퇴 시 공용 기기 개인정보 잔류 방지를 위해 기존 `clearUserGameOrderStorage(userId)` 정리는 그대로 유지함(재로그인 시 DB `sort_order`에서 즉시 복원됨).

### `U3` — 신규 구독 게임 배치 위치 및 초기 온보딩 순서
- **추가 구독 (`GameSelectModal` 등)**:
  - 이미 구독 순서를 지정한 상태에서 새 게임을 추가 구독하면 `sort_order` 미지정(`NULL`)으로 삽입됨.
  - 정렬 규칙(`sort_order ASC NULLS LAST, name COLLATE "ko"`)에 따라 기존 지정 게임 목록의 **맨 뒤**(미지정 신규 게임이 여러 개면 그들끼리 가나다순)에 자동 배치됨.
  - 구독 취소 후 동일 게임을 재구독할 때도 예전 로컬 캐시 위치로 끼어들지 않고 맨 뒤에 배치되도록, DB 순서 로드 및 구독 취소 시 로컬 캐시에서도 유효 순서만 유지함.
- **초기 온보딩 일괄 구독 (`GameOnboardingModal`)**:
  - 구독 게임이 0개인 상태에서 온보딩 모달로 일괄 등록할 때는 사용자가 보고 선택한 카탈로그 순서대로 `sort_order: index + 1`(`1..N`)을 함께 `upsert`하여 초기 순서를 DB에 반영함.

### `A1` — DB 갱신 아키텍처 (`SECURITY INVOKER` 원자적 RPC 채택)
- 기존 `public.reorder_favorite_characters`(`sql/SCHEMA.sql:495`) 및 `public.reorder_character_presets`(`sql/SCHEMA.sql:668`)와 동일한 **`SECURITY INVOKER`** + `unnest(p_game_ids) WITH ORDINALITY` 단일 `UPDATE` 패턴으로 `public.reorder_user_games(p_game_ids UUID[])`를 구현함.
- **채택 근거**:
  - 클라이언트에서 N개 행을 개별 `UPDATE`하면 네트워크 왕복 N회 및 부분 실패 시 중복/불연속 순서가 발생함.
  - `SECURITY DEFINER` 대신 **`SECURITY INVOKER`** 를 사용하므로 `public.user_games`의 기존 RLS(`"Manage own user_games"`)와 계정 삭제 대기 차단 RESTRICTIVE 정책(`"Block writes when account deletion pending on user_games"` 등)이 우회 없이 그대로 강제되어 권한 상승 위험이 없음.
  - `src/lib/export-format.ts`의 `user_games` 백업 정의는 전체 열(`*`)을 내보내므로 `sort_order` 컬럼 추가 시 JSON 데이터 내보내기에 자동 포함됨.

---

## 2. 데이터베이스 스키마 및 RPC 설계 (`sql/`)

### 2.1 마이그레이션 파일 및 동기화 대상
- **신규 마이그레이션**: `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql` (2회 이상 재실행 시 완전히 멱등해야 함)
- **동기화 필수 파일** (`.agents/skills/chronoledger-sql-migration/SKILL.md` 준수):
  - `sql/SCHEMA.sql`: `public.user_games` 테이블 정의, 인덱스, `public.reorder_user_games` 함수 및 권한(`REVOKE`/`GRANT`) 반영
  - `sql/README.md`: 마이그레이션 목록 등록 및 운영 적용 후 확인 쿼리(컬럼·제약·인덱스·RPC 존재 및 `prosecdef = false` 확인) 추가
  - `sql/tests/TESTS.sql`: `R129-01` 스모크 테스트 블록 추가
  - `src/types/database.types.ts`: `public.user_games` Row/Insert/Update 타입에 `sort_order: number | null` (`Insert`/`Update`는 `sort_order?: number | null`) 및 `Functions.reorder_user_games` 시그니처 반영

### 2.2 테이블 변경 및 인덱스 (`public.user_games`)
```sql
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
```

### 2.3 정렬 일괄 갱신 RPC (`public.reorder_user_games`)
```sql
CREATE OR REPLACE FUNCTION public.reorder_user_games(
    p_game_ids UUID[]
)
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
        RAISE EXCEPTION '구독 게임 목록이 필요합니다.'
            USING ERRCODE = '22023';
    END IF;

    IF array_position(p_game_ids, NULL) IS NOT NULL THEN
        RAISE EXCEPTION '구독 게임 목록에 빈 항목을 포함할 수 없습니다.'
            USING ERRCODE = '22023';
    END IF;

    IF cardinality(p_game_ids) <> (
        SELECT COUNT(DISTINCT item.game_id)
        FROM unnest(p_game_ids) AS item(game_id)
    ) THEN
        RAISE EXCEPTION '중복된 게임 ID는 허용되지 않습니다.'
            USING ERRCODE = '22023';
    END IF;

    -- 동일 사용자의 동시 순서 변경 직렬화 (집계와 분리해 PK 순 잠금)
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
        RAISE EXCEPTION '구독 게임 목록이 현재 상태와 일치하지 않습니다.'
            USING ERRCODE = '40001';
    END IF;

    UPDATE public.user_games ug
    SET sort_order = ordered.sort_order::integer,
        updated_at = NOW()
    FROM unnest(p_game_ids) WITH ORDINALITY AS ordered(game_id, sort_order)
    WHERE ug.user_id = v_user_id
      AND ug.game_id = ordered.game_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_user_games(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_user_games(UUID[]) TO authenticated;
```

### 2.4 `sql/tests/TESTS.sql` 스모크 검증 시나리오 (`R129-01`)
1. **정상 일괄 정렬**: 사용자 A가 구독 중인 게임 3개(`[G1, G2, G3]`)에 대해 `reorder_user_games(ARRAY[G3, G1, G2])` 호출 시 `sort_order`가 각각 `G3=1, G1=2, G2=3`으로 저장되고 `updated_at`이 갱신되는지 확인.
2. **빈 구독 목록(`{}`) 허용**: 구독 게임이 0개인 사용자가 `ARRAY[]::UUID[]`를 전달하면 오류 없이 통과하는지 확인.
3. **입력 검증 차단**:
   - 미인증(`anon` 또는 `request.jwt.claim.sub` 해제) 호출 시 거부(`42501` 또는 권한 거부) 확인.
   - `NULL` 배열, 배열 내 `NULL` 원소, 중복 게임 ID(`[G1, G1, G2]`) 전달 시 `22023` 오류 확인.
   - 누락된 구독 게임(`[G1, G2]`) 또는 타 사용자만 구독 중인 게임/미구독 게임 포함 시 `40001` 오류 및 기존 `sort_order` 무변경 확인.
4. **교차 사용자 격리 및 제약 검증**:
   - 사용자 A의 `reorder_user_games` 실행이 사용자 B의 `user_games.sort_order`에 전혀 영향을 주지 않음을 확인.
   - `sort_order = 0` 또는 음수 직접 `INSERT`/`UPDATE` 시 `chk_user_games_sort_order` 위반 오류 확인.
   - 계정 삭제 대기 상태(`account_deletion_requests` `PENDING`)인 사용자의 `reorder_user_games` 호출이 기존 RESTRICTIVE 정책에 의해 차단되는지 확인.

---

## 3. 클라이언트 동기화·이관·화면별 상세 설계 (`src/`)

### 3.1 공용 정렬·동기화 헬퍼 확장 (`src/lib/game-order-storage.ts`)
- 기존 `loadGameOrder`, `saveGameOrder`, `clearUserGameOrderStorage`, `sortByGameOrder`, `moveGameInOrder` 시그니처와 동작은 하위 호환을 위해 그대로 유지함.
- 추가 순수 헬퍼(또는 동등 구조):
  1. **`extractDbGameOrder(rows)`**:
     - 입력: `readonly { game_id: string; sort_order?: number | null }[]`
     - 동작: `typeof row.sort_order === "number" && Number.isFinite(row.sort_order) && row.sort_order >= 1`인 행만 추려 `sort_order` 오름차순(동률 시 `game_id` 오름차순)으로 정렬한 `game_id[]`를 반환함.
  2. **`resolveEffectiveGameOrder({ userId, rows, getName })`**:
     - `rows` 중 1개라도 유효한 `sort_order`가 있으면(`dbOrder.length > 0`):
       - `dbOrder`를 기준으로 로컬 캐시 `saveGameOrder(userId, dbOrder)`를 동기화하고 `{ orderedIds: dbOrder, shouldMigrateLocalToDb: false }`를 반환함.
       - 이로써 `sort_order IS NULL`인 신규 구독·재구독 게임은 `dbOrder`에 포함되지 않아 `sortByGameOrder`에서 항상 기존 지정 게임들 뒤(미지정끼리 가나다순)에 배치됨(`U3` 충족).
     - `rows.length > 0`이고 모든 행의 `sort_order`가 `NULL`(`dbOrder.length === 0`)인 경우:
       - `localOrder = loadGameOrder(userId)` 중 현재 `rows`의 `game_id` 집합에 속하는 항목이 1개 이상 있으면, `sortByGameOrder(rows, localOrder, getItemId, getName)`으로 완성한 전체 `migrationIds`를 계산해 `{ orderedIds: localOrder, shouldMigrateLocalToDb: true, migrationIds }`를 반환함(`U2` 충족).
       - 교집합이 없으면 `{ orderedIds: [], shouldMigrateLocalToDb: false }`를 반환함.
  3. **미적용 DB 오류 판별 헬퍼**:
     - 컬럼 미적용(`42703`, `PGRST204` 또는 메시지에 `sort_order` 누락 포함) 및 RPC 미존재(`PGRST202`, `42883` 또는 `reorder_user_games` 누락) 판별 유틸을 두어 4개 화면과 온보딩 모달이 일관되게 폴백하도록 함.
  4. **백그라운드 1회 이관 중복 방지**:
     - 동일 세션/유저에 대해 모듈 메모리 `Set<string>`(예: `migratedUsersInMemory`) 또는 동등 가드를 두어 여러 화면 전환 중 중복 이관 RPC가 나가지 않도록 하며, 오프라인(`typeof navigator !== "undefined" && navigator.onLine === false`)이거나 미적용 DB(`isSortOrderSupported === false`)이면 호출을 생략함.

### 3.2 화면별 적용 및 하위 호환 폴백 규칙

1. **내 게임 (`src/app/dashboard/games/page.tsx`)**:
   - `UserGameRow`에 `sort_order?: number | null`을 추가함.
   - **계단식 조회 폴백 (`isBudgetSupported` 회귀 방지 필수)**:
     - 1차: `select("id, game_id, custom_icon_path, memo, monthly_budget, sort_order, games(id, name, default_icon_url)")` → 성공 시 `isSortOrderSupported = true`, `isBudgetSupported = true`.
     - 2차(`sort_order` 미적용 오류 시): `select("id, game_id, custom_icon_path, memo, monthly_budget, games(id, name, default_icon_url)")` → 성공 시 `isSortOrderSupported = false`, `isBudgetSupported = true`(**주의**: `sort_order`만 미적용인 DB에서 `isBudgetSupported`가 `false`로 떨어지지 않아야 함).
     - 3차(`monthly_budget` 미적용 오류 시) 및 4차(`memo` 미적용 오류 시): 기존 폴백 계단 그대로 유지.
   - **순서 이동 (`handleMoveGame`)**:
     - 오프라인 상태(`isOffline`)에서는 기존 쓰기 차단 규칙과 동일하게 오프라인 안내를 표시하고 중단함.
     - 온라인일 때는 새 전체 구독 게임 ID 배열 `nextIds`로 UI 상태(`userGames`의 `sort_order` 또는 `gameOrder`)와 `saveGameOrder(userId, nextIds)`를 즉시 낙관적 반영함.
     - `isSortOrderSupported`가 `true`이면 `supabase.rpc("reorder_user_games", { p_game_ids: nextIds })`를 직렬화(진행 중 요청이 있으면 완료 후 최신 `nextIds` 1건만 전송하는 coalescing)하여 호출함.
     - RPC가 미존재 오류(`PGRST202`/`42883`)를 반환하면 `isSortOrderSupported = false`로 전환하고 로컬 캐시 상태를 유지함. 그 외 오류(`40001` 목록 변경, 네트워크 실패 등) 시에는 직전 순서로 롤백(또는 `loadGames()` 재호출)하고 오류 안내를 노출함.
   - **구독 해제 시 로컬 캐시 정리**:
     - 구독 해제 성공 시 로컬 캐시(`loadGameOrder`)에서도 해제된 `game_id`를 제거하여 추후 재구독 시 맨 뒤에 배치되도록 보장함.

2. **대시보드 (`src/app/dashboard/page.tsx`)**:
   - `Promise.all` 내부의 `user_games` 조회를 보조 함수로 감싸 1차 `select("game_id, sort_order, games(name, default_icon_url)")` 실패(컬럼 미적용) 시 즉시 `select("game_id, games(name, default_icon_url)")`로 폴백 재조회함(**주의**: 미적용 DB에서 `userGameResult.error`로 인해 423행의 `DASHBOARD_FETCH_FAILED` 전체 실패가 발생하지 않도록 보장).
   - 조회된 `userGames`에서 `resolveEffectiveGameOrder`로 유효 순서 배열을 도출해 `gameFilterOptions`와 날짜 타일 `dayIcons` 정렬에 적용함(조건부 1회 자동 이관 포함).

3. **캐릭터 (`src/app/dashboard/characters/page.tsx`)**:
   - 로그인 사용자의 `user_games` 조회에 `sort_order`를 포함(`select("game_id, custom_icon_path, sort_order, games(id, name, default_icon_url)")`)하고, 컬럼 미적용 오류 시 기존 `select("game_id, custom_icon_path, games(id, name, default_icon_url)")`로 폴백함.
   - 상단 구독 게임 가로 막대 목록(`entries`) 정렬을 기존 고정 가나다순에서 `resolveEffectiveGameOrder` + `sortByGameOrder`로 변경함(조건부 1회 자동 이관 포함). 비로그인 게스트 모드의 전체 `games` 조회는 기존 가나다순 유지.

4. **지출 (`src/app/dashboard/expenses/page.tsx`)**:
   - `loadGameBudgets`에서 `select("game_id, monthly_budget, sort_order, games(name)")`로 조회하고, 컬럼 미적용 오류 시 기존 `select("game_id, monthly_budget, games(name)")`로 폴백함.
   - 조회된 전체 `user_games` 행에서 `resolveEffectiveGameOrder`로 유효 순서를 구한 뒤(조건부 1회 자동 이관 포함), `monthly_budget > 0` 필터를 거친 예산 항목 배열을 `sortByGameOrder`로 정렬해 `setGameBudgets`에 반영함.

5. **초기 온보딩 모달 (`src/components/game/game-onboarding-modal.tsx`)**:
   - `handleConfirm`에서 선택된 `orderedIds`를 `upsert`할 때 `{ user_id: userId, game_id, sort_order: index + 1 }` 형태로 전달함.
   - 만약 미적용 DB 컬럼 오류(`42703`/`PGRST204`)가 반환되면 기존 `{ user_id: userId, game_id }` payload로 즉시 폴백 재시도하여 온보딩이 실패하지 않도록 보장함. `saveGameOrder(userId, orderedIds)` 호출도 그대로 유지함.

---

## 4. 인수 기준 (`Acceptance Criteria`)

- **`129-1` (스키마·제약·멱등성 🐳)**: `MIGRATION_R129_USER_GAME_SORT_ORDER.sql`과 `SCHEMA.sql`이 동기화되어 있으며, 로컬 임시 Supabase에서 업그레이드 경로(`SCHEMA` 기준선 → `MIGRATION` 2회 → `SEED` → `TESTS`)와 신규 설치 경로(`SCHEMA` 2회 → `SEED` → `TESTS`) 모두 오류 없이 통과함.
- **`129-2` (원자적 RPC·보안·격리 🐳)**: `public.reorder_user_games(UUID[])`가 `SECURITY INVOKER`(`prosecdef = false`)로 동작하며, 미인증·`NULL`/중복/불일치 배열·타 사용자 게임·계정 삭제 대기 사용자의 호출을 차단하고 정상 호출 시 `1..N` 순번을 원자적으로 저장함을 `TESTS.sql`(`R129-01`)로 검증함.
- **`129-3` (4개 화면 정렬 통일)**: `/dashboard/games`, `/dashboard`(필터 드롭다운·타일 아이콘), `/dashboard/characters`(구독 게임 가로 막대), `/dashboard/expenses`(게임별 월 예산 목록) 모두 DB `sort_order` 오름차순(미지정 `NULL`은 뒤에 가나다순)으로 동일하게 정렬됨.
- **`129-4` (로그아웃·타 기기 영속성)**: 로그아웃 시 `localStorage` 캐시가 지워진 뒤 다시 로그인하거나 빈 `localStorage`의 새 기기에서 접속해도 DB `sort_order`로부터 동일한 구독 게임 순서가 복원됨.
- **`129-5` (기존 `localStorage` 조건부 1회 자동 이관)**: 구독 게임 전원의 `sort_order`가 `NULL`이고 `localStorage`에 유효 순서가 있을 때만 1회 `reorder_user_games`로 자동 이관되며, 1개 이상의 행에 이미 `sort_order`가 존재하면 절대 로컬 값으로 DB를 덮어쓰지 않음.
- **`129-6` (신규 구독 맨 뒤 배치·온보딩 순서 보존)**: 이미 순서를 정한 계정이 새 게임을 추가 구독(또는 구독 취소 후 재구독)하면 기존 지정 목록 맨 뒤에 배치되며, 초기 온보딩 일괄 구독은 선택한 카탈로그 순서대로 `1..N` `sort_order`가 저장됨.
- **`129-7` (연타 직렬화·오프라인·오류 복구)**: 내 게임 화면에서 위/아래 이동 연타 시 낙관적 UI 반영과 직렬화된 RPC 호출이 어긋나지 않으며, 오프라인 시 쓰기 차단 및 RPC 실패 시 롤백·오류 안내가 동작함.
- **`129-8` (마이그레이션 미적용 DB 하위 호환)**: `sort_order` 컬럼 또는 `reorder_user_games` RPC가 아직 없는 DB에 연결되어도 4개 화면과 온보딩 모달이 깨지지 않고(특히 `/dashboard`의 `DASHBOARD_FETCH_FAILED` 미발생 및 `/dashboard/games`의 `isBudgetSupported` 유지) 기존 `localStorage` 폴백으로 정상 동작함.
- **`129-9` (정적 검증·단위 테스트·빌드)**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(신규/갱신 단위 테스트 포함), `npm run build`(`check-public-pages` 및 CSP 주입 포함) 전 항목 통과.

---

## 5. 권장 Run 단계 및 모델 배정 (`r129-user-game-sort-order`, 🐳)

- **격리 워크트리**: `.worktrees/r129-user-game-sort-order` (브랜치 `collab/r129-user-game-sort-order`, `New-CollaborationRun.ps1`로 생성)
- **로컬 DB 게이트**: **필수 (`🐳`)** — 착수 전 `docker info` 사전 확인(`handoff` 스킬 §1 2단계)

| Step | 역할 | 담당 모델 (Level) 및 대체 체인 | 수행 범위 | 검증 게이트 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | `Maker (SQL·Types 🐳)` | **`GPT Codex`** *(Fallback 1: `Gemini 4 Neon (High — 도구에서 High 선택)` / `Claude Opus (High — 도구에서 High 선택)`)* | `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`(`R129-01`), `src/types/database.types.ts` 동기화 | 🐳 임시 로컬 Supabase 업그레이드·신규 2경로 각 2회 멱등 + `TESTS.sql` 전체 PASS, `npx tsc --noEmit` |
| **2** | `Maker (UI·Helper·Tests)` | **`Gemini 4 Hydrogen (Medium)`** *(Fallback 1: `Claude Sonnet (Medium)`, Fallback 2: `GitHub Copilot`)* | `src/lib/game-order-storage.ts`(+테스트), `src/components/game/game-onboarding-modal.tsx`(+테스트), `src/app/dashboard/games/page.tsx`(+테스트), `src/app/dashboard/page.tsx`(+테스트), `src/app/dashboard/characters/page.tsx`(+테스트), `src/app/dashboard/expenses/page.tsx`(+테스트) 구현 (`sql/**` 및 코어 계산 모듈 수정 금지) | `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build` |
| **3** | `Reviewer & Gatekeeper (🐳)` | **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon (High — 도구에서 High 선택)`)* | Base ↔ Target 전체 정적 리뷰(`review.json`), 🐳 로컬 Supabase 2경로 재검증 및 전체 테스트·빌드(`test.json`), 아티팩트 스키마 검증 통과 시 `main` 병합·운영 문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | `validate_collaboration_artifact.py` 통과, 차단 결함 0건, 🐳 DB 게이트 + 빌드 통과 |
| **4** | `사용자 (운영 반영)` | **사용자** | ① 운영 Supabase SQL Editor에 `MIGRATION_R129_USER_GAME_SORT_ORDER.sql` 적용 및 `sql/README.md` 확인 쿼리 실행 → ② `git push origin main` 웹 배포 → ③ 루트 `release.bat` 데스크톱 설치본 릴리스 → ④ 로그아웃·재로그인 및 타 기기 순서 동기화 확인 | 운영 확인 쿼리 일치 및 실기기 순서 유지 |
