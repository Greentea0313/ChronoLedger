# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 📐 신규 요구사항 설계·Run 등록 경과 (`SPEC_NEEDED`)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-30, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 요구사항 접수 기록(2026-11-30, 12건 중 확인 완료 1건 제외 설계·판단 대상 11건)의 미결 제품 결정과 수용 기준을 명세함(질문 카드로 제품 결정 확정, `R116`과의 우선순위 포함) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) §2·§6 근거로 **Run 1 (`R120`: `r120-alerts-feedback-limit-and-sw`)** 등록·격리 워크트리 생성·Step별 모델 배정 수행(`R120` 마감 후 `R121` → `R122` 순차 등록 뒤 `R116` 재개; Run 등록 시 위 `SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 `R120`~`R123` Chief Architect 명세 확정 기록 (2026-11-30, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r120-r122-ux-alerts-and-gif-spec.md`](r120-r122-ux-alerts-and-gif-spec.md) 확정 및 원격 `origin/main`(`R119` 완료본) 로컬 문서 동기화 병합 `a4e7191` 완료(`src/**`·`src-tauri/**`·`sql/**`·`public/**` 직접 수정 없음).
- **확정 결정(`U1`~`U8`)**: ① 설정 단일 페이지 내 `[개인 / 알림]` 2탭 분할(`?tab=notifications` 지원, `UserRequestsCard`는 `[개인]` 배치) ② Tauri 전용 시작 기본 해상도 `720p (1280×720)` / `900p (1600×900 기본)`(웹/PWA 비표시, 즉시 리사이즈·재시작 유지) ③ 개인 이미지 4종(프로필·커스텀 게임/캐릭터 아이콘·캘린더 배경) GIF 원본 허용(최대 `2 MiB`, 공용 카탈로그는 정적 WebP 유지) ④ 홍보용 더미 CSV(`R123`)는 예시 CSV 직접 제공 시 생성하는 후순위 보류로 분리 ⑤ 주차별 지출 행 `DD(요일)`·`[확정]`(결제 확정 모달 호출) 및 연결 지출이 모두 `CONFIRMED`인 일정 어둡게 표시 ⑥ 게임 월 예산 알림은 `CONFIRMED` 기준으로만 집계·80% 폐지·100% 월 1회 단일화 ⑦ `feedback_requests`만 KST 1일 최대 3건 트리거·UI 제한(관리자 무제한) ⑧ `R120` → `R121` → `R122`를 `R116`보다 우선 진행함.
- **권장 Run 분할**: Run 1 `R120`(`r120-alerts-feedback-limit-and-sw`, 🐳 SQL·크론·트리거 + SW 클릭 + 건의 UI) → Run 2 `R121`(`r121-settings-tauri-weekly-and-scrollbar`, 설정 탭·Tauri 해상도·주차별 확정/흐림·스크롤바) → Run 3 `R122`(`r122-personal-gif-uploads`, 🐳 `user-icons` GIF 2MB·경로 확장) → 이후 `R116` 재개.

#### 📝 요구사항 접수 기록 (2026-11-30)

