# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 📐 `R135` 유저 통계 접속 수단별(웹·데스크톱 앱·모바일 PWA) 집계 추가 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 접속 수단 판별·경량 기록 테이블/RPC·집계 기준(중복 허용 vs 주 수단 1개, 기간 범위)·Zero-PII·`get_admin_user_stats` 확장 및 `/admin/stats` UI 규격 확정 | [`docs/r135-user-client-platform-stats-spec.md`](r135-user-client-platform-stats-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r135-user-client-platform-stats-spec.md`](r135-user-client-platform-stats-spec.md) §2~§6 기준으로 Run `r135-user-client-platform-stats` 등록·격리 워크트리 생성·Maker/Reviewer 배정(운영 배포·확인 완료된 `R134`는 직전 완료 Run으로 내리고 기존 `r133`은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Gemini 4 Hydrogen `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: `/admin/stats` 유저 통계에 접속 수단별(웹, 데스크톱 앱, 안드로이드 PWA 등) 유저 분포 통계를 추가로 보고자 함.
2. **이관 사유**: ① 현재 DB(`push_subscriptions`만 웹 푸시 동의 유저의 `web`/`ios_pwa`/`android_pwa`를 보유하고 데스크톱·미동의 웹/PWA 유저 기록 없음)에 접속 수단 추적 테이블·RPC가 없어 신규 DB 스키마·RLS·`SECURITY DEFINER` RPC 설계가 필요함 ② 한 사용자가 여러 수단을 쓸 때의 집계 기준 등 열린 제품 결정이 포함됨(`.agents/rules/collaboration.md` §2·§2.1 `Gemini 4 Hydrogen` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 추적 대상 수단 범위(`web`, `desktop`, `android_pwa`, `ios_pwa` 포함 여부) 및 클라이언트 판별·기록 주기(예: 대시보드 진입 시 1일 1회 `upsert`) ② 집계 기준(수단별 중복 허용 이용자 수 vs 최근 접속 주 수단 1개, 전체 누적 vs 최근 30일 활성 기준) ③ 신규 경량 테이블·RLS·기록 RPC 및 `get_admin_user_stats` 확장 규격(관리자·`[SIM-BOT]`·탈퇴 대기 제외, Zero-PII 유지) ④ `/admin/stats` UI 카드 배치 및 미적용 DB 호환 처리.
4. **관련 파일·문서**: [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`src/app/admin/stats/page.tsx`](../src/app/admin/stats/page.tsx).

#### 📝 `R135` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r135-user-client-platform-stats-spec.md`](r135-user-client-platform-stats-spec.md) (`src/**`·`sql/**` 미수정).
- **확정 결정(U1~U3)**: ① 접속 수단 **3분류(`web` 웹 브라우저 · `desktop` Windows 데스크톱 앱 · `mobile_pwa` Android·iOS 모바일 PWA 통합)** ② **수단별 중복 허용 집계** + 각 수단의 전체 누적 이용자 수와 최근 30일 활성 이용자 수를 함께 표시(`summary.tracked_platform_users` 및 미접속 차이 병기) ③ 배포 이후 대시보드 진입 시 KST 1일 1회 경량 기록 + 기존 `push_subscriptions`(`created_at` 한정, 워커 `last_success_at` 오염 제외) 초기 백필 + DAU·WAU·MAU 활성 판정(`activity_events`) 연동.
- **핵심 아키텍처(P1~P9)**: 복합 PK 테이블 `public.user_client_platforms`(직접 접근 전면 회수, 탈퇴 대기 차단 정책·트리거 및 `purge_expired_account_deletion_requests` 정리 4박자 반영, Zero-PII), 쓰기 RPC `record_user_client_platform(p_platform)`, `get_admin_user_stats` 확장(`client_platforms` 3원소 배열·`tracked_platform_users` 및 `R134-REV-002` 비불리언 메타데이터 안전 문자열 비교 보완), `R134` 구버전 응답 하위 호환(`client_platforms: null`).
- **권장 Run 구성**: `r135-user-client-platform-stats` — Step 1 SQL·RPC·Types Maker(`GPT Codex`, 🐳) → Step 2 클라이언트 플랫폼 기록·관리자 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

#### 🧩 Run: `r134-admin-user-stats` *(`R134` 관리자 페이지 유저 통계(`/admin/stats`) 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-06 등록)*

- **워크트리·브랜치**: `.worktrees/r134-admin-user-stats`, `collab/r134-admin-user-stats` *(매니페스트 `artifacts/r134-admin-user-stats/run.json`)*
- **명세**: [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md) §1(`U1`~`U4`)·§2(`S1`~`S10`)·§3(DB·RPC)·§4(UI)·§5(`134-1`~`134-10`)·§6.
- **리뷰 범위**: Base `abc3ae3c9244dfbcc62afefa3553023144d1aa80` ↔ Step 1 `227909c843a184b26bf2c1daf9928d325424d629` ↔ Step 2 `413e792e1d62522343efaf019fab2e1041c11a73`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 227909c843a184b26bf2c1daf9928d325424d629)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL·RPC·Types (`134-1`~`134-7`): `MIGRATION_R134_ADMIN_USER_STATS.sql` (`get_admin_user_stats(p_reference_at)` `STABLE SECURITY DEFINER`, 3중 권한 제어 `42501`, 관리자·`[SIM-BOT]`·탈퇴대기 배타 제외, 11종 직접 행동 `GREATEST`, KST 30일·승인 게임 순위, Zero-PII), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R134-01`)·`database.types.ts` 동기화, 로컬 업그레이드(마이그레이션 2회)·신규 설치 `TESTS.sql` 2경로 통과 | 명세 §2·§3. 허용: `sql/migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/app/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: 413e792e1d62522343efaf019fab2e1041c11a73)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | 관리자 UI·차트·Vitest (`134-8`~`134-10`): `src/app/admin/layout.tsx` `유저 통계`(`BarChart3`, `/admin/stats`) 메뉴 추가, `src/app/admin/stats/page.tsx`(가입·유지, DAU/WAU/MAU, 30일 `recharts` 막대차트, 승인 게임 순위, 제외 계정 각주, `[새로고침]`, 오프라인·미적용 RPC `42883`/`PGRST202` 안내) 및 테스트 작성, `tsc`·`lint`·Vitest·`next build`(CSP 포함) 통과 | 명세 §4. 허용: `src/app/admin/layout.tsx`(+`.test.tsx`), `src/app/admin/stats/page.tsx`·`.test.tsx`, 필요 시 `src/lib/admin-user-stats.ts`·`.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 3cbdf857defd9b7b4bf0cad2b0f024f6b9f1a39a, main 병합 b908839)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`, Fallback 2: GPT Codex — Maker와 다른 모델)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`, `auth.users` 권한·Zero-PII·크론 오염 차단·차트/반응형 중점), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r134-admin-user-stats/**`, 루트 운영 문서. Maker와 다른 모델 |
| **4** | **`▶ READY`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R134_ADMIN_USER_STATS.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포 → `/admin/stats` 지표·차트·순위표·`[새로고침]` 실화면 확인 | Step 3 병합 후 안내함 |

