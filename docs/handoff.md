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
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md) §3~§6 근거로 Run `r119-galaxy-attendance-and-tauri-tray` 등록·worktree 생성·Step별 모델 배정 수행(완료된 `R118`은 직전 완료 Run으로 내리고 기존 `r117`은 `handoff-archive.md`로 이관, `R116`은 `R119` 완료 후 재개 유지) | `▶ 착수 가능` |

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

- **활성 Run**: **`R118` 결제 예정 알림 요약·월간 리포트 차트·알림 팝업 (`r118-payment-notification-popup` — Base `bbf5114be937578e4db7b89da69e1aa32cf70238`, 브랜치 `collab/r118-payment-notification-popup`, 워크트리 `.worktrees/r118-payment-notification-popup`)** *(승인 명세 [`docs/r118-payment-notification-report-popup-spec.md`](r118-payment-notification-report-popup-spec.md) §0~§8. Run manifest `artifacts/r118-payment-notification-popup/run.json`, Step 1 Target `959c8c81e610d37a63801b61410c04d7eb9660b6`, Step 2 Target `af624ea6fc2419096f51d969f90231191e23e01b`)*
- **목표**: 결제일 전날 사용자별 1건 요약 알림, 알림함의 결제/월간 리포트 팝업, 월간 카테고리 비교 차트·일별 누적 지출 추이 구현함.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`, `sql/SCHEMA.sql`, `sql/tests/TESTS.sql`). 🐳 격리 로컬 Supabase 필요. 결제·환불 RPC, RLS 및 `expenses` 제약은 수정 금지함.
- **수용 기준**: ① 명세 §3.2·§3.3 및 118A-1~7: `EXPENSE_D1` 사용자·결제일별 1건 요약, 마이그레이션/기준 스키마/README/테스트 동기화 ② 명세 §4.1·§4.2 및 118B-1~6: 알림함 선택 시 유형별 읽기 전용 팝업·기존 이동 동작 유지 ③ 명세 §5.1~§5.3 및 118C-1~4: 카테고리별 월 비교·일별 누적 확정 지출 차트 ④ 날짜·KST·정렬·빈/오류 상태 Vitest 검증 ⑤ tsc·lint·Vitest·build 통과 ⑥ 390/900/1280 너비·라이트/다크 실화면 확인 ⑦ 리뷰어의 정적 리뷰·격리 DB 업그레이드/신규 경로 통과 후 병합 ⑧ 기기 푸시·Tauri 클릭 동작 불변.
- **모델 배정**: SQL Maker는 Claude Opus `High`(SQL 승격 조건), UI Maker는 Claude Sonnet `Medium`, Reviewer는 GPT Codex. 모델 간 파일 충돌을 피하도록 한 worktree에서 Maker 두 단계를 순차 실행함.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 959c8c81e610d37a63801b61410c04d7eb9660b6)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Maker (R118-A SQL·알림 설정 문구)` | 명세 §3.2·§3.3, 118A-1~7. 허용: `sql/migrations/MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/components/settings/notification-settings-card.tsx`·`.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` | 구현 커밋 대기 |
| **2** | **`✅ DONE (Iteration 02 SHA: af624ea6fc2419096f51d969f90231191e23e01b)`** | **GPT Codex** *(GitHub Copilot 토큰 소진에 따른 Fallback 수행)* | `Maker (R118-B·C 조회 페이지 처리 보완)` | `notification-report-popup.tsx`의 월간 조회를 1,000행 이상 페이지 처리하고 누락 없는 차트 합산 및 회귀 테스트를 추가함. 허용: `src/components/layout/notification-bell.tsx`·`.test.tsx`, 신규 `src/components/layout/notification-*-popup.tsx`·테스트, 신규 `src/lib/monthly-report.ts`·`.test.ts`, `src/app/dashboard/expenses/page.tsx`·관련 테스트, 루트 `docs/handoff.md`·`docs/progress.md` | Iteration 02 완료 기록 참조 |
| **3** | **`✅ DONE (artifact 1f6291f264fcc846e6ac44bb7601cef5a720c2bd, main 병합 df6af75d3d745fe8dbd88bfc5752b692dd43ea82)`** | **Claude Sonnet (`Medium`)** *(Fallback: Claude Opus (`High`))* | `Reviewer & Local DB Gate` | Base `bbf5114` ↔ Maker Target 정적 리뷰, `review.json`·`test.json`, 업그레이드/신규 DB 각각 migration 2회·전체 `TESTS.sql`, tsc·lint·Vitest·build·실화면 390/900/1280 점검, 통과 시 main 병합·문서 마감. Copilot 토큰 소진과 GPT Codex의 Iteration 02 Maker 대체에 따라 Claude Sonnet을 독립 리뷰어로 지정함. 허용: `artifacts/r118-payment-notification-popup/**`, 루트 운영 문서 | Step 3 완료 기록 참조 |
| **4** | **`✅ DONE (2026-11-29 사용자 확인 완료)`** | **사용자** | 운영 DB `MIGRATION_R118_EXPENSE_D1_SUMMARY.sql` 적용·README 확인 쿼리·배포, 다음 날 09:00 알림 1건·팝업·누적 차트 확인 | 2026-11-27 운영 DB 마이그레이션 적용·검증 및 2026-11-29 배포·실사용 화면 확인까지 모두 완료됨 |

