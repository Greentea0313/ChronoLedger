# 주간 문서 감사 보고서 (2026-12-07)

## 개요

- **대상 기간**: 2026-11-30 ~ 2026-12-07 (최근 7일)
- **실행 방식**: 예약 무인 실행(로컬 PC, 최상위 `main` 폴더). 워크트리 점검 포함함.
- **원격 동기화**: `git fetch origin` 후 로컬 `main`이 `origin/main` 대비 **ahead 0 / behind 40**임(`R136`·`R137` Run 전체, `3375d94` 수정, `desktop-v0.6.1`~`0.6.3` 버전 커밋이 다른 PC에서 push됨). pull·reset 하지 않음.
  - 로컬 작업 트리 문서가 낡았으므로 **감사 내용은 `origin/main`(`2da421a`) 문서 기준**으로 점검함(로컬 파일이 아닌 원격 최신본을 읽기 전용으로 추출해 확인).
- **갱신 파일**: 7일간 `docs/`·`sql/`·`artifacts/`·`.agents/` 아래 약 200개 파일 변경(`origin/main` 커밋 기준, 커밋 338건). 주요 대상은 `docs/handoff.md`·`progress.md`·`changelog.md`·`to-do.md`, `docs/r135`~`r137` 명세, `docs/archive/*`, `sql/README.md`·`SCHEMA.sql`·`tests/TESTS.sql`·`migrations/MIGRATION_R134`·`R135`·`R137_*.sql`, `artifacts/r116`~`r137/**`, `.agents/skills/*`·`rules/collaboration.md`임. 감사 시작 시 미커밋 변경 없음.

## 통과 항목

- **SHA 실재**: 7일 diff의 운영 문서 4종에 인용된 SHA 148건 중 146건 존재함. 누락 2건(`1f46ff6c`·`1f46ff6c850f…`)은 `docs/progress.md` 141행에 「Base를 `1f46ff6b` 대신 `1f46ff6c`로 잘못 적은 기록 오류」로 정정 기록된 값이라 정상임.
- **SQL 동기화**:
  - `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`의 `update_confirmed_expense_metadata` 본문이 `SCHEMA.sql`과 일치함(공백 무시).
  - `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`의 `get_admin_user_stats`·`record_user_client_platform`·`purge_expired_account_deletion_requests` 본문이 `SCHEMA.sql`과 일치함. 같은 함수를 재정의하는 이전 파일(`R134`·`R102`·`R96_WEB_PUSH`)은 구본문이며, `sql/README.md` 53행이 「`R134`를 나중에 재실행했다면 이 파일을 다시 실행」 순서를 명시함.
  - `sql/README.md` 표 B 15행 모두 `|` 4개(열 3 + 1)로 정상임. 표 C(대체 이력)는 2열 표라 `|` 3개로 정상임.
