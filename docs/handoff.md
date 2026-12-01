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

#### 🧩 Run: `r125-gachanote-rename` *(`R125` 앱 이름 변경 ChronoLedger → 가챠노트(GachaNote))* · **Orchestrator**: Claude Opus `High` *(2026-12-01 등록, 사용자 직접 요청)*

- **워크트리·브랜치**: `.worktrees/r125-gachanote-rename`, `collab/r125-gachanote-rename` *(매니페스트 `artifacts/r125-gachanote-rename/run.json`, 커밋 `87e4c85`)*
- **명세**: [`docs/r125-gachanote-rename-spec.md`](r125-gachanote-rename-spec.md) §1(바꾸지 않는 것)·§2(이름 규칙 표)·§3(변경 대상)·§4(인수 기준 125-1~125-5, 사용자 전환 절차)·§5(모델 배정). 결정 커밋 `8145932`.
- **리뷰 범위**: Base `8145932e672c2bd607eabeab5cd5a3a23c49fef8` ↔ Step 1 Target `b49d43d16381c2b350c3703a2991a87558163b27`.
- **DB 변경**: 없음. 🐳 Docker 불필요. Rust 변경 있음(`src-tauri/src/lib.rs`, `tauri.conf.json`) → `cargo check` 필요. 결제·RLS·RPC 변경 금지.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: b49d43d16381c2b350c3703a2991a87558163b27)`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | Maker: 명세 §2·§3대로 이름·식별자 변경, 관련 테스트 갱신, `tsc`·lint·Vitest·`npm run build`·`check-public-pages`(실제 anon 환경)·`cargo check` 실행 후 커밋 | 인수 기준 125-1~125-5. 허용 파일: 명세 §3 목록과 관련 `*.test.*`, `README.md`(제품 소개 부분), 루트 `docs/handoff.md`·`docs/progress.md`. §1 예외(스킬·`docs/` 과거 기록·`sql/**`·저장소 이름·업데이트 주소)는 건드리지 않음 |
| **2** | **`✅ DONE (SHA: a830e34, main 병합 3395b91)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | Reviewer: Base↔Target 정적 리뷰(`review.json`)·`test.json`(위 검사 재실행, `git grep -i` 잔존 문자열 확인)·`main` 병합·문서 마감 | Maker와 다른 모델. 딥링크·업데이트 설정 누락 중점 확인 |
| **3** | **`🔄 IN_PROGRESS (새 Pages 프로젝트 gacha-note 배포 완료, 나머지 절차 남음)`** | **사용자** | 명세 §4 Step 3 전환 절차 1~8(새 Pages 프로젝트·Supabase Redirect URLs·Edge Function 재배포·옛 푸시 구독 정리·데스크톱 재설치·Search Console·옛 프로젝트 정리) | Step 2 병합 후 안내함 |

> **다음 단계**: **사용자** `R125` Step 3 — 명세 [`docs/r125-gachanote-rename-spec.md`](r125-gachanote-rename-spec.md) §4 Step 3의 1~8(새 Cloudflare Pages 프로젝트 `gacha-note`·환경 변수, Supabase Site URL·Redirect URLs, `send-notifications` 재배포, 옛 푸시 구독 정리, 새 주소 로그인·PWA·푸시·공개 페이지 확인, 데스크톱 옛 앱 제거 후 새 릴리스 설치·로그인 복귀 확인, Search Console 새 속성·sitemap, 옛 Pages 프로젝트·Search Console 속성 정리). 별도로 남은 사용자 확인: `avatar-blob-url-ownership` Step 2, `R116` sitemap 상태.

#### 📝 `r125-gachanote-rename` Step 1 완료 기록 (Claude Sonnet `Medium`, 2026-12-01)

- **SHA**: `b49d43d16381c2b350c3703a2991a87558163b27`(워크트리 `.worktrees/r125-gachanote-rename`, 미push). 48개 파일(`src/**` 앱 코드·테스트 약 40, `public/manifest.json`·`sw.js`, `src-tauri/tauri.conf.json`·`src/lib.rs`, `supabase/functions/send-notifications/index.ts`, `scripts/check-public-pages.mjs`, `desktop-release.yml`, `README.md` 소개 부분). DB·RLS·RPC·결제 변경 없음(125-5).
- **구현**: 명세 §2 값 그대로 — 화면 이름 `가챠노트`, `productName` `GachaNote`, `identifier` `com.gachanote.app`, 딥링크 `gachanote://auth/callback`, Tauri 이벤트 `gachanote://poll-notifications`, 저장 키 `gachanote:…`·`gachanoteMobileDrawer`·`gachanote_calendar_bg`, 서비스 워커 캐시 `gachanote-shell-v10`·`-data-v1`·`-game-assets-v1`(옛 캐시는 활성화 때 자동 정리됨), 내보내기 `gachanote-backup`·`gachanote-expenses`·`gachanote-incomes`, 릴리스 이름 `GachaNote Desktop`. 저장 키 이전 코드는 만들지 않음(명세대로 초기화 감수).
- **유지한 예외**: `tauri.conf.json`의 업데이트 주소(`github.com/Greentea0313/ChronoLedger/releases/...`), README의 `git clone`·저장소 이름, 스킬·`docs/` 과거 기록·`sql/**`. README에 개발 코드명 안내 1줄 추가. `git grep -i` 잔존은 이 항목뿐임(125-1).
- **검증(실행함)**: `tsc` 0, lint 0, Vitest 95파일/1263개, 실제 anon 환경 `next build` 성공 후 `check-public-pages` OK(공개 페이지 14개, 제목 `… | 가챠노트`·canonical `gacha-note.pages.dev`), `cargo check` 통과(2분 15초), 딥링크·`identifier`·이벤트 이름 일치를 `git grep`으로 확인(125-2·125-3). **미검증**: 데스크톱 실제 로그인 복귀(딥링크)·트레이·알림, 새 Pages 주소·Supabase Redirect URLs는 사용자 Step 3.
- **주의**: `identifier` 변경으로 옛 설치본은 자동 업데이트가 안 됨(명세 §4 Step 3-6). 원격 브랜치: push 안 함.

#### 📝 `r125-gachanote-rename` Step 2 리뷰·병합 기록 (2026-12-01, Claude Opus `High`)

- **범위**: Base `8145932` ↔ Target `b49d43d`. 산출물 `artifacts/r125-gachanote-rename/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `a830e34`, 두 JSON 스키마 검증 통과. `main` 병합 `3395b91`(충돌 없음). 원격 push 안 함.
- **리뷰 결과 `clean`**: 이전 이름 잔존은 명세 §1 예외(README 저장소 주소·코드명 안내, 업데이트 주소)뿐(125-1). 딥링크 스킴(`tauri.conf.json`)·`auth-adapter.ts` 콜백 URL·프로토콜 검사·Rust/TS 알림 이벤트 이름·`identifier`·`productName`·캐시·저장 키가 명세 §2와 일치(125-2·125-3). Rust는 설정의 스킴을 등록하므로 하드코딩 누락 없음. `sql/` 변경 없음(125-5).
- **검증**: `tsc`·lint·Vitest 95파일/1,263개, `NEXT_PUBLIC_SITE_URL=https://gacha-note.pages.dev`로 실제 anon 환경 build(제목 `… | 가챠노트`, canonical 새 주소, CSP 29개)·`check-public-pages` OK, `cargo check` 통과(증분). 병합 후 `main`에서 같은 검사 재통과. 데스크톱 실제 로그인 복귀·트레이·알림은 사용자 Step 3.

#### 🧩 리뷰 과제: `brand-logo-inner-outline` *(`R126` 가챠노트 로고 안쪽 외곽선 A안 · `main` 직접 수정)* · **등록**: Claude Opus `High` *(2026-12-01)*

- **배경**: 사용자 직접 요청으로 Opus가 로고 시안을 만들고 A안(인라인 하이라이트)을 결정·구현함. `.agents/rules/collaboration.md` §2.1-5에 따라 구현은 다른 모델이 리뷰함.
- **리뷰 범위**: Base `ea166e3`(결정 커밋: `docs/spec/revisions_and_decisions.md` 「가챠노트 로고 안쪽 외곽선」, 시안 `docs/design-previews/gachanote-logo-*.html`) ↔ Target `6819472`(구현). 변경 파일: 신규 `src/components/layout/brand-logo.tsx`·`.test.tsx`, `src/components/layout/topbar.tsx`, `src/app/auth/page.tsx`, `src/app/auth/callback/page.tsx`.
- **확인 기준**: ① 규격(글자 크기 100 기준 가장자리 2.5 안쪽에 두께 2 흰색 0.9 선, 선은 글자 모양으로 잘림)과 구현 일치 ② `clipPath` id가 화면에 여러 개 있어도 겹치지 않음 ③ 로고가 `role="img"`·이름 `가챠노트`로 한 번만 읽힘, 링크·제목의 접근성 이름 유지 ④ 다크·라이트 테마와 24px·28px에서 잘림·여백 이상 없음(정적 서버 화면 확인 권장) ⑤ `tsc`·lint·Vitest·`npm run build` 통과.
- **산출물**: `artifacts/brand-logo-inner-outline/iteration-01/review.json`·`test.json`(값은 이 절 기준, 매니페스트 없음). `main` 직접 수정이라 병합 없음, 리뷰어는 `src/**`를 고치지 않음.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`▶ READY`** | **Claude Sonnet (`Medium`)** *(Fallback: GPT Codex)* | Reviewer: 위 범위 정적 리뷰·재검증, 산출물 커밋, 루트 `docs/handoff.md`·`progress.md` 기록 | UI 표시 변경이라 Sonnet 범위. 문제 시 수정 행 추가 |

> **다음 단계**: **Claude Sonnet (`Medium`)** *(Fallback: GPT Codex)*으로 `"인수인계 문서를 확인해"`를 입력하면 `R126` 로고 리뷰를 진행함. `R125` Step 3 전환 절차(사용자)는 병행 가능.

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

### 🗂️ 직전 완료 Run 기록: `r116-public-game-pages` *(`R116` 공개 게임별 일정 페이지·robots·sitemap)*

- **Run ID**: `r116-public-game-pages` **(완료, `main` 병합 `7be4ae1`, Step 3 배포 확인·sitemap 제출 2026-12-01)** · **Maker**: Claude Sonnet `Medium` · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r116-public-game-pages` (브랜치 `collab/r116-public-game-pages`, 매니페스트 `artifacts/r116-public-game-pages/run.json`, 미삭제·원격 미push)
- **Base / Target**: `fde294e049f05c74fdd36a62b3cd9d6068919f4d` ↔ `8aa65dbe29f46c3a19695891cfe2259256a8fab3` *(Step 2 산출물 `0243b2b`, `main` 병합 `7be4ae1`)*
- **명세**: [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(P1~P13, 116-1~116-8). Step 1~3 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB 변경**: 없음. 운영 환경 변수 `NEXT_PUBLIC_SITE_URL=https://chronoledger.pages.dev` 설정(사용자). Search Console 소유 확인 파일 `public/google54fb4e9ae6e3d010.html`(`58370e6`).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 8aa65db)`** | **Claude Sonnet (`Medium`)** | 공개 페이지·범위 함수·최신화 컴포넌트·메타데이터·sitemap·robots·`/auth` 링크·산출물 검사 스크립트, CI 전용 빈 카탈로그 옵트아웃 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 7be4ae1)`** | **Claude Opus (`High`)** | 리뷰(P4 1건 `R116-REV-001`)·재검증·병합 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포, 게임 페이지 HTML·canonical·robots·sitemap 확인, Search Console sitemap 제출 | Run 종료. 제출 직후 상태 "가져올 수 없음"은 Google 처리 대기로 봄(사이트 쪽 `200`·`application/xml`·XML 정상 확인) |

#### 📝 `r116-public-game-pages` 핵심 요약 (2026-12-01)

- **구현**: 로그인 없이 보는 `/games`·`/games/<id>`를 빌드 시점에 anon 키 공개 데이터로 생성, 열람 시 최신 공식 일정으로 보완, canonical·OG·`robots.txt`·`sitemap.xml`. 조회 실패는 빌드 실패, CI만 빈 카탈로그 허용.
- **검증**: `tsc`·lint·Vitest 1,263개·build·`check-public-pages`, 배포본 HTML·canonical·sitemap(15개) 확인 완료.
- **후속**: `R116-REV-001`(P4, SITE_URL 없을 때 OG 이미지 `localhost`) — 운영에는 변수가 있어 영향 없음. Search Console 처리 상태 확인(사용자). 4주 뒤 색인 수는 운영 지표(P13).

