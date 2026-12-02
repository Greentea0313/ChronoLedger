# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r130b-games-expenses-ui-unification` *(`R130-B` `games`·`expenses` 커스텀 UI 통일·`R129` 후속·전역 위젯 가드)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-02 등록)*

- **워크트리·브랜치**: `.worktrees/r130b-games-expenses-ui-unification`, `collab/r130b-games-expenses-ui-unification` *(매니페스트 `artifacts/r130b-games-expenses-ui-unification/run.json`)*
- **명세**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) §3.2·§4(`130B-1`~`130B-4`)·§5.2.
- **리뷰 범위**: Base `7b884dc14aa051d937be94df69f121c1afad59cc` ↔ Step 1 Target `bac4392ed2100e0c3df809f175c447c44a8659d8`. DB·외부 패키지 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: bac4392ed2100e0c3df809f175c447c44a8659d8)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`130B-1`~`130B-4`): `games/page.tsx` `confirm`/`alert` 5건·`expenses/page.tsx` `<select>` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 시맨틱 토큰 전환(1~3위 메달 배지 유지), `R129-REV-001`(P3 순서 이동 오류 안내)·`R129-REV-002`(P4) 함께 처리, `src/components/ui/custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 회귀 가드 신설, `tsc`·`lint`·전체 Vitest·`npm run build` 통과 | 허용 파일: `src/app/dashboard/games/page*.tsx`, `src/app/dashboard/expenses/page*.tsx`, 신규 `src/components/ui/custom-ui-audit.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`🔄 IN_PROGRESS (main 병합 01c0c37, 재검증·문서 마감 남음)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`)* | Reviewer & Closeout: `R130-B` 정적 리뷰(`review.json`)·검증(`test.json`)·`main` 병합·`R130` 최종 문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r130b-games-expenses-ui-unification/**`, 루트 운영 문서 |

#### 📝 `r130b-games-expenses-ui-unification` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `bac4392ed2100e0c3df809f175c447c44a8659d8` (브랜치 `collab/r130b-games-expenses-ui-unification`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `src/components/ui/custom-ui-audit.test.ts` (`run.json`·`sql/**` 무변경)
- **구현 요약**: `games/page.tsx` `confirm`/`alert` 5건 → `ConfirmDialog`(`danger`/`alert`), `R129-REV-001`(정렬 이동 오프라인·RPC 실패 배너를 메인 `pageError`로 이동)·`R129-REV-002`(`isSortOrderColumnMissingError`로 한정); `expenses/page.tsx` 월·구독 필터 `<select>` 2건 → `CustomSelect(size="sm")`, 취소 내역 `checkbox` → `Checkbox`, 템플릿 삭제 오류 `alert` → `ConfirmDialog(mode="alert")`, `+ 수익 추가` 버튼 → `bg-success hover:bg-success/90`(1~3위 메달 배지 유지); `custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 가드 신설.
- **검증 (워크트리 기준)**: `git diff --check`, `tsc --noEmit`, `npm run lint`(경고·오류 0건), 전체 Vitest 102파일 1,325건 전원 PASS, `npm run build`(정적 페이지 34/34·CSP 29 HTML, 루트 `.env.local` 메모리 주입) 통과함.
- **남은 작업**: Step 2 `Claude Sonnet (Medium)` 정적 리뷰·`review.json`/`test.json`·`main` 병합·마감.

#### 🧩 Run: `r129-user-game-sort-order` *(`R129` 내 구독 게임 정렬 순서 DB 영구 저장)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-02 등록)*

- **워크트리·브랜치**: `.worktrees/r129-user-game-sort-order`, `collab/r129-user-game-sort-order` *(매니페스트 `artifacts/r129-user-game-sort-order/run.json`)*
- **명세**: [`docs/r129-user-game-sort-order-spec.md`](r129-user-game-sort-order-spec.md) §2~§5(`129-1`~`129-9`).
- **리뷰 범위**: Base `a719a490ddb6af3138369219b9dc75967399dd2a` ↔ Step 1 `323ee1767499ffdc4e418524e7e161ef119bab85` ↔ Step 2 `7abceb017aef595e636a63467d49fe1dcb4c7070`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`). 🐳 **Docker Desktop 필요**(Step 1·3).
- **병행·후속 Run**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) 확정 완료 — 비충돌 1차 `R130-A`는 병행 Run으로 진행하고, 겹치는 2개 화면(`games`·`expenses`) `R130-B`는 `R129`·`R130-A` `main` 병합 후 착수함.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 323ee1767499ffdc4e418524e7e161ef119bab85)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·Types: `user_games.sort_order` + 제약·인덱스, `SECURITY INVOKER` `reorder_user_games(UUID[])`(`FOR UPDATE`·집합 일치 `40001`·`WITH ORDINALITY`), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R129-01`)·`database.types.ts` 동기화, 로컬 업그레이드 경로(기준 스키마+마이그레이션 2회)·신규 설치 경로 검증 완료 | 명세 §2(`129-1`~`129-2`). 허용 파일: `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 7abceb017aef595e636a63467d49fe1dcb4c7070)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | UI·Helper·Tests: `game-order-storage.ts` 공용 헬퍼(`resolveEffectiveGameOrder`·조건부 1회 이관·미적용 폴백) + `/dashboard/games`·`/dashboard`·`/dashboard/characters`·`/dashboard/expenses`·`GameOnboardingModal` 적용, Vitest·`tsc`·`lint`·`build` | 명세 §3(`129-3`~`129-9`). 허용 파일: `src/lib/game-order-storage*.ts`, `src/components/game/game-onboarding-modal*.tsx`, `src/app/dashboard/games/page*.tsx`, `src/app/dashboard/page*.tsx`, `src/app/dashboard/characters/page*.tsx`, `src/app/dashboard/expenses/page*.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 4ff21a581fa7ab21401a63093d453268c742a0c2, main 병합 3f2441f)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Local DB Gate: 통합 정적 리뷰(`review.json`)·로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`)·`main` 병합·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r129-user-game-sort-order/**`, 루트 운영 문서 |
| **4** | **`⏸️ 일부 완료 (운영 DB 적용·확인 쿼리 완료 2026-12-02 · push·릴리스·순서 확인은 R130 완료 후)`** | **사용자** | 운영 DB 마이그레이션·확인 쿼리 적용, `git push origin main` 웹 배포, `release.bat` 데스크톱 설치본 릴리스, 로그아웃·타 기기 순서 유지 확인 | ① SQL Editor에 `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql` 실행 → `sql/README.md` R129 확인 쿼리 2개(`integer, 1, 1` / `false, false, true`) ② `git push origin main` ③ `release.bat` ④ 순서 바꾼 뒤 로그아웃·재로그인 또는 다른 기기에서 순서 유지 확인 |

> **R129 다음 단계**: 운영 DB 마이그레이션·README 확인 쿼리는 사용자가 완료함(2026-12-02). 사용자 결정으로 `main` push·`release.bat`·순서 유지 확인은 `R130`(A·B) 완료 후 함께 진행함. 그 확인을 받으면 Run을 마감함. 자동 착수 대상 아님.

#### 📝 `r129-user-game-sort-order` Step 3 완료 기록 (Claude Opus `High`, 2026-12-02)

- **리뷰 범위**: Base `a719a49` ↔ Target `7abceb0`(17개 파일). 산출물 `4ff21a5`(`run.json` `target_sha` 기록 포함), `main` 병합 `3f2441f`.
- **정적 리뷰 (`findings`, 차단 결함 0건)**: RPC는 `SECURITY INVOKER`·`auth.uid()`·NULL/중복 `22023`·`FOR UPDATE` id 순 잠금·집합 불일치 `40001`·ordinality 갱신·`anon` 권한 회수 모두 명세 §2.3과 일치함. 탈퇴 대기 사용자는 RESTRICTIVE 정책으로 행이 안 보여 `40001`로 차단됨. 클라이언트 계단식 폴백(`isBudgetSupported` 유지)·조건부 1회 이관·직렬화 coalescing·롤백 확인함.
  - `R129-REV-001` (P3): 내 게임 순서 이동의 오프라인·RPC 실패 안내가 닫힌 일정 모달 안의 `scheduleError`에만 표시돼 사용자에게 보이지 않음(롤백 자체는 정상). `R130-B`가 같은 파일의 `alert`/`confirm`을 정리하므로 함께 처리 권장.
  - `R129-REV-002` (P4): `/dashboard/games`만 첫 조회의 모든 오류에서 `sort_order` 미지원으로 전환함. 다른 화면처럼 `isSortOrderColumnMissingError`로 한정 권장.
- **🐳 로컬 DB**: `db reset`(public 테이블 0개 확인) 후 업그레이드 경로(Base `SCHEMA.sql` → 마이그레이션 2회 → `TESTS.sql` 2회)·신규 경로(Target `SCHEMA.sql` → 마이그레이션 2회 → `TESTS.sql` 2회) 모두 `R129-01` PASS·최종 롤백 PASS. README 확인 쿼리 `integer|1|1`, `f|f|t` 일치.
- **검증**: 워크트리·`main` 병합 후 모두 `tsc`·lint·Vitest(97파일·1,298건)·`npm run build`(CSP 29 HTML) 통과.
- **🖥️ 데스크톱 릴리스 필요**: 4개 화면·온보딩 모달의 정렬 순서 DB 저장(`src/app/dashboard/**`, `game-onboarding-modal.tsx`, `game-order-storage.ts`). 운영 DB 마이그레이션 적용 후 릴리스 권장(미적용이어도 폴백으로 동작함).

#### 📝 `r129-user-game-sort-order` Step 1 완료 기록

- **Target SHA**: `323ee1767499ffdc4e418524e7e161ef119bab85` (브랜치 `collab/r129-user-game-sort-order`, 원격 브랜치: push 안 함)
- **변경 파일**: `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`
- **구현 요약**: `user_games.sort_order`·CHECK·정렬 인덱스와 `SECURITY INVOKER` 일괄 정렬 RPC를 추가함. 본인 전체 구독 집합 일치, NULL·중복 입력 거부, `FOR UPDATE` 직렬화, ordinality 저장 및 `updated_at` 갱신을 검증함.
- **검증 결과**: `npx tsc --noEmit`, `npm run lint`, Vitest(97파일·1,291건), `git diff --check` 통과함. 로컬 Supabase 신규 설치(`SCHEMA` 1회·SEED·TESTS)와 업그레이드(기준 SHA 스키마·마이그레이션 2회·SEED·TESTS) 모두 전체 `TESTS.sql` 및 R129 블록 PASS함.
- **검증 범위 메모**: 명세의 신규 설치 `SCHEMA 2회`는 실행하지 않음. `sql/README.md`가 `SCHEMA.sql`을 빈 신규 프로젝트 전용으로 규정하며 전체 파일은 비멱등 테이블 생성문을 포함함. 마이그레이션 재실행 안전성은 업그레이드 경로에서 2회 적용해 확인함.
- **남은 작업**: Step 2 UI 동기화·4개 화면 적용 후 Step 3 통합 리뷰·DB 재검증 필요함. 현재 원격 브랜치 push 안 함.

#### 📝 `r129-user-game-sort-order` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `7abceb017aef595e636a63467d49fe1dcb4c7070` (브랜치 `collab/r129-user-game-sort-order`, 원격 브랜치: push 안 함)
- **변경 파일 (10개, 허용 범위 준수)**: `src/lib/game-order-storage.ts`·`.test.ts`, `src/components/game/game-onboarding-modal.tsx`·`.test.tsx`, `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx`, `src/app/dashboard/characters/page.tsx`, `src/app/dashboard/expenses/page.tsx` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `extractDbGameOrder`·`resolveEffectiveGameOrder`·`isSortOrderColumnMissingError`·`isReorderRpcMissingError`·`migrateLocalGameOrderToDbIfNeeded`(모듈 메모리 1회 이관 가드) 구현; `/dashboard/games` 계단식 조회(`isBudgetSupported` 보존)·`handleMoveGame` 낙관적 UI + coalescing 직렬화 `reorder_user_games` RPC(실패 시 롤백)·구독 해제 시 로컬 캐시 정리; `/dashboard`·`/dashboard/characters`·`/dashboard/expenses`에 `sort_order` 조회·미적용 폴백·단일 정렬 규칙 적용; `GameOnboardingModal` `sort_order: index + 1` upsert + 미적용 폴백 구현.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `npx vitest run` 97개 파일 1,298개 테스트 전원 통과(`game-order-storage.test.ts` 18건·`game-onboarding-modal.test.tsx` 9건 포함), `npm run build` 정적 페이지 34/34 및 `postbuild` CSP 29 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 Supabase 원격/로컬 DB와 연동한 브라우저 수동 테스트는 Step 3 🐳 Gate에서 확인 필요.

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R123` | **CSV 생성 완료 · 삽입은 사용자 수행** (2026-12-01) | 홍보용 9~11월 더미 지출 CSV 123건을 사용자 예시 CSV(R113 자체 형식)로 다운로드 폴더의 `gachanote-expenses-20261201.csv`에 덮어써 생성함(확정 행만, 새 ID, 개인 메모 없음, 파서 검증 통과). 남음: 테스트 계정 지출 페이지 `[CSV 가져오기]`로 삽입(실행 취소는 `가져오기 취소` 1클릭) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §5 |
| `R96` | 완료 · 운영 배포 1~5단계 완료 | 운영 DB 마이그레이션·Edge Function·시크릿·`R96-REV-07` 웹훅 설정(`set_push_webhook_config`)·`NEXT_PUBLIC_VAPID_PUBLIC_KEY` 적용 완료, Windows Chrome·안드로이드 실기기 수신 확인(`SENT`, 2026-11-25). 안드로이드 상태 표시줄 흰 사각형은 투명 배지 `badge-96.png`로 `main` 직접 수정함(배포 후 재확인 필요) | `docs/archive/to-do-archive.md` R96, [`docs/push-notification-research.md`](push-notification-research.md) §11.5 |
| `R107` | `R107-A·B` 운영 적용 완료 · **`R107-C` `main` 병합 (`9268bf0`)·운영 DB 적용 완료** | 정기·반복 지출 자동화: `R107-A`·`R107-B` 운영 적용 완료 → `R107-C` 자동 확정·원자 환불 롤백 `main` 병합 완료, 운영 `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(2026-11-26), 앱 배포·구독 모달 동작 1회 확인은 사용자 수행. 후속: `R107C-REV-001·002`(P4), `R107-A-CLEANUP`(1주 관찰 후) | [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md) §6, `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/archive/r109-icon-storage-migration-spec.md`](archive/r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R110` | **완료 · 최신 릴리스 `desktop-v0.4.0`(2026-11-30, `R119` 트레이 포함)** | Tauri 데스크톱 앱 자동 업데이트(GitHub Releases·서명). Run `r110-desktop-auto-update` 마감. `0.2.2`(아이콘)에 이어 `0.3.0`(`R113`~`R117` 포함), `0.3.1`(기본 창 16:9 1600×900·최소 960×540), `0.4.0`(`R119` 시스템 트레이·OS 알림) 릴리스 완료(사용자 확인) | 보관 문서 「이전 Run 기록 (완료): `r110-desktop-auto-update`」 절, [`docs/archive/r110-desktop-auto-update-spec.md`](archive/r110-desktop-auto-update-spec.md) §4 |
| `R111` | **`main` 커밋 · 운영 DB 적용·확인 쿼리 완료 · `⚠️ LOCAL_DB_DEFERRED`** | 보안 상위 3건(S1 `users` 노출 축소 마이그레이션, S2 CSP·HSTS, S3 CI) `main` 작업 트리 구현. 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26). 로컬 DB 통과 전 `main` 커밋은 사용자 지시에 따른 예외임. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포, 데스크톱 CSP 확인. 나머지 항목은 `R112` 후보 | `docs/to-do.md` `R111`·`R112`, [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |
| `T1`~`T4` | **완료·종료** (`t1-t4-desktop-and-followups` `main` 병합 `5e63007`, `t4-rust-build-and-lock` `main` 병합 `2829bb7`, `R110` 자동 업데이트 `main` 병합 `a83503a`) | Windows Tauri 데스크톱 통합(PKCE 단일 콜백·딥링크·`single-instance`) 병합, Rust 빌드·`Cargo.lock` 갱신, 운영 DB·Redirect URL 등록, 사용자 Windows 실기기 확인(로그인 복귀·`single-instance`·캘린더·결제) 모두 2026-11-26까지 완료함. 남은 일 없음 | [`docs/archive/t1-t4-desktop-and-followups-spec.md`](archive/t1-t4-desktop-and-followups-spec.md) §4, 기록 상세는 `docs/archive/handoff-archive.md`, `docs/archive/to-do-archive.md` |

### 🗂️ 직전 완료 Run 기록: `r130a-custom-ui-foundation-and-modals` *(`R130-A` 공용 UI 프리미티브·모달·위젯·관리자 폼 통일 개편)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **완료, `main` 병합 `06f9f5d` (2026-12-02)**

- **워크트리·브랜치**: `.worktrees/r130a-custom-ui-foundation-and-modals`, `collab/r130a-custom-ui-foundation-and-modals` *(매니페스트 `artifacts/r130a-custom-ui-foundation-and-modals/run.json`)*
- **명세**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) §2~§5(`130A-1`~`130A-7`). DB·외부 패키지 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `d6f7c3de29e0f8cedbdafc8c98a69559948c6fa6` ↔ Step 1 `fb60345433af8dacca94cdf9de3b485eabf7003d` ↔ Step 2 `5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f` ↔ Step 3 `73e2d43faabb797a98f608eca16dc044faa509c4`.
- **`R129` 비충돌 경계 (`130A-1`)**: `game-order-storage*.ts`, `game-onboarding-modal*.tsx`, `dashboard/games/page*.tsx`, `dashboard/page*.tsx`, `dashboard/characters/page*.tsx`, `dashboard/expenses/page*.tsx` 수정 금지(`R130-B`에서 처리).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: fb60345433af8dacca94cdf9de3b485eabf7003d)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High`, Fallback 2: Claude Sonnet `Medium`)* | 공용 UI 프리미티브·스타일 기반: `globals.css`(`color-scheme`·`.gachanote-slider`), `dialog.tsx`(`data-gachanote-floating-portal` 외부 클릭·포커스·`Escape` 가드), `custom-select.tsx`, `date-picker.tsx`, `time-picker.tsx`, `checkbox.tsx`, `slider.tsx`, `file-upload-field.tsx`, `confirm-dialog.tsx` + 단위 테스트 | 명세 §2·§3.1 Step 1(`130A-1`~`130A-2`). 허용 파일: `src/app/globals.css`, `src/components/ui/dialog.tsx`, 신규 `src/components/ui/{custom-select,date-picker,time-picker,checkbox,slider,file-upload-field,confirm-dialog}.tsx` 및 `src/components/ui/*.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | 모달·위젯 13종 전환: `expense-modal`, `expense-detail-modal`, `expense-import-modal`, `income-modal`(시맨틱 `success`), `subscription-modal`, `store-wallet-widget`, `store-wallet-adjust-history-modal`(시맨틱 `success`/`info`), `calendar-bg-customizer`(`Slider`), `calendar-game-filter`, `hero-sidebar`, `character-roster`, `preset-board`, `image-source-dialog` + 관련 테스트 | 명세 §3.1 Step 2(`130A-3`~`130A-6`). `R129` 대상 6종 수정 금지 |
| **3** | **`✅ DONE (SHA: 73e2d43faabb797a98f608eca16dc044faa509c4)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`, Fallback 2: GitHub Copilot)* | 대형 폼 2종 전환: `src/app/admin/page.tsx`·`.test.tsx` + `src/components/game/request-submission-modal.tsx`·`.test.tsx`(40건 컨트롤 일괄 교체), `tsc`·`lint`·Vitest·`next build` 통과 | 명세 §3.1 Step 3(`130A-3`~`130A-7`) |
| **4** | **`✅ DONE (산출물 SHA: 1b7a43c03300056e5029eeea2b84e04cc0eb72a7, P2 발견·병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Gatekeeper (iteration-01): `R130-A` 통합 정적 리뷰(`review.json` `findings`: P2 1·P4 3), `R129` 파일 수정 확인(`130A-1`), `tsc`·`lint`·Vitest·`next build`(`test.json` `passed`) | 허용: `artifacts/r130a-custom-ui-foundation-and-modals/**`, 루트 운영 문서. P2로 `main` 병합 안 함 |
| **5** | **`✅ DONE (SHA: 194c559cb2c7858ba6edbd2179d4e24208aab837)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`, Fallback 2: GitHub Copilot)* | Maker (iteration-02): `R130A-REV-001`(P2) 수정 — `CustomSelect`·`DatePicker`·`TimePicker` 포털 팝오버의 `wheel`·`touchmove`가 Radix `Dialog` 스크롤 잠금(`react-remove-scroll`) 문서 리스너에 막히지 않게 팝오버 루트에서 전파 차단(공용 헬퍼 허용) + `Dialog` 안 휠·터치 `defaultPrevented=false` 회귀 테스트(수정 전 실패 확인). 선택: `R130A-REV-003`(`data-vaul-no-drag` 등 `data-*` 전달)·`R130A-REV-004`(`aria-activedescendant`) | 허용 파일: `src/components/ui/{custom-select,date-picker,time-picker}.tsx`, 신규 공용 헬퍼 `src/components/ui/*.ts(x)`, `src/components/ui/*.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md`. `R129` 경계·`sql/**`·`package.json` 수정 금지 |
| **6** | **`✅ DONE (SHA: 9a6dac1cc47711ec1b648fc130ea7897b3cbdfbc, main 병합 06f9f5d)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Gatekeeper (iteration-02): Step 5 Target 재리뷰(`iteration-02/review.json`·`test.json`), 통과 시 `main` 병합(`R129` 병합과 겹치지 않게 순서 확인, 나중 병합 쪽은 `dashboard/characters`·`expenses` `page.test.tsx` 재실행)·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r130a-custom-ui-foundation-and-modals/**`, 루트 운영 문서 |

> **`R130-A` 완료**: iteration-02 재리뷰 `clean` 후 `main` 병합 `06f9f5d`. 사용자 단계 없음. 후속 `R130-B`는 예약 요약표 참조.

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 6 (iteration-02 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-02)

- **범위·산출물**: Base `d6f7c3d` ↔ Target `194c559`(재리뷰 범위 `73e2d43..194c559`, `src/components/ui/**` 6개 파일). Target이 `HEAD` 조상·`git diff Target HEAD -- src sql` 비어 있음 확인. 산출물 `9a6dac1`(`iteration-02/review.json` `clean`·`test.json` `passed`·README, `run.json` `target_sha` 갱신, 스키마 검증 통과).
- **정적 리뷰 (`clean`)**: `R130A-REV-001`(P2) 해소 — 포털 팝오버 루트의 `onWheel`·`onTouchMove` 전파 차단으로 `react-remove-scroll` 문서 리스너(버블 단계)가 취소하지 않음. React가 포털 컨테이너(`document.body`)에도 리스너를 두므로 앱 루트가 `document`(Next 앱 라우터)여도 성립함. `REV-003`(`data-*` 전달)·`REV-004`(`aria-activedescendant`, 옵션 index = `items` index) 해소, `REV-002`는 문서화된 예외로 유지.
- **검증**: 리뷰어 변이 시험(가드를 no-op으로 바꾸면 `floating-portal-scroll.test.tsx` 5건 중 3건 실패, 원복함). 워크트리 `tsc`·lint·`git diff --check`·Vitest 101파일/1,317개·build(CSP 29 HTML) 통과. `main` 병합 후 `tsc`·lint·`dashboard/characters`·`expenses` `page.test.tsx`(117개)·전체 Vitest 101파일/1,324개·build 통과.
- **미검증**: 실제 브라우저·모바일 터치에서 모달 안 팝오버 스크롤 수동 확인 안 함.
- **🖥️ 데스크톱 릴리스 필요**: 공용 UI 프리미티브 7종과 모달·위젯·관리자 폼 네이티브 컨트롤 교체(`src/components/**`, `src/app/admin/page.tsx`, `globals.css`).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 4 리뷰 기록 (Claude Opus `High`, 2026-12-02)

- **범위·산출물**: Base `d6f7c3de29e0f8cedbdafc8c98a69559948c6fa6` ↔ Target `73e2d43faabb797a98f608eca16dc044faa509c4`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 커밋 `1b7a43c03300056e5029eeea2b84e04cc0eb72a7`(`iteration-01/review.json` `findings`·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). **`main` 병합 안 함**.
- **`R130A-REV-001` (P2)**: `CustomSelect`·`DatePicker`·`TimePicker` 팝오버가 `document.body` 포털이라 Radix `Dialog`(1.2.0)의 `react-remove-scroll` 샤드(`DialogContent`) 밖으로 판정됨 → 모달 안에서 팝오버 목록의 휠·터치 스크롤이 `preventDefault`로 막힘. 임시 jsdom 실험(커밋 안 함)에서 `Dialog` 안 목록 휠 `defaultPrevented=true`, `Dialog` 없을 때·모달 본문 스크롤 영역은 `false` 확인함. 영향: 요청 모달·지출 모달 등 7개 넘는 목록(게임·캐릭터·일정)과 `TimePicker` 시·분 열을 모바일 터치로 끝까지 볼 수 없음(데스크톱은 스크롤바 끌기·방향키 가능).
- **P4 3건**: `REV-002` Step 2가 `130A-1` 경계 glob 안의 `dashboard/characters/page.test.tsx`·`dashboard/expenses/page.test.tsx`를 테스트만 수정함(문서화된 예외로 수용, `R129` 변경 파일과 교집합 0건). `REV-003` `hero-sidebar` `CustomSelect`에 준 `data-vaul-no-drag`가 전달되지 않음. `REV-004` `CustomSelect` `aria-activedescendant` 없음.
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, Vitest 100파일/1,310개, `next build` 34/34·CSP 29개 HTML. **`R129` 시험 병합**: 임시 워크트리(삭제함)에서 `collab/r129-user-game-sort-order`(`7abceb0`)를 병합해 충돌 없음, `tsc`·Vitest 100파일/1,317개 통과. **미검증**: 실제 브라우저·데스크톱 수동 확인(팝오버·키보드·모달 포털) 안 함.

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 3 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **Target SHA**: `73e2d43faabb797a98f608eca16dc044faa509c4` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함). 변경 4개 파일: `src/app/admin/page.tsx`·`.test.tsx`, `src/components/game/request-submission-modal.tsx`·`.test.tsx`. `R129` 대상 6종·`sql/**`·`package.json`·`run.json` 무변경(130A-1 확인).
- **구현**: 명세 수량 그대로 `<select>` 23건(관리자 11·요청 모달 12) → `CustomSelect`, `checkbox` 10건(6·4) → `Checkbox`, `date` 5건(3·2) → `DatePicker`, `time` 5건(3·2) → `TimePicker`. 괄호 깊이를 추적하는 변환 스크립트(스크래치패드, 저장소 밖)로 태그를 바꾼 뒤 전 태그를 눈으로 검토함. 툴바 필터 select 5곳은 기존 내용 너비를 유지하도록 `w-auto`(+`h-9` 또는 `size="sm"`)만 남기고, 폼 select 3곳·단일 날짜 체크박스는 전용 `className`을 제거해 공용 기본 스타일을 씀(`selectClassName` 상수 제거). `step=60`은 `TimePicker` 속성에 없어 제거함.
- **테스트 갱신**: 요청 모달 `change()` 도우미가 `<button role="combobox">`를 받도록 네이티브 `change` 브리지 분기 추가, 네이티브 `<option>`을 읽던 7곳(요청 모달 4·관리자 3)을 "트리거 클릭 → `role=option` 읽기 → 닫기"로 변경. 회귀 테스트 2건 추가(각 폼에 네이티브 select·date·time 0건 단언, 날짜 칸을 `type="date"`로 되돌리는 변이를 실패로 확인).
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, 전체 Vitest 100파일/1310개(신규 2), `next build` 34/34·CSP 29개 HTML(루트 `.env.local` 복사, git 제외), `check-public-pages` OK(공개 페이지 14개). **미검증**: 실제 브라우저·데스크톱에서 팝오버 선택·키보드·모달 안 포털 동작은 수동 확인하지 않음(130A-2는 Step 1 단위 테스트로 검증됨, Step 4·사용자 확인 필요).
- **알려진 주의**: 관리자 필터 select를 `w-auto`로 둠(툴바 줄바꿈 레이아웃은 눈으로 확인 못 함). 관리자 폼의 `required` 속성은 `CustomSelect`에서 `aria-required`로만 표현되어 네이티브 필수 검증은 동작하지 않음(저장 핸들러의 기존 검증이 있는 곳은 그대로임).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 5 (iteration-02 Maker) 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **Target SHA**: `194c559cb2c7858ba6edbd2179d4e24208aab837` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함). 변경 6개 파일, 모두 `src/components/ui/`(R129 경계·`sql/**`·`package.json`·`run.json` 무변경).
- **`R130A-REV-001`(P2) 수정**: 신규 공용 헬퍼 `floating-portal-scroll-guard.ts`의 `onWheel`·`onTouchMove`(`stopPropagation`)를 `CustomSelect`·`DatePicker`·`TimePicker` 포털 팝오버 루트에 전개함. Radix `Dialog`의 `react-remove-scroll` 문서 리스너가 포털 팝오버의 휠·터치를 `preventDefault`하던 문제를 팝오버 루트에서 전파 차단해 해소함(팝오버 내부 스크롤·바깥 스크롤 재배치 로직은 그대로).
- **회귀 테스트**: `floating-portal-scroll.test.tsx` 5건 — `Dialog` 안에서 세 팝오버를 열고 스크롤 가능한 요소에 취소 가능한 `WheelEvent`와 `touchstart`+`touchmove`를 보내 `defaultPrevented=false`를 단언, 대조군 2건(포털 아닌 `DialogContent` 내부 스크롤, `Dialog` 없는 팝오버) 포함. **수정 전 3건 실패(`defaultPrevented=true`) 확인 후 수정**, 수정 전 컴포넌트로 되돌린 변이에서도 실패를 재확인함.
- **선택 항목 반영**: `R130A-REV-003` `CustomSelect`가 `data-*`(예: `data-vaul-no-drag`)를 트리거에 전달, `R130A-REV-004` 옵션 `id`와 열린 동안 트리거 `aria-activedescendant`(ArrowDown 시 비활성 옵션 건너뜀 포함). 각각 테스트 추가, 수정 전 실패 확인.
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, 전체 Vitest 101파일/1317개(신규 7), `next build` 34/34·CSP 29개 HTML, `check-public-pages` OK(14개). **미검증**: 데스크톱·모바일 실제 브라우저에서 긴 목록의 휠·터치 스크롤 수동 확인은 하지 못함(jsdom에서 같은 `react-remove-scroll` 실제 코드로 재현·해소를 확인).
- **남음**: Step 6(`Claude Opus High`) iteration-02 재리뷰와 `main` 병합. `R129`가 이미 `main`에 병합돼 있으므로 병합 후 `dashboard/characters`·`expenses` `page.test.tsx`를 재실행함(`R130A-REV-002`).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 1 완료 기록 (Gemini 4 Neon `High`, 2026-12-02)

- **Target SHA**: `fb60345433af8dacca94cdf9de3b485eabf7003d` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함)
- **변경 파일 (12개, `R129` 비충돌 경계 준수)**: `src/app/globals.css`, `src/components/ui/dialog.tsx`, 신규 `src/components/ui/{custom-select,date-picker,time-picker,checkbox,slider,file-upload-field,confirm-dialog}.tsx`, 신규 `src/components/ui/{custom-select,date-time-picker,form-primitives}.test.tsx` (`run.json`·`sql/**`·`package.json`·`R129` 대상 6종 무변경)
- **구현 요약**: `globals.css`에 `color-scheme` 유지 + `.gachanote-slider` 트랙/썸 시맨틱 스타일 추가; `dialog.tsx` `DialogContent`에 `[data-gachanote-floating-portal]` 외부 클릭·포커스·`Escape` 가드 추가(호출자 핸들러 체이닝 유지); `CustomSelect`(`<option>`/`<optgroup>`·`options`·`value=""`·`z-[80]` 포털·키보드·네이티브 `change` 브리지), `DatePicker`(`type="text"` 윤년·`min`/`max`·KST `오늘`·`지우기`·6주 달력 포털), `TimePicker`(`type="text"` `HH:MM`·2열 시/분 포털·`00분`/`30분` 단축), `Checkbox`(실제 `<input type="checkbox">` 유지), `Slider`(`--slider-progress`), `FileUploadField`(`sr-only` `<input type="file">`·`inputKey` 리셋), `ConfirmDialog`(`confirm`/`alert`·`danger`·비동기 확인) 구현.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 100개 파일 1,308개 테스트 전원 통과(신규 3개 파일 17개 테스트로 `130A-2` `Dialog` 포털 상호작용·`Escape` 분리 검증 포함), `npm run build` 정적 내보내기 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 화면 시각 확인 및 다크/라이트 수동 렌더링 점검은 미수행(Step 2~3 적용 후 확인 필요).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함)
- **변경 파일 (18개, `R129` 비충돌 경계 준수)**: 모달·위젯 13종(`expense-detail-modal.tsx`, `expense-import-modal.tsx`, `income-modal.tsx`, `expense-modal.tsx`, `subscription-modal.tsx`, `store-wallet-widget.tsx`, `store-wallet-adjust-history-modal.tsx`, `calendar-bg-customizer.tsx`, `calendar-game-filter.tsx`, `hero-sidebar.tsx`, `character-roster.tsx`, `preset-board.tsx`, `image-source-dialog.tsx`) + 테스트 5종(`expense-import-modal.test.tsx`, `expense-modal.test.tsx`, `subscription-modal.test.tsx`, `app/dashboard/expenses/page.test.tsx`, `app/dashboard/characters/page.test.tsx`) (`R129` 대상 6종·`sql/**`·`package.json`·`run.json` 무변경)
- **구현 요약**: `<select>`→`CustomSelect`, `type="date"`→`DatePicker`, `type="checkbox"`→`Checkbox`, `type="range"`→`Slider`, 노출 `<input type="file">`→`FileUploadField`, `preset-board` `confirm()`·`hero-sidebar` `alert()`→`ConfirmDialog`, `income-modal`·`store-wallet-adjust-history-modal` 원시 `emerald`/`blue`/`green` 클래스→시맨틱 `success`/`info` 토큰으로 전환함(`character-roster` 즐겨찾기 `amber-400` 및 `calendar-bg-customizer` 숨겨진 파일 input은 명세 `U4`·§3.1에 따라 유지).
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `npx vitest run` 100개 파일 1,308개 테스트 전원 통과, `npm run build` 정적 내보내기 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 UI 수동 렌더링·키보드 탐색 점검은 미수행(Step 3~4 완료 후 확인 필요).
