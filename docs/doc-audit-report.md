# 주간 문서 감사 보고서 (2026-12-29)

## 개요

- **대상 기간**: 2026-12-22 14시 ~ 2026-12-29 14시(최근 7일). 감사 기준일 2026-12-29(KST, 예약일은 2026-12-27이며 이틀 늦게 실행됨).
- **실행 방식**: 예약 무인 실행(로컬, 최상위 `main` 폴더). 결과 알림은 `docs/handoff.md` `📣 사용자 알림 대기`에 한 줄로 남김. push 안 함.
- **원격 동기화**: `git fetch --prune origin` 후 로컬 `main` = `origin/main`(`05b841b`, ahead 0 / behind 0).
- **갱신 파일**: 7일간 커밋 32건, 문서·SQL·산출물 파일 18개(`R176` Run, `R157`~`R175` 후보 등록·정리 중심). 감사 시작 시 미커밋 변경 없음.
- **GitHub 조회**: `gh api`로 PR 67건 조회 성공함. 열린 PR 없음.

## 이관한 항목

- **`docs/progress.md` → `docs/archive/progress-archive.md` 맨 위**: 2026-12-06 ~ 2026-12-14 항목 124건. 보관 안내 기준일을 `2026-12-14 이전`으로 바꿈.
- **`docs/changelog.md` → `docs/archive/changelog-archive.md` 맨 위**: 2026-12-06 ~ 2026-12-14 절 22개. 안내 기준일 동일하게 바꿈.
- **`docs/to-do.md` → `docs/archive/to-do-archive.md` 맨 위**: 열린 하위 항목이 없는 완료 항목 13건 — `R111`·`R113`·`R114`·`R115`·`R117`·`R123`·`R141`·`R146`·`R147`·`R156`·`R168`·`R174`·`R175`.
- **완료 명세 3건 → `docs/archive/specs/`** (`git mv`, R140):
  - `r146-usage-analytics-spec.md`·`r147-schedule-other-category-spec.md`: 해당 R 항목 `[x]`.
  - `r107-recurring-expense-automation-spec.md`: 열린 항목이 `R107-A-CLEANUP`(사용자 지목 시) 하나뿐임. 미결 6건 승인·자동 확정 동작 확인 완료(2026-12-20).
  - 파일 안 상대 링크와 `docs/**` 유입 링크를 새 위치로 고침(`handoff.md`, `to-do.md`, `spec/revisions_and_decisions.md`, 보관 문서 3종, `r118` 명세). 옮긴 명세와 링크를 고친 운영·명세 문서의 링크 검사 통과함.
- **SQL 4건 → `sql/archive/`**: 아래 「SQL 보관 판정」 참고.
- `docs/handoff.md` 이관 없음(직전 완료 Run `r176` 1개만 있음).
- **보존 확인**: 이관 전후 줄 단위 비교에서 사라진 내용 없음(안내 기준일·링크 대상만 다름).

## SQL 보관 판정

- **근거**: `sql/README.md` 표 B 행 맨 앞 `✅ 운영 적용 YYYY-MM-DD` 표지만 사용함. 이관 날짜 요건 = 표지 ≤ 2026-12-22.
- **이관함 (4건, 본문 무변경 100% 이름 변경, 가드 해당 없음)**:
  - `MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql`(표지 2026-12-20)
  - `MIGRATION_R151B_ADMIN_REQUEST_NOTIFICATION_COUNT.sql`(표지 2026-12-20, `to-do.md`에는 `R151` 하위 `N2`로 기록됨)
  - `MIGRATION_R152_SINGLE_SCHEDULE_NO_END_NOTICE.sql`(표지 2026-12-20)
  - `MIGRATION_R156_PAYMENT_NOTICE_DUE_DATE.sql`(표지 2026-12-22)
  - 표 B 행을 `sql/archive/README.md` 새 절에 그대로 붙임(각 행 `|` 4개). 실행 경로에 옛 경로 참조 없음.
