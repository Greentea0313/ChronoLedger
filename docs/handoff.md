# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run(모델 Step이 남은 Run만), 중단 체크포인트, 예약·보류·안건 요약(사용자 확인만 남은 Run 행 포함), 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **2026-12-20 주간 문서 감사**: `progress.md`·`changelog.md` 2026-11-30~12-05 기록(118건·24절), `R151` 명세(`docs/archive/specs/`), 운영 적용 SQL 2건(`R145`·`R147` → `sql/archive/`)을 이관함. 사용자 확인 필요 8건(`R150`·`R146`·`R147` 상태 문구, 보관 문서 링크, 병합 브랜치 정리 등) — [`docs/doc-audit-report.md`](doc-audit-report.md). 로컬 커밋만 있음 → push 필요.

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **현재 활성 Run 없음** *(모델 Step이 남은 Run이 없음. `R150`은 사용자 Step만 남아 아래 예약·보류·안건 요약 표 한 줄로 둠)*

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 미등록 안건은 사용자가 지목하면 Orchestrator가 Run으로 등록함. 이미 등록됐으나 사용자 Step만 남은 Run(예: `R141`)도 이 표에 한 줄로 두며, 사용자 확인 결과를 받으면 해당 R 항목에 기록하고 마감함(`collaboration.md` §5.2, 결정 2026-12-14 D5).

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R141` | **사용자 확인 대기** (Run `r141-desktop-autostart`, 브랜치 `collab/r141-desktop-autostart`·워크트리 `.worktrees/r141-desktop-autostart`, Step 1~2 완료, `main` 병합 `1e379ab`, 2026-12-07) | 데스크톱 부팅 시 자동 실행 옵션. 확인됨: 작업 관리자 `시작 앱` 항목 표시(12-07)·재부팅 후 트레이 아이콘 표시(12-08). **남은 사용자 확인**: 재부팅 직후 창 깜빡임 여부(`R141-REV-001`)·알림 폴링 동작 → 설정에서 토글 끄고 재부팅해 자동 실행 안 됨 확인. 결과를 알려 주면 `docs/to-do.md` `R141`에 기록하고 마감함. P4 `R141-REV-001·002` 비차단 | [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) `r141-desktop-autostart` 절, `docs/to-do.md` `R141` |
| `R123` | **CSV 생성 완료 · 삽입은 사용자 수행** (2026-12-01) | 홍보용 9~11월 더미 지출 CSV 123건을 사용자 예시 CSV(R113 자체 형식)로 다운로드 폴더의 `gachanote-expenses-20261201.csv`에 덮어써 생성함(확정 행만, 새 ID, 개인 메모 없음, 파서 검증 통과). 남음: 테스트 계정 지출 페이지 `[CSV 가져오기]`로 삽입(실행 취소는 `가져오기 취소` 1클릭) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) §5 |
| `R107` | `R107-A·B` 운영 적용 완료 · **`R107-C` `main` 병합 (`9268bf0`)·운영 DB 적용 완료** | 정기·반복 지출 자동화: `R107-A`·`R107-B` 운영 적용 완료 → `R107-C` 자동 확정·원자 환불 롤백 `main` 병합 완료, 운영 `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(2026-11-26), 앱 배포·구독 모달 동작 1회 확인은 사용자 수행. 후속: `R107C-REV-001·002`(P4), `R107-A-CLEANUP`(1주 관찰 후) | [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md) §6, `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/archive/r109-icon-storage-migration-spec.md`](archive/specs/r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R111` | **`main` 커밋 · 운영 DB 적용·확인 쿼리 완료 · `⚠️ LOCAL_DB_DEFERRED`** | 보안 상위 3건(S1 `users` 노출 축소 마이그레이션, S2 CSP·HSTS, S3 CI) `main` 작업 트리 구현. 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26). 로컬 DB 통과 전 `main` 커밋은 사용자 지시에 따른 예외임. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포, 데스크톱 CSP 확인. 나머지 항목은 `R112` 후보 | `docs/to-do.md` `R111`·`R112`, [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) |
| `R150` | **사용자 확인 대기** (Run `r150-rarity-bulk-ownership`, Step 1~2 완료, `main` 병합 `86e729f`, 2026-12-14) | 캐릭터 관리 로스터 희귀도별 보유 일괄 체크·해제. **남은 사용자 확인**: `release.bat` 배포 → `/dashboard/characters`에서 희귀도별 일괄 보유·일괄 해제(즐겨찾기 동시 해제 확인 다이얼로그 포함) 동작 확인. 결과를 알려 주면 `docs/to-do.md` `R150`에 기록하고 명세를 `docs/archive/specs/`로 옮겨 마감함. P4 `R150-REV-001·002` 비차단 | [`docs/r150-rarity-bulk-ownership-spec.md`](r150-rarity-bulk-ownership-spec.md), `docs/to-do.md` `R150` |
| `R144` | `📝 AGENDA` | 페르소나(배역) 기반 UX 시뮬레이션 봇. 기존 `Usage Simulation Bot`(`usage-simulation.yml`, 일 1회·API·HTTP 점검, `2026-12-31` 종료)과 별도 워크플로로, Playwright로 Preview·로컬 테스트 환경을 열고 Claude가 페르소나 관점에서 과업을 수행해 막힌 지점·혼동 문구·심각도를 구조화 출력함. 경계: 운영 계정·데이터 사용 금지, `schedule`·`workflow_dispatch`만 허용(포크 PR Secrets 차단), Anthropic API 키 Secret·실행 횟수·토큰 상한, 로그 위생. 설계·보안 경계 결정이 필요해 착수 시 `📐 SPEC_NEEDED`(Carbon/Opus)부터 시작함. **관리자(사용자)가 직접 지목할 때만 착수**, 자동 착수·재개 추천 금지(2026-12-08 사용자 결정) | `docs/to-do.md` `R144`, `docs/archive/specs/r127-usage-simulation-bot-spec.md` |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |

### 🗂️ 직전 완료 Run 기록: `r150-rarity-bulk-ownership` *(`R150` 희귀도별 보유 캐릭터 일괄 체크·해제)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-14 등록, 모델 Step 마감)*

- **병합**: `collab/r150-rarity-bulk-ownership` → `main` `86e729f`(`--no-ff`, 미push). Base `e00ffb91` ↔ Target `46bf2cdc`. 명세: [`docs/r150-rarity-bulk-ownership-spec.md`](r150-rarity-bulk-ownership-spec.md). DB 변경 없음(🐳 불필요).
- **Step 1 (Maker, Gemini 4 Hydrogen `Medium`)**: `✅ DONE (SHA: 46bf2cd)`. `getRarityBulkTargets`(`character-utils.ts`), 툴바 희귀도 버튼·`ConfirmDialog`(`character-roster.tsx`), `handleBulkSetOwned`(`page.tsx`, 4개 키 `upsert` 1회), 테스트 추가. `tsc`·lint·Vitest 129파일 1,559건 통과.
- **Step 2 (Reviewer, Claude Sonnet `Medium`)**: `✅ DONE (SHA: 0e18d78)`. `AC-1`~`AC-6` 대조 정적 리뷰 `findings`(P1~P3 없음, P4 2건 비차단). 산출물 `artifacts/r150-rarity-bulk-ownership/iteration-01/review.json`·`test.json` 스키마 검증 통과.
  - 확인 사항: `upsert` 행이 `{ user_id, game_id, character_id, is_owned }` 4개 키뿐이라 기존 행의 돌파·커스텀 아이콘·메모·즐겨찾기(체크 시)가 보존됨. 해제 시 즐겨찾기·정렬 순번은 `validate_user_character_game` 트리거(`BEFORE INSERT OR UPDATE`)가 정리하며 로컬 상태도 같게 맞춤. 확인 시점에 대상을 다시 계산하고 0명이면 저장 없이 닫음. 오프라인 가드·진행 중 `busy`·즐겨찾기 정렬 중 차단 확인. 픽업 전용은 트리거 거부·로스터 제외로 대상에 못 들어옴.
  - `R150-REV-001`(P4, 선택): 희귀도 버튼 비활성 조건(`isReordering`·`busyIds`·`isBulkSaving`) 테스트 없음. `R150-REV-002`(P4, 조치 불필요): 중복 실행 가드가 상태값 기반이며 기존 저장 핸들러와 같은 패턴, 같은 값 `upsert`라 멱등.
  - 검증(Target 워크트리): `tsc`·lint·Vitest 129파일 1,559건·더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`(CSP 18 HTML) 통과. `main` 병합 후 `tsc`·lint·Vitest 1,559건 재통과.
- **Step 3 (사용자)**: 배포·확인 대기 → 예약·안건 표 `R150` 행으로 이관함.
