# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r120-alerts-feedback-limit-and-sw` *(`R120` 알림 주기·예산 기준·건의 제한·푸시 클릭 수정)* · **Orchestrator**: Claude Sonnet `Medium` *(2026-11-30 등록, Gemini 4 Hydrogen 지정 행을 Fallback 1로 수행)*

- **워크트리·브랜치**: `.worktrees/r120-alerts-feedback-limit-and-sw`, `collab/r120-alerts-feedback-limit-and-sw` *(매니페스트 `artifacts/r120-alerts-feedback-limit-and-sw/run.json`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §2(결정 `R120-A`~`R120-D`·인수 기준 120-1~120-9)·§6(모델 배정). 세부는 명세를 따름.
- **리뷰 범위**: Base `67a23292007e4d5a5aadc024aa08b7c96b66aa3c` ↔ Step 1 Target `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` ↔ Step 2 Target `2d0af835690191350fd5807ceb91899aba340e83`. Step 1·2 범위를 Step 3에서 통합 리뷰함.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql`, `SCHEMA.sql`). 🐳 **Docker Desktop 필요**(Step 1·3). 결제·환불 RPC 변경 없음.
- **후속 Run 순서**: `R120` → `R121`(`r121-settings-tauri-weekly-and-scrollbar`) → `R122`(`r122-personal-gif-uploads`) → `R116` 재개. `R120` 마감 뒤 차례로 등록함.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 14d46e194a8fe83827c8b0baec3b8dbaa3578b65)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High` / Claude Opus `High`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL: 갤럭시 스토어 링크 주간 초기화(함수·`pg_cron`·`galaxy_store_url_updated_at`·트리거·`enqueue_daily_notifications` 보조 가드), 게임 예산 알림 `CONFIRMED` 기준·`GAME_BUDGET_100`만, `feedback_requests` KST 1일 3건 트리거 | 명세 §2.1 A~C(120-1~120-5). 허용 파일: `sql/migrations/MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`(필요 시). 마이그레이션 2회 멱등·로컬 DB 2경로(업그레이드·신규) 각 2회 `TESTS.sql` PASS. `GAME_BUDGET_80` 과거 행·제약 호환 유지 |
| **2** | **`✅ DONE (SHA: 2d0af835690191350fd5807ceb91899aba340e83)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | 클라이언트: `public/sw.js` `notificationclick`(focus → navigate, `openWindow` 폴백, `SHELL_CACHE` v9), 건의 모달 잔여 횟수·제출 비활성화, 알림 설정 문구 갱신, Vitest | 명세 §2.1 B(문구)·C(UI)·D(SW)(120-6·120-7). 허용 파일: `public/sw.js`, `src/components/game/request-submission-modal*.tsx`, `src/components/settings/notification-settings-card*.tsx`, SW 관련 Vitest. DB·결제 RPC 변경 금지 |
| **3** | **`✅ DONE (SHA: 7b6870d97de17ef328d59106027358b3ed3caaaa, main 병합 0ab7a50)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High`)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`)·`test.json`(로컬 DB 2경로·`TESTS.sql`·`tsc`·lint·Vitest·`next build`)·통과 시 `main` 병합 | `SECURITY DEFINER`·크론·트리거 동시성(advisory lock)·`GAME_BUDGET_80` 호환·결제·환불 RPC 무변경 확인. Maker(Codex·Hydrogen)와 다른 모델 |
| **4** | **`▶ READY`** | **사용자** | 운영 DB 마이그레이션 적용·확인 쿼리, 웹 배포, 모바일 실기기에서 푸시 알림 탭 시 PWA 포그라운드 실행 확인(120-9) | Step 3 병합 후 안내함 |

> **다음 단계**: **사용자** Step 4 — 운영 DB에 `MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql` 적용·`sql/README.md` 확인 쿼리, `main` push 배포, 모바일 실기기에서 푸시 알림 탭 시 PWA 포그라운드 실행 확인(120-9). 완료 후 `R121` Run 등록은 Orchestrator(**Claude Sonnet `Medium`**, Gemini 한도 리셋 시 Gemini 4 Hydrogen)가 `"인수인계 문서를 확인해"`로 진행함.

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 3 리뷰·병합 기록 (2026-11-30, Claude Opus `High`)

