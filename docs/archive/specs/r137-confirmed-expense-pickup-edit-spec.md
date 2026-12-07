# R137 확정 지출(`CONFIRMED`)의 게임·픽업 연결 사후 수정 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-07. `📐 SPEC_NEEDED`(`R137` 확정 지출의 픽업 연결 사후 수정) 산출물임. 본 명세는 [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](r136-pickup-expense-linking-spec.md) §2 `K1`·`K7` 중 `"update_confirmed_expense_metadata RPC 무변경·확정 지출은 기존 4필드만 편집"` 조항을 부분 개정하며, `src/**`·`sql/**` 구현 파일은 수정하지 않음. Run 등록·격리 워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 관련 문서: [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (`2026-12-07` 접수, `R137`)」, [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](r136-pickup-expense-linking-spec.md), [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql) (`update_confirmed_expense_metadata`, `validate_expense_references`, `delete_import_batch`), [`src/components/expense/expense-detail-modal.tsx`](../../../src/components/expense/expense-detail-modal.tsx).

## 0. 범위와 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R137` | 결제 완료(`CONFIRMED`) 지출의 `정보 수정` 모달(`ExpenseDetailModal`)과 `public.update_confirmed_expense_metadata` `SECURITY DEFINER` RPC를 확장해, 과거 확정 지출(게임 미지정 내역·CSV 가져오기 내역 포함)에도 사후에 소속 게임(`game_id`)과 픽업 배너(`pickup_schedule_id`)를 지정·변경·해제할 수 있게 함(결제 금액·포인트·자산 원장은 100% 불변) | 있음 (테이블 DDL 변경 없음, `update_confirmed_expense_metadata` 시그니처 교체 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` + `ExpenseDetailModal` UI 확장) 🐳 |

## 1. 사용자 확정 결정 (2026-12-07 질문 카드)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 사후 수정 허용 필드 범위 | **픽업 연결(`pickup_schedule_id` 선택·변경·해제) + 소속 게임(`game_id` 지정·변경·해제) 모두 허용**: 게임 미지정 과거 지출이나 `R115` CSV 가져오기 내역도 사후에 게임을 선택해 픽업에 연결할 수 있음. 단 `template_id`가 있는 정기 구독 생성 지출은 소속 게임을 템플릿 게임으로 고정함 |
| U2 | 사후 수정 모달의 과거 픽업 후보 범위 | **결제일(`editDate`)이 속한 같은 버전(`VERSION`) 기간과 겹치는 모든 픽업(이미 종료된 과거 전·후반 픽업 모두 포함)**을 후보로 표시하고, 매칭되는 버전이 없는 구간은 결제일 당일 진행 중이었던 픽업을 표시함(`getCandidatePickupSchedules`에서 `today` 인자 생략) |