#### 📝 `r118-payment-notification-popup` Step 1 완료 기록 (2026-11-27, Claude Opus `High`)

- **Target SHA**: `959c8c81e610d37a63801b61410c04d7eb9660b6` (워크트리 커밋, 미병합·원격 미push)
- **변경 파일**: 신규 `sql/migrations/MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`, `sql/SCHEMA.sql`(`enqueue_daily_notifications()` 3번 절만), `sql/README.md`(B절 1행·확인 쿼리), `sql/tests/TESTS.sql`(R39 `EXPENSE_D1` 단정 요약 형식으로 갱신·기본값 재실행 정리 조건 수정·새 `R118A-01` 블록·헤더 표), `src/components/settings/notification-settings-card.tsx`(설명 문구 1건)
- **결정·가정**: 마이그레이션 함수 본문은 `SCHEMA.sql` 본문을 글자 그대로 복사함(CR 제거 후 동일 확인). `R118A-01`은 전용 사용자 C를 만들어 앞선 R39·R107B 고정 데이터와 섞이지 않게 함. 설정 문구 전용 Vitest는 추가하지 않음(문구 1건, 토글 저장·복원은 기존 `settings/page.test.tsx`가 검증).
- **검증 (실제 실행)**: 🐳 로컬 Supabase `db reset` 후 ① 업그레이드 경로(Base `bbf5114` `SCHEMA.sql` → 마이그레이션 2회) ② 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 각각 `TESTS.sql` 64개 블록 PASS·최종 `ROLLBACK` PASS. 두 경로 함수 본문 해시 일치, README 확인 쿼리 `true, true, true, false`. 변이: 구버전 함수로 되돌리면 R39 `EXPENSE_D1` 단정 FAIL 확인 후 복원. `tsc`·`lint`·Vitest 85파일 1,152개·`git diff --check` 통과. 테스트 로그 WARNING 5건은 기존 R107-A/C 실패 격리 블록의 의도된 출력임.
- **남음**: Step 2(UI)·Step 3(리뷰·병합)·Step 4(운영 적용). `next build`·실화면은 Step 2 이후 확인함.

#### 📝 `r118-payment-notification-popup` Step 2 완료 기록 (2026-11-27, Claude Sonnet `Medium`)

- **Target SHA**: `1c74e41101e71586ba9b6a7a62f430d64365776a` (워크트리 커밋, 미병합·원격 미push)
- **변경 파일**: 신규 `src/lib/monthly-report.ts`·`.test.ts`, 신규 `src/components/layout/notification-payment-popup.tsx`·`notification-report-popup.tsx`·`notification-popups.test.tsx`, `notification-bell.tsx`·`.test.tsx`(조회 열 `kind, scheduled_for` 추가·팝업 분기), `src/app/dashboard/expenses/page.tsx`·`.test.tsx`(일별 누적 확정 지출 카드).
- **결정·가정**: 팝업 조회에 `user_id` 조건을 추가함(RLS와 이중 방어, 명세 B3의 「본인」 반영). 팝업 닫힘 시 `onCloseAutoFocus`로 알림함 버튼에 포커스 복귀. 월간 리포트 팝업은 알림 본문(`body`)을 설명으로 그대로 표시. 누적 카드는 지출 탭 그리드에 `lg:col-span-2` 전체 폭으로 배치(차트 3개라 홀수 칸 방지). 선택 달 색 `#6366F1`(월별 추이 막대와 동일), 전달 색 `rgb(var(--text-secondary))`.
- **검증 (실제 실행)**: `tsc --noEmit`·`npm run lint`·Vitest 전체 1,168개(신규 포함)·`git diff --check` 통과. `next build` 통과(정적 페이지 16/16, 워크트리에 메인의 `.env.local`을 복사해 실행, 해당 파일은 gitignore 대상이라 미커밋). Reviewer도 워크트리에 `.env.local` 복사 필요.
- **남음(미검증)**: 390/900/1280 너비·라이트/다크 실화면 확인(118B-5·118C-4)은 하지 않음 → Step 3 Reviewer 또는 사용자 확인. 원격 브랜치 push 안 함.