- **범위**: Base `67a2329` ↔ Target `2d0af83`(Step 1·2 통합). 산출물 `artifacts/r120-alerts-feedback-limit-and-sw/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `7b6870d`, 두 JSON 스키마 검증 통과. `main` 병합 `0ab7a50`(사용자 SQL 아카이브 커밋 `1956fda` 뒤, 충돌 없음). 원격 push 안 함.
- **리뷰 결과 `findings`(차단 0건)**: `R120-REV-001`(P3, 일일 보조 가드의 지난주 링크 정리 경로가 `TESTS.sql`에 없음 — 로컬 DB에서 직접 확인함), `R120-REV-002`(P4, `database.types.ts` `notification_settings` Insert `user_id` 선택화), `R120-REV-003`(P4, `SCHEMA.sql` 월간 리포트 주석이 예정+확정 기준으로 남음), `R120-REV-004`(P4, 건의 모달이 모든 `23514`를 일일 제한으로 표시). 결제·환불 RPC 무변경 확인.
- **🐳 로컬 DB**: 업그레이드(Base `SCHEMA.sql` → 마이그레이션 2회)·신규(DB 초기화 → 새 `SCHEMA.sql` → 마이그레이션 2회) 경로 각각 `TESTS.sql` 2회 PASS 66줄·최종 롤백 PASS, README 확인 쿼리 기대값 일치. 추가로 보조 가드 지난주 링크 정리와 2세션 병렬 INSERT 직렬화(4번째 거부, 최종 3건) 직접 확인함.
- **병합 후 `main` 재검증**: `tsc`·lint·Vitest 89파일/1,189개·`npm run build`(CSP 14개 HTML) 통과. 병합 뒤 `sql/README.md` R120 행 앞 빈 줄(표 분리)을 문서 마감 커밋에서 고침.
- **남음**: Step 4(사용자). 비차단 지적 4건은 `docs/to-do.md` `R120` 하위 항목으로 등록함.

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 1 완료 기록

- **Target SHA**: `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` (워크트리 커밋, 미병합·미push)임.
- **변경**: 주간 Galaxy Store 링크 초기화·오래된 링크 발송 가드, 확정 지출의 월 예산 100% 단일 알림, KST 일일 건의 3건 제한 및 타입·테스트를 반영함. 변경 파일은 명세 허용 범위의 migration·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts`임.
- **검증**: 업그레이드·신규 DB 각각 migration 2회 및 전체 `TESTS.sql` 통과, `tsc`·lint 통과함. 전체 Vitest는 1,185개 통과·대시보드 테스트 2개 시간 초과였으며, 해당 2개 단독 실행은 통과함. `git diff --check` 통과함.
- **다음**: Step 2 `Gemini 4 Hydrogen (Medium)`의 클라이언트 변경임. 이후 Step 3 통합 리뷰·DB 게이트·병합, Step 4 운영 적용·배포·모바일 확인이 남음.

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 2 완료 기록 (2026-11-30, Gemini 4 Hydrogen `Medium`)

