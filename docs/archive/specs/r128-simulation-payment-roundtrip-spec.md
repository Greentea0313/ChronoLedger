# R128 실사용 시뮬레이션 봇 결제 확정·환불 원장 왕복 확장 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-01. `📐 SPEC_NEEDED`(시뮬레이션 봇 결제 확정·환불 왕복 추가 및 `R127` 불변식 개정) 산출물임. 명세·원장 무결성 경계·인수 기준·모델 배정 권고만 담으며 `src/**`·`scripts/**`·`.github/**`·`sql/**` 구현 파일은 수정하지 않음.
> 선행 문서: [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md), [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql) (`_process_expense_payment_core`, `process_expense_payment`, `refund_expense_payment`, `cancel_planned_expense`, `set_user_finance_settings`).

## 0. 범위 및 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R128` | 기존 일일 실사용 시뮬레이션 봇(`scripts/ops/usage-simulation*.mjs`)에 **예정 지출 생성 → 내 지갑(총자산 차감) + 구글플레이 포인트 적립 결제 확정 → 즉시 결제 환불 및 총자산·포인트 잔액 전후 일치(`before === after`) 검증** 단계와 이중 자동 복구(`pre_cleanup` + `finally`), 그리고 `R127-REV-002` 실패 콘솔 로그 정화를 추가함 | 없음 (`sql/**`·`src/**`·`src-tauri/**`·`.github/workflows/usage-simulation.yml` Secrets 구성 무변경, 🐳 Docker 불필요) |

## 1. 사용자 확정 결정 (`U1` ~ `U4`, 2026-12-01)

| ID | 항목 | 확정 결정 |
| :-: | :--- | :--- |
| `U1` | 결제·환불 검증 깊이 | **전체 원장 왕복 검증**: 예정 지출(`PLANNED`) 1건 생성 → `process_expense_payment`(내 지갑 `WALLET`, `deduct_from_asset = true`, `GOOGLE_PLAY` 포인트 적립)로 확정(`CONFIRMED`) → 즉시 `refund_expense_payment`로 환불(`CANCELLED` / `PAYMENT_REFUND`)한 뒤 **총자산(`total_asset`)과 포인트 잔액(`current_balance`)이 실행 전 값과 정확히 일치(`before === after`)하는지 검증**함 |
| `U2` | 테스트 계정 운용(`R123` 공유 보호) | 현재 **`R123` 홍보용 더미 데이터가 입력된 테스트 계정을 봇 계정으로 함께 사용 중**임. 따라서 계정의 기존 총자산·월 예산(`user_finances`), 스토어 등급·포인트 잔액(`store_wallets`), 기존 홍보용 지출 행을 절대 덮어쓰거나 건드리지 않도록 엄격한 식별자 격리(`title` + `memo` 이중 일치)를 적용함 |
| `U3` | 비정상 중단 시 미정리 지출 복구 | **이중 자동 복구**: 실행 종료 `finally` 블록과 다음 실행 시작 `pre_cleanup` 단계 모두에서 미정리 `[SIM-BOT]` 지출 중 `CONFIRMED` 건은 `refund_expense_payment`로 자동 환불하고 `PLANNED` 건은 `cancel_planned_expense`로 자동 취소한 뒤 진행함 |
| `U4` | `R127-REV-002` 동시 반영 | `scripts/ops/usage-simulation.mjs` 최상위 `catch`의 `console.error` 출력도 `sanitizeReason`을 거치도록 함께 보완함 |

## 2. 원장 무결성 및 공유 계정(`R123`) 보호 설계 (`P1` ~ `P6`)

### 2.1 공유 테스트 계정 기존 데이터 보존 경계 (`P1`)

