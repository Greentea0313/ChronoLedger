# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 리뷰 과제: `avatar-blob-url-ownership` *(`R124` 아바타 공유 Blob URL 해제 수정 독립 리뷰 · `main` 직접 수정)* · **등록**: Claude Opus `High` *(2026-12-01)*

- **배경**: 관리자 페이지 진입 후 설정 화면 프로필 사진이 깨지던 문제(공유 캐시 Blob URL을 `topbar.tsx`가 해제)를 Opus가 직접 요청으로 결정·구현함. `.agents/rules/collaboration.md` §2.1-5에 따라 구현은 다른 모델이 리뷰함(브라우저 수명 주기 → Opus·Neon 소관).
- **리뷰 범위**: Base `ed2c846`(결정 커밋) ↔ Target `b8e3eca`(구현 커밋). 변경 파일: `src/components/layout/topbar.tsx`·`.test.tsx`, `src/components/profile/profile-avatar-card.tsx`·`.test.tsx`. 결정: `docs/spec/revisions_and_decisions.md` 「2026-12-01 결정 갱신 (개인 아이콘 Blob URL 소유권)」, `docs/known-pitfalls.md` 56번.
- **확인 기준**: ① `downloadUserIcon`·`downloadProfileAvatar`·`getCustomCharacterIconUrl`로 받은 URL을 해제하는 호출부가 `src/**`에 남지 않음 ② `storage-upload.ts` 캐시는 교체·삭제·`clearUserIconCache()`에서만 해제함 ③ 화면이 직접 `createObjectURL`로 만든 URL 해제는 그대로임 ④ 회귀 테스트 2건이 수정 전 코드에서 실패함 ⑤ `tsc`·lint·Vitest·`npm run build` 통과.
- **산출물**: `artifacts/avatar-blob-url-ownership/iteration-01/review.json`·`test.json`(`run_id`·`base_sha`·`target_sha`는 이 절 값 사용, 매니페스트 없음). `main` 직접 수정이라 워크트리·병합 없음, 리뷰어는 `src/**`를 고치지 않음. P1~P2 발견 시 수정 행을 추가하고 `R116`은 대기 유지.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 740da7ce431a2c154e545c07af877e87a703fb08)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex, Fallback 2: Claude Sonnet `Medium`)* | Reviewer: 위 범위 정적 리뷰·재검증, 산출물 커밋, 루트 `docs/handoff.md`·`progress.md` 기록 | 확인 기준 ①~⑤ 통과, 차단 0건(비차단 P4 2건: `R124-REV-001`·`002`). `R116` Step 1 `▶ READY` 전환 |
| **2** | `⏳ WAITING` | **사용자** | 배포 후 관리자 페이지 진입 → 설정 화면 아바타(GIF 포함) 정상 표시 확인 | `R116` 진행을 막지 않음 |

#### 📝 `avatar-blob-url-ownership` Step 1 리뷰 완료 기록 (Gemini 4 Neon `High`, 2026-12-01)

- **리뷰 범위·산출물**: Base `ed2c84653f331053e6fbe1ec90fac1b3d27ebe3a` ↔ Target `b8e3eca32177f0f7e6879f5f64b5801011e75600` (`git merge-base --is-ancestor` 확인 및 `git diff b8e3eca HEAD -- src sql` 빈 diff 확인), 산출물 `artifacts/avatar-blob-url-ownership/iteration-01/review.json`·`test.json` 스키마 검증 후 커밋 `740da7c`(원격 push 안 함, `src/**` 미수정).
- **판정 (`findings`, 차단 0건 · P4 2건)**:
  - 확인 기준 ①~⑤ 충족 확인(`downloadUserIcon`·`downloadProfileAvatar`·`getCustomCharacterIconUrl` 호출부 전체 `revokeObjectURL` 제거, `storage-upload.ts` 캐시 교체·삭제·`clearUserIconCache` 단독 해제, 화면 직접 `createObjectURL` 해제 유지, `ed2c846` 대비 회귀 테스트 2건 실패 조건 정적 대조 완료).
  - 비차단 후속 `P4`: `R124-REV-001`(`profile-avatar-card.tsx:45` 업로드 직후 `URL.createObjectURL(blob)` 직접 생성분 미해제 — `downloadProfileAvatar` 캐시 재사용 또는 로컬 URL만 추적 해제 권장), `R124-REV-002`(`auth-context.tsx:94` `SIGNED_OUT` 시 `clearUserIconCache()` 미호출 — 결정 문서 정합용 선택 보완) → **2026-12-01 사용자 직접 요청으로 Gemini 4 Neon `High`가 2건 모두 `main` 반영 완료함**(원격 미push).
