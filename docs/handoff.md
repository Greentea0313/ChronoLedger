# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r133-public-landing-page` *(`R133` 공개 랜딩 페이지(`/`))* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-05 등록)*

- **워크트리·브랜치**: `.worktrees/r133-public-landing-page`, `collab/r133-public-landing-page` *(매니페스트 `artifacts/r133-public-landing-page/run.json`)*
- **명세**: [`docs/r133-landing-page-spec.md`](r133-landing-page-spec.md) §1(`U1`~`U3`)·§2(`L1`~`L8`)·§3(`133-1`~`133-8`)·§4. 결정 커밋 `1315690`.
- **리뷰 범위**: Base `a022f80a3d9f942ba536a0af56366ee577a57637` ↔ Iteration 02 `3a5c85b8f2147a53d4bfda3a8259b95ae67262c0` *(Step 1 `ba3cd37` 포함)*. DB 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ba3cd37d154c8b8905fbc66c7a02a096b472006f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`133-1`~`133-7`): `public/_redirects` `/` 리디렉션 제거(`L1`), `src/app/page.tsx` 정적 서버 랜딩+메타데이터+페인트 전 Tauri/세션 리디렉션 인라인 스크립트(`L2`~`L5`), `src/app/sitemap.ts` 루트 추가(`L6`), `public/sw.js` 오프라인 `/` 점검·필요 시 `SHELL_CACHE` 상향(`L7`), `scripts/check-public-pages.mjs` `out/index.html` 검사 추가(`L8`), `tsc`·`lint`·Vitest·`next build`(CSP 해시 포함)·`check-public-pages.mjs` 통과 | 명세 §2·§4. 허용: `src/app/page.tsx`(+`.test.tsx`, `src/components/landing/**`), `src/app/sitemap.ts`(+테스트), `public/_redirects`, `public/sw.js`(필요 시), `scripts/check-public-pages.mjs`, 루트 운영 문서 |
| **2** | **`✅ DONE (Iteration 01 리뷰, findings · 산출물 9b0ade4, 병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer & Closeout: Base↔Target 정적 리뷰(`review.json`, 데스크톱 시작·로그인 진입·CSP 해시 중점)·검증(`test.json`)·`main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r133-public-landing-page/**`, 루트 운영 문서. Maker와 다른 모델 |
| **1-2** | **`✅ DONE (SHA: 3a5c85b8f2147a53d4bfda3a8259b95ae67262c0)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker Iteration 02: `R133-REV-001`(P3, 필수) 첫 버튼 `text-on-primary` → `text-primary-foreground`(Tailwind에 없는 클래스라 글자색이 적용되지 않음), `R133-REV-002`(P4, 선택) 테스트가 배포되는 `LANDING_REDIRECT_SCRIPT` 문자열 자체를 가짜 window로 실행해 검증. 라이트·다크 390/900/1280 버튼 대비 확인, `tsc`·`lint`·Vitest·`next build`·`check-public-pages.mjs` 재통과 | 허용: Step 1과 같음. 근거 `artifacts/r133-public-landing-page/iteration-01/review.json`. Target SHA를 이 행에 기록 |
| **2-2** | **`✅ DONE (SHA: a4bfc19538788be876f074e85d57043967e25cc1, main 병합 3dd1aee)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer Iteration 02: Base `a022f80` ↔ Iteration 02 Target 재리뷰(`iteration-02/review.json`·`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | Step 1-2 완료 후 |
| **3** | **`⏸️ 일부 완료 (release.bat 배포 완료 — release 439a0b0·desktop 0.5.9, Search Console 재검사 대기)`** | **사용자** | `release.bat` 배포 → `https://gacha-note.pages.dev/` 랜딩·로그인 시 `/dashboard` 이동·데스크톱 앱 바로 대시보드 확인 → Search Console `/` 색인 생성 요청·유효성 검사 재시작(`133-8`) | Step 2 병합 후 진행 |

#### 📝 `r133-public-landing-page` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-05)

- **Target SHA**: `ba3cd37d154c8b8905fbc66c7a02a096b472006f` (브랜치 `collab/r133-public-landing-page`, 원격 브랜치: push 안 함)
- **변경 파일 (10개, 허용 범위 준수)**: `src/app/page.tsx`·`.test.tsx`, `src/components/landing/landing-redirect.ts`·`.test.ts`, `src/app/sitemap.ts`·`.test.ts`, `public/_redirects`, `public/sw.js`·`src/components/pwa/sw.test.ts`, `scripts/check-public-pages.mjs` (`run.json` 무변경)
- **구현 요약**: `public/_redirects`에서 `/  /auth  302`를 제거(`L1`)하고 `src/app/page.tsx`를 정적 서버 컴포넌트 랜딩(앱명 `<h1>`, 소개, 기능 4카드, `/games`·`/dashboard`·`/auth` 버튼 3개, 메타데이터·canonical)으로 교체함(`L2`~`L4`). `landing-redirect.ts`의 정적 인라인 스크립트로 Tauri(`__TAURI_INTERNALS__`)·Supabase 세션 키(`sb-*-auth-token`) 감지 시 페인트 전 `/dashboard`로 이동시키며(`L5`), `sitemap.ts` 첫 항목에 `${site}/`를 추가하고(`L6`) `public/sw.js` `SHELL_CACHE`를 `v11`로 올림(`L7`). `check-public-pages.mjs`에 `out/index.html` 및 `sitemap.xml` 루트 URL 수 검증을 추가함(`L8`).
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 105개 파일 1,338개 테스트 전원 통과(`page.test.tsx` 2건·`landing-redirect.test.ts` 4건·`sitemap.test.ts`·`sw.test.ts` 포함), `npm run build` 정적 34/34 및 `postbuild` CSP 주입 29개 HTML 통과, `node scripts/check-public-pages.mjs` OK(14개 게임 페이지, `NEXT_PUBLIC_SITE_URL` 미설정으로 sitemap/canonical 검사는 건너뜀), `git diff --check` 통과.
- **미검증·남은 작업**: 실제 브라우저·Tauri 데스크톱 화면 확인 및 Step 2 `Claude Opus (High)` 정적 리뷰·`main` 병합, Step 3 사용자 배포·Search Console 색인 요청임.

#### 📝 `r133-public-landing-page` Step 2-2 Iteration 02 리뷰·병합 기록 (Claude Opus `High`, 2026-12-05)

- **범위**: Base `a022f80` ↔ Target `3a5c85b`(Iteration 02, Step 1 `ba3cd37` 포함). 산출물 `a4bfc19`(`iteration-02/review.json` `clean`·`test.json` `passed`, `run.json` `target_sha` 갱신), `main` 병합 `3dd1aee`(병합 후 `src`·`public`·`scripts`가 Target과 동일).
- **결과**: `R133-REV-001` 해소(첫 버튼 `text-primary-foreground`, 빌드 CSS에 클래스 생성·`out/index.html`에서 사용 확인, 테스트가 클래스까지 확인), `R133-REV-002` 해소(테스트가 배포되는 `LANDING_REDIRECT_SCRIPT` 문자열을 가짜 window로 직접 실행해 Tauri·세션 키·비로그인 3경우 확인). 새 지적 없음.
- **검증 (실제 실행)**: Target과 병합 후 `main` 모두 `tsc`·`lint`·Vitest 105파일 1,338개·`next build` 34/34·CSP 29개·`check-public-pages.mjs` 통과, 인라인 스크립트 해시가 랜딩 CSP에 있음, `meta refresh` 없음. 실화면 확인은 Step 3 사용자 범위.
- **🚀 배포 필요(웹·데스크톱)**: 메인 주소 랜딩(`src/app/page.tsx`·`src/components/landing/**`), `/` 리디렉션 제거(`public/_redirects`), 오프라인 캐시 버전(`public/sw.js`), sitemap 루트 추가.

#### 📝 `r133-public-landing-page` Step 1-2 (Iteration 02) 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-05)

- **Target SHA**: `3a5c85b8f2147a53d4bfda3a8259b95ae67262c0` (브랜치 `collab/r133-public-landing-page`, 원격 브랜치: push 안 함)
- **변경 파일 (3개, 허용 범위 준수)**: `src/app/page.tsx`·`.test.tsx`, `src/components/landing/landing-redirect.test.ts`
- **구현 요약**: `R133-REV-001`(P3) 해결을 위해 첫 CTA 버튼 `text-on-primary`를 `text-primary-foreground`로 교체해 빌드 CSS(`.text-primary-foreground`) 생성 및 라이트/다크 대비 토큰 적용을 확인함. `R133-REV-002`(P4) 해결을 위해 `landing-redirect.test.ts`에서 배포되는 `LANDING_REDIRECT_SCRIPT` 문자열을 `new Function("window", ...)`로 가짜 `window`(Tauri·세션 키·비로그인)에서 직접 실행해 검증함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit`·`npm run lint`·`npx vitest run`(105파일 1,338건)·`npm run build`(정적 34/34·CSP 29 HTML)·`node scripts/check-public-pages.mjs`(14개 게임 페이지 OK)·`git diff --check`·빌드 CSS `.text-primary-foreground` 포함(`True`) 확인함.
- **미검증·남은 작업**: 실화면(390/900/1280·라이트/다크) 시각 확인 및 Step 2-2 `Claude Opus (High)` Iteration 02 재리뷰·`main` 병합.

#### 📝 `r133-public-landing-page` Step 2 Iteration 01 리뷰 기록 (Claude Opus `High`, 2026-12-05)

- **범위**: Base `a022f80` ↔ Target `ba3cd37`(10개 파일). 산출물 `9b0ade4`(`review.json` `findings`, `test.json` `failed`, `run.json` `target_sha` 기입). **병합 보류**.
- **통과한 부분**: `/` 리디렉션 제거, 정적 랜딩(`<h1>가챠노트</h1>`·버튼 3개·기능 4개·메타데이터), 인라인 스크립트가 `<h1>` 앞에 있고 해시가 `out/index.html` CSP에 들어감(직접 계산해 확인), `meta refresh` 없음, sitemap 루트 추가, `SHELL_CACHE` `v11`, 앱 안에 `/`로 가는 링크 없음(클라이언트 이동으로 랜딩이 뜨는 경로 없음). `tsc`·`lint`·Vitest 105파일 1,338개·`next build` 34/34·CSP 29개·`check-public-pages.mjs` 통과.
- **`R133-REV-001` (P3, 수정 필요)**: 첫 버튼 `게임 일정 둘러보기`의 `text-on-primary`는 Tailwind에 없는 클래스라 빌드 CSS에 생성되지 않음(올바른 이름은 `text-primary-foreground`). 버튼 글자가 기본 글자색을 그대로 써서 다크 테마에서 밝은 바탕에 밝은 글자가 됨.
- **`R133-REV-002` (P4, 선택)**: 리디렉션 판정이 함수와 배포 스크립트 문자열에 이중으로 있고, 테스트는 문자열을 부분 일치로만 확인함.
- **미실행**: 실화면(390/900/1280·라이트/다크·로그인 이동·데스크톱 시작) 확인.

#### 📐 `R133` 공개 랜딩 페이지(`/`) *(설계 완료 → Run 등록 완료, 2026-12-05)*

- **계기**: Search Console이 메인 주소를 「색인이 생성되었으나 robots.txt에 의해 차단됨」으로 표시함. `/`가 `/auth`로 302 이동하고 `robots.txt`가 `/auth`를 막기 때문임.
- **명세**: [`docs/r133-landing-page-spec.md`](r133-landing-page-spec.md) §1(사용자 결정 U1~U3)·§2(L1~L8)·§3(인수 기준 133-1~133-8)·§4(Run 구성 권고). 결정 커밋 `1315690`.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-05, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 직접 지시, 역할 확인: 범위 안 — Chief Architect Fallback 1, 설계만)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 3건(간단한 소개, 로그인 사용자 대시보드 이동, 데스크톱 랜딩 생략)으로 명세 작성 | `docs/r133-landing-page-spec.md` |
| **2** | **`✅ DONE (2026-12-05, Run r133-public-landing-page 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | 명세 §4대로 Run `r133-public-landing-page` 등록(격리 워크트리)·Maker(Gemini 4 Hydrogen `Medium`, Fallback Claude Sonnet `Medium`)·Reviewer(Claude Opus `High`, Fallback GPT Codex)·사용자 단계 배정 | `r133-public-landing-page` 등록 완료 |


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

### 🗂️ 직전 완료 Run 기록: `r129-user-game-sort-order` *(`R129` 내 구독 게임 정렬 순서 DB 영구 저장)*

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
| **4** | **`✅ DONE (2026-12-05, 사용자 확인)`** | **사용자** | 운영 DB 마이그레이션·확인 쿼리, 웹 배포, `desktop-v0.5.7` 릴리스, 로그아웃·타 기기 순서 유지 확인 | ①~③ 2026-12-02 완료, 순서 유지는 사용자가 2026-12-05 확인했다고 알림(세부 결과 기록은 사용자 말뿐) |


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