1. **`user_finances` 기존 설정 무손상 보장**:
   - `SCHEMA.sql`상 `user_finances.total_asset`은 음수 잔고도 허용하며 `_process_expense_payment_core`는 `user_finances` 행 존재 여부만 검사함.
   - 따라서 봇은 본인 `user_finances`를 조회(`select("total_asset, default_budget").eq("user_id", userId).maybeSingle()`)하여 **행이 이미 존재하면(`data !== null`) `set_user_finance_settings`를 절대 호출하지 않고** 현재 `total_asset`을 그대로 `assetBefore` 기준값으로 삼음(홍보용으로 설정해 둔 총자산·기본 예산 100% 보존).
   - 오직 `data === null`(재무 행이 아예 없는 미초기화 계정)일 때만 최초 1회 `supabase.rpc("set_user_finance_settings", { p_total_asset: 0, p_default_budget: 0 })`을 호출해 행을 생성하고 `assetBefore = 0`으로 시작함.
2. **`store_wallets`(`GOOGLE_PLAY`) 기존 등급·잔액 보존**:
   - 결제 전 본인 `store_wallets`에서 `platform = 'GOOGLE_PLAY'` 행의 `current_balance`를 조회해 `pointsBefore = data?.current_balance ?? 0`으로 기록함(`store_wallets` 행이 아직 없어도 `_process_expense_payment_core`가 `p_used_points = 0` 스토어 결제 시 자동으로 기본 지갑을 생성함).
   - `update_store_wallet_settings`나 `adjust_wallet_balance`는 절대 호출하지 않아 사용자의 기존 등급·적립률 설정을 보존함.
3. **기존 홍보용 지출(`R123` 등) 오탐 원천 차단**:
   - 봇 지출 고정 상수:
     - `SIM_EXPENSE_TITLE = "[SIM-BOT] payment-check"`
     - `SIM_EXPENSE_MEMO = "[SIM-BOT] roundtrip"`
     - `SIM_EXPENSE_CATEGORY = "기타"`
     - `SIM_EXPENSE_PRICE = 1000` (`1,000원`)
     - `SIM_EXPENSE_EARNED_POINTS = 10` (`10P`, `p_custom_earned_points`로 고정 전달해 계정 적립률 변경과 무관하게 결정론적 검증 보장)
   - 선행 청소·복구 쿼리는 반드시 `.eq("user_id", userId).eq("title", SIM_EXPENSE_TITLE).eq("memo", SIM_EXPENSE_MEMO).in("status", ["PLANNED", "CONFIRMED"])` **4중 조건**으로만 조회하므로, `R123` 홍보용 지출이나 수동 등록 지출은 어떤 경우에도 취소·환불 대상이 되지 않음.
4. **대시보드·리포트·알림 영향 분석**:
   - 정상 마감된 행은 `status = 'CANCELLED'`, `cancellation_kind = 'PAYMENT_REFUND'`가 되므로 대시보드 월 예산·예정 지출 합계, 캘린더·주차별 리스트, 지출 관리 통계 차트(월별·카테고리·일별 누적), `enqueue_game_budget_notifications`·`enqueue_monthly_report_notifications` 집계에서 모두 제외됨(영향 0원).
   - 참고(홍보 화면 촬영 시): 지출 관리 목록에서 취소 내역 필터를 켜거나 구글플레이 지갑 거래 내역을 열면 `[SIM-BOT]` 환불·포인트 회수 이력이 보일 수 있음.

### 2.2 선행 미정리 지출 자동 복구 (`P2`, `step=pre_cleanup` 확장)

- 기존 메모 선행 삭제 직후, 본인 `expenses`에서 `title = SIM_EXPENSE_TITLE AND memo = SIM_EXPENSE_MEMO AND status IN ('PLANNED', 'CONFIRMED')` 행을 조회함(최대 20건).
- 조회된 각 행에 대해:
  - `row.status === "CONFIRMED"`이면 `await supabase.rpc("refund_expense_payment", { p_expense_id: row.id })` 실행(`assertNoDbError`로 검증 — 실패 시 즉시 중단해 원장 이상을 알림);
  - `row.status === "PLANNED"`이면 `await supabase.rpc("cancel_planned_expense", { p_expense_id: row.id })` 실행(`assertNoDbError`로 검증).