- **동적 검증 (전부 통과)**: `npx tsc --noEmit`, `npm run lint`(경고·오류 0), 대상 회귀 테스트 3파일 32건, 전체 `npx vitest run`(92파일 1,231건 PASS), `npm run build`(17/17 정적 페이지·CSP 14 HTML 주입). 미실행: 배포 후 관리자→설정 실화면 확인(Step 2 사용자 대상).

> **다음 단계**: **사용자** `R116` Step 3 마무리 — Google Search Console에 `https://chronoledger.pages.dev/sitemap.xml` 제출. 끝나면 `"인수인계 문서를 확인해"`로 알려 주면 Run을 마감함. `avatar-blob-url-ownership` Step 2(관리자 진입 → 설정 아바타 확인)도 이번 배포로 확인 가능함.

#### 🧩 Run: `r116-public-game-pages` *(`R116` 공개 게임별 일정 페이지·SEO — Step 1 재개)*

- **활성 Run**: **`R116` 공개 게임별 일정 페이지·SEO (`r116-public-game-pages`)**
- **Base / Worktree**: `fde294e049f05c74fdd36a62b3cd9d6068919f4d` *(2026-12-01 워크트리 재생성 기준, 최초 `442fb69`)* / `.worktrees/r116-public-game-pages`. 승인 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(결정 P1~P13·인수 기준 116-1~116-8)·§7 기준임. `R120`~`R122` 및 `R124` 리뷰 완료에 따라 Step 1을 재개함.
- **DB 변경**: 없음. 🐳 Docker 불필요. 새 환경 변수 `NEXT_PUBLIC_SITE_URL`(없으면 canonical·sitemap 항목만 생략, 빌드 경고). 개인 데이터 비노출(공개 `games`·`is_official` 일정·픽업 캐릭터 이름만, anon 키 전용).
- **주의 (명세 §6.1)**: 빌드 시점 서버 컴포넌트는 이 코드베이스의 새 관례임(P2). 빌드 시점 조회 실패는 빌드 실패(P9). Cloudflare Pages `_redirects` 규칙이 생성 HTML보다 앞서면 빈 SPA 셸이 나갈 수 있어 배포 뒤 확인(P11, 116-8).

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 8aa65dbe29f46c3a19695891cfe2259256a8fab3)`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | `Maker (R116 공개 페이지·메타데이터·sitemap)` | 명세 §6 전부(`src/lib/public-catalog.ts`·P4 범위 함수·`src/app/games/**`(목록·`[gameId]`, `generateStaticParams`·`dynamicParams = false`)·열람 시 최신화 클라이언트 컴포넌트·`generateMetadata`·`src/app/sitemap.ts`·`src/app/robots.ts`·`/auth` 링크·`public/_redirects` 점검·빌드 산출물 검사 스크립트·테스트)·인수 기준 116-1~116-7. 기존 `/auth`·`/dashboard/**`·`/admin`·데스크톱 빌드 영향 금지. `service role` 키 참조 금지. 허용 파일: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/auth/page.tsx`(링크 1건), `public/_redirects`(필요 시), `scripts/inject-csp.mjs`(필요 시), 빌드 산출물 검사 스크립트, 루트 `docs/handoff.md`, `docs/progress.md` | ✅ 아래 Step 1 완료 기록 |
| **2** | **`✅ DONE (SHA: 0243b2b, main 병합 7be4ae1)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Reviewer` | Step 1 완료 후 착수. 공개 범위(개인 데이터 비노출)·CSP·정적 export 경계·빌드 실패 처리 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`next build`·`out/games/*.html` 검사)·`main` 병합·문서 마감 | `▶ 착수 가능` |
| **3** | **`🔄 IN_PROGRESS (배포·HTML·sitemap 확인 완료, Search Console 제출 남음)`** | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포·`curl`로 생성 HTML 확인·Search Console sitemap 제출(116-8) | Step 2 완료 후 안내함 |

#### 📝 `r116-public-game-pages` Step 1 완료 기록 (Claude Sonnet `Medium`, 2026-12-01)

- **SHA**: `8aa65dbe29f46c3a19695891cfe2259256a8fab3`(워크트리 `.worktrees/r116-public-game-pages`, 미push). Base `fde294e049f05c74fdd36a62b3cd9d6068919f4d`. 최초 등록 워크트리·브랜치가 로컬·원격에 없어 같은 Run ID로 **현재 `main` 기준 재생성**함(명세 §6의 Base 최신화 점검 겸함). 변경 11개: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/page.tsx`, `src/app/games/[gameId]/page.tsx`·`public-game-schedules.tsx`·`.test.tsx`, `src/app/sitemap.ts`·`robots.ts`·`sitemap.test.ts`, `scripts/check-public-pages.mjs`, 수정 `src/app/auth/page.tsx`(링크 1건).
- **구현**: 빌드 시점 서버 컴포넌트가 anon 키 `fetch`로 공개 데이터만 조회(P2·P3), 범위 함수(P4), 열람 시 최신화 클라이언트 컴포넌트(P5), `generateMetadata`·OG(P6), `NEXT_PUBLIC_SITE_URL` 유무 처리(P7), sitemap·robots(P8), 조회 실패 시 빌드 실패(P9), `/auth` 링크·공개 페이지 안내 링크(P10). `public/_redirects`·`inject-csp.mjs`는 수정하지 않음(CSP는 새 HTML에도 자동 주입됨, P11은 배포 뒤 확인).
- **검증(실행함)**: `tsc` 0, lint 0, Vitest 95파일/1260개(신규 35개), `git diff --check` 통과. 실제 Supabase 환경 변수(`.env.local`, 읽기 전용 anon)로 `next build` 성공(공개 페이지 14개 생성) 후 `node scripts/check-public-pages.mjs` OK(SITE_URL 있음·없음 두 경우). 정적 서버로 연 게임 페이지가 JS 없이 게임명·일정을 담고 콘솔에 CSP 위반 메시지 없음. 116-1~116-7 대응. **미검증**: 116-8(배포 뒤 Cloudflare Pages `_redirects` 우선순위·`curl`·Search Console)은 사용자 Step 3.
- **✅ CI 빌드 충돌 해결(사용자 결정 A, 2026-12-01)**: `ci.yml`이 가짜 Supabase 주소로 빌드해 P9와 충돌하던 문제를 **CI 전용 옵트아웃**으로 해결함. `PUBLIC_CATALOG_ALLOW_EMPTY=1`(`ci.yml` job env에만 설정)이면 조회 실패 때 빈 카탈로그로 진행하고, 빈 `generateStaticParams()`가 export에서 거부되므로 자리표시 경로 `/games/empty-catalog` 1개를 만듦. 변수가 없으면(운영·릴리스) P9대로 실패함. **확인함**: 가짜 주소+옵트아웃 → 빌드 성공, 가짜 주소·옵트아웃 없음 → 빌드 실패(`ENOTFOUND`), 실제 환경 → 14개 생성·`check-public-pages` OK. Vitest 95파일/1263개(신규 3). 데스크톱 릴리스 워크플로(`desktop-release.yml`)에는 이 변수를 넣지 않음. 후속 커밋 `8aa65dbe29f46c3a19695891cfe2259256a8fab3`가 Step 1의 새 Target임(`ca2e26a`는 그 부모).
- **참고**: 로컬 빌드 검증용 `.env.local`은 워크트리에 복사해 사용했고 git 제외 파일임(커밋 안 됨). 원격 브랜치: push 안 함.

#### 📝 `r116-public-game-pages` Step 2 리뷰·병합 기록 (2026-12-01, Claude Opus `High`)

- **범위**: Base `fde294e` ↔ Target `8aa65db`(Step 1 + CI 옵트아웃). 산출물 `artifacts/r116-public-game-pages/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `0243b2b`, 두 JSON 스키마 검증 통과. `main` 병합 `7be4ae1`(충돌 없음). 원격 push 안 함.
- **리뷰 결과 `findings`(차단 0건, P4 1건)**: `R116-REV-001` — `NEXT_PUBLIC_SITE_URL`이 없으면 `metadataBase`가 없어 상대 경로 기본 OG 이미지가 `http://localhost:3000/icons/icon-512.png`로 출력됨(`/games`와 `game-assets` 아이콘이 없는 게임 1개). 변수를 설정하면 정상. 공개 범위(anon 키만·`is_official`·`APPROVED`·캐릭터 이름만), 서비스 역할 키 미사용, P9 빌드 실패·CI 전용 옵트아웃 경계, robots·sitemap 확인. `ci.yml` 수정은 허용 파일 밖이나 사용자 결정 A로 기록돼 있어 지적하지 않음.
- **검증**: `tsc`·lint·Vitest 95파일/1,263개, 실제 읽기 전용 anon 환경 `next build`(게임 페이지 14개·CSP 29개 HTML)·`check-public-pages` OK(SITE_URL 있음·없음 두 경우), 가짜 주소+옵트아웃 빌드 성공(자리표시 1개)·옵트아웃 없음 빌드 실패(`ENOTFOUND`) 재현. 병합 후 `main`에서 같은 검사 재통과. 브라우저 CSP 확인은 Step 1 Maker 결과에 의존(재실행 안 함).
- **남음**: 사용자 Step 3(116-8). `R116-REV-001`은 `docs/to-do.md` `R116` 하위 항목으로 등록함.

#### 📝 `r116-public-game-pages` Step 3 진행 기록 (2026-12-01, 사용자 배포 + Claude Opus 확인)

- **사용자**: `NEXT_PUBLIC_SITE_URL` 설정·배포 후 `view-source:`로 게임 페이지 HTML에 게임명(`명일방주 픽업·버전 일정`)이 들어 있음을 확인함 → P11(빈 SPA 셸 아님) 충족, `_redirects` 수정 불필요.
- **배포본 확인 (Claude Opus, `https://chronoledger.pages.dev`)**: 게임 페이지 canonical이 운영 주소, `og:image`는 `game-assets` 공개 URL, 목록 페이지 `og:image`는 `https://chronoledger.pages.dev/icons/icon-512.png`(`R116-REV-001`의 `localhost` 현상 없음), CSP 메타 있음, `robots.txt` 200(앱 경로 Disallow·Sitemap 줄), `sitemap.xml` 200·`application/xml`·주소 15개.
- **남음**: Google Search Console에 `https://chronoledger.pages.dev/sitemap.xml` 제출(사용자). 제출하면 Run을 마감함. 4주 뒤 색인 수 확인은 운영 지표(P13)로 Run 조건 아님.

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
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

### 🗂️ 직전 완료 Run 기록: `r122-personal-gif-uploads` *(`R122` 개인 이미지 4종 애니메이션 GIF 업로드 지원)*

- **Run ID**: `r122-personal-gif-uploads` **(완료, `main` 병합 `dac4af6`, Step 4 사용자 확인 2026-12-01)** · **Orchestrator**: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r122-personal-gif-uploads` (브랜치 `collab/r122-personal-gif-uploads`, 매니페스트 `artifacts/r122-personal-gif-uploads/run.json`, 미삭제·원격 미push)
- **Base / Target**: `336d9f8459f4d2bc18cafd04274465ef789d0919` ↔ `5e66648fbcae9bf0267c03ee818920243dbed101` *(Step 3 산출물 `4a31cff`, `main` 병합 `dac4af6`, P4 보완 `058abfe`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §4(`122-1`~`122-8`). Step 1~4 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB 변경**: 있음(`MIGRATION_R122_PERSONAL_GIF_ICONS.sql`). 운영 적용·배포 후 개인 이미지 4종 GIF 확인 완료(사용자, 2026-12-01).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 73c2b7e)`** | **GPT Codex** | 🐳 `user-icons` 버킷 2 MiB·WebP/GIF, 경로 정규식·`..` 차단 RLS, `custom_icon_path` `.gif` CHECK | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (SHA: 5e66648)`** | **Gemini 4 Neon (`High`)** | GIF 검증·원본 보존, 반대 확장자 정리, 개인 이미지 4종 `allowGif` | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (main 병합 dac4af6)`** | **Claude Opus (`High`)** | 🐳 통합 리뷰(P4 3건)·로컬 DB 2경로·병합 | P4 3건은 `058abfe`로 보완 |
| **4** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | 운영 적용·배포, 프로필·게임·캐릭터 아이콘·캘린더 배경 GIF 업로드·유지 확인(`122-8`) | Run 종료 |

#### 📝 `r122-personal-gif-uploads` 핵심 요약 (2026-12-01)

- **구현**: 개인 이미지 4종(프로필 아바타·구독 게임 아이콘·보유 캐릭터 아이콘·캘린더 배경)에 GIF(2 MiB·4096px 이하) 원본 업로드, 공용 카탈로그·분류 아이콘·제보는 정적 WebP 유지.
- **검증**: 🐳 로컬 DB 2경로 `TESTS.sql` PASS, `tsc`·lint·Vitest·`next build` 통과, 사용자 실기기 확인 완료.
- **후속**: 관리자 진입 후 아바타가 깨지는 문제는 `R124`(`b8e3eca`)로 고쳐 독립 리뷰 대기 중.

