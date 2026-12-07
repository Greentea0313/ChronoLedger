# R136 지출↔픽업 배너 연결 부활 및 픽업별 과금 분석 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-06. `📐 SPEC_NEEDED`(`R136` 지출↔픽업 연결 부활 검토) 산출물임. 명세·회계 합산 불변식·인수 기준·모델 배정 권고만 담으며 `src/**`·`sql/**` 구현 파일은 수정하지 않음. Run 등록·격리 워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 관련 문서: [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (`2026-12-06` 접수, `R136`)」, [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql) (`expenses.pickup_schedule_id`, `idx_expenses_pickup_schedule_id`, `validate_expense_references`), [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) `121-5`, [`docs/competitive-analysis-pickupgg.md`](../../competitive-analysis-pickupgg.md) `R36`.
> **개정 주석 (2026-12-07, `R137`)**: 아래 §2 `K1`·`K7` 중 확정(`CONFIRMED`) 지출의 게임·픽업 연결 사후 수정 범위와 `update_confirmed_expense_metadata` RPC 시그니처는 후속 명세 [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](r137-confirmed-expense-pickup-edit-spec.md)로 확장 개정됨(원장·결제·환불 RPC 불변 및 1x 합산 원칙은 그대로 유효함).

## 0. 배경 및 범위 요약

