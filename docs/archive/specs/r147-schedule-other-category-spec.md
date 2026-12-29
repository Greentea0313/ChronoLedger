# R147 일정 카테고리 「기타(OTHER)」 추가 설계

- 상태: **설계 확정(2026-12-10)** — 사용자 결정 D1-A(게임 필수)·D2-A(표시 전용) 선택, §3 권고 설계 그대로 확정
- 요청(2026-12-10, 인하): 콜라보·외부 행사처럼 인게임 외적인 일정을 담는 「기타」 카테고리 추가
- 담당: Claude Opus (High), 직접 요청(큐 비등록). 설계 결정 커밋과 구현 커밋 분리(§2.1-5)
- 독립 리뷰: `sql/**` CHECK 제약 변경 포함 → 구현 PR은 별도 Opus 리뷰 스레드 필요

## 1. 현재 구조 조사 결과

- 일정 종류는 이미 4종임: `VERSION`·`PICKUP`·`CONTENTS`·`BROADCAST`(R33에서 `BROADCAST` 추가). 이번 건은 5번째 값 추가이며 R33과 같은 패턴을 따름
- DB 저장 형식: `VARCHAR(30)` + 무명 CHECK 제약(`game_schedules_schedule_type_check`·`schedule_requests_schedule_type_check`). PostgreSQL enum 아님 → `DROP CONSTRAINT IF EXISTS` 후 재생성으로 추가 가능(R33 선례)
- `game_schedules.game_id`·`schedule_requests.game_id`는 `NOT NULL` + `games` FK. 캘린더·사이드바·주간 목록·알림 팝업·공개 게임 페이지가 모두 `games(name)` 조인·게임 아이콘·「내 게임」 필터에 기대고 있음
- 종류별 특수 규칙
  - `is_rerun`(복각)·`pickup_character_ids`·`pickup_new_characters`: `PICKUP` 전용 CHECK 제약 → 기타는 자동으로 금지됨(변경 불필요)
  - 예정 지출 연결: UI는 `VERSION`(버전 패스 `schedule_id`)·`PICKUP`(`pickup_schedule_id`)만 연결 후보로 노출. `CONTENTS`·`BROADCAST`는 표시 전용. DB 트리거 `validate_expense_references`는 종류를 따지지 않고 게임 일치만 검사
  - 날짜 변경 동기화 `sync_version_expenses_trigger`: `IN ('VERSION','PICKUP','CONTENTS','BROADCAST')` 하드코딩 목록. 기타를 넣지 않으면 기타 일정에 연결된 PLANNED 지출(있다면)이 날짜를 따라가지 않음
  - 버전 묶음(R82 `version-schedule-groups.ts`): `PICKUP`·`CONTENTS`만 같은 게임 버전 아래로 묶음, `BROADCAST`는 독립
  - 승인 RPC `approve_schedule_request`: `schedule_type`을 그대로 복사 → 변경 불필요(CHECK만 통과하면 됨)
  - 웹 푸시 Edge Function `send-notifications`: 종류 무관 → 변경 불필요
  - 구독 버전 패스·`update_confirmed_expense_metadata`: `VERSION`·`PICKUP`만 조회 → 영향 없음

## 2. 사용자 결정 항목 (확정: D1-A·D2-A)

| ID | 질문 | 권고 | 대안과 비용 |
| :--- | :--- | :--- | :--- |
| D1 | 기타 일정이 특정 게임에 속해야 하는지 | **A. 게임 필수 유지** — 콜라보·오프라인 행사도 해당 게임 소속으로 등록 | B. 게임 없는 공통 행사 허용 → `game_id NULL` 허용·RLS/조회 조인·캘린더 필터·아이콘·알림·공개 페이지·`validate_expense_references` 등 3+ 모듈 재구성 필요, 별도 Run 규모 |
| D2 | 기타 일정에 예정 지출을 연결할지 | **A. 표시 전용(연결 안 함)** — `CONTENTS`·`BROADCAST`와 같음. 콜라보 굿즈 등은 비게임 카테고리 지출로 따로 기록 | C. 연결 허용 → 지출 모달에 「기타 일정」 연결 선택지 신설·예산 귀속 규칙 검토 필요(돈·원장 영역) |

## 3. 확정 설계 (D1-A·D2-A)

- **값 이름**: `OTHER`, 한국어 라벨 「기타」. 캘린더 타일 배너는 기존처럼 영문 값 그대로 `OTHER` 표시
- **색상**: 시맨틱 토큰 `warning`(호박색) — `bg-warning/15 text-warning border-warning/30`, 모바일 점 `bg-warning`. 기존 4색(초록·남색·보라·빨강)·메모 점(회색)과 겹치지 않음. 복각 칩도 `warning`이나 `PICKUP` 배지 안에서만 쓰여 혼동 낮음
- **표시 순서**: `VERSION`·`PICKUP`·`CONTENTS`·`BROADCAST`·`OTHER`(타일 배너·모바일 점·선택 목록·주간 필터 모두 맨 뒤)
- **버전 묶음**: 묶지 않음(`BROADCAST`와 같은 독립 카드). 외부 행사는 버전 콘텐츠가 아니기 때문
- **날짜 동기화 트리거**: `IN` 목록에 `OTHER` 추가. 현재 UI에서 연결 경로는 없지만 「모든 종류 동기화」 의미를 유지해 향후 연결 허용 시 누락 방지
- **기존 데이터**: 자동 이관 없음. 이미 `CONTENTS`·`BROADCAST`로 등록된 콜라보·행사는 관리자 일정 수정에서 종류만 바꾸면 됨. 후보 확인용 읽기 쿼리는 §5에 둠

## 4. 구현 범위 (확정 후)