#### 📝 `r118-payment-notification-popup` Step 2 Iteration 02 완료 기록 (2026-11-27, GPT Codex — Copilot Fallback)

- **Target SHA**: `af624ea6fc2419096f51d969f90231191e23e01b` (워크트리 커밋, 미병합·미push)
- **변경 파일**: `src/components/layout/notification-report-popup.tsx`, `src/components/layout/notification-popups.test.tsx`.
- **조치**: R118-REV-001에 따라 월간 리포트 조회를 날짜·ID 오름차순으로 정렬하고 1,000행 단위 페이지 처리함. 한 페이지 조회 실패 시 부분 합계 대신 오류 상태를 표시함. 첫 1,000건과 다음 페이지 데이터가 모두 차트 합계에 반영되는 회귀 테스트 추가함.
- **검증 (실제 실행)**: `npx tsc --noEmit`, `npm run lint`, 대상 Vitest 8건, 전체 Vitest 87파일·1,169건, `npm run build`(정적 페이지 16/16), `git diff --check` 통과함. 코드 변경이 UI 전용이라 SQL은 수정하지 않음.
- **남음**: Step 3 독립 정적 리뷰·재검증, 390/900/1280 너비 및 라이트/다크 실화면 확인, 이후 Step 4 운영 적용·사용자 확인임. Copilot 토큰 소진에 따라 Maker Fallback으로 GPT Codex가 수행함.

#### 📝 `r118-payment-notification-popup` Step 3 완료 기록 (2026-11-27, Claude Sonnet `Medium`, 독립 리뷰어)

- **리뷰 범위**: Base `bbf5114` ↔ Target `af624ea6fc2419096f51d969f90231191e23e01b`(범위 확인: Target이 HEAD 조상, `git diff Target HEAD -- src sql` 비어 있음). 산출물 커밋 `1f6291f264fcc846e6ac44bb7601cef5a720c2bd`(`iteration-02/review.json` `clean`·`test.json` `passed`, 스키마 검증 통과), `main` 병합 `df6af75d3d745fe8dbd88bfc5752b692dd43ea82`(충돌 없음).
- **정적 리뷰 결과**: 신규 발견 없음. `SCHEMA.sql`·마이그레이션의 `enqueue_daily_notifications()` 본문이 글자 그대로 같음. 3번 절만 바뀌고 결제·환불 RPC·RLS·`expenses` 제약·`sw.js`는 diff에 없음. `R118-REV-001`(월간 조회 1,000행 한도)은 `af624ea`의 `order`+`range` 페이지 처리와 회귀 테스트로 해소됨 확인함.
- **산출물 정정**: iteration-01 `review.json`·`test.json` 끝에 리터럴 `
`이 붙어 JSON이 깨져 있어 제거함(내용 불변). `run.json` `target_sha`를 `af624ea…`로 갱신함.
- **검증 (실제 실행)**: Target에서 `tsc`·`lint`·Vitest 87파일 1,169건·`build`(16/16) 통과. 🐳 `db reset` 후 ① 업그레이드(Base `SCHEMA.sql` → migration 2회) ② 신규(Target `SCHEMA.sql` → migration 2회) 각각 `TESTS.sql` 64개 PASS·최종 `ROLLBACK`, 두 경로 함수 해시 일치, README 확인 쿼리 `true, true, true, false`. 컨테이너 안 파일 해시로 각 경로가 의도한 스키마를 썼음을 확인함(첫 시도는 `docker cp` 경로 오류로 무효 처리 후 재실행함). `main` 병합 후 `tsc`·`lint`·Vitest 1,169건·`build` 재통과함.
- **미검증**: 390/900/1280 너비·라이트/다크 실화면(118B-5·118C-4)은 로그인 가능한 테스트 사용자·데이터가 없어 하지 않음(운영 계정 자격 증명 미사용) → Step 4에서 사용자 확인. 원격 push 안 함.
- **남음**: Step 4(사용자): 운영 SQL Editor에서 `MIGRATION_R118_EXPENSE_D1_SUMMARY.sql` 적용·README 확인 쿼리(적용한 날 `enqueue_daily_notifications()` 수동 재실행 금지), 배포, 알림 팝업·월간 차트·누적 추이 화면 확인.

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


