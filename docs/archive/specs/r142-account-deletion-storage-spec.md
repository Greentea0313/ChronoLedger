# R142 계정 탈퇴 스토리지·DB 정리 파이프라인 명세서 (`r142-account-deletion-storage`)

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-07. `📐 SPEC_NEEDED`(`R142` 계정 탈퇴 정리 실패 수정 — 스토리지 삭제를 Edge Function Storage API로 이동) 산출물임. 아키텍처·보안 경계·상태 머신·`SECURITY DEFINER` RPC/`pg_cron`/Edge Function 규격·인수 기준·운영 배포 순서만 담으며 `src/**`·`sql/**`·`supabase/**` 구현 파일은 직접 수정하지 않음.
> 선행·관련 문서: [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql), [`sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`](../../../sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql), [`supabase/functions/send-notifications/index.ts`](../../../supabase/functions/send-notifications/index.ts), [`src/lib/account-deletion.ts`](../../../src/lib/account-deletion.ts), [`src/lib/storage-upload.ts`](../../../src/lib/storage-upload.ts), [`docs/architecture.md`](../../architecture.md), [`docs/spec/SRS.md`](../../spec/SRS.md) (`FR-003`).

---

## 0. 장애 원인 및 범위 요약

| 항목 | 내용 |
| :--- | :--- |
| **요구사항 ID** | `R142` (권장 Run ID: `r142-account-deletion-storage`) |
| **장애 현상 및 근본 원인** | 웹에서 계정 탈퇴 요청 시 `"계정 삭제 처리 — 요청을 접수했습니다. 정리 작업을 기다리고 있습니다."` 화면에서 진행되지 않음. 5분 주기 `pg_cron` 작업 `chronoledger-account-purge`가 실행하는 `public.purge_expired_account_deletion_requests(10)` 내부의 `DELETE FROM storage.objects WHERE bucket_id = 'user-icons' ...` 문장이 Supabase Storage 내장 `storage.protect_delete()` 트리거(`Direct deletion from storage tables is not allowed. Use the Storage API instead.`)에 의해 실제 파일 유무와 무관하게 문장 단위로 거부되어 트랜잭션 전체가 롤백됨(`status = 'PENDING'`, `attempt_count = 0` 고착, 운영 DB 정체 요청 1건 존재) |
| **해결 목표** | Supabase Edge Function(`purge-account-deletions`)이 Storage REST API로 `user-icons/{user_id}/**` 객체를 모두 삭제·확인한 뒤 DB가 빈 스토리지를 읽기 전용 교차 검증하고 21개 개인 테이블 및 `auth.users`를 원자적으로 영구 삭제하도록 재설계함. 탈퇴 요청 직후 `pg_net` 즉시 호출로 수 초 내 완료하고 5분 주기 `pg_cron`이 누락·실패분 및 운영 정체 1건을 자동 수거함 |
| **DB / 크론 / Edge Function 변경** | 있음 (**🐳 Docker 로컬 Supabase 검증 필수** — `account_deletion_webhook_config` 싱글톤·웹훅 디스패처·스토리지 완료 검증/실패 백오프 RPC 신설, `claim_account_deletion_requests`·`purge_expired_account_deletion_requests`·`request_account_deletion` 개편, `chronoledger-account-purge` 크론 명령 교체, 신규 Edge Function `supabase/functions/purge-account-deletions/index.ts`) |
| **CSP / 외부 패키지 영향** | 변경 없음 (브라우저는 Edge Function을 직접 호출하지 않고 기존 Supabase RPC만 호출함; Edge Function은 `send-notifications`와 동일하게 외부 npm/deno 패키지 없는 순수 `fetch` + Web Crypto 단일 TypeScript 모듈로 작성해 `tsc`·`lint`·Vitest와 100% 호환함) |
| **데스크톱·웹 릴리스 영향** | 있음 (`src/lib/account-deletion.ts`의 `MANUAL_REVIEW` 상태 안내 문구 정정 포함 — `main` 병합 시 `🚀 배포 필요(웹·데스크톱)` 고지 대상) |

---

## 1. 사용자 확정 결정 (`U0`~`U3`, 2026-12-07)

| # | 결정 항목 | 확정 내용 |
| :-: | :--- | :--- |
| `U0` | 해결 아키텍처 (`A-2`) | **Supabase Edge Function이 Storage API로 `user-icons` 비공개 객체를 먼저 삭제한 뒤 DB 개인 데이터 및 `auth.users` 영구 삭제를 진행함** |
| `U1` | 오케스트레이션 및 호출 트리거 | **탈퇴 요청(`request_account_deletion`) 직후 DB(`pg_net`)가 Edge Function을 즉시 비동기 호출해 수 초 내 완료**하고, 일시 장애나 누락분은 **5분 주기 `pg_cron`이 자동 재시도**함 (`R96` 웹 푸시 `send-notifications`와 동일한 검증 구조) |
| `U2` | 실패 재시도 한도 및 `MANUAL_REVIEW` 전환 | 실패 시 **지수 백오프 간격(`1분` ~ 상한 `30분`)을 두고 최대 `10회`까지 자동 재시도**한 뒤, 10회 실패 도달 시 **`MANUAL_REVIEW` 상태로 전환**해 무한 실패 루프를 차단함(개인 데이터 접근 차단 정책은 계속 유지) |
| `U3` | 운영 정체 요청 1건 처리 및 안내 문구 정정 | 운영 적용 직후 **정체된 기존 탈퇴 요청 1건(`2026-12-07 05:54 UTC` 접수)도 수동 개입 없이 새 파이프라인이 자동으로 영구 삭제 완료(`COMPLETED`)**하며, 클라이언트 `MANUAL_REVIEW`의 옛 메일 안내 문구를 실제 정리 기준 문구로 함께 정정함 |

---

## 2. 핵심 아키텍처 및 보안 설계 결정 (`D1`~`D10`)

