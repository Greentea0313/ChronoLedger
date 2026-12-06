# 주간 문서 감사 보고서 (2026-12-06)

## 개요

- **대상 기간**: 2026-11-29 ~ 2026-12-06 (최근 7일)
- **실행 방식**: 예약 무인 실행(로컬 PC, 최상위 `main` 폴더). 워크트리 점검 포함함.
- **갱신 파일**: 7일간 `docs/`·`sql/`·`artifacts/`·`.agents/` 아래 약 190개 파일 변경(커밋 기준). 주요 대상은 `docs/handoff.md`·`progress.md`·`changelog.md`·`to-do.md`, `docs/archive/*`, `sql/README.md`·`SCHEMA.sql`·`tests/TESTS.sql`·`migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`, `artifacts/r116`~`r134/**`, `.agents/skills/*`임. 감사 시작 시 미커밋 변경 없음.
- **원격 동기화**: `git fetch origin` 후 로컬 `main`이 `origin/main` 대비 **ahead 4 / behind 0**임(`R135` 등록 문서 커밋 등 미push). pull·reset 하지 않음.

## 통과 항목

- **SHA 실재**: 7일 diff의 운영 문서 4종에 새로 인용된 SHA 124건 중 123건 존재함. 유일한 누락 `1f46ff6c…`는 `docs/progress.md`에 「Base를 `1f46ff6b` 대신 `1f46ff6c`로 잘못 적은 기록 오류」로 이미 정정 기록된 값이라 정상임.
- **SQL 동기화**: `MIGRATION_R134_ADMIN_USER_STATS.sql`의 `get_admin_user_stats` 본문이 `SCHEMA.sql`과 일치함. `purge_expired_account_deletion_requests`를 재정의하는 마지막 활성 마이그레이션(`MIGRATION_R102_EXPENSE_PRESETS.sql`) 본문이 `SCHEMA.sql`과 일치함(공백 무시). `sql/README.md` 표 B 21행 모두 `|` 4개(열 3 + 1)로 정상임.
- **문체**: `handoff.md`·`progress.md`·`changelog.md`·`to-do.md`에서 `~습니다`·`~입니다`·`~해요` 종결 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/` 안에 `brain/` 등 외부 세션 경로 기록 없음.
- **handoff 완료 Run 수**: 직전 완료 Run 기록은 `r134-admin-user-stats` 1개만 있음.
- **to-do 이관 대상**: 하위 항목이 모두 닫힌 완료 `R` 항목 없음(완료 표시 항목은 모두 열린 하위 항목 보유).

## 경고·불일치 (보고만 함, 수정 안 함)

1. **`docs/to-do.md` R134 상태 불일치 (98~99행)**: `[ ]`·「사용자 Step 4 대기」로 남아 있으나 `handoff.md` 직전 완료 Run 표는 Step 4 `✅ DONE (2026-12-06, 운영 DB·배포·실화면 확인 완료)`로 기록함. 99행 하위 `[ ] 사용자 확인`도 미갱신임.
2. **`docs/to-do.md` R135 상태 불일치 (101행)**: 「Run 등록 대기」로 적혀 있으나 `handoff.md`에는 Run `r135-user-client-platform-stats`가 등록·Step 1 `▶ READY`로 기록됨.
3. **완료 표시 R 항목의 미체크 하위 항목 (지난 감사 이월)**: `R113`(66행)·`R114`(68행)·`R115`(70행)·`R117`(72행) 본문은 사용자 확인 완료이나 하위 `[ ] 사용자 확인`이 남아 있음. 체크하면 열린 하위가 없는 항목은 다음 감사에서 이관 가능함.
4. **깨진 상대 링크 (운영·명세 문서)**:
   - `docs/progress.md` 56행 `src/components/calendar/calendar-bg-customizer.tsx`, 59행 `src/app/dashboard/games/page.tsx` → `../src/…`여야 함.
   - `docs/desktop-release.md` 3행 `r110-desktop-auto-update-spec.md` → 실제 위치 `docs/archive/`임.
   - `docs/r119-galaxy-attendance-and-tauri-tray-spec.md` 4행 `r118-payment-notification-report-popup-spec.md` → 실제 위치 `docs/archive/`임.
   - `docs/spec/revisions_and_decisions.md` 1084행 `../r118-payment-notification-report-popup-spec.md` → `../archive/…`여야 함.
   - 참고: `docs/archive/*` 안에는 잘라 붙이기로 옮겨진 원래 경로 기준 상대 링크가 다수 깨져 있음(구조적, 이관 규칙상 문구를 바꾸지 않음).
5. **`docs/progress.md` 기록 위치 이상**: 파일 맨 끝(보관 안내 `>` 줄 뒤)에 `2026-11-30 (R122 Step 1 완료 — GPT Codex Maker)` 글머리 1건이 떨어져 있음. 2026-11-30 구간으로 옮기는 정리가 필요함.
6. **`docs/handoff.md` 잔류 완료 항목**:
   - `📐 R135 SPEC_NEEDED` 표(Step 1·2 모두 `✅ DONE`)와 「요구사항 접수 기록」·「Chief Architect 명세 확정 기록」이 활성 Run 표 아래에 남아 있음. 내용이 명세 문서·Run 표와 겹침(Run 마감 때 보관 이관 후보).
   - 예약·보류·안건 표의 `T1`~`T4`(「완료·종료, 남은 일 없음」)와 `R110`(완료)은 열린 일이 없어 표에서 내릴 후보임.
7. **SQL 마이그레이션 보관 후보 (`sql/archive/` 이관은 사용자 확인 후)**: 운영 적용 후 7일 이상 지나고 미결 확인이 없는 것으로 보이는 파일 — `MIGRATION_R96_WEB_PUSH`·`R96_WEBHOOK_CONFIG`·`R102_EXPENSE_PRESETS`·`R106_NOTIFICATION_DELETE`·`R106_REV002_COMPLETE_PUSH_QUIET`·`R107A_*`·`R107B_*`·`R107C_AUTO_CONFIRM`·`R107C_REV002_*`·`R109_GAME_ASSETS_STORAGE`·`R114_GAME_BUDGETS`·`R115_EXPENSE_IMPORT`·`R117_CLASSIFICATION_AXES_3`. `R118`(운영 적용 2026-11-29 전후)은 경계값임. `MIGRATION_USERS_PROFILE_PRIVACY.sql`은 `⚠️ LOCAL_DB_DEFERRED`라 제외함. 이 감사는 `sql/**`를 수정하지 않음.
8. **정리 후보 워크트리 (`git worktree list`)**: `main`에 병합된 브랜치의 워크트리 22개 — `p4-followups-r107c-r109-r75`·`p4-followups-r108-r109`·`r105`·`r106`·`r107a`·`r107b`·`r107c`·`r109`·`r113`·`r114`·`r115`·`r117`·`r118`·`r119`·`r128`·`r130b`·`r132b`·`r133`·`r134`·`r75-r64-tests-readme`·`r96-rev07-webhook-config`·`t1-t4-desktop-and-followups`. 미병합: `r135`(활성 Run), `r116-public-game-pages`(`R116`은 `main` 병합 `7be4ae1` 완료이나 브랜치 끝 커밋이 `main`에 없음, 확인 필요).
9. **원격 push 필요**: 로컬 `main`이 4커밋 앞섬(이번 감사 커밋 포함 시 5커밋).

## 이관한 항목

- **`docs/progress.md` → `docs/archive/progress-archive.md` 맨 위**: 2026-11-21 이전 기록 177행(`## Run r85-schedule-times 완료 (2026-11-21)` ~ `2026-11-16` 절 끝). 보관 안내 줄을 `2026-11-22 이전`으로 갱신함.
- **`docs/changelog.md` → `docs/archive/changelog-archive.md` 맨 위**: 2026-11-21 이전 기록 144행(`## 2026-11-21 (Run r85-schedule-times 완료)` ~ `2026-11-19` 절 끝). 보관 안내 줄을 `2026-11-22 이전`으로 갱신함.
- 잘라 붙이기만 함(문구 변경·병합·삭제 없음, 추가 323행 = 삭제 323행).
- `handoff.md`(완료 Run 1개 유지)·`to-do.md`(이관 조건 충족 항목 없음)는 이관 없음.

## 확인 필요 항목 (총 9건)

- `to-do.md` R134·R135 상태 불일치 2건, R113~R117 하위 체크 1건, 깨진 링크 5건 묶음 1건, `progress.md` 떨어진 글머리 1건, `handoff.md` 잔류 완료 항목 1건, SQL 보관 후보 1건, 워크트리 정리(+`r116` 미병합 확인) 1건, 원격 push 1건.
