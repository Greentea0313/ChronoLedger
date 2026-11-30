# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r121-settings-tauri-weekly-and-scrollbar` *(`R121` 설정 2탭·Tauri 시작 해상도·주차별 지출 확정/흐림·스크롤바 통일)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-11-30 등록)*

- **워크트리·브랜치**: `.worktrees/r121-settings-tauri-weekly-and-scrollbar`, `collab/r121-settings-tauri-weekly-and-scrollbar` *(매니페스트 `artifacts/r121-settings-tauri-weekly-and-scrollbar/run.json`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §3(`R121-A`~`R121-D`, 인수 기준 `121-1`~`121-8`)·§6(모델 배정). 세부는 명세를 따름.
- **리뷰 범위**: Base `63c0765e2e065becd023451da2376c6d03ac87f6` ↔ Target `ebcea6fd62b5931b495885767e7692cd21c04074`.
- **DB 변경**: 없음(🐳 Docker 불필요). **Rust 변경**: 있음(`src-tauri/src/lib.rs`, `cargo check --manifest-path src-tauri/Cargo.toml`·`cargo metadata --locked` 필요).
- **후속 Run 순서**: `R121` → `R122`(`r122-personal-gif-uploads`) → `R116` 재개. `R121` 마감 뒤 차례로 등록함.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ebcea6fd62b5931b495885767e7692cd21c04074)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High`, Fallback 2: Claude Sonnet `Medium`)* | 설정 `[개인/알림]` 2탭(`?tab=notifications`, `open-galaxy-store` 링크 갱신), Tauri 전용 `DesktopResolutionCard` + Rust `get/set_startup_resolution`(`720p`/`900p`, `desktop-prefs.json`), 주차별 지출 `DD(요일)`·`PLANNED` `[확정]` 모달 호출·`confirmedScheduleIds` 일정 흐림, `globals.css` `@supports` 스크롤바 통일, Vitest·Rust/CI 게이트 | 명세 §3.1~§3.2(`121-1`~`121-7`). 허용 파일 12개 커밋 완료, `main` 병합 `310b17e` |
| **2** | **`✅ DONE (SHA: 5a59c4660a2a6408651f90861b937d5c9db1222f)`** | **GPT Codex** *(Fallback 1: Claude Opus `High — 도구에서 High 선택`, Fallback 2: Claude Sonnet `Medium`)* | Reviewer & Rust Gate: Base↔Target 정적 리뷰(`review.json`)·`test.json`(`cargo check --manifest-path src-tauri/Cargo.toml`·`cargo metadata --locked`·`tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | Tauri 런타임 경계(웹 비노출)·Rust 경로/입력 검증·중첩 `<button>` 부재 확인. 허용: `artifacts/r121-settings-tauri-weekly-and-scrollbar/**`, 루트 운영 문서 |
| **3** | **`▶ READY`** | **사용자** | 웹 배포·데스크톱 릴리스(`desktop-vX.Y.Z`) 후 설정 탭 전환, 캐릭터 가로 스크롤바 캡슐, 주차별 지출 확정 모달, Tauri `720p`/`900p` 즉시 변경·재시작 유지 확인(`121-8`) | Step 2 병합 `310b17edbad17fd64625a1a1406883934873d668`·검증 완료함 |

