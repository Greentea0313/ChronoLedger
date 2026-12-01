# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r122-personal-gif-uploads` *(`R122` 개인 이미지 4종 애니메이션 GIF 업로드 지원)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-11-30 등록)*

- **워크트리·브랜치**: `.worktrees/r122-personal-gif-uploads`, `collab/r122-personal-gif-uploads` *(매니페스트 `artifacts/r122-personal-gif-uploads/run.json`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §4(`122-1`~`122-8`)·§6(모델 배정). 세부는 명세를 따름.
- **리뷰 범위**: Base `336d9f8459f4d2bc18cafd04274465ef789d0919` ↔ Step 1 `73c2b7e3e752b4196674ca61396e2b1891f9a603` ↔ Step 2 `5e66648fbcae9bf0267c03ee818920243dbed101`. Step 1·2 범위를 Step 3에서 통합 리뷰함.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R122_PERSONAL_GIF_ICONS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`). 🐳 **Docker Desktop 필요**(Step 1·3). 공용 `game-assets` 버킷·결제 RPC 변경 없음.
- **후속 Run 순서**: `R122` → `R116`(`r116-public-game-pages`) 재개. `R122` 마감 뒤 `R116` Step 1을 `▶ READY`로 전환함.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 73c2b7e3e752b4196674ca61396e2b1891f9a603)`** | **GPT Codex** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`)* | 🐳 SQL·Storage: `user-icons` 버킷(`2MiB`, `image/webp`·`image/gif`) 멱등 선언, 경로 traversal/정규식 RLS 가드, `user_characters`/`user_games` `custom_icon_path` `.gif` 허용 CHECK, `SCHEMA.sql`·`README.md`·`TESTS.sql` 동기화, 로컬 DB 2경로 각 마이그레이션 2회·전체 테스트 PASS | 명세 §4.1(4)(`122-1`~`122-3`). 허용 파일: `sql/migrations/MIGRATION_R122_PERSONAL_GIF_ICONS.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`(필요 시), 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 5e66648fbcae9bf0267c03ee818920243dbed101)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Sonnet `Medium` / Claude Opus `High`)* | 클라이언트: `preparePersonalImageBlob`(GIF 매직바이트·2MB·4096px 검증, `wsrv.nl` `output=gif&n=-1`), `isLowResolutionFile` GIF 제외, `storage-upload` `.gif`/`.webp` 처리 및 반대 확장자 정리, 개인 이미지 4종(프로필·게임/캐릭터 커스텀·캘린더 배경) `allowGif` 활성화(공용 카탈로그·제보·관리자 `allowGif=false` 유지), Vitest·`tsc`·`lint`·`build` | 명세 §4.1(1~3)(`122-4`~`122-7`). 19개 파일 커밋 완료(미병합·미push; 캐릭터 아이콘 다이얼로그 위치 `src/components/character/character-roster.tsx` 포함) |
| **3** | **`✅ DONE (SHA: 4a31cff87b2576d5f9c38ba495b5aff91f72ec9b, main 병합 dac4af6)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High`)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`)·`test.json`(🐳 로컬 DB 2경로·`TESTS.sql`·`tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `user-icons` RLS 경로 traversal 차단·공용 `game-assets` 정적 WebP 불변·CSP(`sw.js` `user-icons` 비개입) 확인. 허용: `artifacts/r122-personal-gif-uploads/**`, 루트 운영 문서 |
| **4** | **`🔄 IN_PROGRESS (개인 아이콘 3종 확인 완료, 캘린더 배경 확인 남음)`** | **사용자** | 운영 DB 마이그레이션 적용·확인 쿼리·웹 배포 후 프로필 아바타·구독 게임·캐릭터·캘린더 배경에 움직이는 GIF 업로드·새로고침 유지 확인(`122-8`) | Step 3 병합 후 안내함 |

#### 📝 `r122-personal-gif-uploads` Step 1 완료 기록 (GPT Codex)

- **Target SHA**: `73c2b7e3e752b4196674ca61396e2b1891f9a603`임. 워크트리 `.worktrees/r122-personal-gif-uploads`, 브랜치 `collab/r122-personal-gif-uploads`; 원격 push 안 함.
- **변경 파일**: `sql/migrations/MIGRATION_R122_PERSONAL_GIF_ICONS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`임.
- **구현·판단**: 비공개 `user-icons` 버킷을 2 MiB WebP/GIF로 동기화하고 본인 UID의 canonical 경로만 업로드·수정하도록 RLS를 강화함. 기존 구버전 체크 제약을 제거해 GIF/WebP 제약으로 교체하며 기존 비정상 경로 행은 선검사함. 공용 `game-assets`는 WebP 설정을 유지함.
- **검증**: 구버전 스키마 업그레이드 경로와 신규 `SCHEMA.sql` 경로 각각 마이그레이션 2회 및 전체 `TESTS.sql` 롤백 PASS함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(90파일·1,202건), `git diff --check` 통과함.
- **남은 작업**: Step 2 클라이언트 GIF 검증·업로드·UI 구현 및 검증임.

#### 📝 `r122-personal-gif-uploads` Step 2 완료 기록 (Gemini 4 Neon `High`, 2026-11-30)

- **Target SHA**: `5e66648fbcae9bf0267c03ee818920243dbed101` *(워크트리 `.worktrees/r122-personal-gif-uploads`, 브랜치 `collab/r122-personal-gif-uploads`, 원격 브랜치: push 안 함)*.
- **변경 파일 (19개)**: `src/lib/image-resizer.ts`, `src/lib/image-resizer.test.ts`, `src/lib/image-upscaler.ts`, `src/lib/image-upscaler.test.ts`, `src/lib/storage-upload.ts`, `src/lib/storage-upload.test.ts`, `src/lib/calendar-bg-storage.ts`, `src/lib/calendar-bg-storage.test.ts`, `src/components/ui/image-source-dialog.tsx`, `src/components/ui/image-source-dialog.test.tsx`, `src/components/profile/profile-avatar-card.tsx`, `src/components/profile/profile-avatar-card.test.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`, `src/app/dashboard/characters/page.tsx`, `src/app/dashboard/characters/page.test.tsx`, `src/components/character/character-roster.tsx`*(캐릭터 커스텀 아이콘 `ImageSourceDialog`가 실제 위치한 하위 컴포넌트)*, `src/components/calendar/calendar-bg-customizer.tsx`, `src/components/calendar/calendar-bg-customizer.test.tsx`. (`sql/**`·`public/sw.js`·`scripts/inject-csp.mjs`·`run.json` 무변경)
- **구현·판단 요약**:
  - `image-resizer.ts`: `MAX_GIF_INPUT_SIZE`(2MB)·`MAX_GIF_DIMENSION`(4096)·`hasGifMagicBytes`(`GIF87a`/`GIF89a`)·`isGifFile`·`validateGifFile`·`preparePersonalImageBlob` 추가함. 유효 GIF는 `<canvas>` 재인코딩 없이 원본 바이트 보존, `fetchImageFile`의 `wsrv.nl` 폴백은 `.gif` URL(대소문자 무관)일 때 `output=gif&n=-1` 적용함. 기존 `resizeImageToWebP`/`convertIconSourceToDataUrl`은 정적 WebP 전용 유지함.
  - `image-upscaler.ts`: `isLowResolutionFile`에서 GIF(MIME 또는 `GIF87a`/`GIF89a` 시그니처)는 `false` 반환해 AI 업스케일 토글 비노출 보장함.
  - `storage-upload.ts`: `blob.type === "image/gif"`에 따라 `.gif`/`.webp` 경로·`contentType` 분기, 업로드 직후 `listFolderNames`에 신규 파일명 반영 및 반대 확장자 객체 비동기 정리(실패 무시), 다운로드 시 `customIconPath` 우선 조회 및 미전달 시 `.gif`→`.webp` 순 확인, 삭제 시 존재하는 `.gif`/`.webp` 모두 제거하도록 구현함.
  - 개인 이미지 4종 UI: `ImageSourceDialog`에 `allowGif`(기본 `false`) 추가해 프로필 아바타·구독 게임 커스텀 아이콘(`user_games.custom_icon_path`)·보유 캐릭터 커스텀 아이콘(`character-roster.tsx` + `user_characters.custom_icon_path`)에만 `allowGif`와 `preparePersonalImageBlob`을 연결하고, 캘린더 배경(`compressCalendarBgImage`·`CalendarBgCustomizer`)도 GIF 원본 보존 및 `image/gif` 허용 반영함. 공용 카탈로그·분류 아이콘·제보 모달(`admin/**`·`request-submission-modal.tsx`)은 기본 `allowGif=false` 정적 WebP 유지함.
- **실행 검증 (전부 통과)**: `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0), `npx vitest run`(90파일 1,218건 PASS), `npm run build`(17/17 정적 페이지·CSP 14 HTML 주입, 워크트리 임시 플레이스홀더 Supabase 환경변수 사용).
- **미실행 항목**: 🐳 로컬 DB 2경로 통합 게이트(Step 3 Reviewer 수행 대상), 운영 DB 적용·웹 배포 후 실기기 움직이는 GIF 확인(`122-8`, Step 4 사용자 확인 대상).

#### 📝 `r122-personal-gif-uploads` Step 3 리뷰·병합 기록 (2026-11-30, Claude Opus `High`)

- **범위**: Base `336d9f8` ↔ Target `5e66648`(Step 1·2 통합). 산출물 `artifacts/r122-personal-gif-uploads/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `4a31cff`, 두 JSON 스키마 검증 통과. `main` 병합 `dac4af6`(충돌 없음). 원격 push 안 함.
- **리뷰 결과 `findings`(차단 0건, P4 3건)**: `R122-REV-001`(프로필 아바타는 DB 경로가 없어 `.gif`를 우선 조회하므로 반대 확장자 삭제 실패 시 옛 GIF가 남을 수 있음), `R122-REV-002`(`image-upscaler.ts` GIF 시그니처 검사 중복), `R122-REV-003`(업로드 함수가 항상 경로를 돌려주므로 `?? getUserIconPath(...)` 폴백은 도달 불가). RLS 정규식·`..` 차단·CHECK 교체·`game-assets` 불변·결제 RPC 무변경 확인.
- **🐳 로컬 DB**: 업그레이드(DB 초기화 → Base `SCHEMA.sql` → 구버전 `user-icons` 버킷 → 마이그레이션 2회)·신규(DB 초기화 → 새 `SCHEMA.sql` → 마이그레이션 2회) 경로 각각 `TESTS.sql` 2회 PASS 67줄·최종 롤백 PASS, README 확인 쿼리 기대값 일치. 첫 시도는 이전 Run 상태가 남은 DB라 무효 처리 후 초기화해 다시 실행함.
- **병합 후 `main` 재검증**: `tsc`·lint·Vitest 90파일/1,218개·`npm run build`(CSP 14개 HTML) 통과.
- **보존 커밋**: 직전 Gemini 4 Neon이 남긴 미커밋 Step 2 기록(`docs/handoff.md`·`progress.md`)을 내용 그대로 `823ac3e`로 커밋함.
- **남음**: Step 4(사용자). 비차단 지적 3건은 `docs/to-do.md` `R122` 하위 항목으로 등록함.

#### 📝 `r122-personal-gif-uploads` Step 4 진행 기록 (2026-12-01, 사용자 확인)

- **확인 완료**: 운영 적용·배포 후 프로필 아바타·구독 게임 아이콘·보유 캐릭터 아이콘의 움직이는 GIF 업로드·표시를 사용자가 확인함.
- **남음**: 캘린더 배경 GIF 업로드·새로고침 유지 확인(`122-8` 나머지). 확인되면 Run을 마감하고 `R116` Step 1을 `▶ READY`로 전환함.
- **관련 수정**: 관리자 페이지 진입 후 프로필 사진이 깨지는 문제(공유 캐시 Blob URL을 Topbar가 해제)를 `main` `b8e3eca`로 고침(결정 `ed2c846`). 독립 리뷰 대기(GPT Codex 또는 Claude Sonnet `Medium`).

> **다음 단계**: **사용자** Step 4 — 운영 DB에 `MIGRATION_R122_PERSONAL_GIF_ICONS.sql` 적용(기존 비정상 `custom_icon_path` 행이 있으면 마이그레이션이 중단되므로 오류 시 알려 줄 것)·`sql/README.md` 확인 쿼리, `main` push 배포, 프로필 아바타·구독 게임·캐릭터·캘린더 배경에 움직이는 GIF 업로드·새로고침 유지 확인(`122-8`). 완료 후 `R116` Step 1(**Claude Sonnet `Medium`**)을 `"인수인계 문서를 확인해"`로 재개함.

#### ⏳ 대기 Run: `r116-public-game-pages` *(`R122` 완료 후 Step 1 재개)*

- **대기 Run**: **`R116` 공개 게임별 일정 페이지·SEO (`r116-public-game-pages`)**
- **Base / Worktree**: `442fb6965b6c170eea66af2f817b1f2190353c33` / `.worktrees/r116-public-game-pages`. 승인 명세 [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §6(결정 P1~P13·인수 기준 116-1~116-8)·§7 기준임. 사용자 결정(2026-11-30 `U8`)에 따라 신규 요구사항 `R120`~`R122` 완료 후 Step 1을 재개함.
- **DB 변경**: 없음. 🐳 Docker 불필요. 새 환경 변수 `NEXT_PUBLIC_SITE_URL`(없으면 canonical·sitemap 항목만 생략, 빌드 경고). 개인 데이터 비노출(공개 `games`·`is_official` 일정·픽업 캐릭터 이름만, anon 키 전용).
- **주의 (명세 §6.1)**: 빌드 시점 서버 컴포넌트는 이 코드베이스의 새 관례임(P2). 빌드 시점 조회 실패는 빌드 실패(P9). Cloudflare Pages `_redirects` 규칙이 생성 HTML보다 앞서면 빈 SPA 셸이 나갈 수 있어 배포 뒤 확인(P11, 116-8).

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`⏳ WAITING`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | `Maker (R116 공개 페이지·메타데이터·sitemap)` | 명세 §6 전부(`src/lib/public-catalog.ts`·P4 범위 함수·`src/app/games/**`(목록·`[gameId]`, `generateStaticParams`·`dynamicParams = false`)·열람 시 최신화 클라이언트 컴포넌트·`generateMetadata`·`src/app/sitemap.ts`·`src/app/robots.ts`·`/auth` 링크·`public/_redirects` 점검·빌드 산출물 검사 스크립트·테스트)·인수 기준 116-1~116-7. 기존 `/auth`·`/dashboard/**`·`/admin`·데스크톱 빌드 영향 금지. `service role` 키 참조 금지. 허용 파일: 신규 `src/lib/public-catalog.ts`·`.test.ts`, `src/app/games/**`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/auth/page.tsx`(링크 1건), `public/_redirects`(필요 시), `scripts/inject-csp.mjs`(필요 시), 빌드 산출물 검사 스크립트, 루트 `docs/handoff.md`, `docs/progress.md` | `⏳ R122 완료 후 재개 (결정 U8)` |
| **2** | **`⏳ WAITING`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Reviewer` | Step 1 완료 후 착수. 공개 범위(개인 데이터 비노출)·CSP·정적 export 경계·빌드 실패 처리 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`next build`·`out/games/*.html` 검사)·`main` 병합·문서 마감 | `⏳ Step 1 완료 대기` |
| **3** | `⏳ WAITING` | **사용자** | `NEXT_PUBLIC_SITE_URL` 설정·배포·`curl`로 생성 HTML 확인·Search Console sitemap 제출(116-8) | Step 2 완료 후 안내함 |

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

### 🗂️ 직전 완료 Run 기록: `r121-settings-tauri-weekly-and-scrollbar` *(`R121` 설정 2탭·Tauri 시작 해상도·주차별 지출 확정/흐림·스크롤바 통일)*

- **Run ID**: `r121-settings-tauri-weekly-and-scrollbar` **(완료, `main` 병합 `310b17edbad17fd64625a1a1406883934873d668`, Step 3 사용자 실기기 확인 2026-11-30)** · **Orchestrator**: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r121-settings-tauri-weekly-and-scrollbar` (브랜치 `collab/r121-settings-tauri-weekly-and-scrollbar`, 매니페스트 `artifacts/r121-settings-tauri-weekly-and-scrollbar/run.json`, 미삭제·원격 미push)
- **Base / Target**: `63c0765e2e065becd023451da2376c6d03ac87f6` ↔ `ebcea6fd62b5931b495885767e7692cd21c04074` *(Step 2 산출물 `5a59c46`, `main` 병합 `310b17e`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §3(`121-1`~`121-8`). Step 1~2 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB 변경**: 없음. **Rust 변경**: 있음(`src-tauri/src/lib.rs`). 웹 배포·데스크톱 릴리스 및 실기기 확인(`121-8`) 완료(사용자, 2026-11-30).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ebcea6f)`** | **Gemini 4 Neon (`High`)** | 설정 `[개인/알림]` 2탭(`?tab=notifications`), Tauri `DesktopResolutionCard` + Rust `720p`/`900p`, 주차별 지출 `DD(요일)`·`[확정]` 모달·확정 일정 흐림, `globals.css` 캡슐 스크롤바 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 310b17e)`** | **GPT Codex** | Reviewer & Rust Gate: 정적 리뷰 clean, `cargo check`/`--locked`/Rust 테스트 3건·Vitest 1,202건·`build` 통과 후 병합 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-11-30, 사용자 확인)`** | **사용자** | 웹 배포·데스크톱 릴리스 및 설정 탭·가로 스크롤바·주차별 확정 모달·Tauri 해상도 확인(`121-8`) 완료 | Run 종료 |

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` 핵심 요약 (2026-11-30)

- **구현**: `/dashboard/settings` `[개인/알림]` 2탭(`?tab=notifications`, `open-galaxy-store` 링크 갱신), Tauri 전용 `DesktopResolutionCard` 및 Rust `desktop-prefs.json` `720p`/`900p` 시작 해상도·즉시 리사이즈, 주차별 지출 `DD(요일)`·`PLANNED` `[확정]` 모달 호출·`confirmedScheduleIds` 일정 흐림, `globals.css` `@supports` 캡슐 스크롤바 통일.
- **검증**: `tsc`·`lint`·Vitest 90파일 1,202건·`next build` 17/17(CSP 14 HTML)·`cargo metadata --locked`·`cargo check`·Rust 테스트 3/3 및 사용자 실기기 확인 완료.
