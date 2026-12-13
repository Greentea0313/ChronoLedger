# 주간 문서 감사 보고서 (2026-12-14)

## 개요

- **대상 기간**: 2026-12-07 ~ 2026-12-14 (최근 7일). 감사 기준일 2026-12-14(KST).
- **실행 방식**: 사용자 요청 대화 실행(`docs/handoff.md` 알림 줄은 생략함). 인하 PC 외 다른 PC(`C:\Projects\ChronoLedger`)의 로컬 저장소에서 수행하되, 로컬 `main`이 `origin/main`보다 10커밋 뒤처지고 미커밋 변경(`docs/progress.md` 1줄)이 있어 **깨끗한 `origin/main`(`26a98cd`) 기준 워크트리**(`.worktrees/audit-xzotob`, 브랜치 `claude/project-thread-xzotob`)에서 수행함. 로컬 `main`은 건드리지 않음.
- **원격 동기화**: `git fetch --prune origin` 후 로컬 `main`은 ahead 0 / behind 10. 뒤처진 10커밋에 PR #26·#27·#28(SQL 보관 이관 규칙)이 포함됨. 이번 감사는 PR #26·#28 병합 후 처음 적용되는 SQL 이관 판정임.
- **갱신 파일**: 7일간 `docs/`·`sql/`·`.agents/` 아래 다수(커밋 약 50건, `R146`·`R147`·SQL 이관 규칙·`R145` 마감 등). 미커밋 변경은 로컬 `main`의 `docs/progress.md` 1줄뿐이며 이 감사 워크트리에는 없음.
- **GitHub 조회**: 처음에는 `gh`가 없어 건너뛰었으나 이후 로그인해 닫힌 PR(미병합) 점검을 수행함(아래 `닫힌 PR(미병합)` 참조).

## SQL 보관 판정 (PR 26·28 규칙 첫 적용)

- **근거**: `sql/README.md` 표 B 행 맨 앞 `✅ 운영 적용 YYYY-MM-DD` 표지만 사용함(결정 2026-12-13 D1). 감사일 기준 7일 이상 = 표지 날짜 ≤ 2026-12-07. 표지 25건은 모두 날짜 요건 충족, 표지 없는 3건(`R145`·`R146`·`R147`)은 후보 아님.
- **이관함 (19건, `git mv` 100% 이름 변경, 본문 무변경)**: 표지 날짜순.
  - 2026-11-18: `MIGRATION_R96_WEB_PUSH.sql`·`MIGRATION_R96_WEBHOOK_CONFIG.sql`
  - 2026-11-24: `MIGRATION_R102_EXPENSE_PRESETS.sql`
  - 2026-11-25: `MIGRATION_R106_NOTIFICATION_DELETE.sql`·`MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql`·`MIGRATION_R107C_REV002_AUTO_CONFIRMED_STATUS_CHECK.sql`·`MIGRATION_R109_GAME_ASSETS_STORAGE.sql`
  - 2026-11-26: `MIGRATION_R115_EXPENSE_IMPORT.sql`
  - 2026-11-27: `MIGRATION_R117_CLASSIFICATION_AXES_3.sql`·`MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`
  - 2026-11-30: `MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql`·`MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql`
  - 2026-12-02: `MIGRATION_R129_USER_GAME_SORT_ORDER.sql`
  - 2026-12-03: `MIGRATION_R131_WALLET_ADD_BALANCE.sql`
  - 2026-12-06: `MIGRATION_R134_ADMIN_USER_STATS.sql`·`MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`
  - 2026-12-07: `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`·`MIGRATION_R139_GUEST_VISIT_STATS.sql`·`MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`
  - 표 B 행 19개를 `sql/README.md`에서 잘라 `sql/archive/README.md` 새 절 `운영 적용 완료 후 이관된 마이그레이션 (2026-12-14 주간 감사 이관, 19건)`에 그대로 붙임(각 행 `|` 4개 확인, 표 B 순서 유지).
  - 링크 수정: `docs/archive/specs/r142-account-deletion-storage-spec.md` 4행의 `R135` 마이그레이션 링크 대상만 `sql/migrations/` → `sql/archive/`로 바꿈. 코드·테스트·스크립트가 이관 파일 경로를 참조하는 곳 없음(`git grep` 확인).
