# R145 관심 일정 알림 N건 묶음·일정 팝업 명세

> 작성: Claude Opus (High), 2026-12-10, 직접 요청(Claude 프로젝트 스레드). 설계 결정 커밋이며 구현은 별도 커밋으로 분리함(`collaboration.md` §2.1-5).
> 계기: 사용자가 「오늘 시작 일정이 여러 개면 N건으로 묶고, 알림을 누르면 세부 일정이 나오게」 한다고 기억했으나, 묶음 결정은 결제 알림(`R118-A`·`R107-B`)에만 있었고 `R118` U3는 일정 알림을 「기존처럼 페이지 이동」으로 정했음. 사용자가 일정 알림도 `R118`처럼 바꾸도록 승인함(2026-12-10).
> 참고: [`docs/archive/specs/r118-payment-notification-report-popup-spec.md`](archive/specs/r118-payment-notification-report-popup-spec.md) §3(A1~A6)·§4(B1~B8).

## 0. 범위와 ID

| ID | 내용 | DB 변경 |
| :--- | :--- | :--- |
| `R145-A` | `FAVORITE_START`(관심 일정 시작 당일)·`FAVORITE_END_D1`(관심 일정 종료 1일 전)을 일정 1건마다 1개 → 사용자·일자·종류당 요약 1개로 바꿈 | 있음 (`enqueue_daily_notifications()` 1·2번 절만) |
| `R145-B` | 상단 알림함에서 두 알림을 누르면 화면 이동 없이 그 날짜의 관심 일정 목록 팝업을 띄움 | 없음 |

## 1. 현행 구조 (2026-12-10 `main` `609765b` 확인)

- `enqueue_daily_notifications()`(`sql/SCHEMA.sql`, 매일 09:00 KST cron) 1번 절이 `start_date = 오늘`인 관심 일정마다 `FAVORITE_START` 1행(`title = '오늘 시작하는 관심 일정이 있습니다'`, `body = '<일정 제목> 일정이 오늘 시작합니다.'`, `source_id = schedule.id`, `scheduled_for = 오늘`, `link_path = '/dashboard?date=오늘'`)을 만듦. 2번 절은 `end_date = 내일`인 관심 일정마다 `FAVORITE_END_D1` 1행(`scheduled_for = 내일`, `link_path = '/dashboard?date=내일'`)을 만듦.
- 중복 방지: 부분 고유 인덱스 `(user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL`.
- 알림함(`notification-bell.tsx`)은 `EXPENSE_D1`·`EXPENSE_DUE_TODAY`·`MONTHLY_REPORT`만 팝업을 띄우고 나머지는 `link_path`로 이동함.

## 2. `R145-A` 관심 일정 요약 알림

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| A1 | `kind`는 `FAVORITE_START`·`FAVORITE_END_D1` 그대로 씀. 새 kind·`CHECK`·설정 토글 변경 없음 | `R118` A1과 같음. 설정·푸시 경로·기존 행 유지 |
| A2 | 1·2번 절을 사용자별 집계(`GROUP BY f.user_id`)로 바꿈. 대상 조건(날짜·설정 토글·탈퇴 대기 제외)은 현행과 같음 | `R118` A2와 같은 모양 |
| A3 | 제목은 1건이어도 항상 건수형: `오늘 시작하는 관심 일정 N건` / `내일 종료되는 관심 일정 N건` | `R118`(`내일 결제 예정 1건`)과 맞춤. 1건일 때 옛 제목 유지 안은 기각(제목 규칙이 두 갈래가 됨) |
| A4 | 본문: N = 1이면 현행 문구(`<제목> 일정이 오늘 시작합니다.` / `<제목> 일정이 내일 종료합니다.`) 유지. N ≥ 2이면 대표 1건 + 나머지 수(`<제목> 외 (N-1)건이 오늘 시작합니다.` / `… 내일 종료합니다.`). 대표는 일정 제목 오름차순·같으면 `id` 오름차순 첫 행. 제목은 현행처럼 `btrim`·빈 값 `관심 일정`·150자 자름, 메모는 넣지 않음 | 일정 제목은 공용 일정이라 결제 알림(금액·항목명 미포함)과 달리 노출해 왔음. 잠금 화면에서도 무엇인지 알 수 있게 1건은 남김. 전체 제목 나열은 기각(푸시 본문 길이) |
| A5 | `source_id = user_id`, `scheduled_for`·`link_path`는 현행과 같음(시작 = 오늘, 종료 = 내일, `/dashboard?date=YYYY-MM-DD`). `ON CONFLICT … DO NOTHING` | 사용자·일자·종류당 1건. 같은 날 재실행 시 N이 늘어도 갱신하지 않음(`R118` A3) |
| A6 | 이미 쌓인 건별 행(`source_id = schedule.id`)은 지우거나 고치지 않음 | 팝업은 `kind`·`scheduled_for`로 찾으므로 옛 행도 동작함(B3) |
| A7 | 전환일 규칙: 마이그레이션 적용 날에는 `enqueue_daily_notifications()`를 손으로 다시 실행하지 않음(그날 09:00 건별 행 옆에 요약 1건이 더 생길 수 있음). `sql/README.md`에 적음 | `R118` A5와 같음. 전환일 1회 한정, 데이터 손상 없음 |
| A8 | 설정 화면 두 토글 설명에 「여러 건이면 N건으로 묶어 1번 알려줌」을 덧붙임. 토글 키·라벨 유지 | 동작 변경 안내 |

### 2.1 DB 변경 (`sql/migrations/MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql`, 재실행 안전)