#### 📝 `r134-admin-user-stats` Step 3 리뷰·병합 기록 (Claude Opus `High`, 2026-12-06)

- **범위**: Base `abc3ae3` ↔ Target `413e792`(Step 1 `227909c`·Step 2 `413e792`, 11개 파일). 산출물 `3cbdf85`(`review.json` `findings`·P4 2건, `test.json` `passed`, `run.json` `target_sha` 기입), `main` 병합 `b908839`(병합 후 `src`·`sql`이 Target과 동일).
- **정적 리뷰 (차단 0건)**: `get_admin_user_stats`는 `STABLE SECURITY DEFINER`·`search_path` 고정, 본문 첫머리 관리자 검사(`42501`), `auth.users`·`auth.uid()`·`auth.jwt()` 스키마 명시, `PUBLIC`/`anon` 실행 회수. 관리자→봇→탈퇴 대기 배타 분류, 정기 구독 생성 지출(`template_id`) 제외, 기준 시각 이후 행 제외, 30일 배열 `generate_series`, 반환에 카운트·날짜·공개 게임 정보만 있음(Zero-PII). 마이그레이션과 `SCHEMA.sql` 함수 본문 동일. UI는 마운트·새로고침 때만 호출, 미적용 RPC·오류·오프라인·빈 상태 처리, 차트 CSS 변수 모두 존재.
  - `R134-REV-001`(P4): 관리자가 캐릭터를 지우면 트리거가 프리셋 `updated_at`을 갱신해 그날 해당 유저가 활성으로 집계됨.
  - `R134-REV-002`(P4): `is_simulation_bot` 메타데이터가 불리언이 아닌 문자열이면 형 변환 오류로 RPC 전체가 실패함.