## 2. 설계 결정 (`E1` ~ `E9`)

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| E1 | **오버로드 모호성(`42725`) 없는 단일 RPC 시그니처 교체**: 기존 5인자 `public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE)`를 먼저 명시적으로 `DROP FUNCTION IF EXISTS`로 제거한 뒤, 끝에 기본값 인자 3개(`p_game_id UUID DEFAULT NULL, p_pickup_schedule_id UUID DEFAULT NULL, p_update_links BOOLEAN DEFAULT false`)를 더한 **단일 8인자 함수**를 생성함 | PostgreSQL에서 5인자 함수를 둔 채 기본값 있는 8인자 함수를 `CREATE OR REPLACE`하면 두 함수가 공존(오버로드)하여 기존 5인자 호출 시 `42725 function is not unique` 오류가 발생함. 구 시그니처 `DROP` + `p_update_links DEFAULT false`로 단일화하면 기존 5인자 호출도 오류 없이 기존 링크를 보존하며 100% 하위 호환됨 |
| E2 | **`p_update_links` 플래그에 의한 보존 vs 명시적 해제 구분**: ① `p_update_links = false`(구버전 5인자 호출)이면 기존 행의 `game_id`·`schedule_id`·`pickup_schedule_id`를 유지함. 단, `template_id IS NULL`이고 `p_category <> '게임'`이면 E4에 따라 세 연결을 `NULL`로 정리함. `template_id IS NOT NULL` 행은 저장된 게임·버전 연결을 보존함. ② `p_update_links = true`(`R137` 모달 호출)이면 전달된 `p_game_id`·`p_pickup_schedule_id`를 목표 상태로 반영하여 `NULL` 전달 시 연결 해제로 동작함. 최종 `UPDATE`는 링크 값이 실제로 달라질 때만 링크 열을 `SET`에 포함해 `UPDATE OF` 참조 검증 트리거의 불필요한 실행을 막음 | `DEFAULT NULL` 인자만으로는 "호출자가 인자를 생략함"과 "연결 해제를 위해 의도적으로 `NULL`을 보냄"을 구분할 수 없는 문제를 해결하고, 기존 확정 정기 구독 행의 메타데이터 수정을 보존함 |
| E3 | **정기 구독 생성 지출(`template_id IS NOT NULL`) 보호**: 대상 행의 `template_id IS NOT NULL`일 때 ① `p_update_links = true`로 기존 `game_id`와 다른 `p_game_id`를 넘기면 `'정기 구독으로 생성된 지출의 소속 게임은 변경할 수 없습니다.'`(`check_violation` `23514`)로 거부하고 기존 `game_id`·`schedule_id`를 고정 유지함(고유 인덱스 `idx_expenses_template_schedule_id` 및 템플릿 참조 트리거 보호), ② 카테고리가 `'게임'`이고 기존 `game_id`가 존재하면 해당 게임 내 `pickup_schedule_id` 연결·변경·해제는 허용함. 카테고리를 게임 외로 바꿀 때도 UI는 기존 `game_id`를 보내고 픽업만 `NULL`로 전달하며, 기존 게임·버전 연결은 유지함. 확정 후 템플릿의 게임이 바뀐 이력 행은 링크 열을 갱신하지 않는 메타데이터 수정을 허용함 | U1 준수 및 정기 구독 회차 무결성 보장 |
| E4 | **카테고리·게임·버전·픽업 정합성 규칙 (`template_id IS NULL` 일반 확정 지출)**: ① `p_category <> '게임'`일 때: `p_update_links = true`이면서 `(p_game_id IS NOT NULL OR p_pickup_schedule_id IS NOT NULL)`이면 `'게임 카테고리 지출에만 게임·픽업 일정을 연결할 수 있습니다.'`(`23514`)로 거부하고, 정상 비게임 전환 시 `game_id = NULL, schedule_id = NULL, pickup_schedule_id = NULL`로 함께 정리함(기존에 `'식비'`로 바꿨는데 `game_id`가 남던 잠재 불일치 해소) ② `p_category = '게임'`일 때: `p_game_id`가 `NULL`이면 `schedule_id = NULL, pickup_schedule_id = NULL`(픽업만 단독 연결 시 `23514` 거부); `p_game_id`가 존재하면 `public.games` 존재 여부를 확인하고, `p_pickup_schedule_id IS NOT NULL`일 때 `public.game_schedules`에서 **`schedule_type = 'PICKUP' AND game_id = v_next_game_id`**임을 검증함(`VERSION`·`CONTENTS`·타 게임 일정 연결 원천 차단) ③ 버전(`schedule_id`) 동기화: `v_next_game_id IS NOT NULL`이고 `(기존 game_id 변경 OR target_date 변경 OR 기존 schedule_id IS NULL)`이면 해당 게임에서 `schedule_type = 'VERSION' AND start_date <= v_next_target_date AND v_next_target_date <= end_date`(`ORDER BY start_date DESC, id ASC LIMIT 1`)를 자동 매칭해 저장함(없으면 `NULL`) | 예정 지출 모달(`ExpenseModal`)의 저장 규칙과 사후 수정 경로의 데이터 구조를 100% 일치시킴 |
| E5 | **원장·금액·예산·환불·배치취소 불변식**: ① `original_price`, `discount_amount`, `point_discount_amount`, `used_points`, `earned_points`, `final_amount`, `payment_method`, `point_platform`, `deduct_from_asset`, `user_finances`, `store_wallets`, `store_point_transactions`는 일절 건드리지 않음 ② 예산 귀속은 확정 지출 기준인 `target_date`의 달 그대로 유지됨 ③ `R115` `delete_import_batch`의 `schedule_id IS NULL AND pickup_schedule_id IS NULL` 보호 조건은 유지되어, CSV로 가져온 뒤 사용자가 수동으로 일정을 연결한 행은 실수로 배치 취소해도 삭제되지 않고 보호됨 | 회계·원장 무결성 100% 보존 |
| E6 | **탈퇴 대기 및 권한 경계**: 함수 본문에서 `auth.uid() IS NULL` 거부, `public.account_deletion_is_pending(auth.uid())` 거부, 본인 소유(`user_id = auth.uid()`) 및 `status = 'CONFIRMED'` 검사를 수행함. `REVOKE ALL ... FROM PUBLIC, anon` 및 `GRANT EXECUTE ... TO authenticated` 적용 | 기존 보안·탈퇴 차단 규약 일관 유지 |
| E7 | **`ExpenseDetailModal` 게임·픽업 선택 UI (`src/components/expense/expense-detail-modal.tsx`)**: `정보 수정`(`isEditing`) 상태에서 `editCategory === '게임'`일 때 `카테고리` 아래에 ① **`게임` 드롭다운**(사용자의 `user_games` 구독 게임 목록 + 현재 지출에 이미 연결되어 있던 `expense.game_id` 게임 합집합 제공; 기본 선택 `""` = `'게임 선택 안 함'`; `Boolean(expense.template_id)`이면 비활성화 및 고정 안내 문구 표시), ② `editGameId`가 선택된 경우 **`연결된 픽업 일정` 드롭다운**(기본 `""` = `'선택 안 함 (일반 과금/패키지)'` + U2 후보 목록)을 노출함 | 구독 해제한 과거 게임 지출을 열어도 기존 게임 선택이 풀리지 않으며, 게임 미연결 과거 지출도 한 화면에서 게임 선택 → 픽업 연결까지 완료 가능함 |
| E8 | **사후 수정 후보 픽업 선정 및 변경 초기화 규칙**: `editGameId` 선택 시 `game_schedules`에서 해당 게임의 `VERSION`·`PICKUP` 일정을 조회해 `matchingVersion`(`start_date <= editDate <= end_date`)을 구하고 `getCandidatePickupSchedules(pickupSchedules, { gameId: editGameId, paymentDate: editDate, matchingVersion })`(`today` 인자 미전달!)로 후보를 계산함. ① `editGameId`를 사용자가 바꾸면 `editPickupId`를 `""`로 초기화함 ② `editDate`를 바꿔 새 후보 목록에서 기존 `editPickupId`가 빠지면 `""`로 초기화함(단, 진입 직후 날짜·게임을 건드리지 않은 상태에서는 일정 기간 조정으로 후보 밖이 된 기존 저장 픽업도 선택지에 유지함 — `R136` `K3`와 동일) ③ `editCategory`를 `'게임'` 외로 바꾸면 게임·픽업 드롭다운을 숨기고 저장 시 일반 지출은 `p_game_id: null, p_pickup_schedule_id: null`, `template_id IS NOT NULL` 행은 게임 고정 규칙(E3)에 따라 `p_game_id: expense.game_id, p_pickup_schedule_id: null`로 전달함 | U2 반영, 구독 행 게임 고정 및 예정 지출 모달(`ExpenseModal`)과의 조작 경험 일관성 확보 |
| E9 | **미적용 DB 하위 호환 폴백**: 8인자 `update_confirmed_expense_metadata` 호출에서 함수 시그니처 미적용 오류(`42883` / `PGRST202`) 발생 시, ① 사용자가 게임이나 픽업 연결 값을 기존과 다르게 변경한 상태라면 `"DB 업데이트(R137) 적용 후 게임·픽업 연결을 수정할 수 있습니다."` 오류를 표시하고 편집 모드를 유지하며, ② 게임·픽업 변경 없이 기존 4필드(항목명·카테고리·결제일·메모, 단 비게임 전환 제외)만 수정한 상태라면 구 5인자 호출로 1회 자동 폴백해 저장을 완료함 | 웹·데스크톱 배포와 운영 SQL 적용 순서 차이로 인한 장애 방지 |