- **요청 요지 (총 12건 — 사실 확인 완료 1건 + 설계·결정 필요 11건)**:
  - **사실 확인 완료 1건 (`Gemini 4 Hydrogen` 코드·DB 확인)**:
    - **④ 자동 확정(`R107-C`) 동작 확인**: `run_daily_subscription_automation()` → `auto_confirm_due_expenses()`가 매일 KST 배치로 `auto_confirm = true`·활성·스토어 결제수단(`GOOGLE_PLAY`/`GALAXY_STORE`) 템플릿 중 `PLANNED`·`NOT auto_confirm_blocked`·`target_date ∈ [today-2, today]`·`created_at < today 00:00 KST` 행을 정가(할인0/포인트0)로 자동 결제(`_process_expense_payment_core`)하고 다음 회차를 생성한 뒤 `EXPENSE_AUTO_CONFIRMED` 요약 알림을 적재함.
  - **설계·판단 필요 11건**:
    1. **① 설정 페이지 분할**: 설정(`/dashboard/settings`)을 `[개인(프로필 사진·닉네임 설정·개인 재무 설정·스토어 지갑 관리·일정 표시 설정·데이터 내보내기·계정 삭제) / 알림(알림 설정 일체)]`로 분할함(`UserRequestsCard` 배치 포함).
    2. **⑫ Tauri 전용 시작 기본 해상도 설정**: 개인 설정에 Tauri 데스크톱 클라이언트 전용 옵션으로 시작 시 기본 해상도(`720` / `900` 등) 선택·적용 기능을 추가함(웹/PWA 비표시).
    3. **② 모든 이미지 업로드 GIF 지원(프로필 우선)**: 프로필 아바타를 우선으로 모든 이미지 삽입에 GIF 업로드를 검토함(현재 `image-resizer.ts` WebP 리사이징 + `storage-upload.ts` `.webp` 고정 + Storage 버킷·DB `image/webp` MIME 제한 해소 필요).
    4. **③ 더미 데이터 CSV 생성·테스트 계정 삽입**: 예시 CSV 업로드 시 이를 바탕으로 9~11월 더미 데이터 CSV를 생성하고 테스트 계정에 삽입하는 도구·절차를 마련함.
    5. **⑤ 주차별 리스트 지출 일정 결제 예정일(DD/요일)·확정 버튼 추가** + **⑥ 지출 확정 난 일정 어둡게 표시**: `weekly-schedule-list.tsx` 지출 행에 결제 예정일(`DD` 또는 요일)과 `[확정]` 버튼을 두고, 연결된 지출이 확정된 일정은 어둡게 표시함.
    6. **⑦ 캐릭터 페이지 게임 목록 가로 스크롤바 등 잔여 기본 스크롤바 통일**: `characters/page.tsx` 구독 게임 가로 스크롤바(`overflow-x-auto`)를 비롯해 기본 스크롤바로 보이는 구간을 점검·통일함.
    7. **⑧ 매주 일요일 24:00 갤럭시 스토어 링크 초기화(비우기)**: `R119` 주간 출석체크 링크(`notification_settings.galaxy_store_attendance_url`)를 매주 `일요일 24:00 = 월요일 00:00 KST`에 초기화(비우기)하는 방식 확정 필요.
    8. **⑨ 게임 월 예산 초과 알림(`GAME_BUDGET_80`/`100`) 빈도 개선·대안**: `enqueue_game_budget_notifications()`가 `PLANNED + CONFIRMED` 합산으로 울려 너무 자주 표시되는 문제를 제거 또는 대안(기준·임계치·리포트 통합·기본값 등)으로 개선함.
    9. **⑩ 모바일 상단 알림 클릭 시 앱 미실행/알림만 삭제 현상**: `public/sw.js` `notificationclick` 핸들러(`client.navigate` → `client.focus()` / `openWindow`)가 모바일 PWA/브라우저 백그라운드 상태에서 앱 포커스·실행 없이 알림만 닫히는 원인 수정 및 실기기 검증 기준 확정 필요.
    10. **⑪ 유저 건의(`feedback_requests`) 1일 최대 3건 제한 추가**: 기존 무제한 상태에서 사용자당 1일(KST 기준) 최대 3건 제한을 DB(RLS/트리거 또는 RPC)·클라이언트에 적용함(`game_requests`·`schedule_requests` 제외 여부, 반려/종료 건 포함 여부, 잔여 횟수 UI 안내 포함).
- **설계 이관 사유**: `.agents/rules/collaboration.md` §1~§2 기준 ① 다수 모듈·정보구조 개편(설정 분할, 주차별 지출/일정 연동), ② Storage MIME·DB `CHECK`·CSP·업로드 보안 경계(GIF 지원), ③ 신규 DB/Cron/클라이언트 저장소 설계(갤럭시 스토어 링크 주간 초기화, Tauri 창 크기 영속화), ④ 기존 승인 명세(`R114` 예산 알림·`R96` SW 푸시) 변경 및 미결 제품 결정 포함으로 `Chief Architect` 명세가 필요함.
- **초기 설계 질문 (질문 카드 후보)**: ① 설정 분할 방식(서브라우트 vs 탭) 및 `UserRequestsCard` 소속 위치 ② Tauri 기본 해상도 프리셋(`1280×720`·`1600×900`) 및 적용 시점 ③ GIF 허용 범위(개인 이미지 전체 vs 공용 포함, 최대 용량) ④ 더미 CSV 생성·삽입 방식 ⑤ 주차별 `[확정]` 버튼 동작 및 일정 어둡게 표시 기준 ⑥ 갤럭시 스토어 링크 주간 초기화 시점 ⑦ `GAME_BUDGET` 알림 유지/제거/대안 ⑧ 유저 건의 1일 3건 제한 범위 ⑨ `R116`과 신규 요구사항 간 진행 순서.
- **관련 문서·코드**: `src/app/dashboard/settings/page.tsx`, `src-tauri/tauri.conf.json`, `src/lib/image-resizer.ts`, `src/lib/storage-upload.ts`, `src/components/calendar/weekly-schedule-list.tsx`, `src/app/dashboard/characters/page.tsx`, `src/app/globals.css`, `src/components/expense/expense-import-modal.tsx`, `public/sw.js`, `sql/SCHEMA.sql` (`auto_confirm_due_expenses`, `enqueue_game_budget_notifications`, `feedback_requests`), `docs/r113-r116-data-budget-public-spec.md`, `docs/r119-galaxy-attendance-and-tauri-tray-spec.md`.

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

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
