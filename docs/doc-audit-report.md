# 주간 문서 감사 보고서 (2026-12-13)

## 개요

- **대상 기간**: 2026-12-06 ~ 2026-12-13 (최근 7일)
- **실행 방식**: 예약 무인 실행(로컬 PC, 최상위 `main` 폴더). 워크트리·로컬 브랜치 점검 포함함.
- **원격 동기화**: `git fetch --prune origin` 후 로컬 `main`이 `origin/main`과 같음(ahead 0 / behind 0, `54bf29a`). 원격에서 삭제된 브랜치 5개(`collab/r84`·`r93`·`r96-web-push`·`require-main-run-sha`·`schedule-rerun-and-broadcast`)가 정리됨.
- **갱신 파일**: 7일간 `docs/`·`sql/`·`artifacts/`·`.agents/` 아래 약 140개 파일 변경(커밋 201건). 주요 대상은 운영 문서 4종, `docs/r145`~`r147` 명세, `docs/archive/specs/*`(R140 이관), `sql/README.md`·`SCHEMA.sql`·`tests/TESTS.sql`·`MIGRATION_R135`·`R137`·`R139`·`R142`·`R145`~`R147`, `artifacts/r135`~`r143/**`, `.agents/skills/*`·`rules/*`임. 감사 시작 시 미커밋 변경 없음.
- **GitHub 조회 불가**: 이 PC에 `gh` CLI가 없어 PR 상태를 조회하지 못함. PR 병합 여부는 `origin/main`의 `Merge pull request #N` 커밋으로 대신 판정함. **닫힌 PR(미병합) 점검은 건너뜀**.

## 통과 항목

- **SHA 실재**: 7일 diff의 운영 문서·명세에 백틱으로 인용된 값 109건 중 105건이 커밋으로 존재함. 나머지 4건(`7571820314`·`7571985830`·`7572303881`·`7580716948`)은 SHA가 아니라 GitHub PR 코멘트 ID라 정상임.
- **SQL 동기화**:
  - 여러 마이그레이션이 재정의하는 함수의 최신 본문이 `SCHEMA.sql`과 일치함(공백 무시): `purge_expired_account_deletion_requests`·`record_usage_events`·`get_admin_usage_stats`·`set_usage_analytics_opt_out`·`purge_expired_usage`(`R146`), `enqueue_daily_notifications`(`R145`), `sync_version_expenses_trigger`(`R147`).
  - `sql/README.md` 58행 `R146`이 「R135·R142 적용 후 실행」 순서를 명시함.
  - 표 B 28행 모두 `|` 4개(열 3 + 1)로 정상임. 표 C 3행은 2열 표라 `|` 3개로 정상임.