- **🐳 검증 (실제 실행)**: `db reset` 후 업그레이드(Base `SCHEMA.sql`)·신규(Target `SCHEMA.sql`) 경로 각각 마이그레이션 2회 → `SEED_GAMES` → `TESTS.sql` 2회 모두 70블록 PASS(`R134-01` 포함)·최종 롤백 PASS, 두 경로 함수 해시 일치, `anon` 실행 불가·`authenticated` 실행 가능·`SECURITY DEFINER`·`STABLE` 확인. Target과 병합 후 `main` 모두 `tsc`·`lint`·Vitest 108파일 1,347개·`next build` 35/35(`/admin/stats`)·CSP 30개 통과. 실화면은 Step 4 사용자 범위.
- **🚀 배포 필요(웹·데스크톱)**: 관리자 센터 `유저 통계` 메뉴·`/admin/stats` 화면(`src/app/admin/**`, `src/lib/admin-user-stats.ts`). 운영 DB 마이그레이션을 먼저 적용해야 통계가 조회됨(미적용 시 안내 문구만 표시).

#### 📝 `r134-admin-user-stats` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-06)

- **Target SHA**: `413e792e1d62522343efaf019fab2e1041c11a73` (브랜치 `collab/r134-admin-user-stats`, 원격 브랜치: push 안 함)
- **변경 파일 (6개, 허용 범위 준수)**: `src/app/admin/layout.tsx`·`layout.test.tsx`, `src/app/admin/stats/page.tsx`·`page.test.tsx`, `src/lib/admin-user-stats.ts`·`admin-user-stats.test.ts` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `AdminLayout` 상단 메뉴에 `유저 통계`(`BarChart3`, `/admin/stats`) 링크와 활성 스타일·`flex-wrap` 배치를 추가함. `src/lib/admin-user-stats.ts`에 `AdminUserStats` 타입·`parseAdminUserStats`·`isMissingAdminStatsRpcError`(`42883`/`PGRST202`)·`formatKstDateTime`·`formatSharePercent`를 구현하고, `/admin/stats` 페이지에 마운트·`[새로고침]` 조회, 가입·유지 5지표, DAU·WAU·MAU(총 가입자 대비 `%`), 30일 `recharts` 막대차트, 승인 게임별 순위(`GameIcon`+구독/캐릭터 유저 수), 제외 계정 각주, 오프라인·미적용 RPC·빈 상태 UI를 구현함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 108개 파일 1,347개 테스트 전원 통과(`admin-user-stats.test.ts` 4건·`admin/layout.test.tsx` 2건·`admin/stats/page.test.tsx` 3건·`custom-ui-audit.test.ts` 포함), `npm run build` 정적 35/35 및 `postbuild` CSP 주입 30개 HTML 통과, `node scripts/check-public-pages.mjs` OK(14개 게임 페이지), `git diff --check` 통과.
- **미검증·남은 작업**: 실제 브라우저(390/900/1280·라이트/다크) 시각 확인 및 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합.

#### 📝 `r134-admin-user-stats` Step 1 완료 기록 (GPT Codex `Maker`, 2026-12-06)