| ID | 설계 결정 | 근거 및 방어 효과 |
| :--- | :--- | :--- |
| `D1` | **이중 비동기 오케스트레이션 (`request_account_deletion` 직후 `pg_net` + 5분 `pg_cron` 조건부 디스패치)**: ① `request_account_deletion`이 신규 `PENDING` 요청을 기록한 트랜잭션 말미에서 `invoke_account_deletion_webhook()`을 호출함(`pg_net.http_post`는 트랜잭션 커밋 후 발송되므로 Edge Function 도착 시 행 가시성이 100% 보장됨). ② 5분 주기 `pg_cron`(`chronoledger-account-purge`)은 `dispatch_due_account_deletions()`를 호출해 실제로 처리 대기 중인 행(`retry_after <= NOW()`, 미잠금, `attempt_count < 10`)이 **1건 이상 있을 때만** 웹훅을 호출함 | 평상시 탈퇴 요청 후 2~5초 내 즉시 완료되어 사용자 대기 화면 체류가 사라지며, 탈퇴 요청이 없는 평시에는 5분 크론이 외부 HTTP 호출을 0회 발생시켜 Edge Function 호출 쿼터와 로그 노이즈를 절약함 |
| `D2` | **도메인 분리 비공개 싱글톤 웹훅 설정 (`account_deletion_webhook_config`, `R96-REV-07` 패턴)**: `public.account_deletion_webhook_config`(`id = true` 단일 행)와 소유자(Supabase SQL Editor) 전용 설정 함수 `set_account_deletion_webhook_config(p_url, p_secret)`을 신설하고 `PUBLIC, anon, authenticated, service_role` 모두로부터 권한을 회수(`REVOKE ALL`)함. 시크릿(`ACCOUNT_DELETION_WEBHOOK_SECRET`, 32~512자)은 푸시 알림 시크릿(`SEND_NOTIFICATIONS_WEBHOOK_SECRET`)과 분리하며, 조회 우선순위는 ① 싱글톤 테이블 → ② `vault.decrypted_secrets`(`account_deletion_webhook_url` / `account_deletion_webhook_secret`, 예외 격리) → ③ 세션 GUC(`app.settings.account_deletion_webhook_*`, 로컬 테스트용) 순임. `invoke_account_deletion_webhook()`의 모든 예외는 내부에서 삼킴(`EXCEPTION WHEN OTHERS THEN RETURN`) | 호스팅 Supabase의 `ALTER DATABASE` 제한과 Vault 키 환경 차이를 우회하면서도 클라이언트·`service_role` 어디에서도 웹훅 시크릿을 읽거나 변조할 수 없음. 웹훅 미설정 과도기에도 `request_account_deletion`이 실패하지 않고 내구성 큐(`account_deletion_requests`)에 안전하게 적재됨 |
| `D3` | **Edge Function 상수 시간 인증 및 최소 권한 경계**: `supabase/functions/purge-account-deletions/index.ts`는 `pg_net` 호출을 받기 위해 게이트웨이 JWT 검증 없이(`--no-verify-jwt`) 배포하되, 진입 즉시 ① `POST` 외 메서드 `405` 거절, ② `ACCOUNT_DELETION_WEBHOOK_SECRET` 미설정 또는 32자 미만 시 `503` 반환, ③ `x-webhook-secret` 헤더와 환경변수를 길이 패딩 없는 바이트 단위 상수 시간 비교(`timingSafeEqual`)해 불일치 시 `401` 거절함. DB·Storage 호출은 런타임 내장 `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`만 사용하며 브라우저에는 URL·키·내부 오류를 일절 노출하지 않음 | 외부 익명 호출자의 무차별 호출과 타이밍 공격을 원천 봉쇄하고, 클라이언트에 어떤 관리 권한도 부여하지 않음 |
| `D4` | **클레임 트랜잭션 분리로 `attempt_count` 내구성 보장 (`claim_account_deletion_requests`)**: Edge Function은 첫 단계로 `claim_account_deletion_requests(p_limit DEFAULT 5)`를 호출해 별도 트랜잭션으로 `attempt_count = attempt_count + 1`, `locked_until = NOW() + INTERVAL '5 minutes'`, `status = CASE WHEN storage_completed_at IS NULL THEN 'STORAGE_CLEANUP' ELSE 'DATA_CLEANUP' END`를 즉시 커밋함. 이미 `attempt_count >= 10`에 도달한 미잠금 미완료 행은 클레임 직전 `status = 'MANUAL_REVIEW'`, `locked_until = NULL`, `last_error_code = COALESCE(last_error_code, 'MAX_ATTEMPTS_EXCEEDED')`로 자동 마감함 | 과거 단일 트랜잭션 구조에서 예외 발생 시 `attempt_count`까지 `0`으로 함께 롤백되어 무한 실패하던 결함을 근본적으로 제거함. Edge Function이 OOM·타임아웃으로 비정상 종료되더라도 5분 임대 만료 후 최대 10회에서 반드시 `MANUAL_REVIEW`로 정지함 |
| `D5` | **`user-icons/{user_id}/**` 다단계 BFS 페이지네이션 삭제 및 테넌트 격리 가드**: 개인 비공개 버킷은 `user-icons` 단 1개뿐임(`game-assets`는 공용 카탈로그 버킷이므로 삭제 대상 아님). 현재 허용 경로는 1단계(`${user_id}/profile.(webp\|gif)`, `${user_id}/${game_id}.(webp\|gif)`)와 2단계(`${user_id}/characters/${character_id}.(webp\|gif)`)임. Supabase Storage `POST /storage/v1/object/list/user-icons`는 1단계 깊이만 반환하고 하위 폴더를 `id === null` 엔트리로 반환하므로, Edge Function은 ① `user_id`에 대해 엄격한 UUID 정규식(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)을 선검증하고, ② `${user_id}` 루트부터 BFS 큐(`visitedFolders` 중복 방지, 최대 깊이 `5`, 최대 폴더 `50개`)로 모든 페이지(`limit: 100`, `offset` 증가)의 파일과 하위 폴더를 수집한 뒤, ③ 모든 삭제 후보 경로가 정확히 `${userId}/`로 시작하고 `'..'`을 포함하지 않음을 검증한 후 100개 단위로 `DELETE /storage/v1/object/user-icons`(`{ prefixes }`)를 호출하고, ④ 마지막에 동일 BFS 재조회로 잔존 파일 `0개`를 확인함 | 하위 폴더(`characters/`) 누락, 100개 초과 아이콘 페이지네이션 누락, 빈 문자열/경로 조작으로 인한 타 사용자 아이콘 오삭제 가능성을 모두 0으로 만듦 |
| `D6` | **`DELETE FROM storage.objects` 완전 제거 + 읽기 전용 빈 스토리지 교차 검증 (`mark_account_deletion_storage_completed` & `purge_expired_account_deletion_requests`)**: SQL 어디에서도 `DELETE FROM storage.objects`를 실행하지 않음. 대신 Edge Function이 Storage API 정리를 마치면 `mark_account_deletion_storage_completed(p_request_id)`(`service_role` 전용)가 **`SELECT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'user-icons' AND ...)` 읽기 전용 쿼리**(`protect_delete()` 미발동)로 실제 잔존 객체가 0건임을 DB 측에서 독립 교차 검증한 뒤 `storage_completed_at = COALESCE(storage_completed_at, NOW())`, `status = 'DATA_CLEANUP'`, `locked_until = NULL`, `retry_after = NOW()`로 전환함. 이어 호출되는 `purge_expired_account_deletion_requests(10)` 역시 `status = 'DATA_CLEANUP' AND storage_completed_at IS NOT NULL`인 행만 선택하고 동일한 읽기 전용 `storage.objects` 빈 상태 검사를 한 번 더 수행한 뒤 21개 개인 테이블 + `auth.users`를 삭제함 | Storage API가 실제로 파일을 다 비우기 전에는 어떤 경로로도 `auth.users`가 먼저 삭제되지 않으므로(`FR-003` 준수) 고아 비공개 파일이 영구 잔류하는 사고를 원천 차단함 |
| `D7` | **`purge_expired_account_deletion_requests(integer)` 시그니처 및 단일 진실 공급원 유지 + 행별 Savepoint 격리**: `public.purge_expired_account_deletion_requests(p_limit INTEGER DEFAULT 10) RETURNS INTEGER`의 **1인자 `(integer)` 시그니처와 21개 `DELETE FROM public.<table> WHERE user_id = v_req.user_id;` 목록을 그대로 유지**하여 기존 `TESTS.sql`의 7개 `pg_get_functiondef` 정적 단언(`R35`·`R39`·`R84`·`R93`·`R96`·`R102`·`R135`) 및 `.agents/skills/chronoledger-sql-migration/SKILL.md` §2 규약을 무회귀로 보존함. 루프 내부는 `BEGIN ... EXCEPTION WHEN OTHERS THEN ... END;` 블록(암묵적 Savepoint)으로 감싸 특정 유저 삭제 실패 시 해당 유저의 부분 `DELETE`만 완벽히 롤백하고 실패 상태(백오프 또는 10회차 `MANUAL_REVIEW`)를 기록하며, 배치 내 다른 유저 처리는 계속 진행함(`claim` 단계에서 이미 `attempt_count`를 올렸으므로 `purge` 내부에서는 중복 증가시키지 않음) | 테이블 삭제 목록 이중 관리 위험이 없고, 한 요청의 예외가 전체 배치를 막거나 `attempt_count`/오류 코드 기록까지 롤백시키지 않음 |
| `D8` | **지수 백오프(`1m`~`30m`) 및 10회 상한 `MANUAL_REVIEW` 전환 (`fail_account_deletion_request`, `U2`)**: Storage API 실패 또는 DB 정리 예외 시 `attempt_count >= 10`이면 즉시 `status = 'MANUAL_REVIEW'`, `locked_until = NULL`로 전환함. `attempt_count < 10`이면 `LEAST(30, POWER(2, GREATEST(attempt_count - 1, 0))::int)`분(`1분 → 2분 → 4분 → 8분 → 16분 → 30분(상한)`)만큼 `retry_after = NOW() + ...`를 지연하고 `locked_until = NULL`, `status = CASE WHEN storage_completed_at IS NOT NULL THEN 'DATA_CLEANUP' ELSE 'PENDING' END`로 되돌림. `last_error_code`는 영문 대문자·숫자·밑줄 50자 이내 정화 코드만 저장하고 이메일·토큰·URL 등 PII는 절대 기록·로그 출력하지 않음(Zero-PII) | 일시적 Storage/네트워크 장애 시 점진적으로 복구하되 영구 장애 시 10회에서 안전 정지하며, 이미 스토리지가 비워진 요청(`storage_completed_at IS NOT NULL`)은 재시도 시 Storage API 단계를 건너뛰고 DB 정리부터 재개함 |
| `D9` | **`request_account_deletion` 중복 호출 남용 방어 및 탈퇴 대기 데이터 차단 불변 유지**: ① 이미 `account_deletion_requests` 행이 존재하는 사용자의 `ON CONFLICT (user_id) DO UPDATE`는 `status_token_hash`와 `updated_at`만 갱신하고 기존 `status`·`attempt_count`·`retry_after`·`locked_until`·`storage_completed_at`·`data_completed_at`을 그대로 보존함(활성 워커의 임대 잠금 파괴 및 `attempt_count`/`retry_after`/`MANUAL_REVIEW` 초기화를 통한 웹훅 플러딩 차단). 웹훅 즉시 호출도 해당 행이 현재 실행 가능(`status NOT IN ('COMPLETED', 'MANUAL_REVIEW') AND attempt_count < 10 AND retry_after <= NOW() AND (locked_until IS NULL OR locked_until < NOW())`)할 때만 수행함. ② `account_deletion_is_pending(p_user_id)`(`status <> 'COMPLETED'`)와 21개 개인 테이블의 `RESTRICTIVE` 정책·`block_pending_account_data_mutations()` 트리거는 무변경 유지함 | `PENDING`·`STORAGE_CLEANUP`·`DATA_CLEANUP`·`MANUAL_REVIEW` 전 구간에서 개인 데이터 읽기·쓰기·금전/포인트 변경이 빈틈없이 차단됨 |
| `D10` | **클라이언트 `MANUAL_REVIEW` 문구 정정 및 운영 정체 1건 무개입 자동 수거 (`U3`)**: ① 운영 DB에 정체된 기존 요청 1건(`status = 'PENDING'`, `attempt_count = 0`, `retry_after <= NOW()`, `locked_until IS NULL`)은 마이그레이션 및 웹훅 설정 직후 `SELECT public.dispatch_due_account_deletions();`(또는 다음 5분 크론)가 자동으로 클레임 → `user-icons` 정리 → DB·`auth.users` 삭제 → `COMPLETED`로 마감함. ② `src/lib/account-deletion.ts`의 `MANUAL_REVIEW` 문구를 옛 메일 문구에서 `"정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다. 개인 데이터 접근은 계속 차단됩니다."`로 정정함(`EMAIL_PENDING`·`AUTH_DELETE_PENDING` 타입 분기는 하위 호환을 위해 유지) | 별도 수동 DB `DELETE` 없이 새 파이프라인의 실운영 검증과 정체 해소를 동시에 달성하며 사용자 안내 문구가 실제 동작과 일치함 |

