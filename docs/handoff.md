# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 📐 신규 요구사항 설계·Run 등록 경과 (`SPEC_NEEDED` — `R130` 병행·후속 Run)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (2026-12-02)` | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 `요구사항 접수 기록`(웹 기본 CSS/UI 통일 개편)의 범위·단계 분할·컴포넌트 교체 방식 및 `R129`와의 파일 비충돌 병행/후속 Run 구성을 명세함 | [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) 확정 (`U1`~`U4`, `130A-1`~`7`·`130B-1`~`4`, `src/**` 미수정) |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) §3~§5 근거로 `R129`와 파일 충돌이 0건인 1차 병행 Run `r130a-custom-ui-foundation-and-modals` 격리 워크트리(`New-CollaborationRun.ps1`) 및 Step 1~4(`Gemini 4 Neon High` 프리미티브 → `Gemini 4 Hydrogen Medium` 모달·위젯 → `Claude Sonnet Medium` admin·건의 폼 → `Claude Opus High` 리뷰·병합)를 등록하고, 2차 `R130-B`(`games`·`expenses`, `R129`·`R130-A` 병합 후 착수)를 예약 요약표에 기재한 뒤 이 `SPEC_NEEDED` 절을 `handoff-archive.md`로 이관함 | `R130-A` 병행 Run 등록 대기 |

#### 📝 `R130` Chief Architect 명세 확정 요약 (2026-12-02, Gemini 4 Carbon `High`)

- **확정 문서**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) (`R130-A` 비충돌 병행 Run + `R130-B` 후속 Run, DB·외부 패키지 변경 없음, 각 병합 시 데스크톱 릴리스 대상)
- **핵심 결정**:
  - `U1` (2단계 병행·후속 분할): `R129`와 겹치는 파일이 `games/page.tsx`·`expenses/page.tsx` 단 2개뿐임을 실측해, 비충돌 공용 UI+14개 화면·모달(`R130-A`)을 먼저 병행 진행하고 `R129`·`R130-A` 병합 직후 나머지 2개 화면+전역 위젯 0건 회귀 테스트(`R130-B`)로 마감함.
  - `U2` (`<select>` 42건): 열림 목록까지 가챠노트 커스텀 팝오버(`CustomSelect`)로 전면 교체해 OS 기본 `<option>` 메뉴를 제거함(빈 값 `""` 지원, 키보드 탐색, 기존 Vitest 호환 브리지 포함).
  - `U3` (`date`·`time` 및 특수 입력·시스템 창): `DatePicker`(8건)·`TimePicker`(5건) 커스텀 달력·시각 팝오버+직접 타이핑 하이브리드 적용, `Checkbox`(19건)·`Slider`(2건)·`FileUploadField`(노출 2건)·`ConfirmDialog`(`alert`/`confirm` 8건) 전면 커스텀화, Radix `DialogContent` 내부 포털(`data-gachanote-floating-portal`) 외부 클릭·포커스·`Escape` 계층 분리 가드 명세.
  - `U4` (색상 및 예외): Google 공식 로그인 버튼 흰 배경(`auth/page.tsx`)과 도메인 구분 배지(즐겨찾기 금색 별·1~3위 메달·`CONTENTS` 일정 유형 색)는 보존하고, 일반 수익 버튼(`emerald-600`)과 지갑 이력 상태 배지는 시맨틱 토큰(`success`·`info`)으로 통일함.

#### 📝 요구사항 접수 기록 (2026-12-02, Gemini 4 Hydrogen `Medium`)

1. **요청 이해**: 현재 웹 브라우저·OS 기본 CSS 스타일을 쓰고 있는 UI 요소들을 가챠노트(ChronoLedger) 전체 디자인 토큰·커스텀 UI에 맞춰 통일 개편하되, 이미 등록된 Run(`R129`)의 병행·후속 Run으로 진행하고 싶음.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2·§2.1): ① 3개 이상 모듈·10개 이상 화면(`admin`, `games`, `expenses`, `calendar`, `auth`, `ui/`)에 걸친 공용 UI 구조 개편, ② `R129`(`games/page.tsx`, `dashboard/page.tsx`, `expenses/page.tsx`, `characters/page.tsx`)와 수정 파일이 겹칠 수 있어 병행 가능 범위 또는 단계 분할·실행 순서 설계가 필요함.
3. **현황 파악 결과 (테스트 제외 `src/` 전수 조사)**:
   - 네이티브 `<select>` `42건` (`admin/page.tsx` 11, `request-submission-modal.tsx` 13, `expense-modal.tsx` 6, `subscription-modal.tsx` 3, `expenses/page.tsx` 2, `expense-import-modal.tsx` 2, `expense-detail-modal.tsx` 1, `income-modal.tsx` 1, `store-wallet-widget.tsx` 2, `hero-sidebar.tsx` 1) — 이미 `@/components/ui/select` 존재.
   - 네이티브 `<input>` `37건`: `checkbox`, `date`, `time`, `file`(`calendar-bg-customizer`, `expense-import-modal`, `image-source-dialog`), `range`(`calendar-bg-customizer` 2건).
   - 브라우저 기본 `alert()`/`confirm()` `8건`: `games/page.tsx` 5, `expenses/page.tsx` 1, `hero-sidebar.tsx` 1, `preset-board.tsx` 1.
   - 전역 `globals.css` `color-scheme: dark/light` 미지정.
   - 비시맨틱 원시 색상 `5건`: `auth/page.tsx` Google 버튼(`bg-white text-slate-900`), `expenses/page.tsx`, `store-wallet-adjust-history-modal.tsx`.
4. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **단계·병행 분할**: `R129`와 파일이 안 겹치는 1차(`globals.css` `color-scheme` + `ui/` 공용 `Checkbox`/`Slider`/모달 + `auth`/`wallet`/`preset-board` 등)부터 병행 착수할지, 아니면 `R129` Step 3 병합 후 일괄/2단계로 진행할지.
   - **`<select>` 및 `date`/`time` 교체 깊이**: `<select>`를 모두 Radix `Select`로 바꿀지(기존 `fireEvent.change` Vitest 대량 수정 동반) vs 커스텀 화살표+`color-scheme` 우선 적용할지, `date`/`time`은 CSS 토큰+피커 아이콘 스타일링에 그칠지 커스텀 피커를 둘지.
   - **예외 유지**: `auth/page.tsx`의 Google 공식 로그인 버튼 흰 배경(`bg-white`)은 브랜드 가이드상 유지할지.
5. **관련 파일**: `src/app/globals.css`, `src/components/ui/select.tsx`, `src/components/ui/dialog.tsx`, `src/app/admin/page.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/expense/*.tsx`, `src/components/calendar/*.tsx`, `src/components/character/preset-board.tsx`, `src/components/wallet/store-wallet-*.tsx`, `src/app/auth/page.tsx`.

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r129-user-game-sort-order` *(`R129` 내 구독 게임 정렬 순서 DB 영구 저장)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-02 등록)*

- **워크트리·브랜치**: `.worktrees/r129-user-game-sort-order`, `collab/r129-user-game-sort-order` *(매니페스트 `artifacts/r129-user-game-sort-order/run.json`)*
- **명세**: [`docs/r129-user-game-sort-order-spec.md`](r129-user-game-sort-order-spec.md) §2~§5(`129-1`~`129-9`).
- **리뷰 범위**: Base `a719a490ddb6af3138369219b9dc75967399dd2a` ↔ Step 1 Target SHA ↔ Step 2 Target SHA*(완료 시 기록)*.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`). 🐳 **Docker Desktop 필요**(Step 1·3).
- **병행·후속 Run**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) 확정 완료 — 비충돌 1차 `R130-A`는 병행 Run으로 진행하고, 겹치는 2개 화면(`games`·`expenses`) `R130-B`는 `R129`·`R130-A` `main` 병합 후 착수함.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`▶ READY`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·Types: `user_games.sort_order` + 제약·인덱스, `SECURITY INVOKER` `reorder_user_games(UUID[])`(`FOR UPDATE`·집합 일치 `40001`·`WITH ORDINALITY`), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R129-01`)·`database.types.ts` 동기화, 로컬 DB 2경로 각 2회 PASS | 명세 §2(`129-1`~`129-2`). 허용 파일: `sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | `⏳ WAITING` | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | UI·Helper·Tests: `game-order-storage.ts` 공용 헬퍼(`resolveEffectiveGameOrder`·조건부 1회 이관·미적용 폴백) + `/dashboard/games`·`/dashboard`·`/dashboard/characters`·`/dashboard/expenses`·`GameOnboardingModal` 적용, Vitest·`tsc`·`lint`·`build` | 명세 §3(`129-3`~`129-9`). 허용 파일: `src/lib/game-order-storage*.ts`, `src/components/game/game-onboarding-modal*.tsx`, `src/app/dashboard/games/page*.tsx`, `src/app/dashboard/page*.tsx`, `src/app/dashboard/characters/page*.tsx`, `src/app/dashboard/expenses/page*.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | `⏳ WAITING` | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Local DB Gate: 통합 정적 리뷰(`review.json`)·로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`)·`main` 병합·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r129-user-game-sort-order/**`, 루트 운영 문서 |
| **4** | `⏳ WAITING` | **사용자** | 운영 DB 마이그레이션·확인 쿼리 적용, `git push origin main` 웹 배포, `release.bat` 데스크톱 설치본 릴리스, 로그아웃·타 기기 순서 유지 확인 | Step 3 병합 후 안내함 |

> **다음 단계**: ① **`Gemini 4 Hydrogen (Medium)`** *(Fallback 1: `Claude Sonnet Medium`)* 에서 위 `SPEC_NEEDED` 순서 2(`R130-A` 비충돌 병행 Run `r130a-custom-ui-foundation-and-modals` 등록)를 진행하고, ② 병행으로 **`GPT Codex`** *(Fallback 1: `Gemini 4 Neon High` / `Claude Opus High`)* 에서 `R129` Step 1 🐳 SQL 구현을 진행할 수 있음.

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

### 🗂️ 직전 완료 Run 기록: `r128-simulation-payment-roundtrip` *(`R128` 봇 결제 확정·환불 원장 왕복 + `r128-p4-followups`)*

- **Run ID**: `r128-simulation-payment-roundtrip` **(완료, `main` 병합 `75750fa`, Step 3 수동 실행 확인 2026-12-01)** · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **Maker**: GPT Codex · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r128-simulation-payment-roundtrip` (브랜치 `collab/r128-simulation-payment-roundtrip`, 매니페스트 `artifacts/r128-simulation-payment-roundtrip/run.json`)
- **Base / Target**: `ff34bfee07dce5b778a1aec801ec70119d434739` ↔ `4b9dcb19c033d4d58292ac60a0131deccebb9d7c` *(산출물 `37225e8`, `main` 병합 `75750fa`)*
- **후속 Run**: `r128-p4-followups`(`main` 직접) — Base `a0fa679` ↔ Target `5848c68`(GPT Codex), 리뷰 clean(Claude Opus), `R128-REV-001·002` 해소.
- **명세**: [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md). Step 기록 상세는 `docs/archive/handoff-archive.md`로 옮김.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4b9dcb19c033d4d58292ac60a0131deccebb9d7c)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | `scripts/ops/usage-simulation-core.mjs`·`usage-simulation.mjs`·`usage-simulation.test.ts` 확장(`user_finances` 기존 행 보존/미존재 시 `(0,0)` 초기화, `PLANNED` → `process_expense_payment`(`-1000원`/`+10P`) → `refund_expense_payment`(`before === after`), `title="[SIM-BOT] payment-check"`+`memo="[SIM-BOT] roundtrip"` 격리 `pre_cleanup`/`finally` 이중 복구, 4종 RPC 화이트리스트, `R127-REV-002` `sanitizeReason` 로그 정화), Vitest·`tsc`·`lint`·`build` | 명세 §2~§3(`128-1`~`128-7`). 허용 파일: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 37225e8aacf6ca6f8a4897d9893bd11ab37717b4, main 병합 75750fa)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer: 공유 계정 자산 비침해 경계, 전후 잔액 일치 단언, `pre_cleanup`/`finally` 복구, 허용 4종 RPC 화이트리스트 및 `R127-REV-002` 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 변경 0건 확인. 허용: `artifacts/r128-simulation-payment-roundtrip/**`, 루트 운영 문서 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | `main` push 후 `workflow_dispatch` 수동 실행 1회 | 모든 단계 `status=ok`(`step=payment_roundtrip status=ok` 포함). 잔액 전후 일치는 봇이 단언하고 통과함 |

#### 📝 `r128-simulation-payment-roundtrip` 핵심 요약 (2026-12-01)

- **동작**: 시뮬레이션 봇이 `[SIM-BOT] payment-check` 예정 지출(1,000원)을 만들고 내 지갑 결제(총자산 -1,000원·구글플레이 +10P)로 확정한 뒤 즉시 환불해 총자산·포인트가 실행 전과 같은지 단언함. 공유 계정의 기존 재무·지갑 설정·다른 지출은 건드리지 않음. 중단 시 `finally`와 다음 실행 `pre_cleanup`이 봇 표식 지출만 복구하고, `finally` 정리 실패는 경고 로그로 남김.
- **수동 실행 로그 (사용자, 2026-12-01)**: `web_check` 2건 200, `auth_sign_in`·`mute_notifications`·`pre_cleanup`·`memo_roundtrip`·`favorite_roundtrip`·`payment_roundtrip` 모두 `status=ok`, `read_dashboard games=14 schedules=50 user_games=14 expenses=0 unread=0`.
- **열린 후속**: 없음(`R127`의 웹훅 강제 실패 알림 확인은 `R127` 항목에 남음).