### 🗂️ 직전 완료 Run 기록: `r117-classification-axes-3` *(`R117` 캐릭터 분류 축 최대 2개 → 3개)*

- **Run ID**: `r117-classification-axes-3` **(완료, `main` 병합 `065fe4a322c602dad6f6b9fec27b6aee85948cfb`, 문서 마감 2026-11-27)** · **Orchestrator**: Claude Sonnet `Medium` *(등록·마감)*
- **Worktree 경로**: `.worktrees/r117-classification-axes-3` (브랜치 `collab/r117-classification-axes-3`, 매니페스트 `artifacts/r117-classification-axes-3/run.json`, 미삭제·원격 미push)
- **Base SHA**: `123a70b699b80398999d171140eec6e471d2cc53` · **Target SHA**: `3c8168eb01b2697e4b36f2d0eaf7d4612cd77bd8` *(Iteration 02, 산출물 `a3f7c55`, `main` 병합 `065fe4a`)*
- **명세**: 별도 문서 없이 `R13`·`R52` 명세 문구를 3축으로 갱신함. Step 1~2 상세 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R117_CLASSIFICATION_AXES_3.sql`, `SCHEMA.sql`). **운영 적용·배포·화면 확인 완료(사용자 확인, 2026-11-27)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (Iteration 02, SHA: 3c8168eb01b2697e4b36f2d0eaf7d4612cd77bd8)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Maker (R117 SQL 제약·화면 3축 대응·명세)` | 요청 모달의 3축 Vitest 회귀 추가, R52 현재 UI 명세를 class1~3으로 갱신. 레이아웃 실화면 확인은 Step 3로 이관함 | `R117-REV-001`·`002` 보완함 |
| **2** | **`✅ DONE (artifact a3f7c55, main 병합 065fe4a322c602dad6f6b9fec27b6aee85948cfb)`** | **GPT Codex** *(Fallback: Claude Sonnet `Medium` — Maker인 Opus 제외)* | `Reviewer & Local DB Gate` | Iteration 02 재리뷰·격리 DB 양 경로·앱 검증·main 재검증 통과 | Step 2 Iteration 02 기록 참조 |
| **3** | **`✅ DONE (2026-11-27, 사용자 확인)`** | **사용자** | 운영 DB 마이그레이션 적용·확인 쿼리, 배포, 한 게임에 세 번째 분류 축 추가·390/900/1280 화면 및 필터 확인 | 사용자가 운영 적용·배포·화면·필터 확인을 마쳤다고 알림(세부 결과 기록은 사용자 말뿐). 후속 필터 칩 다시 누르면 `전체`로(`main` `aebb7dc`) 사용자 dev 서버 확인 완료 |

#### 📝 `r117-classification-axes-3` 핵심 요약 (2026-11-27)

- **구현**: `is_valid_classification_schema`의 축 상한 `> 2` → `> 3`(기존 0~2축 게임 불변), `TEMPLATE_AXIS_MAX_COUNT = 3`·정규화 `slice(0, 3)`, 관리자 템플릿 폼 문구·`축 추가` 상한, 3축 요청 모달 회귀 테스트, `R52` 명세 갱신, 후속으로 필터 칩을 다시 누르면 `전체`로 돌아감(`main` `aebb7dc`).
- **리뷰·검증**: Iteration 01 `R117-REV-001`·`002` 보완 후 Iteration 02 clean. 🐳 격리 DB 업그레이드·신규 경로 각 2회 멱등·`TESTS.sql` 63개 PASS, Vitest 1,150개·`next build` 통과.