---

## 3. DB 마이그레이션 및 RPC 상세 규격 (`sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`)

전체 마이그레이션은 `BEGIN; ... COMMIT;`으로 감싸고 2회 연속 실행해도 오류 없이 동일한 상태가 되도록 멱등 작성하며, `sql/SCHEMA.sql`에도 신선 설치 결과가 100% 일치하도록 동기화함.

### 3.1 비공개 싱글톤 웹훅 설정 테이블 및 설정·호출 함수

```sql
CREATE TABLE IF NOT EXISTS public.account_deletion_webhook_config (
    id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id = true),
    url TEXT NOT NULL,
    secret TEXT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.account_deletion_webhook_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_deletion_webhook_config FROM PUBLIC, anon, authenticated, service_role;
```

1. **`public.set_account_deletion_webhook_config(p_url TEXT, p_secret TEXT DEFAULT NULL) RETURNS VOID`** (`SECURITY DEFINER SET search_path = public`):
   - `set_push_webhook_config`(`SCHEMA.sql:3138-3165`)과 동일 규격:
     - `v_url` 공백 제거 후 `NULL`이거나 길이 `12..2048` 범위를 벗어나거나 `^https://`로 시작하지 않으면 `ERRCODE = '23514'` 예외 발생.
     - `v_secret` 공백 제거 후 `NULL`이 아니면서 길이 `32..512` 범위를 벗어나면 `ERRCODE = '23514'` 예외 발생(`NULL` 허용은 긴급 일시 중지 스위치 용도).
     - `account_deletion_webhook_config(id, url, secret, updated_at)`에 `id = true`로 upsert.
   - 권한: `REVOKE ALL ON FUNCTION public.set_account_deletion_webhook_config(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;` (오직 SQL Editor 소유자 역할만 실행 가능).

