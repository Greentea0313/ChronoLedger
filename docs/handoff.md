# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 턴에 해당 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 📐 신규 요구사항 설계·Run 등록 경과 (`SPEC_NEEDED`)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-30, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High`) / Gemini 4 Neon (`High`), 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 요구사항 접수 기록(갤럭시 스토어 출석체크 KST 09:00 알림·Tauri 앱 내 푸시/OS 알림 검토)의 미결 제품·아키텍처 결정과 수용 기준을 명세함 | [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) 확정 |
| **2** | **`✅ DONE (Run 등록, Base e449e8fc613958905ee8e41069fdddd60e67e55f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) §3~§6 근거로 Run `r119-galaxy-attendance-and-tauri-tray` 등록·worktree 생성·Step별 모델 배정 수행(완료된 `R118`은 직전 완료 Run으로 내리고 기존 `r117`은 `handoff-archive.md`로 이관, `R116`은 `R119` 완료 후 재개 유지) | Run block 참조 |

#### 📝 요구사항 접수 기록 (2026-11-30)

- **요청 요지**: ① 갤럭시 스토어 출석체크 알림 기능(KST 09:00), 기존 알림들과 같이 설정에서 ON/OFF 가능 ② Tauri 데스크톱 앱 내에서 푸시/OS 알림을 보낼 수는 없는지 기능 검토.
- **설계 이관 사유**: 신규 알림 유형(`notification_settings`·`notifications`·`enqueue_daily_notifications()` SQL 변경 및 설정 UI·알림함 연동)과 Tauri 데스크톱 OS 알림 아키텍처(`tauri_plugin_notification` 활용 범위, 앱 실행 중 vs 종료 시 수신 한계, Web Push와의 중복 방지)가 기존 승인 문서만으로 결정되지 않으며 DB·설정·Tauri·알림 여러 모듈에 걸침.
- **초기 설계 질문**: ① 갤럭시 스토어 출석체크 알림의 발송 주기·기본값(ON/OFF), 알림 문구 및 클릭 동작(단순 리마인드 vs 외부 스토어/페이지 이동), 웹 푸시·알림함 포함 여부 ② Tauri 앱 내 알림 범위(앱 실행/최소화 중 OS 토스트 알림 vs 트레이 상주·백그라운드 수신 필요 여부, 중복 발송 방지 기준) ③ 대기 중인 `R116`과의 우선순위.
- **관련 문서·코드**: `docs/push-notification-research.md`, `sql/SCHEMA.sql`(`notification_settings`, `notifications`, `enqueue_daily_notifications()`), `src/components/settings/notification-settings-card.tsx`, `src/lib/push-notifications.ts`, `src-tauri/src/lib.rs`(`tauri_plugin_notification::init()`), `src/components/layout/notification-bell.tsx`.

#### 📝 `R119` Chief Architect 명세 확정 기록 (2026-11-30, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) (`src/**`·`src-tauri/**`·`sql/**`·`supabase/**` 미수정).
- **확정 결정(U1~U6)**: ① 출석체크 알림은 기본 `OFF`(`DEFAULT false`), 켠 사용자에게만 KST 09:00 일일 1건 발송 ② 설정 화면에서 각 사용자가 삼성 공식 도메인(`https://*.samsung.com`, `https://*.samsungapps.com`) 주간 출석체크 링크를 직접 저장(PC·모바일 편집 허용)하고, 내부 브리지 `/dashboard/open-galaxy-store`가 링크 유무에 따라 주간 출석체크 페이지 또는 `samsungapps://MainPage` 앱을 실행함 ③ 웹 푸시·알림함(벨)·OS 토스트 모두 모바일에서만 동작·표시되도록 DB RPC·Edge Function·클라이언트에서 필터링함 ④ Tauri 데스크톱은 시스템 트레이 상주(`CloseRequested` 시 `window.hide()` 토글 + Rust 60초 백그라운드 폴링 이벤트)와 설정 내 데스크톱 OS 알림 ON/OFF·`[테스트 알림 보내기]` 버튼을 도입함(`autostart` 제외) ⑤ `R116`보다 `R119`를 먼저 착수함.
- **권장 Run 구성**: 단일 워크트리 `r119-galaxy-attendance-and-tauri-tray` — Step 1 SQL·Edge Function Maker(`GPT Codex`, 🐳) → Step 2 UI·브리지·Tauri 트레이 Maker(`Gemini 4 Neon High`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳 + `cargo check`) → Step 4 사용자 운영 DB·Edge Function 재배포·실기기 확인.

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **활성 Run**: **`R119` 갤럭시 스토어 출석체크 모바일 알림(KST 09:00)·주간 링크 브리지·Tauri 트레이·OS 알림 (`r119-galaxy-attendance-and-tauri-tray` — Base `e449e8fc613958905ee8e41069fdddd60e67e55f`, 브랜치 `collab/r119-galaxy-attendance-and-tauri-tray`, 워크트리 `.worktrees/r119-galaxy-attendance-and-tauri-tray`)** *(승인 명세 [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) §0~§6. Run manifest `artifacts/r119-galaxy-attendance-and-tauri-tray/run.json`)*
- **목표**: ① `GALAXY_STORE_ATTENDANCE` KST 09:00 모바일 전용 알림·삼성 공식 도메인 주간 링크 설정·`/dashboard/open-galaxy-store` 브리지(`samsungapps://MainPage` 기본 폴백 포함), ② Tauri 시스템 트레이 상주(`CloseRequested` 숨김 + 60초 폴링)·데스크톱 OS 알림 ON/OFF·테스트 알림 구현함.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`). 🐳 Docker Desktop 필요. 결제·환불 RPC, 기존 11종 알림·팝업(`R118`), `public/sw.js`는 수정 금지함.
- **Target SHA (Step 2)**: `ea7c38453749394c90ac62db942be9ac77f201f9` *(Step 1: `4a0a41abe560692f5a862541e992ac81f0ec28cd`)*
- **수용 기준**: ① 명세 §3.2·§3.3(119A-1~6): 멱등 마이그레이션·기준 스키마/타입 동기화·모바일 전용 푸시 클레임/발송 필터 ② 명세 §3.1·§3.3(119A-7~10): 모바일 전용 벨 표시·브리지(`samsungapps://MainPage` 폴백)·설정 토글/URL 검증·컬럼 폴백 ③ 명세 §4.1·§4.2(119B-1~6): `tray-icon`·트레이 숨김/60초 폴링·데스크톱 알림 설정/테스트 알림·`cargo check`·`tsc`·`lint`·Vitest·`build` 통과 ④ 독립 정적 리뷰(`review.json` clean)·🐳 격리 2경로 DB/Rust 게이트 통과 후 `main` 병합.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4a0a41abe560692f5a862541e992ac81f0ec28cd)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon (`High` — 도구에서 High 선택) / Claude Opus (`High` — 도구에서 High 선택), Fallback 2: Gemini 4 Hydrogen (`Medium`))* | `Maker (R119-A SQL·Edge Function)` 🐳 | 명세 §3.2·§3.3(119A-1~6). 격리된 업그레이드·신규 DB 각각 migration 2회 및 전체 `TESTS.sql` 통과. 허용 범위 파일만 커밋함 | Target `4a0a41abe560692f5a862541e992ac81f0ec28cd` |
| **2** | **`✅ DONE (SHA: ea7c38453749394c90ac62db942be9ac77f201f9)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High` — 도구에서 High 선택), Fallback 2: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R119-A UI·브리지 + R119-B Tauri 트레이·알림)` | 명세 §3.1·§3.3(119A-7~10) & §4.1·§4.2(119B-1~6). 허용: `src/lib/push-notifications.ts`·`.test.ts`, `src/lib/tauri-notifications.ts`·`.test.ts`, 신규 `src/app/dashboard/open-galaxy-store/page.tsx`·테스트, `src/components/layout/notification-bell.tsx`·`.test.tsx`, `src/components/settings/notification-settings-card.tsx`·`.test.tsx`, `src/app/dashboard/layout.tsx`·테스트, `src-tauri/Cargo.toml`·`src-tauri/Cargo.lock`·`src-tauri/src/lib.rs`, 루트 `docs/handoff.md`·`docs/progress.md` | ✅ 아래 Step 2 완료 기록 (`ea7c38453749394c90ac62db942be9ac77f201f9`) |
| **3** | **`✅ DONE (SHA: 3a8f2a5707e2f20ce66d8df2bb1792eedfaad001, main 병합 f53605b)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: Gemini 4 Carbon (`High` — 도구에서 High 선택) / GPT Codex — Maker와 겹치지 않는 독립 리뷰어)* | `Reviewer & Local DB·Rust Gate` 🐳 | Base `e449e8f` ↔ Target `ea7c38453749394c90ac62db942be9ac77f201f9` 정적 리뷰(URL allowlist·모바일 전용 경계·RLS·Tauri 수명주기), `review.json`·`test.json`, 🐳 격리 2경로 migration 2회·`TESTS.sql`, `cargo check`·`cargo metadata --locked`·`tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감. 허용: `artifacts/r119-galaxy-attendance-and-tauri-tray/**`, 루트 운영 문서 | `▶ 착수 가능 (Target SHA: ea7c38453749394c90ac62db942be9ac77f201f9)` |
| **4** | **`✅ DONE (운영 적용·배포 확인, 실기기 일부 후속)`** | **사용자** | `운영 적용·배포·실기기 확인` | 명세 §6.2 체크리스트(운영 DB 마이그레이션·`send-notifications` Edge Function 재배포·웹/모바일 실기기 확인·`desktop-vX.Y.Z` 태그 릴리스·Windows 트레이/토스트 확인 `119B-7`) | `✅ 운영 적용 완료` — 완료(사용자 알림, 2026-11-30): 운영 DB 마이그레이션·README 확인 쿼리 3개 기대값 일치, `send-notifications` 재배포, `main` push, 버전 `0.4.0`(`7732661`)·태그 `desktop-v0.4.0` 릴리스. 모바일 실기기(2026-11-30): SQL 테스트 알림 푸시 수신·링크 미저장 시 갤럭시 스토어 앱 실행 정상. 주간 링크 자동 이동 문제는 A10-R1 버튼 방식으로 수정해 `main` 병합 `e7b63a8`함. Windows 트레이·토스트 및 A10-R1 버튼 실기기 재확인은 Step 7에 남음 |
| **5** | **`✅ DONE (SHA: 3360631c7a8ba99d8cf9e66e942b95ed710379f4)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 지시로 이 세션에서 직접 수정)* | `Maker (Iteration 02 — 주간 링크 브리지 A10-R1)` | 명세 A10-R1·119A-8 개정: 저장 링크가 있으면 자동 이동 없이 `[출석체크 열기]` 버튼만 렌더(사용자 터치로 공유 링크의 `intent://` 앱 전환 허용), 링크 없음 경로 불변. 변경: `docs/r119-galaxy-attendance-and-tauri-tray-spec.md`, `src/app/dashboard/open-galaxy-store/page.tsx`·`.test.tsx`. 검증: 브리지 테스트 4개(자동 이동 복원 변이 시 1건 FAIL 확인), `tsc`·`lint`·Vitest 89파일 1,187개·`next build` 17/17·CSP 14개 통과. 워크트리 Base `1f46ff6`, 미병합·미push | Target `3360631c7a8ba99d8cf9e66e942b95ed710379f4` |
| **6** | **`✅ DONE (artifact SHA: 00e7e4830594038c24b822056d8cc5542607049b, main 병합 e7b63a8d16decd056956525c890468ea4dead26b)`** | **GPT Codex** *(Fallback: Gemini 4 Carbon (`High` — 도구에서 High 선택) / Claude Sonnet (`Medium`) — Maker인 Opus 제외)* | `Reviewer (Iteration 02)` | Base `1f46ff6b850fe707287f54d1c0f4dd62f13924be` ↔ Target `3360631c7a8ba99d8cf9e66e942b95ed710379f4` 정적 리뷰(A10-R1 준수, 비허용 URL 미노출, 링크 없음 경로 불변), `iteration-02/review.json`·`test.json`, `tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감. SQL 변경 없음(🐳 불필요). 허용: `artifacts/r119-galaxy-attendance-and-tauri-tray/**`, 루트 운영 문서 | `✅ Target 리뷰 clean · main 병합·병합 후 검증 완료` — Base SHA 정정(2026-11-30, Claude Opus): 등록 시 `1f46ff6b`를 `1f46ff6c`로 잘못 적은 기록 오류였음. `git rev-parse 3360631^` = `1f46ff6b850fe707287f54d1c0f4dd62f13924be` |
| **7** | **`▶ READY`** | **사용자** | `push·모바일 브리지·Windows 트레이 실기기 재확인` | `main` push(웹 배포만, DB·Edge Function·데스크톱 릴리스 불필요) → 설치된 PWA에서 출석체크 알림 확인 및 `[출석체크 열기]` 탭으로 갤럭시 스토어 앱 출석체크가 열리는지 검증, Windows 앱 트레이 숨김·복원·토스트 확인(`119B-7`) | `▶ 사용자 차례` |

#### ⏸️ 대기 Run: `R116` 공개 게임별 일정 페이지·SEO (`r116-public-game-pages`)

- **Base / Worktree**: `442fb6965b6c170eea66af2f817b1f2190353c33` / `.worktrees/r116-public-game-pages`. 승인 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(결정 P1~P13·인수 기준 116-1~116-8)·§7 기준임. 사용자 결정(2026-11-30 U4)에 따라 `R119` 완료 후 Step 1을 재개함.
- **DB 변경**: 없음. 🐳 Docker 불필요. 새 환경 변수 `NEXT_PUBLIC_SITE_URL`(없으면 canonical·sitemap 항목만 생략, 빌드 경고). 개인 데이터 비노출(공개 `games`·`is_official` 일정·픽업 캐릭터 이름만, anon 키 전용).
- **주의 (명세 §6.1)**: 빌드 시점 서버 컴포넌트는 이 코드베이스의 새 관례임(P2). 빌드 시점 조회 실패는 빌드 실패(P9). Cloudflare Pages `_redirects` 규칙이 생성 HTML보다 앞서면 빈 SPA 셸이 나갈 수 있어 배포 뒤 확인(P11, 116-8).
- **모델 배정 근거**: `Gemini Models` 한도 소진 중이라 명세 §7 권고대로 배정함.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`⏳ WAITING (R119 완료 후 재개)`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | `Maker (R116 공개 페이지·메타데이터·sitemap)` | 명세 §6 전부(`src/lib/public-catalog.ts`·P4 범위 함수·`src/app/games/**`(목록·`[gameId]`, `generateStaticParams`·`dynamicParams = false`)·열람 시 최신화 클라이언트 컴포넌트·`generateMetadata`·`src/app/sitemap.ts`·`src/app/robots.ts`·`/auth` 링크·`public/_redirects` 점검·빌드 산출물 검사 스크립트·테스트)·인수 기준 116-1~116-7. 기존 `/auth`·`/dashboard/**`·`/admin`·데스크톱 빌드 영향 금지. `service role` 키 참조 금지. 허용 파일: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/auth/page.tsx`(링크 1건), `public/_redirects`(필요 시), `scripts/inject-csp.mjs`(필요 시), 빌드 산출물 검사 스크립트, 루트 `docs/handoff.md`, `docs/progress.md` | `⏳ R119 완료 후 재개` |
| **2** | **`⏳ WAITING`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Reviewer` | Step 1 완료 후 착수. 공개 범위(개인 데이터 비노출)·CSP·정적 export 경계·빌드 실패 처리 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`next build`·`out/games/*.html` 검사)·`main` 병합·문서 마감 | `⏳ Step 1 완료 대기` |
| **3** | `⏳ WAITING` | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포·`curl`로 생성 HTML 확인·Search Console sitemap 제출(116-8) | Step 2 병합 후 안내함 |


#### 📝 `R119` Step 6 Iteration 02 완료 기록 (2026-11-30, GPT Codex Reviewer)

- **Base ↔ Target**: `1f46ff6b850fe707287f54d1c0f4dd62f13924be` ↔ `3360631c7a8ba99d8cf9e66e942b95ed710379f4`. 리뷰 산출물 커밋 `00e7e4830594038c24b822056d8cc5542607049b`, `main` 병합 `e7b63a8d16decd056956525c890468ea4dead26b`임.
- **변경 범위**: 명세 A10-R1에 따라 유효한 저장 링크는 자동 리다이렉트하지 않고 사용자가 탭하는 `[출석체크 열기]` 링크로 제공함. 비로그인·조회 실패·URL 누락/비허용 경로의 기존 `samsungapps://MainPage` 폴백은 유지함. 정적 리뷰 `clean`, P1~P4 finding 없음.
- **검증**: Target 및 병합 후 TypeScript·ESLint·Vitest 89파일 1,187개·`next build` 17/17·CSP 14 HTML 통과함. 비권한 빌드에서 `.next` 생성 `EPERM`이 났으나 권한 허용 재실행은 통과함. JSON은 저장소 Ajv 6.15.0으로 스키마 검증 통과함; 공식 Python validator는 `jsonschema` 미설치 및 네트워크 제한으로 실행하지 못함. SQL/Rust 및 리뷰어 실기기 확인은 이 Iteration 범위에 없음.
- **남은 일**: 사용자 Step 7에서 `main` push 후 Android PWA 알림의 버튼 동작 및 Windows 트레이·토스트를 실기기 확인함.

#### 📝 `R119` Step 3 완료 기록 (2026-11-30, Claude Opus `High` Reviewer)

- **범위**: Base `e449e8fc613958905ee8e41069fdddd60e67e55f` ↔ Target `ea7c38453749394c90ac62db942be9ac77f201f9`(Step 1·2 포함). 산출물 커밋 `3a8f2a5707e2f20ce66d8df2bb1792eedfaad001`(`review.json`·`test.json`·`run.json` `target_sha` 기입), `main` 병합 `f53605b`(`--no-ff`, 병합 후 `src`·`sql`·`src-tauri`·`supabase`가 Target과 동일함 확인). 원격: push 안 함.
- **정적 리뷰**: P1~P3 없음, 비차단 P4 3건. URL 허용 목록(DB `CHECK`·클라이언트 `new URL`+정규식 이중 검증, `samsung.com.evil.kr`·`evil@`·포트·`\` 우회 불가), 모바일 전용 경계(`claim_pending_push_notifications` 종류별 구독 필터·Edge Function `isMobilePushSubscription`), RLS·결제 RPC·`sw.js` 무변경, Tauri 수명주기(`CloseRequested` 숨김·트레이 메뉴·60초 이벤트·`unlisten` 정리) 확인함.
  - `R119-REV-001`(P4): 트레이 생성 실패 시에도 창 닫기 숨김이 켜져 있어 복원 수단 없이 숨겨질 수 있음 → 트레이 생성 성공 시에만 숨김 허용 권장.
  - `R119-REV-002`(P4): PC·Tauri 알림함이 최근 30건을 받은 뒤 출석체크 행을 걸러내 표시 건수가 줄어듦 → 비모바일 조회에 `.neq('kind', 'GALAXY_STORE_ATTENDANCE')` 권장.
  - `R119-REV-003`(P4): 데스크톱 권한 배지가 테스트 버튼을 누르기 전엔 `차단됨`을 표시하지 않음(표시상 문제).
- **검증 (실제 실행)**: 🐳 `db reset` 후 업그레이드(Base `SCHEMA.sql` → 마이그레이션 2회)·신규(Target `SCHEMA.sql` → 마이그레이션 2회) 각각 `TESTS.sql` 65개 블록 PASS·최종 `ROLLBACK` PASS, 두 경로 `enqueue_daily_notifications`·`claim_pending_push_notifications` 본문 해시 일치, README 확인 쿼리 기대값 일치. 마이그레이션·`SCHEMA.sql` 함수 본문 텍스트 동일. `cargo check`·`cargo metadata --locked` 경고 0건, `tsc`·`lint`·Vitest 89파일 1,187개·`next build` 17/17 + CSP 주입 통과(Target·병합 후 `main` 둘 다). 로그 WARNING 5건은 기존 R107-A/C 실패 격리 블록의 의도된 출력임.
- **미실행**: 390/900/1280 실화면·라이트/다크, Windows 트레이·토스트 실기기(`119B-7`) — Step 4 사용자 범위.
- **남음 (Step 4 사용자)**: `main` push(웹 배포) → 운영 SQL Editor에서 `MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql` 적용·README 확인 쿼리 → `send-notifications` Edge Function 재배포(필수) → 모바일 설정·브리지·다음 날 09:00 푸시 확인 → 데스크톱 버전 상향·태그 릴리스 후 트레이·토스트 확인. P4 3건은 후속 후보(`docs/to-do.md`).

#### 📝 `R119` Step 2 완료 기록 (2026-11-30, Gemini 4 Neon `High`)

- **Target SHA**: `ea7c38453749394c90ac62db942be9ac77f201f9` (워크트리 `.worktrees/r119-galaxy-attendance-and-tauri-tray`, 브랜치 `collab/r119-galaxy-attendance-and-tauri-tray`, `run.json` 미수정). 원격 브랜치: push 안 함.
- **변경 파일 (14개)**: `src/lib/push-notifications.ts`, `src/lib/push-notifications.test.ts`, `src/lib/tauri-notifications.ts`, `src/lib/tauri-notifications.test.ts`, 신규 `src/app/dashboard/open-galaxy-store/page.tsx`, 신규 `src/app/dashboard/open-galaxy-store/page.test.tsx`, `src/components/layout/notification-bell.tsx`, `src/components/layout/notification-bell.test.tsx`, `src/components/settings/notification-settings-card.tsx`, 신규 `src/components/settings/notification-settings-card.test.tsx`, `src/app/dashboard/settings/page.test.tsx`, `src/app/dashboard/layout.tsx`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs` (`src-tauri/Cargo.lock`은 기존 lockfile과 호환되어 변경 없음, `cargo metadata --locked` 통과).
- **구현 내용**:
  - `R119-A` (`119A-7`~`119A-10`): `isMobileClientRuntime()`(A8)·삼성 공식 도메인 URL 검증 `normalizeAndValidateGalaxyStoreUrl`/`isValidGalaxyStoreAttendanceUrl`(A3) 추가, `NotificationBell` 데스크톱/Tauri 환경에서 `GALAXY_STORE_ATTENDANCE` 배지·목록 비노출 및 모바일 클릭 시 `/dashboard/open-galaxy-store` 이동, 신규 브리지 `/dashboard/open-galaxy-store` 구현(유효 URL 시 `location.replace`, 미설정/비허용 URL/비로그인 시 `samsungapps://MainPage` 실행 시도 + 수동 앱/웹/설정 폴백), `NotificationSettingsCard`에 `갤럭시 스토어 출석체크` 기본 OFF 토글·주간 출석체크 링크 검증/저장/비우기(`NULL`) 및 4단계 컬럼 폴백(`R119`→`R114`→`EXTENDED`→`BASE`) 추가함.
  - `R119-B` (`119B-1`~`119B-6`): `src-tauri/Cargo.toml` `tauri` `features = ["tray-icon"]` 활성화, `src-tauri/src/lib.rs`에 `CloseToTrayState(AtomicBool)`·`set_close_to_tray`/`get_close_to_tray` 커맨드·`WindowEvent::CloseRequested` 숨김 가로채기·트레이 아이콘(`ChronoLedger 열기`/`종료` 메뉴·좌클릭 복원·실패 시 `log::warn!` 비패닉)·백그라운드 60초 `"chronoledger://poll-notifications"` 이벤트 발행 추가. `tauri-notifications.ts`에 `localStorage` 영속화(`os-notifications-enabled`·`close-to-tray`)·OFF 중 `seenIds` 기록·`GALAXY_STORE_ATTENDANCE` 토스트 제외·`sendTestTauriNotification()`·`syncTauriCloseToTray()` 구현, `NotificationBell`에 Tauri 60초 이벤트 구독(25초 디바운스·`unlisten` 정리), `DashboardLayout` 초기 진입 시 `syncTauriCloseToTray()` 호출, `NotificationSettingsCard` `tauri_desktop` 전용 설정 블록(권한 배지·OS 알림/트레이 숨김 스위치·테스트 알림 버튼) 추가함.
- **결정·주의**:
  - 기존 `NotificationSettingsCard`의 R39·R107-B·R114 `select` 문자열·폴백 횟수 테스트가 `src/app/dashboard/settings/page.test.tsx`에 위치해 있어 `R119` 컬럼 추가에 맞춘 최소 정합 갱신(3개 단언 및 `push-notifications` `importOriginal`)을 함께 반영함.
  - 결제·환불 RPC, 기존 11종 알림·팝업(`R118`), `public/sw.js`, `sql/**`, `supabase/**` 미수정.
- **검증 (실제 실행, 워크트리 기준)**:
  - `cargo check --manifest-path src-tauri/Cargo.toml` 및 `cargo metadata --manifest-path src-tauri/Cargo.toml --locked`: 경고·오류 0건 통과.
  - `git diff --check` 및 `git diff --cached --check`: 통과.
  - `npx.cmd tsc --noEmit`·`npm.cmd run lint`: 오류·경고 0건 통과.
  - `npx.cmd vitest run --dir src`: **89개 파일 / 1,187개 테스트 전부 통과**.
  - `npm.cmd run build`(더미 Supabase 환경변수): **17/17 정적 페이지(`/dashboard/open-galaxy-store` 포함) + `inject-csp` 14 HTML 통과**.
  - 미실행 항목: 🐳 로컬 DB 2경로 게이트 및 Windows 실기기 트레이/토스트 확인(`119B-7`)은 각각 Step 3 리뷰어·Step 4 사용자 범위임.
- **다음 단계**: Row 3 Step 3(**Claude Opus `High` — 도구에서 High 선택**, Fallback: `Gemini 4 Carbon (High — 도구에서 High 선택)` / `GPT Codex`, 🐳 Docker Desktop 필요) Base `e449e8f` ↔ Target `ea7c38453749394c90ac62db942be9ac77f201f9` 독립 정적 리뷰·격리 2경로 DB/Rust 게이트·`main` 병합·문서 마감 `▶ READY`임.

#### 📝 `R119` Step 1 완료 기록 (2026-11-30, GPT Codex Maker)

- **Target SHA**: `4a0a41abe560692f5a862541e992ac81f0ec28cd` (Base `e449e8fc613958905ee8e41069fdddd60e67e55f`).
- **변경 파일**: Galaxy Store 출석체크 알림 유형·기본 OFF 설정·삼성 공식 호스트 URL 제약·KST 일일 큐잉 및 모바일 구독만 푸시 클레임/발송하도록 마이그레이션·기준 스키마·Edge Function·생성 타입·README·SQL/Edge 회귀 테스트 추가함.
- **결정·주의**: 기본 설정 OFF이며 알림 큐는 설정 행이 있고 켠 사용자만 대상으로 함. Galaxy 알림은 Android/iOS PWA 플랫폼 또는 모바일 UA 라벨 구독에 한정함. 운영 DB 적용·Edge Function 재배포는 사용자 Step 4에서 수행해야 함.
- **검증**: 업그레이드 경로는 Base `SCHEMA.sql`, 신규 경로는 Target `SCHEMA.sql` 적용 후 각각 R119 migration 2회 및 전체 `sql/tests/TESTS.sql` 통과함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(87 files, 1,170 tests), `git diff --check` 통과함. 격리 프로젝트 stop 명령은 정리 중 장시간 무응답으로 중단함.
- **남은 작업**: Step 2 UI·브리지·Tauri 구현, Step 3 독립 리뷰·검증·병합, Step 4 운영 적용 및 실기기 확인임.

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R96` | 완료 · 운영 배포 1~5단계 완료 | 운영 DB 마이그레이션·Edge Function·시크릿·`R96-REV-07` 웹훅 설정(`set_push_webhook_config`)·`NEXT_PUBLIC_VAPID_PUBLIC_KEY` 적용 완료, Windows Chrome·안드로이드 실기기 수신 확인(`SENT`, 2026-11-25). 안드로이드 상태 표시줄 흰 사각형은 투명 배지 `badge-96.png`로 `main` 직접 수정함(배포 후 재확인 필요) | `docs/to-do.md` R96·R96-REV-07, [`docs/push-notification-research.md`](push-notification-research.md) §11.5 |
| `R107` | `R107-A·B` 운영 적용 완료 · **`R107-C` `main` 병합 (`9268bf0`)·운영 DB 적용 완료** | 정기·반복 지출 자동화: `R107-A`·`R107-B` 운영 적용 완료 → `R107-C` 자동 확정·원자 환불 롤백 `main` 병합 완료, 운영 `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(2026-11-26), 앱 배포·구독 모달 동작 1회 확인은 사용자 수행. 후속: `R107C-REV-001·002`(P4), `R107-A-CLEANUP`(1주 관찰 후) | [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md) §6, `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/r109-icon-storage-migration-spec.md`](r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R110` | **완료 · 최신 릴리스 `desktop-v0.3.1`(2026-11-27)** | Tauri 데스크톱 앱 자동 업데이트(GitHub Releases·서명). Run `r110-desktop-auto-update` 마감. `0.2.2`(아이콘)에 이어 `0.3.0`(`R113`~`R117` 포함), `0.3.1`(기본 창 16:9 1600×900·최소 960×540) 릴리스 완료(사용자 확인). 설치본 업데이트 배너·창 크기 실기기 확인 완료(사용자, 2026-11-27) | 보관 문서 「이전 Run 기록 (완료): `r110-desktop-auto-update`」 절, [`docs/r110-desktop-auto-update-spec.md`](r110-desktop-auto-update-spec.md) §4 |
| `R111` | **`main` 커밋 · 운영 DB 적용·확인 쿼리 완료 · `⚠️ LOCAL_DB_DEFERRED`** | 보안 상위 3건(S1 `users` 노출 축소 마이그레이션, S2 CSP·HSTS, S3 CI) `main` 작업 트리 구현. 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26). 로컬 DB 통과 전 `main` 커밋은 사용자 지시에 따른 예외임. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포, 데스크톱 CSP 확인. 나머지 항목은 `R112` 후보 | `docs/to-do.md` `R111`·`R112`, [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |
| `T1`~`T4` | **완료·종료** (`t1-t4-desktop-and-followups` `main` 병합 `5e63007`, `t4-rust-build-and-lock` `main` 병합 `2829bb7`, `R110` 자동 업데이트 `main` 병합 `a83503a`) | Windows Tauri 데스크톱 통합(PKCE 단일 콜백·딥링크·`single-instance`) 병합, Rust 빌드·`Cargo.lock` 갱신, 운영 DB·Redirect URL 등록, 사용자 Windows 실기기 확인(로그인 복귀·`single-instance`·캘린더·결제) 모두 2026-11-26까지 완료함. 남은 일 없음 | [`docs/t1-t4-desktop-and-followups-spec.md`](t1-t4-desktop-and-followups-spec.md) §4, 기록 상세는 `docs/archive/handoff-archive.md`, `docs/to-do.md` T1~T4 |


### 🗂️ 직전 완료 Run 기록: `r118-payment-notification-popup` *(`R118` 결제 예정 알림 요약·알림 팝업·월간 리포트 차트)*

- **Run ID**: `r118-payment-notification-popup` **(완료, `main` 병합 `df6af75d3d745fe8dbd88bfc5752b692dd43ea82`, Step 4 사용자 확인 2026-11-29)** · **Orchestrator**: GPT Codex *(등록)*
- **Worktree 경로**: `.worktrees/r118-payment-notification-popup` (브랜치 `collab/r118-payment-notification-popup`, 매니페스트 `artifacts/r118-payment-notification-popup/run.json`, 미삭제·원격 미push)
- **Base SHA**: `bbf5114be937578e4db7b89da69e1aa32cf70238` · **Target SHA**: `af624ea6fc2419096f51d969f90231191e23e01b` *(Iteration 02, 산출물 `1f6291f264fcc846e6ac44bb7601cef5a720c2bd`, `main` 병합 `df6af75`)*
- **명세**: [`docs/r118-payment-notification-report-popup-spec.md`](r118-payment-notification-report-popup-spec.md) §0~§8.
- **구현 요약**: 전날 결제 예정 알림(`EXPENSE_D1`)을 사용자·결제일당 1건(`내일 결제 예정 N건`)으로 요약(`MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`), 알림함 결제/월간 리포트 읽기 전용 팝업(1,000행 단위 페이지 조회), 월간 카테고리 비교 막대·지출 페이지 일별 누적 확정 지출 꺾은선 추가함.
- **리뷰·검증·마감**: Step 3 독립 정적 리뷰 `clean`, 🐳 업그레이드·신규 2경로 migration 2회·`TESTS.sql` 64개 PASS, `tsc`·`lint`·Vitest 1,169건·`build`(16/16) 통과 후 `main` 병합. Step 4 운영 DB 적용·배포·실화면 확인 완료(2026-11-29).