- **문체**: `handoff.md`·`progress.md`·`changelog.md`·`to-do.md`에서 `~습니다`·`~입니다`·`~해요`·`~해 주세요` 종결 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/` 운영 문서에 `brain/` 등 외부 세션 경로 기록 없음(`docs/archive/agent-rules-ko/document_location-ko.md`의 규칙 설명 문구만 있음).
- **handoff 완료 Run 수**: 직전 완료 Run 기록은 `r134-admin-user-stats` 1개만 있음.
- **to-do 이관 대상**: 완료(`[x]`) `R` 항목 11개(`R113`·`R114`·`R115`·`R117`·`R119`·`R120`·`R127`·`R116`·`R134`·`R75`·`R109`) 모두 열린 하위 항목 보유 → 이관 조건 충족 항목 없음.
- **지난 감사 지적 해소**: `to-do.md` `R134`·`R135` 상태 불일치 해소됨, `handoff.md` 예약표의 `T1`~`T4`·`R110` 행 내려감, `r116-public-game-pages` 브랜치 `main` 병합 확인됨.

## 경고·불일치 (보고만 함, 수정 안 함)

1. **로컬 `main` 낡음 (behind 40)**: 이 감사 커밋은 낡은 로컬 `main` 위에 생성됨. push 전에 `git pull --rebase origin main` 필요함. 충돌 예상 지점은 없음(이 커밋은 `doc-audit-report.md`와 `handoff.md` 알림 줄 1줄만 바꾸고, 원격 변경은 알림 절 아래 활성 Run 표부터 시작함).
2. **`R135`·`R136`·`R137` Step 4 상태 미갱신 가능성**: `origin/release`(`2da421a`, `desktop-v0.6.3`)에 세 Run 병합 커밋(`1635998`·`7d6a720`·`6be6cfd`)이 모두 포함되어 배포는 된 것으로 보임. 그러나 `handoff.md` 세 Run 표의 Step 4는 `▶ READY`, `to-do.md` 102·104·107행은 「사용자 Step 4 대기」로 남아 있음. 운영 DB(`R135`·`R137` 마이그레이션) 적용·실화면 확인 여부를 사용자가 확인한 뒤 문서 갱신 필요함.
   - 같은 맥락으로 `handoff.md` `R135` Step 4 비고 「`main` 병합 `1635998` 반영 후 진행(미push)」, `progress.md` 18·28행 「(미push)」 문구는 현재 push 완료 상태와 다름(기록 시점 기준 문구라 수정 필수는 아님).
3. **`docs/to-do.md` `R107` 상위 문구 낡음 (122행)**: 「명세 완료 · Run 등록 대기」로 남아 있으나 하위 `R107-A`·`R107-B`·`R107-C`는 모두 `[x]`·`main` 병합·운영 적용 완료이고, `handoff.md` 예약표도 「`R107-C` `main` 병합·운영 DB 적용 완료」로 기록함. 열린 하위는 `R107-A-CLEANUP`·「미결 질문 6건」뿐임.
4. **완료 표시 R 항목의 미체크 하위 항목 (지난 감사 이월)**: `R113`(66행)·`R114`(68행)·`R115`(70행)·`R117`(72행) 본문은 사용자 확인 완료이나 하위 `[ ] 사용자 확인`이 남아 있음. 체크하면 열린 하위가 없는 항목은 다음 감사에서 이관 가능함.
5. **깨진 상대 링크 (운영·명세 문서)**:
   - `docs/progress.md` 75행 `src/components/calendar/calendar-bg-customizer.tsx`, 78행 `src/app/dashboard/games/page.tsx` → `../src/…`여야 함(지난 감사 이월).
   - `docs/progress.md` 48·79행 `promo/arca-endfield-promo*.html` → `23a9f55`(홍보 초안을 Git에서 제외)로 저장소에 없음. 의도된 제외라 링크만 남은 상태임.
   - `docs/desktop-release.md` 3행 `r110-desktop-auto-update-spec.md` → 실제 위치 `docs/archive/`임(이월).
   - `docs/r119-galaxy-attendance-and-tauri-tray-spec.md` 4행, `docs/r107-recurring-expense-automation-spec.md` 115행 `r118-payment-notification-report-popup-spec.md` → 실제 위치 `docs/archive/`임(`r107` 건은 신규 발견).
   - `docs/spec/revisions_and_decisions.md` 1084행 `../r118-payment-notification-report-popup-spec.md` → `../archive/…`여야 함(이월).
   - `docs/spec/R64_Classification_Option_Icons_Spec.md` 5행 `../character-preset-ux-review.md` → 실제 위치 `docs/archive/`임(신규 발견, 영문 명세 문서).
   - 참고: `docs/archive/*` 안에는 잘라 붙이기로 옮겨진 원래 경로 기준 상대 링크가 다수 깨져 있음(구조적, 이관 규칙상 문구를 바꾸지 않음).
6. **`docs/progress.md` 기록 위치 이상 (이월)**: 파일 맨 끝 377행(보관 안내 `>` 줄 뒤)에 `2026-11-30 (R122 Step 1 완료 — GPT Codex Maker)` 글머리 1건이 떨어져 있음. 2026-11-30 구간으로 옮기는 정리 필요함.
7. **`docs/handoff.md` 잔류 완료 항목**: `📐 R135`·`R136`·`R137` `SPEC_NEEDED` 표(Step 1·2 모두 `✅ DONE`)와 각 「요구사항 접수 기록」·「Chief Architect 명세 확정 기록」이 활성 Run 영역에 남아 있음. 세 Run 모두 사용자 Step 4만 남았으므로 Step 4 확인 후 마감하면서 보관 이관 대상임. 활성 영역에 Run 3개가 쌓여 파일이 263행으로 커짐.
8. **`docs/changelog.md` 직접 수정 기록 누락 가능성**: `main` 직접 수정 `344429a`(종료 픽업 숨김)·`3375d94`(결제 전 종료 픽업 숨김·레거시 `PICKUPS` 태그 제거)는 `progress.md`에는 기록되었으나 `changelog.md`에는 해당 SHA를 인용한 항목이 없음(`R137` 항목에 내용이 합쳐졌는지 사용자 판단 필요).
9. **SQL 마이그레이션 보관 후보 (`sql/archive/` 이관은 사용자 확인 후)**: 운영 적용 후 7일 이상 지나고 미결 확인이 없는 것으로 보이는 파일 — `MIGRATION_R96_WEB_PUSH`·`R96_WEBHOOK_CONFIG`·`R102_EXPENSE_PRESETS`·`R106_NOTIFICATION_DELETE`·`R106_REV002_COMPLETE_PUSH_QUIET`·`R107A_*`·`R107B_*`·`R107C_AUTO_CONFIRM`·`R107C_REV002_*`·`R109_GAME_ASSETS_STORAGE`·`R114_GAME_BUDGETS`·`R115_EXPENSE_IMPORT`·`R117_CLASSIFICATION_AXES_3`(지난 감사 이월), 이번 주 7일 경계를 넘은 `R118_EXPENSE_D1_SUMMARY`·`R119_GALAXY_ATTENDANCE_ALERT`·`R120_ALERTS_AND_FEEDBACK_LIMIT`(운영 적용일 확인 필요). `MIGRATION_USERS_PROFILE_PRIVACY.sql`은 `⚠️ LOCAL_DB_DEFERRED`라 제외함. 이 감사는 `sql/**`를 수정하지 않음.
10. **정리 후보 워크트리 (`git worktree list`)**: `origin/main`에 병합된 브랜치의 워크트리 14개 — `r107a`·`r110`·`r113`·`r116`·`r120`·`r121`·`r122`·`r125`·`r127`·`r128`·`r129`·`r130a`·`r131`·`t4-rust-build-and-lock`. 이 PC에 미병합 워크트리 없음(`r135`~`r137` 워크트리는 이 PC에 없음).

## 이관한 항목

- **없음**.
  - `handoff.md`: 직전 완료 Run 1개만 있음(`R135`~`R137` 기록은 Step 4 미완료라 활성 항목으로 봄).
  - `progress.md`·`changelog.md`: 가장 오래된 항목이 2026-11-23(정확히 14일 전)으로 「약 2주」 경계 안이라 이번에는 옮기지 않음. 다음 감사에서 2026-11-23~11-29 구간이 이관 대상임.
  - `to-do.md`: 이관 조건 충족 항목 없음.
- 참고: 로컬 `main`이 원격보다 40커밋 뒤처져 있어, 이관 후보가 있었더라도 낡은 사본을 잘라 붙이면 원격 변경과 충돌하므로 건너뛰었을 상황임.

## 확인 필요 항목 (총 10건)

- 원격 pull 후 push 1건, `R135`~`R137` Step 4 상태 확인 1건, `to-do.md` `R107` 상위 문구 1건, `R113`~`R117` 하위 체크 1건, 깨진 링크 묶음 1건, `progress.md` 떨어진 글머리 1건, `handoff.md` 잔류 완료 항목 1건, `changelog.md` 직접 수정 기록 1건, SQL 보관 후보 1건, 워크트리 정리 1건.