2. **`public.invoke_account_deletion_webhook() RETURNS VOID`** (`SECURITY DEFINER SET search_path = public`):
   - 조회 순서:
     1) `public.account_deletion_webhook_config` (`WHERE id = true`)
     2) `vault.decrypted_secrets` (`name IN ('account_deletion_webhook_url', 'account_deletion_webhook_secret')`, `to_regclass('vault.decrypted_secrets') IS NOT NULL` 및 내부 `BEGIN ... EXCEPTION WHEN OTHERS THEN NULL; END` 격리)
     3) 세션 GUC `current_setting('app.settings.account_deletion_webhook_url', true)` 및 `current_setting('app.settings.account_deletion_webhook_secret', true)`
   - `v_url IS NULL OR v_secret IS NULL`이거나 `to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL`이면 조용히 `RETURN`.
   - `PERFORM net.http_post(url := v_url, body := jsonb_build_object('source', 'db_dispatch'), params := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret), timeout_milliseconds := 5000);`
   - 함수 전체 `EXCEPTION WHEN OTHERS THEN RETURN;` 처리.
   - 권한: `REVOKE ALL ON FUNCTION public.invoke_account_deletion_webhook() FROM PUBLIC, anon, authenticated, service_role;` (`SECURITY DEFINER` 내부 호출 전용).

3. **`public.dispatch_due_account_deletions() RETURNS INTEGER`** (`SECURITY DEFINER SET search_path = public`):
   - ① 먼저 재시도 한도(10회)를 소진하고 잠금이 풀린 미완료 행을 마감함:
     ```sql
     UPDATE public.account_deletion_requests
     SET status = 'MANUAL_REVIEW',
         locked_until = NULL,
         last_error_code = COALESCE(last_error_code, 'MAX_ATTEMPTS_EXCEEDED'),
         updated_at = NOW()
     WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
       AND attempt_count >= 10
       AND (locked_until IS NULL OR locked_until < NOW());
     ```
   - ② 현재 실행 가능한 대기 행 수 `v_due_count`를 계산함:
     ```sql
     SELECT count(*)::integer INTO v_due_count
     FROM public.account_deletion_requests
     WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW')
       AND attempt_count < 10
       AND retry_after <= NOW()
       AND (locked_until IS NULL OR locked_until < NOW());
     ```
   - ③ `v_due_count > 0`일 때만 `PERFORM public.invoke_account_deletion_webhook();` 실행 후 `RETURN v_due_count;` (대기 0건이면 HTTP 호출 없이 `0` 반환).
   - 권한: `REVOKE ALL ON FUNCTION public.dispatch_due_account_deletions() FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION public.dispatch_due_account_deletions() TO service_role;` (`pg_cron` `postgres` 및 운영자 SQL Editor 실행 가능).

### 3.2 상태 머신 RPC 4종 및 `request_account_deletion` 개편

1. **`public.claim_account_deletion_requests(p_limit INTEGER DEFAULT 5) RETURNS SETOF public.account_deletion_requests`** (`SECURITY DEFINER SET search_path = public`, `service_role` 전용):
   - `p_limit < 1 OR p_limit > 20`이면 예외 발생.
   - 먼저 `status NOT IN ('COMPLETED', 'MANUAL_REVIEW') AND attempt_count >= 10 AND (locked_until IS NULL OR locked_until < NOW())`인 행을 `status = 'MANUAL_REVIEW', locked_until = NULL, last_error_code = COALESCE(last_error_code, 'MAX_ATTEMPTS_EXCEEDED'), updated_at = NOW()`로 전환함.
   - 이어 `status NOT IN ('COMPLETED', 'MANUAL_REVIEW') AND attempt_count < 10 AND retry_after <= NOW() AND (locked_until IS NULL OR locked_until < NOW())` 조건으로 `ORDER BY requested_at ASC FOR UPDATE SKIP LOCKED LIMIT p_limit` 대상 행을 잠그고 다음으로 갱신해 `RETURNING request.*` 반환:
     - `status = CASE WHEN request.storage_completed_at IS NULL THEN 'STORAGE_CLEANUP' ELSE 'DATA_CLEANUP' END`
     - `locked_until = NOW() + INTERVAL '5 minutes'`
     - `attempt_count = request.attempt_count + 1`
     - `updated_at = NOW()`

2. **`public.mark_account_deletion_storage_completed(p_request_id UUID) RETURNS BOOLEAN`** (`SECURITY DEFINER SET search_path = public, storage`, `service_role` 전용):
   - `p_request_id IS NULL`이면 예외 발생.
   - `SELECT id, user_id, status INTO v_req FROM public.account_deletion_requests WHERE id = p_request_id FOR UPDATE;` — 없거나 `status IN ('COMPLETED', 'MANUAL_REVIEW')`이면 `RETURN false`.
   - **읽기 전용 빈 스토리지 교차 검증**:
     ```sql
     IF v_req.user_id IS NOT NULL AND EXISTS (
         SELECT 1
         FROM storage.objects
         WHERE bucket_id = 'user-icons'
           AND (
               name LIKE v_req.user_id::text || '/%'
               OR (path_tokens IS NOT NULL AND path_tokens[1] = v_req.user_id::text)
           )
     ) THEN
         RAISE EXCEPTION 'STORAGE_NOT_EMPTY';
     END IF;
     ```
   - 통과 시:
     ```sql
     UPDATE public.account_deletion_requests
     SET status = 'DATA_CLEANUP',
         storage_completed_at = COALESCE(storage_completed_at, NOW()),
         retry_after = NOW(),
         locked_until = NULL,
         updated_at = NOW()
     WHERE id = p_request_id;
     RETURN true;
     ```