- **이관 제외 (9건, 사유)**:
  - `MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`(2026-11-25): 가드 ③ `코드 주석 참조` — `src/lib/subscription-sync.ts:132`(`R107-A-CLEANUP` 주석, `to-do.md` 140행 미완료).
  - `MIGRATION_R107C_AUTO_CONFIRM.sql`·`MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql`·`MIGRATION_R114_GAME_BUDGETS.sql`(모두 2026-11-25~26): 가드 ② 연쇄 — 남는 `R107A` 행이 `R107C` 파일을 언급 → `R107C` 행이 남으며 `R107B`·`R114`·`R107A`를 언급 → `R107B`·`R114` 행도 남음(결정 D3 반복 규칙).
  - `MIGRATION_R122_PERSONAL_GIF_ICONS.sql`(2026-11-30): 가드 ② — `sql/README.md` 69행(§C 로컬 검증 절차 3번)이 파일명을 언급함.
  - `MIGRATION_USERS_PROFILE_PRIVACY.sql`(2026-11-26): 가드 ① — 파일명에 R 번호가 없어 `to-do.md` 대조 불가(fail-closed). 표지는 있음.
  - `MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql`·`R146_USAGE_ANALYTICS.sql`·`R147_SCHEDULE_OTHER_TYPE.sql`: 운영 적용 표지 없음. 운영 적용은 2026-12-13 사용자 확인됐으나 표지가 없어 이관 불가 → 아래 `표지 추가 후보`. `R146`은 `src/lib/usage-track-keys.test.ts:16` 참조(가드 ③)도 있음.
- **표지 추가 후보**: `R145`·`R146`·`R147` — 근거 `docs/progress.md` 2026-12-13 항목(「`R145`·`R146`·`R147` 운영 DB 적용 확인」)·`docs/to-do.md` 105행·`docs/archive/to-do-archive.md` 8행. 표지(`✅ 운영 적용 2026-12-13`)를 사용자 확인 후 추가하면 2026-12-20 이후 감사에서 이관 대상이 됨(`R146`은 `usage-track-keys.test.ts` 참조 해소 필요).
- **stale `확인 필요`**: 없음.
- **PR 리뷰 면제 조건**: 이 감사의 `sql/**` 변경은 100% 이름 변경과 `README` 행 이동뿐이라 결정 D5에 따라 독립 Opus 리뷰·로컬 DB 게이트 면제, 사용자 확인 후 병합함.

## 이관한 항목 (문서)

- **`docs/progress.md` → `docs/archive/progress-archive.md` 맨 위**: 2026-11-29 항목 1건(`R118` Step 4 완료)을 잘라 붙임. 보관 안내 줄 기준일 `2026-11-28 이전` → `2026-11-29 이전`.
- **`docs/changelog.md` → `docs/archive/changelog-archive.md` 맨 위**: `## 2026-11-29` 절 2개(스크롤바 테마화, 주간 예정 지출 팝업·릴리스 배치)를 잘라 붙임. 보관 안내 줄 기준일 동일하게 변경.
- **`docs/r145-schedule-notification-summary-spec.md` → `docs/archive/specs/`** (`git mv`): `R145`가 `[x]`로 `to-do-archive.md`에 이관됐고 활성 Run·사용자 대기·미결 질문이 없음(R140). 링크 수정 — 파일 안 `R118` 명세 링크 1건, 유입 링크 `docs/handoff.md` 106행·`docs/spec/revisions_and_decisions.md` 1158행.
- `handoff.md` 이관 없음(경고 1 참조), `to-do.md` 이관 조건 충족 항목 없음.

## 통과 항목

