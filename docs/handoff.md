# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r132b-release-bat-web-deploy` *(`R132-B` `release.bat` 웹·데스크톱 동시 배포 흐름)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-05 등록)*

- **워크트리·브랜치**: `.worktrees/r132b-release-bat-web-deploy`, `collab/r132b-release-bat-web-deploy` *(매니페스트 `artifacts/r132b-release-bat-web-deploy/run.json`)*
- **명세**: [`docs/r132-web-release-branch-spec.md`](r132-web-release-branch-spec.md) §4(`release.bat` 배포 흐름·수용 기준 1~6).
- **리뷰 범위**: Base `1de7afa1141ca3c5922226f9890f2c0686d9c8a6` ↔ Step 1 `72ead2b746b559925b1efccc170bc3fe0ba4e836`. DB·외부 패키지·`src/**` 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 72ead2b746b559925b1efccc170bc3fe0ba4e836)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`132B-1`~`132B-4`): `scripts/release-desktop.ps1`에서 `main` push → `git push origin main:release`(fast-forward, `--force` 금지, 거부 시 태그 중단 및 원인 안내) → 태그 생성·push 순서 구현, `-DryRun` 3건 안내, 완료 메시지 갱신, `-DryRun`·`Parser::ParseFile`·`git diff --check` 검증(실제 push 금지) | 명세 §4. 허용: `scripts/release-desktop.ps1`, 루트 `docs/handoff.md`·`docs/progress.md` (`release.bat`·`src/**`·`sql/**` 수정 금지) |
| **2** | **`🔄 IN_PROGRESS (main 병합 f33344e, 재검증·문서 마감 남음)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer & Closeout: Base↔Target 정적 리뷰(`review.json`, 배포 경로·fast-forward·`-DryRun` 안전성 확인), `-DryRun`·PowerShell 구문 재검증(`test.json`), `main` 병합, 문서 마감 | 허용: `artifacts/r132b-release-bat-web-deploy/**`, 루트 운영 문서. Maker와 다른 모델 |

#### 📝 `r132b-release-bat-web-deploy` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-05)

- **Target SHA**: `72ead2b746b559925b1efccc170bc3fe0ba4e836` (브랜치 `collab/r132b-release-bat-web-deploy`, 원격 브랜치: push 안 함)
- **변경 파일 (1개, 허용 범위 준수)**: `scripts/release-desktop.ps1` (`release.bat`·`src/**`·`sql/**`·`run.json` 무변경)
- **구현 요약**: `git push origin main` 뒤 `git push origin main:release`(`--force` 미사용, 실패 시 태그 생성·push 전 원인 안내와 함께 중단) → `git tag` → `git push origin $tagName` 순서로 변경함. `-DryRun` 문구에서 `would push main, would push main:release, and would push tag` 3건을 모두 안내하고, 완료 메시지에 `production web (release)`와 태그를 함께 표시함.
- **검증 결과 (워크트리 기준)**: PowerShell `[System.Management.Automation.Language.Parser]::ParseFile` `ParseErrors: 0`, `git diff --check` 통과. `-DryRun` 실행 시 워크트리 브랜치(`collab/r132b-release-bat-web-deploy`)가 `main`이 아니어서 기존 `main` 가드에서 정상 차단됨(실제 push 미실행; `main`에서의 `-DryRun` 출력은 Step 2 병합 검증에서 재확인 필요).

#### 🧩 Run: `r131-wallet-delta-addition` *(`R131` 스토어 지갑 `+N` 포인트·잔액 추가 🐳)* · **Orchestrator**: Claude Sonnet `Medium` *(2026-12-03 등록, Gemini 4 Hydrogen 지정 행을 Fallback 1로 수행)*

- **워크트리·브랜치**: `.worktrees/r131-wallet-delta-addition`, `collab/r131-wallet-delta-addition` *(매니페스트 `artifacts/r131-wallet-delta-addition/run.json`)*
- **명세**: [`docs/r131-wallet-delta-addition-spec.md`](r131-wallet-delta-addition-spec.md) §2(DB·RPC)·§3(UI)·§4(인수 기준 131-1~131-6)·§5(모델 배정). 결정 `U1`~`U4`(3개 지갑 공통·총자산 비차감, 2단 탭·양수 전용, `MANUAL_ADD` 원장 분리, 포인트·지갑 도메인 소유 규칙)는 명세를 따름.
- **리뷰 범위**: Base `4d3761a72bbcbe9a5751458464e807c87bce74b0` ↔ Step 1 `c85d5eac634f00a7166da7b65d417825b6e8ec2f` ↔ Step 2 `841f5da991b84be4ff8da8f12dec742f43babf72`. Step 1·2 Target을 합쳐 Step 3에서 통합 리뷰함.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3). 결제·환불 RPC·`payment-calculations.ts` 변경 금지.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c85d5eac634f00a7166da7b65d417825b6e8ec2f)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·RPC·Types: `store_point_transactions` 유형 `CHECK`에 `MANUAL_ADD` 추가, `SECURITY DEFINER` `add_wallet_balance(p_platform, p_amount, p_memo)`(`FOR UPDATE` 잠금·계정 삭제 대기 차단·양수 전용·3개 지갑·`total_asset` 불변), 기존 보정 가드 정렬, `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R131-01`)·`database.types.ts` 동기화, 로컬 업그레이드(마이그레이션 2회)·신규 설치 `TESTS.sql` 2경로 통과 | 명세 §2(`131-1`~`131-2`). 허용 파일만 변경함. `src/components/**` 변경 없음 |
| **2** | **`✅ DONE (SHA: 841f5da991b84be4ff8da8f12dec742f43babf72)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High`, Fallback 2: GPT Codex — 포인트·지갑 도메인 소유 규칙 §2.1)* | 지갑 UI·테스트: `store-wallet-widget.tsx`(2단 탭 `포인트/잔액 추가`·`목표 잔액 맞추기`, `>= 1` 정수 검증, 추가 후 잔액 미리보기, 오프라인 차단, 미적용 RPC `PGRST202`/`42883` 시 `adjust_wallet_balance` 폴백 없이 안내)·`.test.tsx`, `store-wallet-adjust-history-modal.tsx`(`MANUAL_ADD`·`MANUAL_ADJUST` 통합 조회·`[추가]`/`[보정]` 배지)와 `.test.tsx` | 명세 §3(`131-3`~`131-5`). `sql/**`·`payment-calculations.ts` 수정 금지. `tsc`·`lint`·Vitest(`custom-ui-audit` 포함)·`next build`·`check-public-pages` 통과 |
| **3** | **`✅ DONE (SHA: f0c52047a1848628453c9d44fcb05df403565698, main 병합 501d335)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Gatekeeper: Base↔Target 통합 정적 리뷰(`review.json`, `SECURITY DEFINER` 잠금·원장 무결성 중점)·로컬 DB 2경로 재검증·전체 테스트·빌드(`test.json`)·통과 시 `main` 병합·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r131-wallet-delta-addition/**`, 루트 운영 문서. Maker(Codex·Neon)와 다른 모델 |
| **4** | **`▶ READY`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R131_WALLET_ADD_BALANCE.sql` 적용·`sql/README.md` 확인 쿼리 → `git push origin main` 웹 배포 → 루트 `release.bat` 데스크톱 릴리스 → `+N` 추가·내역 배지 동작 확인 | Step 3 병합 후 안내함 |

> **`R131` 다음 단계**: **사용자** Step 4 — ① SQL Editor에 `sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql` 실행 후 `sql/README.md` R131 확인 쿼리 2개(제약 1행·정의에 `MANUAL_ADD` 포함 / `true, false, true, true`) ② `git push origin main` ③ `release.bat` ④ 지갑에서 `+N` 추가·수동 내역 `[추가]` 배지 확인. 확인 후 알려 주면 Run을 마감함. *(R132 설정(Production branch `release`)을 마친 뒤라면 ②·③ 다음에 `git push origin main:release`도 실행해야 운영 웹에 반영됨 — `R132-B` 병합 후에는 `release.bat`가 처리함)*

#### 📝 `r131-wallet-delta-addition` Step 3 완료 기록 (Claude Opus `High`, 2026-12-03)

- **리뷰 범위**: Base `4d3761a` ↔ Target `841f5da`(Step 1 `c85d5ea`·Step 2 `841f5da`, 11개 파일). 산출물 `f0c5204`(`review.json` `clean`·`test.json` `passed`·`REVIEW_NOTES.md`, `run.json` `target_sha` 기록), `main` 병합 `501d335`.
- **정적 리뷰 (`clean`, 결함 0건)**: `add_wallet_balance`는 `SECURITY DEFINER`·`search_path` 고정, 쓰기 전 인증·탈퇴 대기 검사, 플랫폼 화이트리스트·양수 검증, 미생성 지갑 기본값 생성, `FOR UPDATE` 잠금 후 단일 갱신, `balance_after`가 새 잔액과 같은 `MANUAL_ADD` 원장, `total_asset` 불변, `anon` 권한 회수 확인. 마이그레이션 본문과 `SCHEMA.sql` 일치(`adjust_wallet_balance` 줄끝 공백만 다름). `transaction_type` CHECK 일괄 교체는 해당 CHECK가 1개뿐이라 다른 제약 손실 없음. 클라이언트에서 `transaction_type`을 읽는 곳은 내역 모달뿐임. 위젯은 2단 탭·안전 정수 검증·미리보기·오프라인 차단·미적용 RPC 시 보정 폴백 없음, 보정 탭 기존 동작 유지.
- **🐳 로컬 DB**: `db reset`(public 테이블 0개) 후 업그레이드 경로(Base `SCHEMA.sql` → 마이그레이션 2회 → `SEED_GAMES` → `TESTS.sql` 2회)·신규 경로(Target `SCHEMA.sql` → 마이그레이션 2회 → `SEED_GAMES` → `TESTS.sql` 2회) 모두 `R131-01` PASS·최종 롤백 PASS. README 확인 쿼리 일치(`MANUAL_ADD` 포함 CHECK 1개, `t|f|t|t`).
- **검증**: 워크트리·`main` 병합 후 모두 `tsc`·lint·Vitest 102파일/1,331개(`custom-ui-audit` 포함)·build(CSP 29 HTML) 통과. 실기기 동작은 Step 4 사용자 확인 필요.
- **🖥️ 데스크톱 릴리스 필요**: 지갑 위젯 `+N` 추가 탭·수동 내역 배지(`src/components/wallet/**`). 운영 DB 마이그레이션 적용 후 릴리스해야 추가 버튼이 동작함(미적용 시 안내 문구만 표시).

#### 📝 `r131-wallet-delta-addition` Step 2 완료 기록 (Gemini 4 Neon `High`, Maker, 2026-12-03)

- **Target SHA**: `841f5da991b84be4ff8da8f12dec742f43babf72` (브랜치 `collab/r131-wallet-delta-addition`, 원격 브랜치: push 안 함)
- **변경 파일 (4개, 허용 범위 준수)**: `src/components/wallet/store-wallet-widget.tsx`, `src/components/wallet/store-wallet-widget.test.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.test.tsx` (`sql/**`·`payment-calculations.ts`·`run.json` 무변경)
- **구현 요약**: `StoreWalletWidget` 하단을 2단 탭(`포인트/잔액 추가` 기본 ↔ `목표 잔액 맞추기` 보조, `adjustPlatform` 상태 공유)으로 개편하고 양의 안전 정수(`>= 1`, 합산 안전 정수 포함) 검증·실시간 예상 잔액 미리보기(`data-testid="wallet-add-preview"`)·오프라인 차단·`add_wallet_balance` RPC 연동 및 미적용 오류(`PGRST202`/`42883`/메시지 포함) 시 `adjust_wallet_balance` 폴백 없는 안내 가드를 구현함. `StoreWalletAdjustHistoryModal` 제목을 `"포인트/페이 수동 내역"`으로 정비하고 `.in("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"])` 통합 조회, `추가`/`보정` 배지, 기본 메모 폴백 및 `추가 후`/`보정 후` 보조 문구를 구현함.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 102개 파일 1,331개 테스트 전원 통과(`custom-ui-audit.test.ts`·`store-wallet-widget.test.tsx` 10건·`store-wallet-adjust-history-modal.test.tsx` 6건 포함), `npm run build` 정적 페이지 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 메모리 주입 기준), `node scripts/check-public-pages.mjs` OK(14개 게임 페이지) 통과.
- **미검증·남은 작업**: 실제 브라우저·Tauri 데스크톱 화면 시각 확인 및 Step 3 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합, Step 4 운영 DB 적용·배포·사용자 확인임.

#### 📝 `r131-wallet-delta-addition` Step 1 완료 기록 (GPT Codex, Maker)

- **Target SHA**: `c85d5eac634f00a7166da7b65d417825b6e8ec2f` (브랜치 `collab/r131-wallet-delta-addition`, 원격 브랜치: push 안 함)
- **변경 파일**: `sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`
- **구현**: `MANUAL_ADD` 제약, 원자적 `add_wallet_balance` RPC·권한·기본 메모, 기존 보정 RPC의 탈퇴 대기 가드, DB 타입·문서·회귀 스모크 테스트를 동기화함.
- **검증**: 업그레이드 경로(기준 스키마 + 마이그레이션 2회 + 전체 `TESTS.sql`) PASS, 신규 설치(`SCHEMA.sql` + seed + 전체 `TESTS.sql`) PASS, `npx tsc --noEmit`·`npm run lint`·Vitest(102파일·1,326개)·`git diff --check` PASS.
- **남은 작업**: Step 2 지갑 UI·테스트, Step 3 통합 리뷰·DB 게이트·병합, Step 4 운영 적용·배포·사용자 확인임.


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
| **4** | **`⏸️ 일부 완료 (운영 DB·웹 push·desktop-v0.5.7 릴리스 완료 · 순서 유지 확인 대기)`** | **사용자** | 운영 DB 마이그레이션·확인 쿼리 적용, `git push origin main` 웹 배포, `release.bat` 데스크톱 설치본 릴리스, 로그아웃·타 기기 순서 유지 확인 | ①~③ 운영 DB 적용·웹 push·`desktop-v0.5.7` 릴리스 완료(2026-12-02). ④ 순서 바꾼 뒤 로그아웃·재로그인 또는 다른 기기에서 순서 유지 확인 시 마감 |

> **R129 다음 단계**: 운영 DB 마이그레이션·확인 쿼리·`main` push·데스크톱 릴리스(`desktop-v0.5.7`)까지 완료됨. 사용자의 순서 유지 확인만 받으면 Run을 마감함(자동 착수 대상 아님).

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

#### 📐 `R132` 웹 배포 거름망(Cloudflare Pages production 브랜치 분리) *(`SPEC_NEEDED`, 2026-12-05 접수)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-05, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High` / Gemini 4 Neon `High`)* | `Chief Architect (규칙·문서만, src/** 수정 금지)` | 질문 카드 2건(U2 `release.bat`가 웹·데스크톱 함께 배포, U3 고지 `🚀 배포 필요(웹·데스크톱)` 통합)으로 명세 [`docs/r132-web-release-branch-spec.md`](r132-web-release-branch-spec.md) 확정(결정 커밋 `8f219af`). 규칙·문서 갱신: `CLAUDE.md`·`AGENTS.md`·`handoff`·`chronoledger-docs-closeout` 스킬·`docs/desktop-release.md` §1.1·§2(2.1 `release` 규칙·2.2 Preview·2.3 첫 설정)·`docs/architecture.md`·`docs/known-pitfalls.md` #58~60 | CI에 `release` 미추가(D5). `release.bat` 변경은 후속 `R132-B`(명세 §4) |
| **2** | **`✅ DONE (2026-12-05, Run r132b-release-bat-web-deploy 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | 명세 §4로 Run `R132-B`(`release.bat`가 `main` push → `main:release` → 태그 순서로 배포, fast-forward 거부 시 태그 중단, `-DryRun` 안내) 등록·Maker/Reviewer 배정 | `r132b-release-bat-web-deploy` 등록 완료 (Maker: Gemini 4 Hydrogen `Medium`, Reviewer: Claude Opus `High`) |
| **3** | **`▶ READY`** | **사용자** | `Cloudflare·Supabase 설정 (1회)` | 명세 §3: ① `git push origin main:release` ② Pages Production branch를 `release`로 변경 ③ Preview 환경 변수 4개 확인 ④ (Preview 로그인 시) Supabase Redirect URLs에 Preview 주소 추가 ⑤ `main` push 후 Preview URL 생성·운영 주소 불변 확인 | `R132-B`와 독립. 이 설정 전까지는 `main` push가 운영에 배포됨 |

#### 📝 요구사항 접수 기록 (`2026-12-05` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: 웹 홍보 시작으로 `main` push가 곧바로 운영 웹에 반영되는 현재 흐름에 거름망을 두고, 데스크톱 릴리스와 같은 시점에 배포를 통제하려 함.
2. **사용자 합의 방향**: Cloudflare Pages **Production branch를 `release`로 변경**(자동 배포 유지). `main` push는 Preview 빌드만 생성. 배포는 `git push origin main:release`(fast-forward)로 수행. 자동 배포 완전 끄기·GitHub Actions 승인 게이트는 채택하지 않음.
3. **이관 사유**: 규칙·스킬 문서 변경(`.agents/rules/collaboration.md` §2.1: Sonnet 범위 밖).
4. **Opus가 확정할 것**: ① `main` push = Preview, `release` push = 운영 배포로 문서 문구 전면 교체(`CLAUDE.md` Desktop release notice, `AGENTS.md`, `docs/desktop-release.md` 「`main` push는 웹에만 배포」·릴리스 절차 3단계) ② 운영 DB 마이그레이션 → `release` 갱신 → `release.bat` 순서 규칙 ③ 릴리스 필요 고지 문구에 `release` 갱신 안내 포함 여부 ④ `.github/workflows/ci.yml`의 `main` 트리거에 `release` 추가 필요 여부 ⑤ Preview 빌드용 `NEXT_PUBLIC_SUPABASE_*` 환경변수 안내.
5. **사용자 수행 단계(Cloudflare 계정 설정, 모델이 대신 못함)**: ① `main`에서 `release` 브랜치 생성·push ② Pages → Settings → Builds → Branch control에서 Production branch를 `release`로 변경 ③ Preview에 Supabase 환경변수 존재 확인. 이 단계를 마치기 전까지 `main` push는 지금처럼 운영에 배포됨.
6. **연관**: `R129` Step 4·`R131` Step 4(사용자 push·릴리스)는 이 설정 후 `main:release` push를 포함해 진행하는 편이 안전함.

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

### 🗂️ 직전 완료 Run 기록: `r130b-games-expenses-ui-unification` *(`R130-B` `games`·`expenses` 커스텀 UI 통일·`R129` 후속·전역 위젯 가드, `R130` 최종 마감)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **완료, `main` 병합 `01c0c37` (2026-12-02)**

- **워크트리·브랜치**: `.worktrees/r130b-games-expenses-ui-unification`, `collab/r130b-games-expenses-ui-unification` *(매니페스트 `artifacts/r130b-games-expenses-ui-unification/run.json`)*
- **명세**: [`docs/r130-custom-ui-unification-spec.md`](r130-custom-ui-unification-spec.md) §3.2·§4(`130B-1`~`130B-4`)·§5.2.
- **리뷰 범위**: Base `7b884dc14aa051d937be94df69f121c1afad59cc` ↔ Step 1 Target `bac4392ed2100e0c3df809f175c447c44a8659d8`. DB·외부 패키지 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: bac4392ed2100e0c3df809f175c447c44a8659d8)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`130B-1`~`130B-4`): `games/page.tsx` `confirm`/`alert` 5건·`expenses/page.tsx` `<select>` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 시맨틱 토큰 전환(1~3위 메달 배지 유지), `R129-REV-001`(P3 순서 이동 오류 안내)·`R129-REV-002`(P4) 함께 처리, `src/components/ui/custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 회귀 가드 신설, `tsc`·`lint`·전체 Vitest·`npm run build` 통과 | 허용 파일: `src/app/dashboard/games/page*.tsx`, `src/app/dashboard/expenses/page*.tsx`, 신규 `src/components/ui/custom-ui-audit.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (산출물 SHA: 2e17e209b08aa2f7692274f45f2c222570cb966a, main 병합 01c0c37)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`)* | Reviewer & Closeout: `R130-B` 정적 리뷰(`review.json`)·검증(`test.json`)·`main` 병합·`R130` 최종 문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r130b-games-expenses-ui-unification/**`, 루트 운영 문서 |

#### 📝 `r130b-games-expenses-ui-unification` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `bac4392ed2100e0c3df809f175c447c44a8659d8` (브랜치 `collab/r130b-games-expenses-ui-unification`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `src/components/ui/custom-ui-audit.test.ts` (`run.json`·`sql/**` 무변경)
- **구현 요약**: `games/page.tsx` `confirm`/`alert` 5건 → `ConfirmDialog`(`danger`/`alert`), `R129-REV-001`(정렬 이동 오프라인·RPC 실패 배너를 메인 `pageError`로 이동)·`R129-REV-002`(`isSortOrderColumnMissingError`로 한정); `expenses/page.tsx` 월·구독 필터 `<select>` 2건 → `CustomSelect(size="sm")`, 취소 내역 `checkbox` → `Checkbox`, 템플릿 삭제 오류 `alert` → `ConfirmDialog(mode="alert")`, `+ 수익 추가` 버튼 → `bg-success hover:bg-success/90`(1~3위 메달 배지 유지); `custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 가드 신설.
- **검증 (워크트리 기준)**: `git diff --check`, `tsc --noEmit`, `npm run lint`(경고·오류 0건), 전체 Vitest 102파일 1,325건 전원 PASS, `npm run build`(정적 페이지 34/34·CSP 29 HTML, 루트 `.env.local` 메모리 주입) 통과함.

#### 📝 `r130b-games-expenses-ui-unification` Step 2 (Reviewer & Closeout) 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **범위·산출물**: Base `7b884dc` ↔ Target `bac4392`(7개 파일). Target이 워크트리 `HEAD` 조상이고 `git diff Target HEAD -- src sql`이 비어 있음을 확인함. 산출물 `2e17e20`(`run.json` `target_sha` 기록 포함), `main` 병합 `01c0c37`.
- **정적 리뷰 (`findings`, 차단 0건)**: `130B-1` `games` `confirm`/`alert` 5건 → `ConfirmDialog`, `expenses` `select` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 시맨틱 토큰 전환 확인(1~3위 메달 배지 유지). `R129-REV-001`(오류 안내를 메인 `pageError` 배너로 이동)·`R129-REV-002`(`isSortOrderColumnMissingError`로 한정) 해소 확인. `130B-3` 전역 가드 테스트가 `src/components/ui/` 외부 위젯 0건 단언. `sql/**`·`package.json` 변경 없음.
  - `R130B-REV-001` (P4): `games` 첫 조회가 열 누락이 아닌 일시 오류로 실패하면 `sortSupported`는 유지되나 폴백 행에 `sort_order`가 없어 그 로드에서만 로컬 정렬로 표시됨. 다음 성공 로드에서 복구, 병합 차단 아님.
- **검증**: 워크트리·`main` 병합 후 모두 `tsc`·lint·Vitest(102파일·1,325건) 통과, 워크트리 `npm run build`(CSP 29 HTML) 통과. 🐳 로컬 DB 게이트는 `sql/**` 변경 없어 `skipped`. 실제 브라우저 수동 확인은 미수행.
- **🖥️ 데스크톱 릴리스 필요**: `games`·`expenses` 화면 네이티브 대화상자·선택·체크박스 교체(`src/app/dashboard/games/page.tsx`, `src/app/dashboard/expenses/page.tsx`).

> **`R130` 완료**: `R130-A`·`R130-B` 모두 `main` 병합. 남은 일은 `R129` Step 4 사용자 단계(`git push origin main`·`release.bat`·순서 유지 확인)임.

