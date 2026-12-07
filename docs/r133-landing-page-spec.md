# R133 공개 랜딩 페이지(`/`) 명세

> 작성: Claude Opus (`High`), Chief Architect Fallback 1, 2026-12-05. 사용자 직접 지시(Search Console 「색인이 생성되었으나 robots.txt에 의해 차단됨」 해결)로 작성한 설계·결정·인수 기준 문서임. `src/**`·`public/**`는 수정하지 않음. Run 등록·워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서로 수행함.
> 관련: [`docs/r113-r116-data-budget-public-spec.md`](archive/specs/r113-r116-data-budget-public-spec.md) §6(`R116` 공개 페이지·robots·sitemap), [`docs/r132-web-release-branch-spec.md`](archive/specs/r132-web-release-branch-spec.md)(배포 흐름).

## 0. 문제

- Search Console이 `https://gacha-note.pages.dev/`를 「색인이 생성되었으나 robots.txt에 의해 차단됨」으로 표시함(2026-12-05 사용자 화면).
- 원인: `public/_redirects`의 `/  /auth  302`가 메인 주소를 로그인 화면으로 보내고, `robots.txt`(`src/app/robots.ts`, `R116` P8)가 `/auth`를 막음. 구글은 메인 주소를 알지만 내용을 읽지 못해 검색 결과에 설명 없이 나올 수 있음.
- 로컬·데스크톱(`_redirects`가 없는 환경)에서는 `src/app/page.tsx`가 `/dashboard`로 바로 넘김.

## 1. 사용자 확정 결정 (2026-12-05 질문 카드)

| # | 질문 | 결정 |
| :-: | :--- | :--- |
| U1 | 랜딩 내용 범위 | **간단한 소개**: 앱 이름·한 줄 소개, 핵심 기능 4개(일정 캘린더·과금 가계부·알림·데스크톱 앱)를 글과 아이콘으로, 버튼 3개(게임 일정 둘러보기·게스트로 둘러보기·로그인). 스크린샷 없음 |
| U2 | 로그인한 사용자가 `/`에 들어오면 | **대시보드로 자동 이동**. 검색용 본문은 정적 HTML에 그대로 둠 |
| U3 | 데스크톱 앱 시작 화면 | **데스크톱은 랜딩 없이 바로 대시보드**(지금과 같음) |

## 2. 설계 결정

| ID | 결정 | 근거·기각한 대안 |
| :-- | :--- | :--- |
| L1 | `public/_redirects`에서 `/  /auth  302` 줄을 지움. 나머지(`/* /index.html 200`)는 유지 | 메인 주소가 robots로 막힌 `/auth` 대신 공개 본문을 돌려주게 함. `robots.txt`에서 `/auth` 차단을 푸는 안은 사용자가 기각함 |
| L2 | `src/app/page.tsx`를 **정적 서버 컴포넌트 랜딩**으로 바꿈(`"use client"`·`meta refresh`·인라인 `location.replace` 제거). 빌드 시 Supabase 조회 없음(정적 문구만) | `R116` 공개 페이지와 같은 정적 export 방식. 조회가 없어 빌드 실패 위험을 늘리지 않음 |
| L3 | **메타데이터**: `title` `가챠노트 — 게임 일정·과금 기록`, `description` 한 문장(게임 픽업·버전 일정과 과금 내역을 한곳에서 관리), `NEXT_PUBLIC_SITE_URL`이 있으면 canonical `${site}/`, Open Graph(`/icons/icon-512.png`). 문구 최종안은 Maker가 정하되 길이는 title 60자·description 160자 이내 | 검색 결과 첫인상 |
| L4 | **본문(U1)**: `<h1>`에 앱 이름, 한 줄 소개, 기능 4개 카드(아이콘은 기존 `lucide-react`), 버튼 3개 — `게임 일정 둘러보기`(`/games`), `게스트로 둘러보기`(`/dashboard`, 기존 로그인 화면의 게스트 진입과 같은 경로), `로그인`(`/auth`). 시맨틱 색 토큰만 쓰고 390/900/1280 너비에서 넘치지 않음. 하단에 공개 게임 페이지 링크가 있어 크롤러가 `/games`로 이어짐 | U1 |
| L5 | **자동 이동(U2·U3)**: 랜딩 HTML 안에 **페인트 전 실행되는 작은 인라인 스크립트**를 둠 — ① Tauri(`'__TAURI_INTERNALS__' in window`)이거나 ② `localStorage`에 Supabase 세션 키(`/^sb-.+-auth-token$/`)가 있으면 `location.replace('/dashboard')`. 키가 남아 있지만 만료된 경우는 대시보드 레이아웃의 기존 세션 처리에 맡김. 이 스크립트는 고정 문자열이라 `scripts/inject-csp.mjs`의 해시 CSP에 그대로 포함됨(빌드 후 CSP에 해시가 들어갔는지 확인) | 데스크톱·로그인 사용자에게 랜딩이 깜빡이지 않게 함. 크롤러는 세션·Tauri가 없어 본문을 그대로 읽음. Tauri 창 `url`을 바꾸는 안은 Rust 설정·설치본 재검증이 필요해 기각함 |
| L6 | **sitemap**: `src/app/sitemap.ts` 첫 항목에 `${site}/`를 추가함. `robots.txt` 규칙은 바꾸지 않음(`/`는 막혀 있지 않음) | 메인 주소를 크롤링 대상으로 알림 |
| L7 | **PWA·서비스 워커**: `manifest.json` `start_url`은 이미 `/dashboard`라 그대로 둠. `public/sw.js`의 내비게이션 폴백이 `/`를 쓰는 부분이 있으므로, 오프라인에서 `/`를 열 때 랜딩 캐시가 대시보드 대신 보이지 않는지 확인하고 필요하면 `SHELL_CACHE` 버전만 올림 | 기존 오프라인 동작 보존 |
| L8 | **공개 페이지 검사 스크립트**: `scripts/check-public-pages.mjs`에 `out/index.html` 검사를 추가함 — `<h1>` 앱 이름 포함, `/games`·`/auth` 링크 포함, `http-equiv="refresh"` 없음, CSP 메타 주입됨 | 회귀 방지 |

