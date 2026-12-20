# 주간 문서 감사 보고서 (2026-12-20)

## 개요

- **대상 기간**: 2026-12-13 ~ 2026-12-20 (최근 7일). 감사 기준일 2026-12-20(KST).
- **실행 방식**: 예약 무인 실행(로컬, 최상위 `main` 폴더). 결과 알림은 `docs/handoff.md` `📣 사용자 알림 대기`에 한 줄로 남김. push 안 함.
- **원격 동기화**: `git fetch --prune origin` 후 로컬 `main` = `origin/main`(`b0b0780`, ahead 0 / behind 0). 원격에서 삭제된 `origin/claude/project-thread-wbwurg`(지난 감사 `닫힌 PR(미병합)` 후보)가 정리됨.
- **갱신 파일**: 7일간 커밋 125건, `docs/`·`sql/`·`artifacts/`·`.agents/` 아래 파일 55개(`R148`·`R149`·`R150`·`R151`, 지난 감사의 SQL 이관 19건 포함). 감사 시작 시 미커밋 변경 없음.
- **GitHub 조회**: `gh api`로 PR 46건 조회 성공함. 열린 PR 없음.

## 이관한 항목

- **`docs/progress.md` → `docs/archive/progress-archive.md` 맨 위**: 2026-11-30 ~ 2026-12-05 항목 118건을 원문 순서 그대로 잘라 붙임(보관 안내 줄 뒤에 떨어져 있던 2026-11-30 `R122` Step 1 항목 포함). 보관 안내 줄 기준일 `2026-11-29 이전` → `2026-12-05 이전`.
- **`docs/changelog.md` → `docs/archive/changelog-archive.md` 맨 위**: 2026-11-30 ~ 2026-12-05 절 24개(`R119`~`R133` 등)를 잘라 붙임. 보관 안내 줄 기준일 동일하게 변경.
- **`docs/r151-admin-request-notification-spec.md` → `docs/archive/specs/`** (`git mv`): `R151`이 `[x]`이고 열린 하위 항목은 비차단·선택 후속(`N2`·`N3`)뿐이며 활성 Run·사용자 대기·`📐 SPEC_NEEDED` 없음(R140). 파일 안 상대 링크 없음. 유입 링크 대상 수정 3건 — `docs/to-do.md` 110행, `docs/progress.md` 3행, `docs/spec/revisions_and_decisions.md` 9행. 수정 후 링크 검사 통과.
- `docs/handoff.md` 이관 없음(직전 완료 Run 1개만 있음). `docs/to-do.md` 이관 조건 충족 항목 없음(`[x]` 상위 항목 15개 모두 열린 하위 항목 있음).

## SQL 보관 판정

- **근거**: `sql/README.md` 표 B 행 맨 앞 `✅ 운영 적용 YYYY-MM-DD` 표지만 사용함. 이관 날짜 요건 = 표지 ≤ 2026-12-13.
- **이관함 (2건, `git mv` 100% 이름 변경, 본문 무변경)**:
  - `MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql`(표지 2026-12-10)
  - `MIGRATION_R147_SCHEDULE_OTHER_TYPE.sql`(표지 2026-12-10)
  - 표 B 두 행을 `sql/archive/README.md` 새 절 `운영 적용 완료 후 이관된 마이그레이션 (2026-12-20 주간 감사 이관, 2건)`에 그대로 붙임(각 행 `|` 4개, 표 B 순서 유지). 가드 ①~④ 해당 없음(`LOCAL_DB_DEFERRED` 언급 없음, 활성 Run 없음, 표 B 자기 행 외 언급 없음, 코드·테스트 참조 없음, 미커밋 없음).
  - 문서 쪽 마크다운 링크는 없었음. 실행 경로(`src`·`scripts`·`.github`·`supabase`·`sql`)에서 옛 경로 참조 없음(`git grep` 확인).
- **이관 제외 (8건, 사유)**:
  - `MIGRATION_R146_USAGE_ANALYTICS.sql`(2026-12-10): 가드 ③ — `src/lib/usage-track-keys.test.ts:16`이 `sql/migrations/` 경로로 파일을 읽음.
  - `MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`: 가드 ③ `코드 주석 참조` — `src/lib/subscription-sync.ts:132`(`R107-A-CLEANUP`).
  - `MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql`·`MIGRATION_R107C_AUTO_CONFIRM.sql`·`MIGRATION_R114_GAME_BUDGETS.sql`: 가드 ② 연쇄(남는 `R107A` 행 → `R107C` → `R107B`·`R114`, 지난 감사와 동일).
  - `MIGRATION_R122_PERSONAL_GIF_ICONS.sql`: 가드 ② — `sql/README.md` §C 로컬 검증 절차(현재 49행 부근)가 파일명을 언급함.
  - `MIGRATION_USERS_PROFILE_PRIVACY.sql`: 가드 ① — 파일명에 R 번호 없음(fail-closed).
  - `MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql`: 표지 2026-12-20, 7일 미경과(2026-12-27 이후 대상).
