# R155 주기 콘텐츠 지정 필드 명세

- **상태**: 설계 확정(명세 PR #57 `main` 병합, 2026-12-21). 구현 PR [PR #58](https://github.com/Greentea0313/ChronoLedger/pull/58)(`Claude Opus (High)`, 독립 Opus 리뷰 대기, 🐳 로컬 Supabase 게이트 통과 2026-12-21). 이전: U4 사용자 확정, **Carbon 조건부 승인** `#issuecomment-7914574759` → `R155-CREV-001~006` 전부 반영(§12)
- **요청(2026-12-21, 인하)**: 일정 보기 버전 트리(R153)에서 같은 콘텐츠(예: 명조 `역경의 탑`)가 기간에 따라 버전 하위와 「상시·주기 콘텐츠」 두 곳에 갈려 보임. 확정 방향: 관리자가 일정 등록·수정 때 「주기 콘텐츠」 여부를 지정하고, 지정된 콘텐츠는 기간과 관계없이 「상시·주기 콘텐츠」 한 곳에 모으며 같은 이름은 한 행으로 합쳐 기간만 줄마다 나열(R153 §12.4 방식)
- **범위**: `game_schedules` 컬럼 1개 추가, 승인 RPC `approve_schedule_request` 인자 1개 추가, 관리자 일정 등록·수정 폼·요청 승인 화면, R153 트리 판정 규칙 1줄 개정. **금액·원장·포인트 계산 변경 없음**. RLS 정책 변경 없음(§4.3 확인 쿼리로 검증)
- **절차**: 이번 PR은 설계 결정 커밋(명세)만. 구현은 별도 PR·별도 커밋(§2.1-5). `sql/**`·RPC 변경이라 구현은 `Opus (High)` + `chronoledger-sql-migration` 스킬, 구현 PR은 **독립 Opus 리뷰** + **🐳 로컬 Supabase 게이트**(클라우드는 `LOCAL_DB_DEFERRED`, 로컬 통과 전 `main` 병합 금지)
- **클라우드 금지**: 운영 DB 적용, Supabase MCP 상태 변경(`apply_migration`·`deploy_edge_function`·쓰기 `execute_sql`). 운영 적용은 사용자가 SQL Editor에서 직접 함(§8)

## 1. 현재 구조 조사 결과

### 1.1 테이블·제약

- `game_schedules`(`sql/SCHEMA.sql` 「5. 게임 공용 일정」): `game_id`·`title VARCHAR(150)`·`schedule_type`(`VERSION`·`PICKUP`·`CONTENTS`·`BROADCAST`·`OTHER`, 무명 CHECK)·`is_rerun`·`pickup_character_ids`·`is_official`·`start_date`/`end_date`·`start_at`/`end_at`·`*_estimated`·`memo`·`updated_at`·`created_at`
- **콘텐츠 성격을 나타내는 필드 없음**. 버전 연결 필드도 없음(R153 §1) → 현재 트리는 기간으로만 판정
- 종류 전용 플래그 선례: `chk_game_schedules_rerun_pickup CHECK (is_rerun = false OR schedule_type = 'PICKUP')`(R33). 이번 필드도 같은 패턴을 씀
- `schedule_requests`: `game_schedules`와 같은 일정 필드 + `target_schedule_id`(수정 요청)·`request_status`·`pickup_new_characters`·`admin_memo`

### 1.2 쓰기 경로

| 경로 | 위치 | 비고 |
| :--- | :--- | :--- |
| 관리자 일정 등록·수정 | `src/app/admin/page.tsx` `handleSubmit`(직접 `insert`/`update`) | `is_rerun`은 「켰을 때만 보내고, 원래 켜져 있던 일정을 끌 때만 `false`」 패턴(마이그레이션 미적용 DB 호환) |
| 관리자 공식 전환 | 같은 파일, `is_official`만 `update` | 영향 없음 |
| 사용자 요청 승인 | `approve_schedule_request(p_request_id UUID, p_pickup_icon_overrides JSONB DEFAULT NULL)` `SECURITY DEFINER` | 신규는 `INSERT`, 수정은 대상 행 전체 필드 `UPDATE` |
| 승인 RPC 부재 폴백 | `src/app/admin/requests/page.tsx`(`PGRST202`/`42883`일 때만 직접 `insert`/`update`) | 구 DB 전용 경로 |
| 사용자 요청 제출 | `src/components/game/request-submission-modal.tsx` → `schedule_requests` `insert` | |

- RLS: `game_schedules` 읽기 = `authenticated` 전체, `anon`은 `is_official = true`만. 쓰기 = 관리자(`app_metadata.role = 'admin'` 또는 `users.role = 'admin'`) `FOR ALL`. **컬럼 추가로 정책 변경 불필요**(행 단위 정책이라 새 컬럼도 같은 규칙)
- 트리거: `sync_version_expenses_trigger`는 `start_date`/`end_date` 변경 때만 동작 → 플래그만 바꾸는 `UPDATE`는 예정 지출에 영향 없음
- `sql/tests/TESTS.sql` R109-01이 `approve_schedule_request (uuid, jsonb) 단일 오버로드`를 단언함 → 인자 추가 시 이 단언 갱신 필요

### 1.3 읽기 경로

- 게임 페이지 일정 보기(`src/app/dashboard/games/page.tsx`)·관리자 일정 목록은 `select("*")` → 새 컬럼 자동 포함, 미적용 DB에서는 `undefined`
- 공개 일정 페이지·공개 카탈로그(`src/lib/public-catalog.ts` `PUBLIC_SCHEDULE_COLUMNS`)는 컬럼 목록 고정 → 이번 범위에서 추가하지 않음(R153 트리 미적용 화면)
- 캘린더 사이드바 `src/lib/version-schedule-groups.ts`(시작 날짜 기준 묶음)는 R153과 별개 규칙 → 이번 범위 밖(§7)

### 1.4 콘텐츠 일정 실태 (공개 일정 페이지 기준, 2026-12-21)

- 명조 `역경의 탑`: 4주 주기(`12-07 05:00 ~ 01-04 04:59`, `01-04 05:00 ~ 02-01 04:59`). 버전 `3.8`(`~12-22 05:00`)·`4.0`(`12-22 12:00 ~ 02-04 05:00`)과 주기가 어긋나 첫 회차는 「상시·주기」, 둘째 회차는 `4.0` 하위로 갈림(사용자 제보 화면)
- 명조 `종말 매트릭스`·`바닷속 폐허` 등도 이름이 반복되는 주기형. 반대로 버전 이벤트형 콘텐츠는 이름이 1회만 나옴
- 결론: 「이름 반복」은 주기성의 강한 신호이나, 같은 이름의 1회성 이벤트 복각·시즌 번호 붙은 이름(`... 시즌 12`) 등 예외가 있어 **자동 확정 근거로는 부족함**(§10)

## 2. 사용자 결정

| ID | 질문 | 결정 | 고르지 않은 후보 |
| :--- | :--- | :--- | :--- |
| U1 | 주기 콘텐츠 판별 방식 | **관리자가 일정마다 지정**(필드 추가) | 이름 반복 자동 판별, 현행 유지(§10) |
| U2 | 지정된 콘텐츠 위치 | 기간과 관계없이 **「상시·주기 콘텐츠」 한 곳**, 같은 이름은 한 행·기간 줄 나열 | — |
| U3 | 기존 데이터 | 이름이 2회 이상 반복되는 콘텐츠를 **후보로 제안**, 자동 확정 안 함 | 일괄 자동 지정 |
| U4 | 지정 안 된 콘텐츠가 어느 버전에도 완전히 들어가지 않을 때 | **「버전 밖 일정」으로 이동**(2026-12-21 질문 카드, §5.2 R2-b). 「상시·주기」에는 지정 콘텐츠만 남음 | 현행대로 「상시·주기 콘텐츠」(R2, Opus 권고였음) |

## 3. 필드 설계 (Opus 제안)

### 3.1 컬럼

```sql
ALTER TABLE public.game_schedules
    ADD COLUMN IF NOT EXISTS is_recurring_content BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.game_schedules
    DROP CONSTRAINT IF EXISTS chk_game_schedules_recurring_content_type;
ALTER TABLE public.game_schedules
    ADD CONSTRAINT chk_game_schedules_recurring_content_type
    CHECK (is_recurring_content = false OR schedule_type = 'CONTENTS');
```

- **이름**: `is_recurring_content`. 화면 라벨 「주기 콘텐츠」. 트리 코드의 `recurring`(상시·주기 구역)과 같은 어휘. 구독 쪽에는 `recurring` 컬럼이 없어 충돌 없음(`SCHEMA.sql` 검색 결과 0건)
- **타입·기본값**: `BOOLEAN NOT NULL DEFAULT false`. 3상태(`NULL` = 미분류)를 두지 않음 → 「미지정 = 기간 판정(R153 현행)」이 곧 기본 동작이라 별도 상태가 필요 없음
- **제약**: `CONTENTS` 전용. `PICKUP`·`BROADCAST`·`OTHER`·`VERSION`은 `true` 불가. `BROADCAST`·`OTHER`는 이미 「이벤트」 구역(R153 §12.3)이라 플래그가 뜻이 없음
- **인덱스 없음**: 게임 1개 일정 목록을 받아 클라이언트에서 판정하므로 필터 조건으로 쓰지 않음
- `ADD COLUMN ... NOT NULL DEFAULT false`는 PostgreSQL 11+에서 테이블 재작성 없이 메타데이터만 바뀜 → 운영 적용 시 잠금 짧음
- **`schedule_requests`에는 추가하지 않음**(§3.3)

### 3.2 화면 판정 입력

- 클라이언트 타입 `TreeSchedule`에 `is_recurring_content?: boolean | null` 추가. `true`일 때만 지정으로 봄(`undefined`·`null`·`false` = 미지정) → 미적용 DB·구 캐시 응답에서도 현행 동작
- `schedule_type !== "CONTENTS"`인데 `true`인 행(제약상 불가, 방어용)은 무시함

### 3.3 사용자 요청과의 관계

- 사용자 요청 폼에는 필드를 두지 않음. 근거: 주기 여부는 표시 구역을 정하는 운영 분류라 관리자가 일관되게 정해야 함. 사용자 입력을 받으면 승인 때마다 관리자가 다시 판단해야 해 이득이 적음
- 승인 때 관리자가 정함(§4.2)

## 4. 변경 대상

### 4.1 SQL (`sql/migrations/MIGRATION_R155_RECURRING_CONTENT_FLAG.sql`, 재실행 안전)

1. §3.1 컬럼·CHECK 추가
2. `approve_schedule_request` 인자 추가
   - `DROP FUNCTION IF EXISTS public.approve_schedule_request(UUID);` · `DROP FUNCTION IF EXISTS public.approve_schedule_request(UUID, JSONB);` → **`CREATE OR REPLACE FUNCTION`** `public.approve_schedule_request(p_request_id UUID, p_pickup_icon_overrides JSONB DEFAULT NULL, p_is_recurring_content BOOLEAN DEFAULT NULL)`(2회 실행 시 `42723` 방지, `R155-CREV-003`)
   - `sql/README.md` B절 주의 문구(R109 선례 `sql/archive/README.md`와 같음): 구 시그니처(`(UUID)`·`(UUID, JSONB)`)로 `approve_schedule_request`를 다시 정의하는 옛 마이그레이션을 나중에 재실행했다면 오버로드 중복을 없애려고 이 파일을 다시 실행함
   - 단일 오버로드 유지(PostgREST 이름 인자 호출 모호성 방지). 구 앱의 1·2인자 호출은 기본값으로 그대로 동작
   - `REVOKE ALL ... FROM PUBLIC, anon;` `GRANT EXECUTE ... TO authenticated;`를 새 시그니처로 다시 실행
   - 값 결정 규칙(`v_recurring`)

     | 경우 | `p_is_recurring_content` | 저장 값 |
     | :--- | :--- | :--- |
     | 신규 요청 | `NULL` | `false` |
     | 신규 요청 | `true`/`false` | 그 값(비`CONTENTS` + `true`는 CHECK로 거부) |
     | 수정 요청, 요청 종류 `CONTENTS` | `NULL` | **대상 일정의 현재 값 유지** |
     | 수정 요청, 요청 종류가 `CONTENTS` 아님 | `NULL` | `false`(종류가 바뀌어 CHECK 위반으로 승인이 막히는 일 방지) |
     | 수정 요청 | `true`/`false` | 그 값 |

   - 식 고정(`R155-CREV-003`, 별도 `SELECT`·변수 없이 위 표 전 행과 `IF NOT FOUND` 원자성 유지)
     - 신규 `INSERT`: `is_recurring_content` 값 = `COALESCE(p_is_recurring_content, false)`
     - 수정 `UPDATE SET`: `is_recurring_content = COALESCE(p_is_recurring_content, CASE WHEN v_request.schedule_type = 'CONTENTS' THEN game_schedules.is_recurring_content ELSE false END)`
     - 명시 `true` + 비`CONTENTS`는 신규·수정 모두 CHECK `23514`로 거부되고 트랜잭션 전체가 되돌아가 요청은 `PENDING` 유지(조용히 `false`로 바꾸지 않음)
   - 그 밖의 본문(권한 검사·`FOR UPDATE`·픽업 캐릭터·R84 알림)은 그대로
3. `sql/SCHEMA.sql` 동기화(테이블 정의·함수·`REVOKE`/`GRANT` 시그니처), `sql/README.md` B절 실행 순서·확인 쿼리, `sql/tests/TESTS.sql` R155 블록과 R109-01 단언 갱신(§9.1)
4. `src/types/database.types.ts`: `game_schedules` Row·Insert·Update에 `is_recurring_content`, `approve_schedule_request` Args에 `p_is_recurring_content?: boolean`

### 4.1a 구현 PR 필수 동반 변경 (`R155-CREV-004`·`R155-CREV-006`)

- 문서: `docs/spec/revisions_and_decisions.md`·`docs/to-do.md`에 R155 항목(명세 PR에서는 병렬 PR #56과 같은 파일이라 미루었음), `docs/changelog.md`·`docs/progress.md`. R153 명세 §12.3 「버전 밖 일정」 뜻 개정 주석은 명세 PR에서 먼저 추가함
- 타입·주석: `src/app/dashboard/games/page.tsx` `GameScheduleRow`에 `is_recurring_content?: boolean | null`, `src/lib/schedule-version-tree.ts` `ScheduleTreeResult`의 `recurring`·`outside` JSDoc을 R155 정의로 갱신

### 4.2 관리자 화면

- **일정 등록·수정 폼**(`src/app/admin/page.tsx`)
  - `scheduleType === "CONTENTS"`일 때만 체크박스 `주기 콘텐츠` 표시, 도움말 `기간과 관계없이 일정 보기의 「상시·주기 콘텐츠」에 모아 보여 줌`
  - 종류를 `CONTENTS` 밖으로 바꾸면 체크 해제(복각 체크박스와 같은 처리)
  - **신규 등록 미리 체크(제안)**: 같은 게임에 제목(앞뒤 공백 제거)이 같은 `is_recurring_content = true` 일정이 이미 있으면 체크된 상태로 시작하고 `같은 이름 일정이 주기 콘텐츠로 지정되어 있어 미리 체크함` 안내를 보임. 관리자가 해제 가능. 제목을 바꾸면 다시 판단하되, 관리자가 직접 바꾼 체크 상태는 덮어쓰지 않음(`prevOpenRef`와 같은 취지)
  - **지정 이력 보조 조회**(`R155-CREV-002`): 현행 `fetchSchedules`는 미종료 일정(`end_date >= today`)만 받아, 직전 회차가 끝난 뒤 새 회차를 등록하는 흔한 경우에 미리 체크가 안 됨 → 종료 회차까지 포함한 경량 조회 `select("game_id, title").eq("schedule_type", "CONTENTS").eq("is_recurring_content", true)`로 `(game_id, btrim(title))` 집합을 만듦. 미적용 DB(`42703`/`PGRST204`)나 조회 실패면 **빈 집합으로 조용히 폴백**(본 목록·요청 대기열 로드를 막지 않음). 요청 승인 화면도 같은 조회를 씀(현재 `game_schedules`를 조회하지 않음)
  - **일정 복제**(`openDuplicateModal`, `R155-CREV-002`): 원본 플래그 기억값 `originalIsRecurringContent = null`(신규 `insert` 경로), 초기 체크 = 원본 `schedule.is_recurring_content === true` 그대로. 복제 모달에서는 미리 체크 제안이 원본의 명시적 `false`를 덮어쓰지 않음
  - 저장 페이로드: 켰을 때 `is_recurring_content: true`, 원래 `true`였던 일정을 끌 때만 `false`, 그 밖에는 보내지 않음(`is_rerun` 패턴, 미적용 DB 호환)
  - 저장 오류 `42703`/`PGRST204`이고 페이로드에 이 필드가 있으면 `R155 마이그레이션이 적용되지 않았습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요.` 표시(기존 R33·R52 문구보다 먼저 판정)
  - `23514`이고 (페이로드에 이 필드가 있거나 메시지에 `chk_game_schedules_recurring_content_type` 포함)이면 `주기 콘텐츠는 콘텐츠 일정에만 지정할 수 있습니다.` 표시(현행 `describeWriteError`가 `23514`를 R33 복각 문구로 묶는 것보다 먼저 판정, `R155-CREV-005`)
  - 관리자 일정 목록 행: 지정된 일정에 `주기` 작은 배지(`ScheduleTypeBadge` 옆, 의미 토큰 `info`)
- **요청 승인 화면**(`src/app/admin/requests/page.tsx`)
  - **신규** `CONTENTS` 요청 카드에만 `주기 콘텐츠로 승인` 체크박스. 같은 게임·같은 제목 지정 일정이 있으면 미리 체크(위와 같은 제안 규칙)
  - 승인 호출(`R155-CREV-001`): **체크가 켜졌을 때만** `p_is_recurring_content: true`를 넘김. 체크 해제·수정 요청·비`CONTENTS` 요청은 인자를 빼서(`NULL`) §4.1 규칙을 따름(신규는 `false`와 같음). 수정 요청의 플래그 변경은 승인 뒤 일정 수정 폼에서 함
    - 근거: 미적용 DB(2인자 함수만 있음)에 3번째 인자를 넣어 호출하면 PostgREST가 `PGRST202`를 돌려주고, 현행 `isMissingRpcError`가 이를 「함수 부재」로 보고 직접 쓰기 폴백을 탐 → 시각 필드(R85)·R84 승인 알림·주기 지정이 오류 없이 빠진 채 `APPROVED` 됨
  - `p_is_recurring_content: true`를 넣은 호출이 `PGRST202`/`42883`이면 직접 쓰기 폴백으로 넘기지 않고 R155 마이그레이션 미적용 안내를 보이며 요청을 `PENDING`으로 둠
  - RPC 부재 폴백 경로(인자 없이 호출했는데 함수가 없을 때만): 필드를 보내지 않음(구 DB 전용, 컬럼도 없다고 봄)
- **사용자 요청 폼**: 변경 없음(§3.3)

### 4.3 RLS·권한

- 정책 변경 없음. 확인 쿼리(README B절에 추가)

```sql
-- 컬럼·제약
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'game_schedules' AND column_name = 'is_recurring_content';
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conname = 'chk_game_schedules_recurring_content_type';
-- 단일 오버로드·권한
SELECT p.oid::regprocedure, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'approve_schedule_request';
-- 기대: 1행 approve_schedule_request(uuid,jsonb,boolean), anon_exec=false, auth_exec=true
-- 정책 불변
SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'game_schedules' ORDER BY policyname;
```

## 5. 일정 보기 판정 규칙 개정 (R153 §D1·§3.3·§12.4 보완)

### 5.1 개정 규칙

| 종류 | R153 현행 | R155 개정 |
| :--- | :--- | :--- |
| `CONTENTS` + **지정** | 기간 판정 | **부모 버전 탐색을 하지 않고 항상 「상시·주기 콘텐츠」**. 버전 기간에 완전히 들어가도 하위로 가지 않음 |
| `CONTENTS` + 미지정 | 완전 포함 → 하위, 아니면 「상시·주기」 | 완전 포함 → 하위(R153 D1 그대로), **아니면 「버전 밖 일정」**(U4, R2-b) |
| `PICKUP`·`BROADCAST`·`OTHER`·`VERSION` | 현행 | 변경 없음 |

- 구현 위치: `src/lib/schedule-version-tree.ts` `buildScheduleTree`의 `live.forEach` 안, `CONTENTS` 분기 맨 앞에서 `is_recurring_content === true`면 `recurring`에 넣고 다음 일정으로 넘어감. 후보 버전이 없을 때 `CONTENTS`도 `outside`에 넣음(현행 `recurring` 대신)
- 「버전 밖 일정」 구역 뜻 개정: R153 §12.3의 「버전에 시작하지 않은 `PICKUP`만」 → **`PICKUP` + 버전에 완전히 들어가지 않는 미지정 `CONTENTS`**. 구역 안은 현행 같은 기간 묶음(§3.5)·묶음 안 종류 순(`PICKUP` → `CONTENTS`)
- 「상시·주기」 구역 안 처리는 R153 §12.4 그대로: 제목(앞뒤 공백 제거) 같은 일정 한 행, 기간 줄 시작 키 순, 별은 행 단위, 기간 줄마다 `[비공식]`·섞인 별 표시
- 버전 줄 `하위 N개`·`관심 M개`는 지정 콘텐츠를 세지 않음(하위가 아니므로 자동)
- 「관심 일정만」 필터: 현행대로 트리 구성 뒤 필터. 지정 콘텐츠도 같은 규칙
- 지난 일정 기록: 현행(평면, 플래그 무시)
- **버전 없는 게임**: 현행 평면 구조 유지(R153 §4.1). 지정해도 「상시·주기」 구역을 따로 만들지 않음(§6 E8)

### 5.2 미지정 콘텐츠 처리 (U4)

- **확정 R2-b(2026-12-21, 인하 질문 카드)**: 어느 버전에도 완전히 들어가지 않는 미지정 `CONTENTS`는 「버전 밖 일정」으로 보냄 → 「상시·주기 콘텐츠」 구역은 관리자가 지정한 콘텐츠만 뜻함(구역 이름과 분류 일치)
- 영향: 백필 전에는 주기형 콘텐츠 중 버전을 걸치는 회차가 「버전 밖」으로 감 → §8.1에서 **SQL 적용 직후·배포 전에 백필**하도록 순서를 둠. 「버전 밖」이 픽업 전용이던 뜻도 위처럼 바뀜
- 고르지 않은 후보 R2(현행대로 「상시·주기」): 백필 전후 화면 변화가 없고 코드 변경이 더 작지만, 구역 이름이 「지정된 것」만 뜻하지 않아 사용자 제보와 같은 혼동(같은 이름이 지정·미지정에 따라 섞임)이 남음

## 6. 경계 사례

| ID | 경우 | 처리 |
| :--- | :--- | :--- |
| E1 | 지정 콘텐츠가 버전 기간에 완전히 들어감 | 「상시·주기」(지정 우선) |
| E2 | 같은 제목 중 일부 회차만 지정(사용자 제보 상황에서 한 회차만 고친 경우) | 지정 회차는 「상시·주기」, 미지정 완전 포함 회차는 버전 하위, 미지정 걸침 회차는 「버전 밖」 → **갈림이 남음**. 관리자 폼 미리 체크(§4.2)와 확인 쿼리 Q3(§8.2)로 줄임. 화면에서 자동 보정하지 않음(자동 판별 기각, §10) |
| E3 | 지정 콘텐츠를 `PICKUP` 등으로 종류 변경 | 폼이 체크 해제 후 저장. 직접 `UPDATE`로 플래그를 남기면 CHECK `23514` 거부 |
| E4 | 수정 요청이 지정 일정의 종류를 `CONTENTS` 밖으로 바꿈 | 승인 RPC가 `false`로 저장(§4.1 표) |
| E5 | 수정 요청이 지정 일정의 날짜·제목만 바꿈 | 플래그 유지 |
| E6 | 마이그레이션 미적용 DB | 읽기 `undefined` → 전부 미지정 → 완전 포함은 하위, 걸침은 「버전 밖」(「상시·주기」 구역 비어 숨김). 관리자가 지정 저장·지정 승인 시 R155 안내 문구(승인은 `PENDING` 유지, 폴백 없음), 미지정 저장·미지정 승인은 2인자 호출로 정상(`R155-CREV-001`). 지정 이력 보조 조회는 빈 집합 |
| E7 | 마이그레이션 적용 후 구버전 앱(데스크톱 설치본 포함) | 필드를 보내지 않으므로 `DEFAULT false`·기존 값 유지. 구버전 관리자 폼으로 지정 일정의 종류를 바꾸면 CHECK 거부(기존 R33 문구로 보임) → 관리자 1명이라 수용 |
| E8 | 버전 없는 게임의 지정 콘텐츠 | 평면 구조 그대로(구역 분리할 기준 없음) |
| E9 | 지정 콘텐츠 이름 변경(예: 시즌 번호 추가) | 다른 이름이면 다른 행. 합침은 제목 완전 일치만(R153 §12.4) |
| E10 | 지정 콘텐츠가 과거로 넘어감 | 지난 일정 기록에만 1번(R153 §3.2 순서 유지) |
| E11 | 비공식 지정 콘텐츠 | 게스트·`anon`은 비공식 미노출(RLS 현행), 로그인 사용자 기간 줄에 `[비공식]` |
| E12 | 같은 제목이 다른 게임에 있음 | 미리 체크는 같은 `game_id` 안에서만 |

## 7. 범위 밖

- 캘린더 데스크톱 사이드바(`version-schedule-groups.ts`)·모바일 주간 목록·알림 팝업: 플래그 미반영(R153과 같은 판단). 사이드바도 지정 콘텐츠를 버전 아래에서 빼는 것은 후속 후보
- 공개 게임 일정 페이지·공개 카탈로그 컬럼 추가: R153 트리 미적용 화면이라 제외
- 사용자 요청 폼의 주기 지정, 크롤링 수집 경로 자동 지정: 제외
- 화면 노출은 R153 베타 기능 `schedule-version-tree` 게이트를 그대로 탐(새 베타 키 없음). 관리자 폼 체크박스는 관리자 전용이라 게이트 없이 노출

## 8. 운영 적용 절차·백필·롤백

### 8.1 적용 순서 (사용자 수행, 클라우드 금지)

1. 🐳 로컬 Supabase 신규 설치·업그레이드 두 경로에서 `TESTS.sql` 통과(구현 PR 게이트)
2. 운영 SQL Editor에서 `MIGRATION_R155_RECURRING_CONTENT_FLAG.sql` 실행 → §4.3 확인 쿼리
3. **구현 PR 병합 전에** §8.2 후보 쿼리로 백필 대상 검토 → 관리자가 고른 id만 §8.3으로 지정(U4 R2-b 때문에 백필 전 병합하면 주기형 걸침 회차가 「버전 밖」으로 감). `main` 병합 = 베타 자동 배포(R149)라 이 순서가 화면 순서임
4. 구현 PR `main` 병합(베타 배포) → 베타 주소에서 사용자 제보 화면(명조 `역경의 탑`) 재확인
5. 웹·데스크톱 운영 배포(`release.bat`). 순서가 어긋나도 E6처럼 동작하나, 관리자가 지정 저장을 시도하면 실패함

### 8.2 백필 후보 쿼리 (읽기 전용, 자동 확정 없음)

```sql
-- Q1. 같은 게임에서 제목이 2회 이상 반복되는 CONTENTS (1순위 후보)
SELECT g.name AS game, btrim(s.title) AS title, count(*) AS n,
       min(s.start_date) AS first_start, max(s.end_date) AS last_end,
       bool_or(s.is_recurring_content) AS any_flagged,
       string_agg(s.start_date || '~' || s.end_date, ', ' ORDER BY s.start_date) AS periods,
       string_agg(quote_literal(s.id::text), ', ' ORDER BY s.start_date) AS ids_for_8_3
FROM public.game_schedules s JOIN public.games g ON g.id = s.game_id
WHERE s.schedule_type = 'CONTENTS'
GROUP BY g.name, s.game_id, btrim(s.title)
HAVING count(*) >= 2
ORDER BY g.name, n DESC, title;

-- Q2. 숫자·괄호 꼬리만 다른 제목 (2순위, 사람이 보고 판단)
SELECT g.name AS game,
       regexp_replace(btrim(s.title), '\s*(\(.*\)|시즌\s*\d+|\d+)\s*$', '') AS base_title,
       count(*) AS n, array_agg(btrim(s.title) ORDER BY s.start_date) AS titles,
       string_agg(quote_literal(s.id::text), ', ' ORDER BY s.start_date) AS ids_for_8_3
FROM public.game_schedules s JOIN public.games g ON g.id = s.game_id
WHERE s.schedule_type = 'CONTENTS'
GROUP BY g.name, base_title
HAVING count(*) >= 2 AND count(DISTINCT btrim(s.title)) >= 2
ORDER BY g.name, base_title;

-- Q3. 부분 지정(같은 제목 중 일부만 지정, E2) 점검 — 백필 후·정기 점검용
SELECT s.game_id, btrim(s.title) AS title,
       count(*) FILTER (WHERE s.is_recurring_content) AS flagged,
       count(*) FILTER (WHERE NOT s.is_recurring_content) AS unflagged,
       string_agg(quote_literal(s.id::text), ', ' ORDER BY s.start_date) FILTER (WHERE NOT s.is_recurring_content) AS unflagged_ids_for_8_3
FROM public.game_schedules s
WHERE s.schedule_type = 'CONTENTS'
GROUP BY s.game_id, btrim(s.title)
HAVING count(*) FILTER (WHERE s.is_recurring_content) > 0
   AND count(*) FILTER (WHERE NOT s.is_recurring_content) > 0;
```

- `ids_for_8_3` 열은 `'uuid', 'uuid'` 형식이라 §8.3 `ARRAY[...]::uuid[]` 안에 그대로 붙여 넣음(`R155-CREV-005`)
- 1회만 나온 콘텐츠도 주기형일 수 있음(신규 콘텐츠 첫 회차) → 관리자 폼에서 개별 지정

### 8.3 지정 실행 틀 (관리자가 id를 직접 채움)

```sql
BEGIN;
UPDATE public.game_schedules
SET is_recurring_content = true, updated_at = NOW()
WHERE schedule_type = 'CONTENTS'
  AND id = ANY (ARRAY[
    -- Q1 결과에서 고른 id만 붙여 넣음
  ]::uuid[])
RETURNING id, title, start_date;
-- 행 수·제목 확인 후 COMMIT, 다르면 ROLLBACK
COMMIT;
```

- 관리자 일정 수정 폼에서 한 건씩 지정해도 같음. 위 틀은 건수가 많을 때만 씀

### 8.4 롤백

- **앱만 되돌림**: 구버전은 컬럼을 무시하므로 DB는 그대로 둬도 됨(안전)
- **지정 해제만**: `UPDATE public.game_schedules SET is_recurring_content = false WHERE is_recurring_content;` → R155 앱이 그대로면 **걸침 콘텐츠가 모두 「버전 밖 일정」으로 가고 「상시·주기」 구역은 빔**(U4 R2-b). R153처럼 걸침 콘텐츠를 「상시·주기」에 자동 배치하는 화면으로 되돌리려면 앱 롤백이 필요함(`R155-CREV-003`)
- **스키마 되돌림**(앱을 먼저 R155 이전으로 되돌린 뒤)
  1. 지정 목록 보관: `SELECT id FROM public.game_schedules WHERE is_recurring_content;` 결과 저장
  2. 이전 커밋 `sql/SCHEMA.sql`의 `approve_schedule_request(UUID, JSONB)` 정의로 `DROP FUNCTION ...(UUID, JSONB, BOOLEAN)` 후 재생성·`REVOKE`/`GRANT` 재실행. 함수가 잠시 없는 틈(`PGRST202`)이 생기지 않게 **`BEGIN; ... COMMIT;` 한 트랜잭션**으로 묶음
  3. `ALTER TABLE public.game_schedules DROP CONSTRAINT IF EXISTS chk_game_schedules_recurring_content_type, DROP COLUMN IF EXISTS is_recurring_content;`
- 금액·원장 데이터와 무관하므로 롤백으로 지출이 바뀌지 않음

## 9. 테스트 케이스 (구현 PR 인수 기준)

### 9.1 SQL (`sql/tests/TESTS.sql` R155 블록)

| ID | 역할 | 경우 | 기대 |
| :--- | :--- | :--- | :--- |
| S1 | fixture | 마이그레이션 2회 실행 | 오류 없음, 컬럼 `boolean NOT NULL DEFAULT false`, CHECK 1개 |
| S2 | fixture | 기존 행 | 전부 `false` |
| S3 | admin | `CONTENTS` + `true` INSERT | 성공 |
| S4 | admin | `PICKUP`·`BROADCAST`·`OTHER`·`VERSION` + `true` INSERT | `23514` 거부 |
| S5 | admin | 지정 `CONTENTS`를 플래그 유지한 채 `PICKUP`으로 UPDATE | `23514` 거부. 플래그 함께 `false`면 성공 |
| S6 | B(일반 사용자) | `is_recurring_content` UPDATE | 0행(RLS) |
| S7 | anon | 공식 일정 조회 | 컬럼 읽힘, 비공식 행 없음(현행) |
| S8 | fixture | `approve_schedule_request` 오버로드 | `(uuid, jsonb, boolean)` 1개만, anon 실행 불가·authenticated 가능(R109-01 단언 갱신) |
| S9 | admin | 신규 `CONTENTS` 요청, 인자 없음 | 새 일정 `false` |
| S10 | admin | 신규 `CONTENTS` 요청, `p_is_recurring_content => true` | `true` |
| S11 | admin | 신규 `PICKUP` 요청, `true` | `23514`로 승인 실패, 요청 `PENDING` 유지(트랜잭션 원자성) |
| S12 | admin | 지정 일정 수정 요청(종류 `CONTENTS`, 날짜만 변경), 인자 없음 | `true` 유지 |
| S13 | admin | 지정 일정 수정 요청(종류 `PICKUP`으로 변경), 인자 없음 | `false`로 승인 성공 |
| S14 | admin | 수정 요청, `false` 명시 | `false` |
| S15 | admin | 1인자 호출 `approve_schedule_request(id)` | 하위호환 성공(R109 기존 단언 유지) |
| S16 | B | `approve_schedule_request` 호출 | `관리자 권한이 필요합니다.` 거부(현행) |
| S17 | admin | 지정 일정 플래그만 UPDATE | 연결 PLANNED 지출 날짜 불변(`sync_version_expenses_trigger` 미동작) |
| S18 | admin | 승인 시 R84 알림 | 현행대로 1건 생성 |

### 9.2 순수 함수 (`src/lib/schedule-version-tree.test.ts`)

| ID | 경우 | 기대 |
| :--- | :--- | :--- |
| T25 | 지정 `CONTENTS`가 버전 기간에 완전히 들어감 | `recurring`, 버전 `childCount`에 없음 |
| T26 | 같은 제목 지정 2건(하나는 버전 안, 하나는 걸침) | `recurring` 1행·기간 2줄(사용자 제보 화면 재현) |
| T27 | 미지정 `CONTENTS` 완전 포함 / 걸침 | 하위 / `outside`(U4 R2-b, `recurring`에 없음) |
| T27b | 「버전 밖」에 미지정 `CONTENTS`와 `PICKUP`이 같은 기간 | 같은 묶음, 묶음 안 `PICKUP` 먼저 |
| T28 | `is_recurring_content` 없음(`undefined`)·`null` | 미지정과 같음 |
| T29 | `PICKUP`에 `is_recurring_content: true`(방어) | 무시, 픽업 규칙 |
| T30 | 「관심 일정만」 + 지정 콘텐츠 관심 | `recurring`에만 남고 버전 줄 맥락 유지 안 함 |
| T31 | 버전 없는 게임 + 지정 콘텐츠 | 평면(`flat`), `recurring` 빈 배열 |

- **기존 R153 테스트 이행 규칙**(`R155-CREV-004`): 현행 `schedule-version-tree.test.ts`·`dashboard/games/page.test.tsx`는 미지정 걸침 `CONTENTS`가 `recurring`으로 간다고 단언함 → ① 「걸침이면 상시·주기가 아님」을 보는 경계 케이스(T2/T3/T4의 `late`·`before`)는 단언을 `outside`로 바꿈(픽스처는 미지정 유지) ② 상시·주기 구역 동작 자체를 보는 케이스(같은 이름 합침·T23·T24·관심 필터·화면 합친 행·`[비공식]`·섞인 별)는 픽스처에 `is_recurring_content: true`를 붙이고 단언은 그대로 둠. 단언을 지우거나 건너뛰지 않음

### 9.3 화면

- 관리자 폼(`src/app/admin/page.test.tsx`): 체크박스는 `CONTENTS`일 때만, 종류 변경 시 해제, 같은 게임·같은 제목 지정 일정 있으면 신규 등록 미리 체크·안내 문구(**종료된 회차만 지정돼 있어도** 보조 조회로 미리 체크), 보조 조회 `42703` 시 목록 정상·미리 체크 없음, 사용자가 해제한 뒤 제목을 바꿔도 다시 체크하지 않음, 복제 시 원본 값 복사·원본 `false`를 미리 체크가 덮지 않음, 페이로드(켬 → `true`, 원래 `true` 끔 → `false`, 그 밖 키 없음), `42703`·`PGRST204` 시 R155 문구, 플래그 관련 `23514` 시 주기 콘텐츠 문구(R33 문구 아님), 목록 `주기` 배지
- 요청 승인(`src/app/admin/requests/page.test.tsx`): 신규 `CONTENTS` 요청만 체크박스, 미리 체크 규칙(보조 조회), 체크 켬 → `p_is_recurring_content: true` 전달, **체크 해제·수정·비`CONTENTS` 요청은 인자 키 없음**, `true` 호출이 `PGRST202`면 직접 쓰기 폴백 미호출(`insert`/`update` 미호출 단언)·R155 안내·요청 `PENDING`, 인자 없는 호출의 `PGRST202`는 현행 폴백 유지
- 일정 보기(`src/app/dashboard/games/page.test.tsx`): 사용자 제보 데이터(`역경의 탑` 2회차, 둘 다 지정)에서 「상시·주기」 1행·기간 2줄, `4.0` 하위에 `역경의 탑` 없음
- 검증 명령: `tsc --noEmit`, `npm run lint`, `npx vitest run`, 더미 공개 변수 + `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`

## 10. 결정 이력과 기각 후보

| 항목 | 후보 | 판단 | 기각 사유·예상 문제 |
| :--- | :--- | :--- | :--- |
| 판별 방식 | **일정별 관리자 지정 필드(채택)** | 사용자 확정 | 단점: 새 회차마다 지정 필요 → 미리 체크로 완화, 부분 지정(E2) 가능 |
| 판별 방식 | 이름 반복 자동 판별(같은 게임·같은 제목 2회 이상이면 주기) | 사용자 기각 | 첫 회차는 반복 전이라 판정 불가(2회차 등록 순간 1회차 위치가 바뀜). 1회성 이벤트 복각·같은 이름 다른 성격 콘텐츠를 잘못 묶음. 조회 범위(최근 6개월)에 따라 판정이 달라짐. 관리자가 예외를 고칠 수단이 없음 |
| 판별 방식 | 현행 유지(기간 판정만) | 사용자 기각 | 사용자 제보 문제(같은 콘텐츠가 두 구역으로 갈림)가 그대로 남음 |
| 판별 방식 | 게임별 「주기 콘텐츠 이름」 목록 테이블(`game_recurring_contents(game_id, title)`) | 기각(Opus) | 새 회차가 자동으로 따라오는 장점은 있음. 그러나 새 테이블·RLS·관리 화면이 필요하고, 제목 오타·시즌 번호 변경 시 조용히 빠짐. 일정 수정과 목록 수정이 따로 놀아 원인 추적이 어려움(§11 C2) |
| 판별 방식 | 콘텐츠 종류 하위 분류(`content_kind`: `RECURRING`·`EVENT`·...) | 기각(Opus) | 지금 필요한 구분은 2가지뿐. 값 목록 설계가 새 결정을 낳음. 필요해지면 불리언에서 이행 가능 |
| 저장 위치 | `schedule_requests`에도 컬럼 추가(사용자 제안) | 기각(Opus) | §3.3. 사용자 화면 변경·승인 때 재판단 필요, 이득 적음 |
| 3상태 | `NULL` = 미분류 허용 | 기각(Opus) | 미지정 = 기간 판정이 곧 기본 동작이라 상태를 늘릴 이유 없음. `NOT NULL`이 쿼리·타입을 단순하게 함 |
| 승인 RPC | 인자 대신 승인 뒤 별도 `UPDATE` | 기각(Opus) | 두 번 호출이라 원자성 없음. 수정 요청이 종류를 바꾸면 RPC 안 `UPDATE`가 CHECK에 걸려 어차피 RPC 수정 필요 |
| 종류 변경 | 트리거로 비`CONTENTS` 전환 시 플래그 자동 해제 | 기각(Opus) | 조용한 데이터 변경. CHECK 거부 + 폼 해제가 의도를 드러냄(복각과 같은 방식) |
| 백필 | 후보 일괄 자동 지정 | 사용자 기각(U3) | 자동 판별과 같은 오판 위험. 후보 쿼리 + 관리자 선택 |
| 미지정 걸침 콘텐츠 | 현행대로 「상시·주기」(R2) | 사용자 기각(U4) | 구역 이름과 분류가 어긋나 지정·미지정 회차가 같은 구역에 섞임. 백필 전후 화면 변화가 없다는 장점은 §8.1 순서(배포 전 백필)로 대신함(§5.2) |

## 11. Carbon 검토 요청 항목

- 각 항목에 「선택안보다 나은 후보가 있는지」 판단과 근거를 요청함. 사용자 결정(U1~U4)도 고르지 않은 후보와 함께 다시 볼 대상임

1. **C1 판별 방식**: 일정별 불리언 플래그(관리자 지정)가 이름 반복 자동 판별·현행 유지보다 나은가? 자동 판별의 「첫 회차 판정 불가·관리자 예외 수단 없음」 기각 사유가 타당한가? 플래그 + 이름 반복 「제안」 조합(미리 체크) 외에 더 예측 가능한 혼합안이 있는가?
2. **C2 저장 단위**: 회차(일정 행)마다 지정하는 방식과 게임별 「주기 콘텐츠 이름」 목록(§10)을 비교하면 어느 쪽이 운영 부담·부분 지정(E2) 위험·데이터 정합성 면에서 나은가? `content_kind` 열거형으로 미리 넓혀 둘 이유가 있는가?
3. **C3 승인 RPC**: `approve_schedule_request`에 `p_is_recurring_content BOOLEAN DEFAULT NULL`을 더하고 `DROP FUNCTION`으로 단일 오버로드를 유지하는 방식, `NULL` 처리 표(§4.1, 수정 요청은 대상 값 유지·종류 변경 시 `false`)가 맞는가? 사용자 요청 쪽(`schedule_requests`)에 컬럼을 두지 않는 판단에 빈틈이 있는가? 구 앱·미적용 DB 순서(E6·E7) 위험을 더 줄일 방법이 있는가?
4. **C4 판정 규칙 개정**: 「지정이면 부모 탐색 없이 항상 상시·주기」가 R153 D1과 충돌 없이 맞물리는가? 미지정 걸침 콘텐츠를 「버전 밖」으로 보내는 확정안(R2-b)이 「상시·주기」에 두는 R2보다 나은가? 「버전 밖」에 픽업과 콘텐츠가 섞이는 것이 혼란스럽지 않은가? 부분 지정(E2)을 화면에서 보정하지 않는 판단이 맞는가?
5. **C5 백필·롤백**: 후보 쿼리 Q1~Q3와 id 목록 기반 지정 틀이 오판 없이 충분한가? 롤백 절차(앱 먼저 → 함수 복원 → 컬럼 삭제)에 순서상 위험이 있는가?

## 12. Carbon 교차 검증 반영 (2026-12-21)

- 리뷰: `Gemini 4 Carbon (High)` 조건부 승인, PR #57 `#issuecomment-7914574759`(대상 `de18ca3`). C1~C5 모두 승인, §10 기각 후보 중 선택안보다 나은 후보 없음으로 판정
- 사용자 결정 U1~U4·필드 설계·판정 개정 변경 없음. 지적 6건은 모두 경계 처리·식·문구 보완이라 명세에 반영함

| ID | 등급 | 지적 | 반영 위치 |
| :--- | :--- | :--- | :--- |
| `R155-CREV-001` | P2 | 승인 화면이 3번째 인자를 늘 보내면 미적용 DB에서 `PGRST202` → 직접 쓰기 폴백 오발동, 시각·알림·지정 무음 유실 | §4.2 요청 승인 「승인 호출」, E6, §9.3 |
| `R155-CREV-002` | P2 | 미리 체크용 지정 이력 조회 경로 없음(종료 회차·승인 화면), 일정 복제 규칙 누락 | §4.2 「지정 이력 보조 조회」·「일정 복제」, E6, §9.3 |
| `R155-CREV-003` | P2 | `CREATE FUNCTION`이면 2회 실행 `42723`, 수정 승인 식 미고정, 롤백 문구가 U4 이전 기준 | §4.1(`CREATE OR REPLACE`·README 주의·`COALESCE` 식), §8.4 |
| `R155-CREV-004` | P3 | R2-b로 깨지는 기존 R153 테스트 이행 기준, 문서 동기화 범위 | §9.2 이행 규칙, §4.1a, R153 명세 §12.3 주석 |
| `R155-CREV-005` | P3 | `23514` 오류 문구 분기, 백필 쿼리 id 붙여넣기 | §4.2 오류 문구, §8.2 `ids_for_8_3` |
| `R155-CREV-006` | P4 | `GameScheduleRow` 타입·`ScheduleTreeResult` 주석 | §4.1a |

- 추가 확인(지적 근거 대조): `src/app/admin/page.tsx` `fetchSchedules`의 `.gte("end_date", today)`, `openDuplicateModal`, `describeWriteError`의 `23514` 묶음, `src/app/admin/requests/page.tsx` `isMissingRpcError`(`PGRST202`/`42883`)와 `game_schedules` 미조회, `schedule-version-tree.test.ts` T2/T3/T4·합침 케이스의 `recurring` 단언을 코드에서 직접 확인함