## 3. 인수 기준 (`R133`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 133-1 | `out/index.html`이 JS 없이도 앱 이름 `<h1>`, 소개, 기능 4개, 버튼 3개(`/games`·`/dashboard`·`/auth`) 본문과 title·description·canonical(`SITE_URL` 있을 때)을 가짐. `meta refresh`가 없음 | `check-public-pages.mjs`, 빌드 산출물 |
| 133-2 | `public/_redirects`에 `/` 리디렉션이 없고, 배포 후 `curl -I https://gacha-note.pages.dev/`가 200을 돌려줌 | diff, 배포 후 사용자·리뷰어 확인 |
| 133-3 | 세션 키가 있는 브라우저와 Tauri에서는 `/`가 페인트 전 `/dashboard`로 이동하고, 세션·Tauri가 없으면 랜딩을 보여 줌 | Vitest(인라인 스크립트 판정 함수 분리 시 단위 테스트), 실화면 1회 |
| 133-4 | 인라인 스크립트 해시가 랜딩 CSP에 들어가 콘솔 CSP 오류가 없음 | 빌드 산출물 검사, 실화면 |
| 133-5 | `sitemap.xml` 첫 항목이 `${site}/`이고 robots 규칙은 그대로임 | Vitest 또는 산출물 검사 |
| 133-6 | `/auth` 로그인 화면·게스트 진입·`/dashboard`·`/games`·데스크톱 시작·PWA 시작 경로(`/dashboard`) 동작 불변 | 기존 Vitest 회귀, 실화면 |
| 133-7 | `tsc`·`lint`·Vitest·`next build`(`.env.local` 공개 값)·`check-public-pages.mjs` 통과 | 표준 게이트 |
| 133-8 | 배포 후 Search Console에서 `/` URL 검사 → 색인 생성 요청, 「robots.txt에 의해 차단됨」 유효성 검사 재시작 | 사용자 |

## 4. Run 구성 권고 (Orchestrator가 등록)

- **Run ID**: `r133-public-landing-page` (격리 워크트리, DB 변경 없음, 🐳 불필요)
- **Step 1 — Maker**: Gemini 4 Hydrogen (`Medium`) *(Fallback 1: Claude Sonnet `Medium`)*. 허용 파일: `src/app/page.tsx`(+ 필요 시 `src/app/page.test.tsx`, 랜딩 전용 컴포넌트 `src/components/landing/**`·테스트), `src/app/sitemap.ts`(+테스트), `public/_redirects`, `public/sw.js`(L7에서 필요할 때만 `SHELL_CACHE` 상향), `scripts/check-public-pages.mjs`, 루트 운영 문서.
- **Step 2 — Reviewer**: Claude Opus (`High`) *(Fallback 1: GPT Codex)* — 데스크톱 시작·로그인 진입 경로와 CSP가 걸려 있어 Maker와 다른 상위 모델이 봄. 정적 리뷰·`test.json`·`main` 병합·문서 마감, `🚀 배포 필요(웹·데스크톱)` 고지.
- **Step 3 — 사용자**: `release.bat` 배포 → `https://gacha-note.pages.dev/`가 랜딩으로 열리는지·로그인 상태에서 대시보드로 넘어가는지·데스크톱 앱이 바로 대시보드로 열리는지 확인 → Search Console 색인 요청·유효성 검사 재시작(133-8).
