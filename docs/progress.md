# 프로젝트 진행 현황
- **2026-12-01 (직접 요청 — 봇 결제·환불 추가 요청 접수, Gemini 4 Hydrogen `Medium`, 역할 확인: `범위 밖` — 금전/원장/포인트/`SECURITY DEFINER` RPC 경계 및 `R127` §1 `U1`·§2.6 `B6` 개정 판단)**: 직접 구현·수정하지 않고 [handoff.md](handoff.md)에 `📐 SPEC_NEEDED`(`Gemini 4 Carbon High`) 및 `요구사항 접수 기록`을 등록함.
- **2026-12-01 (`R124` 마감 — 사용자 확인 반영, Claude Opus `High`)**: 사용자가 배포 후 관리자 페이지를 거쳐 설정 화면으로 돌아와도 아바타가 정상 표시됨을 확인해 `R124`를 완료 처리하고 `to-do-archive.md`로 옮김. `R126` 항목의 리뷰 상태(Sonnet 리뷰 완료)도 실제에 맞게 갱신, 로고 표시 사용자 확인만 남음.
- **2026-12-01 (`R127` 마감 — 사용자 수동 실행 확인, Claude Opus `High` 문서 마감)**: 사용자가 봇 전용 계정·Secrets를 등록하고 `Usage Simulation Bot` #1을 수동 실행해 25초 만에 녹색 통과(모든 단계 `status=ok`). 로그에 민감값 없음(`***` 치환도 없음 — 출력 자체가 없어서 정상). Run을 직전 완료 Run으로 마감하고 `R127` 상세·`R126` 리뷰 기록을 `handoff-archive.md`로 옮김. 열린 후속: 웹훅 알림 도착 확인(사용자), `R127-REV-002`(P4). 활성 Run 없음.
- **2026-12-01 (직접 요청 — `R127-REV-001` 보완, Claude Opus `High`, 역할 확인: 범위 안(워크플로 조건 한 줄, 설계 결정 없음))**: `usage-simulation.yml` 실패 알림 단계 조건을 `if: failure()`로 단순화(같은 단계 `env:` 참조 제거, 웹훅 주소가 비면 스크립트가 건너뜀). 회귀 테스트 2건 추가, 봇 테스트 9개·Vitest 1,278개·tsc·lint·YAML 파싱 통과. 리뷰어 본인이 고친 한 줄 수정이라 별도 리뷰 행은 만들지 않음.
- **2026-12-01 (`r127-usage-simulation-bot` Step 2 — Claude Opus `High`)**: 리뷰 `findings`(차단 0건, P3 1·P4 1), 산출물 `01a6c70`, `main` 병합 `817f2e7`(미push). 병합 후 `main` tsc·lint·Vitest 1,276개·build·`check-public-pages` 통과. 다음: 사용자 Step 3(봇 계정·Secrets·수동 실행).
- **2026-12-01 (`R127` Step 1 완료 — Gemini 4 Hydrogen `Medium`)**: 워크트리(`.worktrees/r127-usage-simulation-bot`) 커밋 `2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd`(미병합·미push). `.github/workflows/usage-simulation.yml` 및 `scripts/ops/usage-simulation*.mjs`·`usage-simulation.test.ts` 구현(`src/**`·`sql/**`·`src-tauri/**` 무변경). `tsc`·`lint`·Vitest 97파일 1,276건·`next build`(21/21 + CSP 16 HTML)·`git diff --check` 통과함. 다음: Step 2 `Claude Opus (High)` 정적 리뷰·병합.
- **2026-12-01 (`R127` Run 등록 — Orchestrator Gemini 4 Hydrogen `Medium`)**: [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §3·§4 근거로 `r127-usage-simulation-bot`(Base `838cdd2`, DB 변경 없음) 격리 워크트리를 생성하고 Step 1(`Gemini 4 Hydrogen Medium` Maker) `▶ READY`, Step 2(`Claude Opus High` Reviewer) `⏳ WAITING`, Step 3(`사용자`) `⏳ WAITING`으로 등록함. 기존 `SPEC_NEEDED`·접수 기록은 `handoff-archive.md`로 이관함.
- **2026-12-01 (`R127` 실사용 시뮬레이션 봇 명세 확정 및 선행 테스트 커밋 검토 — Gemini 4 Carbon `High`, Chief Architect)**: 질문 카드 6건으로 결정 `U1`~`U6`(원장 무오염 메모·관심일정 왕복 및 RPC 금지, 전용 계정·알림 OFF 격리, 30일 운영 자동 skip 종료, 일 1회 KST 낮 스케줄 + 지터, 경량 Node + Discord/Slack 웹훅 실패 알림)을 확정해 [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md)를 작성함(`src/**`·`.github/**` 미수정). 아울러 병행 세션 커밋 `39313fe`·`7bd16ba` diff를 검토해 제품 코드 무변경 단위 테스트 수정(`Sonnet` 범위 안)으로 별도 리뷰 단계가 불필요함을 확인함. 다음: `Gemini 4 Hydrogen (Medium)` Orchestrator가 `r127-usage-simulation-bot` Run 등록(`▶ READY`).
- **2026-12-01 (타이밍 민감 테스트 제한 시간 조정 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`: 테스트만)**: 병렬 전체 실행에서 5~6.7초로 기본 5초 제한에 걸리던 `dashboard/page.test.tsx`의 "selects today and returns to the current month…" 1건에만 같은 파일의 선례(146행)대로 `20000`ms를 지정함(전체 `testTimeout`은 그대로). 변수 없는 전체 Vitest 2회·CI 변수 켠 1회 모두 96파일/1269개 통과, `tsc`·lint 통과.
- **2026-12-01 (CI 테스트 2건 실패 수정 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`: 테스트 격리만)**: `ci.yml`이 작업 전체에 켠 `PUBLIC_CATALOG_ALLOW_EMPTY=1` 때문에 "옵트아웃 꺼짐"을 가정한 `public-catalog.test.ts` 2건(정적 경로·실패 결과 비캐시)이 CI에서만 실패함. 로컬에서 같은 변수로 동일 재현 후 `describe`의 `beforeEach`에서 변수를 비워 격리함(구현 코드 무변경). 변수 켠 상태 Vitest 96파일/1269개 통과, `tsc`·lint 통과. 참고: 변수 없는 전체 병렬 실행에서 `dashboard/page.test.tsx`의 "selects today…" 1건이 5~6.7초로 기본 5초 제한에 걸려 실패했으나 단독 실행은 통과(기존 타이밍 민감 테스트, CI 실패와 무관).
- **2026-12-01 (실사용 시뮬레이션 테스트 봇 요청 접수 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 밖`)**: GitHub Actions 예약 워크플로로 운영 Supabase를 일정 기간 실사용처럼 사용하는 봇 요청을 받음. 보안 경계(테스트 계정·Secrets·운영 DB 쓰기)와 원장 영향 범위 등 열린 결정이 많아 직접 설계하지 않고 `docs/handoff.md`에 `📐 SPEC_NEEDED`(Gemini 4 Carbon, Fallback Claude Opus) 행과 `요구사항 접수 기록`을 남김. 코드·워크플로 변경 없음. 다음: Carbon 또는 Opus `High`가 질문 카드로 결정해 명세 확정 후 Hydrogen이 Run 등록.
- **2026-12-01 (일별 누적 확정 지출 차트 범례 순서 수정 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`: 표시 순서만, 금액·원장·DB 변경 없음)**: 9월↔10월 선택에서만 범례가 `10월 9월`로 뒤집히던 원인은 Recharts 3.10.1 `<Legend>` 기본 `itemSorter="value"`가 이름 문자열 순(`"10월" < "9월"`)으로 정렬하기 때문임. 사용자 결정(이전 달 → 선택한 달)대로 `Line` 선언 순서를 이전 달 먼저로 바꾸고 `itemSorter={null}`을 지정함(`src/app/dashboard/expenses/page.tsx`). 실제 Recharts에서 9→10월은 `[10월,9월]`→`[9월,10월]`로 바로잡히고 10→11·12→1·8→9는 그대로임을 확인(앞 설명의 "12월→1월 뒤집힘"은 오류였고 실제로는 정상). 회귀 테스트 1건 추가(수정 전 코드에서 실패 확인), `tsc`·lint·Vitest 통과.
- **2026-12-01 (`R123` 홍보용 더미 지출 CSV 생성 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`: 파일 생성만, 코드·DB·RPC 변경 없음)**: 사용자 예시 CSV(R113 자체 형식)를 바탕으로 9~11월 확정 지출 123건(게임 43·정기 구독 18·식비 29·기타 12·생활 12·교통 9, 합계 1,648,870원)을 생성해 사용자 지시대로 `Downloads/gachanote-expenses-20261201.csv`에 덮어씀(UTF-8 BOM·CRLF). 새 UUID·익명 메모·공개 카탈로그 게임 ID만 사용하고 원본의 개인 항목은 재사용하지 않음. 프로젝트 파서로 검증: 헤더 인식, 123건 전부 가져오기 대상, 제외·게임 미매칭·중복 의심 0건. 생성 스크립트는 사용자 요청으로 `scripts/generate_dummy_expenses.py`에 보관함(고정 시드, 같은 파일이 재생성됨을 `cmp`로 확인). 남음: 테스트 계정 `[CSV 가져오기]` 삽입(사용자).
- **2026-12-01 (`R126-REV-001` 접근성 이름 테스트 추가 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`)**: 로고 SVG 전환 뒤 제목·링크 접근성 이름 `가챠노트`를 확인하는 테스트 3종(`brand-logo.test.tsx`·`topbar.test.tsx`·`auth/page.test.tsx`)만 추가함. `aria-label`을 바꾸는 변이를 4건이 잡음, `tsc`·lint·Vitest 통과. 구현 코드 변경 없음.
- **2026-12-01 (`brand-logo-inner-outline` R126 독립 리뷰 — Claude Sonnet `Medium`)**: Base `ea166e3` ↔ Target `6819472` 정적 리뷰·재검증, 차단 0건·P4 1건(`R126-REV-001`: 제목·링크 접근성 이름 테스트 없음), 산출물 `acf8731`. `tsc`·lint·Vitest 1265개·`npm run build` 통과, 24px·28px 다크·라이트 렌더링 직접 확인, 사용자가 새 사이트 로고 표시도 확인함. `R124` 사용자 확인(관리자 진입 후 아바타 정상)도 완료되어 두 리뷰 과제와 `R125` 기록을 아카이브로 이관하고 handoff를 마감함. 활성 Run 없음.
- **2026-12-01 (`R125` 마감 — 사용자 전환 완료, Claude Opus `High` 문서 마감)**: 사용자가 명세 §4 Step 3의 2~8단계(Supabase·Edge Function 재배포·푸시 구독 정리·새 주소 확인·데스크톱 0.5.0 재설치·Search Console·옛 설정 정리)를 모두 마쳤다고 알려 와 Run을 직전 완료 Run으로 마감함. `R125` 상세·`R116` 요약 기록을 `handoff-archive.md`로, `R125` 체크 항목을 `to-do-archive.md`로 옮김. 남은 큐: `R126` 로고 리뷰(Claude Sonnet `Medium`) `▶ READY`.
- **2026-12-01 (`R125` Step 3-8 일부 — 옛 Pages 프로젝트 삭제, Claude Opus `High`, 사용자 승인)**: 배포 100개 초과로 대시보드 삭제가 막혀 사용자가 설치·로그인한 `cf` CLI(v0.15.0)로 처리함. `chronoledger` Git 연결 해제 → 운영 배포 1개를 뺀 207개 삭제(실패 0) → 프로젝트 삭제. 남은 Pages 프로젝트는 `gacha-note` 하나. 같은 날 데스크톱 버전을 0.5.0으로 올림(`4bbaa62`, 태그 재생성은 사용자).
- **2026-12-01 (직접 요청 — 로고 안쪽 외곽선, Claude Opus `High`, 역할 확인: 범위 안(로고 UI 컴포넌트 교체))**: 시안 3개·A안 바리에이션 3개를 실제 폰트로 렌더링해 제시, 사용자가 기존 A안 선택. 결정 커밋 `ea166e3`(시안 HTML 포함) 후 `BrandLogo`(SVG, 글자 모양으로 자른 흰색 안쪽 선)로 상단바·로그인·콜백 화면 교체 `6819472`. tsc·lint·Vitest 1,265개(첫 전체 실행의 2건 실패는 로고와 무관한 시간 초과, 단독·재실행 통과)·build·정적 서버 화면(다크·라이트) 확인. 다른 모델 리뷰 `R126` 등록.
- **2026-12-01 (`R125` Step 3 진행 — 사용자 + Claude Opus `High`)**: `gachanote.pages.dev`가 다른 사용자에게 선점돼 Cloudflare가 `gachanote-p8e`를 배정함 → 프로젝트를 지우고 `gacha-note`로 다시 만듦(`https://gacha-note.pages.dev`). 첫 배포는 환경 변수 누락으로 P9 빌드 실패(의도대로), 변수 입력·`main` push 후 배포 성공. Opus가 새 주소에서 로그인 화면 제목 `가챠노트`·`sitemap.xml` 주소 `gacha-note.pages.dev` 확인. README·명세·운영 문서의 주소를 `gacha-note.pages.dev`로 고침. 남음: Step 3의 2~8.
- **2026-12-01 (`r125-gachanote-rename` Step 2 — Claude Opus `High`)**: 리뷰 `clean`, 산출물 `a830e34`, `main` 병합 `3395b91`(미push). 병합 후 `main` tsc·lint·Vitest 1,263개·build·`check-public-pages` 통과. 다음: 사용자 Step 3 전환 절차(명세 §4).
- **2026-12-01 (`r125-gachanote-rename` Step 1 — Claude Sonnet `Medium`)**: 제품 이름·내부 식별자를 가챠노트(GachaNote)로 일괄 변경, 워크트리 `b49d43d`(미병합·미push). `tsc`·lint·Vitest 1263개·실제 환경 `next build`·`check-public-pages`·`cargo check` 통과, 딥링크·`identifier`·이벤트 이름 일치 확인. 다음: Step 2 `Claude Opus` 리뷰 `▶ READY`, 이후 사용자 Step 3 전환 절차.
- **2026-12-01 (`R125` Run 등록 — Claude Opus `High`, Orchestrator)**: 워크트리 `.worktrees/r125-gachanote-rename`·매니페스트(`87e4c85`, Base `8145932`) 생성, `docs/handoff.md`에 Run 절 등록. Step 1 Maker Claude Sonnet `Medium`(Fallback GitHub Copilot) `▶ READY`, Step 2 Reviewer Claude Opus `High`(Fallback GPT Codex), Step 3 사용자 전환 절차.
- **2026-12-01 (직접 요청 — 앱 이름 변경 명세, Claude Opus `High`, 역할 확인: 범위 안(이름 후보·범위 조사와 명세, 제품 결정은 사용자 질문 카드))**: 질문 카드로 새 이름 가챠노트(GachaNote)·내부 식별자까지 변경·새 `gachanote.pages.dev` 주소를 확정하고 [`docs/r125-gachanote-rename-spec.md`](r125-gachanote-rename-spec.md)를 작성함(변경 대상 목록·이름 규칙·인수 기준 125-1~125-5·사용자 전환 절차). 개발 코드명 `ChronoLedger`는 유지. 구현은 별도 커밋·다른 모델 리뷰 대상이며 아직 착수 전.
- **2026-12-01 (`R116` 마감 — 사용자 sitemap 제출 + Claude Opus `High` 확인)**: 사용자가 Search Console 소유 확인 후 `sitemap.xml`을 제출함. 제출 직후 상태 "가져올 수 없음"은 Googlebot 사용자 에이전트로 받은 sitemap이 `200`·`application/xml`·XML 정상(15개)이라 Google 처리 대기로 판단함. `R116`을 직전 완료 Run으로 마감하고 `R116` 상세·`R122` 요약 기록을 `handoff-archive.md`로 옮김. 열린 후속: Search Console 상태 재확인(사용자), `R116-REV-001`(P4), `avatar-blob-url-ownership` Step 2(사용자).
- **2026-12-01 (직접 요청 — Search Console 소유 확인 파일 추가, Claude Opus `High`, 역할 확인: 범위 안(정적 파일·빌드 스크립트 한 줄))**: `public/google54fb4e9ae6e3d010.html` 추가, `scripts/inject-csp.mjs`가 `<meta charSet>` 없는 HTML에서 빌드를 멈추므로 `google-site-verification:`으로 시작하는 파일은 건너뛰게 함. `npm run build` 통과·산출물 파일이 원본과 동일함을 확인. 남음: `main` push 배포 후 Search Console 소유 확인·sitemap 제출(사용자, `R116` Step 3).
- **2026-12-01 (`R116` Step 3 배포 확인 — 사용자 + Claude Opus `High`)**: 사용자가 `NEXT_PUBLIC_SITE_URL` 설정·배포 후 게임 페이지 HTML에 게임명이 있음을 확인(P11 충족). Opus가 `https://chronoledger.pages.dev`에서 canonical·OG 이미지·CSP·`robots.txt`·`sitemap.xml`(15개) 정상 확인. 남음: Search Console sitemap 제출(사용자).
- **2026-12-01 (`r116-public-game-pages` Step 2 — Claude Opus `High`)**: 리뷰 `findings`(차단 0건, P4 1건: SITE_URL 없을 때 OG 이미지 `localhost`), 산출물 `0243b2b`, `main` 병합 `7be4ae1`(미push). 병합 후 `main` tsc·lint·Vitest 1,263개·build·`check-public-pages` 통과, CI 옵트아웃·P9 실패 경로 재현. 다음: 사용자 Step 3(SITE_URL 설정·배포·`curl`·Search Console).
- **2026-12-01 (`r116-public-game-pages` CI 충돌 해결 — Claude Sonnet `Medium`, 직접 요청, 역할 확인 `범위 안`)**: 사용자 결정 A(CI 전용 옵트아웃)대로 `PUBLIC_CATALOG_ALLOW_EMPTY=1`·자리표시 정적 경로·`ci.yml` env 1줄을 구현, 워크트리 `8aa65dbe29f46c3a19695891cfe2259256a8fab3`(미병합·미push). 가짜 주소 빌드는 옵트아웃 시 성공·미설정 시 실패, 실제 환경 빌드·검사 OK, Vitest 1263개 통과. 다음: Step 2 `Claude Opus` 리뷰 `▶ READY`(Target이 이 SHA로 갱신됨).
- **2026-12-01 (`r116-public-game-pages` Step 1 — Claude Sonnet `Medium`)**: 공개 게임별 일정 페이지(`/games`, `/games/[gameId]`)·메타데이터·sitemap·robots·빌드 산출물 검사 스크립트 구현, 워크트리 `ca2e26a`(미병합·미push). 워크트리가 없어 현재 `main` 기준으로 재생성함. `tsc`·lint·Vitest 1260개(신규 35)·실제 환경 `next build`·산출물 검사 통과. 열린 결정: CI가 가짜 Supabase 주소로 빌드해 P9와 충돌(handoff 기록). 다음: Step 2 `Claude Opus` 리뷰 `▶ READY`.
- **2026-12-01 (직접 요청 — `R124` P4 2건 보완, Gemini 4 Neon `High`, 역할 확인: 범위 안(브라우저 수명 주기·Blob URL 캐시 소유권 구현은 Neon Maker 소관, 결정은 `revisions_and_decisions.md` 확정))**: `R124-REV-001`(`profile-avatar-card.tsx` 업로드 후 `downloadProfileAvatar` 캐시 URL 우선 재사용 및 로컬 폴백 `createObjectURL`만 추적 해제)·`R124-REV-002`(`auth-context.tsx` `SIGNED_OUT` 및 만료 세션 오류 시 `clearUserIconCache()` 호출) 구현 및 회귀 테스트 2건 추가함. `git diff --check`·`tsc`·`lint`·Vitest 92파일 1,233건·`next build`(17/17 + CSP 14 HTML) 통과함(`main` 커밋, 원격 미push). `R116` Step 1(`Claude Sonnet Medium`) `▶ READY` 유지함.
- **2026-12-01 (`avatar-blob-url-ownership` Step 1 리뷰 완료 및 `R116` Step 1 재개 — Gemini 4 Neon `High`)**: `R124` Base `ed2c846` ↔ Target `b8e3eca` 정적 리뷰·재검증 완료(산출물 커밋 `740da7c`, 원격 미push). 확인 기준 ①~⑤ 충족·차단 0건(비차단 P4 2건: `R124-REV-001` `profile-avatar-card.tsx:45` 직접 `createObjectURL` 미해제, `R124-REV-002` `auth-context.tsx:94` `SIGNED_OUT` 시 `clearUserIconCache()` 미호출). `tsc`·`lint`·Vitest 92파일 1,231건·`next build`(17/17 + CSP 14 HTML) 통과함. `R116` Step 1(`Claude Sonnet Medium`)을 `▶ READY`로 전환함.
- **2026-12-01 (`R122` 마감·아바타 수정 리뷰 과제 등록 — Claude Opus `High`, 사용자 확인 반영)**: 사용자가 캘린더 배경 GIF까지 확인해 `R122` Step 4 완료, Run을 직전 완료 Run으로 마감하고 `R121` 기록·`R122` 상세 기록을 `handoff-archive.md`로, `R122` 체크 항목을 `to-do-archive.md`로 옮김. 아바타 Blob URL 수정(`b8e3eca`)은 `R124`·리뷰 과제 `avatar-blob-url-ownership`으로 등록(리뷰 Gemini 4 Neon `High`, Fallback GPT Codex), `R116` Step 1은 그 리뷰 뒤 재개로 조정함.
- **2026-12-01 (직접 요청 — 관리자 진입 후 프로필 사진 깨짐 수정, Claude Opus `High`, 역할 확인: 범위 안(브라우저 수명 주기·공유 캐시 Blob URL, Opus 조건 ②))**: 소유권 결정(캐시만 해제, 화면은 해제 안 함)을 `revisions_and_decisions.md`에 먼저 커밋(`ed2c846`)하고, `topbar.tsx`·`profile-avatar-card.tsx`의 공유 URL 해제를 제거함(`b8e3eca`). 회귀 테스트 2건은 수정 전 코드에서 실패·수정 후 통과 확인. `npm ci`로 누락된 `gifuct-js` 설치 후 tsc·lint·Vitest 1,231개·build 통과. 남음: 다른 모델의 구현 리뷰(GPT Codex 또는 Claude Sonnet), 배포 후 관리자 진입 → 설정 아바타 확인. 같은 날 사용자가 `R122` 개인 아이콘 3종 GIF 확인을 알려 와 Step 4를 진행 중으로 기록함(캘린더 배경 남음).
- **2026-12-01 (직접 요청 — 프로필 사진 GIF가 관리자 페이지 진입 후 깨짐, Claude Sonnet `Medium`)**: 역할 확인 결과 `범위 밖`(브라우저 수명 주기, 공유 캐시 Blob URL 해제 — `Opus (High)` 대상). 수정은 하지 않고 원인만 조사함. 원인 추정: `storage-upload.ts`의 `userIconCache`가 같은 Blob URL을 호출자 모두에게 돌려주는데, `topbar.tsx`가 언마운트·재조회 때 그 URL을 `revokeObjectURL`함. `dashboard/layout`↔`admin/layout`이 각각 Topbar를 따로 마운트해 관리자 진입 시 해제되고, 이후 설정의 `ProfileAvatarCard`가 해제된 캐시 URL을 받아 이미지가 깨짐. 후속: Opus가 소유권 정리(호출자는 해제하지 않고 캐시만 해제) 구현·테스트.
- **2026-12-01 (직접 지시 역할 확인 규칙 추가·Sonnet 미커밋 수정 검토 — Claude Opus `High`, 직접 지시, 역할 확인: 범위 안(규칙 재설계는 Carbon 조건 ④, Opus는 Fallback 1))**: `collaboration.md` §2.1(직접 지시 시 시작 전 역할 확인·첫 줄 선언·범위 밖이면 착수 금지·사용자 지시 시 독립 리뷰·설계와 구현 커밋 분리·`progress.md` 기록) 추가, `AGENTS.md`·`CLAUDE.md` §1과 `chronoledger-docs-closeout` 스킬에 연결함. Sonnet의 `main` 미커밋 수정(예정 지출 할인 저장 등)은 금액 필드 변경이라 범위 밖이었고, 검토 결과 P3 3건·P4 2건을 사용자에게 보고함(코드는 건드리지 않음).
- **2026-12-01 (사용자 버그 3건 수정 — Claude Sonnet `Medium` 작성 / Claude Opus `High` 검토·수정, `main` 직접 수정, 역할 확인: ③은 Sonnet 범위 밖(금액 필드) → 사용자 지시로 Opus가 검토·수정)**: ① 주차별 리스트 전환 시 `관심 일정만`이 켜져 있으면 유형 필터를 `전체`로 시작하고, 유형 칩을 고르면 `관심 일정만`을 끔(Sonnet) ② 지출 목록 날짜 열을 정렬 기준(`PLANNED`+`end_date`면 `end_date`)과 같게 표시(Sonnet) ③ Sonnet의 예정 지출 할인 저장안은 자동 확정(정가 결제)·결제 시 포인트 입력과 충돌해 되돌리고, 사용자 결정(결정 기록 `d479dc7`)에 따라 예정 지출의 할인·쿠폰·포인트 입력을 막음(Opus). SQL 변경 없음.
- **2026-11-30 (`R122` P4 보완 — Claude Opus `High`, 사용자 지시)**: `R122-REV-001` 아바타 슬롯에 `.gif`·`.webp`가 함께 남으면 Storage 목록 `updated_at`이 더 최근인 쪽을 표시(명세의 "정리 실패 무시" 유지), `REV-002` 업스케일러가 `isGifFile` 재사용, `REV-003` 도달 불가 경로 폴백·`getIconExtFromBlob` 제거. Vitest 1건 추가, tsc·lint·Vitest 1,219개·build 통과. `main` 작업 트리 변경, 사용자 Step 4는 그대로 대기.
- **2026-11-30 (`r122-personal-gif-uploads` Step 3 — Claude Opus `High`)**: 통합 리뷰 `findings`(차단 0건, P4 3건), 🐳 로컬 DB 2경로 `TESTS.sql` 각 2회 PASS, 산출물 `4a31cff`, `main` 병합 `dac4af6`(미push). 병합 후 `main` tsc·lint·Vitest 1,218개·build 통과. 다음: 사용자 Step 4(운영 DB 적용·배포·GIF 업로드 확인).
- **2026-11-30 (`R121` Step 2 완료 — GPT Codex Reviewer)**: 리뷰 clean, 아티팩트 `5a59c46`, `main` 병합 `310b17e` 완료함. 병합 후 tsc·lint·Vitest 90파일 1,202건·`next build`·CSP·Rust 검사 통과함. 다음: 사용자 웹 배포·데스크톱 릴리스 및 설정/일정/해상도 실기기 확인임.
- **2026-11-30 (`R120` Step 1 완료 — GPT Codex Maker)**: Target `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` 커밋함(미병합·미push). 주간 알림 링크 초기화, 확정 지출 예산 100% 알림, 건의 일일 제한 SQL 및 테스트 추가함. 로컬 DB 업그레이드·신규 경로 각 migration 2회·전체 `TESTS.sql`, tsc·lint 통과함. Vitest 1,185개 통과, 타임아웃 2건은 단독 실행 통과함. 다음: Step 2 `Gemini 4 Hydrogen (Medium)` 클라이언트 Maker임.
# 프로젝트 진행 현황
- **2026-11-30 (`R122` Step 2 완료 — Gemini 4 Neon `High`)**: 워크트리 커밋 `5e66648fbcae9bf0267c03ee818920243dbed101`(19파일, 미병합·미push). `preparePersonalImageBlob`(GIF 매직바이트·2MB·4096px 검증·원본 프레임 보존·`wsrv.nl` `output=gif&n=-1`), `isLowResolutionFile` GIF 제외, `storage-upload` `.gif`/`.webp` 처리 및 반대 확장자 정리, 개인 이미지 4종(프로필·게임/캐릭터 커스텀·캘린더 배경) `allowGif` 활성화를 구현함(공용 카탈로그·제보·관리자 정적 WebP 유지). `git diff --check`·`tsc`·`lint`·Vitest 90파일 1,218건·`next build`(17/17 + CSP 14 HTML) 통과함. 다음: Step 3 `Claude Opus (High — 도구에서 High 선택)` 🐳 통합 리뷰·로컬 DB 2경로 게이트·병합.
- **2026-11-30 (`R121` 마감 및 `R122` Run 등록 — 사용자 확인 / Orchestrator Gemini 4 Hydrogen `Medium`)**: 사용자가 `R121` Step 3(웹 배포·데스크톱 릴리스·실기기 확인 `121-8`) 완료를 확인해 `R121`을 직전 완료 Run으로 마감하고 `R120` 기록·`R121` Step 1~2 상세를 `handoff-archive.md`로, `R121` 체크리스트를 `to-do-archive.md`로 이관함. 이어서 `R122`(`r122-personal-gif-uploads`, Base `336d9f8`, 🐳) 격리 워크트리를 생성하고 Step 1(`GPT Codex` SQL·Storage) `▶ READY`, Step 2(`Gemini 4 Neon High` 클라이언트), Step 3(`Claude Opus High` 🐳 리뷰·병합)으로 등록함.
- **2026-11-30 (`R121` Step 1 완료 — Gemini 4 Neon `High`)**: 워크트리 커밋 `ebcea6fd62b5931b495885767e7692cd21c04074`(12파일, 미병합·미push). 설정 `[개인/알림]` 2탭(`?tab=notifications`) 및 `open-galaxy-store` 링크 갱신, Tauri 전용 `DesktopResolutionCard` + Rust `get/set_startup_resolution`(`720p`/`900p`, `desktop-prefs.json`), 주차별 지출 `DD(요일)`·`[확정]` 결제 모달·`confirmedScheduleIds` 일정 흐림, `globals.css` `@supports` 캡슐 스크롤바 격리를 구현함. `git diff --check`·`tsc`·`lint`·Vitest 90파일 1,202건·`next build`(17/17 + CSP 14 HTML)·`cargo metadata --locked`·`cargo check`·`cargo test --lib`(3/3) 통과함. 다음: Step 2 `GPT Codex` Reviewer & Rust Gate.
- **2026-11-30 (`R120` 마감 및 `R121` Run 등록 — 사용자 확인 / Orchestrator Gemini 4 Hydrogen `Medium`)**: 사용자가 `R120` Step 4(운영 DB 적용·배포·모바일 실기기 푸시 탭 포그라운드 실행 `120-9`) 완료를 확인해 `R120`을 직전 완료 Run으로 마감하고 `R119` 기록·`R120` Step 1~3 상세를 `handoff-archive.md`로 이관함. 이어서 `R121`(`r121-settings-tauri-weekly-and-scrollbar`, Base `63c0765`) 격리 워크트리를 생성하고 Step 1(`Gemini 4 Neon High` Maker) `▶ READY`, Step 2(`GPT Codex` Reviewer & Rust Gate) `⏳ WAITING`으로 등록함.
- **2026-11-30 (`r120-alerts-feedback-limit-and-sw` Step 3 — Claude Opus `High`)**: 통합 리뷰 `findings`(차단 0건, P3 1·P4 3), 🐳 로컬 DB 2경로 `TESTS.sql` 각 2회 PASS, 산출물 `7b6870d`, `main` 병합 `0ab7a50`(미push). 병합 후 `main` tsc·lint·Vitest 1,189개·build 통과. 다음: 사용자 Step 4(운영 DB 적용·배포·모바일 푸시 탭 확인).
- **2026-11-30 (SQL 마이그레이션 아카이브 지침 개정 및 7일 경과 25건 이관 — Gemini 4 Hydrogen `Medium`, 사용자 승인)**: `sql/README.md`·`chronoledger-sql-migration`·`chronoledger-weekly-doc-audit` 지침에 운영 DB 적용 완료 후 7일 이상 경과한 마이그레이션의 `sql/archive/` 이관 규칙을 반영(`.claude/skills/` 동기화)하고, `2026-11-23` 이전 25개 파일을 `sql/archive/`로 이동 및 확인 쿼리 표를 `sql/archive/README.md`로 분리함(미검증 `MIGRATION_USERS_PROFILE_PRIVACY.sql` 및 최근 7일 이내 16개는 유지).
- **2026-11-30 (`R120` Step 2 완료 — Gemini 4 Hydrogen `Medium`)**: 워크트리 커밋 `2d0af835690191350fd5807ceb91899aba340e83`(미병합·미push). `sw.js` `SHELL_CACHE` v9 및 `notificationclick`(`focus` 선행 → `navigate`·`openWindow` 폴백), `RequestSubmissionModal` KST 1일 3건 잔여 횟수·제출 비활성화, `NotificationSettingsCard` 예산 100% 확정 지출 문구 반영함. Vitest 89파일 1,189건·`tsc`·`lint`·`next build`(17/17 + CSP 14) 통과함. 다음: Step 3 `Claude Opus (High)` 🐳 통합 리뷰·병합.
- **2026-11-30 (`R120-REG` Run 등록 — Claude Sonnet `Medium`, Hydrogen 지정 행 Fallback 1 수행)**: Run `r120-alerts-feedback-limit-and-sw` 등록(워크트리 `.worktrees/r120-alerts-feedback-limit-and-sw`). Step 1 SQL(🐳) `GPT Codex` `▶ READY`, Step 2 클라이언트 `Gemini 4 Hydrogen`, Step 3 리뷰·병합 `Claude Opus`, Step 4 사용자. `SPEC_NEEDED` 경과 기록은 `handoff-archive.md`로 이관함. 후속 `R121`→`R122`→`R116` 재개 순서.
- **2026-11-30 (원격 `R119` 동기화 및 `R120`~`R123` 명세 확정 — Gemini 4 Carbon `High`, Chief Architect)**: 사용자 알림 정리 커밋(`8918706`) 및 원격 `origin/main`(`R119` 완료본) 문서 동기화 병합(`a4e7191`) 후, 질문 카드 7건과 해상도 지정(`720p`/`900p`)으로 제품 결정 `U1`~`U8`을 확정하고 공식 명세 [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md)를 작성함(`src/**`·`src-tauri/**`·`sql/**` 미수정). 홍보용 더미 CSV(`R123`)는 예시 CSV 제공 시까지 보류하고 즉시 구현 10건을 `R120`(알림 주기·예산 확정 100%·건의 1일 3건·SW 클릭 🐳) → `R121`(설정 2탭·Tauri 해상도·주차별 확정/흐림·스크롤바) → `R122`(개인 GIF 2MB 🐳) 3개 Run으로 나누어 `R116`보다 우선 진행함. 다음: `Gemini 4 Hydrogen (Medium)` Orchestrator가 `R120` Run 등록(`▶ READY`).
- **2026-11-30 (신규 요구사항 12건 분류·검토 및 `docs/` 완료 문서 아카이브 정리 — Gemini 4 Hydrogen `Medium`)**: 신규 요구사항 12건 중 사실 확인 1건(④ 자동 확정 `auto_confirm_due_expenses` 동작)을 코드·DB로 확정하고, 설계·제품 결정이 필요한 11건(① 설정 분할·⑫ Tauri 시작 해상도·② GIF 업로드·③ 더미 CSV 생성/삽입·⑤⑥ 주차별 지출 UI/확정 일정 흐림·⑦ 스크롤바 잔여 통일·⑧ 갤럭시 스토어 링크 주간 초기화·⑨ 게임 월 예산 알림 대안·⑩ 모바일 푸시 클릭 수정·⑪ 유저 건의 1일 3건 제한)을 `docs/handoff.md`에 `📐 SPEC_NEEDED`(`Gemini 4 Carbon High`)로 등록함. 또한 완료된 명세·검토 문서 6건을 `docs/archive/`로 이동(`git mv`)하고, `progress.md`·`changelog.md`의 2026-11-12 이전 기록과 `to-do.md` 완료 항목 17건, `handoff.md`의 `r117`·`r118` 상세 기록을 각각 `docs/archive/`로 이관함.
- **2026-11-30 (`R119` 마감 — 사용자 확인 / 문서 마감 — Claude Opus `High`)**: 설치된 PWA에서 `[출석체크 열기]`로 갤럭시 스토어 앱 출석체크 진입, Windows 트레이 숨김·복원·종료·토스트 확인을 사용자가 마쳤다고 알림. Step 7 `DONE`, `R119`를 직전 완료 Run으로 올리고 `R118` 기록과 `R119` 상세 기록을 `handoff-archive.md`로 이관함. `R116` Step 1 `Claude Sonnet` `▶ READY`.
- **2026-11-30 (`R119` Step 6 Iteration 02 완료 — GPT Codex Reviewer)**: 정정된 Base `1f46ff6b` ↔ Target `3360631c` 리뷰 `clean`, artifact `00e7e48`, `main` 병합 `e7b63a8`. 병합 후 tsc·lint·Vitest 89파일 1,187개·build 17/17/CSP 14개 통과함. 다음: 사용자 `main` push 후 PWA 버튼 동작·Windows 트레이/토스트 확인.
- **2026-11-30 (`R119` Step 6 차단 해제 — Claude Opus `High`)**: GPT Codex가 Base SHA 불일치로 Step 6을 차단함. 원인은 Iteration 02 등록 때 Base를 `1f46ff6b` 대신 `1f46ff6c`로 잘못 적은 기록 오류임. 실제 부모 `1f46ff6b850fe707287f54d1c0f4dd62f13924be`로 정정하고 Step 6을 `▶ READY`로 되돌림. 코드·산출물 변경 없음.
- **2026-11-30 (`R119` Step 6 리뷰 차단 — GPT Codex Reviewer)**: handoff 큐 Base `1f46ff6c850fe707287f54d1c0f4dd62f13924be`가 Git에 없고 Target `3360631c7a8ba99d8cf9e66e942b95ed710379f4`의 부모는 `1f46ff6b850fe707287f54d1c0f4dd62f13924be`임을 확인함. 이력으로 리뷰 Base를 임의 결정하지 않고 상태를 `🛑 BLOCKED`로 기록함. 담당자 Base 확인·정정 후 리뷰 재개 필요함.
- **2026-11-30 (`R119` Iteration 02 Maker — Claude Opus `High`, 사용자 지시)**: 실기기에서 저장 주간 링크가 웹 공유 화면에 머무는 문제 확인. 공유 페이지가 `intent://GMPLaunch…`로 앱을 여는데 자동 이동이라 Chrome이 막은 것이 원인(직접 터치 시 앱 출석체크 열림 확인). 명세 A10-R1로 개정하고 브리지를 버튼 터치 방식으로 바꿈, 워크트리 커밋 `3360631`(미병합·미push). Vitest 1,187개·`next build` 통과. 다음: Step 6 `GPT Codex` 리뷰.
- **2026-11-30 (`R119` Step 4 배포 — 사용자 / 기록 — Claude Opus `High`)**: 운영 DB 마이그레이션 적용·확인 쿼리 3개 기대값 일치, `send-notifications` Edge Function 재배포, `main` push, 버전 `0.4.0`·태그 `desktop-v0.4.0` 릴리스를 사용자가 마쳤다고 알림(`origin/main`·태그는 `git fetch`로 확인, Actions 결과는 `gh` 없음으로 미확인). 앞서 `sql/README.md` R119 행을 표 안으로 옮기고 확인 쿼리를 구체화함(`f943ea3`). 남음: 모바일·Windows 실기기 확인.
- **2026-11-30 (`r119-galaxy-attendance-and-tauri-tray` Step 3 리뷰·병합 — Claude Opus `High`)**: 산출물 `3a8f2a5`, `main` 병합 `f53605b`(push 전). P1~P3 없음, 비차단 P4 3건(`R119-REV-001~003`). 🐳 업그레이드·신규 경로 각 migration 2회·`TESTS.sql` 65개 PASS, `cargo check`·`--locked`, Vitest 1,187개·`next build` 통과. 다음: 사용자 Step 4(push·운영 DB·Edge Function 재배포·실기기·데스크톱 릴리스).
- **2026-11-30 (`r119-galaxy-attendance-and-tauri-tray` Step 2 완료 — Gemini 4 Neon `High`)**: 워크트리 커밋 `ea7c384`(14파일, 미병합·미push). `R119-A`(`isMobileClientRuntime`·삼성 공식 도메인 URL 검증·`NotificationBell` 데스크톱 비노출·`/dashboard/open-galaxy-store` 브리지·설정 토글/주간 링크/4단계 컬럼 폴백) 및 `R119-B`(`tauri` `tray-icon`·`CloseToTrayState`·트레이 메뉴/좌클릭 복원·60초 Rust 폴링 이벤트·25초 디바운스·`DashboardLayout` 초기 동기화·데스크톱 OS 알림 설정/테스트 알림) 구현함. `cargo check`·`cargo metadata --locked`·`git diff --check`·`tsc`·`lint`·Vitest 89파일 1,187건·`next build`(17페이지+CSP 14 HTML) 통과함. 다음: Step 3 `Claude Opus (High — 도구에서 High 선택)` 🐳 독립 리뷰·DB/Rust 게이트·병합.
- **2026-11-30 (`r119-galaxy-attendance-and-tauri-tray` Step 1 완료 — GPT Codex Maker)**: Target `4a0a41abe560692f5a862541e992ac81f0ec28cd`. Galaxy Store 출석 알림 SQL·Edge 모바일 전용 전달, 생성 타입·테스트를 추가함. 업그레이드·신규 격리 DB migration 2회 및 전체 `TESTS.sql`, TypeScript·ESLint·Vitest 87파일 1,170건 통과함. 다음: Step 2 `Gemini 4 Neon High` UI·브리지·Tauri 트레이.
- **2026-11-30 (`r119-galaxy-attendance-and-tauri-tray` Run 등록 — Gemini 4 Hydrogen `Medium` Orchestrator)**: Base `e449e8f`에서 격리 워크트리·매니페스트 생성. Step 1 `GPT Codex` 🐳(SQL·Edge Function) `▶ READY`, Step 2 `Gemini 4 Neon High`(UI·브리지·Tauri 트레이), Step 3 `Claude Opus High` 🐳(리뷰·DB·Rust 게이트), Step 4 사용자 순차 배정함. `R117`은 `handoff-archive.md`로 이관하고 `R118`을 직전 완료 Run으로 마감함.
- **2026-11-30 (`R119` 명세 확정 — Gemini 4 Carbon `High`, Chief Architect)**: 질문 카드 2회(U1~U6)로 갤럭시 스토어 출석체크 모바일 전용 알림(기본 `OFF`, 주간 삼성 공식 링크 설정·`/dashboard/open-galaxy-store` 브리지, 서버·클라이언트 비모바일 제외) 및 Tauri 시스템 트레이 상주·OS 알림 설정/테스트 발송 명세 [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md)를 확정함(`src/**`·`sql/**` 미수정). 대기 중인 `R116`보다 `R119`를 먼저 진행함. 다음: `Gemini 4 Hydrogen (Medium)` Orchestrator가 Run 등록·워크트리 생성·모델 배정(`▶ READY`).
- **2026-11-30 (갤럭시 스토어 출석체크 알림·Tauri 앱 내 푸시 알림 검토 요구 접수 — Gemini 4 Hydrogen `Medium`)**: 신규 알림 SQL·설정 UI·Tauri OS 알림 아키텍처 판단이 필요해 `docs/handoff.md`에 `📐 SPEC_NEEDED`로 등록하고 `Gemini 4 Carbon (High)`에 설계를 이관함.
- **2026-11-29 (`R118` Step 4 완료 — 사용자 / 기록 — Gemini 4 Hydrogen `Medium`)**: 사용자가 Step 4 완료를 확인해 `R118` Step 4를 `✅ DONE`으로 기록하고, 대기 중이던 `R116` Step 1(`Claude Sonnet Medium`)을 `▶ READY`로 전환함.
- **2026-11-27 (`desktop-v0.3.3` 릴리스 준비 — Claude Sonnet `Medium`, `main` 직접 수정)**: 버전을 `0.3.3`으로 올림(`package.json`·`package-lock.json`·`Cargo.toml`·`Cargo.lock` 앱 항목). `R118` 포함 릴리스용이며 태그 `desktop-v0.3.3` 생성·push는 사용자가 함.
- **2026-11-27 (`R118` 운영 DB 적용 확인 — 사용자 / 기록 — Claude Sonnet `Medium`)**: 사용자가 `MIGRATION_R118_EXPENSE_D1_SUMMARY.sql` 운영 적용·검증을 마쳤다고 알려 Step 4를 `IN_PROGRESS`로 갱신함. 빌드 릴리스·화면 확인 후 Run을 닫고 `R116`을 재개함.
- **2026-11-27 (`r118-payment-notification-popup` Step 3 — Claude Sonnet `Medium`, 독립 리뷰어)**: 정적 리뷰 clean(`R118-REV-001` 해소 확인), 🐳 업그레이드·신규 두 경로 migration 2회·`TESTS.sql` 64 PASS, tsc·lint·Vitest 1,169건·build 통과 후 `main` 병합 `df6af75`. 실화면 미확인. 다음: 사용자 Step 4(운영 DB 적용·배포·화면 확인).
- **2026-11-27 (`r118-payment-notification-popup` Step 2 Iteration 02 — GPT Codex, Copilot Fallback)**: 월간 리포트 팝업의 1,000행 제한 누락을 날짜·ID 정렬 페이지 조회와 회귀 테스트로 수정함(`af624ea`, 미병합·미push). tsc·lint·Vitest 87파일 1,169개·`next build`·diff 검사 통과함. 다음: 독립 리뷰와 실화면 확인(Step 3).
- **2026-11-27 (`r118-payment-notification-popup` Step 2 — Claude Sonnet `Medium`)**: 워크트리 커밋 `1c74e41`(미병합·미push). 알림함에서 결제 예정 알림·월간 리포트 알림 클릭 시 그 자리 팝업(읽기 전용), 월간 카테고리 전달 비교 막대, 지출 페이지 일별 누적 확정 지출 꺾은선 추가함. tsc·lint·Vitest 1,168개 통과, `next build` 통과(워크트리에 `.env.local` 복사 후), 실화면 미확인. 다음: GPT Codex Reviewer(Step 3).
- **2026-11-27 (`r118-payment-notification-popup` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `959c8c8`(미병합·미push). 전날 결제 예정 알림을 사용자·결제일당 `내일 결제 예정 N건` 1건으로 바꿈(`enqueue_daily_notifications()` 3번 절만). 🐳 업그레이드·신규 경로 각 migration 2회·`TESTS.sql` 64개 PASS, 변이 FAIL 확인, Vitest 1,152개 통과. 다음: Step 2 `Claude Sonnet` UI.
- **2026-11-27 (`r118-payment-notification-popup` Run 등록 — GPT Codex Orchestrator)**: Base `bbf5114`에서 전용 worktree·manifest를 생성함. Step 1 Claude Opus `High` SQL `▶ READY`, Step 2 Claude Sonnet `Medium` UI, Step 3 GPT Codex Reviewer, Step 4 사용자로 순차 배정함. R116은 R118 Step 4까지 대기함.
- **2026-11-27 (`R118` 명세 확정 — Claude Opus `High`, Chief Architect Fallback 1)**: 질문 카드 4건으로 결제 알림·리포트 차트·알림 팝업 결정을 받아 [`docs/archive/r118-payment-notification-report-popup-spec.md`](archive/r118-payment-notification-report-popup-spec.md) 작성함(SQL은 `enqueue_daily_notifications()` 3번 절만, 나머지 클라이언트). `src/**`·`sql/**` 미수정. 다음: GPT Codex Orchestrator가 Run 등록·`R116`과 순서 결정.
- **2026-11-27 (추가 결제 알림·월간 그래프·대시보드 팝업 요구 접수)**: 기존 R107-B/R114 결정과 여러 모듈에 걸친 변경으로 `SPEC_NEEDED` 등록함. Gemini 공용 한도 소진으로 Claude Opus `High`에 설계 판단을 이관하고, R116은 명세 확정까지 대기함. Run은 아직 등록하지 않음.
- **2026-11-27 (`desktop-v0.3.2` 릴리스 실패 원인 수정 — Claude Sonnet `Medium`, `main` 직접 수정)**: 사용자가 버전을 올리지 않은 채 태그 `desktop-v0.3.2`만 push해 `Desktop release` 워크플로 버전 일치 검사(태그·`package.json`·`Cargo.toml`)가 실패함. 버전을 `0.3.2`로 올림. 사용자가 원격 태그를 지우고 `main` push 후 태그를 다시 만들어 push해야 함(미수행).
- **2026-11-27 (종료 일정 사이드바 흐리게 표시 확대 — Claude Sonnet `Medium`, `main` 직접 수정, 사용자 결정 B)**: 우측 사이드바(`hero-sidebar.tsx`)가 현재 시각 기준으로 이미 종료된 일정은 선택한 날짜와 무관하게 흐리게(`opacity-60`) 표시하도록 바꿈. 배지는 오늘 선택 시에만 `종료`, 과거 날짜 선택 시 `D+n` 유지, 진행 중 일정은 밝게 둠. `r85-schedule-time-design.md` 결정 문구를 개정하고 Vitest 2건(종료 일정 과거 날짜 흐림·진행 중 일정 비흐림)으로 갱신함. 배포 후 화면 확인 필요.
- **2026-11-27 (`desktop-v0.3.1` 설치본 확인 완료 — 사용자 / 기록 — Claude Sonnet `Medium`)**: 설치본 업데이트 배너와 창 크기(16:9) 실기기 확인을 사용자가 마쳤다고 알려 `handoff.md` `R110` 행에 반영함.
- **2026-11-27 (`desktop-v0.3.1` 릴리스 완료 — 사용자 / 기록 — Claude Sonnet `Medium`)**: 사용자가 `main` push·태그 `desktop-v0.3.1` push·릴리스를 마쳤다고 알려 `changelog.md`·`handoff.md` `R110` 행에 반영함. 기본 창 1600×900(16:9)·최소 960×540·가운데 배치가 이 릴리스에 포함됨. 설치본 업데이트 배너와 창 크기 실기기 확인 결과는 별도 기록 없음.
- **2026-11-27 (`R117` 운영 확인 완료 — 사용자 / 문서 마감 — Claude Sonnet `Medium`)**: 운영 DB 적용·배포·3축 화면 확인을 사용자가 마쳤다고 알려 Step 3을 `DONE`으로 기록하고 `R117` 직전 완료 Run 기록 교체·상세 기록 아카이브 이관함. `R116` Step 1을 `▶ READY`로 되돌림. 직전 안내에서 큐를 다시 읽지 않고 `R117` Step 1을 `READY`라고 잘못 안내함(스킬 closeout §3 위반) — 이후 안내 전 항상 큐를 재확인함.
- **2026-11-27 (`desktop-v0.3.1` 릴리스 준비 — Claude Sonnet `Medium`, `main` 직접 수정)**: 버전을 `0.3.1`로 올림(`package.json`·`package-lock.json`·`Cargo.toml`·`Cargo.lock`)하고 `changelog.md`에 기재함. 사용자가 `main` push 후 태그 `desktop-v0.3.1`을 push해야 릴리스가 만들어짐(미수행). 직전 창 크기 변경(`9bbf449`)이 이 릴리스에 포함됨.
- **2026-11-27 (Tauri 기본 창 크기 16:9 — Claude Sonnet `Medium`, `main` 직접 수정)**: `src-tauri/tauri.conf.json` 창 기본 크기를 1280×800에서 1600×900(16:9)으로 바꾸고 최소 크기 960×540·시작 시 가운데 배치를 추가함. 창 크기 저장 플러그인이 없어 리사이즈해도 다음 실행은 항상 이 크기로 시작함. 리사이즈 중 비율 고정은 Tauri v2에 기능이 없어 넣지 않음. 데스크톱 앱 빌드·실행 확인은 안 함(이 PC에 Rust 없음, 사용자 `tauri dev` 확인 필요).
- **2026-11-27 (데스크톱 `desktop-v0.3.0` 릴리스 — Claude Opus `High`, 사용자 요청)**: `main` push(`8bad5c0`) 후 버전 0.3.0 커밋 `e7c4dc1`·태그 push. 새 기능이 여럿이라 패치 대신 0.3.0으로 올림. `cargo metadata --locked` 통과, Actions `Desktop release` 성공, 설치 파일·서명·`latest.json`(0.3.0) 게시 확인. 남음: 설치본에서 업데이트 배너·자동 업데이트 실제 확인(사용자).
- **2026-11-27 (`R117` 후속 필터 칩 토글 — Claude Opus `High`, 사용자 요청·`main` 직접 `aebb7dc`)**: 캐릭터 필터의 보유 여부·희귀도·분류 축 칩을 다시 누르면 `전체`로 돌아가게 함. 필터 막대 테스트 1건 추가, `tsc`·`lint`·Vitest 1,151개 통과. dev 서버 종료 후 `next build` 16/16 통과. 사용자가 dev 서버 화면에서 정상 동작 확인함(2026-11-27). 남음: push(웹 배포).
- **2026-11-27 (`r117-classification-axes-3` Step 2 Iteration 02 — GPT Codex)**: 재리뷰 `clean`, artifact `a3f7c55`, `main` 병합 `065fe4a`. 업그레이드·신규 격리 DB 각 migration 2회 및 `TESTS.sql` 63개 블록 PASS, main tsc·lint·Vitest 1,150개·build 통과함. 다음: 사용자 운영 적용·3축 화면 확인임.
- **2026-11-27 (`r117-classification-axes-3` Step 1 Iteration 02 — Claude Opus `High`)**: `R117-REV-001`·`002` 보완, 워크트리 커밋 `3c8168e`(미병합·미push). 요청 모달 3축 필수·제출 테스트 추가(2축 자르기 변이 FAIL 확인), R52 명세 관리자 표·모달·요청 폼에 세 번째 축 추가. Vitest 1,150개 통과. 다음: Step 2 `GPT Codex` 재리뷰.
- **2026-11-27 (`r117-classification-axes-3` Step 2 Iteration 01 — GPT Codex)**: 격리 DB 업그레이드·신규 설치 각 migration 2회와 R117-01 테스트 통과함. tsc·lint·Vitest 1,149개·build 통과. P3 2건(요청 모달 3축 Vitest 누락, R52 현재 UI 명세의 class3 누락)으로 병합 보류함. 다음: Claude Opus `High` 수정임.
- **2026-11-27 (`r117-classification-axes-3` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `c5c5a1c`(미병합·미push). 캐릭터 분류 축 상한을 2개에서 3개로 바꿈(DB 검증 함수·관리자 템플릿 폼·정규화 함수, `R13`·`R52` 명세). 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 63개 PASS, 변이 2건 FAIL, Vitest 1,149개·`build` 통과. 실제 화면 레이아웃은 미확인. 다음: Step 2 `GPT Codex`.
- **2026-11-27 (`R117` Run 등록 — Claude Sonnet `Medium`)**: 사용자 요청으로 `R116`보다 먼저 캐릭터 분류 축 최대 2개 → 3개 확대 Run `r117-classification-axes-3`(Base `123a70b`, 🐳)을 등록하고 Step 1(`Claude Opus`) `▶ READY`로 함. `R116` Step 1은 `⏳ WAITING`으로 돌려 `R117` 뒤에 재개함.
- **2026-11-27 (`R116` Run 등록 — Claude Sonnet `Medium`)**: Run `r116-public-game-pages`(Base `442fb69`, DB 변경 없음) 워크트리 생성·Step 1(`Claude Sonnet`) `▶ READY` 등록함. `R113`~`R116` 4종 중 마지막 Run임.
- **2026-11-27 (`R115` 운영 적용·실사용 확인 완료 — 사용자 / 문서 마감 — Claude Sonnet `Medium`)**: 운영 DB 적용·배포 후 더미 CSV(자체 형식·일반 EUC-KR)로 미리보기·가져오기 5건·취소를 확인함. 총자산·지갑·포인트는 전후 동일, 예상 지출만 가져온 확정 기록만큼 변동(I16 설계). `R115` 직전 완료 Run 기록 교체·아카이브 이관함. 다음 Run `R116` 등록.
- **2026-11-26 (`r115-csv-import` Step 2 Iteration 02 — GPT Codex)**: Maker 수정 재리뷰 `clean`, artifact `4f16282`, `main` 병합 `35f4461`. 격리 DB 업그레이드·신규 설치 각 migration 2회 및 R115-01~03 통과, 병합 후 tsc·lint·Vitest 1,146개·build 통과함. 다음: 사용자 운영 DB 적용·실제 CSV 가져오기와 취소 확인임.
- **2026-11-26 (`r115-csv-import` Step 1 Iteration 02 — Claude Opus `High`)**: `R115-REV-001`·`002` 수정, 워크트리 커밋 `a01d312`(미병합·미push). 배치 취소 조건에 정가=실결제액 추가·정가 편집 행 유지 테스트, `TESTS.sql` echo 경고 제거. 🐳 로컬 2경로 62개 PASS·경고 0건, 변이 FAIL 확인. 다음: Step 2 `GPT Codex` 재리뷰.
- **2026-11-26 (`r115-csv-import` Step 2 Iteration 01 — GPT Codex)**: artifact `db1997d` 작성·스키마 검증함. 정적 리뷰 P2 1건(가져온 금액 편집 행을 취소 RPC가 지울 수 있음), P4 1건(psql 테스트 출력 경고) 발견해 병합 보류함. 격리 업그레이드·신규 DB SQL 테스트, tsc·lint·Vitest 1,146개·build 통과함. 다음: Claude Opus `High`가 수정함.
- **2026-11-26 (`r115-csv-import` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `b8aa935`(미병합·미push). 확정 지출 가져오기 RPC 2종(`import_confirmed_expenses`·`delete_import_batch`, 가져온 행은 `WALLET`·자산 미차감·포인트 0), CSV 파서·해석 로직, 지출 페이지 `CSV 가져오기` 단계형 모달 구현. 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 62개 PASS, 변이 2건 FAIL 확인, Vitest 1,146개·`build` 통과. 다음: Step 2 `GPT Codex`.
- **2026-11-26 (`R114` 문서 마감·`R115` Run 등록 — Claude Sonnet `Medium`)**: `R114` 직전 완료 Run 기록을 교체하고 Step 상세 기록을 `handoff-archive.md`로 이관함. Run `r115-csv-import`(Base `a04237f`, 🐳) 워크트리 생성·Step 1(`Claude Opus`) `▶ READY` 등록함. 다음 Run `R116`은 `R115` 마감 뒤 등록함.
- **2026-11-26 (`R114` 운영 적용·실기기 확인 완료 — 사용자)**: 운영 DB `MIGRATION_R114_GAME_BUDGETS.sql` 적용, README 확인 쿼리 3종 확인, 배포 후 지출 페이지 "게임별 예산" 목록(사용량/한도·진행 막대·초과 경고색) 확인함. 남음: 80%·100% 알림·월간 리포트 수신 확인(선택), `R114` 문서 마감·`R115` 등록.
- **2026-11-26 (`r114-game-budgets` Step 2 Iteration 02 — GPT Codex)**: Base `85d8adcb` ↔ Target `f577f6d5` 정적 재리뷰 `clean`, artifact `e47928f` 검증 후 `main` 병합 `b161592`. 격리 DB 업그레이드·신규 경로 각 migration 2회 및 R114-01/02·rollback 통과, 병합 후 tsc·lint·Vitest 1,122개·build 통과함. 다음: 사용자 운영 DB 적용·확인 쿼리·배포·예산 UI 및 알림 확인임.
- **2026-11-26 (`r114-game-budgets` Step 1 Iteration 02 — Claude Opus `High`)**: `R114-REV-001` 수정, 워크트리 커밋 `f577f6d`(미병합·미push). 지출 페이지가 지출을 1,000행 단위 `.range()`로 끝까지 읽고, 실패 시 일부만 반영하지 않음. 2페이지 행을 합산하는 테스트 추가(수정 전 `FAIL` 확인). Vitest 1,122개·`build` 통과. 다음: Step 2 `GPT Codex` 재리뷰.
- **2026-11-26 (`r114-game-budgets` Step 2 Iteration 01 — GPT Codex)**: 정적 리뷰 P2 1건(`R114-REV-001`: 지출 단일 조회가 1,000행 상한에서 잘려 게임별 예산 사용액 누락 가능), artifact `b8e3f62`. 업그레이드·신규 로컬 DB 양 경로 migration 2회·SQL 테스트 통과, tsc·lint·Vitest 1,121개·build 통과. 다음: Claude Opus가 페이지네이션 수정 후 Codex 재리뷰.
- **2026-11-26 (`r114-game-budgets` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `692ea97`(미병합·미push). 게임별 월 예산(`user_games.monthly_budget`)·80%/100% 알림·월간 리포트 SQL, `calculateGameBudgetUsage`, 게임 카드 예산 모달·지출 페이지 게임별 예산 목록·설정 토글 2개·미적용 폴백 구현. 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 59개 PASS, Vitest 1,121개·`build` 통과. 다음: Step 2 `GPT Codex`.
- **2026-11-26 (`R114` Run 등록·`T1`~`T4` 예약 행 정리 — Claude Sonnet `Medium`)**: Run `r114-game-budgets` 워크트리(Base `85d8adc`) 생성·Step 1(`Claude Opus`, 🐳) `▶ READY` 등록, `T1`~`T4` 예약 행을 완료·종료로 갱신하고 참조를 아카이브로 바꿈. 이 PC는 Docker 엔진이 꺼져 있어 Step 1 시작 전 Docker Desktop 실행 필요함.
- **2026-11-26 (`r113-data-export` 마감 — 사용자 확인·Claude Opus `High`)**: 사용자가 웹·Windows 설치본에서 내보내기 3종 저장·열기를 확인함(113-7). 피드백에 따라 지출·수익 CSV를 날짜순(같으면 생성시각·ID)으로 정렬하도록 `main`에서 바로 고침(`e0e3f84`, Vitest 1,110개·`build` 통과). 다음: `R114` Run 등록(사용자 지목 시).
- **2026-11-26 (`r113-data-export` Step 2 — Claude Opus `High`, GPT Codex 대체)**: Codex가 멈춘 빌드·스키마 검증을 이어받음. 워크트리 자체 `node_modules`로 `next build` 16/16 통과(EPERM 재현 안 됨), 산출물 스키마 검증 통과, `test.json` 갱신 `bb4a898`, `main` 병합 `7f2e4d9`, 병합 후 재검증 통과. 새 중간 기록 규칙대로 산출물 커밋·병합 직후 큐를 먼저 갱신함. 다음: 사용자 Step 3 저장 확인(113-7).
- **2026-11-26 (`r113-data-export` Step 2 Iteration 02 — GPT Codex)**: R113-REV-001 수정 확인, 정적 리뷰 `clean`; 산출물 `70e0ad3`. tsc·lint·Vitest 1,109개 통과. `next build` 2회 `.next/types/app` EPERM, 스키마 검증 Python `jsonschema` 모듈 부재로 병합 보류함. 다음: 검증 가능한 환경에서 재실행 후 병합 여부 결정.
- **2026-11-26 (GitHub Actions CI 실패 수정 — Claude Sonnet `Medium`, `main` 직접 수정)**: CI 4회 연속 실패의 재현 원인 2건을 확정함. ① CI가 `.nvmrc`(Node 20)를 써서 Vitest 5·jsdom 30이 로드되지 않음 → `ci.yml`을 `node-version: 24`로 고정(`.nvmrc`는 Cloudflare 빌드용이라 유지). ② CI 더미 `NEXT_PUBLIC_SUPABASE_URL` 때문에 `admin/page.test.tsx` 5건 실패 → 테스트에서 `vi.stubEnv`로 고정. Node 24+CI 환경변수로 `tsc`·`lint`·Vitest 79파일 1,088개·`build` 통과 확인함. 실제 Actions 로그는 못 읽어 push 후 재실행 확인 필요함.
- **2026-11-26 (`r113-data-export` Step 2 Iteration 01 — GPT Codex)**: Base `57c7664` ↔ Target `773af37` 정적 리뷰 P2 1건(`R113-REV-001`: 다운로드 직후 Blob URL 동기 해제) 기록, 산출물 커밋 `aebb385`. TypeScript·lint·Vitest 82파일/1,109개·더미 공개 Supabase 환경값을 쓴 `next build` 통과. 다음: Step 1 Iteration 02 `Claude Sonnet (Medium)` 수정.
- **2026-11-26 (`r113-data-export` Step 1 — Claude Sonnet `Medium`)**: 설정 페이지 데이터 내보내기(JSON 전체 백업·지출/수익 CSV) 구현, 워크트리 `773af37`(미병합·미push). `tsc`·lint·Vitest 1109개(신규 25)·`next build` 통과, 설치본 저장 확인은 사용자 Step 3. 다음: Step 2 `GPT Codex` 리뷰 `▶ READY`.
- **2026-11-26 (`R113`~`R116` 기능 4종 명세 — Claude Opus `High`, Carbon Fallback 1)**: 질문 카드로 사용자 결정 8건 확정 후 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) 작성(결정표·인수 기준·모델 배정 권고). 가져온 지출은 환불 RPC 원장 왜곡을 막으려 `WALLET`·자산 미차감으로 고정함. 다음: `R113-REG` Run 등록 `Claude Sonnet (Medium)`(Hydrogen 대체) `▶ READY`.
- **2026-11-26 (기능 후보 4종 상세 명세 요청 접수)**: 외부 캘린더 구독을 제외한 데이터 내보내기·백업, 게임별 예산·월간 리포트, 공개 게임 일정 페이지·사이트맵, CSV 가져오기 명세 요청을 접수함. 재무·원장 동작, 개인 데이터 처리, 공개 범위 및 정적 페이지 갱신 정책 결정이 필요해 `📐 SPEC_NEEDED`로 에스컬레이션함. `docs/handoff.md`에 열린 질문과 관련 문서를 기록함. Gemini 한도 소진으로 Claude Opus (`High`)가 명세 담당 Fallback 1이며, 명세 확정 전 구현 Run·수용 기준은 등록하지 않음.
- **2026-11-26 (`to-do.md` 미이관 원인 정리 — Claude Opus)**: 원인은 closeout 단계표에 이관 시점이 없음, 주간 감사 예약 미등록, `남음`이 섞인 완료 항목 3가지임. 완료 항목 114개를 `to-do-archive.md`로 이관(`a322c24`, 306줄 → 117줄, 열린 하위 항목·`남음` 9개는 유지), closeout Skill에 "체크한 단계에서 바로 이관·남은 사용자 확인은 열린 하위 항목" 규칙 추가(`addd1ea`), 주간 감사를 이 PC Claude 앱 예약 작업(매주 월 09:00)으로 등록함.
- **2026-11-26 (콘솔 오류·경고 정리 — Claude Opus `High`, 사용자 지시)**: 배포 후 콘솔의 Storage 400(커스텀 아이콘 없는 게임마다 다운로드 시도)과 `apple-mobile-web-app-capable` 경고를 정리함. 폴더 목록 선조회·표준 메타 태그 추가, Vitest 4건 추가(1,088개 통과)·tsc·lint·빌드 통과, 게스트 화면 경고 소멸 확인. 로그인 상태 아이콘 표시·400 소멸은 배포 후 확인 필요(미검증).
- **2026-11-26 (`R111` 운영 DB 적용 — 사용자)**: 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(`TESTS.sql`은 미실행). 사용자 지시로 로컬 DB 통과 전 `main`에 커밋함. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포(CSP·CI·설정 닉네임 20자 제한), 데스크톱 CSP 확인.
- **2026-11-26 (보안·경쟁력 검토 및 `R111` 보안 상위 3건 — Claude Opus `High`, 사용자 직접 지시)**: 분석 문서 [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) 작성. S1 `users` 본인 행 SELECT·가입 닉네임 이메일 미사용·닉네임 CHECK(`MIGRATION_USERS_PROFILE_PRIVACY.sql`, `TESTS.sql` `PRIV-01`), S2 해시 기반 CSP 메타 주입·HSTS·Permissions-Policy, S3 CI 워크플로 구현(`main` 작업 트리, 미커밋). `tsc`·lint·`npm run build`·로컬 정적 서빙 CSP 브라우저 확인 통과. 🐳 로컬 DB는 Docker 없음으로 미실행. 검증 중 데스크톱 AI 업스케일러 로드 실패(F5) 발견. 남음: 로컬 DB 실행·운영 적용·데스크톱 확인(`R111` 하위 항목).
- **2026-11-26 (`r110-desktop-auto-update` Step 4 마감 — Claude Sonnet `Medium`)**: 릴리스 Actions 실패 2건 해결(`plugin-deep-link` npm↔crate minor 불일치 `f33e067`, Codespaces secrets → Repository secrets 재등록). `desktop-v0.2.0`→`0.2.1` 자동 업데이트를 사용자가 실기기에서 확인함. 프로젝트 아이콘 적용(`b8a35ac`)·둥근 사각형 투명 모서리(`76eb703`)·버전 `0.2.2`(`b216980`)는 `main` 커밋, 배포(push·태그)는 사용자 수행 예정. Run 기록을 handoff에서 마감하고 `p4-followups-r107c-r109-r75`를 아카이브로 이관함.
- **2026-11-26 (`r110-desktop-auto-update` Step 2·3 마감 — Claude Sonnet `Medium`)**: Step 2 배너·래퍼(`29e94da`, Vitest 8개) 구현 후, Step 3은 Codex 정적 리뷰 `clean`·한도 소진으로 중단되자 Sonnet이 이어받아 Target `4030220` 재검증(tsc·Vitest 1084개·`next build` 통과, 앞선 `EPERM`은 샌드박스 권한 문제) 후 산출물 `05f4d8e`, `main` 병합 `a83503a`(미push). 병합 후 `main` 재검증 통과. 남음: 사용자 Step 4(태그 push·실기기 업데이트 확인).
- **2026-11-26 (`r110-desktop-auto-update` Step 3 — GPT Codex)**: 정적 리뷰 `clean`, `tsc`·lint·배너 테스트 8개·`cargo check` 통과. 전체 Vitest는 기존 대시보드 테스트 1건 실패, `next build`는 `.next` 디렉터리 생성 `EPERM`으로 실패해 산출물 `46dd615` 기록 후 병합 보류함. 원인 해소 후 재검증 필요.
- **2026-11-26 (`r110-desktop-auto-update` Step 1 — Claude Opus)**: updater·process 플러그인, NSIS 업데이트 번들·`pubkey`·endpoint, 앱 버전 0.2.0, 릴리스 워크플로(`desktop-v*`, 버전 일치 검사, `tauri-action@v1.0.0`) 구현, 워크트리 `2003475`(`cargo check`·tsc·lint·Vitest 1076개 통과, 서명 빌드·Actions 실행은 Step 4에서 확인). Step 2(`Claude Sonnet (Medium)`, 배너·래퍼) `▶ READY`.
- **2026-11-26 (`R110-REG` Run 등록 — Claude Sonnet `Medium`, Hydrogen 대체)**: Run `r110-desktop-auto-update` 등록(워크트리 `.worktrees/r110-desktop-auto-update`, Base `9096cd1`). Gemini 한도 소진으로 Step 1 `Claude Opus (High)`, Step 2 `Claude Sonnet (Medium)`, Step 3 `GPT Codex`로 배정함. 사용자 Step U0(서명 키·Secrets 준비) 대기, Step 1은 U0 완료 후 `▶ READY`.
- **2026-11-26 (`R110-SPEC` 명세 — Claude Opus, Carbon Fallback 1)**: Tauri 데스크톱 자동 업데이트 명세 [`docs/archive/r110-desktop-auto-update-spec.md`](archive/r110-desktop-auto-update-spec.md) 작성(결정 `U1`~`U14`, Step U0·1~4 인수 기준, 모델 배정 권고). Run 등록(`R110-REG`, `Gemini 4 Hydrogen`) `▶ READY`, 사용자 Step U0 선행 필요.
- **2026-11-26 (협업 규칙 — 단계별 중간 기록 도입, Claude Opus `High`)**: Carbon이 `main` 병합 직후 쿼터 소진으로 큐 기록 없이 끊긴 일을 계기로 handoff 스킬 §1에 중간 기록 단계를 추가함(메이커 구현 커밋·리뷰어 산출물 커밋·`main` 병합 직후 해당 행 상태를 바꿔 `docs/handoff.md`만 바로 커밋). 강제 종료 복구는 `🔄 IN_PROGRESS (...)` 메모부터 이어받고, §3 비상 인수인계는 한도가 미리 보일 때만 쓰는 계획된 인수인계로 낮춤. 리뷰어·메이커 스킬, `collaboration.md` §4, `CLAUDE.md` 문구 반영, `Sync-Skills.ps1 -Check` 일치 확인.
- **2026-11-26 (`p4-followups-r107c-r109-r75` Step 3·4 — Gemini 4 Carbon `High` 리뷰·병합, Claude Opus `High` 마감 대체)**: 리뷰 `clean`·🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 56개 PASS, 산출물 `524cb2a`, `main` 병합 `ac752b6`(Carbon 토큰 소진으로 병합 직후 종료). Opus가 병합 후 `main` 재검증(`tsc`·`lint`·Vitest 1,076개·`build`)과 문서 마감 수행함. `R107C-REV-002` 운영 DB 적용·검증 완료(사용자). 남음: `main` push 배포.
- **2026-11-26 (`p4-followups-r107c-r109-r75` Step 2 — Claude Opus `High`)**: 워크트리 커밋 `66d4547`(미병합·미push). `R107C-REV-002` `chk_expense_auto_confirmed_status` 마이그레이션(위반 행 있으면 `NOT VALID`)·`SCHEMA.sql`·README, `R75-REV-001` R64 음성 테스트를 트리거·CHECK 방어선별로 분리. 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 56개 PASS, `tsc`·`lint`·Vitest 1,076개 통과. 다음: Step 3 `Gemini 4 Carbon (High)`.
- **2026-11-26 (`p4-followups-r107c-r109-r75` Step 1 — Claude Sonnet `Medium`, Hydrogen 대체)**: 워크트리 커밋 `1c04860`(미병합·미push). `R109-REV-003` 배지 재조회, `R107C-REV-001` 구독 수정 시 `payment_method`·`point_platform` 동기화 및 Vitest 2건 추가, `tsc`·`lint`·Vitest 1,076개 통과. 다음: Step 2 `Claude Opus (High)`(🐳).
- **2026-11-26 (`r75-r64-tests-readme` Step 2 — Claude Sonnet `Medium`)**: Base `2d4317b` ↔ Target `d35bf3c` 정적 리뷰(P4 2건 비차단: `R75-REV-001·002`)·🐳 로컬 신규 스키마 `TESTS.sql` 2회 54개 PASS, 산출물 `7e4e989`, `main` 병합 `35d43b6`(미push) 및 문서 마감함. 운영 DB 작업 없음.
- **2026-11-26 (`r75-r64-tests-readme` Step 1 — Gemini 4 Neon `High`)**: 워크트리 커밋 `d35bf3c`(미병합·미push). `sql/tests/TESTS.sql` R64·R80 블록에 명세 §7 시나리오(관리자 INSERT·UPSERT `updated_at` 갱신·DELETE, 일반 사용자·`user_metadata` 스푸핑·`anon` 쓰기 거부, 승인 게임 조회·`games_status_check`+RLS 정책 검증, non-WebP·`https://`·20,001자·잘못된 `axis_key`·빈 옵션·없는 축/옵션 `23514` 메시지 단위 검증, 순서 변경 유지·옵션/축 제거·게임 삭제 CASCADE) 보강 및 `sql/README.md` R64 행 upsert 안내 추가. 🐳 로컬 DB `TESTS.sql` 54개 PASS·R64+R80 재실행 멱등·확인 쿼리 4종·`git diff --check`·`tsc`·`lint` 통과. 다음: Step 2 `Claude Sonnet (Medium)` 🐳 리뷰·병합.
- **2026-11-26 (`R107-C` 운영 DB 적용 및 확인 쿼리 검증 완료 — 사용자)**: `MIGRATION_R107C_AUTO_CONFIRM.sql` 운영 적용, README 확인 쿼리 3종(컬럼 3행·제약 `1, true`·함수 권한) 기대값 일치 확인함. 남음: 앱 배포(`main` push)·구독 모달 `자동 확정` 동작 1회 확인(사용자).
- **2026-11-26 (`r107c-auto-confirm` Step 4 — Claude Sonnet `Medium`, Hydrogen 대체)**: `p4-followups-r108-r109` 기록과 `R107-C` Step 1~3 상세 기록을 `handoff-archive.md`로 이관하고 `handoff.md` 마감함(`main` 병합 `9268bf0`). 남음: 운영 DB `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 → 배포(사용자).
- **2026-11-26 (`r107c-auto-confirm` Step 3 — Gemini 4 Carbon `High`)**: Base `3a9e313` ↔ Target `451ab5e` 통합 정적 리뷰(차단 0건, 비차단 P4 2건: `R107C-REV-001·002`)·🐳 로컬 Supabase 업그레이드/신규 설치 2경로 각 2회 멱등·확인 쿼리 3종·`TESTS.sql` 54개 블록 PASS·`C-5` 2세션 병렬 3종·`tsc`·`lint`·Vitest 78파일/1,074개·`next build`(16페이지) 통과, 산출물 `f8d9aed`, `main` 병합 `9268bf0`(미push). 다음: Step 4 `Gemini 4 Hydrogen (Medium)` 아카이브 마감 및 운영 적용 안내 `▶ READY`.
- **2026-11-26 (`r107c-auto-confirm` Step 2 — Gemini 4 Hydrogen `Medium`)**: 워크트리 커밋 `451ab5e4292534fc0f5165fceb4bf9875af06a8b`(7파일, 미병합·미push). 구독 모달 스토어 결제수단/`auto_confirm` 토글·미적용 폴백, 지출 목록/상세 `'자동 확정'` 배지·별도 조회(D15), `expense-detail-modal` 환불 시 클라이언트 롤백 호출 제거, `restore_cancelled_expense` `23505` 안내 및 테스트(`C-4` 월 경계·`C-11`) 보강. `git diff --check`·`tsc`·`lint`·Vitest 78파일/1,074개 통과. Step 3(**Gemini 4 Carbon `High`**, 🐳) `▶ READY`.
- **2026-11-26 (`r107c-auto-confirm` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `1094f84`(미병합·미push). `MIGRATION_R107C_AUTO_CONFIRM.sql` 신설(템플릿 `auto_confirm`·결제 core 추출·`auto_confirm_due_expenses`·일 배치 2단계·`INTERVAL_30` 환불 롤백 원자화·`EXPENSE_AUTO_CONFIRMED`) 및 `SCHEMA.sql`·README·`TESTS.sql`·타입 반영. 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 54개 PASS·2세션 병렬 3종, `tsc`·`lint`·Vitest 1,068개 통과. 다음: Step 2 `Gemini 4 Hydrogen (Medium)`.
- **2026-11-26 (수동 검증 항목 완료 기록 — 사용자 확인, Claude Sonnet `Medium` 문서 반영)**: `to-do.md`의 실환경 수동 검증 항목(배포 환경 anon RLS·스크린리더·OAuth 왕복, UI 키보드/스크린리더·대비, Cloudflare Pages 이관 검증, 실브라우저 390/900/1280·라이트 테마, 7.4 Web/PWA 회귀·배포 빌드, `T2`~`T4` Windows 실기기 확인)을 완료로 표시함. 항목별 상세 결과는 사용자 기록 없음.
- **2026-11-25 (`p4-followups-r108-r109` Step 3 — Claude Opus `High`, Claude Sonnet 대체)**: Base `9efde83` ↔ Target `d7e5139` 정적 리뷰(P4 1건 비차단: 배지 수 캐릭터 저장·삭제 후 미갱신 → `R109-REV-003`)·`tsc`·`lint`·Vitest 78파일/1,068개·`build` 통과, 산출물 `ccbf53a`, `main` 병합 `c52705c`. `R109-REV-001·002`·`R108-REV-001` 완료. 남음: `main` push 배포.
- **2026-11-25 (`p4-followups-r108-r109` Step 2 — Gemini 4 Hydrogen `Medium`)**: 워크트리 커밋 `d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8`(미병합·미push). `R108-REV-001`(`send-notifications/index.ts` `cryptoOverrides` 주입 및 `web-push-crypto.test.ts` 전역 스파이 제거) 반영. `git diff --check`·`tsc`·`lint`·Vitest 78파일/1068개 통과. Step 3(**Claude Sonnet `Medium`** 리뷰·빌드·병합) `▶ READY`.
- **2026-11-25 (`p4-followups-r108-r109` Step 1 — Gemini 4 Hydrogen `Medium`)**: 워크트리 커밋 `750331c69c652c5eea82b1ed1b54c803f80ccd21`(미병합·미push). `R109-REV-001`·`002`(`admin/page.tsx` `handleBulkMigrateGameAssets` 1,000행 `.range()` 페이지네이션·`fetchPendingCharacterAssetCount` 서버 `count` 배지 반영) 및 Vitest 보강. `git diff --check`·`tsc`·`lint`·Vitest 78파일/1068개 통과. Step 2(`Gemini 4 Hydrogen Medium`, `R108-REV-001`) `▶ READY`.
- **2026-11-25 (페이지 전환 가로 흔들림 수정 — Claude Sonnet `Medium`, `main` 직접 수정)**: 스크롤바 유무 차이로 내용이 가로로 밀리던 현상을 `src/app/globals.css` `html`의 `scrollbar-gutter: stable`로 완화함. 사용자 배포 후 확인 필요(미확인).
- **2026-11-25 (`R109` 운영 적용·일괄 이전 완료 — 사용자)**: 운영 DB 마이그레이션·배포·`/admin` 아이콘 Storage 일괄 이전 완료, `data:%` 잔여 건수 games 0·characters 0, REST 응답 크기 감소 확인함. 남음: 선택 후속 `R109-REV-001·002`·`R109-CLEANUP`(사용자 지목 시).
- **2026-11-25 (`r109-icon-storage-migration` Step 4 — Claude Sonnet `Medium`, Hydrogen 대체)**: `t4-rust-build-and-lock` 기록과 `R109` Step 1~3 상세 기록을 `handoff-archive.md`로 이관하고 `handoff.md` 마감함(`main` 병합 `7f54ef1`, 미push). 남음: 운영 DB 적용(`MIGRATION_R109_GAME_ASSETS_STORAGE.sql`) → 앱 배포 → `/admin` `[아이콘 Storage 일괄 이전]` 1회 실행(사용자).
- **2026-11-25 (`r109-icon-storage-migration` Step 3 — Gemini 4 Carbon `High`)**: Base `358fd4b` ↔ Target `8dfd5f1` 통합 정적 리뷰(차단 0건, 비차단 P4 2건: `R109-REV-001·002`)·🐳 로컬 Supabase 업그레이드/신규 설치 2경로 각 2회 멱등·확인 쿼리 4종·`TESTS.sql` 51개 블록 PASS·`tsc`·`lint`·Vitest 78파일/1,067개·`next build`(16페이지) 통과, 산출물 `fe7fbc7`, 선행 문서 보존 `f97b3c0`, `main` 병합 `7f54ef1`(미push). 다음: Step 4 `Gemini 4 Hydrogen (Medium)` 아카이브 마감 및 운영 이전 안내 `▶ READY`.
- **2026-11-25 (`r109-icon-storage-migration` Step 2 — Gemini 4 Neon `High`)**: 워크트리 커밋 `8dfd5f1`(미병합·미push). `src/lib/game-asset-storage.ts` 신설(SHA-256 해시 파일명·1년 캐시·유효 WebP 무손실 디코딩·기이전/로컬 경로 단락), `pickup-character-registration.ts`·`/admin` 등록/수정 및 `[아이콘 Storage 일괄 이전]`(게임+캐릭터 멱등 이전, 기존 R30 역변환 대체)·`/admin/requests` 게임/캐릭터/일정(`p_pickup_icon_overrides`) 승인 업로드 전환, `public/sw.js` `chronoledger-game-assets-v1` Cache-First(상한 500, `user-icons` 비개입) 구현 및 테스트 5파일 보강. `git diff --check`·`tsc`·`lint`·Vitest 78파일/1,067개 통과. 다음: Step 3 `Gemini 4 Carbon (High — 도구에서 High 선택)` 🐳 통합 리뷰·병합.
- **2026-11-25 (`r109-icon-storage-migration` Step 1 — Claude Opus `High`)**: 워크트리 커밋 `5b44d15`(미병합·미push). `MIGRATION_R109_GAME_ASSETS_STORAGE.sql` 신설(공개 `game-assets` 버킷·관리자 전용 쓰기 RLS·해시 경로 강제, 픽업 제안 `https://` 허용, `approve_schedule_request(UUID, JSONB DEFAULT NULL)` 오버라이드·1인자 오버로드 제거) 및 `SCHEMA.sql`·`README.md`·`TESTS.sql`·타입·`CLAUDE.md` 반영. 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 51개 PASS, `tsc`·`lint`·Vitest 1,050개 통과. 다음: Step 2 `Gemini 4 Neon (High)`.
- **2026-11-25 (`r109-icon-storage-migration` Run 등록 — Gemini 4 Hydrogen `Medium`)**: `New-CollaborationRun.ps1`로 격리 워크트리(`.worktrees/r109-icon-storage-migration`, Base `358fd4b`, 브랜치 `collab/r109-icon-storage-migration`) 생성 및 Step 1(`Claude Opus (High — 도구에서 High 선택)` 🐳 Storage RLS·SQL·타입) `▶ READY` → Step 2(`Gemini 4 Neon (High)` 업로드·관리자/일괄 이전·SW 캐시) → Step 3(`Gemini 4 Carbon (High)` 🐳 통합 리뷰·병합) → Step 4(`Gemini 4 Hydrogen (Medium)` 마감) 큐를 등록함.
- **2026-11-25 (`R109` 아이콘 이미지 Storage 이전 Chief Architect 명세 확정 — Gemini 4 Carbon `High`)**: 사용자 질문 카드 결정 4건(`D1`~`D4`: 공개 읽기 공용 버킷 `game-assets`·해시 파일명 즉시 착수 및 비공개 `user-icons` 유지, `public/sw.js` Cache-First 이미지 캐시 상한 500개, 요청 단계 Data URL 유지 + 관리자 승인 시 자동 업로드 + `/admin` 1클릭 일괄 이전 버튼으로 R30 역변환 대체, 과도기 공존 유지·64×64 분류 아이콘 제외·후속 `R109-CLEANUP` 분리)을 확정해 `docs/r109-icon-storage-migration-spec.md`를 작성하고 `icon-storage-migration-review.md`·`handoff.md`·`to-do.md`를 갱신함(`src/**`·`sql/**` 미수정). Row 2(**Gemini 4 Hydrogen (`Medium`)** 격리 워크트리 `r109-icon-storage-migration` 생성·Run 등록) `▶ READY` 반환.
- **2026-11-25 (`t4-rust-build-and-lock` Step 2 — Claude Sonnet `Medium`)**: Base `ae56b57` ↔ Target `2387bcd` 정적 리뷰(`Cargo.lock` 추가 18줄만, 지적 0건)·`cargo check --locked`·`tsc`·`lint`·Vitest 1,050개·`build`(더미 환경변수) 통과, 산출물 `501b587`, `main` 병합 `2829bb7`(미push). Run 마감. `T4` 실기기 로그인·`single-instance` 확인은 사용자 몫.
- **2026-11-25 (`t4-rust-build-and-lock` Step 1 — Gemini 4 Hydrogen `Medium`)**: `.worktrees/t4-rust-build-and-lock`에서 `cargo check`·`npm run tauri build`(`app.exe` 릴리스 빌드 성공, `T1T4-REV-002` 오류 없음) 통과 및 `src-tauri/Cargo.lock` 갱신 커밋 `2387bcd`(`tsc`·`lint`·`diff-check`·Vitest 77파일/1,050개 통과, 미push). Step 2(`Claude Sonnet (Medium)` 리뷰·병합) `▶ READY`.
- **2026-11-25 (`t4-rust-build-and-lock` Run 등록 — Gemini 4 Hydrogen `Medium`)**: Rust/Cargo 설치 환경 확인 후 `T4` 후속 Run(`.worktrees/t4-rust-build-and-lock`, Base `ae56b57`, 브랜치 `collab/t4-rust-build-and-lock`)을 등록하고 Step 1(`Gemini 4 Hydrogen Medium` — `cargo check`·`tauri build`·`Cargo.lock` 갱신)을 `▶ READY`로 전환함.
- **2026-11-25 (`R106-REV-002` 운영 DB 적용 및 Redirect URL 등록 완료 — 사용자)**: `MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 운영 적용·확인 쿼리 검증, Supabase Redirect URLs에 `chronoledger://auth/callback` 등록 완료함. 남음: `main` push 배포, Rust PC `cargo check`·`tauri build`·`Cargo.lock` 커밋 및 Windows 실기기 OAuth 확인(`T2`~`T4`).
- **2026-11-25 (`t1-t4-desktop-and-followups` Step 3 — Claude Opus `High`)**: Base `64c4317` ↔ Target `277dbdc` 통합 정적 리뷰(P4 3건 비차단: `Cargo.lock` 미갱신·Rust 컴파일 미검증, npm deep-link 2.0.0↔크레이트 2.6.1, 예전 데스크톱 SW 미해제)·`tsc`·`lint`·Vitest 77파일/1,050개·`next build`·🐳 로컬 업그레이드/신규 2경로 각 2회 멱등·`TESTS.sql` 49개 PASS 통과, 산출물 `b3467ba`, `main` 병합 `5e63007`(미push) 및 Run 마감함. `cargo check`·`tauri build`는 Rust 미설치로 미실행. 남음(사용자): 운영 DB `MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 적용·`main` push·Redirect URL `chronoledger://auth/callback` 등록·Rust PC 빌드와 실기기 OAuth 확인.
- **2026-11-25 (`t1-t4-desktop-and-followups` Step 2 — Gemini 4 Neon `High`)**: `T1`~`T3`(PKCE 단일화·`auth-adapter.ts`·`tauri-auth.ts` `getCurrent`/`onOpenUrl`·`AuthProvider` 딥링크/만료 세션 정리·`DashboardLayout` 로그아웃 `/auth` 복귀·SW 데스크톱 스킵·`src-tauri` `single-instance`/`register_all`) 및 `R106-REV-001`(알림 `[전체 삭제]` 인라인 2단계 확인) 구현, 워크트리 커밋 `277dbdc`(19파일, 미병합·미push). `git diff --check`·`tsc`·`lint`·Vitest 77파일/1050개·`next build`(16페이지) 통과함(현 PC Rust 미설치로 `cargo check`·`tauri build`·`Cargo.lock` 갱신 미실행). Step 3(`Claude Opus (High — 도구에서 High 선택)`, 🐳) `▶ READY`임.
- **2026-11-25 (`t1-t4-desktop-and-followups` Step 1 — Gemini 4 Neon `High`, GPT Codex 1순위 대체)**: `R106-REV-002`(`MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`: 삭제 알림 ID 조용한 종료·만료/성공 구독 정리) 및 `R101-REV-001`(`budget-calculations.ts`·`expenses/page.tsx`·테스트: 취소·환불 월간 구독 당월 고정비 제외/익월 유지) 구현, 워크트리 커밋 `57acd67`(미병합·미push). 🐳 로컬 Supabase 2경로 2회 멱등·확인 쿼리·`TESTS.sql` 49개 PASS·`git diff --check`·`tsc`·`lint`·Vitest 76파일/1039개 통과함. Step 2(`Gemini 4 Neon (High — 도구에서 High 선택)` T1~T4 Auth·Tauri·알림 UI & 빌드) `▶ READY`임.
- **2026-11-25 (`t1-t4-desktop-and-followups` Run 등록 — Gemini 4 Hydrogen `Medium`)**: `New-CollaborationRun.ps1`로 격리 워크트리(`.worktrees/t1-t4-desktop-and-followups`, Base `64c4317`, 브랜치 `collab/t1-t4-desktop-and-followups`) 생성 및 Step 1(`GPT Codex` 🐳 SQL+예산) `▶ READY` → Step 2(`Gemini 4 Neon (High)` Auth·Tauri·UI·빌드) → Step 3(`Claude Opus (High)` 통합 리뷰·병합) 큐를 등록함.
- **2026-11-25 (`T1`~`T4` Windows 데스크톱 통합 및 `R101-REV-001`·`R106-REV-001·002` Chief Architect 명세 확정 — Gemini 4 Carbon `High`)**: 사용자 질문 카드 결정 4건(`D1`~`D5`: 웹·Tauri PKCE 단일화 및 해시 토큰 제거, 단일 Run `t1-t4-desktop-and-followups` 단계 구성 및 상단바 `[로그아웃]` 시 `/auth` 복귀, 취소·환불 월간 구독 당월 고정비 제외, 알림함 `[전체 삭제]` 인라인 2단계 확인 + `complete_push_notification_delivery` 삭제 알림 조용한 종료 SQL 포함)을 반영해 `docs/t1-t4-desktop-and-followups-spec.md`를 작성하고 `handoff.md`·`to-do.md`를 갱신함(`src/**`·`sql/**` 미수정). Row 2(**Gemini 4 Hydrogen (`Medium`)** 격리 워크트리 생성 및 Run 등록) `▶ READY` 반환.
- **2026-11-25 (`R107-B` 운영 DB 적용 및 확인 쿼리 검증 완료 — 사용자)**: `MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql` 운영 적용·확인 쿼리 3종 검증 완료함. 남음: 앱 배포(`main` push), 이후 사용자 지목 시 `R107-C`.
- **2026-11-25 (`r107b-due-today-notification` Step 3 — Claude Sonnet `Medium`)**: Base `a6f14cc` ↔ Target `74bece6` 정적 리뷰 `clean`·`tsc`·`lint`·Vitest 1,037개·`build`·🐳 로컬 업그레이드/신규 2경로 각 2회 멱등·`TESTS.sql` 49개 PASS, 산출물 `0589844`, `main` 병합 `a84c6de`(미push) 및 문서 마감함. 남음: 사용자 운영 DB 적용(`MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql`)·앱 배포, 이후 사용자 지목 시 `R107-C`.
- **2026-11-25 (`r107b-due-today-notification` Step 2 — Gemini 4 Hydrogen `Medium`)**: 워크트리 커밋 `74bece6ecbdc81a81b6b19610852ae18d4b4458e`(미병합·미push). `NotificationSettingsCard`에 `'오늘 결제 예정'` 토글·컬럼 미적용(`42703`/`PGRST204`) 폴백 숨김, `database.types.ts` `'EXPENSE_DUE_TODAY'`/`expense_due_today`, 설정 테스트 3건 추가함. `git diff --check`·`tsc`·`lint`·Vitest 76파일/1037개 통과. Step 3(**Claude Sonnet `Medium`**, 🐳) `▶ READY`.
- **2026-11-25 (`r107b-due-today-notification` Step 1 — Gemini 4 Neon `High`)**: `MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql` 신설 및 `SCHEMA.sql`·`sql/README.md`·`sql/tests/TESTS.sql` 반영(`notifications_kind_check` `'EXPENSE_DUE_TODAY'` 추가, `notification_settings.expense_due_today` 추가, `enqueue_daily_notifications()` 4번 절 당일 요약·민감정보 비노출·멱등), 워크트리 커밋 `2e325cf`(미병합·미push). 🐳 로컬 Supabase 업그레이드·신규 2경로 2회 멱등·확인 쿼리 3종·`TESTS.sql` 49개 PASS·`git diff --check`·`tsc`·`lint`·Vitest 76파일/1034개 통과함. Step 2(`Gemini 4 Hydrogen (Medium)` UI·타입 & Vitest) `▶ READY`임.
- **2026-11-25 (`R107-B` Run 2 `r107b-due-today-notification` 등록 — Gemini 4 Hydrogen `Medium`)**: `New-CollaborationRun.ps1`로 격리 워크트리(`.worktrees/r107b-due-today-notification`, Base `a6f14cc`, 브랜치 `collab/r107b-due-today-notification`) 생성 및 Step 1(`Gemini 4 Neon (High — 도구에서 High 선택)` SQL/Migration/Tests, 🐳) `▶ READY` → Step 2(`Gemini 4 Hydrogen (Medium)` UI/Types/Tests) → Step 3(`Claude Sonnet (Medium)` Reviewer & Orchestrator, 🐳) 큐를 등록함.
- **2026-11-25 (`R107-A` 운영 DB 적용 및 확인 쿼리 검증 완료 — 사용자)**: `MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql` 운영 적용 및 확인 쿼리 검증 완료함. 남음: 앱 배포(`main` push) 및 1주 관찰 후 `R107-A-CLEANUP`, 사용자 지목 시 `R107-B`(`r107b-due-today-notification`) 착수 가능함.
- **2026-11-25 (`r107a-server-subscription-generation` Step 4 — Gemini 4 Hydrogen `Medium`)**: `r108-review-followups-p4`를 `docs/archive/handoff-archive.md`로 이관하고 `handoff.md`·`changelog.md`·`progress.md` 마감 완료함(`main` 병합 `7aa2984`). 운영 DB 적용(`MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`)·`main` push 배포 및 1주 관찰 후 `R107-A-CLEANUP`·Run 2 착수 안내함. 다음 대기 과제는 `T1`~`T4` `📐 SPEC_NEEDED`(`Gemini 4 Carbon High`)임.
- **2026-11-25 (`r107a-server-subscription-generation` Step 3 — Gemini 4 Carbon `High`)**: 원격 브랜치 복원 후 Base `ff04d84` ↔ Target `372b37b` 정적 리뷰(P4 2건 비차단: `R107A-REV-001·002`)·🐳 로컬 Supabase 업그레이드/신규 설치 2경로 각 2회 멱등·확인 쿼리·`TESTS.sql` 48개 블록 PASS·2세션 병렬 `FOR UPDATE` 직렬화 검증·`tsc`·`lint`·Vitest 1,026개·`next build`(16페이지) 통과, 산출물 `1cd8ad4`, `main` 병합 `7aa2984`(미push). Step 4(`Gemini 4 Hydrogen Medium` 마감·운영 적용 안내) `▶ READY` 전환(`T1`~`T4` `📐 SPEC_NEEDED` 별도 대기).
- **2026-11-25 (페이지 로딩 지연 완화 — Claude Sonnet `Medium`, `main` 직접 수정)**: 사용자 요청으로 ① `public/sw.js` 읽기 캐시 저장을 `event.waitUntil` 백그라운드로 전환(`sw.test.ts` 2건 추가), ② 캐릭터 페이지 선택 게임 캐릭터 조회를 개수 조회와 병렬 시작·커스텀 게임 아이콘 다운로드를 첫 표시와 분리(테스트 2건 추가, 옛 코드에서 실패 확인), ③ 근본 방법 검토 문서 `docs/icon-storage-migration-review.md` 작성과 `R109`(착수 결정 전) 예약. 실측 전이며 배포 후 Network 탭 확인 필요.
- **2026-11-25 (푸시 큰 아이콘 투명화 — Claude Sonnet `Medium`, `main` 직접 수정)**: 사용자 실기기 확인에서 알림창 우측 큰 이미지가 `icon-192.png`의 어두운 둥근 사각형 배경 때문에 검은 사각형으로 보임. 투명 심볼 `push-icon-192.png`를 파비콘 원본에서 만들어 `sw.js` `icon`과 셸 캐시 `v8`로 교체하고 `sw.test.ts`(v8·RGBA 검사)·`known-pitfalls.md` 갱신. `tsc`·`lint`·`sw.test.ts` 12개 통과, 실기기 재확인 필요.
- **2026-11-25 (`r108-review-followups-p4` Step 2 — Claude Sonnet `Medium`)**: Base `6c95c0e` ↔ Target `a1a4ceb` 정적 리뷰(P4 1건 비차단: RFC 벡터 테스트가 전역 스파이에 결합)·`tsc`·`lint`·Vitest 1,028개·`build`(더미 환경변수) 통과, 산출물 `67fc9bf`, `main` 병합 `32ea55d`(미push). Run 마감.
- **2026-11-25 (`r108-review-followups-p4` Step 1 — Gemini 4 Hydrogen `Medium`)**: `R39-REV-01`(`notification_settings.Update.user_id` 선택)·`R96-REV-05`(RFC 8291 Appendix A 고정 벡터 복호화·Edge Function 암호화 일치 테스트)·`R97-REV-001`(`ensurePermission()` 예외 시 `seenIds` 보존·재시도) 반영, 워크트리 `a1a4ceb`(`tsc`·`lint`·`diff-check`·Vitest 76파일/1,028개 통과, 미push). Step 2(`Claude Sonnet (Medium)` 리뷰·`next build`·병합) `▶ READY`.
- **2026-11-25 (`r108-review-followups-p4` 병행 Run 등록 및 `T1`~`T4` `SPEC_NEEDED` 접수 — Gemini 4 Hydrogen)**: 미커밋된 `r107a` Step 2 문서를 커밋(`6c95c0e`)한 뒤, ① P4 선택 후속 3건(`R39-REV-01`·`R96-REV-05`·`R97-REV-001`) 격리 워크트리(`.worktrees/r108-review-followups-p4`, Base `6c95c0e`) 생성·Step 1(`Gemini 4 Hydrogen Medium`) `▶ READY` 등록, ② `T1`~`T4`(Windows 데스크톱 통합) 및 `R101-REV-001`·`R106-REV-001·002`는 `Gemini 4 Carbon (High)` `📐 SPEC_NEEDED`로 접수함.
- **2026-11-25 (`r107a-server-subscription-generation` Step 2 — Gemini 4 Neon `High`)**: `subscription-sync.ts` 3종(`ensure_subscription_expenses`·`advance_interval_subscription`·`rollback_interval_subscription`) RPC 전환 + `PGRST202`/`42883` Legacy 폴백·비차단 처리, `database.types.ts` 5개 RPC 추가, `subscription-sync.test.ts`·`expenses/page.test.tsx` 보강, 워크트리 커밋 `372b37b`(`tsc`·`lint`·`diff-check`·Vitest 76파일/1,026개 통과, `⚠️ LOCAL_DB_DEFERRED` 유지, 미push). Step 3(`Gemini 4 Carbon (High — 도구에서 High 선택)`, Fallback `GPT Codex`, 🐳 Docker 필요) `▶ READY`임.
- **2026-11-25 (`r107a-server-subscription-generation` Step 1 — Claude Opus)**: 정기 지출 생성 SQL 단일 구현·INTERVAL_30 유니크 인덱스·advance/rollback RPC·일 배치·cron 및 `SCHEMA.sql`·README·`TESTS.sql` `R107A-01~03` 작성, 워크트리 `d82f38f`(tsc·lint·Vitest 1026개 통과, SQL 미실행 `⚠️ LOCAL_DB_DEFERRED`). Step 2(`Gemini 4 Neon (High)`, 클라이언트 RPC 전환) `▶ READY`, 브랜치 미push.
- **2026-11-25 (`R107` Run 1 등록 — Claude Opus, Hydrogen 대신 사용자 지시)**: 미커밋 R107 명세를 보존 커밋(`ff04d84`)하고 `r107a-server-subscription-generation` 격리 워크트리(Base `ff04d84`, 매니페스트 `3cf2f64`)를 생성함. Step 1(`Claude Opus (High)`, SQL Maker, 🐳) `▶ READY` → Step 2 `Gemini 4 Neon` → Step 3 `Gemini 4 Carbon` 리뷰 → Step 4 `Hydrogen` 마감.
- **2026-11-25 (`R96` 진행 상태 대조 — Claude Opus)**: 문서·Git·운영 Supabase(읽기 전용) 대조 결과 DB 객체·`pg_cron` 4잡·Edge Function(`verify_jwt: false`, 저장소 최신본과 동일) 모두 문서와 일치함. `to-do.md`의 `R96-REV-05·06`을 `R96-REV-05`로 정정(`7da3ae0`)하고 병합된 `.worktrees/r96-web-push`·로컬 `collab/r96-web-push` 브랜치를 정리함. 남은 일: 안드로이드 배지 아이콘 확인(사용자), `R96-REV-05`(선택).
- **2026-11-25 (Antigravity 공용 쿼터 구조 및 쿼터 풀 대체 체인 보정 마감 — Gemini 4 Argon)**: 사용자 질문 카드 결정 3건(① `Hydrogen`·`Neon`·`Carbon`의 Antigravity `Gemini Models` 주간·5시간 공용 한도 공유 명시 및 `Hydrogen (Medium)` 기본 사용 사유를 공용 한도 턴당 차감량 절약·응답 속도 최적화로 정정, ② 난이도 승격과 한도 소진 대체를 분리해 `Gemini Pool` 한도 소진 시 같은 묶음을 건너뛰고 `Claude`/`GPT Codex`/`GitHub Copilot` 풀로 즉시 인계, ③ 도구 UI 초기값 `Medium` 대비 `High` 모델 전환 시 `'도구에서 High 선택'` 병기 및 `GPT-OSS 120B`는 비상 백업 참고로만 유지)을 `.agents/rules/collaboration.md`, `handoff/SKILL.md`(`.claude/skills/` 동기화), `docs/collaboration-guide.md`에 반영하고 마감함(활성 Run 없음).
- **2026-11-25 (Antigravity 쿼터 구조 조사 인계 — Claude Opus)**: Gemini 모델이 주간·5시간 공용 한도를 쓰는 사실을 확인해 쿼터 설명 오류·토큰 소진 대체 체인 무효 구간·추론 수준 기본값 불일치를 정리하고, `Gemini 4 Argon` 검토 행(`📐 SPEC_NEEDED`)으로 등록함.
- **2026-11-25 (협업 규칙 개정 Step 2 — Claude Opus)**: `Argon`→`Carbon` 인계·`Flash` 통합·기본 추론 수준 개정을 2차 검토함. 구참조 이상 없음, 추론 수준 예외 기준·서브에이전트 위임 금지 범위·큐 행 수준 표기 3건 보완 후 마감함. 활성 Run 없음.
- **2026-11-25 (협업 규칙 `Argon` $\to$ `Carbon` 인계·`Flash` 대체·모델별 추론 수준 명시 및 Opus 2차 검토 배정 — Gemini 4 Argon)**: 11월 30일 `Gemini 4 Argon`·`Gemini 3.8 Flash` 서비스 종료에 맞춰 ① `Gemini 4 Carbon (High)`이 Tier-3 Chief Architect & Final Gatekeeper를 전면 승계하고 `/swarm` 병렬 기능은 사용자 사전 제안·승낙 시에만 허용, ② `Gemini 3.8 Flash` 독립 행을 제거해 6대 모델 체제로 통합(`Gemini 4 Hydrogen (Medium)` 흡수, 세션 내 `invoke_subagent`는 `Model: "flash_lite"`/`"inherit"` 사용), ③ 모델별 기본 추론 수준(`Hydrogen: Medium`, `Sonnet: Medium`, `Neon: High`, `Carbon: High`, `Opus: High`)을 `.agents/rules/collaboration.md`, `.agents/skills/*`(`.claude/skills/*` 동기화), `.github/copilot-instructions.md`, `AGENTS.md`, `CLAUDE.md`, `docs/collaboration-guide.md`에 반영함. Row 2(**`Claude Opus (High)`** 2차 검토 및 마감) `▶ READY`.
- **2026-11-25 (주간 문서 감사 Skill 개정 — Claude Opus)**: 감사 후 아카이브 이관(잘라 붙이기만, 관련 문서에 미커밋 변경 있으면 건너뜀)·보고서 커밋까지 자동 수행하고, 무인 실행은 `docs/handoff.md` `📣 사용자 알림 대기`에 알림을 남기게 함. handoff Skill §1 1단계에 알림을 답변 첫머리에서 전하고 같은 턴에 지워 커밋하는 규칙 추가함.

## 협업 규칙 개정(`Argon` $\to$ `Carbon` · `Flash` 대체) 요구사항 접수 (2026-11-25)

- **수행 주체**: Gemini 4 Hydrogen (`Intake`)임.
- **내용**: 11월 30일 `Gemini 4 Argon`·`Gemini 3.8 Flash` 서비스 종료에 대비해 `Argon` $\to$ `Carbon` 인계 적합성 검토 후 `docs/handoff.md`에 `📐 SPEC_NEEDED`(`Gemini 4 Argon`, Fallback: `Claude Opus` / `Gemini 4 Neon`)를 접수함.

## `R106` Run `r106-notification-delete` Step 3 리뷰·병합 완료 (2026-11-25)

- **수행 주체**: Claude Opus (`Reviewer & Orchestrator`, Step 3)임.
- **결과**: 정적 리뷰 P4 2건(비차단, `R106-REV-001·002` 후속 등록), 산출물 `34a99bf`, `main` 병합 `0ddc229`. 활성 Run 없음.
- **검증**: 🐳 로컬 업그레이드·신규 설치 2경로 멱등·`TESTS.sql` 45개 PASS, tsc·lint·Vitest 76파일/1026개·build 통과(병합 후 재통과).
- **운영 적용**: 사용자가 운영 SQL Editor에서 `MIGRATION_R106_NOTIFICATION_DELETE.sql` 적용·확인 쿼리 검증·실배포 확인 완료함(2026-11-25).

## `R106` Run `r106-notification-delete` Step 2 알림 삭제 UI·테스트 구현 완료 (2026-11-25)

- **수행 주체**: Gemini 4 Hydrogen (`Maker`)임.
- **결과**: 워크트리 커밋 `61a4b17cb3e37cb5a7c310c85b23756c018cbfd8`(미병합·미push). `NotificationBell`에 헤더 `'전체 삭제'` 버튼 및 항목별 형제 `<button>` 개별 삭제 버튼, `isOffline()`·RPC 오류 가드와 Vitest 4건 추가함. `git diff --check`·`tsc`·`lint`·Vitest 76파일/1026개 전체 통과함.
- **다음 단계**: Step 3(**Claude Opus** `Reviewer & Orchestrator`, Fallback 1: `Gemini 4 Argon` / `Gemini 4 Neon`)이 🐳 로컬 DB 검증·정적 리뷰·`next build`·`main` 병합 예정임.

## `R106` Run `r106-notification-delete` Step 1 DB/RPC/테스트·타입 구현 완료 (2026-11-25)

- **수행 주체**: Gemini 4 Neon (`GPT Codex` 1순위 대체, `Maker`)임.
- **결과**: 워크트리 커밋 `7fe58d2461b2f4bec4c14e260f53f96f527e148d`(미병합·미push). `MIGRATION_R106_NOTIFICATION_DELETE.sql` 신설 및 `SCHEMA.sql`·`sql/README.md`·`sql/tests/TESTS.sql`·`src/types/database.types.ts`에 `public.delete_notifications(UUID[])` RPC 및 검증 반영함.
- **검증**: 🐳 로컬 Supabase 업그레이드·신규 2경로 2회 멱등·확인 쿼리·`TESTS.sql` 45개 PASS·`git diff --check`·`tsc`·`lint`·Vitest 76파일/1022개 전체 통과함.
- **다음 단계**: Step 2(**Gemini 4 Hydrogen**, Fallback 1: `Claude Sonnet` / `Gemini 4 Neon` — `NotificationBell` 삭제 UI & Vitest) `▶ READY`임.

## `R106` Run `r106-notification-delete` 격리 워크트리 등록 완료 (2026-11-25)

- **수행 주체**: Gemini 4 Hydrogen (`Orchestrator`, Row 1)임.
- **결과**: Row 0 미커밋 `docs/` 4개 파일 커밋(`cddb943`) 후 `New-CollaborationRun.ps1`로 `.worktrees/r106-notification-delete`(`collab/r106-notification-delete`, `run.json`) 생성 및 Step 1(`GPT Codex` DB/RPC/Migration/Tests & Types)을 `▶ READY`로 등록·전환함.
- **다음 단계**: **GPT Codex**가 `.worktrees/r106-notification-delete`에서 🐳 로컬 DB 검증을 포함해 `MIGRATION_R106_NOTIFICATION_DELETE.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 구현 예정임.

## `R106` 알림 직접 삭제 기능 Chief Architect 설계 및 수용 기준 확정 (2026-11-25)

- **수행 주체**: Gemini 4 Argon (`Chief Architect`, Row 0)임.
- **결과**: 사용자 질문 카드(항목별 개별 삭제 버튼 + 상단 헤더 `'전체 삭제'` 버튼 함께 제공)를 반영해 [`docs/push-notification-research.md`](push-notification-research.md) §12에 `public.delete_notifications(p_notification_ids UUID[] DEFAULT NULL) RETURNS INTEGER` `SECURITY DEFINER` RPC(하드 `DELETE`, `public.notifications` 직접 `DELETE` 권한 미부여, 비로그인·계정 삭제 대기 차단, 일일 알림 `enqueue_daily_notifications` 재삽입 없음 검증)와 `NotificationBell` 형제(sibling) `<button>` 접근성 구조·오프라인 가드 및 Run `r106-notification-delete` 단계별 수용 기준(Step 1 `GPT Codex` DB $\to$ Step 2 `Gemini 4 Hydrogen` UI $\to$ Step 3 `Claude Opus` 통합 리뷰)을 확정함.
- **다음 단계**: **Gemini 4 Hydrogen**(Fallback 1: `Gemini 4 Neon` / `Claude Sonnet`, Fallback 2: `GitHub Copilot`)이 Row 1(`▶ READY`)에서 미커밋 `docs/` 선행 커밋 후 `New-CollaborationRun.ps1 -RunId "r106-notification-delete"`로 격리 워크트리 및 Dispatch Queue를 등록함.

## `R96` 운영 배포 완료 확인 및 안드로이드 푸시 배지 수정 (`main` 직접 수정, 2026-11-25)

- **수행 주체**: Claude Opus임(사용자 보고 기반 `main` 직접 수정).
- **결과**: 사용자가 운영 4·5단계(`set_push_webhook_config`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) 적용 후 테스트 알림 `SENT`·실기기 수신 확인함. 처음 `PENDING`은 `pg_net` 비활성 때문이었고 활성화 후 재시도 잡이 발송함.
- **수정**: 안드로이드 상태 표시줄 흰 사각형 → 배경을 뺀 투명 컬러 배지 `public/icons/badge-96.png` 추가, `public/sw.js` `badge` 교체·사전 캐시 추가·`SHELL_CACHE` v7. tsc·lint·Vitest 76파일/1022개·build 통과.
- **다음 단계**: 배포 후 안드로이드에서 사이트를 한 번 열어 새 SW 적용 → 다음 푸시의 상태 표시줄 아이콘 확인(사용자).

## `R96-REV-07` Run `r96-rev07-webhook-config` Step 3 리뷰·병합 완료 (2026-11-24)

- **수행 주체**: Claude Opus (`Reviewer & Orchestrator`, Step 3)임.
- **결과**: 정적 리뷰 clean(지적 0건), 산출물 `bf3d370`, `main` 병합 `7445447`. 활성 Run 없음.
- **검증**: 🐳 로컬 업그레이드·신규 설치 2경로 멱등·`TESTS.sql` 44개 PASS, `net.http_post` 스텁으로 3단계 조회 우선순위 확인, tsc·lint·Vitest 76파일/1021개·build 통과(병합 후 재통과).
- **다음 단계**: 사용자가 운영 SQL Editor에서 `MIGRATION_R96_WEBHOOK_CONFIG.sql` 적용 + `set_push_webhook_config` 등록 → `NEXT_PUBLIC_VAPID_PUBLIC_KEY` 반영 → 실기기 확인.

## `R96-REV-07` Run `r96-rev07-webhook-config` Step 2 DB/마이그레이션/테스트 구현 완료 (2026-11-24)

- **수행 주체**: Gemini 4 Neon (`GPT Codex` 1순위 대체, `Maker`)임.
- **결과**: 워크트리 커밋 `1514343279d78d19d18c9df5a2723a9b2cb73113`(미병합·미push). `MIGRATION_R96_WEBHOOK_CONFIG.sql` 신설 및 `MIGRATION_R96_WEB_PUSH.sql`·`SCHEMA.sql`·`sql/README.md`·`sql/tests/TESTS.sql` 동기화(`push_webhook_config` 단일 행 비공개 테이블·`set_push_webhook_config` 헬퍼·3단계 웹훅 조회) 완료함.
- **검증**: 🐳 로컬 Supabase 업그레이드/신규 2회 멱등·확인 쿼리 3종·`TESTS.sql` 44개 PASS·Vault 2순위 조회·`git diff --check`·`tsc`·`lint`·Vitest 76파일/1021개 전체 통과함.
- **다음 단계**: Step 3(**Claude Opus**, Fallback 1: `Gemini 4 Argon` / `Gemini 4 Neon` — 정적 리뷰·로컬 DB 병합 게이트·`main` 병합·문서 마감) `▶ READY`임.

## `R96-REV-07` Run `r96-rev07-webhook-config` 격리 워크트리 등록 완료 (2026-11-24)

- **수행 주체**: Gemini 4 Hydrogen (`Orchestrator`, Step 1)임.
- **결과**: Row 0 미커밋 `docs/` 5개 파일 커밋(`91c7abd`) 후 `New-CollaborationRun.ps1`로 `.worktrees/r96-rev07-webhook-config`(`collab/r96-rev07-webhook-config`, `run.json`) 생성 및 Step 2(`GPT Codex` Maker)를 `▶ READY`로 전환함.
- **다음 단계**: **GPT Codex**가 `.worktrees/r96-rev07-webhook-config`에서 🐳 로컬 DB 검증을 포함해 `MIGRATION_R96_WEBHOOK_CONFIG.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql` 구현 예정임.

## `R96-REV-07` Chief Architect 웹훅 설정 저장소 설계 및 수용 기준 확정 (2026-11-24)

- **수행 주체**: Gemini 4 Argon (`Chief Architect`)임.
- **결과**: 호스팅 Supabase SQL Editor에서 `ALTER DATABASE postgres SET app.settings.send_notifications_*` 실행 시 발생하는 `42501: permission denied`를 해결하기 위해 [`docs/push-notification-research.md`](push-notification-research.md) §11.2.4·§11.5·§11.6에 단일 행 비공개 설정 테이블 `public.push_webhook_config`(`REVOKE ALL FROM PUBLIC, anon, authenticated, service_role` + RLS 무정책), SQL Editor 전용 등록 헬퍼 `public.set_push_webhook_config(p_url, p_secret)`, 3단계 설정 조회(`push_webhook_config` $\to$ 동적 `vault.decrypted_secrets` $\to$ `current_setting('app.settings.*')` 폴백) 및 증분 마이그레이션 `MIGRATION_R96_WEBHOOK_CONFIG.sql` 수용 기준을 확정함.
- **다음 단계**: 새 채팅 세션에서 **Gemini 4 Hydrogen**(Fallback: `Gemini 4 Neon` / `Claude Sonnet`)이 Run `r96-rev07-webhook-config` 워크트리를 생성·등록(`▶ READY`)한 뒤 Step 2(`GPT Codex` Maker)로 인계함.

## R105 대시보드 상태바 개편 완료 — `main` 병합 `fe5bf77` (2026-11-24)

- **수행 주체**: Claude Sonnet (Step 1 Maker `3271d5d`) → Gemini 4 Hydrogen (Step 2 Reviewer & Orchestrator).
- **결과**: Base `d1e18b4` ↔ Target `3271d5d` 정적 리뷰 **clean**(지적 0건, 산출물 `e363cc4`). 워크트리 `tsc`·`lint`·Vitest 76파일/1021개·`next build`(16페이지) 통과 후 `main` 병합(`fe5bf77`), 병합 후 검증 모두 통과함. 활성 Run 없음.
## R105 대시보드 상태바 개편 구현 (2026-11-24)

- **수행 주체**: Claude Sonnet (Run `r105-dashboard-summary-bar` Step 1)임.
- **결과**: 워크트리 커밋 `3271d5d`(미병합, 원격 push 안 함). 상태바를 4칸 인터랙티브 카드(오늘 일정·이번 주 관심 일정·이번 주 예정 지출·월 예산 잔여 페이스 바)로 개편하고 클릭 연계를 구현함. tsc·lint·Vitest 76파일/1021개 통과함.
- **미확인**: `next build`·실브라우저 반응형.
- **다음 단계**: Step 2(`Gemini 4 Hydrogen`, 리뷰·병합·마감) `▶ READY`임.

- **2026-11-24 (`r96-web-push`·`r102-expense-presets` Step 3 — Claude Opus)**: r96 iteration-02 리뷰(P3 1건·P4 2건 비차단)·🐳 로컬 DB 2회·`TESTS.sql` 43개 PASS 후 `main` 병합 `18d5f0c`. r102 iteration-01 리뷰에서 r96과 탈퇴 정리 함수 충돌(P2) 발견 → iteration-02(`56e4ab8`)로 `main` 반영·충돌 해결·R102 마이그레이션 본문 보정, 🐳 R96+R102 각 2회·`TESTS.sql` 44개 PASS 후 `main` 병합 `9ff2ae6`. 병합 후 `main` tsc·lint·Vitest 76파일/1013개 통과. 운영 DB 적용(R96 → R102)·확인 쿼리 기대값 확인 완료(사용자, 2026-11-24). 남음: R96 배포 절차·실기기 확인(사용자).
- **2026-11-24 (`r102-expense-presets` Step 2 — Claude Sonnet)**: `ExpenseModal`에 프리셋 칩(게임+공통 필터·원클릭 채움)·`[프리셋 저장]`(20개 상한·오프라인·미적용 DB 안내)·`×` 삭제 구현, 워크트리 `bffa1e4`(tsc·lint·Vitest 993개 통과, 실브라우저·실DB 미확인). `LOCAL_DB_DEFERRED` 유지. Step 3(`Claude Opus` 통합 리뷰·🐳 로컬 DB 검증·병합) `▶ READY`.
- **2026-11-24 (`r102-expense-presets` Step 1 완료 — Gemini 4 Neon, GPT Codex 1순위 대체)**: 워크트리 커밋 `a6a36ed`(미병합·미push). `MIGRATION_R102_EXPENSE_PRESETS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영(`user_expense_presets`·20개 상한 트리거·본인 CRUD RLS·계정 삭제 대기 차단·탈퇴 정리). `tsc`·`lint`·`diff-check`·Vitest 74파일/977개 통과함. 현재 PC Docker 미설치로 `⚠️ LOCAL_DB_DEFERRED`이며 Step 2(`Claude Sonnet`, `ExpenseModal` 프리셋 UI & Vitest) `▶ READY`임.
- **2026-11-24 (`r102-expense-presets` 병행 Run 등록 — Gemini 4 Hydrogen)**: 1차 Run(`R101`+`R103`, `c942e1e`) 완료에 이어 `R102` 격리 워크트리(`.worktrees/r102-expense-presets`, Base `052e53a`) 생성 및 Dispatch Queue(Step 1 `GPT Codex` `▶ READY` → Step 2 `Claude Sonnet` → Step 3 `Claude Opus`) 등록함 (`r96-web-push`와 병행, DB 변경·🐳 Docker 필요).
- **2026-11-24 (`r101-r103-two-month-budget-and-shortcuts` Step 2 — Claude Sonnet)**: Base `4fbf67f` ↔ Target `8a53990` 정적 리뷰(P4 1건 비차단: 취소된 구독 회차의 고정비 과대 표시 가능)·`tsc`·`lint`·Vitest 977개·`build`(더미 환경변수) 통과, 산출물 `ef645b6`, `main` 병합 `c942e1e`(미push). Run 마감. 실브라우저 확인은 사용자 몫.
- **2026-11-24 (`r101-r103-two-month-budget-and-shortcuts` Step 1 — Gemini 4 Hydrogen)**: `R101`(2개월 예산·고정 구독비 비교 `budget-calculations.ts`·`TwoMonthBudgetCard`·`expenses/page.tsx`) 및 `R103`(접이식 `QuickStartGuide`·`dashboard/page.tsx` 키보드 단축키 `[`, `]`, `T`, `V`, `N`, `?` 및 포커스·모달 가드) 구현·테스트 추가, 워크트리 `8a53990`(`tsc`·`lint`·`diff-check`·Vitest 74파일/977개 통과, 실브라우저 미확인). Step 2(`Claude Sonnet` 리뷰·`next build`·병합) `▶ READY`.
- **2026-11-24 (`r101-r103-two-month-budget-and-shortcuts` 병행 Run 등록 — Gemini 4 Hydrogen)**: `R101`+`R103` 격리 워크트리(`.worktrees/r101-r103-two-month-budget-and-shortcuts`, Base `4fbf67f`) 생성 및 Dispatch Queue(Step 1 `Gemini 4 Hydrogen` `▶ READY` → Step 2 `Claude Sonnet`) 등록함 (`r96-web-push`와 병행, DB 변경 없음).
- **2026-11-24 (`R101`·`R102`·`R103` Chief Architect 명세 확정 및 `R104` 보류 — Gemini 4 Argon)**: 사용자 질문 카드 결정 4건(① DB 변경 없는 `R101`+`R103` 1차 Run 우선 착수 후 `R102` 2차 Run 분리, ② `R101` 익월 예산 폴백 및 미생성 활성 `MONTHLY_DAY` 정기 구독 고정비 합산 비교, ③ `R102` `public.user_expense_presets` 최대 20개 + 지출 모달 칩 원클릭 적용·삭제·**`[프리셋 저장]`** 버튼, ④ `R104` 천장 계산기 `⏸️ 보류`)을 확정하여 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](r101-r103-budget-presets-shortcuts-spec.md)를 작성함. 1차 Run `r101-r103-two-month-budget-and-shortcuts` 등록(`Gemini 4 Hydrogen` Orchestrator) `▶ READY`.
- **2026-11-24 (`R101`~`R104` 신규 기능 접수 — Gemini 4 Hydrogen)**: `docs/to-do.md`에 `R101`(2개월 예산 비교)·`R102`(DB 저장 과금 프리셋)·`R103`(단축키·선택형 빠른 시작 안내)·`R104`(천장 계산기 검토 안건)를 등록하고, `docs/handoff.md`에 Chief Architect(`Gemini 4 Argon`) `📐 SPEC_NEEDED`를 접수함.
- **2026-11-24 (`r96-web-push` iteration-02 Maker — Claude Opus)**: 리뷰 P2 3건·P3 수정(발송 5분 점유, 과거 알림 제외, 배포 절차 §11.5, 5분 재시도 cron), 워크트리 `e2dbc4d`(tsc·lint·Vitest 988개 통과, 로컬 DB 미실행). Docker PC에서 iteration-02 리뷰·로컬 DB 검증 후 병합 필요, 브랜치 미push.
- **2026-11-24 (`r96-web-push` Step 3 리뷰 — Claude Opus)**: Base `54a1224` ↔ Target `c3940c5` 리뷰·테스트 아티팩트 `bd24e4f`(워크트리). P2 3건(동시 웹훅 중복 발송, 기존 `PENDING` 알림 일괄 발송, Edge Function JWT 검증으로 웹훅 차단·배포 절차 부재)·P3 1건·P4 2건. tsc·lint·Vitest 987개·build 통과, 로컬 DB 미실행(Docker 미설치)으로 `🛑 BLOCKED`, 병합 보류.
- **2026-11-24 (`r96-web-push` Step 1·Step 2 완료 — Gemini 4 Neon, Step 1은 GPT Codex 1순위 대체)**: 워크트리 커밋 Step 1 `abdfd17`(`push_subscriptions`·RLS·4개 RPC·예외 격리 `pg_net` 웹훅·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts`) + Step 2 `c3940c5`(순수 Web Crypto RFC 8291/8292·Edge Function `send-notifications`·`sw.js` v6·`push-notifications.ts`·로그아웃 3곳·`NotificationSettingsCard`·테스트 19건 추가, 미병합·미push). `tsc`·`lint`·`diff-check`·Vitest 74파일/987개 통과함. 현재 PC Docker 미설치로 `⚠️ LOCAL_DB_DEFERRED`이며 Step 3(`Claude Opus`, 통합 리뷰·🐳 로컬 DB 검증·병합) `▶ READY`임.
- **2026-11-24 (`r96-web-push` Run 등록 — Gemini 4 Hydrogen)**: 사용자 확인 후 `docs/SW-01_*` 삭제 커밋(`54a1224`)으로 작업트리를 정리하고 `r96-web-push` 격리 워크트리(`.worktrees/r96-web-push`, Base `54a1224`) 생성 및 Dispatch Queue(Step 1 `GPT Codex` `▶ READY` → Step 2 `Gemini 4 Neon` → Step 3 `Claude Opus`)를 등록함.
- **2026-11-24 (`main` 작업트리 점검 — Gemini 4 Hydrogen)**: 미추적 `docs/SW-02_인터뷰문서.docx` 삭제 확인, Git 추적 파일인 `docs/SW-01_소프트웨어_개발_계획서.docx`·`.md` 2건이 워킹트리 삭제(`D`) 상태로 남아 있어 `r96-web-push` 격리 워크트리 생성 전 사용자 처리 확인(삭제 커밋 vs 복원) 대기 중.
- **2026-11-24 (`R96` Chief Architect 명세·수용 기준 확정 — Gemini 4 Argon)**: `origin/main`(`R39` 병합 `9ae05f9`·운영 DB 적용 `a98a621`)을 로컬 `main`에 병합하여 선행 의존성을 해소하고, 사용자 질문 카드 결정(`request_result` 토글 꺼짐 시 앱 내 알림은 유지하고 외부 푸시만 `SKIPPED`, 외부 패키지 없는 표준 Web Crypto RFC 8291/8292 구현 + `pg_net` 예외 격리)을 반영해 `docs/push-notification-research.md` §11(`public.push_subscriptions`·4개 RPC·순수 Web Crypto 모듈·Edge Function·`sw.js`·로그아웃 해제·설정 UI 및 Step 1~3 수용 기준)을 확정함. `r96-web-push` Run 등록(`Gemini 4 Hydrogen` Orchestrator) `▶ READY`.
- **2026-11-24 (`r39-daily-notifications` Step 3 — Claude Opus)**: Base `1af478b` ↔ Target `afc9a21` 정적 리뷰(P4 1건 비차단: 타입 `Update.user_id` 필수 표기)·🐳 로컬 DB 업그레이드 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 42개 PASS·tsc·lint·Vitest 960개·`next build` 통과 후 `main` 병합 `9ae05f9`함. 운영 DB 수동 적용·확인 쿼리 기대값 확인(사용자, 2026-11-24). 남음: 실브라우저·KST 09:00 알림 생성 확인.
- **2026-11-23 (`r97-tauri-notifications` Step 2 — Claude Sonnet)**: Base `0f8ce55` ↔ Target `390920f` 정적 리뷰(P4 1건 비차단: 권한 질의 예외 시 토스트 유실 가능)·`tsc`·`lint`·Vitest 960개·`cargo check`·`build`(더미 환경변수) 통과, 산출물 `e9c0ef4`, `main` 병합 `d350267`(미push). Run 마감. 실기기 OS 토스트 확인은 사용자 몫.
- **2026-11-23 (`r97-tauri-notifications` Step 1 — Gemini 4 Hydrogen)**: `src/lib/tauri-notifications.ts` 빈 초기 알림함 시드 누락·동시 호출 중복 발송·빈 제목/본문 폴백 보완 및 테스트 3건 추가, 워크트리 `390920f`(`cargo check`·`tsc`·`lint`·`diff-check`·Vitest 72파일/960개 통과, 실기기 `npm run tauri dev` OS 토스트 수신 및 개발 실행 시 `Windows PowerShell` 발신 표기 확인 완료). Step 2(`Claude Sonnet` 리뷰·병합) `▶ READY`.
- **2026-11-23 (`r97-tauri-notifications` 병행 Run 등록 — Gemini 4 Hydrogen)**: `r39-daily-notifications`와 별도로 `R97` 실기기 OS 토스트 동작 확인·엣지 케이스 보완 Run(`.worktrees/r97-tauri-notifications`, Base `0f8ce55`)을 등록하고 Step 1(`Gemini 4 Hydrogen`) `▶ READY`로 전환함.
- **2026-11-23 (`main` 직접 수정 — Gemini 4 Hydrogen)**: `src/app/favicon.ico`와 `public/favicon.ico`를 투명 배경 ChronoLedger 심볼 아이콘(`16×16`·`32×32`·`48×48`·`256×256` RGBA ICO)으로 교체함(`tsc`·`lint`·`diff-check`·Vitest 72파일/957개 통과).
- **2026-11-23 (`r39-daily-notifications` Step 2 — Claude Sonnet)**: 설정 화면 `알림 설정` 카드(일일 알림 3종 토글, `notification_settings` 부분 upsert, 오프라인·미적용 DB 폴백) 구현, 워크트리 `afc9a21`(tsc·lint·Vitest 960개 통과, 실브라우저·실DB 미확인). `LOCAL_DB_DEFERRED` 유지. Step 3(`Claude Opus` 통합 리뷰·🐳 로컬 DB 검증·병합) `▶ READY`.
## Run `r39-daily-notifications` Step 1 DB/RLS/`pg_cron` & Types 완료 (2026-11-23)

- **수행 주체**: Gemini 4 Neon (GPT Codex 1순위 대체, `Maker`)임.
- **결과**: 워크트리 커밋 `3d612ed`(미병합·미push). `MIGRATION_R39_DAILY_NOTIFICATIONS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영(`notification_settings`·RLS·탈퇴 정리·`enqueue_daily_notifications()`·KST 09:00 `pg_cron`). `tsc`·`lint`·`diff-check`·Vitest 71파일/952개 통과함.
- **보류 (`⚠️ LOCAL_DB_DEFERRED`)**: 현재 PC Docker 미설치로 로컬 Supabase 2회 멱등·`TESTS.sql` 검증은 미실행이며 Step 3(Docker 환경)에서 수행 필요함.
- **다음 단계**: Step 2(`Claude Sonnet`, Fallback: `Gemini 4 Hydrogen` / `GitHub Copilot` — 설정 화면 알림 토글 UI & Vitest) `▶ READY`임.

## Run `r39-daily-notifications` (`R39` 일일 정기 알림) 등록 및 활성화 (2026-11-23)

- **수행 주체**: Gemini 4 Hydrogen (`Orchestrator`, 사용자 선택)임.
- **내용**: 격리 워크트리 `.worktrees/r39-daily-notifications`(브랜치 `collab/r39-daily-notifications`, Base `1af478b`)를 생성하고 Step 1(`GPT Codex` — DB/RLS/`pg_cron` & Types)을 `▶ READY`로 등록함.
- **참고**: 현재 PC에 Docker Desktop 미설치로 Step 1은 SQL/타입/테스트 작성·정적 검증까지 수행하고, 로컬 DB 2회 적용·`TESTS.sql` 실행 검증은 Docker 환경(Step 3 또는 별도 PC)에서 수행하도록 명시함.

## Run `r85-schedule-times` 완료 — `main` 병합 `6204346` (2026-11-21)

- **수행 주체**: Claude Opus (Step 3 통합 리뷰·병합)임.
- **결과**: Base `be4b43f` ↔ Target `48086cc` 정적 리뷰 clean. 🐳 로컬 DB 업그레이드 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 41개 PASS, tsc·lint·Vitest 71파일/950개·`next build` 통과 후 `main` 병합함.
- **운영 DB**: `MIGRATION_R85_SCHEDULE_TIMES.sql` 수동 적용·README 확인 쿼리 모두 기대값 확인(사용자, 2026-11-21).
- **남음 (사용자)**: 실브라우저 확인.

## R85 일정 시각 공용 로직·UI 구현 (2026-11-21)

- **수행 주체**: Claude Sonnet (Run `r85-schedule-times` Step 2)임.
- **결과**: 워크트리 커밋 `48086cc`(미병합, 원격 push 안 함). `schedule-time.ts` 공용 로직, 일정 시각 입력(관리자 일정·게임 정보·요청 모달)과 표시(주차별·선택일·게임별 일정 모달·요청 화면), 미적용 DB 폴백 구현함. tsc·lint·Vitest 71파일/950개 통과함.
- **미확인**: 마이그레이션 적용 DB 실화면. **미구현**: 사용자용 게임별 일정 모달의 서버 초기화 시각 표시(후속 판단).
- **다음 단계**: Step 3(`Claude Opus`, 통합 리뷰·로컬 DB 검증·병합) `▶ READY`임.


## Run `r85-schedule-times` Step 1 DB/RLS/RPC & Types 완료 (2026-11-21)

- **수행 주체**: Gemini 4 Neon (GPT Codex 1순위 대체, `Maker`)임.
- **결과**: `MIGRATION_R85_SCHEDULE_TIMES.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영, 워크트리 커밋 `97a809f`(미병합·미push). 🐳 로컬 DB 마이그레이션 2회 멱등 + 신규 `SCHEMA.sql` 모두 `TESTS.sql` 41개 PASS, `tsc`·`lint`·Vitest 70파일/900개 통과함.
- **다음 단계**: Step 2(`Claude Sonnet`, Fallback: `Gemini 4 Hydrogen` / `GitHub Copilot` — 공용 로직·UI & Vitest) `▶ READY`임.

## Run `r98-character-icon-remove` 완료 — `main` 병합 `56c26ce` (2026-11-21)

- **수행 주체**: Claude Sonnet (Step 1 Maker `342067d`) → Gemini 4 Hydrogen (Step 2 Reviewer & Orchestrator).
- **결과**: Base `bc9e026` ↔ Target `342067d` 정적 리뷰 **clean**(지적 0건, 산출물 `bfdfb59`). 워크트리 `tsc`·`lint`·Vitest 70파일/900개·`next build`(16페이지) 통과 후 `main` 병합(`56c26ce`), 병합 후 검증 모두 통과함. 활성 Run 없음.
## R98 캐릭터 이미지 제거 UI 구현 (2026-11-21)

- **수행 주체**: Claude Sonnet (Run `r98-character-icon-remove` Step 1)임.
- **결과**: 워크트리 커밋 `342067d`(미병합). 관리자 캐릭터 모달·요청 모달·관리자 요청 대기열에 `이미지 제거` 추가함. tsc·lint·Vitest 70파일/900개 통과함.
- **다음 단계**: Step 2(`Gemini 4 Hydrogen`, 리뷰·병합·문서 마감) `▶ READY`임.

## 협업 파이프라인: 요구사항 접수·Chief Architect 구체화 규칙 추가 (2026-11-21)

- **수행 주체**: Claude Opus (사용자 요청, 규칙 재설계)임.
- **규칙**: Chief Architect(Gemini 4 Argon)와 Fallback 1(Claude Opus·Gemini 4 Neon)을 뺀 모든 AI(Hydrogen·Codex·Sonnet·Copilot·Flash)는 범위를 넘는 요구사항을 직접 구체화하지 않고 `📐 SPEC_NEEDED` 행과 `요구사항 접수 기록`(이해한 내용·해당 조건·정할 질문·관련 파일)으로 Chief Architect에게 넘김.
- **흐름**: Hydrogen 기본 접수 → 분류(Argon 승격 조건 또는 문서로 수용 기준을 정할 수 없음) → `📐 SPEC_NEEDED` → Argon(대체 Opus/Neon)이 명세·결정·단계별 수용 기준 작성(`src/**` 수정 없음) → Hydrogen에게 반환해 Run 등록·배정. `⚠️ HANDOVER_NEEDED`는 토큰 소진 전용으로 유지함.
- **변경 파일**: `.agents/rules/collaboration.md` §2 신설(이후 절 번호 +1), handoff·orchestrator·maker 스킬과 `.claude/skills` 사본(`Sync-Skills.ps1` 동기화·검사 통과), `AGENTS.md`·`CLAUDE.md`·`.github/copilot-instructions.md`에 항상 읽는 한 줄 추가.


## Run `r84-feedback-and-inbox` 완료 — `main` 병합 `660c3fc` (2026-11-19)

- **수행 주체**: Gemini 4 Neon (`Reviewer & Orchestrator`, Claude Opus 1순위 대체·독립 리뷰)임.
- **결과**: Base `ac71676` ↔ Target `71824a2` 통합 정적 리뷰 **clean**(지적 0건, 산출물 `2cebdf5`). 🐳 로컬 DB 업그레이드(마이그레이션 2회 멱등)·신규 `SCHEMA.sql` 모두 `TESTS.sql` 40개 PASS 확인 후 `main` 병합(`660c3fc`), 병합 후 `tsc`·`lint`·Vitest 70파일/895개 통과함.
- **남은 작업 (사용자)**: ✅ 운영 DB에 `MIGRATION_R84_FEEDBACK_AND_NOTIFICATIONS.sql` 수동 적용·확인 쿼리 검증 완료(사용자, 2026-11-19). 실브라우저 확인 및 필요 시 `main` push·워크트리 정리 남음. 활성 Run 없음.

## Run `r84-feedback-and-inbox` Maker iteration-03 완료 (2026-11-19)

- **수행 주체**: Claude Opus (GPT Codex 1순위 대체)임.
- **결과**: `TESTS.sql` R84 블록 테스트 코드 4건(`R84-REV-06`~`09`)을 고쳐 워크트리 커밋 `71824a2`(미병합·미push). 🐳 로컬 DB에서 마이그레이션 2회 적용과 `TESTS.sql` 전체(40개 PASS) 통과함.
- **다음 단계**: Step 3 재리뷰·병합 `▶ READY`(다른 모델 권장, 🐳 Docker 필요).

## Run `r84-feedback-and-inbox` Step 3 iteration-02 리뷰 (2026-11-19)

- **수행 주체**: Claude Opus (`Reviewer & Orchestrator`)임. 🐳 Docker 켜진 PC에서 원격 브랜치로 워크트리를 복원해 진행함.
- **결과**: iteration-01 지적 5건 반영 확인. 로컬 DB에 R84 마이그레이션 2회 적용은 성공했으나 `TESTS.sql`이 R84 블록 테스트 코드 문제 4건(`R84-REV-06`~`09`, 모두 P2)으로 실패함. 진단 사본으로 4건을 고치면 전체 통과함을 확인함.
- **결정**: 병합하지 않음. Maker iteration-03(`TESTS.sql`만 수정, GPT Codex → Claude Opus / Gemini 4 Neon 대체) `▶ READY`, 그 뒤 Step 3 재리뷰·병합.

- **2026-11-19 (`r84-feedback-and-inbox` iteration-02 Maker — Claude Opus)**: 리뷰 P3 2건·P4 3건 수정, 워크트리 `0f8e188`(tsc·lint·Vitest 893개 통과, 로컬 DB 미실행). Docker PC에서 iteration-02 리뷰·로컬 DB 검증 후 병합 필요, 브랜치 미push.
- **2026-11-19 (`r84-feedback-and-inbox` Step 3 리뷰 — Claude Opus)**: Base `ac71676` ↔ Target `d7eef7a` 정적 리뷰·테스트 아티팩트 커밋 `0429417`(워크트리). P3 2건(`answer_feedback_request` PENDING 확인 없음, 승인/반려 알림 TESTS 누락)·P4 3건. tsc·lint·Vitest 892개·build 통과, 로컬 DB 미실행(Docker 미설치)으로 `🛑 BLOCKED (로컬 DB 검증 대기)`, 병합 보류.
- **2026-11-19 (`pipeline-collab-6-items-opus-review` Step 1 — Claude Opus)**: 6대 개선안 2차 검토서 §4 작성, 6건 채택(범위 검사 확대·`sql/` diff 기준 로컬 DB 병합 게이트·티어별 인계·워크트리 복원·위임 금지 범위 보완). 스킬 6종·Copilot 지침·`New-CollaborationRun.ps1` 반영, Run 마감. 다음: `r84-feedback-and-inbox` Step 3(`Claude Opus`, 🐳) `▶ READY`. 현재 PC Docker 미설치·r84 브랜치 미push 상태임.
- **2026-11-19 (`pipeline-collab-6-items-opus-review` 등록 — Gemini 4 Argon)**: AI 협업 파이프라인 6대 문제 현상 및 개선안(`P1-1` `run.json` `target_sha` 갱신 주체 모순, `P1-2` 하위 스킬 내 `Hydrogen` $\to$ `Neon`/`Argon` 승격 규칙 통일, `P2-1` 다중 PC 워크트리 복원, `P2-2` Docker 미설치 PC의 Step 3 로컬 DB 검증 이관 표준화, `P2-3` `handoff.md` 수용 기준 슬림화, `P3-1` `Hydrogen`·`Neon`의 `Flash` 서브에이전트 활용) 검토서 [`docs/pipeline-collaboration-review.md`](pipeline-collaboration-review.md)를 생성하고, **Claude Opus** 2차 검증 과제(`pipeline-collab-6-items-opus-review` Step 1)를 `▶ READY`로 등록함(`r84-feedback-and-inbox` Step 3는 본 검토 완료 직후 `▶ READY`로 복원).
- **2026-11-19 (`R85` 결정 확정)**: 사용자 결정 5건을 권장안으로 확정함(예상 시각 시작·종료 분리, 새벽 종료 즉시 제외, `games.daily_reset_time` 도입, 요청 시각 입력 허용, `오늘 HH:mm 종료` 표시). 구현 Run 예약 대기.
- **2026-11-19 (`R85` 상세 설계 — Claude Opus)**: `docs/r85-schedule-time-design.md` 작성. 날짜 기준 유지 + `start_at`·`end_at`·예상 플래그 추가, 종료 판정은 시각 우선. 게임별 서버 초기화 시각은 입력 보조·표시 전용 `games.daily_reset_time`(KST)으로 도입 권장. 사용자 결정 5건 대기.
- **2026-11-19 (Gemini 4 다단계 운용 및 승격 기준 반영 — Gemini 4 Argon)**: 주간(7일) 쿼터인 `Argon` 보호를 위해 단기 리셋 쿼터인 **`Gemini 4 Hydrogen`을 Gemini 기본(Default Maker·Orchestrator·Reviewer)**으로 설정하고, **`Gemini 4 Neon` 1차 승격**(복합 상태/생명주기 구현·코어 수식/SQL/RPC 구현·반복 실패 디버깅·다단계 복합 Run 오케스트레이션; `Orchestrator` 호출 시 `src/**` 직접 수정 제한, `Maker` 배정 시 `src/**` 구현 허용) 및 **`Gemini 4 Argon` 2차 최상위 승격**(오픈 아키텍처/신규 명세·보안/원장/RLS 심층 감사·고위험 Run 통합 리뷰·메타 오케스트레이션; `src/**` 직접 수정 전면 금지) 기준을 `.agents/rules/collaboration.md`, `docs/collaboration-guide.md`, `CLAUDE.md`, `.agents/skills/chronoledger-orchestrator/SKILL.md`(`.claude/skills/` 동기화 포함)에 반영함.
- **2026-11-18 (`r84-feedback-and-inbox` Step 2 — Claude Sonnet)**: 건의 요청 모달·내 요청 카드·관리자 건의 대기열(`answer_feedback_request`)·상단바 알림 벨(`NotificationBell`, `mark_notifications_read`) 구현, 워크트리 `d7eef7a`(tsc·lint·Vitest 892개 통과, 실브라우저·실DB 미확인). Step 3(`Claude Opus` 통합 리뷰·병합) `▶ READY`.
- **2026-11-18 (`r84-feedback-and-inbox` Step 1 — Gemini 4 Hydrogen, GPT Codex 1순위 대체)**: `feedback_requests`·`notifications`·30일 보관 `pg_cron`(`purge_expired_notifications`)·`mark_notifications_read`·`answer_feedback_request`·기존 6개 요청 승인/반려 RPC 알림 생성 연동·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영 완료(워크트리 커밋 `0b93975`). `tsc`·`lint`·`git diff --check`·Vitest 69파일 862개 통과함. 현재 PC에 Docker 미설치로 로컬 DB 실행 검증은 미수행(사용자 지시로 Step 3 이관), Step 2(`Claude Sonnet`) `▶ READY` 전환함.
- **2026-11-18 (`r84-feedback-and-inbox` 활성화 — Gemini 4 Argon)**: `R84`(기타 건의 창구 `feedback_requests` + `public.notifications` 테이블·30일 보관 `pg_cron` 정리·앱 내 알림함 상단 벨 UI + 건의 답변·요청 승인/반려 시 알림 행 원자적 생성) 격리 워크트리 `.worktrees/r84-feedback-and-inbox`(브랜치 `collab/r84-feedback-and-inbox`, Base `ac71676`) 생성 및 Active Dispatch Queue 등록 완료. Step 1(`GPT Codex` / Fallback 1: `Claude Opus`·`Gemini 4 Hydrogen`) `▶ READY`.
- **2026-11-18 (`r89-push-notification-research` Step 2 — Gemini 4 Argon)**: `docs/push-notification-research.md` 검토 및 사용자 결정 6건 확정(1차 `R84` 건의 창구+앱 내 알림함 30일 보관 → 2차 `R39` 일일 알림 3종 KST 09:00 → 3차 `R96` Web Push → 4차 `R97` Tauri 실행 중 OS 알림). 후속 Run 예약 등록 및 `r89` 마감 완료(활성 Run 없음).
- **2026-11-18 (`r89` Step 1 — Claude Opus)**: 푸시 알림 설계 조사 문서 `docs/push-notification-research.md` 작성. 앱 내 알림함 → 일일 알림 → 웹 푸시 순서 권장, Tauri 웹 푸시 미지원 판정. Step 2(Gemini 4 Argon) `▶ READY`.
## Run `r89-push-notification-research` (`R89` 푸시 알림 설계 조사) 활성화 (2026-11-18)

- **수행 주체**: Gemini 4 Argon (`Orchestrator & Architect`, 사용자 지시)임.
- **내용**: 예약 과제 `R89`(웹 푸시 PWA·iOS·Tauri v2 알림 지원 범위, Supabase Edge Function + `pg_cron`/이벤트 발송 구조, 구독·설정 테이블 및 RLS/로그아웃·탈퇴 정리, `R39` 일정·예정 지출 알림 및 `R84` 건의 답변 알림 통합 설계 조사)를 활성 Run `r89-push-notification-research`(문서 전용, Base `d5b9b74`)로 등록하고 Step 1(`Claude Opus`)을 `▶ READY`로 전환함.
- **다음 단계**: `Claude Opus`가 `docs/push-notification-research.md`를 작성한 뒤 Step 2(`Gemini 4 Argon`)에서 사용자 결정을 확인하고 `R84` 착수로 연결함.

- **2026-11-18 (`skill-support-check` Step 4 — Claude Opus)**: Antigravity 결과 반영(사본 불필요), `agent_rules.md`·`document_location.md`에 `trigger: always_on` 추가, `AGENTS.md` 도구별 Skill 안내 갱신. Run 마감, 활성 Run 없음.
- **2026-11-18 (`skill-support-check` Step 3 — Gemini 4 Argon)**: Google Antigravity IDE에서 `.agents/skills/*/SKILL.md` 6개 원본이 별도 사본 없이 `<skills>`에 자동 인식(Progressive Disclosure)되고, `<user_rules>`에는 `AGENTS.md`와 YAML frontmatter `trigger: always_on`이 있는 `.agents/rules/collaboration.md`·`language.md`만 상시 주입됨(`agent_rules.md`·`document_location.md`·`handoff.md`는 frontmatter 부재로 미주입)을 확인해 `docs/handoff.md` 결과 표에 기록함.

## 지침 토큰 절감: 운영 문서 보관 분리·Skill 분리 (2026-11-18)

- **수행 주체**: Claude Opus (사용자 지시)임.
- **보관 분리**: `docs/handoff.md` 3,295줄 → 활성 큐·체크포인트·예약 요약·직전 Run만 남김. 끝난 Run·2026-11-12 이전 기록은 `docs/archive/{handoff,progress,changelog,to-do}-archive.md`로 옮김(커밋 `9bcb9d6`).
- **Skill 분리**: `.agents/skills/`에 handoff·orchestrator·maker·reviewer 정리, docs-closeout·sql-migration 신설. Claude용 사본 `.claude/skills/`와 동기화 스크립트 `Sync-Skills.ps1` 추가. `CLAUDE.md`·`AGENTS.md`·`copilot-instructions.md`는 "필요할 때만 읽기" 안내로 줄이고 중복 표·절차 제거함.
- **다음 단계**: 활성 Run `skill-support-check` Step 1(GitHub Copilot) `▶ READY`. Claude Skill 인식은 새 세션에서 확인 필요.

## R93 마이그레이션 운영 적용 (2026-11-16)

- 사용자가 운영 DB에 `MIGRATION_R93_INCOME_HISTORY.sql`을 적용하고 `sql/README.md` B표 R93 확인 쿼리로 검증을 마침. 수익 등록·삭제가 수익 내역과 총 자산에 함께 반영되는 상태임.
- **남은 확인 (사용자)**: 실브라우저(수익 등록·삭제와 총 자산 변화).

## Run `r93-income-history-db-and-ui` 완료 — `main` 병합 `a1f17e0` (2026-11-16)

- **수행 주체**: Claude Opus (`Reviewer & Orchestrator`, Step 3)임.
- **경과**: Step 1·2 브랜치가 다른 PC에만 있어 한때 `🛑 BLOCKED` 처리함 → 사용자가 브랜치를 push해 해제함.
- **결과**: 수익 내역 테이블(`incomes`)과 원자적 RPC(`record_income`·`delete_income`)로 수익 기록과 총 자산을 함께 관리함. 지출 화면에 수익 내역 탭(조회·삭제) 추가. 리뷰 P1~P3 없음, P4 2건은 to-do `R95`.
- **검증**: 🐳 로컬 DB에서 마이그레이션 2회 적용·`TESTS.sql` 전체 통과, 병합 후 `main` Vitest 1484개 통과함.
- **남은 작업 (사용자)**: 운영 DB에 `MIGRATION_R93_INCOME_HISTORY.sql` 적용·확인 쿼리, 실브라우저 확인.

## 게스트 모드 `/dashboard/games` 카드 UI 수정 및 커밋·푸시 (2026-11-16)

- **수행 주체**: Gemini 3.8 Flash 서브에이전트(`flash-ui-worker`, Gemini 4 Hydrogen 위임)임.
- **결과**: 게스트 모드 게임 카드의 아이콘 크기(`w-14 h-14` 래퍼 누락으로 인한 확대 현상)와 카드 레이아웃(`[아이콘] [게임명]` 상단 + `[일정 보기]` 하단 풀폭 버튼)을 로그인 카드 기준으로 정리하고 테스트를 보강함.
- **참고 확인**: 로컬 테스트 시 외부 URL 아이콘 3건(`403 Forbidden`)으로 인한 `GameIcon` 기본 아이콘 폴백은 외부 CDN 차단 때문이며, `/admin` `외부 아이콘 일괄 변환`(`wsrv.nl` 프록시 경유) 또는 수동 재저장으로 해소 가능함을 확인함.
- **검증**: `tsc --noEmit`, `npm run lint`, `src/app/dashboard/games/page.test.tsx`(47개 테스트) 통과 후 `main` 커밋 및 원격 푸시 완료함.

## `r93` Step 1 DB/RLS/RPC 완료 (2026-11-16)

- **수행 주체**: Claude Opus (GPT Codex 1순위 대체)임.
- **결과**: `public.incomes`(본인 조회 전용·RPC 전용 쓰기·삭제 대기 차단·탈퇴 정리), `record_income`·`delete_income` 원자 RPC, `SCHEMA.sql`·README·`TESTS.sql`·타입 반영. 워크트리 커밋 `7e8f702`.
- **검증**: tsc·lint·Vitest 69파일/848개·diff-check 통과. 로컬 DB 실행은 미실행(이 PC에 Docker·psql 없음, 사용자 지시로 SQL만 작성).
- **다음 단계**: Step 2(`Claude Sonnet`) `▶ READY`. 🐳 Step 3에서 로컬 DB 검증 필요.

## Run `r93-income-history-db-and-ui` (`R93` 수익 내역 DB/RPC 및 조회·삭제 UI) 등록 및 활성화 (2026-11-16)

- **수행 주체**: Gemini 4 Argon (`Orchestrator & Architect`)임.
- **배경**: 직전 Run `r91-r94-weekly-timeline-and-template-delete`(`R91`·`R92`·`R94`) 및 후속 UI 개선(`0844387`)이 마감됨에 따라, 다음 예약 과제인 **`R93` (수익 내역 저장·조회·삭제)** 격리 워크트리 `.worktrees/r93-income-history-db-and-ui`(브랜치 `collab/r93-income-history-db-and-ui`, Base `0844387`)를 생성하고 Dispatch Queue에 등록함.
- **단계 구성**:
  - **Step 1 (`▶ READY` — GPT Codex, 1순위 대체: Claude Opus / Gemini 4 Hydrogen)**: `sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql` 및 `sql/SCHEMA.sql`에 `public.incomes` 테이블(본인 `SELECT` RLS, 계정 삭제 대기 차단, `purge_expired_account_deletion_requests` 연동)과 총 자산 동기화 원자적 `SECURITY DEFINER` RPC 2종(`record_income`, `delete_income`), `sql/README.md` 확인 쿼리, `sql/tests/TESTS.sql` R93 시나리오, `src/types/database.types.ts` 타입을 구현함.
  - **Step 2 (`⏳ WAITING` — Claude Sonnet / Gemini 4 Hydrogen)**: `IncomeModal`의 `record_income` RPC 연동(미적용 DB 폴백 포함) 및 `/dashboard/expenses` 내 `[지출 내역 | 수익 내역]` 전환 탭·목록·삭제 확인 다이얼로그(`delete_income`) 및 Vitest 테스트를 구현함.
  - **Step 3 (`⏳ WAITING` — Claude Opus)**: 통합 정적 코드 리뷰(`review.json`·`test.json`), 로컬 DB 검증 및 `main` 병합 마감.

## 캘린더 배지 색상·주간 필터·관리자 캐릭터 페이지네이션 UI 개선 완료 (2026-11-16)

- **수행 주체**: Gemini 3.8 Flash 서브에이전트(`flash-ui-worker`, Gemini 4 Hydrogen 위임)임.
- **결과**: `BROADCAST` 색상 `#FF4A42` 통일, 캘린더 타일 기준 `VERSION`·`PICKUP` 색상 일치, 주간 목록 기본 `픽업(신규)` 및 `NEW`/`RERUN` `start_date` 기준 필터링, `/admin` 캐릭터 20개 페이지네이션 및 템플릿 버튼 위치 이동을 구현함.
- **검증**: `tsc --noEmit`, `npm run lint`, 수정 대상 Vitest 4개 파일(140개 테스트) 통과 및 사용자 실브라우저 확인 완료 후 `main`에 커밋함.

## `r91-r94` iteration-02 반영·`main` 병합 및 마감 완료 (2026-11-16)

- **수행 주체**: Gemini 4 Hydrogen (Gemini 4 Argon 1순위 대체)임.
- **결과**: 사용자 승인에 따라 Step 3 지적 4건(`R92-REV-001` 픽업 일정·대기 요청 영향 경고 추가, `R92-REV-002` 정식 캐릭터 삭제 호출 무조건 실행, `R94-REV-001` 필터 빈 주간 문구 구분, `R94-REV-002` 미사용 `splitVersionGroups`·테스트 삭제)을 반영해 커밋(`0d8a5b8`)하고, `iteration-02` 산출물(`review.json` `clean`, `test.json` `passed`) 스키마 검증 후 `main`에 병합(`703362e`) 및 워크트리를 정리함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 69파일 844개 테스트, `npm run build` 통과함(워크트리에 `.env.local`이 없어 빌드는 임시 공개 Supabase env로 검증).
- **남은 확인**: 데스크톱·모바일(375px) 주차별 타임라인 배치 및 `/admin` 템플릿 삭제 실브라우저 확인 대기 중임.

## `r91-r94` Step 3 통합 리뷰 완료 (2026-11-16)

- **수행 주체**: Claude Opus임.
- **결과**: Base `2b66cda` ↔ Target `8628d5d` 리뷰 `findings`(P3 1·P4 3, P1·P2 없음). tsc·lint·Vitest 69파일/847개·build 통과함. 산출물 커밋 `75e2520`(워크트리).
- **주요 지적**: 템플릿 삭제 경고에 픽업 일정·대기 요청에서 캐릭터가 빠진다는 안내 누락(`R92-REV-001`).
- **다음 단계**: Step 4(`Gemini 4 Argon`) `▶ READY`. 지적 반영 여부 판단·병합·문서 마감.

## R90 잠정 보류 및 `R91` 통합 Run 등록 (2026-11-16)

- **수행 주체**: Claude Opus (Gemini 4 Argon 1순위 대체, 사용자 지시)임.
- **R90**: 사용자 지시로 잠정 보류함. 사용자가 직접 호출할 때만 재개함.
- **활성 Run**: `r91-r94-weekly-timeline-and-template-delete`(R91·R94·R92, DB 변경 없음) 등록함. 워크트리 `.worktrees/r91-r94-weekly-timeline-and-template-delete`, Step 1(`Claude Sonnet`, R91+R94) `▶ READY`임.
- **다음 단계**: Claude Sonnet으로 전환 후 `"인수인계 문서를 확인해"` 입력.

## 디시인사이드 수집 2차 검증(`R90` Step 2) 완료 (2026-11-16)

- **수행 주체**: Claude Opus임. 문서 전용, 코드·DB 변경 없음.
- **결과**: `docs/dcinside-schedule-crawling-review.md` §6 추가함. 자동 수집은 약관 제16조①로 R86 네이버·HoYoLAB과 같은 등급이라 제외 권장, 대안으로 갤러리 바로가기 + 링크 붙여넣기(경로 A) 제시함. URL 대신 구조화 값 저장, 후보함 UX, R90 Step 1~4 수용 기준 확정안 작성함.
- **미검증**: Edge Function 출구 IP 차단, 정식·미니 갤러리 DOM(직접 요청 안 함).
- **다음 단계**: R90은 사용자 지시로 잠정 보류함(사용자가 직접 호출할 때만 재개). 활성 Run은 R91 통합 Run으로 넘김.

## 6대 AI 협업 모델 체제 확장 (`Gemini 4 Hydrogen` 추가, 2026-11-16)

- **수행 주체**: Gemini 4 Argon (`Orchestrator & Architect`)임.
- **배경 및 결정**: 사용자 요청 및 결정에 따라 기존 5대 모델 체제에 **`Gemini 4 Hydrogen`**을 추가하여 **6대 AI 모델 협업 체제**로 확장함.
- **`Gemini 4 Hydrogen` 역할 및 대체 체인**:
  - **기본 역할**: `Maker (Feature·UI·Test) & Sub-Orchestrator/Reviewer`
  - **담당 도메인**: 일반·복합 기능 및 UI 컴포넌트(`src/app/`, `src/components/`, `src/lib/`) 구현, Vitest 단위/통합 테스트, 정적 리뷰(`review.json`)·오케스트레이션 보조.
  - **대체(Fallback) 배치**: 주간 쿼터인 `Gemini 4 Argon`, `Claude Sonnet`, `GPT Codex`, `GitHub Copilot`, `Gemini 3.8 Flash`의 1순위급 대체 모델로 배치하고, `Gemini 4 Hydrogen` 자체의 대체 체인은 1순위 `Claude Sonnet / Opus`, 2순위 `GitHub Copilot`으로 설정함.
- **반영 파일**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/collaboration.md`, `.agents/rules/handoff.md`, `.agents/skills/handoff/SKILL.md`, `.agents/skills/chronoledger-orchestrator/SKILL.md`, `.github/copilot-instructions.md`, `docs/collaboration-guide.md`, `docs/handoff.md`.

## 디시인사이드 공지/공식 탭 수집 1차 검토(`R90`) 및 신규 요구사항 4건(`R91`~`R94`) 검토·등록 (2026-11-16)

- **수행 주체**: Gemini 4 Argon (`Orchestrator & Architect`)임.
- **디시인사이드 갤러리 공식 탭 수집 검토 (`docs/dcinside-schedule-crawling-review.md`)**:
  - 예시 링크(`https://gall.dcinside.com/mgallery/board/lists/?id=endfield&sort_type=N&search_head=10&page=1`) 실측 결과 HTTP 200 SSR HTML로 응답하며, `tr.ub-content.us-post`에서 글 번호(`data-no`), 말머리(`gall_subject`), 제목·원문 링크(`gall_tit`), 초 단위 KST 시각(`gall_date[title]`)을 Headless 브라우저 없이 추출 가능함을 확인함.
  - `gall.dcinside.com/robots.txt`는 `User-agent: * / Allow: /`(일부 비게임 갤러리만 Disallow)이나, 이용약관(2026-10-07 시행) 제11조 제3항 제13호 및 제16조 제1항은 사전 서면 동의 없는 크롤링을 금지함. 이에 따라 작성자 정보(`gall_writer`)·본문을 수집하지 않고 목록 1페이지 메타데이터만 관리자 전용 `schedule_candidates`에 저장하는 완화 설계와 **Claude Opus 2차 검증 체크리스트(5개 항목)**를 문서화하고 활성 Run `r90-dcinside-crawling-opus-review` Step 2(`Claude Opus`)를 `▶ READY`로 등록함.
- **신규 요구사항 4건 코드베이스 대조 및 등록 (`R91`~`R94`)**:
  - `R91`: `WeeklyScheduleList`에서 `end_date < todayDate` 일정 제외.
  - `R92`: 프리셋/템플릿 삭제 버튼 추가 (관리자 캐릭터 템플릿 삭제/초기화 vs 조합 프리셋 삭제 확인).
  - `R93`: `IncomeModal`이 `user_finances.total_asset`만 증액하고 수익 기록을 DB에 남기지 않는 구조적 누락을 확인하고, `public.incomes` 테이블·원장 동기화 RPC 및 `/dashboard/expenses` 수익 내역 조회·삭제 UI 과제로 등록함.
  - `R94`: 첨부 이미지(픽업지지 스타일)와 같이 주차별 리스트를 날짜순(`MM/DD(요일)` + `TODAY`) 타임라인 행 및 캐릭터 아바타(우하단 게임 아이콘 배지 오버레이) 레이아웃으로 개편하는 과제를 등록함.

> 2026-11-12 이전 기록은 [`docs/archive/progress-archive.md`](archive/progress-archive.md)로 옮김.
- **2026-11-30 (`R122` Step 1 완료 — GPT Codex Maker)**: Target `73c2b7e3e752b4196674ca61396e2b1891f9a603` 커밋함(미병합·미push). 비공개 `user-icons` WebP/GIF 2 MiB 버킷, canonical 경로 RLS, `user_characters`·`user_games` GIF/WebP 제약 및 README·전체 롤백 테스트를 추가함. 구버전·신규 스키마 두 경로에서 마이그레이션 각 2회와 `TESTS.sql` PASS, tsc·lint·Vitest 1,202건 통과함. 다음: Step 2 `Gemini 4 Neon (High)` 클라이언트 GIF 구현임.