- **문체**: `handoff.md`·`progress.md`·`changelog.md`·`to-do.md`에서 `~습니다`·`~입니다`·`~해요`·`~해 주세요` 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/`에 `brain/` 등 외부 세션 경로 기록 없음.
- **깨진 링크 해소**: 지난 감사에서 지적한 `desktop-release.md`·`r107`·`revisions_and_decisions.md`·`promo/*` 링크가 해소됨.
- **to-do 이관 대상**: 완료(`[x]`) `R` 항목(`R113`·`R114`·`R115`·`R117`·`R119`·`R120`·`R127`·`R116`·`R134`·`R143`·`R139`·`R75`·`R109`) 모두 열린 하위 항목을 가짐 → 이관 조건 충족 항목 없음.
- **완료 명세 이관 대상 (R140)**: `docs/` 바로 아래 `r107`·`r133`·`r145`·`r146`·`r147` 명세 모두 해당 `R` 항목이 열려 있음 → 이관 대상 없음.

## 경고·불일치 (보고만 함, 수정 안 함)

1. **`R146`·`R145`·`R147` PR 병합·배포 상태가 문서에 반영 안 됨 (중요)**:
   - `origin/main`에 PR #15·#16(`R146` Step 1)·#18(Step 2)·#17(Step 4)·#19(Step 3)·#8·#10(`R145`)·#20(`R147`)이 모두 병합됨(2026-12-10). 이 커밋들은 `origin/release`(`54bf29a`)와 `desktop-v0.7.0`·`desktop-v0.7.1` 태그에도 포함되어 **운영 배포까지 된 것으로 보임**.
   - 그런데 `docs/handoff.md` `r146-usage-analytics` 표(29~31행)는 Step 2 「리뷰 대기」·Step 3 「PR #19, 리뷰 대기」·Step 4 「PR #17, 병합 대기」, Step 5(통합·보안 리뷰 `GPT Codex`) `⏸ WAITING`, Step 6 ②~⑤ 미완료로 남아 있음. `r145-pr8-cross-review` Step 2(병합 결정)는 `▶ READY`임.
   - `docs/to-do.md` 105행 `R147` 「독립 Opus 리뷰 대기」, 106행 `R145` 「구현 PR 리뷰·병합 대기」도 같음.
   - **확인 필요**: ① `R146` Step 5 통합·보안 리뷰(SQL·RLS·RPC 변경, `collaboration.md` §5.4 독립 리뷰 대상)를 거치지 않고 병합·배포되었는지 ② 운영 DB에 `MIGRATION_R145`·`R146`·`R147`을 적용했는지(미적용이면 `R147` 「기타」 일정 저장이 CHECK 제약에 막히고, `R146` 수집기는 `42883`/`PGRST202` 처리 경로로 돌게 됨) ③ `R146` Step 0 문의처 확정 여부. 확인 후 handoff·to-do 상태 갱신 필요함.
2. **`docs/changelog.md`에 `R146`·`R147` 항목 없음**: 병합된 `R146`(사용 통계)·`R147`(기타 일정) 변경 이력이 없음(`R145`는 7행에 있음). 2026-12-11 「기타」 색 변경(`59f35a6`·`ed9195d`)도 `progress.md`에만 있음.
3. **`docs/handoff.md` 87행 `R141` 다음 단계 문구 낡음**: Step 2는 `✅ DONE`(`main` 병합 `1e379ab`)인데 다음 단계가 여전히 「Claude Opus로 Step 2 정적 리뷰·병합 진행」임. 실제 남은 일은 사용자 Step 3(`to-do.md` 112행 「사용자 확인 2부 ②」)임.
4. **`docs/progress.md` 기록 위치 이상 (이월·확대)**: 파일 끝 보관 안내(`>` 줄, 223행) 뒤에 글머리 4건이 떨어져 있음 — 224행 `2026-11-30 R122 Step 1`, 225행 `2026-12-09` 게스트 비율 색상, 226·227행 `2026-12-11` 「기타」 색 변경. 날짜순 위치로 옮기는 정리 필요함. 또 30행 `2026-12-09` 항목이 `2026-12-08` 항목들 사이에 있음.
5. **깨진 상대 링크 (이월)**: `docs/progress.md` 145행 `src/components/calendar/calendar-bg-customizer.tsx`, 148행 `src/app/dashboard/games/page.tsx` → `../src/…`여야 함. `docs/archive/*` 안의 옛 경로 기준 링크는 구조적 문제라 보고만 함.
6. **완료 표시 R 항목의 미체크 하위 항목 (이월)**: `R113`(66행)·`R114`(68행)·`R115`(70행)·`R117`(72행)은 본문이 사용자 확인 완료인데 하위 `[ ] 사용자 확인`이 남아 있음. 체크하면 다음 감사에서 이관 가능함. `R107`(138행) 상위 문구 「명세 완료 · Run 등록 대기」도 하위 A·B·C 완료와 어긋남(이월).
7. **SQL 마이그레이션 보관 후보 (`sql/archive/` 이관은 사용자 확인 후, 이 감사는 `sql/**` 수정 안 함)**: 지난 감사 이월 — `MIGRATION_R96_WEB_PUSH`·`R96_WEBHOOK_CONFIG`·`R102_EXPENSE_PRESETS`·`R106_NOTIFICATION_DELETE`·`R106_REV002_COMPLETE_PUSH_QUIET`·`R107A_*`·`R107B_*`·`R107C_AUTO_CONFIRM`·`R107C_REV002_*`·`R109_GAME_ASSETS_STORAGE`·`R114_GAME_BUDGETS`·`R115_EXPENSE_IMPORT`·`R117_CLASSIFICATION_AXES_3`·`R118_EXPENSE_D1_SUMMARY`·`R119_GALAXY_ATTENDANCE_ALERT`·`R120_ALERTS_AND_FEEDBACK_LIMIT`. 이번에 7일 경계를 넘은 후보 — `R134_ADMIN_USER_STATS`(운영 적용 2026-12-06). `R135`·`R137`·`R139`·`R142`는 운영 적용 2026-12-07(6일)이라 다음 감사 대상임. `MIGRATION_USERS_PROFILE_PRIVACY.sql`은 `⚠️ LOCAL_DB_DEFERRED`라 제외함.
   - 주의: `R146` 이후 마이그레이션이 `purge_expired_account_deletion_requests`·`enqueue_daily_notifications`를 다시 정의하므로, 옛 파일을 보관해도 실행 순서 안내(`README.md` 표 B)는 유지해야 함.

## 이관한 항목

- **`docs/handoff.md` → `docs/archive/handoff-archive.md` 맨 위**: 모든 Step이 `✅ DONE`인 완료 Run 기록 5건(287행)을 잘라 붙임 — `r139-guest-login-visit-ratio`, `r138-weekly-carried-schedule`, `📐 R137` 표·`r137-confirmed-expense-pickup-edit`, `📐 R136` 표·`r136-pickup-expense-linking`, `r135-user-client-platform-stats`·`📐 R135` 표(각 Step 완료 기록·요구사항 접수·명세 확정 기록 포함). 직전 완료 Run은 가장 늦게 마감된 `r143-desktop-exe-rename`(2026-12-08)을 그대로 둠.
- **`docs/progress.md` → `docs/archive/progress-archive.md` 맨 위**: 2026-11-28 이전 기록(2026-11-23~11-27, 223행)을 잘라 붙임. 2026-11-29부터 남김.
- **`docs/changelog.md` → `docs/archive/changelog-archive.md` 맨 위**: 2026-11-28 이전 항목(2026-11-22~11-27, 236행)을 잘라 붙임.
- 두 파일 끝 보관 안내 줄의 기준일을 `2026-11-22 이전` → `2026-11-28 이전`으로 바꿈(문구는 그대로).
- `to-do.md`·완료 명세 문서: 이관 조건 충족 항목 없음.

## 정리 후보 (보고만 함, 삭제 안 함)

### 병합된 워크트리·브랜치

- 근거: 모두 `git branch --merged origin/main`·`git branch -r --merged origin/main`에 나오며 `git merge-base --is-ancestor <브랜치> origin/main` 참임. 날짜는 마지막 커밋일임.
- **제외**: 활성 Run 브랜치 — `R146`(`claude/project-thread-ib8l5a`·`g2zwt1`·`ph6pjq`·`f2rtbd`·`zwgcnr`·`claude/r146-carbon-review-queue`), `R145`(`claude/project-thread-gb4mto`). 경고 1 확인 후 Run을 마감하면 다음 감사에서 후보가 됨.
- **워크트리 (로컬, 27개)**: `.worktrees/` 아래 `p4-followups-r107c-r109-r75`(11-26)·`p4-followups-r108-r109`(11-25)·`r105-dashboard-summary-bar`(11-24)·`r106-notification-delete`(11-25)·`r107a-server-subscription-generation`(11-25)·`r107b-due-today-notification`(11-25)·`r107c-auto-confirm`(11-26)·`r109-icon-storage-migration`(11-25)·`r113-data-export`(11-26)·`r114-game-budgets`(11-26)·`r115-csv-import`(11-26)·`r117-classification-axes-3`(11-27)·`r118-payment-notification-popup`(11-27)·`r119-galaxy-attendance-and-tauri-tray`(11-30)·`r128-simulation-payment-roundtrip`(12-01)·`r130b-games-expenses-ui-unification`(12-02)·`r132b-release-bat-web-deploy`(12-05)·`r133-public-landing-page`(12-05)·`r134-admin-user-stats`(12-06)·`r135-user-client-platform-stats`(12-06)·`r136-pickup-expense-linking`(12-07)·`r137-confirmed-expense-pickup-edit`(12-07)·`r142-account-deletion-storage`(12-07)·`r143-desktop-exe-rename`(12-07)·`r75-r64-tests-readme`(11-26)·`r96-rev07-webhook-config`(11-24)·`t1-t4-desktop-and-followups`(11-25). 각 워크트리 브랜치 `collab/<이름>`도 함께 정리 후보임.
- **로컬 브랜치 (워크트리 없음)**: `claude/handover-docs-review-ddffbe`(11-09)·`claude/project-feature-review-comparison-2974fa`(11-09)·`claude/project-thread-s9qvtu`(12-10, PR #20)·`pr20`(12-10, PR #20)·`collab/phase1-setup`(10-07)·`collab/phase7-pwa-integration`(10-08)·`collab/phase8-ui-polishing`(10-09)·`collab/phase9-layout-refinement`(10-09)·`collab/r102-expense-presets`(11-24)·`collab/r13-phase13-2-and-13-3-ui`(11-09)·`collab/r35-favorite-schedules-and-r51-followup`(11-10)·`collab/r39-daily-notifications`(11-24)·`collab/r61-r65-r66-character-admin-quick-fixes`(11-10)·`collab/r62-preset-workspace-desktop`(11-10)·`collab/r63-character-favorite-sections`(11-10)·`collab/r64-r72-r73-classification-icons-followups`(11-10)·`collab/r76-r77-preset-grid-dnd-and-icon-modal`(11-10)·`collab/r78-r76-followups-and-browser-check`(11-10)·`collab/r79-sql-tests-local-run`(11-11)·`collab/r80-classification-icon-admin-policy`(11-11)·`collab/r81-image-input-unification`(11-11)·`collab/r83-schedule-dialog-and-character-sort`(11-11)·`collab/r84-feedback-and-inbox`(11-19)·`collab/r85-schedule-times`(11-21)·`collab/r88-optional-character-icons`(11-11)·`collab/r93-income-history-db-and-ui`(11-16)·`collab/r96-web-push`(11-24)·`collab/r98-character-icon-remove`(11-21).
- **원격 브랜치**: `origin/claude/project-thread-0pyp8a`(12-09, PR #3)·`133nq8`(12-10, PR #6)·`1mhby5`(12-11, PR #23)·`4w7e7k`(12-10, PR #9)·`90zl9b`(12-09, PR #2)·`958apy`(12-10, PR #22)·`fquj3r`(12-09, PR #1)·`i05jux`(12-09, PR #5)·`jpso3w`(12-11, PR #24)·`mdo8v0`(12-09, PR #4)·`pcl3c8`(12-10, PR #14)·`s9qvtu`(12-10, PR #20), `origin/collab/r107a-server-subscription-generation`(11-25)·`origin/collab/r113-data-export`(11-26)·`origin/collab/r128-simulation-payment-roundtrip`(12-01).
- **후보 아님 (미병합)**: `.worktrees/r116-public-game-pages`·`collab/r116-public-game-pages`는 `origin/main`에 없는 커밋 1건이 있음(PR 없음 → 후보 아님). 로컬 `collab/r13-phase13-1-db-and-r30-icon-resave`·`collab/r82-version-grouped-schedules`·`collab/require-main-run-sha`도 미병합임.

### 닫힌 PR(미병합)

- **점검 건너뜀**: GitHub 조회 도구(`gh`)가 없어 PR 상태를 확인하지 못함.
- **확인 필요 (미병합 원격 브랜치, PR 상태 미확인)**: `origin/claude/project-thread-4spr9s`(12-10, `main`에 없는 커밋 2건, 「진행 현황에 PR 번호 병기」), `origin/claude/project-thread-wbwurg`(12-10, 1건, 「모바일 관리자 탭 한 줄 유지」 — `progress.md` 16행에 같은 작업 기록 있음, squash 병합 가능성), `origin/claude/r147-readme-check-query`(12-10, 1건, 「R147 확인 쿼리 번호·별칭 추가」, 로컬 같은 이름 브랜치 있음). `main` 병합 커밋 목록에 없는 PR 번호는 #7·#12·#21임. 열린 PR인지·닫힌 PR인지 GitHub에서 확인 필요함.

## 확인 필요 항목 (총 9건)

- `R146`·`R145`·`R147` 병합·배포·운영 DB 적용·`R146` Step 5 리뷰 여부 확인 후 handoff·to-do 갱신 1건, `changelog.md` `R146`·`R147` 항목 누락 1건, `R141` 다음 단계 문구 1건, `progress.md` 떨어진 글머리 1건, 깨진 링크 1건, `R113`~`R117`·`R107` 하위 체크·상위 문구 1건, SQL 보관 후보 1건, 병합된 워크트리·브랜치 정리 1건, 미병합 원격 브랜치 3개의 PR 상태 1건.
- 이 감사 커밋은 로컬에만 있음. push 필요함.