3. **`public.fail_account_deletion_request(p_request_id UUID, p_error_code VARCHAR(50) DEFAULT 'WORKER_FAILED', p_storage_completed BOOLEAN DEFAULT false) RETURNS VARCHAR`** (`SECURITY DEFINER SET search_path = public`, `service_role` 전용):
   - `p_error_code`는 ` regexp_replace(upper(coalesce(nullif(btrim(p_error_code), ''), 'WORKER_FAILED')), '[^A-Z0-9_]', '_', 'g')` 후 `left(..., 50)`으로 정화함.
   - 대상 행(`WHERE id = p_request_id AND status <> 'COMPLETED' FOR UPDATE`)에 대해:
     - `v_storage_done := (storage_completed_at IS NOT NULL) OR COALESCE(p_storage_completed, false)` (단, `p_storage_completed = true`는 이미 `mark_account_deletion_storage_completed`를 통과했거나 `storage_completed_at IS NOT NULL`일 때만 유지되도록 안전 처리; 기본값 `false`).
     - `attempt_count >= 10`이면 `v_next_status := 'MANUAL_REVIEW'`, `v_next_retry := retry_after`.
     - `attempt_count < 10`이면 `v_backoff_mins := LEAST(30, POWER(2, GREATEST(attempt_count - 1, 0))::integer)`, `v_next_status := CASE WHEN storage_completed_at IS NOT NULL THEN 'DATA_CLEANUP' ELSE 'PENDING' END`, `v_next_retry := NOW() + make_interval(mins => v_backoff_mins)`.
     - `locked_until = NULL`, `last_error_code = v_code`, `status = v_next_status`, `retry_after = v_next_retry`, `updated_at = NOW()`로 갱신 후 `RETURN v_next_status;`.

4. **`public.purge_expired_account_deletion_requests(p_limit INTEGER DEFAULT 10) RETURNS INTEGER`** (`SECURITY DEFINER SET search_path = public, auth, storage`, `service_role` 전용):
   - **시그니처 `(p_limit INTEGER DEFAULT 10)` 불변 유지**(`TESTS.sql` 7개 `pg_get_functiondef` 호환).
   - 대상 선택:
     ```sql
     SELECT id, user_id, attempt_count
     FROM public.account_deletion_requests
     WHERE status = 'DATA_CLEANUP'
       AND storage_completed_at IS NOT NULL
       AND retry_after <= NOW()
       AND (locked_until IS NULL OR locked_until < NOW())
     ORDER BY requested_at ASC
     FOR UPDATE SKIP LOCKED
     LIMIT p_limit
     ```
   - 각 `v_req`에 대해 **`BEGIN ... EXCEPTION WHEN OTHERS THEN ... END;` (행별 암묵적 Savepoint)** 블록 안에서 실행:
     - **`DELETE FROM storage.objects` 문장은 절대 포함하지 않음**.
     - 방어 심층화 읽기 전용 재검증: `v_req.user_id IS NOT NULL`이고 `storage.objects`(`bucket_id = 'user-icons'`)에 해당 유저 경로 행이 존재하면 `RAISE EXCEPTION 'STORAGE_NOT_EMPTY';`.
     - `v_req.user_id IS NOT NULL`이면 기존 21개 개인 데이터 테이블 `DELETE` 문장(`push_subscriptions`, `user_client_platforms`, `notification_settings`, `notifications`, `feedback_requests`, `schedule_requests`, `game_requests`, `store_point_transactions`, `user_expense_presets`, `expenses`, `incomes`, `subscription_templates`, `personal_memos`, `user_favorite_schedules`, `user_character_presets`, `user_characters`, `character_requests`, `user_games`, `monthly_budgets`, `store_wallets`, `user_finances`)을 순서대로 실행하고 `DELETE FROM auth.users WHERE id = v_req.user_id;`를 실행함(`public.users`는 `ON DELETE CASCADE`, `games.created_by`·`game_characters.created_by`·`feedback_requests.answered_by`는 `ON DELETE SET NULL`).
     - 성공 시 `account_deletion_requests`를 `status = 'COMPLETED', storage_completed_at = COALESCE(storage_completed_at, NOW()), data_completed_at = NOW(), user_id = NULL, locked_until = NULL, last_error_code = NULL, updated_at = NOW()`로 갱신하고 `v_purged_count := v_purged_count + 1`.
     - `EXCEPTION WHEN OTHERS THEN`: 해당 유저의 모든 부분 `DELETE`가 자동 롤백된 뒤, 오류 원인 코드(`SQLERRM = 'STORAGE_NOT_EMPTY'`이면 `'STORAGE_NOT_EMPTY'`, 그 외 `'DB_PURGE_FAILED_' || SQLSTATE`)로:
       - `'STORAGE_NOT_EMPTY'`인 경우 `storage_completed_at = NULL`로 되돌림.
       - `GREATEST(v_req.attempt_count, 1) >= 10`이면 `status = 'MANUAL_REVIEW', locked_until = NULL, last_error_code = v_err_code, updated_at = NOW()`,
       - `10` 미만이면 `attempt_count = GREATEST(attempt_count, 1)`(직접 SQL 호출 대비 최소 1 보장, 정상 클레임 경로에서는 기존 `attempt_count` 유지), `status = CASE WHEN SQLERRM = 'STORAGE_NOT_EMPTY' THEN 'PENDING' ELSE 'DATA_CLEANUP' END`, `retry_after = NOW() + make_interval(mins => LEAST(30, POWER(2, GREATEST(v_req.attempt_count - 1, 0))::integer))`, `locked_until = NULL`, `last_error_code = v_err_code`, `updated_at = NOW()`로 갱신함.