> **다음 단계**: 사용자가 `R121` Step 3 운영 확인을 진행함. `main`을 push·웹 배포하고 데스크톱 릴리스(`desktop-vX.Y.Z`) 후 설정 탭·가로 스크롤바·주차별 확정 모달·Tauri 해상도 저장 및 재시작 유지(`121-8`)를 확인함.

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` Step 1 완료 기록 (Gemini 4 Neon `High`, 2026-11-30)

- **Target SHA**: `ebcea6fd62b5931b495885767e7692cd21c04074` *(워크트리 `.worktrees/r121-settings-tauri-weekly-and-scrollbar`, 브랜치 `collab/r121-settings-tauri-weekly-and-scrollbar`, 원격 브랜치: push 안 함)*.
- **변경 파일 (12개)**: `src/app/dashboard/settings/page.tsx`, `src/app/dashboard/settings/page.test.tsx`, `src/components/settings/desktop-resolution-card.tsx`(신규), `src/components/settings/desktop-resolution-card.test.tsx`(신규), `src/app/dashboard/open-galaxy-store/page.tsx`, `src/app/dashboard/open-galaxy-store/page.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/app/globals.css`, `src-tauri/src/lib.rs`. (`Cargo.toml`·`Cargo.lock`·`run.json` 무변경)
- **구현·판단 요약**:
  - `R121-A`: `/dashboard/settings`에 `[개인/알림]` 2탭과 `?tab=notifications` 마운트 동기화·`history.replaceState` 반영, `/dashboard/open-galaxy-store` 알림 설정 링크 2곳을 `/dashboard/settings?tab=notifications`로 갱신함.
  - `R121-B`: `DesktopResolutionCard`는 마운트 후 `isTauriDesktop()`(`@tauri-apps/api/core` `isTauri()`) 참일 때만 렌더링해 SSR 하이드레이션 일치 및 웹/PWA 비노출 보장함. Rust는 고정 파일명 `desktop-prefs.json`(`app_config_dir`)과 `"720p"`/`"900p"` 화이트리스트 검증, `setup` 720p 초기 크기 적용·비최대화/비전체화면 창 즉시 리사이즈·가운데 배치를 구현함.
  - `R121-C`: 주차별 지출 행에 `DD(요일)` 배지(`data-testid="expense-due-date"`), `PLANNED` 전용 형제 `[확정]` 버튼(중첩 `<button>` 없음, 오프라인 비활성화), `CONFIRMED` 행 `opacity-65` 적용함. `dashboard/page.tsx`의 `EXPENSE_COLUMNS`에 `schedule_id, pickup_schedule_id, memo`를 추가해 확정 모달 결제 시 기존 메모 보존과 `confirmedScheduleIds`(`confirmedCount >= 1 && plannedCount === 0`, `CANCELLED`·게스트 제외) 일정 `opacity-55`·`data-expense-confirmed="true"` 처리를 연결함.
  - `R121-D`: `src/app/globals.css`의 `* { scrollbar-width: thin; scrollbar-color: ... }`를 `@supports not selector(::-webkit-scrollbar)`로 격리하고 캡슐 스크롤바·`html`/`body` 외부 숨김을 유지함.
- **실행 검증 (전부 통과)**: `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0), `npx vitest run`(90파일 1,202건 PASS), `npm run build`(17/17 정적 페이지·CSP 14 HTML·산출 CSS `@supports not selector(::-webkit-scrollbar)` 확인, 워크트리 임시 플레이스홀더 Supabase 환경변수 사용), `cargo metadata --manifest-path src-tauri/Cargo.toml --locked`, `cargo check --manifest-path src-tauri/Cargo.toml`, `cargo test --manifest-path src-tauri/Cargo.toml --lib`(3/3 PASS).
- **미실행 항목**: 실제 웹 배포·데스크톱 설치본 런타임 화면/해상도 재시작 확인(`121-8`, Step 3 사용자 확인 대상).

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` Step 2 완료 기록 (GPT Codex Reviewer)

- **Target / 아티팩트 / 병합 SHA**: Target `ebcea6fd62b5931b495885767e7692cd21c04074`, 아티팩트 커밋 `5a59c4660a2a6408651f90861b937d5c9db1222f`, `main` 병합 `310b17edbad17fd64625a1a1406883934873d668`임.
- **리뷰**: 변경 범위·Tauri 웹 비노출·해상도 파일 경로와 허용값·주차별 지출 버튼 구조·일정 흐림 조건을 검토했고 finding 없음(`clean`)임. `review.json`·`test.json`을 작성하고 두 스키마 검증을 통과함. SQL 변경이 없어 Docker DB 게이트는 해당 없음임.
- **검증**: Target 및 병합 후 `main`에서 `tsc`·lint·Vitest 90파일 1,202건·정적 빌드 17/17 및 CSP 14 HTML·Rust metadata/check·Rust 단위 테스트 3건 모두 통과함. `git diff --check` 통과함.
- **다음**: 사용자 Step 3 배포·데스크톱 릴리스·실기기 확인(`121-8`)이 남음. R121은 사용자 확인 뒤 마감함.

#### ⏳ 대기 Run: `r116-public-game-pages` *(`R121`~`R122` 완료 후 Step 1 재개)*

- **대기 Run**: **`R116` 공개 게임별 일정 페이지·SEO (`r116-public-game-pages`)**
- **Base / Worktree**: `442fb6965b6c170eea66af2f817b1f2190353c33` / `.worktrees/r116-public-game-pages`. 승인 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(결정 P1~P13·인수 기준 116-1~116-8)·§7 기준임. 사용자 결정(2026-11-30 `U8`)에 따라 신규 요구사항 `R120`~`R122` 완료 후 Step 1을 재개함.
- **DB 변경**: 없음. 🐳 Docker 불필요. 새 환경 변수 `NEXT_PUBLIC_SITE_URL`(없으면 canonical·sitemap 항목만 생략, 빌드 경고). 개인 데이터 비노출(공개 `games`·`is_official` 일정·픽업 캐릭터 이름만, anon 키 전용).
- **주의 (명세 §6.1)**: 빌드 시점 서버 컴포넌트는 이 코드베이스의 새 관례임(P2). 빌드 시점 조회 실패는 빌드 실패(P9). Cloudflare Pages `_redirects` 규칙이 생성 HTML보다 앞서면 빈 SPA 셸이 나갈 수 있어 배포 뒤 확인(P11, 116-8).

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`⏳ WAITING`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | `Maker (R116 공개 페이지·메타데이터·sitemap)` | 명세 §6 전부(`src/lib/public-catalog.ts`·P4 범위 함수·`src/app/games/**`(목록·`[gameId]`, `generateStaticParams`·`dynamicParams = false`)·열람 시 최신화 클라이언트 컴포넌트·`generateMetadata`·`src/app/sitemap.ts`·`src/app/robots.ts`·`/auth` 링크·`public/_redirects` 점검·빌드 산출물 검사 스크립트·테스트)·인수 기준 116-1~116-7. 기존 `/auth`·`/dashboard/**`·`/admin`·데스크톱 빌드 영향 금지. `service role` 키 참조 금지. 허용 파일: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/auth/page.tsx`(링크 1건), `public/_redirects`(필요 시), `scripts/inject-csp.mjs`(필요 시), 빌드 산출물 검사 스크립트, 루트 `docs/handoff.md`, `docs/progress.md` | `⏳ R121~R122 완료 후 재개 (결정 U8)` |
| **2** | **`⏳ WAITING`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Reviewer` | Step 1 완료 후 착수. 공개 범위(개인 데이터 비노출)·CSP·정적 export 경계·빌드 실패 처리 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`next build`·`out/games/*.html` 검사)·`main` 병합·문서 마감 | `⏳ Step 1 완료 대기` |
| **3** | `⏳ WAITING` | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포·`curl`로 생성 HTML 확인·Search Console sitemap 제출(116-8) | Step 2 완료 후 안내함 |

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R122` | `⏳ 순차 대기 (R121 다음)` | 개인 이미지 4종(프로필 아바타·커스텀 게임/캐릭터 아이콘·캘린더 배경) 애니메이션 GIF 원본 업로드 지원(최대 2MB, 공용 카탈로그는 정적 WebP 유지, 🐳) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §4 |
| `R123` | `⏸️ 보류 (예시 CSV 대기)` | 홍보용 테스트 계정 삽입을 위한 9~11월 더미 지출 CSV 생성 — 후순위 과제로 사용자가 예시 CSV를 직접 제공할 때 생성·삽입 안내함 | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §5 |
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

### 🗂️ 직전 완료 Run 기록: `r120-alerts-feedback-limit-and-sw` *(`R120` 알림 주기·예산 기준·건의 제한·푸시 클릭 수정)*

- **Run ID**: `r120-alerts-feedback-limit-and-sw` **(완료, `main` 병합 `0ab7a50`, Step 4 사용자 실기기 확인 2026-11-30)** · **Orchestrator**: Claude Sonnet `Medium` *(등록)* · 마감: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r120-alerts-feedback-limit-and-sw` (브랜치 `collab/r120-alerts-feedback-limit-and-sw`, 매니페스트 `artifacts/r120-alerts-feedback-limit-and-sw/run.json`, 미삭제·원격 미push)
- **Base / Target**: `67a23292007e4d5a5aadc024aa08b7c96b66aa3c` ↔ Step 1 `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` ↔ Step 2 `2d0af835690191350fd5807ceb91899aba340e83` *(Step 3 산출물 `7b6870d`, `main` 병합 `0ab7a50`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §2(`R120-A`~`R120-D`, `120-1`~`120-9`). Step 1~3 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB·배포**: `MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql` 운영 적용·확인 쿼리 일치, 웹 배포 및 모바일 실기기 푸시 알림 탭 포그라운드 실행(`120-9`) 확인 완료(사용자, 2026-11-30).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 14d46e1)`** | **GPT Codex** | 🐳 SQL: 갤럭시 스토어 주간 링크 초기화·가드, 월 예산 확정 100% 단일화, `feedback_requests` KST 1일 3건 트리거 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (SHA: 2d0af83)`** | **Gemini 4 Hydrogen (`Medium`)** | 클라이언트: `public/sw.js` `notificationclick`(`focus` 선행·`openWindow` 폴백, `SHELL_CACHE` v9), 건의 모달 잔여 횟수·예산 문구 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (main 병합 0ab7a50)`** | **Claude Opus (`High`)** | 🐳 Reviewer & Local DB Gate: 정적 리뷰(비차단 P3 1·P4 3), 🐳 2경로 `TESTS.sql` 66줄·Vitest 1,189건·`build` 통과 후 병합 | `handoff-archive.md` 참조 |
| **4** | **`✅ DONE (2026-11-30, 사용자 확인)`** | **사용자** | 운영 DB 적용·배포·모바일 실기기 푸시 탭 포그라운드 실행(`120-9`) 확인 완료 | Run 종료 |

#### 📝 `r120-alerts-feedback-limit-and-sw` 핵심 요약 (2026-11-30)

- **구현**: 일요일 24:00 KST(`0 15 * * 0` UTC) 갤럭시 스토어 주간 링크 자동 초기화 및 `enqueue_daily_notifications()` 보조 가드, 게임 월 예산 알림 `CONFIRMED` 100% 단일화(`GAME_BUDGET_80` 폐지), 기타 건의 KST 1일 3건 트리거+모달 잔여 횟수, `public/sw.js` `notificationclick` `focus` 선행·`openWindow` 폴백.
- **검증·후속**: 🐳 로컬 2경로 `TESTS.sql` 66줄·Vitest 89파일 1,189개·`next build` 및 실기기 확인 통과. 비차단 후속 `R120-REV-001`~`004`는 `docs/to-do.md` `R120` 참조.