- **과거 제거 원인과 교훈 (`Phase 12.21`, 커밋 `e9a7017`)**: 과거 구현은 결제일에 진행 중인 픽업이 1개면 강제 자동 선택하고 2개 이상이면 `"ALL_CURRENT"`로 묶어 `memo`에 `[PICKUPS:uuid1,uuid2]` 문자열 태그를 합성했음. 이로 인해 ① 일반 패키지 과금이 픽업에 강제 귀속되고, ② 복수 배너 중복 합산 및 사용자 메모 유실(`R14`) 문제가 발생해 제거되었음.
- **부활 핵심 원칙**: 기존 DB에 그대로 보존된 `public.expenses.pickup_schedule_id` 단일 외래키·인덱스·게임 일치 트리거를 **스키마 변경 없이 재사용**하되, **자동 강제 선택과 `[PICKUPS:...]` 다중 태그 합성을 영구 폐기**하고 **지출 1건당 최대 1개 픽업 명시적 선택(기본값 `'선택 안 함'` = 일반 과금)**으로 복원해 총액 1회(1x) 합산 회계 정합성을 100% 보장함.

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R136-A` | 순수 유틸(`pickup-expense-utils.ts`), `ExpenseModal` 픽업 선택·복원·결제 직전 동기화·레거시 메모 정화, `ExpenseDetailModal` 픽업 표시, 대시보드 주차별 타임라인 미시작 픽업 조기 흐림 보정 | DB 변경 없음(🐳 불필요), `src/lib/**`·`src/components/expense/**`·`src/app/dashboard/page.tsx` 변경 |
| `R136-B` | 게임 상세(`/dashboard/games`) 픽업 카드별 확정·예정 과금 요약 표시, 지출 관리(`/dashboard/expenses`) 목록 픽업 배지 및 기존 `게임별 과금 분석`을 유지한 채 `픽업별 과금 분석(일반 과금 분리)` 카드 추가 | DB 변경 없음(🐳 불필요), `src/app/dashboard/games/page.tsx`·`src/app/dashboard/expenses/page.tsx` 변경 |

## 1. 사용자 확정 결정 (2026-12-06 질문 카드 2회)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 지출↔픽업 연결 모델 | **지출 1건당 픽업 최대 1개 직접 선택(기본값 `'선택 안 함'` = 일반 과금)**: 기존 `expenses.pickup_schedule_id` 컬럼을 그대로 재사용함(DB 마이그레이션 없음). 복수 배너 동시 연결 및 금액 분할은 도입하지 않아 중복 합산 0원·총액 1회 합산을 보장함 |
| U2 | 반영할 화면 범위 | **3개 영역 전체 반영**: ① 지출 등록·수정·결제 모달, 지출 상세·목록 및 대시보드 주차별 타임라인 완료(흐림) 연동(`prefill` 지원 포함, 단 `8c7a9b1` 결정대로 일정 카드 별표 옆 버튼은 재추가하지 않음), ② 게임 상세(`/dashboard/games`) 픽업 일정별 확정·예정 과금액 표시, ③ 지출 관리(`/dashboard/expenses`)에 기존 `게임별 과금 분석`을 유지하고 게임별 `픽업별 과금 분석(일반 과금 분리)` 뷰 추가 |
| U3 | 지출 모달 픽업 후보 노출 범위 | **절충안 확정**: 결제일이 속한 **같은 버전(`matchingVersion`) 기간과 겹치는 픽업(`PICKUP`) 일정까지만 후보로 허용**하고 타 버전·먼 미래 픽업은 차단함(매칭 버전이 없는 게임/공백기는 결제일 당일 진행 중 픽업만 표시). 결제일 당일 진행 중 픽업을 상단에 우선 정렬하며, 대시보드 주차별 타임라인에서 **아직 시작하지 않은 미래 픽업은 확정 지출이 연결되어 있어도 시작일 이전에는 완료(흐림) 처리하지 않도록 보정**함 |
| U4 | 예산 귀속 및 레거시 데이터 처리 | 현행 예산 귀속(`PLANNED` 종료월 `end_date ?? target_date` · `CONFIRMED` 결제월 `target_date`)과 모든 결제·환불 원장 RPC는 **불변 유지**함. 기존 DB에 남아 있는 `pickup_schedule_id` 값은 그대로 살려 표시·집계하되, 과거 레거시 `[PICKUPS:...]` 메모 태그는 신규 생성하지 않고 편집·결제 저장 시 메모에서 제거해 사용자 메모와 스토어 이벤트 태그만 보존함 |
| U5 | 종료된 픽업 숨김 (2026-12-07 사용자 추가 결정) | 지출 모달 후보에서 **오늘(KST)보다 먼저 종료된 픽업은 숨김**. 단 결제일이 그 픽업 기간 안이면 과거 결제 기록용으로 유지하고, 수정·결제 진입 시 저장된 연결은 기존대로 선택지에 남김(`getCandidatePickupSchedules`의 `today` 옵션, `K2` 보완) |

## 2. 상세 설계 결정 (`K1` ~ `K11`)

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| K1 | **DB 무변경 및 기존 무결성 트리거 활용**: `sql/SCHEMA.sql`의 `expenses.pickup_schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL`, 부분 인덱스 `idx_expenses_pickup_schedule_id`, 게임 일치 트리거 `validate_expense_references()`(`NEW.pickup_schedule_id`의 `game_id`가 `NEW.game_id`와 다르면 거부), `delete_import_batch`의 `pickup_schedule_id IS NULL` 가드를 그대로 사용함. `process_expense_payment`·`refund_expense_payment`·`update_confirmed_expense_metadata` 등 모든 SQL RPC는 수정하지 않음 *(R137 개정: `update_confirmed_expense_metadata`만 사후 게임·픽업 수정용 8인자로 확장됨, `docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`)* | 스키마 변경 위험 0건, 기존 원장·배치 취소 불변식 100% 보존 |
| K2 | **후보 픽업 선정·정렬 순수 함수 (`getCandidatePickupSchedules`)**: 선택된 `gameId`의 `schedule_type === 'PICKUP'` 일정 중 ① `matchingVersion`이 있으면 `p.start_date <= matchingVersion.end_date && p.end_date >= matchingVersion.start_date`인 픽업만 추리고, ② `matchingVersion`이 없으면 `p.start_date <= paymentDate && paymentDate <= p.end_date`인 픽업만 추림. 정렬은 `isOngoingOnPaymentDate`(`p.start_date <= paymentDate && paymentDate <= p.end_date`) 참인 항목 먼저 → `start_date ASC` → `end_date ASC` → `title ASC(ko)` 순으로 고정함 | U3 절충안 반영. 버전 과금 요약(`summarizeExpensesInRange`)과 픽업 귀속 버전이 어긋나는 역전 현상을 방지하면서 같은 버전 내 사전 트럭 충전 연결은 허용함 |
| K3 | **자동 선택 금지 및 날짜/게임/패스 변경 시 안전 초기화**: ① 신규 등록 시 `pickupScheduleId` 초기값은 항상 `""`(`null`, `'선택 안 함 (일반 과금/패키지)'`)임 ② `버전 패스`(`isVersionPass === true`) 체크 시 픽업 선택 드롭다운은 비활성화(또는 숨김)하고 저장 시 항상 `pickup_schedule_id: null`로 처리함 ③ 수정(`editingExpense`)·결제 확정(`plannedExpense`)·`prefill` 진입 시 저장된 `pickup_schedule_id`를 복원하되, 사용자가 모달에서 `gameId`를 변경하면 즉시 `""`로 초기화하고 `paymentDate`를 변경해 새 `candidatePickups` 목록에 현재 선택된 픽업이 더 이상 포함되지 않을 때도 즉시 `""`로 초기화함(단, 날짜·게임을 건드리지 않은 초기 진입 상태에서는 과거 일정 날짜가 조정되어 후보 밖이더라도 기존 저장된 `pickup_schedule_id` 항목을 드롭다운 선택지에 유지해 의도치 않은 유실을 막음) | 과거 Phase 11.4의 자동 강제 선택·오연결 버그 재발 원천 차단 |
| K4 | **예정 지출 결제 확정(`plannedExpense` → `PAY`) 시 RLS 정합 업데이트 순서**: `public.expenses`의 클라이언트 직접 `UPDATE` RLS(`Update own planned expenses`)는 `status = 'PLANNED'`인 동안에만 허용됨(`SCHEMA.sql:3934`). 따라서 `plannedExpense` 결제 확정(`actionType === "PAY"`) 시 사용자가 모달에서 픽업 선택을 변경해 `effectivePickupId !== (plannedExpense.pickup_schedule_id ?? null)`인 경우, **`process_expense_payment` RPC를 호출하기 직전에 먼저 `supabase.from("expenses").update({ pickup_schedule_id: effectivePickupId }).eq("id", expenseId)`를 수행**한 뒤 결제 확정 RPC를 호출함(신규 즉시 결제 `PAY`는 앞선 `PLANNED` `insert`에 `pickup_schedule_id: effectivePickupId`가 바로 들어가므로 추가 `update` 불필요) | `process_expense_payment` SQL RPC 시그니처를 수정하지 않고도 예정→확정 전환 시 픽업 연결 변경이 누락 없이 반영됨 |
| K5 | **레거시 `[PICKUPS:...]` 메모 태그 정화 (`stripLegacyPickupTags`)**: 정규식 `/\[PICKUPS:[^\]]*\]/g` 제거 후 연속 공백·줄바꿈을 다듬어 빈 문자열이면 `null`을 반환하는 순수 함수를 두고, `ExpenseModal`(`PLAN`·`EDIT_PLAN`·`PAY`)과 `ExpenseDetailModal` 저장 시 기존 메모에 적용한 뒤 `mergeEventMemo`를 거치게 함 | U4 반영. 과거 태그 잔재만 깨끗이 지우고 사용자의 실제 메모와 스토어 이벤트 태그(`[EVENT:...]`)는 온전히 보존함 |
| K6 | **회계 1회(1x) 합산 항등식 (`buildPickupSpendBreakdown`)**: 특정 게임의 확정(`CONFIRMED`, `category === '게임'`) 지출 집합에 대해 각 지출은 정확히 1개 버킷(`pickup_schedule_id`가 존재하는 픽업 일정이면 해당 배너 버킷, `null`이거나 일정이 삭제된 경우 `'UNASSIGNED'` = `'일반 과금 / 픽업 미지정'` 버킷)에만 귀속됨. 따라서 항상 **`∑(픽업 배너별 확정액) + (일반 과금 확정액) === 해당 게임의 기간 내 확정 과금 총액`**이 성립함 | 복수 배너 중복 합산 0원, 누락 0원 보장 |
| K7 | **지출 상세 모달 및 지출 목록 픽업 표시**: ① `ExpenseDetailModal` 읽기 뷰(`<dl>`)에서 연결된 픽업 일정명이 있으면 `게임` 행 아래에 `연결된 픽업` 행을 표시함(`CONFIRMED` 메타데이터 수정 모드는 SQL RPC 무변경 원칙에 따라 기존 4필드만 편집하고 `pickup_schedule_id`는 보존함 *(R137 개정: 게임·픽업 사후 수정 허용, `docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`)*; 대시보드 `page.tsx`의 `detailExpense` 구성 시에도 로드된 `schedules`에서 `pickupTitle`과 실제 `gameName`을 매핑해 전달함) ② `/dashboard/expenses` 지출 목록(예정·확정)에서 `pickup_schedule_id`에 대응하는 픽업명이 있으면 게임명/카테고리 옆에 보조 배지로 표시함 | 등록 후 어디서든 연결된 픽업 배너를 즉시 확인 가능 |
| K8 | **주차별 타임라인 미시작 픽업 조기 흐림 보정 (`dashboard/page.tsx`)**: 기존 `R121-C`(`121-5`)의 `confirmedScheduleIds` 산출 시 해당 일정이 아직 시작 전인 미래 일정(`schedule.start_date > todayDate`)이면 `confirmedScheduleIds`에서 제외함(시작일 당일 이후 `schedule.start_date <= todayDate`부터만 모든 연결 지출 `CONFIRMED` 시 `opacity-55` 흐림 적용) | U3 반영. 같은 버전 내 후반부 픽업에 사전 충전 확정 지출을 미리 연결해도 픽업 시작 전부터 완료된 것처럼 흐려지지 않음 |
| K9 | **게임 상세 화면(`/dashboard/games`) 픽업 과금 요약 표시**: `games/page.tsx`의 `expenses` 조회 열에 `pickup_schedule_id`를 추가함. `renderSchedule`에서 `schedule.schedule_type === 'PICKUP'`일 때 `e.pickup_schedule_id === schedule.id`인 지출의 확정(`CONFIRMED`) 합계와 예정(`PLANNED`) 합계를 계산해, **연결된 확정·예정 지출이 1건 이상(`confirmed > 0 || planned > 0` 또는 건수 `>= 1`)일 때만** 버전 카드와 동일한 톤(`data-testid="pickup-expense-summary"`, `픽업 과금: 확정 X원 · 예정 Y원`)으로 표시함 | 지출이 없는 다수의 픽업 카드는 간결하게 유지하면서 과금한 픽업 배너의 확정·예정 금액을 버전 요약과 나란히 확인 가능함 |
| K10 | **지출 관리 화면(`/dashboard/expenses`) `픽업별 과금 분석` 카드 추가**: 기존 `게임별 과금 분석` 카드는 그대로 유지하고, 차트 영역에 **`픽업별 과금 분석` 전용 카드**를 추가함. 카드 헤더에 ① **게임 선택 드롭다운**(구독 게임 및 지출 보유 게임 목록, 기본값은 선택 기간 확정 과금 1위 게임 또는 첫 게임), ② **기간 선택 드롭다운**(기본값 `'전체 기간'` — 월 경계를 걸치는 픽업 총액을 바로 볼 수 있게 함; `'이번 달'` 및 월별 옵션도 동일 제공)을 배치함. 본문에는 `buildPickupSpendBreakdown` 결과(픽업 배너별 확정액·건수·비중 `%` 막대 + `'일반 과금 (픽업 미지정)'` 중립 슬레이트 막대 `#64748B`)를 렌더링하며, 해당 게임 확정 지출이 0건이면 `EmptyState`를 표시함 | Phase 12.21에서 둘 중 하나만 남겨 생겼던 문제를 해결해 거시적 게임 비교(`게임별 과금 분석`)와 미시적 배너 효율 분석(`픽업별 과금 분석`)을 동시에 제공함 |
| K11 | **프론트엔드 페이지네이션·조회 일관성**: `/dashboard/expenses`에서 픽업 일정 제목 매핑을 위해 `game_schedules` 조회 시 `schedule_type = 'PICKUP'`이고 사용자의 구독 게임 및 지출에 등장한 `game_id` 집합(`in("game_id", targetGameIds)`)만 최소 열(`id, game_id, title, start_date, end_date, is_rerun`)로 조회해 불필요한 타 게임 데이터 로드를 줄임 | 성능·네트워크 페이로드 최적화 |

## 3. 인수 기준 (`R136`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 136-1 | `getCandidatePickupSchedules`가 `matchingVersion` 존재 시 해당 버전과 기간이 겹치는 픽업만 반환(타 버전·먼 미래 픽업 제외)하고, `matchingVersion` 부재 시 결제일 당일 진행 픽업만 반환하며, 당일 진행 중 픽업을 상단에 우선 정렬함 | Vitest(`pickup-expense-utils`) |
| 136-2 | `ExpenseModal` 신규 등록 시 픽업 기본값이 항상 `""`(`pickup_schedule_id: null`)이고 자동 강제 선택이 없으며, `버전 패스` 체크 시 `pickup_schedule_id: null`로 저장됨. 게임 변경 시 또는 날짜 변경으로 후보 밖이 된 경우 선택값이 `""`로 초기화됨 | Vitest(`expense-modal`) |
| 136-3 | `ExpenseModal`에서 ① 신규 등록(`PLAN`/즉시 `PAY`), ② 예정 수정(`EDIT_PLAN`), ③ 기존 예정 지출 결제 확정(`plannedExpense` → `PAY`, RPC 호출 직전 `PLANNED` 상태 `pickup_schedule_id` 선반영) 3경로 모두 선택한 `pickup_schedule_id`가 정확히 저장됨 | Vitest(`expense-modal`) |
| 136-4 | `stripLegacyPickupTags`가 메모의 `[PICKUPS:...]` 태그만 제거하고 사용자 메모 원문과 스토어 이벤트 태그(`[EVENT:...]`)는 보존함 | Vitest(`pickup-expense-utils`·`expense-modal`) |
| 136-5 | `buildPickupSpendBreakdown`에서 픽업별 확정액 합계 + `일반 과금(픽업 미지정)` 확정액이 선택 게임·기간의 전체 게임 확정 과금액과 1원 단위까지 정확히 일치함(중복·누락 0원, `PLANNED`·`CANCELLED` 제외) | Vitest(`pickup-expense-utils`) |
| 136-6 | 대시보드 주차별 타임라인(`dashboard/page.tsx`)에서 시작일 이전 미래 픽업(`start_date > todayDate`)은 확정 지출만 연결되어 있어도 완료 흐림(`data-expense-confirmed="true"`)이 적용되지 않고, 시작일 당일 이후 픽업에만 적용됨. 일정 카드 별표 옆에 별도 지출 추가 버튼은 추가하지 않음(`8c7a9b1` 유지) | Vitest(`dashboard/page`) |
| 136-7 | `/dashboard/games`에서 연결 지출이 있는 `PICKUP` 일정 카드에 `픽업 과금: 확정 X원 · 예정 Y원`(`data-testid="pickup-expense-summary"`)이 표시되고, 연결 지출이 0건인 픽업 카드에는 표시되지 않으며 기존 `VERSION` 카드 요약은 불변임 | Vitest(`games/page`) |
| 136-8 | `/dashboard/expenses`에서 ① 기존 `게임별 과금 분석` 카드가 그대로 유지되고, ② 새 `픽업별 과금 분석` 카드에서 게임·기간 변경 시 픽업 배너별 금액·비중과 `일반 과금 (픽업 미지정)` 항목이 정확히 표시되며, ③ 지출 목록과 `ExpenseDetailModal`에 연결된 픽업 배너명이 표시됨 | Vitest(`expenses/page`·`expense-detail-modal`) |
| 136-9 | 예산 귀속(`PLANNED` 종료월 · `CONFIRMED` 결제월), `sql/**`, 결제·환불·수익·배치 취소 RPC 동작 불변 | `git diff sql/` 빈 출력 + 기존 Vitest 회귀 |
| 136-10 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build`(CSP 해시 주입 포함) 통과, 390/900/1280 너비·라이트/다크 테마에서 모달 드롭다운 및 분석 카드 레이아웃 넘침 없음 | 표준 게이트 + 실화면 확인 |

## 4. Run 구성 권고 및 배포 안내

### 4.1 Run 분할 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r136-pickup-expense-linking` (격리 워크트리 `.worktrees/r136-pickup-expense-linking`, DB 변경 없음 · 🐳 불필요)

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback | 허용 파일 및 범위 요약 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (R136-A 순수 유틸·지출 모달·상세·대시보드)` | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: **Claude Opus (`High` — 도구에서 High 선택)** / **GPT Codex**, Fallback 2: **Claude Sonnet (`Medium`)**)* | 신규 `src/lib/pickup-expense-utils.ts`·`.test.ts`, `src/components/expense/expense-modal.tsx`·`.test.tsx`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx`, 루트 운영 문서 (`136-1`~`136-6`, `sql/**` 수정 금지) |
| **2** | `Maker (R136-B 게임 상세·지출 관리 픽업 분석 UI)` | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: **Claude Sonnet (`Medium`)**, Fallback 2: **GitHub Copilot** / **GPT Codex**)* | `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `docs/competitive-analysis-pickupgg.md`(`R36` 부활 주석 1줄), 루트 운영 문서 (`136-7`~`136-10`, `sql/**` 수정 금지) |
| **3** | `Reviewer & Closeout` | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: **GPT Codex** — Step 1·2 Maker와 다른 독립 모델)* | Base ↔ Target 통합 정적 리뷰(1x 합산 항등식·`PLANNED`→`PAY` RLS 순서·버전 패스/날짜 변경 초기화·레거시 메모 보존·`sql/` 무변경), `review.json`·`test.json`(`tsc`·`lint`·Vitest·`next build`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | `배포·실화면 확인` | **사용자** | DB 마이그레이션 불필요 → `release.bat` 배포 후 지출 모달 픽업 연결·게임 상세 픽업 과금 요약·지출 관리 `픽업별 과금 분석` 확인 |