5. **`public.request_account_deletion(p_confirmation_email TEXT) RETURNS TEXT`** (`SECURITY DEFINER SET search_path = public, auth`, `authenticated` 전용):
   - 기존 이메일 일치 검증(`AUTHENTICATION_REQUIRED`, `CONFIRMATION_REQUIRED`) 및 불투명 토큰 생성(`SHA-256` 해시 저장) 유지.
   - `ON CONFLICT (user_id) DO UPDATE`:
     ```sql
     SET status_token_hash = EXCLUDED.status_token_hash,
         updated_at = NOW()
     RETURNING status, attempt_count, retry_after, locked_until
     INTO v_status, v_attempt_count, v_retry_after, v_locked_until;
     ```
   - `v_status NOT IN ('COMPLETED', 'MANUAL_REVIEW') AND v_attempt_count < 10 AND v_retry_after <= NOW() AND (v_locked_until IS NULL OR v_locked_until < NOW())`일 때만 `PERFORM public.invoke_account_deletion_webhook();`을 호출함.

### 3.3 `pg_cron` 작업 교체 (`chronoledger-account-purge`)

`SCHEMA.sql` 말미 `pg_cron` 블록 및 마이그레이션에서 기존 `chronoledger-account-purge`를 멱등 교체(`unschedule` 후 `schedule`)함:
- 스케줄: `*/5 * * * *` (5분 주기 유지)
- 실행 명령: `SELECT public.dispatch_due_account_deletions();` *(기존 `SELECT public.purge_expired_account_deletion_requests(10);` 대체)*

---

## 4. Edge Function 및 클라이언트 상세 규격

### 4.1 신규 Edge Function (`supabase/functions/purge-account-deletions/index.ts`)

`supabase/functions/send-notifications/index.ts`와 동일한 아키텍처 원칙으로 **외부 의존성 0개(순수 `fetch` + Web Crypto, `declare const Deno` 가드)**로 작성하여 `npx tsc --noEmit`·`npm run lint`·Vitest 직접 `import` 테스트를 모두 통과해야 함.

1. **환경변수 인터페이스 (`PurgeAccountDeletionsEnv`)**:
   - `supabaseUrl`: `SUPABASE_URL` (필수)
   - `serviceRoleKey`: `SUPABASE_SERVICE_ROLE_KEY` (필수)
   - `webhookSecret`: `ACCOUNT_DELETION_WEBHOOK_SECRET` (**필수**, 공백 제거 후 최소 `32자` 미만 또는 미설정이면 `503` 반환)

2. **인증 검증 (`verifyWebhookSecret`)**:
   - `req.method !== "POST"` → `405 Method Not Allowed`
   - `req.headers.get("x-webhook-secret")`가 없거나 UTF-8 바이트 길이가 다르거나 바이트별 XOR 누적 결과가 `0`이 아니면 `401 Unauthorized` 반환(길이가 다를 때도 더미 루프를 수행해 상수 시간 비교 보장).

3. **Storage API 재귀 정리 함수 (`purgeUserIconsStorage(userId, env, fetchImpl)`)**:
   - **테넌트 격리 선검증**: `!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)`이면 즉시 `INVALID_USER_ID` 오류 throw(절대 Storage API 호출 금지).
   - `scanUserIconsTree(rootPrefix)`:
     - BFS 큐 시작점 `[rootPrefix]`, `visited = new Set<string>()` (최대 폴더 수 `50`, 최대 슬래시 깊이 `5` 초과 시 `STORAGE_TREE_LIMIT_EXCEEDED` 오류 throw).
     - 각 `folder`에 대해 `offset = 0, 100, 200, ...`으로 `POST ${supabaseUrl}/storage/v1/object/list/user-icons` (`{ prefix: folder, limit: 100, offset, sortBy: { column: "name", order: "asc" } }`) 호출(최대 페이지 `50` 가드).
     - 응답 배열의 각 항목 `item`에 대해:
       - `item.name`이 비어 있거나 `'/'` 또는 `'..'`을 포함하면 `INVALID_STORAGE_ENTRY` 오류 throw.
       - 전체 경로 `entryPath = `${folder}/${item.name}``가 `${rootPrefix}/`로 시작하지 않으면 즉시 오류 throw.
       - `item.id === null`이면 하위 폴더이므로 `visited`에 없을 때 BFS 큐에 추가함(단, `.emptyFolderPlaceholder` 등 파일 엔트리가 아닌 가상 폴더 엔트리만 해당).
       - `item.id !== null`이면 실제 객체이므로 `filePaths`에 추가함.
   - `filePaths.length > 0`이면 100개 단위 청크로 나누어 `DELETE ${supabaseUrl}/storage/v1/object/user-icons` (`Content-Type: application/json`, body `{ prefixes: chunk }`) 호출. HTTP 비정상(`!res.ok`)이면 `STORAGE_REMOVE_FAILED` throw.
   - 삭제 완료 후 `scanUserIconsTree(rootPrefix)`를 1회 다시 호출해 `verifyFiles.length !== 0`이면 `STORAGE_NOT_EMPTY` throw.

4. **요청 처리 루프 (`handlePurgeAccountDeletionsRequest`)**:
   - `POST ${supabaseUrl}/rest/v1/rpc/claim_account_deletion_requests` (`{ p_limit: 5 }`) 호출. 실패 시 `502` 반환, 빈 배열이면 `{ claimed: 0, storageCleaned: 0, completed: 0, failed: 0 }` (`200`) 반환.
   - 클레임된 각 요청 `req`에 대해:
     - `req.user_id !== null && req.storage_completed_at === null`이면 `purgeUserIconsStorage(req.user_id, ...)` 수행(실패 시 `fail_account_deletion_request`에 `p_error_code` 전달 후 `failed += 1`, 다음 요청 진행).
     - 이어 `POST ${supabaseUrl}/rest/v1/rpc/mark_account_deletion_storage_completed` (`{ p_request_id: req.id }`) 호출(실패 시 `fail_account_deletion_request`에 `'STORAGE_VERIFY_FAILED'` 전달 후 `failed += 1`, 다음 요청 진행). 성공 시 `storageCleaned += 1`.
   - `storageCleaned > 0`이면 `POST ${supabaseUrl}/rest/v1/rpc/purge_expired_account_deletion_requests` (`{ p_limit: 10 }`) 호출해 DB 개인 데이터 및 `auth.users` 원자적 영구 삭제 실행, 반환된 정수 건수를 `completed`에 반영함(RPC HTTP 호출 자체가 실패하면 아직 `DATA_CLEANUP`으로 남은 클레임 건들에 대해 `fail_account_deletion_request(..., 'DB_PURGE_RPC_FAILED', true)`를 호출해 백오프 예약).
   - **Zero-PII 로깅**: `console.warn`/`console.error`에는 오직 `request.id`(탈퇴 요청 UUID)와 HTTP 상태 코드·정화 에러 코드만 출력하며, `user_id`, 이메일, 객체 파일명, 웹훅 URL, 시크릿, 서비스 키는 절대 출력하지 않음.
   - 파일 하단 진입점:
     ```ts
     if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
       Deno.serve((req) => handlePurgeAccountDeletionsRequest(req))
     }
     ```