- 모든 미정리 이전 행이 복구된 상태에서야 당일 잔액 스냅샷(`assetBefore`, `pointsBefore`)을 측정함.

### 2.3 결제 확정·환불 원장 왕복 시퀀스 (`P3`, 신규 `step=payment_roundtrip`)

`favorite_roundtrip` 완료 직후 아래 순서로 실행함:

1. **사전 스냅샷 측정**:
   - `user_finances` 조회(없으면 `set_user_finance_settings(0, 0)` 초기화) → `assetBefore` (`Number`, 안전 정수 검증).
   - `store_wallets` (`platform = "GOOGLE_PLAY"`) 조회 → `pointsBefore = Number(wallet?.current_balance ?? 0)`.
2. **예정 지출(`PLANNED`) 생성**:
   - `expenses`에 `{ user_id: userId, title: SIM_EXPENSE_TITLE, category: SIM_EXPENSE_CATEGORY, status: "PLANNED", target_date: kstToday, original_price: SIM_EXPENSE_PRICE, discount_amount: 0, point_discount_amount: 0, used_points: 0, earned_points: 0, final_amount: SIM_EXPENSE_PRICE, payment_method: "WALLET", deduct_from_asset: true, memo: SIM_EXPENSE_MEMO }` `INSERT` 후 `.select("id, status").single()` 호출.
   - `createdExpenseId = data.id`, `createdExpenseState = "PLANNED"` 기록.
3. **결제 확정 RPC 호출 및 중간 원장 단언**:
   - `supabase.rpc("process_expense_payment", { p_expense_id: createdExpenseId, p_original_price: SIM_EXPENSE_PRICE, p_discount_amount: 0, p_point_discount_amount: 0, p_used_points: 0, p_point_platform: "GOOGLE_PLAY", p_payment_method: "WALLET", p_deduct_asset: true, p_payment_date: kstToday, p_custom_earned_points: SIM_EXPENSE_EARNED_POINTS, p_memo: SIM_EXPENSE_MEMO })` 호출.
   - 성공 직후 `createdExpenseState = "CONFIRMED"`로 갱신함.
   - 검증 조회(병렬):
     - `expenses` 단건(`id = createdExpenseId`): `status === "CONFIRMED"`, `final_amount === 1000`, `earned_points === 10`, `point_platform === "GOOGLE_PLAY"`, `deduct_from_asset === true` 확인(불일치 시 `PAYMENT_CONFIRM_VERIFY_MISMATCH`).
     - `user_finances`: `Number(total_asset) === assetBefore - 1000` 확인(불일치 시 `PAYMENT_ASSET_DEDUCT_MISMATCH`).
     - `store_wallets` (`GOOGLE_PLAY`): `Number(current_balance) === pointsBefore + 10` 확인(불일치 시 `PAYMENT_POINTS_EARN_MISMATCH`).
4. **즉시 환불 RPC 호출 및 최종 불변식(`before === after`) 단언**:
   - `supabase.rpc("refund_expense_payment", { p_expense_id: createdExpenseId })` 호출.
   - 성공 직후 `createdExpenseState = "CANCELLED"`로 갱신함.
   - 검증 조회(병렬):
     - `expenses` 단건(`id = createdExpenseId`): `status === "CANCELLED"` 및 `cancellation_kind === "PAYMENT_REFUND"` 확인(불일치 시 `REFUND_STATUS_VERIFY_MISMATCH`).
     - `user_finances`: **`Number(total_asset) === assetBefore`** 확인(불일치 시 `REFUND_ASSET_RESTORE_MISMATCH`).
     - `store_wallets` (`GOOGLE_PLAY`): **`Number(current_balance) === pointsBefore`** 확인(불일치 시 `REFUND_POINTS_RECLAIM_MISMATCH`).
   - 모두 일치하면 `createdExpenseId = null`, `log("step=payment_roundtrip status=ok")` 기록.

