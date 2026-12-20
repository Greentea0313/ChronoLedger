# R151 관리자 요청·건의 접수 알림 설계

- 상태: **설계 확정(2026-12-19)** — 사용자 결정 D1-A(하루 1건 묶음)·D2-B(토글 없이 항상 받음)
- 요청(2026-12-19, 인하): 사용자가 캐릭터·일정·게임 요청 또는 건의를 제출하면 관리자에게 알림이 가도록 추가
- 담당: Claude Opus (High), 직접 요청(큐 비등록). 설계 결정 커밋과 구현 커밋 분리(§2.1-5)
- 독립 리뷰: `sql/**` 트리거·`SECURITY DEFINER` 함수 추가 → 구현 PR은 별도 Opus 리뷰 스레드 필요. 클라우드라 `⚠️ LOCAL_DB_DEFERRED`, 로컬 DB 게이트 통과 전 `main` 병합 금지

## 1. 현재 구조 조사 결과

- 요청 제출 경로: `request-submission-modal.tsx`가 4개 테이블에 클라이언트 직접 `insert`(RLS `INSERT` 정책). RPC 경유 아님
  - `schedule_requests`·`character_requests`·`game_requests`: `request_status` `PENDING`/`APPROVED`/`REJECTED`
  - `feedback_requests`(R84 건의): `PENDING`/`ANSWERED`/`CLOSED`, 하루 제출 수 제한 트리거(`BEFORE INSERT`) 있음
- 알림 방향: 승인·반려·답변 RPC(`approve_*`/`reject_*_request`, `answer_feedback_request`)가 **요청자에게만** `notifications` 행 삽입. 제출 시 관리자 알림 없음
- 알림 전달: `notifications` `AFTER INSERT` 트리거 `trg_notifications_send_webhook` → Edge Function `send-notifications` → `claim_pending_push_notifications`가 `push_enabled`·구독 기기·종류별 토글을 보고 푸시. 웹훅 트리거는 문 단위(`FOR EACH STATEMENT`)라 `ON CONFLICT DO UPDATE` 경로에서도 호출되지만, `claim_*`은 `push_status = 'PENDING'`인 행만 집으므로 `push_status`를 건드리지 않는 갱신은 다시 푸시되지 않음(독립 리뷰 N1 정정)
- 묶음 선례: 일일 알림이 부분 고유 인덱스 `uq_notifications_daily_source (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL`로 하루 1건을 보장함(R145 N건 묶음)
- 데스크톱 OS 토스트(`tauri-notifications.ts`): 알림 `id` 기준 seen 집합 → 같은 행의 내용 갱신은 다시 토스트하지 않음
- 관리자 판정: 정책·RPC와 같이 `auth.users.raw_app_meta_data ->> 'role' = 'admin'` 또는 `public.users.role = 'admin'`
- 관리자 처리 화면: `/admin/requests`(게임·일정·캐릭터·건의 탭)
- 계정 삭제 대기 차단 트리거(`block_pending_account_data_mutations`)는 `auth.uid() = NEW.user_id`일 때만 막음 → 제출자 세션이 관리자 행을 넣는 것은 막히지 않지만, 삭제 대기 관리자에게는 보내지 않도록 따로 거름

## 2. 사용자 결정 항목 (확정: D1-A·D2-B)

| ID | 질문 | 권고 | 대안과 비용 |
| :--- | :--- | :--- | :--- |
| D1 | 알림 묶음 방식 | **A. 관리자별 하루(KST) 1건 묶음** — 첫 제출 때 알림 생성·푸시, 같은 날 이후 제출은 같은 행의 대기 건수 갱신·안읽음 복귀(푸시 없음) | B. 제출마다 1건 → 몰리면 알림·푸시 폭주, 묶음 인덱스 불필요 |
| D2 | 관리자 수신 토글 | A. 관리자 전용 토글 추가(`notification_settings.admin_request_submitted`, 기본 켬) | **B. 토글 없이 항상 수신(선택)** → 설정 화면·`notification_settings` 변경 없음. 웹 푸시는 기존 `push_enabled`·기기 구독을 그대로 따름 |

## 3. 확정 설계 (D1-A·D2-B)