1. `CREATE OR REPLACE FUNCTION public.enqueue_daily_notifications()`로 1·2번 절만 A2~A5대로 바꿈. 3~8번 절·R120-A 링크 정리·`enqueue_game_budget_notifications`·`enqueue_monthly_report_notifications` 호출은 현행 `SCHEMA.sql`(= `MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql`) 본문을 글자 그대로 둠. `REVOKE`/`GRANT`(service_role 전용) 다시 적음.
2. 테이블·인덱스·제약·RLS·cron·결제 RPC 변경 없음.
3. `sql/SCHEMA.sql` 동기화, `sql/README.md` 적용 순서·확인 쿼리, `sql/tests/TESTS.sql` R39 `FAVORITE_*` 단정 갱신 + `R145A-01` 블록 추가.

### 2.2 인수 기준 (`R145-A`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 145A-1 | 오늘 시작 관심 일정 3건 사용자에게 `FAVORITE_START` 정확히 1행(`title = '오늘 시작하는 관심 일정 3건'`, `source_id = user_id`, `scheduled_for = 오늘`, 본문 `<대표 제목> 외 2건이 오늘 시작합니다.`). 내일 종료 2건이면 `FAVORITE_END_D1` 1행(`… 2건`, `외 1건`). 0건이면 행 없음 | `TESTS.sql` |
| 145A-2 | 1건이면 제목 `… 1건`, 본문은 현행 문구와 같음 | `TESTS.sql` |
| 145A-3 | 같은 날 재실행해도 1행이고 N 불변. 관심 등록하지 않은 일정·다른 날짜 일정은 세지 않음 | `TESTS.sql` |
| 145A-4 | 설정 토글 끔·탈퇴 대기 사용자 제외, 설정 행 없으면 켬으로 처리. 제목·본문에 메모 없음 | `TESTS.sql` |
| 145A-5 | 다른 알림 종류 생성 결과·푸시 경로 불변 | 기존 `TESTS.sql` 전체 회귀 |
| 145A-6 | 마이그레이션 2회 연속 실행 안전, 업그레이드 경로와 신규 경로(`SCHEMA.sql`) 함수 본문 일치 | 🐳 격리 로컬 Supabase 두 경로 (클라우드 스레드에서는 `LOCAL_DB_DEFERRED`) |

## 3. `R145-B` 관심 일정 알림 팝업

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| B1 | 알림함에서 `kind ∈ {FAVORITE_START, FAVORITE_END_D1}`이고 `scheduled_for`가 있으면 읽음 처리 후 **일정 팝업**을 띄움. `scheduled_for`가 `NULL`이면 현행처럼 `link_path` 이동 | `R118` B2와 같은 분기 |
| B2 | 조회: `game_schedules`를 `user_favorite_schedules!inner(user_id)`로 묶어 본인 관심 일정만, `FAVORITE_START`는 `start_date = scheduled_for`, `FAVORITE_END_D1`은 `end_date = scheduled_for`. 열은 `id, title, schedule_type, is_rerun, start_date, end_date, games(name)` | 알림 생성 규칙과 같은 날짜 키. 옛 건별 행도 같은 목록을 보임(A6). 관심 해제·날짜 변경은 지금 데이터대로 보임 |
| B3 | 정렬: 게임 이름 오름차순, 같으면 일정 제목 오름차순 | 같은 게임 일정이 붙어 보임 |
| B4 | 내용: 제목 `M월 D일 시작하는 관심 일정` / `M월 D일 종료되는 관심 일정`(`scheduled_for` 기준), 설명 `알림 이후 바뀐 내용이 반영됨.`, 항목마다 유형 배지(`ScheduleTypeBadge`, 복각 칩 포함)·게임 이름·일정 제목·기간(`M/D ~ M/D`). 버튼 `닫기`·`캘린더에서 보기`(→ `link_path`, 팝업 닫음) | `R118` B4 형태. 항목 클릭 이동은 범위 밖 |
| B5 | 0건이면 `이 날짜에 해당하는 관심 일정이 없음.`, 조회 실패(오프라인 포함)면 `일정을 불러오지 못함.`과 이동 버튼을 보임 | 읽기 전용이라 쓰기 가드 불필요 |
| B6 | 구현: 새 컴포넌트 `src/components/layout/notification-schedule-popup.tsx`(기존 `Dialog` 프리미티브, 열릴 때 1회 조회), 알림함이 팝업 상태를 소유함. 시맨틱 색 토큰만 씀 | `R118` B7과 같음 |
| B7 | 기기 푸시(`sw.js`)·Tauri 토스트 클릭은 바꾸지 않음(`link_path` 이동) | `R118` B8과 같음 |

### 3.1 인수 기준 (`R145-B`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 145B-1 | 두 kind 클릭 시 팝업이 열리고 `router.push`는 호출되지 않음. `scheduled_for = null`·다른 kind는 현행 동작 | Vitest |
| 145B-2 | 시작 알림은 `start_date`, 종료 알림은 `end_date`로 조회하고 B3 정렬·B4 표시가 맞음 | Vitest |
| 145B-3 | 0건·조회 실패에서 깨지지 않고 이동 버튼이 동작함 | Vitest |
| 145B-4 | 390·900·1280 너비, 라이트·다크 테마에서 넘치지 않음(긴 제목 말줄임, 많으면 목록 스크롤) | 실화면 확인(사용자) |

## 4. 운영 적용 순서

1. 사용자가 운영 SQL Editor에서 `MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql` 적용·확인 쿼리 실행(적용 날 함수 수동 재실행 금지, A7).
2. `release.bat` 배포(팝업은 옛 건별 행에서도 동작해 DB 적용 전 배포해도 안전함).
3. 다음 날 09:00 알림이 N건 1개로 오는지, 누르면 팝업이 뜨는지 확인.