### 2.4 `finally` 블록 복구 확장 (`P4`)

- 실행 도중 예외가 발생해 `createdExpenseId !== null`인 채 `finally`에 진입한 경우:
  1. 먼저 `expenses`에서 `id = createdExpenseId`의 실제 현재 `status`를 `maybeSingle()`로 조회함(조회가 실패하면 `createdExpenseState` 로컬 추적값을 폴백으로 사용).
  2. 실제 상태가 `"CONFIRMED"`이면 `await supabase.rpc("refund_expense_payment", { p_expense_id: createdExpenseId })`를 시도함.
  3. 실제 상태가 `"PLANNED"`이면 `await supabase.rpc("cancel_planned_expense", { p_expense_id: createdExpenseId })`를 시도함.
  4. 복구 시도 중 추가 예외가 나더라도 본래 예외와 `signOut({ scope: "local" })` 실행을 가로막지 않도록 내부 `try/catch`로 감싸고, 혹시 복구마저 네트워크 단절로 실패하면 다음 날 `P2`(`pre_cleanup`)가 재치유함.

### 2.5 허용 RPC·테이블 화이트리스트 불변식 개정 (`P5`, `R127` `B6`·`127-5` 대체)

- 기존 `R127`의 "모든 `.rpc(` 금지" 규칙을 아래와 같은 **최소 권한 화이트리스트 불변식**으로 개정함:
  1. **허용 RPC 화이트리스트 (정확히 4종만 허용)**:
     - `"set_user_finance_settings"` *(재무 행 미존재 시 `(0, 0)` 초기화 전용)*
     - `"process_expense_payment"`
     - `"refund_expense_payment"`
     - `"cancel_planned_expense"`
     - 위 4종 이외의 모든 RPC(`import_confirmed_expenses`, `delete_import_batch`, `restore_cancelled_expense`, `record_income`, `delete_income`, `adjust_wallet_balance`, `update_store_wallet_settings`, `approve_*`, `reject_*`, `admin_*` 등) 호출은 금지함.
  2. **`expenses` 직접 조작 제한**: `from("expenses")`에 대해서는 `.select(` 및 `status: "PLANNED"` 조건의 `.insert(`만 허용하며, 직접 `.update(`, `.upsert(`, `.delete(` 호출은 금지함.
  3. **금지 유지 테이블·키**: `incomes`, `store_wallets`, `store_point_transactions`, `subscription_templates`, `*_requests`에 대한 직접 쓰기(`insert`/`update`/`upsert`/`delete`) 및 `service_role` 참조 금지는 그대로 유지함.

### 2.6 실패 콘솔 로그 정화 (`P6`, `R127-REV-002` 해소)

- `scripts/ops/usage-simulation.mjs`의 최상위 `catch (err)` 블록에서 원시 `err.message` 대신 `sanitizeReason(err, [process.env.SIMULATION_BOT_EMAIL, process.env.SIMULATION_BOT_PASSWORD, process.env.SIMULATION_ALERT_WEBHOOK_URL])`를 거친 문자열만 `console.error`로 출력하도록 수정함(액세스 토큰·유저 ID는 `runUsageSimulation` 내부에서 이미 `::add-mask::` 등록되며 URL·UUID 패턴은 `sanitizeReason`이 `[URL]`·`[UUID]`로 치환함).