### 4.1 SQL (`chronoledger-sql-migration` 스킬, 🐳 로컬 Supabase 게이트 통과 2026-12-10)

- 신규 `sql/migrations/MIGRATION_R147_SCHEDULE_OTHER_TYPE.sql`(재실행 안전)
  - 두 테이블 `*_schedule_type_check` 재생성: `IN ('VERSION','PICKUP','CONTENTS','BROADCAST','OTHER')`
  - `sync_version_expenses_trigger()` `CREATE OR REPLACE`(목록에 `OTHER` 추가)
- `sql/SCHEMA.sql` 동기화, `sql/README.md` 실행 순서·확인 쿼리, `sql/tests/TESTS.sql` R147 블록(`OTHER` 등록 성공·`OTHER`+`is_rerun` 거부·`OTHER`+픽업 캐릭터 거부·요청 승인 시 `OTHER` 반영)
- `src/types/database.types.ts` 두 테이블 `schedule_type` 유니온에 `"OTHER"` 추가

### 4.2 화면 (`src/**`)

- 공용 타입: `ScheduleType`(`schedule-type-badge.tsx`)과 각 파일에 복제된 `"VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST"` 유니온 약 15곳에 `"OTHER"` 추가
- 배지·배너·점: `schedule-type-badge.tsx`(라벨·팔레트), `schedule-banner.tsx`, `desktop-calendar.tsx`(`hasOther`·모바일 점·데스크톱 배너)
- 목록·필터·라벨: `weekly-schedule-list.tsx` 종류 필터 「기타」, `public-game-schedules.tsx` 라벨, `admin/requests/page.tsx`·`user-requests-card.tsx` 삼항 라벨(가능하면 `getScheduleTypeLabel` 재사용)
- 입력: `admin/page.tsx` 일정 등록·수정 선택지, `request-submission-modal.tsx` 사용자 요청 선택지, `request-validation.ts` 허용값
- 변경 없음: `version-schedule-groups.ts`(묶지 않음), 지출 모달·상세 모달(연결 안 함), `subscription-sync.ts`, Edge Function
- 테스트: 위 파일의 기존 `*.test.tsx`에 `OTHER` 사례 추가(배지 라벨·색, 타일 배너·모바일 점, 주간 필터, 요청 검증, 관리자·요청 선택지)
- 문서: `docs/spec/SRS.md` FR-010, `docs/spec/SPEC.md` 일정 종류·동기화 문장, `docs/spec/ChronoLedger_UI_Design_Sheet.md` 색상표, `docs/spec/revisions_and_decisions.md` 결정 기록

### 4.3 수용 기준

| ID | 기준 |
| :--- | :--- |
| 147-1 | 마이그레이션 2회 실행 후 두 테이블 CHECK에 `OTHER` 포함, 오류 없음 |
| 147-2 | `OTHER` 일정에 `is_rerun=true` 또는 픽업 캐릭터 지정 시 DB 거부 |
| 147-3 | `OTHER` 요청 승인 시 공용 일정 종류가 `OTHER`로 반영 |
| 147-4 | 관리자 등록·수정, 사용자 요청 모달에서 「기타」 선택·저장 가능 |
| 147-5 | 캘린더 타일(데스크톱 배너 `OTHER`·모바일 호박색 점), 사이드바·주간 목록 배지 「기타」 표시, 주간 필터 「기타」 동작 |
| 147-6 | 기타 일정은 버전 카드 아래로 묶이지 않음, 지출 모달 연결 후보에 나타나지 않음 |
| 147-7 | `tsc --noEmit`·lint·Vitest·더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` 통과 |
| 147-8 | 🐳 로컬 Supabase 신규 설치·업그레이드 2경로 `TESTS.sql` 통과 — ✅ 사용자 PC 로컬 Supabase에서 두 경로 통과(2026-12-10, `ffc22db`, `LOCAL_DB_DEFERRED` 해소) |

### 4.4 배포 순서

- 운영 SQL(`MIGRATION_R147_*`)을 먼저 적용한 뒤 웹·데스크톱 배포. 반대 순서면 「기타」 저장이 CHECK 위반으로 실패함(구버전 앱은 새 값을 몰라도 표시만 일부 빠질 뿐 오류 없음 — 배지 `LABELS` 조회가 `undefined`가 되는 정도)

## 5. 기존 데이터 확인용 읽기 쿼리 (선택)

```sql
SELECT id, game_id, title, schedule_type, start_date
FROM public.game_schedules
WHERE schedule_type IN ('CONTENTS', 'BROADCAST')
  AND (title ILIKE '%콜라보%' OR title ILIKE '%collab%' OR title ILIKE '%행사%' OR title ILIKE '%팝업%' OR title ILIKE '%오프라인%')
ORDER BY start_date DESC;
```

## 6. 진행 중 Run과의 관계

- `r146-usage-analytics` Step 3(READY)의 허용 범위가 `src/components/**`·`src/app/dashboard/**` 중 `data-track` 부착 대상임. 4.2의 `admin/page.tsx`·`request-submission-modal.tsx`·`weekly-schedule-list.tsx` 등과 같은 파일에 손댈 가능성 있음 → 구현 착수 시점에 Step 3 상태를 다시 확인하고, 겹치면 순서 조정(코디네이터 보고)
- `sql/**`: R146 Step 1은 [PR #15](https://github.com/Greentea0313/ChronoLedger/pull/15) 병합·운영 DB 적용 완료(사용자 확인, 2026-12-10)이며 PR 20은 그 뒤 `main`(`57c98de`) 기준이라 활성 허용 범위·리베이스 충돌 없음. 운영 DB에는 `MIGRATION_R146_*` 다음에 `MIGRATION_R147_*`을 적용하면 됨