## 3. DB 마이그레이션 규격 (`sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`)

1. **기존 5인자 시그니처 제거 후 8인자 함수 생성 (멱등)**:
   ```sql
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
   RETURNS VOID
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path = public
   ```
   *(재실행 시에도 `DROP FUNCTION IF EXISTS`(5인자) + `CREATE OR REPLACE FUNCTION`(8인자) 조합으로 2회 이상 연속 실행 완전 멱등)*
2. **권한 부여**:
   ```sql
   REVOKE ALL ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) FROM PUBLIC, anon;
   GRANT EXECUTE ON FUNCTION public.update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE, UUID, UUID, BOOLEAN) TO authenticated;
   ```
3. **동기화 대상 파일**:
   - `sql/SCHEMA.sql`의 `update_confirmed_expense_metadata` 정의 및 하단 `REVOKE`/`GRANT` 시그니처 동기화
   - `sql/README.md`에 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 항목 및 확인 쿼리(`pg_proc`에서 `proname = 'update_confirmed_expense_metadata'` 함수 개수가 정확히 **1개**이고 `pronargs = 8`인지 확인 — 오버로드 중복 방지 검증!) 추가
   - `sql/tests/TESTS.sql`에 `R137-01` 블록 추가
   - `src/types/database.types.ts`의 `update_confirmed_expense_metadata.Args`에 선택 인자 3개 반영