- **SHA 실재**: 7일 diff의 백틱 인용 278건 중 271건이 커밋으로 존재함. 나머지 7건은 GitHub PR 코멘트 ID(`7541507143`·`7571820314`·`7571985830`·`7572303881`·`7580716948`)·탈퇴 요청 ID(`7d48c242`)·`bd24e4f`(옛 `r96-web-push` 아티팩트 커밋, 기록에 「미push」 명시 → 다른 PC에만 있음) 임.
- **SQL 동기화**: 7일간 SQL 변경(`R146`·`R147` + PR 26·28 `README` 행)의 `SCHEMA.sql`·`TESTS.sql`·표 B 행 동기화는 지난 감사(2026-12-13) 확인 상태에서 변동 없음. 표 B 남은 9행 모두 `|` 4개.
- **문체**: 운영 문서 4종의 7일 추가분에서 `~습니다`·`~입니다`·`~해요`·`~해 주세요` 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/` 아래 외부 세션 경로(`brain/`)는 규칙 문서(`archive/agent-rules-ko/document_location-ko.md`)의 설명 문구뿐임.
- **완료 명세 이관 대상**: `r107`·`r133`·`r146`·`r147` 명세는 해당 `R` 항목이 열려 있어 이관 불가. `r145`만 이관함.

## 경고·불일치 (보고만 함, 수정 안 함)

1. **완료된 Run이 `handoff.md` 활성 표에 그대로 남음 (중요도 중)**: `r146-usage-analytics`(16행, Step 0~6 모두 `✅ DONE`)와 `r146-spec-review`(37행, Step 1·2 `✅ DONE`)가 「현재 활성 Run」 구역에 있음. 규칙상 마감해 「직전 완료 Run」 1개만 두어야 함(현재 직전 완료 Run은 `r145-pr8-cross-review`). `R146` Run 마감 시 `r145` 기록은 `handoff-archive.md`로 이관 대상임. 마감 전이라 이번 감사는 이관하지 않음(정리 판단은 Run 소유자 몫).
2. **`docs/changelog.md`에 `R146`·`R147` 항목 없음 (이월)**: 병합·배포·운영 적용까지 끝난 변경인데 변경 이력이 없음(`R145`는 있음). 2026-12-11 「기타」 색 변경(PR #22·#23·#24)도 `progress.md`에만 있음.
3. **`docs/handoff.md` `R141` 다음 단계 문구 (이월)**: Step 2는 `✅ DONE`인데 다음 단계 서술이 옛 상태일 수 있음. 재확인 필요함.
4. **`docs/to-do.md` `R146`(102행)·`R147`(105행) 항목은 `[ ]`**: `R147`은 「독립 Opus 리뷰 수행 여부 미확인」으로 사용자 확인 대기 상태임. `R146`은 열린 하위 항목이 남아 `R145`처럼 이관 불가.
5. **`docs/progress.md` 기록 위치 이상 (이월)**: 보관 안내(`>`) 줄 뒤에 글머리 4건(2026-11-30 `R122` Step 1, 2026-12-09, 2026-12-11 2건, 2026-12-13)이 떨어져 있음. 날짜순 위치로 옮기는 정리 필요함. 이번 감사는 안내 줄만 갱신했고 위치는 손대지 않음.
6. **깨진 상대 링크 (이월)**: `docs/progress.md`의 `../src/…`가 필요한 링크 2건(`calendar-bg-customizer.tsx`·`games/page.tsx`)은 지난 감사 보고와 동일하게 남아 있는지 확인 필요함(이번에 재검사하지 않음).
7. **로컬 저장소가 뒤처짐**: 이 PC 로컬 `main`은 `origin/main`보다 10커밋 뒤(PR #26·#28 등)이며 `docs/progress.md`에 미커밋 1줄(2026-12-13 기말 과제 발표 자료 항목)이 있음. `origin/main`도 같은 위치(파일 맨 위)에 2줄을 추가해 병합 시 **충돌 예상**임.
8. **이 PC의 로컬 브랜치·워크트리가 다른 PC의 정리 결과와 불일치**: `docs/progress.md` 2026-12-13 기록은 병합된 워크트리 27개·로컬 브랜치 55개를 삭제했다고 하나 이 PC에는 여전히 남아 있음(다른 PC에서 수행한 정리로 보임).

## 정리 후보 (보고만 함, 삭제 안 함)

### 병합된 워크트리·브랜치 (이 PC 기준)

- 근거: `git branch --merged origin/main`·`git branch -r --merged origin/main`에 나오며 `git merge-base --is-ancestor`가 참임. 날짜는 마지막 커밋일임.
- **제외**: 활성 Run로 표시된 `R146`(`claude/project-thread-ib8l5a`·`g2zwt1`·`ph6pjq`·`f2rtbd`·`zwgcnr`·`claude/r146-carbon-review-queue`)·`R141`(`collab/r141-desktop-autostart`), 이번 감사 브랜치 `claude/project-thread-xzotob`. 경고 1 해소 후 다음 감사에서 후보가 됨.
- **워크트리(로컬)와 같은 이름 로컬 브랜치 `collab/…`**: `r107a-server-subscription-generation`(11-25)·`r110-desktop-auto-update`(11-26)·`r113-data-export`(11-26)·`r116-public-game-pages`(12-01, 지난 감사 때 미병합이었으나 지금은 병합됨)·`r120-alerts-feedback-limit-and-sw`(11-30)·`r121-settings-tauri-weekly-and-scrollbar`(11-30)·`r122-personal-gif-uploads`(11-30)·`r125-gachanote-rename`(12-01)·`r127-usage-simulation-bot`(12-01)·`r128-simulation-payment-roundtrip`(12-01)·`r129-user-game-sort-order`(12-02)·`r130a-custom-ui-foundation-and-modals`(12-02)·`r131-wallet-delta-addition`(12-03)·`r138-weekly-carried-schedule`(12-07)·`r139-guest-login-visit-ratio`(12-07)·`t4-rust-build-and-lock`(11-25). 삭제 전 각 워크트리의 미커밋 변경 확인 필요함.
- **로컬 브랜치(워크트리 없음)**: `claude/project-thread-4w7e7k`(12-10).
- **원격 브랜치**: `origin/claude/project-thread-jrs0qm`(12-13, PR #25)·`origin/claude/project-thread-m8drr6`(12-13, PR #28).

### 닫힌 PR(미병합)

- **후보 1건**: `origin/claude/project-thread-wbwurg` — PR #7, 2026-12-10 병합 없이 닫힘, 브랜치 끝 `368893d` = PR 마지막 head, `origin/main` 대비 1커밋, 마지막 커밋일 2026-12-10, 원격 브랜치만 있음(로컬 없음). 삭제하면 `main`에 반영되지 않은 작업이 사라짐.
- **후보 아님**: `origin/claude/project-thread-4spr9s`는 PR #12가 2026-12-10 병합됨(스쿼시·리베이스로 `--merged`에 안 잡힘 → 확인 필요). `origin/claude/project-thread-gf82to`는 PR #26이 병합됐으나 브랜치 끝 `e6015bd`가 PR head `6c094bf`와 달라 병합 후 커밋이 추가됨(확인 필요). `origin/claude/r147-readme-check-query`는 PR 없음.
- 점검은 사용자 요청 후 `gh` 로그인 뒤 추가 수행함. 열린 PR은 없음.

## 확인 필요 항목

- **미병합 원격 브랜치 4개 (후보 아님)**: `origin/claude/project-thread-4spr9s`(12-10, `origin/main` 대비 2커밋)·`wbwurg`(12-10, 1커밋)·`origin/claude/r147-readme-check-query`(12-10, 1커밋)·`origin/claude/project-thread-gf82to`(12-14, 3커밋 — PR #26 병합 후 PR #27 등이 이 브랜치로 병합돼 `main`에 미반영된 커밋이 있을 수 있으나 `README` 행은 PR #28로 재적용됨). 삭제 여부는 PR 상태 확인 후 판단함.
- **`R145`·`R146`·`R147` 표지 추가**: 위 `표지 추가 후보` 참조. 사용자 확인 필요함.
- **미커밋 `docs/progress.md` 1줄**: 로컬 `main`의 발표 자료 항목은 이 감사에 포함하지 않음. 병합 전 커밋·이동 방침 결정 필요함.