- **Target SHA**: `227909c843a184b26bf2c1daf9928d325424d629` (`collab/r134-admin-user-stats`, 원격 push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **구현**: 관리자 전용 `STABLE SECURITY DEFINER` `get_admin_user_stats(p_reference_at)`를 추가함. 본문 관리자 검사(`42501`)·`search_path` 고정·`PUBLIC`/`anon` 실행 회수, 관리자·3종 시뮬레이션 봇·탈퇴 대기 계정 배타 제외, 사용자 직접 활동 11종의 기준 시각 이전 최신값, KST 가입 추이 30일 및 승인 게임 구독·보유 캐릭터 순위, Zero-PII 응답을 구현함. 테이블·RLS는 변경하지 않음.
- **검증**: 기존 기준 SHA 스키마 → 마이그레이션 2회 → 전체 `TESTS.sql` PASS, 신규 `SCHEMA.sql` → 마이그레이션 2회 → 전체 `TESTS.sql` PASS. R134 시나리오에 비로그인·일반 사용자 차단, admin metadata/profile 구분, 메타데이터·원장 흔적 봇 및 탈퇴 대기 제외, KST 자정 전후 신규·DAU 경계와 WAU/MAU, 크론성 활동 제외, 30일 배열·게임 순위·Zero-PII 검증 포함함. `npx tsc --noEmit`, `npm run lint`, Vitest 105파일·1,338건, `git diff --check` 통과함.
- **다음**: Step 2 `Gemini 4 Hydrogen (Medium)`이 `/admin/stats` 메뉴·지표 카드·30일 막대그래프·게임 순위·오류/오프라인 상태 UI 및 테스트를 구현함. `docker version`이 기본 세션에서 파이프 권한 거부를 반환하면 Docker 중단으로 단정하지 말고 권한 있는 엔진 조회로 재확인함.

#### 📐 `R134` 관리자 페이지 유저 통계 추가 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정·Run 등록 완료)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 관리자 유저 통계 지표 범위·집계 기준·프라이버시 경계 및 관리자 전용 `SECURITY DEFINER` RPC/RLS 설계·인수 기준 확정 | [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-06, Run r134-admin-user-stats 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md) §2~§6 기준으로 Run `r134-admin-user-stats` 등록·격리 워크트리 생성·Maker/Reviewer 배정 | `r134-admin-user-stats` 등록 완료 |

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Gemini 4 Hydrogen `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: 관리자 페이지(`/admin`)에 서비스 유저 통계 섹션/탭을 추가하려 하며, 우선 어떤 통계 지표를 제공할지부터 결정하고자 함.
2. **이관 사유**: ① 승인된 문서에 없는 신규 제품·지표 결정(열린 제품/설계 결정) ② 타 사용자 데이터 전수 집계를 위한 관리자 전용 `SECURITY DEFINER` RPC·RLS 및 개인정보 노출 경계 설계가 포함됨(`.agents/rules/collaboration.md` §2·§2.1 `Gemini 4 Hydrogen` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 통계 지표 후보(예: 전체/신규 가입자, 활성 사용자 DAU/WAU/MAU 또는 최근 활동, 게임별 구독자 수/인기 게임 순위, 푸시 알림 구독자 수, 탈퇴 요청·게스트 제외 여부 등) ② 개인정보·민감 정보 비노출 원칙(집계 수치만 반환, 개별 지출 금액·이메일 노출 여부) ③ 기존 `/admin` UI 배치(상단 요약 카드 vs 별도 탭) 및 새로고침/캐시 정책 ④ 관리자 전용 `SECURITY DEFINER` RPC(`is_admin()` 검사 + `search_path` 고정 + `anon` 회수) 설계 및 `sql/` 마이그레이션 필요 여부.
4. **관련 파일·문서**: [`src/app/admin/page.tsx`](../src/app/admin/page.tsx), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md).

#### 📝 `R134` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md) (`src/**`·`sql/**` 미수정).
- **확정 결정(U1~U4)**: ① 지표 4묶음 확정(가입·유지 현황, 로그인+직접 활동 통합 DAU·WAU·MAU, 승인 게임별 구독·캐릭터 로스터 이용 순위, 최근 30일 일별 신규 가입 추이 막대차트; 기능·푸시 도입률 세분 지표는 범위 제외) ② 완전 익명 인원수 집계(Zero-PII: 이메일·닉네임·UUID·과금/자산 금액 일절 비노출) ③ 관리자(`role='admin'`) 및 `[SIM-BOT]` 시뮬레이션 봇 계정은 본 통계에서 제외하고 하단 각주로 제외 계정 수만 표기 ④ 관리자 센터 상단 메뉴에 `유저 통계`(`src/app/admin/stats/page.tsx`) 전용 페이지를 추가하고 진입·`[새로고침]` 클릭 시에만 조회함.
- **핵심 아키텍처(S1~S10)**: 신규 테이블 없이 읽기 전용 `STABLE SECURITY DEFINER` RPC `public.get_admin_user_stats(p_reference_at)` 1종 추가(`anon`/`PUBLIC` 권한 회수 + 본문 관리자 이중 검사 + `SET search_path = public`), `pg_cron` 자동 배치(`template_id IS NOT NULL` 지출, `notification_settings.updated_at` 주간 초기화 등)가 휴면 유저를 활성 유저로 오염시키지 않도록 순수 사용자 직접 행동 타임스탬프 11종만 `GREATEST`로 집계함.
- **권장 Run 구성**: `r134-admin-user-stats` — Step 1 SQL·타입 Maker(`GPT Codex`, 🐳) → Step 2 관리자 UI·차트 Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

- *(직전 완료 `R133` 마감 2026-12-05, 남은 사용자 일: Search Console 색인 생성 요청)*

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

### 🗂️ 직전 완료 Run 기록: `r133-public-landing-page` *(`R133` 공개 랜딩 페이지 `/`)*

- **워크트리·브랜치**: `.worktrees/r133-public-landing-page`, `collab/r133-public-landing-page` *(매니페스트 `artifacts/r133-public-landing-page/run.json`)*
- **명세**: [`docs/r133-landing-page-spec.md`](r133-landing-page-spec.md) §1(`U1`~`U3`)·§2(`L1`~`L8`)·§3(`133-1`~`133-8`)·§4. 결정 커밋 `1315690`.
- **리뷰 범위**: Base `a022f80a3d9f942ba536a0af56366ee577a57637` ↔ Iteration 02 `3a5c85b8f2147a53d4bfda3a8259b95ae67262c0` *(Step 1 `ba3cd37` 포함)*. DB 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ba3cd37d154c8b8905fbc66c7a02a096b472006f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`133-1`~`133-7`): `public/_redirects` `/` 리디렉션 제거(`L1`), `src/app/page.tsx` 정적 서버 랜딩+메타데이터+페인트 전 Tauri/세션 리디렉션 인라인 스크립트(`L2`~`L5`), `src/app/sitemap.ts` 루트 추가(`L6`), `public/sw.js` 오프라인 `/` 점검·필요 시 `SHELL_CACHE` 상향(`L7`), `scripts/check-public-pages.mjs` `out/index.html` 검사 추가(`L8`), `tsc`·`lint`·Vitest·`next build`(CSP 해시 포함)·`check-public-pages.mjs` 통과 | 명세 §2·§4. 허용: `src/app/page.tsx`(+`.test.tsx`, `src/components/landing/**`), `src/app/sitemap.ts`(+테스트), `public/_redirects`, `public/sw.js`(필요 시), `scripts/check-public-pages.mjs`, 루트 운영 문서 |
| **2** | **`✅ DONE (Iteration 01 리뷰, findings · 산출물 9b0ade4, 병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer & Closeout: Base↔Target 정적 리뷰(`review.json`, 데스크톱 시작·로그인 진입·CSP 해시 중점)·검증(`test.json`)·`main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r133-public-landing-page/**`, 루트 운영 문서. Maker와 다른 모델 |
| **1-2** | **`✅ DONE (SHA: 3a5c85b8f2147a53d4bfda3a8259b95ae67262c0)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker Iteration 02: `R133-REV-001`(P3, 필수) 첫 버튼 `text-on-primary` → `text-primary-foreground`(Tailwind에 없는 클래스라 글자색이 적용되지 않음), `R133-REV-002`(P4, 선택) 테스트가 배포되는 `LANDING_REDIRECT_SCRIPT` 문자열 자체를 가짜 window로 실행해 검증. 라이트·다크 390/900/1280 버튼 대비 확인, `tsc`·`lint`·Vitest·`next build`·`check-public-pages.mjs` 재통과 | 허용: Step 1과 같음. 근거 `artifacts/r133-public-landing-page/iteration-01/review.json`. Target SHA를 이 행에 기록 |
| **2-2** | **`✅ DONE (SHA: a4bfc19538788be876f074e85d57043967e25cc1, main 병합 3dd1aee)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer Iteration 02: Base `a022f80` ↔ Iteration 02 Target 재리뷰(`iteration-02/review.json`·`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | Step 1-2 완료 후 |
| **3** | **`✅ DONE (2026-12-05, 사용자 확인 · 색인 요청만 할당량으로 대기)`** | **사용자** | `release.bat` 배포·랜딩/로그인 이동/데스크톱 확인·Search Console | `release.bat`로 `release`·`main` 모두 `439a0b0`(데스크톱 0.5.9) 배포. 운영 `/` 200·랜딩 본문·`x-robots-tag` 없음, Preview(`main.`)는 `noindex`(Opus 확인). 로그인 이동·데스크톱 시작·실제 URL 테스트 정상(사용자). Search Console 색인 생성 요청은 하루 할당량 소진으로 대기(`docs/to-do.md` 열린 항목) |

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