## 3. 인수 기준 (`128-1` ~ `128-8`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| `128-1` | `user_finances` 행이 이미 있는 공유 계정(`R123` 등)에서는 `set_user_finance_settings`를 호출하지 않고 기존 `total_asset`·`default_budget`을 그대로 유지하며, 행이 없을 때만 `(0, 0)`으로 1회 초기화함 | Vitest |
| `128-2` | `payment_roundtrip`이 `PLANNED` 생성 → `process_expense_payment`(자산 `-1000`, `GOOGLE_PLAY` 포인트 `+10`, `CONFIRMED` 단언) → `refund_expense_payment`(`CANCELLED`/`PAYMENT_REFUND`, 자산 `=== assetBefore`, 포인트 `=== pointsBefore` 단언)를 순서대로 검증하고 불일치 시 명시적 단계 코드로 실패함 | Vitest |
| `128-3` | `pre_cleanup`이 `title = SIM_EXPENSE_TITLE` 및 `memo = SIM_EXPENSE_MEMO`인 미정리 행만 골라 `CONFIRMED`는 `refund_expense_payment`, `PLANNED`는 `cancel_planned_expense`로 복구하며, 다른 제목/메모의 일반 지출(`R123` 더미 데이터 포함)은 건드리지 않음 | Vitest |
| `128-4` | `process_expense_payment` 직후 또는 중간 단언 실패 시 `finally` 블록이 현재 지출 상태에 따라 자동 환불(`CONFIRMED`) 또는 자동 취소(`PLANNED`)와 `signOut`을 수행함 | Vitest |
| `128-5` | 시뮬레이션 소스 내 모든 `.rpc("...")` 호출 이름이 허용 4종 화이트리스트의 부분집합이고, `expenses` 직접 `update`/`upsert`/`delete` 및 `service_role`·타 회계 테이블 직접 쓰기가 없음 | Vitest + 정적 리뷰 |
| `128-6` | `scripts/ops/usage-simulation.mjs` 최상위 `catch` 로그가 `sanitizeReason`을 사용해 URL·UUID·Secret 원문을 콘솔에 남기지 않음(`R127-REV-002`) | Vitest |
| `128-7` | `tsc --noEmit`·`npm run lint`·`npm run test -- --run`·`npm run build` 전체 통과 및 `src/**`·`sql/**`·`src-tauri/**` 변경 0건 | CI 표준 게이트 |
| `128-8` | `main` push 후 GitHub Actions `workflow_dispatch` 수동 실행 1회 녹색 통과(`step=payment_roundtrip status=ok`) 및 공유 테스트 계정의 총자산·포인트 잔액 변동 0원/0P 확인 | 사용자 확인 |

## 4. 권장 Run 구성 및 모델 배정 (`.agents/rules/collaboration.md` §1·§2.1 기준)

> 금전·원장·포인트 잔액 검증 및 `SECURITY DEFINER` 결제/환불 RPC 연동이 포함되므로 Maker는 반드시 **`GPT Codex` / `Gemini 4 Neon (High)` / `Claude Opus (High)`** 중에서 배정함(`Hydrogen`·`Sonnet` 직접 구현 제외).

- **권장 Run ID**: `r128-simulation-payment-roundtrip` (격리 워크트리 `.worktrees/r128-simulation-payment-roundtrip`, DB 변경 없음 · 🐳 불필요)
- **Step 구성**:
  1. **Step 1 — Maker (`GPT Codex`)** *(Fallback 1: `Gemini 4 Neon (High — 도구에서 High 선택)` / `Claude Opus (High — 도구에서 High 선택)`)*:
     - 허용 파일: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**`·`sql/**`·`.github/**` 수정 불필요).
  2. **Step 2 — Reviewer (`Claude Opus (High — 도구에서 High 선택)`)** *(Fallback 1: `Gemini 4 Carbon (High — 도구에서 High 선택)` — Maker와 겹치지 않는 원장 게이트키퍼)*:
     - 공유 계정(`R123`) 자산·지출 비침해 경계, 전후 잔액 일치 단언, `pre_cleanup`/`finally` 복구, 허용 RPC 화이트리스트 및 `R127-REV-002` 정적 리뷰(`review.json`)·검증(`test.json`) 후 `main` 병합·문서 마감.
  3. **Step 3 — 사용자 수동 실행 확인**: 추가 Secret 등록 불필요 — `main` push 후 GitHub `Actions → Usage Simulation Bot → Run workflow` 1회 실행해 `step=payment_roundtrip status=ok` 로그 및 테스트 계정 총자산·포인트 잔액 유지 확인.