- **이관 제외 (9건)**:
  - `MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`: 가드 ③ `코드 주석 참조`(`src/lib/subscription-sync.ts:132`).
  - `MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql`·`MIGRATION_R107C_AUTO_CONFIRM.sql`·`MIGRATION_R114_GAME_BUDGETS.sql`: 가드 ② 연쇄(남는 `R107A` 행 → `R107C` → `R107B`·`R114`).
  - `MIGRATION_R122_PERSONAL_GIF_ICONS.sql`: 가드 ②(`sql/README.md` §C 로컬 검증 절차가 언급).
  - `MIGRATION_R146_USAGE_ANALYTICS.sql`: 가드 ③(`src/lib/usage-track-keys.test.ts:16`이 파일을 읽음).
  - `MIGRATION_USERS_PROFILE_PRIVACY.sql`: 가드 ①(파일명에 R 번호 없음).
  - `MIGRATION_R155_RECURRING_CONTENT_FLAG.sql`·`MIGRATION_R176_CHARACTER_SOURCE_URL.sql`: 표지 없음(운영 적용 기록 없음).
- **`표지 추가 후보`**: 없음. **stale `확인 필요`**: 없음.
- **PR 리뷰 면제 조건**: `sql/**` 변경은 이름 변경과 `README` 행 이동뿐이라 결정 2026-12-13 D5에 해당함.

## 통과 항목

- **SHA 실재**: 7일 diff 추가 줄의 SHA 형태 문자열 24건 중 23건이 커밋으로 존재함. 나머지 `8088898`은 `run.json` 시각의 소수 자리로 SHA가 아님.
- **SQL 동기화 (`R176`)**: 컬럼·CHECK가 마이그레이션·`SCHEMA.sql`에서 같고, `TESTS.sql` `R176-01`·표 B 확인 쿼리·생성 타입이 있음. 표 B 모든 행 `|` 4개.
- **함수 본문**: `enqueue_daily_notifications`(`R156`)·`notify_admins_of_request_submission`(`R151B`)·`purge_expired_account_deletion_requests`(`R146`)·`approve_schedule_request`(`R155`)의 최신 마이그레이션 본문이 `SCHEMA.sql`과 같음(공백 차이 제외).
- **문체·위치**: 운영 문서 4종의 7일 추가분에서 서술형 존댓말 없음. 외부 세션 경로 기록 없음(규칙 설명·감사 보고서 언급 제외).
- **링크**: 7일간 바뀐 운영 문서·명세(보관 문서 제외)의 상대 링크 모두 대상 있음.
- **지난 감사 경고 해소**: 1·2·6·7·8번 정리됨(`R174`).

## 경고·불일치 (보고만 함, 수정 안 함)

1. **`R155` 운영 SQL 적용 기록 없이 코드가 배포됨 (중요도 상)**: 미적용이어도 코드상 일반 일정 저장은 되고 주기 콘텐츠 지정만 안내 문구와 함께 막힘(`src/app/admin/page.tsx:756`). 구현은 `main` 병합 뒤 `desktop-v0.7.10`(2026-12-22)부터 포함되고 `origin/release`에도 있음. `docs/to-do.md` `R155`는 「독립 Opus 리뷰 대기」·운영 SQL 적용·백필·병합이 모두 `[ ]`이고 표 B에도 적용 표지가 없음. 명세 순서는 SQL → 백필 → 병합 → 배포임. 운영 DB는 조회하지 않아 실제 적용 여부는 모름.
2. **`R155`가 `docs/handoff.md` 예약 표에 없음**: 사용자 작업이 남았으나 안내 행이 없음.
3. **`R176` 배포 상태 문구가 옛 상태임 (중요도 중)**: `docs/handoff.md`·`docs/to-do.md`는 `🚀 배포 필요`인데 병합 `fcaf5d4`는 `desktop-v0.7.12`·`0.7.13`과 `origin/release`에 포함됨. 남은 것은 운영 SQL 적용과 `/admin` 확인으로 보임. `handoff.md`의 「원격 push 안 함」도 옛 상태임.
4. **`R150`·`R152`·`R161` 확인만 남음**: 코드는 이미 배포에 포함됨. `R161`은 `[x]`인데 본문에 「실기기 1회 업스케일 확인 대기」·「배포 필요」가 남아 이관하지 않음. `R152`는 `handoff.md` 예약 표에 행이 없음.
5. **`R153`·`R154` 상태 문구**: `docs/to-do.md`는 `ready: false`인데 두 기능은 2026-12-22 알파로 졸업함(`10b668f`). 졸업 차단 조건 `R154-F2`는 미완임(`to-do.md` 「확인 필요」에 이미 등록됨).
6. **`R107` 머리말이 옛 상태임**: `docs/to-do.md` `R107`은 「Run 등록 대기」, 하위 `R107-A`·`B`·`C`에 배포·동작 확인 「남음」이 있으나 `handoff.md`는 모두 완료로 적음.
7. **`docs/changelog.md` 누락**: `f047a8a`(`R161` 업스케일러 수정)·`22aaa94`(업스케일 실패 안내)·`d9d3f62`(분류 아이콘 바탕) 항목이 없음. `R176` 항목의 「버튼 폭 고정·문구 통일」도 `ab72858`의 2줄 배치·버튼명 복원과 다름.
8. **`CLAUDE.md` 59행 Node 버전**: 「Node 20 (`.nvmrc`)」으로 남아 있음. `R168`에서 24로 통일함.
9. **이관 기록의 상대 링크 (이월)**: 원문을 그대로 옮기는 규칙 때문에 보관 위치에서 깨짐. 이번 이관분은 `progress-archive.md` 25건·`to-do-archive.md` 3건임. 보정 규칙 도입 여부는 사용자 판단 필요함.
10. **옛 경로 문구 (링크 아님)**: `docs/spec/SRS.md` 229행, `src/lib/subscription-sync.ts` 133행, `sql/**` 주석·표가 이관된 `r107`·`r146`·`r147` 명세의 옛 경로를 가리킴.
11. **7일 범위 밖 깨진 링크**: `docs/spec/R64_Classification_Option_Icons_Spec.md` 5행 → `../character-preset-ux-review.md`(현재 `docs/archive/`에 있음).