> ⚠️ 2026-12-20 `R151` 후속 N2(PR #50)로 표시 건수·문구가 「KST 오늘 접수 건수」·`오늘 요청·건의 N건 접수됨`으로 바뀌고, 일정·캐릭터·게임 요청 비관리자 삽입의 `created_at`이 `NOW()`로 고정됨. 아래 「대기 건수」 표현은 결정 당시 기록임(`docs/spec/revisions_and_decisions.md` 「R151 후속 N2」)

- **알림 종류**: `ADMIN_REQUEST_SUBMITTED` 신설(`notifications_kind_check` 재생성)
- **발생 시점**: 4개 요청 테이블 `AFTER INSERT FOR EACH ROW` 트리거 `trg_notify_admins_request_submitted` → 함수 `notify_admins_of_request_submission()`(`SECURITY DEFINER`, `SET search_path = public`, 직접 호출 권한 `REVOKE`)
  - 실패한 제출(검증 오류·하루 제한·재시도 전 첫 시도)은 트랜잭션이 롤백돼 알림도 남지 않음
- **수신자**: 관리자 전원 중 ① 제출자 본인 제외 ② 계정 삭제 대기 제외. 종류별 수신 토글 없음(D2-B)
- **묶음**: `scheduled_for = KST 오늘`, `source_id = 고정 상수 00000000-0000-0000-0000-000000000151`(묶음 키 전용, 실제 행 참조 아님)로 넣고 `ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO UPDATE`
  - 갱신 시: `title`·`body`를 최신 대기 건수로(⚠️ 2026-12-20 N2 이후 「KST 오늘 접수 건수」), `read_at = NULL`(안읽음 복귀), `created_at = NOW()`(알림함 맨 위로). `push_status`는 그대로 → 재푸시 없음(웹훅 호출 1회는 생기나 집을 행이 없음)
  - 표시 건수는 접수 시점 값이며, 관리자가 승인·반려·답변해도 그날 행은 갱신하지 않음(독립 리뷰 N2, 수용 기준 밖 — 후속 판단) → ⚠️ 2026-12-20 N2 결정으로 숫자를 오늘 접수 건수로 바꿔 처리 후에도 어긋나지 않게 함(처리 시 갱신 없음 유지, `docs/spec/revisions_and_decisions.md` 「R151 후속 N2」)
  - 관리자가 오늘 알림을 삭제했으면 다음 제출에서 새 행·새 푸시가 생김(의도된 동작)
- **문구**(대기 건수는 4개 테이블 `PENDING` 합계, 0건 종류는 생략) — ⚠️ 2026-12-20 후속 N2로 「KST 오늘 접수 건수」·`오늘 요청·건의 N건 접수됨`으로 바뀜(`docs/spec/revisions_and_decisions.md` 「R151 후속 N2」)
  - 제목: `새 요청·건의가 접수되었습니다 (대기 N건)`
  - 본문 예: `대기 중: 일정 2 · 캐릭터 1 · 건의 1. 요청 관리에서 확인하세요.`
  - 링크: `/admin/requests`
  - 개인정보: 요청 제목·건의 내용·닉네임은 넣지 않음(푸시는 잠금 화면에 노출될 수 있음)
- **안전장치**: 알림 삽입을 `BEGIN … EXCEPTION WHEN OTHERS THEN RAISE WARNING` 블록으로 감싸 알림 실패가 사용자 제출을 막지 않게 함
- **동시성**: 같은 순간 두 제출이 겹치면 `ON CONFLICT`가 행 하나로 합침. READ COMMITTED에서 나중 커밋 쪽 건수가 상대 미커밋 요청 1건을 빠뜨릴 수 있음(표시 건수만 일시적으로 1 적음, 다음 제출 때 바로잡힘). 수용함
- **푸시 게이트**: `claim_pending_push_notifications` 변경 없음. 새 종류는 `request_result` 토글과 무관하고, 기존 공통 조건(`push_enabled`·구독 기기·1일 TTL)만 적용됨
- **설정 화면**: 변경 없음(D2-B)

## 4. 구현 범위

### 4.1 SQL (`chronoledger-sql-migration` 스킬)

- 신규 `sql/migrations/MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql`(재실행 안전): `notifications_kind_check` 재생성, 함수·트리거 4개
- `sql/SCHEMA.sql` 동기화, `sql/README.md` 표 B 행·확인 쿼리, `sql/tests/TESTS.sql` R151 블록
- `src/types/database.types.ts`: `notifications.kind` 유니온

### 4.2 화면 (`src/**`)

- 변경 없음. 알림함(`notification-bell.tsx`)·데스크톱 토스트·Edge Function `send-notifications`는 종류와 무관하게 `title`·`body`·`link_path`를 그대로 씀

### 4.3 수용 기준

| ID | 기준 |
| :--- | :--- |
| AC1 | 일반 사용자가 4종 중 어느 것을 제출해도 각 관리자에게 `ADMIN_REQUEST_SUBMITTED` 알림이 KST 하루 1행으로 생김 |
| AC2 | 같은 날 두 번째 제출은 새 행 없이 같은 행의 제목·본문 건수가 갱신되고 `read_at`이 `NULL`로 돌아감, `push_status`는 바뀌지 않음 |
| AC3 | 관리자 본인 제출·삭제 대기 관리자에게는 알림이 생기지 않음 |
| AC4 | 알림 삽입이 실패해도 요청 제출은 성공함 |
| AC5 | 알림 본문에 요청 제목·건의 내용·제출자 정보가 없음 |
| AC6 | 마이그레이션 2회 적용·`SCHEMA.sql` 새 설치·`TESTS.sql` 통과(로컬 DB 게이트, 클라우드에선 `LOCAL_DB_DEFERRED`) |

## 5. 운영 순서

- 사용자가 Supabase SQL Editor에서 마이그레이션 적용. 앱 화면 변경이 없어 적용 즉시 동작함(`src/**` 변경은 타입 선언뿐)