## 4. 호출처 및 UI 동기화 규격

1. **`ExpenseDetail` 인터페이스 확장 (`src/components/expense/expense-detail-modal.tsx`)**:
   - `game_id?: string | null`, `pickup_schedule_id?: string | null` 필드를 명시적으로 선언함.
   - `src/app/dashboard/page.tsx`와 `src/app/dashboard/expenses/page.tsx` 두 호출처에서 `detailExpense` 구성 시 `game_id`와 `pickup_schedule_id`가 누락 없이 전달되는지 확인·보강함.
2. **모달 저장 후 즉시 표시 동기화**:
   - `saveEdit()` 성공 후 `setIsEditing(false)`로 돌아갈 때 선택된 `gameName`과 `pickupTitle`(해제 시 `null`)이 읽기 뷰(`<dl>`)에도 즉시 반영되고, `onUpdated?.()` 재조회로 부모 목록·분석 차트가 함께 갱신됨.

## 5. 인수 기준 (`R137`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 137-1 | DB 내 `proname = 'update_confirmed_expense_metadata'` 함수가 정확히 1개(`pronargs = 8`)만 존재하며, 기존 5인자 호출(`p_update_links` 생략) 시 `42725` 오류 없이 동작하고 기존 `game_id`·`schedule_id`·`pickup_schedule_id`를 보존함 | `TESTS.sql` |
| 137-2 | 게임 미지정(`game_id = NULL`) 확정 지출에 `p_update_links = true`로 게임과 픽업을 지정하면 `game_id`, 매칭 `VERSION` `schedule_id`, `pickup_schedule_id`가 모두 저장되고, 이후 픽업만 `NULL`로 해제하거나 게임까지 `NULL`로 해제하면 정상 반영됨 | `TESTS.sql` |
| 137-3 | ① 타 게임 소속 픽업 연결, ② `PICKUP`이 아닌 일정(`VERSION`·`CONTENTS`·`BROADCAST`) ID를 `p_pickup_schedule_id`로 전달, ③ `p_game_id IS NULL`인데 픽업만 전달, ④ 비게임 카테고리(`'식비'` 등)에 게임/픽업 전달, ⑤ `template_id IS NOT NULL` 정기 구독 행의 `game_id` 변경 시도는 모두 `23514`(`check_violation`)로 거부됨 | `TESTS.sql` |
| 137-4 | 일반 확정 지출(`template_id IS NULL`)의 카테고리를 `'게임'`에서 `'식비'`로 변경하면 `game_id`·`schedule_id`·`pickup_schedule_id`가 모두 `NULL`로 정리됨 | `TESTS.sql` |
| 137-5 | 사후 수정 전후로 지출의 모든 금액·포인트 필드(`original_price`·`final_amount`·`used_points`·`earned_points` 등)와 `user_finances.total_asset`·`store_wallets.current_balance`·`store_point_transactions` 건수가 100% 동일하며, 비로그인(`anon`)·타인 행·`PLANNED`/`CANCELLED` 행·탈퇴 대기 사용자의 호출은 거부됨 | `TESTS.sql` |
| 137-6 | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS 및 함수 정의 일치 | 🐳 격리 로컬 Supabase 2경로 |
| 137-7 | `ExpenseDetailModal` 수정 화면에서 ① `'게임'` 카테고리일 때 게임·픽업 드롭다운이 노출되고 **이미 종료된 과거 픽업도 결제일이 속한 같은 버전 내면 후보로 표시**되며(`today` 미적용), ② 게임 변경 또는 후보 밖 날짜 변경 시 픽업 선택이 초기화되고, ③ `template_id` 보유 행은 게임 선택이 비활성 고정되며, ④ 저장 시 8인자 RPC가 호출되고 읽기 뷰 및 부모 `onUpdated`에 즉시 반영됨 | Vitest(`expense-detail-modal`) |
| 137-8 | 8인자 RPC 미적용 오류(`42883`/`PGRST202`) 수신 시 게임·픽업 변경 건은 `R137` 안내 오류를 표시하고, 기존 4필드만 변경한 건은 구 5인자 호출로 폴백해 저장 성공함 | Vitest(`expense-detail-modal`) |
| 137-9 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build`(CSP 해시 주입 포함) 통과, 390/900/1280 너비·라이트/다크 테마에서 상세 모달 편집 폼 레이아웃 넘침 없음 | 표준 게이트 + 실화면 확인 |

## 6. Run 구성 권고 및 운영 배포 순서

### 6.1 Run 분할 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r137-confirmed-expense-pickup-edit` (격리 워크트리 `.worktrees/r137-confirmed-expense-pickup-edit`, 🐳 로컬 Supabase 필요)

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback | 허용 파일 및 범위 요약 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (R137 SQL·RPC·Types)` 🐳 | **GPT Codex** *(Fallback 1: **Claude Opus (`High` — 도구에서 High 선택)** / **Gemini 4 Neon (`High` — 도구에서 High 선택)**, Fallback 2: **Gemini 4 Hydrogen (`Medium`)**)* | 신규 `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 운영 문서 (`137-1`~`137-6`) |
| **2** | `Maker (R137 상세 모달 UI·호출처·Vitest)` | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: **Claude Sonnet (`Medium`)**, Fallback 2: **GitHub Copilot** / **GPT Codex**)* | `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`(+테스트, 필요 시), `src/app/dashboard/expenses/page.tsx`(+테스트, 필요 시), `docs/archive/specs/r136-pickup-expense-linking-spec.md`(`K1`·`K7` 개정 주석 1줄), 루트 운영 문서 (`137-7`~`137-9`, `sql/**` 수정 금지) |
| **3** | `Reviewer & Local DB Gate` 🐳 | **Claude Opus (`High` — 도구에서 High 선택)** *(또는 Maker와 겹치지 않는 **Gemini 4 Carbon (`High` — 도구에서 High 선택)** / **GPT Codex** 독립 리뷰어)* | Base ↔ Target 통합 정적 리뷰(단일 시그니처 `pronargs=8`·원장 불변·`template_id` 고정·비게임 정리·미적용 폴백), `review.json`·`test.json`, 🐳 격리 DB 업그레이드·신규 2경로 검증, `tsc`·`lint`·Vitest·`npm run build`, 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | `운영 DB 적용·배포·실화면 확인` | **사용자** | ① 운영 Supabase SQL Editor에서 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 실행 및 `sql/README.md` 확인 쿼리 점검 ② `release.bat` 실행(`R135`·`R136` 배포와 합쳐 1회 배포 가능) 후 과거 확정 지출의 게임·픽업 사후 연결 및 픽업 과금 분석 반영 확인 |