### 4.2 클라이언트 문구 정정 및 아키텍처 문서 동기화

1. **[`src/lib/account-deletion.ts`](../../../src/lib/account-deletion.ts)**:
   - `accountDeletionStatusMessage("MANUAL_REVIEW")` 반환 문자열을 다음으로 변경함:
     `"정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다. 개인 데이터 접근은 계속 차단됩니다."`
   - 나머지 상태(`PENDING`, `STORAGE_CLEANUP`, `DATA_CLEANUP`, `EMAIL_PENDING`, `AUTH_DELETE_PENDING`, `COMPLETED`) 문자열 및 유니온 타입은 하위 호환을 위해 그대로 유지함.
   - [`src/lib/account-deletion.test.ts`](../../../src/lib/account-deletion.test.ts)에 `accountDeletionStatusMessage` 단위 테스트(`MANUAL_REVIEW` 새 문구 포함)를 추가함.

2. **[`docs/architecture.md`](../../architecture.md)** (및 Reviewer/마감 단계에서 Opus/Carbon이 `CLAUDE.md` 80행 동기화):
   - 계정 삭제 구조를 `"request_account_deletion 직후 pg_net 웹훅 + 5분 주기 pg_cron(dispatch_due_account_deletions)이 Edge Function(purge-account-deletions)을 호출해 Storage API로 user-icons 비공개 객체를 먼저 삭제·검증한 뒤, purge_expired_account_deletion_requests가 빈 스토리지를 교차 확인하고 개인 데이터 및 auth.users를 원자적으로 영구 삭제함(최대 10회 지수 백오프 후 MANUAL_REVIEW 전환)"`으로 갱신함.

---

## 5. 인수 기준 (`142-1` ~ `142-10`)

- **`142-1` (`storage.objects` 직접 `DELETE` 완전 제거 및 기존 테이블 삭제 무회귀)**: `purge_expired_account_deletion_requests(integer)` 본문에 `DELETE FROM storage.objects`가 존재하지 않으며, 21개 개인 데이터 테이블 `DELETE` 목록과 1인자 `(integer)` 시그니처가 유지되어 기존 `TESTS.sql` 7개 `pg_get_functiondef` 검사(`R35`·`R39`·`R84`·`R93`·`R96`·`R102`·`R135`)가 모두 통과함.
- **`142-2` (권한 경계 및 웹훅 설정 보호)**: `anon`·`authenticated`가 `account_deletion_webhook_config` 테이블과 `set_account_deletion_webhook_config`·`invoke_account_deletion_webhook`·`dispatch_due_account_deletions`·`claim_account_deletion_requests`·`mark_account_deletion_storage_completed`·`fail_account_deletion_request`·`purge_expired_account_deletion_requests`를 조회·실행할 수 없고(`insufficient_privilege`), `service_role` 역시 `account_deletion_webhook_config` 조회·쓰기 및 `set_account_deletion_webhook_config`·`invoke_account_deletion_webhook` 실행이 차단됨.
- **`142-3` (`set_account_deletion_webhook_config` 유효성 및 `pg_cron` 등록)**: `http://` URL과 32자 미만 시크릿이 `23514`로 거부되고, 유효한 `https://` URL + 32자 이상 시크릿(및 일시 중지용 `NULL` 시크릿) upsert가 단일 행으로 저장되며, `cron.job`에 `chronoledger-account-purge`(`*/5 * * * *`, `SELECT public.dispatch_due_account_deletions();`) 1개만 등록됨.
- **`142-4` (스토리지 미정리 시 계정 삭제 차단 교차 검증)**: `storage.objects`(`bucket_id = 'user-icons'`, `name = '<uid>/profile.webp'` 또는 `'<uid>/characters/<cid>.webp'`)에 행이 1개라도 남아 있는 동안 `mark_account_deletion_storage_completed`와 `purge_expired_account_deletion_requests`가 `STORAGE_NOT_EMPTY`로 거부하여 `auth.users` 및 개인 데이터가 삭제되지 않음.
- **`142-5` (DB 원자적 영구 삭제 및 Savepoint 격리)**: `user-icons` 객체가 0건인 탈퇴 요청에 대해 `claim_account_deletion_requests` → `mark_account_deletion_storage_completed` → `purge_expired_account_deletion_requests` 실행 시 개인 테이블 행과 `auth.users` 행이 모두 삭제되고 `account_deletion_requests`가 `status = 'COMPLETED'`, `user_id IS NULL`, `storage_completed_at IS NOT NULL`, `data_completed_at IS NOT NULL`, `locked_until IS NULL`로 전환됨.
- **`142-6` (지수 백오프 및 10회 한도 `MANUAL_REVIEW` 전환, `U2`)**: 실패 시 `attempt_count`에 따라 `retry_after`가 `1, 2, 4, 8, 16, 30`분 상한으로 지연되고, `attempt_count = 10` 실패(또는 10회 도달 후 임대 만료 상태에서 `dispatch`/`claim` 실행) 시 `status = 'MANUAL_REVIEW'`로 전환되어 이후 `dispatch_due_account_deletions` 및 `claim_account_deletion_requests` 대상에서 영구 제외됨. `MANUAL_REVIEW` 상태에서도 `account_deletion_is_pending(user_id)`는 `true`를 유지해 개인 데이터 접근이 차단됨.
- **`142-7` (`request_account_deletion` 재호출 방어)**: 이미 탈퇴 요청 행이 존재하는 사용자가 `request_account_deletion`을 다시 호출해도 `status_token_hash`만 재발급되고 진행 중 `locked_until`·`attempt_count`·백오프 `retry_after`·`MANUAL_REVIEW` 상태는 초기화되지 않음.
- **`142-8` (Edge Function 보안·재귀 삭제·Zero-PII 단위 테스트)**: Vitest에서 `purge-account-deletions` 핸들러에 대해 ① 비 `POST` `405`·시크릿 미설정 `503`·시크릿 불일치/누락 `401` 거절, ② 루트 파일(`profile.webp`, `<game_id>.gif`) + 하위 폴더(`characters/<char_id>.webp`) + 100개 초과 페이지네이션 전체 조회·일괄 삭제·재조회 0건 확인 후 `mark_account_deletion_storage_completed` + `purge_expired_account_deletion_requests` 호출, ③ 비정상 `user_id` 형식 차단(타 테넌트 보호), ④ Storage API 실패 시 `fail_account_deletion_request` 백오프 기록 및 로그에 `user_id`/파일명/키 미출력을 검증함.
- **`142-9` (🐳 로컬 Supabase 2경로 + 실제 Storage API 왕복 게이트)**: ① 업그레이드 경로(현재 `main` `SCHEMA.sql` → `MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql` 2회 연속 적용)와 ② 신규 설치 경로(`SCHEMA.sql` 단독 적용) 모두 `TESTS.sql` 2회 연속 `PASS`(최종 `ROLLBACK` 포함) 및 두 경로 핵심 함수 정의 `md5` 일치. 추가로 로컬 Supabase Storage API에 실제 테스트 유저의 `user-icons/<uid>/profile.webp` 및 `user-icons/<uid>/characters/<cid>.webp` 2개 객체를 업로드한 뒤 `handlePurgeAccountDeletionsRequest`를 로컬 Supabase URL/서비스 키로 실행해 Storage 객체 0건·`auth.users` 삭제·`status = 'COMPLETED'` 왕복을 실증함.
- **`142-10` (클라이언트 문구 및 정적 빌드 검증)**: `accountDeletionStatusMessage("MANUAL_REVIEW")` 새 문구 테스트를 포함해 `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build`(CSP 주입 및 `check-public-pages.mjs` 포함)가 모두 통과함.