- **표지 추가 후보**: 없음(`R145`·`R146`·`R147` 표지는 지난 감사 후 추가됨).
- **stale `확인 필요`**: 없음.
- **PR 리뷰 면제 조건**: 이번 `sql/**` 변경은 100% 이름 변경과 `README` 행 이동뿐이라 결정 2026-12-13 D5에 해당함.

## 통과 항목

- **SHA 실재**: 7일 diff 추가 줄의 백틱 16진 인용 219건 중 212건이 커밋으로 존재함. 나머지 7건은 지난 감사와 같은 비커밋 ID(PR 코멘트 ID 5건 `7541507143`·`7571820314`·`7571985830`·`7572303881`·`7580716948`, 탈퇴 요청 ID `7d48c242`)와 `bd24e4f`(기록에 「미push」 명시 → 다른 PC에만 있음) 임.
- **SQL 동기화 (`R151`)**: `notify_admins_of_request_submission()` 본문이 마이그레이션과 `sql/SCHEMA.sql`에서 같음. `notifications_kind_check`의 `ADMIN_REQUEST_SUBMITTED`·트리거 4개가 `SCHEMA.sql`에 반영됨. `sql/tests/TESTS.sql`에 `R151` 블록 있음. 표 B 남은 8행 모두 `|` 4개.
- **링크**: 7일간 바뀐 `docs/**` 운영 문서(보관 문서 제외)·`.agents/**`의 상대 링크 모두 대상 있음(`.agents/skills/chronoledger-weekly-doc-audit/SKILL.md`의 `path`·`…migrations/<file>`는 설명용 예시임).
- **문체**: 운영 문서 4종의 7일 추가분에서 `~습니다`·`~입니다`·`~해요`·`~해 주세요`·`~하세요` 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/` 아래 외부 세션 경로(`brain/`) 없음(규칙 설명 문서 제외).
- **지난 감사 경고 해소**: `changelog.md`에 `R146`·`R147` 항목이 생김(경고 2 해소). `handoff.md` 활성 표의 완료 Run(`r146-*`) 정리됨(경고 1 해소). `progress.md`의 깨진 `src/…` 링크 2건은 이번 이관으로 보관 문서로 옮겨짐.

## 경고·불일치 (보고만 함, 수정 안 함)

1. **`R150` 완료 표시 불일치 (중요도 중)**: `docs/to-do.md` 107행 `R150`은 `[x]`인데 하위 「사용자 확인」(108행)이 `[ ]`이고 `docs/handoff.md` 예약 표는 `사용자 확인 대기`임. 사용자 확인 전 `[x]`는 이른 표시로 보임.
2. **`docs/handoff.md` 직전 완료 Run `r150`의 「미push」 문구가 옛 상태임**: `86e729f`는 이미 `origin/main`에 포함됨.
3. **이관된 progress 항목의 상대 링크 22건이 보관 위치에서 깨짐**: `docs/progress.md` 기준 상대 경로(`handoff.md`, `archive/specs/…`, `desktop-release.md` 등)를 잘라 붙이기 규칙대로 그대로 옮겨 `docs/archive/progress-archive.md` 6~125행에서 대상이 없음. 이전 이관분도 같은 구조임. 보관 문서 링크 보정 규칙 여부는 사용자 판단 필요함.
4. **`R151` 명세 옛 경로 문구 (백틱·주석, 보고만)**: `sql/README.md` 39행·`sql/SCHEMA.sql` 3653행·`sql/migrations/MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql` 2행이 `docs/r151-admin-request-notification-spec.md`를 가리킴(감사는 `sql/**` 수정 금지). `docs/to-do.md` 110행·`docs/spec/revisions_and_decisions.md` 9행은 링크 대상만 고쳤고 표시 문구는 옛 경로 그대로임(관례).
5. **`R145`·`R147` 마이그레이션 옛 경로 문구 (백틱, 보고만)**: `docs/changelog.md` 39행, `docs/r147-schedule-other-category-spec.md` 42행, `docs/archive/specs/r145-schedule-notification-summary-spec.md` 33행이 `sql/migrations/…`를 가리킴.
6. **`docs/progress.md` 기록 위치 이상 (이월)**: 보관 안내(`>`) 줄 뒤에 2026-12-09·12-11(2건)·12-13·12-19(2건) 항목 6건이 떨어져 있음. 날짜순 위치로 옮기는 정리 필요함.
7. **`R146`·`R147` 확인 미결 (이월)**: `docs/to-do.md` 102행 `R146`(「Step 5 통합 리뷰 수행 여부 미확인」)·105행 `R147`(「독립 Opus 리뷰 수행 여부 미확인」)이 `[ ]`인데 `docs/handoff.md` 예약 표에 대응 행이 없음. 사용자 확인 필요함.
8. **보관 문서 머리말 기준일**: `docs/archive/progress-archive.md`·`changelog-archive.md` 머리말이 여전히 「2026-11-10 이전 기록임」으로 실제 범위(~2026-12-05)와 다름.

## 정리 후보 (보고만 함, 삭제 안 함)

### 병합된 워크트리·브랜치

- 근거: `git branch --merged origin/main`·`git branch -r --merged origin/main`에 나오며 `git merge-base --is-ancestor`가 참임. 날짜는 마지막 커밋일임. 열린 PR 없음.
- **제외**: `collab/r150-rarity-bulk-ownership`·`.worktrees/r150-rarity-bulk-ownership`(`docs/handoff.md` 예약 표 `R150` 사용자 확인 행), `main`, `release`.
- **워크트리**: `C:/Users/Inha/.codex/worktrees/r146-post-merge-review/ChronoLedger`(분리 HEAD `a50007c` = PR #19 병합 커밋, 2026-12-10, 미커밋 없음). Run 워크트리가 아닌 Codex 워크트리임.
- **로컬 브랜치(워크트리 없음)**: `claude/project-thread-n5ihtt`(2026-12-19, PR #43·#46)·`claude/project-thread-r8e889`(2026-12-19, PR #45).
- **원격 브랜치 (21건)**: `origin/claude/project-thread-` 뒤에 `4hh7m6`(12-14)·`ajls3e`(12-19)·`d3bdym`(12-14)·`dxjtya`(12-14)·`eykkd9`(12-14)·`f2rtbd`(12-10)·`fbhvzt`(12-17)·`g2zwt1`(12-10)·`ib8l5a`(12-10)·`jrs0qm`(12-13)·`k0jst9`(12-14)·`m8drr6`(12-13)·`n5ihtt`(12-19)·`oqbsq3`(12-14)·`ph6pjq`(12-10)·`qs4dv5`(12-17)·`r8e889`(12-19)·`v6bqf0`(12-17)·`xzotob`(12-14)·`zwgcnr`(12-10), 그리고 `origin/claude/r146-carbon-review-queue`(12-10). 모두 PR 병합 완료. 지난 감사에서 활성 Run으로 제외됐던 `R146` 브랜치는 `handoff.md`에서 Run이 정리돼 이번에 후보가 됨.

### 닫힌 PR(미병합)

- **후보 없음**. 병합 없이 닫힌 PR #7(`wbwurg`)·#21(`m87tap`)의 원격 브랜치는 이미 삭제됨.

### 확인 필요 (후보 아님)

- `origin/claude/project-thread-4spr9s`: PR #12 병합됐으나 `--merged`에 안 잡힘(스쿼시·리베이스 병합 추정).
- `origin/claude/project-thread-gf82to`: PR #26 병합됐으나 브랜치 끝 `e6015bd`가 PR head `6c094bf`와 다름(병합 후 커밋 추가).
- `origin/claude/r147-readme-check-query`: 미병합, PR 없음 → 후보 아님.
- `.worktrees/r116-public-game-pages`(`collab/r116-public-game-pages`, `ab8fd88`, 2026-11-27): `origin/main`에 없는 커밋 1개, PR 없음, 미커밋 없음. 지난 감사 보고(「병합됨」)와 다름. 버릴지 사용자 판단 필요함.

## 확인 필요 항목 (요약)

- 경고 1·2·7(`R150`·`R146`·`R147` 상태 문구)과 경고 3·8(보관 문서 링크·머리말)의 정리 여부.
- 병합 후보 워크트리 1개·로컬 브랜치 2개·원격 브랜치 21개 삭제 여부(목록 확정 후 삭제).
- `.worktrees/r116-public-game-pages` 미병합 커밋 1개 처리 여부.
- 이 감사 커밋은 로컬만 있음 → push 필요함.