- **Target SHA**: `2d0af835690191350fd5807ceb91899aba340e83` (`collab/r120-alerts-feedback-limit-and-sw`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (6개)**: `public/sw.js`, `src/components/pwa/sw.test.ts`, `src/components/game/request-submission-modal.tsx`·`.test.tsx`, `src/components/settings/notification-settings-card.tsx`·`.test.tsx`.
- **구현 내용**:
  - `public/sw.js`: `SHELL_CACHE` `"chronoledger-shell-v9"` 상향, `notificationclick`에서 동일 출처 `windowClients`를 `visibilityState === "visible"` 우선 정렬 후 `client.focus()`를 먼저 호출하고 성공 시 `navigate(targetUrl)`(URL 상이 시), 후보 없음·`focus()` reject/`null` 시 `clients.openWindow(targetUrl)` 폴백 보장함.
  - `request-submission-modal.tsx`: `feedback_requests` 조회에 `created_at`을 추가해 KST 당일 건수(`toKstDateKey`)를 계산하고, 비관리자(`!isAdmin`)에게 잔여 횟수(`N / 3건 · 매일 00:00 KST 초기화`) 배너 표시 및 0건 도달 시 제출 버튼 비활성화·`23514` 오류 처리를 추가함(`game`·`schedule`·`character` 탭 비영향).
  - `notification-settings-card.tsx`: `game_budget_alert` 설명을 `"구독 게임의 이번 달 확정 지출이 설정한 월 예산(100%)에 도달하면 알림을 받습니다."`로 갱신함.
- **검증 (실제 실행)**: 워크트리에서 `npx vitest run`(89파일 1,189건 전체 PASS), `npx tsc --noEmit`, `npm run lint`, `git diff --check`, `npm run build`(17/17 정적 페이지 + `inject-csp` 14 HTML, 더미 공개 Supabase 값) 모두 통과함. **미검증**: 실제 모바일 기기 푸시 탭 포그라운드 실행은 Step 4 사용자 확인 대상임.
- **남음**: Step 3 `Claude Opus (High — 도구에서 High 선택)` 🐳 통합 정적 리뷰·로컬 DB 게이트·`main` 병합 → Step 4 사용자 운영 적용·배포·모바일 확인.

#### ⏳ 대기 Run: `r116-public-game-pages` *(`R120`~`R122` 완료 후 Step 1 재개)*


- **대기 Run**: **`R116` 공개 게임별 일정 페이지·SEO (`r116-public-game-pages`)**
- **Base / Worktree**: `442fb6965b6c170eea66af2f817b1f2190353c33` / `.worktrees/r116-public-game-pages`. 승인 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(결정 P1~P13·인수 기준 116-1~116-8)·§7 기준임. 사용자 결정(2026-11-30 `U8`)에 따라 신규 요구사항 `R120`~`R122` 완료 후 Step 1을 재개함.
- **DB 변경**: 없음. 🐳 Docker 불필요. 새 환경 변수 `NEXT_PUBLIC_SITE_URL`(없으면 canonical·sitemap 항목만 생략, 빌드 경고). 개인 데이터 비노출(공개 `games`·`is_official` 일정·픽업 캐릭터 이름만, anon 키 전용).
- **주의 (명세 §6.1)**: 빌드 시점 서버 컴포넌트는 이 코드베이스의 새 관례임(P2). 빌드 시점 조회 실패는 빌드 실패(P9). Cloudflare Pages `_redirects` 규칙이 생성 HTML보다 앞서면 빈 SPA 셸이 나갈 수 있어 배포 뒤 확인(P11, 116-8).

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`⏳ WAITING`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | `Maker (R116 공개 페이지·메타데이터·sitemap)` | 명세 §6 전부(`src/lib/public-catalog.ts`·P4 범위 함수·`src/app/games/**`(목록·`[gameId]`, `generateStaticParams`·`dynamicParams = false`)·열람 시 최신화 클라이언트 컴포넌트·`generateMetadata`·`src/app/sitemap.ts`·`src/app/robots.ts`·`/auth` 링크·`public/_redirects` 점검·빌드 산출물 검사 스크립트·테스트)·인수 기준 116-1~116-7. 기존 `/auth`·`/dashboard/**`·`/admin`·데스크톱 빌드 영향 금지. `service role` 키 참조 금지. 허용 파일: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/auth/page.tsx`(링크 1건), `public/_redirects`(필요 시), `scripts/inject-csp.mjs`(필요 시), 빌드 산출물 검사 스크립트, 루트 `docs/handoff.md`, `docs/progress.md` | `⏳ R120~R122 완료 후 재개 (결정 U8)` |
| **2** | **`⏳ WAITING`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Reviewer` | Step 1 완료 후 착수. 공개 범위(개인 데이터 비노출)·CSP·정적 export 경계·빌드 실패 처리 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`next build`·`out/games/*.html` 검사)·`main` 병합·문서 마감 | `⏳ Step 1 완료 대기` |
| **3** | `⏳ WAITING` | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포·`curl`로 생성 HTML 확인·Search Console sitemap 제출(116-8) | Step 2 병합 후 안내함 |

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R121` | `⏳ 순차 대기 (R120 다음)` | 설정 `[개인/알림]` 2탭 분할(`?tab=notifications`), Tauri 전용 시작 해상도(`720p`/`900p` 기본), 주차별 리스트 예정일(`DD(요일)`)·`[확정]` 모달 호출·연결 지출 확정 일정 어둡게 표시, 캐릭터 가로 스크롤바 등 전역 캡슐 스크롤바 통일 | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §3 |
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

### 🗂️ 직전 완료 Run 기록: `r119-galaxy-attendance-and-tauri-tray` *(`R119` 갤럭시 스토어 출석체크 모바일 알림·Tauri 트레이·OS 알림)*

- **Run ID**: `r119-galaxy-attendance-and-tauri-tray` **(완료, `main` 병합 `f53605b`(Iteration 01)·`e7b63a8d16decd056956525c890468ea4dead26b`(Iteration 02), Step 7 사용자 확인 2026-11-30)** · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(등록)* · 마감: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r119-galaxy-attendance-and-tauri-tray` (브랜치 `collab/r119-galaxy-attendance-and-tauri-tray`, 매니페스트 `artifacts/r119-galaxy-attendance-and-tauri-tray/run.json`, 미삭제·원격 미push)
- **Base / Target**: Iteration 01 `e449e8fc613958905ee8e41069fdddd60e67e55f` ↔ `ea7c38453749394c90ac62db942be9ac77f201f9`(산출물 `3a8f2a5`), Iteration 02 `1f46ff6b850fe707287f54d1c0f4dd62f13924be` ↔ `3360631c7a8ba99d8cf9e66e942b95ed710379f4`(산출물 `00e7e48`)
- **명세**: [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) §0~§6, A10-R1(저장 주간 링크는 자동 이동 대신 `[출석체크 열기]` 버튼). Step 상세 기록·요구사항 접수·명세 확정 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB·배포**: `MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql` 운영 적용·확인 쿼리 일치, `send-notifications` Edge Function 재배포, 웹 배포, 데스크톱 `desktop-v0.4.0` 릴리스 완료(사용자, 2026-11-30).

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4a0a41abe560692f5a862541e992ac81f0ec28cd)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon (`High` — 도구에서 High 선택) / Claude Opus (`High` — 도구에서 High 선택), Fallback 2: Gemini 4 Hydrogen (`Medium`))* | `Maker (R119-A SQL·Edge Function)` 🐳 | 명세 §3.2·§3.3(119A-1~6). 격리된 업그레이드·신규 DB 각각 migration 2회 및 전체 `TESTS.sql` 통과. 허용 범위 파일만 커밋함 | Target `4a0a41abe560692f5a862541e992ac81f0ec28cd` |
| **2** | **`✅ DONE (SHA: ea7c38453749394c90ac62db942be9ac77f201f9)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High` — 도구에서 High 선택), Fallback 2: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R119-A UI·브리지 + R119-B Tauri 트레이·알림)` | 명세 §3.1·§3.3(119A-7~10) & §4.1·§4.2(119B-1~6). 허용: `src/lib/push-notifications.ts`·`.test.ts`, `src/lib/tauri-notifications.ts`·`.test.ts`, 신규 `src/app/dashboard/open-galaxy-store/page.tsx`·테스트, `src/components/layout/notification-bell.tsx`·`.test.tsx`, `src/components/settings/notification-settings-card.tsx`·`.test.tsx`, `src/app/dashboard/layout.tsx`·테스트, `src-tauri/Cargo.toml`·`src-tauri/Cargo.lock`·`src-tauri/src/lib.rs`, 루트 `docs/handoff.md`·`docs/progress.md` | ✅ 아래 Step 2 완료 기록 (`ea7c38453749394c90ac62db942be9ac77f201f9`) |
| **3** | **`✅ DONE (SHA: 3a8f2a5707e2f20ce66d8df2bb1792eedfaad001, main 병합 f53605b)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: Gemini 4 Carbon (`High` — 도구에서 High 선택) / GPT Codex — Maker와 겹치지 않는 독립 리뷰어)* | `Reviewer & Local DB·Rust Gate` 🐳 | Base `e449e8f` ↔ Target `ea7c38453749394c90ac62db942be9ac77f201f9` 정적 리뷰(URL allowlist·모바일 전용 경계·RLS·Tauri 수명주기), `review.json`·`test.json`, 🐳 격리 2경로 migration 2회·`TESTS.sql`, `cargo check`·`cargo metadata --locked`·`tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감. 허용: `artifacts/r119-galaxy-attendance-and-tauri-tray/**`, 루트 운영 문서 | `▶ 착수 가능 (Target SHA: ea7c38453749394c90ac62db942be9ac77f201f9)` |
| **4** | **`✅ DONE (운영 적용·배포 확인, 실기기 일부 후속)`** | **사용자** | `운영 적용·배포·실기기 확인` | 명세 §6.2 체크리스트(운영 DB 마이그레이션·`send-notifications` Edge Function 재배포·웹/모바일 실기기 확인·`desktop-vX.Y.Z` 태그 릴리스·Windows 트레이/토스트 확인 `119B-7`) | `✅ 운영 적용 완료` — 완료(사용자 알림, 2026-11-30): 운영 DB 마이그레이션·README 확인 쿼리 3개 기대값 일치, `send-notifications` 재배포, `main` push, 버전 `0.4.0`(`7732661`)·태그 `desktop-v0.4.0` 릴리스. 모바일 실기기(2026-11-30): SQL 테스트 알림 푸시 수신·링크 미저장 시 갤럭시 스토어 앱 실행 정상. 주간 링크 자동 이동 문제는 A10-R1 버튼 방식으로 수정해 `main` 병합 `e7b63a8`함. Windows 트레이·토스트 및 A10-R1 버튼 실기기 재확인은 Step 7에 남음 |
| **5** | **`✅ DONE (SHA: 3360631c7a8ba99d8cf9e66e942b95ed710379f4)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 지시로 이 세션에서 직접 수정)* | `Maker (Iteration 02 — 주간 링크 브리지 A10-R1)` | 명세 A10-R1·119A-8 개정: 저장 링크가 있으면 자동 이동 없이 `[출석체크 열기]` 버튼만 렌더(사용자 터치로 공유 링크의 `intent://` 앱 전환 허용), 링크 없음 경로 불변. 변경: `docs/r119-galaxy-attendance-and-tauri-tray-spec.md`, `src/app/dashboard/open-galaxy-store/page.tsx`·`.test.tsx`. 검증: 브리지 테스트 4개(자동 이동 복원 변이 시 1건 FAIL 확인), `tsc`·`lint`·Vitest 89파일 1,187개·`next build` 17/17·CSP 14개 통과. 워크트리 Base `1f46ff6`, 미병합·미push | Target `3360631c7a8ba99d8cf9e66e942b95ed710379f4` |
| **6** | **`✅ DONE (artifact SHA: 00e7e4830594038c24b822056d8cc5542607049b, main 병합 e7b63a8d16decd056956525c890468ea4dead26b)`** | **GPT Codex** *(Fallback: Gemini 4 Carbon (`High` — 도구에서 High 선택) / Claude Sonnet (`Medium`) — Maker인 Opus 제외)* | `Reviewer (Iteration 02)` | Base `1f46ff6b850fe707287f54d1c0f4dd62f13924be` ↔ Target `3360631c7a8ba99d8cf9e66e942b95ed710379f4` 정적 리뷰(A10-R1 준수, 비허용 URL 미노출, 링크 없음 경로 불변), `iteration-02/review.json`·`test.json`, `tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감. SQL 변경 없음(🐳 불필요). 허용: `artifacts/r119-galaxy-attendance-and-tauri-tray/**`, 루트 운영 문서 | `✅ Target 리뷰 clean · main 병합·병합 후 검증 완료` — Base SHA 정정(2026-11-30, Claude Opus): 등록 시 `1f46ff6b`를 `1f46ff6c`로 잘못 적은 기록 오류였음. `git rev-parse 3360631^` = `1f46ff6b850fe707287f54d1c0f4dd62f13924be` |
| **7** | **`✅ DONE (2026-11-30, 사용자 확인)`** | **사용자** | `push·모바일 브리지·Windows 트레이 실기기 재확인` | `main` push 후 설치된 PWA에서 출석체크 알림·`[출석체크 열기]` 탭으로 갤럭시 스토어 앱 출석체크 열림, Windows 앱 트레이 숨김·복원·종료·토스트(`119B-7`) 확인 | 사용자가 모바일 실기기·Windows 트레이 확인을 모두 성공으로 마쳤다고 알림(세부 결과 기록은 사용자 말뿐) |

#### 📝 `r119-galaxy-attendance-and-tauri-tray` 핵심 요약 (2026-11-30)

- **구현**: 기본 꺼짐 `GALAXY_STORE_ATTENDANCE` 일일 알림(09:00 KST, 모바일 구독에만 발송·모바일 알림함에만 표시), 삼성 공식 도메인 주간 링크 설정·검증, `/dashboard/open-galaxy-store` 브리지(링크 없음 → `samsungapps://MainPage` 자동, 링크 있음 → `[출석체크 열기]` 버튼), Tauri 트레이 상주·창 닫기 숨김·60초 폴링 이벤트·데스크톱 OS 알림 켜기/끄기·테스트 알림.
- **리뷰·검증**: Iteration 01 P1~P3 없음·P4 3건(`R119-REV-001~003`, 후속 후보), 🐳 업그레이드·신규 2경로 `TESTS.sql` 65개 PASS, `cargo check`·`--locked` 통과. Iteration 02(실기기에서 자동 이동이 Chrome 앱 전환을 막는 문제 수정) 리뷰 clean. Vitest 1,187개·`next build` 17/17 통과.
- **후속**: `R119-REV-001~003`(P4, 선택) — `docs/to-do.md` `R119`.