---

## 6. 권장 Run 구성 및 운영 적용 순서

### 6.1 권장 Run 단계 (`r142-account-deletion-storage`)

> `.agents/rules/collaboration.md` §1·§2.1에 따라 SQL/`SECURITY DEFINER` RPC 및 탈퇴 보안 경계 구현·리뷰는 모두 승격 모델(`GPT Codex`, `Gemini 4 Neon High`, `Claude Opus High`, `Gemini 4 Carbon High`)에 배정함(`CLAUDE.md` 동기화는 §2.1 규칙상 Step 3 `Claude Opus High` / `Gemini 4 Carbon High`에서만 수행). `R141`은 이미 `main` 병합이 완료되어 Step 3 사용자 재부팅 확인만 남아 있으므로 파일 충돌 0건으로 즉시 착수 가능함.

| Step | 담당 모델 (Fallback) | 역할 | 범위 |
| :-: | :--- | :--- | :--- |
| **1** | **GPT Codex** *(Fallback 1: `Gemini 4 Neon High — 도구에서 High 선택` / `Claude Opus High — 도구에서 High 선택`)* | `Maker (SQL·RPC·Cron·Types)` 🐳 | `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`(`R142-01`~`R142-04`), `src/types/database.types.ts` 구현 및 🐳 로컬 Supabase 2경로 검증 (`142-1`~`142-7`) |
| **2** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: `Claude Opus High — 도구에서 High 선택` / `GPT Codex`)* | `Maker (Edge Function·Client Copy·Vitest·Docs)` | `supabase/functions/purge-account-deletions/index.ts`, 신규 Vitest 단위 테스트(`supabase/functions/purge-account-deletions/index.test.ts` 또는 `src/lib/purge-account-deletions.test.ts`), `src/lib/account-deletion.ts`·`.test.ts`, `docs/architecture.md` 구현 및 `tsc`·`lint`·Vitest·`next build` 검증 (`142-8`, `142-10`) |
| **3** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택` — Step 1·2 Maker와 다른 독립 모델)* | `Reviewer & Local DB + Storage API Gate` 🐳 | Base↔Target 통합 보안·원자성 정적 리뷰(`review.json`), 🐳 로컬 Supabase 2경로 + 실제 Storage API 파일 업로드·삭제·계정 영구 삭제 왕복 검증(`142-9`) 및 전체 빌드 검증(`test.json`), 통과 시 `main` 병합·`CLAUDE.md` 80행 동기화·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | **사용자** | `Edge Function·운영 DB 적용·정체 1건 해소 확인·앱 배포` | 아래 §6.2 5단계 순서대로 적용 및 운영 정체 요청 1건 `COMPLETED` 전환 확인 |

### 6.2 무장애 운영 적용 순서 (Step 4 사용자 가이드)

> **순서 준수 이유**: Edge Function과 시크릿을 먼저 올려둔 뒤 DB 마이그레이션과 웹훅 URL 설정을 적용해야 첫 호출부터 `404`/`503` 실패 카운트 없이 즉시 `COMPLETED`로 처리됨.

1. **Edge Function 시크릿 등록 및 배포**:
   - 32자 이상 무작위 시크릿 생성(`SEND_NOTIFICATIONS_WEBHOOK_SECRET`과 다른 별도 값).
   - `npx supabase secrets set ACCOUNT_DELETION_WEBHOOK_SECRET="<생성한_시크릿>" --project-ref <project-ref>`
   - `npx supabase functions deploy purge-account-deletions --no-verify-jwt --project-ref <project-ref>`
2. **운영 DB 마이그레이션 적용**:
   - 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql` 전체 실행 및 `sql/README.md` 확인 쿼리 점검.
3. **비공개 웹훅 설정 등록**:
   - 운영 Supabase SQL Editor에서 실행:
     ```sql
     SELECT public.set_account_deletion_webhook_config(
       'https://<project-ref>.supabase.co/functions/v1/purge-account-deletions',
       '<1단계와_동일한_시크릿>'
     );
     ```
4. **정체된 기존 요청 1건(`2026-12-07 05:54 UTC`) 즉시 수거 및 완료 확인**:
   - 운영 Supabase SQL Editor에서 `SELECT public.dispatch_due_account_deletions();` 실행 후 5~10초 뒤 아래 확인 쿼리 점검:
     ```sql
     SELECT id, status, attempt_count, user_id IS NULL AS user_cleared,
            storage_completed_at IS NOT NULL AS storage_done,
            data_completed_at IS NOT NULL AS data_done,
            last_error_code, requested_at, updated_at
     FROM public.account_deletion_requests
     ORDER BY requested_at DESC
     LIMIT 5;
     ```
   - 기대 결과: 정체되어 있던 요청 1건이 `status = 'COMPLETED'`, `user_cleared = true`, `storage_done = true`, `data_done = true`, `last_error_code IS NULL`로 전환되고, 이후 5분 주기 `chronoledger-account-purge` 크론의 `cron.job_run_details.status`가 `succeeded`로 기록됨.
5. **웹·데스크톱 앱 배포**:
   - 루트 `release.bat` 실행(`MANUAL_REVIEW` 안내 문구 정정 반영).