## 정리 후보 (보고만 함, 삭제 안 함)

### 병합된 워크트리·브랜치

- **후보 없음**. 병합된 `collab/r150-rarity-bulk-ownership`·`collab/r176-admin-character-source-link`와 두 워크트리는 `handoff.md` 사용자 확인 행이 있어 제외함.

### 닫힌 PR(미병합)

- **후보 없음**. 병합 없이 닫힌 PR 7·21의 원격 브랜치는 이미 삭제됨.

### 확인 필요 (후보 아님)

- `origin/claude/project-thread-4spr9s`(2026-12-10): PR 12는 병합됐으나 브랜치가 `origin/main`에 포함되지 않음(앞선 커밋 2개, 스쿼시·리베이스 병합 추정).
- `origin/claude/project-thread-gf82to`(2026-12-14): PR 26 병합 뒤 커밋이 추가됨(끝 `e6015bd` ≠ PR head `6c094bf`).
- `claude/r147-readme-check-query`(로컬·원격, 2026-12-10): 미병합 커밋 1개, PR 없음.
- 로컬 전용 미병합 브랜치 3개(원격 PR 없음): `collab/r13-phase13-1-db-and-r30-icon-resave`(커밋 4개, 2026-11-04)·`collab/r82-version-grouped-schedules`(1개, 2026-11-11)·`collab/require-main-run-sha`(2개, 2026-11-02).
- `git stash` 1건: `carbon-r146-step4`. `R146`이 끝나 필요 여부 확인 필요함.

## 보관 판단

- **명세 유지 (열린 작업 있음)**: `r133`(색인 요청)·`r148`(재리뷰)·`r149`(사용자 설정)·`r150`·`r153`·`r154`·`r155`·`r176`.
- **검토·조사 문서**: 자동 이관 대상이 아님. `pipeline-collaboration-review.md`·`push-notification-research.md`는 주제가 끝난 것으로 보여 `확인 필요`임. 나머지는 열린 R 항목(`R90`·`R112` 등)이 참조함.

## 사용자 확인 필요 (우선순위 순)

1. `R155`: 운영 DB에 `MIGRATION_R155_RECURRING_CONTENT_FLAG.sql`을 적용했는지, 백필과 독립 리뷰를 했는지.
2. `R176`: 운영 DB에 `MIGRATION_R176_CHARACTER_SOURCE_URL.sql`을 적용했는지, `/admin` 동작 확인.
3. 배포된 `R150`·`R152`·`R161`의 화면·실기기 확인과 `R154-F2` 강조색 확인.
4. 실사용 시뮬레이션 봇(`R127`) 연장 여부 — **2026-12-31 종료 예정(감사일 기준 2일 뒤)**.
5. 경고 5~11 문구 정리와 「확인 필요」 브랜치·stash 처리 여부.
6. 이 감사 커밋은 로컬에만 있음 → push 필요함.
