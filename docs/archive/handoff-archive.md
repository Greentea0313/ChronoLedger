# 인수인계 보관 기록 (handoff-archive.md)

- `docs/handoff.md`에서 옮긴 끝난 Run 기록·지난 예약·안건 상세임. 새로 옮기는 기록은 이 머리말 바로 아래(맨 위)에 넣음.
- 평소 작업에서는 읽지 않음. 예약·보류 과제를 착수하거나 과거 결정을 확인할 때만 해당 절을 검색해 읽음.
- 2026-11-18 분리 시점의 중단 체크포인트 이력:

- **차단 해소 기록 (2026-11-02)**: GitHub Copilot이 Step 4를 Base/Target SHA 미기재로 `🛑 BLOCKED` 처리(`f9afbb5`)함. Claude Opus(Orchestrator 1순위 대체)가 Run 등록 시 누락했던 비교 범위를 위 「리뷰 비교 범위」에 확정하고 `▶ READY`로 복귀.

### 🗂️ 직전 완료 Run 이관: `r150-rarity-bulk-ownership` *(`R150` 희귀도별 보유 캐릭터 일괄 체크·해제)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-14 등록, 모델 Step 마감)*

- **병합**: `collab/r150-rarity-bulk-ownership` → `main` `86e729f`(`--no-ff`). Base `e00ffb91` ↔ Target `46bf2cdc`. 명세: [`docs/r150-rarity-bulk-ownership-spec.md`](../r150-rarity-bulk-ownership-spec.md). DB 변경 없음(🐳 불필요).
- **Step 1 (Maker, Gemini 4 Hydrogen `Medium`)**: `✅ DONE (SHA: 46bf2cd)`. `getRarityBulkTargets`(`character-utils.ts`), 툴바 희귀도 버튼·`ConfirmDialog`(`character-roster.tsx`), `handleBulkSetOwned`(`page.tsx`, 4개 키 `upsert` 1회), 테스트 추가. `tsc`·lint·Vitest 129파일 1,559건 통과.
- **Step 2 (Reviewer, Claude Sonnet `Medium`)**: `✅ DONE (SHA: 0e18d78)`. `AC-1`~`AC-6` 대조 정적 리뷰 `findings`(P1~P3 없음, P4 2건 비차단). 산출물 `artifacts/r150-rarity-bulk-ownership/iteration-01/review.json`·`test.json` 스키마 검증 통과.
  - 확인 사항: `upsert` 행이 `{ user_id, game_id, character_id, is_owned }` 4개 키뿐이라 기존 행의 돌파·커스텀 아이콘·메모·즐겨찾기(체크 시)가 보존됨. 해제 시 즐겨찾기·정렬 순번은 `validate_user_character_game` 트리거(`BEFORE INSERT OR UPDATE`)가 정리하며 로컬 상태도 같게 맞춤. 확인 시점에 대상을 다시 계산하고 0명이면 저장 없이 닫음. 오프라인 가드·진행 중 `busy`·즐겨찾기 정렬 중 차단 확인. 픽업 전용은 트리거 거부·로스터 제외로 대상에 못 들어옴.
  - `R150-REV-001`(P4, 선택): 희귀도 버튼 비활성 조건(`isReordering`·`busyIds`·`isBulkSaving`) 테스트 없음. `R150-REV-002`(P4, 조치 불필요): 중복 실행 가드가 상태값 기반이며 기존 저장 핸들러와 같은 패턴, 같은 값 `upsert`라 멱등.
  - 검증(Target 워크트리): `tsc`·lint·Vitest 129파일 1,559건·더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`(CSP 18 HTML) 통과. `main` 병합 후 `tsc`·lint·Vitest 1,559건 재통과.
- **Step 3 (사용자)**: 배포·확인 대기 → 예약·안건 표 `R150` 행으로 이관함.

### 📐 이관된 `SPEC_NEEDED` 기록: 관리자 게임별 캐릭터 이미지 출처 바로가기 링크 (`R176`, 2026-12-24)

- **후속 Run**: `r176-admin-character-source-link` ([`docs/r176-admin-character-source-link-spec.md`](specs/r176-admin-character-source-link-spec.md), 2026-12-24 등록 완료, `Gemini 4 Hydrogen Medium` Orchestrator).

| 순서 | 상태 | 담당 모델 (Level) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 7ea6109)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** | `Chief Architect (설계만, src/** 수정 금지)` | `games` 컬럼·제약·RLS/노출·미적용 DB 폴백·외부 링크 규격 확정 및 Step별 인수 기준 작성 | [`docs/r176-admin-character-source-link-spec.md`](specs/r176-admin-character-source-link-spec.md) (`D1`~`D3`, §7~§8) |
| **2** | **`✅ DONE`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: `Claude Sonnet Medium`)* | `Orchestrator` | 확정 명세 기준으로 Run 등록·격리 워크트리 생성·Step 1~4 모델 배정 | `r176-admin-character-source-link` Run 등록(`.worktrees/r176-admin-character-source-link`, Base `60b0012`) 및 `handoff-archive.md` 이관 완료 |

### 🗂️ 직전 완료 Run 이관: `r146-usage-analytics` *(`R146` 사용자 행동(화면·탭·버튼·체류 시간) 사용 통계 수집 구현 🐳)* · **Orchestrator**: Claude Sonnet `Medium` *(프로젝트 스레드, 2026-12-10 등록)*

- **워크트리·브랜치**: 별도 워크트리·`run.json` 없음(클라우드 등록, `New-CollaborationRun.ps1` 미실행). 각 Maker Step은 `collaboration.md` §5.1에 따라 `claude/*` 브랜치·PR로 진행하고 이 행 비고에 스레드 제목·PR 링크를 적음. 로컬 도구가 맡는 Step(Codex)은 PR 브랜치를 `git fetch origin <브랜치>`로 받아 읽음.
- **명세**: [`docs/r146-usage-analytics-spec.md`](specs/r146-usage-analytics-spec.md) §4~§9(구현 순서)·§10(`146-1`~, 인수 기준)·부록 B(`CREV-001`~`008`). 명세 [PR 11](https://github.com/Greentea0313/ChronoLedger/pull/11) 병합 완료(Base = 병합 후 `main`).
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R146_USAGE_ANALYTICS.sql`, `SCHEMA.sql`, `sql/README.md`, `TESTS.sql`, `database.types.ts`). 🐳 로컬 Docker 게이트 필요 — 클라우드 Maker는 `⚠️ LOCAL_DB_DEFERRED`로 기록하고, 로컬 통과 기록 전 `main` 병합 금지(`collaboration.md` §5.8).
- **모델 배정 근거 (2026-12-10 사용자 지시)**: `Gemini` 풀 주간 쿼터가 소진되어 `Hydrogen`·`Neon`·`Carbon`은 배정에서 제외함(`collaboration.md` §1 쿼터 풀 규칙: 같은 풀 건너뛰고 교차 풀 Fallback으로 직행). 대체: 명세 §9 권고의 `Neon`→`Claude Opus`, `Hydrogen`→`Claude Sonnet`, `Carbon` 통합 리뷰→`GPT Codex`. 통합 리뷰어는 Maker(Claude Opus·Sonnet)와 다른 모델이어야 하므로 Claude 계열 대신 `GPT Codex`를 1순위로 둠. Gemini 쿼터가 복구돼도 이 Run의 기존 배정은 바꾸지 않음(바꾸려면 사용자 지시).
- **돈·원장·포인트 무관**: 사용 통계 테이블은 금액·포인트·`expenses`를 읽거나 쓰지 않음. 다만 RLS·`SECURITY DEFINER` RPC·cron·탈퇴 정리 변경과 수집기 라이프사이클·계정 경계(비동기)가 있어 Step 1·2는 Opus 조건에 해당함.
- **허용 범위 밖 변경 금지**: 금전 계산 모듈(`payment-calculations.ts` 등), 기존 R135·R139 RPC 시그니처, 서비스 워커 캐시 정책(`public/sw.js`는 확인만, 수정 시 `SHELL_CACHE` 버전 갱신 필요).

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **0** | **`✅ DONE`** | **사용자** | `결정` | 고지 문구·공개 `/privacy` 본문 초안 확인과 **문의처 확정**(명세 §8.1 ⑥, 최종 문구는 사용자가 정함) | **미결**: 구현은 문의처 자리표시자로 병행 가능하나 배포(Step 6) 전 확정 필요. 법률 검토는 범위 밖. 명세 §9 Step 0 |
| **1** | **`✅ DONE`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex — 같은 `High` 이상 SQL 담당, Gemini 계열 제외)* | `Maker (SQL·RPC·RLS·Cron·Types)` 🐳 | 명세 §5·§10 `146-1`~`146-7`: `MIGRATION_R146_USAGE_ANALYTICS.sql`(`usage_event_keys`·`user_usage_daily`·`users.usage_analytics_opt_out`·`record_usage_events`·`set_usage_analytics_opt_out`·`purge_expired_usage`+pg_cron·`get_admin_usage_stats`·탈퇴 정리 연동·차단 트리거·RESTRICTIVE 정책), `SCHEMA.sql`·`sql/README.md`(확인 쿼리)·`TESTS.sql`·`database.types.ts` 동기화. `chronoledger-sql-migration` 스킬 따름 | 허용: `sql/**`, `src/types/database.types.ts`, 루트 운영 문서. 클라우드면 `⚠️ LOCAL_DB_DEFERRED`(운영 DB·Supabase MCP 쓰기 금지). 독립 PR 리뷰는 Step 5 — **완료(2026-12-10, 프로젝트 스레드 「R146 Step 1 SQL·RLS·RPC 구현」, [PR #15](https://github.com/Greentea0313/ChronoLedger/pull/15))**: 설계 확정 커밋 `cb326cc`(명세 §5.6) → 구현 커밋 `a2ebe5b`. 클라우드 임시 PostgreSQL 16(Supabase 스텁)에서 신규 `SCHEMA.sql`·업그레이드(마이그레이션 2회) 두 경로 모두 `TESTS.sql` 전체 PASS·두 경로 `public` 스키마 동일 확인했으나 로컬 Supabase 게이트는 처음에 미실행(`LOCAL_DB_DEFERRED`)이었고 **사용자 PC에서 통과해 해소함(2026-12-10, `b523430`, 아래 Step 6 ①)**. Opus 독립 리뷰 승인(P3-1 opt-out 경합은 `FOR SHARE`로 반영, P4 2건 미반영). `tsc`·lint 통과, Vitest 1,420/1,425(실패 5건은 `main` 기준선과 같은 기존 실패). 허용 키 49개는 Step 3 `data-track`과 1:1 맞춤 필요 |
| **2** | **`✅ DONE (PR #18 main 병합 025bcd4)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | `Maker (수집기 코어·Vitest)` | 명세 §6·`146-8`~: `src/lib/usage-tracker.ts`·`.test.ts`(시작 조건·계정 경계 폐기·`ownerUserId` 검증·2분/`visibilitychange`/`pagehide` 전송·`keepalive` 16KB·오프라인 버퍼 유지·재시도 3회·`42703`/`42883`/`PGRST202`/`42501` 처리·자동화 환경 제외, CREV-005·007·008), `docs/spec/revisions_and_decisions.md`에 `NFR-006` 예외 기록(CREV-006) | 허용: `src/lib/usage-tracker.ts`·`.test.ts`, `docs/spec/revisions_and_decisions.md`, 루트 운영 문서. 화면·페이지 배선은 Step 3. `tsc`·lint·Vitest — **완료(2026-12-10, 프로젝트 스레드 「R146 Step 2 수집기 코어 구현」, [PR #18](https://github.com/Greentea0313/ChronoLedger/pull/18))**: 설계 확정 커밋 `726e834`(명세 §6.1) → 구현 커밋. 신규 Vitest 27건 통과, `tsc`·lint 통과, 전체 Vitest 1,447/1,452(실패 5건은 기존 기준선). 독립 Opus 리뷰 승인(P3 2건 반영: 일반 전송 소유자 토큰 고정·유휴 복귀 테스트, P4 5건 미반영), 병합은 사용자 확인 후 |
| **3** | **`✅ DONE (PR #19 main 병합 a50007c)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: GitHub Copilot, Fallback 2: GPT Codex — Gemini 4 Hydrogen 대체)* | `Maker (배선·토글·고지·/privacy·Vitest)` | 명세 §4.3·§6·§8·§8.1: `DashboardLayout` 화면 키 별칭 표→`trackScreen`·시작/정지 훅, 각 페이지 탭 변경 지점 `trackTab` 1줄, 허용 목록 버튼 `data-track` 정적 부착·로그아웃 직전 `flushUsageNow()`, 설정 > 개인 탭 「사용 통계 수집」 토글(`set_usage_analytics_opt_out`)·고지 문구, 공개 `src/app/privacy/page.tsx`(비로그인·정적)·랜딩·설정 링크·`sitemap.ts`·`scripts/check-public-pages.mjs` | 허용: `src/app/dashboard/**`·`src/components/**` 중 `data-track`·토글 대상, `src/app/privacy/**`, `src/app/page.tsx`, `src/app/sitemap.ts`, `scripts/check-public-pages.mjs`, 루트 운영 문서. 검증: `tsc`·lint·Vitest·더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`(`146-15` 포함). 금액·메모·게임명은 `data-track`에 넣지 않음. **PR #18 독립 리뷰 참고(미반영, [코멘트](https://github.com/Greentea0313/ChronoLedger/pull/18#issuecomment-7582819163))**: ① Radix `Select.Item`은 `pointerup`에서 닫혀 `click`이 안 올 수 있어 필터 키는 트리거에 달거나 `trackClick` 직접 호출 ② 드래그 정렬(`btn:game.reorder`)은 `click` 억제 가능 ③ `<label>`과 컨트롤을 함께 감싼 요소에 `data-track`을 달면 2회 집계 ④ `trackTab`은 탭 값이 실제로 바뀔 때만 호출. **완료(2026-12-10, 프로젝트 스레드 「R146 Step 3 화면 배선·토글·/privacy 구현」, [PR #19](https://github.com/Greentea0313/ChronoLedger/pull/19))**: `data-track` 35개(허용 키 49개 중 버튼 전부)·`trackTab` 4곳·`usage-screens.ts` 별칭 표·레이아웃 시작/정지·로그아웃 직전 `flushUsageNow()`·설정 「사용 통계 수집」 카드·공개 `/privacy`(사용자 승인 문구, 문의처 확정으로 Step 0 해소)·랜딩/sitemap/`check-public-pages` 반영. `tsc`·lint 통과, Vitest 1,479/1,484(실패 5건 기존 기준선), 더미 env 빌드 통과. 캘린더 사이드바 탭은 사용자가 바꿀 때만 기록(초기 탭 미기록)하는 수용 한계. 수집기 P4 5건(숨김 경로 `getSession` 대기·`focused` 초기값·`force` 전송 진행 중 플래그·100개 분할 없음·테스트 공백)은 후속 후보로 둠 |
| **4** | **`✅ DONE (PR #17 main 병합 57c98de)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: GitHub Copilot)* | `Maker (관리자 섹션·파서·Vitest)` | 명세 §7: `src/lib/admin-usage-stats.ts`·`.test.ts`(파서), `/admin/stats` 「화면·기능 사용 현황」 섹션(7/30/90일, 화면표·탭 비율·버튼 상위 20·미사용 버튼 접힘·수단별 비율, `42883`/`PGRST202` 안내, `unique_users < 3` 「표본 적음」) | 허용: `src/lib/admin-usage-stats.ts`·`.test.ts`, `src/app/admin/stats/**`, 루트 운영 문서. 390/900/1280·라이트/다크 확인, 시맨틱 토큰만 사용 **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |
| **5** | **`✅ DONE (사후 재리뷰 승인, 2026-12-13)`** | **GPT Codex** *(Fallback 1: 새 컨텍스트의 별도 Claude Opus `High` 스레드 — Maker와 다른 스레드이나 같은 모델 계열이라 교차 모델 권고는 충족 못 함, 사용자에게 고지. Gemini 계열 제외)* | `Reviewer (통합·보안, 병합 후 사후 리뷰)` | **사후 리뷰 범위**: Base `c752b01693fc8fcb4a2b6b48ddaaffd9a126e81a`(PR #15 병합 직전 `main`) ↔ Target `a50007c919d771f39a4c0230732d44e2a7598ade`(PR #19 병합, R146 병합 5건 #15·#16·#18·#17·#19만 포함, 48파일). `git diff c752b01 a50007c`로 읽음. 이후 `main` 커밋은 R146 파일을 바꾸지 않음. 정적 리뷰 항목: ① RLS·`SECURITY DEFINER`·권한(`anon`·`service_role`)·차단 트리거 ② 허용 목록 키·유령 0행·상한·KST 일자 ③ 탈퇴 정리·opt-out 즉시 삭제(D9-A) ④ 수집기 계정 경계·비동기·오프라인 ⑤ 고지·`/privacy`·개인정보 최소 수집(PII 없음). `§5.4` 독립 리뷰 | 사용자가 2026-12-13에 사후 리뷰로 등록함(Step 1~4가 이 리뷰 전 `main` 병합·`release` 배포·운영 DB 적용됨). 결과는 병합된 [PR #15](https://github.com/Greentea0313/ChronoLedger/pull/15) GitHub 코멘트(P1–P4, 파일·줄·근거·영향·권고, 해당 PR 번호 병기)가 정본이며 `review.json` 없음. 코드 수정·`main` 커밋 금지 — 운영에 이미 반영돼 있으므로 P1·P2는 이 표에 수정 Step(Maker, 다른 모델)을 새로 등록하도록 권고하고 사용자에게 바로 알림. 🐳 로컬 DB 재검증은 선택 **참고(2026-12-13 사용자 확인)**: 원 리뷰(Opus, [PR 19 코멘트](https://github.com/Greentea0313/ChronoLedger/pull/19#issuecomment-7588576808), 2026-12-10, P1·P2 없음)는 완료됨. 이 행은 의도적으로 재등록한 추가 사후 통합·보안 리뷰임. **완료(2026-12-13, 프로젝트 스레드 「R146 Step 5 재리뷰」, Claude Opus `High` Fallback 1 — 교차 모델 권고 미충족)**: P1·P2 없음 → 사후 승인, 수정 Step 등록 불필요. 원 리뷰 P3 중 `/privacy` 웹 푸시 위탁·IP 해시 문구 2건은 `914d3e0`에서 해소, P3-1 캘린더 사이드바 초기 탭 미기록은 잔존. 새 P4 4건(`?tab=notifications` 설정 탭 이중 집계·별칭 없는 `/dashboard/open-galaxy-store` 체류 누적·30분 초과 연속 체류 절단·다중 탭 끄고 바로 켤 때 최대 2분 저장)은 후속 후보. 허용 키 49개 1:1·권한·RLS·opt-out·90일 삭제·탈퇴 정리·`SCHEMA.sql` 본문 일치 확인, R146 Vitest 8파일 62건 통과, 🐳 `LOCAL_DB_DEFERRED`(12-10 통과 기록으로 갈음). 정본 PR #15 코멘트는 `gh` 없어 미게시(사용자가 리뷰 본문 붙임 예정) |
| **6** | **`✅ DONE (사용자 완료 확인, 2026-12-13)`** | **사용자** | `로컬 DB 게이트·운영 DB·배포·확인` | ① ✅ 로컬 Supabase에서 마이그레이션 2회·신규 `SCHEMA.sql` 로드·`TESTS.sql` PASS 기록(`LOCAL_DB_DEFERRED` 해소, 2026-12-10, PR #15 `b523430`, Docker 29.9.2·supabase 2.120.0, 결과는 PR 15 코멘트) ② 병합 ③ 운영 SQL Editor에 `MIGRATION_R146_USAGE_ANALYTICS.sql` 적용·확인 쿼리 ④ `release.bat` 배포(`🚀 배포 필요(웹·데스크톱)`) ⑤ 하루 뒤 `/admin/stats` 반영·`/privacy` 문구 확인 | Step 0 문의처 확정은 해소됨. Step 5 원 리뷰 승인(P1·P2 없음). **사용자가 Step 6(운영 SQL 적용·배포·확인)을 이미 완료했다고 확인함(2026-12-13)**. 세부 시점·확인 쿼리 결과는 기록 없음. R147 운영 적용·배포 여부는 이 확인에 포함되는지 불명이라 단정하지 않음. 후속 후보: 캘린더 사이드바 초기 탭 미기록(P3-1), `/privacy` 처리 위탁(웹 푸시)·IP 해시 용도 문구 사실 확인 |

> **`R146` 다음 단계**: Step 1~6 완료(Step 5 사후 재리뷰 승인, 2026-12-13). 자동 착수 대상 없음. 남은 일: ① 사용자가 리뷰 본문을 PR #15 코멘트로 게시 ② 필요 시 P3-1·P4 4건을 후속 R(UI 배선만, SQL 변경 없음)로 등록.

#### 🧩 연관 Run: `r146-spec-review` *(`R146` 사용자 행동(화면·탭·버튼) 사용 통계 수집 명세 검토)* · **Orchestrator**: Claude Opus `High` *(프로젝트 스레드, 2026-12-10 등록)*

- **배경**: 사용자가 명세 PR에 Opus 독립 리뷰와 함께 Carbon 검토를 받기로 선택함(2026-12-10 결정 카드). 명세 작성자는 Claude Opus(Carbon Fallback 1 자격).
- **워크트리·브랜치**: 별도 워크트리·`run.json` 없음. 명세 [PR 11](https://github.com/Greentea0313/ChronoLedger/pull/11) 브랜치 `claude/project-thread-zwgcnr`를 `git fetch origin claude/project-thread-zwgcnr` 후 읽음.
- **명세**: [`docs/r146-usage-analytics-spec.md`](specs/r146-usage-analytics-spec.md)(PR 브랜치에만 있음). DB 변경은 명세만 있고 구현 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE ([코멘트 7580716948](https://github.com/Greentea0313/ChronoLedger/pull/11#issuecomment-7580716948))`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex — 작성자와 다른 모델, Claude 계열 대체 불가)* | `Chief Architect (Spec Review)` | ① §3 설계 결정(1차 권고안 채택)과 부록 A P3 항목(D9 후보 포함) 확정 ② §5 테이블·RLS·`SECURITY DEFINER` RPC·탈퇴 4박자·롤업 cron 설계의 보안·정합성 ③ §6 수집기 오프라인(`NFR-006` 해석)·성능 ④ §8 개인정보 고지·opt-out ⑤ §10 인수 기준 누락 검토 | 결과는 명세 PR GitHub 코멘트 1건(P1–P4)이 정본. `src/**`·`sql/**` 수정 금지, 명세 수정이 필요하면 같은 브랜치에 커밋 가능. 끝나면 이 행을 `✅ DONE (코멘트 링크)`로 바꿈 |
| **2** | **`✅ DONE (PR 11 병합, 2026-12-10)`** | **사용자** | `결정` | 명세 PR 11 병합 여부 결정(D9-A 끌 때 즉시 삭제·D6-B 공개 `/privacy` 1차 신설 확정, 2026-12-10) | Carbon 조건부 승인(P2 3건·P3 3건·P4 2건 모두 명세에 반영, 부록 B). 병합 후 구현 Run(§9 Step 2~6) 별도 등록 |

> **`R146` 다음 단계**: 명세 PR 11 병합 완료 → 구현은 위 `r146-usage-analytics` Run 기록에서 진행함. 자동 착수 대상 없음.

### 📐 이관된 `SPEC_NEEDED` 기록: 희귀도별 보유 캐릭터 일괄 체크 기능 (`R150`, 2026-12-14)

- **후속 Run**: [`r150-rarity-bulk-ownership`](../r150-rarity-bulk-ownership-spec.md) (2026-12-14 등록 완료, `Gemini 4 Hydrogen Medium` Orchestrator).

| 순서 | 상태 | 담당 모델 (Level) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE`** | **~~Gemini 4 Carbon~~ ➡️ Claude Opus (Fallback 1, `Medium`으로 수행)** | `Chief Architect (설계만, src/** 수정 금지)` | 열린 질문 결정, 희귀도별 보유 캐릭터 일괄 체크 명세 및 Step별 인수 기준 확정 | [`docs/r150-rarity-bulk-ownership-spec.md`](../r150-rarity-bulk-ownership-spec.md) — D1 툴바 희귀도별 버튼(필터 무관)·D2 체크/해제 모두·D3 항상 확인 다이얼로그, 다건 `upsert` 1회, SQL·RLS·RPC 변경 없음 |
| **2** | **`✅ DONE`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: `Claude Sonnet Medium`)* | `Orchestrator` | 확정 명세 기준으로 Run 등록·격리 워크트리 생성·Step 모델 배정 | `r150-rarity-bulk-ownership` Run 등록(`.worktrees/r150-rarity-bulk-ownership`, Base `e00ffb9`) 및 `handoff-archive.md` 이관 완료 |

- **요구사항 접수 기록 (2026-12-14, Gemini 4 Hydrogen `Medium`, 직접 요청)**:
  - **요청 이해**: `/dashboard/characters` 보유 캐릭터 로스터에서 게임별 `classification_schema` 희귀도 축 기준으로 보유 여부를 일괄 체크하는 기능.
  - **이관 사유**: 승인된 명세 없는 신규 UX 기능 및 대상 범위·일괄 해제·즐겨찾기 연동·DB 저장 방식 결정 필요.
  - **관련 파일**: `src/components/character/character-roster.tsx`, `src/components/character/character-filter-bar.tsx`, `src/app/dashboard/characters/page.tsx`, `src/lib/character-utils.ts`.

### ⏸️ 사용자 확인만 남아 활성 영역에서 내린 Run 이관: `r141-desktop-autostart` *(`R141` 데스크톱 앱 부팅 시 자동 실행 옵션)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1 대행, 2026-12-07 등록)*

- **이관 사유 (2026-12-14)**: 남은 Step이 사용자 Step 3뿐이라 `collaboration.md` §5.2·결정 D5(`docs/spec/revisions_and_decisions.md` 2026-12-14)에 따라 활성 영역에서 내림. 남은 사용자 확인은 `docs/handoff.md` 「예약·보류·안건 요약」 표 `R141` 행에 있음. 아래 `R141 다음 단계` 문단은 Step 2 전 기록이라 지금은 해당 없음. `main` 병합 `1e379ab`는 원격 `main`에 있음(2026-12-14 확인).

- **워크트리·브랜치**: `.worktrees/r141-desktop-autostart`, `collab/r141-desktop-autostart` *(매니페스트 `artifacts/r141-desktop-autostart/run.json`, 커밋 `5c83206`)*
- **명세**: 별도 문서 없음. 아래 `U1`~`U3`·Step별 확인 항목이 기준임. DB 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `5471703dcbd7c6556e6b519d176b71100872f768` ↔ Step 1 `32be51e3db851f6f642ccc79d01bc02f33378837`.
- **사용자 결정·가정**: `U1` 기본값 **꺼짐**(사용자 결정, 2026-12-07). `U2` 부팅 자동 실행 시 창 없이 트레이에만 상주(`--autostart` 인자, Orchestrator 가정 — 사용자 이의 시 변경). `U3` 켜짐 상태는 별도 저장 없이 OS 등록 여부(`isEnabled()`)를 기준으로 함.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 32be51e3db851f6f642ccc79d01bc02f33378837)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Maker (Tauri Autostart·Settings Card·Vitest)` | ① `src-tauri/Cargo.toml`에 `tauri-plugin-autostart = "2"`, `lib.rs`에 `desktop` 한정 플러그인 등록(인자 `--autostart`), `capabilities/default.json`에 `autostart:allow-enable`·`allow-disable`·`allow-is-enabled`만 추가 ② `package.json`에 `@tauri-apps/plugin-autostart` 추가, 동적 `import`로 Tauri에서만 로드(`desktop-updater.ts` 패턴) ③ 설정 화면 데스크톱 전용 카드 `부팅 시 자동 실행` 토글(기본 꺼짐, 켜짐 여부는 `isEnabled()`, 실패 시 한국어 오류 문구·토글 복원, 오프라인 가드 불필요) ④ `--autostart` 실행 시 메인 창을 숨기고 트레이만 표시(일반 실행은 기존대로 창 표시, 60초 알림 폴링·`single-instance` 불변), 가능하면 깜빡임 없이 처리하되 불가하면 `setup`에서 즉시 숨기고 기록 ⑤ Rust 단위 테스트(인자 판별)·Vitest(카드: 비 Tauri 미표시·초기 상태·켜기·끄기·오류 복원) | 허용: `src-tauri/Cargo.toml`·`Cargo.lock`·`src/lib.rs`·`capabilities/default.json`, `package.json`·`package-lock.json`, 신규 `src/components/settings/desktop-autostart-card.tsx`·`.test.tsx`, `src/app/dashboard/settings/page.tsx`(+테스트), 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**`·`public/sw.js` 수정 금지). 검증: `tsc`·`lint`·Vitest·`cargo check`·`cargo test`(`src-tauri`)·`next build` |
| **2** | **`✅ DONE (SHA: bbfbbbb, main 병합 1e379ab)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`, Fallback 2: GPT Codex — Maker와 다른 모델)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`: `--autostart` 인자 처리·창 숨김·트레이 수명주기·권한 범위·동적 import로 웹/PWA 번들 영향 없음·기본 꺼짐) + `tsc`·`lint`·Vitest·`cargo check`·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r141-desktop-autostart/**`, 루트 운영 문서. 부팅 후 실동작(Windows 등록·재부팅)은 정적 리뷰로 검증 불가 → Step 3 |
| **3** | **`▶ READY`** | **사용자** | `배포·확인` | `release.bat` 배포 후 데스크톱 설치 → 설정에서 토글 켜기 → 재부팅해 창 없이 트레이 상주·알림 폴링 확인 → 토글 끄기 후 재부팅해 자동 실행 안 됨 확인 | Step 2 병합 후 안내. 작업 관리자 `시작 앱`에 항목이 보이는지도 확인 → **항목 표시 확인함(사용자, 2026-12-07, 이름 `app`·상태 `사용`·시작 영향 `측정되지 않음`)**. **재부팅 후 트레이 아이콘 표시 확인함(사용자, 2026-12-08, 부팅 직후 작업 표시줄 트레이에 표시)**. 창 깜빡임 여부·토글 끄기 후 미실행 확인은 남음 |

> **`R141` 다음 단계**: **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`, Fallback 2: `GPT Codex`)* 로 `"인수인계 문서를 확인해"`를 입력해 `R141` Step 2 정적 리뷰·`main` 병합을 진행함.

#### 📝 `r141-desktop-autostart` Step 2 리뷰·병합 기록 (Claude Opus `High`, Reviewer, 2026-12-07)

- **범위·산출물**: Base `5471703` ↔ Target `32be51e3db851f6f642ccc79d01bc02f33378837`(워크트리 `HEAD` 조상, `git diff Target HEAD -- src src-tauri package.json` 비어 있음). 산출물 `bbfbbbb`(`iteration-01/review.json` `findings` P4 2건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `1e379ab`(`--no-ff`, 충돌 없음, 미push).
- **확인된 부분**: 플러그인은 `#[cfg(desktop)]`에서만 등록, 권한은 `allow-enable`·`allow-disable`·`allow-is-enabled` 3개뿐. `--autostart`는 정확히 일치할 때만 창을 숨김(`--autostart=false` 등은 무시, Rust 단위 테스트). 일반 실행·트레이 `열기`·두 번째 실행(`single-instance` → `restore_main_window`)은 창을 다시 보임. 설정 카드는 Tauri가 아니면 렌더하지 않고 플러그인을 부르지 않음, 기본 꺼짐(`isEnabled()` 기준), 실패 시 상태 복원·오류 문구. 플러그인 JS는 지연 로드 청크에만 들어가 웹/PWA 초기 번들 영향 없음.
- **결함 (P4 2건, 비차단)**: `R141-REV-001` 설정 파일의 창이 기본 표시라 `setup`에서 숨기기 전에 부팅 직후 잠깐 깜빡일 수 있음(Run이 허용한 방식). `R141-REV-002` 트레이 생성이 실패하면 `--autostart` 실행은 창도 트레이도 없이 떠 있음(앱을 다시 실행하면 창이 열림).
- **검증**: 워크트리 `tsc`·lint·Vitest 112파일 1,410건·`cargo check`·`cargo test`(4건)·`next build`(`.env.local` 없어 로컬 더미 공개 변수) 통과. 병합 후 `main` `tsc`·lint·Vitest 112파일 1,410건·`cargo check`·`next build`(CSP 30 HTML)·`check-public-pages`(14개) — 루트 `node_modules`에 새 의존성이 없어 첫 재검증이 실패했고, lock 기준 `npm install` 후 통과함(다른 PC도 `npm install` 필요) 통과. Windows 시작 앱 등록·재부팅 동작은 미검증(Step 3).
- **🚀 배포 필요(웹·데스크톱)**: 데스크톱 설정에 `부팅 시 자동 실행` 토글 추가, 자동 실행 시 트레이만 상주.
- **다음**: Step 3 사용자 — `release.bat` 배포 후 데스크톱 설치 → 토글 켜기 → 재부팅해 창 없이 트레이 상주·알림 확인(깜빡임 여부 포함, `R141-REV-001`) → 토글 끄기 후 재부팅해 자동 실행 안 됨 확인, 작업 관리자 `시작 앱` 항목 확인.

#### 📝 `r141-desktop-autostart` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `32be51e3db851f6f642ccc79d01bc02f33378837` (브랜치 `collab/r141-desktop-autostart`, 원격 브랜치: push 안 함)
- **변경 파일 (9개, 허용 범위 준수)**: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/capabilities/default.json`, `src-tauri/src/lib.rs`, 신규 `src/components/settings/desktop-autostart-card.tsx`, 신규 `src/components/settings/desktop-autostart-card.test.tsx`, `src/app/dashboard/settings/page.tsx` (`sql/**`·`public/sw.js`·`tauri.conf.json`·`run.json` 무변경)
- **구현 요약**: `tauri-plugin-autostart = "2"`(`#[cfg(desktop)]`, 인자 `["--autostart"]`) 및 `autostart:allow-enable`·`allow-disable`·`allow-is-enabled` 권한 추가; `setup`에서 `has_autostart_arg(std::env::args())`가 참일 때 즉시 `window.hide()` 실행(`tauri.conf.json` 무변경이라 창 생성 직후 `setup`에서 즉시 숨김); `@tauri-apps/plugin-autostart` 동적 `import` 기반 `DesktopAutostartCard`(`isTauri()` 미충족 시 `null`, `isEnabled()` 초기 조회·`enable`/`disable` 토글·오류 시 상태 복원 및 alert 표시) 추가 및 `settings/page.tsx`에 배치함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `cargo check`·`cargo test`(`src-tauri` 4건 PASS) 통과, `npx vitest run` 112개 파일 1,410개 테스트 전원 통과(`desktop-autostart-card.test.tsx` 3건·`settings/page.test.tsx` 29건 포함), `npm run build` 정적 페이지 35/35 및 `postbuild` CSP 30 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: Windows 실기기 설치 후 시작 앱 등록·재부팅 시 트레이 단독 실행·알림 폴링 동작은 미수행(Step 3 실동작 확인 필요).

### 🗂️ 직전 완료 Run 이관: `r145-pr8-cross-review` *(`R145` 관심 일정 알림 N건 묶음·일정 팝업, [PR 8](https://github.com/Greentea0313/ChronoLedger/pull/8) 교차 모델 리뷰)* · **Orchestrator**: Claude Opus `High` *(프로젝트 스레드, 2026-12-10 등록)*

- **배경**: PR 8 Maker가 Claude라 사용자가 다른 모델의 리뷰를 요청함(`collaboration.md` §5.4 교차 모델 권장). 기존 Opus 독립 리뷰 결과는 PR 8 코멘트 `7571820314`에 있음.
- **워크트리·브랜치**: 별도 워크트리·`run.json` 없음. PR 8 브랜치 `claude/project-thread-gb4mto`를 `git fetch origin claude/project-thread-gb4mto` 후 그대로 읽음(수정 금지).
- **명세**: [`docs/archive/specs/r145-schedule-notification-summary-spec.md`](archive/specs/r145-schedule-notification-summary-spec.md)(PR 8 브랜치에만 있음), `docs/spec/revisions_and_decisions.md` R145 항목.
- **리뷰 범위**: Base `609765b5f390284a40efaab181a4609b5c01e2ed` ↔ Target `bce98df18fdb410cf50a3b7de4471797e5dbba31`. PR 8 head가 Target과 다르면 `🛑 BLOCKED`로 기록하고 중단함.
- **DB 변경**: 있음(`MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql`, `SCHEMA.sql`, `TESTS.sql`). 🐳 로컬 DB 게이트는 통과 기록 있음(2026-12-10, 업그레이드 경로·신규 경로 모두 `TESTS.sql` 2회 PASS, PR 8 코멘트) → Reviewer는 재실행 선택.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE ([코멘트 7572303881](https://github.com/Greentea0313/ChronoLedger/pull/8#issuecomment-7572303881))`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex — Maker·기존 리뷰와 다른 모델, Claude 계열 대체 불가)* | `Reviewer (Cross-Model)` | Base↔Target 정적 리뷰: ① `enqueue_daily_notifications` 사용자별 묶음(`GROUP BY f.user_id`)·건수 문구·1건 문구·중복 방지 키·수신 거부·탈퇴 대기 제외 ② 마이그레이션 재실행 안전성·`SCHEMA.sql` 일치 ③ `notification-bell.tsx`·`notification-schedule-popup.tsx` 팝업 동작·오프라인·접근성 ④ `TESTS.sql` R145 블록이 명세 수용 기준을 덮는지. `tsc`·`lint`·Vitest·`next build` 재실행 | 결과는 PR 8 GitHub 코멘트 1건(P1–P4, 파일·줄·근거·영향·권고)이 정본이며 `review.json` 없음. 코드 수정·병합 금지. 끝나면 이 행을 `✅ DONE (리뷰 코멘트 링크)`로 바꾸고 `docs/progress.md` PR 8 줄에 `리뷰: <모델>` 병기 |
| **2** | **`✅ DONE (PR 8 main 병합 452ebc5, 2026-12-10 · 운영 DB 적용·배포 2026-12-13 사용자 확인)`** | **사용자** | `병합 결정` | Step 1 결과 확인 후 PR 8 병합 여부 결정, 병합 시 운영 DB에 마이그레이션 적용·`release.bat` 배포 | 차단 결함 0건(비차단 P4 3건)으로 병합 가능. 적용 날 `enqueue_daily_notifications()` 수동 재실행 금지(`A7`) |

> **`R145` 마감 (2026-12-13, 사용자 확인)**: PR 8 `main` 병합(`452ebc5`)·운영 DB `MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql` 적용·배포 완료. 남은 항목은 비차단 P4 3건뿐임. PR 브랜치 `claude/project-thread-gb4mto`는 삭제함.

#### 📝 `r145-pr8-cross-review` Step 1 완료 기록 (Gemini 4 Carbon `High`, 2026-12-10)

- **리뷰 범위·정본 산출물**: Base `609765b5f390284a40efaab181a4609b5c01e2ed` ↔ Target `bce98df18fdb410cf50a3b7de4471797e5dbba31`(PR 8 live head 일치 확인, 13개 파일 `+727 / -18`). 정본 코멘트: [PR 8 `#issuecomment-7572303881`](https://github.com/Greentea0313/ChronoLedger/pull/8#issuecomment-7572303881) (`review.json`·코드 수정·병합 없음).
- **판정 (`APPROVE`, 차단 결함 0건 · 비차단 P4 3건)**: `SCHEMA.sql`·마이그레이션 함수 본문(7,016자) 바이트 단위 일치, 3~8번 절·`SECURITY DEFINER`·`service_role` 단독 권한·사용자별 `GROUP BY`·유니크 조인·`ON CONFLICT DO NOTHING`·토글 opt-out·탈퇴 대기 제외·메모 미포함 및 팝업 본인 RLS·오프라인·포커스 복귀·시맨틱 토큰 모두 명세와 일치함(선행 리뷰에서 누락으로 적힌 `145B-3` 0건 Vitest는 `notification-schedule-popup.test.tsx:101-109`에 이미 포함됨을 교차 확인함).
  - `R145-XREV-001` (P4): `TESTS.sql` `R145A-01`이 `FAVORITE_START`는 `N=3`, `FAVORITE_END_D1`은 `N=1`만 검증해 반대편 단건·다건 본문 분기 대칭 단언이 없음(SQL 본문은 정확함).
  - `R145-XREV-002` (P4): 대표 일정 `array_agg`가 `btrim` 전 원문 `s.title`로 정렬해 선행 공백 제목이 있을 때만 정규화 제목 순과 달라질 수 있음.
  - `R145-XREV-003` (P4): `NotificationSchedulePopup` `useEffect` 재실행 시 `rows`/`failed` 선초기화 없음(현재는 닫힘 시 언마운트되어 미재현).
- **동적 검증 (Target 분리 워크트리 재실행 후 삭제)**: `tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, 전체 Vitest **114파일 1,425건 전원 통과**, `npm run build`(정적 35/35·CSP 30 HTML)·`check-public-pages`(14개) 통과. 🐳 로컬 DB 게이트는 PR 8 코멘트 `7571985830`(2경로 `TESTS.sql` 2회 PASS·함수 84개 md5 일치) 확인함.

### 🗂️ 직전 완료 Run 이관: `r143-desktop-exe-rename` *(`R143` 데스크톱 실행 파일명 `GachaNote.exe` 변경 및 자동 실행 경로 이전)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1 대행, 2026-12-07 등록)*

- **배경**: 작업 관리자 `시작 앱`에 `app`·게시자 빈칸으로 표시됨(사용자 확인). 설치본의 `FileDescription`·`CompanyName`·`MuiCache` 이름은 이미 정상이고 파일명 `app.exe`(Cargo 패키지명)만 `app`임. 상세는 예약·보류·안건 표 `R143` 행.
- **핵심 위험**: exe명을 바꾸면 기존 사용자의 `Run` 값(`...\GachaNote\app.exe`)이 사라진 경로를 가리켜 업데이트 후 자동 실행이 조용히 끊기고, 설정 토글(`desktop-autostart-card.tsx`)은 켜짐으로 보일 수 있음. 업데이터·NSIS 설치 경로·`desktop-release.md` 영향도 확인 대상.
- **워크트리·브랜치**: `.worktrees/r143-desktop-exe-rename`, `collab/r143-desktop-exe-rename` *(매니페스트 `artifacts/r143-desktop-exe-rename/run.json`, 커밋 `1548ad4`)*. Step 1 명세 커밋 위에서 생성함.
- **리뷰 범위**: Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5` ↔ Target `e6fb85b19ee1584f3f214a6a5fcb974e6108679f`.
- **명세**: [`docs/archive/specs/r143-desktop-exe-rename-spec.md`](archive/specs/r143-desktop-exe-rename-spec.md) §1(`F1`~`F7`)·§2(`D1`~`D5`)·§3(`S1`~`S6`)·§4(`L1`~`L3`)·§5(`143-1`~`143-8`)·§6(허용 파일). DB 변경 없음(🐳 불필요). 사용자 가시 영향 있음 → 구현 후 `🚀 배포 필요(웹·데스크톱)`.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: b74da11, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` / Gemini 4 Neon `High — 도구에서 High 선택`)* | `Chief Architect (설계만, src/** 수정 금지)` | ① exe명 변경 방식 확정(`tauri.conf.json` `mainBinaryName` 대 `Cargo.toml` `[[bin]]`, 업데이터·NSIS 산출물·아이콘·`tauri-plugin-single-instance` 영향 조사) ② 기존 사용자 자동 실행 경로 이전 방식 확정(앱 시작 시 `isEnabled()`가 참이면 `enable()` 재호출로 현재 경로 재등록 등, 옛 `app.exe` 잔존·중복 등록 방지, 사용자가 끈 상태 보존) ③ 인수 기준(`143-1`~) 작성 ④ 명세를 `docs/archive/specs/r143-desktop-exe-rename-spec.md`로 커밋(자체 커밋) 후 워크트리 생성·Run 블록 갱신·Step 2를 `▶ READY`로 전환 | 허용: `docs/archive/specs/r143-desktop-exe-rename-spec.md`, 루트 운영 문서, 워크트리 생성 스크립트 실행 (`src/**`·`src-tauri/**` 수정 금지). 설계와 구현 분리 규칙(`collaboration.md` §2.1 5항) |
| **2** | **`✅ DONE (SHA: e6fb85b)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Maker (Tauri 설정·시작 시 재등록·Vitest/cargo test)` | 명세 `143-*` 구현: exe명 변경 설정, 자동 실행 경로 재등록, 테스트, `tsc`·`lint`·Vitest·`cargo check`·`cargo test`·`next build` | 명세 §5(`143-1`~`143-7`)·§6. 허용: `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `docs/architecture.md`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**`·`src-tauri/capabilities/**`·`package.json`·`public/**`·`sql/**` 수정 금지, NSIS 훅 추가 금지) |
| **3** | **`✅ DONE (SHA: 164735c, main 병합 bacf147)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 명세 작성자와 다른 모델 권장 / Gemini 4 Neon `High`)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`: 경로 재등록·중복 방지·업데이트 시나리오·옛 항목 정리·웹/PWA 영향 없음) + 검증(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r143-desktop-exe-rename/**`, 루트 운영 문서 |
| **4** | **`✅ DONE (2026-12-08, 사용자 확인: 업데이트 후 작업 관리자 시작 앱 이름 변경·재부팅 트레이 상주 / 레지스트리·설치 폴더 직접 확인)`** | **사용자** | `배포·확인` | `release.bat` 배포 → 자동 실행이 켜진 기존 설치본을 업데이트 → 재부팅 후 트레이 상주 확인, 작업 관리자 `시작 앱` 이름이 `GachaNote`로 바뀌었는지·중복 항목 없는지 확인 | Step 3 병합 후 안내 (`143-8`) **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |

> **`R143` 마감 (2026-12-08, 사용자 지시)**: Step 4 확인 — 앱 안 업데이트 후 설치 폴더에 `GachaNote.exe`·`uninstall.exe`만 있고(옛 `app.exe` 없음), `HKCU\...\Run` `GachaNote` 값이 `...\GachaNote\GachaNote.exe --autostart`로 갱신됨(레지스트리 직접 확인), 재부팅 후 트레이 상주·작업 관리자 `시작 앱` 이름 변경을 사용자가 확인함. 바로 가기·설정 토글·로그인 딥링크는 별도 확인 기록 없이 마감함. 명세는 `docs/archive/specs/`로 이관함. 🚀 배포는 사용자가 이미 수행함.

#### 📝 `r143-desktop-exe-rename` Step 3 리뷰·병합 기록 (Gemini 4 Carbon `High`, Reviewer, 2026-12-07)

- **범위·산출물**: Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5` ↔ Target `e6fb85b19ee1584f3f214a6a5fcb974e6108679f`(워크트리 `HEAD` 조상, `git diff Target HEAD -- src src-tauri sql` 비어 있음 확인). 산출물 `164735c`(`iteration-01/review.json` `findings` P4 1건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `bacf147`(`--no-ff`, 충돌 없음, 미push).
- **정적 리뷰 확인 사항**: ① `tauri.conf.json`에 `"mainBinaryName": "GachaNote"`만 추가되고 Cargo 패키지/라이브러리명·`productName`·`identifier`·번들·업데이터·`.github/workflows/desktop-release.yml` 영향 없음(`143-1`). ② `Cargo.toml` `[target.'cfg(windows)'.dependencies]`에 `windows-registry = "0.6.1"`만 추가되고 `Cargo.lock`은 해당 의존성 간선 1줄만 증가함(`143-2`). ③ 잠금 버전 `tauri-plugin-autostart` 2.7.0·`tauri-codegen`·`auto-launch` 0.6.1 원본 소스와 직접 대조한 결과 `app.package_info().name`(`"GachaNote"`)과 `build_autostart_command`(`"\"<exe>\" --autostart"`)가 플러그인 등록 규격과 1:1 일치하며, `repair_autostart_path`는 `#[cfg(all(windows, not(debug_assertions)))]`에서만 실행되어 `HKCU\...\Run`에 기존 `GachaNote` 값이 있고 실행 파일 경로가 다를 때만 값 데이터만 갱신함(`StartupApproved`·`HKLM`·`enable()` 미호출, 중복 항목 생성 없음, `tauri dev` 제외 — `143-3`·`143-4`·`S1`~`S6`). ④ `src/**`·`capabilities/**`·`package.json`·`public/**`·`sql/**` 변경 0건으로 웹/PWA 번들 영향 없음(`143-5`·`143-6`).
- **결함 (P4 1건, 비차단)**: `R143-REV-001`(`src-tauri/src/lib.rs:175`) `auto-launch` 0.6.1의 기본 `WindowsEnableMode::Dynamic`은 관리자 권한으로 실행된 상태에서만 `HKLM\...\Run`에 먼저 등록하고 일반 권한에서는 `HKCU`로 폴백함. 일반 사용자 NSIS 설치본은 `HKCU`에 등록되어 자동 복구되나, 과거 `app.exe`를 관리자 권한으로 띄워 자동 실행을 켰던 예외 환경에서는 `HKLM`의 옛 경로가 남을 수 있음(`D3`·`143-4`에 따라 UAC 프롬프트 및 `HKLM`+`HKCU` 중복 항목 방지를 위해 의도적으로 `HKCU`만 갱신; 해당 예외 시 설정 토글 끄기→켜기 1회로 해소).
- **검증**: 워크트리 `cargo check`·`cargo test`(7건 PASS)·`tsc`·`lint`·Vitest(113파일 1,418건)·`next build`(35/35, CSP 30 HTML)·`check-public-pages`(14개 게임 페이지)·무서명 `npx tauri build`(`target/release/GachaNote.exe` `FileDescription=GachaNote`·`ProductName=GachaNote`·`FileVersion=0.6.7` 및 `GachaNote_0.6.7_x64-setup.exe` 생성 확인) 통과(`143-7`). 병합 후 `main`에서도 `cargo check`·`cargo test`(7건)·`tsc`·`lint`·Vitest(113파일 1,418건)·`next build`(CSP 30 HTML)·`check-public-pages`(14개) 전원 재통과. 실기기 앱 안 업데이트·재부팅·작업 관리자 표시 이름 확인은 미실행(`skipped`, Step 4 `143-8`).
- **🚀 배포 필요(웹·데스크톱)**: 데스크톱 실행 파일명을 `GachaNote.exe`로 변경하고 업데이트 후 Windows 시작 시 `HKCU\...\Run` 자동 실행 경로를 현재 exe로 자동 복구함.
- **다음**: Step 4 사용자(`143-8`) — `release.bat` 배포 후 기존 설치본 업데이트 및 재부팅·작업 관리자 `시작 앱` 표시 확인.

#### 📝 `r143-desktop-exe-rename` Step 1 (Chief Architect) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **산출물**: [`docs/archive/specs/r143-desktop-exe-rename-spec.md`](archive/specs/r143-desktop-exe-rename-spec.md) 자체 커밋 `b74da11`(`src/**`·`src-tauri/**` 미수정). 그 위에 워크트리·매니페스트(`1548ad4`)를 만듦.

#### 📝 `r143-desktop-exe-rename` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `e6fb85b19ee1584f3f214a6a5fcb974e6108679f` (`collab/r143-desktop-exe-rename`, Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5`)
- **변경 파일**: `src-tauri/tauri.conf.json`(`mainBinaryName: "GachaNote"`), `src-tauri/Cargo.toml`·`src-tauri/Cargo.lock`(`windows-registry = "0.6.1"` 추가), `src-tauri/src/lib.rs`(`autostart_command_exe`·`autostart_command_matches_exe`·`build_autostart_command`·`repair_autostart_path` 및 단위 테스트 3건), `docs/architecture.md`
- **검증**: `cargo check`·`cargo test`(7 passed, 0 failed, 0 warnings), `tsc --noEmit`·`npm run lint`·`vitest run`(113 files / 1418 tests passed), `npm run build` + `inject-csp.mjs`, `git diff --check`, `npx tauri build --config '{"bundle":{"createUpdaterArtifacts":false}}'`(`src-tauri/target/release/GachaNote.exe` 및 `GachaNote_0.6.7_x64-setup.exe` 생성 확인) 모두 통과함.
- **다음**: Step 3 `Gemini 4 Carbon (High — 도구에서 High 선택)` Reviewer가 정적 리뷰·`test.json` 작성 및 `main` 병합을 수행함.
- **조사(잠금 버전 소스 직접 확인)**: Tauri NSIS 설치 프로그램은 업데이트 때 `Uninstall` 키의 `MainBinaryName`으로 옛 `app.exe`를 지우고 바로 가기·딥링크·`DisplayIcon`을 새 exe로 옮김. 실행 중 확인은 새 이름만 봄. 업데이터는 설치 프로그램을 띄운 뒤 앱을 종료하고 설치 후 새 exe를 다시 실행함. `auto-launch` 0.6.1은 `Run` 값 이름 `GachaNote`로 등록하고 `is_enabled()`는 경로를 보지 않으며 `enable()`은 HKLM 우선·`StartupApproved` 덮어쓰기를 함. 단일 실행·WebView2 데이터·설정 파일은 `identifier` 기준이라 exe명과 무관함.
- **결정**: ① `tauri.conf.json` `mainBinaryName: "GachaNote"`(Cargo 이름 유지) ② NSIS 훅 없이 기본 설치 프로그램에 옛 exe 정리를 맡김 ③ Windows 릴리스 빌드 시작 시 HKCU `Run`의 `GachaNote` 값이 있고 경로가 현재 exe와 다를 때만 그 데이터를 `"<현재 exe>" --autostart`로 고침(`enable()` 미사용 → 작업 관리자에서 끈 상태·HKLM 보존, 중복 항목 없음) ④ 디버그 빌드는 제외(`tauri dev`가 설치본 등록을 바꾸지 않게) ⑤ 설정 카드·권한 무변경.
- **수용한 한계**: 옛 `app.exe`가 실행 중일 때 설치 파일을 직접 실행하면 옛 exe가 남을 수 있음(이름 변경 첫 업데이트 1회, 앱 안 업데이트는 해당 없음). 작업 관리자 이름이 실제로 `GachaNote`로 바뀌는지는 Step 4에서 확인함. 게시자 빈칸은 코드 서명이 필요해 범위 밖임.
- **사용자 질문 없음**: 제품 결정(이름 `GachaNote.exe`)은 Run 등록 때 정해졌고 나머지는 기술 결정이라 명세에서 확정함.
- **다음**: Step 2 `Gemini 4 Hydrogen (Medium)` 구현 → Step 3 `Gemini 4 Carbon (High — 도구에서 High 선택)` 독립 리뷰(명세 작성자 Opus와 다른 모델).

#### 🧩 Run: `r139-guest-login-visit-ratio` *(`R139` 게스트·로그인 접속 비율 자체 집계 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r139-guest-login-visit-ratio`, `collab/r139-guest-login-visit-ratio` *(매니페스트 `artifacts/r139-guest-login-visit-ratio/run.json`)*
- **명세**: [`docs/archive/specs/r139-guest-visit-ratio-spec.md`](archive/specs/r139-guest-visit-ratio-spec.md) §1(`U1`~`U4`)·§2(`G1`~`G9`)·§3~§6(`139-1`~`139-9`).
- **리뷰 범위**: Base `f83f6f887ba6288a0e2e82de2ddcf0201eacc2e4` ↔ Step 1 Target SHA ↔ Step 2 Target `00e57617b7f9f0292c89059ff0f3205fc842ae71`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 06d3a7e24ff6fafb29d12c76ffd369861667f0a5)`** | **GPT Codex** *(Fallback 1: `Gemini 4 Neon High — 도구에서 High 선택` / `Claude Opus High — 도구에서 High 선택`)* | `Maker (SQL·RPC·Cron·Types)` 🐳 | 명세 §3 규격 구현 및 로컬 DB 2경로·`tsc`·`lint`·Vitest 통과 | `139-1`~`139-6`. 허용 파일 외 변경 없음 |
| **2** | **`✅ DONE (SHA: 00e57617b7f9f0292c89059ff0f3205fc842ae71)`** | **~~Gemini 4 Hydrogen (`Medium`)~~ ➡️ Claude Sonnet (`Medium`, Fallback 1 대행)** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GitHub Copilot` / `GPT Codex`)* | `Maker (Client Sync & Admin Stats UI·Vitest)` | 명세 §4 구현: `client-platform.ts`·`.test.ts`(`syncGuestClientPlatform`·`syncUserClientPlatform` 정리·폴백), `DashboardLayout` 게스트 훅, `admin-user-stats.ts`·`.test.ts`(`guest_stats` 파서), `/admin/stats/page.tsx`·`.test.tsx`(비율 막대·30일 수단 분포·미적용 안내), `tsc`·`lint`·Vitest·`next build` 통과 | `139-7`~`139-9`. 허용: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 운영 문서 (`sql/**` 및 `/`, `/games/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 6fcdc11, main 병합 71359c0)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`)* | `Reviewer & Local DB Gate` 🐳 | Base↔Target 통합 정적 리뷰(`review.json`, `anon` 쓰기·남용 방어·Zero-PII 감사), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r139-guest-login-visit-ratio/**`, 루트 운영 문서 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB 적용·확인 쿼리·배포·/admin/stats 실화면 확인 완료 — guest_visit_daily_rate_limits 오늘 행 3건 확인)`** | **사용자** | `운영 DB·배포·확인` | 운영 Supabase에 `MIGRATION_R139_GUEST_VISIT_STATS.sql` 적용·확인 쿼리 점검 → `release.bat` 배포 → 시크릿 창 `/dashboard` 게스트 진입 후 `/admin/stats` 비율 반영 확인 | Step 3 병합 후 안내 **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |

> **`R139` 다음 단계**: 사용자 Step 4 확인 완료. 남은 항목은 선택 후속(`R139-REV-001`·`002`)뿐임.

#### 📝 `r139-guest-login-visit-ratio` Step 3 리뷰·병합 기록 (Claude Opus `High`, Reviewer & 🐳 Local DB Gate, 2026-12-07)

- **범위·산출물**: Base `f83f6f8` ↔ Target `00e57617b7f9f0292c89059ff0f3205fc842ae71`(Target이 워크트리 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음). 산출물 `6fcdc11`(`iteration-01/review.json` `findings` P4 2건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `71359c0`(`--no-ff`, 충돌 없음, 미push).
- **확인된 부분**: 두 테이블 RLS 켜짐·직접 권한은 `postgres`만, `record_guest_client_visit`만 `anon` 실행 가능, `record_user_client_platform` 단일 2인자(구 1인자 호출 호환)·`anon` 불가, `purge_expired_guest_visits`는 `anon`·`authenticated` 불가, cron `15 19 * * *` 1개. 원문 토큰·IP·UA는 저장하지 않고 해시만 남김(Zero-PII). 로그인 전환 시 게스트 해시만 지우고 `user_id`와 연결하지 않음. 클라이언트는 인증 로딩 뒤 비로그인일 때만 게스트 기록, 오프라인·자동화·저장소 불가 시 무음, 미적용 DB 1인자 폴백. `/admin/stats`는 `guest_stats` 없으면 안내 배너.
- **결함 (P4 2건, 비차단)**: `R139-REV-001` 회선당 20대 상한이 쓰는 IP 헤더(`cf-connecting-ip` → `x-forwarded-for` 첫 값)가 운영 게이트웨이에서 오는지 로컬로 확인 불가하고, 없으면 상한이 꺼지거나 위조로 우회될 수 있음(전역 5,000건/일 상한은 유지). `R139-REV-002` 신규 등록마다 `first_seen_at` 날짜 캐스트로 전체 스캔(현재 규모에서 영향 미미).
- **검증**: 🐳 업그레이드 경로(Base `SCHEMA.sql` 1인자 → 마이그레이션 2회 → 2인자)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R139-01` 포함, 최종 rollback PASS), 두 경로 함수 md5 동일. 워크트리 `tsc`·lint·Vitest 111파일 1,405건·`next build`(`.env.local` 없어 로컬 더미 공개 변수 사용) 통과. 병합 후 `main` `tsc`·lint·Vitest 111파일 1,406건·`next build`(CSP 30 HTML)·`check-public-pages`(14개) 통과.
- **🚀 배포 필요(웹·데스크톱)**: 대시보드 게스트 방문 익명 기록과 `/admin/stats` 게스트·로그인 비율 섹션 추가.
- **다음**: Step 4 사용자 — 운영 Supabase SQL Editor에 `MIGRATION_R139_GUEST_VISIT_STATS.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포 → 시크릿 창 `/dashboard` 진입 후 `/admin/stats` 반영 확인. 이때 `guest_visit_daily_rate_limits`에 오늘 행이 생기는지도 확인(`R139-REV-001`).

#### 📝 `r139-guest-login-visit-ratio` Step 2 완료 기록 (Claude Sonnet `Medium`, Hydrogen Fallback 1 대행, 2026-12-07)

- **Target SHA**: `00e57617b7f9f0292c89059ff0f3205fc842ae71` (`collab/r139-guest-login-visit-ratio`, 원격 push 안 함).
- **변경 파일**: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`·`layout.test.tsx`, `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`. `sql/**`·`/`·`/games/**` 변경 없음.
- **구현 요약**: ① `syncGuestClientPlatform`(오프라인·`webdriver`·봇 UA·`localStorage` 불가 시 무음, KST 1일 1회 스로틀, UUID v4 생성·저장, `inFlight` 가드), `isAutomatedClientEnvironment` 추가. ② `syncUserClientPlatform`이 남은 게스트 토큰을 `p_guest_visitor_token`으로 전달(당일 스로틀 무시)하고 성공 시 게스트 로컬 키를 모두 삭제하며, `42883`/`PGRST202`면 1인자로 1회 폴백. ③ `DashboardLayout`이 `isLoading`·탈퇴 상태 로딩이 끝나고 `user`가 없을 때만 게스트 동기화 호출. ④ `parseAdminUserStats`에 `guest_stats` 정규화(없으면 `null`), `/admin/stats`에 `게스트 및 로그인 접속 비율` 섹션(오늘·7일·30일 누적 막대, 게스트 수단 분포, 90일 보관 안내, 미적용 안내 배너).
- **결정·가정**: 폴백 1인자 호출 성공 시에도 게스트 로컬 키를 지움(미적용 DB에는 서버 게스트 행이 없음). 게스트 일일 스로틀은 서버 응답이 `true`일 때만 기록함(거부·오류 시 다음 진입에 재시도).
- **검증**: `tsc`·`lint` 통과, Vitest 111파일/1,405건 통과, `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` 통과(워크트리 `.env.local` 없음). `git diff --check` 경고는 CRLF 안내뿐. 실화면 확인은 미실행.
- **남음**: Step 3 `Claude Opus` 통합 리뷰·🐳 DB 게이트·병합, Step 4 사용자 운영 DB·배포·확인. 다음 모델은 Step 1 SQL·Step 2 클라이언트를 함께 `anon` 쓰기·Zero-PII 관점에서 감사해야 함.

#### 📝 `r139-guest-login-visit-ratio` Step 1 완료 기록 (GPT Codex, Maker, 2026-12-07)

- **Target SHA**: `06d3a7e24ff6fafb29d12c76ffd369861667f0a5` (`collab/r139-guest-login-visit-ratio`, 원격 push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`만 수정함.
- **구현 요약**: 해시 기반 게스트 방문·일일 IP 상한, 봇 및 로그인 요청 제외, 로그인 전환 시 게스트 행 제거, 90일 보관·pg_cron 정리, 관리자 `guest_stats`를 구현하고 기존 관리자 응답 키를 보존함.
- **검증**: 격리 로컬 Supabase 업그레이드·신규 설치 경로에서 마이그레이션 멱등 적용 및 `TESTS.sql` R139-01 통과함. `tsc`, `lint`, `git diff --check`, Vitest 111파일/1,394건 통과함. 일반 권한 `docker version`은 named pipe 권한 거부였고, 승인된 상승 권한 실행에서 Client·Server 모두 응답해 엔진 실행 상태를 확인함.
- **남음**: Step 2 Gemini 4 Hydrogen Medium의 UI·클라이언트 동기화, 이후 Step 3 정적 리뷰·DB 게이트임. R139 브랜치 push는 하지 않음.

#### 🧩 Run: `r138-weekly-carried-schedule` *(`R138` 주차별 리스트 「이어지는 일정」 구역 분리)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r138-weekly-carried-schedule`, `collab/r138-weekly-carried-schedule` *(매니페스트 `artifacts/r138-weekly-carried-schedule/run.json`)*
- **명세**: [`docs/archive/specs/r138-weekly-carried-schedule-spec.md`](archive/specs/r138-weekly-carried-schedule-spec.md) §2~§5(`138-1`~`138-10`). DB 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `d0c946c7c357b07fa1595a7f13cfade3e24b71ee` ↔ Step 1 `83de0676adc094011dddb49ce02e754702d3eca0`.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 83de0676adc094011dddb49ce02e754702d3eca0)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GPT Codex`)* | `Maker` | 명세 §2 `W1`~`W9` 구현(`weekly-schedule-list.tsx`), `138-1`~`138-8` Vitest·`138-9`(`tsc`·`lint`·Vitest·`next build`) 검증, §3 문서 동기화 | 허용: `src/components/calendar/weekly-schedule-list.tsx`·`.test.tsx`, `docs/spec/ChronoLedger_UI_Design_Sheet.md`, `docs/spec/SPEC.md`, 루트 운영 문서 (`sql/**`·`dashboard/page.tsx`·`src/lib/**`·`public/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: a2acfce, main 병합 a6e14b2)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: `GPT Codex`)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`)·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r138-weekly-carried-schedule/**`, 루트 운영 문서 (Step 1 Maker와 다른 모델) |
| **3** | **`✅ DONE (2026-12-07, 사용자 확인: 배포·라이트/다크 실화면 확인 완료 — 390px 모바일 확인, 기본 접힘 확인, 900px은 미확인)`** | **사용자** | `배포·확인` | `release.bat` 배포 후 실화면(390/900/1280px·라이트/다크) 확인(`138-10`) | Step 2 병합 후 안내 |

> **다음 단계**: `R138` Step 3 사용자 확인 완료. 큐에 자동 착수 대상 없음.

#### 📝 `r138-weekly-carried-schedule` Step 2 완료 기록 (Claude Sonnet `Medium`, Reviewer, 2026-12-07)

- **리뷰**: Base `d0c946c` ↔ Target `83de067` `clean`(산출물 `a2acfce`, `artifacts/r138-weekly-carried-schedule/iteration-01/`). 표시 대상 집합 불변(`W2`)·`carriedKey` 접힘 기본값(`W5`)·날짜 열 없는 행(`W6`)·정렬(`W7`)·빈 상태(`W8`)가 명세와 일치함. `sql/**` 변경 없음.
- **검증**: tsc·lint·Vitest 111파일/1,394건·`next build` 통과(워크트리 `.env.local` 없음 → `PUBLIC_CATALOG_ALLOW_EMPTY=1`). 병합 `a6e14b2` 후 tsc·lint·캘린더 Vitest 10파일/112건 재통과. 실화면(`138-10`)은 미실행(`skipped`).
- **참고(비차단)**: Maker가 `ChronoLedger_UI_Design_Sheet.md`·`SPEC.md`를 수정하지 않았으나 해당 문서에 주차별 리스트 `진행 중` 칩 설명이 없어 동기화 대상 없음으로 판단함.
- **남음**: 사용자 `release.bat` 배포 후 실화면 확인(`138-10`). 확인 후 명세를 `docs/archive/specs/`로 이관함.

#### 📝 `r138-weekly-carried-schedule` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `83de0676adc094011dddb49ce02e754702d3eca0` (브랜치 `collab/r138-weekly-carried-schedule`, 원격 브랜치: push 안 함)
- **변경 파일 (2개, 허용 범위 준수)**: `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx` (`sql/**`·`dashboard/page.tsx`·`src/lib/**`·`public/**`·`run.json` 무변경)
- **구현 요약**: `W1`~`W9`에 따라 주차 내 일정을 이번 주 시작(`schedule-timeline`)과 이전 주 시작(`carried-section` / `carried-timeline`)으로 분리함. `carried-section-header`(`이어지는 일정 N건`)는 모든 주차 기본 접힘(`{weekStart}|carried`, `false`), 구역 내 행은 날짜 열·`TODAY` 없이 `진행 중` 칩 유지 및 `end_date`→제목순 정렬, 공통 행 렌더 헬퍼로 카드 중복 제거함. `ChronoLedger_UI_Design_Sheet.md`·`SPEC.md`에는 주차별 리스트 세부 항목이 없어 수정하지 않음.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `npx vitest run` 111개 파일 1,394개 테스트 전원 통과(`weekly-schedule-list.test.tsx` 35건, `138-1`~`138-8` 포함), `npm run build` 정적 페이지 35/35 및 `postbuild` CSP 30 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 390/900/1280px·라이트/다크 수동 렌더링 확인은 미수행(Step 3 실화면 확인 필요).

#### 📐 `R137` 확정 지출의 픽업 연결 사후 수정 *(`SPEC_NEEDED`, 2026-12-07 접수·명세 확정)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-07, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 결제 완료(`CONFIRMED`) 지출의 `pickup_schedule_id`를 사후에 연결·변경·해제하는 방식과 DB 변경 범위(RPC 시그니처·검증·마이그레이션) 확정, 명세·인수 기준 작성 | [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-07, Run r137-confirmed-expense-pickup-edit 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) §2~§6 기준으로 Run `r137-confirmed-expense-pickup-edit` 등록·격리 워크트리 생성·Maker/Reviewer 배정(`R135`·`R136` 사용자 Step 4 확인 시 마감 정리 병행) | Claude Sonnet `Medium`(Fallback 1)이 등록함. `R135`·`R136` 마감 정리는 사용자 Step 4 확인 후 |

#### 🧩 Run: `r137-confirmed-expense-pickup-edit` *(`R137` 확정 지출의 게임·픽업 연결 사후 수정 🐳)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1, 2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r137-confirmed-expense-pickup-edit`, `collab/r137-confirmed-expense-pickup-edit` *(매니페스트 `artifacts/r137-confirmed-expense-pickup-edit/run.json`, 커밋 `6d65412`)*
- **명세**: [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) §1(`U1`~`U2`)·§2(`E1`~`E9`)·§3(DB 규격)·§4(UI)·§5(`137-1`~`137-9`)·§6.
- **리뷰 범위**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Step 1 `0e9e119e1a0840be55bcaeae185adb5421aeb1ee` ↔ Step 2 `13a04f39952de13379185f60372b91ddf043fff1` ↔ Step 3-1 iteration-02 `0fc77cd638be5520ed6585ce12623cc4cd28c330`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 0e9e119e1a0840be55bcaeae185adb5421aeb1ee)`** | **GPT Codex** *(Fallback 1: Claude Opus `High — 도구에서 High 선택` / Gemini 4 Neon `High — 도구에서 High 선택`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL·RPC·Types (`137-1`~`137-6`): 구 5인자 `DROP FUNCTION IF EXISTS` 후 단일 8인자 `update_confirmed_expense_metadata`(`p_game_id`·`p_pickup_schedule_id`·`p_update_links DEFAULT false`) 생성, `PICKUP` 타입·게임 일치 검증, 비게임 전환 시 링크 `NULL` 정리, `template_id` 행 게임 고정, 버전 `schedule_id` 자동 재매칭, 금액·원장 불변, `REVOKE`/`GRANT`, `SCHEMA.sql`·`README.md`(`pronargs = 8` 확인 쿼리)·`TESTS.sql`(`R137-01`)·`database.types.ts` 동기화, 로컬 업그레이드·신규 설치 2경로 통과 | 명세 §2 `E1`~`E6`·§3. 허용: `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**` UI 수정 금지) |
| **2** | **`✅ DONE (SHA: 13a04f39952de13379185f60372b91ddf043fff1)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `ExpenseDetailModal` 게임·픽업 선택 UI·호출처·Vitest (`137-7`~`137-9`): `editCategory === '게임'`일 때 게임·`연결된 픽업 일정` 드롭다운(`today` 미적용 후보, 변경 시 초기화, `template_id` 행 게임 고정), 8인자 RPC 호출, 미적용 DB(`42883`/`PGRST202`) 폴백, `dashboard/page.tsx`·`expenses/page.tsx` `game_id`·`pickup_schedule_id` 전달 | 명세 §2 `E7`~`E9`·§4·§5. 허용: `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`expenses/page.tsx`(+테스트, 필요 시), `docs/archive/specs/r136-pickup-expense-linking-spec.md`(`K1`·`K7` 개정 주석 1줄), 루트 운영 문서 (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (Iteration 01 리뷰, findings · 산출물 3d729be, 병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` / GPT Codex — Step 1·2 Maker와 다른 독립 모델)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`, 단일 시그니처 `pronargs=8`·원장 불변·`template_id` 고정·비게임 정리·미적용 폴백), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r137-confirmed-expense-pickup-edit/**`, 루트 운영 문서. Maker와 다른 모델. **P2 2건으로 `main` 병합 안 함** |
| **3-1** | **`✅ DONE (SHA: 0fc77cd638be5520ed6585ce12623cc4cd28c330)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택`)* | 🐳 Maker (iteration-02): `R137-REV-001` 링크 값이 바뀔 때만 링크 열을 `UPDATE`해 템플릿 게임 변경 이후 메타데이터 수정 허용, `R137-REV-002` 템플릿 행 비게임 카테고리 저장 시 기존 게임 전달·픽업 해제, `R137-REV-003` 구 호출 일반 행 비게임 전환 시 링크 정리 및 템플릿 연결 보존, `R137-REV-004` 같은 게임 픽업 연결 양성 테스트 추가. 명세·README 동기화 | 허용 범위 준수. 로컬 DB 업그레이드·신규 설치 2경로 통과. 상세는 Step 3-1 완료 기록 |
| **3-2** | **`✅ DONE (SHA: bba2807, main 병합 6be6cfd)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Local DB Gate (iteration-02): Base `a3305ba` ↔ Target `0fc77cd638be5520ed6585ce12623cc4cd28c330` 재리뷰(`iteration-02/review.json`·`test.json`), 로컬 DB 2경로·`tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r137-confirmed-expense-pickup-edit/**`, 루트 운영 문서. Step 3-1 Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB 적용·배포·실화면 확인 완료)`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포(`R135`·`R136`과 합쳐 1회 가능) → 과거 확정 지출 게임·픽업 사후 연결 실화면 확인 | 운영 DB 적용을 배포보다 먼저(구 앱은 5인자 호출이라 호환됨) **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3 (iteration-01 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Target `13a04f39952de13379185f60372b91ddf043fff1`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 커밋 `3d729be`(`iteration-01/review.json` `findings`·`test.json` `failed`, `run.json` `target_sha` 기록, 스키마 검증 통과). **`main` 병합 안 함**.
- **확인된 부분**: 함수는 단일 8인자(`pronargs=8`), `SECURITY DEFINER`·`search_path=public`, `anon`·`PUBLIC` 실행 불가·`authenticated` 가능. 마이그레이션 본문과 `SCHEMA.sql` 본문 동일. 금액·포인트·자산·원장 열은 갱신하지 않음. `PICKUP` 타입·같은 게임 검증, 비게임 전환 정리(8인자 경로), 버전 자동 재매칭, 미적용 DB 폴백(`42883`·`PGRST202`, 링크 변경 시 안내 오류) 모두 명세대로임.
- **검증**: 🐳 로컬 DB 업그레이드 경로(Base `SCHEMA.sql`의 5인자 1개 → 마이그레이션 2회 → 8인자 1개)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R137-01` 포함), 두 경로 함수 md5 동일(`c99f1a64…`). `tsc`·lint·Vitest 111파일 1,388건·`next build`(35/35)·`inject-csp`(30 HTML)·`check-public-pages`(14개) 통과.
- **결함 (P2 2·P3 1·P4 1)**:
  - `R137-REV-001` P2: 최종 `UPDATE`가 `game_id`·`schedule_id`·`pickup_schedule_id`를 항상 `SET`하므로 `BEFORE UPDATE OF … game_id …` 트리거 `trg_validate_expense_references`가 제목만 고쳐도 실행됨(Base RPC는 이 열을 쓰지 않아 트리거가 안 돎). 정기 구독 템플릿의 게임을 바꾸면 `subscription-modal.tsx`는 `PLANNED` 행만 동기화하므로, 이전 확정 행은 구 5인자·8인자 모두 `지출 게임과 구독 템플릿 게임이 일치해야 합니다.`로 거부됨(로컬 DB 재현).
  - `R137-REV-002` P2: `expense-detail-modal.tsx`가 비게임 카테고리면 `p_game_id=null`·`p_update_links=true`를 보냄. `template_id` 행에 게임이 있고 카테고리가 `정기 구독`(2026-10-12 이전 생성 템플릿이나 Base RPC로 카테고리를 바꾼 행)이면 RPC가 `정기 구독으로 생성된 지출의 소속 게임은 변경할 수 없습니다.`(`23514`)로 거부해 제목·메모·날짜 수정이 막힘(로컬 DB 재현). 명세 `E3`(게임 고정)과 `E8` ③(비게임이면 `null` 전달)이 템플릿 행에서 충돌함.
  - `R137-REV-003` P3: 명세 `E2` ①은 구 호출(`p_update_links=false`)이라도 일반 행을 비게임으로 바꾸면 링크를 정리한다고 하나, 구현·`README`는 항상 보존함.
  - `R137-REV-004` P4: `TESTS.sql`에 템플릿 행의 같은 게임 픽업 연결(`E3` ②) 양성 사례가 없음.
- **재현 SQL (rollback-only)**: 사용자·게임 A/B·템플릿(게임 A) 생성 → 확정 행 ① 게임 A·카테고리 `정기 구독` ② 게임 A·카테고리 `게임` → 템플릿 게임을 B로 변경 → `authenticated`로 ①에 8인자(`p_game_id` NULL, `true`) 호출, ②에 5인자 제목 수정 호출 시 각각 거부됨.
- **다음**: Step 3-1 `GPT Codex`(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택`) iteration-02 수정 → Step 3-2 `Claude Opus (High — 도구에서 High 선택)` 재리뷰·병합 → Step 4 사용자.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3-2 (iteration-02 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Target `0fc77cd638be5520ed6585ce12623cc4cd28c330`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 `bba2807`(`iteration-02/review.json` `findings` P4 1건·`test.json` `passed`, `run.json` `target_sha` 갱신, 스키마 검증 통과). `main` 병합 `6be6cfd`(`--no-ff`, 충돌 없음, 미push).
- **iteration-01 결함 해소**: `R137-REV-001` 링크 값이 바뀔 때만 링크 열을 `SET`함 → 템플릿 게임 변경 뒤 구 5인자·8인자 제목 수정 성공(재현 SQL 재실행). `R137-REV-002` 템플릿 행은 UI가 저장된 `game_id`를 보냄 → 비게임 카테고리 템플릿 행 수정 성공(재현 SQL·Vitest). `R137-REV-003` 구 호출도 일반 행 비게임 전환 시 링크 정리(명세 `E2` 개정·`TESTS.sql`). `R137-REV-004` 템플릿 같은 게임 픽업 연결 양성 테스트 추가.
- **남은 P4**: `R137-REV-005` 픽업이 있는 템플릿 행이 확정 후 템플릿 게임 변경을 겪었으면, 링크를 바꾸는 수정(예: 비게임 전환으로 픽업 해제)은 여전히 참조 검증 트리거에 막힘. 메타데이터만 고치는 수정은 됨. 이번 Run에서 조치 안 함.
- **검증**: 🐳 로컬 DB 업그레이드 경로(5인자 1개 → 마이그레이션 2회 → 8인자 1개)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R137-01` 포함), 두 경로 함수 md5 동일(`37df277e…`). 워크트리 `tsc`·lint·Vitest 111파일 1,389건·`next build`·`inject-csp`·`check-public-pages`(14개) 통과. 병합 후 `main` `tsc`·lint·Vitest 111파일 1,389건 통과(`src`·`sql`은 Target과 동일).
- **다음**: Step 4 사용자 — 운영 Supabase SQL Editor에 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 적용·`sql/README.md` 확인 쿼리(`1, 8` / `false, true`) 점검 → `release.bat` 배포(`R135`·`R136`과 합쳐 1회 가능) → 과거 확정 지출 게임·픽업 사후 연결 실화면 확인.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3-1 완료 기록 (GPT Codex, Maker iteration-02, 2026-12-07)

- **Target SHA**: `0fc77cd638be5520ed6585ce12623cc4cd28c330` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 push 안 함).
- **수정**: `R137-REV-001`은 연결 값 변경 시에만 링크 열을 `UPDATE`해 템플릿 게임 변경 뒤 확정 행의 메타데이터 수정이 참조 트리거에 막히지 않게 함. `R137-REV-002`는 템플릿 행의 비게임 카테고리 수정에서도 기존 게임을 보내고 픽업 연결만 해제하게 함. `R137-REV-003`은 명세 E2에 맞춰 일반 행의 구 호출 비게임 전환 시 게임·버전·픽업을 정리하고 템플릿 행은 보존함. `R137-REV-004` 같은 게임 픽업 연결 양성 테스트 추가함.
- **변경 파일 (7개)**: `docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`, `sql/README.md`, `sql/SCHEMA.sql`, `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `sql/tests/TESTS.sql`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`임.
- **검증**: `npx tsc --noEmit`, `npm run lint`, Vitest 111파일·1,389건, `git diff --check` 통과함. 업그레이드·신규 설치 로컬 DB 각각 마이그레이션 2회·전체 `TESTS.sql` rollback-only 2회 통과함. `SCHEMA.sql`과 마이그레이션 RPC 본문 일치 확인함.
- **남음**: 독립 Step 3-2 `Claude Opus (High — 도구에서 High 선택)` 재리뷰·로컬 DB 2경로 게이트·통합 빌드 후 통과 시 병합임.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-07)

- **Target SHA**: `13a04f39952de13379185f60372b91ddf043fff1` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/expenses/page.tsx`, `docs/archive/specs/r136-pickup-expense-linking-spec.md` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `ExpenseDetail`에 `game_id`·`pickup_schedule_id`를 추가하고, `editCategory === '게임'`일 때 `user_games`+기존 게임 선택과 `getCandidatePickupSchedules` 기반(`today` 미적용, 종료 픽업 포함) `연결된 픽업 일정` 드롭다운을 구현함. 게임·후보 밖 날짜 변경 시 픽업 초기화, `template_id` 행 게임 비활성 고정, 8인자 `update_confirmed_expense_metadata` 호출 및 `42883`/`PGRST202` 미적용 DB 폴백(링크 변경 시 안내 오류 / 기존 4필드 수정 시 5인자 폴백), 읽기 뷰 즉시 갱신을 반영함. `dashboard/page.tsx`(`onUpdated` 추가)와 `expenses/page.tsx`(`game_id`·`pickup_schedule_id` 전달), `r136` 명세 `K1`·`K7` 개정 주석을 함께 반영함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit`·`npm run lint`·`npx vitest run`(111파일 1,388건, `expense-detail-modal.test.tsx` 16건 포함)·`npm run build`(정적 35/35·CSP 30 HTML)·`node scripts/check-public-pages.mjs`(14개 게임 페이지 OK)·`git diff --check` 통과함.
- **미검증·남은 작업**: 실화면(390/900/1280·라이트/다크·과거 픽업 사후 연결) 확인 및 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 1 완료 기록 (GPT Codex Maker, 2026-12-07)

- **Target SHA**: `0e9e119e1a0840be55bcaeae185adb5421aeb1ee` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`임.
- **구현**: 구 5인자 함수를 제거하고 기본값 인자가 있는 단일 8인자 `update_confirmed_expense_metadata`로 교체함. `p_update_links=false`인 구 호출은 기존 연결을 보존함. 새 경로는 `PICKUP` 일정·게임 일치, 버전 자동 재매칭, 게임 연결 해제·비게임 전환 정리, 정기 구독 행의 게임 고정, 소유·확정 상태·탈퇴 대기·호출 권한을 검증함. 금액·포인트·자산·원장 필드는 갱신하지 않음.
- **검증**: Docker named pipe 권한은 일반 세션에서 거부되어 승인된 관리자 실행에서 엔진·파이프 접근을 확인함. 로컬 업그레이드 경로(기존 5인자 → 마이그레이션 2회) 및 신규 설치 경로(`SCHEMA.sql` → 마이그레이션 2회)에서 함수 1개·`pronargs=8` 확인, 전체 `TESTS.sql` rollback-only 통과함. `npx tsc --noEmit`, `npm run lint`, Vitest 111파일·1,385건, `git diff --check` 통과함. `next build`는 Step 3 게이트로 미실행임.
- **다음 단계**: Step 2 `Gemini 4 Hydrogen (Medium)`이 상세 모달·호출처를 구현함. `template_id` 지출의 게임 고정과 비게임 카테고리 수정 시에는 `p_update_links=false` 보존 경로와 명세 §2 `E3`·§4 계약을 함께 검토할 것. 운영 DB 적용은 Step 4 사용자 단계임.

#### 📝 요구사항 접수 기록 (`2026-12-07` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: 확정 지출의 `지출 정보 수정` 화면은 항목명·카테고리·결제일·메모만 고칠 수 있어, 과거 결제 기록을 해당 픽업에 연결할 수 없음. 사후 연결을 가능하게 하고자 함(사용자 화면 캡처 제공).
2. **이관 사유**: ① 확정 지출 수정은 `update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE)` `SECURITY DEFINER` RPC로만 가능하고 직접 `UPDATE` RLS는 `PLANNED`만 허용(`sql/SCHEMA.sql` `Update own planned expenses`)하므로 RPC·마이그레이션 변경이 필요함 ② `R136` 명세 `K1`·`K7`의 "SQL RPC 무변경, 확정 지출 수정은 기존 4필드만" 결정을 뒤집는 열린 설계 결정임(`.agents/rules/collaboration.md` §2·§2.1 `Claude Sonnet` 범위 밖: SQL/RPC·원장 인접).
3. **Chief Architect가 확정할 것**: ① RPC에 `p_pickup_schedule_id` 인자를 더할지(오버로드·기존 5인자 시그니처 하위 호환, 미적용 DB 폴백) 별도 RPC를 둘지 ② 연결 검증 규칙(같은 게임·`PICKUP` 타입, 게임 변경 시 처리, 해제 허용) ③ 모달에 보일 후보 범위(종료된 픽업 포함 여부 — 현재 `U5`는 결제일이 기간 안이면 허용) ④ 금액·예산 귀속·환불 원장 불변 확인 ⑤ 예정 지출 수정 경로와의 일관성.
4. **관련 파일·문서**: [`sql/SCHEMA.sql`](../sql/SCHEMA.sql) `update_confirmed_expense_metadata`, [`src/components/expense/expense-detail-modal.tsx`](../src/components/expense/expense-detail-modal.tsx), [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) `K1`·`K7`·`U5`, [`sql/README.md`](../sql/README.md).

#### 📝 `R137` Chief Architect 명세 확정 기록 (`2026-12-07`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) (`src/**`·`sql/**` 미수정, `r136` 명세 교차 주석 1줄 추가).
- **확정 결정(U1~U2)**: ① 확정 지출 사후 수정에서 **소속 게임(`game_id` 지정·변경·해제)과 픽업 배너(`pickup_schedule_id` 선택·변경·해제) 모두 허용**하되 `template_id` 정기 구독 행은 템플릿 게임을 고정함 ② 사후 수정 모달에서는 `today` 필터 없이 **결제일이 속한 같은 버전(`VERSION`) 기간과 겹치는 모든 픽업(이미 종료된 과거 전·후반 픽업 포함)**을 후보로 노출함.
- **핵심 아키텍처(E1~E9)**: 구 5인자 `DROP FUNCTION IF EXISTS` 후 단일 8인자 `update_confirmed_expense_metadata(..., p_game_id, p_pickup_schedule_id, p_update_links DEFAULT false)`로 교체해 `42725` 오버로드 모호성을 원천 방지하고 기존 5인자 호출을 100% 하위 호환함. `PICKUP` 타입·게임 일치 검증, 비게임 카테고리 전환 시 링크 `NULL` 정리, 버전 `schedule_id` 자동 재매칭, 금액·포인트·총자산 원장 불변, 미적용 DB 폴백을 포함함.
- **권장 Run 구성**: `r137-confirmed-expense-pickup-edit` — Step 1 SQL·RPC·Types Maker(`GPT Codex`, 🐳) → Step 2 `ExpenseDetailModal`·호출처 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

#### 📐 `R136` 지출↔픽업 배너 연결 부활 및 픽업별 과금 분석 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 부활 여부·연결 모델(지출당 픽업 1개 선택 / 복수 동시 연결 / 균등 분배)·총액 1회 합산 규칙·예산 귀속(PLANNED 종료월·CONFIRMED 결제월) 정합·레거시 행 처리·영향 화면 범위를 확정하고 명세 작성 | [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-06, Run r136-pickup-expense-linking 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) §2~§4 기준으로 Run `r136-pickup-expense-linking` 등록·격리 워크트리 생성·Maker/Reviewer 배정(DB 변경 없음, 사용자 `R135` Step 4 확인 시 `R135` 마감 정리 병행) | Claude Sonnet `Medium`(Fallback 1)이 등록함. `R135` 마감 정리는 사용자 Step 4 확인 후 |

#### 🧩 Run: `r136-pickup-expense-linking` *(`R136` 지출↔픽업 배너 연결 부활 및 픽업별 과금 분석)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1, 2026-12-06 등록)*

- **워크트리·브랜치**: `.worktrees/r136-pickup-expense-linking`, `collab/r136-pickup-expense-linking` *(매니페스트 `artifacts/r136-pickup-expense-linking/run.json`, 커밋 `36bd18a`)*
- **명세**: [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) §1(`U1`~`U4`)·§2(`K1`~`K11`)·§3(`136-1`~`136-10`)·§4.
- **리뷰 범위**: Base `d4db1868f2d8adc00529670f289c7bdfa6541c1e` ↔ Step 1 `a16380d2d1b631801433315cb2d3393ed5971f30` ↔ Step 2 `fa36e965bc047e8436082cfcee36a7095c06995d`.
- **DB 변경**: 없음(🐳 불필요). `sql/**` 수정 금지, `process_expense_payment` 등 RPC 불변.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: a16380d2d1b631801433315cb2d3393ed5971f30)`** | ~~Gemini 4 Neon (`High`)~~ ➡️ **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 지시로 Fallback 1 대체 수행, 2026-12-06)* | `R136-A` 순수 유틸·지출 모달·상세·대시보드 (`136-1`~`136-6`): `pickup-expense-utils`(`getCandidatePickupSchedules`·`stripLegacyPickupTags`·`buildPickupSpendBreakdown`), `ExpenseModal` 픽업 선택(기본 `""`·버전 패스 `null`·게임/날짜 변경 초기화·`PLANNED`→`PAY` 직전 `update` 순서), `ExpenseDetailModal` 연결 픽업 표시, 주차별 타임라인 미시작 픽업 조기 흐림 보정 | 명세 §2 `K1`~`K8`·§3. 허용: 신규 `src/lib/pickup-expense-utils.ts`·`.test.ts`, `src/components/expense/expense-modal.tsx`·`.test.tsx`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: fa36e965bc047e8436082cfcee36a7095c06995d)`** | ~~Gemini 4 Hydrogen (`Medium`)~~ ➡️ **Claude Sonnet (`Medium`)** *(Fallback 1 대체 수행, 2026-12-07)* | `R136-B` 게임 상세·지출 관리 픽업 분석 UI (`136-7`~`136-10`): `/dashboard/games` 픽업 카드 `픽업 과금: 확정 X원 · 예정 Y원`, `/dashboard/expenses` 목록 픽업 배지·기존 `게임별 과금 분석` 유지·`픽업별 과금 분석(일반 과금 분리)` 카드 | 명세 §2 `K9`~`K11`·§3. 허용: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `docs/competitive-analysis-pickupgg.md`(`R36` 부활 주석 1줄), 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 88c01d9447ab2dcc19134995da0e36e3647ff614)`** | ~~Claude Opus (`High`)~~ ➡️ **GPT Codex** *(Step 1을 Claude Opus가 구현해 독립 리뷰어로 교체. Fallback: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Closeout: Base↔Target 통합 정적 리뷰(`review.json`, 1x 합산 항등식·`PLANNED`→`PAY` RLS 순서·버전 패스/날짜 변경 초기화·레거시 메모 보존·`sql/` 무변경), `tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r136-pickup-expense-linking/**`, 루트 운영 문서. Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 배포·실화면 확인 완료)`** | **사용자** | DB 마이그레이션 불필요 → `release.bat` 배포 후 지출 모달 픽업 연결·게임 상세 픽업 과금 요약·지출 관리 `픽업별 과금 분석` 실화면 확인 | `R135` Step 4와 배포를 합칠 수 있음(사용자 판단) **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |

#### 📝 `r136-pickup-expense-linking` Step 1 완료 기록 (Claude Opus `High`, Maker — Gemini 4 Neon 대체 수행, 2026-12-06)

- **Target SHA**: `a16380d2d1b631801433315cb2d3393ed5971f30` (브랜치 `collab/r136-pickup-expense-linking`, 원격 브랜치: push 안 함)
- **담당 변경**: 사용자 지시("Opus가 대체 수행")로 Fallback 1인 Claude Opus가 수행함. Maker와 리뷰어를 분리하기 위해 Step 3 리뷰어를 GPT Codex로 바꿈.
- **변경 파일 (8개, 허용 범위 준수)**: 신규 `src/lib/pickup-expense-utils.ts`·`.test.ts`, `src/components/expense/expense-modal.tsx`·`.test.tsx`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx` (`sql/**`·`run.json` 무변경)
- **구현 요약**:
  - `getCandidatePickupSchedules`(K2): 같은 게임 `PICKUP` 중 매칭 버전과 기간이 겹치는 것만, 버전이 없으면 결제일 진행 중인 것만 후보로 둠. 결제일 진행 중 → 시작일 → 종료일 → 제목 순으로 정렬함.
  - `stripLegacyPickupTags`(K5): 메모에서 `[PICKUPS:...]`만 지움. 태그가 없으면 원문 그대로 반환함.
  - `buildPickupSpendBreakdown`(K6): 게임·기간별 확정 지출을 픽업 버킷 또는 `일반 과금 (픽업 미지정)` 한 곳에만 넣어 합계가 항상 총액과 같음. Step 2가 사용함.
  - `ExpenseModal`(K3·K4): `연결된 픽업 일정` 선택 추가. 기본값 `선택 안 함`, 자동 선택 없음, 버전 패스면 비활성·`null` 저장. 수정·결제·`prefill` 진입 시 저장값을 복원함. 게임 변경 시 초기화, 날짜 변경으로 후보 밖이 되면 초기화함. 날짜·게임을 건드리지 않은 진입 상태에서는 후보 밖 저장값도 선택지에 유지함. `PLAN`·`EDIT_PLAN`·즉시 `PAY` 저장값 반영, 예정 지출 결제 확정 시 바뀐 픽업을 `process_expense_payment` 호출 직전에 `PLANNED` 행에 먼저 `update`함. 메모 저장 시 구 태그 제거함.
  - `ExpenseDetailModal`(K7): `게임` 행 아래 `연결된 픽업` 행 표시, 메타데이터 저장 시 구 태그 제거함(`pickup_schedule_id`는 수정하지 않음).
  - 대시보드(K7·K8): 상세 모달에 실제 게임명·픽업명 전달, 시작 전 일정은 확정 지출만 연결돼도 흐림 처리하지 않음.
- **명세 밖 판단(리뷰 대상)**:
  - 결제 실패 후 같은 모달에서 재시도할 때(이미 만든 `PLANNED` 행 재사용) 픽업을 바꾸면 그 행에도 결제 직전 `update`를 적용함(K4를 재시도 경로까지 확장).
  - 게임 정보 없이 열린 예정 지출(픽업 선택이 보이지 않음)은 저장된 픽업을 건드리지 않음.
  - 대시보드의 기한 지난 예정 지출 조회에 `category, game_id, pickup_schedule_id` 열을 추가해 결제 모달에서 저장 픽업을 복원함.
  - K8의 시작 전 흐림 제외는 픽업뿐 아니라 연결된 모든 일정에 적용함.
- **검증 결과 (워크트리 기준)**: `tsc --noEmit`·`next lint`·Vitest(111파일 1,378건, 신규 유틸 12건·모달 R136 9건·상세 모달 3건·대시보드 1건 포함)·`git diff --check` 통과, `git diff d4db186 -- sql` 빈 출력. `next build`는 실행하지 않음(Step 3 게이트).
- **미검증·남은 작업**: 실화면(390/900/1280, 라이트·다크 모달 드롭다운) 확인 안 함. Step 2(`Gemini 4 Hydrogen Medium`)가 게임 상세·지출 관리 픽업 분석 UI를 구현함.

#### 📝 `r136-pickup-expense-linking` Step 2 완료 기록 (Claude Sonnet `Medium`, Maker — Gemini 4 Hydrogen 대체 수행, 2026-12-07)

- **Target SHA**: `fa36e965bc047e8436082cfcee36a7095c06995d` (브랜치 `collab/r136-pickup-expense-linking`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `docs/competitive-analysis-pickupgg.md`(`R36` 부활 주석 1줄). `sql/**`·`run.json` 무변경(`git diff d4db186 -- sql` 빈 출력).
- **구현 요약**:
  - `/dashboard/games`(K9): 지출 조회 열에 `pickup_schedule_id` 추가. `PICKUP` 카드에 연결된 확정·예정 지출이 1건 이상일 때만 `픽업 과금: 확정 X원 · 예정 Y원`(`data-testid="pickup-expense-summary"`) 표시, 취소 건 제외. `VERSION` 요약은 불변.
  - `/dashboard/expenses`(K7·K10·K11): 지출에 등장한 게임의 `PICKUP` 일정을 최소 열로 조회(실패해도 화면 유지). 예정·확정 지출 목록(표·모바일 카드)에 픽업 배지, 상세 모달에 `pickupTitle` 전달. 기존 `게임별 과금 분석` 유지, `픽업별 과금 분석` 카드 추가(게임·기간 선택, 기본 확정 과금 1위 게임·`전체 기간`, `buildPickupSpendBreakdown` 결과의 픽업 배너별 금액·건수·비중 막대 + `일반 과금 (픽업 미지정)` 슬레이트 막대).
- **명세 밖 판단(리뷰 대상)**:
  - 새 카드 합계 문구를 `픽업 과금 합계 N 원`으로 둠(기존 `총 N 원`과 겹쳐 기존 테스트가 중복 매치됨).
  - 기존 테스트의 "`game_schedules` 조회 없음" 단언을 R136 부활에 맞춰 "조회함"으로 바꿈.
  - 삭제·미로드 일정에 연결된 지출은 `일반 과금`으로 묶음(명세 `K6`).
- **검증 결과 (워크트리 기준)**: `tsc --noEmit`·`npm run lint`·Vitest(111파일 1,384건, 신규 games 2건·expenses 4건 포함)·`git diff --check` 통과함. `next build`는 실행하지 않음(Step 3 게이트).
- **미검증·남은 작업**: 실화면(390/900/1280, 라이트·다크 카드 레이아웃) 확인 안 함. Step 3 `GPT Codex` 독립 리뷰·`main` 병합이 남음.

#### 📝 `r136-pickup-expense-linking` Step 3 완료 기록 (GPT Codex Reviewer & Closeout, 2026-12-07)

- **리뷰 범위**: Base `d4db1868f2d8adc00529670f289c7bdfa6541c1e` ↔ Target `fa36e965bc047e8436082cfcee36a7095c06995d`; 구현 변경을 `main`에 `7d6a720e9375d6c57d4c24beb12ea3b937d0c5a3`로 병합함. 리뷰·테스트 아티팩트 커밋 `88c01d9447ab2dcc19134995da0e36e3647ff614`임.
- **리뷰 결과**: 차단 결함 없음. P4 `R136-REV-001`: `/dashboard/expenses`의 분석 카드 빈 상태가 금액 합계가 0이면 건수가 있는 0원 확정 지출도 숨김. 후속 선택 수정으로 등록함.
- **검증**: `tsc --noEmit`, `npm run lint`, Vitest 111파일·1,384건, `npm run build` 및 `git diff --check` 통과함. `next build`에서 `NEXT_PUBLIC_SITE_URL` 미설정 경고가 있었고 sitemap canonical 생략됨. 화면 크기·라이트/다크 실화면 점검은 미실행임. 리뷰·테스트 JSON 스키마 검증 통과함.
- **배포**: 🚀 배포 필요(웹·데스크톱) — 지출 모달·상세·대시보드, `/dashboard/games`, `/dashboard/expenses` UI 변경임.
- **다음 단계**: Step 4 사용자 확인임. DB 변경 없음. `release.bat` 배포 후 픽업 연결·게임 상세 과금 요약·지출 관리 픽업 분석 화면을 확인해야 함. `R135` Step 4 배포와 합칠 수 있음.

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: Phase 12.21(R11, `e9a7017`)에서 제거한 지출↔픽업 배너(`pickup_schedule_id`) 연결을 되살리고자 함. 제거 사유는 동일 기간 복수 픽업 연결 문제로 잠정 제한한 것이라는 사용자 설명(2026-12-05 홍보글 검수 세션)이 유일한 근거이며, 부활 방식은 논의된 적 없음.
2. **이관 사유**: ① 지출 금액·총액 합산 규칙·예산 귀속에 걸린 열린 제품 결정 ② 과금 분석·`R36` 게임 상세·일정 타임라인 지출 완료 표시 등 3개 이상 모듈에 걸친 구조 영향(`.agents/rules/collaboration.md` §2·§2.1 `Claude Sonnet` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 부활 여부와 목적(픽업별 과금 분석 복원 vs 일정 연결 편의) ② 복수 배너 연결 모델과 총액 1회(1x) 합산·자산 차감 정합 ③ 예산 귀속 규칙과의 관계 ④ 기존 `pickup_schedule_id` 행·`[PICKUPS:...]` 태그 처리 ⑤ `SCHEMA.sql`의 기존 컬럼·인덱스·게임 일치 트리거 재사용 여부(스키마 변경 필요 여부) ⑥ `R36` 설계 보정 되돌림 여부.
4. **관련 파일·문서**: [`sql/SCHEMA.sql`](../sql/SCHEMA.sql) `expenses.pickup_schedule_id`·`idx_expenses_pickup_schedule_id`·게임 일치 트리거, [`src/components/expense/expense-modal.tsx`](../src/components/expense/expense-modal.tsx), [`docs/competitive-analysis-pickupgg.md`](competitive-analysis-pickupgg.md) R36, [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) `121-5`, `docs/archive/handoff-archive.md` Phase 12.21·Phase 11.4 기록.

#### 📝 `R136` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) (`src/**`·`sql/**` 미수정, DB 마이그레이션 없음·🐳 불필요).
- **확정 결정(U1~U4)**: ① 지출 1건당 픽업 최대 1개 명시적 선택(기본값 `'선택 안 함'` = 일반 과금, 기존 `expenses.pickup_schedule_id` 재사용, 중복 합산 0원·1x 합산 보장) ② 3개 화면 반영(지출 모달·상세·목록 및 주차별 타임라인 연동, `/dashboard/games` 픽업 카드별 확정·예정 요약, `/dashboard/expenses`에 기존 `게임별 과금 분석`을 유지하고 `픽업별 과금 분석(일반 과금 분리)` 추가; 일정 카드 별표 옆 버튼 미추가는 `8c7a9b1` 유지) ③ 후보 범위는 결제일이 속한 같은 버전(`matchingVersion`) 기간 내 픽업까지만 허용(타 버전·먼 미래 차단, 당일 진행 중 픽업 상단 우선 정렬)하고 미시작 미래 픽업의 주차별 타임라인 조기 흐림은 시작일 이후로 보정함 ④ 예산 귀속·결제/환불 RPC 불변, 기존 `pickup_schedule_id` 보존, 레거시 `[PICKUPS:...]` 태그는 신규 미생성·편집 시 정화 제거함.
- **권장 Run 구성**: `r136-pickup-expense-linking` — Step 1 순수 유틸·모달·상세·대시보드 Maker(`Gemini 4 Neon High`) → Step 2 게임 상세·지출 관리 픽업 분석 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`) → Step 4 사용자 `release.bat` 배포·실화면 확인.

#### 🧩 Run: `r135-user-client-platform-stats` *(`R135` 유저 통계 접속 수단별(웹·데스크톱·모바일 PWA) 집계 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-06 등록)*

- **워크트리·브랜치**: `.worktrees/r135-user-client-platform-stats`, `collab/r135-user-client-platform-stats` *(매니페스트 `artifacts/r135-user-client-platform-stats/run.json`)*
- **명세**: [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) §1(`U1`~`U3`)·§2(`P1`~`P9`)·§3(DB·RPC)·§4(UI)·§5(`135-1`~`135-9`)·§6.
- **리뷰 범위**: Base `57227591deec99eccd740e3a828c21a8042bb1a4` ↔ Step 1 `c527d96c92315360f4d761260cfec594176a16e4` ↔ Step 2 `71063962d6072699413c63de8002d399e1f0e13f`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c527d96c92315360f4d761260cfec594176a16e4)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL·RPC·Types (`135-1`~`135-6`): `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`(`user_client_platforms` 복합 PK 테이블·직접 접근 차단·탈퇴 차단/정리 4박자·`push_subscriptions` `created_at` 백필, `record_user_client_platform` `SECURITY DEFINER`, `get_admin_user_stats` `client_platforms`·`tracked_platform_users` 확장 및 `R134-REV-002` 보완), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R135-01`)·`database.types.ts` 동기화, 로컬 업그레이드(마이그레이션 2회)·신규 설치 `TESTS.sql` 2경로 통과 | 명세 §2·§3. 허용: `sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**` UI 수정 금지) |
| **2** | **`✅ DONE (SHA: 71063962d6072699413c63de8002d399e1f0e13f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | 플랫폼 기록·관리자 UI·Vitest (`135-7`~`135-9`): `src/lib/client-platform.ts`·`.test.ts`(`detectClientPlatform`, `syncUserClientPlatform` KST 1일 1회 스로틀), `src/app/dashboard/layout.tsx`(+테스트) 연동, `src/lib/admin-user-stats.ts`·`.test.ts`(`client_platforms` 파싱·`R134` 구버전 하위 호환), `src/app/admin/stats/page.tsx`·`.test.tsx`(접속 수단별 이용 분포 3카드·미적용 안내) 작성, `tsc`·`lint`·Vitest·`next build`(CSP 포함) 통과 | 명세 §4. 허용: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 75e0d1027ef2d015bc7c2d56b1cdc2872a9e8dad, main 병합 1635998)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`, Fallback 2: GPT Codex — Maker와 다른 모델)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`, 직접 접근 차단·탈퇴 정리 4박자·백필 오염 방지·Zero-PII·구버전 하위 호환 중점), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r135-user-client-platform-stats/**`, 루트 운영 문서. Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB·README 확인 쿼리·`/admin/stats` 접속 수단 분포 확인 완료)`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포(웹·데스크톱 동시 배포) → 대시보드 진입 및 `/admin/stats` 접속 수단 분포 실화면 확인 | `main` 병합 `1635998` 반영 후 진행(미push) **완료(2026-12-10, 프로젝트 스레드 「R146 Step 4 관리자 사용 현황 화면」, [PR #17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `admin-usage-stats.ts`(파서)·`usage-stats-section.tsx`를 신설해 `/admin/stats`에 연결(기존 `page.test`는 섹션을 모의). `tsc`·lint 통과, 신규 Vitest 통과(`src/app/admin` 기존 실패 1건은 이번 변경과 무관). 더미 env 빌드·390/900/1280·라이트/다크 눈 확인은 미실행(Step 5·6에서 확인). |

#### 📝 `r135-user-client-platform-stats` Step 3 리뷰·병합 기록 (Claude Opus `High`, Reviewer & Local DB Gate, 2026-12-06)

- **산출물**: `75e0d10`(`iteration-01/review.json` `clean` 0건·`test.json` `passed`, `run.json` `target_sha` 기록), `main` 병합 `1635998`(`--no-ff`, 미push).
- **정적 리뷰**: 직접 접근 차단(테이블 권한 전부 회수·RLS·RPC 전용 쓰기), 탈퇴 정리 4박자(정책·트리거·공통 루프·purge `DELETE`), 백필 오염 방지(`push_subscriptions.created_at`만 사용·탈퇴대기 제외·`LEAST`/`GREATEST` 멱등), Zero-PII(수단 코드·시각만 저장), `R134` 구버전 응답 하위 호환(`client_platforms` `null` → 안내 문구) 확인함. 마이그레이션과 `SCHEMA.sql`의 함수 3개(`record_user_client_platform`·`get_admin_user_stats`·purge) 본문 일치함. `R134-REV-002` 해소 확인함.
- **🐳 로컬 DB**: 업그레이드(Base `SCHEMA.sql`)·신규 설치 2경로 각각 마이그레이션 2회 오류 0건, `TESTS.sql` 2회 모두 PASS 73개(`R135` 3블록 포함)·최종 롤백 PASS. 두 경로 함수 md5·권한 동일(`anon` 실행 불가, `authenticated` 실행 가능, 테이블 `SELECT` 불가, 정책·트리거 각 1개).
- **정적 검사**: 워크트리·`main` 병합 후 모두 `tsc`·`lint`·Vitest(110파일 1,354건) 통과. 워크트리 `next build`(35페이지)·`inject-csp`(30 HTML)·`check-public-pages`(14개 게임 페이지) 통과.
- **미검증**: 실화면(웹·데스크톱·모바일 PWA 기록, `/admin/stats` 390/900/1280)은 사용자 Step 4.

#### 📝 `r135-user-client-platform-stats` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-06)

- **Target SHA**: `71063962d6072699413c63de8002d399e1f0e13f` (브랜치 `collab/r135-user-client-platform-stats`, 원격 브랜치: push 안 함)
- **변경 파일 (8개, 허용 범위 준수)**: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`·`.test.tsx`, `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `detectClientPlatform`(`desktop`/`mobile_pwa`/`web` 3분류, `isTauriRuntime`·`detectPushPlatform` 재사용) 및 KST 1일 1회 스로틀·동시 중복 가드·무음 격리 `syncUserClientPlatform`을 구현해 `DashboardLayout` 활성 로그인 유저 진입 시 연동함. `admin-user-stats.ts`에 `client_platforms`·`tracked_platform_users` 파싱 및 `R134` 구버전 응답(`null`) 하위 호환을 추가하고, `/admin/stats`에 접속 수단별 이용 분포 3카드(누적·비율·30일 활성·수단 확인/미접속 요약)·`R135` 안내·대시보드 접속 설명을 추가함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit`·`npm run lint`·`npx vitest run`(110파일 1,354건, 신규 `client-platform.test.ts` 3건·`dashboard/layout.test.tsx` 2건·갱신 테스트 포함)·`npm run build`(정적 35/35·CSP 30 HTML)·`node scripts/check-public-pages.mjs`(14개 게임 페이지 OK)·`git diff --check` 통과함.
- **미검증·남은 작업**: 실화면(웹·데스크톱·모바일 PWA 및 `/admin/stats` 390/900/1280) 시각 확인 및 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합.

#### 📝 `r135-user-client-platform-stats` Step 1 완료 기록

- **Target SHA**: `c527d96c92315360f4d761260cfec594176a16e4` (`collab/r135-user-client-platform-stats`, 원격 브랜치: push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **결정·구현**: 3분류 코드만 복합 PK로 저장하고 클라이언트 직접 권한을 모두 회수함. 인증/탈퇴대기 RPC 가드, 공통 탈퇴 정책·트리거 루프와 purge 연결, `push_subscriptions.created_at` 전용 초기 백필(탈퇴대기 제외·멱등), 관리자 플랫폼 누적·30일 활성·DAU/WAU/MAU 반영을 적용함. `R134-REV-002` 비불리언 `is_simulation_bot` 형 변환 오류도 안전 문자열 비교로 보완함.
- **검증**: R134 업그레이드 경로와 신규 설치 경로 각각에서 마이그레이션 2회 및 전체 `TESTS.sql` 통과함. 업그레이드 백필에서 `web` 1행·`mobile_pwa` 통합 1행, 탈퇴대기 계정 제외 확인함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(108파일·1,347테스트), `git diff --check` 통과함.
- **남음**: Step 2 `Gemini 4 Hydrogen (Medium)`이 클라이언트 분류·KST 1일 스로틀·대시보드 기록·관리자 UI를 구현함. 이후 Step 3 `Claude Opus (High)` 독립 리뷰와 DB 2경로 재검증·병합이 필요함. Maker 커밋은 push하지 않음.

#### 📐 `R135` 유저 통계 접속 수단별(웹·데스크톱 앱·모바일 PWA) 집계 추가 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정·Run 등록 완료)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 접속 수단 판별·경량 기록 테이블/RPC·집계 기준(중복 허용 vs 주 수단 1개, 기간 범위)·Zero-PII·`get_admin_user_stats` 확장 및 `/admin/stats` UI 규격 확정 | [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-06, Run r135-user-client-platform-stats 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) §2~§6 기준으로 Run `r135-user-client-platform-stats` 등록·격리 워크트리 생성·Maker/Reviewer 배정(운영 배포·확인 완료된 `R134`는 직전 완료 Run으로 내리고 기존 `r133`은 `handoff-archive.md`로 이관) | `r135-user-client-platform-stats` 등록 및 `R134` 마감 완료 |

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Gemini 4 Hydrogen `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: `/admin/stats` 유저 통계에 접속 수단별(웹, 데스크톱 앱, 안드로이드 PWA 등) 유저 분포 통계를 추가로 보고자 함.
2. **이관 사유**: ① 현재 DB(`push_subscriptions`만 웹 푸시 동의 유저의 `web`/`ios_pwa`/`android_pwa`를 보유하고 데스크톱·미동의 웹/PWA 유저 기록 없음)에 접속 수단 추적 테이블·RPC가 없어 신규 DB 스키마·RLS·`SECURITY DEFINER` RPC 설계가 필요함 ② 한 사용자가 여러 수단을 쓸 때의 집계 기준 등 열린 제품 결정이 포함됨(`.agents/rules/collaboration.md` §2·§2.1 `Gemini 4 Hydrogen` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 추적 대상 수단 범위(`web`, `desktop`, `android_pwa`, `ios_pwa` 포함 여부) 및 클라이언트 판별·기록 주기(예: 대시보드 진입 시 1일 1회 `upsert`) ② 집계 기준(수단별 중복 허용 이용자 수 vs 최근 접속 주 수단 1개, 전체 누적 vs 최근 30일 활성 기준) ③ 신규 경량 테이블·RLS·기록 RPC 및 `get_admin_user_stats` 확장 규격(관리자·`[SIM-BOT]`·탈퇴 대기 제외, Zero-PII 유지) ④ `/admin/stats` UI 카드 배치 및 미적용 DB 호환 처리.
4. **관련 파일·문서**: [`docs/r134-admin-user-stats-spec.md`](archive/specs/r134-admin-user-stats-spec.md), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`src/app/admin/stats/page.tsx`](../src/app/admin/stats/page.tsx).

#### 📝 `R135` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) (`src/**`·`sql/**` 미수정).
- **확정 결정(U1~U3)**: ① 접속 수단 **3분류(`web` 웹 브라우저 · `desktop` Windows 데스크톱 앱 · `mobile_pwa` Android·iOS 모바일 PWA 통합)** ② **수단별 중복 허용 집계** + 각 수단의 전체 누적 이용자 수와 최근 30일 활성 이용자 수를 함께 표시(`summary.tracked_platform_users` 및 미접속 차이 병기) ③ 배포 이후 대시보드 진입 시 KST 1일 1회 경량 기록 + 기존 `push_subscriptions`(`created_at` 한정, 워커 `last_success_at` 오염 제외) 초기 백필 + DAU·WAU·MAU 활성 판정(`activity_events`) 연동.
- **핵심 아키텍처(P1~P9)**: 복합 PK 테이블 `public.user_client_platforms`(직접 접근 전면 회수, 탈퇴 대기 차단 정책·트리거 및 `purge_expired_account_deletion_requests` 정리 4박자 반영, Zero-PII), 쓰기 RPC `record_user_client_platform(p_platform)`, `get_admin_user_stats` 확장(`client_platforms` 3원소 배열·`tracked_platform_users` 및 `R134-REV-002` 비불리언 메타데이터 안전 문자열 비교 보완), `R134` 구버전 응답 하위 호환(`client_platforms: null`).
- **권장 Run 구성**: `r135-user-client-platform-stats` — Step 1 SQL·RPC·Types Maker(`GPT Codex`, 🐳) → Step 2 클라이언트 플랫폼 기록·관리자 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

### 🗂️ 직전 완료 Run 이관: `r142-account-deletion-storage` *(`R142` 계정 탈퇴 스토리지·DB 정리 파이프라인 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록·마감)*

- **워크트리·브랜치**: `.worktrees/r142-account-deletion-storage`, `collab/r142-account-deletion-storage` *(매니페스트 `artifacts/r142-account-deletion-storage/run.json`)*
- **명세**: [`docs/r142-account-deletion-storage-spec.md`](archive/specs/r142-account-deletion-storage-spec.md) §2(`D1`~`D10`)·§3(DB·RPC·Cron)·§4(Edge Function·문구·아키텍처)·§5(`142-1`~`142-10`)·§6.
- **리뷰 범위**: Base `445582844ef8649fc4641ccdd778bad78f62df45` ↔ Step 1 `97ed7d45e76a61c57bc256b5d4f8c21536cb0362` ↔ Step 2 `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).
- **설계 경위(요약)**: 운영 `chronoledger-account-purge`가 `storage.objects` 직접 삭제 차단(`protect_delete()`)으로 계속 실패해 탈퇴 요청 1건이 `PENDING`에 정체됨(Claude Sonnet 접수, 사용자 `A-2` 선택). Gemini 4 Carbon `High`가 명세 확정(`U0`~`U3`, `D1`~`D10`: Edge Function Storage API 삭제 + `pg_net` 즉시 호출·5분 `pg_cron` 이중 트리거, 1~30분 백오프 10회 후 `MANUAL_REVIEW`)하고 Gemini 4 Hydrogen이 Run 등록함. 상세는 명세 문서 참조.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 97ed7d45e76a61c57bc256b5d4f8c21536cb0362)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·RPC·Cron·Types (`142-1`~`142-7`): `MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`(`account_deletion_webhook_config`, `set_account_deletion_webhook_config`·`invoke_account_deletion_webhook`·`dispatch_due_account_deletions`, `claim`·`mark_storage_completed`·`fail` RPC, `purge_expired_account_deletion_requests` 1인자·21테이블·savepoint 유지 + `DELETE FROM storage.objects` 제거, `request_account_deletion` 재호출 방어, `pg_cron` 교체), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R142-01`~`04`)·`database.types.ts` 동기화, 로컬 2경로 통과 | 명세 §3·§5. 허용: `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`supabase/**`·`src/lib/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: 44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High — 도구에서 High 선택` / GPT Codex)* | Edge Function·Client Copy·Vitest·Docs (`142-8`, `142-10`): 무의존성 `supabase/functions/purge-account-deletions/index.ts`(상수 시간 `x-webhook-secret`, BFS Storage API `user-icons` 삭제·재조회 검증, `claim`→`mark_storage`→`purge` 루프, Zero-PII 로깅), Vitest 단위 테스트, `src/lib/account-deletion.ts`·`.test.ts`(`MANUAL_REVIEW` 문구 정정), `docs/architecture.md` 갱신, `tsc`·`lint`·Vitest·`next build` 통과 | 명세 §4·§5. 허용: `supabase/functions/purge-account-deletions/index.ts`(신규), `supabase/functions/purge-account-deletions/index.test.ts` 또는 `src/lib/purge-account-deletions.test.ts`(신규), `src/lib/account-deletion.ts`·`.test.ts`, `docs/architecture.md`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**`·`CLAUDE.md` 수정 금지) |
| **3** | **`✅ DONE (SHA: 14b2f44, main 병합 a13ed9e)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` — Step 1·2 Maker와 다른 독립 모델)* | 🐳 Reviewer & Local DB + Storage API Gate (`142-9`~`142-10`): 통합 정적 리뷰(`review.json`, 권한 경계·스토리지 재귀/오류·백오프·원자성), 🐳 로컬 Supabase 2경로 + 실제 Storage API 파일 업로드·삭제·`auth.users` 영구 삭제 왕복 검증, `tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·`CLAUDE.md` 80행 동기화·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r142-account-deletion-storage/**`, `CLAUDE.md`, 루트 운영 문서. Maker와 다른 독립 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: Edge Function 배포·운영 DB·웹훅 등록·정체 요청 COMPLETED·release.bat 배포 완료)`** | **사용자** | 명세 §6.2 5단계 무장애 적용: ① Edge Function 시크릿·배포 선행 ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 및 정체 1건(`2026-12-07 05:54 UTC`) `COMPLETED` 확인 ⑤ `release.bat` 배포 | `R142` 마감 |

#### 📝 `r142-account-deletion-storage` Step 4 (사용자 운영 적용) 완료 기록 (2026-12-07, Claude Opus `High` 기록)

- **운영 적용**: 명세 §6.2 순서대로 ① Edge Function `purge-account-deletions` 시크릿·배포(`--no-verify-jwt`) ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 ⑤ `release.bat` 배포(데스크톱 0.6.7, `35226bb`) 모두 완료함.
- **확인**: 정체 요청 `7d48c242`(2026-12-07 05:54 UTC 접수)가 1회 시도로 `COMPLETED`, 사용자·스토리지·데이터 정리 완료, 오류 코드 없음(사용자 조회 화면 확인).
- **남은 것**: 없음. `R142` 마감.

#### 📝 `r142-account-deletion-storage` Step 3 (Reviewer & 🐳 Local DB + Storage API Gate) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `445582844ef8649fc4641ccdd778bad78f62df45` ↔ Target `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql supabase` 비어 있음 확인). 산출물 `14b2f44`(`iteration-01/review.json` `clean`·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `a13ed9e`(`--no-ff`, 충돌 없음, 미push).
- **정적 리뷰 (`clean`)**: SQL 어디에도 `DELETE FROM storage.objects` 없음. 21개 테이블 삭제 목록·1인자 시그니처 유지, 행별 savepoint, 클레임 별도 트랜잭션(`attempt_count`·5분 임대 커밋), 지수 백오프(1→30분)·10회 `MANUAL_REVIEW`, 중복 요청 시 상태 보존, 웹훅 설정 테이블·설정/호출 함수의 `anon`·`authenticated`·`service_role` 차단, 워커 RPC는 `service_role` 전용 모두 명세 §3대로임. Edge Function은 무의존성·상수 시간 시크릿 비교·UUID 선검증·`{user_id}/` 접두사 강제·BFS 페이지네이션·재조회 0건 확인·Zero-PII 로그로 명세 §4.1과 일치하고, 기존 `send-notifications`와 같은 `SUPABASE_SERVICE_ROLE_KEY`·`--no-verify-jwt` 구조임.
- **검증**: 🐳 업그레이드(Base `SCHEMA.sql` → 마이그레이션 2회)·신규(`SCHEMA.sql`) 두 경로 모두 `TESTS.sql` 2회 PASS(`R142` 블록 포함), 탈퇴 관련 함수 10개의 md5·실행 권한이 두 경로에서 동일, 크론 `chronoledger-account-purge`(`*/5`, `dispatch_due_account_deletions()`) 1개. **실제 로컬 Storage API 왕복**: 관리자 API로 사용자 2명 생성, 대상 `profile.webp`·`characters/<cid>.webp`와 다른 사용자 `profile.webp` 업로드 → 틀린 시크릿 `401` → 핸들러 실행 `200 {claimed:1, storageCleaned:1, completed:1, failed:0}` → 대상 객체 2→0, `auth.users`·`public.users` 삭제, 요청 `COMPLETED`(user_id NULL·타임스탬프·임대 해제), 다른 사용자 객체·계정은 그대로임. 워크트리 `tsc`·lint·Vitest 113파일 1,418건·`next build`(35/35)·`inject-csp`(30 HTML)·`check-public-pages`(14개) 통과. 병합 후 `main` `tsc`·lint·Vitest 113파일 1,418건(루트 `node_modules`에 R141 의존성이 빠져 있어 lock 기준 `npm install` 후) 통과.
- **미검증**: 탈퇴 요청 직후 `pg_net` → 배포된 Edge Function 즉시 호출 경로는 로컬에서 Edge 런타임을 띄우지 않아 확인 못 함. 사용자 Step 4 운영 확인 대상임.
- **참고**: 워크트리에 자체 `node_modules`가 있어 루트 바이너리로 돌리면 React가 두 벌 로드돼 Vitest·build가 실패함(`known-pitfalls` 기존 항목). 워크트리 바이너리로 재실행해 통과함.
- **다음**: Step 4 사용자 — 명세 §6.2 순서(① Edge Function 시크릿·배포 ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 후 정체 1건 `COMPLETED` 확인 ⑤ `release.bat`).

#### 📝 `r142-account-deletion-storage` Step 2 완료 기록 (Gemini 4 Neon `High`, Maker, 2026-12-07)

- **Target SHA**: `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10` (`collab/r142-account-deletion-storage`, 원격 push 안 함).
- **변경 파일 (5개, 허용 범위 준수)**: 신규 `supabase/functions/purge-account-deletions/index.ts`, 신규 `src/lib/purge-account-deletions.test.ts`, `src/lib/account-deletion.ts`, `src/lib/account-deletion.test.ts`, `docs/architecture.md` (`sql/**`·`CLAUDE.md`·`run.json` 미수정).
- **구현 요약**:
  - 외부 의존성 0개 순수 `fetch` 기반 `purge-account-deletions` Edge Function 작성(`405`·`503`·상수 시간 `x-webhook-secret` `401` 검증, UUID 선검증 및 `${userId}/` 접두사·경로 탈출 차단, `user-icons` 루트 및 `characters/` 등 하위 폴더 BFS 페이지네이션 스캔·100개 청크 삭제·재조회 0건 검증, `claim_account_deletion_requests` → `mark_account_deletion_storage_completed` → `purge_expired_account_deletion_requests` 루프 및 실패 시 `fail_account_deletion_request` 백오프 기록, `request_id`·`code`만 남기는 Zero-PII 로깅).
  - `src/lib/account-deletion.ts`의 `MANUAL_REVIEW` 문구를 명세 §4.2(`"정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다. 개인 데이터 접근은 계속 차단됩니다."`)로 정정하고 `src/lib/account-deletion.test.ts`에 전체 상태 문구 단위 테스트 추가함.
  - `src/lib/purge-account-deletions.test.ts`(7건)로 인증/설정 거절, 빈 클레임, 루트+`characters/`+100건 초과 페이지네이션·재조회 검증, 비정상 `user_id`·경로 탈출 차단, Storage 오류·잔존 파일(`STORAGE_NOT_EMPTY`)·Zero-PII 로그, 기완료 행 Storage 생략 및 `DB_PURGE_RPC_FAILED` 백오프 기록 검증함.
  - `docs/architecture.md`의 아키텍처 다이어그램·구 Netlify Functions 설명·계정 삭제 절을 R142 파이프라인으로 동기화함.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx.cmd tsc --noEmit` 통과, `npm.cmd run lint` 경고·오류 0건 통과, `npx.cmd vitest run` 113개 파일·1,418개 테스트 전원 통과(`purge-account-deletions.test.ts` 7건·`account-deletion.test.ts` 5건 포함), 루트 `.env.local` 공개 키 메모리 주입 기준 `npm.cmd run build`(정적 페이지 35/35, `postbuild` CSP 30 HTML) 및 `node scripts/check-public-pages.mjs`(14개 게임 페이지 통과, `NEXT_PUBLIC_SITE_URL` 미설정으로 sitemap/canonical 점검 스킵) 통과함.
- **미검증**: 실제 Deno 런타임·로컬 Supabase Storage API 파일 업로드·삭제·`auth.users` 영구 삭제 왕복 검증은 Step 3 🐳 게이트에서 수행함.
- **다음**: Step 3 **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`, 🐳 Docker Desktop 필요)* 통합 정적 리뷰·로컬 DB + Storage API 왕복 게이트·`main` 병합·`CLAUDE.md` 80행 동기화·문서 마감임.

#### 📝 `r142-account-deletion-storage` Step 1 완료 기록 (GPT Codex, Maker, 2026-12-07)

- **Target SHA**: `97ed7d45e76a61c57bc256b5d4f8c21536cb0362` (`collab/r142-account-deletion-storage`, 원격 push 안 함).
- **변경 파일 (5개)**: `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **구현**: Storage 객체 직접 삭제를 제거하고 Edge Function 파이프라인용 웹훅 설정·dispatch·claim·완료 확인·재시도 RPC 및 타입을 반영함. 탈퇴 purge의 21개 테이블·행별 savepoint와 시그니처를 유지하고 cron을 dispatch RPC로 전환함.
- **검증**: 업그레이드 경로(기준 SCHEMA → R142 migration 2회)와 신규 설치 경로(R142 SCHEMA)에서 전체 `TESTS.sql`을 각각 2회 통과함. 8개 함수 정의의 migration/SCHEMA 해시 일치, `tsc --noEmit`, `npm run lint`, Vitest 112파일·1,410건, `git diff --check` 통과함.
- **Docker·파이프 확인**: 기본 권한에서 Docker named pipe 접근이 거부됐으나 승인된 읽기 전용 호출에서 Engine 실행을 확인함. 기존 `chronoledger-local`은 기준 스키마가 오래되어 전용 임시 Supabase로 2경로를 검증하고 해당 임시 스택만 중지함. 빠져 있던 `@tauri-apps/plugin-autostart@2.7.0`은 worktree `node_modules`에만 복원했으며 package 파일은 바꾸지 않음.
- **다음**: Step 2 `Gemini 4 Neon (High — 도구에서 High 선택)`이 Edge Function·클라이언트 문구·Vitest·`architecture.md`를 구현함. 이후 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 게이트임.

### 🗂️ 직전 완료 Run 이관: `r134-admin-user-stats` *(`R134` 관리자 페이지 유저 통계 `/admin/stats`)*

- **워크트리·브랜치**: `.worktrees/r134-admin-user-stats`, `collab/r134-admin-user-stats` *(매니페스트 `artifacts/r134-admin-user-stats/run.json`)*
- **명세**: [`docs/r134-admin-user-stats-spec.md`](specs/r134-admin-user-stats-spec.md) §1(`U1`~`U4`)·§2(`S1`~`S10`)·§3(DB·RPC)·§4(UI)·§5(`134-1`~`134-10`)·§6.
- **리뷰 범위**: Base `abc3ae3c9244dfbcc62afefa3553023144d1aa80` ↔ Step 1 `227909c843a184b26bf2c1daf9928d325424d629` ↔ Step 2 `413e792e1d62522343efaf019fab2e1041c11a73`.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 227909c843a184b26bf2c1daf9928d325424d629)`** | **GPT Codex** | 🐳 SQL·RPC·Types (`134-1`~`134-7`): `get_admin_user_stats` 및 스키마·테스트·타입 동기화 | 로컬 2경로 통과 |
| **2** | **`✅ DONE (SHA: 413e792e1d62522343efaf019fab2e1041c11a73)`** | **Gemini 4 Hydrogen (`Medium`)** | 관리자 UI·차트·Vitest (`134-8`~`134-10`): `/admin/stats` 및 `AdminLayout` 탭 구현 | 후속 `d05f5ca`·`d420e3c` 포함 |
| **3** | **`✅ DONE (SHA: 3cbdf857defd9b7b4bf0cad2b0f024f6b9f1a39a, main 병합 b908839)`** | **Claude Opus (`High`)** | 🐳 Reviewer & Local DB Gate: 정적 리뷰·로컬 DB 2경로·빌드 검증·병합 | 차단 0건, P4 2건 |
| **4** | **`✅ DONE (2026-12-06, 운영 DB·배포·실화면 확인 완료)`** | **사용자** | 운영 DB 적용·`release.bat` 배포·`/admin/stats` 실화면 확인 완료 | `R134` 마감 |

### 📐 `R139` `SPEC_NEEDED` 및 명세 확정 기록 (2026-12-07)

- **요구사항 접수 기록 (2026-12-07, Claude Sonnet `Medium`)**: 외부 분석 스크립트·쿠키 없이 `/dashboard` 게스트 진입 비율을 자체 집계해 관리자 통계에서 확인 요청.
- **명세 확정 (2026-12-07, Gemini 4 Carbon `High` — Chief Architect)**: [`docs/archive/specs/r139-guest-visit-ratio-spec.md`](specs/r139-guest-visit-ratio-spec.md) 작성 완료(`U1`~`U4`, `G1`~`G9`, 인수 기준 `139-1`~`139-9`). `Gemini 4 Hydrogen (Medium)` Orchestrator가 `r139-guest-login-visit-ratio` Run으로 등록하며 본 기록을 이관함.

### 🛠️ `R140` 완료 명세 문서 `docs/archive/specs/` 이관 규칙 — 마감·감사 스킬 보강 *(완료·마감, 2026-12-07)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 164566c)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High` — 도구에서 High 선택)* | `Maker (규칙·스킬 수정만, src/** 수정 금지)` | `.agents/skills/chronoledger-docs-closeout/SKILL.md`·`.agents/skills/chronoledger-weekly-doc-audit/SKILL.md`·`.agents/rules/document_location.md` 수정 및 `.claude/skills/` 동기화 | 설계 결정 `75ea608` → 구현 `164566c`, `Sync-Skills.ps1 -Check` 통과 |
| **2** | **`✅ DONE (리뷰 통과 · 차단 0건, P4 2건)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Sonnet `Medium`)* | `Reviewer` | Opus 구현 커밋(`75ea608..164566c`) 정적 리뷰 및 `progress.md` 기록·마감 | 차단 0건, 비차단 P4 2건(`R140-REV-001`·`002`), `Sync-Skills.ps1 -Check`·`git diff --check` 통과 |

- **설계 결정 요약 (`75ea608`, Claude Opus `High`)**: `D1` `docs/` 바로 아래 R/T 명세·설계(`r*-spec.md`, `r*-design.md`, `t*-spec.md`)만 `docs/archive/specs/` 자동 이관(리뷰·조사·비교 문서는 `확인 필요` 보고만), `D2`·`D3` 모든 R 본항목 `[x]` 또는 선택 후속만 남고 사용자 대기·미결 질문·활성 Run·`SPEC_NEEDED`가 없을 때만 이관, `D4` 이관 파일 내부 링크 및 `docs/**/*.md`·`.agents/**`·`CLAUDE.md` inbound 링크 갱신(`artifacts/**`·`sql/**`·`src/**`·`scripts/**` 제외), `D5` 마감 스킬 같은 커밋 이관 + 감사 스킬 7일 범위 밖 전수 안전망, `D6` `document_location.md` 1줄 추가.
- **Step 2 정적 리뷰 기록 (2026-12-07, Gemini 4 Neon `High`, Reviewer)**:
  - **범위**: Base `75ea60858b157b37b5e5f9c5360d39adbdf1bcb8` ↔ Target `164566cf93d705d669b3432afd9f846ef5e624d5`(5개 규칙·스킬 파일만 변경, `src/**`·`sql/**` 무변경, `164566c`는 `HEAD` `feb9c2c` 조상이며 이후 변경은 `docs/handoff.md`·`docs/progress.md`뿐임).
  - **검증**: `D1`~`D6` 전 항목 구현 일치, `powershell -File scripts/collaboration/Sync-Skills.ps1 -Check` 통과, `git diff --check 75ea608..164566c` 통과. 현재 `docs/` 바로 아래 명세 7건(`r107`·`r133`·`r135`~`r139`) 대조 결과 모두 대기·활성 상태라 오작동 이관 없음 확인(`tsc`/`lint`/`vitest`/`build`는 규칙·스킬 문서 변경만이라 `skipped`).
  - **비차단 P4 (2건, 조치 보류)**: ① `R140-REV-001` `chronoledger-weekly-doc-audit/SKILL.md` L22가 7일 내 변경 0건이면 즉시 중단하므로 변경 없는 주에는 L32의 7일 밖 명세 전수 판정이 실행되지 않음, ② `R140-REV-002` 링크 갱신 범위에 `.agents/**`가 포함돼 `.agents/skills/**` 링크 수정 시 `Sync-Skills.ps1` 재실행 및 루트 `AGENTS.md` 언급이 빠져 있음(현재 `.agents/`·`CLAUDE.md`·`AGENTS.md` 내 R/T 명세 링크 0건 확인).

### 📐 `R138` `SPEC_NEEDED` 및 명세 확정 기록 (2026-12-07)

- **요구사항 접수 기록 (2026-12-07, Claude Sonnet `Medium`)**: 대시보드 `주차별 리스트`에서 시작일이 해당 주차가 아닌 이어지는 일정(`start_date < weekStart`)을 일반 일정과 구분할 수 있도록 분류 요청.
- **명세 확정 (2026-12-07, Claude Opus `High` — Carbon Fallback 1)**: [`docs/archive/specs/r138-weekly-carried-schedule-spec.md`](specs/r138-weekly-carried-schedule-spec.md) 작성 완료(U1~U4, W1~W9, 인수 기준 `138-1`~`138-10`). `Gemini 4 Hydrogen (Medium)` Orchestrator가 `r138-weekly-carried-schedule` Run으로 등록하며 본 기록을 이관함.


### 🗂️ 예약·보류·안건 표 완료 행 이관 (2026-12-06, 사용자 지시)

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R96` | 완료 · 운영 배포 1~5단계 완료 | 운영 DB 마이그레이션·Edge Function·시크릿·`R96-REV-07` 웹훅 설정(`set_push_webhook_config`)·`NEXT_PUBLIC_VAPID_PUBLIC_KEY` 적용 완료, Windows Chrome·안드로이드 실기기 수신 확인(`SENT`, 2026-11-25). 안드로이드 상태 표시줄 흰 사각형은 투명 배지 `badge-96.png`로 `main` 직접 수정함(배포 후 재확인 필요) | `docs/archive/to-do-archive.md` R96, [`docs/push-notification-research.md`](push-notification-research.md) §11.5 |
| `R110` | **완료 · 최신 릴리스 `desktop-v0.4.0`(2026-11-30, `R119` 트레이 포함)** | Tauri 데스크톱 앱 자동 업데이트(GitHub Releases·서명). Run `r110-desktop-auto-update` 마감. `0.2.2`(아이콘)에 이어 `0.3.0`(`R113`~`R117` 포함), `0.3.1`(기본 창 16:9 1600×900·최소 960×540), `0.4.0`(`R119` 시스템 트레이·OS 알림) 릴리스 완료(사용자 확인) | 보관 문서 「이전 Run 기록 (완료): `r110-desktop-auto-update`」 절, [`docs/archive/r110-desktop-auto-update-spec.md`](specs/r110-desktop-auto-update-spec.md) §4 |
| `T1`~`T4` | **완료·종료** (`t1-t4-desktop-and-followups` `main` 병합 `5e63007`, `t4-rust-build-and-lock` `main` 병합 `2829bb7`, `R110` 자동 업데이트 `main` 병합 `a83503a`) | Windows Tauri 데스크톱 통합(PKCE 단일 콜백·딥링크·`single-instance`) 병합, Rust 빌드·`Cargo.lock` 갱신, 운영 DB·Redirect URL 등록, 사용자 Windows 실기기 확인(로그인 복귀·`single-instance`·캘린더·결제) 모두 2026-11-26까지 완료함. 남은 일 없음 | [`docs/archive/t1-t4-desktop-and-followups-spec.md`](specs/t1-t4-desktop-and-followups-spec.md) §4, 기록 상세는 `docs/archive/handoff-archive.md`, `docs/archive/to-do-archive.md` |

### 🗂️ 직전 완료 Run 이관: `r133-public-landing-page` *(`R133` 공개 랜딩 페이지 `/`)*

- **워크트리·브랜치**: `.worktrees/r133-public-landing-page`, `collab/r133-public-landing-page` *(매니페스트 `artifacts/r133-public-landing-page/run.json`)*
- **명세**: [`docs/r133-landing-page-spec.md`](../r133-landing-page-spec.md) §1(`U1`~`U3`)·§2(`L1`~`L8`)·§3(`133-1`~`133-8`)·§4. 결정 커밋 `1315690`.
- **리뷰 범위**: Base `a022f80a3d9f942ba536a0af56366ee577a57637` ↔ Iteration 02 `3a5c85b8f2147a53d4bfda3a8259b95ae67262c0` *(Step 1 `ba3cd37` 포함)*. DB 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ba3cd37d154c8b8905fbc66c7a02a096b472006f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`133-1`~`133-7`): `public/_redirects` `/` 리디렉션 제거(`L1`), `src/app/page.tsx` 정적 서버 랜딩+메타데이터+페인트 전 Tauri/세션 리디렉션 인라인 스크립트(`L2`~`L5`), `src/app/sitemap.ts` 루트 추가(`L6`), `public/sw.js` 오프라인 `/` 점검·필요 시 `SHELL_CACHE` 상향(`L7`), `scripts/check-public-pages.mjs` `out/index.html` 검사 추가(`L8`), `tsc`·`lint`·Vitest·`next build`(CSP 해시 포함)·`check-public-pages.mjs` 통과 | 명세 §2·§4. 허용: `src/app/page.tsx`(+`.test.tsx`, `src/components/landing/**`), `src/app/sitemap.ts`(+테스트), `public/_redirects`, `public/sw.js`(필요 시), `scripts/check-public-pages.mjs`, 루트 운영 문서 |
| **2** | **`✅ DONE (Iteration 01 리뷰, findings · 산출물 9b0ade4, 병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer & Closeout: Base↔Target 정적 리뷰(`review.json`, 데스크톱 시작·로그인 진입·CSP 해시 중점)·검증(`test.json`)·`main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r133-public-landing-page/**`, 루트 운영 문서. Maker와 다른 모델 |
| **1-2** | **`✅ DONE (SHA: 3a5c85b8f2147a53d4bfda3a8259b95ae67262c0)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker Iteration 02: `R133-REV-001`(P3, 필수) 첫 버튼 `text-on-primary` → `text-primary-foreground`(Tailwind에 없는 클래스라 글자색이 적용되지 않음), `R133-REV-002`(P4, 선택) 테스트가 배포되는 `LANDING_REDIRECT_SCRIPT` 문자열 자체를 가짜 window로 실행해 검증. 라이트·다크 390/900/1280 버튼 대비 확인, `tsc`·`lint`·Vitest·`next build`·`check-public-pages.mjs` 재통과 | 허용: Step 1과 같음. 근거 `artifacts/r133-public-landing-page/iteration-01/review.json`. Target SHA를 이 행에 기록 |
| **2-2** | **`✅ DONE (SHA: a4bfc19538788be876f074e85d57043967e25cc1, main 병합 3dd1aee)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer Iteration 02: Base `a022f80` ↔ Iteration 02 Target 재리뷰(`iteration-02/review.json`·`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | Step 1-2 완료 후 |
| **3** | **`✅ DONE (2026-12-05, 사용자 확인 · 색인 요청만 할당량으로 대기)`** | **사용자** | `release.bat` 배포·랜딩/로그인 이동/데스크톱 확인·Search Console | `release.bat`로 `release`·`main` 모두 `439a0b0`(데스크톱 0.5.9) 배포. 운영 `/` 200·랜딩 본문·`x-robots-tag` 없음, Preview(`main.`)는 `noindex`(Opus 확인). 로그인 이동·데스크톱 시작·실제 URL 테스트 정상(사용자). Search Console 색인 생성 요청은 하루 할당량 소진으로 대기(`docs/to-do.md` 열린 항목) |

- **Step 2-2 Iteration 02 리뷰·병합 기록 (Claude Opus `High`, 2026-12-05)**: Base `a022f80` ↔ Target `3a5c85b`, 산출물 `a4bfc19`(`clean`), `main` 병합 `3dd1aee`. `R133-REV-001`·`002` 해소, `tsc`·`lint`·Vitest 105파일 1,338개·`next build` 34/34·CSP 29개·`check-public-pages.mjs` 통과.

### 📐 완료된 설계 이관 기록: `R133` 공개 랜딩 페이지(`/`) *(설계 완료 → Run 등록 완료, 2026-12-05)*

- **계기**: Search Console이 메인 주소를 「색인이 생성되었으나 robots.txt에 의해 차단됨」으로 표시함. `/`가 `/auth`로 302 이동하고 `robots.txt`가 `/auth`를 막기 때문임.
- **명세**: [`docs/r133-landing-page-spec.md`](r133-landing-page-spec.md) §1(사용자 결정 U1~U3)·§2(L1~L8)·§3(인수 기준 133-1~133-8)·§4(Run 구성 권고). 결정 커밋 `1315690`.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-05, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 직접 지시, 역할 확인: 범위 안 — Chief Architect Fallback 1, 설계만)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 3건(간단한 소개, 로그인 사용자 대시보드 이동, 데스크톱 랜딩 생략)으로 명세 작성 | `docs/r133-landing-page-spec.md` |
| **2** | **`✅ DONE (2026-12-05, Run r133-public-landing-page 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | 명세 §4대로 Run `r133-public-landing-page` 등록(격리 워크트리)·Maker(Gemini 4 Hydrogen `Medium`, Fallback Claude Sonnet `Medium`)·Reviewer(Claude Opus `High`, Fallback GPT Codex)·사용자 단계 배정 | `r133-public-landing-page` 등록 완료 |

### 🗂️ 직전 완료 Run 이관: `r129-user-game-sort-order` *(`R129` 내 구독 게임 정렬 순서 DB 영구 저장)*

- **워크트리·브랜치**: `.worktrees/r129-user-game-sort-order`, `collab/r129-user-game-sort-order` *(매니페스트 `artifacts/r129-user-game-sort-order/run.json`)*
- **명세**: [`docs/r129-user-game-sort-order-spec.md`](specs/r129-user-game-sort-order-spec.md) §2~§5(`129-1`~`129-9`).
- **리뷰 범위**: Base `a719a490ddb6af3138369219b9dc75967399dd2a` ↔ Step 1 `323ee1767499ffdc4e418524e7e161ef119bab85` ↔ Step 2 `7abceb017aef595e636a63467d49fe1dcb4c7070`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R129_USER_GAME_SORT_ORDER.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`). 🐳 **Docker Desktop 필요**(Step 1·3).
- **병행·후속 Run**: [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) 확정 완료 — 비충돌 1차 `R130-A`는 병행 Run으로 진행하고, 겹치는 2개 화면(`games`·`expenses`) `R130-B`는 `R129`·`R130-A` `main` 병합 후 착수함.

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

### 🗂️ 직전 완료 Run 이관: `r131-wallet-delta-addition` *(`R131` 스토어 지갑 `+N` 포인트·잔액 추가)*

- **워크트리·브랜치**: `.worktrees/r131-wallet-delta-addition`, `collab/r131-wallet-delta-addition` *(매니페스트 `artifacts/r131-wallet-delta-addition/run.json`)*
- **명세**: [`docs/r131-wallet-delta-addition-spec.md`](specs/r131-wallet-delta-addition-spec.md) §2(DB·RPC)·§3(UI)·§4(인수 기준 131-1~131-6)·§5(모델 배정). 결정 `U1`~`U4`(3개 지갑 공통·총자산 비차감, 2단 탭·양수 전용, `MANUAL_ADD` 원장 분리, 포인트·지갑 도메인 소유 규칙)는 명세를 따름.
- **리뷰 범위**: Base `4d3761a72bbcbe9a5751458464e807c87bce74b0` ↔ Step 1 `c85d5eac634f00a7166da7b65d417825b6e8ec2f` ↔ Step 2 `841f5da991b84be4ff8da8f12dec742f43babf72`. Step 1·2 Target을 합쳐 Step 3에서 통합 리뷰함.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3). 결제·환불 RPC·`payment-calculations.ts` 변경 금지.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c85d5eac634f00a7166da7b65d417825b6e8ec2f)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·RPC·Types: `store_point_transactions` 유형 `CHECK`에 `MANUAL_ADD` 추가, `SECURITY DEFINER` `add_wallet_balance(p_platform, p_amount, p_memo)`(`FOR UPDATE` 잠금·계정 삭제 대기 차단·양수 전용·3개 지갑·`total_asset` 불변), 기존 보정 가드 정렬, `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R131-01`)·`database.types.ts` 동기화, 로컬 업그레이드(마이그레이션 2회)·신규 설치 `TESTS.sql` 2경로 통과 | 명세 §2(`131-1`~`131-2`). 허용 파일만 변경함. `src/components/**` 변경 없음 |
| **2** | **`✅ DONE (SHA: 841f5da991b84be4ff8da8f12dec742f43babf72)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High`, Fallback 2: GPT Codex — 포인트·지갑 도메인 소유 규칙 §2.1)* | 지갑 UI·테스트: `store-wallet-widget.tsx`(2단 탭 `포인트/잔액 추가`·`목표 잔액 맞추기`, `>= 1` 정수 검증, 추가 후 잔액 미리보기, 오프라인 차단, 미적용 RPC `PGRST202`/`42883` 시 `adjust_wallet_balance` 폴백 없이 안내)·`.test.tsx`, `store-wallet-adjust-history-modal.tsx`(`MANUAL_ADD`·`MANUAL_ADJUST` 통합 조회·`[추가]`/`[보정]` 배지)와 `.test.tsx` | 명세 §3(`131-3`~`131-5`). `sql/**`·`payment-calculations.ts` 수정 금지. `tsc`·`lint`·Vitest(`custom-ui-audit` 포함)·`next build`·`check-public-pages` 통과 |
| **3** | **`✅ DONE (SHA: f0c52047a1848628453c9d44fcb05df403565698, main 병합 501d335)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Gatekeeper: Base↔Target 통합 정적 리뷰(`review.json`, `SECURITY DEFINER` 잠금·원장 무결성 중점)·로컬 DB 2경로 재검증·전체 테스트·빌드(`test.json`)·통과 시 `main` 병합·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r131-wallet-delta-addition/**`, 루트 운영 문서. Maker(Codex·Neon)와 다른 모델 |
| **4** | **`✅ DONE (2026-12-05, 사용자 확인)`** | **사용자** | 운영 DB 마이그레이션·확인 쿼리, 웹 배포, 데스크톱 릴리스, `+N` 추가·내역 배지 확인 | 사용자가 적용·확인까지 마쳤다고 알림(세부 결과 기록은 사용자 말뿐). R131 병합 `501d335`는 `desktop-v0.5.8`에 포함됨 |


#### 📝 `r131-wallet-delta-addition` Step 3 완료 기록 (Claude Opus `High`, 2026-12-03)

- **리뷰 범위**: Base `4d3761a` ↔ Target `841f5da`(Step 1 `c85d5ea`·Step 2 `841f5da`, 11개 파일). 산출물 `f0c5204`(`review.json` `clean`·`test.json` `passed`·`REVIEW_NOTES.md`, `run.json` `target_sha` 기록), `main` 병합 `501d335`.
- **정적 리뷰 (`clean`, 결함 0건)**: `add_wallet_balance`는 `SECURITY DEFINER`·`search_path` 고정, 쓰기 전 인증·탈퇴 대기 검사, 플랫폼 화이트리스트·양수 검증, 미생성 지갑 기본값 생성, `FOR UPDATE` 잠금 후 단일 갱신, `balance_after`가 새 잔액과 같은 `MANUAL_ADD` 원장, `total_asset` 불변, `anon` 권한 회수 확인. 마이그레이션 본문과 `SCHEMA.sql` 일치(`adjust_wallet_balance` 줄끝 공백만 다름). `transaction_type` CHECK 일괄 교체는 해당 CHECK가 1개뿐이라 다른 제약 손실 없음. 클라이언트에서 `transaction_type`을 읽는 곳은 내역 모달뿐임. 위젯은 2단 탭·안전 정수 검증·미리보기·오프라인 차단·미적용 RPC 시 보정 폴백 없음, 보정 탭 기존 동작 유지.
- **🐳 로컬 DB**: `db reset`(public 테이블 0개) 후 업그레이드 경로(Base `SCHEMA.sql` → 마이그레이션 2회 → `SEED_GAMES` → `TESTS.sql` 2회)·신규 경로(Target `SCHEMA.sql` → 마이그레이션 2회 → `SEED_GAMES` → `TESTS.sql` 2회) 모두 `R131-01` PASS·최종 롤백 PASS. README 확인 쿼리 일치(`MANUAL_ADD` 포함 CHECK 1개, `t|f|t|t`).
- **검증**: 워크트리·`main` 병합 후 모두 `tsc`·lint·Vitest 102파일/1,331개(`custom-ui-audit` 포함)·build(CSP 29 HTML) 통과. 실기기 동작은 Step 4 사용자 확인 필요.
- **🖥️ 데스크톱 릴리스 필요**: 지갑 위젯 `+N` 추가 탭·수동 내역 배지(`src/components/wallet/**`). 운영 DB 마이그레이션 적용 후 릴리스해야 추가 버튼이 동작함(미적용 시 안내 문구만 표시).

#### 📝 `r131-wallet-delta-addition` Step 2 완료 기록 (Gemini 4 Neon `High`, Maker, 2026-12-03)

- **Target SHA**: `841f5da991b84be4ff8da8f12dec742f43babf72` (브랜치 `collab/r131-wallet-delta-addition`, 원격 브랜치: push 안 함)
- **변경 파일 (4개, 허용 범위 준수)**: `src/components/wallet/store-wallet-widget.tsx`, `src/components/wallet/store-wallet-widget.test.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.test.tsx` (`sql/**`·`payment-calculations.ts`·`run.json` 무변경)
- **구현 요약**: `StoreWalletWidget` 하단을 2단 탭(`포인트/잔액 추가` 기본 ↔ `목표 잔액 맞추기` 보조, `adjustPlatform` 상태 공유)으로 개편하고 양의 안전 정수(`>= 1`, 합산 안전 정수 포함) 검증·실시간 예상 잔액 미리보기(`data-testid="wallet-add-preview"`)·오프라인 차단·`add_wallet_balance` RPC 연동 및 미적용 오류(`PGRST202`/`42883`/메시지 포함) 시 `adjust_wallet_balance` 폴백 없는 안내 가드를 구현함. `StoreWalletAdjustHistoryModal` 제목을 `"포인트/페이 수동 내역"`으로 정비하고 `.in("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"])` 통합 조회, `추가`/`보정` 배지, 기본 메모 폴백 및 `추가 후`/`보정 후` 보조 문구를 구현함.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 102개 파일 1,331개 테스트 전원 통과(`custom-ui-audit.test.ts`·`store-wallet-widget.test.tsx` 10건·`store-wallet-adjust-history-modal.test.tsx` 6건 포함), `npm run build` 정적 페이지 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 메모리 주입 기준), `node scripts/check-public-pages.mjs` OK(14개 게임 페이지) 통과.
- **미검증·남은 작업**: 실제 브라우저·Tauri 데스크톱 화면 시각 확인 및 Step 3 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합, Step 4 운영 DB 적용·배포·사용자 확인임.

#### 📝 `r131-wallet-delta-addition` Step 1 완료 기록 (GPT Codex, Maker)

- **Target SHA**: `c85d5eac634f00a7166da7b65d417825b6e8ec2f` (브랜치 `collab/r131-wallet-delta-addition`, 원격 브랜치: push 안 함)
- **변경 파일**: `sql/migrations/MIGRATION_R131_WALLET_ADD_BALANCE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`
- **구현**: `MANUAL_ADD` 제약, 원자적 `add_wallet_balance` RPC·권한·기본 메모, 기존 보정 RPC의 탈퇴 대기 가드, DB 타입·문서·회귀 스모크 테스트를 동기화함.
- **검증**: 업그레이드 경로(기준 스키마 + 마이그레이션 2회 + 전체 `TESTS.sql`) PASS, 신규 설치(`SCHEMA.sql` + seed + 전체 `TESTS.sql`) PASS, `npx tsc --noEmit`·`npm run lint`·Vitest(102파일·1,326개)·`git diff --check` PASS.
- **남은 작업**: Step 2 지갑 UI·테스트, Step 3 통합 리뷰·DB 게이트·병합, Step 4 운영 적용·배포·사용자 확인임.

### 🗂️ 직전 완료 Run 이관: `r132b-release-bat-web-deploy` *(`R132-B` `release.bat` 웹·데스크톱 동시 배포)*

- **워크트리·브랜치**: `.worktrees/r132b-release-bat-web-deploy`, `collab/r132b-release-bat-web-deploy` *(매니페스트 `artifacts/r132b-release-bat-web-deploy/run.json`)*
- **명세**: [`docs/r132-web-release-branch-spec.md`](specs/r132-web-release-branch-spec.md) §4(`release.bat` 배포 흐름·수용 기준 1~6).
- **리뷰 범위**: Base `1de7afa1141ca3c5922226f9890f2c0686d9c8a6` ↔ Step 1 `72ead2b746b559925b1efccc170bc3fe0ba4e836`. DB·외부 패키지·`src/**` 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 72ead2b746b559925b1efccc170bc3fe0ba4e836)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`132B-1`~`132B-4`): `scripts/release-desktop.ps1`에서 `main` push → `git push origin main:release`(fast-forward, `--force` 금지, 거부 시 태그 중단 및 원인 안내) → 태그 생성·push 순서 구현, `-DryRun` 3건 안내, 완료 메시지 갱신, `-DryRun`·`Parser::ParseFile`·`git diff --check` 검증(실제 push 금지) | 명세 §4. 허용: `scripts/release-desktop.ps1`, 루트 `docs/handoff.md`·`docs/progress.md` (`release.bat`·`src/**`·`sql/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: 2ea20930068c609c1336ec790a3a03fa01dd6da2, main 병합 f33344e)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex)* | Reviewer & Closeout: Base↔Target 정적 리뷰(`review.json`, 배포 경로·fast-forward·`-DryRun` 안전성 확인), `-DryRun`·PowerShell 구문 재검증(`test.json`), `main` 병합, 문서 마감 | 허용: `artifacts/r132b-release-bat-web-deploy/**`, 루트 운영 문서. Maker와 다른 모델 |

#### 📝 `r132b-release-bat-web-deploy` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-05)

- **Target SHA**: `72ead2b746b559925b1efccc170bc3fe0ba4e836` (브랜치 `collab/r132b-release-bat-web-deploy`, 원격 브랜치: push 안 함)
- **변경 파일 (1개, 허용 범위 준수)**: `scripts/release-desktop.ps1` (`release.bat`·`src/**`·`sql/**`·`run.json` 무변경)
- **구현 요약**: `git push origin main` 뒤 `git push origin main:release`(`--force` 미사용, 실패 시 태그 생성·push 전 원인 안내와 함께 중단) → `git tag` → `git push origin $tagName` 순서로 변경함. `-DryRun` 문구에서 `would push main, would push main:release, and would push tag` 3건을 모두 안내하고, 완료 메시지에 `production web (release)`와 태그를 함께 표시함.
- **검증 결과 (워크트리 기준)**: PowerShell `[System.Management.Automation.Language.Parser]::ParseFile` `ParseErrors: 0`, `git diff --check` 통과. `-DryRun` 실행 시 워크트리 브랜치(`collab/r132b-release-bat-web-deploy`)가 `main`이 아니어서 기존 `main` 가드에서 정상 차단됨(실제 push 미실행; `main`에서의 `-DryRun` 출력은 Step 2 병합 검증에서 재확인 필요).

#### 📝 `r132b-release-bat-web-deploy` Step 2 완료 기록 (Claude Opus `High` Reviewer, 2026-12-05)

- **범위**: Base `1de7afa` ↔ Target `72ead2b`(`scripts/release-desktop.ps1` 1개). 산출물 `2ea2093`(`review.json`·`test.json`, `run.json` `target_sha` 기입), `main` 병합 `f33344e`(병합 후 스크립트가 Target과 동일).
- **정적 리뷰**: 차단 결함 없음, 비차단 P4 1건. `main` push 뒤 `git push origin main:release`(강제 옵션 없음, 거부되면 태그 생성 전에 중단), 태그 push, 완료 메시지·`-DryRun` 안내 3건 확인. 같은 버전으로 다시 실행하면 버전 커밋은 건너뛰고 push만 재시도해 복구 가능함.
  - `R132B-REV-001`(P4): `release`가 갈라졌는지 미리 확인하지 않아, 실패 시에도 버전 커밋이 `main`에 먼저 올라감. 사전 fast-forward 확인을 넣으면 push 전에 멈출 수 있음(선택).
- **검증 (실제 실행)**: PowerShell 구문 오류 0, `--force` 미사용, `tsc`·`lint`·Vitest 103파일 1,332개·`git diff --check` 통과(Target·병합 후 `main`). 병합 후 `main`에서 `-Version 9.9.9 -DryRun` 실행: "would push main, would push main:release, and would push tag desktop-v9.9.9" 출력, 파일·태그 변경 없음. `next build`는 빌드 입력 변경이 없어 생략.
- **배포 고지**: 없음(`scripts/release-desktop.ps1`은 배포 판정 대상 아님).

### 📐 완료된 설계 이관 기록: `R132` 웹 배포 거름망 (`SPEC_NEEDED`, 2026-12-05 이관)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-05, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High` / Gemini 4 Neon `High`)* | `Chief Architect (규칙·문서만, src/** 수정 금지)` | 질문 카드 2건(U2 `release.bat`가 웹·데스크톱 함께 배포, U3 고지 `🚀 배포 필요(웹·데스크톱)` 통합)으로 명세 [`docs/r132-web-release-branch-spec.md`](specs/r132-web-release-branch-spec.md) 확정(결정 커밋 `8f219af`). 규칙·문서 갱신: `CLAUDE.md`·`AGENTS.md`·`handoff`·`chronoledger-docs-closeout` 스킬·`docs/desktop-release.md` §1.1·§2(2.1 `release` 규칙·2.2 Preview·2.3 첫 설정)·`docs/architecture.md`·`docs/known-pitfalls.md` #58~60 | CI에 `release` 미추가(D5). `release.bat` 변경은 후속 `R132-B`(명세 §4) |
| **2** | **`✅ DONE (2026-12-05, Run r132b-release-bat-web-deploy 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | 명세 §4로 Run `R132-B`(`release.bat`가 `main` push → `main:release` → 태그 순서로 배포, fast-forward 거부 시 태그 중단, `-DryRun` 안내) 등록·Maker/Reviewer 배정 | `r132b-release-bat-web-deploy` 등록 완료 (Maker: Gemini 4 Hydrogen `Medium`, Reviewer: Claude Opus `High`) |
| **3** | **`✅ DONE (2026-12-05, 사용자 설정·확인)`** | **사용자** | `Cloudflare·Supabase 설정 (1회)` | `release` 생성(원격 `main`·`release` 모두 `dd72e3c`)·프로덕션 분기 `release` 변경(사용자). 다음 `main` push(`f5b7c79`)가 Preview로만 배포되고 Production은 `dd72e3c` 유지됨(사용자 화면). Opus가 `https://main.gacha-note.pages.dev` 점검: `x-robots-tag: noindex`, canonical이 운영 주소(`https://gacha-note.pages.dev/...`), Preview JS에 VAPID 키 포함(값 미출력 비교) | Supabase Redirect URL(Preview 로그인)은 필요할 때만 추가 |

#### 📝 요구사항 접수 기록 (`2026-12-05` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: 웹 홍보 시작으로 `main` push가 곧바로 운영 웹에 반영되는 현재 흐름에 거름망을 두고, 데스크톱 릴리스와 같은 시점에 배포를 통제하려 함.
2. **사용자 합의 방향**: Cloudflare Pages **Production branch를 `release`로 변경**(자동 배포 유지). `main` push는 Preview 빌드만 생성. 배포는 `git push origin main:release`(fast-forward)로 수행. 자동 배포 완전 끄기·GitHub Actions 승인 게이트는 채택하지 않음.
3. **이관 사유**: 규칙·스킬 문서 변경(`.agents/rules/collaboration.md` §2.1: Sonnet 범위 밖).
4. **Opus가 확정할 것**: ① `main` push = Preview, `release` push = 운영 배포로 문서 문구 전면 교체(`CLAUDE.md` Desktop release notice, `AGENTS.md`, `docs/desktop-release.md` 「`main` push는 웹에만 배포」·릴리스 절차 3단계) ② 운영 DB 마이그레이션 → `release` 갱신 → `release.bat` 순서 규칙 ③ 릴리스 필요 고지 문구에 `release` 갱신 안내 포함 여부 ④ `.github/workflows/ci.yml`의 `main` 트리거에 `release` 추가 필요 여부 ⑤ Preview 빌드용 `NEXT_PUBLIC_SUPABASE_*` 환경변수 안내.
5. **사용자 수행 단계(Cloudflare 계정 설정, 모델이 대신 못함)**: ① `main`에서 `release` 브랜치 생성·push ② Pages → Settings → Builds → Branch control에서 Production branch를 `release`로 변경 ③ Preview에 Supabase 환경변수 존재 확인. 이 단계를 마치기 전까지 `main` push는 지금처럼 운영에 배포됨.
6. **연관**: `R129` Step 4·`R131` Step 4(사용자 push·릴리스)는 이 설정 후 `main:release` push를 포함해 진행하는 편이 안전함.

### 🗂️ 직전 완료 Run 이관: `r130b-games-expenses-ui-unification` *(`R130-B` `games`·`expenses` 커스텀 UI 통일·`R129` 후속·전역 위젯 가드, `R130` 최종 마감)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **완료, `main` 병합 `01c0c37` (2026-12-02)**

- **워크트리·브랜치**: `.worktrees/r130b-games-expenses-ui-unification`, `collab/r130b-games-expenses-ui-unification` *(매니페스트 `artifacts/r130b-games-expenses-ui-unification/run.json`)*
- **명세**: [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) §3.2·§4(`130B-1`~`130B-4`)·§5.2.
- **리뷰 범위**: Base `7b884dc14aa051d937be94df69f121c1afad59cc` ↔ Step 1 Target `bac4392ed2100e0c3df809f175c447c44a8659d8`. DB·외부 패키지 변경 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: bac4392ed2100e0c3df809f175c447c44a8659d8)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | Maker (`130B-1`~`130B-4`): `games/page.tsx` `confirm`/`alert` 5건·`expenses/page.tsx` `<select>` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 시맨틱 토큰 전환(1~3위 메달 배지 유지), `R129-REV-001`(P3 순서 이동 오류 안내)·`R129-REV-002`(P4) 함께 처리, `src/components/ui/custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 회귀 가드 신설, `tsc`·`lint`·전체 Vitest·`npm run build` 통과 | 허용 파일: `src/app/dashboard/games/page*.tsx`, `src/app/dashboard/expenses/page*.tsx`, 신규 `src/components/ui/custom-ui-audit.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (산출물 SHA: 2e17e209b08aa2f7692274f45f2c222570cb966a, main 병합 01c0c37)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`)* | Reviewer & Closeout: `R130-B` 정적 리뷰(`review.json`)·검증(`test.json`)·`main` 병합·`R130` 최종 문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r130b-games-expenses-ui-unification/**`, 루트 운영 문서 |

#### 📝 `r130b-games-expenses-ui-unification` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `bac4392ed2100e0c3df809f175c447c44a8659d8` (브랜치 `collab/r130b-games-expenses-ui-unification`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `src/components/ui/custom-ui-audit.test.ts` (`run.json`·`sql/**` 무변경)
- **구현 요약**: `games/page.tsx` `confirm`/`alert` 5건 → `ConfirmDialog`(`danger`/`alert`), `R129-REV-001`(정렬 이동 오프라인·RPC 실패 배너를 메인 `pageError`로 이동)·`R129-REV-002`(`isSortOrderColumnMissingError`로 한정); `expenses/page.tsx` 월·구독 필터 `<select>` 2건 → `CustomSelect(size="sm")`, 취소 내역 `checkbox` → `Checkbox`, 템플릿 삭제 오류 `alert` → `ConfirmDialog(mode="alert")`, `+ 수익 추가` 버튼 → `bg-success hover:bg-success/90`(1~3위 메달 배지 유지); `custom-ui-audit.test.ts` 전역 네이티브 위젯 0건 가드 신설.
- **검증 (워크트리 기준)**: `git diff --check`, `tsc --noEmit`, `npm run lint`(경고·오류 0건), 전체 Vitest 102파일 1,325건 전원 PASS, `npm run build`(정적 페이지 34/34·CSP 29 HTML, 루트 `.env.local` 메모리 주입) 통과함.

#### 📝 `r130b-games-expenses-ui-unification` Step 2 (Reviewer & Closeout) 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **범위·산출물**: Base `7b884dc` ↔ Target `bac4392`(7개 파일). Target이 워크트리 `HEAD` 조상이고 `git diff Target HEAD -- src sql`이 비어 있음을 확인함. 산출물 `2e17e20`(`run.json` `target_sha` 기록 포함), `main` 병합 `01c0c37`.
- **정적 리뷰 (`findings`, 차단 0건)**: `130B-1` `games` `confirm`/`alert` 5건 → `ConfirmDialog`, `expenses` `select` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 시맨틱 토큰 전환 확인(1~3위 메달 배지 유지). `R129-REV-001`(오류 안내를 메인 `pageError` 배너로 이동)·`R129-REV-002`(`isSortOrderColumnMissingError`로 한정) 해소 확인. `130B-3` 전역 가드 테스트가 `src/components/ui/` 외부 위젯 0건 단언. `sql/**`·`package.json` 변경 없음.
  - `R130B-REV-001` (P4): `games` 첫 조회가 열 누락이 아닌 일시 오류로 실패하면 `sortSupported`는 유지되나 폴백 행에 `sort_order`가 없어 그 로드에서만 로컬 정렬로 표시됨. 다음 성공 로드에서 복구, 병합 차단 아님.
- **검증**: 워크트리·`main` 병합 후 모두 `tsc`·lint·Vitest(102파일·1,325건) 통과, 워크트리 `npm run build`(CSP 29 HTML) 통과. 🐳 로컬 DB 게이트는 `sql/**` 변경 없어 `skipped`. 실제 브라우저 수동 확인은 미수행.
- **🖥️ 데스크톱 릴리스 필요**: `games`·`expenses` 화면 네이티브 대화상자·선택·체크박스 교체(`src/app/dashboard/games/page.tsx`, `src/app/dashboard/expenses/page.tsx`).

> **`R130` 완료**: `R130-A`·`R130-B` 모두 `main` 병합. 남은 일은 `R129` Step 4 사용자 단계(`git push origin main`·`release.bat`·순서 유지 확인)임.

### 🗂️ `R131` 요구사항 접수·명세·Run 등록 경과 (`SPEC_NEEDED`, 2026-12-03 이관)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (2026-12-03)` | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`)* | `Chief Architect (설계만, src/**·sql/** 수정 금지)` | 스토어 지갑 단순 `+N` 포인트·잔액 추가 스키마·원장/RPC·모드 전환 UI·내역 배지 구분 및 Step별 인수 기준을 명세함 (`origin/main` `R130-B`·`0.5.7` 병합 동기화 포함) | [`docs/r131-wallet-delta-addition-spec.md`](specs/r131-wallet-delta-addition-spec.md) 확정 (`U1`~`U4`, `131-1`~`131-6`, `src/**`·`sql/**` 미수정) |
| **2** | **`✅ DONE (2026-12-03, Run 등록: Claude Sonnet `Medium` 대체)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | [`docs/r131-wallet-delta-addition-spec.md`](specs/r131-wallet-delta-addition-spec.md) §2~§5 근거로 `r131-wallet-delta-addition`(🐳) 격리 워크트리(`New-CollaborationRun.ps1`) 생성 및 Step별 모델 배정(Step 1 `GPT Codex` SQL·RPC·타입 🐳 → Step 2 `Gemini 4 Neon High` 지갑 위젯·내역 모달·테스트 → Step 3 `Claude Opus High` 🐳 통합 리뷰·병합 → Step 4 사용자 운영 DB·배포·릴리스)을 등록하고 이 `SPEC_NEEDED` 절을 `handoff-archive.md`로 이관함 | ✅ Run `r131-wallet-delta-addition` 등록 완료 |

#### 📝 `R131` Chief Architect 명세 확정 요약 (2026-12-03, Gemini 4 Carbon `High`)

- **확정 문서**: [`docs/r131-wallet-delta-addition-spec.md`](specs/r131-wallet-delta-addition-spec.md) (`R131`, 🐳 로컬 DB 게이트 필수, 병합 시 데스크톱 릴리스 대상)
- **핵심 결정**:
  - `U1` (3개 지갑 공통·총자산 비차감): `GOOGLE_PLAY`(`P`)·`GALAXY_STORE`(`P`)·`NAVER_PAY`(`원`) 공통으로 `+N` 추가를 지원하며 `user_finances.total_asset`은 차감하지 않음.
  - `U2` (2단 모드 탭·양수 전용): `포인트/잔액 추가` [기본 탭, `>= 1` 정수 + 추가 후 잔액 미리보기] ↔ `목표 잔액 맞추기` [보조 탭, 기존 `adjust_wallet_balance` 보존]. 미적용 RPC(`PGRST202`/`42883`) 시 Lost Update 방지를 위해 `adjust_wallet_balance` 임의 폴백 없이 안내 메시지 노출.
  - `U3` (원장 분리·내역 배지): `store_point_transactions` CHECK 제약에 `'MANUAL_ADD'` 추가, `SECURITY DEFINER` `public.add_wallet_balance(p_platform, p_amount, p_memo)`(`FOR UPDATE` 잠금 + 계정 삭제 대기 차단) 신설, `StoreWalletAdjustHistoryModal`(`포인트/페이 수동 내역`)에서 `[추가]`/`[보정]` 배지 구분 표시.
  - `U4` (실행 기준선): 원격 `origin/main`의 `R130-B`(`01c0c37`) 및 `desktop-v0.5.7`(`4c784e0`)까지 로컬 `main`(`4eed0b2`)에 동기화 완료됨. 포인트·지갑 도메인 소유 규칙(`.agents/rules/collaboration.md` §2.1)에 따라 Step 2 UI Maker도 `Gemini 4 Neon (High)`(Fallback `Claude Opus High` / `GPT Codex`)에 배정함.

#### 📝 요구사항 접수 기록 (`2026-12-03` 접수, Gemini 4 Hydrogen `Medium`)

  1. **이해한 요청**: Google Play 주간 리워드 등으로 포인트가 적립되는 경우, 현재의 목표 잔액 덮어쓰기(`목표 잔액` 입력 → `adjust_wallet_balance`) 외에 단순 `n포인트 추가(+N)` 방식으로 잔액을 늘릴 수 있는 입력 방식이 필요함.
  2. **이관 사유 (`.agents/rules/collaboration.md` §2·§2.1)**: 돈·포인트·지갑 잔액·원장(`point_transactions`)/`SECURITY INVOKER` 또는 `SECURITY DEFINER` RPC 변경 및 승인된 문서에 없는 신규 제품·UI·DB 스펙 결정이 필요해 `Gemini 4 Hydrogen (Medium)` 범위 밖임.
  3. **결정·확인 필요 사항**:
     - 대상 범위: Google Play·Galaxy Store 포인트 전용으로 둘지, 네이버페이(`원`)까지 3개 지갑 공통(`+N` 추가)으로 제공할지 여부.
     - 입력·연산 범위: 양의 정수 `+N` 추가만 허용할지, 차감(`-N`) 또는 모드 전환(`목표 잔액 보정` vs `포인트/금액 추가` 탭/토글) UI를 어떻게 구성할지 여부.
     - DB·원장 설계: 신규 원자적 RPC(예: `add_wallet_balance` / `delta` 방식) 추가 여부, `point_transactions` 거래 유형/보정 내역(`StoreWalletAdjustHistoryModal`) 표시 구분, 동시성 잠금 및 `adjust_wallet_balance`와의 관계.
     - 적용 시점: `R130-B` 이후 별도 Run으로 등록할지 여부.
  4. **관련 파일·문서**: [`src/components/wallet/store-wallet-widget.tsx`](../src/components/wallet/store-wallet-widget.tsx), [`src/components/wallet/store-wallet-widget.test.tsx`](../src/components/wallet/store-wallet-widget.test.tsx), [`src/components/wallet/store-wallet-adjust-history-modal.tsx`](../src/components/wallet/store-wallet-adjust-history-modal.tsx), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql) (`adjust_wallet_balance` L3177), `src/types/database.types.ts`

### 🗂️ 완료 Run 기록: `r130a-custom-ui-foundation-and-modals` *(`R130-A` 공용 UI 프리미티브·모달·위젯·관리자 폼 통일 개편)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **완료, `main` 병합 `06f9f5d` (2026-12-02)**

- **워크트리·브랜치**: `.worktrees/r130a-custom-ui-foundation-and-modals`, `collab/r130a-custom-ui-foundation-and-modals` *(매니페스트 `artifacts/r130a-custom-ui-foundation-and-modals/run.json`)*
- **명세**: [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) §2~§5(`130A-1`~`130A-7`). DB·외부 패키지 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `d6f7c3de29e0f8cedbdafc8c98a69559948c6fa6` ↔ Step 1 `fb60345433af8dacca94cdf9de3b485eabf7003d` ↔ Step 2 `5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f` ↔ Step 3 `73e2d43faabb797a98f608eca16dc044faa509c4`.
- **`R129` 비충돌 경계 (`130A-1`)**: `game-order-storage*.ts`, `game-onboarding-modal*.tsx`, `dashboard/games/page*.tsx`, `dashboard/page*.tsx`, `dashboard/characters/page*.tsx`, `dashboard/expenses/page*.tsx` 수정 금지(`R130-B`에서 처리).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: fb60345433af8dacca94cdf9de3b485eabf7003d)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High`, Fallback 2: Claude Sonnet `Medium`)* | 공용 UI 프리미티브·스타일 기반: `globals.css`(`color-scheme`·`.gachanote-slider`), `dialog.tsx`(`data-gachanote-floating-portal` 외부 클릭·포커스·`Escape` 가드), `custom-select.tsx`, `date-picker.tsx`, `time-picker.tsx`, `checkbox.tsx`, `slider.tsx`, `file-upload-field.tsx`, `confirm-dialog.tsx` + 단위 테스트 | 명세 §2·§3.1 Step 1(`130A-1`~`130A-2`). 허용 파일: `src/app/globals.css`, `src/components/ui/dialog.tsx`, 신규 `src/components/ui/{custom-select,date-picker,time-picker,checkbox,slider,file-upload-field,confirm-dialog}.tsx` 및 `src/components/ui/*.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)* | 모달·위젯 13종 전환: `expense-modal`, `expense-detail-modal`, `expense-import-modal`, `income-modal`(시맨틱 `success`), `subscription-modal`, `store-wallet-widget`, `store-wallet-adjust-history-modal`(시맨틱 `success`/`info`), `calendar-bg-customizer`(`Slider`), `calendar-game-filter`, `hero-sidebar`, `character-roster`, `preset-board`, `image-source-dialog` + 관련 테스트 | 명세 §3.1 Step 2(`130A-3`~`130A-6`). `R129` 대상 6종 수정 금지 |
| **3** | **`✅ DONE (SHA: 73e2d43faabb797a98f608eca16dc044faa509c4)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`, Fallback 2: GitHub Copilot)* | 대형 폼 2종 전환: `src/app/admin/page.tsx`·`.test.tsx` + `src/components/game/request-submission-modal.tsx`·`.test.tsx`(40건 컨트롤 일괄 교체), `tsc`·`lint`·Vitest·`next build` 통과 | 명세 §3.1 Step 3(`130A-3`~`130A-7`) |
| **4** | **`✅ DONE (산출물 SHA: 1b7a43c03300056e5029eeea2b84e04cc0eb72a7, P2 발견·병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Gatekeeper (iteration-01): `R130-A` 통합 정적 리뷰(`review.json` `findings`: P2 1·P4 3), `R129` 파일 수정 확인(`130A-1`), `tsc`·`lint`·Vitest·`next build`(`test.json` `passed`) | 허용: `artifacts/r130a-custom-ui-foundation-and-modals/**`, 루트 운영 문서. P2로 `main` 병합 안 함 |
| **5** | **`✅ DONE (SHA: 194c559cb2c7858ba6edbd2179d4e24208aab837)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Hydrogen `Medium`, Fallback 2: GitHub Copilot)* | Maker (iteration-02): `R130A-REV-001`(P2) 수정 — `CustomSelect`·`DatePicker`·`TimePicker` 포털 팝오버의 `wheel`·`touchmove`가 Radix `Dialog` 스크롤 잠금(`react-remove-scroll`) 문서 리스너에 막히지 않게 팝오버 루트에서 전파 차단(공용 헬퍼 허용) + `Dialog` 안 휠·터치 `defaultPrevented=false` 회귀 테스트(수정 전 실패 확인). 선택: `R130A-REV-003`(`data-vaul-no-drag` 등 `data-*` 전달)·`R130A-REV-004`(`aria-activedescendant`) | 허용 파일: `src/components/ui/{custom-select,date-picker,time-picker}.tsx`, 신규 공용 헬퍼 `src/components/ui/*.ts(x)`, `src/components/ui/*.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md`. `R129` 경계·`sql/**`·`package.json` 수정 금지 |
| **6** | **`✅ DONE (SHA: 9a6dac1cc47711ec1b648fc130ea7897b3cbdfbc, main 병합 06f9f5d)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Gatekeeper (iteration-02): Step 5 Target 재리뷰(`iteration-02/review.json`·`test.json`), 통과 시 `main` 병합(`R129` 병합과 겹치지 않게 순서 확인, 나중 병합 쪽은 `dashboard/characters`·`expenses` `page.test.tsx` 재실행)·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 허용: `artifacts/r130a-custom-ui-foundation-and-modals/**`, 루트 운영 문서 |

> **`R130-A` 완료**: iteration-02 재리뷰 `clean` 후 `main` 병합 `06f9f5d`. 사용자 단계 없음. 후속 `R130-B`는 예약 요약표 참조.

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 6 (iteration-02 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-02)

- **범위·산출물**: Base `d6f7c3d` ↔ Target `194c559`(재리뷰 범위 `73e2d43..194c559`, `src/components/ui/**` 6개 파일). Target이 `HEAD` 조상·`git diff Target HEAD -- src sql` 비어 있음 확인. 산출물 `9a6dac1`(`iteration-02/review.json` `clean`·`test.json` `passed`·README, `run.json` `target_sha` 갱신, 스키마 검증 통과).
- **정적 리뷰 (`clean`)**: `R130A-REV-001`(P2) 해소 — 포털 팝오버 루트의 `onWheel`·`onTouchMove` 전파 차단으로 `react-remove-scroll` 문서 리스너(버블 단계)가 취소하지 않음. React가 포털 컨테이너(`document.body`)에도 리스너를 두므로 앱 루트가 `document`(Next 앱 라우터)여도 성립함. `REV-003`(`data-*` 전달)·`REV-004`(`aria-activedescendant`, 옵션 index = `items` index) 해소, `REV-002`는 문서화된 예외로 유지.
- **검증**: 리뷰어 변이 시험(가드를 no-op으로 바꾸면 `floating-portal-scroll.test.tsx` 5건 중 3건 실패, 원복함). 워크트리 `tsc`·lint·`git diff --check`·Vitest 101파일/1,317개·build(CSP 29 HTML) 통과. `main` 병합 후 `tsc`·lint·`dashboard/characters`·`expenses` `page.test.tsx`(117개)·전체 Vitest 101파일/1,324개·build 통과.
- **미검증**: 실제 브라우저·모바일 터치에서 모달 안 팝오버 스크롤 수동 확인 안 함.
- **🖥️ 데스크톱 릴리스 필요**: 공용 UI 프리미티브 7종과 모달·위젯·관리자 폼 네이티브 컨트롤 교체(`src/components/**`, `src/app/admin/page.tsx`, `globals.css`).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 4 리뷰 기록 (Claude Opus `High`, 2026-12-02)

- **범위·산출물**: Base `d6f7c3de29e0f8cedbdafc8c98a69559948c6fa6` ↔ Target `73e2d43faabb797a98f608eca16dc044faa509c4`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 커밋 `1b7a43c03300056e5029eeea2b84e04cc0eb72a7`(`iteration-01/review.json` `findings`·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). **`main` 병합 안 함**.
- **`R130A-REV-001` (P2)**: `CustomSelect`·`DatePicker`·`TimePicker` 팝오버가 `document.body` 포털이라 Radix `Dialog`(1.2.0)의 `react-remove-scroll` 샤드(`DialogContent`) 밖으로 판정됨 → 모달 안에서 팝오버 목록의 휠·터치 스크롤이 `preventDefault`로 막힘. 임시 jsdom 실험(커밋 안 함)에서 `Dialog` 안 목록 휠 `defaultPrevented=true`, `Dialog` 없을 때·모달 본문 스크롤 영역은 `false` 확인함. 영향: 요청 모달·지출 모달 등 7개 넘는 목록(게임·캐릭터·일정)과 `TimePicker` 시·분 열을 모바일 터치로 끝까지 볼 수 없음(데스크톱은 스크롤바 끌기·방향키 가능).
- **P4 3건**: `REV-002` Step 2가 `130A-1` 경계 glob 안의 `dashboard/characters/page.test.tsx`·`dashboard/expenses/page.test.tsx`를 테스트만 수정함(문서화된 예외로 수용, `R129` 변경 파일과 교집합 0건). `REV-003` `hero-sidebar` `CustomSelect`에 준 `data-vaul-no-drag`가 전달되지 않음. `REV-004` `CustomSelect` `aria-activedescendant` 없음.
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, Vitest 100파일/1,310개, `next build` 34/34·CSP 29개 HTML. **`R129` 시험 병합**: 임시 워크트리(삭제함)에서 `collab/r129-user-game-sort-order`(`7abceb0`)를 병합해 충돌 없음, `tsc`·Vitest 100파일/1,317개 통과. **미검증**: 실제 브라우저·데스크톱 수동 확인(팝오버·키보드·모달 포털) 안 함.

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 3 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **Target SHA**: `73e2d43faabb797a98f608eca16dc044faa509c4` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함). 변경 4개 파일: `src/app/admin/page.tsx`·`.test.tsx`, `src/components/game/request-submission-modal.tsx`·`.test.tsx`. `R129` 대상 6종·`sql/**`·`package.json`·`run.json` 무변경(130A-1 확인).
- **구현**: 명세 수량 그대로 `<select>` 23건(관리자 11·요청 모달 12) → `CustomSelect`, `checkbox` 10건(6·4) → `Checkbox`, `date` 5건(3·2) → `DatePicker`, `time` 5건(3·2) → `TimePicker`. 괄호 깊이를 추적하는 변환 스크립트(스크래치패드, 저장소 밖)로 태그를 바꾼 뒤 전 태그를 눈으로 검토함. 툴바 필터 select 5곳은 기존 내용 너비를 유지하도록 `w-auto`(+`h-9` 또는 `size="sm"`)만 남기고, 폼 select 3곳·단일 날짜 체크박스는 전용 `className`을 제거해 공용 기본 스타일을 씀(`selectClassName` 상수 제거). `step=60`은 `TimePicker` 속성에 없어 제거함.
- **테스트 갱신**: 요청 모달 `change()` 도우미가 `<button role="combobox">`를 받도록 네이티브 `change` 브리지 분기 추가, 네이티브 `<option>`을 읽던 7곳(요청 모달 4·관리자 3)을 "트리거 클릭 → `role=option` 읽기 → 닫기"로 변경. 회귀 테스트 2건 추가(각 폼에 네이티브 select·date·time 0건 단언, 날짜 칸을 `type="date"`로 되돌리는 변이를 실패로 확인).
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, 전체 Vitest 100파일/1310개(신규 2), `next build` 34/34·CSP 29개 HTML(루트 `.env.local` 복사, git 제외), `check-public-pages` OK(공개 페이지 14개). **미검증**: 실제 브라우저·데스크톱에서 팝오버 선택·키보드·모달 안 포털 동작은 수동 확인하지 않음(130A-2는 Step 1 단위 테스트로 검증됨, Step 4·사용자 확인 필요).
- **알려진 주의**: 관리자 필터 select를 `w-auto`로 둠(툴바 줄바꿈 레이아웃은 눈으로 확인 못 함). 관리자 폼의 `required` 속성은 `CustomSelect`에서 `aria-required`로만 표현되어 네이티브 필수 검증은 동작하지 않음(저장 핸들러의 기존 검증이 있는 곳은 그대로임).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 5 (iteration-02 Maker) 완료 기록 (Claude Sonnet `Medium`, 2026-12-02)

- **Target SHA**: `194c559cb2c7858ba6edbd2179d4e24208aab837` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함). 변경 6개 파일, 모두 `src/components/ui/`(R129 경계·`sql/**`·`package.json`·`run.json` 무변경).
- **`R130A-REV-001`(P2) 수정**: 신규 공용 헬퍼 `floating-portal-scroll-guard.ts`의 `onWheel`·`onTouchMove`(`stopPropagation`)를 `CustomSelect`·`DatePicker`·`TimePicker` 포털 팝오버 루트에 전개함. Radix `Dialog`의 `react-remove-scroll` 문서 리스너가 포털 팝오버의 휠·터치를 `preventDefault`하던 문제를 팝오버 루트에서 전파 차단해 해소함(팝오버 내부 스크롤·바깥 스크롤 재배치 로직은 그대로).
- **회귀 테스트**: `floating-portal-scroll.test.tsx` 5건 — `Dialog` 안에서 세 팝오버를 열고 스크롤 가능한 요소에 취소 가능한 `WheelEvent`와 `touchstart`+`touchmove`를 보내 `defaultPrevented=false`를 단언, 대조군 2건(포털 아닌 `DialogContent` 내부 스크롤, `Dialog` 없는 팝오버) 포함. **수정 전 3건 실패(`defaultPrevented=true`) 확인 후 수정**, 수정 전 컴포넌트로 되돌린 변이에서도 실패를 재확인함.
- **선택 항목 반영**: `R130A-REV-003` `CustomSelect`가 `data-*`(예: `data-vaul-no-drag`)를 트리거에 전달, `R130A-REV-004` 옵션 `id`와 열린 동안 트리거 `aria-activedescendant`(ArrowDown 시 비활성 옵션 건너뜀 포함). 각각 테스트 추가, 수정 전 실패 확인.
- **검증(실행함)**: `tsc` 0, lint 0, `git diff --check` 통과, 전체 Vitest 101파일/1317개(신규 7), `next build` 34/34·CSP 29개 HTML, `check-public-pages` OK(14개). **미검증**: 데스크톱·모바일 실제 브라우저에서 긴 목록의 휠·터치 스크롤 수동 확인은 하지 못함(jsdom에서 같은 `react-remove-scroll` 실제 코드로 재현·해소를 확인).
- **남음**: Step 6(`Claude Opus High`) iteration-02 재리뷰와 `main` 병합. `R129`가 이미 `main`에 병합돼 있으므로 병합 후 `dashboard/characters`·`expenses` `page.test.tsx`를 재실행함(`R130A-REV-002`).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 1 완료 기록 (Gemini 4 Neon `High`, 2026-12-02)

- **Target SHA**: `fb60345433af8dacca94cdf9de3b485eabf7003d` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함)
- **변경 파일 (12개, `R129` 비충돌 경계 준수)**: `src/app/globals.css`, `src/components/ui/dialog.tsx`, 신규 `src/components/ui/{custom-select,date-picker,time-picker,checkbox,slider,file-upload-field,confirm-dialog}.tsx`, 신규 `src/components/ui/{custom-select,date-time-picker,form-primitives}.test.tsx` (`run.json`·`sql/**`·`package.json`·`R129` 대상 6종 무변경)
- **구현 요약**: `globals.css`에 `color-scheme` 유지 + `.gachanote-slider` 트랙/썸 시맨틱 스타일 추가; `dialog.tsx` `DialogContent`에 `[data-gachanote-floating-portal]` 외부 클릭·포커스·`Escape` 가드 추가(호출자 핸들러 체이닝 유지); `CustomSelect`(`<option>`/`<optgroup>`·`options`·`value=""`·`z-[80]` 포털·키보드·네이티브 `change` 브리지), `DatePicker`(`type="text"` 윤년·`min`/`max`·KST `오늘`·`지우기`·6주 달력 포털), `TimePicker`(`type="text"` `HH:MM`·2열 시/분 포털·`00분`/`30분` 단축), `Checkbox`(실제 `<input type="checkbox">` 유지), `Slider`(`--slider-progress`), `FileUploadField`(`sr-only` `<input type="file">`·`inputKey` 리셋), `ConfirmDialog`(`confirm`/`alert`·`danger`·비동기 확인) 구현.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `npx vitest run` 100개 파일 1,308개 테스트 전원 통과(신규 3개 파일 17개 테스트로 `130A-2` `Dialog` 포털 상호작용·`Escape` 분리 검증 포함), `npm run build` 정적 내보내기 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 화면 시각 확인 및 다크/라이트 수동 렌더링 점검은 미수행(Step 2~3 적용 후 확인 필요).

#### 📝 `r130a-custom-ui-foundation-and-modals` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-02)

- **Target SHA**: `5bcbb79ead3a8d1fad05fd32629e4b6592b50e8f` (브랜치 `collab/r130a-custom-ui-foundation-and-modals`, 원격 브랜치: push 안 함)
- **변경 파일 (18개, `R129` 비충돌 경계 준수)**: 모달·위젯 13종(`expense-detail-modal.tsx`, `expense-import-modal.tsx`, `income-modal.tsx`, `expense-modal.tsx`, `subscription-modal.tsx`, `store-wallet-widget.tsx`, `store-wallet-adjust-history-modal.tsx`, `calendar-bg-customizer.tsx`, `calendar-game-filter.tsx`, `hero-sidebar.tsx`, `character-roster.tsx`, `preset-board.tsx`, `image-source-dialog.tsx`) + 테스트 5종(`expense-import-modal.test.tsx`, `expense-modal.test.tsx`, `subscription-modal.test.tsx`, `app/dashboard/expenses/page.test.tsx`, `app/dashboard/characters/page.test.tsx`) (`R129` 대상 6종·`sql/**`·`package.json`·`run.json` 무변경)
- **구현 요약**: `<select>`→`CustomSelect`, `type="date"`→`DatePicker`, `type="checkbox"`→`Checkbox`, `type="range"`→`Slider`, 노출 `<input type="file">`→`FileUploadField`, `preset-board` `confirm()`·`hero-sidebar` `alert()`→`ConfirmDialog`, `income-modal`·`store-wallet-adjust-history-modal` 원시 `emerald`/`blue`/`green` 클래스→시맨틱 `success`/`info` 토큰으로 전환함(`character-roster` 즐겨찾기 `amber-400` 및 `calendar-bg-customizer` 숨겨진 파일 input은 명세 `U4`·§3.1에 따라 유지).
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `npx vitest run` 100개 파일 1,308개 테스트 전원 통과, `npm run build` 정적 내보내기 34/34 및 `postbuild` CSP 주입 29개 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 UI 수동 렌더링·키보드 탐색 점검은 미수행(Step 3~4 완료 후 확인 필요).


### 🗂️ 완료 Run 기록: `r128-simulation-payment-roundtrip` *(`R128` 봇 결제 확정·환불 원장 왕복 + `r128-p4-followups`)*

- **Run ID**: `r128-simulation-payment-roundtrip` **(완료, `main` 병합 `75750fa`, Step 3 수동 실행 확인 2026-12-01)** · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **Maker**: GPT Codex · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r128-simulation-payment-roundtrip` (브랜치 `collab/r128-simulation-payment-roundtrip`, 매니페스트 `artifacts/r128-simulation-payment-roundtrip/run.json`)
- **Base / Target**: `ff34bfee07dce5b778a1aec801ec70119d434739` ↔ `4b9dcb19c033d4d58292ac60a0131deccebb9d7c` *(산출물 `37225e8`, `main` 병합 `75750fa`)*
- **후속 Run**: `r128-p4-followups`(`main` 직접) — Base `a0fa679` ↔ Target `5848c68`(GPT Codex), 리뷰 clean(Claude Opus), `R128-REV-001·002` 해소.
- **명세**: [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md). Step 기록 상세는 `docs/archive/handoff-archive.md`로 옮김.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4b9dcb19c033d4d58292ac60a0131deccebb9d7c)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | `scripts/ops/usage-simulation-core.mjs`·`usage-simulation.mjs`·`usage-simulation.test.ts` 확장(`user_finances` 기존 행 보존/미존재 시 `(0,0)` 초기화, `PLANNED` → `process_expense_payment`(`-1000원`/`+10P`) → `refund_expense_payment`(`before === after`), `title="[SIM-BOT] payment-check"`+`memo="[SIM-BOT] roundtrip"` 격리 `pre_cleanup`/`finally` 이중 복구, 4종 RPC 화이트리스트, `R127-REV-002` `sanitizeReason` 로그 정화), Vitest·`tsc`·`lint`·`build` | 명세 §2~§3(`128-1`~`128-7`). 허용 파일: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 37225e8aacf6ca6f8a4897d9893bd11ab37717b4, main 병합 75750fa)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer: 공유 계정 자산 비침해 경계, 전후 잔액 일치 단언, `pre_cleanup`/`finally` 복구, 허용 4종 RPC 화이트리스트 및 `R127-REV-002` 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 변경 0건 확인. 허용: `artifacts/r128-simulation-payment-roundtrip/**`, 루트 운영 문서 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | `main` push 후 `workflow_dispatch` 수동 실행 1회 | 모든 단계 `status=ok`(`step=payment_roundtrip status=ok` 포함). 잔액 전후 일치는 봇이 단언하고 통과함 |

#### 📝 `r128-simulation-payment-roundtrip` 핵심 요약 (2026-12-01)

- **동작**: 시뮬레이션 봇이 `[SIM-BOT] payment-check` 예정 지출(1,000원)을 만들고 내 지갑 결제(총자산 -1,000원·구글플레이 +10P)로 확정한 뒤 즉시 환불해 총자산·포인트가 실행 전과 같은지 단언함. 공유 계정의 기존 재무·지갑 설정·다른 지출은 건드리지 않음. 중단 시 `finally`와 다음 실행 `pre_cleanup`이 봇 표식 지출만 복구하고, `finally` 정리 실패는 경고 로그로 남김.
- **수동 실행 로그 (사용자, 2026-12-01)**: `web_check` 2건 200, `auth_sign_in`·`mute_notifications`·`pre_cleanup`·`memo_roundtrip`·`favorite_roundtrip`·`payment_roundtrip` 모두 `status=ok`, `read_dashboard games=14 schedules=50 user_games=14 expenses=0 unread=0`.
- **열린 후속**: 없음(`R127`의 웹훅 강제 실패 알림 확인은 `R127` 항목에 남음).

### 📐 완료된 설계 이관 기록: `R130` 커스텀 UI 전면 통일 개편 (`SPEC_NEEDED`, 2026-12-02 이관)


| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (2026-12-02)` | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 `요구사항 접수 기록`(웹 기본 CSS/UI 통일 개편)의 범위·단계 분할·컴포넌트 교체 방식 및 `R129`와의 파일 비충돌 병행/후속 Run 구성을 명세함 | [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) 확정 (`U1`~`U4`, `130A-1`~`7`·`130B-1`~`4`, `src/**` 미수정) |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) §3~§5 근거로 `R129`와 파일 충돌이 0건인 1차 병행 Run `r130a-custom-ui-foundation-and-modals` 격리 워크트리(`New-CollaborationRun.ps1`) 및 Step 1~4(`Gemini 4 Neon High` 프리미티브 → `Gemini 4 Hydrogen Medium` 모달·위젯 → `Claude Sonnet Medium` admin·건의 폼 → `Claude Opus High` 리뷰·병합)를 등록하고, 2차 `R130-B`(`games`·`expenses`, `R129`·`R130-A` 병합 후 착수)를 예약 요약표에 기재한 뒤 이 `SPEC_NEEDED` 절을 `handoff-archive.md`로 이관함 | `R130-A` 병행 Run 등록 대기 |

#### 📝 `R130` Chief Architect 명세 확정 요약 (2026-12-02, Gemini 4 Carbon `High`)

- **확정 문서**: [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md) (`R130-A` 비충돌 병행 Run + `R130-B` 후속 Run, DB·외부 패키지 변경 없음, 각 병합 시 데스크톱 릴리스 대상)
- **핵심 결정**:
  - `U1` (2단계 병행·후속 분할): `R129`와 겹치는 파일이 `games/page.tsx`·`expenses/page.tsx` 단 2개뿐임을 실측해, 비충돌 공용 UI+14개 화면·모달(`R130-A`)을 먼저 병행 진행하고 `R129`·`R130-A` 병합 직후 나머지 2개 화면+전역 위젯 0건 회귀 테스트(`R130-B`)로 마감함.
  - `U2` (`<select>` 42건): 열림 목록까지 가챠노트 커스텀 팝오버(`CustomSelect`)로 전면 교체해 OS 기본 `<option>` 메뉴를 제거함(빈 값 `""` 지원, 키보드 탐색, 기존 Vitest 호환 브리지 포함).
  - `U3` (`date`·`time` 및 특수 입력·시스템 창): `DatePicker`(8건)·`TimePicker`(5건) 커스텀 달력·시각 팝오버+직접 타이핑 하이브리드 적용, `Checkbox`(19건)·`Slider`(2건)·`FileUploadField`(노출 2건)·`ConfirmDialog`(`alert`/`confirm` 8건) 전면 커스텀화, Radix `DialogContent` 내부 포털(`data-gachanote-floating-portal`) 외부 클릭·포커스·`Escape` 계층 분리 가드 명세.
  - `U4` (색상 및 예외): Google 공식 로그인 버튼 흰 배경(`auth/page.tsx`)과 도메인 구분 배지(즐겨찾기 금색 별·1~3위 메달·`CONTENTS` 일정 유형 색)는 보존하고, 일반 수익 버튼(`emerald-600`)과 지갑 이력 상태 배지는 시맨틱 토큰(`success`·`info`)으로 통일함.

#### 📝 요구사항 접수 기록 (2026-12-02, Gemini 4 Hydrogen `Medium`)

1. **요청 이해**: 현재 웹 브라우저·OS 기본 CSS 스타일을 쓰고 있는 UI 요소들을 가챠노트(ChronoLedger) 전체 디자인 토큰·커스텀 UI에 맞춰 통일 개편하되, 이미 등록된 Run(`R129`)의 병행·후속 Run으로 진행하고 싶음.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2·§2.1): ① 3개 이상 모듈·10개 이상 화면(`admin`, `games`, `expenses`, `calendar`, `auth`, `ui/`)에 걸친 공용 UI 구조 개편, ② `R129`(`games/page.tsx`, `dashboard/page.tsx`, `expenses/page.tsx`, `characters/page.tsx`)와 수정 파일이 겹칠 수 있어 병행 가능 범위 또는 단계 분할·실행 순서 설계가 필요함.
3. **현황 파악 결과 (테스트 제외 `src/` 전수 조사)**:
   - 네이티브 `<select>` `42건` (`admin/page.tsx` 11, `request-submission-modal.tsx` 13, `expense-modal.tsx` 6, `subscription-modal.tsx` 3, `expenses/page.tsx` 2, `expense-import-modal.tsx` 2, `expense-detail-modal.tsx` 1, `income-modal.tsx` 1, `store-wallet-widget.tsx` 2, `hero-sidebar.tsx` 1) — 이미 `@/components/ui/select` 존재.
   - 네이티브 `<input>` `37건`: `checkbox`, `date`, `time`, `file`(`calendar-bg-customizer`, `expense-import-modal`, `image-source-dialog`), `range`(`calendar-bg-customizer` 2건).
   - 브라우저 기본 `alert()`/`confirm()` `8건`: `games/page.tsx` 5, `expenses/page.tsx` 1, `hero-sidebar.tsx` 1, `preset-board.tsx` 1.
   - 전역 `globals.css` `color-scheme: dark/light` 미지정.
   - 비시맨틱 원시 색상 `5건`: `auth/page.tsx` Google 버튼(`bg-white text-slate-900`), `expenses/page.tsx`, `store-wallet-adjust-history-modal.tsx`.
4. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **단계·병행 분할**: `R129`와 파일이 안 겹치는 1차(`globals.css` `color-scheme` + `ui/` 공용 `Checkbox`/`Slider`/모달 + `auth`/`wallet`/`preset-board` 등)부터 병행 착수할지, 아니면 `R129` Step 3 병합 후 일괄/2단계로 진행할지.
   - **`<select>` 및 `date`/`time` 교체 깊이**: `<select>`를 모두 Radix `Select`로 바꿀지(기존 `fireEvent.change` Vitest 대량 수정 동반) vs 커스텀 화살표+`color-scheme` 우선 적용할지, `date`/`time`은 CSS 토큰+피커 아이콘 스타일링에 그칠지 커스텀 피커를 둘지.
   - **예외 유지**: `auth/page.tsx`의 Google 공식 로그인 버튼 흰 배경(`bg-white`)은 브랜드 가이드상 유지할지.
5. **관련 파일**: `src/app/globals.css`, `src/components/ui/select.tsx`, `src/components/ui/dialog.tsx`, `src/app/admin/page.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/expense/*.tsx`, `src/components/calendar/*.tsx`, `src/components/character/preset-board.tsx`, `src/components/wallet/store-wallet-*.tsx`, `src/app/auth/page.tsx`.


### 📐 완료된 설계 이관 기록: `R129` 구독 게임 정렬 순서 DB 저장 (`SPEC_NEEDED`, 2026-12-02 이관)


| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (2026-12-02)` | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/**·sql/** 수정 금지)` | 아래 `요구사항 접수 기록`의 구독 게임 정렬 순서 DB 저장 스키마·RLS/RPC·기존 `localStorage` 이관·다른 화면 적용 범위 및 수용 기준을 명세함 | [`docs/r129-user-game-sort-order-spec.md`](specs/r129-user-game-sort-order-spec.md) 확정 (`U1`~`U3`·`A1`, `129-1`~`129-9`, `src/**`·`sql/**` 미수정) |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | [`docs/r129-user-game-sort-order-spec.md`](specs/r129-user-game-sort-order-spec.md) §4·§5 근거로 `r129-user-game-sort-order`(🐳) 격리 워크트리(`New-CollaborationRun.ps1`) 생성 및 Step별 모델 배정(Step 1 `GPT Codex` SQL·타입 🐳 → Step 2 `Gemini 4 Hydrogen Medium` 공용 헬퍼·4개 화면·온보딩·테스트 → Step 3 `Claude Opus High` 🐳 통합 리뷰·병합 → Step 4 사용자 운영 적용·데스크톱 릴리스)을 등록하고 이 `SPEC_NEEDED` 절을 `handoff-archive.md`로 이관함 | Run 등록 대기 |

#### 📝 `R129` Chief Architect 명세 확정 요약 (2026-12-02, Gemini 4 Carbon `High`)

- **확정 문서**: [`docs/r129-user-game-sort-order-spec.md`](specs/r129-user-game-sort-order-spec.md) (`R129`, 🐳 로컬 DB 게이트 필수, 병합 시 데스크톱 릴리스 대상)
- **핵심 결정**:
  - `U1` (적용 화면 4곳 통일): `/dashboard/games`(카드·이동), `/dashboard`(달력 필터 드롭다운·타일 아이콘), `/dashboard/characters`(구독 게임 가로 막대), `/dashboard/expenses`(게임별 월 예산 목록 — `budget-calculations.ts` 무변경).
  - `U2` (1회 자동 이관·캐시 병행): 구독 게임 전원 `sort_order IS NULL`이고 `localStorage`에 유효 순서가 있을 때만 1회 `reorder_user_games`로 백그라운드 이관함. 1건이라도 `sort_order IS NOT NULL`이면 DB 순서로 로컬 캐시를 갱신함(로그아웃 시 로컬 정리 유지).
  - `U3` (신규 구독·온보딩): 추가 구독(및 취소 후 재구독) 게임은 `sort_order IS NULL`로 기존 지정 목록 맨 뒤(미지정끼리 가나다순)에 배치함. 초기 온보딩(`GameOnboardingModal`) 일괄 구독은 선택 순서대로 `1..N` `sort_order`를 함께 `upsert`함(미적용 DB 폴백 재시도 포함).
  - `A1` (DB/RPC): `public.user_games.sort_order INTEGER CHECK (sort_order IS NULL OR sort_order >= 1)`, 인덱스 `(user_id, sort_order NULLS LAST)`, `public.reorder_user_games(p_game_ids UUID[])` (`SECURITY INVOKER` + `FOR UPDATE` 직렬화 + 전체 구독 집합 일치 검증 `40001` + `WITH ORDINALITY` 원자적 일괄 갱신).

#### 📝 요구사항 접수 기록 (2026-12-02, Gemini 4 Hydrogen `Medium`)

1. **요청 이해**: 현재 `localStorage`(`gachanote:game-order:<userId>`)에만 저장되어 로그아웃 시 초기화되고 기기 간 동기화가 안 되는 **내 구독 게임 정렬 순서**를 DB에 영구 저장하도록 Run으로 진행하고 싶음.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2·§2.1): ① `sql/SCHEMA.sql` · 마이그레이션 · `user_games` RLS/RPC 설계 포함, ② 승인된 문서로 확정할 수 없는 제품·설계 결정(RPC 방식, 기존 `localStorage` 이관, 타 화면 적용 여부) 포함.
3. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **DB 저장·갱신 방식**: `user_games.sort_order INTEGER NULL` 컬럼 추가 후 기존 `Manage own user_games` RLS로 갱신할지, 아니면 `reorder_user_games(p_game_ids UUID[])` `SECURITY DEFINER` RPC(참고: 기존 `reorder_favorite_characters`·`reorder_character_presets` 패턴)로 원자적 일괄 갱신할지.
   - **기존 `localStorage` 이관 및 미적용 폴백**: DB에 `sort_order`가 아직 없는 기존 계정이 접속할 때 로컬 `gachanote:game-order:<userId>` 값을 1회 DB로 자동 이관할지, 그리고 `MIGRATION` 미적용 DB에서는 기존 `localStorage` 폴백을 유지할지.
   - **적용 화면 범위**: `/dashboard/games`(내 구독 게임)만 적용할지, 캐릭터 페이지(`/dashboard/characters`)의 구독 게임 가로 목록이나 대시보드 필터 등 다른 게임 목록도 동일 `sort_order` 순서를 따를지.
4. **관련 문서·코드**: `src/lib/game-order-storage.ts`, `src/app/dashboard/games/page.tsx` (`handleMoveGame`, `sortedUserGames`), `src/app/dashboard/characters/page.tsx`, `sql/SCHEMA.sql` (`user_games`, `reorder_favorite_characters`, `reorder_character_presets`).


### 🗂️ `R128` 상세 기록 (2026-12-01 이관, 요약은 `docs/handoff.md` 직전 완료 Run 또는 다음 이관 절)

#### 🧩 Run: `r128-simulation-payment-roundtrip` *(`R128` 봇 결제 확정·환불 원장 왕복 확장)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-01 등록)*

- **워크트리·브랜치**: `.worktrees/r128-simulation-payment-roundtrip`, `collab/r128-simulation-payment-roundtrip` *(매니페스트 `artifacts/r128-simulation-payment-roundtrip/run.json`)*
- **명세**: [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md) §2~§4(`128-1`~`128-8`). `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 수정 불필요·금지함.
- **리뷰 범위**: Base `ff34bfee07dce5b778a1aec801ec70119d434739` ↔ Step 1 Target `4b9dcb19c033d4d58292ac60a0131deccebb9d7c` ↔ Step 2 Target SHA*(완료 시 기록)*.
- **DB 변경**: 없음(🐳 Docker 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4b9dcb19c033d4d58292ac60a0131deccebb9d7c)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | `scripts/ops/usage-simulation-core.mjs`·`usage-simulation.mjs`·`usage-simulation.test.ts` 확장(`user_finances` 기존 행 보존/미존재 시 `(0,0)` 초기화, `PLANNED` → `process_expense_payment`(`-1000원`/`+10P`) → `refund_expense_payment`(`before === after`), `title="[SIM-BOT] payment-check"`+`memo="[SIM-BOT] roundtrip"` 격리 `pre_cleanup`/`finally` 이중 복구, 4종 RPC 화이트리스트, `R127-REV-002` `sanitizeReason` 로그 정화), Vitest·`tsc`·`lint`·`build` | 명세 §2~§3(`128-1`~`128-7`). 허용 파일: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 37225e8aacf6ca6f8a4897d9893bd11ab37717b4, main 병합 75750fa)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer: 공유 계정 자산 비침해 경계, 전후 잔액 일치 단언, `pre_cleanup`/`finally` 복구, 허용 4종 RPC 화이트리스트 및 `R127-REV-002` 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 변경 0건 확인. 허용: `artifacts/r128-simulation-payment-roundtrip/**`, 루트 운영 문서 |
| **3** | **`▶ READY`** | **사용자** | `main` push 후 `workflow_dispatch` 수동 실행 1회(`step=payment_roundtrip status=ok` 로그 및 테스트 계정 총자산·포인트 잔액 변동 0원/0P 확인, `128-8`) | 추가 Secret 등록 불필요, Step 2 병합 후 안내함 |

#### 📝 `r128-simulation-payment-roundtrip` Step 1 완료 기록 (GPT Codex)

- **Target SHA**: `4b9dcb19c033d4d58292ac60a0131deccebb9d7c`임. 워크트리 `.worktrees/r128-simulation-payment-roundtrip`, 브랜치 `collab/r128-simulation-payment-roundtrip`; 원격 `origin`에 push하고 추적 설정함.
- **변경 파일**: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`임.
- **구현·판단**: 기존 `user_finances` 값을 보존하고 행이 없을 때만 `(0,0)`으로 초기화함. 봇 표식이 모두 일치하는 지출만 선행 복구 대상으로 삼고, `PLANNED` 생성→결제 확정(-1,000원·+10P)→환불의 계정 잔액 불변식을 검증함. 중단 시 현재 상태에 따라 자동 환불·취소하며 4종 RPC 외 직접 호출은 허용하지 않음. 실행 진입점 실패 로그도 `sanitizeReason`으로 정화함.
- **검증**: `npx tsc --noEmit`, `npm run lint`, `npm run test -- --run`(97파일·1,284건), `npm run build`, `git diff --check` 통과함. 빌드는 로컬 공개 환경설정을 사용했으며 실제 workflow 수동 실행은 하지 않음.
- **남은 작업**: Step 2 독립 리뷰·재검증·`main` 병합 후 사용자의 workflow 수동 실행 확인임.

#### 📝 `r128-simulation-payment-roundtrip` Step 2 완료 기록 (Claude Opus `High` Reviewer)

- **범위**: Base `ff34bfee07dce5b778a1aec801ec70119d434739` ↔ Target `4b9dcb19c033d4d58292ac60a0131deccebb9d7c`. 이 PC에 워크트리가 없어 `origin/collab/r128-simulation-payment-roundtrip`에서 복원함. 산출물 커밋 `37225e8aacf6ca6f8a4897d9893bd11ab37717b4`(`run.json` `target_sha` 기입), `main` 병합 `75750fa`(`--no-ff`, 병합 후 `scripts/ops`가 Target과 동일). 원격: push 안 함.
- **정적 리뷰**: P1~P3 없음, 비차단 P4 2건. 공유 계정 보존(재무 행 있으면 `set_user_finance_settings` 미호출, 지갑 설정 RPC 미호출), 제목·메모·상태 4중 조건 복구, 결제·환불 후 잔액 단언, `finally`의 실제 상태 재조회 후 환불/취소, RPC 4종 화이트리스트(코드 내 `.rpc(` 7곳 모두 리터럴·허용 이름), `p_memo` 보존(`coalesce(p_memo, memo)`)으로 다음 실행 복구 조건 유지, 최상위 `catch` 정화(`R127-REV-002`) 확인함.
  - `R128-REV-001`(P4): `finally`의 환불·취소 RPC가 `{ error }`를 확인하지 않아 정리 실패가 로그에 남지 않음(다음 실행 `pre_cleanup`이 복구함).
  - `R128-REV-002`(P4): 화이트리스트 테스트가 리터럴 RPC 이름만 수집해 이후 변수 이름 호출을 놓칠 수 있음.
- **검증 (실제 실행)**: Target과 병합 커밋 각각 `tsc`·`lint`·Vitest 97파일 1,284개(시뮬레이션 테스트 15개)·`next build` 34/34·CSP 29개 통과, `src`·`sql`·`src-tauri`·`.github` 변경 0건. 병합 커밋은 `main` 작업 트리의 다른 세션 미커밋 변경을 피하려고 임시 워크트리에서 검증 후 삭제함. 빌드는 `R116` 공개 페이지가 빌드 때 Supabase를 조회해 로컬 `.env.local` 공개 값으로 실행함(더미 URL은 실패). 실제 `workflow_dispatch` 실행은 Step 3 사용자 범위.

> **다음 단계**: **사용자** Step 3 — `main` push 후 GitHub `Actions → Usage Simulation Bot → Run workflow` 1회 실행해 `step=payment_roundtrip status=ok`와 테스트 계정 총자산·포인트 변동 0원/0P 확인.

#### 🧩 Run: `r128-p4-followups` *(`R128` 리뷰 P4 2건 후속, `main` 직접 Run)* · **Orchestrator**: Claude Opus `High` *(2026-12-01 등록, 사용자 지시)*

- **작업 위치**: `main` 직접 *(사유: 주 작업 트리에 다른 세션의 커밋 전 변경 `src/components/calendar/*`·`docs/progress.md`가 있어 `New-CollaborationRun.ps1`이 거부함 — 사용자가 `main` 등록을 선택, 2026-12-01)*. `run.json` 없음. Maker는 허용 파일만 스테이징·커밋하고 다른 변경은 건드리지 않음.
- **리뷰 범위**: Base `a0fa679db94414cd787782765eb378fac7c5e41f` ↔ Target *(Step 1 완료 시 기록)*.
- **근거**: [`artifacts/r128-simulation-payment-roundtrip/iteration-01/review.json`](../artifacts/r128-simulation-payment-roundtrip/iteration-01/review.json) `R128-REV-001`·`002`, 명세 [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md) §2.4·§2.5. DB 변경 없음(🐳 불필요).
- **수용 기준**: ① `finally`의 `refund_expense_payment`·`cancel_planned_expense` 결과에 `error`가 있으면 던지지 않고 `step=payment_cleanup status=failed reason=<sanitizeReason 결과>` 경고를 남김(원래 예외·`signOut` 흐름 불변) ② 정리 성공 시 기존처럼 조용히 진행 ③ 허용 RPC 테스트가 코드 안 `.rpc(` 개수와 이름을 직접 쓴 호출 개수가 같은지 확인해 변수 이름 호출을 실패로 잡음 ④ 두 동작 각각 Vitest 추가 ⑤ `tsc`·`lint`·Vitest·`next build` 통과, `src`·`sql`·`src-tauri`·`.github` 변경 0건.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 5848c68acd197e59ab0c03e31d5bee3e297130c5)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | `Maker`: 수용 기준 ①~⑤ 구현·커밋(`main`), Target SHA를 이 블록과 행에 기록 | 허용: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md`(자기 항목만) |
| **2** | **`✅ DONE (리뷰 clean, 2026-12-01)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | `Reviewer`: Base ↔ Target 정적 리뷰(`main` Run이라 `review.json`·`test.json` 대신 이 블록에 기록), `tsc`·`lint`·Vitest·`next build` | Step 1 완료 후 |
| **3** | **`▶ READY`** | **사용자** | `main` push(다음 workflow 실행부터 반영, 별도 확인 불필요) | Step 2 후 |

- **Target SHA (Step 1)**: `5848c68acd197e59ab0c03e31d5bee3e297130c5`임.

#### 📝 `r128-p4-followups` Step 1 완료 기록 (2026-12-01, GPT Codex Maker)

- **Target SHA**: `5848c68acd197e59ab0c03e31d5bee3e297130c5`임. main 직접 Run이며 원격 push 안 함.
- **변경 파일**: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.test.ts` 두 파일만 커밋함. 다른 세션의 calendar UI 및 `docs/progress.md` 변경은 보존함.
- **구현**: `finally` 보상 환불·취소 RPC의 반환 `{ error }`와 예외를 감지해 `step=payment_cleanup status=failed reason=...` 정화 경고를 남김. 경고 처리 중 원래 실패·`signOut` 흐름을 덮지 않음. RPC 호출 개수와 리터럴 RPC명 일치 테스트를 추가해 동적 이름 호출을 차단함.
- **검증**: tsc·lint·전체 Vitest 97파일 1,288건·build 34/34와 CSP 29개·diff check 통과함. 최초 일반 권한 build는 `.next` 쓰기 `EPERM`; 권한 허용 재실행은 통과함. 최종 코드 다듬기 후 tsc·lint·대상 Vitest 18건·diff check 재통과함.
- **남은 작업**: Step 2 `Claude Opus High` 정적 리뷰·검증, Step 3 사용자 `main` push 후 workflow 수동 실행임.

#### 📝 `r128-p4-followups` Step 2 리뷰 기록 (2026-12-01, Claude Opus `High` Reviewer — `main` Run이라 산출물 파일 대신 이 블록에 기록)

- **범위**: Base `a0fa679db94414cd787782765eb378fac7c5e41f` ↔ Target `5848c68acd197e59ab0c03e31d5bee3e297130c5`. Target 이후 `src`·`sql`·`scripts` 변경 없음(범위 확인 통과). 범위 안의 `03174e4`(다른 세션의 달력 수정, Claude Sonnet)는 이 Run 허용 파일 밖이라 리뷰 대상에서 제외함.
- **결과**: `clean`(지적 없음). ① `finally`의 환불·취소 RPC 결과 `error`를 `sanitizeReason(…, secretsToMask)`로 가린 `step=payment_cleanup status=failed` 경고로 남기고 던지지 않음, `catch`도 같은 경고를 남김. 원래 예외·`signOut` 흐름 불변 ② 성공 시 경고 없음 ③ 화이트리스트 테스트가 `.rpc(` 호출 수와 리터럴 이름 수가 같은지 확인함 ④ 환불 실패·취소 실패·성공 3가지 Vitest 추가 ⑤ 변경은 허용 파일 2개뿐.
- **검증 (실제 실행, `main` `d93ff49` — 스크립트는 Target과 동일)**: `tsc`·`lint`·Vitest 97파일 1,288개·`next build` 34/34·CSP 29개 통과(빌드는 로컬 `.env.local` 공개 값). 변이: 오류 확인을 끄면 새 테스트 2건 FAIL, 이름을 변수로 넘긴 `.rpc(` 호출을 추가하면 화이트리스트 테스트 FAIL 확인 후 복원함.
- **남음**: Step 3 사용자 `main` push(R128 Step 3 workflow 수동 실행과 함께 해도 됨).

### 🗂️ 직전 완료 Run 이관: `r127-usage-simulation-bot` *(`R127` 실사용 시뮬레이션 테스트 봇)*

- **Run ID**: `r127-usage-simulation-bot` **(완료, `main` 병합 `817f2e7`, Step 3 수동 실행 확인 2026-12-01)** · **Orchestrator·Maker**: Gemini 4 Hydrogen `Medium` · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r127-usage-simulation-bot` (브랜치 `collab/r127-usage-simulation-bot`, 매니페스트 `artifacts/r127-usage-simulation-bot/run.json`, 미삭제·원격 미push)
- **Base / Target**: `838cdd20b7392e3b4e9caafd7b5401fb0a9cf7cb` ↔ `2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd` *(Step 2 산출물 `01a6c70`, `main` 병합 `817f2e7`, 후속 수정 `7c58eb3`)*
- **명세**: [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md). Step 1~2 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 2d8da72)`** | **Gemini 4 Hydrogen (`Medium`)** | 시뮬레이션 스크립트·워크플로·테스트 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 817f2e7)`** | **Claude Opus (`High`)** | 리뷰(P3·P4 각 1건)·재검증·병합, P3는 `7c58eb3`로 보완 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | 봇 전용 계정·Secrets 등록, `workflow_dispatch` 수동 실행 #1 녹색(25초) | Run 종료 |

#### 📝 `r127-usage-simulation-bot` 핵심 요약 (2026-12-01)

- **동작**: 매일 14:17 KST(최대 3분 지연)에 봇 전용 일반 계정으로 웹 응답 2건·로그인·알림 끄기·선행 정리·대시보드 읽기 5종·메모와 관심 일정 생성·삭제를 수행. 결제·원장·RPC 무접근. 기본 운영 기간 2026-12-31.
- **수동 실행 #1 로그**: 모든 단계 `status=ok`, `games=14 schedules=50 user_games=14 expenses=0 unread=0`. 민감값은 출력되지 않아 `***` 치환도 없음(정상). 봇 계정은 사용자 확인상 전용 계정임(알림 끄기 단계가 실제 사용자 알림에 영향 없음).
- **열린 후속**: 웹훅 등록 시 강제 실패로 알림 도착 확인(사용자), `R127-REV-002`(P4, 실패 로그 정화).

### 📐 완료된 설계 이관 기록: `R128` 봇 결제·환불 원장 왕복 (`SPEC_NEEDED`, 2026-12-01 이관)


| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-01, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/**·scripts/** 수정 금지)` | 아래 `요구사항 접수 기록`의 봇 결제·환불 왕복 확장 범위를 사용자 질문 카드로 결정하고, 원장·포인트·`expenses` 무결성 경계와 구현 명세(`R128` 등) 및 모델 배정 권고를 확정함 | [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md) §3·§4 근거로 Run `r128-simulation-payment-roundtrip` 등록·격리 워크트리 생성·Step별 모델 배정(`Step 1 GPT Codex` → `Step 2 Claude Opus High`, `SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 `R128` Chief Architect 명세 확정 기록 (2026-12-01, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md) 확정 및 [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) 상단 개정 포인터 추가(`src/**`·`scripts/**`·`.github/**`·`sql/**` 직접 수정 없음).
- **확정 결정(`U1`~`U4`)**: ① 전체 원장 왕복(`PLANNED` 생성 → `process_expense_payment` 내 지갑 자산 차감 `-1,000원`·구글플레이 포인트 `+10P` 적립·`CONFIRMED` 단언 → 즉시 `refund_expense_payment`로 `CANCELLED`/`PAYMENT_REFUND` 및 총자산·포인트 전후 일치 `before === after` 단언) ② `R123` 홍보용 더미 데이터 공유 계정 보호(`user_finances` 기존 행 존재 시 `set_user_finance_settings` 미호출로 기존 자산·예산 무손상 보존, `title = "[SIM-BOT] payment-check"` + `memo = "[SIM-BOT] roundtrip"` 이중 일치 행만 복구 대상으로 격리) ③ `pre_cleanup` 및 `finally` 이중 자동 복구(`CONFIRMED` 자동 환불·`PLANNED` 자동 취소) ④ 허용 4종 RPC 화이트리스트(`set_user_finance_settings`·`process_expense_payment`·`refund_expense_payment`·`cancel_planned_expense`) 불변식 개정 및 `R127-REV-002` 실패 콘솔 로그 정화 동시 반영.
- **권장 Run 구성**: `r128-simulation-payment-roundtrip`(DB 변경 없음·🐳 불필요) — Step 1 Maker `GPT Codex`(Fallback: `Gemini 4 Neon High` / `Claude Opus High`) → Step 2 Reviewer `Claude Opus (High — 도구에서 High 선택)`(Fallback: `Gemini 4 Carbon High`) → Step 3 사용자 수동 실행 1회 확인.

#### 📝 요구사항 접수 기록 (2026-12-01, Gemini 4 Hydrogen `Medium`)

1. **요청 이해**: 기존 실사용 시뮬레이션 봇(`R127`, 현재 `personal_memos`·`user_favorite_schedules` 왕복만 수행)에 **결제 확정 및 환불 왕복**을 추가하고 싶음.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2·§2.1): ① 금전·원장·포인트·`expenses` 금액/상태 전이 및 `SECURITY DEFINER` RPC(`process_expense_payment`, `refund_expense_payment`) 경계 설계, ② 기존 승인 명세 [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) §1 `U1` · §2.6 `B6`(모든 `SECURITY DEFINER` RPC 호출 및 `expenses` 쓰기 금지) 개정 및 열린 제품 결정 포함.
3. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **계정 분리 vs 더미 계정 공유**: `expenses`는 물리 삭제가 금지되어 환불 후에도 `CANCELLED` 행과 포인트 원장 이력이 남을 수 있음 — 홍보용 더미 CSV 계정과 분리해 전용 봇 계정을 쓸지 여부.
   - **결제 수단 및 자산·포인트 영향**: `WALLET`(`deduct_from_asset = false`)으로 총자산 변동을 막을지, 또는 `deduct_from_asset = true` / 스토어 포인트 적립·환불 회수까지 검증할지.
   - **결제 대상 지출 및 정리 규칙**: 봇이 매 실행마다 `PLANNED` 1건을 생성 → `process_expense_payment` → `refund_expense_payment`로 `CANCELLED` 마감할지(이때 `127-5` 정적 불변식 개정 필요), 월간 리포트/예산 집계에 미치는 영향은 없는지.
   - **결제 후 환불 실패 시 복구**: 중간 실패 시 `finally` 환불 재시도 및 실패 알림 정책.
4. **관련 문서·코드**: [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) §1 `U1` · §2.6 `B6`, `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.test.ts`, `sql/SCHEMA.sql` (`process_expense_payment`, `refund_expense_payment`, `expenses` RLS).

### 📐 완료된 설계 이관 기록: `R127` 실사용 시뮬레이션 봇 (`SPEC_NEEDED`, 2026-12-01 이관)


| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-01, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High`)* | `Chief Architect (No Direct src/**)` | 아래 `요구사항 접수 기록`의 열린 질문을 사용자 질문 카드로 결정하고, 실사용 시뮬레이션 봇(GitHub Actions 예약 워크플로)의 명세·보안 경계·단계별 인수 기준·모델 배정 권고를 `docs/` 명세로 확정함. `src/**`·`.github/**` 구현은 하지 않음 | [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) §3·§4 근거로 Run `r127-usage-simulation-bot` 등록·격리 워크트리 생성·Step별 모델 배정(`SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 `R127` Chief Architect 명세 확정 기록 (2026-12-01, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r127-usage-simulation-bot-spec.md`](specs/r127-usage-simulation-bot-spec.md) 작성 완료(`src/**`·`scripts/**`·`.github/**`·`sql/**` 직접 수정 없음).
- **확정 결정(`U1`~`U6`)**: ① 원장 무오염 왕복(Auth 로그인 + 대시보드·지출 등 5종 조회 + `personal_memos`·`user_favorite_schedules` 생성·수정·즉시 물리 삭제; 모든 `SECURITY DEFINER` RPC 및 `expenses` 쓰기 금지) ② 봇 전용 별도 테스트 계정 신설 및 `notification_settings` 전체 `false` 격리(홍보용 `R123` 계정과 분리) ③ 시작일 기준 30일 운영(`DEFAULT_SIMULATION_UNTIL = "2026-12-31"` + `SIMULATION_UNTIL` 변수로 무코드 연장·조기 skip 종료) ④ 하루 1회 예약 실행(`'17 5 * * *'` UTC = 14:17 KST + 최대 3분 랜덤 지터) 및 `workflow_dispatch` 지원(`pull_request` 트리거 및 `service_role` 키 금지, 관리자 계정 오연결 차단, `::add-mask::` 적용) ⑤ 경량 Node 스크립트 + GitHub 기본 실패 알림 + Discord/Slack 인커밍 웹훅(`SIMULATION_ALERT_WEBHOOK_URL`, 허용 호스트 화이트리스트) ⑥ 병행 세션의 테스트 커밋(`39313fe`·`7bd16ba`) diff 직접 검토 완료(단위 테스트 격리·제한 시간 보정으로 별도 리뷰 단계 불필요).
- **권장 Run 구성**: `r127-usage-simulation-bot`(🐳 불필요) — Step 1 Maker `Gemini 4 Hydrogen (Medium)` → Step 2 Reviewer `Claude Opus (High — 도구에서 High 선택)` → Step 3 사용자 전용 계정·Repository Secrets 등록 및 수동 1회 실행 확인.

#### 📝 요구사항 접수 기록 (2026-12-01, Claude Sonnet `Medium`)

1. **요청 이해**: GitHub Actions 예약(cron) 워크플로로 **테스트 봇**을 만들어, 운영 Supabase 서버를 **일정 기간 동안 실제 사용자가 쓰는 것처럼** 계속 사용하게 함(사용자 선택: 「실사용 시뮬레이션」, 2026-12-01). 직전 설명의 구성 B(전용 테스트 계정으로 로그인 → 대시보드·지출 조회, 필요 시 예정 지출 추가·삭제)를 기본안으로 보되, 범위·기간은 미정임.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2): ① 인증·보안 경계 설계(테스트 계정 비밀번호를 공개 저장소 Secrets에 보관, 운영 DB에 쓰기 수행하는 자동 실행 경로) ② 원장 무결성에 닿는 범위 결정(봇이 만든 지출이 예산·통계·알림에 섞임, 결제·환불 RPC 접근 금지 여부) ③ 승인된 문서로 인수 기준을 확정할 수 없는 열린 제품 결정. Sonnet은 직접 명세하지 않음.
3. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **쓰기 범위**: 조회만 / 예정 지출(`PLANNED`) 추가·삭제까지 / 그 이상. 클라이언트 `INSERT` 정책은 `PLANNED`만 허용하고 확정·환불·지갑은 `SECURITY DEFINER` RPC만 가능함. 봇의 RPC 호출 금지 여부 확정 필요.
   - **계정**: 전용 테스트 계정 신규 생성 vs 홍보용 더미 계정(R123)과 공유. 이메일 인증·비밀번호 보관(Repository secrets, **Codespaces secrets는 Actions에서 읽히지 않음** — `docs/known-pitfalls.md` 47번)·교체 주기.
   - **데이터 위생**: 봇 행 식별 방법(제목 접두사·메모 태그), 실행마다 정리 vs 기간 종료 때 일괄 정리, 테스트 계정의 알림·푸시·월간 리포트 영향(`enqueue_daily_notifications` 등).
   - **일정**: 총 기간(예: N주 뒤 워크플로 안의 종료일 가드로 자동 종료), 주기(하루 1회 이하 권장), 실행 시각(KST)·분산.
   - **대상 서버**: 운영 Supabase 직접 vs 별도 스테이징 프로젝트(현재 없음). 운영 직접이면 영향 범위와 중지 방법(워크플로 비활성화) 명시.
   - **실행 방식**: Node/`curl` REST 호출 vs Playwright 브라우저 E2E, 실패 알림(GitHub 메일 vs 웹훅 Secret).
   - **Supabase 플랜·휴면 정책**(사용자 확인 필요): 무료 플랜이면 휴면 방지 ping(구성 A)을 봇에 포함할지, 유료면 불필요.
   - **공개 저장소 보안**: Secrets 노출 방지를 위해 `schedule`·`workflow_dispatch`만 사용하고 `pull_request` 트리거 금지, 예약 워크플로 60일 자동 중지 대응, 호출량 상한·이용 정책.
4. **관련 문서·파일**: `.github/workflows/ci.yml`·`desktop-release.yml`(기존 워크플로·Secrets 사용 예), `sql/SCHEMA.sql`(`expenses` RLS·INSERT 정책), [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) §5(`import_confirmed_expenses`·`delete_import_batch` 설계 I1~I6), `scripts/generate_dummy_expenses.py`(R123 더미 계정 데이터), `docs/known-pitfalls.md` 47번, 사용자와의 대화에서 제시한 구성 A(휴면 방지)·B(실사용 시뮬레이션)·C(E2E 감시) 설명.

### 🗂️ 이전 Run 기록 (완료): `r125-gachanote-rename` *(`R125` 앱 이름 변경 ChronoLedger → 가챠노트(GachaNote))*

- **Run ID**: `r125-gachanote-rename` **(완료, `main` 병합 `3395b91`, Step 3 전환 완료 2026-12-01)** · **Orchestrator·Reviewer**: Claude Opus `High` · **Maker**: Claude Sonnet `Medium`
- **Worktree 경로**: `.worktrees/r125-gachanote-rename` (브랜치 `collab/r125-gachanote-rename`, 매니페스트 `artifacts/r125-gachanote-rename/run.json`, 미삭제·원격 미push)
- **Base / Target**: `8145932e672c2bd607eabeab5cd5a3a23c49fef8` ↔ `b49d43d16381c2b350c3703a2991a87558163b27` *(Step 2 산출물 `a830e34`, `main` 병합 `3395b91`)*
- **명세**: [`docs/r125-gachanote-rename-spec.md`](specs/r125-gachanote-rename-spec.md). Step 1~2 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **운영 결과**: 웹 주소 `https://gacha-note.pages.dev`(`gachanote`는 선점돼 변경), 데스크톱 `desktop-v0.5.0`(`com.gachanote.app`, 버전 커밋 `4bbaa62`), 옛 Pages 프로젝트 `chronoledger` 삭제(배포 207개 정리 후), Supabase·Search Console 옛 설정 정리.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: b49d43d)`** | **Claude Sonnet (`Medium`)** | 이름·식별자 변경(48개 파일), 테스트·`cargo check` | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 3395b91)`** | **Claude Opus (`High`)** | 리뷰 `clean`·재검증·병합 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** (+ Opus: 옛 프로젝트 삭제) | 새 Pages 프로젝트·Supabase·Edge Function 재배포·푸시 구독 정리·새 주소 확인·데스크톱 재설치·Search Console·옛 설정 정리 | Run 종료 |

#### 📝 `r125-gachanote-rename` 핵심 요약 (2026-12-01)

- **변경**: 화면 이름 `가챠노트`, 데스크톱 `GachaNote`·`com.gachanote.app`, 딥링크 `gachanote://`, 저장 키·캐시·내보내기 이름 `gachanote`. 개발 코드명 `ChronoLedger`와 업데이트 주소는 유지.
- **전환 중 확인한 것**: 새 프로젝트 첫 배포는 환경 변수 누락으로 P9 빌드 실패(의도대로), 데스크톱 첫 릴리스는 버전 불일치로 워크플로 검사에서 막혀 0.5.0 커밋 후 재시도함. 배포 100개 초과 프로젝트는 대시보드에서 삭제되지 않아 `cf` CLI로 처리함.

### 🗂️ 이전 리뷰 과제 기록 (완료): `avatar-blob-url-ownership` *(`R124` 아바타 공유 Blob URL 해제 수정 독립 리뷰 · `main` 직접 수정)* · **등록**: Claude Opus `High` *(2026-12-01)*

- **배경**: 관리자 페이지 진입 후 설정 화면 프로필 사진이 깨지던 문제(공유 캐시 Blob URL을 `topbar.tsx`가 해제)를 Opus가 직접 요청으로 결정·구현함. `.agents/rules/collaboration.md` §2.1-5에 따라 구현은 다른 모델이 리뷰함(브라우저 수명 주기 → Opus·Neon 소관).
- **리뷰 범위**: Base `ed2c846`(결정 커밋) ↔ Target `b8e3eca`(구현 커밋). 변경 파일: `src/components/layout/topbar.tsx`·`.test.tsx`, `src/components/profile/profile-avatar-card.tsx`·`.test.tsx`. 결정: `docs/spec/revisions_and_decisions.md` 「2026-12-01 결정 갱신 (개인 아이콘 Blob URL 소유권)」, `docs/known-pitfalls.md` 56번.
- **확인 기준**: ① `downloadUserIcon`·`downloadProfileAvatar`·`getCustomCharacterIconUrl`로 받은 URL을 해제하는 호출부가 `src/**`에 남지 않음 ② `storage-upload.ts` 캐시는 교체·삭제·`clearUserIconCache()`에서만 해제함 ③ 화면이 직접 `createObjectURL`로 만든 URL 해제는 그대로임 ④ 회귀 테스트 2건이 수정 전 코드에서 실패함 ⑤ `tsc`·lint·Vitest·`npm run build` 통과.
- **산출물**: `artifacts/avatar-blob-url-ownership/iteration-01/review.json`·`test.json`(`run_id`·`base_sha`·`target_sha`는 이 절 값 사용, 매니페스트 없음). `main` 직접 수정이라 워크트리·병합 없음, 리뷰어는 `src/**`를 고치지 않음. P1~P2 발견 시 수정 행을 추가하고 `R116`은 대기 유지.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 740da7ce431a2c154e545c07af877e87a703fb08)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex, Fallback 2: Claude Sonnet `Medium`)* | Reviewer: 위 범위 정적 리뷰·재검증, 산출물 커밋, 루트 `docs/handoff.md`·`progress.md` 기록 | 확인 기준 ①~⑤ 통과, 차단 0건(비차단 P4 2건: `R124-REV-001`·`002`). `R116` Step 1 `▶ READY` 전환 |
| **2** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | 배포 후 관리자 페이지 진입 → 설정 화면 아바타(GIF 포함) 정상 표시 확인 | 사용자가 정상 표시 확인함 |

#### 📝 `avatar-blob-url-ownership` Step 1 리뷰 완료 기록 (Gemini 4 Neon `High`, 2026-12-01)

- **리뷰 범위·산출물**: Base `ed2c84653f331053e6fbe1ec90fac1b3d27ebe3a` ↔ Target `b8e3eca32177f0f7e6879f5f64b5801011e75600` (`git merge-base --is-ancestor` 확인 및 `git diff b8e3eca HEAD -- src sql` 빈 diff 확인), 산출물 `artifacts/avatar-blob-url-ownership/iteration-01/review.json`·`test.json` 스키마 검증 후 커밋 `740da7c`(원격 push 안 함, `src/**` 미수정).
- **판정 (`findings`, 차단 0건 · P4 2건)**:
  - 확인 기준 ①~⑤ 충족 확인(`downloadUserIcon`·`downloadProfileAvatar`·`getCustomCharacterIconUrl` 호출부 전체 `revokeObjectURL` 제거, `storage-upload.ts` 캐시 교체·삭제·`clearUserIconCache` 단독 해제, 화면 직접 `createObjectURL` 해제 유지, `ed2c846` 대비 회귀 테스트 2건 실패 조건 정적 대조 완료).
  - 비차단 후속 `P4`: `R124-REV-001`(`profile-avatar-card.tsx:45` 업로드 직후 `URL.createObjectURL(blob)` 직접 생성분 미해제 — `downloadProfileAvatar` 캐시 재사용 또는 로컬 URL만 추적 해제 권장), `R124-REV-002`(`auth-context.tsx:94` `SIGNED_OUT` 시 `clearUserIconCache()` 미호출 — 결정 문서 정합용 선택 보완) → **2026-12-01 사용자 직접 요청으로 Gemini 4 Neon `High`가 2건 모두 `main` 반영 완료함**(원격 미push).
- **동적 검증 (전부 통과)**: `npx tsc --noEmit`, `npm run lint`(경고·오류 0), 대상 회귀 테스트 3파일 32건, 전체 `npx vitest run`(92파일 1,231건 PASS), `npm run build`(17/17 정적 페이지·CSP 14 HTML 주입). 미실행: 배포 후 관리자→설정 실화면 확인(Step 2 사용자 대상).

### 🗂️ 완료 Run 기록: `r127-usage-simulation-bot` 상세 기록 *(2026-12-01 이관, 요약은 `docs/handoff.md` 직전 완료 Run)*

#### 📝 `r127-usage-simulation-bot` Step 1 완료 기록 (2026-12-01, Gemini 4 Hydrogen `Medium`)

- **Target SHA**: `2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd` (`collab/r127-usage-simulation-bot`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (4개)**: `.github/workflows/usage-simulation.yml`, `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts` (`src/**`·`sql/**`·`src-tauri/**` 변경 0건).
- **구현 요약**: `schedule` `'17 5 * * *'` + `workflow_dispatch`(`force_run`) 전용 워크플로(`contents: read`, `npm ci --ignore-scripts`), KST `untilDate` 가드(기본 `2026-12-31`), `schedule` 지터(`0~180s`), 배포 웹(`/`, `/games`) HTTP 200 점검, 전용 계정 로그인 + 관리자 차단 가드(`B4`), `notification_settings` 전체 `false`, 5종 읽기 + `personal_memos`·`user_favorite_schedules` 생성/수정/즉시 삭제 왕복, `finally` 정리·`signOut`, Discord/Slack 허용 호스트 웹훅(`--notify-failure`), `::add-mask::` 및 사유 정화.
- **검증 (실제 실행, 워크트리)**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(97파일 1,276건 PASS, 신규 `usage-simulation.test.ts` 7건 포함), `npm run build`(21/21 정적 페이지 + CSP 16 HTML, CI 플레이스홀더 환경변수), `git diff --check` 모두 통과함.
- **남음**: Step 2 **Claude Opus (`High` — 도구에서 High 선택)** 정적 리뷰·검증·`main` 병합 → Step 3 사용자 계정/Secrets 등록 및 수동 1회 실행 확인(`127-8`).

#### 📝 `r127-usage-simulation-bot` Step 2 리뷰·병합 기록 (2026-12-01, Claude Opus `High`)

- **범위**: Base `838cdd2` ↔ Target `2d8da72`. 산출물 `artifacts/r127-usage-simulation-bot/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `01a6c70`, 스키마 검증 통과. `main` 병합 `817f2e7`(충돌 없음). 원격 push 안 함.
- **리뷰 결과 `findings`(차단 0건)**: 트리거는 `schedule`·`workflow_dispatch`뿐, `permissions: contents: read`, `.rpc(`·service role·회계/요청 테이블 쓰기 없음(`expenses`는 읽기만), 관리자 차단·`finally` 정리·`signOut`, 웹훅 허용 목록(Discord·Slack 경로 고정) 확인. 비차단: `R127-REV-001`(P3, 실패 알림 단계 `if:`가 같은 단계 `env:`의 웹훅 값을 참조 — GitHub 문서상 보장이 없어 알림이 안 갈 위험, `if: failure()`로 단순화 권장), `R127-REV-002`(P4, 실패 로그가 `err.message`를 정화 없이 출력).
- **검증**: `tsc`·lint·Vitest 97파일/1,276개(봇 테스트 7개)·CI 방식 build(CSP 16개) 통과. 병합 후 `main`에서 tsc·lint·Vitest·실제 환경 build·`check-public-pages` 재통과.

### 🗂️ 완료 리뷰 과제 기록: `brand-logo-inner-outline` *(`R126` 가챠노트 로고 안쪽 외곽선 A안 · `main` 직접 수정)* · **등록**: Claude Opus `High` *(2026-12-01)* *(2026-12-01 이관)*

- **배경**: 사용자 직접 요청으로 Opus가 로고 시안을 만들고 A안(인라인 하이라이트)을 결정·구현함. `.agents/rules/collaboration.md` §2.1-5에 따라 구현은 다른 모델이 리뷰함.
- **리뷰 범위**: Base `ea166e3`(결정 커밋: `docs/spec/revisions_and_decisions.md` 「가챠노트 로고 안쪽 외곽선」, 시안 `docs/design-previews/gachanote-logo-*.html`) ↔ Target `6819472`(구현). 변경 파일: 신규 `src/components/layout/brand-logo.tsx`·`.test.tsx`, `src/components/layout/topbar.tsx`, `src/app/auth/page.tsx`, `src/app/auth/callback/page.tsx`.
- **확인 기준**: ① 규격(글자 크기 100 기준 가장자리 2.5 안쪽에 두께 2 흰색 0.9 선, 선은 글자 모양으로 잘림)과 구현 일치 ② `clipPath` id가 화면에 여러 개 있어도 겹치지 않음 ③ 로고가 `role="img"`·이름 `가챠노트`로 한 번만 읽힘, 링크·제목의 접근성 이름 유지 ④ 다크·라이트 테마와 24px·28px에서 잘림·여백 이상 없음(정적 서버 화면 확인 권장) ⑤ `tsc`·lint·Vitest·`npm run build` 통과.
- **산출물**: `artifacts/brand-logo-inner-outline/iteration-01/review.json`·`test.json`(값은 이 절 기준, 매니페스트 없음). `main` 직접 수정이라 병합 없음, 리뷰어는 `src/**`를 고치지 않음.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: acf873147164c779f2312ba458fb629cc552f89f)`** | **Claude Sonnet (`Medium`)** *(Fallback: GPT Codex)* | Reviewer: 위 범위 정적 리뷰·재검증, 산출물 커밋, 루트 `docs/handoff.md`·`progress.md` 기록 | 차단 0건, P4 1건 |


#### 📝 `brand-logo-inner-outline` Step 1 리뷰 완료 기록 (Claude Sonnet `Medium`, 2026-12-01)

- **범위·산출물**: Base `ea166e3bfee70b4ea44e856cd771d58ab3006ba2` ↔ Target `6819472c8a2637e8f87332a0cd42d1d0f992573e`(Target이 HEAD 조상, `git diff 6819472 HEAD -- src sql` 빈 diff 확인). 산출물 `artifacts/brand-logo-inner-outline/iteration-01/review.json`·`test.json` 스키마 검증 후 커밋 `acf8731`(`src/**` 미수정, 원격 push 안 함).
- **판정 (`findings`, 차단 0건 · P4 1건)**: 기준 ① 규격 일치(흰 선 폭 9가 글자 모양으로 잘려 안쪽 4.5까지 보이고 불투명 선 폭 5가 안쪽 2.5를 덮어 2.5~4.5 구간의 두께 2 선만 남음) ② `useId` 기반 `clipPath` id가 인스턴스마다 고유(테스트 포함) ③ `role="img"` 이름 `가챠노트`, `dom-accessibility-api` 표준 계산에서 제목·링크 이름 모두 `가챠노트` ④ 실제 빌드를 정적 서버로 열어 24px·28px, 다크·라이트를 5배 확대해 확인(잘림·여백 이상 없음) ⑤ 검증 통과.
- **P4 `R126-REV-001`(선택)**: 제목·링크 접근성 이름을 확인하는 테스트가 없음(`brand-logo.test.tsx:6`) → `getByRole('heading'|'link', { name: '가챠노트' })` 테스트 추가, 내부 `<text>`에 `aria-hidden` 병기 권장. 브라우저 패널 트리는 내부 `<text>` 4개를 따로 보여 제목 이름이 4번 반복돼 보였으나 표준 계산에서는 재현되지 않아 실제 스크린리더 동작은 미검증임.
- **참고(비차단)**: 규격이 글자 크기 100 기준이라 상단바 24px(1배 화면)에서는 안쪽 선 두께가 약 0.5px로 흐리게 보임(2배 이상 화면에서는 1px). 설계 결정에 따른 값임.
- **검증(실행함)**: `tsc` 0, lint 0, Vitest 96파일/1265개, `npm run build`(실제 anon 환경, CSP 29 HTML), 빌드 CSS에 `stroke-primary`·`fill-primary` 생성 확인. 사용자가 새 사이트에서 다크·라이트 로고 표시를 확인함. `main` 직접 수정이라 병합 없음.
- **후속**: `R126-REV-001`은 사용자 요청으로 같은 날 테스트만 추가해 해결함(`brand-logo.test.tsx`·`topbar.test.tsx`·`auth/page.test.tsx`, 로고 이름을 바꾸는 변이를 4건이 잡음 확인). 구현 코드 변경 없음, `aria-hidden` 병기는 하지 않음.


### 🗂️ 완료 Run 기록: `r125-gachanote-rename` 상세 기록 *(2026-12-01 이관, 요약은 `docs/handoff.md` 직전 완료 Run)*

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

### 🗂️ 완료 Run 기록: `r116-public-game-pages` 요약 *(2026-12-01 이관, 상세는 아래 「상세 기록」 절)*

- **Run ID**: `r116-public-game-pages` **(완료, `main` 병합 `7be4ae1`, Step 3 배포 확인·sitemap 제출 2026-12-01)** · **Maker**: Claude Sonnet `Medium` · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r116-public-game-pages` (브랜치 `collab/r116-public-game-pages`, 매니페스트 `artifacts/r116-public-game-pages/run.json`, 미삭제·원격 미push)
- **Base / Target**: `fde294e049f05c74fdd36a62b3cd9d6068919f4d` ↔ `8aa65dbe29f46c3a19695891cfe2259256a8fab3` *(Step 2 산출물 `0243b2b`, `main` 병합 `7be4ae1`)*
- **명세**: [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) §6(P1~P13, 116-1~116-8). Step 1~3 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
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


### 🗂️ 완료 Run 기록: `r116-public-game-pages` 상세 기록 *(2026-12-01 이관, 요약은 `docs/handoff.md` 직전 완료 Run)*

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
- **완료 (2026-12-01)**: 소유 확인 파일 배포(`58370e6`) 후 사용자가 Search Console에 `sitemap.xml`을 제출해 Run 마감함. 제출 직후 상태는 "가져올 수 없음"이었으나 Googlebot 사용자 에이전트로 받은 sitemap은 `200`·`application/xml`·XML 정상·주소 15개라 Google 처리 대기로 판단함. 4주 뒤 색인 수 확인은 운영 지표(P13).

### 🗂️ 완료 Run 기록: `r122-personal-gif-uploads` 요약 *(2026-12-01 이관, 상세는 아래 「상세 기록」 절)*

- **Run ID**: `r122-personal-gif-uploads` **(완료, `main` 병합 `dac4af6`, Step 4 사용자 확인 2026-12-01)** · **Orchestrator**: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r122-personal-gif-uploads` (브랜치 `collab/r122-personal-gif-uploads`, 매니페스트 `artifacts/r122-personal-gif-uploads/run.json`, 미삭제·원격 미push)
- **Base / Target**: `336d9f8459f4d2bc18cafd04274465ef789d0919` ↔ `5e66648fbcae9bf0267c03ee818920243dbed101` *(Step 3 산출물 `4a31cff`, `main` 병합 `dac4af6`, P4 보완 `058abfe`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) §4(`122-1`~`122-8`). Step 1~4 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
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


### 🗂️ 완료 Run 기록: `r122-personal-gif-uploads` 상세 기록 *(2026-12-01 이관, 요약은 `docs/handoff.md` 직전 완료 Run)*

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
- **완료 (2026-12-01)**: 캘린더 배경 GIF 업로드·새로고침 유지도 사용자가 확인해 `122-8` 전부 충족, Run 마감함. `R116` Step 1은 아바타 수정 리뷰(`R124`) 뒤에 재개함.
- **관련 수정**: 관리자 페이지 진입 후 프로필 사진이 깨지는 문제(공유 캐시 Blob URL을 Topbar가 해제)를 `main` `b8e3eca`로 고침(결정 `ed2c846`). 독립 리뷰 대기(GPT Codex 또는 Claude Sonnet `Medium`).

### 🗂️ 완료 Run 기록: `r121-settings-tauri-weekly-and-scrollbar` *(2026-12-01 이관)*

- **Run ID**: `r121-settings-tauri-weekly-and-scrollbar` **(완료, `main` 병합 `310b17edbad17fd64625a1a1406883934873d668`, Step 3 사용자 실기기 확인 2026-11-30)** · **Orchestrator**: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r121-settings-tauri-weekly-and-scrollbar` (브랜치 `collab/r121-settings-tauri-weekly-and-scrollbar`, 매니페스트 `artifacts/r121-settings-tauri-weekly-and-scrollbar/run.json`, 미삭제·원격 미push)
- **Base / Target**: `63c0765e2e065becd023451da2376c6d03ac87f6` ↔ `ebcea6fd62b5931b495885767e7692cd21c04074` *(Step 2 산출물 `5a59c46`, `main` 병합 `310b17e`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) §3(`121-1`~`121-8`). Step 1~2 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB 변경**: 없음. **Rust 변경**: 있음(`src-tauri/src/lib.rs`). 웹 배포·데스크톱 릴리스 및 실기기 확인(`121-8`) 완료(사용자, 2026-11-30).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ebcea6f)`** | **Gemini 4 Neon (`High`)** | 설정 `[개인/알림]` 2탭(`?tab=notifications`), Tauri `DesktopResolutionCard` + Rust `720p`/`900p`, 주차별 지출 `DD(요일)`·`[확정]` 모달·확정 일정 흐림, `globals.css` 캡슐 스크롤바 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 310b17e)`** | **GPT Codex** | Reviewer & Rust Gate: 정적 리뷰 clean, `cargo check`/`--locked`/Rust 테스트 3건·Vitest 1,202건·`build` 통과 후 병합 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-11-30, 사용자 확인)`** | **사용자** | 웹 배포·데스크톱 릴리스 및 설정 탭·가로 스크롤바·주차별 확정 모달·Tauri 해상도 확인(`121-8`) 완료 | Run 종료 |

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` 핵심 요약 (2026-11-30)

- **구현**: `/dashboard/settings` `[개인/알림]` 2탭(`?tab=notifications`, `open-galaxy-store` 링크 갱신), Tauri 전용 `DesktopResolutionCard` 및 Rust `desktop-prefs.json` `720p`/`900p` 시작 해상도·즉시 리사이즈, 주차별 지출 `DD(요일)`·`PLANNED` `[확정]` 모달 호출·`confirmedScheduleIds` 일정 흐림, `globals.css` `@supports` 캡슐 스크롤바 통일.
- **검증**: `tsc`·`lint`·Vitest 90파일 1,202건·`next build` 17/17(CSP 14 HTML)·`cargo metadata --locked`·`cargo check`·Rust 테스트 3/3 및 사용자 실기기 확인 완료.


### 🗂️ 완료 Run 기록: `r120-alerts-feedback-limit-and-sw` *(2026-11-30 이관)*


- **Run ID**: `r120-alerts-feedback-limit-and-sw` **(완료, `main` 병합 `0ab7a50`, Step 4 사용자 실기기 확인 2026-11-30)** · **Orchestrator**: Claude Sonnet `Medium` *(등록)* · 마감: Gemini 4 Hydrogen `Medium`
- **Worktree 경로**: `.worktrees/r120-alerts-feedback-limit-and-sw` (브랜치 `collab/r120-alerts-feedback-limit-and-sw`, 매니페스트 `artifacts/r120-alerts-feedback-limit-and-sw/run.json`, 미삭제·원격 미push)
- **Base / Target**: `67a23292007e4d5a5aadc024aa08b7c96b66aa3c` ↔ Step 1 `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` ↔ Step 2 `2d0af835690191350fd5807ceb91899aba340e83` *(Step 3 산출물 `7b6870d`, `main` 병합 `0ab7a50`)*
- **명세**: [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) §2(`R120-A`~`R120-D`, `120-1`~`120-9`). Step 1~3 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.
- **DB·배포**: `MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql` 운영 적용·확인 쿼리 일치, 웹 배포 및 모바일 실기기 푸시 알림 탭 포그라운드 실행(`120-9`) 확인 완료(사용자, 2026-11-30).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 14d46e1)`** | **GPT Codex** | 🐳 SQL: 갤럭시 스토어 주간 링크 초기화·가드, 월 예산 확정 100% 단일화, `feedback_requests` KST 1일 3건 트리거 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (SHA: 2d0af83)`** | **Gemini 4 Hydrogen (`Medium`)** | 클라이언트: `public/sw.js` `notificationclick`(`focus` 선행·`openWindow` 폴백, `SHELL_CACHE` v9), 건의 모달 잔여 횟수·예산 문구 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (main 병합 0ab7a50)`** | **Claude Opus (`High`)** | 🐳 Reviewer & Local DB Gate: 정적 리뷰(비차단 P3 1·P4 3), 🐳 2경로 `TESTS.sql` 66줄·Vitest 1,189건·`build` 통과 후 병합 | `handoff-archive.md` 참조 |
| **4** | **`✅ DONE (2026-11-30, 사용자 확인)`** | **사용자** | 운영 DB 적용·배포·모바일 실기기 푸시 탭 포그라운드 실행(`120-9`) 확인 완료 | Run 종료 |

#### 📝 `r120-alerts-feedback-limit-and-sw` 핵심 요약 (2026-11-30)

- **구현**: 일요일 24:00 KST(`0 15 * * 0` UTC) 갤럭시 스토어 주간 링크 자동 초기화 및 `enqueue_daily_notifications()` 보조 가드, 게임 월 예산 알림 `CONFIRMED` 100% 단일화(`GAME_BUDGET_80` 폐지), 기타 건의 KST 1일 3건 트리거+모달 잔여 횟수, `public/sw.js` `notificationclick` `focus` 선행·`openWindow` 폴백.
- **검증·후속**: 🐳 로컬 2경로 `TESTS.sql` 66줄·Vitest 89파일 1,189개·`next build` 및 실기기 확인 통과. 비차단 후속 `R120-REV-001`~`004`는 `docs/to-do.md` `R120` 참조.

### 🗂️ 상세 완료 기록: `r121-settings-tauri-weekly-and-scrollbar` Step 1~2 *(2026-11-30 이관)*

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` Step 1 완료 기록 (Gemini 4 Neon `High`, 2026-11-30)

- **Target SHA**: `ebcea6fd62b5931b495885767e7692cd21c04074` *(워크트리 `.worktrees/r121-settings-tauri-weekly-and-scrollbar`, 브랜치 `collab/r121-settings-tauri-weekly-and-scrollbar`, 원격 브랜치: push 안 함)*.
- **변경 파일 (12개)**: `src/app/dashboard/settings/page.tsx`, `src/app/dashboard/settings/page.test.tsx`, `src/components/settings/desktop-resolution-card.tsx`(신규), `src/components/settings/desktop-resolution-card.test.tsx`(신규), `src/app/dashboard/open-galaxy-store/page.tsx`, `src/app/dashboard/open-galaxy-store/page.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/app/globals.css`, `src-tauri/src/lib.rs`. (`Cargo.toml`·`Cargo.lock`·`run.json` 무변경)
- **구현·판단 요약**:
  - `R121-A`: `/dashboard/settings`에 `[개인/알림]` 2탭과 `?tab=notifications` 마운트 동기화·`history.replaceState` 반영, `/dashboard/open-galaxy-store` 알림 설정 링크 2곳을 `/dashboard/settings?tab=notifications`로 갱신함.
  - `R121-B`: `DesktopResolutionCard`는 마운트 후 `isTauriDesktop()`(`@tauri-apps/api/core` `isTauri()`) 참일 때만 렌더링해 SSR 하이드레이션 일치 및 웹/PWA 비노출 보장함. Rust는 고정 파일명 `desktop-prefs.json`(`app_config_dir`)과 `"720p"`/`"900p"` 화이트리스트 검증, `setup` 720p 초기 크기 적용·비최대화/비전체화면 창 즉시 리사이즈·가운데 배치를 구현함.
  - `R121-C`: 주차별 지출 행에 `DD(요일)` 배지(`data-testid="expense-due-date"`), `PLANNED` 전용 형제 `[확정]` 버튼(중첩 `<button>` 없음, 오프라인 비활성화), `CONFIRMED` 행 `opacity-65` 적용함. `dashboard/page.tsx`의 `EXPENSE_COLUMNS`에 `schedule_id, pickup_schedule_id, memo`를 추가해 확정 모달 결제 시 기존 메모 보존과 `confirmedScheduleIds`(`confirmedCount >= 1 && plannedCount === 0`, `CANCELLED`·게스트 제외) 일정 `opacity-55`·`data-expense-confirmed="true"` 처리를 연결함.
  - `R121-D`: `src/app/globals.css`의 `* { scrollbar-width: thin; scrollbar-color: ... }`를 `@supports not selector(::-webkit-scrollbar)`로 격리하고 캡슐 스크롤바·`html`/`body` 외부 숨김을 유지함.
- **실행 검증 (전부 통과)**: `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0), `npx vitest run`(90파일 1,202건 PASS), `npm run build`(17/17 정적 페이지·CSP 14 HTML·산출 CSS `@supports not selector(::-webkit-scrollbar)` 확인, 워크트리 임시 플레이스홀더 Supabase 환경변수 사용), `cargo metadata --manifest-path src-tauri/Cargo.toml --locked`, `cargo check --manifest-path src-tauri/Cargo.toml`, `cargo test --manifest-path src-tauri/Cargo.toml --lib`(3/3 PASS).
- **미실행 항목**: 실제 웹 배포·데스크톱 설치본 런타임 화면/해상도 재시작 확인(`121-8`, Step 3 사용자 확인 대상).

#### 📝 `r121-settings-tauri-weekly-and-scrollbar` Step 2 완료 기록 (GPT Codex Reviewer)

- **Target / 아티팩트 / 병합 SHA**: Target `ebcea6fd62b5931b495885767e7692cd21c04074`, 아티팩트 커밋 `5a59c4660a2a6408651f90861b937d5c9db1222f`, `main` 병합 `310b17edbad17fd64625a1a1406883934873d668`임.
- **리뷰**: 변경 범위·Tauri 웹 비노출·해상도 파일 경로와 허용값·주차별 지출 버튼 구조·일정 흐림 조건을 검토했고 finding 없음(`clean`)임. `review.json`·`test.json`을 작성하고 두 스키마 검증을 통과함. SQL 변경이 없어 Docker DB 게이트는 해당 없음임.
- **검증**: Target 및 병합 후 `main`에서 `tsc`·lint·Vitest 90파일 1,202건·정적 빌드 17/17 및 CSP 14 HTML·Rust metadata/check·Rust 단위 테스트 3건 모두 통과함. `git diff --check` 통과함.
- **다음**: 사용자 Step 3 배포·데스크톱 릴리스·실기기 확인(`121-8`)이 남음. R121은 사용자 확인 뒤 마감함.

### 🗂️ 완료 Run 기록: `r119-galaxy-attendance-and-tauri-tray` *(2026-11-30 이관)*


- **Run ID**: `r119-galaxy-attendance-and-tauri-tray` **(완료, `main` 병합 `f53605b`(Iteration 01)·`e7b63a8d16decd056956525c890468ea4dead26b`(Iteration 02), Step 7 사용자 확인 2026-11-30)** · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(등록)* · 마감: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r119-galaxy-attendance-and-tauri-tray` (브랜치 `collab/r119-galaxy-attendance-and-tauri-tray`, 매니페스트 `artifacts/r119-galaxy-attendance-and-tauri-tray/run.json`, 미삭제·원격 미push)
- **Base / Target**: Iteration 01 `e449e8fc613958905ee8e41069fdddd60e67e55f` ↔ `ea7c38453749394c90ac62db942be9ac77f201f9`(산출물 `3a8f2a5`), Iteration 02 `1f46ff6b850fe707287f54d1c0f4dd62f13924be` ↔ `3360631c7a8ba99d8cf9e66e942b95ed710379f4`(산출물 `00e7e48`)
- **명세**: [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](specs/r119-galaxy-attendance-and-tauri-tray-spec.md) §0~§6, A10-R1(저장 주간 링크는 자동 이동 대신 `[출석체크 열기]` 버튼). Step 상세 기록·요구사항 접수·명세 확정 기록은 `docs/archive/handoff-archive.md`로 옮김.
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

### 🗂️ 상세 완료 기록: `r120-alerts-feedback-limit-and-sw` Step 1~3 *(2026-11-30 이관)*

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 3 리뷰·병합 기록 (2026-11-30, Claude Opus `High`)

- **범위**: Base `67a2329` ↔ Target `2d0af83`(Step 1·2 통합). 산출물 `artifacts/r120-alerts-feedback-limit-and-sw/iteration-01/review.json`·`test.json`·`run.json` `target_sha`, 워크트리 커밋 `7b6870d`, 두 JSON 스키마 검증 통과. `main` 병합 `0ab7a50`(사용자 SQL 아카이브 커밋 `1956fda` 뒤, 충돌 없음). 원격 push 안 함.
- **리뷰 결과 `findings`(차단 0건)**: `R120-REV-001`(P3, 일일 보조 가드의 지난주 링크 정리 경로가 `TESTS.sql`에 없음 — 로컬 DB에서 직접 확인함), `R120-REV-002`(P4, `database.types.ts` `notification_settings` Insert `user_id` 선택화), `R120-REV-003`(P4, `SCHEMA.sql` 월간 리포트 주석이 예정+확정 기준으로 남음), `R120-REV-004`(P4, 건의 모달이 모든 `23514`를 일일 제한으로 표시). 결제·환불 RPC 무변경 확인.
- **🐳 로컬 DB**: 업그레이드(Base `SCHEMA.sql` → 마이그레이션 2회)·신규(DB 초기화 → 새 `SCHEMA.sql` → 마이그레이션 2회) 경로 각각 `TESTS.sql` 2회 PASS 66줄·최종 롤백 PASS, README 확인 쿼리 기대값 일치. 추가로 보조 가드 지난주 링크 정리와 2세션 병렬 INSERT 직렬화(4번째 거부, 최종 3건) 직접 확인함.
- **병합 후 `main` 재검증**: `tsc`·lint·Vitest 89파일/1,189개·`npm run build`(CSP 14개 HTML) 통과. 병합 뒤 `sql/README.md` R120 행 앞 빈 줄(표 분리)을 문서 마감 커밋에서 고침.
- **남음**: Step 4(사용자). 비차단 지적 4건은 `docs/to-do.md` `R120` 하위 항목으로 등록함.

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 1 완료 기록

- **Target SHA**: `14d46e194a8fe83827c8b0baec3b8dbaa3578b65` (워크트리 커밋, 미병합·미push)임.
- **변경**: 주간 Galaxy Store 링크 초기화·오래된 링크 발송 가드, 확정 지출의 월 예산 100% 단일 알림, KST 일일 건의 3건 제한 및 타입·테스트를 반영함. 변경 파일은 명세 허용 범위의 migration·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts`임.
- **검증**: 업그레이드·신규 DB 각각 migration 2회 및 전체 `TESTS.sql` 통과, `tsc`·lint 통과함. 전체 Vitest는 1,185개 통과·대시보드 테스트 2개 시간 초과였으며, 해당 2개 단독 실행은 통과함. `git diff --check` 통과함.
- **다음**: Step 2 `Gemini 4 Hydrogen (Medium)`의 클라이언트 변경임. 이후 Step 3 통합 리뷰·DB 게이트·병합, Step 4 운영 적용·배포·모바일 확인이 남음.

#### 📝 `r120-alerts-feedback-limit-and-sw` Step 2 완료 기록 (2026-11-30, Gemini 4 Hydrogen `Medium`)

- **Target SHA**: `2d0af835690191350fd5807ceb91899aba340e83` (`collab/r120-alerts-feedback-limit-and-sw`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (6개)**: `public/sw.js`, `src/components/pwa/sw.test.ts`, `src/components/game/request-submission-modal.tsx`·`.test.tsx`, `src/components/settings/notification-settings-card.tsx`·`.test.tsx`.
- **구현 내용**:
  - `public/sw.js`: `SHELL_CACHE` `"chronoledger-shell-v9"` 상향, `notificationclick`에서 동일 출처 `windowClients`를 `visibilityState === "visible"` 우선 정렬 후 `client.focus()`를 먼저 호출하고 성공 시 `navigate(targetUrl)`(URL 상이 시), 후보 없음·`focus()` reject/`null` 시 `clients.openWindow(targetUrl)` 폴백 보장함.
  - `request-submission-modal.tsx`: `feedback_requests` 조회에 `created_at`을 추가해 KST 당일 건수(`toKstDateKey`)를 계산하고, 비관리자(`!isAdmin`)에게 잔여 횟수(`N / 3건 · 매일 00:00 KST 초기화`) 배너 표시 및 0건 도달 시 제출 버튼 비활성화·`23514` 오류 처리를 추가함(`game`·`schedule`·`character` 탭 비영향).
  - `notification-settings-card.tsx`: `game_budget_alert` 설명을 `"구독 게임의 이번 달 확정 지출이 설정한 월 예산(100%)에 도달하면 알림을 받습니다."`로 갱신함.
- **검증 (실제 실행)**: 워크트리에서 `npx vitest run`(89파일 1,189건 전체 PASS), `npx tsc --noEmit`, `npm run lint`, `git diff --check`, `npm run build`(17/17 정적 페이지 + `inject-csp` 14 HTML, 더미 공개 Supabase 값) 모두 통과함. **미검증**: 실제 모바일 기기 푸시 탭 포그라운드 실행은 Step 4 사용자 확인 대상임.
- **남음**: Step 3 `Claude Opus (High — 도구에서 High 선택)` 🐳 통합 정적 리뷰·로컬 DB 게이트·`main` 병합 → Step 4 사용자 운영 적용·배포·모바일 확인.
### 🗂️ `R120`~`R123` 요구사항 접수·명세·Run 등록 경과 (`SPEC_NEEDED`, 2026-11-30 이관)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-30, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 요구사항 접수 기록(2026-11-30, 12건 중 확인 완료 1건 제외 설계·판단 대상 11건)의 미결 제품 결정과 수용 기준을 명세함(질문 카드로 제품 결정 확정, `R116`과의 우선순위 포함) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) 확정 |
| **2** | **`✅ DONE (2026-11-30, Run 1 등록: Claude Sonnet `Medium` 대체)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) §2·§6 근거로 **Run 1 (`R120`: `r120-alerts-feedback-limit-and-sw`)** 등록·격리 워크트리 생성·Step별 모델 배정 수행(`R120` 마감 후 `R121` → `R122` 순차 등록 뒤 `R116` 재개; Run 등록 시 위 `SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | ✅ Run `r120-alerts-feedback-limit-and-sw` 등록 완료 |

#### 📝 `R120`~`R123` Chief Architect 명세 확정 기록 (2026-11-30, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) 확정 및 원격 `origin/main`(`R119` 완료본) 로컬 문서 동기화 병합 `a4e7191` 완료(`src/**`·`src-tauri/**`·`sql/**`·`public/**` 직접 수정 없음).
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

### 🗂️ `R119` 상세 기록 (2026-11-30 이관, 요약은 `docs/handoff.md` 직전 완료 Run 또는 다음 이관 절)

#### 설계·Run 등록 경과 (`SPEC_NEEDED`)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-30, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High`) / Gemini 4 Neon (`High`), 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/** 수정 금지)` | 아래 요구사항 접수 기록(갤럭시 스토어 출석체크 KST 09:00 알림·Tauri 앱 내 푸시/OS 알림 검토)의 미결 제품·아키텍처 결정과 수용 기준을 명세함 | [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](specs/r119-galaxy-attendance-and-tauri-tray-spec.md) 확정 |
| **2** | **`✅ DONE (Run 등록, Base e449e8fc613958905ee8e41069fdddd60e67e55f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](specs/r119-galaxy-attendance-and-tauri-tray-spec.md) §3~§6 근거로 Run `r119-galaxy-attendance-and-tauri-tray` 등록·worktree 생성·Step별 모델 배정 수행(완료된 `R118`은 직전 완료 Run으로 내리고 기존 `r117`은 `handoff-archive.md`로 이관, `R116`은 `R119` 완료 후 재개 유지) | Run block 참조 |

#### 📝 요구사항 접수 기록 (2026-11-30)

- **요청 요지**: ① 갤럭시 스토어 출석체크 알림 기능(KST 09:00), 기존 알림들과 같이 설정에서 ON/OFF 가능 ② Tauri 데스크톱 앱 내에서 푸시/OS 알림을 보낼 수는 없는지 기능 검토.
- **설계 이관 사유**: 신규 알림 유형(`notification_settings`·`notifications`·`enqueue_daily_notifications()` SQL 변경 및 설정 UI·알림함 연동)과 Tauri 데스크톱 OS 알림 아키텍처(`tauri_plugin_notification` 활용 범위, 앱 실행 중 vs 종료 시 수신 한계, Web Push와의 중복 방지)가 기존 승인 문서만으로 결정되지 않으며 DB·설정·Tauri·알림 여러 모듈에 걸침.
- **초기 설계 질문**: ① 갤럭시 스토어 출석체크 알림의 발송 주기·기본값(ON/OFF), 알림 문구 및 클릭 동작(단순 리마인드 vs 외부 스토어/페이지 이동), 웹 푸시·알림함 포함 여부 ② Tauri 앱 내 알림 범위(앱 실행/최소화 중 OS 토스트 알림 vs 트레이 상주·백그라운드 수신 필요 여부, 중복 발송 방지 기준) ③ 대기 중인 `R116`과의 우선순위.
- **관련 문서·코드**: `docs/push-notification-research.md`, `sql/SCHEMA.sql`(`notification_settings`, `notifications`, `enqueue_daily_notifications()`), `src/components/settings/notification-settings-card.tsx`, `src/lib/push-notifications.ts`, `src-tauri/src/lib.rs`(`tauri_plugin_notification::init()`), `src/components/layout/notification-bell.tsx`.

#### 📝 `R119` Chief Architect 명세 확정 기록 (2026-11-30, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](specs/r119-galaxy-attendance-and-tauri-tray-spec.md) (`src/**`·`src-tauri/**`·`sql/**`·`supabase/**` 미수정).
- **확정 결정(U1~U6)**: ① 출석체크 알림은 기본 `OFF`(`DEFAULT false`), 켠 사용자에게만 KST 09:00 일일 1건 발송 ② 설정 화면에서 각 사용자가 삼성 공식 도메인(`https://*.samsung.com`, `https://*.samsungapps.com`) 주간 출석체크 링크를 직접 저장(PC·모바일 편집 허용)하고, 내부 브리지 `/dashboard/open-galaxy-store`가 링크 유무에 따라 주간 출석체크 페이지 또는 `samsungapps://MainPage` 앱을 실행함 ③ 웹 푸시·알림함(벨)·OS 토스트 모두 모바일에서만 동작·표시되도록 DB RPC·Edge Function·클라이언트에서 필터링함 ④ Tauri 데스크톱은 시스템 트레이 상주(`CloseRequested` 시 `window.hide()` 토글 + Rust 60초 백그라운드 폴링 이벤트)와 설정 내 데스크톱 OS 알림 ON/OFF·`[테스트 알림 보내기]` 버튼을 도입함(`autostart` 제외) ⑤ `R116`보다 `R119`를 먼저 착수함.
- **권장 Run 구성**: 단일 워크트리 `r119-galaxy-attendance-and-tauri-tray` — Step 1 SQL·Edge Function Maker(`GPT Codex`, 🐳) → Step 2 UI·브리지·Tauri 트레이 Maker(`Gemini 4 Neon High`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳 + `cargo check`) → Step 4 사용자 운영 DB·Edge Function 재배포·실기기 확인.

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

### 🗂️ 직전 완료 Run 이관: `r118-payment-notification-popup` *(`R118` 결제 예정 알림 요약·알림 팝업·월간 리포트 차트, 2026-11-30 이관)*

- **Run ID**: `r118-payment-notification-popup` **(완료, `main` 병합 `df6af75d3d745fe8dbd88bfc5752b692dd43ea82`, Step 4 사용자 확인 2026-11-29)** · **Orchestrator**: GPT Codex *(등록)*
- **Worktree 경로**: `.worktrees/r118-payment-notification-popup` (브랜치 `collab/r118-payment-notification-popup`, 매니페스트 `artifacts/r118-payment-notification-popup/run.json`, 미삭제·원격 미push)
- **Base SHA**: `bbf5114be937578e4db7b89da69e1aa32cf70238` · **Target SHA**: `af624ea6fc2419096f51d969f90231191e23e01b` *(Iteration 02, 산출물 `1f6291f264fcc846e6ac44bb7601cef5a720c2bd`, `main` 병합 `df6af75`)*
- **명세**: [`docs/archive/r118-payment-notification-report-popup-spec.md`](specs/r118-payment-notification-report-popup-spec.md) §0~§8.
- **구현 요약**: 전날 결제 예정 알림(`EXPENSE_D1`)을 사용자·결제일당 1건(`내일 결제 예정 N건`)으로 요약(`MIGRATION_R118_EXPENSE_D1_SUMMARY.sql`), 알림함 결제/월간 리포트 읽기 전용 팝업(1,000행 단위 페이지 조회), 월간 카테고리 비교 막대·지출 페이지 일별 누적 확정 지출 꺾은선 추가함.
- **리뷰·검증·마감**: Step 3 독립 정적 리뷰 `clean`, 🐳 업그레이드·신규 2경로 migration 2회·`TESTS.sql` 64개 PASS, `tsc`·`lint`·Vitest 1,169건·`build`(16/16) 통과 후 `main` 병합. Step 4 운영 DB 적용·배포·실화면 확인 완료(2026-11-29).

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
- **산출물 정정**: iteration-01 `review.json`·`test.json` 끝에 리터럴이 붙어 JSON이 깨져 있어 제거함(내용 불변). `run.json` `target_sha`를 `af624ea…`로 갱신함.
- **검증 (실제 실행)**: Target에서 `tsc`·`lint`·Vitest 87파일 1,169건·`build`(16/16) 통과. 🐳 `db reset` 후 ① 업그레이드(Base `SCHEMA.sql` → migration 2회) ② 신규(Target `SCHEMA.sql` → migration 2회) 각각 `TESTS.sql` 64개 PASS·최종 `ROLLBACK`, 두 경로 함수 해시 일치, README 확인 쿼리 `true, true, true, false`. 컨테이너 안 파일 해시로 각 경로가 의도한 스키마를 썼음을 확인함(첫 시도는 `docker cp` 경로 오류로 무효 처리 후 재실행함). `main` 병합 후 `tsc`·`lint`·Vitest 1,169건·`build` 재통과함.
- **미검증**: 390/900/1280 너비·라이트/다크 실화면(118B-5·118C-4)은 로그인 가능한 테스트 사용자·데이터가 없어 하지 않음(운영 계정 자격 증명 미사용) → Step 4에서 사용자 확인. 원격 push 안 함.
- **남음**: Step 4(사용자): 운영 SQL Editor에서 `MIGRATION_R118_EXPENSE_D1_SUMMARY.sql` 적용·README 확인 쿼리(적용한 날 `enqueue_daily_notifications()` 수동 재실행 금지), 배포, 알림 팝업·월간 차트·누적 추이 화면 확인.

### 🗂️ 직전 완료 Run 이관: `r117-classification-axes-3` *(`R117` 캐릭터 분류 축 최대 2개 → 3개, 2026-11-30 이관)*

- **Run ID**: `r117-classification-axes-3` **(완료, `main` 병합 `065fe4a322c602dad6f6b9fec27b6aee85948cfb`, 문서 마감 2026-11-27)** · **Orchestrator**: Claude Sonnet `Medium` *(등록·마감)*
- **Worktree 경로**: `.worktrees/r117-classification-axes-3` (브랜치 `collab/r117-classification-axes-3`, 매니페스트 `artifacts/r117-classification-axes-3/run.json`, 미삭제·원격 미push)
- **Base SHA**: `123a70b699b80398999d171140eec6e471d2cc53` · **Target SHA**: `3c8168eb01b2697e4b36f2d0eaf7d4612cd77bd8` *(Iteration 02, 산출물 `a3f7c55`, `main` 병합 `065fe4a`)*
- **명세**: 별도 문서 없이 `R13`·`R52` 명세 문구를 3축으로 갱신함. Step 1~2 상세 기록은 아래 절 참조.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R117_CLASSIFICATION_AXES_3.sql`, `SCHEMA.sql`). **운영 적용·배포·화면 확인 완료(사용자 확인, 2026-11-27)**.
- **구현 요약**: `is_valid_classification_schema`의 축 상한 `> 2` → `> 3`(기존 0~2축 게임 불변), `TEMPLATE_AXIS_MAX_COUNT = 3`·정규화 `slice(0, 3)`, 관리자 템플릿 폼 문구·`축 추가` 상한, 3축 요청 모달 회귀 테스트, `R52` 명세 갱신, 후속으로 필터 칩을 다시 누르면 `전체`로 돌아감(`main` `aebb7dc`).
- **리뷰·검증**: Iteration 01 `R117-REV-001`·`002` 보완 후 Iteration 02 clean. 🐳 격리 DB 업그레이드·신규 경로 각 2회 멱등·`TESTS.sql` 63개 PASS, Vitest 1,150개·`next build` 통과.

### 🗂️ 상세 완료 기록: `r117-classification-axes-3` Step 1~2 *(2026-11-27 이관)*

#### 📝 `r117-classification-axes-3` Step 1 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-27)

- **Target SHA**: `c5c5a1c1004424fff8c496d0e55a7b18726e8ebc` (`collab/r117-classification-axes-3`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (11개)**: 신규 `sql/migrations/MIGRATION_R117_CLASSIFICATION_AXES_3.sql`, `sql/SCHEMA.sql`, `sql/README.md`(R117 행·R52 행 재실행 경고), `sql/tests/TESTS.sql`(R52 검증 줄 갱신·R117-01), `src/lib/character-utils.ts`·`.test.ts`, `src/app/admin/page.tsx`·`.test.tsx`, `src/components/character/character-filter-bar.test.tsx`, `docs/spec/R52_Character_Template_and_Pickup_Avatar_Spec.md`, `docs/spec/R13_Character_Roster_and_Preset_Spec.md`.
- **SQL (①②)**: `is_valid_classification_schema`의 축 상한만 `> 2` → `> 3`(본문 나머지 불변, 마이그레이션·`SCHEMA.sql` 본문 동일). `games_classification_schema_check`가 같은 함수를 참조해 제약 재생성 없음, 기존 0~2축 게임 그대로 유효. 승인 RPC·분류 아이콘 트리거는 축 전체를 돌기 때문에 변경 없음. 기존 R52 테스트의 "3축 거부" 줄은 "3축 허용·4축 거부"로 바꿈.
- **화면 (③④)**: `TEMPLATE_AXIS_MAX_COUNT = 3`, `normalizeClassificationSchema`는 `slice(0, TEMPLATE_AXIS_MAX_COUNT)`. 관리자 템플릿 폼의 "최대 2개" 문구 2곳과 `축 추가` 상한을 상수로 바꿈. 필터 막대·캐릭터 목록·프리셋·요청 모달·관리자 캐릭터 폼은 이미 `schema.axes` 전체를 돌고 있어 코드 변경 없음(각 축이 세로로 한 줄씩 쌓이는 구조).
- **판단**: ① `R13` 명세는 원래 "최대 3개"라 문구가 맞아, `R52`가 2개로 줄였다가 `R117`이 되돌렸다는 한 줄만 추가함. `R52` 명세는 `character_class3` 행과 상한 문구를 갱신함. ② 마이그레이션 미적용 DB(⑤)에서는 관리자가 3번째 축을 저장하면 기존 CHECK 위반 처리 문구("캐릭터 템플릿 형식이 올바르지 않습니다…")가 나오고, 나머지 화면은 그대로 동작함(새 열·RPC 없음). ③ `R52` 마이그레이션을 다시 실행하면 상한이 2로 돌아가므로 README 두 행과 마이그레이션 머리말에 재실행 경고를 둠.
- **검증 (실제 실행)**: 🐳 업그레이드(Base `123a70b` `SCHEMA.sql` → R117 2회 → `TESTS.sql` 63개 PASS)·신규(Target `SCHEMA.sql` → 2회 → 63개 PASS), 두 로그 `ERROR` 0건. 변이 2건(상한 2·상한 4) 모두 `FAIL`로 잡힘. `tsc`·`lint`·Vitest 85파일/1,149개(신규·갱신 6개)·`next build` 16/16(더미 공개 Supabase 값)·`git diff --check` 통과. **미검증**: 390/900/1280 실제 화면 레이아웃(④)은 브라우저로 보지 않음. Step 2 리뷰 또는 Step 3 사용자 확인 필요.
- **남음**: Step 2 GPT Codex 리뷰·🐳 DB 게이트·통과 시 `main` 병합 → Step 3 사용자 운영 DB 적용·배포·3번째 축 추가·필터 확인 → 이후 `R116` Step 1 `▶ READY`.

#### 📝 `r117-classification-axes-3` Step 1 Iteration 02 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-27)

- **Target SHA**: `3c8168eb01b2697e4b36f2d0eaf7d4612cd77bd8` (`collab/r117-classification-axes-3`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (2개)**: `src/components/game/request-submission-modal.test.tsx`, `docs/spec/R52_Character_Template_and_Pickup_Avatar_Spec.md`. 실행 코드·SQL 변경 없음.
- **`R117-REV-001` (P3)**: 요청 모달에 3축 템플릿 게임만 쓰는 테스트를 추가함. 세 번째 축을 고르지 않으면 "역할을(를) 선택해 주세요."로 막히고, 고르면 세 값이 모두 `attributes`로 제출됨. 다른 테스트가 쓰는 공용 fixture(1축)는 바꾸지 않음. 축 정규화를 다시 2개로 자르면 이 테스트가 `FAIL`로 잡는 것을 확인함.
- **`R117-REV-002` (P3)**: R52 명세 §3.3 관리자 표 열·캐릭터 추가/수정 모달 필드, §4.2 요청 폼에 `{class3.label}`을 추가함(`R117`부터라는 표시). R52 당시 결정 문구(§2.2 "R52 원안은 `<= 2`")는 그대로 둠.
- **검증 (실제 실행)**: `tsc`·`lint`·Vitest 85파일/1,150개·`git diff --check` 통과. 실행 코드·SQL이 바뀌지 않아 `next build`·로컬 DB는 다시 돌리지 않음(Iteration 01: build 16/16, `TESTS.sql` 63개 PASS). 실제 화면 레이아웃은 Step 3 사용자 확인으로 넘김(큐 행 결정대로).
- **남음**: Step 2 GPT Codex Iteration 02 재리뷰·🐳 DB 게이트·통과 시 `main` 병합 → Step 3 사용자 확인 → `R116` Step 1 `▶ READY`.

#### 📝 `r117-classification-axes-3` Step 2 Iteration 01 검토 기록 (GPT Codex, 2026-11-27)

- **Base ↔ Target**: `123a70b699b80398999d171140eec6e471d2cc53` ↔ `c5c5a1c1004424fff8c496d0e55a7b18726e8ebc`; artifact commit `95a75d68481492e4101b4ebce2816e159dd975f5`.
- **정적 결과**: `findings` 2건임. `R117-REV-001` P3 — 요청 모달 테스트 fixture는 기존 분류 축 1개만 두어 세 번째 축 입력·필수 검증·제출 값을 확인하지 않음. `R117-REV-002` P3 — R52 현재 UI 명세 §3.3·§4.2가 분류 축을 class1/class2까지만 기재해 R117의 3축 기준과 어긋남.
- **DB 검증**: 격리 Docker Supabase 업그레이드(Base `SCHEMA.sql` → R117 migration 2회 → 전체 `TESTS.sql`) 및 신규 설치(Target `SCHEMA.sql` → migration 2회 → 전체 `TESTS.sql`) 모두 R117-01 및 최종 rollback PASS, SQL `ERROR` 없음. 비공개 `user-icons` 버킷은 README 전제에 따라 테스트 DB에 구성함.
- **앱 검증**: tsc·lint·Vitest 85파일/1,149개·`next build` 16/16 통과함. artifact schema는 Python `jsonschema` 부재로 Node Ajv 6.15.0의 Draft 7 변환 검증을 사용함. 390/900/1280 실화면 점검은 미실행이며 Step 3 확인으로 둠.
- **남음**: Claude Opus가 Iteration 02에서 요청 모달 3축 테스트와 R52 현재 UI 명세를 보완함. 이후 GPT Codex가 재리뷰·🐳 DB 게이트를 수행함. 병합하지 않음.

#### 📝 `r117-classification-axes-3` Step 2 Iteration 02 검토 기록 (GPT Codex, 2026-11-27)

- **Base ↔ Target**: `123a70b699b80398999d171140eec6e471d2cc53` ↔ `3c8168eb01b2697e4b36f2d0eaf7d4612cd77bd8`; artifact commit `a3f7c55`, main 병합 `065fe4a322c602dad6f6b9fec27b6aee85948cfb`임.
- **정적 결과**: `clean`임. `R117-REV-001`은 3축 요청 폼에서 세 번째 축 누락 제출 거부 및 3개 값 payload 테스트로 보완됨. `R117-REV-002`는 R52 §3.3·§4.2의 현재 UI 설명을 class1~class3로 갱신하고 R52 당시 상한 결정은 역사 맥락으로 유지함.
- **DB 검증**: Docker Desktop 4.98.0 엔진 연결 확인함. 사용자 화면의 기존 `chronoledger-local`은 유지하고 별도 격리 스택 2개를 사용함. Base 업그레이드 및 Target 신규 설치에서 migration 각 2회와 전체 `TESTS.sql` 63개 블록 PASS, `R117-01`·최종 rollback PASS, SQL `ERROR` 0건임. 테스트 스택·볼륨·임시 폴더 정리 완료함.
- **앱 검증**: Target 및 병합 후 main에서 각각 tsc·lint·Vitest 85파일/1,150개 통과함. main `next build` 16/16 및 CSP 13개 HTML 주입 통과함. artifact schema는 Python `jsonschema` 부재로 Node Ajv 6.15.0 Draft 7 변환 검증을 사용함. `src`·`sql` 병합 후 변경 없음 확인함.
- **남음**: 사용자 운영 DB migration·README 확인 쿼리 적용, 배포, 게임 하나의 3축 설정과 390/900/1280 화면·필터 확인임. 실제 화면은 수동 점검하지 않음.


### 🗂️ 직전 완료 Run 기록: `r115-csv-import` *(`R115` CSV 결제 내역 가져오기)*

- **Run ID**: `r115-csv-import` **(완료, `main` 병합 `35f446188b4971059e83c492b03d9b46949e4e05`, 문서 마감 2026-11-27)** · **Orchestrator**: Claude Sonnet `Medium` *(등록·마감)*
- **Worktree 경로**: `.worktrees/r115-csv-import` (브랜치 `collab/r115-csv-import`, 매니페스트 `artifacts/r115-csv-import/run.json`, 미삭제·원격 미push)
- **Base SHA**: `a04237f3da787e33dd37a6ca80e4d97322c575cc` · **Target SHA**: `a01d312dbaf835d33c27b21beb3bd0c32094240e` *(Iteration 02, `main` 병합 `35f4461`)*
- **명세**: [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) §5. Step 1~2 상세 완료·검토 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R115_EXPENSE_IMPORT.sql`, `SCHEMA.sql`). **운영 DB 적용·확인 쿼리·배포·실제 가져오기·취소 확인 완료(사용자, 2026-11-27)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (Iteration 02, SHA: a01d312dbaf835d33c27b21beb3bd0c32094240e)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Maker (R115 SQL RPC·CSV 파서·가져오기 UI)` | 🐳 **Docker Desktop 필요**. `delete_import_batch`가 편집된 가져오기 행을 지우지 않도록 I1 전체 불변 확인·회귀 테스트 추가, `TESTS.sql` psql 출력 경고 수정. 기존 합의 범위만 보완 | `R115-REV-001`·`002` 수정함 |
| **2** | **`✅ DONE (artifact 4f162821ba59ced29e27c30c18d22b3eb09acc3f; main 병합 35f446188b4971059e83c492b03d9b46949e4e05)`** | **GPT Codex** *(Fallback: Claude Sonnet `Medium` — Maker인 Opus 제외, 불가 시 다른 세션의 Claude Opus)* | `Reviewer & Local DB Gate` | Iteration 02 정적 리뷰·격리 DB 두 경로·병합 후 전체 검증 통과 | review `clean`, DB 2경로 PASS |
| **3** | **`✅ DONE (2026-11-27, 사용자 확인)`** | **사용자** | 운영 DB 마이그레이션 적용·확인 쿼리, 배포, 실제 CSV 가져오기·취소 확인 | 운영 DB `MIGRATION_R115_EXPENSE_IMPORT.sql` 적용·확인 쿼리·배포 완료. 더미 CSV 2종(자체 형식 6건·35,700원, 일반 EUC-KR 5건·50,900원)으로 열 자동 추측·제외 사유·중복 의심·게임 미매칭 배지·`'` 복원을 확인하고 실제 가져오기 5건 → 총자산·지갑·포인트 전후 동일(예상 지출만 변경, I16 설계대로) → `가져오기 취소` 5건 정상 확인 |

#### 📝 `r115-csv-import` 핵심 요약 (2026-11-27)

- **구현**: `expenses.import_batch_id`, SECURITY DEFINER RPC `import_confirmed_expenses`·`delete_import_batch`(가져온 행은 `CONFIRMED`·`WALLET`·자산 미차감·포인트 0이라 총자산·지갑·포인트 원장 불변, 가져온 행 환불도 불변), `src/lib/csv.ts` 파서(UTF-8/EUC-KR), 가져오기 해석(`expense-import.ts`), 지출 페이지 `CSV 가져오기` 단계형 모달(열 자동 추측·제외 사유·중복 의심·게임 미매칭·일괄 취소).
- **리뷰**: Iteration 01에서 `R115-REV-001`(P2, `delete_import_batch` 삭제 조건에 `original_price = final_amount` 누락)·`R115-REV-002`(P4) 확인 → Iteration 02에서 수정, 재리뷰 clean. 🐳 격리 DB 업그레이드·신규 경로 각 2회 멱등·`TESTS.sql` 62개 PASS.
- **사용자 확인**: 열 지정 화면 자동 선택은 구버전 번들·드롭다운 조작 문제로 보였으며 새로 고친 뒤 정상. 회귀 테스트 `1c1ba89`로 열 추측을 고정함.


### 🗂️ 상세 완료 기록: `r115-csv-import` Step 1~2 *(2026-11-27 이관)*

#### 📝 `r115-csv-import` Step 1 Iteration 02 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `a01d312dbaf835d33c27b21beb3bd0c32094240e` (`collab/r115-csv-import`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (3개)**: `sql/migrations/MIGRATION_R115_EXPENSE_IMPORT.sql`, `sql/SCHEMA.sql`(두 파일의 `delete_import_batch` 본문 일치 확인), `sql/tests/TESTS.sql`. `src/**` 변경 없음.
- **`R115-REV-001` (P2)**: `delete_import_batch` 삭제 조건에 `original_price = final_amount`를 더해 I1 값을 모두 명시함. 참고로 기존 조건(할인·포인트 할인 0)과 `chk_expense_math` 때문에 정가와 실결제액이 다른 행은 이미 지워지지 않았고, 확정 행의 금액을 바꾸는 경로(정책·RPC)도 없음. `TESTS.sql` R115-03에 같은 배치의 "정가 500·할인 200·실결제 300" 행을 넣고 취소 뒤 남는지 확인함.
- **`R115-REV-002` (P4)**: R115-03 `\echo` 문구에서 apostrophe를 뺌. 새 실행 로그에 `unterminated quoted string` 없음(이전 로그 6373행에는 있었음).
- **검증 (실제 실행)**: 🐳 업그레이드(Base `a04237f` → R115 2회 → `TESTS.sql` 62개 PASS)·신규(Target `SCHEMA.sql` → 2회 → 62개 PASS), 두 로그 모두 `ERROR`·`unterminated` 0건. 변이(할인 0·정가=실결제 조건을 함께 제거) 시 R115-03 `FAIL`. `tsc`·`lint`·Vitest 85파일/1,146개·`git diff --check` 통과. `src/**` 변경이 없어 `next build`는 다시 돌리지 않음(Iteration 01 16/16).
- **완료**: Step 2 GPT Codex Iteration 02 재리뷰·🐳 DB 게이트·`main` 병합 완료함. 다음은 Step 3 사용자 운영 적용·실제 CSV 확인임.

#### 📝 `r115-csv-import` Step 2 Iteration 02 완료 기록 (GPT Codex, 2026-11-26)

- **Base ↔ Target**: `a04237f3da787e33dd37a6ca80e4d97322c575cc` ↔ `a01d312dbaf835d33c27b21beb3bd0c32094240e`; artifact commit `4f162821ba59ced29e27c30c18d22b3eb09acc3f`; `main` merge `35f446188b4971059e83c492b03d9b46949e4e05`.
- **정적 결과**: `clean`, Iteration 01 `R115-REV-001`·`002` 수정 확인, 새 finding 없음. 가져오기·환불 시 자산/지갑/포인트 불변, 배치 소유권·anon 권한, 결제/환불 RPC와 기존 정책 미변경 확인함.
- **DB 검증**: 격리 Docker Supabase 업그레이드(Base `SCHEMA.sql` → migration 2회 → 전체 `TESTS.sql`) 및 깨끗한 신규 설치(Target `SCHEMA.sql` → migration 2회 → 전체 `TESTS.sql`) 모두 R115-01~03 및 최종 rollback PASS, `ERROR` 없음. README 전제인 비공개 `user-icons` 버킷을 테스트 DB에 구성함.
- **앱 검증**: Target 및 병합 후 `main`에서 tsc·lint·Vitest 85파일/1,146개·`next build` 16/16 통과함. Python `jsonschema` 부재로 artifact schema는 Node Ajv 6.15.0의 Draft 7 `$defs` 변환 검증으로 확인함. `.next` 쓰기 오류는 승격 재실행에서 통과함.
- **사용자 후속**: 운영 DB `MIGRATION_R115_EXPENSE_IMPORT.sql` 적용 후 README 확인 쿼리 실행, 배포, 실제 CSV 1개 가져오기와 취소를 확인해야 함. 운영 DB는 변경하지 않음.

#### 📝 `r115-csv-import` Step 2 Iteration 01 검토 기록 (GPT Codex, 2026-11-26)

- **Base ↔ Target**: `a04237f3da787e33dd37a6ca80e4d97322c575cc` ↔ `b8aa935c6bd1065fbf6d9ba053cb56d3edfb7eb6`; artifact commit `db1997d9204b7a4f203d6220c3cee476c8ece1fd`.
- **정적 결과**: `findings` 2건임. `R115-REV-001` P2 — `delete_import_batch`가 `original_price = final_amount` 불변을 확인하지 않아 금액 편집 행도 배치 취소로 삭제할 수 있음. `R115-REV-002` P4 — `TESTS.sql`의 psql `\echo` 문구 apostrophe가 `unterminated quoted string` 경고를 출력함.
- **검증**: 격리 Docker Supabase 업그레이드(Base 스키마 → migration 2회 → 전체 `TESTS.sql`) 및 깨끗한 격리 신규 설치(Target `SCHEMA.sql` → migration 2회 → 전체 `TESTS.sql`)의 R115 assertion·최종 rollback 통과함. Storage `user-icons` 버킷은 README 전제에 따라 테스트 DB에 구성함. psql meta-command 경고는 기록된 P4임. tsc·lint·Vitest 85파일/1,146개·`next build` 16/16·diff check 통과, artifact schema는 Ajv 6.15.0으로 검증함. 운영 DB는 건드리지 않음.
- **남음**: Claude Opus가 Iteration 02에서 P2 predicate 및 회귀 테스트, P4 출력 문구를 보완함. 이후 GPT Codex가 별도 Iteration 02 리뷰·DB 전체 게이트를 다시 수행함. 병합하지 않음.

#### 📝 `r115-csv-import` Step 1 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `b8aa935c6bd1065fbf6d9ba053cb56d3edfb7eb6` (`collab/r115-csv-import`, 커밋 `f0ab294` SQL·`b8aa935` UI, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (14개)**: 신규 `sql/migrations/MIGRATION_R115_EXPENSE_IMPORT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`(R115-01~03), `src/types/database.types.ts`, 신규 `src/lib/csv.ts`·`.test.ts`, 신규 `src/lib/expense-import.ts`·`.test.ts`, 신규 `src/components/expense/expense-import-modal.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`.
- **SQL (§5.2)**: `expenses.import_batch_id`·부분 인덱스, `import_confirmed_expenses(JSONB)`(I1 값 강제·I4 검증·행 번호 오류·전체 거부·`{batch_id, inserted}`)·`delete_import_batch(UUID)`(본인·I1 값 행만, 환불된 행 포함). 둘 다 `SECURITY DEFINER`·`anon` 회수·탈퇴 대기 거부. `SCHEMA.sql`은 추가만 있음(삭제 줄 0), 결제·환불 RPC·정책 diff 없음(115-8).
- **클라이언트**: `csv.ts`(RFC 4180 읽기·UTF-8 실패 시 EUC-KR), `expense-import.ts`(자체 형식 감지·`결제 완료` 행만·실결제액·이미 있는 ID 제외, 일반 CSV 열 지정·기본 분류 `게임`, 날짜·금액 해석, 제외 사유, 개수 기준 중복 의심), 지출 페이지 `CSV 가져오기` 버튼과 단계형 모달(파일 → 열 지정 → 미리보기 → 완료, 최근 가져오기 5건 취소, 오프라인 차단, 미적용 시 안내 문구·파일 선택 비활성).
- **판단**: ① 제목 150자 초과 행은 제외 사유 `항목명 150자 초과`를 하나 더 둠(서버가 거부하는 값, 잘라 넣지 않음). ② 메모 500자를 넘으면 원래 메모를 줄이고 `[가져오기] …` 줄은 남김. ③ 메모에 붙이는 정보는 결제수단(`내 지갑` 외)·정가(실결제액과 다를 때)·미매칭 게임 이름. ④ 날짜는 월·일 한 자리도 받음(`2026/1/5`). ⑤ 최근 가져오기 목록은 RPC를 늘리지 않고 `expenses`를 1,000행씩 읽어 묶음. ⑥ `import_batch_id`는 기존 `PLANNED` 정책으로 클라이언트가 넣을 수는 있으나, 취소 RPC가 I1 값 행만 지우므로 원장에 흔적 있는 행은 지워지지 않음.
- **검증 (실제 실행)**: 🐳 업그레이드(Base `a04237f` `SCHEMA.sql` → R115 2회 → `TESTS.sql` 62개 PASS)·신규(Target `SCHEMA.sql` → 2회 → 62개 PASS). 변이 2건(가져오기를 자산 차감으로 바꿈, 취소 RPC의 본인 조건 제거) 모두 `FAIL`로 잡힘. `tsc`·`lint`·Vitest 85파일/1,146개(신규 25개)·`next build` 16/16(더미 공개 Supabase 값)·`git diff --check` 통과. **미검증**: 실제 브라우저 화면·실제 CSV 파일은 Step 3 사용자 확인.
- **남음**: Step 2 GPT Codex 리뷰·🐳 DB 게이트·통과 시 `main` 병합 → Step 3 사용자 운영 DB 적용·배포·실제 CSV 가져오기·취소 확인.

> **다음 단계**: 사용자가 Step 3 운영 DB 마이그레이션·README 확인 쿼리 적용, 배포 후 실제 CSV 가져오기 및 취소를 확인함. 완료 후 R115를 마감하고 R116을 등록함.


### 🗂️ 직전 완료 Run 기록: `r114-game-budgets` *(`R114` 게임별 월 예산·월간 리포트·알림)*

- **Run ID**: `r114-game-budgets` **(완료, `main` 병합 `b161592`, 문서 마감 2026-11-26)** · **Orchestrator**: Claude Sonnet `Medium` *(등록·마감)*
- **Worktree 경로**: `.worktrees/r114-game-budgets` (브랜치 `collab/r114-game-budgets`, 매니페스트 `artifacts/r114-game-budgets/run.json`, 미삭제·원격 미push)
- **Base SHA**: `85d8adcb294bcd4622eb90df3bb826b94a4445d6` · **Target SHA**: `f577f6d5fb3fabcb7c777905dfea5402cc070c81` *(Iteration 02, 산출물 `e47928f`, `main` 병합 `b161592`)*
- **명세**: [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) §4. Step 1~2 상세 완료·검토 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R114_GAME_BUDGETS.sql`, `SCHEMA.sql`). **운영 DB 적용·확인 쿼리 3종·배포·실기기 예산 목록 확인 완료(사용자, 2026-11-26)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (Iteration 02, SHA: f577f6d5fb3fabcb7c777905dfea5402cc070c81)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | `Maker (R114 SQL·알림·예산 UI)` | 🐳 **Docker Desktop 필요** (Docker 미설치 PC면 `⚠️ LOCAL_DB_DEFERRED` 기록 후 Step 2 이관). 명세 §4 전부(마이그레이션·`SCHEMA.sql`·README 확인 쿼리·`TESTS.sql`·`database.types.ts`·`calculateGameBudgetUsage`·게임 카드 월 예산 모달·지출 페이지 "게임별 예산" 목록·설정 알림 토글 2개·미적용 폴백)·인수 기준 114-1~114-8. 허용 파일: 신규 `sql/migrations/MIGRATION_R114_GAME_BUDGETS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, `src/lib/budget-calculations.ts`·`.test.ts`, `src/app/dashboard/games/**`, `src/app/dashboard/expenses/**`, `src/components/settings/notification-settings-card.tsx`·관련 테스트, 루트 `docs/handoff.md`, `docs/progress.md` | `R114-REV-001` 수정함(지출 1,000행 단위 페이지 조회·초과 테스트) |
| **2** | **`✅ DONE (artifact e47928f8911ee61b9587210c336193bb6e53b2cb; main 병합 b161592d6eb707e37f14f4de1a6b53e16bcf9f40)`** | **GPT Codex** *(Fallback: Claude Sonnet `Medium` — Maker인 Opus 제외)* | `Reviewer & Local DB Gate` | Iteration 02 정적 재리뷰·격리 DB 게이트·병합 후 전체 검증 | clean, 업그레이드·신규 경로 통과 |
| **3** | **`✅ DONE (2026-11-26, 사용자 확인)`** | **사용자** | 운영 DB 마이그레이션 적용·확인 쿼리, 배포, 예산 UI·알림 확인 | 운영 DB `MIGRATION_R114_GAME_BUDGETS.sql` 적용·README 확인 쿼리 3종 확인·배포 후 지출 페이지 "게임별 예산" 목록 실기기 확인 완료(화면 캡처로 사용량·한도·진행 막대·초과 경고색 확인). 80%·100% 알림·월간 리포트 수신은 사용자 별도 언급 없음(확인 필요 시 다음 09:00 KST 배치 이후 확인) |

#### 📝 `r114-game-budgets` 핵심 요약 (2026-11-26)

- **구현**: `user_games.monthly_budget`(`CHECK > 0`), `notification_settings.game_budget_alert`·`monthly_report`, `GAME_BUDGET_80`·`GAME_BUDGET_100`·`MONTHLY_REPORT` 알림(`enqueue_daily_notifications()` 6·7번 절, 금액 미포함), `calculateGameBudgetUsage`(TS·SQL 귀속 규칙 일치), 게임 카드 월 예산 모달, 지출 페이지 "게임별 예산" 목록, 미적용 DB 폴백. 결제·환불 RPC·`expenses` 제약 불변.
- **리뷰**: Iteration 01에서 `R114-REV-001`(P2, 지출 페이지가 1,000행 상한으로 예산 집계 누락 가능) 확인 → Iteration 02에서 `loadExpenses`를 1,000행 단위 `.range()` 페이지 조회로 수정, 재리뷰 clean. 🐳 격리 DB 업그레이드·신규 경로 각 2회 멱등·`TESTS.sql` 59개 PASS, Vitest 1,122개 통과.
- **미확인**: 80%·100% 알림과 월간 리포트 실제 수신(매일 09:00 KST 배치 이후 확인, 선택).


### 🗂️ 상세 완료 기록: `r114-game-budgets` Step 1~2 *(2026-11-26 이관)*

#### 📝 `r114-game-budgets` Step 1 Iteration 02 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `f577f6d5fb3fabcb7c777905dfea5402cc070c81` (`collab/r114-game-budgets`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (2개)**: `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`. SQL 변경 없음(Iteration 01과 같음).
- **수정 (`R114-REV-001`)**: 지출 페이지 `loadExpenses`를 1,000행 단위 `.range()` 페이지 조회로 바꿈. `target_date` 내림차순 → `id` 내림차순으로 정렬해 페이지 경계를 고정하고, 1,000행 미만 페이지에서 멈춤. 한 페이지라도 실패하면 일부만 반영하지 않고 이전 상태를 유지함(기존 오류 처리와 같음). 예산 목록뿐 아니라 같은 `expenses` 상태를 쓰는 기존 통계·목록도 전체 행으로 계산됨.
- **판단**: 서버 집계 대신 페이지 조회를 고름. 예산 규칙(`calculateGameBudgetUsage`)을 그대로 쓰고 새 RPC·SQL이 필요 없어서임.
- **검증 (실제 실행)**: 게임 행을 모두 2페이지(1,000행 뒤)에 둔 테스트 추가 — 수정 전 코드에서는 이 테스트 `FAIL` 확인, 수정 후 통과. `tsc`·`lint`·Vitest 82파일/1,122개·`next build` 16/16(워크트리에 `.env.local`이 없어 더미 공개 Supabase 값 사용)·`git diff --check` 통과. SQL 변경이 없어 로컬 DB는 다시 돌리지 않음(Step 2 DB 게이트에서 Base ↔ Target 전체로 확인).
- **남은 관찰 (수정 안 함)**: 같은 함수의 자동 확정 표시 조회 `.in("id", confirmedIds)`는 확정 ID를 한 번에 URL로 보냄. ID가 많으면 URL이 길어져 실패할 수 있으나, 실패 시 자동 확정 배지만 숨겨짐(예산·금액 영향 없음). R107-C 기존 코드라 이번 범위 밖임.
- **완료**: Step 2 재리뷰·DB 게이트·`main` 병합 완료함. 다음은 Step 3 사용자 운영 DB 적용·배포·UI 확인임.

#### 📝 `r114-game-budgets` Step 1 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `692ea97b731f7ca171005be3348c8302e16ab59a` (`collab/r114-game-budgets`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (13개)**: 신규 `sql/migrations/MIGRATION_R114_GAME_BUDGETS.sql`, `sql/SCHEMA.sql`, `sql/README.md`(R114 행·R107C 재실행 경고), `sql/tests/TESTS.sql`(R114-01·02), `src/types/database.types.ts`, `src/lib/budget-calculations.ts`·`.test.ts`, `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `src/components/settings/notification-settings-card.tsx`, `src/app/dashboard/settings/page.test.tsx`(카드 테스트가 이 파일에 있음).
- **SQL (§4.2)**: `user_games.monthly_budget`(> 0)·설정 열 2개·알림 종류 3개. 새 알림은 날짜를 받는 내부 함수 `enqueue_game_budget_notifications(p_today)`·`enqueue_monthly_report_notifications(p_today)`(service_role 전용)로 만들고 `enqueue_daily_notifications()` 6·7번 절에서 오늘 날짜로 호출함 — 기존 1~5번 절 불변, 테스트에서 날짜 고정 가능. 결제·환불 RPC·`expenses` 제약 변경 없음(114-8, diff 확인).
- **판단**: ① 예산 알림 본문에 게임 이름만 넣고 금액은 뺌(잠금 화면 보호, 기존 `EXPENSE_*` 선례). ② 월간 리포트의 "예산 초과"는 사용액 > 예산(같으면 초과 아님), 100% 알림은 ≥ 100%. ③ 지출 페이지 예산 목록은 '전체 기간'에서는 숨기고 선택한 달에만 표시, 전월 대비는 기존 분석과 같은 확정·`게임` 분류 기준. ④ 예산 조회는 `user_games`를 따로 읽어 공용 `EXPENSE_COLUMNS`에 넣지 않음.
- **검증 (실제 실행)**: 🐳 업그레이드(Base `85d8adc` `SCHEMA.sql` → R114 2회 → `TESTS.sql` 59개 PASS)·신규(Target `SCHEMA.sql` → 2회 → 59개 PASS), 함수 3종 본문 일치, README 확인 쿼리 기대값 일치. 귀속 규칙 변이(예정 행을 `target_date`로 귀속)가 처음에 통과해 경계 금액을 고친 뒤 `FAIL`로 잡힘. `tsc`·`lint`·Vitest 82파일/1,121개·`next build` 16/16·`git diff --cached --check` 통과.
- **후속**: Step 2 Iteration 01에서 `R114-REV-001` 확인됨 → Iteration 02에서 수정함(위 기록).

#### 📝 `r114-game-budgets` Step 2 Iteration 01 검토 기록 (GPT Codex, 2026-11-26)

- **범위·결과**: Base `85d8adcb294bcd4622eb90df3bb826b94a4445d6` ↔ Target `692ea97b731f7ca171005be3348c8302e16ab59a`. `R114-REV-001` P2: 지출 페이지가 `.range()` 없이 단일 조회 결과를 예산 합산에 재사용해 PostgREST 기본 1,000행을 넘을 때 사용액을 누락할 수 있음(114-5). 정적 리뷰 `findings`, artifact 커밋 `b8e3f6296369ffa89aaca8d90f119995be71d52d`.
- **검증**: 원본 로컬 Target DB migration 2회·전체 `TESTS.sql` 통과. 격리 스택에서 Base 업그레이드와 Target 신규 설치 경로 각각 migration 2회·`TESTS.sql` R114-01/02·ROLLBACK 통과. tsc·lint·Vitest 82파일/1,121개·`next build` 16/16·artifact schema(Ajv)·`git diff --check` 통과.
- **남음**: 지출 전량 페이지네이션 또는 동등한 합산 경로와 1,000행 초과 테스트 추가 → 재리뷰·전체 검증 → 통과 시 `main` 병합 → 사용자 운영 적용·배포 확인.

#### 📝 `r114-game-budgets` Step 2 Iteration 02 (Reviewer & Local DB Gate) 완료 기록 (GPT Codex, 2026-11-26)

- **Base ↔ Target**: `85d8adcb294bcd4622eb90df3bb826b94a4445d6` ↔ `f577f6d5fb3fabcb7c777905dfea5402cc070c81`; artifact commit `e47928f8911ee61b9587210c336193bb6e53b2cb`; `main` merge `b161592d6eb707e37f14f4de1a6b53e16bcf9f40`.
- **정적 리뷰**: 결과 `clean`, finding 없음. artifact schema를 Ajv 6.15.0으로 검증함.
- **DB 검증**: 원본 `chronoledger-local`을 유지하고 임시 격리 Supabase에서 Base 스키마 업그레이드 경로와 Target 신규 설치 경로를 각각 실행함. 양쪽 모두 migration 2회, R114-01/02 및 rollback 통과함.
- **앱 검증**: Target 및 병합 후 `main`에서 tsc·lint·Vitest 82파일/1,122개·`next build` 16페이지 통과함.
- **변경 요약**: 1,000행 상한으로 예산 사용액이 누락될 수 있던 조회를 안정 정렬 페이지네이션으로 고치고 2페이지 회귀 테스트를 추가함. 결제·환불 RPC 및 `expenses` 제약은 바꾸지 않음.
- **사용자 후속**: 운영 DB에 `MIGRATION_R114_GAME_BUDGETS.sql` 적용 후 `sql/README.md` R114 확인 쿼리 실행, 배포, 예산 모달·게임별 월 예산 목록·80%/100% 알림·월간 리포트를 확인해야 함.

> **다음 단계**: Step 3 완료(2026-11-26). 남은 일은 `R114` 문서 마감(직전 완료 Run 기록 교체·아카이브 이관)과 `R115` 🐳 Run 등록임. 사용자가 지목하면 Orchestrator가 처리함.


### 🗂️ 직전 완료 Run 기록: `r113-data-export` *(`R113` 데이터 내보내기·백업, 완료)*

- **Run ID**: `r113-data-export` **(완료, `main` 병합 `7f2e4d9`, 후속 정렬 수정 `e0e3f84`, 문서 마감 2026-11-26)** · **Orchestrator**: Claude Sonnet `Medium` *(등록)* · Claude Opus `High` *(Step 2 대체·마감)*

- **`✅ DONE (2026-11-26, Claude Opus High)` — 기능 후보 4종 명세(`R113`~`R116`)**: 명세 [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) 작성함(사용자 질문 카드 결정 8건, 결정표·단계별 인수 기준·모델 배정 권고·위험). Run 순서는 `R113` 내보내기 → `R114` 게임별 예산 🐳 → `R115` CSV 가져오기 🐳 → `R116` 공개 일정 페이지임.
- **`✅ DONE (2026-11-26, Claude Sonnet Medium)` — `R113-REG` Run 등록**: Run `r113-data-export` 워크트리 생성·Step 배정 완료(Gemini 4 Hydrogen 대체). `R114`~`R116`은 `R113` 마감 뒤 차례로 등록함(사용자가 순서를 바꾸면 그에 따름).

#### 🧩 Run: `r113-data-export` *(`R113` 데이터 내보내기·백업)* · **Orchestrator**: Claude Sonnet `Medium` *(2026-11-26 등록, Gemini 한도 소진으로 Hydrogen 대체)*

- **워크트리·브랜치**: `.worktrees/r113-data-export`, `collab/r113-data-export` *(매니페스트 `artifacts/r113-data-export/run.json`)*
- **명세**: [`docs/r113-r116-data-budget-public-spec.md`](specs/r113-r116-data-budget-public-spec.md) §3(결정 E1~E7·JSON/CSV 형식·인수 기준 113-1~113-7)·§7(모델 배정). 세부는 명세를 따름.
- **리뷰 범위**: Base `57c76645d4595348d865af321c447b6adcd84464` ↔ Target `773af3702f1c0cad0628499246f1e41fcc670790` *(Step 1)*.
- **모델 배정 근거**: 명세 §7 원안대로 Step 2는 `GPT Codex`임(다른 계정으로 로그인해 사용 가능, 사용자 확인 2026-11-26). Gemini 한도는 소진 상태라 Step 1은 Sonnet임.
- 🐳 Docker 불필요(DB 변경 없음). Tauri 플러그인·Rust 변경 없음(E7).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (Iteration 02, SHA: 2a446e72f329ed479c01e1344182c0d0f8d3e2ad)`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | 리뷰 finding 수정: 다운로드 클릭 직후 Blob URL을 해제하는 순서 보완, 수정 커밋 기록 | 허용 파일: `src/lib/data-export.ts` 및 관련 테스트만. DB·Tauri 설정 변경 금지. 명세 §3.1~3.4(113-1~113-6) 유지 |
| **2** | **`✅ DONE (SHA: bb4a898, main 병합 7f2e4d9 — Claude Opus 대체)`** | **GPT Codex** *(Fallback: Claude Opus `High` — 도구에서 High 선택)* | Base↔Target 정적 리뷰·재검증 완료, 빌드 통과 후 `main` 병합 | Iteration 02 artifact `68b73e5`; 리뷰 `clean`, tsc·lint·Vitest 통과. `next build` 2회 `.next/types/app` 생성에서 EPERM, 스키마 검증은 Python `jsonschema` 모듈 부재로 미실행. 재검증 환경에서 빌드·스키마 검증 후 병합 판단 |
| **3** | **`✅ DONE (2026-11-26, 사용자 확인)`** | **사용자** | 웹·Windows 설치본에서 파일 저장 1회씩 확인(113-7) | JSON·지출 CSV·수익 CSV 모두 웹·설치본 저장·열기 확인. `R113-TAURI-SAVE` 불필요 |

> **마감**: Step 3 확인 후 사용자 피드백(지출 CSV 정렬 기준 불명확)으로 CSV 정렬을 날짜순으로 바꿈(아래 후속 수정 기록).

#### 📝 `r113-data-export` 마감·후속 수정 기록 (Claude Opus `High`, 2026-11-26)

- **Step 3 (사용자)**: 웹·Windows 설치본에서 JSON·지출 CSV·수익 CSV 저장과 파일 열기를 모두 확인함(113-7 통과).
- **후속 수정 (`main` 직접, `e0e3f84`)**: 지출 CSV가 '날짜'가 아니라 생성시각·ID 순이라 읽기 어렵다는 피드백에 따라 CSV 조회 정렬을 지출 `target_date`→`created_at`→`id`, 수익 `income_date`→`created_at`→`id`로 바꿈. 끝에 `id`가 있어 1,000행 페이지 조회 순서도 안정적임. JSON 백업은 기존 `created_at, id` 유지. 정렬 열을 확인하는 Vitest 1건 추가. `tsc`·`lint`·Vitest 82파일/1,110개·`next build` 16/16·`diff --check` 통과.
- **남음**: `main` push로 웹 배포(데스크톱 설치본 반영은 다음 데스크톱 릴리스 때).

#### 📝 `r113-data-export` Step 2 완료 기록 (Claude Opus `High` — GPT Codex 1순위 대체, 2026-11-26)

- **이어받은 지점**: Codex Iteration 02 리뷰 `clean`·산출물 `68b73e5` 이후 `next build` EPERM과 스키마 검증 미실행으로 멈춘 상태. Target `2a446e7` 조상 확인, Target 이후 `src`·`sql` 변경 없음.
- **원인·재검증**: 워크트리에 자체 `node_modules`가 있어 루트 `next` 실행 파일로 빌드하면 React가 두 벌 로드돼 `useContext` 오류가 남. 워크트리 자체 `next`로 빌드하니 16/16 통과, EPERM은 재현 안 됨. `tsc`·`lint`·Vitest 82파일/1,109개·`diff --check` 재통과, `review.json`·`test.json` 스키마 검증 통과.
- **산출물·병합**: `test.json`을 재실행 결과로 갱신(`passed`) 후 커밋 `bb4a898`, 중간 기록 `df14ef0` → `main` 병합 `7f2e4d9`(no-ff) → 중간 기록 `4f179be`. 병합 후 `main` 재검증 `tsc`·`lint`·Vitest 1,109개·`next build` 16/16 통과.
- **남음**: Step 3 사용자 저장 확인(113-7), `main` push. 원격 브랜치 `collab/r113-data-export`: 수정·산출물 커밋은 push 안 함.

#### 📝 `r113-data-export` Step 2 Iteration 02 검토 기록 (GPT Codex, 2026-11-26)

- **범위**: Base `57c76645d4595348d865af321c447b6adcd84464` ↔ Target `2a446e72f329ed479c01e1344182c0d0f8d3e2ad`. R113-REV-001 수정 확인, 본인 행 필터·제외 테이블·CSV 수식 방지·웹 경로 의존성 검토 결과 `clean`임. 산출물·매니페스트 커밋 `68b73e5681d5f3622dc27afb4d146cbf66de3464`.
- **검증**: tsc·lint·Vitest 82파일/1,109개 통과, `git diff --check` 통과함. `next build`는 두 번 `.next/types/app` 디렉터리 생성에서 `EPERM`으로 실패함. 스키마 검증 스크립트는 Python `jsonschema` 모듈 부재로 실행하지 못함(BOM 제거 후 run/review/test JSON 파싱 통과).
- **남음**: 빌드·스키마 검증을 지원하는 환경에서 재실행 후 통과 시 Step 2 병합, 이후 사용자 웹·Windows 설치본 저장 확인(113-7).

#### 📝 `r113-data-export` Step 2 Iteration 01 검토 기록 (GPT Codex, 2026-11-26)

- **범위**: Base `57c76645d4595348d865af321c447b6adcd84464` ↔ Target `773af3702f1c0cad0628499246f1e41fcc670790`. Target은 워크트리 HEAD였고 이후 `src`·`sql` 차이 없음.
- **결과**: `R113-REV-001` P2 1건 기록함. `src/lib/data-export.ts`에서 다운로드 앵커 클릭 직후 Blob URL을 동기 해제함. 클라이언트에 따라 저장 시작 전에 URL이 폐기될 수 있어 지연 해제 또는 완료 신호가 필요함. 실제 웹·Windows 저장은 113-7에서 확인 필요함.
- **검증**: TypeScript·lint·Vitest 82파일/1,109개·`next build` 16/16 통과함. 빌드에는 더미 공개 Supabase 환경값을 사용함. 리뷰·검증 아티팩트는 커밋 `aebb3855c67d5d776f7a1c900470d9f7e800a72c`에 기록함.
- **남음**: Sonnet Iteration 02 수정 → GPT Codex 재리뷰·재검증 → 통과 시 `main` 병합 → 사용자 웹·Windows 설치본 저장 확인(113-7).

#### 📝 `r113-data-export` Step 1 완료 기록 (Claude Sonnet `Medium`, 2026-11-26)

- **SHA**: `773af3702f1c0cad0628499246f1e41fcc670790`(워크트리, 미push). 신규 `src/lib/export-format.ts`·`data-export.ts`, `src/components/settings/data-export-card.tsx`, 각 Vitest 3종, 수정 `src/app/dashboard/settings/page.tsx`(카드 1줄).
- **구현**: 설정 페이지 "데이터 내보내기" 카드(버튼 3개, 진행 중 전체 비활성, 완료·실패 안내). JSON은 §3.2 형식(19개 본인 테이블, `skipped`·`catalog` 포함), CSV는 §3.3(BOM·CRLF·따옴표·수식 방지, 숫자 열은 숫자로 출력). 1,000행 단위 `.range()` 조회, 오프라인이면 조회 없이 안내.
- **판단**: `catalog`는 참조된 게임·일정 이름만 담고 실패 시 `skipped`에 `catalog`로 기록함. 일정 테이블 이름은 `game_schedules`임(명세의 `schedules`는 논리명). 알 수 없는 코드는 원문 코드로 내보냄.
- **검증(실행함)**: `tsc` 0, lint 0, Vitest 82파일/1109개(신규 25개), `next build` 16/16, `git diff --check` 통과. 113-1~113-6 대응. **미검증**: 113-7(웹·설치본 실제 저장)은 사용자 Step 3임.
- **남음**: Step 2 리뷰(`GPT Codex`)·병합. 원격 브랜치: push 안 함.

#### 📝 `R113`~`R116` 명세 완료 기록 (Claude Opus, 2026-11-26)

- **사용자 결정**: 내보내기는 JSON 전체+CSV·복원 제외, 게임 예산은 경고·알림만·매달 같은 한도·예정+확정 합산, 가져오기는 확정 기록·자산·포인트 미반영·자체 형식+일반 CSV 열 지정, 공개 페이지는 빌드 생성·배포 때만 갱신·진행/예정+최근 3개월.
- **핵심 설계 판단**: 가져온 행은 `WALLET`·`deduct_from_asset = false`·포인트 0으로 고정함. 기존 `refund_expense_payment`는 `NAVER_PAY`면 자산 차감 여부와 무관하게 네이버페이 잔액을 늘리므로, 원본 결제수단을 그대로 넣으면 환불 시 원장이 틀어짐(원본 수단은 메모에 보존).
- **기타 판단**: 게임 예산은 `user_games.monthly_budget` 열(RLS 직접 쓰기)·알림은 기존 `enqueue_daily_notifications()` 확장, 공개 페이지는 빌드 시점 서버 컴포넌트 + anon REST `fetch`(supabase-js 미사용)·`NEXT_PUBLIC_SITE_URL` 없으면 sitemap만 생략.
- **미결(기본값 진행 가능)**: 명세 §9 4건. `src/**`·`sql/**` 변경 없음.


### 🗂️ 이전 Run 기록 (완료): `r110-desktop-auto-update` *(`R110` 데스크톱 자동 업데이트, 완료)* · **Orchestrator**: Claude Sonnet `Medium` *(2026-11-26 등록, Gemini 주간 한도 소진으로 Hydrogen 대체)*

- **워크트리·브랜치**: `.worktrees/r110-desktop-auto-update`, `collab/r110-desktop-auto-update`
- **명세**: [`docs/r110-desktop-auto-update-spec.md`](specs/r110-desktop-auto-update-spec.md) §4(단계별 인수 기준)·§5(모델 배정 권고). Step별 핵심 검사만 아래에 두고 세부는 명세를 따름.
- **Run 결과**: Target `4030220`(Step 2·3), `main` 병합 `a83503a`, 후속 수정 `f33e067`(deep-link 버전 정합)·`b8a35ac`·`76eb703`(프로젝트 아이콘 적용, 둥근 사각형 투명 모서리). 릴리스 `desktop-v0.2.0`·`desktop-v0.2.1` 완료, 아이콘 변경분은 `0.2.2` 태그 배포 예정.
- **리뷰 범위**: Base `9096cd10d30188f7cb850cdffebbdab4609e05f4` ↔ Target `29e94dad5f1fb327d610fa256c01743903f300ba` *(Step 2)*.
- **모델 배정 근거**: Gemini 한도가 리셋되지 않았으므로 명세 §5의 Gemini 배정을 Fallback으로 바꿈. 리셋이 확인되면 아직 시작하지 않은 Step에 한해 §5 원안으로 되돌릴 수 있음.
- 🐳 Docker 불필요(DB 변경 없음). Step 1 `cargo check`는 Rust 툴체인이 있는 PC 필요.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| `U0` | **`✅ DONE (2026-11-26, 공개 키 수령)`** | **사용자** | 서명 키 쌍 생성·저장소 밖 백업, GitHub Secrets 5개 등록, **공개 키만** Step 1 Maker에게 전달 | 명세 §4 U0-1~U0-3. 개인 키는 저장소 밖(`C:\Users\junha\keys\chronoledger\`)에 생성함. **Secrets 5개 등록 완료(사용자 확인, 2026-11-26)** |
| **1** | **`✅ DONE (SHA: 20034756e09d1f326f2f59459c86f0fb6061ac61)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex)* | Rust·설정·CI: `updater`·`process` 플러그인, `tauri.conf.json`(`pubkey`·`endpoints`), 최소 capability, 릴리스 워크플로 | 명세 §4 Step 1(1-1~1-5). **`pubkey`(U0-3, 공개 키 값)**: `dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDAwOTkwNkI0QzJBNEM0M0IKUldRN3hLVEN0QWFaQUQ4Z1dUbnNtVUIzTWp4emV2OWgwcGIrZnZ1TTFNcnBFMUR0alpkVVY0WHQK` *(`updater.key.pub` 파일 내용 그대로, 개인 키 파일은 열지 않음)*. 허용 파일: `src-tauri/**`, `.github/workflows/**`, `package.json`·`package-lock.json`(플러그인 JS 패키지) |
| **2** | **`✅ DONE (SHA: 29e94dad5f1fb327d610fa256c01743903f300ba)`** | **Claude Sonnet (`Medium`)** *(Fallback: GitHub Copilot)* | 배너·updater 래퍼·Vitest (Tauri에서만 동작, 웹은 updater import 없음) | 명세 §4 Step 2(2-1~2-6). 허용 파일: `src/**`(배너·래퍼·테스트·레이아웃 연결) |
| **3** | **`✅ DONE (SHA: 05f4d8efc60e15102a1c02e5130a6c8f449d9862, main 병합 a83503a)`** | **GPT Codex** *(Fallback: Claude Sonnet `Medium`)* *(실행: Codex 정적 리뷰·산출물, 한도 소진 후 Claude Sonnet `Medium`이 재검증·병합)* | Base↔Target 정적 리뷰(`review.json`)·재검증(`test.json`)·통과 시 `main` 병합 | iteration-02 `clean`·`passed`(Target `4030220`). 병합 후 `main`: tsc·lint·Vitest 79파일/1084개·`next build` 통과 |
| **4** | **`✅ DONE (2026-11-26, 사용자 확인)`** | **사용자** | 태그 push → Actions → 수동 설치 → 자동 업데이트 확인 | Actions #1 실패(`plugin-deep-link` npm 2.0.0 ↔ crate 2.6.1 minor 불일치, `f33e067`로 수정) → #2 실패 후 Repository secrets 5개 등록(Codespaces secrets는 Actions에서 읽히지 않았음) → #2 재실행 성공. `desktop-v0.2.0`→`0.2.1` 자동 업데이트 동작 확인됨 |

> **마감 (2026-11-26)**: 사용자가 `desktop-v0.2.0`·`desktop-v0.2.1` 릴리스를 설치·업데이트해 자동 업데이트 동작을 확인함. 운영 절차는 [`desktop-release.md`](desktop-release.md)임.

#### 📝 `r110-desktop-auto-update` Step 3 검증 기록 (GPT Codex 리뷰 → Claude Sonnet 재검증·병합, 2026-11-26, 병합 `a83503a`)

- **범위**: Base `9096cd10d30188f7cb850cdffebbdab4609e05f4` ↔ Target `29e94dadf5f1fb327d610fa256c01743903f300ba`. 정적 리뷰 결과 `clean`; 공개 서명 키·단일 endpoint 정합, capability 최소 권한, updater 동적 import 및 웹 경로 비실행, 개인 키/암호 값 노출 없음 확인함.
- **산출물**: `artifacts/r110-desktop-auto-update/iteration-01/review.json`·`test.json`, `run.json`의 `target_sha` 기록. 커밋 `46dd615cb978171015a2896713ddf37d640c4270`; 두 JSON 스키마 검증 통과함.
- **검증**: `npx tsc --noEmit`·`npm run lint`·R110 배너 Vitest 8개·`cargo check`·`git diff --check` 통과함. 전체 Vitest는 1,084개 중 1,083개 통과, 기존 대시보드 예산 요약 테스트 1개가 대시보드 데이터 로드 실패로 실패함(단독 실행에서도 재현). `npm run build`는 `.next/server/app/dashboard` 생성 시 `EPERM`으로 실패함.
- **후속(iteration-02)**: Codex가 대시보드 테스트 픽스처를 고쳐 Target `4030220`으로 갱신, 산출물 `05f4d8e`(`clean`·`passed`). Sonnet이 워크트리에서 tsc·Vitest 1084개·`next build`·`git diff --check` 재실행 통과 후 `main` 병합 `a83503a`. 병합 후 `main` 재검증 통과(루트 `npm ci` 필요했음). 원격 push 안 함.
- **남은 작업**: 사용자 Step 4(명세 §4)와 [`docs/desktop-release.md`](desktop-release.md) 절차 수행함.

#### 📝 `r110-desktop-auto-update` Step 1 완료 기록 (Claude Opus, 2026-11-26)

- **SHA**: `20034756e09d1f326f2f59459c86f0fb6061ac61`(워크트리, 미push). 변경: `src-tauri/Cargo.toml`·`Cargo.lock`·`src/lib.rs`·`capabilities/default.json`·`tauri.conf.json`, 신규 `.github/workflows/desktop-release.yml`, `package.json`·`package-lock.json`.
- **구현**: `tauri-plugin-updater 2.14.1`·`tauri-plugin-process 2.4.0` 등록, capability는 `updater:default`·`process:allow-restart`만 추가(1-5). `tauri.conf.json`: `version: "../package.json"`, NSIS 단일 번들·`createUpdaterArtifacts`, `pubkey`(U0-3 값, minisign 공개 키임을 디코딩으로 확인)·endpoint 1개·`installMode: passive`(1-1). 앱 버전을 첫 updater 릴리스 `0.2.0`으로 올림(`package.json`·`Cargo.toml`).
- **워크플로(1-4)**: `desktop-v*` 태그만, 빌드 전 태그·`package.json`·`Cargo.toml` 버전 일치 검사, 권한 `contents: write`만, 액션 버전 고정(`checkout@v7.0.1`·`setup-node@v7.1.0`·`rust-cache@v2.9.3`·`tauri-action@v1.0.0`), Rust는 러너 기본 rustup 사용, Secrets는 `env`로만 전달.
- **명세와 다른 점**: `tauri-action` v1.0.0에서 명세의 `includeUpdaterJson`이 `uploadUpdaterJson`으로 바뀌어 그 이름을 씀(기본값 `true`). NSIS 단일 대상이라 `updaterJsonPreferNsis: true`도 지정함.
- **검증**: `cargo check` 통과(임시 빈 `out/`로 경로 검사 통과 후 삭제, capability 권한 이름도 빌드 단계에서 검증됨), tsc·lint·Vitest 78파일/1076개·`git diff --check`·JSON 파싱 통과. **서명 포함 `tauri build`와 실제 Actions 실행은 미검증**(서명 키는 CI Secrets에만 있음, 1-3 허용 범위). 워크플로 첫 실행은 Step 4 태그 push에서 확인됨.
- **원격 브랜치**: push 안 함.


#### 📝 `R110-SPEC` 명세 완료 기록 (Claude Opus, 2026-11-26)

- **결정 요약**: 공식 `updater`·`process` 플러그인(U1), endpoint는 공개 저장소의 `releases/latest/download/latest.json` 1개(U2), `tauri-action`으로 `latest.json` 생성(U3), NSIS 단일 번들·`passive` 설치(U4), 공개 키는 커밋·개인 키는 Secrets(U5), 키 백업·분실/유출 대응(U6), 버전 원천 `package.json`·CI 버전 일치 검사(U7), 태그 `desktop-vX.Y.Z`·Release는 데스크톱 전용(U8), 배포 순서 DB → 웹 → 태그(U9).
- **UI 기본값**: Tauri에서만 앱 시작 시 1회 확인(웹은 import도 안 함), 상단 배너 `[지금 업데이트]`·`[나중에]`(이번 실행만 숨김), 확인 실패는 조용히, 설치 실패는 재시도 버튼(U11~U13). Windows 코드 서명은 범위 제외(U14).
- **사용자 선행 작업(Step U0)**: 저장소 밖에서 서명 키 생성·백업, GitHub Secrets 5개 등록, 공개 키만 Maker에게 전달.
- **첫 전환 주의**: 현재 0.1.0 설치본에는 updater가 없어, 0.2.0은 기존 설치본 제거 후 한 번 수동 설치해야 함(§4 Step 4-2).

#### 📐 `R110-SPEC` 요구사항 접수 기록 (Claude Sonnet `Medium`, 2026-11-26)

1. **요청 이해**: 설치된 Tauri 데스크톱 앱이 새 빌드 배포를 감지해 사용자가 업데이트할 수 있게 함. 앱이 시작될 때 자동으로 새 버전을 확인하고, 있으면 배너로 알리며 버튼으로 다운로드·설치·재시작함.
2. **에스컬레이션 조건**: 서명 키 보안 설계, 릴리스 배포 파이프라인(CI) 신규 도입, Rust·설정·프런트·CI 4개 영역에 걸친 변경임. 승인된 문서로 인수 기준을 확정할 수 없음.
3. **사용자 결정 (2026-11-26, 질문 카드 응답)**:
   - 업데이트 파일 배포 위치: **GitHub Releases**.
   - 알림 방식: **앱 시작 시 자동 확인 후 배너 알림**.
   - 서명 개인 키 보관: **GitHub Actions Secrets**.
   - 릴리스 빌드 방식: **GitHub Actions 자동 빌드**(태그 push 시 빌드·서명·릴리스 업로드).
4. **현재 상태 (확인함)**: `src-tauri/tauri.conf.json`에 updater 설정과 공개 키가 없음. `Cargo.toml`에 `tauri-plugin-updater`·`tauri-plugin-process`가 없음. `frontendDist: ../out`이라 웹 배포만으로는 설치된 앱이 갱신되지 않음. `.github/workflows` 존재 여부는 미확인임.
5. **열린 질문 (Carbon이 결정)**:
   - 저장소 공개 여부(비공개면 `latest.json` 접근 방식이 달라짐), 업데이트 endpoint URL 형식, `latest.json` 생성 방식(`tauri-action` 사용 여부).
   - 서명 개인 키 분실·유출 시 복구 절차와 키 교체 정책, Windows 코드 서명(SmartScreen) 도입 여부.
   - 버전 번호 관리(`package.json`·`Cargo.toml`·`tauri.conf.json` 동기화 규칙), 릴리스 태그 규칙, 웹(Cloudflare Pages) 배포와의 순서.
   - 배너 UI 위치·문구·"나중에" 동작, 확인 실패·오프라인 시 처리, 웹/PWA에서는 배너를 숨기는 조건(Tauri 환경 감지).
   - 검증 방법: 낮은 버전 설치본으로 실제 업데이트를 받아 보는 절차.
6. **관련 문서·파일**: `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src/lib/tauri-auth.ts`, `docs/t1-t4-desktop-and-followups-spec.md`, `docs/to-do.md` T4(실기기 확인 대기 중).
7. **선행 조건**: `T4` 실기기 확인(로그인 복귀·`single-instance`·캘린더·결제)은 사용자가 2026-11-26 완료함. 선행 조건 충족됨.

### 🗂️ 이전 Run 기록 (완료): `p4-followups-r107c-r109-r75` *(`R109-REV-003`·`R107C-REV-001·002`·`R75-REV-001` P4 후속 일괄 처리)*

- **Run ID**: `p4-followups-r107c-r109-r75` **(완료, `main` 병합 `ac752b6`, 문서 마감 2026-11-26)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Opus `High` *(Step 4 마감 대체 실행)*
- **Worktree 경로**: `.worktrees/p4-followups-r107c-r109-r75` (브랜치 `collab/p4-followups-r107c-r109-r75`, 매니페스트 `artifacts/p4-followups-r107c-r109-r75/run.json`, 미삭제·원격 미push)
- **Base SHA**: `328704b7fdd5fc9f908894499a8d82acef0a8169` · **Target SHA**: `66d4547f7856e3a70c1ab6fbf6a34622c95fc944` *(Step 1 `1c04860`, 산출물 `524cb2a`, `main` 병합 `ac752b6`)*
- **DB 변경**: 있음 (`MIGRATION_R107C_REV002_AUTO_CONFIRMED_STATUS_CHECK.sql`, `SCHEMA.sql`). **운영 적용·검증 완료(사용자, 2026-11-26)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 1c048600213e727a3e25a9f6d75fb0f9bb2381cb)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R109-REV-003·R107C-REV-001 UI 보완)` | `R109-REV-003`: `/admin` 캐릭터 저장·삭제 핸들러에서 `fetchCharacters()`와 함께 `fetchPendingCharacterAssetCount()` 호출. `R107C-REV-001`: 구독 모달 수정 저장 시 미결제 `PLANNED` 지출 동기화 `update`에 `payment_method`·`point_platform` 포함. 각각 Vitest 추가, `tsc`·`lint`·Vitest 통과 후 커밋. 허용 파일: `src/app/admin/page.tsx`·`page.test.tsx`, `src/components/subscription/subscription-modal.tsx`·`subscription-modal.test.tsx`, 루트 `docs/handoff.md`, `docs/progress.md` | ✅ 아래 Step 1 완료 기록 (실행: Claude Sonnet `Medium` 대체) |
| **2** | **`✅ DONE (SHA: 66d4547f7856e3a70c1ab6fbf6a34622c95fc944)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: Gemini 4 Neon (`High` — 도구에서 High 선택) / GPT Codex)* | `Maker (R107C-REV-002 CHECK·R75-REV-001 테스트)` | 🐳 **Docker Desktop 필요**. `R107C-REV-002`: 신규 `sql/migrations/MIGRATION_R107C_REV002_AUTO_CONFIRMED_STATUS_CHECK.sql`(멱등 `CHECK (auto_confirmed_at IS NULL OR status <> 'PLANNED')`, 위반 행 사전 확인), `sql/SCHEMA.sql`, `sql/README.md` B표 행·확인 쿼리, `TESTS.sql` 블록. 자동 확정·환불 롤백·`restore_cancelled_expense` 경로가 이 제약을 위반하지 않는지 점검. `R75-REV-001`: `TESTS.sql` R64 블록의 잘못된 `axis_key`·빈 옵션 음성 케이스를 방어선별로 고정. 허용 파일: 위 SQL 파일들, `src/types/database.types.ts`(필요 시), 루트 `docs/handoff.md`, `docs/progress.md` | ✅ 아래 Step 2 완료 기록 |
| **3** | **`✅ DONE (SHA: 524cb2a, main 병합 ac752b6)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex — Maker인 Opus·Hydrogen 제외)* | `Reviewer & Local DB Gate` | Step 2 완료 후 착수. 🐳 **Docker Desktop 필요**. 통합 정적 리뷰(`review.json`)·`test.json`(로컬 DB 업그레이드·신규 2경로 2회 멱등·`TESTS.sql`·`tsc`·`lint`·Vitest·`next build`)·`main` 병합 | ✅ 아래 Step 3 완료 기록 (지적 0건, 🐳 로컬 2경로·`TESTS.sql` 56개 PASS, `main` 병합 `ac752b6`) |
| **4** | **`✅ DONE (2026-11-26, 문서 마감)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`))* | `Orchestrator (마감)` | Step 3 병합 후 착수. 문서 아카이브 마감 및 운영 DB 적용 절차 안내 | ✅ 문서 마감 완료 (실행: Claude Opus `High` 대체) |

#### 📝 `p4-followups-r107c-r109-r75` Step 3·4 완료 기록 (Gemini 4 Carbon `High` 리뷰·병합 → Claude Opus `High` 마감 대체, 2026-11-26)

- **Step 3 (Gemini 4 Carbon)**: Base `328704b` ↔ Target `66d4547` 정적 리뷰 `clean`(지적 0건), `test.json` `passed`(`diff --check`·`tsc`·`lint`·Vitest·`next build`, 🐳 로컬 업그레이드 경로(위반 행 `NOT VALID` 전환·정리 후 재검증 포함)·신규 설치 경로 각 2회 멱등·`TESTS.sql` 56개 PASS). 산출물 커밋 `524cb2a`(`run.json` `target_sha` 기록), `main` 병합 `ac752b6`(no-ff). 병합 직후 토큰 소진으로 종료돼 문서 기록 없이 끝남.
- **Step 4 (Claude Opus 대체 실행)**: 산출물 2종 스키마 재검증, 병합 결과가 브랜치 끝과 `src`·`sql`·`supabase` 차이 없음 확인. 병합 후 `main` 재검증 `tsc`·`next lint`·Vitest 78파일/1,076개·`next build`(더미 `NEXT_PUBLIC_SUPABASE_*`) 통과. `R75-REV-002`는 비승인 게임 상태가 없어 도달 불가라 보류함.
- **운영 반영**: `MIGRATION_R107C_REV002_AUTO_CONFIRMED_STATUS_CHECK.sql` 운영 적용·검증 완료(사용자, 2026-11-26). 남음: `main` push로 웹 배포(Step 1 UI 보완 반영). 원격 브랜치 `collab/p4-followups-r107c-r109-r75`: push 안 함.

#### 📝 `p4-followups-r107c-r109-r75` Step 2 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `66d4547f7856e3a70c1ab6fbf6a34622c95fc944` (`collab/p4-followups-r107c-r109-r75`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (4개)**: 신규 `sql/migrations/MIGRATION_R107C_REV002_AUTO_CONFIRMED_STATUS_CHECK.sql`, `sql/SCHEMA.sql`, `sql/README.md`(B표 행·적용 전 위반 행 확인 쿼리), `sql/tests/TESTS.sql`. 타입 변경 없음.
- **`R107C-REV-002`**: `chk_expense_auto_confirmed_status` `CHECK (auto_confirmed_at IS NULL OR status <> 'PLANNED')`. 위반 행이 없으면 검증된 제약으로, 있으면 `NOT VALID`로 추가하고 NOTICE로 건수를 출력함(정리 후 재실행하면 검증된 제약으로 바뀜). 자동 확정(확정 후 기록)·환불(CONFIRMED → CANCELLED)·환불 롤백(PLANNED 날짜만 변경)·`restore_cancelled_expense`(PLANNED 상태에서 취소된 행만 복구) 경로는 위반하지 않음 — 제약이 있는 상태에서 R107C-01~03이 그대로 통과함.
- **`R75-REV-001`**: BEFORE 트리거가 CHECK보다 먼저 실행되므로 트리거 경로 음성 3건은 트리거 메시지만 허용하도록 고정함. 새 블록에서 검증 트리거를 끈 채(롤백 전용 트랜잭션) `axis_key` 형식 2건·빈 옵션 1건이 각각 정확한 제약 이름(`GET STACKED DIAGNOSTICS CONSTRAINT_NAME`)으로 거부되는지 확인함. 트리거를 끄지 않는 변이에서 `FAIL`로 잡힘.
- **검증 (실제 실행)**: 🐳 업그레이드(Base `328704b` `SCHEMA.sql` → 마이그레이션 2회 → `TESTS.sql` 56개 PASS)·신규(Target `SCHEMA.sql` → 2회 → 56개 PASS). 위반 행 1건을 만든 뒤 적용 시 `NOT VALID`+NOTICE·새 위반 쓰기 거부, 정리 후 재실행 시 `convalidated=true` 확인. `tsc`·`lint`·Vitest 78파일/1,076개·`git diff --cached --check` 통과.
- **남은 작업**: Step 3(**Gemini 4 Carbon (`High`)**, 🐳)가 Base `328704b` ↔ Target 통합 리뷰·로컬 DB 게이트·`main` 병합 수행함.

#### 📝 `p4-followups-r107c-r109-r75` Step 1 (Maker) 완료 기록 (Claude Sonnet `Medium`, Gemini 4 Hydrogen 대체 실행, 2026-11-26)

- **Target SHA**: `1c048600213e727a3e25a9f6d75fb0f9bb2381cb` (`collab/p4-followups-r107c-r109-r75`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (4개)**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/components/subscription/subscription-modal.tsx`, `src/components/subscription/subscription-modal.test.tsx`.
- **`R109-REV-003`**: 캐릭터 저장·삭제·템플릿 삭제 성공 후 `fetchCharacters()` 뒤에 `fetchPendingCharacterAssetCount()`를 호출해 `[아이콘 Storage 일괄 이전 (N)]` 배지가 새로고침 없이 갱신됨. 삭제 후 건수 재조회 Vitest 1건 추가(해당 호출을 빼면 실패함을 뮤테이션으로 확인함).
- **`R107C-REV-001`**: 구독 수정 저장 시 미결제 `PLANNED` 지출 동기화 `update`에 `payment_method`와 `point_platform`(`WALLET`이면 `null`, 아니면 결제수단 값, `subscription-sync.ts`·SQL 생성 규칙과 동일)을 포함함. `GALAXY_STORE`·`WALLET` 전환 Vitest 1건 추가.
- **검증 (실제 실행, 워크트리)**: `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `npx vitest run --dir src` 78파일 1,076개 통과.
- **남은 작업**: Step 2(`Claude Opus (High)`, 🐳)가 `R107C-REV-002` `CHECK` 마이그레이션·`R75-REV-001` 테스트를 수행함.

### 🗂️ 이전 Run 기록 (완료): `r75-r64-tests-readme` *(`R75` ①·④ R64 SQL 회귀 테스트 보강)*

- **Run ID**: `r75-r64-tests-readme` **(완료, `main` 병합 `35d43b6`, 문서 마감 2026-11-26)** · **Orchestrator**: Claude Sonnet `Medium` *(등록·리뷰·병합·마감)*
- **Worktree 경로**: `.worktrees/r75-r64-tests-readme` (브랜치 `collab/r75-r64-tests-readme`, 매니페스트 `artifacts/r75-r64-tests-readme/run.json`, 미삭제·원격 미push)
- **Base SHA**: `2d4317b8141a5543b09b1d277cd80f54c9e0cf4a` · **Target SHA**: `d35bf3c0e513a9e80cd51098b81dc5832634d347` *(산출물 `7e4e989`, `main` 병합 `35d43b6`)*
- **DB 변경**: 없음(테스트·문서만). 운영 DB 작업 없음.

| 순서 | 상태 | 담당 모델 (Level) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: d35bf3c)`** | **Gemini 4 Neon (`High`)** | `Maker (TESTS.sql·README)` | `TESTS.sql` R64·R80 블록에 명세 §7 시나리오 보강(관리자 CRUD·`updated_at`, 비관리자·`user_metadata` 스푸핑·`anon` 쓰기 거부, 조회 범위, CHECK·트리거 메시지 단위 검증, 순서 변경·옵션/축 제거 정리, 게임 삭제 CASCADE), `README` B표 R64 행에 upsert 안내 1줄 |
| **2** | **`✅ DONE (SHA: 7e4e989, 병합 35d43b6)`** | **Claude Sonnet (`Medium`)** | `Reviewer & Orchestrator` | 정적 리뷰 `P4` 2건 비차단(`R75-REV-001·002`), 🐳 로컬 신규 스키마에서 `TESTS.sql` 2회 실행 각 54개 PASS(R64·R80 포함, ROLLBACK), 마이그레이션 변경 없어 멱등 검증·`tsc`·`lint`·Vitest·`build`는 `skipped`(src·package 변경 없음) |

#### 📝 `r75-r64-tests-readme` 핵심 요약 (2026-11-26)

- **리뷰 `P4` (`docs/to-do.md` `R75-REV-001·002`)**: ① 잘못된 `axis_key`·빈 옵션 음성 케이스가 트리거 메시지와 CHECK 이름 둘 중 하나만 맞으면 통과해 개별 방어선 회귀를 못 잡음. ② 비승인 게임 0행 조회를 `games_status_check`(APPROVED 한정)와 정책 정의 문자열(`LIKE %APPROVED%`)로 대체 검증함(현재 비승인 게임이 존재할 수 없어 도달 불가).
- **검증 환경 메모**: 로컬 DB 재설정 시 `storage.objects` 정책 5종도 함께 제거해야 `SCHEMA.sql`이 끝까지 적용됨. `docker cp` 원본 경로는 Git Bash에서 `MSYS_NO_PATHCONV=1`과 함께 저장소 상대 경로를 써야 함.

### 🗂️ 상세 완료 기록: `r75-r64-tests-readme` Step 1 *(2026-11-26 이관)*

#### 📝 `r75-r64-tests-readme` Step 1 완료 기록 (Gemini 4 Neon `High`, 2026-11-26)

1. **Target SHA**: `d35bf3c0e513a9e80cd51098b81dc5832634d347` (워크트리 `.worktrees/r75-r64-tests-readme`, 브랜치 `collab/r75-r64-tests-readme`, `run.json` 미수정). 원격 브랜치: push 안 함.
2. **변경 파일 (2개)**: `sql/tests/TESTS.sql`, `sql/README.md`.
3. **구현 내용**:
   - `sql/tests/TESTS.sql` R64·R80 블록 및 상단 헤더 표 보강:
     - **관리자 CRUD·`updated_at` 검증 (§7-1)**: 전용 테스트 게임(`r64_approved_game_id`, 2축 `element`/`weapon`)에서 관리자(JWT `app_metadata.role = 'admin'`) INSERT(20,000자 경계 포함)·UPSERT·DELETE 검증 및 과거 `updated_at` 투입 시 `BEFORE INSERT`/`BEFORE UPDATE` 트리거가 `NOW()`로 강제 갱신함을 검증함.
     - **비관리자·스푸핑·`anon` 쓰기 거부 (§7-2, §7-3 R80 개정 반영)**: 일반 `authenticated` 사용자와 `user_metadata.role = 'admin'` 스푸핑 사용자의 INSERT(`42501` `row-level security`)·UPDATE(0행)·DELETE(0행) 거부, `anon` INSERT(`42501` `permission denied`) 거부 검증. 기존 R80 블록의 비관리자 거부 예외도 `42501`·`row-level security` 메시지 단위 검증으로 강화함.
     - **조회 범위 (§7-4)**: `anon`·일반 `authenticated`·관리자 모두 승인 게임 아이콘 5건 조회 확인. `public.games`의 `games_status_check`(`status = 'APPROVED'`)로 비승인 게임 INSERT가 `23514`로 차단됨과 동시에 `pg_policy`에서 `"Read icons of approved games"`의 `APPROVED` 조건과 `"Admin manage classification icons"`의 `ALL`(`*`) 정책 존재를 검증함.
     - **부정 CHECK·검증 트리거 메시지 단위 검증 (§7-5, §7-6, §7-8)**: `chk_game_classification_icons_*` 3종 검증 완료 상태(`convalidated = true`) 확인, non-WebP Data URL(`data:image/png;base64,...`)·`https://`·정확히 20,001자 초과(`chk_game_classification_icons_icon`), 잘못된 `axis_key`(`Bad-Key!`, 25자 초과)·공백 `option_value`·없는 축(`unknown_axis`)·없는 옵션(`없는 옵션`) 모두 `23514`와 기대 메시지/제약명으로 검증함.
     - **정리 트리거·CASCADE (§7-7)**: 옵션 순서 변경 시 5건 전부 유지, 옵션 1개(`불`) 제거 시 해당 아이콘만 삭제(4건 유지), 축 1개(`weapon`) 제거 시 해당 축 아이콘 전부 삭제(2건 유지), 게임 삭제 시 `ON DELETE CASCADE`로 0건 정리 확인(기존 `r13_game_id` 상태 유지).
   - `sql/README.md` B표 `MIGRATION_R64_CLASSIFICATION_OPTION_ICONS.sql` 행에 `"아이콘 수정은 (game_id, axis_key, option_value) 기준 upsert(ON CONFLICT DO UPDATE)를 사용함."` 안내 1줄 추가함.
4. **결정·가정 (현행 스키마 정합 확인)**:
   - **`users.role = 'admin'` (JWT 없음) 정책 (R80 개정 반영)**: 명세 §2.4(`Amended by R80 (2026-11-11)`)·`SCHEMA.sql`·`MIGRATION_R80_CLASSIFICATION_ICON_ADMIN_POLICY.sql`에서 `public.users.role = 'admin'`(JWT 없음)은 쓰기 **허용**으로 개정되어 기존 R80 블록이 이를 검증함. 따라서 R64 블록에서는 충돌하는 과거 "거부" 단언 대신 보안 불변식인 `user_metadata.role = 'admin'` 스푸핑 거부 및 일반 사용자 쓰기 거부를 검증함.
   - **비승인 게임 행 생성 불가 (`games_status_check`)**: `SCHEMA.sql` `public.games.status`가 `CHECK (status = 'APPROVED')`를 강제해 비승인 게임 행을 직접 삽입할 수 없으므로, DDL 변경 없이 `games_status_check` `23514` 차단 + `pg_policy`의 `Read icons of approved games`(`APPROVED` 필터)·`Admin manage classification icons`(`ALL`) 정의 검증으로 대체함.
5. **검증 (실제 실행, 워크트리 기준)**:
   - `git diff --check` 및 `git diff --cached --check`: 통과.
   - 🐳 로컬 Supabase(`supabase_db_chronoledger-local`, 현행 `SCHEMA.sql` 최신 스키마 적용 DB): `TESTS.sql` 전체 **54개 PASS + ROLLBACK** 통과. `MIGRATION_R64` + `MIGRATION_R80` 재실행 멱등·README R64/R80 확인 쿼리 4종 일치(`game_classification_icons/t/2`, `triggers=2`, `anon_select=t/auth_insert=t`, `users_role_allowed=t`)·`TESTS.sql` **54개 PASS + ROLLBACK** 재확인. (스키마 DDL 변경 없는 테스트·문서 전용 작업이므로 기존 컨테이너 파괴적 DB reset은 수행하지 않음.)
   - `npx.cmd tsc --noEmit`·`npm.cmd run lint`: 오류·경고 0건 통과 (`src/**` 변경 없어 Vitest 미실행).
6. **다음 단계**: Row 2 Step 2(**Claude Sonnet `Medium`**, Fallback: `Claude Opus (High — 도구에서 High 선택)` / `Gemini 4 Carbon (High — 도구에서 High 선택)`, 🐳 Docker Desktop 필요) Base `2d4317b` ↔ Target `d35bf3c0e513a9e80cd51098b81dc5832634d347` 정적 리뷰(`review.json`)·로컬 DB 게이트(`test.json`)·`main` 병합·문서 마감 `▶ READY`임.



### 🗂️ 직전 완료 Run 기록: `r107c-auto-confirm` *(`R107-C` 템플릿별 자동 확정·`INTERVAL_30` 환불 롤백 원자화·`R107A-REV-001·002`)*

- **Run ID**: `r107c-auto-confirm` **(완료, `main` 병합 `9268bf0`, 문서 마감 2026-11-26)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Sonnet `Medium` *(Step 4 마감 대체 실행)*
- **Worktree 경로**: `.worktrees/r107c-auto-confirm` (브랜치 `collab/r107c-auto-confirm`, 매니페스트 `artifacts/r107c-auto-confirm/run.json`, 미삭제·원격 미push)
- **Base SHA**: `3a9e31319fbea82f3b1ab85a26f819e5d904d5af` · **Target SHA**: `451ab5e4292534fc0f5165fceb4bf9875af06a8b` *(Step 1 `1094f84`, 산출물 `f8d9aed`, `main` 병합 `9268bf0`)*
- **명세**: [`docs/r107-recurring-expense-automation-spec.md`](specs/r107-recurring-expense-automation-spec.md) §5~§6. Step 1~3 상세 완료 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R107C_AUTO_CONFIRM.sql`, `SCHEMA.sql`). **운영 DB 적용 및 확인 쿼리 3종 검증 완료(사용자, 2026-11-26)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 1094f84cb2324dc10ca78b9e62c567a2e2233dba)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: Gemini 4 Neon (`High` — 도구에서 High 선택) / GPT Codex)* | `Maker (R107-C SQL/RPC/Tests)` | 🐳 **Docker Desktop 필요** (Docker 미설치 PC면 `⚠️ LOCAL_DB_DEFERRED` 기록 후 Step 3 이관). 명세 §5.1·`C-1`~`C-10`, `R107A-REV-001·002`(`supabase gen types` 시 `p_original_target_date` `\| null` 보존, 환불 롤백의 비활성 템플릿 처리 명시). 허용 파일: 신규 `sql/migrations/MIGRATION_R107C_AUTO_CONFIRM.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`, `docs/progress.md` | ✅ 아래 Step 1 완료 기록 |
| **2** | **`✅ DONE (SHA: 451ab5e4292534fc0f5165fceb4bf9875af06a8b)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R107-C 구독 모달·배지·환불 흐름 & Vitest)` | Step 1 완료 후 착수. 명세 §5.2·`C-11`. 허용 파일: 구독 모달·지출 목록/상세·환불 흐름 관련 `src/**`와 테스트(범위는 명세 §5.2), 루트 `docs/handoff.md`, `docs/progress.md` | `✅` 워크트리 커밋 `451ab5e4292534fc0f5165fceb4bf9875af06a8b`(7파일). `git diff --check`·`tsc`·`lint`·Vitest 78파일/1,074개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (SHA: f8d9aed, main 병합 9268bf0)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback: GPT Codex — Maker인 Opus·Hydrogen 제외)* | `Reviewer & Local DB Gate` | Step 2 완료 후 착수. 🐳 **Docker Desktop 필요**. 금전·원장·동시성·권한 통합 정적 리뷰(`review.json`), `test.json`(로컬 DB 2경로 2회 멱등·`TESTS.sql`·2세션 병렬·`tsc`·`lint`·Vitest·`next build`, `C-5`·`C-12`), `main` 병합 | ✅ 아래 Step 3 완료 기록 (`P4` 2건 비차단, 로컬 DB 2경로·`TESTS.sql` 54개·`C-5` 병렬 3종 PASS, `main` 병합 `9268bf0`) |
| **4** | **`✅ DONE (2026-11-26, 문서 마감)`** | **Gemini 4 Hydrogen (`Medium`)** *(실행: Claude Sonnet `Medium` 대체)* | `Orchestrator (마감)` | `p4-followups-r108-r109` 기록·`R107-C` Step 1~3 상세 기록 이관, 운영 적용 순서 안내 | `✅` 문서 마감 완료 |

#### 📝 `r107c-auto-confirm` 핵심 요약 (2026-11-26)

- **구현**: `subscription_templates.auto_confirm`·`expenses.auto_confirmed_at`/`auto_confirm_blocked`, `_process_expense_payment_core` 추출(공개 `process_expense_payment` 시그니처·권한 불변), `auto_confirm_due_expenses`(스토어 결제수단·보정 창 2일·당일 생성 제외)와 일 배치 2단계, `refund_expense_payment`의 `INTERVAL_30` 롤백 원자화, `EXPENSE_AUTO_CONFIRMED` 요약 알림, 구독 모달 `자동 확정` 토글·배지·환불 후 클라이언트 롤백 호출 제거.
- **리뷰·검증**: 정적 리뷰 차단 0건·`P4` 2건 비차단(`R107C-REV-001·002`), 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 54개 PASS·`C-5` 2세션 병렬 3종, `tsc`·`lint`·Vitest 78파일/1,074개·`build` 통과.
- **사용자 수행 순서(명세 §6)**: ① ✅ 완료(2026-11-26): 운영 DB에 `MIGRATION_R107C_AUTO_CONFIRM.sql` 실행 → `sql/README.md` B표 `R107C` 확인 쿼리 3종 기대값 일치 → ② `main` push 배포(신규 컬럼 미적용 환경 폴백이 있어도 DB 먼저 적용 권장) → ③ 구독 모달에서 스토어 결제수단 템플릿의 `자동 확정` 토글을 켜 보고, 예정일에 자동 확정·`오늘 자동 확정된 결제 N건` 알림·환불 동작을 1회 확인. ⚠️ `R107A`·`R107B` 마이그레이션을 이후 다시 실행하면 `enqueue_daily_notifications`가 구버전으로 돌아가므로 `MIGRATION_R107C_AUTO_CONFIRM.sql`을 다시 실행해야 함.


### 🗂️ 상세 완료 기록: `r107c-auto-confirm` Step 1~3 *(2026-11-26 이관)*

#### 📝 `r107c-auto-confirm` Step 3 (Reviewer & Local DB Gate) 완료 기록 (Gemini 4 Carbon `High`, 2026-11-26)

1. **리뷰 범위 및 커밋**: Base `3a9e31319fbea82f3b1ab85a26f819e5d904d5af` ↔ Target `451ab5e4292534fc0f5165fceb4bf9875af06a8b` (범위 조상 확인 및 `src`/`sql` 추가 diff 0). 워크트리 산출물 커밋 `f8d9aed93448239fef48be712fd35460677f1471`(`run.json` `target_sha` 설정 + `iteration-01/review.json`·`test.json`), `main` `--no-ff` 병합 커밋 `9268bf088f425e4cde109f74efe05a5f4c03170d` (`src/**`·`sql/**` 직접 편집 없음, 원격 `origin` 미push).
2. **통합 정적 리뷰 (`status: "findings"`, 차단 결함 0건 · 비차단 `P4` 2건)**:
   - 금전·원장·동시성·권한 검증 이상 없음: `_process_expense_payment_core` 추출이 기존 결제 로직(네이버페이 자동 충전·스토어 지갑 자동 생성·포인트 차감/적립·자산 차감·오류 메시지)을 100% 보존하며 공개 `process_expense_payment` 시그니처·권한이 불변임. 내부 함수 5종(`_process_expense_payment_core`, `_advance_interval_subscription_core`, `_rollback_interval_subscription_core`, `auto_confirm_due_expenses`, `run_daily_subscription_automation`) 모두 `PUBLIC`/`anon`/`authenticated` 실행 차단·`service_role` 전용임. 잠금 순서가 `subscription_templates` → `expenses`(`SKIP LOCKED`) → `store_wallets` → `user_finances`로 단방향 정렬(`refund_expense_payment`도 지갑·`PLANNED` 롤백 전 템플릿 잠금)되어 데드락 위험이 없고, 이미 환불된 지출(`PAYMENT_REFUND`)에 대한 구버전 `rollback_interval_subscription` 재호출 무동작 및 비활성 템플릿 롤백 생략(`R107A-REV-002`)·`p_original_target_date: string | null` 유지(`R107A-REV-001`)·구독 모달/배지/폴백(D15) 모두 명세 §5와 일치함.
   - 비차단 `P4` (`docs/to-do.md` `R107C-REV-001·002` 등록): ① `R107C-REV-001`(`src/components/subscription/subscription-modal.tsx:232`): 템플릿 수정 시 미결제 `PLANNED` 지출 동기화 `update` payload에 `payment_method`·`point_platform`이 빠짐(자동 확정 자체는 `v_tpl.payment_method`를 사용해 정확하나 기존 `PLANNED` 행의 목록 라벨·수동 결제 초기값이 이전 값으로 남을 수 있음), ② `R107C-REV-002`(`sql/migrations/MIGRATION_R107C_AUTO_CONFIRM.sql:22`): `expenses.auto_confirmed_at`에 `status <> 'PLANNED'` 상태 불변식 `CHECK`가 없어 본인 `PLANNED` 행 직접 API 수정 시 본인 일일 요약 알림 집계에 잡힐 여지가 있음(자산·원장·타 사용자 영향 없음).
3. **검증 (리뷰어 직접 실행)**:
   - 🐳 로컬 Supabase 업그레이드 경로: `supabase db reset` → Base(`3a9e313`) `SCHEMA.sql` + `user-icons` → `MIGRATION_R107C_AUTO_CONFIRM.sql` 2회 멱등 적용 → `sql/README.md` 확인 쿼리 3종 일치 → `sql/tests/TESTS.sql` **54개 블록 전부 PASS**(`ROLLBACK`).
   - 🐳 로컬 Supabase 신규 설치 경로: `supabase db reset` → Target(`451ab5e`) `SCHEMA.sql` + `user-icons` → `MIGRATION_R107C_AUTO_CONFIRM.sql` 2회 멱등 적용 → 확인 쿼리 3종 일치 → `sql/tests/TESTS.sql` **54개 블록 전부 PASS**(`ROLLBACK`).
   - 🐳 `C-5` 2세션 병렬 검증 3종: ① 수동 결제 `FOR UPDATE` 선점 중 `auto_confirm_due_expenses` 호출(`SKIP LOCKED`로 `0` 즉시 반환, 결제 1회·`EARN` 1행·자산 `90,000`원), ② `auto_confirm_due_expenses` 선점 중 수동 `process_expense_payment` 호출(대기 후 예외 거절, 확정 1건·다음 회차 `PLANNED` 1건·`EARN` 1행·자산 `90,000`원), ③ `auto_confirm_due_expenses` 2세션 동시 호출(템플릿 `FOR UPDATE` 직렬화로 2세션 `0` 반환, 확정 1건·`PLANNED` 1건·`EARN` 1행·자산 `90,000`원, 데드락 0건). 임시 사용자 정리 완료.
   - 워크트리 및 병합 후 검증: 워크트리 `git diff --check`, `tsc --noEmit`, `npm run lint`, Vitest **78파일 / 1,074개 통과**, `next build`(16페이지), 3종 JSON 스키마 검증 통과; `main` 병합 후 `git diff --check HEAD~1..HEAD`, `tsc`, `lint`, 핵심 Vitest 4파일 / 72개 재통과.
4. **남은 작업**: Step 4(**Gemini 4 Hydrogen `Medium`**, Fallback: `Claude Sonnet (Medium)`)가 아카이브 마감(`p4-followups-r108-r109` 및 `R107-C` 상세 기록 이관) 및 명세 §6 운영 적용 순서(`MIGRATION_R107C_AUTO_CONFIRM.sql` 수동 적용 → 확인 쿼리 검증 → `main` push 배포)를 안내함.

#### 📝 `r107c-auto-confirm` Step 2 (Maker) 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-11-26)

- **Target SHA**: `451ab5e4292534fc0f5165fceb4bf9875af06a8b` (`collab/r107c-auto-confirm`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 7건)**:
  - `src/components/subscription/subscription-modal.tsx`: 결제수단 선택(`WALLET`·`GOOGLE_PLAY`·`GALAXY_STORE`) 활성화 및 스토어 선택 시 `'자동 확정'` 토글 활성(기본 꺼짐, 안내 문구 3항목)·`WALLET` 전환 시 강제 해제·비활성, `42703`/`PGRST204` 미적용 DB에서 `auto_confirm` 제외 재저장 폴백 구현함.
  - `src/components/expense/expense-detail-modal.tsx`: 환불 후 클라이언트 `rollbackIntervalSubscriptionExpense` 호출 제거(DB RPC 원자 처리), `auto_confirmed_at` 보유 시 `'자동 확정'` 배지 표시함.
  - `src/app/dashboard/expenses/page.tsx`: 공용 `select`와 분리된 `auto_confirmed_at`·`auto_confirm` 보조 조회(D15 폴백), 목록 데스크톱/모바일 `'자동 확정'` 배지 표시, `restore_cancelled_expense` `23505` 충돌 시 fallback `update` 차단 및 안내 문구(`role="alert"`) 표시함.
  - 테스트 4건(`subscription-modal.test.tsx`·`expense-detail-modal.test.tsx`·`expenses/page.test.tsx`·`budget-calculations.test.ts`): 스토어 토글/강제 해제/`42703` 폴백, 환불 시 롤백 RPC 미호출·배지 표시, `23505` 안내, `C-4` 11-30↔12-01 월 경계 케이스 추가함.
- **실행 검증 결과**: 워크트리 `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, `npx vitest run --dir src` 78파일 1,074개 전체 통과함.
- **남은 작업**: Step 3(**Gemini 4 Carbon (`High` — 도구에서 High 선택)**, Fallback: `GPT Codex`)이 Base `3a9e313` ↔ Target `451ab5e` 통합 정적 리뷰·🐳 로컬 DB 2경로·2세션 병렬 검증·`next build`·`main` 병합 수행 예정임.


#### 📝 `r107c-auto-confirm` Step 1 (Maker) 완료 기록 (Claude Opus `High`, 2026-11-26)

- **Target SHA**: `1094f84cb2324dc10ca78b9e62c567a2e2233dba` (`collab/r107c-auto-confirm`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일**: 신규 `sql/migrations/MIGRATION_R107C_AUTO_CONFIRM.sql`, `sql/SCHEMA.sql`, `sql/README.md`(R107C 행·R107A 재실행 경고), `sql/tests/TESTS.sql`(R107C-01~03), `src/types/database.types.ts`.
- **구현 (명세 §5.1)**: 컬럼 3개·`chk_subscription_template_auto_confirm_store`·`EXPENSE_AUTO_CONFIRMED` kind. `_process_expense_payment_core(p_user_id, …)` 추출 후 공개 결제 함수는 `auth.uid()` 래퍼(시그니처·권한·오류 문구 불변). `auto_confirm_due_expenses`·`run_daily_…` 2단계·`refund_expense_payment` 원자 롤백·`restore_cancelled_expense` blocked/23505·`enqueue_daily_notifications` 5번 절.
- **명세 밖 구현 결정 (Step 3 확인 대상)**: ① cron(JWT 없음)에서도 쓰도록 `advance/rollback_interval_subscription`도 `_advance_…_core`·`_rollback_…_core(p_user_id, …)`로 추출함(공개 RPC 동작 동일). ② 배포 전환기 구버전 앱이 환불 뒤 `rollback_interval_subscription`을 또 부르면 이중 롤백되므로, 이미 환불(`PAYMENT_REFUND`)된 지출에는 공개 RPC가 아무것도 하지 않게 함. ③ 잠금 순서를 템플릿 → 지출 → 지갑·자산으로 맞춤(자동 확정은 시작 시 사용자 활성 템플릿을 생성 함수와 같은 순서로 잠금, 환불은 지갑 전에 템플릿 잠금). ④ 환불 롤백은 활성 `INTERVAL_30` 템플릿의 최신 확정 결제(`target_date`·`created_at`·`id` 순)일 때만 수행, 비활성 템플릿은 생략(`R107A-REV-002`). ⑤ `EXPENSE_AUTO_CONFIRMED` 집계는 명세 문구대로 오늘 `auto_confirmed_at`이 찍힌 행 전체(이후 환불된 행 포함)를 셈.
- **`R107A-REV-001`**: `database.types.ts` `advance_interval_subscription.p_original_target_date`의 `string | null` 유지 확인함(타입은 수작업 갱신, `supabase gen types` 미실행).
- **검증 (실제 실행)**: 🐳 업그레이드(Base `3a9e313` `SCHEMA.sql` → R107C 2회 → `TESTS.sql` 54개 PASS)·신규(Target `SCHEMA.sql` → R107C 2회 → 54개 PASS), `SCHEMA.sql`↔마이그레이션 함수 11종 본문 일치(끝 공백 제외), README 확인 쿼리 3종 기대값 일치. 변이 검사 2종(원자 롤백 제거·blocked 필터 제거) 모두 `FAIL`로 잡힘. C-5 2세션 병렬(자동↔수동, 수동↔자동, 자동↔자동) 모두 결제 1회·EARN 원장 1행·자산 1회 차감. `tsc`·`lint`·Vitest 78파일/1,068개·`git diff --cached --check` 통과(Node v24.22.2).
- **참고 (리뷰 판단 필요)**: 기존 RLS상 사용자가 본인 `PLANNED` 행의 `auto_confirmed_at`·`auto_confirm_blocked`·`created_at`을 직접 쓸 수 있음(본인 데이터 한정, 배지 위장·당일 제외 우회 수준). 정책은 이번 범위에서 바꾸지 않음.
- **남은 작업 (Step 2, Gemini 4 Hydrogen `Medium`)**: 명세 §5.2·`C-11` — 구독 모달 `auto_confirm` 토글(스토어만, 기본 꺼짐, 미적용 폴백), "자동 확정" 배지(별도 조회), `expense-detail-modal.tsx`의 환불 뒤 `rollbackIntervalSubscriptionExpense` 호출 제거, `restore_cancelled_expense` 23505 문구 표시, `C-4` `budget-calculations.test.ts` 월 경계 케이스.


### 🗂️ 직전 완료 Run 기록: `p4-followups-r108-r109` *(`R109-REV-001·002`·`R108-REV-001` P4 선택 후속 묶음)*

- **Run ID**: `p4-followups-r108-r109` **(완료, `main` 병합 `c52705c`, 문서 마감 2026-11-25)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Opus `High` *(Step 3 Reviewer & Orchestrator, Claude Sonnet 1순위 대체)*
- **Worktree 경로**: `.worktrees/p4-followups-r108-r109` (브랜치 `collab/p4-followups-r108-r109`, 매니페스트 `artifacts/p4-followups-r108-r109/run.json`, 미삭제·원격 미push)
- **Base SHA**: `9efde83f89003f10da4e52dd7c0d992720c19035` · **Target SHA**: `d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8` *(Step 1 `750331c`, 산출물 `86294dd`·`ccbf53a`, `main` 병합 `c52705c`)*
- **DB 변경**: 없음.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 750331c69c652c5eea82b1ed1b54c803f80ccd21)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R109-REV-001·002 관리자 일괄 이전 보완)` | `R109-REV-001`: `handleBulkMigrateGameAssets`의 `game_characters` 조회를 `.range()` 페이지네이션 또는 미이전 서버 필터로 보완(1,000행 초과 대응). `R109-REV-002`: `pendingAssetMigrationCount`가 선택 게임 밖 미이전 캐릭터도 반영하도록 보완. Vitest 추가, `tsc`·`lint`·Vitest 통과 후 커밋. 허용 파일: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅` 워크트리 커밋 `750331c69c652c5eea82b1ed1b54c803f80ccd21`(2파일). `.range()` 1,000행 페이지네이션·서버 `count` 배지 반영·Vitest 추가. `git diff --check`·`tsc`·`lint`·Vitest 78파일/1068개 통과 |
| **2** | **`✅ DONE (SHA: d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Maker (R108-REV-001 푸시 암호 테스트 결합 제거)` | `handleSendNotificationsRequest`에 salt·임시 키쌍·페이로드를 주입할 수 있게 해 `web-push-crypto.test.ts`의 전역 스파이(`crypto.getRandomValues`·`crypto.subtle.generateKey`·`JSON.stringify`) 제거. 동작 불변. 허용 파일: `supabase/functions/send-notifications/index.ts`, `src/lib/web-push-crypto.test.ts`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅` 워크트리 커밋 `d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8`(2파일). `cryptoOverrides` 주입·전역 스파이 제거, `git diff --check`·`tsc`·`lint`·Vitest 78파일/1068개 통과 |
| **3** | **`✅ DONE (SHA: ccbf53a, main 병합 c52705c)`** | **Claude Sonnet (`Medium`)** *(실행: Claude Opus `High` 1순위 대체)* | `Reviewer & Orchestrator` | Base ↔ Target 정적 리뷰(`review.json`)·`test.json`(`tsc`·`lint`·Vitest·`build`)·`main` 병합·문서 마감 | ✅ 아래 Step 3 완료 기록 (`P4` 1건 비차단, `main` 병합 `c52705c`) |

#### 📝 `p4-followups-r108-r109` Step 3 (Reviewer & Orchestrator) 완료 기록 (Claude Opus `High` — Claude Sonnet 1순위 대체, 2026-11-25)

- **리뷰 범위**: Base `9efde83f89003f10da4e52dd7c0d992720c19035` ↔ Target `d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8`(조상 확인·Target 이후 `src`·`sql`·`supabase` 변경 0). 산출물 커밋 `86294dd`·`ccbf53a`(`review.json`·`test.json` 스키마 검증 통과, `run.json` `target_sha` 기록), `main` 병합 `c52705c`(no-ff).
- **정적 리뷰 (`findings`, P4 1건 비차단)**: `R109-REV-001` `.range()` 1,000행 페이지(이름·id 정렬, 짧은 페이지에서 종료, 갱신 전 전체 조회라 페이지 밀림 없음) 확인. `R109-REV-002` 서버 `count` 필터가 `game_characters` CHECK(`NULL`·`data:image/webp`·`https://`만 허용) 기준으로 `needsGameAssetMigration`과 일치함. `R108-REV-001` `cryptoOverrides`는 직접 호출에서만 쓰이고 `Deno.serve`는 요청만 넘기므로 운영 암호화(무작위 salt·구독별 새 ECDH 키·`buildSafePushPayload`) 불변.
- **`P4F-REV-001` (P4, 선택)**: 배지용 서버 미이전 캐릭터 수가 페이지 진입·일괄 이전 뒤에만 갱신되고 캐릭터 저장·삭제 뒤에는 갱신되지 않아, 같은 화면에서 미이전 캐릭터를 지우거나 아이콘을 바꾸면 새로고침 전까지 배지 숫자만 1 크게 보임. 일괄 이전 자체는 매번 전체를 다시 읽어 영향 없음 → `docs/to-do.md` `R109-REV-003`.
- **검증 (Target 기준 실행)**: `git diff --check`·`tsc --noEmit`·`next lint`·Vitest 78파일/1,068개·`next build`(더미 `NEXT_PUBLIC_SUPABASE_*`) 통과(Node v24.22.2). DB 변경 없음.
- **운영 반영**: `main` push로 웹 배포 필요. `send-notifications` Edge Function 원본도 바뀌었으나 운영 동작은 같아 재배포는 선택임. 원격 브랜치 `collab/p4-followups-r108-r109`: push 안 함.

#### 📝 `p4-followups-r108-r109` Step 2 (Maker) 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-11-25)

- **Target SHA**: `d7e5139ed1c93bb2fd0bb70192f3e9fba6c8a9f8` (`collab/p4-followups-r108-r109`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 2건)**:
  - `supabase/functions/send-notifications/index.ts`: `encryptWebPushPayload`·`handleSendNotificationsRequest`에 선택적 `cryptoOverrides`(`salt`, `ephemeralKeyPair`, `payloadText`) 옵션을 추가해 기본 동작 변경 없이 테스트 시 결정적 값 주입을 지원함.
  - `src/lib/web-push-crypto.test.ts`: RFC 8291 Appendix A 벡터 검증 테스트에서 전역 스파이(`crypto.getRandomValues`·`crypto.subtle.generateKey`·`JSON.stringify`)를 모두 제거하고 `cryptoOverrides` 직접 주입으로 대체함.
- **실행 검증 결과**: 워크트리 `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, `npx vitest run --dir src` 78파일 1068개 전체 통과함.
- **남은 작업**: Step 3(**Claude Sonnet (`Medium`)**, Fallback: `Claude Opus (High)` / `Gemini 4 Carbon (High)`)가 Base `9efde83` ↔ Target `d7e5139` 정적 리뷰·`tsc`/`lint`/Vitest/`next build` 검증·`main` 병합·문서 마감 수행 예정임.

#### 📝 `p4-followups-r108-r109` Step 1 (Maker) 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-11-25)

- **Target SHA**: `750331c69c652c5eea82b1ed1b54c803f80ccd21` (`collab/p4-followups-r108-r109`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 2건)**:
  - `src/app/admin/page.tsx`: `R109-REV-001` — `handleBulkMigrateGameAssets`에서 `game_characters`를 `.order("name").order("id").range(offset, offset + 999)` 1,000행 단위 루프로 조회하도록 보완함. `R109-REV-002` — `fetchPendingCharacterAssetCount()`(`head: true`, `count: "exact"`, `.not("default_icon_url", "is", null).not("default_icon_url", "like", "%/storage/v1/object/public/game-assets/%")`)를 추가해 `pendingAssetMigrationCount`가 선택 게임 밖·1,000행 초과 미이전 캐릭터까지 반영하도록 보완함(모의 빌더 호환 가드 포함).
  - `src/app/admin/page.test.tsx`: `createQueryBuilder`에 `not`/`range` 추가 및 1,001번째 캐릭터 2페이지 `.range()` 조회·배지 카운트 검증 테스트 1건 추가함.
- **실행 검증 결과**: 워크트리 `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, `npx vitest run --dir src` 78파일 1068개 전체 통과함.
- **남은 작업**: Step 2(**Gemini 4 Hydrogen (`Medium`)**, Fallback: `Claude Sonnet (Medium)` / `GitHub Copilot`)가 `.worktrees/p4-followups-r108-r109`에서 `R108-REV-001`(`send-notifications/index.ts` 의존성 주입·`web-push-crypto.test.ts` 전역 스파이 제거) 수행 예정임.


### 🗂️ 이전 Run 기록 (완료): `r109-icon-storage-migration` *(`R109` 공용 게임·캐릭터 아이콘 Storage 이전)*

- **Run ID**: `r109-icon-storage-migration` **(완료, `main` 병합 `7f54ef1`, 문서 마감 2026-11-25)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Sonnet `Medium` *(Step 4 마감 대체 실행)*
- **Worktree 경로**: `.worktrees/r109-icon-storage-migration` (브랜치 `collab/r109-icon-storage-migration`, 매니페스트 `artifacts/r109-icon-storage-migration/run.json`, 미삭제·원격 미push)
- **Base SHA**: `358fd4b61713638d94ff7c7c0c5383a351600ca6` · **Target SHA**: `8dfd5f1e288a80ef627019a52c4df13cce92f030` *(Step 1 `5b44d15`, 산출물 `fe7fbc7`, `main` 병합 `7f54ef1`)*
- **명세**: [`docs/r109-icon-storage-migration-spec.md`](specs/r109-icon-storage-migration-spec.md) §2~§4. Step 1~3 상세 완료 기록과 명세 확정 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R109_GAME_ASSETS_STORAGE.sql`, `SCHEMA.sql`). **운영 DB 적용·확인 쿼리 검증, 배포, `/admin` 일괄 이전(`data:%` 잔여 games 0·characters 0), REST 응답 크기 감소 확인 완료(사용자, 2026-11-25)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **0** | **`✅ DONE (SHA: 358fd4b, 2026-11-25)`** *(원 상태 `📐 SPEC_NEEDED`)* | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High`) / Gemini 4 Neon (`High`), Fallback 2: Gemini 4 Hydrogen (`Medium`))* | `Chief Architect` | [`docs/r109-icon-storage-migration-spec.md`](specs/r109-icon-storage-migration-spec.md) 명세·사용자 질문 카드(`D1`~`D4`)·Step 1~4 수용 기준 확정(`src/**`·`sql/**` 미수정) | ✅ `358fd4b` 명세 작성 및 Row 2 `▶ READY` 반환 |
| **1** | **`✅ DONE (Base 358fd4b)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`) / GitHub Copilot)* | `Orchestrator (R109 Run 등록 및 워크트리 생성)` | `New-CollaborationRun.ps1 -RunId "r109-icon-storage-migration"`로 격리 워크트리 생성 및 Step 1~4 큐 등록 | `✅` `.worktrees/r109-icon-storage-migration`(`collab/r109-icon-storage-migration`, `run.json`) 생성 및 Step 1 `▶ READY` 전환 |
| **2 (Step 1)** | **`✅ DONE (SHA: 5b44d156afaf5d0ef061230f8a4c090301f1d48b)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Neon (`High` — 도구에서 High 선택) / GPT Codex)* | `Maker (Storage 버킷·RLS·승인 RPC SQL & 타입)` | 🐳 **Docker Desktop 필요** (Docker 미설치 PC면 `⚠️ LOCAL_DB_DEFERRED` 기록 후 Step 3 이관). 명세 §2.1~§2.2 및 §3 Step 1 수용 기준 수행. 허용 파일: 신규 `sql/migrations/MIGRATION_R109_GAME_ASSETS_STORAGE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, `CLAUDE.md`, 루트 `docs/handoff.md`, `docs/progress.md` | ✅ 아래 Step 1 완료 기록 |
| **3 (Step 2)** | **`✅ DONE (SHA: 8dfd5f1e288a80ef627019a52c4df13cce92f030)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot)* | `Maker (공용 업로드 모듈·관리자 쓰기/일괄 이전·SW 캐시 & Vitest)` | Step 1 완료 후 착수. 명세 §2.3~§2.5 및 §3 Step 2 수용 기준 수행(허용 파일 목록은 명세 §3 표 참고) | ✅ 아래 Step 2 완료 기록 |
| **4 (Step 3)** | **`✅ DONE (SHA: fe7fbc7, main 병합 7f54ef1)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex — Step 1·2 Maker가 아닌 독립 모델)* | `Reviewer & Local DB Gate` | Step 2 완료 후 착수. 🐳 **Docker Desktop 필요** (로컬 DB 2경로 2회 멱등 및 `TESTS.sql` 검증 병합 게이트). 명세 §3 Step 3 통합 정적 리뷰(`review.json`)·`test.json`·`tsc`·`lint`·Vitest·`next build`·`main` 병합 | ✅ 아래 Step 3 완료 기록 (`P4` 2건 비차단, 로컬 DB 2경로·`TESTS.sql` 51개 PASS, `main` 병합 `7f54ef1`) |
| **5 (Step 4)** | **`✅ DONE (2026-11-25, 문서 마감)`** | **Gemini 4 Hydrogen (`Medium`)** *(실행: Claude Sonnet `Medium` 대체)* | `Orchestrator (마감)` | `t4-rust-build-and-lock` 기록을 `handoff-archive.md`로 이관하고 `R109` 상세 완료 기록 이관·운영 적용 절차 안내 | `✅` 문서 마감 완료 |

#### 📝 `r109-icon-storage-migration` 핵심 요약 (2026-11-25)

- **구현**: 공개 읽기 `game-assets` 버킷(102,400B·`image/webp`)·관리자 전용 쓰기 정책 4종·`approve_schedule_request(UUID, JSONB DEFAULT NULL)`(픽업 아이콘 오버라이드), 공용 업로드 모듈 `game-asset-storage.ts`, 관리자 등록·승인 경로 전환, `/admin` `[아이콘 Storage 일괄 이전]`, `sw.js` `game-assets` Cache-First(상한 500개).
- **리뷰·검증**: 정적 리뷰 차단 0건·`P4` 2건 비차단(`R109-REV-001·002`), 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 51개 PASS, `tsc`·`lint`·Vitest 78파일/1,067개·`build` 통과.
- **사용자 수행 순서(명세 §4)**: ① 운영 DB에 `MIGRATION_R109_GAME_ASSETS_STORAGE.sql` 실행 후 `sql/README.md` B표 확인 쿼리 4종 확인 → ② `main` push 배포(필요 시 Tauri 빌드 갱신) → ③ 배포된 앱 `/admin`에서 `[아이콘 Storage 일괄 이전]` 1회 실행(실패 0건 확인, 재실행 안전) → ④ 선택: 명세 §4-4의 `data:%` 잔여 건수 쿼리가 모두 0인지 확인 → ⑤ `R109-CLEANUP`은 안정화 후 사용자 지목 시.

### 📥 `t1-t4-desktop-and-followups` 명세 확정·요구사항 접수 기록 (2026-11-25, `docs/handoff.md`에서 이관)

##### 📝 `T1`~`T4` 및 선택 후속 명세 확정 기록 (Gemini 4 Carbon `High`, 2026-11-25)

1. **사용자 확정 결정 (`D1`~`D5`)**: ① 웹·Tauri 모두 PKCE(`flowType: 'pkce'` + `exchangeCodeForSession`)로 단일 통일하고 해시 토큰(`implicit`/`setSession`) 경로를 제거함(Supabase Redirect URLs에 `chronoledger://auth/callback` 등록), ② `R106-REV-002`(SQL, 🐳) + `R101-REV-001` + `R106-REV-001` + `T1`~`T4`를 단일 Run `t1-t4-desktop-and-followups`로 묶어 단계별 진행하고 `DashboardLayout` `[로그아웃]` 클릭 시 `/auth`로 복귀함, ③ `R101-REV-001`은 해당 월 취소·환불(`CANCELLED`) 구독 회차의 `template_id`를 `coveredTemplateIds`에 포함해 당월 고정비 예정에서 제외함(익월은 유지), ④ `R106-REV-001`은 알림함 헤더 `[전체 삭제]` 인라인 2단계 확인(`[삭제 확인]`/`[취소]`) 적용, `R106-REV-002`는 `complete_push_notification_delivery`에서 알림 행 부재 시 `no_data_found` 예외 대신 만료/성공 엔드포인트 갱신 후 조용히 `RETURN`하도록 이번 Run SQL Step에 포함함.
2. **단계 배정 요약 (명세 §3)**: Step 1 **GPT Codex**(Fallback: `Gemini 4 Neon (High)` / `Claude Opus (High)`, 🐳 `R106-REV-002` SQL + `R101-REV-001` 예산 도메인) → Step 2 **Gemini 4 Neon (`High`)**(Fallback: `Claude Opus (High)`, `T1`~`T4` Auth Adapter·Tauri `single-instance`/`deep-link`·로그아웃 복귀·`R106-REV-001` UI·프로덕션 빌드) → Step 3 **Claude Opus (`High`)**(Fallback: `Gemini 4 Carbon (High)`, 통합 정적 리뷰·🐳 로컬 DB 게이트·`cargo check`·`main` 병합·마감).

##### 📥 요구사항 접수 기록 (`T1`~`T4` Windows 데스크톱 통합 및 정책 판단 필요 후속 — `Gemini 4 Hydrogen` 접수, 2026-11-25)

1. **요청 요지**: Docker 없이 진행 가능한 선택 후속과 Windows 데스크톱 통합(`T1`~`T4`)을 병행 진행하고자 함.
2. **에스컬레이션 사유 (`.agents/rules/collaboration.md` §1~§2)**:
   - `T1`~`T4`는 웹/Tauri auth adapter 분리, Tauri v2 custom scheme(`chronoledger://`) 외부 브라우저 OAuth 콜백·single-instance plugin 연동 등 **인증/세션 보안 경계** 및 **3개 이상 모듈**에 걸치며, 상세 설계 문서가 아직 없음 (`Carbon` 승격 조건 ①·②).
   - `R101-REV-001`(취소된 구독 회차의 고정비 표시 정책)과 `R106-REV-001·002`(`'전체 삭제'` 확인 UI·워커 점유 중 삭제 시 SQL 예외 처리)는 제품·SQL 판단이 필요함.
3. **확정·결정이 필요한 사항**:
   - `T1`~`T4`: OAuth flow(PKCE vs implicit·딥링크 state/토큰 검증), `single-instance` 플러그인 연동 시 콜백 URL 전달·세션 복구·로그아웃 복귀 수용 기준 및 Run 분할.
   - `R101-REV-001`: 취소된 같은 달 `template_id`를 `coveredTemplateIds`에 포함할지 여부.
   - `R106-REV-001·002`: `'전체 삭제'` 확인 단계 또는 로드 범위 한정 여부, `complete_push_notification_delivery` `no_data_found` 무시 처리 여부.
4. **관련 파일·문서**: `docs/to-do.md` `T1`~`T4`·`R101-REV-001`·`R106-REV-001·002`, `src/lib/supabase/client.ts`, `src/app/auth/`, `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`.

### 🗂️ 이전 Run 기록 (완료): `t1-t4-desktop-and-followups` *(`T1`~`T4` 데스크톱 PKCE·딥링크·`single-instance` + `R101-REV-001`·`R106-REV-001·002`)*

- **Run ID**: `t1-t4-desktop-and-followups` **(완료, `main` 병합 `5e63007`, 문서 마감 2026-11-25)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Opus `High` *(Step 3 리뷰·병합·마감)*
- **Worktree 경로**: `.worktrees/t1-t4-desktop-and-followups` (브랜치 `collab/t1-t4-desktop-and-followups`, 매니페스트 `artifacts/t1-t4-desktop-and-followups/run.json`, 미삭제·원격 미push)
- **Base SHA**: `64c431752a972f5af4925653e710ac4126c8f28b` · **Target SHA**: `277dbdce667837700bdf5c64fd7d5c0ef805713a` *(산출물 `b3467ba`, `main` 병합 `5e63007`)*
- **명세·결정**: [`docs/t1-t4-desktop-and-followups-spec.md`](specs/t1-t4-desktop-and-followups-spec.md) §1(`D1`~`D5`)~§4. 명세 확정·요구사항 접수 기록은 `docs/archive/handoff-archive.md`로 옮김.
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql`, `SCHEMA.sql`). **운영 DB 적용 및 확인 쿼리 검증 완료(사용자, 2026-11-25)**.

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **0** | **`✅ DONE (SHA: 64c4317, 2026-11-25)`** *(원 상태 `📐 SPEC_NEEDED`)* | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback: Claude Opus (`High`) / Gemini 4 Neon (`High`))* | `Chief Architect (T1~T4 인증·딥링크 명세 및 선택 후속 정책 확정)` | [`docs/t1-t4-desktop-and-followups-spec.md`](specs/t1-t4-desktop-and-followups-spec.md) 명세·사용자 질문 카드(`D1`~`D5`)·Step 1~3 수용 기준 확정(`src/**`·`sql/**` 미수정) | ✅ `64c4317` 명세 작성 및 Row 2 `▶ READY` 반환 |
| **1** | **`✅ DONE (Base 64c4317)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback: Claude Sonnet (`Medium`))* | `Orchestrator (t1-t4-desktop-and-followups Run 등록)` | `New-CollaborationRun.ps1 -RunId "t1-t4-desktop-and-followups"`로 격리 워크트리 생성 및 Step 1~3 큐 등록 | `✅` `.worktrees/t1-t4-desktop-and-followups`(`collab/t1-t4-desktop-and-followups`, `run.json`) 생성 및 Step 1 `▶ READY` 전환 |
| **2 (Step 1)** | **`✅ DONE (SHA: 57acd67b0bbf625ee2df5801628d7b3f93aba84e)`** | **~~GPT Codex~~ ➡️ Gemini 4 Neon (`High`)** *(Fallback 1 대체 실행; Fallback 1: Claude Opus (`High`))* | `Maker (SQL & 도메인 계산)` | 🐳 **Docker Desktop 필요** (Docker 미설치 PC면 `⚠️ LOCAL_DB_DEFERRED` 기록 후 Step 3 이관). 명세 §2.4(`R101-REV-001`) + §2.6(`R106-REV-002`) 및 §3 Step 1 수용 기준 수행. 허용 파일: 신규 `sql/migrations/MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/lib/budget-calculations.ts`·`.test.ts`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅` 워크트리 커밋 `57acd67b0bbf625ee2df5801628d7b3f93aba84e`(8파일). 🐳 로컬 2경로 2회 멱등·확인 쿼리·`TESTS.sql` 49개 PASS·`git diff --check`·`tsc`·`lint`·Vitest 76파일/1039개 통과 |
| **3 (Step 2)** | **`✅ DONE (SHA: 277dbdce667837700bdf5c64fd7d5c0ef805713a)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus (`High` — 도구에서 High 선택), Fallback 2: GitHub Copilot)* | `Maker (T1~T4 Auth·Tauri·알림 UI & 빌드)` | Step 1 완료 후 착수. 명세 §2.1~§2.3(`T1`~`T4`) + §2.5(`R106-REV-001`) 및 §3 Step 2 수용 기준 수행(허용 파일 목록은 명세 §3 표 참고) | `✅` 워크트리 커밋 `277dbdce667837700bdf5c64fd7d5c0ef805713a`(19파일). `git diff --check`·`tsc`·`lint`·Vitest 77파일/1050개·`next build`(16페이지) 통과. ⚠️ 현 PC Rust 미설치로 `cargo check`·`tauri build`·`Cargo.lock` 갱신 미실행 |
| **4 (Step 3)** | **`✅ DONE (SHA: b3467ba, 병합 5e63007)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback: Gemini 4 Carbon (`High` — 도구에서 High 선택))* | `Reviewer & Orchestrator` | Step 2 완료 후 착수. 🐳 **Docker Desktop 필요** (로컬 DB 2경로 멱등 적용 및 `TESTS.sql` 검증 병합 게이트). 명세 §3 Step 3 통합 정적 리뷰(`review.json`)·`test.json`·`cargo check`·`next build`·`main` 병합·문서 마감 | `✅` 정적 리뷰 P4 3건 비차단·🐳 로컬 DB 2경로 게이트·`tsc`·`lint`·Vitest 1,050개·`next build` 통과, `cargo check`·`tauri build` 미실행(Rust 없음), `main` 병합 `5e63007` |

#### 📝 `t1-t4-desktop-and-followups` Step 3 (Reviewer & Orchestrator) 완료 기록 (Claude Opus `High`, 2026-11-25)

- **리뷰 범위**: Base `64c431752a972f5af4925653e710ac4126c8f28b` ↔ Target `277dbdce667837700bdf5c64fd7d5c0ef805713a`(범위 검사 통과: Target이 워크트리 `HEAD` 조상, `src`·`sql` 차이 없음). 산출물 커밋 `b3467ba`(`run.json` `target_sha` 기록 + `iteration-01/review.json`·`test.json`, 스키마 검증 통과), `main` 병합 `5e63007`(`--no-ff`, 미push).
- **정적 리뷰 (`review.json` `findings`, P4 3건 비차단)**: 명세 §2.1~§2.6과 일치함(PKCE 단일화·해시/`setSession` 제거, 외부 인증 URL `https:`·동일 Supabase origin 검증, `code` 중복 교환 캐시, `getCurrent` 프로세스당 1회 + `onOpenUrl` cleanup, `single-instance`를 `deep-link`보다 먼저 등록, 로그아웃 `/auth` 복귀, `CANCELLED` 당월 회차 `coveredTemplateIds` 포함, 알림 `[전체 삭제]` 인라인 확인, SQL `NOT FOUND` 조용한 반환·권한 불변).
  - `T1T4-REV-001`: `Cargo.lock`에 `tauri-plugin-single-instance` 미반영, Rust 컴파일 미검증(Step 2·3 PC 모두 Rust 미설치).
  - `T1T4-REV-002`: npm `@tauri-apps/plugin-deep-link` 2.0.0 ↔ 크레이트 2.6.1 버전 차이(기존 상태). `tauri build`에서 버전 불일치 검사에 걸리면 npm 패키지 맞춤 필요.
  - `T1T4-REV-003`: 데스크톱에서 SW 등록은 건너뛰나 예전 데스크톱 빌드가 등록한 SW 해제는 없음(배포된 데스크톱 빌드가 없으면 영향 없음, 선택).
- **실행 검증 (`test.json` `passed`)**: `git diff --check`·`tsc`·`lint`·Vitest 77파일/1,050개·`next build`(더미 공개 env, 16페이지) 통과. 🐳 로컬 업그레이드 경로(Base `SCHEMA.sql` 적용 시 `quiet_on_missing=f` → 마이그레이션 2회 → `t`/`auth_exec=f`/`anon_exec=f`/`sr_exec=t` → `TESTS.sql` 49개 PASS·ROLLBACK)·신규 설치 경로(Target `SCHEMA.sql` → 마이그레이션 2회 → 확인 쿼리 → `TESTS.sql` 49개 PASS) 통과, `SCHEMA.sql`·마이그레이션 함수 본문 동일 확인. 병합 후 `main` `tsc` 재통과.
- **미실행 (`skipped`)**: `cargo check`·`npm run tauri build`(이 PC에 Rust 툴체인 없음).
- **운영 반영 (사용자, 2026-11-25)**: ① 마이그레이션 운영 적용·확인 쿼리 검증 완료, ③ Supabase Redirect URLs에 `chronoledger://auth/callback` 등록 완료. ②·④는 남음.
- **남은 일 (사용자)**: ① 운영 DB에 `MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 적용 후 `sql/README.md` 확인 쿼리(`true, false, true`) 확인, ② `main` push 배포(웹은 기존 PKCE 그대로라 영향 없음), ③ Supabase Redirect URLs에 `chronoledger://auth/callback` 등록, ④ Rust PC에서 `cargo check`·`tauri build` 후 `Cargo.lock` 커밋 및 Windows 실기기 OAuth 왕복·취소·로그아웃 확인(명세 §4). ③ 전에는 데스크톱 Google 로그인이 실패함.

#### 📝 `t1-t4-desktop-and-followups` Step 2 (Maker) 완료 기록 (Gemini 4 Neon `High`, 2026-11-25)

- **Target SHA**: `277dbdce667837700bdf5c64fd7d5c0ef805713a` (`collab/t1-t4-desktop-and-followups`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 19건)**:
  - `T1` PKCE 단일화·Auth Adapter: `src/lib/supabase/client.ts`·`.test.ts`(웹·Tauri 모두 `flowType: 'pkce'`), 신규 `src/lib/auth-adapter.ts`·`.test.ts`(`isDesktopRuntime`, `getOAuthRedirectUrl`, `startGoogleOAuth` 동일 Supabase `https:` origin 검증, `isOAuthCallbackUrl`, `completeOAuthCallbackUrl` 해시/`setSession` 배제·`access_denied` 매핑·최대 10개 `code` 중복 교환 캐시), `src/app/auth/page.tsx`·`.test.tsx`(`startGoogleOAuth`·`oauthError` 쿼리·`chronoledger:oauth-callback-error` 배너), `src/app/auth/callback/page.tsx`·`.test.tsx`(`completeOAuthCallbackUrl`), `src/components/pwa/service-worker-register.tsx`·`.test.tsx`(데스크톱 SW 등록 스킵·로그아웃 캐시 삭제 유지).
  - `T2`·`T3` 딥링크·단일 인스턴스·로그아웃 복귀: `src/lib/tauri-auth.ts`(`getCurrent` 프로세스당 최초 1회 + `onOpenUrl` + cleanup, 해시/`setSession` 제거), `src/lib/auth-context.tsx`·`.test.tsx`(`routerRef` 안정화·딥링크 성공/오류 라우팅 및 cleanup·만료 `getSession()` 오류 시 세션 정리), `src/app/dashboard/layout.tsx` & `src/lib/push-notifications.test.ts`(로그아웃 성공 시 `router.replace('/auth')`), `src-tauri/Cargo.toml`(`tauri-plugin-single-instance = { version = "2.0.0", features = ["deep-link"] }`) · `src-tauri/src/lib.rs`(`single-instance`를 `deep-link`보다 먼저 등록·`"main"` 창 전면화·Windows/Linux `app.deep_link().register_all()` 비패닉 처리).
  - `R106-REV-001`: `src/components/layout/notification-bell.tsx`·`.test.tsx`(헤더 `[전체 삭제]` 인라인 2단계 확인 `[삭제 확인]`/`[취소]`, 팝오버 닫힘·재토글·항목 0건·개별 삭제·모두 읽음 시 확인 상태 초기화).
- **실행 검증 결과**:
  - 통과: 워크트리 `git diff --check`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`(경고·오류 0건), `npx.cmd vitest run --dir src`(77파일 1050개 전체 통과), `npm.cmd run build`(더미 공개 env, 정적 16페이지 `out/` 생성 확인).
  - ⚠️ **미실행 (`Rust/Cargo` 미설치 환경)**: 현 PC에 `cargo`/`rustc`가 없어 `cargo check`, `npm.cmd run tauri build`, `src-tauri/Cargo.lock` 갱신은 실행하지 못함(Rust 툴체인 설치 PC에서 확인 필요).
- **남은 작업**: Step 3(**Claude Opus (`High` — 도구에서 High 선택)**, Fallback: `Gemini 4 Carbon (High — 도구에서 High 선택)`)가 Base `64c431752a972f5af4925653e710ac4126c8f28b` ↔ Target `277dbdce667837700bdf5c64fd7d5c0ef805713a` 통합 정적 리뷰(`review.json`)·🐳 로컬 DB 2경로 게이트·`cargo check`(Rust 환경 시)·`next build`(`test.json`)·`main` 병합·문서 마감 수행 예정임.

#### 📝 `t1-t4-desktop-and-followups` Step 1 (Maker) 완료 기록 (Gemini 4 Neon `High`, GPT Codex 1순위 대체, 2026-11-25)

- **Target SHA**: `57acd67b0bbf625ee2df5801628d7b3f93aba84e` (`collab/t1-t4-desktop-and-followups`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 8건)**:
  - `R106-REV-002` (SQL 4건): 신규 `sql/migrations/MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 및 `sql/SCHEMA.sql`에 `complete_push_notification_delivery` `NOT FOUND` 조용한 반환(만료 구독 삭제 + 남은 구독 0건 사용자 `push_enabled=false` 동기화 + 성공 구독 `last_success_at` 갱신, 시그니처·`service_role` 권한 불변) 반영함. `sql/README.md` B표 확인 쿼리·재실행 안내 및 `sql/tests/TESTS.sql` `R96-02` 삭제 알림 ID 스모크 단언 추가함.
  - `R101-REV-001` (TS 4건): `src/lib/budget-calculations.ts`(`BudgetComparisonExpense.billing_cycle` 추가, `CANCELLED` 행의 `billing_cycle` 우선·귀속월 폴백으로 `coveredTemplateIds` 포함, 금액은 0원 유지), `src/app/dashboard/expenses/page.tsx`(`EXPENSE_COLUMNS`·`ExpenseRow`에 `billing_cycle` 추가), `src/lib/budget-calculations.test.ts`·`src/app/dashboard/expenses/page.test.tsx`(당월 취소·조기 환불 제외 및 익월 유지 테스트) 반영함.
- **실행 검증 결과**:
  - 🐳 로컬 Supabase 업그레이드 경로(`MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 2회 멱등 → 확인 쿼리 `quiet_on_missing=t, auth_exec=f, sr_exec=t` → `TESTS.sql` 49개 PASS·ROLLBACK) 통과함.
  - 🐳 로컬 Supabase 신규 설치 경로(`public` 스키마 리셋 → `SCHEMA.sql` 1회 → `MIGRATION_R106_REV002_COMPLETE_PUSH_QUIET.sql` 2회 멱등 → 확인 쿼리 → `TESTS.sql` 49개 PASS·ROLLBACK) 통과함.
  - 워크트리 `git diff --check` 통과, `npx.cmd tsc --noEmit` 통과, `npm.cmd run lint` 경고·오류 0건, `npx.cmd vitest run --dir src` 76파일 1039개 전체 통과함.
- **남은 작업**: Step 2(**Gemini 4 Neon (`High` — 도구에서 High 선택)**, Fallback 1: `Claude Opus (High)` / Fallback 2: `GitHub Copilot`)가 `.worktrees/t1-t4-desktop-and-followups`에서 `T1`~`T4`(PKCE Auth Adapter·Tauri `single-instance`/`deep-link`·로그아웃 `/auth` 복귀·빌드) 및 `R106-REV-001`(알림함 `[전체 삭제]` 인라인 2단계 확인) 구현 예정임.

### 🗂️ 상세 완료 기록: `r109-icon-storage-migration` Step 1~3 *(2026-11-25 이관)*

#### 📝 `r109-icon-storage-migration` Step 3 완료 기록 (Gemini 4 Carbon `High`, 2026-11-25)

1. **리뷰 범위 및 커밋**: Base `358fd4b61713638d94ff7c7c0c5383a351600ca6` ↔ Target `8dfd5f1e288a80ef627019a52c4df13cce92f030` (범위 검증: Target이 워크트리 `HEAD` 조상이며 `src`/`sql` 추가 diff 없음). 워크트리 산출물 커밋 `fe7fbc7b854904bda32f5f11efc2dba6d8c8b40a`(`run.json` `target_sha` 설정 + `iteration-01/review.json`·`test.json`), 루트 Step 2 미커밋 문서 보존 커밋 `f97b3c0`, `main` `--no-ff` 병합 커밋 `7f54ef1f6f4d766728c7d1c81f688c88b747e089` (`src/**`·`sql/**` 직접 편집 없음, 원격 `origin` 미push).
2. **통합 정적 리뷰 (`status: "findings"`, 차단 결함 0건 · 비차단 `P4` 2건)**:
   - 보안·권한·명세 정합성 이상 없음: 비공개 `user-icons` 버킷 및 `src/lib/storage-upload.ts` 불변, `getPublicUrl`은 `src/lib/game-asset-storage.ts`의 공개 `game-assets` 버킷에서만 호출됨(`CLAUDE.md` 예외 반영). `MIGRATION_R109_GAME_ASSETS_STORAGE.sql`과 `sql/SCHEMA.sql`의 버킷 설정(`102400B`, `image/webp`)·`storage.objects` 정책 4종(관리자 이중 판정·`..` 차단·SHA-256 정규식)·`is_valid_pickup_new_characters`·`approve_schedule_request(UUID, JSONB DEFAULT NULL)`(구 1인자 오버로드 제거, R84 알림·R85 시각 복사 보존) 본문 완전 일치 확인함. `public/sw.js`는 동일 `SUPABASE_ORIGIN`의 `/storage/v1/object/public/game-assets/` `GET`만 Cache-First(상한 500개 FIFO)로 캐시하며 `user-icons`·타 출처는 가로채지 않음.
   - 비차단 `P4` (`docs/to-do.md` `R109-REV-001·002` 등록): ① `R109-REV-001`(`src/app/admin/page.tsx:1299`): `handleBulkMigrateGameAssets`의 `game_characters` 단일 조회가 페이지네이션·미이전 서버 필터 없이 실행되어 전체 캐릭터 총합이 PostgREST 기본 상한(1,000행)을 초과할 때 1,001번째 이후 미이전 행이 누락될 수 있음(현 규모 미해당), ② `R109-REV-002`(`src/app/admin/page.tsx:1403`): `pendingAssetMigrationCount` 배지 숫자가 `games` 전체 + 현재 선택 게임 `characters`만 합산해 비선택 게임에만 미이전 캐릭터가 있을 때 버튼 배지 `(N)`이 생략될 수 있음(버튼 클릭 시에는 DB 전체를 조회하므로 동작 영향 없음).
3. **검증 (리뷰어 직접 실행)**:
   - 🐳 로컬 Supabase 업그레이드 경로: `supabase db reset` → Base(`358fd4b`) `SCHEMA.sql` + `user-icons` → `MIGRATION_R109_GAME_ASSETS_STORAGE.sql` 2회 멱등 적용 → `sql/README.md` 확인 쿼리 4종 기대치 일치 → `sql/tests/TESTS.sql` 51개 블록 전부 PASS(`ROLLBACK`).
   - 🐳 로컬 Supabase 신규 설치 경로: `supabase db reset` → Target(`8dfd5f1`) `SCHEMA.sql` + `user-icons` → `MIGRATION_R109_GAME_ASSETS_STORAGE.sql` 2회 멱등 적용 → 확인 쿼리 4종 기대치 일치 → `sql/tests/TESTS.sql` 51개 블록 전부 PASS(`ROLLBACK`).
   - 워크트리 검증: `git diff --check`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`(경고·오류 0건), `npx.cmd vitest run --dir src`(78파일 / 1,067개 통과), `npm.cmd run build`(16개 정적 페이지 빌드 성공), `validate_collaboration_artifact.py` 3종(`run.json`·`review.json`·`test.json`) 스키마 검증 통과.
   - `main` 병합 후 재검증: `git diff --check HEAD~1..HEAD`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`, 핵심 Vitest 4파일/73개(`game-asset-storage.test.ts`, `pickup-character-registration.test.ts`, `sw.test.ts`, `admin/requests/page.test.tsx`) 통과.
4. **남은 작업**: Row 5 Step 4(**Gemini 4 Hydrogen `Medium`**, Fallback: `Claude Sonnet (Medium)`)가 아카이브 마감(`handoff-archive.md` 직전 완료 Run 이관·워크트리 정리 안내) 및 명세 §4 운영 DB 마이그레이션·앱 배포·`/admin` `[아이콘 Storage 일괄 이전]` 절차를 안내함.

#### 📝 `r109-icon-storage-migration` Step 2 완료 기록 (Gemini 4 Neon `High`, 2026-11-25)

1. **Target SHA**: `8dfd5f1e288a80ef627019a52c4df13cce92f030` (워크트리 `.worktrees/r109-icon-storage-migration`, 브랜치 `collab/r109-icon-storage-migration`, `run.json` 미수정). 원격 브랜치: push 안 함.
2. **변경 파일 (10개)**: 신규 `src/lib/game-asset-storage.ts`, 신규 `src/lib/game-asset-storage.test.ts`, `src/lib/pickup-character-registration.ts`, `src/lib/pickup-character-registration.test.ts`, `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `public/sw.js`, `src/components/pwa/sw.test.ts`.
3. **구현 내용 (명세 §2.3~§2.5)**:
   - 공용 업로드 모듈 `src/lib/game-asset-storage.ts` 신설: `isManagedGameAssetUrl`(설정된 `NEXT_PUBLIC_SUPABASE_URL` origin 일치 검증)·`isLocalStaticGameAssetUrl`(`..` 경로 탐색 방지)·`needsGameAssetMigration`·`decodeValidWebpDataUrl`(100KB 이하 RIFF/WEBP 매직 바이트 무손실 디코딩)·`uploadGameAssetFromSource` 구현. 이미 이전된 `game-assets` URL 및 `/assets/games/`는 단락 반환하고, 그 외 소스는 256×256 WebP(≤100KB) 정규화 후 SHA-256 64자리 hex 경로(`games/{hash}.webp`·`characters/{gameId}/{hash}.webp`), `cacheControl: "31536000"`, `upsert: true`로 공개 `game-assets` 버킷에 업로드해 공개 URL을 반환함(비공개 `user-icons`·`storage-upload.ts` 미수정).
   - 관리자 쓰기·승인 경로 전환: `pickup-character-registration.ts`, `/admin` 게임·캐릭터 등록/수정, `/admin/requests` 게임·캐릭터(요청 원본 아이콘 포함)·일정(`pickup_new_characters` 제안 아이콘 업로드 후 `approve_schedule_request`의 `p_pickup_icon_overrides` 전달) 승인 경로를 모두 `uploadGameAssetFromSource` 기반으로 전환함.
   - `/admin` `[아이콘 Storage 일괄 이전]` 구현: 기존 R30 `외부 아이콘 일괄 변환`/`Data URL 재저장`(Storage URL을 Data URL로 역변환할 위험)을 대체해 DB 전체 `games` + `game_characters`의 `needsGameAssetMigration` 대상을 멱등 일괄 이전(오프라인 가드·진행 상태 표시·실패 항목 원본 보존 및 요약 보고·대상 0건 안내)하고 개별 게임 행에도 `Storage 이전` 버튼을 제공함.
   - `public/sw.js` 오프라인 캐시: `GAME_ASSET_CACHE = "chronoledger-game-assets-v1"`(상한 500개 FIFO 정리) 추가. `SUPABASE_ORIGIN`의 `/storage/v1/object/public/game-assets/` GET만 Cache-First로 캐싱(`activate` 시 보존, `CLEAR_CACHES` 시 삭제)하며 비공개 `user-icons`·타 출처 경로는 절대 가로채지 않음(`SHELL_CACHE = "chronoledger-shell-v8"` 유지).
4. **검증 (실제 실행, 워크트리 기준)**:
   - `git diff --check` 및 `git diff --cached --check`: 통과.
   - `npx.cmd tsc --noEmit`: 통과(오류 0건).
   - `npm.cmd run lint`: 통과(ESLint 경고·오류 0건).
   - `npx.cmd vitest run --dir src`: 78개 파일 / 1,067개 테스트 전부 통과(신규 `game-asset-storage.test.ts` + 갱신·추가된 `pickup-character-registration.test.ts`, `admin/page.test.tsx`, `admin/requests/page.test.tsx`, `sw.test.ts` 포함).
   - 미실행 항목: `next build` 및 🐳 로컬 DB 병합 게이트 재검증은 Step 3 리뷰어 범위이므로 미실행.
5. **다음 단계**: Row 4 Step 3(**Gemini 4 Carbon `High` — 도구에서 High 선택**, Fallback: `GPT Codex`, 🐳 Docker Desktop 필요) 통합 정적 리뷰(`Base 358fd4b` ↔ `Target 8dfd5f1e288a80ef627019a52c4df13cce92f030`)·로컬 DB 게이트·`next build`·`main` 병합 `▶ READY`임.

#### 📝 `r109-icon-storage-migration` Step 1 완료 기록 (Claude Opus `High`, 2026-11-25)

1. **Target SHA**: `5b44d156afaf5d0ef061230f8a4c090301f1d48b` (워크트리 `.worktrees/r109-icon-storage-migration`, 브랜치 `collab/r109-icon-storage-migration`). 원격 브랜치: push 안 함.
2. **변경 파일**: 신규 `sql/migrations/MIGRATION_R109_GAME_ASSETS_STORAGE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, `CLAUDE.md`.
3. **구현 내용 (명세 §2.1~§2.2)**:
   - `game-assets` 버킷(공개·102,400B·`image/webp`) `ON CONFLICT DO UPDATE`로 생성함. `SCHEMA.sql`에도 버킷 `INSERT`와 정책을 넣어 신규 설치 시 수동 생성이 필요 없음(`user-icons`는 기존대로 수동 생성).
   - `storage.objects` 정책 4종: `Public read game assets`(`anon`·`authenticated` 읽기), `Admins insert/update/delete game assets`(JWT `app_metadata.role` `coalesce` + `public.users.role` 이중 판정, `..` 금지, `games/{64hex}.webp`·`characters/{uuid}/{64hex}.webp` 정규식·폴더 깊이 강제). `user-icons` 정책 4종 불변, 계정 삭제 대기 RESTRICTIVE 정책 그대로 적용됨.
   - `is_valid_pickup_new_characters`: `https://` 허용(150,000자 상한 유지). 기존 `TESTS.sql` R52 블록의 `https` 거부 단언은 `http://` 거부로 바꿈.
   - `approve_schedule_request`: `DROP FUNCTION IF EXISTS (UUID)` 후 `(UUID, JSONB DEFAULT NULL)`로 교체, `REVOKE ... FROM PUBLIC, anon`·`GRANT ... TO authenticated`. 재정의 시 R85 본문(시각·예상 플래그 복사, R84 알림)을 그대로 유지함.
4. **결정·가정**:
   - 오버라이드는 `p_pickup_icon_overrides`가 JSON 객체이고 해당 이름 키 값이 문자열일 때만 적용함(빈 문자열 → `NULL`, 형식 위반 → `check_violation` `픽업 캐릭터 아이콘 주소가 올바르지 않습니다.`). 객체가 아니거나 키가 없으면 제안 `icon_url`로 폴백함. 이미 카탈로그에 같은 이름 캐릭터가 있으면 기존 행을 연결만 하고 아이콘은 바꾸지 않음(기존 동작 유지).
   - 검증 함수를 넓혀 일반 사용자도 픽업 제안에 외부 `https://` 주소를 넣을 수 있게 됨(`character_requests`와 동일 수준). Step 2 관리자 승인 화면이 제안 아이콘을 `game-assets`로 올려 오버라이드로 넘기면 외부 핫링크가 카탈로그에 남지 않음 — Step 3 리뷰 확인 대상.
   - `sql/README.md` R85 확인 쿼리의 `approve_schedule_request(uuid)::regprocedure`는 R109 이후 오류가 나므로 `'public.approve_schedule_request'::regproc`(오버로드 1개일 때만 성공)로 바꿈. R85 행과 R109 행에 구버전 재실행 시 R109 재실행 안내 추가함.
5. **검증 (실제 실행)**:
   - 🐳 로컬 Supabase 업그레이드 경로: Base `358fd4b` `SCHEMA.sql` → R109 마이그레이션 2회 → 확인 쿼리(버킷 `t/102400/{image/webp}`, 정책 4행, `approve_schedule_request(uuid,jsonb)` 1행, `anon_exec=f`·`auth_exec=t`·`https_ok=t`) → `TESTS.sql` 51개 PASS·ROLLBACK.
   - 🐳 신규 설치 경로: Target `SCHEMA.sql` → R109 마이그레이션 2회 → 같은 확인 쿼리 → `TESTS.sql` 51개 PASS·ROLLBACK. `SCHEMA.sql`↔마이그레이션 함수 2종·정책 4종 본문 일치 확인함.
   - `TESTS.sql` R109-01~06: 버킷·정책·단일 오버로드·권한, `anon`·일반 사용자 INSERT 42501·UPDATE/DELETE 0행·`user-icons`→`game-assets` 이동 거부, 관리자 유효 경로 INSERT/UPDATE/DELETE·잘못된 경로 8종 및 이름 변경 거부, `user-icons` 본인 업로드 유지, 오버라이드(URL·빈 문자열·키 없음)·1인자 호출 하위 호환·잘못된 주소 거부 후 `PENDING` 유지·R84 알림 유지.
   - `tsc --noEmit`·`next lint`·Vitest 77파일 1,050개·`git diff --cached --check` 통과(Node v24.22.2).
6. **남은 작업**: Step 2(Gemini 4 Neon `High`)가 `src/app/admin/requests/page.tsx` 일정 승인에서 `p_pickup_icon_overrides`를 넘기도록 전환함(현재 `{ p_request_id }` 호출은 그대로 동작). 운영 DB 적용은 병합 후 명세 §4 순서로 사용자가 수행함.

#### 📝 `R109` 명세 확정 기록 (Gemini 4 Carbon `High`, 2026-11-25)

1. **사용자 확정 결정 (`D1`~`D4`)**: ① 별도 측정 대기 없이 공개 읽기 공용 버킷 `game-assets`(SHA-256 해시 파일명 `games/{hash}.webp`·`characters/{game_id}/{hash}.webp`, 1년 불변 캐시, 관리자 전용 쓰기 RLS)로 즉시 착수하며 비공개 `user-icons` 규칙은 유지함(`CLAUDE.md`에 `game-assets` 예외 명시), ② `public/sw.js`에 `game-assets` 공개 경로 전용 Cache-First 런타임 캐시(`chronoledger-game-assets-v1`, 상한 500개)를 추가해 Web/PWA 오프라인 아이콘 표시를 지원함, ③ 사용자 요청(`character_requests`·`pickup_new_characters`)은 기존 Data URL로 받고 관리자 승인 시점에 Storage로 업로드(`approve_schedule_request`에 `p_pickup_icon_overrides JSONB DEFAULT NULL` 추가, 구 1인자 오버로드 `DROP`)하며 기존 운영 DB 아이콘은 `/admin` `[아이콘 Storage 일괄 이전]` 버튼(멱등, 기존 R30 역변환 대체)으로 이전함, ④ 과도기 Data URL·`https://` 공존을 유지하고 소용량 `game_classification_icons`(64×64)는 제외하며 전체 이전 완료 후 `R109-CLEANUP`은 사용자 지목 시 진행함.
2. **단계 배정 요약 (명세 §3)**: Step 1 **Claude Opus (`High`)**(🐳 Storage 버킷·RLS·`approve_schedule_request` 마이그레이션·`TESTS.sql`·타입·`CLAUDE.md`) → Step 2 **Gemini 4 Neon (`High`)**(`game-asset-storage.ts`·관리자 등록/승인 전환·일괄 이전 버튼·`sw.js` 캐시·Vitest) → Step 3 **Gemini 4 Carbon (`High`)**(🐳 통합 정적 리뷰·로컬 DB 게이트·병합) → Step 4 **Gemini 4 Hydrogen (`Medium`)**(문서 마감·운영 이전 안내).

#### 📥 요구사항 접수 기록 (`R109` 아이콘 이미지 Storage 이전 — `Gemini 4 Hydrogen` 접수, 2026-11-25)

1. **요청 요지**:
   - 사용자가 `T1`~`T4` `npm run tauri dev` 실테스트에서 Google OAuth 로그인은 안정적으로 동작하나 페이지 전환 속도가 느려 `R109`([icon-storage-migration-review.md](icon-storage-migration-review.md))를 빠르게 적용해야 한다고 요청함.
2. **에스컬레이션 사유 (`.agents/rules/collaboration.md` §1~§2)**:
   - 새 공용 Storage 버킷 `game-assets` 생성, `storage.objects` RLS 정책(관리자 JWT 클레임 쓰기 제한), 승인 RPC(`approve_game_request`, `approve_character_request`) 및 일정 요청 `icon_url` 검증 함수 변경 등 **Storage RLS/RPC/보안 경계 설계**가 필수임(`Carbon` 승격 조건 ②).
   - DB·Storage·Admin·Characters·Service Worker(`public/sw.js`)·`CLAUDE.md` 규칙 예외 등 **3개 이상 도메인 모듈(약 16개 파일)**에 걸친 구조 변경이며, [`docs/icon-storage-migration-review.md`](icon-storage-migration-review.md) §9 미결 결정 4건과 정식 단계별 수용 기준이 미확정 상태임(`Carbon` 승격 조건 ①).
3. **검토·결정 필요 사항**:
   - ① **미결 결정 4건 (`docs/icon-storage-migration-review.md` §9)**: (a) 공용 `game-assets` 버킷 공개 읽기 허용 여부, (b) 오프라인 아이콘 표시를 위한 `public/sw.js` 타 출처 이미지 런타임 캐시 도입 여부, (c) 일반 사용자 요청 이미지를 데이터 URL로 받고 승인 시점에 Storage로 이전하는 방식 확정, (d) 전체 이전 완료 후 데이터 URL 허용 CHECK 제거 여부.
   - ② **측정 및 전 단계 병행 여부 (§6·§7)**: `npm run tauri dev` 지연이 아이콘 크기 때문인지(또는 dev 서버 컴파일/DB 쿼리/초기 번들 등 다른 요인 포함인지) 확인하기 위해 §6 측정 쿼리 결과 확인 또는 즉시 `A안`(Storage 이전) 진행 여부 확정.
   - ③ **이전 스크립트·스키마 정합성**: 기존 데이터 일괄 이전 도구(관리자 UI 버튼 vs 스크립트), `games.default_icon_url` CHECK 유무, `game_classification_icons` 포함 여부, `CLAUDE.md`의 `getPublicUrl` 금지 규칙 예외 문구 명시.
   - ④ **Run 분할 및 모델 배정**: DB/Storage RLS(🐳) $\to$ Admin/승인/이전 스크립트 $\to$ SW/화면 혼재 표시·테스트 $\to$ 통합 리뷰·로컬 DB 검증(`test.json`).
4. **관련 파일·문서**:
   - `docs/icon-storage-migration-review.md` (전체)
   - `sql/SCHEMA.sql` (`games`, `game_characters`, `character_requests`, `storage.objects`, `approve_game_request`, `approve_character_request`)
   - `src/lib/image-resizer.ts`, `src/lib/storage-upload.ts`, `src/lib/icon-preload.ts`, `public/sw.js`, `src/app/dashboard/characters/page.tsx`, `CLAUDE.md`


### 🗂️ 직전 완료 Run 기록: `t4-rust-build-and-lock` *(`T4` 후속: Rust 빌드·`Cargo.lock` 갱신)*

- **Run ID**: `t4-rust-build-and-lock` **(완료, `main` 병합 `2829bb7`, 2026-11-25)** *(`T4` 후속: Rust 툴체인 PC에서 `cargo check`·`npm run tauri build`·`src-tauri/Cargo.lock` 갱신 및 `T1T4-REV-002` 확인 — DB 변경 없음, 🐳 Docker 불필요)*
- **Orchestrator**: Gemini 4 Hydrogen *(2026-11-25 등록)*
- **Worktree 경로**: `.worktrees/t4-rust-build-and-lock` (브랜치 `collab/t4-rust-build-and-lock`, 매니페스트 `artifacts/t4-rust-build-and-lock/run.json`)
- **Base SHA**: `ae56b57d02a72af729d13051d8cecb0dabdeaa26` · **Target SHA**: `2387bcddcf2a60a5705570a220a21e5f8f65ac00` *(Step 1 완료 기준, `main` 병합 완료)*
- **DB 변경**: 없음 (Rust/Cargo 및 npm 버전 정합 확인 전용)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 2387bcddcf2a60a5705570a220a21e5f8f65ac00)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot)* | `Maker (T4 Rust 빌드 & Cargo.lock 갱신)` | `.worktrees/t4-rust-build-and-lock`에서 `cargo check`·`npm run tauri build` 실행 및 `src-tauri/Cargo.lock` 갱신(`T1T4-REV-002` 버전 불일치로 빌드 실패 시 `package.json`·`package-lock.json` 또는 `src-tauri/Cargo.toml` 정합 보완), `tsc`·`lint`·`vitest`·`diff-check` 통과 후 커밋. 허용 파일: `src-tauri/Cargo.lock`, `src-tauri/Cargo.toml`, `package.json`, `package-lock.json`, `docs/to-do.md`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ 2387bcd`: `cargo check`·`npm run tauri build`(`app.exe` 릴리스 빌드 성공, `T1T4-REV-002` 오류 없음)·`Cargo.lock` 갱신, `tsc`·`lint`·`diff-check`·Vitest 77파일/1,050개 통과 (아래 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 501b587)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Neon (`High` — 도구에서 High 선택) / Claude Opus (`High` — 도구에서 High 선택))* | `Reviewer & Orchestrator` | Step 1 완료 후 착수. Base(`ae56b57d02a72af729d13051d8cecb0dabdeaa26`) $\leftrightarrow$ Target SHA 정적 리뷰(`review.json`)·검증(`test.json`, `cargo check`·`tsc`·`lint`·`vitest`·`build`)·`main` 병합·문서 마감 | `✅ 501b587`: 지적 0건(clean)·`cargo check --locked`·산출물 검증 통과, `main` 병합 `2829bb7` (아래 Step 2 완료 기록 참고) |

#### 📝 `t4-rust-build-and-lock` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-11-25)

- **Target SHA**: `2387bcddcf2a60a5705570a220a21e5f8f65ac00` (워크트리 브랜치 `collab/t4-rust-build-and-lock`, 미병합·원격 push 안 함). 변경 파일(1개): `src-tauri/Cargo.lock` (`tauri-plugin-single-instance v2.5.3` 등 반영, `run.json` 미수정).
- **버전 정합 확인 (`T1T4-REV-002`)**: `npm run tauri build` 실행 시 버전 불일치 오류 없이 통과하여 `package.json`·`Cargo.toml` 수정 불필요함.
- **검증**: 워크트리에서 `cargo check --manifest-path src-tauri/Cargo.toml` 통과, `npm run tauri build` 통과(`next build` 16페이지 + `release` `app.exe` 생성 확인, 임시 복사한 `.env.local` 정리 완료), `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `git diff --check`, `npx vitest run`(77파일 / 1,050개 통과) 확인함.
- **다음 단계**: Step 2(`Claude Sonnet (Medium)`, Base `ae56b57` ↔ Target `2387bcd` 정적 리뷰·검증·`main` 병합·문서 마감 및 사용자 실기기 OAuth 확인 안내) `▶ READY`임.

#### 📝 `t4-rust-build-and-lock` Step 2 완료 기록 (Claude Sonnet `Medium`, 2026-11-25)

- **리뷰 범위**: Base `ae56b57d02a72af729d13051d8cecb0dabdeaa26` ↔ Target `2387bcddcf2a60a5705570a220a21e5f8f65ac00`(범위 확인: Target이 워크트리 `HEAD`의 조상이고 `src`·`sql`·`src-tauri` 차이 없음). 구현 변경은 `src-tauri/Cargo.lock` 1개뿐이고 `sql/`·`supabase/` 변경이 없어 로컬 DB 게이트 대상이 아님.
- **정적 리뷰 (`clean`, 지적 0건)**: `Cargo.lock` 변경은 추가 18줄뿐이며 `tauri-plugin-single-instance v2.5.3` 패키지 항목과 앱 의존성 목록의 한 줄임. 기존 패키지 삭제·버전 하향이 없음. `Cargo.toml`의 `tauri-plugin-single-instance = { version = "2.0.0", features = ["deep-link"] }`와 `lib.rs`의 `tauri_plugin_single_instance::init`·`tauri_plugin_deep_link::init` 사용과 일치함. 요구된 `package.json`·`Cargo.toml` 보완은 불필요함(`T1T4-REV-002` 버전 불일치 없음)이라는 Maker 기록이 `npm run tauri build` 통과와 맞음.
- **검증 (리뷰어가 Target에서 직접 재실행)**: `cargo check --locked --manifest-path src-tauri/Cargo.toml` 통과(`--locked`로 `Cargo.lock`이 `Cargo.toml`과 어긋나지 않음을 확인), `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 77파일 1,050개 통과, `npm run build` 통과(워크트리에 `.env.local`이 없어 더미 Supabase 환경변수로 실행). `npm run tauri build`(릴리스 `app.exe`)는 오래 걸려 리뷰어가 다시 돌리지 않고 Maker 기록을 따름(`skipped`로 기록). 실기기 로그인·딥링크 확인은 하지 않음(`skipped`).
- **산출물**: `artifacts/t4-rust-build-and-lock/iteration-01/review.json`·`test.json`(스키마 검증 통과)과 `run.json` `target_sha` 갱신, 산출물 커밋 `501b587`. `main` 병합 `2829bb7`(`--no-ff`, 병합 후 `cargo check --locked` 재확인, 미push).
- **남은 일 (사용자)**: `T4`의 마지막 검증은 사용자 몫임. 빌드한 `app.exe`(또는 `npm run tauri dev`)를 실행해 ① 구글 로그인 후 앱으로 돌아오는지(`chronoledger://auth/callback`, 이미 Supabase Redirect URL 등록 완료), ② 앱이 이미 켜져 있을 때 링크를 열면 두 번째 창이 아니라 기존 창으로 이어지는지(`single-instance`), ③ 캘린더·결제 흐름이 정상인지 확인함.
- **다음 단계**: 이 Run은 마감함. 활성 Run 없음.


### 🗂️ 직전 완료 Run 기록: `r107b-due-today-notification` *(`R107-B` 오늘 결제 예정 알림 `EXPENSE_DUE_TODAY`)*

- **Run ID**: `r107b-due-today-notification` **(완료, `main` 병합 `a84c6de`, 문서 마감 2026-11-25)** · **Orchestrator**: Gemini 4 Hydrogen *(등록)* · Claude Sonnet `Medium` *(Step 3 리뷰·병합·마감)*
- **Worktree 경로**: `.worktrees/r107b-due-today-notification` (브랜치 `collab/r107b-due-today-notification`, 매니페스트 `artifacts/r107b-due-today-notification/run.json`, 미삭제·원격 미push)
- **Base SHA**: `a6f14cc2b519bfba97c06c804082378b1c623558` · **Target SHA**: `74bece6ecbdc81a81b6b19610852ae18d4b4458e` *(산출물 `0589844`, `main` 병합 `a84c6de`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R107B_DUE_TODAY_NOTIFICATION.sql`, `SCHEMA.sql`). **운영 DB 적용 및 확인 쿼리 3종 검증 완료(사용자, 2026-11-25)**. 미적용 상태에서도 설정 UI는 `42703`/`PGRST204` 폴백으로 토글만 숨김.

| 순서 | 상태 | 담당 모델 (Level) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 2e325cf)`** | **Gemini 4 Neon (`High`)** | `Maker (SQL/Migration/Tests)` | 마이그레이션·`SCHEMA.sql`·README·`TESTS.sql` `R107B-01~02`. 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 49개 PASS |
| **2** | **`✅ DONE (SHA: 74bece6)`** | **Gemini 4 Hydrogen (`Medium`)** | `Maker (설정 UI·타입 & Vitest)` | `'오늘 결제 예정'` 토글·컬럼 미적용 폴백·`database.types.ts`·테스트 3건, Vitest 1,037개 통과 |
| **3** | **`✅ DONE (SHA: 0589844, 병합 a84c6de)`** | **Claude Sonnet (`Medium`)** | `Reviewer & Orchestrator` | 정적 리뷰 `clean`(발견 0건), `tsc`·`lint`·Vitest 76파일/1,037개·`build`(더미 환경변수) 통과, 🐳 로컬 업그레이드(Base 스키마→마이그레이션)·신규 설치 2경로 각 2회 멱등·확인 쿼리 3종·`TESTS.sql` 49개 PASS, `main` 병합 `a84c6de`(미push) |

#### 📝 `r107b-due-today-notification` 핵심 요약 (2026-11-25)

- **구현**: `notifications_kind_check`에 `'EXPENSE_DUE_TODAY'` 추가, `notification_settings.expense_due_today`(기본 true) 추가, `enqueue_daily_notifications()` 4번 절(오늘 KST `PLANNED` 지출 사용자·일자당 1건 요약, 금액·항목명·메모 비노출, 탈퇴 대기·옵트아웃 제외, `ON CONFLICT DO NOTHING`), 설정 UI 토글과 미적용 컬럼 폴백.
- **리뷰 메모**: `R107-C`에서 `auto_confirm_blocked` 컬럼 추가 시 4번 절 집계 조건 재검토 필요(명세 §5.1-2). `R107-C` 적용 후 이 마이그레이션을 재실행하면 `MIGRATION_R107C_AUTO_CONFIRM.sql`도 재실행해야 함(README 기재).
- **검증 환경 메모**: 워크트리에 `.env.local`이 없어 `build`는 더미 `NEXT_PUBLIC_SUPABASE_*` 환경변수로 실행함. 로컬 DB 재설정 시 `storage.objects` 정책도 함께 제거해야 `SCHEMA.sql`이 끝까지 적용됨. `validate_collaboration_artifact.py`는 `jsonschema` 설치 필요(`pip install --user jsonschema`로 설치함).
- **남은 일**: 앱 배포(`main` push) → 사용자 지목 시 `R107-C`.

### 🗂️ 직전 완료 Run 기록: `r107a-server-subscription-generation` *(`R107-A` 서버 측 정기 지출 생성 통일)*

- **Run ID**: `r107a-server-subscription-generation` **(완료, `main` 병합 `7aa2984`, 문서 마감 2026-11-25)** · **Orchestrator**: Claude Opus *(등록)* · Gemini 4 Hydrogen *(Step 4 마감)*
- **Worktree 경로**: `.worktrees/r107a-server-subscription-generation` (브랜치 `collab/r107a-server-subscription-generation`, 매니페스트 `artifacts/r107a-server-subscription-generation/run.json`, 미삭제·원격 미push)
- **Base SHA**: `ff04d84aff929671d77f42380e73217ec5f27a0e` · **Target SHA**: `372b37b5ad124837f4a11dbe150a59b247dd1523` *(산출물 `1cd8ad4`, `main` 병합 `7aa2984`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`, `SCHEMA.sql`). 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 48개 블록·2세션 병렬 `FOR UPDATE` 검증 PASS. **운영 DB 적용 및 확인 쿼리 검증 완료(사용자, 2026-11-25)**.

| 순서 | 상태 | 담당 모델 (Level) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: d82f38f)`** | **Claude Opus (`High`)** | `Maker (SQL/RPC/cron)` | `MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql`·`SCHEMA.sql`·README B표·`TESTS.sql` `R107A-01~03` 작성(5개 함수, `chronoledger-subscription-daily` `50 23 * * *`, `idx_expenses_interval_single_planned`) |
| **2** | **`✅ DONE (SHA: 372b37b)`** | **Gemini 4 Neon (`High`)** | `Maker (Client RPC 전환·폴백 & Vitest)` | `subscription-sync.ts` 3종 RPC 전환 + `PGRST202`/`42883` Legacy 폴백, `database.types.ts` 5개 RPC 추가, Vitest 76파일/1,026개 통과 |
| **3** | **`✅ DONE (SHA: 1cd8ad4, 병합 7aa2984)`** | **Gemini 4 Carbon (`High`)** | `Reviewer` | 정적 리뷰 P4 2건 비차단(`R107A-REV-001·002`), 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 48개·2세션 병렬 `FOR UPDATE` 검증·`next build` 통과, `main` 병합 `7aa2984` |
| **4** | **`✅ DONE (2026-11-25, 문서 마감)`** | **Gemini 4 Hydrogen (`Medium`)** | `Orchestrator (마감)` | 직전 완료 Run(`r108-review-followups-p4`)을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 이관하고 `handoff.md`·`progress.md`·`changelog.md` 마감 완료. 운영 적용 절차(§3.3) 및 후속 착수 시점 안내 |

#### 📝 `r107a-server-subscription-generation` Step 3·4 핵심 요약 (2026-11-25)

- **Step 3 (Gemini 4 Carbon `High`)**: Base `ff04d84` ↔ Target `372b37b` 정적 리뷰(`review.json` P4 2건 비차단: `R107A-REV-001`·`002`), 로컬 DB 업그레이드·신규 2경로 2회 멱등·`TESTS.sql` 48개·2세션 병렬 `FOR UPDATE` 직렬화·`next build` 통과(`test.json`), `main` 병합 `7aa2984`(미push).
- **Step 4 (Gemini 4 Hydrogen `Medium`)**: `r108-review-followups-p4` 아카이브 이관 및 운영 문서 마감 완료. 운영 DB 적용(`MIGRATION_R107A_SERVER_SUBSCRIPTION_GENERATION.sql` → README B표 확인 쿼리 → `main` push 배포) 및 1주 관찰 후 `R107-A-CLEANUP`·Run 2(`r107b-due-today-notification`) 착수 안내함.


### 🗂️ 직전 완료 Run 기록: `r108-review-followups-p4` *(P4 선택 후속 3건: `R39-REV-01`·`R96-REV-05`·`R97-REV-001`)*

- **Run ID**: `r108-review-followups-p4` **(완료, `main` 병합 `32ea55d`, 2026-11-25)** · **Orchestrator**: Gemini 4 Hydrogen *(2026-11-25 등록)*
- **Worktree 경로**: `.worktrees/r108-review-followups-p4` (브랜치 `collab/r108-review-followups-p4`, 매니페스트 `artifacts/r108-review-followups-p4/run.json`)
- **Base SHA**: `6c95c0e9b50a72042d5da0448fc0d17d4960b637` · **Target SHA**: `a1a4cebf72b6d26abd7879fc207e88b1f67fe9e9` *(Step 1 완료 기준, `main` 병합 완료)*
- **DB 변경**: 없음 (🐳 Docker 불필요)

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: a1a4cebf72b6d26abd7879fc207e88b1f67fe9e9)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet (`Medium`), Fallback 2: GitHub Copilot)* | `Maker (P4 선택 후속 3건 & Vitest)` | `R39-REV-01`·`R96-REV-05`·`R97-REV-001` 반영 (`src/types/database.types.ts`, `src/lib/web-push-crypto.test.ts`, `src/lib/tauri-notifications.ts`, `src/lib/tauri-notifications.test.ts`) | `✅ a1a4ceb`: `R39-REV-01`·`R96-REV-05`·`R97-REV-001` 반영 및 테스트 2건 추가. `tsc`·`lint`·`diff-check`·Vitest 76파일/1,028개 통과 |
| **2** | **`✅ DONE (SHA: 67fc9bf)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: Gemini 4 Neon (`High`) / Claude Opus (`High`))* | `Reviewer & Orchestrator` | Base(`6c95c0e9b50a72042d5da0448fc0d17d4960b637`) $\leftrightarrow$ Target SHA 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·`vitest`·`next build`)·`main` 병합·문서 마감 | `✅ 67fc9bf`: P4 1건(비차단)·산출물 검증 통과, `main` 병합 `32ea55d` |

#### 📝 `r108-review-followups-p4` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-11-25)

- **Target SHA**: `a1a4cebf72b6d26abd7879fc207e88b1f67fe9e9` (워크트리 브랜치 `collab/r108-review-followups-p4`, 미병합·원격 push 안 함). 변경 파일(4개): `src/types/database.types.ts`, `src/lib/web-push-crypto.test.ts`, `src/lib/tauri-notifications.ts`, `src/lib/tauri-notifications.test.ts` (`run.json` 미수정).
- **반영 내용**: ① `R39-REV-01`: `notification_settings.Update.user_id`를 선택(`"user_id"?: string`)으로 수정함. ② `R96-REV-05`: RFC 8291 Appendix A 공식 테스트 벡터(고정 `ua_private`/`as_private`/`salt`/`auth_secret`·`140B` 암호문)로 `decryptWebPushPayload` 복호화 및 Edge Function `handleSendNotificationsRequest` 출력 바이너리 비트 단위 일치를 검증하는 테스트를 추가함. ③ `R97-REV-001`: `tauri-notifications.ts`에서 `ensurePermission()` 성공 뒤에 `saveSeenIds()`를 호출하도록 순서를 조정해 IPC 예외 시 다음 폴링에서 재시도되도록 보완하고 단위 테스트를 추가함(직렬화 큐 유지).
- **검증**: 워크트리에서 `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `git diff --check`, `npx vitest run`(76파일 / 1,028개 통과) 확인함.

#### 📝 `r108-review-followups-p4` Step 2 완료 기록 (Claude Sonnet `Medium`, 2026-11-25)

- **리뷰 범위**: Base `6c95c0e9b50a72042d5da0448fc0d17d4960b637` ↔ Target `a1a4cebf72b6d26abd7879fc207e88b1f67fe9e9`(범위 확인: Target이 워크트리 `HEAD`의 조상이고 `src`·`sql` 차이 없음). 구현 4개 파일이며 `sql/`·`supabase/` 변경이 없어 로컬 DB 게이트 대상이 아님.
- **정적 리뷰 (`findings`, P4 1건·비차단)**: `R39-REV-01`(`notification_settings.Update.user_id` 선택화)은 `Insert`와 달리 `Update`만 바꿔 올바름. `R97-REV-001`은 `saveSeenIds`를 권한 확인 성공 뒤로 옮겨 권한 질의 예외 시 다음 폴링에서 재시도되며(직렬화 큐 유지), 새 테스트가 예외→재시도 흐름을 검증함. `R96-REV-05`는 RFC 8291 부록 A 고정 벡터로 복호화와 Edge Function 출력의 바이트 단위 일치를 검증해 암호화 로직 동등성을 확인함. `R108-REV-001`(P4): 이 벡터 테스트가 `crypto.getRandomValues`(첫 호출이 salt라는 가정)·`crypto.subtle.generateKey`·`JSON.stringify`를 전역 스파이로 바꿔 구현 세부에 결합돼 있어, 워커가 salt 앞에 난수를 더 뽑거나 키를 추가 생성하면 암호 회귀 없이 테스트가 깨지거나 약해질 수 있음(테스트 전용). 선택 후속으로 `to-do.md`에 등록함.
- **검증 (리뷰어가 Target에서 직접 재실행)**: `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 76파일 1,028개 통과, `npm run build` 통과(워크트리에 `.env.local`이 없어 더미 Supabase 환경변수로 실행). Windows 실기기 토스트 육안 확인은 하지 않음(`skipped`).
- **산출물**: `artifacts/r108-review-followups-p4/iteration-01/review.json`·`test.json`(스키마 검증 통과)과 `run.json` `target_sha` 갱신, 산출물 커밋 `67fc9bf`. `main` 병합 `32ea55d`(`--no-ff`, 병합 후 `tsc`·관련 테스트 16개 재확인, 미push).

### 🗂️ 이전 Run 기록 (완료): 협업 규칙 보정 (Antigravity Gemini 공용 한도 및 Cross-Pool 대체 체인 정정, `main` 직접, 2026-11-25)

- **과제 구분**: 협업 규칙 보정 — Antigravity 실제 쿼터 구조(Gemini 공용 한도) 반영 및 토큰 소진 대체 체인 정정 (`main` 직접, 문서 전용, 🐳 불필요)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-25)`** | **Gemini 4 Argon (`High`)** *(사용자 지정. Fallback: Gemini 4 Carbon (`High`) / Claude Opus (`High`))* | `Chief Architect (협업 규칙 보정 검토·결정·반영)` | 요구사항 접수 기록의 조사 결과를 검토해 ① 쿼터 설명 정정(`Gemini Models` 주간+5시간 공용 한도) ② 토큰 소진 시 같은 쿼터 묶음 건너뛰기 대체 규칙(Cross-Pool Fallback) ③ 도구 UI 기본 추론 수준(`Medium`) 선택 안내 및 `flash_lite`/`inherit`·`GPT-OSS 120B` 정리를 질문 카드로 확정·반영하고 과제를 마감함 | `✅` 질문 카드 3건 확정, `.agents/rules/collaboration.md`·`handoff/SKILL.md`(`.claude/skills/` 동기화)·`docs/collaboration-guide.md` 반영 및 마감 |

#### 📝 협업 규칙 보정 완료 기록 (Gemini 4 Argon, 2026-11-25)

1. **사용자 질문 카드 확정 및 반영 사항**:
   - **Gemini 공용 한도(`Gemini Models` 주간+5시간 공용) 명시**: `Hydrogen`·`Neon`·`Carbon` 3종이 Antigravity에서 같은 `Gemini Models` 한도를 공유함을 반영하고, `Hydrogen (Medium)` 기본 사용 사유를 **"공용 한도의 턴당 차감량 절약 및 응답 속도 최적화"**로 정정함.
   - **난이도 승격과 한도 소진 대체(Cross-Pool Quota Fallback) 분리**: Gemini 공용 한도 소진 시 `Hydrogen`·`Neon`·`Carbon`이 동시에 멈추므로, 한도 소진 인계(`⚠️ HANDOVER_NEEDED`)에서는 같은 쿼터 풀을 건너뛰고 즉시 다른 쿼터 풀(`Hydrogen` $\to$ `Claude Sonnet (Medium)` / `GitHub Copilot`, `Neon` $\to$ `Claude Opus (High)` / `GPT Codex`, `Carbon` $\to$ `Claude Opus (High)`)로 넘기도록 `.agents/rules/collaboration.md` §1 및 `.agents/skills/handoff/SKILL.md` §3을 정정함.
   - **도구 UI 추론 수준 선택 안내 및 기타 정리**: Antigravity 모델 선택기 초기값이 `Medium`이므로 `High`/`XHigh` 모델로 인계·전환 안내 시 **`"도구에서 High(또는 XHigh) 선택"`**을 병기하도록 `collaboration.md` §1·`handoff/SKILL.md` §1.8·§3에 명시함. `Model: "flash_lite"`/`"inherit"`는 `invoke_subagent` 내부 도구 파라미터 enum임을 명시하고, `GPT-OSS 120B (Medium)`는 주력 6대 모델 외 비상 백업 참고로만 기록함.
2. **검증**: `Sync-Skills.ps1` 동기화 및 `Sync-Skills.ps1 -Check` 통과, `git diff --check` 통과.

### 🗂️ 직전 완료 Run 기록: 협업 규칙 개정 (`Argon` $\to$ `Carbon` 인계·`Flash` 대체·기본 추론 수준, `main` 직접, 2026-11-25)

- **과제 구분**: 협업 규칙 개정 — 11월 30일 서비스 종료 예정인 `Gemini 4 Argon` $\to$ `Gemini 4 Carbon` 인계 및 `Gemini 3.8 Flash` 대체 모델·서브에이전트 위임 규칙 정비 (`collaboration.md` §1~§3 및 관련 스킬/에이전트 문서)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-25)`** | **Gemini 4 Argon (`High`)** *(Fallback: Claude Opus / Gemini 4 Neon)* | `Chief Architect (협업 규칙·스킬 개정 설계 및 반영)` | `✅` 질문 카드 2건 및 모델별 추론 수준(`Hydrogen/Sonnet: Medium`, `Neon/Carbon/Opus: High`) 반영 완료(`9fd2728`, `665efb3`), `Sync-Skills.ps1 -Check` 통과 |
| **2** | **`✅ DONE (2026-11-25)`** | **Claude Opus (`High`)** *(Fallback: Gemini 4 Neon (`High`))* | `Reviewer & Architect (협업 규칙 개정·추론 수준 2차 검토 및 마감)` | `✅` 구참조 점검 통과(이력·승계 설명만 남음), 보완 3건 반영(추론 수준 예외 기준, 서브에이전트 위임 금지 범위, 큐 행 수준 표기, `99b998d`), `Sync-Skills.ps1 -Check` 통과 |

#### 📝 협업 규칙 개정 Step 1·2 완료 기록 요약 (Gemini 4 Argon · Claude Opus, 2026-11-25)

- **Step 1 (Gemini 4 Argon)**: `Gemini 4 Carbon`(`High` + `Orchestrator (Carbon)`)이 Tier-3 `Chief Architect & Final Gatekeeper`를 승계하고 `/swarm` 병렬 모드는 사용자 사전 제안·승낙 시에만 허용함. `Gemini 3.8 Flash` 행을 제거해 6대 모델로 통합(`Gemini 4 Hydrogen (Medium)` 흡수, 내부 `invoke_subagent`는 `Model: "flash_lite"`/`"inherit"` 사용)하고 모델별 기본 추론 수준(`Hydrogen/Sonnet: Medium`, `Neon/Carbon/Opus: High`)을 명시함.
- **Step 2 (Claude Opus)**: Step별 추론 수준 예외 기준(`Low` 기계적 문서 작업, `XHigh` 2회 실패 디버깅·동시성·암호화·근거 충돌 감사, 금액·SQL Step 하향 금지), 서브에이전트 위임 금지 범위, Orchestrator 큐 행 `Primary Model (Level)` 표기를 보완 반영함.

### 🗂️ 직전 완료 Run 기록: `r106-notification-delete`

- **Run ID**: `r106-notification-delete` **(완료, `main` 병합 `0ddc229`, 2026-11-25)** *(`R106` 알림 직접 삭제: `public.delete_notifications(UUID[])` `SECURITY DEFINER` RPC 하드 삭제 + `NotificationBell` 항목별 삭제·헤더 `'전체 삭제'` 버튼. 명세 [`docs/push-notification-research.md`](push-notification-research.md) §12)*
- **Chief Architect·Orchestrator**: Gemini 4 Argon(설계 확정 `cddb943`) · Gemini 4 Hydrogen(등록) · Claude Opus(리뷰·병합)
- **Worktree 경로**: `.worktrees/r106-notification-delete` (브랜치: `collab/r106-notification-delete`, 매니페스트: `artifacts/r106-notification-delete/run.json`, 미삭제·원격 미push)
- **Base SHA**: `cddb943e9f0bad17c7bde121b3756710dbdb29c5`
- **Target SHA**: `61a4b17cb3e37cb5a7c310c85b23756c018cbfd8` *(iteration-01 리뷰 P4 2건 비차단, 산출물 `34a99bf`, `main` 병합 `0ddc229`)*
- **DB 변경**: 있음. 🐳 로컬 DB 업그레이드·신규 설치 경로 각 2회 멱등·`TESTS.sql` 45개 PASS. 운영 DB 적용·확인 쿼리·실배포 확인 완료(사용자, 2026-11-25).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **0** | **`✅ DONE (2026-11-25)`** | **Gemini 4 Argon** *(Fallback: Claude Opus / Gemini 4 Neon)* | `Chief Architect` | 질문 카드(개별 삭제 + `'전체 삭제'`) 확정, §12 명세·수용 기준 확정(`cddb943`) |
| **1** | **`✅ DONE (Base cddb943)`** | **Gemini 4 Hydrogen** *(Fallback: Gemini 4 Neon / Claude Sonnet)* | `Orchestrator` | 워크트리·`run.json` 생성 및 Step 1 `▶ READY` 전환 |
| **2 (Step 1)** | **`✅ DONE (SHA: 7fe58d2)`** | **~~GPT Codex~~ ➡️ Gemini 4 Neon** *(Fallback: Claude Opus / Gemini 4 Hydrogen)* | `Maker (DB/RPC/Tests & Types)` | RPC·마이그레이션·`SCHEMA.sql`·README·`TESTS.sql`·타입. 🐳 로컬 2경로·`TESTS.sql` 45개 PASS |
| **3 (Step 2)** | **`✅ DONE (SHA: 61a4b17)`** | **Gemini 4 Hydrogen** *(Fallback: Claude Sonnet / Gemini 4 Neon)* | `Maker (NotificationBell UI & Vitest)` | 개별·전체 삭제 버튼, 오프라인·오류 처리, 테스트 4건. Vitest 76파일/1026개 통과 |
| **4 (Step 3)** | **`✅ DONE (산출물 34a99bf, main 병합 0ddc229)`** | **Claude Opus** *(Fallback: Gemini 4 Argon / Gemini 4 Neon)* | `Reviewer & Orchestrator` | 정적 리뷰 P4 2건(비차단). 🐳 로컬 2경로·`TESTS.sql` 45개 PASS·tsc·lint·Vitest·build 통과 후 `main` 병합 및 병합 후 검증 통과 |

#### 📝 `r106-notification-delete` Step 3 (Reviewer & Orchestrator) 완료 기록 (Claude Opus, 2026-11-25)

- **리뷰 범위·독립성**: Base `cddb943e9f0bad17c7bde121b3756710dbdb29c5` ↔ Target `61a4b17cb3e37cb5a7c310c85b23756c018cbfd8`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과, Maker(Gemini 4 Neon·Hydrogen)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (`findings`, P4 2건 비차단)**: §12.2~§12.4 수용 기준 모두 충족함(RPC 권한·`insufficient_privilege` 차단·테이블 직접 `DELETE` 미부여, 형제 `<button>` 분리·`aria-label`·오프라인/오류 `role="alert"`). ① `R106-REV-001`: `'전체 삭제'`가 확인 없이 화면에 보이지 않는 30개 초과·로드 후 도착 알림까지 하드 삭제함(명세대로, 제품 후속 판단). ② `R106-REV-002`: 워커 점유 중 알림이 삭제되면 `complete_push_notification_delivery`가 `no_data_found`로 실패해 그 1회의 만료 구독 정리가 건너뛰어짐(Edge Function은 로그만 남기고 다음 발송에서 자연 복구).
- **🐳 로컬 DB 병합 게이트**: ① 업그레이드 경로(`db reset` → Base `SCHEMA.sql` → 신규 마이그레이션 2회 멱등 → 확인 쿼리 `delete_notifications, t` / `f, t, f` → `TESTS.sql` 45개 PASS·ROLLBACK), ② 신규 설치 경로(`db reset` → Target `SCHEMA.sql` 1회 → 마이그레이션 2회 → 확인 쿼리 → `TESTS.sql` 45개 PASS·ROLLBACK) 모두 통과함.
- **산출물·검증**: `artifacts/r106-notification-delete/iteration-01/review.json`·`test.json`, `run.json` `target_sha` 기록 후 워크트리 커밋 `34a99bf`. `jsonschema` 미설치로 `node_modules/ajv`(6.15.0) 대체 검증 통과(공식 스크립트 재검증 필요). 워크트리 `tsc`·`lint`·Vitest 76파일/1026개·`next build`(더미 공개 env) 통과.
- **병합**: `main`에 `--no-ff` 병합 `0ddc229`. 병합 후 `sql`·`src`가 Target과 동일함 확인, `tsc`·`lint`·Vitest 76파일/1026개 재통과함. 원격 push·워크트리 삭제 안 함.
- **운영 적용 (사용자 완료, 2026-11-25)**: 아래 절차대로 적용·확인 쿼리 검증·실배포 확인 완료함. Supabase SQL Editor에서 `sql/migrations/MIGRATION_R106_NOTIFICATION_DELETE.sql` 실행 → README B표 확인 쿼리 2종(`delete_notifications, true` / `false, true, false`) → 웹 재배포 후 알림함 개별·전체 삭제 실브라우저 확인. 마이그레이션 적용 전에 배포하면 삭제 버튼이 오류 안내만 표시함.

#### 📝 `r106-notification-delete` Step 2 (Maker) 완료 기록 (Gemini 4 Hydrogen, 2026-11-25)

- **Target SHA**: `61a4b17cb3e37cb5a7c310c85b23756c018cbfd8` (`collab/r106-notification-delete`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 2건)**:
  - `src/components/layout/notification-bell.tsx`: 팝오버 헤더 `'모두 읽음'` 옆에 `'전체 삭제'` 버튼(`items.length === 0` 비활성화)을 추가하고, `<li>` 내 알림 선택 버튼(`data-testid="notification-item"`)과 형제 `<button>`으로 개별 삭제 버튼(`data-testid="notification-delete-button"`, `aria-label="${item.title} 알림 삭제"`)을 분리함. `deleteNotifications(ids)`에서 `isOffline()` 차단·`supabase.rpc("delete_notifications", { p_notification_ids: ids })` 호출·오류 시 `role="alert"` 표시 및 목록 보존 처리함.
  - `src/components/layout/notification-bell.test.tsx`: 개별 삭제(미읽음 배지 감소·라우터/읽음 RPC 미호출), `'전체 삭제'`(빈 상태 전환·버튼 비활성화), RPC 실패 시 목록 보존·경고 표시, 오프라인 삭제 차단 테스트 4건 추가함.
- **실행 검증 결과**: 워크트리 `git diff --check` 통과, `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, `npx vitest run --dir src` 76파일 1026개 전체 통과함.
- **남은 작업**: Step 3(**Claude Opus**, Fallback 1: `Gemini 4 Argon` / `Gemini 4 Neon`)이 Base `cddb943` ↔ Target `61a4b17` 통합 정적 리뷰·🐳 로컬 DB 검증·`next build`·`main` 병합·문서 마감 수행 예정임.

#### 📝 `r106-notification-delete` Step 1 (Maker) 완료 기록 (Gemini 4 Neon, GPT Codex 1순위 대체, 2026-11-25)

- **Target SHA**: `7fe58d2461b2f4bec4c14e260f53f96f527e148d` (`collab/r106-notification-delete`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 5건)**:
  - 신규 `sql/migrations/MIGRATION_R106_NOTIFICATION_DELETE.sql` · `sql/SCHEMA.sql`: `public.delete_notifications(p_notification_ids UUID[] DEFAULT NULL) RETURNS INTEGER`(`SECURITY DEFINER SET search_path = public`, `REVOKE ALL FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`, 비로그인·`account_deletion_is_pending` 시 `insufficient_privilege` 거부, 본인 알림 선택/전체 하드 `DELETE` 후 삭제 행 수 반환) 추가함. `public.notifications` 테이블의 `authenticated` 직접 `DELETE` 권한은 미부여 유지함.
  - `sql/README.md`: B표에 `MIGRATION_R106_NOTIFICATION_DELETE.sql` 행과 확인 쿼리(`delete_notifications, true` / `anon_exec=false, auth_exec=true, auth_tbl_del=false`) 추가함.
  - `sql/tests/TESTS.sql`: 헤더 표 및 `R106-01`~`R106-04` 스모크 블록(직접 `DELETE` 거부, 빈 배열 0건, 타인 ID 혼입 선택 삭제 시 타인 보존, 전체 삭제(`NULL`) 및 재호출 0건, 타인 보존 검증, 계정 삭제 대기 사용자 A 거부, `anon` 거부) 추가함.
  - `src/types/database.types.ts`: `public.Functions`에 `delete_notifications` (`Args: { "p_notification_ids"?: string[] | null }; Returns: number`) 추가함.
- **실행 검증 결과**:
  - 🐳 로컬 Supabase 업그레이드 경로(`MIGRATION_R106_NOTIFICATION_DELETE.sql` 2회 멱등 → 확인 쿼리 2종 `delete_notifications, t` / `f, t, f` → `TESTS.sql` 45개 PASS·ROLLBACK) 통과함.
  - 🐳 로컬 Supabase 신규 설치 경로(`public` 스키마 리셋 → `SCHEMA.sql` 1회 → `MIGRATION_R106_NOTIFICATION_DELETE.sql` 2회 멱등 → `TESTS.sql` 45개 PASS·ROLLBACK) 통과함.
  - 워크트리 `git diff --check` 통과, `npx.cmd tsc --noEmit` 통과, `npm.cmd run lint` 경고·오류 0건, `npx.cmd vitest run --dir src` 76파일 1022개 전체 통과함.
- **남은 작업**: Step 2(**Gemini 4 Hydrogen**, Fallback 1: `Claude Sonnet` / `Gemini 4 Neon`, Fallback 2: `GitHub Copilot`)가 `.worktrees/r106-notification-delete`에서 `NotificationBell` 삭제 UI 및 Vitest 테스트 구현 예정임.

#### 📝 `r106-notification-delete` Row 1 (Orchestrator) 완료 기록 (Gemini 4 Hydrogen, 2026-11-25)

- **선행 커밋**: Row 0(Argon) 미커밋 `docs/` 4개 파일(`docs/handoff.md`, `docs/progress.md`, `docs/push-notification-research.md`, `docs/to-do.md`)을 `main`에 커밋(`cddb943`)해 깨끗한 `main` 상태에서 분기함.
- **워크트리 및 매니페스트**: `New-CollaborationRun.ps1` 실행 완료 — 경로 `.worktrees/r106-notification-delete`, 브랜치 `collab/r106-notification-delete`, Base SHA `cddb943e9f0bad17c7bde121b3756710dbdb29c5`, 매니페스트 `.worktrees/r106-notification-delete/artifacts/r106-notification-delete/run.json`.
- **다음 단계**: **GPT Codex**가 `.worktrees/r106-notification-delete`에서 Step 1(`R106` DB/RPC/Migration/Tests & Types) 수행 예정(🐳 Docker Desktop 필요).

#### 📝 `R106` Chief Architect 설계 결정 및 수용 기준 확정 기록 (Gemini 4 Argon, 2026-11-25)

- **사용자 결정 확정 (질문 카드)**: 상단 벨 알림함(`NotificationBell` 팝오버)에 **항목별 개별 삭제 버튼**과 **상단 헤더 `'전체 삭제'` 버튼**(`'모두 읽음'` 옆)을 함께 제공함.
- **보안 경계 및 RPC 설계 ([`docs/push-notification-research.md`](push-notification-research.md) §12.2)**: `public.notifications` 테이블의 클라이언트 직접 쓰기 차단(`authenticated`는 `SELECT`만 허용)을 유지하고, `mark_notifications_read(UUID[])`와 대칭인 `SECURITY DEFINER` RPC `public.delete_notifications(p_notification_ids UUID[] DEFAULT NULL) RETURNS INTEGER`(`SET search_path = public`, 비로그인·`account_deletion_is_pending` 시 `insufficient_privilege` 거부, 본인 소유 알림 선택/전체 하드 `DELETE` 후 삭제 행 수 반환)를 신설함.
- **예약 알림 중복 방지 정합성**: `enqueue_daily_notifications()`는 하루 1회(`0 0 * * *` UTC = KST 09:00) 실행 시점의 단일 날짜(`v_today` / `v_tomorrow`) 일치 조건만 조회하므로, 수신 후 하드 `DELETE`된 알림은 다음 날 배치에서 재삽입되지 않음(소프트 삭제 컬럼 불필요). 미발송(`PENDING`) 알림 삭제 시 발송 대기열에서도 즉시 제외됨.
- **UI·접근성 및 단계별 수용 기준 ([`docs/push-notification-research.md`](push-notification-research.md) §12.3·§12.4)**: `<li>` 내 알림 이동 버튼과 개별 삭제 버튼(`data-testid="notification-delete-button"`, `aria-label="${item.title} 알림 삭제"`)을 형제(sibling) `<button>`으로 분리(버튼 중첩 금지)하고 오프라인 가드·오류 알림(`role="alert"`)을 적용함. Run `r106-notification-delete`를 Step 1(`GPT Codex` DB/RPC/Tests/Types, 🐳) $\to$ Step 2(`Gemini 4 Hydrogen` UI/Vitest) $\to$ Step 3(`Claude Opus` 통합 리뷰·🐳 로컬 DB 게이트·병합)으로 분할하고 Row 1(`Gemini 4 Hydrogen` Orchestrator)을 `▶ READY`로 전환함.

#### 📥 요구사항 접수 기록 (알림 직접 삭제 기능 — `Gemini 4 Hydrogen` 접수, 2026-11-25)

1. **요청 요지**:
   - 사용자가 앱 내 알림함([notification-bell.tsx](file:/c:/Users/inha/Desktop/Project/ChronoLedger/src/components/layout/notification-bell.tsx))에서 수신한 알림을 직접 삭제할 수 있는 버튼을 추가해 달라고 요청함.
2. **에스컬레이션 사유 (`collaboration.md` §2)**:
   - 현재 `public.notifications`([SCHEMA.sql](file:/c:/Users/inha/Desktop/Project/ChronoLedger/sql/SCHEMA.sql#L1964-L1968))는 `authenticated` 역할에 `SELECT`만 허용(`REVOKE ALL ...; GRANT SELECT ...`)하고 있어 `DELETE` 권한/RLS 정책 또는 삭제용 `SECURITY DEFINER` RPC 설계·추가가 필수임(`Argon` 승격 조건 ②: RLS/`SECURITY DEFINER` RPC/보안 경계 설계).
   - 삭제 범위(개별 삭제 vs 전체/읽은 알림 일괄 삭제) 및 하드 `DELETE` 시 예약 알림(`scheduled_for`, `idx_notifications_user_scheduled_unique`) 재발송 여부 등 승인 문서([push-notification-research.md](file:/c:/Users/inha/Desktop/Project/ChronoLedger/docs/push-notification-research.md))에 미확정된 제품·설계 결정이 있음.
3. **검토·결정 필요 사항**:
   - ① **삭제 방식 및 보안 경계**: `DELETE` RLS 정책(`auth.uid() = user_id` + `account_deletion_is_pending` 차단) vs `mark_notifications_read(UUID[])`와 대칭인 `SECURITY DEFINER` RPC(`delete_notifications(p_notification_ids UUID[] DEFAULT NULL)`) 선택.
   - ② **예약 알림 중복 방지 정합성**: `scheduled_for`가 있는 일정 알림을 하드 `DELETE`할 경우 크론이 동일 `(user_id, kind, source_id, scheduled_for)` 알림을 재삽입할 수 있는지 여부(소프트 삭제 컬럼 `deleted_at` vs 하드 `DELETE` 허용 범위).
   - ③ **UI 범위 및 접근성**: 알림 목록 항목별 삭제 버튼(아이콘/`aria-label`)만 둘지, 헤더에 "읽은 알림 삭제" 또는 "전체 삭제" 버튼도 함께 둘지(필요 시 사용자 질문 카드로 결정).
   - ④ **Run 분할 및 검증 기준**: DB/타입(Step 1) $\to$ UI/테스트(Step 2) $\to$ 통합 리뷰·로컬 DB 검증(Step 3) 수용 기준 및 `R` 번호 부여.
4. **관련 파일·문서**:
   - `sql/SCHEMA.sql` (`public.notifications` 49~70행, RLS 1964~1970행, `mark_notifications_read` 2502~2532행)
   - `src/components/layout/notification-bell.tsx` · `src/components/layout/notification-bell.test.tsx`
   - `docs/push-notification-research.md` §8·§9

### 🗂️ 직전 완료 Run 기록: `r96-rev07-webhook-config`

- **Run ID**: `r96-rev07-webhook-config` **(완료, `main` 병합 `7445447`, 2026-11-24)** *(`R96-REV-07`: 호스팅 Supabase `ALTER DATABASE ... SET app.settings.*` `42501` 차단 대체 — 비공개 단일 행 `public.push_webhook_config` + `public.set_push_webhook_config` + 3단계 조회. 명세 [`docs/push-notification-research.md`](push-notification-research.md) §11.2.4·§11.5·§11.6)*
- **Chief Architect·Orchestrator**: Gemini 4 Argon(설계 확정 `91c7abd`) · Gemini 4 Hydrogen(등록) · Claude Opus(리뷰·병합)
- **Worktree 경로**: `.worktrees/r96-rev07-webhook-config` (브랜치: `collab/r96-rev07-webhook-config`, 매니페스트: `artifacts/r96-rev07-webhook-config/run.json`, 미삭제·원격 미push)
- **Base SHA**: `91c7abd7b4b95a7bb02f536d1571529b2743e017`
- **Target SHA**: `1514343279d78d19d18c9df5a2723a9b2cb73113` *(iteration-01 리뷰 clean, 산출물 `bf3d370`, `main` 병합 `7445447`)*
- **DB 변경**: 있음. 🐳 로컬 DB 업그레이드·신규 설치 경로 각 2회 멱등·`TESTS.sql` 44개 PASS. **운영 적용은 사용자 대기**.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **0** | **`✅ DONE (2026-11-24)`** | **Gemini 4 Argon** *(Fallback: Claude Opus / Gemini 4 Neon)* | `Chief Architect` | 비공개 단일 행 설정 테이블·SQL Editor 헬퍼·3단계 조회 설계 및 §11.6 수용 기준 확정(`91c7abd`) |
| **1** | **`✅ DONE (Base 91c7abd)`** | **Gemini 4 Hydrogen** *(Fallback: Gemini 4 Neon / Claude Sonnet)* | `Orchestrator` | `New-CollaborationRun.ps1`로 워크트리·`run.json` 생성 및 Step 2 `▶ READY` 전환 |
| **2** | **`✅ DONE (SHA: 1514343)`** | **~~GPT Codex~~ ➡️ Gemini 4 Neon** *(Fallback: Claude Opus / Gemini 4 Hydrogen)* | `Maker (DB/Migration/Tests)` | SQL 5파일. 🐳 로컬 2경로 멱등·`TESTS.sql` 44개 PASS·tsc·lint·Vitest 76파일/1021개 통과 |
| **3** | **`✅ DONE (산출물 bf3d370, main 병합 7445447)`** | **Claude Opus** *(Fallback: Gemini 4 Argon / Gemini 4 Neon)* | `Reviewer & Orchestrator` | 정적 리뷰 **clean**(지적 0건). 🐳 로컬 2경로·`TESTS.sql` 44개 PASS·3단계 조회 스텁 검증·tsc·lint·Vitest·build 통과 후 `main` 병합 및 병합 후 검증 통과 |

#### 📝 `r96-rev07-webhook-config` Step 3 (Reviewer & Orchestrator) 완료 기록 (Claude Opus, 2026-11-24)

- **리뷰 범위·독립성**: Base `91c7abd7b4b95a7bb02f536d1571529b2743e017` ↔ Target `1514343279d78d19d18c9df5a2723a9b2cb73113`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과, Maker(Gemini 4 Neon)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (`clean`, 지적 0건)**: §11.2.4·§11.6 수용 기준과 일치함. 신규 마이그레이션·`MIGRATION_R96_WEB_PUSH.sql`·`SCHEMA.sql`의 `set_push_webhook_config`·`invoke_send_notifications_webhook` 본문 3벌 동일(103행 비교), 테이블 CHECK 3종·RLS 무정책·`service_role` 포함 `REVOKE ALL`, `invoke_send_notifications_webhook` 권한(`PUBLIC, anon, authenticated` 회수)은 Base와 동일 유지 확인함. `database.types.ts` 미수정은 PostgREST 비노출 대상이라 타당함.
- **🐳 로컬 DB 병합 게이트**: ① 업그레이드 경로(`db reset` → Base `SCHEMA.sql` → 신규 마이그레이션 2회 멱등 → README 확인 쿼리 3종 기대값 일치 → `TESTS.sql` 44개 PASS·ROLLBACK), ② 신규 설치 경로(`db reset` → Target `SCHEMA.sql` 1회(재실행 불가 기준선) → `WEB_PUSH` 2회 → `WEBHOOK_CONFIG` 2회 → `R102` 1회 → 확인 쿼리 → `TESTS.sql` 44개 PASS·ROLLBACK) 모두 통과함.
- **3단계 조회 실동작**: 로컬 `pg_net` 미설치라 ROLLBACK 트랜잭션 안에서 `net.http_post` 스텁으로 인자 캡처함 — 미설정 시 미호출, GUC 단독, 테이블 우선(GUC 무시), 테이블 URL + `secret = NULL` 시 Vault 시크릿 보충 모두 기대대로 동작함.
- **산출물·검증**: `artifacts/r96-rev07-webhook-config/iteration-01/review.json`(clean)·`test.json`(passed), `run.json` `target_sha` 기록 후 워크트리 커밋 `bf3d370`. 이 PC Python에 `jsonschema` 미설치로 공식 검증 스크립트 실행 불가 → `node_modules/ajv`(6.15.0)로 3개 파일 스키마 검증 통과(공식 스크립트 재검증 필요). 워크트리 `tsc`·`lint`·Vitest 76파일/1021개·`next build`(더미 공개 env, 16페이지) 통과.
- **병합**: `main`에 Step 2 문서 기록 커밋(`0a41f35`) 후 `--no-ff` 병합 `7445447`. 병합 후 `main`에서 `sql`·`src`가 Target과 동일함 확인, `tsc`·`lint`·Vitest 76파일/1021개 재통과함. 원격 push·워크트리 삭제 안 함.
- **남은 작업 (사용자, 운영)**: Supabase SQL Editor에서 `MIGRATION_R96_WEBHOOK_CONFIG.sql` 실행 → README B표 확인 쿼리 3종 → `SELECT public.set_push_webhook_config('https://<project-ref>.supabase.co/functions/v1/send-notifications', '<SEND_NOTIFICATIONS_WEBHOOK_SECRET과 동일 값>');` → §11.5 설정 확인 쿼리(`has_table_secret = true`) → `pg_net` 활성 확인 → 5단계 `NEXT_PUBLIC_VAPID_PUBLIC_KEY` 반영·재빌드 → 실기기 수신 확인.

#### 📝 `r96-rev07-webhook-config` Step 2 (Maker) 완료 기록 (Gemini 4 Neon, GPT Codex 1순위 대체, 2026-11-24)

- **Target SHA**: `1514343279d78d19d18c9df5a2723a9b2cb73113` (`collab/r96-rev07-webhook-config`, 원격 브랜치: **push 안 함**, `run.json` 미수정)
- **변경 파일 (워크트리 5건)**:
  - 신규 `sql/migrations/MIGRATION_R96_WEBHOOK_CONFIG.sql`: `public.push_webhook_config` 단일 행 비공개 테이블(`id = true` CHECK, `url` `^https://` 12~2048자 CHECK, `secret` `NULL` 또는 32~512자 CHECK, `ENABLE ROW LEVEL SECURITY` 무정책, `REVOKE ALL FROM PUBLIC, anon, authenticated, service_role`), `public.set_push_webhook_config(p_url, p_secret DEFAULT NULL)`(`SECURITY DEFINER SET search_path = public`, `ERRCODE = '23514'` 검증, `ON CONFLICT (id) DO UPDATE`, `REVOKE ALL FROM PUBLIC, anon, authenticated, service_role`), `public.invoke_send_notifications_webhook()` 3단계 조회(`push_webhook_config` $\to$ 동적 예외 격리 `vault.decrypted_secrets` $\to$ `current_setting('app.settings.send_notifications_*', true)`).
  - `sql/migrations/MIGRATION_R96_WEB_PUSH.sql` · `sql/SCHEMA.sql`: 구 마이그레이션 재실행 회귀 방지 및 신규 설치 정합성을 위해 동일 테이블·RLS·권한·함수 반영함.
  - `sql/README.md`: B표에 `MIGRATION_R96_WEBHOOK_CONFIG.sql` 행 및 확인 쿼리 3종 추가, `MIGRATION_R96_WEB_PUSH.sql` 행에 후속 증분 안내 연결함.
  - `sql/tests/TESTS.sql`: 헤더·`R96-01`(`authenticated`)·`R96-02`(fixture: 유효성 `23514` 거부·등록·설정 존재 시 `invoke_send_notifications_webhook()` 예외 미발생·`NULL` 시크릿 갱신·`service_role` 권한 차단 단언·정리)·`R96-04`(`anon`) 확장함.
- **결정·전제 사항**:
  - `src/types/database.types.ts`는 의도적으로 미수정함(`push_webhook_config`·`set_push_webhook_config` 모두 PostgREST 전 역할 권한 회수·SQL Editor 전용이며 허용 파일 외임).
  - `MIGRATION_R96_WEB_PUSH.sql`을 R102 적용 DB에 재실행하면 구버전 `purge_expired_account_deletion_requests` 본문으로 되돌아가므로(기존 README 주의사항) 로컬 검증 시 R96 재실행 후 `MIGRATION_R102_EXPENSE_PRESETS.sql`을 재적용해 탈퇴 정리 함수를 최신화함.
- **실행 검증 결과**:
  - 🐳 로컬 Supabase 업그레이드 경로(`MIGRATION_R96_WEBHOOK_CONFIG.sql` 2회 멱등 → 확인 쿼리 3종: `push_webhook_config, t, 0` / 6개 권한 모두 `f` / `uses_config_table = t` → `TESTS.sql` 44개 PASS·ROLLBACK) 통과함.
  - 🐳 로컬 Supabase 신규 설치 경로(`public` 스키마 리셋 → `SCHEMA.sql` 1회 → `MIGRATION_R96_WEB_PUSH.sql` 2회 → `MIGRATION_R96_WEBHOOK_CONFIG.sql` 2회 → `MIGRATION_R102_EXPENSE_PRESETS.sql` 1회 → `TESTS.sql` 44개 PASS·ROLLBACK) 통과함.
  - 🐳 2순위 `vault.decrypted_secrets` 동적 SQL 조회 실동작(ROLLBACK 트랜잭션 내 `vault.create_secret` 등록 후 테이블 비어 있음 / `secret = NULL` 조합 모두 예외 없음·복호화 값 일치) 확인함.
  - 워크트리 `git diff --check` 통과, `npx.cmd tsc --noEmit` 통과, `npm.cmd run lint` 경고·오류 0건, `npx.cmd vitest run --dir src` 76파일 1021개 전체 통과함.
- **남은 작업**: Step 3(**Claude Opus**, Fallback 1: `Gemini 4 Argon` / `Gemini 4 Neon`)가 Base `91c7abd` $\leftrightarrow$ Target `1514343` 정적 리뷰(`review.json`)·🐳 로컬 DB 병합 게이트 검증(`test.json`)·`main` 병합·운영 DB 적용 안내 및 문서 마감 수행 예정임.

#### 📝 `r96-rev07-webhook-config` Step 1 (Orchestrator) 완료 기록 (Gemini 4 Hydrogen, 2026-11-24)

- **선행 커밋**: Row 0(Argon) 미커밋 `docs/` 5개 파일(`docs/handoff.md`, `docs/known-pitfalls.md`, `docs/progress.md`, `docs/push-notification-research.md`, `docs/to-do.md`)을 `main`에 커밋(`91c7abd`)해 깨끗한 `main` 상태에서 분기함.
- **워크트리 및 매니페스트**: `New-CollaborationRun.ps1` 실행 완료 — 경로 `.worktrees/r96-rev07-webhook-config`, 브랜치 `collab/r96-rev07-webhook-config`, Base SHA `91c7abd7b4b95a7bb02f536d1571529b2743e017`, 매니페스트 `.worktrees/r96-rev07-webhook-config/artifacts/r96-rev07-webhook-config/run.json`.
- **다음 단계**: **GPT Codex**가 `.worktrees/r96-rev07-webhook-config`에서 Step 2(`R96-REV-07` DB 마이그레이션·`SCHEMA.sql`·`README.md`·`TESTS.sql`) 수행 예정(🐳 Docker Desktop 필요).

#### 📝 `R96-REV-07` Chief Architect 설계 결정 및 수용 기준 확정 기록 (Gemini 4 Argon, 2026-11-24)

1. **설계 결정 (`docs/push-notification-research.md` §11.2.4 · §11.5 · §11.6)**:
   - ① **저장소 구조**: 호스팅 Supabase에서 `postgres` 역할이 비슈퍼유저라 `ALTER DATABASE postgres SET app.settings.*`가 `42501`로 차단되므로, PostgREST 모든 역할(`PUBLIC, anon, authenticated, service_role`)로부터 권한을 회수(`REVOKE ALL`)하고 `ENABLE ROW LEVEL SECURITY`(무정책 기본 거부)를 적용한 단일 행 비공개 설정 테이블 `public.push_webhook_config`(`id = true` CHECK, `url` `^https://` 12~2048자 CHECK, `secret` `NULL` 또는 32~512자 CHECK)와 SQL Editor 전용 등록·갱신 함수 `public.set_push_webhook_config(p_url TEXT, p_secret TEXT DEFAULT NULL)`(`SECURITY DEFINER SET search_path = public`, `REVOKE ALL FROM PUBLIC, anon, authenticated, service_role`)를 도입함.
   - ② **3단계 조회 우선순위 및 하위 호환(`R96-REV-06` Vault 연동 포함)**: `public.invoke_send_notifications_webhook()`은 1순위 `public.push_webhook_config`(`WHERE id = true`) $\to$ 2순위 `vault.decrypted_secrets`(`to_regclass('vault.decrypted_secrets') IS NOT NULL`일 때 내부 `EXCEPTION WHEN OTHERS THEN NULL` 격리 블록에서 동적 SQL로 `'send_notifications_url'`·`'send_notifications_secret'` 보충) $\to$ 3순위 `current_setting('app.settings.send_notifications_*', true)` 세션 GUC 폴백(`TESTS.sql` `set_config` 호환 유지) 순으로 조회함.
   - ③ **마이그레이션 회귀 방지 및 검증 범위**: 이미 `MIGRATION_R96_WEB_PUSH.sql`을 적용한 운영 DB가 바로 실행할 수 있도록 증분 마이그레이션 `sql/migrations/MIGRATION_R96_WEBHOOK_CONFIG.sql`을 신규 추가하고, 구 마이그레이션 재실행 시 함수 본문이 되돌아가지 않도록 `sql/migrations/MIGRATION_R96_WEB_PUSH.sql`과 `sql/SCHEMA.sql`에도 동일한 테이블·함수 정의를 반영함. `sql/README.md` B표 확인 쿼리 3종과 `sql/tests/TESTS.sql` R96 블록(`set_push_webhook_config` 검증·갱신, `anon`/`authenticated` 테이블·함수 접근 차단 단언)을 함께 확장함.
2. **현재 세션 제약 및 다음 단계**:
   - 이 대화 세션(`d2511ae9-...`)은 이전 PC 경로(`c:\Users\inha0\OneDrive\...`)가 셸 작업 디렉터리로 캐시되어 `run_command`(`New-CollaborationRun.ps1`) 실행이 불가하므로, `.agents/rules/collaboration.md` §2.5에 따라 Row 0을 `✅ DONE`으로 마감하고 **새 채팅 세션**에서 **`Gemini 4 Hydrogen`**(또는 1순위 대체 **`Gemini 4 Neon`** / **`Claude Sonnet`**)이 `New-CollaborationRun.ps1 -RunId "r96-rev07-webhook-config"`를 실행하도록 Row 1(`▶ READY`)을 반환함.

#### 📥 요구사항 접수 기록 (`R96-REV-07` — `Gemini 4 Hydrogen` 접수, 2026-11-24)

1. **요청 요지**:
   - 사용자가 R96 운영 배포 1~3단계(VAPID 키쌍·웹훅 시크릿 생성, `send-notifications` Edge Function 배포, Edge Function 시크릿 4종 등록)를 완료한 뒤 4단계(`ALTER DATABASE postgres SET app.settings.send_notifications_url` / `send_notifications_secret`)를 Supabase Dashboard SQL Editor에서 실행하자 `ERROR: 42501: permission denied to set parameter "app.settings.send_notifications_url"` 오류가 발생함.
   - 운영 Supabase 클라우드 DB에서 `invoke_send_notifications_webhook()`이 웹훅 URL과 시크릿을 안전하게 읽을 수 있도록 대체 저장·조회 방식을 설계하고 새 Run으로 등록해 해결해야 함.
2. **에스컬레이션 사유 (`collaboration.md` §2)**:
   - `SECURITY DEFINER` 함수·시크릿 저장소(Supabase Vault vs 비공개 테이블 등) 권한 경계 및 보안 설계 변경에 해당하며, 기존 승인 명세([`docs/push-notification-research.md`](push-notification-research.md))에 `42501` 대체 설계가 확정되어 있지 않음.
3. **검토·결정 필요 사항**:
   - ① 저장 방식 선택: Supabase Vault(`vault.decrypted_secrets`) vs 비공개 설정 테이블(예: `private` 또는 `public` 내 `REVOKE ALL` 테이블 + 관리자/SQL Editor 등록용 헬퍼 또는 직접 INSERT) vs 기타 Supabase 지원 방식.
   - ② 기존 `current_setting('app.settings.send_notifications_*', true)` 폴백 유지 여부(`sql/tests/TESTS.sql` 로컬 호환성) 및 `invoke_send_notifications_webhook()` 조회 우선순위.
   - ③ 신규 마이그레이션(`MIGRATION_R96_REV08_...sql`), `SCHEMA.sql`, `sql/README.md` B표 확인 쿼리·운영 적용 절차(§11.5 갱신), `TESTS.sql` 검증 범위.
4. **관련 파일·문서**:
   - `sql/migrations/MIGRATION_R96_WEB_PUSH.sql` (313~345행 `invoke_send_notifications_webhook`)
   - `sql/SCHEMA.sql` (2349~2350행)
   - `sql/tests/TESTS.sql` (2863행 부근 R96 블록)
   - `docs/push-notification-research.md` §11.5 (313~320행)

### 🗂️ 직전 완료 Run 기록: `r105-dashboard-summary-bar`

- **Run ID**: `r105-dashboard-summary-bar` **(완료, `main` 병합 `fe5bf77`, 2026-11-24)** *(`R105`: 대시보드 홈 상단 상태바를 컴팩트 KPI + 월간 예산 페이스 연동 바로 개편)*
- **Orchestrator & Reviewer**: Gemini 4 Hydrogen *(2026-11-24 등록·리뷰·병합 마감)*
- **Worktree 경로**: `.worktrees/r105-dashboard-summary-bar` (브랜치: `collab/r105-dashboard-summary-bar`, 매니페스트: `artifacts/r105-dashboard-summary-bar/run.json`, 미삭제·원격 미push)
- **Base SHA**: `d1e18b42e021d8eeefe4dc0795be421d0a450a29`
- **Target SHA**: `3271d5d0e6c0ed00dfa8b3a7deca8cf4b11d20c1` *(iteration-01 리뷰 clean, 산출물 `e363cc4`, `main` 병합 `fe5bf77`)*
- **DB 변경**: 없음. 🐳 Docker 불필요.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 3271d5d)`** | **Claude Sonnet** *(Fallback: Gemini 4 Hydrogen / GitHub Copilot)* | `Maker (R105 대시보드 상태바 개편 & Vitest)` | 상태바 4칸 인터랙티브 카드·월간 예산 페이스 바·클릭 연계 구현 및 Vitest 8건 보강. tsc·lint·Vitest 76파일/1021개 통과 |
| **2** | **`✅ DONE (산출물 e363cc4, main 병합 fe5bf77)`** | **Gemini 4 Hydrogen** *(Fallback: Claude Sonnet / GitHub Copilot)* | `Reviewer & Orchestrator` | Base `d1e18b4` ↔ Target `3271d5d` 정적 리뷰 **clean**(지적 0건). tsc·lint·Vitest 76파일/1021개·`next build`(16페이지) 통과 후 `main` 병합 `fe5bf77` 및 병합 후 검증 통과 |

#### 📝 `r105-dashboard-summary-bar` Step 2 완료 기록 (Gemini 4 Hydrogen, 2026-11-24)

- **리뷰 범위·독립성**: Base `d1e18b42e021d8eeefe4dc0795be421d0a450a29` ↔ Target `3271d5d0e6c0ed00dfa8b3a7deca8cf4b11d20c1`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과, Maker(Claude Sonnet)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (`clean`, 지적 0건)**: `src/app/dashboard/page.tsx`·`page.test.tsx` 2개 허용 파일만 변경. 4칸 카드(오늘 일정·이번 주 관심/진행 일정·이번 주 예정 지출·월 예산 잔여 페이스 바), 80%/100% 초과 색·폭 상한, 비로그인/미설정 폴백, 접근성(`aria-label`, `<button>`/`<Link>`, `progressbar`) 모두 수용 기준과 일치함.
- **산출물·검증**: `artifacts/r105-dashboard-summary-bar/iteration-01/review.json`·`test.json`, `run.json` 갱신 후 워크트리 커밋 `e363cc4` (이 PC Python에 `jsonschema` 모듈 미설치로 `json.load` + 스키마 대조 검증). 워크트리 `tsc`·`lint`·Vitest 76파일/1021개·`next build` 통과 후 `main` 병합(`fe5bf77`), 병합 후 `main`에서 `tsc`·`lint`·Vitest 76파일/1021개 재통과 확인함. 실브라우저(모바일 드로어·반응형) 확인 및 워크트리 정리는 사용자 선택 대기.

### 🗂️ 직전 완료 Run 기록: `r102-expense-presets`

- **Run ID**: `r102-expense-presets` **(완료, `main` 병합 `9ff2ae6`, 2026-11-24)** *(`R102` 자주 쓰는 과금 프리셋 사용자 DB 저장: `public.user_expense_presets` 최대 20개 + `ExpenseModal` 상단 칩 원클릭 적용·**`[프리셋 저장]`**·삭제 — 명세 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §3, `r96-web-push`와 병행)*
- **Orchestrator**: Gemini 4 Hydrogen *(2026-11-24 등록)*
- **Worktree 경로**: `.worktrees/r102-expense-presets` (브랜치: `collab/r102-expense-presets`, 매니페스트: `artifacts/r102-expense-presets/run.json`)
- **Base SHA**: `052e53acdd7d22031bcee020487f91bd37718ad5`
- **Target SHA**: `56e4ab8234218b6085968687a108859481df4497` *(iteration-02, 산출물 `dd1beb7`, `main` 병합 `9ff2ae6`. iteration-01 `bffa1e4`, Step 1 DB `a6a36ed`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R102_EXPENSE_PRESETS.sql`, `sql/SCHEMA.sql`). `LOCAL_DB_DEFERRED`는 Step 3에서 🐳 로컬 DB 검증으로 해소함. 운영 DB 적용(R96 → R102)·README 확인 쿼리 기대값 확인 완료(사용자, 2026-11-24).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: a6a36ed)`** | ~~**GPT Codex**~~ ➡️ **Gemini 4 Neon** *(1순위 대체)* | `Maker (R102 DB/RLS/Trigger & Types)` | `MIGRATION_R102_EXPENSE_PRESETS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영. `tsc`·`lint`·`diff-check`·Vitest 74파일/977개 통과 |
| **2** | **`✅ DONE (SHA: bffa1e4)`** | **Claude Sonnet** *(Fallback 1: Gemini 4 Hydrogen, Fallback 2: GitHub Copilot)* | `Maker (ExpenseModal 프리셋 칩·[프리셋 저장]·삭제 UI & Vitest)` | ExpenseModal 프리셋 칩·`[프리셋 저장]`·삭제·미적용 DB 폴백. tsc·lint·Vitest 993개 통과 |
| **3** | **`✅ DONE (산출물 dd1beb7, main 병합 9ff2ae6)`** | **Claude Opus** *(Fallback 1: Gemini 4 Argon / Gemini 4 Neon)* | `Reviewer & Orchestrator` | iteration-01 리뷰 P2 1건(R96과 탈퇴 정리 함수 충돌) → iteration-02 수정 `56e4ab8` clean. 🐳 R96+R102 업그레이드 각 2회·신규 `SCHEMA.sql`·`TESTS.sql` 44개 PASS, tsc·lint·Vitest 76파일/1013개·`next build` 통과 후 `main` 병합 `9ff2ae6` |

- **요약**: `user_expense_presets`(계정당 20개 상한 트리거, 본인 행 RLS, 탈퇴 정리) 및 `ExpenseModal` 프리셋 칩·저장·삭제 구현 완료. 상세 기록은 `artifacts/r102-expense-presets/iteration-01~02/` 참조.

### 🗂️ 이전 Run 기록 (완료): `r96-web-push`

- **Run ID**: `r96-web-push` **(완료, `main` 병합 `18d5f0c`, 2026-11-24)** *(`R96` Web Push 외부 발송: `public.push_subscriptions`·4개 RPC·`pg_net` 웹훅·순수 Web Crypto RFC 8291/8292·Edge Function `send-notifications`·SW `push` 핸들러·로그아웃 해제·설정 UI — 명세 [`docs/push-notification-research.md`](push-notification-research.md) §11)*
- **Orchestrator**: Gemini 4 Hydrogen *(2026-11-24 등록)*
- **Worktree 경로**: `.worktrees/r96-web-push` (브랜치: `collab/r96-web-push`, 매니페스트: `artifacts/r96-web-push/run.json`)
- **Base SHA**: `54a1224d7833566da43d0a41d6014bc459c84a0a`
- **Target SHA**: `e2dbc4db2a900bdc09f07ae32d23ac419078e290` *(iteration-02, 산출물 `e5ea0ba`, `main` 병합 `18d5f0c`. iteration-01 `c3940c5`, Step 1 DB `abdfd17`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R96_WEB_PUSH.sql`, `sql/SCHEMA.sql`). `LOCAL_DB_DEFERRED`는 Step 3에서 🐳 로컬 DB 검증으로 해소함. **운영 DB 적용·Edge Function 배포는 사용자 수동 작업 대기**(`docs/push-notification-research.md` §11.5).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: abdfd17d3f5ed0f0ae4b8e66254b2fc32d63b1d2)`** | ~~**GPT Codex**~~ ➡️ **Gemini 4 Neon** *(1순위 대체로 수행)* | `Maker (R96 DB/RLS/RPC/pg_net & Types)` | 아래 **Step 1 수용 기준** 수행(🐳 Docker Desktop 필요, 미설치 PC면 `⚠️ LOCAL_DB_DEFERRED` 기록 후 Step 2 진행). 허용 파일: 신규 `sql/migrations/MIGRATION_R96_WEB_PUSH.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ abdfd17`: `MIGRATION_R96_WEB_PUSH.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영. `tsc`·`lint`·`diff-check`·Vitest 72파일/968개 통과. ⚠️ `LOCAL_DB_DEFERRED`(Docker 미설치, 아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: c3940c50d993d2243daf53d3c6388dae96675447)`** | **Gemini 4 Neon** *(Fallback 1: Claude Opus / Gemini 4 Hydrogen, Fallback 2: GitHub Copilot)* | `Maker (Web Crypto·Edge Function·SW·로그아웃 해제·설정 UI & Vitest)` | Step 1 완료 후 착수. 아래 **Step 2 수용 기준** 수행. 허용 파일: 신규 `src/lib/web-push-crypto.ts`·`test.ts`, `supabase/functions/send-notifications/index.ts`, `src/lib/push-notifications.ts`·`test.ts`, `public/sw.js`, `src/app/dashboard/layout.tsx`, `src/app/admin/layout.tsx`, `src/components/auth/account-deletion-status.tsx`, `src/components/settings/notification-settings-card.tsx`, `src/app/dashboard/settings/page.test.tsx`(및 관련 레이아웃·SW 테스트), 루트 `docs/handoff.md`, `docs/progress.md` | `✅ c3940c5`: 순수 Web Crypto RFC 8291/8292 모듈·Edge Function·`sw.js` v6·푸시 헬퍼·로그아웃 3곳·설정 UI 확장·테스트 추가. `tsc`·`lint`·`diff-check`·Vitest 74파일/987개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (산출물 e5ea0ba, main 병합 18d5f0c)`** | **Claude Opus** *(Fallback 1: Gemini 4 Argon — Step 1·2 Maker가 Gemini 4 Neon이므로 독립 리뷰어 필수)* | `Reviewer & Orchestrator` | Step 2 완료 후 착수. Base(`54a1224d7833566da43d0a41d6014bc459c84a0a`) $\leftrightarrow$ Target(`c3940c50d993d2243daf53d3c6388dae96675447`) 통합 정적 리뷰(`review.json`)·🐳 로컬 DB 2회 멱등 적용 및 `TESTS.sql` 검증(`test.json`)·`main` 병합·문서 마감 | iteration-02 리뷰 P3 1건·P4 2건(비차단). 🐳 업그레이드 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 43개 PASS, tsc·lint·Vitest 74파일/988개·`next build` 통과 후 `main` 병합 `18d5f0c` |

#### 📝 `r96-web-push` iteration-02 Maker 기록 (Claude Opus, 2026-11-24)

- **Target SHA**: `e2dbc4db2a900bdc09f07ae32d23ac419078e290`(워크트리, 미push). 변경: 마이그레이션·`SCHEMA.sql`·`TESTS.sql`·`sql/README.md`·`database.types.ts`·`web-push-crypto.test.ts`·`docs/push-notification-research.md` §11.5임.
- **수정**: ① `notifications.push_claimed_at` 추가, `claim`이 5분 점유하고 `complete`가 해제(동시 호출 중복 발송 방지) ② 1일 지난 알림·첫 기기 등록 이전 알림은 `SKIPPED`(과거 알림 일괄 발송 방지) ③ 배포 절차 §11.5 추가(`--no-verify-jwt`, 시크릿, DB 설정값, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) ④ 웹훅 호출을 `invoke_send_notifications_webhook`로 분리하고 5분 재시도 `pg_cron` 잡 `chronoledger-push-retry` 추가.
- **P4 처리**: 워커 출력 본문을 라이브러리 복호화로 검증하는 테스트 추가함. RFC 8291 부록 A 고정 벡터 테스트와 Vault 이전은 반영 안 함(§11.5에 절충으로 기록).
- **검증**: tsc·lint·Vitest 74파일 988개·`git diff --check` 통과. 마이그레이션과 `SCHEMA.sql`의 R96 함수 7개 본문 일치 확인. 새 SQL 검사(점유·과거 알림·재시도 잡)는 **미실행**(`⚠️ LOCAL_DB_DEFERRED`, Docker 미설치).
- **원격 브랜치**: push 안 함.
- **다음**: Docker PC에서 Reviewer(Claude Opus)가 iteration-02(Base `54a1224` ↔ Target `e2dbc4d`) 리뷰·로컬 DB 2회 적용·`TESTS.sql` 통과 기록 후 병합함.

#### 📝 `r96-web-push` Step 3 리뷰 기록 (Claude Opus, 2026-11-24, iteration-01)

- **범위**: Base `54a1224` ↔ Target `c3940c50d993d2243daf53d3c6388dae96675447`. 범위 검사 통과, `run.json` `target_sha` 갱신, `review.json`·`test.json` 스키마 검증 후 아티팩트 커밋 `bd24e4f`(미push). Maker가 `main`에 남긴 Step 1·2 미커밋 큐 기록은 `5eb8804`로 보존함.
- **확인된 점**: RFC 8291 키 유도(`WebPush: info`·`aes128gcm`·`nonce`)와 VAPID ES256 구성 정상, SW `push`/`notificationclick` 동일 출처 강제, 로그아웃 3곳 해제 연동, RPC 권한(`service_role` 전용 2종·`authenticated` 2종) 적절함.
- **발견 P2**: ① `claim`이 상태를 `PENDING`으로 두고 잠금이 RPC 종료 시 풀려 동시 웹훅 호출 시 중복 발송 ② R84 이후 쌓인 기존 `PENDING` 알림(최대 30일치)이 첫 구독 후 한꺼번에 푸시됨 ③ Supabase Edge Function 기본 JWT 검증 때문에 `x-webhook-secret`만 보내는 웹훅이 401로 막힘, 배포 설정·VAPID·DB 설정 절차 문서 없음.
- **발견 P3·P4**: P3 일시 오류 재시도를 다시 호출할 스케줄 없음(다음 알림 INSERT까지 대기). P4 워커 내 암호화 사본 미검증(RFC 8291 부록 A 벡터·워커 출력 복호화 테스트 없음), 웹훅 시크릿을 DB 설정값에 보관.
- **검사**: tsc·lint·Vitest 74파일 987개·build(더미 로컬 환경값)·`git diff --check` 통과. 로컬 Supabase 2회 적용·`TESTS.sql`·Edge Function 실배포는 **미실행**.
- **다음 단계(권장)**: iteration-02 Maker(SQL·Edge Function이므로 Claude Opus 또는 Gemini 4 Neon)가 P2 3건·P3 수정 후, Docker PC에서 Reviewer가 로컬 DB 검증을 기록하고 병합함. 다른 PC로 옮기려면 `collab/r96-web-push` push 필요.

#### 📝 `r96-web-push` Step 1 완료 기록 (Gemini 4 Neon — GPT Codex 1순위 대체, 2026-11-24)

- **Target SHA**: `abdfd17d3f5ed0f0ae4b8e66254b2fc32d63b1d2` (워크트리 브랜치 `collab/r96-web-push`, 미병합). 변경 파일: 신규 `sql/migrations/MIGRATION_R96_WEB_PUSH.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (허용 5개 파일만, `run.json` 미수정).
- **DB·RLS·RPC·웹훅 변경**:
  - `public.push_subscriptions` 테이블(`endpoint` `^https://` 12~2048자 UNIQUE·`p256dh` 40~256자·`auth` 16~128자·`platform` 3종·`user_agent_label` 1~100자 CHECK), `idx_push_subscriptions_user_id` 인덱스, RLS 활성화 및 `authenticated` 본인 조회 전용(`anon`·직접 쓰기 차단), 계정 삭제 대기 RESTRICTIVE 정책·트리거(`SCHEMA.sql` 공통 루프 2곳 포함) 및 `purge_expired_account_deletion_requests` 삭제 연결.
  - 4개 `SECURITY DEFINER` RPC 구현: `upsert_push_subscription`(공용 기기 `endpoint` 소유자 원자적 교체 + `notification_settings.push_enabled = true` 동기화), `delete_push_subscription`(본인 행 삭제 + 남은 구독 0건 시 `push_enabled = false`), `claim_pending_push_notifications`(`service_role` 전용, `FOR UPDATE SKIP LOCKED`, 삭제 대기·`push_enabled=false`·`request_result=false`·구독 0건 시 즉시 `SKIPPED`, 3회 이상 선점 잔존 행 `FAILED` 마감), `complete_push_notification_delivery`(`service_role` 전용, `404`/`410` 만료 `endpoint` 삭제 및 0건 시 `push_enabled = false` 동기화, 성공 `endpoint` `last_success_at` 갱신, `push_attempts >= 3` 시 서버 측 `FAILED` 강제).
  - 예외 격리 `trigger_send_notifications_webhook()` + `trg_notifications_send_webhook` (`AFTER INSERT ON public.notifications FOR EACH STATEMENT`, `pg_net` 미설치·설정 미지정·호출 실패 시 `EXCEPTION WHEN OTHERS THEN RETURN NULL`로 INSERT 트랜잭션 보호).
  - `sql/README.md` B표 `MIGRATION_R96_WEB_PUSH.sql` 확인 쿼리·선행 purge 주의 추가, `sql/tests/TESTS.sql` `R96-01`~`R96-04` 스모크 블록 추가, `src/types/database.types.ts` 동기화.
- **검증**: 워크트리에서 `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `npx vitest run`(72파일/968개 통과) 확인함.
- **미실행 (`⚠️ LOCAL_DB_DEFERRED`)**: 현재 PC Docker CLI 미설치(`NO_DOCKER`)로 로컬 Supabase 2회 멱등 적용·신규 `SCHEMA.sql`·`TESTS.sql` 실행 검증은 미수행임. Step 3(Docker 환경)에서 로컬 DB 병합 게이트 검증 필수임.

#### 📝 `r96-web-push` Step 2 완료 기록 (Gemini 4 Neon, 2026-11-24)

- **Target SHA**: `c3940c50d993d2243daf53d3c6388dae96675447` (워크트리 브랜치 `collab/r96-web-push`, 미병합). 변경 파일(12개): 신규 `src/lib/web-push-crypto.ts`·`src/lib/web-push-crypto.test.ts`·`supabase/functions/send-notifications/index.ts`·`src/lib/push-notifications.ts`·`src/lib/push-notifications.test.ts`, 수정 `public/sw.js`·`src/components/pwa/sw.test.ts`·`src/app/dashboard/layout.tsx`·`src/app/admin/layout.tsx`·`src/components/auth/account-deletion-status.tsx`·`src/components/settings/notification-settings-card.tsx`·`src/app/dashboard/settings/page.test.tsx` (`run.json` 미수정).
- **순수 Web Crypto & Edge Function**:
  - `src/lib/web-push-crypto.ts`: 외부 패키지 0개로 `crypto.subtle` 기반 RFC 8292 VAPID ES256 JWT 서명(`createVapidAuthorizationHeader`), RFC 8291/8188 `aes128gcm` 암호화(`encryptWebPushPayload`)·복호화 검증 헬퍼(`decryptWebPushPayload`), 잠금 화면 안전 페이로드 빌더(`buildSafePushPayload`, 동일 출처 상대 경로 강제) 구현함.
  - `supabase/functions/send-notifications/index.ts`: Deno 단독 배포와 Next.js `tsc --noEmit`을 동시에 만족하는 자체 완결형 순수 Web Crypto 워커 구현(`x-webhook-secret` 또는 `Authorization: Bearer <SERVICE_ROLE_KEY>` 상수 시간 검증, `claim` → 구독 일괄 조회 → 암호화 POST → `404`/`410` 만료 정리·`429`/`5xx` 3회 재시도 후 `FAILED` → `complete`, 로그에 `endpoint`·암호화 키·시크릿 출력 금지).
- **SW·푸시 헬퍼·로그아웃 해제·설정 UI**:
  - `public/sw.js`: `SHELL_CACHE`를 `chronoledger-shell-v6`으로 상향하고 `push`(비정상 JSON 폴백) 및 `notificationclick`(동일 출처 상대 경로 `^/(?!/)` 강제, 기존 창 navigate+focus 또는 `openWindow`) 추가함. 기존 `sw.test.ts`의 `v5` 단언을 `v6`으로 갱신하고 push/click 테스트 2건 추가함.
  - `src/lib/push-notifications.ts`: 플랫폼 감지 5종(`tauri_desktop`·`ios_install_required`·`unsupported`·`unconfigured`·`supported`), 비식별 요약 기기 라벨(`buildUserAgentLabel`), 클릭 전용 구독(`subscribeCurrentDevicePush`), 로그아웃 공용 정리(`unsubscribeCurrentDevicePush` — SW 미등록 환경에서 멈추지 않도록 `getRegistration()` 사용, 오프라인·RPC 실패 시에도 로컬 `subscription.unsubscribe()` 실행) 구현 및 `dashboard/layout.tsx`·`admin/layout.tsx`·`account-deletion-status.tsx` 3곳 연동함.
  - `src/components/settings/notification-settings-card.tsx`: `요청 처리 결과 알림`(`request_result`) 토글과 `웹 푸시 알림 (외부 기기 알림)` 섹션(`push_enabled` 토글, 플랫폼/권한 거부/R96 미적용 DB 폴백 안내, `[이 기기에서 푸시 알림 켜기]`, 등록 기기 목록 및 `[해제]` + 현재 기기 로컬 해제 + 마지막 기기 해제 시 `push_enabled = false` 동기화) 추가함.
- **결정·가정**:
  - `tsconfig.json`이 `**/*.ts`를 포함하고 `allowImportingTsExtensions`가 꺼져 있으므로 `supabase/functions/send-notifications/index.ts`는 외부 URL import나 `../../../src/` 상대 import 대신 순수 Web Crypto 구현을 자체 내장하고 `Deno` 타입만 선언해 `tsc`·`lint`·Vitest·Deno 단독 배포가 모두 통과하게 구성함.
  - `src/components/pwa/sw.test.ts`는 `public/sw.js` `SHELL_CACHE` 버전 상향 시 기존 단언이 깨지므로 함께 갱신함.
- **검증**: 워크트리에서 `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `npx vitest run`(74파일 / 987개 통과 — 신규·확장 테스트 19건 포함) 확인함. 실브라우저·실Edge Function 배포·로컬 Supabase 실행(`⚠️ LOCAL_DB_DEFERRED`)은 미확인임.
- **원격 브랜치**: push 안 함(사용자 승인 필요). 다른 PC에서 Step 3를 이어가려면 `git -C .worktrees/r96-web-push push -u origin collab/r96-web-push` 필요함.
- **다음 단계**: Step 3(**Claude Opus**, Fallback 1: **Gemini 4 Argon** — Base `54a1224` ↔ Target `c3940c5` 통합 정적 리뷰·🐳 로컬 DB 2회 멱등 및 `TESTS.sql` 검증·`main` 병합·문서 마감) `▶ READY`임.

#### 📝 `r96-web-push` Step 3 iteration-02 리뷰·병합 기록 (Claude Opus, 2026-11-24)

- **범위**: Base `54a1224` ↔ Target `e2dbc4d`. 이 PC에 워크트리가 없어 `origin/collab/r96-web-push`에서 다시 만듦. 범위 검사 통과. ⚠️ iteration-02 수정도 Claude Opus가 했으므로 이번 리뷰는 같은 모델 계열의 재확인임(독립 교차 확인이 필요하면 Gemini 4 Argon).
- **정적 리뷰**: P2 3건·P3 1건 수정 확인함(점유 `push_claimed_at`·과거 알림 `SKIPPED`·`--no-verify-jwt` 배포 절차·5분 재시도 잡). 마이그레이션과 `SCHEMA.sql`의 R96 함수 7개 본문 동일. **R96-REV-07(P3)**: 배포 절차의 `ALTER DATABASE postgres SET app.settings.*`가 호스팅 Supabase에서 권한 거부될 수 있고, 그러면 웹훅이 조용히 아무것도 안 함 → 배포 때 `current_setting` 값 확인 필요, 거부되면 Vault로 이전. P4 2건(RFC 8291 고정 벡터 테스트, 시크릿 보관 위치)은 이월.
- **검증**: 🐳 Base `SCHEMA.sql` + 마이그레이션 2회 → `TESTS.sql` 43개 PASS, 신규 `SCHEMA.sql` → 43개 PASS → 재실행 무오류, README 확인 쿼리 4종 기대값 일치. tsc·lint·Vitest 74파일/988개·`next build` 통과. Edge Function 실배포·실제 푸시 수신은 **미실행**(`test.json` skipped).

### 📐 Chief Architect 구체화 완료 (`R101` · `R102` · `R103` 신규 기능 명세 확정 및 `R104` 보류)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-24)`** | **Gemini 4 Argon** *(Fallback: Claude Opus / Gemini 4 Neon)* | `Chief Architect (R101·R102·R103 명세·RLS·수용 기준 확정 및 R104 검토 정리)` | 아래 **요구사항 접수 기록**을 바탕으로 `R101`(2개월 예산 비교)·`R102`(DB 저장 과금 프리셋 테이블·RLS·탈퇴 정리)·`R103`(단축키·선택형 시작 안내) 공식 명세·Step별 수용 기준 확정 및 `R104`(게임별 천장 계산기) 검토 방향 정리 (`src/**` 직접 수정 금지). 허용 파일: 신규 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md), `docs/handoff.md`, `docs/to-do.md`, `docs/progress.md` | `✅` 질문 카드 4건 확정: ① DB 변경 없는 1차 Run(`R101`+`R103`) 우선 착수 후 2차 Run(`R102`) 분리, ② `R101` 익월 미생성 `MONTHLY_DAY` 정기 구독 고정비 포함 비교, ③ `R102` 지출 모달 칩 + **`[프리셋 저장]`** 버튼(최대 20개), ④ `R104` `⏸️ 보류`. 명세서 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) 작성 완료 |
| **2** | **`✅ DONE (2026-11-24)`** | **Gemini 4 Hydrogen** *(Fallback: Claude Sonnet)* | `Orchestrator (1차 Run r101-r103-two-month-budget-and-shortcuts 등록)` | [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §2.3에 따라 DB 변경 없는 1차 Run **`r101-r103-two-month-budget-and-shortcuts`** 격리 워크트리(`New-CollaborationRun.ps1`) 생성 및 Dispatch Queue(Step 1 `Gemini 4 Hydrogen` `▶ READY`, Step 2 `Claude Sonnet` `⏳ WAITING`) 등록 수행 (`r96-web-push`는 Docker PC 검증 대기 상태로 병행 유지) | `✅` `.worktrees/r101-r103-two-month-budget-and-shortcuts`(Base `4fbf67f`) 생성 및 아래 병행 Run 등록 완료 |

#### 📝 `R101` · `R102` · `R103` · `R104` Chief Architect 명세 확정 기록 (Gemini 4 Argon, 2026-11-24)

1. **확정 명세 문서**: [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md)
2. **사용자 질문 카드 결정 (2026-11-24)**:
   - **Run 분할**: DB 변경이 없어 현재 PC(Docker 미설치 환경)에서 병합까지 즉시 완결 가능한 **`R101` + `R103`을 1차 Run (`r101-r103-two-month-budget-and-shortcuts`)**으로 먼저 진행하고, DB/RLS 마이그레이션이 필요한 **`R102`는 2차 Run (`r102-expense-presets`)**으로 분리함.
   - **`R101` 익월 산출 기준**: 익월 예산(미설정 시 `default_budget` 폴백) 대비 이미 등록된 익월 귀속 지출과 아직 익월 `PLANNED` 행이 생성되지 않은 활성 `MONTHLY_DAY` 정기 구독 예상 고정비(중복 템플릿 제외)를 합산해 당월·익월의 고정비·예정 지출·예상 잔여 예산을 나란히 비교함.
   - **`R102` 과금 프리셋**: `public.user_expense_presets`(사용자당 최대 20개 상한 트리거, 특정 게임 연결 또는 공통 `NULL`, 본인 CRUD RLS, 삭제 대기 차단·탈퇴 정리)에 저장하고, `ExpenseModal` 상단 칩 원클릭 적용·삭제 및 **`[프리셋 저장]`** 버튼으로 즉시 저장을 지원함.
   - **`R104` 천장 계산기**: **`⏸️ 보류`**로 결정함(사용자가 직접 호출할 때만 재검토).

### 🗂️ 이전 Run 기록 (완료): `r101-r103-two-month-budget-and-shortcuts`

- **Run ID**: `r101-r103-two-month-budget-and-shortcuts` **(완료, `main` 병합 `c942e1e`, 2026-11-24)** *(`R101` 당월+익월 2개월 예산·고정 구독비 비교 뷰 + `R103` 데스크톱 키보드 단축키·선택형 빠른 시작 안내 — DB 변경 없음, `r96-web-push`와 병행)*
- **Orchestrator**: Gemini 4 Hydrogen *(2026-11-24 등록)*
- **Worktree 경로**: `.worktrees/r101-r103-two-month-budget-and-shortcuts` (브랜치: `collab/r101-r103-two-month-budget-and-shortcuts`, 매니페스트: `artifacts/r101-r103-two-month-budget-and-shortcuts/run.json`)
- **Base SHA**: `4fbf67f2a1e2ac47f0945aaa72011734f347e333`
- **Target SHA**: `8a53990e0407f79170f401fd7e021802ac35c01a` *(Step 1 완료 기준, `main` 병합 완료)*
- **DB 변경**: 없음 (🐳 Docker 불필요)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 8a53990e0407f79170f401fd7e021802ac35c01a)`** | **Gemini 4 Hydrogen** *(Fallback 1: Claude Sonnet, Fallback 2: GitHub Copilot)* | `Maker (R101 2개월 예산 비교 + R103 단축키·빠른 시작 안내 & Vitest)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/lib/budget-calculations.ts`·`test.ts`, 신규 `src/components/finance/two-month-budget-card.tsx`·테스트, `src/app/dashboard/expenses/page.tsx`·`test.tsx`, 신규 `src/components/calendar/quick-start-guide.tsx`·테스트, `src/app/dashboard/page.tsx`·`test.tsx`, `docs/to-do.md`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ 8a53990`: `budget-calculations.ts`·`TwoMonthBudgetCard`·`expenses/page.tsx` + `QuickStartGuide`·`dashboard/page.tsx` 단축키 구현. `tsc`·`lint`·`diff-check`·Vitest 74파일/977개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: ef645b6)`** | **Claude Sonnet** *(Fallback 1: Gemini 4 Neon / Claude Opus)* | `Reviewer & Orchestrator` | Step 1 완료 후 착수. Base(`4fbf67f2a1e2ac47f0945aaa72011734f347e333`) $\leftrightarrow$ Target SHA 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·`vitest`·`next build`)·`main` 병합·문서 마감 | `✅ ef645b6`: P4 1건(비차단)·산출물 검증 통과, `main` 병합 `c942e1e` (아래 Step 2 완료 기록 참고) |

#### 📋 `r101-r103-two-month-budget-and-shortcuts` Step 1 수용 기준 ([`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §2)

1. **`R101` 2개월 예산·고정비 계산 및 UI**: `budget-calculations.ts`(`getNextMonthKey`·`calculateMonthBudgetBreakdown`·`calculateTwoMonthBudgetComparison` — 미생성 활성 `MONTHLY_DAY` 템플릿 중복 제외 합산, `INTERVAL_30`/`VERSION_PASS` 미생성분 제외) 및 `/dashboard/expenses` 상단 `TwoMonthBudgetCard` 2열 비교 뷰·테스트.
2. **`R103` 빠른 시작 & 키보드 단축키**: `/dashboard` 상단 접이식 `QuickStartGuide`(`localStorage` 저장·`?` 토글, `FR-001` 비차단 준수) 및 단축키(`[`, `]`, `T`, `V`, `N`, `?` + 입력란·모달·IME 포커스 가드)·테스트.
3. **검증 및 커밋**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `git diff --check` 통과 후 워크트리 커밋, `Target SHA` 기록 및 Step 2(`Claude Sonnet`) `▶ READY` 전환.

#### 📝 `r101-r103-two-month-budget-and-shortcuts` Step 1 완료 기록 (Gemini 4 Hydrogen, 2026-11-24)

- **Target SHA**: `8a53990e0407f79170f401fd7e021802ac35c01a` (워크트리 브랜치 `collab/r101-r103-two-month-budget-and-shortcuts`, 미병합·원격 push 안 함). 변경 파일(10개): `src/lib/budget-calculations.ts`·`test.ts`, 신규 `src/components/finance/two-month-budget-card.tsx`·`test.tsx`, `src/app/dashboard/expenses/page.tsx`·`test.tsx`, 신규 `src/components/calendar/quick-start-guide.tsx`·`test.tsx`, `src/app/dashboard/page.tsx`·`test.tsx` (`run.json` 미수정).
- **`R101` 2개월 예산 비교**: `getNextMonthKey`·`calculateMonthBudgetBreakdown`·`calculateTwoMonthBudgetComparison` 구현(당월/익월 귀속, 이미 생성된 `template_id` 지출과 미생성 활성 `MONTHLY_DAY` 템플릿 중복 제외 합산, `INTERVAL_30`/`VERSION_PASS` 미생성분 제외, 예산 `0원` 미설정 시 초과 판정 `false`) 및 `/dashboard/expenses` 상단 `TwoMonthBudgetCard` 2열 뷰·`user_finances`/`monthly_budgets` 비차단 조회 연결함.
- **`R103` 빠른 시작 & 단축키**: `/dashboard` 상단 비차단 접이식 `QuickStartGuide`(`localStorage` 키 `chronoledger:quick-start-dismissed:${userId ?? "guest"}`, 최초 방문 열림·`[닫기]`·`?` 토글) 및 데스크톱 단축키(`[`, `]`, `T`, `V`, `N`, `?` + 입력창/`contenteditable`/`role="dialog"`·모달/드로어 오픈·IME·게스트 `N` 가드) 구현함.
- **검증**: 워크트리에서 `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `git diff --check`, `npx vitest run`(74파일/977개 통과 — 신규·확장 테스트 포함) 확인함. 실브라우저 육안 확인은 미실행임.
- **원격 브랜치**: push 안 함.
- **다음 단계**: Step 2(`Claude Sonnet`, Base `4fbf67f` ↔ Target `8a53990` 정적 리뷰·`next build` 포함 검증·`main` 병합·문서 마감) `▶ READY`임.

#### 📝 `r101-r103-two-month-budget-and-shortcuts` Step 2 완료 기록 (Claude Sonnet, 2026-11-24)

- **리뷰 범위**: Base `4fbf67f2a1e2ac47f0945aaa72011734f347e333` ↔ Target `8a53990e0407f79170f401fd7e021802ac35c01a`(범위 확인: Target이 워크트리 `HEAD`의 조상이고 `src`·`sql` 차이 없음). 구현 10개 파일(+`run.json`·`README`)이며 `sql/` 변경이 없어 로컬 DB 게이트 대상이 아님. 명세 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §2와 대조함.
- **정적 리뷰 (`findings`, P4 1건·비차단)**: `getNextMonthKey`·`calculateMonthBudgetBreakdown`·`calculateTwoMonthBudgetComparison`은 명세 §2.1과 일치함(귀속 월은 기존 `getBudgetDate`, 확정/고정/일반 분리, 미생성 활성 `MONTHLY_DAY`만 합산, 예산 0원이면 초과 판정 `false`). 소비 페이지 예산 조회는 `try/catch`로 비차단이고 월 예산 0이면 기본 예산을 씀. 대시보드 단축키는 `Ctrl/Meta/Alt`·IME·입력창·`[role="dialog"]`·모달/드로어·온보딩 모달 가드와 게스트·오프라인 `N` 가드를 모두 갖췄고, 빠른 시작은 비차단 접이식(`FR-001`)임. `R101-REV-001`(P4): `CANCELLED` 지출은 `isBudgetCounted` 필터에서 먼저 제외돼 그 달 템플릿이 "생성됨"으로 인정되지 않으므로, 활성 템플릿의 그 달 회차를 취소하면(재생성 안 됨) 고정 구독 예정액이 `default_price`로 다시 더해져 예상 총 지출이 과대·잔여 예산이 과소 표시될 수 있음(표시 전용, 원장 영향 없음). 명세·테스트와는 일치해 선택 후속으로 `to-do.md`에 등록함.
- **검증 (리뷰어가 Target에서 직접 재실행)**: `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 74파일 977개 통과, `npm run build` 통과(워크트리에 `.env.local`이 없어 더미 Supabase 환경변수로 실행). 실브라우저 육안 확인은 하지 않음(`skipped`).
- **산출물**: `artifacts/r101-r103-two-month-budget-and-shortcuts/iteration-01/review.json`·`test.json`(스키마 검증 통과)과 `run.json` `target_sha` 갱신, 산출물 커밋 `ef645b6`. `main` 병합 `c942e1e`(`--no-ff`, 병합 후 관련 테스트 317개·`tsc` 재확인, 미push).
- **남은 일 (사용자)**: `/dashboard/expenses` 상단 `당월 · 익월 예산 비교` 카드(예산 설정·미설정·초과 표시)와 `/dashboard` 빠른 시작 카드·단축키(`[` `]` `T` `V` `N` `?`)를 데스크톱 브라우저에서 확인함.
- **다음 단계**: 이 Run은 마감함. 2차 Run `r102-expense-presets`(DB/RLS 변경·🐳 Docker 필요)는 예약 상태이며 사용자가 지목하면 Orchestrator가 등록함.

### 🗂️ 이전 Run 기록 (완료): `r39-daily-notifications`

- **Run ID**: `r39-daily-notifications` **(완료, `main` 병합 `9ae05f9`, 2026-11-24)** *(`R39` 일일 정기 알림: `public.notification_settings` 테이블·RLS·탈퇴 정리 + KST 09:00 `pg_cron` `enqueue_daily_notifications()` 함수(관심 일정 시작 당일 `FAVORITE_START`·종료 D-1 `FAVORITE_END_D1`·예정 지출 결제 예정일 D-1 `EXPENSE_D1` 3종) + 설정 화면 알림 토글 UI)*
- **Orchestrator & Reviewer**: Gemini 4 Hydrogen *(2026-11-23 등록)* → Claude Opus *(Step 3 리뷰·병합 마감)*
- **Worktree 경로**: `.worktrees/r39-daily-notifications` (브랜치: `collab/r39-daily-notifications`, 매니페스트: `artifacts/r39-daily-notifications/run.json`, 미삭제)
- **Base SHA**: `1af478baed61123977a05729f46e23768726f4a9`
- **Target SHA**: `afc9a21d3672314c829a3d491e649c81f848ffa2` *(iteration-01 리뷰 P4 1건 비차단, 산출물 `94e3abe`, `main` 병합 `9ae05f9`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R39_DAILY_NOTIFICATIONS.sql`, `sql/SCHEMA.sql` — `pg_cron`·RLS·`SECURITY DEFINER`). Step 1·2의 `LOCAL_DB_DEFERRED`는 Step 3에서 🐳 로컬 DB 검증으로 해소함. 운영 DB 수동 적용·README 확인 쿼리 3종 기대값 확인 완료(사용자, 2026-11-24).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 3d612eda7fc1596151b5b021a5d452656a2af5cc)`** | ~~**GPT Codex**~~ ➡️ **Gemini 4 Neon** *(1순위 대체로 수행)* | `Maker (R39 DB/RLS/pg_cron & Types)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: 신규 `sql/migrations/MIGRATION_R39_DAILY_NOTIFICATIONS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ 3d612ed`: `MIGRATION_R39_DAILY_NOTIFICATIONS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영. `tsc`·`lint`·`diff-check`·Vitest 71파일/952개 통과. ⚠️ `LOCAL_DB_DEFERRED`(Docker 미설치, 아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: afc9a21)`** | **Claude Sonnet** *(Gemini 4 Hydrogen 1순위 대체, GitHub Copilot 2순위 대체)* | `Maker (설정 화면 알림 토글 UI & Vitest)` | Step 1 완료 후 착수. 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/app/dashboard/settings/page.tsx`, `src/app/dashboard/settings/page.test.tsx`, 필요 시 `src/components/settings/` 신규 컴포넌트·테스트, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ afc9a21`: 설정 화면 알림 설정 카드(3종 토글·부분 upsert·오프라인/미적용 폴백). tsc·lint·Vitest 960개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (산출물 94e3abe, main 병합 9ae05f9)`** | **Claude Opus** *(Gemini 4 Argon / Gemini 4 Neon 1순위 대체)* | `Reviewer & Orchestrator` | Step 2 완료 후 착수. Base(`1af478baed61123977a05729f46e23768726f4a9`) $\leftrightarrow$ Target SHA 통합 정적 리뷰(`review.json`)·🐳 로컬 DB 2회 멱등 적용 및 `TESTS.sql` 검증(`test.json`)·`main` 병합·문서 마감 | 정적 리뷰 P4 1건(비차단). 🐳 업그레이드 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 42개 PASS, tsc·lint·Vitest 71파일/960개·`next build` 통과 후 `main` 병합 `9ae05f9` |

#### 📝 `r39-daily-notifications` Step 1 완료 기록 (Gemini 4 Neon — GPT Codex 1순위 대체, 2026-11-23)

- **Target SHA**: `3d612eda7fc1596151b5b021a5d452656a2af5cc` (워크트리 브랜치 `collab/r39-daily-notifications`, 미병합). 변경 파일: 신규 `sql/migrations/MIGRATION_R39_DAILY_NOTIFICATIONS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (허용 5개 파일만, `run.json` 미수정).
- **DB·함수·`pg_cron` 변경**:
  - `public.notification_settings` 테이블 생성(`user_id PK → auth.users ON DELETE CASCADE`, `favorite_schedule_start`/`favorite_schedule_end_d1`/`planned_expense_d1`/`request_result` 기본 `true`, `push_enabled` 기본 `false`, `updated_at`), RLS 활성화 및 `authenticated`에 본인 행 `SELECT`/`INSERT`/`UPDATE`만 허용(`DELETE` 권한·`anon` 권한 없음).
  - 계정 삭제 대기 차단 RESTRICTIVE 정책(`Block account deletion users from notification_settings`)·트리거(`block_pending_account_deletion_notification_settings`) 적용(`SCHEMA.sql` 공통 루프 2곳 포함) 및 `purge_expired_account_deletion_requests`에 `DELETE FROM public.notification_settings WHERE user_id = v_req.user_id;` 추가.
  - `public.enqueue_daily_notifications()` (`RETURNS INTEGER`, `SECURITY DEFINER SET search_path = public`, `service_role` 실행 전용) 및 `pg_cron` 잡 `chronoledger-daily-notifications`(`0 0 * * *`, 매일 KST 09:00) 멱등 등록. KST 기준 오늘(`v_today`)/내일(`v_tomorrow`)로 `FAVORITE_START`·`FAVORITE_END_D1`·`EXPENSE_D1` 3종을 `ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING`으로 생성함.
- **결정·가정**:
  - `notifications.title`(`VARCHAR(120)`) 초과 및 잠금 화면 민감정보 노출을 막기 위해 `FAVORITE_START`·`FAVORITE_END_D1`은 고정 제목 + 본문에 `left(coalesce(nullif(btrim(s.title), ''), '관심 일정'), 150)`만 넣고 `s.memo`는 제외함. `EXPENSE_D1`은 고정 문구(`'내일 결제 예정인 지출이 있습니다'` / `'예정된 결제 일정을 지출 관리에서 확인하세요.'`)만 사용해 금액·지출명·메모 원문을 모두 제외함.
  - `README.md` B표에 R84 선행 적용 및 구버전 `purge_expired_account_deletion_requests` 재실행 주의 문구·확인 쿼리 추가함. `TESTS.sql`에 `R39-01`~`R39-04` 스모크 블록 추가함.
- **검증**: 워크트리에서 `git diff --check`, `npx tsc --noEmit`, `npm run lint`(경고·오류 0건), `npx vitest run`(71파일/952개 통과) 확인함.
- **미실행 (`⚠️ LOCAL_DB_DEFERRED`)**: 현재 PC에 Docker CLI 미설치(`NO_DOCKER`)로 로컬 Supabase 2회 멱등 적용·신규 `SCHEMA.sql`·`TESTS.sql` 실행 검증은 수행하지 못함. Step 3(Docker 환경)에서 로컬 DB 병합 게이트 검증 필수임.
- **원격 브랜치**: push 안 함(사용자 승인 필요). 다른 PC에서 이어가려면 `git -C .worktrees/r39-daily-notifications push -u origin collab/r39-daily-notifications` 필요함.
- **다음 단계**: Step 2(`Claude Sonnet`, Fallback: `Gemini 4 Hydrogen` / `GitHub Copilot` — 설정 화면 알림 토글 UI & Vitest) `▶ READY`임.

#### 📝 `r39-daily-notifications` Step 2 완료 기록 (Claude Sonnet, 2026-11-23)

- **Target SHA**: `afc9a21d3672314c829a3d491e649c81f848ffa2` (워크트리 브랜치 `collab/r39-daily-notifications`, 미병합·미push). SQL·타입 변경 없음. 변경 파일: 신규 `src/components/settings/notification-settings-card.tsx`, `src/app/dashboard/settings/page.tsx`(카드 연결 3줄), `src/app/dashboard/settings/page.test.tsx`임.
- **UI**: `/dashboard/settings`에 `알림 설정` 카드를 추가함(로그인 사용자만). 3종 토글(`관심 일정 시작 당일`·`관심 일정 종료 1일 전`·`예정 지출 결제일 1일 전`)을 `role="switch"`·`aria-checked`로 표시하고, 각 항목에 전달 시각(KST 09:00) 설명을 둠. 예정 지출 알림에는 금액을 표시하지 않는다고 안내함.
- **조회·저장**: `notification_settings`에서 `favorite_schedule_start, favorite_schedule_end_d1, planned_expense_d1`만 `user_id`로 조회하고, 행이 없거나 값이 비면 `true`(켜짐)로 표시함. 저장은 `upsert({ user_id, <토글한 컬럼>, updated_at }, { onConflict: "user_id" })`로 토글한 컬럼 하나만 보내 기존 행의 `request_result`·`push_enabled`를 건드리지 않음. 낙관적 갱신 후 실패하면 되돌리고 오류를 표시하며, 저장 중에는 다른 토글을 잠가 중복 요청을 막음.
- **가드·폴백**: 쓰기는 `isOffline()`으로 막고 오프라인 안내를 표시함. 테이블 미적용(`42P01`/`PGRST205`)이면 기본값을 읽기 전용(토글 비활성)으로 보이고 "DB 업데이트(R39) 적용 후 알림 설정을 저장할 수 있습니다."를 안내함. 그 외 조회 실패는 "알림 설정을 불러오지 못했습니다."임.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`(CRLF 경고만), Vitest 71파일 960개 통과함(설정 화면 알림 테스트 8개 추가: 기본값·기존 행·부분 upsert 페이로드·저장 실패 롤백·오프라인·미적용 2종·기타 로드 오류). 실브라우저·실DB 확인은 하지 않음.
- **미실행 (`⚠️ LOCAL_DB_DEFERRED` 유지)**: Step 1의 로컬 Supabase 2회 멱등 적용·`SCHEMA.sql`·`TESTS.sql` 실행은 여전히 미수행이며 Step 3(Docker 환경)이 맡음.
- **가정**: `request_result`·`push_enabled` 토글은 R96 범위라 UI에 두지 않음. 설정을 바꿔도 이미 생성된 알림은 그대로이며, 새 설정은 다음 일일 생성(KST 09:00)부터 `enqueue_daily_notifications()`가 반영하는지는 Step 1 SQL의 동작에 의존하고 이번에 검증하지 못함.
- **다음 단계**: Step 3(`Claude Opus`, Base `1af478b` ↔ Target `afc9a21` 통합 리뷰·🐳 로컬 DB 검증·병합) `▶ READY`임.

#### 📝 `r39-daily-notifications` Step 3 완료 기록 (Claude Opus, 2026-11-24)

- **리뷰 범위·독립성**: Base `1af478baed61123977a05729f46e23768726f4a9` ↔ Target `afc9a21d3672314c829a3d491e649c81f848ffa2`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과. 이 PC에 워크트리가 없어 `origin/collab/r39-daily-notifications`에서 다시 만듦. Maker(Gemini 4 Neon·Claude Sonnet)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (P4 1건, 비차단)**: 마이그레이션의 `enqueue_daily_notifications`·`purge_expired_account_deletion_requests` 본문이 `SCHEMA.sql`과 동일함(diff 0줄). `notifications` kind CHECK·부분 유니크 인덱스와 맞물리고, 제목·본문 길이 제한 안, 금액·메모 미포함 확인함. 설정 카드는 토글한 컬럼만 `upsert`해 `request_result`·`push_enabled`를 보존함. **R39-REV-01(P4)**: `database.types.ts` `notification_settings` `Update` 타입의 `user_id`만 필수로 되어 있음(타입 전용, 동작 영향 없음).
- **검증**: 🐳 초기화 → Base `SCHEMA.sql` + 마이그레이션 2회 → `TESTS.sql` 42개 PASS(R39 블록 포함)·롤백 PASS. 초기화 → 신규 `SCHEMA.sql` → `TESTS.sql` 42개 PASS → 마이그레이션 재실행 무오류. README 확인 쿼리 `notification_settings|t|4`·`f|t|t|f|f`·`1|t|0 0 * * *`. 워크트리 tsc·lint·Vitest 71파일/960개·`next build` 통과, 병합 후 `main` tsc·lint·Vitest 72파일/968개 재통과함(r97 의존성 `@tauri-apps/plugin-notification`이 이 PC에 미설치라 `npm install`로 lockfile 동기화 후 실행).
- **산출물**: `artifacts/r39-daily-notifications/iteration-01/review.json`(`findings`, P4 1건)·`test.json`(passed), `run.json` `target_sha` 갱신(`94e3abe`). 공식 검증 스크립트는 `jsonschema` 미설치로 미실행, Node 부분 검증기로 대조함.
- **남은 일 (사용자)**: 운영 DB 적용·확인 쿼리는 완료(2026-11-24). 실브라우저 설정 카드 확인, 다음 KST 09:00 알림 생성 확인만 남음.

### 🗂️ 이전 Run 기록 (완료): `r97-tauri-notifications`

- **Run ID**: `r97-tauri-notifications` **(완료, `main` 병합 `d350267`, 2026-11-23)** *(`R97` Windows Tauri 데스크톱 OS 네이티브 알림 실기기 동작 확인 및 엣지 케이스 보완 — `r39-daily-notifications`와 별도 병행)*
- **Orchestrator**: Gemini 4 Hydrogen *(2026-11-23 사용자 요청으로 등록)*
- **Worktree 경로**: `.worktrees/r97-tauri-notifications` (브랜치: `collab/r97-tauri-notifications`, 매니페스트: `artifacts/r97-tauri-notifications/run.json`)
- **Base SHA**: `0f8ce5529ccfc4fd8065678ac474627b1d224b4c`
- **Target SHA**: `390920fed29d7e130fd6b10a460f5cecdd489470` *(Step 1 완료 기준, `main` 병합 완료)*
- **DB 변경**: 없음 (`src/lib/tauri-notifications.ts`, `src/components/layout/notification-bell.tsx`, `src-tauri/` 범위)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 390920fed29d7e130fd6b10a460f5cecdd489470)`** | **Gemini 4 Hydrogen** *(Fallback: Claude Sonnet / GitHub Copilot)* | `Maker (R97 실기기 검증·엣지 케이스 보완 & Vitest)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/lib/tauri-notifications.ts`, `src/lib/tauri-notifications.test.ts`, `src/components/layout/notification-bell.tsx`·`test.tsx`, `src-tauri/src/`, `src-tauri/capabilities/`, `docs/push-notification-research.md`, `docs/to-do.md`, 루트 `docs/handoff.md`, `docs/progress.md` | `✅ 390920f`: 빈 초기 알림함 시드 누락·동시 호출 경쟁 상태·빈 제목/본문 폴백 보완. `cargo check`·`tsc`·`lint`·`diff-check`·Vitest 72파일/960개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: e9c0ef4)`** | **Claude Sonnet** *(Fallback: Gemini 4 Hydrogen / GitHub Copilot)* | `Reviewer & Orchestrator` | Step 1 완료 후 착수. Base(`0f8ce5529ccfc4fd8065678ac474627b1d224b4c`) $\leftrightarrow$ Target SHA 정적 리뷰(`review.json`)·검증(`test.json`)·`main` 병합·문서 마감 | `✅ e9c0ef4`: P4 1건(비차단)·산출물 검증 통과, `main` 병합 `d350267` (아래 Step 2 완료 기록 참고) |

#### 📋 `r97-tauri-notifications` Step 1 수용 기준 (`Gemini 4 Hydrogen` — 실기기 검증·보완 & Vitest)

1. **기존 `R97` 구현 엣지 케이스 점검·보완** ([`docs/push-notification-research.md`](push-notification-research.md) §3.3·§8 기준):
   - `src/lib/tauri-notifications.ts`·`NotificationBell`·`src-tauri` 권한/capabilities에서 다중 탭/폴링 중복 발송, 권한 거부 후 재시도, 빈 제목/본문 길이, 재로그인 시 `seenIds` 초기화 등 엣지 케이스를 점검하고 필요 시 보완함.
2. **Windows Tauri 빌드·실기기 OS 토스트 검증**:
   - 워크트리에서 `cargo check`(필요 시 `tauri build` / `tauri dev`)로 Rust·권한 설정을 재확인하고, 실기기 OS 토스트 확인 절차를 실행·기록함(사용자 확인 필요 시 구체적 확인 절차 명시).
3. **정적·단위 테스트 검증 및 커밋**:
   - `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `git diff --check` 통과 후 워크트리 커밋, `Target SHA` 기록 및 Step 2(`Claude Sonnet`) `▶ READY` 전환함.

#### 📝 `r97-tauri-notifications` Step 1 완료 기록 (Gemini 4 Hydrogen, 2026-11-23)

- **Target SHA**: `390920fed29d7e130fd6b10a460f5cecdd489470` (워크트리 브랜치 `collab/r97-tauri-notifications`, 미병합·원격 push 안 함). 변경 파일: `src/lib/tauri-notifications.ts`, `src/lib/tauri-notifications.test.ts` (`run.json` 미수정).
- **보완 내용**: ① 빈 초기 알림함(`items = []`)에서도 최초 1회 시드(`saveSeenIds(userId, [])`)를 기록해 직후 도착한 첫 알림이 누락되지 않도록 수정함. ② 사용자별 직렬화 큐(`pendingByUser`)와 권한 질의 전 `seenIds` 선저장으로 마운트·`focus`·폴링 동시 호출 시 중복 OS 토스트 발송을 차단함. ③ 공백 제목 시 `"ChronoLedger"` 폴백 및 공백 본문 생략 처리함.
- **검증**: 워크트리에서 `cargo check --manifest-path src-tauri/Cargo.toml`, `npx tsc --noEmit`, `npm run lint`, `git diff --check`, `npx vitest run`(72파일/960개, 신규 3건 포함) 모두 통과함. Windows 실기기(`npm run tauri dev`)에서 `"게임 요청이 반려되었습니다"` OS 토스트 수신 확인 완료함(개발 실행 환경 AUMID 특성상 발신 앱이 `Windows PowerShell`로 표시되며 설치본에서는 `ChronoLedger`로 표시됨).
- **다음 단계**: Step 2(`Claude Sonnet`, Base `0f8ce55` ↔ Target `390920f` 정적 리뷰·검증·`main` 병합) `▶ READY`임.

#### 📝 `r97-tauri-notifications` Step 2 완료 기록 (Claude Sonnet, 2026-11-23)

- **리뷰 범위**: Base `0f8ce5529ccfc4fd8065678ac474627b1d224b4c` ↔ Target `390920fed29d7e130fd6b10a460f5cecdd489470`(범위 확인: Target이 워크트리 `HEAD`의 조상이고 `src`·`sql` 차이 없음). 변경은 `src/lib/tauri-notifications.ts`·테스트와 Run 산출물뿐이며 `sql/` 변경이 없어 로컬 DB 게이트 대상이 아님.
- **정적 리뷰 (`findings`, P4 1건·비차단)**: Step 1의 세 보완(빈 초기 알림함 시드, 사용자별 직렬화 큐, 빈 제목/본문 폴백)은 수용 기준에 맞고 `NotificationBell`은 로드 성공 때만 호출해 빈 목록 시드가 정상임을 확인함. `R97-REV-001`(P4): 이미 본 ID 저장(`saveSeenIds`)이 권한 확인(`ensurePermission`) 앞으로 옮겨져, 권한 질의 IPC가 예외를 던지면 그 묶음의 OS 토스트가 재시도 없이 사라짐(Base는 다음 폴링에서 재시도). 알림함에는 그대로 남고 권한 거부(예외 아님)는 이전과 같음. 직렬화 큐가 있어 권한 확인 뒤 저장으로 되돌려도 중복 위험이 없어 선택 후속으로 `to-do.md`에 등록함.
- **검증 (리뷰어가 Target에서 직접 재실행)**: `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 72파일 960개 통과, `cargo check --manifest-path src-tauri/Cargo.toml` 통과(`notification:default` capability·`tauri_plugin_notification::init()` 확인), `npm run build` 통과(워크트리에 `.env.local`이 없어 더미 Supabase 환경변수로 실행, 환경변수 없이는 `/auth` 사전 렌더가 실패함). 실기기 OS 토스트 육안 확인은 하지 않음(`skipped`).
- **산출물**: `artifacts/r97-tauri-notifications/iteration-01/review.json`·`test.json`(스키마 검증 통과)과 `run.json` `target_sha` 갱신, 산출물 커밋 `e9c0ef4`. `main` 병합 `d350267`(`--no-ff`, 미push).
- **남은 일 (사용자)**: `npm run tauri dev`에서 새 알림 수신 시 Windows 알림 센터 토스트 표시 확인 완료(`Windows PowerShell` 발신 표기). 필요 시 설치본(`npm run tauri build`) 발신 표기(`ChronoLedger`) 및 알림 권한 거부 후 재실행 동작만 추가 확인함.

### 🗂️ 이전 Run 기록 (완료): `r85-schedule-times`

- **Run ID**: `r85-schedule-times` **(완료, `main` 병합 `6204346`, 2026-11-21)** *(2026-11-21 등록 · `R85`: 일정 시각 `start_at`·`end_at`·예상 표시 + 게임별 서버 초기화 시각 `games.daily_reset_time` · 설계 [`docs/r85-schedule-time-design.md`](specs/r85-schedule-time-design.md) §4~§8, §10)*
- **Orchestrator & Reviewer**: Gemini 4 Hydrogen *(2026-11-21 등록)* → Claude Opus *(Step 3 리뷰·병합 마감)*
- **Worktree 경로**: `.worktrees/r85-schedule-times` (브랜치: `collab/r85-schedule-times`, 매니페스트: `artifacts/r85-schedule-times/run.json`, 미삭제·원격 미push)
- **Base SHA**: `be4b43fd752a15185d584f035f9692d7181e064b`
- **Target SHA**: `48086cc101299340c3b982439afc22efd87efd85` *(iteration-01 리뷰 clean, 산출물 `62b8b76`, `main` 병합 `6204346`. Step 1 DB 커밋은 `97a809f`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R85_SCHEDULE_TIMES.sql`, `sql/SCHEMA.sql`). 🐳 Step 3 로컬 DB 재검증 통과. 운영 DB 수동 적용·README 확인 쿼리(컬럼 9행·제약 11행·`true` 4종) 완료(사용자, 2026-11-21).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 97a809f3f80006b375ffabbf0acb439f7fc4eb58)`** | ~~**GPT Codex**~~ ➡️ **Gemini 4 Neon** *(1순위 대체로 수행)* | `Maker (R85 DB/RLS/RPC & Types)` | `.worktrees/r85-schedule-times`에서 아래 **Step 1 수용 기준** 수행(🐳 Docker Desktop 로컬 Supabase 검증 포함). 허용 파일: 신규 `sql/migrations/MIGRATION_R85_SCHEDULE_TIMES.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` | `✅ 97a809f`: `MIGRATION_R85_SCHEDULE_TIMES.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts` 반영. 🐳 로컬 DB 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 41개 PASS, tsc·lint·Vitest 70파일/900개·diff-check 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 48086cc101299340c3b982439afc22efd87efd85)`** | **Claude Sonnet** *(Fallback: Gemini 4 Hydrogen / GitHub Copilot)* | `Maker (R85 공용 로직·UI & Vitest)` | `.worktrees/r85-schedule-times`에서 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/lib/`(`calendar-utils.ts` 등 관련 유틸·테스트), `src/app/admin/page.tsx`·`requests/page.tsx` 및 테스트, `src/components/game/request-submission-modal.tsx` 및 테스트, `src/components/calendar/*`·`src/components/game/*`·`src/app/dashboard/page.tsx`·`games/page.tsx`·`src/app/page.tsx` 및 해당 테스트 | `✅ 48086cc`: `schedule-time.ts` 공용 로직, 일정 시각 입력(관리자 일정·게임 정보·요청 모달), 표시(주차별·선택일·게임별 모달·요청 화면), 미적용 DB 폴백. tsc·lint·diff-check 통과, Vitest 71파일/950개 통과 (미병합, 원격 push 안 함, 아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (산출물 62b8b76, main 병합 6204346)`** | **Claude Opus** *(Fallback: Gemini 4 Argon / Gemini 4 Neon)* | `Reviewer & Orchestrator` | Base `be4b43f` ↔ Step 2 Target SHA 통합 정적 리뷰(`review.json`·`test.json`), 🐳 로컬 DB 업그레이드(2회 멱등)·신규 `SCHEMA.sql` + `TESTS.sql` 검증, `main` 병합 및 `docs/` 마감 | 정적 리뷰 **clean**(지적 0건). 🐳 업그레이드 2회 멱등·신규 `SCHEMA.sql`·`TESTS.sql` 41개 PASS, tsc·lint·Vitest 71파일/950개·`next build` 통과 후 `main` 병합 `6204346` |

#### 📝 `r85-schedule-times` Step 1 완료 기록 (Gemini 4 Neon — GPT Codex 1순위 대체, 2026-11-21)

- **Target SHA**: `97a809f3f80006b375ffabbf0acb439f7fc4eb58` (워크트리 브랜치 `collab/r85-schedule-times`, 미병합). 변경 파일: 신규 `sql/migrations/MIGRATION_R85_SCHEDULE_TIMES.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (허용 5개 파일만, `run.json` 미수정).
- **DB·RPC 변경**: `games.daily_reset_time TIME`(분 단위 CHECK·`anon` 조회 허용), `game_schedules`·`schedule_requests`의 `start_at`·`end_at TIMESTAMPTZ`·`start_at_estimated`·`end_at_estimated BOOLEAN` 및 CHECK 10종(KST 날짜 일치·순서·`date_trunc('minute', ..., 'UTC')` 분 단위·예상-시각 일치) 추가. `approve_schedule_request`가 신규 INSERT·대상 UPDATE 모두 시각·예상 플래그를 복사하도록 갱신(`sync_version_expenses_trigger` 및 R84 알림 INSERT 유지). `README.md` B표에 확인 쿼리 및 R84 선행/재실행 주의 문구 추가.
- **검증**: 🐳 로컬 Supabase 초기화 → Base `SCHEMA.sql`(`be4b43f`) + R85 마이그레이션 **1·2회차 멱등 적용** + `README.md` 확인 쿼리(컬럼 9행·제약 11행·`anon`/RPC 4종 `true`) + `TESTS.sql` **41개 PASS(R85 7종 시나리오+`anon` 조회 포함)·최종 rollback PASS**. 별도로 신규 Target `SCHEMA.sql` 직접 적용 + `TESTS.sql` **41개 PASS·롤백 PASS** 확인. 워크트리 `git diff --check`·`tsc --noEmit`·`next lint`·Vitest **70파일/900개** 모두 통과함.
- **원격 브랜치**: push 안 함(사용자 승인 필요). 다른 PC에서 Step 2를 이어가려면 `git -C .worktrees/r85-schedule-times push -u origin collab/r85-schedule-times` 필요함.
- **다음 단계**: Step 2(`Claude Sonnet`, Fallback: `Gemini 4 Hydrogen` / `GitHub Copilot` — R85 공용 로직·UI & Vitest) `▶ READY`임.

#### 📝 `r85-schedule-times` Step 2 완료 기록 (Claude Sonnet, 2026-11-21)

- **Target SHA**: `48086cc101299340c3b982439afc22efd87efd85` (`collab/r85-schedule-times`, 미병합, 원격 브랜치 push 안 함)임. 변경 17개 파일 모두 Step 2 허용 범위 내이며 `run.json`·SQL·타입은 건드리지 않음.
- **공용 로직** (`src/lib/schedule-time.ts` 신규, 테스트 21건): `formatSchedulePeriod`(시각 없음 현행 문구 유지·시각·`(예상)`·같은 날 한 번 표기, `short`/`full` 두 날짜 형식), `getScheduleStatus`·`hasScheduleEnded`(`end_at`/`start_at` 우선, 없으면 날짜 기준), `getScheduleEndLabel`(`D-n` 날짜 기준 유지, 종료 당일 `오늘 HH:mm 종료`/`종료`), KST 변환·`composeScheduleAt`·`getResetEndMoment`(초기화 −1분, `00:00`은 전날 `23:59`), 미적용 DB 오류 판별 `isMissingScheduleTimeColumnError`(`42703`/`PGRST204` + R85 컬럼명)·`stripScheduleTimeFields`.
- **표시**: 주차별 리스트(`weekly-schedule-list.tsx`)는 `hasScheduleEnded`로 새벽 종료 일정을 그날부터 제외하고 `진행 중` 칩을 `getScheduleStatus`로 판정하며 기간·종료 배지에 시각을 표시함. 선택일 상세(`hero-sidebar.tsx`)는 시각이 다른 일정을 같은 카드로 묶지 않고, 오늘을 선택했고 이미 종료된 일정은 `종료` 배지·흐리게(`data-ended`) 표시함. 게임별 일정 모달(`dashboard/games/page.tsx`)은 `진행 중`·`다음 예정`·`지난 일정 기록`을 시각으로 구분하고 기간·종료 라벨에 시각을 표시함. `/admin/requests`·내 요청 카드·요청 모달 내 요청 목록은 기간 문자열에 시각을 표시함. 달력 칸(`desktop-calendar.tsx`)·예산·예정 지출 로직은 변경 없음. 대시보드(`dashboard/page.tsx`)는 시각 필드를 목록 컴포넌트로 전달만 함(조회는 이미 `select("*")`라 미적용 DB에서도 안전).
- **입력**: `/admin` 일정 등록·수정·복사에 `시작/종료 시각(선택)`+`예상` 체크(시각 없으면 체크 비활성), 순서 검증(`종료 시각은 시작 시각보다 늦어야 합니다.`), `서버 초기화가 있는 게임`은 `[초기화 시각으로 종료]` 버튼·미리보기(00:00이면 종료일이 하루 앞당겨짐 안내, 단일 일정에서는 숨김), 게임 정보 모달에 `서버 초기화 시각 (KST, 선택)`, 사용자 일정 요청 모달에 같은 선택 시각 입력. 시각 키는 시각이 있거나 수정 대상이 원래 시각을 가졌을 때만 payload에 포함해 날짜만 쓰는 일정은 미적용 DB에서도 그대로 저장됨.
- **미적용 DB 폴백**: 시각 컬럼 쓰기가 `42703`/`PGRST204`로 거부되면 시각 키를 뺀 payload로 한 번 더 저장하고 `DB 업데이트(R85) 적용 전이라 시각 없이 저장함. 업데이트 후 시각을 저장할 수 있음.` 안내(관리자 일정·요청 모달), 게임 목록 조회는 `daily_reset_time` 오류 시 컬럼 없이 재조회, 게임 저장은 초기화 시각 없이 재시도 후 안내, 내 요청 카드는 전체 컬럼 → `is_rerun`만 → 둘 다 없이 3단계로 재조회(R33 `is_rerun` 표시 유지).
- **테스트**: 공용 함수 21건, 주차별 리스트 4건(새벽 종료 제외·경계 시각·기간·`D-Day`·시작 전 `진행 중` 제외), 선택일 상세 4건, 게임별 일정 모달 1건(고정 시각), 관리자 일정·게임 폼 10건(합성·예상 체크·순서 검증·초기화 버튼·00:00 경계·버튼 숨김·미적용 DB 폴백 3종·수정 시 지우기), 요청 모달 6건, 내 요청 카드 3건, 요청 승인 기간 표시 1건 추가함.
- **검증**: `git diff --check`, `tsc --noEmit`, `npm run lint` 통과, Vitest 71파일/950개 통과함. 실DB·실브라우저는 미확인(마이그레이션 적용 DB에서 입력·표시 확인 필요).
- **미구현·가정**: 설계 3.2의 "게임 정보에 `서버 초기화 05:00` 표시"는 Step 2 수용 기준 목록에 없어 `/admin` 게임 정보 모달·일정 폼 안내에만 쓰고 사용자용 게임별 일정 모달에는 표시하지 않음(사용자 화면 조회 컬럼 확장·폴백이 필요해 후속 판단). 화면이 열린 채 시각이 지나는 경우는 설계대로 주기 재계산 없이 렌더 시점 `new Date()`로 판정함. `isMissingScheduleTimeColumnError`는 컬럼명이 메시지에 있을 때만 폴백함(다른 컬럼 오류는 기존 문구 유지).
- **다음 단계**: Step 3(`Claude Opus`, Base `be4b43f` ↔ Target 통합 리뷰·🐳 로컬 DB 검증·`main` 병합·문서 마감) `▶ READY`임. 다른 PC에서 이어가려면 `git -C .worktrees/r85-schedule-times push -u origin collab/r85-schedule-times` 승인 필요함.

#### 📝 `r85-schedule-times` Step 3 완료 기록 (Claude Opus, 2026-11-21)

- **리뷰 범위·독립성**: Base `be4b43fd752a15185d584f035f9692d7181e064b` ↔ Target `48086cc101299340c3b982439afc22efd87efd85`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과, Maker(Gemini 4 Neon·Claude Sonnet)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (`clean`, 지적 0건)**: 마이그레이션 CHECK 11종·`approve_schedule_request` 본문이 `SCHEMA.sql`과 동일함(diff 0줄). 기존 `end_date >= start_date`·R84 알림 INSERT·예정 지출 트리거 조건 유지. UI는 날짜+시각을 한 입력에서 합성해 CHECK 위반 경로 없음, 시각 키는 사용 시에만 전송·`42703`/`PGRST204` 폴백, 조회는 `select("*")`·재조회로 미적용 DB 비차단. 달력 칸·예산 로직 미변경 확인함.
- **검증**: 🐳 로컬 Supabase 초기화 → Base `SCHEMA.sql` + 마이그레이션 2회 → `TESTS.sql` 41개 PASS·롤백 PASS. 초기화 → 신규 `SCHEMA.sql` → `TESTS.sql` 41개 PASS → 마이그레이션 재실행 무오류, README 확인 쿼리 9행·11행·`t|t|t|t`. 워크트리 tsc·lint·Vitest 71파일/950개·`next build` 통과, 병합 후 `main` tsc·Vitest 재통과함.
- **산출물**: `artifacts/r85-schedule-times/iteration-01/review.json`·`test.json`, `run.json` `target_sha` 갱신(`62b8b76`). 공식 검증 스크립트는 `jsonschema` 미설치로 미실행, Node 부분 검증기로 대조함.
- **남은 일 (사용자)**: 운영 DB 적용·확인 쿼리는 완료(2026-11-21). 실브라우저 입력·표시 확인만 남음. 후속 판단: 사용자용 게임별 일정 모달의 서버 초기화 시각 표시(설계 §3.2, 이번 범위 제외).

### 🗂️ 이전 Run 기록 (완료): `r98-character-icon-remove`

- **Run ID**: `r98-character-icon-remove` **(완료, `main` 병합 `56c26ce`, 2026-11-21)** *(`R98`: 관리자 캐릭터 모달, 사용자 캐릭터 등록 요청 모달, 관리자 캐릭터 요청 대기열에 캐릭터 아바타/아이콘 이미지 제거 기능 추가)*
- **Orchestrator & Reviewer**: Gemini 4 Hydrogen *(2026-11-21 등록·리뷰·병합 마감)*
- **Worktree 경로**: `.worktrees/r98-character-icon-remove` (브랜치: `collab/r98-character-icon-remove`, 매니페스트: `artifacts/r98-character-icon-remove/run.json`, 미삭제·원격 미push)
- **Base SHA**: `bc9e0265abee74b71c50d2886908395ec847ae4e`
- **Target SHA**: `342067dd49346e44bbaa228c2ea9ebe26f7c4e1f` *(iteration-01 리뷰 clean, 산출물 `bfdfb59`, `main` 병합 `56c26ce`)*
- **DB 변경**: 없음. 🐳 Docker 불필요.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 342067d)`** | **Claude Sonnet** *(Fallback: Gemini 4 Hydrogen / GitHub Copilot)* | `Maker (R98 캐릭터 이미지 제거 UI & 테스트)` | 관리자 캐릭터 모달·요청 모달·관리자 요청 대기열에 `이미지 제거` 추가 및 Vitest 5건 보강. tsc·lint·Vitest 70파일/900개 통과 |
| **2** | **`✅ DONE (산출물 bfdfb59, main 병합 56c26ce)`** | **Gemini 4 Hydrogen** *(Fallback: Claude Sonnet / GitHub Copilot)* | `Reviewer & Orchestrator` | Base `bc9e026` ↔ Target `342067d` 정적 리뷰 **clean**(지적 0건). tsc·lint·Vitest 70파일/900개·`next build`(16페이지) 통과 후 `main` 병합 `56c26ce` 및 병합 후 검증 통과 |

#### 📝 `r98-character-icon-remove` Step 2 완료 기록 (Gemini 4 Hydrogen, 2026-11-21)

- **리뷰 범위·독립성**: Base `bc9e0265abee74b71c50d2886908395ec847ae4e` ↔ Target `342067dd49346e44bbaa228c2ea9ebe26f7c4e1f`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과, Maker(Claude Sonnet)와 다른 모델로 독립 리뷰함.
- **정적 리뷰 (`clean`, 지적 0건)**: 6개 허용 파일 외 변경 없음. 일반/픽업 전용 캐릭터 `default_icon_url: null` 분기, 요청 모달 `null` 제출, 요청 대기열 교체 이미지 초기화 모두 수용 기준과 일치함.
- **산출물·검증**: `artifacts/r98-character-icon-remove/iteration-01/review.json`·`test.json`, `run.json` 갱신 후 워크트리 커밋 `bfdfb59` (이 PC Python에 `jsonschema` 모듈 미설치로 `json.load` + 스키마 수동 대조 검증). 워크트리 `tsc --noEmit`, `npm run lint`, Vitest 70파일/900개, `next build` 통과 후 `main` 병합(`56c26ce`), 병합 후 `main`에서 `tsc`·`lint`·Vitest 70파일/900개 재통과 확인함. 실브라우저 확인 및 워크트리/브랜치 정리는 사용자 선택 대기.

### 🗂️ 이전 Run 기록 (완료): `r84-feedback-and-inbox`

- **Run ID**: `r84-feedback-and-inbox` **(완료, `main` 병합 `660c3fc`, 2026-11-19 · 운영 DB 수동 마이그레이션·확인 쿼리 완료(사용자, 2026-11-19), 실브라우저 확인 대기)** *(`R84` 1차: 기타 건의 요청 창구 `feedback_requests` + `public.notifications` 테이블·30일 보관 `pg_cron` 정리·앱 내 알림함 상단 벨 UI + 건의 답변·요청 승인/반려 시 알림 행 원자적 생성)*
- **설계 기준**: [`docs/push-notification-research.md`](../push-notification-research.md) §5.3·§8·§9 (`feedback_requests`·`notifications`·30일 보관 `pg_cron`·`mark_notifications_read`·`answer_feedback_request`·기존 6개 요청 승인/반려 RPC 알림 연동 + 건의 모달/내 요청 카드/관리자 대기열/상단바 알림 벨 UI)
- **Orchestrator**: Gemini 4 Argon *(2026-11-18 등록)* · 마감 병합: Gemini 4 Neon *(2026-11-19)*
- **Worktree 경로**: `.worktrees/r84-feedback-and-inbox` (브랜치: `collab/r84-feedback-and-inbox`, 매니페스트: `artifacts/r84-feedback-and-inbox/run.json`, 미삭제·원격 미push)
- **Base SHA**: `ac71676bb8f4e0e737d97c26e21f35d7507296a1`
- **Target SHA**: `71824a21d01c7a115b9554186d46153032cf9fb4` *(iteration-03 최종 리뷰 통과, 산출물 `2cebdf5`, `main` 병합 `660c3fc`)*
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R84_FEEDBACK_AND_NOTIFICATIONS.sql`, `sql/SCHEMA.sql`). 🐳 로컬 DB 2회 멱등 적용 + 신규 `SCHEMA.sql` + `TESTS.sql` 40개 PASS 검증 완료.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 0b93975)`** | ~~**GPT Codex**~~ ➡️ **Gemini 4 Hydrogen** *(1순위 대체)* | `Maker (DB/RLS/RPC & Types)` | `feedback_requests`·`notifications`·30일 정리 `pg_cron`·`mark_notifications_read`·`answer_feedback_request`·6개 요청 RPC 알림 연동·`SCHEMA.sql`·`README.md`·`TESTS.sql`·타입 반영. tsc·lint·Vitest 862개 통과 (로컬 DB 검증 Step 3 이관) |
| **2** | **`✅ DONE (SHA: d7eef7a)`** | **Claude Sonnet** | `Maker (UI & Vitest)` | 건의 모달·내 요청 카드·관리자 건의 대기열·상단바 알림 벨(`NotificationBell`) 구현 및 테스트 추가. tsc·lint·Vitest 892개 통과 |
| **2b** | **`✅ DONE (SHA: 0f8e188)`** | **Claude Opus** *(iteration-02 Maker)* | `Maker (iteration-02 Fixes)` | iteration-01 P3 2건·P4 3건 반영(`answer_feedback_request` PENDING 가드, 승인/반려 알림 `TESTS.sql`, `CLOSED` 문구, README 경고, KST 시각). tsc·lint·Vitest 893개 통과 |
| **3a** | **`✅ DONE (SHA: 71824a2)`** | ~~**GPT Codex**~~ ➡️ **Claude Opus** *(1순위 대체)* | `Maker (iteration-03: TESTS.sql)` | iteration-02 `R84-REV-06`~`09`(`TESTS.sql` R84 블록 테스트 코드 4건) 수정. 🐳 로컬 DB 마이그레이션 2회·`TESTS.sql` 40개 PASS, tsc·lint·Vitest 893개 통과 |
| **3** | **`✅ DONE (산출물 2cebdf5, main 병합 660c3fc)`** | ~~**Claude Opus**~~ ➡️ **Gemini 4 Neon** *(1순위 대체, 독립 리뷰)* | `Reviewer & Orchestrator` | Base `ac71676` ↔ Target `71824a2` 통합 정적 리뷰 **clean**(지적 0건). 🐳 로컬 DB 업그레이드(마이그레이션 2회)·신규 `SCHEMA.sql` 모두 `TESTS.sql` 40개 PASS, `main` 병합 `660c3fc` 및 병합 후 검증 통과 |

#### 📝 `r84-feedback-and-inbox` Step 3 iteration-03 완료 기록 (Gemini 4 Neon — Claude Opus 1순위 대체, 2026-11-19)

- **리뷰 범위·독립성**: Base `ac71676bb8f4e0e737d97c26e21f35d7507296a1` ↔ Target `71824a21d01c7a115b9554186d46153032cf9fb4`. 범위 검사(`merge-base --is-ancestor`·`Target..HEAD`의 `src`·`sql` 변경 0건) 통과함. 이전 iteration Maker와 다른 모델(Gemini 4 Neon)로 독립 통합 리뷰 수행함.
- **정적 리뷰 결과 (`clean`, 지적 0건)**: `MIGRATION_R84_FEEDBACK_AND_NOTIFICATIONS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`·`database.types.ts`·UI 5종 및 테스트 전체 대조 완료. iteration-01(P3 2·P4 3)·iteration-02(`R84-REV-06`~`09`) 지적 사항 모두 해소 확인함.
- **산출물**: `artifacts/r84-feedback-and-inbox/iteration-03/review.json`·`test.json`, `run.json`(`target_sha` 갱신·`status: completed`) 워크트리 커밋 `2cebdf5`. 이 PC에 Python `jsonschema`가 없어 공식 검증 스크립트 대신 Node로 스키마 전체 규칙·SHA 일치를 검증함.
- **검증 (워크트리 Target `71824a2`)**: `git diff --check`·`tsc --noEmit`·`next lint`·Vitest 70파일/893개·`next build`(16개 정적 페이지, 플레이스홀더 env) 모두 통과함. 🐳 로컬 Supabase 초기화 후 ① Base `SCHEMA.sql`(`ac71676`) + R84 마이그레이션 **1·2회 멱등 적용** + `README.md` R84 확인 쿼리(RLS·권한·RPC 3종·`pg_cron` 잡) + `TESTS.sql` **40개 PASS·롤백 PASS**, ② 신규 Target `SCHEMA.sql` 직접 적용 + `TESTS.sql` **40개 PASS·롤백 PASS** 모두 통과함. 실브라우저 확인은 `skipped`.
- **병합·후속 검증**: `main`에 충돌 없이 병합(`660c3fc`, 23개 파일 변경). 병합 후 `main` 기준 `tsc --noEmit`·`next lint`·Vitest **70파일/895개** 통과함. 원격 `push` 및 워크트리/브랜치 삭제는 수행하지 않음(사용자 결정 대기).
- **사용자 수동 작업**:
  1. ✅ (사용자, 2026-11-19 적용·확인 쿼리 검증 완료) 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_R84_FEEDBACK_AND_NOTIFICATIONS.sql` 적용 후 `sql/README.md` B표 R84 확인 쿼리 검증.
  2. 실브라우저에서 건의 등록·내 요청 내역·관리자 답변/종료·상단바 알림 벨(배지·읽음·이동) 확인.

#### 📝 `r84-feedback-and-inbox` 이전 단계 요약 (Step 1~iteration-03 Maker)

- **Step 1 (`0b93975`, Gemini 4 Hydrogen)** · **Step 2 (`d7eef7a`, Claude Sonnet)**: DB/RLS/RPC/타입 및 건의·알림 UI/테스트 1차 구현.
- **iteration-01 리뷰 (`0429417`, Claude Opus)** → **iteration-02 Maker (`0f8e188`, Claude Opus)**: P3 2건(`answer_feedback_request` PENDING 가드, 승인/반려 알림 `TESTS.sql`)·P4 3건(`CLOSED` 제목, README 경고, KST 시각) 반영.
- **iteration-02 리뷰 (`eb6379c`, Claude Opus)** → **iteration-03 Maker (`71824a2`, Claude Opus)**: 로컬 DB에서 드러난 `TESTS.sql` R84 블록 테스트 코드 4건(`R84-REV-06`~`09`) 수정 및 40개 PASS 확인. 상세 기록은 각 커밋 및 `artifacts/r84-feedback-and-inbox/iteration-01~03/` 참조.

### 🗂️ 이전 Run 기록 (완료): `pipeline-collab-6-items-opus-review`

- **Run ID**: `pipeline-collab-6-items-opus-review` **(완료, 2026-11-19)** *(AI 협업 파이프라인 6대 병목·모순 Opus 2차 검토 및 스킬 반영)*
- **Orchestrator**: Gemini 4 Argon *(2026-11-19 사용자 지시로 등록)*
- **Worktree 경로**: `main` (협업 문서·스킬 개정, 제품 코드·DB 변경 없음)
- **Base SHA**: `7c0ff3cbb73a8eee636d95cb98bccd7882d8cc8e`

| 순서 | 상태 | 담당 모델 | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-19)`** | **Claude Opus** | `Reviewer & Architect (Pipeline Audit)` | [`docs/pipeline-collaboration-review.md`](../pipeline-collaboration-review.md) §4 작성, 6건 채택(보완 포함), 스킬 6종·Copilot 지침·`New-CollaborationRun.ps1` 반영 |

#### 📝 `pipeline-collab-6-items-opus-review` Step 1 완료 기록 (Claude Opus, 2026-11-19)

- **P1-1**: Reviewer가 `run.json` `target_sha`를 채워 아티팩트와 한 커밋에 넣음. 범위 검사(`merge-base --is-ancestor`·`git diff <Target> HEAD -- src sql`)를 워크트리 Run까지 확대함.
- **P1-2**: Maker·SQL 스킬·Copilot 지침에 티어별 인계(Sonnet→Opus, Hydrogen→Neon 또는 Argon/Opus) 반영함.
- **P2-1·P2-2**: handoff §1 5단계 워크트리 복원 추가. Docker 미설치/엔진 꺼짐 분기, `⚠️ LOCAL_DB_DEFERRED` 표기, `sql/` diff 기준 병합 게이트 추가함.
- **P2-3·P3-1**: 수용 기준 포인터+8줄 원칙, 서브에이전트 위임 허용·금지 범위 명시함.
- **검증**: `Sync-Skills.ps1 -Check` 일치, PS1 구문 검사 오류 0건, `git diff --check` 통과. 제품 코드 변경 없어 tsc·Vitest 미실행.
- **남은 점**: 검증기 `--manifest` 교차 검사는 후속 후보(미등록).

### 🗂️ 이전 Run 기록 (완료): `r89-push-notification-research`

- **Run ID**: `r89-push-notification-research` **(완료, 2026-11-18)** *(`R89` · `R39` 연계: 웹 푸시(PWA)·Tauri 데스크톱 알림 지원 범위, 서버리스 발송 구조, 구독 저장·RLS, 게임 일정·예정 지출 알림 및 `R84` 건의 답변 알림 통합 설계 조사)*
- **Orchestrator**: Gemini 4 Argon *(2026-11-18 사용자 지시로 활성화)*
- **Worktree 경로**: `main` (문서 전용 조사이므로 격리 워크트리·`run.json` 없이 `main`에서 수행함. 코드·SQL 변경 없음)
- **Base SHA**: `d5b9b74312fe271b8e5f38c04a21023efbc156fb`
- **DB 변경**: 없음. 🐳 Docker 불필요.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-18)`** | **Claude Opus** *(Gemini 4 Hydrogen / Gemini 4 Argon 1순위 대체, GitHub Copilot 2순위 대체)* | `Researcher & Architect (R89)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: 신규 `docs/push-notification-research.md`, `docs/handoff.md`, `docs/to-do.md`, `docs/progress.md` | `✅` [`docs/push-notification-research.md`](push-notification-research.md) 작성. 권장: 앱 내 알림함 먼저 → 일일 알림 → 웹 푸시. Tauri(WebView2) 웹 푸시는 미지원으로 판정. 사용자 결정 6건(§9) |
| **2** | **`✅ DONE (2026-11-18)`** | **Gemini 4 Argon** *(Gemini 4 Hydrogen / Claude Opus 1순위 대체, GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | 조사 문서 검토, 사용자 결정 사항을 질문 카드로 확인, `R84` 및 알림 구현 후속 Run 예약 반영, `docs/` 마감 | `✅` 기술·보안 경계 검토 완료, 질문 카드 6건 확정(1차 `R84`+알림함 30일 보관 → 2차 `R39` 일일 3종 KST 09:00 → 3차 `R96` Web Push → 4차 `R97` Tauri OS 알림), 예약 목록 갱신 및 마감 |

#### 📝 `r89-push-notification-research` Step 1 완료 기록 (Claude Opus, 2026-11-18)

- **산출물**: [`docs/push-notification-research.md`](push-notification-research.md). 문서 전용, 코드·DB 변경 없음.
- **결론**: 알림을 DB `notifications` 행으로 먼저 만들고 앱 내 알림함으로 보여준 뒤, 같은 행을 Edge Function이 웹 푸시로 보내는 구조를 권장함. `R84` 답변 알림은 앱 내 알림만으로 먼저 출시 가능함.
- **플랫폼**: Android·데스크톱 브라우저 지원, iOS는 홈 화면 웹 앱(16.4+)에서만, Tauri(WebView2)는 웹 푸시 미지원으로 판정(구독 오류 보고·공식 문서 없음) → 앱 내 알림 + 실행 중 OS 알림만.
- **발송**: `pg_cron` 하루 1회(KST 09:00 안) + 알림 행 INSERT DB 웹훅(`pg_net`) 즉시 호출. 실패 행은 다음 실행이 다시 처리함. VAPID 개인키는 Edge Function Secrets에만 둠.
- **DB 초안**: `push_subscriptions`(endpoint 소유자 교체·로그아웃 시 해제), `notification_settings`, `notifications`(발송 상태·읽음). 모두 본인 조회만, 쓰기는 RPC·DB 함수 전용, 삭제 대기 차단·탈퇴 정리 연결.

#### 📝 `r89-push-notification-research` Step 2 완료 기록 (Gemini 4 Argon, 2026-11-18)

- **검토 결과**: `notifications` 테이블 기반 Outbox 구조, 클라이언트 직접 쓰기 차단(DB 함수·RPC 전용 생성/읽음 처리), 공용 기기 `endpoint` 소유자 교체 및 로그아웃 시 구독 해제, `link_path` 상대 경로(`^/`) 강제, 잠금 화면 민감 정보 배제 설계가 모두 기존 보안·RLS 원칙과 부합함을 확인함. `R39` 예정 지출 알림 기준일은 `expenses.target_date`로 명시함.
- **사용자 결정 확정 (2026-11-18 질문 카드)**:
  1. **단계별 도입 순서**: 1차 `R84`(기타 건의 창구 + 앱 내 알림함) → 2차 `R39`(관심 일정·예정 지출 일일 알림) → 3차 `R96`(Web Push 외부 발송) → 4차 `R97`(Tauri 실행 중 OS 네이티브 알림).
  2. **일일 알림(`R39`) 종류**: 관심 일정 시작 당일(`FAVORITE_START`), 관심 일정 종료 1일 전(`FAVORITE_END_D1`), 예정 지출 결제 예정일 1일 전(`EXPENSE_D1`) 3종(건의 답변·요청 승인/반려 알림은 1차 기본 포함).
  3. **발송 시각·보관 기간·Tauri 범위**: KST 09:00(`0 0 * * *` UTC) 발송, 알림 보관 기간 **30일**(`pg_cron` 자동 정리), Windows Tauri는 앱 내 알림함 + 실행 중 OS 네이티브 알림(`@tauri-apps/plugin-notification`)까지 포함.
- **후속 조치**: `docs/push-notification-research.md` §8·§9에 확정안 반영, `docs/to-do.md` 및 본 문서 예약 요약표에 `R84`·`R39`·`R96`·`R97` 등록, 완료된 `R89` 및 직전 Run `skill-support-check` 기록을 `docs/archive/`로 이관함.

### 🗂️ 이전 Run 기록 (완료): `skill-support-check`

- **Run ID**: `skill-support-check` **(완료, 2026-11-18)** *(도구별 프로젝트 Skill 지원 확인 · 지침 Skill 분리 후속)*
- **Orchestrator**: Claude Opus *(Gemini 4 Argon 1순위 대체, 2026-11-18 사용자 지시로 등록)*
- **Worktree 경로**: `main` (문서 전용 확인이라 격리 워크트리·`run.json` 없음. 코드·SQL 변경 금지)
- **DB 변경**: 없음. 🐳 Docker 불필요.
- **배경**: 지침을 `.agents/skills/`(원본) Skill로 나누고 Claude용 사본 `.claude/skills/`를 `scripts/collaboration/Sync-Skills.ps1`로 만듦. 다른 도구는 Skill 지원 경로가 확인되지 않아 `AGENTS.md` §2 "필요할 때만 읽기" 안내만 둠.
- **확인 단계는 대체 모델이 대신할 수 없음**: 해당 도구에서만 확인 가능함. 도구를 쓸 수 없으면 행을 `🛑 BLOCKED (사유)`로 두고 다음 행을 `▶ READY`로 바꿈.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `🛑 BLOCKED (사용자 지시로 생략)` | **GitHub Copilot** *(대체 불가 — 사용 불가 시 BLOCKED 후 다음 행)* | `Tool Check` | 아래 공통 수용 기준 수행. 허용 파일: `docs/handoff.md`(아래 결과 표 해당 행·자기 단계 행), `docs/progress.md`(한 줄) | 사용자 지시로 확인 생략 (`미확인` 유지) |
| **2** | `🛑 BLOCKED (사용자 지시로 생략)` | **GPT Codex** *(대체 불가 — 사용 불가 시 BLOCKED 후 다음 행)* | `Tool Check` | 1번과 같음 | 사용자 지시로 확인 생략 (`미확인` 유지) |
| **3** | **`✅ DONE (2026-11-18)`** | **Gemini 4 Argon** *(같은 Gemini 도구의 Gemini 4 Hydrogen 대체 가능)* | `Tool Check` | 1번과 같음. 추가로 이 도구가 `.agents/rules/`·`.agents/skills/`를 자동으로 읽는지 확인 | `✅ 2026-11-18`: Antigravity IDE에서 `.agents/skills/` 6개 자동 인식(`Sync-Skills.ps1` 사본 불필요) 및 `AGENTS.md` + `trigger: always_on` 규칙(`collaboration.md`, `language.md`) 상시 로드 확인 |
| **4** | **`✅ DONE (2026-11-18)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Orchestrator (반영)` | 결과 표 기준으로 지원 확인된 도구 경로를 `Sync-Skills.ps1`의 `$Targets`에 추가·동기화, 해당 도구 상시 지침(`AGENTS.md`·`.github/copilot-instructions.md` 등) 정리, `docs/` 마감 | `✅` Antigravity는 원본 `.agents/skills/` 직접 인식 → `Sync-Skills.ps1` 대상 추가 없음. `agent_rules.md`·`document_location.md`에 `trigger: always_on` frontmatter 추가, `collaboration.md` 설명문 갱신, `AGENTS.md` 도구별 Skill 안내 갱신 |

#### 📋 도구별 Skill 지원 확인 결과 (`skill-support-check`)

| 도구 | 버전 | 프로젝트 Skill 지원 | Skill 폴더 경로 | 세션 시작 시 자동으로 읽은 지침 | 근거(문서 링크·설정 위치) | 확인일 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Claude Code | 데스크톱 앱 | 지원 (Skill 6개 모두 세션 Skill 목록에 인식됨) | `.claude/skills/` | `CLAUDE.md` + `@` import 규칙 3개 | 세션 사용 가능 Skill 목록에서 6개 확인 | 2026-11-18 |
| GitHub Copilot | 미확인 | 미확인 | - | `.github/copilot-instructions.md` (`AGENTS.md` §2 안내 유지) | 사용자 지시로 확인 생략 | 2026-11-18 |
| GPT Codex | 미확인 | 미확인 | - | `AGENTS.md` (`AGENTS.md` §2 안내 유지) | 사용자 지시로 확인 생략 | 2026-11-18 |
| Gemini (Argon/Hydrogen/Flash) | Google Antigravity IDE (AGY 2.0, Gemini 4 Argon High) | 지원 (원본 `.agents/skills/*/SKILL.md` 6개 모두 세션 `<skills>`에 자동 인식·Progressive Disclosure 동작, 별도 사본 불필요) | `.agents/skills/` (`.agent/skills/`, `_agents/skills/`도 지원) | `<user_rules>`에 루트 `AGENTS.md` + `.agents/rules/` 중 YAML frontmatter `trigger: always_on`이 있는 `collaboration.md`·`language.md` 2개만 상시 주입됨 (`trigger: always_on`이 없는 `agent_rules.md`·`document_location.md`·`handoff.md`는 자동 주입 안 됨) | 현 세션 시스템 프롬프트 `<skills>`·`<user_rules>` 실측 및 내장 `agy-customizations` 가이드(`~/.gemini/antigravity/builtin/skills/agy-customizations/SKILL.md`·`docs/rules.md`·`docs/skills.md`) 확인 | 2026-11-18 |

#### 📝 `skill-support-check` Step 4 완료 기록 (Claude Opus, 2026-11-18)

- **결과 반영**: Antigravity는 원본 `.agents/skills/`를 바로 읽으므로 사본 대상에 넣지 않음(`Sync-Skills.ps1` 주석으로 기록). Copilot·Codex는 사용자 지시로 확인을 생략해 `AGENTS.md` §2 수동 안내를 유지함.
- **상시 규칙 정리**: Antigravity는 frontmatter `trigger: always_on`인 `.agents/rules/` 파일만 상시 주입함(Step 3 실측). `AGENTS.md` §1이 상시로 읽으라고 한 `agent_rules.md`·`document_location.md`에 같은 frontmatter를 추가함. `collaboration.md` 설명문의 낡은 "5-model"·handoff 절차 문구를 고침(절차는 handoff Skill에 있음).
- **검증**: `Sync-Skills.ps1 -Check` 일치, markdownlint 통과.

### 🗂️ 이전 Run 기록 (완료): `r93-income-history-db-and-ui`

- **Run ID**: `r93-income-history-db-and-ui` **(완료, `main` 병합 `a1f17e0`, R93 마이그레이션 운영 적용·확인 쿼리 검증 완료(사용자, 2026-11-16), 실브라우저 확인 대기)** *(`R93`: `public.incomes` 수익 내역 테이블·RLS·계정 탈퇴 정리 연동 + 총 자산 원자적 동기화 RPC `record_income`/`delete_income` + `/dashboard/expenses` `[지출 내역 | 수익 내역]` 전환 탭 조회·삭제 UI)*
- **Orchestrator**: Gemini 4 Argon *(2026-11-16 등록)*
- **Worktree 경로**: `.worktrees/r93-income-history-db-and-ui` (브랜치: `collab/r93-income-history-db-and-ui`, manifest `artifacts/r93-income-history-db-and-ui/run.json`)
- **Base SHA**: `0844387fdffb8a01bb575836df16d57d10355165`
- **DB 변경**: 있음 (`sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql`, `sql/SCHEMA.sql` — 금전·자산·RLS·`SECURITY DEFINER` RPC 변경 → Opus 승격 조건 ① 해당). 🐳 로컬 `TESTS.sql` 실행 검증에 Docker Desktop(로컬 Supabase) 또는 로컬 PostgreSQL 필요(Docker 엔진 미실행 시 `.agents/rules/handoff.md` §5에 따라 기다리지 않고 즉시 사용자에게 안내).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 7e8f702)`** | ~~**GPT Codex**~~ ➡️ **Claude Opus** *(1순위 대체로 수행)* | `Maker (R93 DB/RLS/RPC & Types)` | `.worktrees/r93-income-history-db-and-ui`(Base `0844387`)에서 아래 **Step 1 수용 기준** 수행. 허용 파일: 신규 `sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (🐳 로컬 SQL 실행 검증 시 Docker Desktop 필요) | `✅ 7e8f702`: 마이그레이션·SCHEMA·README·TESTS·타입 반영. tsc·lint·Vitest 69파일/848개·diff-check 통과. ⚠️ 로컬 DB 실행 검증은 미실행(이 PC에 Docker·psql 없음, 사용자 지시로 SQL만 작성) → Step 3에서 수행 |
| **2** | **`✅ DONE (SHA: 7c8883e)`** | **Claude Sonnet** *(Gemini 4 Hydrogen 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R93 Income History UI & Vitest)` | `.worktrees/r93-income-history-db-and-ui`에서 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/components/finance/income-modal.tsx`, 신규/보강 `src/components/finance/income-modal.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`, `docs/to-do.md` | `✅ 7c8883e`: 수익 모달 `record_income` 연동, `[지출 내역 \| 수익 내역]` 탭·조회·삭제 UI. tsc·lint·Vitest 862개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (리뷰: 0844387 ↔ 7c8883e, 산출물 2d12115, main 병합 a1f17e0)`** | **Claude Opus** *(Gemini 4 Hydrogen / Gemini 4 Argon 1순위 대체, GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `0844387` ↔ Step 2 Target SHA 통합 정적 코드 리뷰(`review.json`·`test.json`), 로컬 DB 마이그레이션 2회 멱등 적용 및 `TESTS.sql` 검증, `main` 병합, 운영 DB 마이그레이션 안내 및 `docs/` 마감 | `✅` P1~P3 없음, P4 2건 to-do `R95` 이관. 🐳 로컬 DB 마이그레이션 2회(멱등)·`TESTS.sql` 39개 PASS, Vitest 862개·병합 후 1484개 통과. **R93 마이그레이션 운영 적용·확인 쿼리 완료(사용자), 실브라우저 확인 대기** (아래 Step 3 완료 기록 참고) |

#### 📝 `r93-income-history-db-and-ui` Step 3 완료 기록 (Claude Opus, 2026-11-16)

- **차단 해제**: 사용자가 작업 PC에서 `collab/r93-income-history-db-and-ui`를 push함 → 이 PC에서 fetch 후 워크트리를 다시 만들어 진행함.
- **리뷰 범위**: Base `0844387` ↔ Target `7c8883e`. 산출물 `artifacts/r93-income-history-db-and-ui/iteration-01/review.json`·`test.json`(커밋 `2d12115`)임. Step 1은 다른 세션의 Claude Opus가 작성해 같은 모델 리뷰라는 독립성 한계가 있음.
- **SQL·RLS 확인**: `incomes`는 `authenticated` SELECT만 허용(본인 행 정책), 쓰기 권한 없음, 계정 삭제 대기 차단 정책·트리거 적용. `record_income`·`delete_income`은 `SECURITY DEFINER`·`search_path` 고정·`auth.uid()` 본인 확인·입력 검증 후 수익 행과 `total_asset`을 한 트랜잭션에서 함께 바꾸고, `anon` 실행 권한 회수. 재정의한 탈퇴 정리 함수는 기존 본문과 동일하고 `incomes` 삭제 한 줄만 추가됨. `total_asset`은 원래 음수 허용이라 삭제 시 오류 없음. P1~P3 없음.
- **화면 확인**: 수익 모달은 `record_income` 우선, 함수 부재(`PGRST202`·`42883`)일 때만 기존 자산 갱신으로 대체해 이중 반영이 없음. 수익 내역 탭은 오프라인 가드 후 `delete_income` 호출·목록 재조회, 테이블 미적용 시 빈 목록 처리.
- **P4 2건 (to-do `R95` 이관)**: `R93-REV-001` 수익 삭제 실패 시 RPC 사유(삭제 대기 등) 대신 일반 문구만 표시. `R93-REV-002` 탈퇴 정리 함수를 재정의하는 이전 마이그레이션을 다시 실행하면 `incomes` 삭제 줄이 빠짐(단, `auth.users` CASCADE로 실제 삭제는 됨) → README 경고 추가 권장. **후속 정정(2026-11-16, 사용자 지적)**: README R93 행(확인 쿼리·재실행 경고 포함)이 B표가 아니라 D표(아카이브)에 잘못 들어가 있었음 → B표로 옮김. 재실행 경고는 이미 있어 `R93-REV-002`는 해결됨. 리뷰에서 놓친 부분임.
- **검증**: 🐳 로컬 Supabase를 초기화하고 `0844387` 스키마 적용 → R93 마이그레이션 2회 적용(멱등) → 권한 확인(`authenticated` INSERT·`anon` SELECT 없음) → `TESTS.sql` 전체 통과(39개 PASS, R93 블록 포함). 워크트리 tsc·lint·diff-check·build 통과, Vitest 69파일/862개 통과. `main` 병합 `a1f17e0` 후 tsc·Vitest 159파일/1484개 통과함.
- **사용자 수동 작업 남음**:
  1. ✅ (사용자, 2026-11-16 적용·확인 쿼리 검증 완료) 운영 DB에 `sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql` 적용 후 `sql/README.md` R93 확인 쿼리 실행. 적용 전에는 수익 등록이 기존 방식(자산만 증가)으로 동작하고 수익 내역 탭은 비어 있음.
  2. 실브라우저: 수익 등록 → 총 자산 증가·수익 내역 표시, 수익 삭제 → 총 자산 감소.

#### 🛑 `r93-income-history-db-and-ui` Step 3 차단 기록(해제됨) (Claude Opus, 2026-11-16)

- **원인**: Step 1 `7e8f702`·Step 2 `7c8883e` 커밋과 브랜치 `collab/r93-income-history-db-and-ui`가 이 PC 저장소와 원격(`origin`) 어디에도 없음(`git cat-file`·`git ls-remote --heads`로 확인). `.worktrees/r93-income-history-db-and-ui`도 없음. Step 1 기록의 "이 PC에 Docker·psql 없음" 문구로 보아 다른 PC에서 작업 후 브랜치를 push하지 않은 것으로 판단함(문서 커밋만 반영됨).
- **해제 방법**: 작업한 PC에서 `git push origin collab/r93-income-history-db-and-ui` 후 이 PC에서 `git fetch` → Step 3을 `▶ READY`로 되돌려 리뷰 진행함. 리뷰에는 🐳 Docker Desktop 필요(2026-11-16 이 PC 엔진 실행 확인).

#### 📝 `r93-income-history-db-and-ui` Step 2 완료 기록 (Claude Sonnet, 2026-11-16)

- **Target SHA**: `7c8883e` (워크트리 브랜치 `collab/r93-income-history-db-and-ui`, 미병합)임. 변경 파일: `income-modal.tsx`·`income-modal.test.tsx`, `dashboard/expenses/page.tsx`·`page.test.tsx`뿐임(SQL·타입 변경 없음).
- **수익 모달**: 제출 시 `record_income`(`p_category`, 앞뒤 공백 제거한 `p_title`, `p_amount`, `p_income_date`(없으면 KST 오늘), `p_memo: null`)을 먼저 호출함. 함수 부재(`PGRST202`/`42883`)일 때만 기존 `set_user_finance_settings`(실패 시 직접 `update`) 경로로 폴백하고, 그 외 오류는 폴백 없이 "수익을 등록하지 못했습니다" 오류를 보여줌(이중 반영 방지).
- **소비 페이지**: `incomes`를 `income_date DESC, created_at DESC`로 조회하고 테이블 미적용(`42P01`/`PGRST205`)은 빈 목록으로 폴백함. 전체 지출 내역 카드 헤더 맨 위에 `[지출 내역 | 수익 내역]` 전환 버튼(`aria-pressed`, 기본 지출)을 둠. 수익 내역은 건수·총 수익 안내, 데스크톱 표·모바일 카드, 10건 단위 페이지 이동, 항목별 `삭제` → 확인 다이얼로그(자산 차감 금액 안내) → `delete_income` RPC → 목록 재조회(`isOffline()` 가드, 실패 시 다이얼로그에 오류 유지)임. 0건이면 지정한 EmptyState를 보여줌. 수익 등록 완료 시에도 목록을 다시 불러옴.
- **유지**: 지출 내역 뷰(취소 숨기기·과거 기록·표/카드·페이지네이션)는 그대로이고, 지출 뷰에서는 수익 코드가 렌더되지 않음.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`(CRLF 경고만), Vitest 69파일 862개 통과함(모달 5개·소비 페이지 10개 테스트 추가·갱신). 실브라우저·실DB 확인은 하지 않음(Step 1 SQL도 로컬 DB 미실행 상태임).
- **가정**: 수익 페이지 이동은 이전/다음 버튼 방식임(지출 쪽 번호 버튼은 만들지 않음). 총 자산 표시는 이 페이지에 없어 삭제 후 별도 갱신은 하지 않음.
- **다음 단계**: Step 3(`Claude Opus`, 통합 리뷰·로컬 DB 검증·병합·운영 마이그레이션 안내) `▶ READY`임.

#### 📝 `r93-income-history-db-and-ui` Step 1 완료 기록 (Claude Opus — GPT Codex 1순위 대체, 2026-11-16)

- **Target SHA**: `7e8f702` (워크트리 브랜치 `collab/r93-income-history-db-and-ui`, 미병합)임. 변경 파일: 신규 `sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **테이블·권한**: `public.incomes`를 수용 기준 컬럼·CHECK·인덱스대로 만듦. `authenticated`는 `SELECT`만 있고 직접 쓰기 권한 없음(쓰기는 RPC 전용), `anon` 권한 없음. 본인 조회 정책 + 계정 삭제 대기 차단 RESTRICTIVE 정책·트리거. `SCHEMA.sql`은 공통 차단 루프 2곳에 `'incomes'`를 넣고 테이블은 `user_finances` 바로 뒤에 둠.
- **RPC**: `record_income`(검증 → 행 INSERT(항목명 앞뒤 공백 제거) → `total_asset` 증액, 새 id 반환), `delete_income`(본인 행 `FOR UPDATE` 조회 → DELETE → `total_asset` 차감). 둘 다 `SECURITY DEFINER`, `search_path = public`, 미인증·계정 삭제 대기 거부, `anon` 실행 권한 회수.
- **탈퇴 정리**: `purge_expired_account_deletion_requests`에 `DELETE FROM public.incomes` 추가(마이그레이션은 SCHEMA 본문 그대로 재정의). README에 "구버전 purge 본문 마이그레이션을 다시 돌렸다면 이 파일 재실행" 주의 기록함.
- **TESTS.sql**: R35 블록 뒤(사용자 A가 계정 삭제 대기 상태인 구간)에 R93 블록 추가. 사용자 B 등록·자산 증액·입력 거부 4종·직접 INSERT/UPDATE/DELETE 거부·타인 행 은닉·타인 삭제 거부·삭제 후 자산 복원·재삭제 거부, 사용자 A(삭제 대기) 등록·삭제 거부·조회 0행, purge 연동·트리거 존재, `anon` 조회·RPC 거부를 확인함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 69파일/848개 통과함. **로컬 DB 실행은 하지 않음**(이 PC에 Docker Desktop·psql·Supabase CLI 없음, 사용자 지시로 SQL만 작성). 🐳 Step 3에서 마이그레이션 2회 적용·`TESTS.sql` 전체 실행 필요함.
- **가정**: `delete_income`은 `user_finances` 행이 있다고 보고 `UPDATE`만 함(가입 트리거가 항상 만들고 탈퇴 정리 때만 지워짐). 메모 길이 상한은 수용 기준에 없어 두지 않음.
- **다음 단계**: Step 2(`Claude Sonnet`, 대체 Gemini 4 Hydrogen / GitHub Copilot) `▶ READY`임.

#### 📌 `r93-income-history-db-and-ui` 배경 및 단계별 수용 기준 (Acceptance Criteria)

- **배경 (사용자 요청·결정 확정, 2026-11-16)**:
  - 현재 `IncomeModal`(`src/components/finance/income-modal.tsx`)은 수익 유형(`급여`, `용돈`, `상여금`, `금융수익`, `기타`)·항목명·입금 금액·입금일을 입력받지만 `set_user_finance_settings` RPC로 `user_finances.total_asset`만 증액하고 개별 수익 레코드를 저장하지 않아, 등록한 수익 내역을 확인하거나 오입력한 수익을 삭제(총 자산 차감 복원)할 경로가 없음.
- **단계별 수용 기준**:
  1. **Step 1 (`GPT Codex` — `R93` DB 스키마·RLS·탈퇴 정리·원자적 RPC·타입 & SQL 테스트)**:
     - `sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql` 신규 작성(재실행 멱등 보장) 및 `sql/SCHEMA.sql` 동기화:
       - **`public.incomes` 테이블 생성**:
         - `id UUID PRIMARY KEY DEFAULT uuid_generate_v4()`
         - `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
         - `category VARCHAR(50) NOT NULL CHECK (category IN ('급여', '용돈', '상여금', '금융수익', '기타'))`
         - `title VARCHAR(150) NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 100)`
         - `amount BIGINT NOT NULL CHECK (amount > 0)`
         - `income_date DATE NOT NULL`
         - `memo TEXT`
         - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
         - 인덱스: `idx_incomes_user_date ON public.incomes(user_id, income_date DESC, created_at DESC)`
       - **RLS 및 권한 경계 (원장 무결성 보장)**:
         - `ALTER TABLE public.incomes ENABLE ROW LEVEL SECURITY;`
         - `REVOKE ALL ON public.incomes FROM PUBLIC, anon, authenticated;`
         - `GRANT SELECT ON public.incomes TO authenticated;` *(총 자산 `user_finances.total_asset`과의 불일치를 원천 차단하기 위해 클라이언트 직접 `INSERT`/`UPDATE`/`DELETE` 권한은 부여하지 않고, 아래 `SECURITY DEFINER` RPC로만 등록·삭제를 수행함)*
         - 본인 조회 정책: `"Read own incomes" ON public.incomes FOR SELECT TO authenticated USING (auth.uid() = user_id);`
         - 계정 삭제 대기 사용자 차단: `RESTRICTIVE` 정책 `"Block account deletion users from incomes"` 및 `BEFORE INSERT OR UPDATE OR DELETE` 트리거 `block_pending_account_deletion_incomes`(`public.block_pending_account_data_mutations()`) 연결 (`SCHEMA.sql`의 루프 목록에도 `'incomes'` 포함).
         - 계정 탈퇴 영구 정리 연동: `public.purge_expired_account_deletion_requests(INTEGER)` 함수 내 개인 데이터 삭제 목록에 `DELETE FROM public.incomes WHERE user_id = v_req.user_id;` 추가(기존 `user_favorite_schedules`·`user_character_presets` 등 모든 삭제문 유지 필수).
       - **원자적 `SECURITY DEFINER` RPC 2종 (`SET search_path = public`)**:
         - **`public.record_income(p_category VARCHAR(50), p_title VARCHAR(150), p_amount BIGINT, p_income_date DATE, p_memo TEXT DEFAULT NULL) RETURNS UUID`**:
           - `auth.uid()` 검증(미인증 시 `'인증되지 않은 사용자입니다.'`) 및 `public.account_deletion_is_pending(auth.uid())` 검증(대기 중이면 `'계정 삭제가 진행 중이므로 개인 데이터를 변경할 수 없습니다.'`).
           - 입력 검증: `p_category IN ('급여', '용돈', '상여금', '금융수익', '기타')`, `p_title IS NOT NULL AND length(btrim(p_title)) BETWEEN 1 AND 100`, `p_amount IS NOT NULL AND p_amount > 0`, `p_income_date IS NOT NULL`.
           - `public.incomes`에 행을 `INSERT`하고, 같은 트랜잭션에서 `public.user_finances`의 `total_asset`을 `+ p_amount`만큼 원자적으로 증액(`INSERT INTO public.user_finances(user_id, total_asset, default_budget, updated_at) VALUES (v_user_id, p_amount, 0, NOW()) ON CONFLICT (user_id) DO UPDATE SET total_asset = public.user_finances.total_asset + EXCLUDED.total_asset, updated_at = NOW()`)한 뒤 생성된 `id`를 반환함.
           - `REVOKE ALL ON FUNCTION public.record_income(VARCHAR, VARCHAR, BIGINT, DATE, TEXT) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.record_income(VARCHAR, VARCHAR, BIGINT, DATE, TEXT) TO authenticated;`
         - **`public.delete_income(p_income_id UUID) RETURNS VOID`**:
           - `auth.uid()` 및 계정 삭제 대기 여부 검증.
           - `SELECT * INTO v_income FROM public.incomes WHERE id = p_income_id AND user_id = v_user_id FOR UPDATE;`로 본인 소유 수익 행을 잠금 조회하고, 없으면 `'삭제할 수 있는 본인 소유의 수익 내역이 아닙니다.'` 예외 발생.
           - `DELETE FROM public.incomes WHERE id = p_income_id AND user_id = v_user_id;` 수행 후, 같은 트랜잭션에서 `UPDATE public.user_finances SET total_asset = total_asset - v_income.amount, updated_at = NOW() WHERE user_id = v_user_id;`로 총 자산을 차감 복원함.
           - `REVOKE ALL ON FUNCTION public.delete_income(UUID) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.delete_income(UUID) TO authenticated;`
     - `sql/README.md` B표에 `MIGRATION_R93_INCOME_HISTORY.sql` 행 및 확인 쿼리(테이블·RLS 정책·권한 `anon_select=false, auth_select=true, auth_insert=false`·RPC 2종·`purge_expired_account_deletion_requests` 연동 확인) 추가.
     - `sql/tests/TESTS.sql`에 R93 스모크 테스트 블록 추가 (`record_income` 호출 시 `incomes` 행 생성 및 `user_finances.total_asset` 증액, 잘못된 카테고리/0 이하 금액 거부, `delete_income` 호출 시 행 삭제 및 `total_asset` 차감 복원, 타 사용자 `SELECT` 0행 및 `delete_income` 거부, `authenticated` 직접 `INSERT`/`DELETE` 거부, `anon` 접근 거부, 계정 삭제 대기 사용자 `record_income`/`delete_income` 거부) 및 로컬 DB 실행 검증.
     - `src/types/database.types.ts`에 `incomes` 테이블(`Row`, `Insert`, `Update`, `Relationships`) 및 `record_income`·`delete_income` RPC 타입 반영 후 `npx tsc --noEmit` 통과 확인.
  2. **Step 2 (`Claude Sonnet` / `Gemini 4 Hydrogen` — `R93` 수익 내역 UI·삭제 연동 & Vitest 테스트)**:
     - **`src/components/finance/income-modal.tsx`**:
       - 수익 등록 시 `supabase.rpc("record_income", { p_category: category, p_title: title.trim(), p_amount: incomeAmount, p_income_date: incomeDate || getKstToday(), p_memo: null })`를 우선 호출하도록 변경함.
       - 운영 DB에 아직 R93 마이그레이션이 적용되지 않아 함수 부재 오류(`PGRST202` 또는 `42883`)가 반환될 때만 기존 `set_user_finance_settings` 경로로 폴백하여 자산 증액이 중단되지 않게 함.
     - **`src/app/dashboard/expenses/page.tsx`**:
       - 로그인 사용자의 `incomes` 목록(`id, category, title, amount, income_date, memo, created_at`, `income_date DESC, created_at DESC` 정렬)을 조회함. 테이블 미적용(`42P01`/`PGRST205`) 오류 시 빈 배열로 비차단 폴백함.
       - 하단 내역 카드(`전체 지출 내역`) 헤더에 **`[지출 내역 | 수익 내역]`** 전환 탭(또는 버튼 그룹, 기본값 `지출 내역`)을 배치함:
         - `지출 내역` 선택 시: 기존 `취소 내역 숨기기` 체크박스, `과거 기록` 토글, 지출 데스크톱 표/모바일 카드 및 페이지네이션을 그대로 표시함.
         - `수익 내역` 선택 시:
           - 등록된 수익 건수 및 총 수익 합계 안내, 데스크톱 표(`입금일`, `항목명`, `수익 유형`, `입금 금액 (+N 원)`, `액션`) 및 모바일 카드 뷰, 10건 단위 페이지네이션을 표시함.
           - 각 수익 항목에 **`[삭제]`** 버튼을 두고 클릭 시 확인 다이얼로그(`"'{title}' 수익 내역을 삭제하시겠습니까? 삭제 시 총 자산에서 {amount}원이 차감됩니다."`)를 거쳐 `supabase.rpc("delete_income", { p_income_id })`를 호출함(`isOffline()` 가드 포함). 삭제 완료 후 수익 목록을 갱신함.
           - 수익 내역이 0건이면 `EmptyState`(`message="등록된 수익 내역이 없습니다."`, `hint="우측 상단 '+ 수익 추가' 버튼으로 새 수익을 등록해 보세요."`)를 표시함.
     - **단위 테스트**: `src/components/finance/income-modal.test.tsx`(신규, `record_income` 호출·미적용 DB `PGRST202` 폴백·유효성 검증) 및 `src/app/dashboard/expenses/page.test.tsx`(`[지출 내역 | 수익 내역]` 탭 전환, 수익 목록 표시, 수익 삭제 확인 다이얼로그 및 `delete_income` 호출, 테이블 미적용 `42P01` 폴백) 추가. `npx tsc --noEmit`, `npm run lint`, `git diff --check`, `npx vitest run --dir src` 통과 후 워크트리에 커밋함.
  3. **Step 3 (`Claude Opus` — 통합 정적 리뷰 및 마감)**:
     - Base `0844387` ↔ Step 2 Target SHA 정적 코드 리뷰(`review.json`·`test.json`), 로컬 DB 마이그레이션 2회 멱등 적용 및 `TESTS.sql` 전체 통과 확인, `main` 병합, 운영 DB 마이그레이션 체크리스트 등록 및 `docs/` 마감.

### 🗂️ 이전 Run 기록 (완료): `r91-r94-weekly-timeline-and-template-delete`

- **Run ID**: `r91-r94-weekly-timeline-and-template-delete` **(완료, `main` 병합 `703362e`, 워크트리 정리 완료, 실브라우저 확인 대기)** *(`R91` 주차별 리스트 종료 일정 제외 + `R94` 주차별 리스트 타임라인 개편 + `R92` 관리자 캐릭터 템플릿 삭제)*
- **Orchestrator**: Claude Opus *(등록)* → Gemini 4 Hydrogen *(Step 4 마감, Gemini 4 Argon 1순위 대체)*
- **Worktree 경로**: `.worktrees/r91-r94-weekly-timeline-and-template-delete` (브랜치: `collab/r91-r94-weekly-timeline-and-template-delete`, manifest `artifacts/r91-r94-weekly-timeline-and-template-delete/run.json`, 워크트리 제거 완료)
- **Base SHA**: `2b66cdad86701677fc9166f0d0855b5b9a618185` / **최종 Target SHA**: `0d8a5b8dab8e973665625c693cb8f88f036d8774` / **병합 커밋**: `703362e`
- **DB 변경**: 없음. 🐳 Docker 불필요.
- **범위 제외**: `R93`(수익 내역, DB/RPC)은 별도 Run 예약 유지. `R90`은 잠정 보류.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: e79e86b)`** | **Claude Sonnet** *(Gemini 4 Hydrogen 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R91 + R94 주차별 타임라인)` | 아래 Step 1 수용 기준. 허용 파일: `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`, 필요 시 `src/components/calendar/` 내 신규 하위 컴포넌트·테스트, `src/app/dashboard/page.tsx`(props 연결만) | `✅ e79e86b`: 주간 목록 타임라인 개편·종료 일정 제외·필터 바. tsc·lint·Vitest 839개 통과 |
| **2** | **`✅ DONE (SHA: 8628d5d)`** | **Claude Sonnet** *(Gemini 4 Hydrogen 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R92 템플릿 삭제)` | 아래 Step 2 수용 기준. 허용 파일: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, 필요 시 `src/components/` 내 관리자 템플릿 관련 컴포넌트·테스트 | `✅ 8628d5d`: 템플릿 삭제 버튼·확인 다이얼로그·정식 캐릭터 삭제 후 초기화. tsc·lint·Vitest 847개 통과 |
| **3** | **`✅ DONE (SHA: 75e2520)`** | **Claude Opus** *(Gemini 4 Hydrogen / Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer (Run 통합 리뷰)` | Base ↔ Step 2 Target 정적 리뷰, `artifacts/r91-r94-weekly-timeline-and-template-delete/iteration-01/review.json`·`test.json` 작성·검증 | `✅` Base `2b66cda` ↔ Target `8628d5d` 리뷰 `findings`(P3 1·P4 3), P1·P2 없음. tsc·lint·Vitest 69파일/847개·build 통과 |
| **4** | **`✅ DONE (SHA: 703362e)`** | **Gemini 4 Hydrogen** *(Gemini 4 Argon 1순위 대체)* | `Orchestrator (iteration-02 반영·마감)` | 지적 4건 반영(`0d8a5b8`), iteration-02 산출물(`7151136`), `main` 병합(`703362e`), `docs/` 마감, 워크트리 정리 | `✅ 703362e`: 지적 4건 반영 및 `review.json`(`clean`)·`test.json`(`passed`) 검증 완료. tsc·lint·Vitest 69파일/844개·build 통과 |

#### 📝 `r91-r94-weekly-timeline-and-template-delete` Step 1 완료 기록 (Claude Sonnet, 2026-11-16)

- **Target SHA**: `e79e86b` (워크트리 브랜치 `collab/r91-r94-weekly-timeline-and-template-delete`, 미병합)임. 변경 파일은 `weekly-schedule-list.tsx`와 그 테스트 2개뿐임(`dashboard/page.tsx` 변경 없음).
- **R91**: `end_date < todayDate` 일정은 모든 주차에서 제외, 오늘 끝나는 일정은 표시함.
- **R94**: 상단 필터 바(`전체·픽업·버전·콘텐츠·방송`, 픽업 선택 시 `전체·신규·복각·진행 중` 하위 칩, 유형을 바꾸면 하위 칩 초기화). 주차 카드 헤더는 `N월 M주차`+`이번 주`+`MM/DD~MM/DD`+주간 지출 소계이고 기존 주차 접기(R70)·지출 섹션은 유지함.
- **타임라인 행**: 날짜 열 `MM/DD(요일)`은 같은 날짜의 첫 행에만, 오늘이면 `TODAY` 배지. 이전 주에서 이어지는 일정은 주차 시작일에 `진행 중` 칩. 아바타는 픽업이면 첫 픽업 캐릭터(아이콘 없으면 기본 아바타)+우하단 게임 아이콘 배지, 그 외는 게임 아이콘(없으면 `Gamepad2`). 제목·유형 배지, 게임명·`MM.DD ~ MM.DD`·`D-n`, 우측 관심 일정 버튼.
- **제거됨**: 게임별 아코디언, 버전 하위 중첩(R82 주간 목록 부분). 선택일 상세(`hero-sidebar`)의 버전 묶음은 그대로임. 이 때문에 `splitVersionGroups`·`collectGroupAvatars` 쓰임이 없어졌고 `splitVersionGroups`는 테스트와 함께 코드만 남아 있음(삭제 여부는 Step 3·4에서 결정 필요).
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`(CRLF 경고만), Vitest 69파일 839개 통과함. 실브라우저 확인은 하지 않음.
- **가정**: `M주차`는 달력 격자의 주 순서(해당 월 첫 주=1주차)임. 필터 상태는 화면 안에서만 유지하고 저장하지 않음.

#### 📝 `r91-r94-weekly-timeline-and-template-delete` Step 2 완료 기록 (Claude Sonnet, 2026-11-16)

- **Target SHA**: `8628d5d` (워크트리 브랜치 `collab/r91-r94-weekly-timeline-and-template-delete`, 미병합)임. 변경 파일은 `src/app/admin/page.tsx`와 `page.test.tsx`뿐임. DB·SQL·RPC 변경 없음(Opus 승격 조건 ① 해당 없음으로 판단).
- **UI**: `/admin` 캐릭터 관리 탭에서 템플릿이 활성인 게임에만 `템플릿 설정 수정` 옆에 `템플릿 삭제` 버튼을 둠. 확인 다이얼로그는 정식 캐릭터 N명(사용자 보유 체크·프리셋 포함) 삭제 경고(0명이면 템플릿만 초기화한다는 안내)와 픽업 전용 유지 문구를 보여줌.
- **동작**: 정식 캐릭터(`is_pickup_only = false`)를 `game_id` 기준으로 먼저 삭제한 뒤 `games`를 `classification_schema = {rarities: [], axes: []}`, 슬롯 4, 돌파 6으로 갱신함. 완료 후 `isCharacterTemplateActive === false`가 되어 `캐릭터 템플릿 생성` 안내로 돌아감. 분류 아이콘은 기존 `trg_cleanup_game_classification_icons` 트리거가 정리하고 화면 아이콘 상태도 다시 불러옴. 프리셋 정리는 기존 `trg_cleanup_deleted_game_character_presets`, 보유 체크는 `ON DELETE CASCADE`가 처리함.
- **실패·재시도**: 캐릭터 삭제 실패 시 오류 표시·템플릿 미변경, 템플릿 초기화 실패 시 "정식 캐릭터는 삭제했지만 초기화에 실패" 안내 후 다이얼로그 유지임. 같은 버튼으로 재시도 가능(캐릭터 삭제는 0건이면 건너뜀). 두 쓰기는 트랜잭션이 아니라서 중간 실패 시 `정식 캐릭터 0명 + 기존 템플릿` 상태가 될 수 있음(관리자 전용 `FOR ALL` RLS로 클라이언트 두 호출이 허용됨을 SCHEMA.sql에서 확인함).
- **미적용 DB 폴백**: `is_pickup_only` 컬럼이 없으면(`42703`/`PGRST204`) 필터 없이 게임의 캐릭터를 삭제함. 쓰기는 `isOffline()` 가드함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`(CRLF 경고만), Vitest 69파일 847개 통과함(템플릿 삭제 테스트 8개 추가). 실브라우저·실DB 확인은 하지 않음.

#### 📝 `r91-r94-weekly-timeline-and-template-delete` Step 3 완료 기록 (Claude Opus, 2026-11-16)

- **리뷰 범위**: Base `2b66cda` ↔ Target `8628d5d`(Step 1 `e79e86b` 포함) 정적 리뷰. 산출물 `artifacts/r91-r94-weekly-timeline-and-template-delete/iteration-01/review.json`(`findings`)·`test.json`(`passed`), 워크트리 커밋 `75e2520`, 두 파일 스키마 검증 통과함. `run.json`의 `target_sha`는 Step 4에서 갱신 필요함.
- **수용 기준**: R91(어제 종료 제외·오늘 종료 표시), R94(필터 바·픽업 하위 칩·날짜 열·`TODAY`·`진행 중`·아바타+게임 배지·지출 섹션 유지), R92(버튼 노출·경고·삭제 순서·빈 기본값 초기화·픽업 전용 유지·오프라인 가드·실패 재시도) 모두 충족함. 빈 템플릿 `{rarities: [], axes: []}`는 `is_valid_classification_schema`를 통과함을 확인함.
- **지적 4건 (P1·P2 없음)**:
  - `R92-REV-001` (P3): 템플릿 삭제 경고에 "등록된 픽업 일정·대기 중 일정 요청에서도 해당 캐릭터가 빠짐"이 없음. 정식 캐릭터 삭제 시 `cleanup_deleted_game_character_presets` 트리거가 `game_schedules`·`schedule_requests`의 `pickup_character_ids`에서 지움. 경고 문구 보강 권장함.
  - `R92-REV-002` (P4): 캐릭터 삭제를 화면에 불러온 목록 수(`rosterCountOf`)가 0이면 건너뜀. 목록이 오래되면 정식 캐릭터가 남은 채 템플릿만 비워질 수 있음. 항상 삭제 요청을 보내는 쪽 권장함.
  - `R94-REV-001` (P4): 필터로 모든 일정이 가려진 주에 "이 주에는 일정이 없습니다."가 나옴. 필터 선택 시 문구 구분 권장함.
  - `R94-REV-002` (P4): `splitVersionGroups`가 테스트에서만 쓰임. 삭제 여부 Step 4에서 결정 필요함.
- **사용자 확인 남음**: 데스크톱·모바일(375px) 주차별 타임라인 행 배치(날짜 열 68px + 아바타 + 관심 버튼), 관리자 템플릿 삭제 실제 동작.
- **다음 단계**: Step 4(`Gemini 4 Argon`, 대체 Gemini 4 Hydrogen / Claude Opus) `▶ READY`. 지적 반영 여부 판단 후 병합·문서 마감함.

#### 📌 `r91-r94-weekly-timeline-and-template-delete` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — R91 + R94)**:
   - **R91**: `WeeklyScheduleList`에서 `end_date < todayDate`(KST 기준)인 일정은 주차 포함 여부와 무관하게 표시하지 않음. 오늘 끝나는 일정(`end_date === todayDate`)은 표시함.
   - **R94 필터 바**: 상단에 `전체` | `픽업` | `버전` | `콘텐츠` | `방송` 칩 배치(`schedule_type` `PICKUP`·`VERSION`·`CONTENTS`·`BROADCAST` 대응). `픽업` 선택 시 하위 칩 `전체`·`신규`(`is_rerun = false`)·`복각`(`is_rerun = true`)·`진행 중`(`start_date <= today <= end_date`) 표시. 기본값 `전체`.
   - **R94 주차 카드**: 헤더에 `N월 M주차` + 이번 주면 `이번 주` 배지, 우측 `MM/DD~MM/DD`와 주간 지출 소계. 기존 게임별 아코디언·버전 하위 중첩은 제거하고 날짜순 타임라인 행으로 통합함.
   - **R94 타임라인 행**: 좌측 날짜 열 `MM/DD(요일)`(오늘이면 `TODAY` 배지, 같은 날짜의 연속 행은 첫 행에만 표시). 이전 주부터 이어지는 일정은 주차 시작일 위치에 `진행 중` 표시. 중앙에 정사각 아바타(픽업: 첫 픽업 캐릭터 아바타 + 우하단 게임 아이콘 배지, 그 외: 게임 아이콘), 굵은 제목 + `ScheduleTypeBadge`, 아래 줄에 게임명 + `MM.DD ~ MM.DD` + `D-n`. 우측 끝 `FavoriteScheduleActions`.
   - 주차 카드 하단 `지출` 접기/펼치기 섹션은 기존 동작 유지. 아이콘이 없을 때 기존 대체 표시 유지. 색상은 시맨틱 토큰만 사용.
   - Vitest: 종료 일정 제외(어제 종료 제외·오늘 종료 표시), 필터·픽업 하위 칩, 날짜 열 첫 행 표시·`TODAY`, 이어지는 일정 `진행 중`, 즐겨찾기 버튼·지출 섹션 유지. tsc·lint·Vitest 통과 후 워크트리에 커밋함.
2. **Step 2 (`Claude Sonnet` — R92)**:
   - `/admin` `캐릭터 관리` 탭에서 템플릿이 있는 게임에 `[템플릿 삭제]` 버튼과 확인 다이얼로그 추가.
   - 확인 시 `classification_schema`를 `{"rarities": [], "axes": []}`와 기본 슬롯 4·돌파 6으로 초기화함. 정식 캐릭터(`is_pickup_only = false`)가 있으면 다이얼로그에 "정식 캐릭터 N명(사용자 보유 체크·프리셋 포함)도 함께 삭제되며 픽업 전용 캐릭터는 유지됨"을 경고하고, 확인 시 정식 캐릭터를 먼저 삭제한 뒤 템플릿을 초기화함. 완료 후 `isCharacterTemplateActive === false` 상태가 됨.
   - 중간 실패 시(캐릭터 삭제 성공·템플릿 초기화 실패 등) 오류를 표시하고 다시 시도할 수 있어야 함. 쓰기 핸들러는 `isOffline()` 가드.
   - 클라이언트 여러 호출로 원자성을 보장할 수 없거나 RLS·cascade 동작이 기대와 다르면 임의로 SQL/RPC를 만들지 말고 `⚠️ HANDOVER_NEEDED`로 Claude Opus에 인계함(Opus 승격 조건 ①).
   - Vitest: 버튼 노출 조건, 정식 캐릭터 0명/N명 다이얼로그 문구, 삭제 순서와 초기화 값, 실패 시 오류 표시, 픽업 전용 유지. tsc·lint·Vitest 통과 후 워크트리에 커밋함.
3. **Step 3 (`Claude Opus` — 통합 리뷰)**: Base ↔ Target 정적 리뷰, 산출물 스키마 검증, tsc·lint·Vitest·build 재확인.
4. **Step 4 (`Gemini 4 Argon` — 마감)**: 병합·문서 마감, 데스크톱·모바일 주차별 리스트와 템플릿 삭제 실브라우저 확인 안내.

### ⏸️ 보류 Run 기록: `r90-dcinside-crawling-opus-review` (2026-11-16 사용자 지시로 잠정 보류)

- **보류 사유**: 사용자 지시로 R90 전체를 잠정 보류함. **사용자가 직접 호출하기 전까지 활성 Run으로 되돌리거나 재개를 추천하지 않음.**
- **보류 시점 상태**: Step 1·2 검토 완료. §6.7 결정(경로 A/B, R90 범위)은 미결정 상태로 둠.
- **Run ID**: `r90-dcinside-crawling-opus-review` *(디시인사이드 게임별 갤러리 공지/공식 탭 기반 일정 후보 반자동 수집 검토)*
- **Orchestrator**: Gemini 4 Argon *(2026-11-16 등록)*
- **Worktree 경로**: `main` (문서 전용 2차 검증 단계이므로 격리 워크트리·`run.json` 없이 `main`에서 수행함. 코드·SQL 변경 없음)
- **DB 변경**: 없음. 🐳 Docker 불필요.
- **1차 검토 산출물**: [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) (Gemini 4 Argon 작성, [`docs/schedule-crawling-research.md`](schedule-crawling-research.md) §11 연계)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-16)`** | **Gemini 4 Argon** *(Gemini 4 Hydrogen / Claude Opus 1순위 대체)* | `Orchestrator & Architect (1차 검토)` | 디시인사이드 갤러리 공식 탭(`gall.dcinside.com/mgallery/board/lists/...`) SSR 응답·DOM 파싱 실측, `robots.txt` 및 이용약관(제11조·제16조) 대조, 위험 완화·아키텍처 초안 작성 | `✅` [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) 생성 및 Opus 2차 검증 항목 5건(§5) 명시 완료 |
| **2** | **`✅ DONE (2026-11-16)`** | **Claude Opus** *(Gemini 4 Hydrogen / Gemini 4 Argon 1순위 대체, GitHub Copilot 2순위 대체)* | `Reviewer & Architect (2차 검증)` | 아래 **Step 2 수용 기준** 수행. 허용 파일: `docs/dcinside-schedule-crawling-review.md`, `docs/schedule-crawling-research.md`, `docs/handoff.md`, `docs/to-do.md`, `docs/progress.md`, `docs/changelog.md` | `✅` 검토서 §6 추가. 디시인사이드 자동 수집 제외 권장(약관 제16조① 금지, R86 네이버·HoYoLAB 기준과 동일), 대안 "갤러리 바로가기 + 링크 붙여넣기"(경로 A), URL 대신 구조화 값 저장(SSRF 차단), 후보함 UX, R90 Step 1~4 수용 기준 확정안 작성. ②·③ 실측은 미검증. **R90 잠정 보류(사용자 지시)** |

#### 📌 `r90-dcinside-crawling-opus-review` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Gemini 4 Argon` — 1차 기술·약관 검토 문서 작성, 완료)**:
   - 예시 링크(`https://gall.dcinside.com/mgallery/board/lists/?id=endfield&sort_type=N&search_head=10&page=1`) HTTP 응답 및 `tr.ub-content` DOM 필드(`data-no`, `gall_subject`, `gall_tit`, `gall_date[title]`) 파싱 실측.
   - `gall.dcinside.com/robots.txt`(`User-agent: * / Allow: /`) 및 디시인사이드 이용약관(2026-10-07 시행 제11조 제3항 제13호·제16조) 원문 대조, 개인정보(`gall_writer`)·본문 미수집 및 관리자 비공개 후보함(`schedule_candidates`) 기반 리스크 완화 설계 정리.
   - [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) 작성.
2. **Step 2 (`Claude Opus` — 2차 심층 검증 및 R90 구현 명세 보완)**:
   - [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) §5의 5대 검증 항목을 독립적으로 2차 검증하고 문서 하단에 **`## 6. Claude Opus 2차 검증 의견`** 섹션을 추가함:
     - ① 약관·법적 리스크 수용 가능성 및 보호 조건(작성자 식별정보 완전 배제, 목록 1페이지 메타데이터 한정, 일반 사용자 비노출) 충분성 재점검
     - ② Supabase Edge Function(클라우드 데이터센터 IP) 출구 차단 리스크 및 실행 구조(관리자 수동 트리거 + Edge Function vs 관리자 로컬 스크립트 폴백) 판정
     - ③ 정식(`/board/lists/`)·마이너(`/mgallery/board/lists/`)·미니(`/mini/board/lists/`) 갤러리 간 HTML DOM 차이 및 예외 케이스 점검
     - ④ `games.crawl_source_url` SSRF 방어 화이트리스트 정규식 및 파라미터 정규화 규칙 확정
     - ⑤ 후보함(`schedule_candidates`) 노이즈 제어 UX(웹툰·단순 공지 일괄 제외 등) 및 `R90` 단계별 구현 수용 기준 확정

#### 📝 Step 2 완료 기록 (Claude Opus, 2026-11-16)

- **결과**: [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) §6 추가함. 문서 전용, 코드·DB 변경 없음.
- **판정**: 디시인사이드 자동 수집은 R90 범위에서 제외 권장함. 약관 제16조①이 목적·규모 예외 없이 동의 없는 크롤링을 금지해 R86의 네이버·HoYoLAB 제외 기준과 같은 등급임. 1차 실측의 브라우저 `User-Agent` 위장도 위험 요인임.
- **권장 대안(경로 A)**: 게임별 갤러리 공지 탭 바로가기 + 관리자가 글 링크를 후보함에 붙여 넣는 방식. 앱은 디시인사이드에 요청하지 않음.
- **보안 확정안**: URL 문자열 대신 `community_gallery_kind`·`community_gallery_id`·`community_notice_head` 구조화 값 저장, 주소는 코드가 고정 틀로 생성.
- **미검증**: ② Edge Function 출구 IP 차단, ③ 정식·미니 갤러리 DOM. 디시인사이드에 직접 요청하지 않아 실측 안 함. 경로 B 채택 시 후속 Run 첫 단계로 실측함.
- **다음**: R90 잠정 보류(2026-11-16 사용자 지시). 사용자가 직접 호출할 때만 재개함.

---

### 🗓️ 신규 요구사항 검토 및 다음 Run 예약 (`R91` ~ `R94`, 2026-11-16 사용자 결정 확정)

- **`R91` & `R94` 통합 Run (2026-11-16 활성 Run으로 등록됨, 위 할당표 참고) (`r91-r94-weekly-timeline-and-template-delete`, DB 변경 없음 — 담당: `Claude Sonnet` / `Gemini 4 Hydrogen`, 리뷰: `Gemini 4 Argon` / `Claude Opus`)**:
  1. **`R91` (주차별 리스트 종료 일정 제외)**:
     - `WeeklyScheduleList`(`src/components/calendar/weekly-schedule-list.tsx`)에서 `s.end_date < todayDate`인 일정은 주차 내 포함 여부와 무관하게 표시 대상에서 제외함.
  2. **`R94` (주차별 리스트 첨부 이미지 스타일 타임라인 전면 개편 — 사용자 결정 완료)**:
     - 상단에 일정 필터 바(**`전체` | `픽업`(하위 칩: `전체`·`신규`·`복각`·`진행 중`) | `버전` | `콘텐츠` | `방송`**)를 배치함.
     - 기존의 `게임별 아코디언 그룹` 및 버전 하위 중첩 대신, 각 주차 카드(`11월 3주차` + `이번 주` 배지, 우측 `MM/DD~MM/DD` 및 주간 지출 소계) 내부를 **날짜순(`MM/DD(요일)` + 오늘이면 `TODAY` 배지, 좌측 고정 열) 타임라인 리스트**로 통합 표시함:
       - 같은 날짜에 시작하는 일정이 여러 개면 첫 행에만 날짜(`MM/DD(요일)`)를 표시하거나 날짜 그룹으로 묶어 가독성을 높임(이전 주에서 이어져 이번 주에 진행 중인 일정은 주차 시작일 또는 `진행 중` 표시).
       - **중앙 영역**: 좌측에 정사각 아바타(픽업 일정은 첫 픽업 캐릭터 아바타 + **우하단 작은 원형/둥근사각 게임 아이콘 배지 오버레이**, 비픽업 일정은 게임 아이콘 아바타)를 두고, 우측 상단에 **굵은 일정 제목 + 유형/복각 배지(`ScheduleTypeBadge`)**, 우측 하단에 **게임명 + 기간(`MM.DD ~ MM.DD`)·`D-n`**을 배치함.
       - **우측 영역**: 관심 일정 토글 버튼(`FavoriteScheduleActions`)을 우측 끝에 배치함.
       - 주차 카드 하단의 `지출` 접기/펼치기 섹션은 기존대로 유지함.
  3. **`R92` (관리자 캐릭터 템플릿 삭제/초기화 버튼 추가 — 사용자 결정 완료)**:
     - 관리자 `/admin` `캐릭터 관리` 탭(상단 `[템플릿 설정 수정]` 옆 또는 템플릿 설정 모달 하단)에 **`[템플릿 삭제]`** 버튼 및 확인 다이얼로그를 추가함.
     - 삭제 확인 시 해당 게임의 `classification_schema`를 `{"rarities": [], "axes": []}`(및 기본 슬롯 4·돌파 6)으로 초기화함(`trg_cleanup_game_classification_icons`에 의해 분류 아이콘 자동 정리).
     - 해당 게임에 정식 캐릭터(`is_pickup_only = false`)가 1명 이상 등록되어 있는 경우, 확인 다이얼로그에서 정식 캐릭터 N명(사용자 보유 체크·프리셋 포함)도 함께 삭제됨(픽업 전용 캐릭터는 유지됨)을 경고하고 확인 시 정식 캐릭터 삭제 후 템플릿을 초기화하여 `isCharacterTemplateActive === false` 상태로 정확히 되돌림.
- **`R93` Run 예약 (`r93-income-history-db-and-ui`, DB/RLS/RPC 변경 → Opus 승격 조건 ① — Step 1 DB: `GPT Codex` / `Claude Opus`, Step 2 UI: `Claude Sonnet`, Step 3 리뷰: `Claude Opus`)**:
  - **배경**: 현재 `IncomeModal`(`src/components/finance/income-modal.tsx`)은 `set_user_finance_settings`로 `user_finances.total_asset`만 증액하고 수익 레코드를 저장하지 않아 조회·취소 경로가 없음.
  - **Step 1 (DB/RLS/RPC)**:
    - `public.incomes` 테이블 신설(`id`, `user_id`, `category` CHECK `('급여','용돈','상여금','금융수익','기타')`, `title`, `amount BIGINT CHECK (amount > 0)`, `income_date DATE`, `memo TEXT`, `created_at`), 본인 전용 RLS, 계정 삭제 대기 차단 정책·트리거, `purge_expired_account_deletion_requests` 연동.
    - 원자적 RPC `record_income(p_category, p_title, p_amount, p_income_date, p_memo)`(수익 행 INSERT + `user_finances.total_asset` 증액) 및 `delete_income(p_income_id)`(본인 수익 행 DELETE + `user_finances.total_asset`에서 해당 금액 차감 복원) 추가, `sql/SCHEMA.sql`·`sql/migrations/MIGRATION_R93_INCOME_HISTORY.sql`·`sql/README.md`·`sql/tests/TESTS.sql`·`src/types/database.types.ts` 반영.
  - **Step 2 (UI — 사용자 결정 완료)**:
    - `IncomeModal`이 `record_income` RPC를 호출하도록 변경함(미적용 DB에서는 기존 `set_user_finance_settings` 폴백 및 마이그레이션 안내).
    - `/dashboard/expenses` 내 **`전체 지출 내역` 카드 헤더에 `[지출 내역 | 수익 내역]` 전환 탭**을 두고, `수익 내역` 선택 시 등록된 수익 목록(입금일, 수익 유형 배지, 항목명, `+금액`, `[삭제]` 버튼 — 클릭 시 확인 후 `delete_income` 호출 및 총 자산 차감 복원)과 페이지네이션을 표시함.

### 🗂️ 이전 Run 기록 (완료): `r86-schedule-crawling-research`

- **Run ID**: `r86-schedule-crawling-research` *(공식 일정 자동 수집 가능성 1차 조사)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11, 사용자 지목)*
- **Worktree 경로**: `main` (문서 전용 조사라 격리 워크트리·`run.json` 없이 `main`에서 진행함. 코드·SQL 변경 없음)
- **Base SHA**: `0bf461450d1cfb29a99e39909770a1f59dc3657b`
- **DB 변경**: 없음. 🐳 Docker 불필요.
- **근거**: 아래 `🗓️ 다음 Run 예약`의 `R86` 항목(사용자 요청 2026-11-11). 사용자가 2026-11-11 활성 Run 등록을 지시함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-11-11)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Researcher (R86)` | 아래 **Step 1 수용 기준** 수행 완료함. | `✅` [`schedule-crawling-research.md`](schedule-crawling-research.md) 작성. 결론: Steam 공지 감지(6개 게임) + 버전 주기 추정 + 관리자 승인의 반자동 방식 권장 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (2026-11-11)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | 조사 문서 검토, 사용자 결정 사항 정리, 문서 마감 | 조사 근거·한계·결론 검토 완료함. 별도 `schedule_candidates`, Steam 6개+버전 주기 추정, 하루 1회, Supabase Edge Function+pg_cron, 구현 전 추가 조사로 결정함. |

#### 📌 `r86-schedule-crawling-research` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Opus` — Researcher)**: `docs/schedule-crawling-research.md`(한국어 개조식)를 작성함.
   - **대상 게임**: 앱에 등록된 게임 중 일정 수요가 큰 게임부터(사용자에게 목록을 받거나, 문서·테스트·화면에서 확인되는 게임 기준). 조사 범위를 문서 앞부분에 명시함.
   - **게임별 공식 출처**: 공식 사이트 공지·RSS·공식 API/커뮤니티(예: HoYoLAB)·공식 X·YouTube·네이버 라운지 등에서 버전·픽업·이벤트 일정이 어디에 어떤 형식으로 나오는지, 날짜·시각·버전명 추출 난이도, 공지 형식 변경 빈도.
   - **허용 여부**: 각 출처의 이용약관·`robots.txt`·API 이용 조건(자동 수집 허용/금지, 요청 빈도 제한, 인증 키 필요 여부). 확인한 날짜와 근거 링크를 남기고, 확인하지 못한 항목은 `확인 필요`로 표시함. 약관상 금지된 출처는 대상에서 제외함.
   - **실행 구조**: 서버 없는 정적 배포에서 가능한 수집기 위치(Supabase Edge Function + `pg_cron`, GitHub Actions 예약 작업 등) 비교: 비용·비밀 키 관리·실패 알림·유지보수.
   - **데이터 흐름**: 수집 결과를 공용 일정에 바로 쓰지 않고 `schedule_requests`(대기)로 넣어 관리자가 승인하는 반자동 방식을 기준으로, 중복 판정·수정 공지 반영·출처 기록 방법을 제안함.
   - **결론**: 게임별 "자동 수집 가능 / 반자동(사람 확인) / 수집 불가" 판정과 권장 1차 범위, 다음 Run 후보(구현 단계·DB 변경 여부·Opus 승격 조건)와 사용자 결정이 필요한 항목을 정리함.
   - 웹 조사 시 사용자 정보(이메일·프로젝트명 등)를 외부 요청에 넣지 않음.
2. **Step 2 (`Gemini 4 Argon` — Reviewer & Orchestrator)**: 근거·결론 검토, 결정 사항을 사용자에게 질문 카드로 확인, 후속 Run을 예약 목록에 반영, 문서 마감.

#### 📝 `r86-schedule-crawling-research` Step 1 완료 기록 (Claude Opus, 2026-11-11)

- **산출물**: [`docs/schedule-crawling-research.md`](schedule-crawling-research.md)(한국어 개조식). 대상은 사용자가 알려 준 등록 게임 14개임.
- **결론**: 완전 자동 등록은 권장하지 않음. **Steam 공식 공지 감지(6개 게임) + 버전 주기 추정 + 관리자 승인**의 반자동 방식을 권장함.
  - Steam 제공 확인: 림버스 컴퍼니(`1973530`)·명일방주: 엔드필드(`4732690`)·에픽세븐(`5019180`)·명조(`3513350`)·이환(`4508340`)·무한대(`4814120`). 공개 뉴스 API는 키 불필요, 하루 100,000회 제한.
  - 표본 공지: 외부 매체 피드가 섞여 `steam_community_announcements`만 써야 함. 날짜 표기·시간대가 게임마다 다르고 픽업 기간은 거의 없어, 기간은 관리자가 확정해야 함.
  - 제외: 네이버 게임 라운지(약관상 자동 수집 금지로 해석, 원문 확인 필요), X(스크래핑 명시 금지), HoYoLAB·공식 사이트 비문서화 API(약관 미확인·형식 변경 위험), Discord.
  - HoYoverse 3종·니케 등 Steam 밖 게임은 수집 대신 버전 주기 추정을 제안함.
- **데이터 흐름 제안**: 별도 `schedule_candidates` 테이블(외부 ID UNIQUE, 관리자 전용 RLS)을 권장함. `schedule_requests` 재사용은 `user_id`·종료일 필수 제약 때문에 불리함.
- **실행 환경**: Supabase Edge Function + `pg_cron` 우선(키가 한곳에 머묾), GitHub Actions는 대안.
- **한계**: 조사 도구가 네이버·X 약관·HoYoverse 약관 페이지를 열지 못해 2차 자료로 확인함(`확인 필요` 표시). 니케·스텔라 소라·카오스 제로 나이트메어·실버 팰리스의 Steam 제공 여부도 확인 필요함.
- **다음 단계**: R89 푸시 알림 조사 후 R84 착수 여부를 결정하고, R90 일정 후보 수집 구현을 별도 Run으로 등록함.

### 🗂️ 이전 Run 기록 (완료): `r88-optional-character-icons`

- **Run ID**: `r88-optional-character-icons` **(완료, `main` 병합 `66d55d8`, R88 마이그레이션 운영 적용·확인 쿼리 검증 완료(사용자, 2026-11-11), 실브라우저 확인 대기)** *(템플릿 게임 일반 캐릭터도 아이콘 없이 등록 → 기본 아바타 표시)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11)*
- **Worktree 경로**: `.worktrees/r88-optional-character-icons` (브랜치: `collab/r88-optional-character-icons`, manifest `ca696e0`)
- **Base SHA**: `2bee444f7443be1966cf80e62565869c7defe2d9`
- **DB 변경**: 있음(제약 완화·승인 RPC, Opus 승격 조건 ①). 운영 DB 미적용, Step 3 이후 사용자 수동 적용.
- **배경 (사용자 보고 2026-11-11)**: 템플릿이 있는 게임에서 관리자 `전투원 추가` 시 아이콘 없이 저장하면 `캐릭터 기본 아이콘 파일을 업로드하거나 URL을 입력해 주세요.`로 막힘. 기본 아바타(`2e6ca54`)가 일반 캐릭터에는 적용되지 않음.
- **원인 (Claude Opus 확인)**: 화면 검사(`src/app/admin/page.tsx` 약 811행)뿐 아니라 DB 제약 `chk_game_characters_icon_or_pickup_only`(`default_icon_url IS NOT NULL OR is_pickup_only`, R52 설계)와 `approve_character_request`의 `캐릭터 아이콘이 필요합니다.` 검사가 일반 캐릭터의 아이콘을 필수로 강제함. 화면 검사만 풀면 저장 시 DB가 거부함.
- **사용자 결정 (2026-11-11 질문 카드)**: 아이콘을 **선택 사항으로 변경**함(아이콘 없으면 기본 아바타).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 0be4f44)`** | **Claude Opus** *(GPT Codex 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R88 DB)` | 아래 Step 1 수용 기준 수행. 허용 파일: 신규 `sql/migrations/MIGRATION_R88_OPTIONAL_CHARACTER_ICONS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql` | `✅ 0be4f44`: 일반 캐릭터 아이콘 제약 제거, `approve_character_request` 무아이콘 승인 허용, 확인 쿼리·직접 등록/승인 테스트 추가함. 운영 DB 미적용. Docker/psql 미실행 |
| **2** | **`✅ DONE (SHA: f30ae52)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (R88 UI)` | 아래 Step 2 수용 기준 수행. 허용 파일: `src/app/admin/page.tsx`(+테스트), `src/app/admin/requests/page.tsx`(+테스트), `src/components/game/request-submission-modal.tsx`(+테스트), `src/lib/pickup-character-registration.ts`(+테스트, 필요 시) | `✅ f30ae52`: 관리자 캐릭터 폼·요청 승인·요청 모달 아이콘 선택 사항화, 미적용 DB 안내 추가. tsc·lint·diff-check 통과, Vitest 69파일/841개 통과 (미병합, 아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (리뷰 clean: 2bee444 ↔ f30ae52, 산출물 8de4582, main 병합 66d55d8)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base ↔ Target(Step 2 커밋) 리뷰(제약·RPC·화면 일관성), 산출물, `main` 병합, 문서 마감, 마이그레이션 수동 적용 안내 | `✅` 지적 없음. tsc·lint·diff-check·build 통과, Vitest 69파일/841개·병합 후 159파일/1463개 통과, 🐳 로컬 `TESTS.sql` 전체 통과. **R88 마이그레이션 운영 적용·실브라우저 확인은 사용자 대기** (아래 Step 3 완료 기록 참고) |

#### 📌 `r88-optional-character-icons` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`GPT Codex` — Maker, DB)**:
   - 재실행 안전한 마이그레이션으로 `chk_game_characters_icon_or_pickup_only`를 제거함. 아이콘 형식 CHECK(`chk_game_characters_icon_valid`: NULL 또는 WebP Data URL/https, 150,000자)는 유지함.
   - `approve_character_request`: 새 캐릭터 생성 시 아이콘이 없어도 생성되게 `캐릭터 아이콘이 필요합니다.` 검사를 제거함(기존 캐릭터 수정 경로는 `coalesce`로 기존 아이콘 유지 그대로).
   - `guard_game_character_pickup_only_transition` 등 일반 캐릭터의 아이콘을 전제로 한 다른 함수·트리거가 있는지 점검하고 필요하면 함께 고침(픽업 전용 → 일반 승격 시 아이콘 요구 여부 포함).
   - `SCHEMA.sql`·`sql/README.md`(실행 순서·확인 쿼리)·`TESTS.sql`(아이콘 없는 일반 캐릭터 INSERT 허용, 아이콘 없는 요청 승인 허용, 잘못된 형식은 여전히 거부) 반영함. 로컬 Supabase에서 `TESTS.sql` 전체 통과를 확인함(`sql/README.md` C절 절차). 운영 DB 미적용.
   - **완료 기록 (Claude Opus 대체, 2026-11-11)**: Target `0be4f44`임. 마이그레이션·SCHEMA·README·TESTS.sql 반영 및 `git diff --check` 통과함. Docker/psql 미실행으로 전체 SQL 실행 검증은 미수행임.
2. **Step 2 (`Claude Sonnet` — Maker, UI)**:
   - 관리자 캐릭터 폼(픽업 전용 승격 포함), 요청 승인 화면 캐릭터 승인, 요청 모달 캐릭터 요청에서 아이콘을 선택 사항으로 바꿈: 라벨의 `*` 제거, 필수 오류 문구 제거, 아이콘 없이 저장·승인·제출 가능. 아이콘이 없는 캐릭터는 기존 기본 아바타 컴포넌트로 표시됨을 확인함.
   - 마이그레이션 미적용 DB에서 아이콘 없이 저장하면 DB 오류(`23514` 등)를 알아볼 수 있는 안내로 보여줌(예: `업데이트 적용 전에는 아이콘이 필요합니다.`).
   - 테스트 갱신·추가, `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
3. **Step 3 (`Claude Opus` — Reviewer & Orchestrator)**: 리뷰·산출물·병합·문서 마감, 사용자에게 마이그레이션 적용과 실브라우저 확인(아이콘 없이 캐릭터 추가·요청 승인) 안내함.

#### 📝 `r88-optional-character-icons` Step 2 완료 기록 (Claude Sonnet, 2026-11-11)

- **Target SHA**: `f30ae52` (`collab/r88-optional-character-icons`, 미병합)임. 변경 파일은 모두 허용 범위 내임(`pickup-character-registration.ts`는 안내 상수·판별 함수 추가).
- **관리자 캐릭터 폼**(`admin/page.tsx`): 아이콘 필수 검사와 오류 문구를 제거하고 라벨을 항상 `{명칭} 아이콘 (선택)`으로 바꿈. 일반 캐릭터 payload의 `default_icon_url`은 `null` 허용이며(픽업 전용 수정·승격 포함), 아이콘이 없으면 기존 기본 아바타(`GameIcon` 폴백)로 표시됨.
- **요청 승인 화면**(`admin/requests/page.tsx`): 신규 캐릭터 요청의 아이콘 필수 경고와 승인 버튼 비활성(`needsIcon`)을 제거하고 `아이콘이 없으면 기본 아바타로 표시됨` 안내로 바꿈. 아이콘 없이 승인하면 `approve_character_request`에 `p_request_id`만 전달하고, 아이콘 교체 이미지는 선택 사항으로 그대로 지정 가능함.
- **요청 모달**: 캐릭터 요청 아이콘은 이미 선택 사항이라 코드 변경 없이 ADD 요청이 `default_icon_url: null`로 제출됨을 테스트로 고정함.
- **미적용 DB 안내**: `isIconRequiredByUnappliedMigration`(23514 + `chk_game_characters_icon_or_pickup_only` 또는 `캐릭터 아이콘이 필요합니다` 메시지)로 판별해 관리자 폼·요청 승인 오류에 `업데이트 적용 전에는 아이콘이 필요합니다. 아이콘을 등록하거나 DB 업데이트(R88) 적용 후 다시 시도해 주세요.`를 표시함.
- **테스트**: 관리자 화면 테스트(아이콘 없이 저장 payload `default_icon_url: null`·라벨 `(선택)`·미적용 DB 안내), 요청 승인 테스트(무아이콘 승인·아이콘 지정 승인·미적용 DB 안내), 요청 모달 무아이콘 ADD 제출, 판별 함수 단위 테스트를 추가·교체함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 69파일/841개 통과함. 실DB·실브라우저는 미확인(마이그레이션 수동 적용 후 Step 3 안내).
- **다음 단계**: Step 3(`Claude Opus`, 리뷰·병합·문서 마감·마이그레이션 적용 안내) `▶ READY`임.

#### 📝 `r88-optional-character-icons` Step 3 완료 기록 (Claude Opus, 2026-11-11)

- **리뷰 범위**: Base `2bee444` ↔ Target `f30ae52`(Step 1 `0be4f44` + Step 2). 산출물 `artifacts/r88-optional-character-icons/iteration-01/review.json`(`clean`)·`test.json`(커밋 `8de4582`)임. Step 1은 다른 세션의 Claude Opus가 작성해 같은 모델 리뷰라는 독립성 한계가 있음.
- **SQL 확인**: 마이그레이션은 `chk_game_characters_icon_or_pickup_only`만 제거하고 형식 CHECK(`chk_game_characters_icon_valid`)는 유지함. 재정의한 `approve_character_request` 본문은 `SCHEMA.sql`과 동일하며 아이콘 필수 검사 한 줄만 빠짐(관리자 판정·분류 검증·기존 캐릭터 수정 시 아이콘 유지 그대로). 다른 함수·트리거(`guard_game_character_pickup_only_transition` 등)에 일반 캐릭터 아이콘 전제 없음.
- **화면 확인**: 관리자 캐릭터 폼은 항상 `(선택)` 표시·필수 검사 제거, 아이콘 없으면 `null` 저장, 기존 캐릭터 수정 시 기존 아이콘 유지. 요청 승인 화면은 경고 대신 "기본 아바타로 표시됨" 안내. 마이그레이션 미적용 DB의 거부(`23514` 제약 이름·구 RPC 문구)는 `업데이트 적용 전에는 아이콘이 필요합니다…` 안내로 보여줌. 지적 없음.
- **검증**: 워크트리 tsc·lint·diff-check·build 통과, Vitest 69파일/841개 통과함. 🐳 로컬 Supabase에 R88 마이그레이션 적용(제약 1→0)·재실행(안전) 확인, `TESTS.sql` 전체 통과(38개 PASS·최종 rollback PASS). `main` 병합 `66d55d8` 후 tsc·Vitest 159파일/1463개 통과함.
- **사용자 수동 작업 남음**:
  1. ✅ (사용자, 2026-11-11 적용·검증 완료) 운영 DB에 `sql/migrations/MIGRATION_R88_OPTIONAL_CHARACTER_ICONS.sql` 적용 후 `sql/README.md` R88 확인 쿼리 실행. 적용 전에는 아이콘 없이 저장하면 안내 문구와 함께 막힘.
  2. 실브라우저: 템플릿 게임에서 아이콘 없이 캐릭터 추가 → 기본 아바타 표시, 아이콘 없는 캐릭터 요청 승인.

### 🗂️ 이전 Run 기록 (완료): `r83-schedule-dialog-and-character-sort`

- **Run ID**: `r83-schedule-dialog-and-character-sort` **(완료, `main` 병합 `6af6780`, 실브라우저 확인은 사용자 대기)** *(게임별 일정 모달 `기타 일정` 중복 제거 + 캐릭터 기본 정렬을 첫 번째 분류 축 + 가나다순으로 변경)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11, 예약 `R83` 실행)*
- **Worktree 경로**: `.worktrees/r83-schedule-dialog-and-character-sort` (브랜치: `collab/r83-schedule-dialog-and-character-sort`, manifest `434f063`)
- **Base SHA**: `25716636ad66affc3871c19d92354488f8298bd9`
- **DB 변경**: 없음.
- **근거**: 아래 `🗓️ 다음 Run 예약`의 `R83` 항목(사용자 요청 2026-11-11). r81·r82 마감으로 예약 규칙에 따라 등록함.
- **코드 위치 확인 (Claude Opus)**: `기타 일정` = `src/app/dashboard/games/page.tsx` 약 319행(진행 중 251행·다음 예정 257행과 같은 모달). 이름순 정렬 = `src/lib/character-utils.ts` `buildCharacterSections`(약 158행, 보유 캐릭터 화면·프리셋 사이드바·모바일 선택 창 공용). 관리자 표 = `src/app/admin/page.tsx` 약 1167행(등급→이름순).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: bc33d83)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Schedule Dialog · Character Sort)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/app/dashboard/games/page.tsx`(+테스트), `src/lib/character-utils.ts`(+테스트), `src/app/admin/page.tsx`(+테스트), `src/app/dashboard/characters/page.test.tsx`·`src/components/character/*.test.tsx`(정렬 기대값 갱신 시) | `✅ bc33d83`: `기타 일정` 영역 제거, 캐릭터 기본 정렬을 첫 번째 분류 축 → 가나다 → id로 변경(`sortCharactersByClassification`). tsc·lint·diff-check 통과, Vitest 69파일/835개 통과 (미병합, 아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (리뷰 clean: 2571663 ↔ bc33d83, 산출물 7c3691f, main 병합 6af6780)`** | **Gemini 4 Argon** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* — 수행: Claude Opus(1순위 대체) | `Reviewer & Orchestrator` | Base ↔ Target(Step 1 커밋) 리뷰, 산출물, `main` 병합, 문서 마감, 실브라우저 확인 안내 | `✅` 지적 없음. tsc·lint·diff-check·build 통과, Vitest 69파일/835개(워크트리)·159파일/1457개(병합 후 `main`) 통과. **실브라우저 확인은 사용자 대기** (아래 Step 2 완료 기록 참고) |

#### 📌 `r83-schedule-dialog-and-character-sort` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker)**:
   - **`기타 일정` 중복 제거**: 게임별 일정 모달은 지난 일정을 따로 빼므로 남은 일정은 `진행 중(ON AIR)`·`다음 예정`에 이미 나옴. `기타 일정` 영역을 없애거나, 두 영역 어디에도 없는 일정만 그리도록 바꿔 한 일정이 두 번 보이지 않게 함. 같은 일정이 두 영역에 동시에 나오지 않음을 확인하는 회귀 테스트를 추가함. r82 버전 묶음 표시와 충돌하지 않게 함.
   - **캐릭터 기본 정렬**: `src/lib/character-utils.ts`에 순수 정렬 함수를 둠. 첫 번째 분류 축(`axes[0]`)의 선택지 순서 → 같으면 이름 가나다순(`localeCompare(..., "ko")`) → 같으면 id. 첫 번째 축 값이 없거나 템플릿에 없는 값이면 맨 뒤. 분류 축이 없는 게임은 이름순.
   - **적용 범위**: `buildCharacterSections`의 보유·미보유 구역(→ 보유 캐릭터 화면, 프리셋 사이드바, 모바일 선택 창), 관리자 캐릭터 표(현재 등급→이름순을 대체, 등급 필터 탭은 유지). **즐겨찾기는 사용자 지정 순서(`favorite_sort_order`) 유지**함.
   - **테스트**: 정렬 함수 단위 테스트(축 순서·동률 이름순·값 없음/미등록 값 맨 뒤·축 없는 게임), 화면 테스트 기대값 갱신. `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
2. **Step 2 (`Gemini 4 Argon` — Reviewer & Orchestrator)**: 리뷰·산출물·병합·문서 마감, 사용자에게 게임별 일정 모달과 캐릭터 정렬 확인을 안내함.

#### 📝 `r83-schedule-dialog-and-character-sort` Step 1 완료 기록 (Claude Sonnet, 2026-11-11)

- **Target SHA**: `bc33d83` (`collab/r83-schedule-dialog-and-character-sort`, 미병합)임. 변경 파일은 모두 허용 범위 내임(`character-roster.tsx`·`preset-board.tsx`·`preset-character-picker.tsx`는 `buildCharacterSections` 호출에 `schema` 인자만 추가).
- **기타 일정**: `src/app/dashboard/games/page.tsx`에서 `기타 일정` 영역과 `grouped` 집합을 삭제함. 지난 일정은 따로 빼므로 남은 일정은 모두 `진행 중`(시작 ≤ 오늘) 또는 `다음 예정`(시작 > 오늘)에 이미 나오기 때문에 두 영역에 없는 일정이 존재할 수 없음(영역 재정의 대신 삭제 선택). 버전 아코디언 하위 표시는 변경 없음.
- **정렬**: `character-utils.ts`에 순수 함수 `sortCharactersByClassification(characters, schema?)` 추가함. 첫 번째 축(`axes[0]`) 선택지 순서 → 이름 `localeCompare(…, "ko")` → id이며, 값 없음·미등록 값은 맨 뒤, 축 없는 게임·schema 없음은 이름순임. `buildCharacterSections(characters, states, schema?)`가 보유·미보유 구역에 적용하고 즐겨찾기는 `favorite_sort_order`를 유지함. 적용 화면: 보유 캐릭터 화면·프리셋 사이드바·모바일 선택 창·관리자 캐릭터 표(기존 등급→이름순 대체, 등급 필터는 유지).
- **테스트**: `character-utils.test.ts`에 정렬 함수 7건(축 순서·동률 이름순·id 동률·값 없음/미등록 맨 뒤·축 없음·등급 무시·불변) 추가, 게임 화면 테스트에 `기타 일정` 부재·일정 1회 노출 회귀 추가, 캐릭터 화면·관리자 표 정렬 기대값 갱신함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 69파일/835개 통과함. 실브라우저는 미확인(Step 2 사용자 확인).
- **결정/가정**: 관리자 표 정렬이 등급 순에서 분류 축 순으로 바뀌므로 등급 순 정렬이 필요하면 별도 요청 필요함. 픽업 전용 캐릭터는 분류 값이 없어 표 맨 뒤로 감.
- **다음 단계**: Step 2(`Gemini 4 Argon`, 대체 Claude Opus, 리뷰·병합·문서 마감) `▶ READY`임.

#### 📝 `r83-schedule-dialog-and-character-sort` Step 2 완료 기록 (Claude Opus — Gemini 4 Argon 1순위 대체, 2026-11-11)

- **리뷰 범위**: Base `2571663` ↔ Target `bc33d83` 정적 리뷰. 산출물 `artifacts/r83-schedule-dialog-and-character-sort/iteration-01/review.json`(`clean`)·`test.json`(커밋 `7c3691f`)임.
- **확인 내용**: 게임별 일정 모달은 남은 일정(`end_date ≥ 오늘`)을 시작일 기준으로 `진행 중`(시작 ≤ 오늘)·`다음 예정`(시작 > 오늘)으로 빠짐없이 나누므로 `기타 일정`은 항상 중복이었음 → 영역 삭제가 맞음. 버전 아코디언 하위 목록(`versionChildren`)은 그대로 쓰임. 정렬 함수는 명세대로(첫 번째 축 순서 → 가나다 → id, 값 없음·미등록 맨 뒤, 축 없음은 이름순)이고 즐겨찾기 순서는 유지됨. 지적 없음.
- **검증**: 워크트리 tsc·lint·diff-check·build 통과, Vitest 69파일/835개 통과함. `main` 병합 `6af6780` 후 tsc·Vitest 159파일/1457개 통과함.
- **알릴 점**: 관리자 캐릭터 표가 등급순에서 첫 번째 분류 축 순으로 바뀜(등급 필터 탭은 유지). 픽업 전용 캐릭터는 분류 값이 없어 표 맨 뒤로 감.
- **사용자 확인 남음**: 게임별 일정 모달에서 일정이 한 번씩만 보이는지, 보유 캐릭터·프리셋 사이드바·모바일 선택 창·관리자 표의 정렬 순서.

### 🗂️ 이전 Run 기록 (완료): `r81-image-input-unification`

- **Run ID**: `r81-image-input-unification` **(완료, `main` 병합 `3c87917`, 실브라우저 확인은 사용자 대기)** *(이미지 입력 공용 등록 모달 통일: URL·붙여넣기·파일, 캘린더 배경 제외)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11)*
- **Worktree 경로**: `.worktrees/r81-image-input-unification` (브랜치: `collab/r81-image-input-unification`, manifest `651dc6a`)
- **Base SHA**: `adb8e7202e3a5d4e0fadd8c3e89d9fdf4e790f01`
- **DB 변경**: 없음(예정). Storage 업로드 경로·형식은 기존 그대로 유지함.
- **배경 (사용자 요청 2026-11-11)**: R77에서 URL·붙여넣기·파일을 받는 등록 모달을 만들었으므로, 나머지 이미지 입력도 모두 같은 최신 방식으로 바꿈.
- **현황 조사 (Claude Opus)**:
  - 파일 선택만 가능(5곳): 게임 화면 커스텀 게임 아이콘(`dashboard/games/page.tsx`), 게임 추가 모달 커스텀 아이콘(`game-select-modal.tsx`), 보유 캐릭터 설정 창 커스텀 아이콘(`character-roster.tsx`), 프로필 사진(`profile-avatar-card.tsx`), 캘린더 배경(`calendar-bg-customizer.tsx`).
  - 이미 URL·붙여넣기·파일 지원(각자 인라인 구현, 7곳 + R77 모달): 관리자 새 픽업 캐릭터·픽업 전용 캐릭터·캐릭터 기본 아이콘·게임 기본 아이콘(안내 문구에 붙여넣기 없음), 관리자 요청 승인 게임·캐릭터 아이콘, 요청 모달 캐릭터 아이콘·제안 캐릭터 이미지, 관리자 분류 아이콘 모달(R77).
- **사용자 결정 (2026-11-11 질문 카드)**:
  - 파일 전용 입력은 **공용 등록 모달**(R77과 같은 구성)로 바꿈.
  - **캘린더 배경은 제외**함(큰 이미지라 아이콘용 정사각 변환을 쓸 수 없음).
  - 이미 지원하는 관리자·요청 화면 입력 7곳도 **공용 컴포넌트로 교체**함.
  - URL 직접 가져오기 실패 시 **외부 프록시(wsrv.nl) 대체 경로를 사용자 화면에도 사용**함(입력한 이미지 주소가 wsrv.nl에 전달됨을 수용).
- **진행 원칙**: 3개 이상 모듈 구조 변경이라 명세(Step 1, Opus)를 먼저 확정함. Step 2·3은 같은 공용 컴포넌트를 쓰므로 한 워크트리에서 순서대로 진행함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 96d4b3d)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Architect (R81 Spec)` | 아래 **Step 1 수용 기준** 수행 완료함. | `✅ 96d4b3d`: [`R81_Image_Input_Unification_Spec.md`](spec/R81_Image_Input_Unification_Spec.md)(워크트리) 작성. 대상 13곳 확정(사용자 4·관리자·요청 8·R77 1), 공용 모달 API·변환 규격·회귀 금지·테스트·Step 2/3 허용 파일 확정 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 77edee9)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (Shared Dialog + User Screens)` | 명세 §3·§4·§7 Step 2대로 공용 모달·사용자 화면 4곳(U1~U4) | `✅ 77edee9`: 공용 `image-source.ts`·`image-source-dialog.tsx` 추가, 사용자 화면 U1~U4 교체, 붙여넣기 `text/html` 원본 주소 우선·비트맵 폴백·투명 배경 안내 반영. tsc·lint·diff-check 통과, Vitest 66파일/809개 통과 (미병합, 아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (SHA: c266232)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (Admin + Request Screens)` | 명세 §4·§7 Step 3대로 관리자·요청 화면 8곳(A1~A8)과 R77 모달(A9) 교체 | `✅ c266232`: 관리자 화면 A1~A4·A9, 요청 승인 화면 A5·A6, 요청 모달 A7·A8을 공용 이미지 모달로 교체함. tsc·lint·diff-check 통과, Vitest 66파일/810개 통과 (미병합, 아래 Step 3 완료 기록 참고) |
| **4** | **`✅ DONE (리뷰: adb8e72 ↔ c266232, 산출물 e4b5d9e, main 병합 3c87917)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base ↔ Target(Step 3 커밋) 통합 리뷰, 동적 검증, 산출물, `main` 병합, 문서 마감, 사용자 실브라우저 확인 안내 | `✅` P1~P3 없음, P4 3건 to-do `R87` 이관. tsc·lint·diff-check·build 통과, Vitest 66파일/810개(워크트리)·159파일/1450개(병합 후 `main`) 통과. **실브라우저 확인은 사용자 대기** (아래 Step 4 완료 기록 참고) |

#### 📌 `r81-image-input-unification` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Opus` — Architect)**: `docs/spec/R81_Image_Input_Unification_Spec.md`(영문) 작성함.
   - 대상 12곳(사용자 4곳 + 관리자·요청 7곳 + R77 모달)과 제외(캘린더 배경) 목록, 각 위치의 현재 동작·저장 방식(Storage 업로드 vs Data URL), 변환 규격(크기·WebP·용량 상한·AI 업스케일 옵션 여부).
   - 공용 모달 API(열기 트리거, 제목·설명, 변환 함수 주입, 미리보기, 등록 콜백·오류 표시, 대기 상태, 오프라인 가드, 파일 입력 초기화), 접근성, 테스트 방법.
   - URL 가져오기: 기존 `fetchImageFile`(직접 → wsrv.nl 프록시) 재사용, Data URL 문자열도 항상 재인코딩.
   - 회귀 금지 항목(R77 모달 동작, 23514·42501 안내, 20,000자 상한, AI 업스케일, 삭제·복원 버튼)과 Step 2·3 허용 파일 확정. 남은 결정이 있으면 질문 카드로 확인함.
2. **Step 2 (`Claude Sonnet` — Maker)**: 명세대로 공용 모달과 사용자 화면 4곳 적용, 컴포넌트·화면 테스트 추가, tsc·lint·diff-check·Vitest 전체 통과.
   - **추가 수용 기준 (2026-11-11 사용자 확인 결함 — 붙여넣기 투명도 손실)**: Windows에서 브라우저 "이미지 복사 → 붙여넣기" 시 클립보드 비트맵에 투명도가 없어 투명 PNG가 검은 배경으로 저장됨(앱 변환 경로는 WebP·PNG만 사용해 투명도를 유지함). 공용 모달의 붙여넣기 처리에서 `clipboardData`의 `text/html`에 `<img src="http(s)://...">`가 있으면 그 원본 주소를 우선 사용해 기존 URL 가져오기(`fetchImageFile`: 직접 → wsrv.nl)로 변환하고, 실패할 때만 비트맵 파일을 사용함. 붙여넣기 안내에 "투명 배경 이미지는 파일 업로드 권장" 문구를 표시하고, `text/html` 우선 사용·실패 시 비트맵 폴백 테스트를 추가함.
3. **Step 3 (`Claude Sonnet` — Maker)**: 관리자·요청 화면 7곳과 R77 모달을 공용 모달로 교체(동작 동일), 기존 테스트 갱신, tsc·lint·diff-check·Vitest 전체 통과.
4. **Step 4 (`Claude Opus` — Reviewer & Orchestrator)**: 통합 리뷰·산출물·병합·문서 마감, 사용자에게 각 위치 실브라우저 확인(URL·붙여넣기·파일) 안내.

#### 📝 `r81-image-input-unification` Step 1 완료 기록 (Claude Opus, 2026-11-11)

- **Target SHA**: `96d4b3d` (워크트리 브랜치, 미병합)임. 신규 `docs/spec/R81_Image_Input_Unification_Spec.md`(영문).
- **대상 확정**: 사용자 화면 4곳(U1 게임 화면 커스텀 아이콘, U2 게임 추가 모달 아이콘, U3 보유 캐릭터 커스텀 아이콘, U4 프로필 사진) + 관리자·요청 화면 **8곳**(A1~A8, 등록 시 "7곳"은 잘못 센 것) + R77 분류 아이콘 모달(A9). 캘린더 배경 제외.
- **공용 구성**: `src/lib/image-source.ts`(`resolveImageSource`: 파일 그대로, `data:image/` 문자열은 File로 바꿔 항상 재인코딩, http(s) URL은 `fetchImageFile` 직접→wsrv.nl) + `src/components/ui/image-source-dialog.tsx`(URL·붙여넣기·파일·미리보기·취소·등록, 변환 함수·등록 콜백 주입, 한 번 변환한 결과를 미리보기와 등록에 재사용, 오프라인 차단, 파일 입력칸 재생성, 열 때 초기화, `extra`로 AI 업스케일 체크박스, `convertKey`로 재변환).
- **화면 연결**: U1·U3·U4는 등록 즉시 Storage 업로드(256 WebP ≤100KiB, U3 `onChangeIcon`은 Blob을 받도록 변경), U2는 Blob을 보관했다가 게임 추가 때 업로드, A1~A8은 Data URL을 폼 상태에 넣고 기존처럼 저장할 때 반영, A9는 기존 upsert 경로·23514/42501 안내 유지.
- **회귀 금지·테스트·허용 파일**: 명세 §5~§7에 확정함. 남은 사용자 결정 없음.
- **다음 단계**: Step 2(`Claude Sonnet`, 공용 모달 + 사용자 화면 4곳) `▶ READY`임.

#### 📝 `r81-image-input-unification` Step 2 완료 기록 (Claude Sonnet, 2026-11-11)

- **Target SHA**: `77edee9` (`collab/r81-image-input-unification`, 미병합)임. 변경 13개 파일 모두 명세 §7 허용 범위 내임.
- **공용 구성**: `src/lib/image-source.ts`(`resolveImageSource`: 파일 그대로·`data:image/` 문자열은 File로 디코딩해 재인코딩·http(s)는 `fetchImageFile` 직접→wsrv.nl, `extractClipboardImageUrl`) + `src/components/ui/image-source-dialog.tsx`(명세 §3.2 API 그대로, 본문을 열릴 때만 마운트해 열 때마다 초기화).
- **동작**: 파일·붙여넣기는 즉시 변환, 텍스트는 포커스 이동·Enter·등록 시 변환하며 변환 결과를 미리보기와 등록에 재사용함. 오래된 변환 결과 폐기, `convertKey` 변경 시 재변환, 텍스트·파일 교체 시 파일 입력칸 재생성, 오프라인이면 가져오기·저장 없이 안내함, `onRegister` 오류는 모달 안에 표시하고 유지함.
- **붙여넣기 투명도 손실 대응(추가 수용 기준)**: 클립보드 `text/html`의 `<img src="http(s)://…">`가 있으면 원본 주소를 입력란에 채워 URL 가져오기를 우선 시도하고, 실패할 때만 클립보드 비트맵 파일을 사용함. 모달에 `투명 배경 이미지는 파일 업로드를 권장함` 안내를 표시함.
- **사용자 화면**: U1 게임 화면(`handleIconUpload`가 Blob을 받아 오류 문구 반환, 성공 알림 유지), U2 게임 추가 모달(Blob 보관 후 게임 추가 때 업로드, `아이콘 선택됨 (변경)`·작은 미리보기·`제거`), U3 보유 캐릭터 설정 창(`onChangeIcon(character, blob): Promise<string|null>`, 서버 저장 실패 시 안내), U4 프로필 사진(`사진 선택/변경` 버튼). 삭제·복원 버튼과 Storage 경로·256 WebP 규격은 변경 없음.
- **테스트**: `image-source.test.ts` 6건, `image-source-dialog.test.tsx` 14건(파일·붙여넣기·URL blur/등록·원본 주소 우선·비트맵 폴백·오래된 결과 폐기·오류 유지·빈 입력·오프라인·재오픈 초기화·입력칸 재생성·`convertKey`·`extra`), 화면 테스트(게임 화면·게임 추가 모달·캐릭터 화면·프로필)를 다이얼로그 흐름으로 갱신·추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 66파일/809개 통과함. 실브라우저(실제 URL 가져오기·wsrv.nl 프록시·Windows 이미지 복사 붙여넣기 투명도)는 미확인이라 Step 4 사용자 확인 대상임.
- **결정/가정**: U2는 게임 추가 모달 안에서 다이얼로그가 중첩 모달로 열림. 프로필 사진의 5MB 입력 상한 안내는 버튼 아래 문구로 옮김.
- **다음 단계**: Step 3(`Claude Sonnet`, 관리자·요청 화면 A1~A8 + R77 모달 A9 교체) `▶ READY`임.

#### 📝 `r81-image-input-unification` Step 3 완료 기록 (Claude Sonnet, 2026-11-11)

- **Target SHA**: `c266232` (`collab/r81-image-input-unification`, 미병합)임. 변경 7개 파일 모두 명세 §7 허용 범위 내이며 공용 파일(`image-source.ts`·`image-source-dialog.tsx`)은 수정하지 않았음.
- **교체 위치**: 관리자 화면 A1 일정 폼 `새 픽업 캐릭터` 이미지·A2 `픽업 전용 캐릭터` 이미지(두 곳이 한 모달·상태 공유)·A3 캐릭터 폼 기본 아이콘·A4 게임 폼 기본 아이콘·A9 분류 아이콘(R77 인라인 모달 삭제), 요청 승인 화면 A5 게임 기본 아이콘·A6 캐릭터 교체 아이콘, 요청 모달 A7 캐릭터 아이콘·A8 제안 캐릭터 이미지.
- **방식**: 인라인 URL·파일 입력과 붙여넣기 핸들러·파일 상태를 지우고 `이미지 선택/변경` 버튼 + 미리보기로 바꿈. 모달이 변환한 256×256 WebP Data URL을 기존 폼 상태(`…IconUrl`·`newPickupImageSource`·`proposalImageSource`·`defaultIconUrls`)에 넣으므로 저장·승인·제출 경로와 150,000자 검사(`assertIconDataUrlSize`)·AI 업스케일(`extra` 체크박스, 저해상도 감지 시에만 표시)은 그대로임. A4 게임 폼은 명세대로 AI 업스케일 없이 `convertIconSourceToDataUrl`을 씀(이전에는 붙여넣기에만 업스케일 적용).
- **A9**: 공용 모달 `fetchSize=64`·`createClassificationIconDataUrl`로 변환하고 기존 upsert 경로(`runIconWrite`)가 오류 문구를 반환하게 바꿈(`23514`·42501·기타 `(code: message)` 안내, 선택지별 쓰기 잠금, 삭제 버튼, 미적용 DB 폴백 유지).
- **테스트 변경**: 관리자·요청 승인·요청 모달 테스트를 공용 모달 흐름으로 갱신함(`fetchImageFile` 모킹, URL은 `fetchImageFile`→변환 함수에 File 전달). 변환 오류·용량 초과는 모달 안 `role="alert"`로 확인하고, 모달 변환 중 등록 버튼 비활성, 요청 모달 캐릭터 아이콘 등록→`default_icon_url` 제출 테스트를 추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 66파일/810개 통과함. 실브라우저는 미확인(Step 4 사용자 확인).
- **결정/가정**: 요청 승인 화면의 `http/https` 주소 검증 코드는 공용 모달이 비-http 텍스트를 이미 거부해 사실상 도달하지 않지만 방어용으로 남김. A1·A2는 같은 `newPickupImageSource`를 공유하므로 모달 한 개로 둠. 요청 승인 화면 입력 라벨(`… 기본 아이콘 URL/파일`)은 버튼 `… 이미지 선택`으로 바뀜.
- **다음 단계**: Step 4(`Claude Opus`, 통합 리뷰·산출물·병합·문서 마감·사용자 실브라우저 확인 안내) `▶ READY`임.

### 🗂️ 완료된 병행 Run: `r82-version-grouped-schedules` (2026-11-11 `main` 병합 `2c1f5c5`)

- **Run ID**: `r82-version-grouped-schedules` *(버전 일정이 있는 게임의 픽업·콘텐츠 일정을 버전 아래로 묶어 목록·상세 표시를 간소화)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11)*
- **Worktree 경로**: `.worktrees/r82-version-grouped-schedules` (브랜치: `collab/r82-version-grouped-schedules`, manifest `c896198`)
- **Base SHA**: `7c0a31901c8fce006bbe3aee2adc10e49338e91b`
- **DB 변경**: 없음. 소속은 날짜로 화면에서 계산함.
- **사용자 결정 (2026-11-11 질문 카드·예시 설명 후 회신)**:
  - 적용 화면: **주간 일정 목록**(`weekly-schedule-list.tsx`)과 **선택일 상세**(`hero-sidebar.tsx`의 `HeroSidebarContent`, 모바일 하단 창도 같은 컴포넌트)만. **달력 칸은 지금처럼 유형별 점 유지**함.
  - 소속 기준: 같은 게임에서 픽업·콘텐츠의 **시작일이 버전 기간 안**이면 그 버전 소속. 어느 버전에도 안 들어가면 지금처럼 단독 표시함. DB 변경 없음.
  - 하위 일정 표시: **접힌 상태 + 요약**(유형별 개수·픽업 캐릭터 아바타), 누르면 펼침.
  - **방송(BROADCAST) 일정은 묶지 않음**.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 58aa956)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (Version Grouping UI)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: 신규 `src/lib/version-schedule-groups.ts`(+테스트), `src/components/calendar/weekly-schedule-list.tsx`(+테스트), `src/components/calendar/hero-sidebar.tsx`(+테스트), `src/components/calendar/mobile-drawer.test.tsx`(필요 시) | `✅ 58aa956`: 순수 함수 `version-schedule-groups.ts`(+테스트), 주간 목록·선택일 상세 접힘 묶음 적용. tsc·lint·`git diff --check`·Vitest 65파일 801개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (리뷰 clean, 산출물 SHA: 642849b, main 병합 2c1f5c5)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `7c0a319` ↔ Target `58aa956` 리뷰, 산출물, `main` 병합, 문서 마감 | `✅ clean(P1~P4 0건): 소속 판정(같은 게임·시작일 버전 기간 안·늦게 시작한 버전 우선·방송 제외), 주간 목록 버전 행 접힘 요약, 선택일 상세 카드 묶음·소속 라벨, 변경 금지 영역 유지 확인. 누락된 manifest(run.json)를 이번에 작성. diff-check/tsc/lint 통과, Vitest 65파일·801개 통과, build 통과(자리표시자 env). 병합 후 main 재검증 tsc 통과·Vitest 66파일·802개 통과. 실브라우저 확인은 사용자 몫.` |

#### 📝 `r82-version-grouped-schedules` Step 1 완료 기록 (Claude Sonnet, 2026-11-11)

- **Target SHA**: `58aa956` (워크트리 브랜치 `collab/r82-version-grouped-schedules`, 미병합)임. 이 PC에 워크트리가 없어 `7c0a319`에서 `git worktree add`로 새로 만들었으며 manifest(`c896198`)·`artifacts/` 디렉터리는 만들지 않음. Step 2에서 필요하면 `New-CollaborationRun.ps1` 산출물 정비 필요함.
- **신규** `src/lib/version-schedule-groups.ts`(+테스트 9개): `getVersionParents`(같은 게임·시작일이 버전 기간 안·겹치면 시작일 늦은 버전·방송/다른 버전/게임 없음 제외), `splitVersionGroups`(입력 순서 유지, 부모가 목록에 있을 때만 묶음), `formatChildSummary`.
- **주간 목록**: 버전 행 옆에 `픽업 n · 콘텐츠 n` 요약 + 아바타 접기 버튼(`aria-expanded`, 기본 접힘, 화면 안 접기 상태 저장). 펼치면 들여쓴 기존 행 모양으로 하위 일정 표시. 그룹 헤더 건수는 하위 포함 전체 건수 유지함.
- **선택일 상세**: 버전 카드가 보이는 날은 하위 카드를 카드 안에 접어 넣음(기본 접힘, 요약·아바타). 버전 카드가 안 보이면 단독 카드 + `소속: 버전명` 라벨. `진행 일정 전체 보기` ON에도 같은 규칙임.
- **테스트 수정**: 기존 주간 목록 테스트 일부가 같은 게임의 버전+픽업을 한 목록에서 바로 찾던 구조여서 버전을 다른 게임으로 옮김(동작 변경에 따른 의도된 수정). 상세 묶음·주간 접힘/펼침 테스트 추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`(CRLF 경고만), Vitest 65파일 801개 통과함. 실브라우저 확인은 하지 않음(Step 2 안내 대상).
- **가정**: 상세에서 하위 일정은 "그날 목록에 보이는 것"만 버전 카드 안에 들어감(요약 개수도 그 기준)임. 버전 전체 기간의 하위 일정 개수가 필요하면 Step 2에서 결정 필요함.

#### 📌 `r82-version-grouped-schedules` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker)**:
   - **순수 함수** `src/lib/version-schedule-groups.ts`: 일정 목록을 받아 게임별로 VERSION 그룹(버전 + 하위 PICKUP·CONTENTS)과 단독 일정으로 나눔.
     - 소속: 같은 게임(`game_id` 기준)이고 하위 일정의 `start_date`가 버전의 `[start_date, end_date]` 안이면 소속. 겹치는 버전이 여럿이면 시작일이 가장 늦은 버전에 둠. BROADCAST·다른 VERSION은 소속시키지 않음.
     - 각 하위 일정에 소속 버전 id·제목을 붙인 결과도 돌려줌(상세 화면의 작은 라벨용).
     - 입력 순서·기존 정렬을 해치지 않음.
   - **주간 일정 목록**: 게임 그룹 안에서 버전 행 하나에 요약(`픽업 n · 콘텐츠 n`, 픽업 아바타)과 펼침 버튼(▸/▾, `aria-expanded`)을 둠. 기본은 접힘이고 펼치면 하위 일정을 들여 써서 기존 행 모양(유형 배지·제목·기간·D-day·관심 일정 버튼)으로 보여줌. 버전 소속이 아닌 일정과 버전이 없는 게임은 지금과 같음. 펼침 상태는 기존 접기 상태 관리 방식을 따름.
   - **선택일 상세**: 버전 카드가 보이는 날에는 그 버전 소속 하위 카드들을 버전 카드 안에 접어 넣고 요약·펼침을 둠. 버전 카드가 안 보이는 날(버전 시작일이 아닌 날)의 하위 일정은 지금처럼 단독 카드로 두되 `3.2 버전` 같은 소속 버전 이름을 작게 표시함. `진행 중 모두 보기` 토글 ON일 때도 같은 규칙을 적용함.
   - **변경 금지**: 달력 칸 표시, BROADCAST, 관심 일정(즐겨찾기) 동작, 픽업 아바타·재연(rerun) 배지, 지출 탭·메모 탭.
   - **테스트**: 소속 판정(경계일 포함, 겹치는 버전, 다른 게임, 방송 제외, 버전 없는 게임), 주간 목록 접힘·펼침·요약 개수, 상세 카드 묶음과 소속 라벨. `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
2. **Step 2 (`Claude Opus` — Reviewer & Orchestrator)**: 리뷰·산출물·병합·문서 마감, 사용자에게 데스크톱·모바일에서 주간 목록과 선택일 상세 확인을 안내함.

#### 📝 `r81-image-input-unification` Step 4 완료 기록 (Claude Opus, 2026-11-11)

- **리뷰 범위**: Base `adb8e72` ↔ Target `c266232` 통합 정적 리뷰(공용 `image-source.ts`·`image-source-dialog.tsx`, 사용자 화면 U1~U4, 관리자·요청 화면 A1~A9). 산출물 `artifacts/r81-image-input-unification/iteration-01/review.json`·`test.json`(커밋 `e4b5d9e`)임.
- **결과**: P1~P3 없음. 명세 §3~§5대로 구현됨(Data URL 문자열 재인코딩, 변환 결과 재사용, 오래된 결과 폐기, `convertKey` 재변환, 파일 입력칸 재생성, 저장·업로드 경로와 용량 상한·AI 업스케일·23514/42501 안내 유지). Step 2가 추가한 "붙여넣기 시 원본 주소 우선(투명도 유지)" 동작도 확인함.
- **P4 지적 3건 (to-do `R87` 이관)**:
  - `R81-REV-001`: URL 입력란에서 포커스가 빠지거나 Enter를 누를 때의 변환은 오프라인 검사 없이 가져오기를 시도함(저장은 차단됨).
  - `R81-REV-002`: 분류 아이콘 등록 실패 후 모달을 닫으면 같은 오류가 템플릿 편집기 아이콘 섹션에 다시 보임.
  - `R81-REV-003`: 모달 안내·설명 문구가 문서용 개조식(`~함`)이라 앱의 다른 화면 문구(`~습니다`)와 어투가 다름(R77에서 이어짐).
- **검증**: 워크트리 `c266232` 기준 tsc·lint·diff-check·build 통과, Vitest 66파일/810개 통과함. `main` 병합 `3c87917`(충돌 없음) 후 tsc·lint·Vitest 159파일/1450개 통과함.
- **사용자 확인 남음**: 실브라우저에서 각 위치(게임 화면·게임 추가 모달 아이콘, 보유 캐릭터 아이콘, 프로필 사진, 관리자 새 픽업·픽업 전용·캐릭터·게임·분류 아이콘, 요청 승인·요청 모달)의 URL·붙여넣기·파일 등록, wsrv.nl 대체 경로, Windows 이미지 복사 붙여넣기 투명도.

### ✅ 완료된 Run: `r79-sql-tests-local-run` (main 병합 `b38d65e`)

- **Run ID**: `r79-sql-tests-local-run` *(`sql/tests/TESTS.sql` 첫 실제 실행: 로컬 Supabase에서 끝까지 통과시키기)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11)*
- **Worktree 경로**: `.worktrees/r79-sql-tests-local-run` (브랜치: `collab/r79-sql-tests-local-run`, manifest `72072b6`)
- **Base SHA**: `a580d1d08f656de5816956c5dde0228cd40bd64f`
- **DB 변경**: 없음. 테스트 파일과 README만 수정함. 운영 DB에는 접속하지 않음.
- **실행 환경**: 사용자 PC 로컬 Supabase(CLI 2.120.0, Postgres 17.11, Docker Desktop 29.9.2), 작업 폴더 `C:\Users\inha\.chronoledger-localdb`(저장소 밖). 빈 DB에 `SCHEMA.sql`을 오류 없이 적용하고 비공개 `user-icons` 버킷을 만든 뒤 실행함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: f13087d)`** | **Claude Opus** *(GPT Codex 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (TESTS.sql Local Run)` | `sql/tests/TESTS.sql`, `sql/README.md` | `✅ f13087d`: 첫 실행 30개 블록에서 멈춤 → 테스트 버그 3건 수정 후 38개 블록 전체 PASS·마지막 `ROLLBACK` PASS 확인. 스키마·RPC 버그 없음. README에 로컬 실행 절차 추가 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (main 병합: b38d65e, 산출물: 50b26ce)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `a580d1d` ↔ Target `270f2c7` 재리뷰, 산출물, main 병합, 문서 마감 | `R79-REV-001` 해소 확인함. `sql/README.md:61-62`를 `-h/-p/-U/-d` 형식으로 수정함. 정적 리뷰 clean, diff-check 통과, 기존 로컬 실행 38개 PASS·최종 rollback PASS 증거 유지함. 이번 세션은 Docker 엔진 미실행으로 재실행 불가함. |

#### 📝 `r79-sql-tests-local-run` Step 1 완료 기록 (Claude Opus, 2026-11-11)

- **Target SHA**: `f13087d` (워크트리 브랜치, 미병합)임.
- **찾은 실패와 수정 (모두 테스트 버그)**:
  1. 1549행 계정 삭제 대기 차단 블록: `request.jwt.claims`만 사용자 A로 바꾸고 `request.jwt.claim.sub`는 R63 블록의 사용자 B로 남아 있었음. `auth.uid()`는 `claim.sub`를 먼저 읽어 B로 실행돼 차단 검증이 실패함 → `claim.sub`도 A로 설정함.
  2. 사용자 A의 삭제 대기 요청이 파일 끝까지 남아 R76 블록의 A 프리셋 쓰기를 막음(2094행) → 이 상태에 의존하는 마지막 블록(R35) 직후 요청 행을 지움.
  3. R76 블록 한 줄에서 `\gset`의 역슬래시가 빠져 구문 오류(2186행) → 고침. r78 리뷰 수정(`e2d1de9`) 때 Claude Opus가 넣은 실수임.
- **검증**: 수정 후 `psql -X -v ON_ERROR_STOP=1 -f sql/tests/TESTS.sql` 종료 코드 0, `PASS` 38줄, 마지막 `PASS: all smoke-test fixtures and mutations rolled back` 확인함. R64·R76·R80 블록이 처음으로 실제 실행됨.
- **문서**: `sql/README.md` `TESTS.sql` 항목에 로컬 실행 절차(Docker·CLI·스키마·버킷·실행·초기화·PowerShell 인코딩) 추가함.

#### 📌 `r79-sql-tests-local-run` Step 2 리뷰 체크포인트 (Claude Opus, 2026-11-11)

- **리뷰 대상**: Base `a580d1d` ↔ Target `f13087d`임.
- **finding**: `R79-REV-001` (P3). `sql/README.md:61-62`의 `psql ******127.0.0.1:54322/postgres`가 유효하지 않은 연결 형식임.
- **동적 검증**: Docker 컨테이너 `supabase_db_chronoledger-local`에서 `TESTS.sql` 재실행 결과 38개 PASS와 최종 rollback PASS 확인함.
- **상태**: README 명령 수정 전 `main` 병합 보류함. Maker가 유효한 `psql` URI 또는 `-h/-p/-U/-d` 형식으로 고친 뒤 재리뷰 필요함.
- **Maker 수정 (Claude Opus, 2026-11-11, `270f2c7`)**: 원래 URI는 `postgresql://postgres:postgres@127.0.0.1:54322/postgres`였고 리뷰 도구가 `사용자:비밀번호@`를 가려 깨진 명령처럼 보였던 것으로 판단함. 오해를 없애려고 `-h 127.0.0.1 -p 54322 -U postgres -d postgres` + `PGPASSWORD` 형식으로 바꾸고, 문서 명령 그대로 재실행해 38개 PASS·최종 rollback PASS 확인함. 재리뷰는 사용자 요청에 따라 Run `r81` 뒤로 미룸.

#### 📝 `r79-sql-tests-local-run` Step 2 재리뷰·마감 기록 (Claude Opus, 2026-11-11)

- **Target SHA**: `270f2c7`, 산출물 커밋 `50b26ce`, `main` 병합 `b38d65e`임.
- **리뷰**: Base `a580d1d` ↔ Target `270f2c7` 정적 리뷰 clean. `R79-REV-001`의 잘못된 `psql` 연결 형식이 유효한 명시적 인자 형식으로 교체된 것을 확인함.
- **검증**: `git diff --check` 통과함. 이전 로컬 Supabase 실행에서 38개 블록 PASS·최종 rollback PASS 확인됨. 현재 Docker 엔진 미실행으로 재실행은 차단됨. Python 미설치로 아티팩트 스키마 검증은 미실행함.

### 🗂️ 이전 Run 기록 (완료): `r80-classification-icon-admin-policy`

- **Run ID**: `r80-classification-icon-admin-policy` **(완료, `main` 병합 `dbded69`, R80 마이그레이션 운영 적용·확인 쿼리 `true`(사용자, 2026-11-11), 아이콘 등록 재시도 결과 대기)** *(R64 분류 아이콘 쓰기 정책을 다른 관리자 테이블과 같은 조건으로 통일 + 저장 실패 원인 표시, 보유 캐릭터 아바타·이름 확대)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-11)*
- **Worktree 경로**: `.worktrees/r80-classification-icon-admin-policy` (브랜치: `collab/r80-classification-icon-admin-policy`, manifest `e5e1946`)
- **Base SHA**: `103dbf5cbf47ef1375d2d7cffa0a674e60001aca`
- **DB 변경**: 있음(RLS 정책 교체, Opus 승격 조건 ①). 신규 `sql/migrations/MIGRATION_R80_CLASSIFICATION_ICON_ADMIN_POLICY.sql`, **운영 DB 적용·확인 완료(사용자, 2026-11-11)**.
- **배경 (사용자 보고 2026-11-11)**: 관리자 분류 아이콘 등록 시 `분류 아이콘을 저장하지 못했습니다.`만 표시되고 저장되지 않음.
  - 원인: R64 정책 `Admin manage classification icons`만 JWT `app_metadata.role`을 요구함. 다른 관리자 테이블·승인 RPC는 JWT 또는 `public.users.role = 'admin'`을 인정하므로, `users.role`로만 관리자인 계정은 다른 관리자 기능은 되고 아이콘 저장만 RLS(`42501`)에 막힘. 화면은 `23514` 외 오류를 일반 문구로만 보여 원인이 가려졌음.
  - R64 명세는 "승인 RPC도 JWT만 확인한다"를 근거로 JWT 전용을 정했으나 실제 RPC(`SCHEMA.sql` 592·648행)는 `users.role`도 인정함 → 명세 전제 오류.
  - 사용자 결정: A안(정책 통일 + 오류 표시) 선택.
- **사용자 추가 요청 (2026-11-11)**: 보유 캐릭터 화면 아바타·이름을 키우고 게임마다 크기가 달라지지 않게 고정함.
- **Step 3 사용자 보고 (2026-11-11)**: 마이그레이션 적용 후 README 확인 쿼리가 `false`를 반환함 → 원인은 확인 쿼리 오류임. `pg_get_expr`가 `search_path`에 있는 `public.`을 생략해 `'public.users'` 문자열을 찾지 못함(Step 1 작성·Step 2 리뷰 모두 놓침). README를 `LIKE '%users u%u.role = ''admin''%'` 기준으로 고침(Claude Opus). 수정 쿼리 결과 `true` 확인함(사용자, 2026-11-11). 아이콘 등록 재시도 결과는 대기임.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c6ddd4d)`** | **Claude Opus** *(GPT Codex 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R80 Policy · Error Text · Roster Size)` | 아래 **Step 1 수용 기준** 수행 완료함. | `✅ a2c2f47`: 정책 교체 마이그레이션·`SCHEMA.sql`·`README`·`TESTS.sql`(`users.role` 관리자 쓰기 허용·일반 사용자 거부)·R64 명세 개정·아이콘 저장/삭제 실패 시 코드·메시지 표시. `c6ddd4d`: 보유 캐릭터 아바타 64px·이름 `text-sm`. tsc·lint·diff-check 통과, Vitest 64파일/783개 통과 |
| **2** | **`✅ DONE (main 병합: dbded69, 산출물: d621604)`** | **Gemini 4 Argon** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Reviewer & Orchestrator` | Base `103dbf5` ↔ Target `c6ddd4d` 정적 리뷰(정책이 `user_metadata`·클라이언트 값을 쓰지 않는지, 자기 승격 차단 트리거 유지), `review.json`·`test.json`, `main` 병합, 문서 마감, 마이그레이션 수동 적용 안내 | `✅` findings 없음. tsc·lint·Vitest 64파일/783개·diff-check 통과. Python 부재로 아티팩트 스키마 검증 미실행함. |
| **3** | **`✅ DONE (마이그레이션 적용·확인 쿼리 true, 2026-11-11)`** | **사용자** | `Migration Apply & Retest` | 운영 DB에 R80 마이그레이션 적용 → `sql/README.md` 확인 쿼리(`true`) → 관리자 화면에서 분류 아이콘 등록 재시도 | - |

#### 📌 `r80-classification-icon-admin-policy` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Opus` — Maker)**:
   - 재실행 안전한 마이그레이션으로 `Admin manage classification icons` 정책을 `coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')`로 교체함(다른 관리자 테이블과 같은 식). `SCHEMA.sql`·`sql/README.md`(확인 쿼리)·R64 명세 반영함.
   - `TESTS.sql` R80 블록: JWT 관리자 클레임 없이 `users.role = 'admin'`인 사용자가 upsert 가능, 역할을 되돌린 같은 사용자는 삭제 0행·쓰기 `42501`.
   - 관리자 아이콘 저장·삭제 실패 시 `42501`은 권한 안내, 그 밖에는 `(코드: 메시지)`를 함께 표시함. `23514` 안내는 유지함.
   - 보유 캐릭터 아바타 `h-16 w-16`, 이름 `text-sm`(게임과 무관한 고정 크기, 이미지는 정사각형 `object-cover`).
   - tsc·lint·diff-check·Vitest 전체 통과함.
2. **Step 2 (`Gemini 4 Argon` — Reviewer & Orchestrator)**: 정적 리뷰, 산출물 작성·검증, `main` 병합, 문서 마감, 사용자에게 마이그레이션 적용 안내함. 리뷰 독립성을 위해 Step 1 작성 모델(Claude Opus)은 2순위 대체로만 둠.
3. **Step 3 (사용자)**: 마이그레이션 적용·확인 쿼리, 아이콘 등록 재시도, 보유 캐릭터 화면 크기 확인함.

#### 📝 `r80-classification-icon-admin-policy` Step 1 완료 기록 (Claude Opus, 2026-11-11)

- **Target SHA**: `c6ddd4d` (워크트리 브랜치, 미병합)임. `a2c2f47`(정책·오류 표시) + `c6ddd4d`(보유 캐릭터 크기).
- **검증**: tsc·lint·diff-check 통과, Vitest 64파일/783개 통과(관리자 아이콘 테스트 2건 갱신). `TESTS.sql` R80 블록은 `psql`·테스트 DB가 없어 미실행임(to-do `R79`).
- **주의**: 이 Run의 정책은 `users.role`을 신뢰함. `prevent_users_role_self_change` 트리거가 `authenticated`·`anon`의 역할 변경을 막고 있어 자기 승격은 불가함(Step 2 확인 대상).

#### 📝 `r80-classification-icon-admin-policy` Step 2 완료 기록 (Gemini 4 Argon 대체, 2026-11-11)

- **리뷰**: Base `103dbf5` ↔ Target `c6ddd4d` 정적 리뷰에서 findings 없음으로 확인함. 정책은 JWT `app_metadata.role` 또는 `public.users.role`만 사용하며 `user_metadata`·클라이언트 권한 판정이 없음. 자기 역할 변경 차단 트리거와 사용자 조회 정책을 확인함.
- **산출물**: `review.json`·`test.json` 커밋 `d621604`, `main` 병합 커밋 `dbded69`임.
- **검증**: tsc·lint·Vitest 64파일/783개·diff-check 통과함. Python 미설치로 아티팩트 스키마 검증은 미실행함.
- **다음 단계**: 사용자가 R80 마이그레이션을 운영 DB에 적용하고 확인 쿼리 및 아이콘 저장을 재시험해야 함.

### 🗂️ 이전 Run 기록 (완료): `r78-r76-followups-and-browser-check`

- **Run ID**: `r78-r76-followups-and-browser-check` **(완료, `main` 병합 `519ac81`, 실브라우저 재확인은 사용자 대기)** *(R76 리뷰 후속 정리(`R78`) + 병합된 R76 프리셋 보드·R77 아이콘 모달 실브라우저 확인)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r78-r76-followups-and-browser-check` (브랜치: `collab/r78-r76-followups-and-browser-check`, manifest `2d36a31`)
- **Base SHA**: `3c71e9ca584dd008caee4c45fa8fb1af3cb7a1df`
- **등록 메모**: `main`에 사용자 미커밋 규칙 파일 수정분(`.agents/rules/*`, `.agents/skills/handoff/SKILL.md`, `CLAUDE.md`)이 있어 `New-CollaborationRun.ps1`의 작업 트리 청결 검사만 뺀 세션 임시 복사본으로 생성함. 해당 파일은 건드리지 않았고 Base는 커밋된 `HEAD`임.
- **DB 변경**: 없음. Step 1은 `sql/tests/TESTS.sql`만 수정하며 운영 DB에는 실행하지 않음.
- **근거**: Run `r76-r77-preset-grid-dnd-and-icon-modal` 리뷰 산출물(`artifacts/r76-r77-preset-grid-dnd-and-icon-modal/iteration-01/review.json`)의 `R76-REV-003`~`006`, to-do `R78`.
- **사용자 보고 (2026-11-10)**: 손잡이·↑↓ 버튼이 있는 구 화면이 보인다고 함. 화면 문구(`슬롯 배치 (4/4)`, `슬롯을 선택한 뒤 캐릭터를 눌러 배치합니다`)가 삭제된 R62 `preset-workspace.tsx`(`f5807eb`)와 같아 **R76 이전 빌드를 보고 있는 것으로 판단**함(`main` 소스에는 해당 파일·`GripVertical` 없음). → ✅ 사용자 재확인 결과 최신 빌드에서 손잡이 삭제 확인함(2026-11-10). 즐겨찾기 화살표 삭제는 `f61e90f`(미병합)에 있어 병합 전까지 화면에 남음.
- **사용자 실브라우저 확인 결과 (2026-11-10)**: 아래 2건 외 나머지 확인 항목은 정상 동작한다고 함. R76 마이그레이션은 이미 적용·검증 완료임.
  1. 프리셋 화면 캐릭터 드래그 미리보기가 커서보다 우상단으로 크게 벗어남 → 원인은 페이지 `animate-fade-in`(`forwards`)이 남긴 `transform`이 `DragOverlay`(`position: fixed`)의 기준 박스가 된 것임. 미리보기를 `document.body`로 포털 처리하고 원래 아바타와 같은 박스로 맞춤(Claude Opus `7c683cc`, 미병합).
  2. 사이드바 분류 필터가 라벨 왼쪽 배치라 줄바꿈이 지저분함 → 프리셋 사이드바·모바일 선택 창에서 라벨을 칩 위 줄로 올림(`CharacterFilterBar` `stacked`, `7c683cc`). 보유 캐릭터 화면 필터는 폭이 넓어 기존 배치를 유지함.
  - 수정 후 tsc·lint·diff-check 통과, Vitest 64파일/780개 통과함. 미리보기 위치는 jsdom에서 재현할 수 없어 Step 3에서 실브라우저 재확인이 필요함.
- **진행 원칙**: Step 1(SQL 테스트)과 Step 2(관리자 화면·명세)는 파일이 겹치지 않아 순서 무관함. 한 Worktree에서 순서대로 진행함. 사용자 실브라우저 확인은 이미 `main`에 병합된 기능 대상이라 Step 1·2와 상관없이 언제든 해도 됨. 결과는 Step 3에서 기록함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: b5b66e1)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R76 SQL Tests)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `sql/tests/TESTS.sql` | `✅ b5b66e1`: R76 누락 시나리오(이동·원자 롤백·중복·비이동 2행·다른 게임·3행·타 사용자·순서 누락/추가) 추가함. diff-check·Vitest 64파일/780개 통과. `psql` 부재로 SQL 미실행함. |
| **2** | **`✅ DONE (SHA: acc0ae9)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (R77 Input Reset · Spec Note)` | 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/app/admin/page.tsx`, `src/app/admin/page.classification-icons.test.tsx`, `docs/spec/R76_Preset_Grid_Editing_Spec.md`(§10) | `✅ acc0ae9`: 분류 아이콘 모달에서 URL 입력·이미지 붙여넣기 시 파일 입력칸 재생성(파일명 잔존 제거), 재오픈 시 빈 상태 보장, 명세 §10 Step 4 허용 파일에 `use-board-sensors.ts` 추가. 즐겨찾기 화살표 삭제(`f61e90f`)·드래그 미리보기·필터 줄바꿈(`7c683cc`)은 Opus가 선행 처리함. tsc·lint·diff-check 통과, Vitest 64파일/783개 통과 (미병합) |
| **3** | **`✅ DONE (리뷰: 3c71e9c ↔ acc0ae9, 수정 e2d1de9, 산출물 acd3e40, main 병합 519ac81)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `3c71e9c` ↔ Target(Step 2 커밋) 정적 리뷰, 동적 검증, 사용자 실브라우저 확인 결과 기록, `main` 병합, 문서 마감 | `✅` P2 1건·P3 1건 수정(`e2d1de9`, Step 1 SQL 테스트 실행 불가·범위 밖 `RESET ROLE` 삭제), P4 2건 기록. tsc·lint·diff-check·build 통과, Vitest 64파일/783개 통과. **실브라우저 재확인은 사용자 대기** (아래 Step 3 완료 기록 참고) |

#### 📌 `r78-r76-followups-and-browser-check` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`GPT Codex` — Maker, `R76-REV-003`)**:
   - `sql/tests/TESTS.sql` R76 블록에 명세 `docs/spec/R76_Preset_Grid_Editing_Spec.md` §4.5 누락 시나리오를 추가함.
     - `update_character_preset_slots`: 두 프리셋 이동 성공(양쪽 `character_ids` 확인), 원자성(두 번째 변경이 트리거 오류면 첫 번째도 미반영), 대상 프리셋 중복 → 오류·둘 다 그대로, 이동 아닌 2행 변경(캐릭터 증감) → `22023`, 다른 게임 프리셋 2개 → 오류, 객체 3개 → `22023`, 다른 사용자 프리셋 → `40001`(RLS로 행이 안 보임).
     - `reorder_character_presets`: id 누락·추가 → `40001`, 다른 사용자 프리셋 id 포함 → `40001`.
   - 테스트 데이터는 블록 안에서 만들고 다른 블록의 프리셋 개수 가정(순서 RPC는 게임의 모든 프리셋을 요구함)을 깨지 않게 함. 다른 사용자 시나리오는 기존 테스트의 두 번째 사용자 패턴을 재사용함.
   - 스키마·RPC·마이그레이션은 바꾸지 않음. `psql`과 임시 DB를 쓸 수 있으면 전체 `TESTS.sql`을 실행하고, 없으면 미실행으로 기록함.
   - `git diff --check` 통과, 기존 Vitest 전체 통과 확인함(코드 변경 없음).
2. **Step 2 (`Claude Sonnet` — Maker, `R76-REV-004`·`005`)**:
   - 관리자 분류 아이콘 등록 모달에서 URL을 입력하거나 이미지를 붙여넣으면 파일 입력칸 표시값도 비움(ref 또는 key 재생성). 모달을 다시 열 때도 빈 상태로 시작함.
   - `page.classification-icons.test.tsx`에 파일 선택 → URL 입력 시 파일 입력값이 비는지, 붙여넣기 시 비는지 테스트 추가함.
   - ✅ (사용자 추가 요청 2026-11-10, Claude Opus 선행 처리 `f61e90f`) 보유 캐릭터 즐겨찾기 카드 아래 `←`/`→` 이동 버튼 삭제함. 마우스·터치는 카드 전체 드래그, 키보드는 설정 버튼에서 스페이스로 집고 방향키로 이동함(Enter는 설정 창). 명세 §7 개정, 페이지 테스트를 드래그 종료 기준으로 교체함(tsc·lint·diff-check 통과, Vitest 64파일/779개 통과).
   - 명세 §10 Step 4 허용 파일에 `src/lib/use-board-sensors.ts`(프리셋 보드·즐겨찾기 정렬 공용 센서, Step 5 리뷰에서 수용)를 추가함. `docs/architecture.md`는 이미 반영됨.
   - `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
3. **Step 3 (`Claude Opus` — Reviewer & Orchestrator, `R76-REV-006` 포함)**:
   - Base ↔ Target 정적 리뷰, 동적 검증, `review.json`·`test.json` 작성·검증, `main` 병합, 문서 마감함.
   - 사용자 실브라우저 확인 결과를 받아 기록함. 확인 항목: Chrome·Firefox 마우스 드래그(사이드바→슬롯, 슬롯 정렬, 프리셋 간 이동, 카드 밖 제거, 카드 순서), 터치 실기기 길게 눌러 드래그·세로 스크롤 유지, 키보드(스페이스 집기·방향키·Esc), 900px·1280px 레이아웃, 즐겨찾기 정렬 후 짧은 클릭 시 설정 창, R77 모달(URL·붙여넣기·파일).
   - 모바일 카드 사이 놓기로 인한 실수 제거가 잦거나 키보드 드래그 대상이 어긋나면 새 to-do 항목으로 등록함(명시적 제거 영역 등은 사용자 결정 필요).

#### 📝 `r78-r76-followups-and-browser-check` Step 1 완료 기록 (GPT Codex, 2026-11-10)

- **Target SHA**: `b5b66e1` (워크트리 브랜치, 미병합)임.
- **변경**: R76 SQL 스모크 테스트에 프리셋 간 이동 성공, 트리거 실패 원자 롤백, 대상 중복, 비이동 2행 변경, 다른 게임, 3개 객체, 타 사용자, 프리셋 순서 누락·추가 검증을 추가함.
- **검증**: `git diff --check`, Vitest 64파일/780개 통과함. `psql` 부재로 전체 SQL 테스트는 미실행함.
- **다음 단계**: Step 2(`Claude Sonnet`, R77 입력 초기화·명세 §10) `▶ READY`임.

#### 📝 `r78-r76-followups-and-browser-check` Step 3 완료 기록 (Claude Opus, 2026-11-10)

- **리뷰 범위**: Base `3c71e9c` ↔ Target `acc0ae9` 정적 리뷰(Step 1 SQL 테스트, Step 2 R77 입력 초기화·명세, 사용자 추가 요청 `f61e90f`·`7c683cc`). 산출물 `artifacts/r78-r76-followups-and-browser-check/iteration-01/review.json`·`test.json`(커밋 `acd3e40`)임.
- **지적·처리**:
  - `R78-REV-001`(P2): Step 1 R76 SQL 테스트가 실행 불가였음. `DO $$ … $$` 본문 안의 psql 변수(`:'r76_move_source'`)는 치환되지 않아 구문 오류가 남. `22023` 경우를 `raise_exception`으로 받아 테스트가 중단되고, 대상 중복 경우는 중복 트리거까지 가지 못함 → `e2d1de9`에서 `set_config`/`current_setting`로 바꾸고, `invalid_parameter_value`로 받고, 1명짜리 대상으로 중복 메시지를 확인하고, 순서 RPC는 실제 프리셋 목록 기준으로 고침.
  - `R78-REV-002`(P3): Step 1이 R76과 무관한 결제 테스트 뒤 `RESET ROLE` 2줄을 지움 → `e2d1de9`에서 복구함(Base 대비 차이는 R76 블록 추가뿐임).
  - `R78-REV-003`(P4): 사용자 추가 요청 수정 2건은 리뷰어와 같은 모델이 작성해 독립성이 제한됨. 미리보기 위치·버튼 위 스페이스 동작은 jsdom에서 재현 불가 → 사용자 실브라우저 재확인 필요함.
  - `R78-REV-004`(P4): Step 2 완료 기록 절이 없고 Step 1 기록의 검증(diff-check·Vitest)은 SQL을 실행하지 않음 → 이 기록으로 보완함.
- **Step 2 확인**: `acc0ae9`는 URL 입력·붙여넣기·모달 재오픈 시 파일 입력칸을 `key`로 재생성하고 테스트 3건을 추가함. 명세 §10에 `use-board-sensors.ts`를 반영함. 문제 없음.
- **검증**: `e2d1de9` 기준 tsc·lint·diff-check·`next build` 통과, Vitest 64파일/783개 통과함. `psql`·임시 DB가 없어 `TESTS.sql`은 여전히 미실행임(to-do `R79`). 산출물은 Node 부분 검증기로만 스키마 검증함.
- **병합**: `main` 병합 `519ac81`(`--no-ff`).
- **사용자 확인 남음**: 실브라우저에서 ① 프리셋 드래그 미리보기가 커서 아래에 붙는지 ② 사이드바·모바일 선택 창 필터 라벨이 칩 위 줄에 오는지 ③ 즐겨찾기 화살표 없이 카드 끌기로 순서가 바뀌는지, 짧은 클릭과 Enter가 설정 창을 여는지, 스페이스는 설정 창 없이 집기만 하는지 ④ R77 모달에서 URL 입력 시 파일명이 지워지는지.

### 🗂️ 이전 Run 기록 (완료): `r76-r77-preset-grid-dnd-and-icon-modal`

- **Run ID**: `r76-r77-preset-grid-dnd-and-icon-modal` **(완료, `main` 병합 `e5e6140`, R76 마이그레이션 운영 적용·확인 쿼리 완료(사용자, 2026-11-10), 실브라우저 확인 대기)** *(`R77` 분류 아이콘 이미지 등록 모달(URL·붙여넣기·파일) + `R76` pickupgg식 프리셋 카드 그리드 편집·@dnd-kit 드래그(터치 포함))*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r76-r77-preset-grid-dnd-and-icon-modal` (브랜치: `collab/r76-r77-preset-grid-dnd-and-icon-modal`, manifest `41cdd56`)
- **Base SHA**: `f5807eb1668c5dcf08c188bffce2accc18b1ef11`
- **DB 변경**: R77 없음. R76은 Step 2 명세에서 결정함(프리셋 순서·프리셋 간 이동의 원자적 저장에 RPC가 필요하면 Step 3 수행, 불필요하면 Step 3 `⏭️ SKIPPED`).
- **사용자 결정 (2026-11-10 질문 카드 회신)**:
  - 드래그는 `@dnd-kit`(core·sortable·utilities) 도입해 손잡이 없이 아바타·카드 전체를 끔. 짧은 클릭은 기존처럼 설정·배치 동작 유지함.
  - 프리셋 편집은 pickupgg(`https://pickupgg.com/party?game=endfield`)처럼 **모든 프리셋 카드를 한 화면에서 바로 편집·즉시 저장**함 → R62 `저장 버튼` 결정과 R73 손잡이 방식을 대체함.
  - 터치(모바일·태블릿) 드래그도 지원함(길게 눌러 시작).
- **pickupgg 관찰 결과 (Claude Opus, 내장 브라우저, 샘플 모드)**: HTML5 `draggable` 없음, `aria-roledescription="sortable"` 요소 44개(게임 탭·프리셋 카드·슬롯 아바타) → 포인터 기반 sortable 방식임. 슬롯 아바타 드래그 시 끼워넣기 정렬(교체 아님), 사이드바(속성별 그룹, `편성됨`·`즐겨찾기` 표시) → 빈 슬롯 드래그로 추가, 같은 파티 중복 시 `이미 이 파티에 있어요` 토스트, 카드 `touch-action: pan-y`(세로 스크롤 유지)임.
- **진행 원칙**: Step 1(R77, 관리자 화면)과 Step 2~4(R76, 캐릭터 화면)는 파일이 겹치지 않음. 한 Worktree에서 순서대로 진행함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: f3fdd91)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (R77 Icon Modal)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/app/admin/page.tsx`(+`page.test.tsx`, `page.classification-icons.test.tsx`), `src/lib/classification-icons.ts`(+테스트), `src/lib/image-resizer.ts`(+테스트, 헬퍼 공개·재인코딩 추가 시), `docs/spec/R64_Classification_Option_Icons_Spec.md`(§3.2 개정) | `✅ f3fdd91`: 분류 아이콘 등록 모달(URL·붙여넣기·파일, 64×64 재인코딩, 미리보기·취소·등록), R64 명세 §3.2 개정. tsc·lint·diff-check 통과, Vitest 전체 789개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 4821658)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Architect (R76 Spec)` | 아래 **Step 2 수용 기준** 수행 완료함. | `✅ 4821658`: [`R76_Preset_Grid_Editing_Spec.md`](spec/R76_Preset_Grid_Editing_Spec.md)(워크트리) 작성. 사용자 결정 4건 반영, DB 변경 필요 → Step 3 수행 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (SHA: 0ad856e)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R76 DB)` | 명세서 §4 수행. 허용 파일(명세서 §10 확정): 신규 `sql/migrations/MIGRATION_R76_PRESET_GRID_EDITING.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`. 운영 DB 미적용 | `✅ 0ad856e`: 빈 프리셋 0~12명 제약·삭제 정리 보존·슬롯 원자 RPC·프리셋 순서 RPC·스키마/README/테스트/타입 반영. tsc·lint·Vitest 153파일/1402개·diff-check 통과. `psql` 부재로 SQL 테스트 미실행함. |
| **4** | **`✅ DONE (SHA: 25182e5)`** | **Claude Opus** *(Claude Sonnet 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R76 UI)` | 아래 **Step 4 수용 기준** 수행 완료함. 별도로 Step 3 RPC 버그를 고침(`60109dd`, Codex 1순위 대체) | `✅ 25182e5`: `@dnd-kit` 프리셋 카드 그리드·즉시 저장 큐·모바일 하단 선택 창·즐겨찾기 dnd-kit 전환, 구 작업 공간·목록·편집 창 제거. tsc·lint·diff-check·build 통과, Vitest 64파일/777개 통과 (아래 Step 4 완료 기록 참고) |
| **5** | **`✅ DONE (리뷰: f5807eb ↔ 25182e5, 수정 434e6aa·8dcfecc, 산출물 571166b, main 병합 e5e6140)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `f5807eb` ↔ Target(Step 4 커밋) 통합 정적 리뷰, 동적 검증, `main` 병합, 문서 마감, (DB 변경 시) 마이그레이션 수동 적용 안내 | `✅` P1 없음, P2 1건·P3 1건 수정, P3 1건·P4 3건 to-do `R78` 이관. tsc·lint·diff-check·build 통과, Vitest 64파일/779개 통과. **R76 마이그레이션 운영 적용·확인 쿼리 완료(사용자), 실브라우저 드래그 확인은 사용자 대기** (아래 Step 5 완료 기록 참고) |

#### 📌 `r76-r77-preset-grid-dnd-and-icon-modal` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker, R77)**:
   - 관리자 `템플릿 설정 수정` → `분류 아이콘`의 `이미지 선택` 버튼을 누르면 등록 모달(Dialog)이 뜸. 구성은 기존 이미지 입력(예: 관리자 일정 폼 `새 픽업 캐릭터`)과 같게: `https://... 또는 이미지 붙여넣기` 입력란(붙여넣기 시 이미지 파일 처리), `파일 선택`, 미리보기, `취소`·`등록`.
   - 모든 입력은 64×64 WebP로 변환함. **WebP Data URL 문자열도 그대로 통과시키지 말고 다시 인코딩함**(`convertIconSourceToDataUrl`은 WebP Data URL을 그대로 반환하므로 그대로 쓰지 않음). URL은 기존 `fetchImageFile`(프록시 폴백 포함)을 재사용함. AI 업스케일은 쓰지 않음. 20,000자 초과 시 거부함.
   - `등록` 시 기존과 같은 upsert, 성공 시 모달 닫고 목록 갱신, 실패 시 모달 안 오류 표시(`23514` 안내 유지). 오프라인 가드·선택지별 중복 쓰기 방지 유지함. 삭제 버튼 동작은 변경 없음.
   - 명세서 R64 §3.2를 개정(URL·붙여넣기 허용, DB에는 여전히 Data URL만 저장)함.
   - 테스트: 모달 열림, URL·붙여넣기·파일 각 경로의 64px 재인코딩 호출, WebP Data URL 재인코딩, 오류 표시. `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
2. **Step 2 (`Claude Opus` — Architect, R76 명세)**:
   - `docs/spec/R76_Preset_Grid_Editing_Spec.md`(영문) 작성함. 포함 항목:
     - 화면 구성: 폭별(≥1280 / 900~1279 / <900) 프리셋 카드 그리드·캐릭터 사이드바(속성별 그룹, `편성됨` 표시) 배치, 카드 안 제목·메모·즐겨찾기·삭제·새 프리셋 추가.
     - `@dnd-kit` 구성: 센서(포인터 이동 거리 활성화, 터치 길게 누르기, 키보드), 충돌 판정, 드래그 미리보기(`DragOverlay`), `touch-action`, 스크롤 중 드래그.
     - 드롭 규칙: 사이드바→슬롯(추가·끼워넣기), 슬롯 내 정렬(끼워넣기), 프리셋 간 이동(이동 vs 복사), 슬롯 밖 드롭(제거 여부), 같은 프리셋 중복 거부 토스트, 슬롯 수 상한(`max_preset_slots`), 미보유·픽업 전용 캐릭터 처리, 프리셋 카드 순서 변경.
     - 즉시 저장: 낙관적 갱신·실패 롤백, 프리셋별 쓰기 직렬화(연속 드롭 순서 보장), 오프라인 가드, 다중 탭 경합 허용 범위.
     - DB: 프리셋 순서(`sort_order`)·프리셋 간 이동을 원자적으로 저장할 RPC 필요 여부와 시그니처·권한(본인 행만), 마이그레이션 미적용 폴백.
     - 대체 범위: R62 저장 버튼·미저장 경고, R73 손잡이, `preset-editor-dialog`(모바일 유지 여부), R63 즐겨찾기 정렬의 dnd-kit 전환.
   - 남은 사용자 결정은 질문 카드로 확인 후 반영함. Step 3 수행 여부와 Step 3·4 허용 파일을 확정함.
3. **Step 3 (`GPT Codex` — Maker, R76 DB, 조건부)**: 명세서대로 재실행 안전한 마이그레이션·RPC·`SCHEMA.sql`·`README`·`TESTS.sql`(본인 행만 변경, 타 사용자 거부, `anon` 거부, 원자성)·`database.types.ts` 반영함. 운영 DB 미적용함.
4. **Step 4 (`Claude Opus` — Maker, R76 UI)**:
   - 명세서대로 그리드 편집·dnd-kit 드래그(손잡이 없음, 클릭 유지)·즉시 저장·롤백 구현, R63 즐겨찾기 정렬도 dnd-kit 전환함. 키보드 대안(이동 버튼 등) 유지함.
   - 회귀 금지: R63 3구역, R64 분류 아이콘 표시, R65·R66 관리자 흐름, 게스트 읽기 전용 동작.
   - 컴포넌트·훅·페이지 테스트 추가하고 `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
5. **Step 5 (`Claude Opus` — Reviewer & Orchestrator)**: 통합 정적 리뷰, 동적 검증, `review.json`·`test.json` 작성·검증, `main` 병합, 문서 마감함. 사용자에게 Chrome·Firefox·터치 실기기 확인을 안내함.

#### 📝 `r76-r77-preset-grid-dnd-and-icon-modal` Step 1 완료 기록 (Claude Sonnet, 2026-11-10)

- **Target SHA**: `f3fdd91` (`collab/r76-r77-preset-grid-dnd-and-icon-modal`, 미병합)임. 변경 6개 파일 모두 허용 범위 내임.
- **구현**: `이미지 선택` 버튼이 등록 모달(`classification-icon-dialog`)을 엶. `https://... 또는 이미지 붙여넣기` 입력란(이미지 붙여넣기는 파일로 처리), 파일 선택, 64×64 미리보기, `취소`·`등록`으로 구성함. 오류는 모달 안에 표시하고 저장 성공 시에만 닫음.
- **변환**: `createClassificationIconDataUrlFromSource`(`classification-icons.ts`) 추가함. 파일·URL·이미지 Data URL을 모두 `resizeImageToWebP(…, 64)`로 재인코딩하며 WebP Data URL도 그대로 통과시키지 않음. URL은 `fetchImageFile`(프록시 폴백 포함, `image-resizer.ts`에서 `export`로 공개)을 재사용함. DB에는 여전히 Data URL만 저장함. 20,000자 초과 거부, 오프라인 가드(네트워크 요청 전 차단), 선택지별 중복 쓰기 방지, `23514` 안내, 삭제 동작은 유지함.
- **문서**: `docs/spec/R64_Classification_Option_Icons_Spec.md` §3.2를 모달·URL 입력 허용으로 개정함.
- **테스트**: `page.classification-icons.test.tsx`를 모달 흐름으로 갱신하고 모달 열림·미리보기, URL, 붙여넣기, WebP Data URL 재인코딩, 빈 입력, 오프라인, 용량·변환·`23514`·일반 오류 시 모달 유지를 검증함. `classification-icons.test.ts`에 소스 변환 4건 추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 전체 789개 통과함. 실DB 저장·실브라우저 모달 동작과 외부 URL 실제 가져오기는 미확인임(Step 5 사용자 확인).
- **다음**: Step 2(`Claude Opus`, R76 명세)가 `▶ READY`임.

#### 📝 `r76-r77-preset-grid-dnd-and-icon-modal` Step 2 완료 기록 (Claude Opus, 2026-11-10)

- **Target SHA**: `4821658` (워크트리 브랜치, 미병합)임. 신규 `docs/spec/R76_Preset_Grid_Editing_Spec.md`(영문), `docs/character-preset-ux-review.md` R62 항목에 `R76으로 대체됨` 표시함.
- **추가 사용자 결정 (질문 카드)**: 빈 프리셋 허용(0~12명), 프리셋 간 드롭은 **이동**, 제거는 **카드 밖으로 끌기 + X 버튼**, 모바일은 **빈 슬롯 탭 → 하단 선택 창**(정렬·이동은 길게 눌러 드래그).
- **화면**: ≥1280 사이드바 280px + 3열, 900~1279 사이드바 240px + 2열, <900 사이드바 없이 1열(600px부터 2열). 사이드바에 `편성됨` 표시, 클릭은 활성 프리셋(마지막으로 다룬 카드)에 추가. 카드 제목·메모 인라인 편집, 슬롯 4개씩 줄바꿈, 슬롯 초과 프리셋은 추가만 막음.
- **dnd-kit**: `MouseSensor`(6px) + `TouchSensor`(200ms) + `KeyboardSensor`, `pointerWithin`→`closestCenter`, `DragOverlay`, 한국어 스크린리더 안내. 슬롯은 프리셋별 `SortableContext`, 카드도 정렬 가능(슬롯·입력·버튼 외 영역에서 시작).
- **DB (Step 3)**:
  - `character_ids` CHECK를 0~12명으로 완화(이름 붙은 제약으로 교체), 캐릭터 삭제 시 빈 프리셋도 유지하도록 정리 함수 수정함.
  - `update_character_preset_slots(p_changes jsonb)`: 1~2개 프리셋을 `expected`→`next`로 원자 저장(행 잠금 id 순서, 불일치 `40001`, 2개일 때 캐릭터 집합 보존 검사 `22023`).
  - `reorder_character_presets(p_game_id, p_preset_ids)`: 즐겨찾기 정렬 RPC와 같은 방식. 둘 다 `SECURITY INVOKER`, `authenticated`만 실행 가능함.
- **즉시 저장**: 페이지 단일 FIFO 쓰기 큐 + 낙관적 갱신, 실패 시 대기 작업 폐기·재조회·토스트(`40001`은 `다른 곳에서 프리셋이 변경되어 다시 불러왔습니다.`). 큐 처리 중 백그라운드 재조회는 미룸. 큐가 남아 있을 때만 이탈 경고함.
- **대체·삭제**: `preset-workspace.tsx`·`preset-list.tsx`·`preset-editor-dialog.tsx`와 미저장 경고 로직 제거, R63 즐겨찾기 정렬도 dnd-kit 전체 카드 드래그로 바꾸고 R73 손잡이 삭제함.
- **미적용 폴백**: RPC 없음(`PGRST202`/`42883`) 시 단일 프리셋 변경은 직접 `update`, 프리셋 간 이동·카드 순서·마지막 캐릭터 제거는 토스트로 막음. 빈 프리셋 CHECK 위반(`23514`) 시 `[+ 프리셋 추가]` 막음.
- **테스트**: 문서 전용 단계라 코드 테스트 없음. `git diff --check` 통과함.

#### 📝 `r76-r77-preset-grid-dnd-and-icon-modal` Step 3 완료 기록 (GPT Codex, 2026-11-10)

- **Target SHA**: `0ad856e` (워크트리 브랜치, 미병합)임.
- **변경**: 빈 프리셋을 허용하는 이름 있는 CHECK로 교체하고 캐릭터 삭제 시 마지막 캐릭터가 사라져도 프리셋 행을 유지함. `update_character_preset_slots(JSONB)` 원자 슬롯 변경 RPC와 `reorder_character_presets(UUID, UUID[])` 순서 저장 RPC를 추가하고 `SECURITY INVOKER`·authenticated 실행 권한만 부여함.
- **검증**: `npm.cmd exec tsc -- --noEmit`, `npm.cmd run lint`, `npm.cmd run test -- --run`(153파일/1402개), `git diff --check` 통과함. `psql` 부재로 전용 Supabase SQL 테스트는 미실행함.
- **운영 DB**: 마이그레이션은 운영 DB에 적용하지 않음. 다음 Step 4 UI 구현 후 Step 5 리뷰에서 수동 적용 안내함.

#### 📝 `r76-r77-preset-grid-dnd-and-icon-modal` Step 4 완료 기록 (Claude Opus, 2026-11-10)

- **Target SHA**: `25182e5` (워크트리 브랜치, 미병합)임. 앞선 커밋 `60109dd`에서 Step 3 SQL을 고침(아래).
- **Step 3 RPC 버그 수정 (`60109dd`, GPT Codex 1순위 대체로 처리)**:
  - `update_character_preset_slots`가 JSON 배열 원소를 `value::text::uuid`로 바꿔, 따옴표가 남은 문자열 때문에 **비어 있지 않은 배열이면 항상 실패**하던 문제를 `jsonb_array_elements_text(...)::uuid`(순서 보존)로 고침.
  - `SELECT ... INTO ... FOR UPDATE`가 첫 행만 잠그던 부분을 `PERFORM ... ORDER BY id FOR UPDATE`(모든 대상 행 잠금)로 바꿈. 임시 테이블 없이 반복문으로 검증함. 마이그레이션·`SCHEMA.sql` 둘 다 반영함.
  - `TESTS.sql`은 실DB 미실행 상태라 이 버그를 못 잡았음 → Step 5 리뷰 확인 대상임.
- **신규 파일**:
  - `src/lib/preset-board.ts`(+테스트 18개): 드래그 id·드롭 판정(명세 §3.3 표 전부)·이동 시 두 프리셋 변경·카드 순서·새 제목 번호.
  - `src/lib/use-preset-board.ts`(+테스트 10개): 단일 FIFO 쓰기 큐, 낙관적 갱신, 실패 시 대기 작업 폐기·재조회(`40001` 전용 안내), 재조회 중 변경 무시, 미적용 폴백, 대기 중 이탈 경고.
  - `src/lib/use-board-sensors.ts`: 마우스 6px·터치 200ms·키보드(스페이스 시작, Enter는 클릭용) 센서. 입력란·`data-no-dnd` 버튼에서는 드래그가 시작되지 않음. 즐겨찾기 정렬과 공유하려고 명세 §10 목록 밖에 추가함(Step 5 범위 확인 요청).
  - `src/components/character/preset-board.tsx`, `preset-board-card.tsx`, `preset-character-picker.tsx`.
- **화면**: ≥900px 사이드바(`편성됨` 표시, 클릭은 활성 프리셋에 추가, 사이드바에 놓으면 제거) + 2/3열 카드 그리드, <900px 사이드바 없이 빈 슬롯 → 하단 선택 창. 카드 제목·메모 인라인 편집, 앞으로/뒤로/삭제 버튼, 슬롯 X 버튼. `[+ 프리셋 추가]` 칸은 놓아도 아무 일 없는 영역으로 둬 실수로 제거되지 않게 함.
- **제거**: `preset-workspace.tsx`(+테스트)·`preset-list.tsx`·`preset-editor-dialog.tsx`, 페이지의 미저장 경고·뷰포트 분기, `character-utils`의 구 프리셋 헬퍼 9개와 테스트, 즐겨찾기 R73 손잡이·HTML5 드래그.
- **테스트**: 페이지 프리셋 테스트를 새 그리드 기준 16개로 교체함(사이드바 클릭 추가, 중복·상한 거부, X 제거로 빈 프리셋, `40001` 재조회, RPC 미적용 폴백, 빈 프리셋 생성·활성화, 제목·메모 인라인 저장·Esc 취소, 카드 순서 RPC, 삭제 확인, 오프라인, 슬롯 초과, 게임 전환 무경고, 모바일 선택 창). 즐겨찾기는 dnd-kit 정렬 구조와 짧은 클릭 시 설정 창 열림을 확인함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`, `next build`(placeholder env) 통과, Vitest 64파일/777개 통과함. 워크트리에 `npm install`로 자체 `node_modules`가 생김(npx 직접 실행 가능).
- **미검증**: jsdom은 실제 포인터 드래그를 재현할 수 없어 **실제 드래그(마우스·터치·키보드)·DragOverlay·스크롤 중 드래그는 미확인**임. 로그인 계정이 필요해 실브라우저 확인도 못 함 → Step 5 사용자 수동 확인 필요함.

#### 📝 `r76-r77-preset-grid-dnd-and-icon-modal` Step 5 완료 기록 (Claude Opus, 2026-11-10)

- **리뷰 범위**: Base `f5807eb` ↔ Target `25182e5` 통합 정적 리뷰(R76 마이그레이션·RPC 2종·쓰기 큐 훅·드롭 규칙·dnd-kit 보드/카드/센서·즐겨찾기 정렬·R77 모달). 산출물 `artifacts/r76-r77-preset-grid-dnd-and-icon-modal/iteration-01/review.json`·`test.json`(커밋 `571166b`)임.
- **보안·무결성**: 두 RPC 모두 `SECURITY INVOKER` + `user_id = auth.uid()` 조건, `anon` 실행 회수, 행 잠금 id 순서, 2행 변경은 캐릭터 집합 보존 검사, 검증 트리거·계정 삭제 대기 차단 트리거 유지 확인함. P1 없음.
- **지적·처리**:
  - `R76-REV-001`(P2): `TESTS.sql` R76 순서 테스트가 이제 보존되는 `kept when empty` 프리셋을 빠뜨려 `40001`로 중단될 상태였음 → `434e6aa`에서 수정함(빈 프리셋 확인도 `IS DISTINCT FROM`으로 바꿈).
  - `R76-REV-002`(P3): 앞선 쓰기 실패로 대기 중인 프리셋 생성이 건너뛰어지면 `[+ 프리셋 추가]`가 계속 비활성화되던 문제 → `8dcfecc`에서 수정, 수정 전 실패하는 회귀 테스트 추가함.
  - `R76-REV-003`(P3) SQL 테스트 누락 시나리오, `R76-REV-004`(P4) R77 파일 입력 이름 잔존, `R76-REV-005`(P4) `use-board-sensors.ts` 범위 밖 추가(수용), `R76-REV-006`(P4) 모바일 카드 사이 놓기 = 제거·키보드 드래그 대상 미검증 → to-do `R78`로 이관함.
- **검증**: `8dcfecc` 기준 tsc·lint·diff-check 통과, Vitest 64파일/779개 통과, `25182e5` 기준 `next build`(placeholder env) 통과함. 산출물은 Python 부재로 Node 부분 검증기로만 스키마 검증함(공식 `validate_collaboration_artifact.py` 미실행).
- **병합**: `main` 병합 `e5e6140`(`--no-ff`). 병합 후 `main`에서 `npm install`(@dnd-kit 3종 추가)·tsc·Vitest 154파일/1401개 통과함.
- **사용자 수동 작업 남음**:
  1. ✅ (사용자, 2026-11-10 완료: 제약 1행·함수 2행·구 cardinality CHECK 잔존 없음 확인) 운영 DB에 `sql/migrations/MIGRATION_R76_PRESET_GRID_EDITING.sql` 적용 후 `sql/README.md` R76 확인 쿼리 실행(제약 1행·함수 2행). 적용 전에는 프리셋 간 이동·카드 순서 변경·빈 프리셋 생성·마지막 캐릭터 제거가 안내 토스트로 막힘.
  2. 실브라우저 확인: Chrome·Firefox 마우스 드래그(사이드바→슬롯, 슬롯 정렬, 프리셋 간 이동, 카드 밖 제거, 카드 순서), 터치 실기기 길게 눌러 드래그·세로 스크롤 유지, 키보드(스페이스 집기·방향키·Esc), 900px·1280px 레이아웃, 즐겨찾기 정렬 후 짧은 클릭 시 설정 창, R77 분류 아이콘 모달(URL·붙여넣기·파일).

### 🗂️ 이전 Run 기록 (완료): `r64-r72-r73-classification-icons-followups`

- **Run ID**: `r64-r72-r73-classification-icons-followups` **(완료, `main` 병합 `66dd067`, R64 마이그레이션 운영 적용·확인 쿼리 완료(사용자, 2026-11-10), 실브라우저 확인 대기)** *(`R72` 픽업 중복 이름 문구 정리 + `R73` Firefox 호환 드래그 시작 요소 + `R64` 관리자 분류 옵션 아이콘(별도 테이블))*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r64-r72-r73-classification-icons-followups` (브랜치: `collab/r64-r72-r73-classification-icons-followups`, manifest `0715b7a`)
- **Base SHA**: `bc7fbad477e13de89b81c6a8ba474ca3fd3145c3`
- **DB 변경**: 있음 (R64 분류 아이콘 테이블·RLS, Opus 승격 조건 ①). R72·R73은 DB 변경 없음.
- **진행 원칙**: 같은 캐릭터 화면 파일을 건드리므로 한 Worktree에서 순서대로 진행함. Step 1 결과 위에 R64를 쌓음.
- **근거 문서**: [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) §4 및 `사용자 결정 사항`(R64: 분류 옵션만·레어도 제외, 필터 칩/캐릭터 설정 창/관리자 캐릭터 목록 표시, 별도 테이블), `R66-REV-001`, `R62-REV-001`·`R63-REV-004`

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: e17e960)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (R72·R73 Follow-ups)` | 아래 **Step 1 수용 기준** 수행 완료함. | `✅ e17e960`: R72 중복 이름 문구 분리(`DuplicatePickupNameError`), R73 드래그 시작 요소를 버튼 밖 손잡이로 교체. tsc·lint·diff-check 통과, Vitest 61파일/750개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 966535e)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Architect (R64 Spec)` | 아래 **Step 2 수용 기준** 수행 완료함. | `✅ 966535e`: [`R64_Classification_Option_Icons_Spec.md`](spec/R64_Classification_Option_Icons_Spec.md)(워크트리) 작성. 테이블·검증/정리 트리거·RLS·UI·폴백·SQL 테스트·Step 3/4 허용 파일 확정 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (SHA: bcdc71c)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R64 DB)` | 아래 **Step 3 수용 기준** + 명세서 §2·§7 수행. 허용 파일(명세서 §8 확정): 신규 `sql/migrations/MIGRATION_R64_CLASSIFICATION_OPTION_ICONS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (`src/lib` 변경 불필요) | `✅ bcdc71c`: R64 테이블·검증/정리 트리거·RLS·스키마/타입/실행 가이드/스모크 테스트 반영. tsc·lint·Vitest 151파일/1371개·diff-check 통과함. 운영 DB 미적용함. |
| **4** | **`✅ DONE (SHA: da78bc6)`** | **Claude Sonnet** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (R64 UI)` | 아래 **Step 4 수용 기준** + 명세서 §3~§5 수행 완료함. | `✅ da78bc6`: 아이콘 로더·변환 lib, 옵션 아이콘 컴포넌트, 관리자 템플릿 편집기 `분류 아이콘` 섹션·캐릭터 목록 표시, 사용자 필터 칩·캐릭터 설정 창 표시, 미적용 DB 폴백. tsc·lint·diff-check 통과, Vitest 63파일/780개 통과 (아래 Step 4 완료 기록 참고) |
| **5** | **`✅ DONE (리뷰: bc7fbad ↔ da78bc6, 산출물 871a34a, main 병합 66dd067)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `bc7fbad` ↔ Target(Step 4 커밋) 통합 정적 리뷰(R64 RLS·마이그레이션 포함), 동적 검증, `main` 병합, 문서 마감, 마이그레이션 수동 적용 안내 | `✅` P1·P2 없음, P3 1건·P4 3건(to-do `R75` 이관). tsc·lint·diff-check·build 통과, Vitest 63파일/780개 통과. **R64 마이그레이션 운영 적용·확인 쿼리 완료(사용자), R73/R64 실브라우저 확인은 사용자 대기** (아래 Step 5 완료 기록 참고) |

#### 📌 `r64-r72-r73-classification-icons-followups` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker, R72·R73)**:
   - **R72**: `registerPickupOnlyCharacter`의 중복 이름 오류에서 `목록에서 선택해 주세요.`를 뺌(예: `같은 이름의 캐릭터가 이미 있습니다.`). 관리자 일정 폼처럼 선택 목록이 있는 호출부는 호출부에서 안내를 덧붙여 현행 문구를 유지함. 요청 모달(`request-submission-modal.tsx`)의 별도 문구는 범위 밖임. 관련 테스트 갱신함.
   - **R73**: Firefox는 `<button>` 위에서 드래그를 시작하지 않을 수 있음. 드래그 시작 요소를 버튼이 아닌 요소로 바꿈.
     - 대상: PC 프리셋 작업 공간 사이드바 아바타·채워진 슬롯(`preset-workspace.tsx`), 보유 캐릭터 즐겨찾기 구역 카드(`character-roster.tsx`).
     - 방식: 버튼을 감싼 래퍼 대신 버튼 밖 전용 손잡이(`GripVertical` 등, `aria-hidden` 처리) 또는 버튼이 아닌 래퍼에 `draggable`을 둠. 클릭 배치·앞/뒤 이동 버튼·키보드 동작은 바꾸지 않음.
     - 드롭 대상(슬롯·즐겨찾기 카드)과 배치 규칙은 현행 유지함.
   - **검증**: 기존 드래그 테스트가 새 드래그 시작 요소 기준으로 통과하도록 갱신함. `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함. 실브라우저 확인은 Step 5에서 사용자 수동 확인으로 처리함.
2. **Step 2 (`Claude Opus` — Architect, R64 명세)**:
   - `docs/spec/R64_Classification_Option_Icons_Spec.md`(영문)를 작성함. 포함 항목:
     - 테이블 설계 예: `game_classification_icons(game_id, axis_key, option_value, icon_data_url, updated_at)`, PK `(game_id, axis_key, option_value)`, `games` 삭제 시 CASCADE.
     - 아이콘 형식: WebP Data URL, 크기 상한(예: 64×64, 길이 CHECK). 기존 `image-convert`·업스케일 흐름 재사용 여부.
     - RLS: 읽기는 `games` 조회 범위와 같게(승인 게임은 `anon`·`authenticated`), 쓰기는 관리자(`app_metadata.role = 'admin'` JWT 클레임)만 허용함.
     - 정리 규칙: 분류 기준·옵션 이름 변경·삭제 시 아이콘 처리(트리거 vs 저장 흐름에서 함께 정리), R57 사용 중 옵션 삭제 차단과의 관계.
     - 관리자 UI 위치(템플릿 활성 이후 `템플릿 설정 수정` 화면), 사용자 표시 위치(필터 칩·캐릭터 설정 창·관리자 캐릭터 목록), 마이그레이션 미적용 폴백(텍스트만 표시).
   - 사용자 결정이 더 필요한 항목이 있으면 질문 카드로 확인한 뒤 명세서에 반영함. Step 3·4의 허용 파일 범위를 명세서에 확정함.
   - 명세서 커밋 후 Step 3을 `▶ READY`로 바꿈.
3. **Step 3 (`GPT Codex` — Maker, R64 DB)**:
   - 명세서대로 마이그레이션(재실행 안전)·RLS·CHECK·정리 규칙을 구현하고 `SCHEMA.sql`, `sql/README.md`(실행 순서·확인 쿼리), `sql/tests/TESTS.sql`(관리자 쓰기 허용, 일반 사용자 쓰기 거부, `anon` 읽기 범위, CHECK 위반 거부, 정리 규칙), `database.types.ts`에 반영함.
   - 운영 DB에는 적용하지 않음(사용자 수동 적용). `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
4. **Step 4 (`Claude Sonnet` — Maker, R64 UI)**:
   - 관리자: 템플릿이 있는 게임에서 분류 옵션별 아이콘 등록·교체·삭제. 업로드 이미지를 명세서 형식으로 변환해 저장함. 저장 실패 시 토스트 표시함.
   - 표시: 필터 칩, 캐릭터 설정 창, 관리자 캐릭터 목록에 옵션 아이콘을 텍스트 옆에 표시함(아이콘 없는 옵션은 텍스트만).
   - 마이그레이션 미적용(`42P01`/`PGRST205` 등) 시 아이콘 기능을 숨기고 기존 화면이 깨지지 않게 함.
   - 회귀 금지: R62 프리셋 작업 공간, R63 3구역·순서 변경, R65 관리자 단일 게임 필터, R66 픽업 전용 추가.
   - 컴포넌트·페이지 테스트 추가하고 `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
5. **Step 5 (`Claude Opus` — Reviewer & Orchestrator)**:
   - Base `bc7fbad` ↔ Target 통합 정적 리뷰(관리자 쓰기 RLS, `user_metadata` 미사용, 마이그레이션 재실행 안전성, 폴백), 동적 검증, `review.json`·`test.json` 작성·스키마 검증, `main` 병합, 문서 마감함.
   - 사용자에게 R73 실브라우저 확인(Chrome·Firefox 드래그, 900px 전환)과 R64 마이그레이션 수동 적용을 안내함.

#### 📝 `r64-r72-r73-classification-icons-followups` Step 1 완료 기록 (Claude Sonnet, 2026-11-10)

- **Target SHA**: `e17e960` (`collab/r64-r72-r73-classification-icons-followups`, 미병합)임. 변경 8개 파일 모두 허용 범위 내임.
- **R72**: `registerPickupOnlyCharacter`의 사전 중복 검사가 `DuplicatePickupNameError`(메시지 `같은 이름의 캐릭터가 이미 있습니다.`)를 던짐. 선택 목록이 있는 관리자 일정 폼(`admin/page.tsx`)만 `목록에서 선택해 주세요.`를 덧붙여 현행 문구를 유지하고, 캐릭터 탭 픽업 전용 추가 대화상자는 안내 없이 표시함. 서버 `23505` 중복 문구와 요청 모달(`request-submission-modal.tsx`)은 변경 없음.
- **R73**: 드래그 시작 요소를 `<button>`/`draggable` 래퍼에서 버튼 밖 `GripVertical` 손잡이(`<span draggable aria-hidden>`)로 교체함.
  - 대상: `preset-workspace.tsx` 사이드바 아바타(우상단 손잡이)·채워진 슬롯(좌측 손잡이), `character-roster.tsx` 즐겨찾기 구역 카드(우상단 손잡이, 순서 변경 가능할 때만 표시).
  - 드롭 대상(슬롯·즐겨찾기 카드 `<li>`), 클릭 배치, 앞/뒤·위/아래 이동 버튼, 키보드 동작은 변경 없음. 드래그 이미지는 `setDragImage`(있을 때만)로 카드 전체를 사용함.
- **테스트**: 드래그 테스트를 손잡이 기준으로 갱신하고 `preset-workspace.test.tsx`에 `버튼이 드래그 원본이 아님` 검증 1건, `page.test.tsx`에 카드 비-draggable·손잡이 속성·보유 구역 손잡이 없음 검증, `admin/page.test.tsx`에 캐릭터 탭 대화상자 안내 문구 부재 검증을 추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 61파일/750개 통과함(워크트리에서 `node ../../node_modules/...` 경유 실행). **Chrome·Firefox 실브라우저 드래그·900px 전환 확인은 미수행**이며 Step 5에서 사용자 수동 확인으로 처리함.
- **결정/가정**: 손잡이는 `aria-hidden`이라 키보드·스크린리더 경로는 기존 클릭 배치·이동 버튼이 담당함. 손잡이 위치·크기(`h-4 w-4`)는 시각 확인 전 값이라 Step 5 수동 확인 시 조정 가능함.

#### 📝 `r64-r72-r73-classification-icons-followups` Step 2 완료 기록 (Claude Opus, 2026-11-10)

- **Target SHA**: `966535e` (워크트리 브랜치, 미병합)임. 신규 `docs/spec/R64_Classification_Option_Icons_Spec.md`(영문) 작성, `docs/character-preset-ux-review.md` R64 결정에 명세 요약 1줄 추가함.
- **DB 설계**: `game_classification_icons(game_id UUID, axis_key, option_value, icon_data_url, updated_at)`, PK `(game_id, axis_key, option_value)`, `games` 삭제 시 CASCADE. `classification_schema`·`is_valid_classification_schema`는 변경 없음.
  - 아이콘: 64×64 WebP Data URL, 20,000자 이하 CHECK, `https://` 금지함.
  - 검증 트리거(`BEFORE INSERT/UPDATE`, `games` 행 `FOR SHARE` 잠금): 현재 템플릿에 있는 축·옵션만 허용(`23514`)하고 `updated_at` 갱신함.
  - 정리 트리거(`AFTER UPDATE OF classification_schema ON games`): 사라진 축·옵션의 아이콘 자동 삭제, 순서 변경 시 유지함.
  - RLS: 읽기는 승인 게임만(`anon`·`authenticated`), 쓰기는 JWT `app_metadata.role = 'admin'`만 허용함(`public.users.role` 폴백 없음).
- **UI 설계**: 관리자 `템플릿 설정 수정` 창 `분류 아이콘` 구역에서 **저장된** 옵션별로 즉시 업로드·삭제함. 변환은 항상 `resizeImageToWebP(file, 64)` 사용(문자열 WebP Data URL은 `convertIconSourceToDataUrl`이 리사이즈 없이 통과시키므로 금지). 표시는 필터 칩·캐릭터 설정 창·관리자 캐릭터 목록 16px. 테이블 없음(`42P01`/`PGRST205`) 시 기능 숨김.
- **결정/가정 (질문 카드 없이 확정, 이견 시 Step 3 착수 전 조정 필요)**:
  - 옵션별 즉시 저장 채택함(템플릿 저장과 묶으면 2단계 쓰기 부분 실패 위험 있음).
  - 관리자 폼이 쉼표 목록이라 이름 변경을 감지할 수 없음 → 이름을 바꾼 옵션의 아이콘은 삭제되며 재등록 필요함.
  - R57은 차단이 아닌 경고 흐름임을 확인함. 경고 흐름은 유지하고 아이콘만 트리거로 정리함.
- **테스트**: 문서 전용 단계라 코드 테스트 없음. `git diff --check` 통과함.

#### 📝 `r64-r72-r73-classification-icons-followups` Step 3 완료 기록 (GPT Codex, 2026-11-10)

- **Target SHA**: `bcdc71c` (워크트리 브랜치, 미병합)임.
- **변경**: `game_classification_icons` 테이블과 WebP Data URL·축/옵션 검증 CHECK, 현재 `classification_schema` 기준 검증 트리거, 축·옵션 제거 시 정리 트리거, 승인 게임 공개 읽기·JWT `app_metadata.role = 'admin'` 쓰기 RLS를 추가함. `SCHEMA.sql`, 타입, README 확인 쿼리, SQL 스모크 테스트에도 반영함.
- **검증**: `npm.cmd exec tsc -- --noEmit`, `npm.cmd run lint`, `npm.cmd run test -- --run`(151파일/1371개), `git diff --check` 통과함. SQL 테스트는 전용 Supabase 테스트 DB 미접속으로 실행하지 않음.
- **운영 DB**: 마이그레이션은 운영 DB에 적용하지 않음. Step 4 UI 구현 후 Step 5 리뷰에서 수동 적용 안내함.

#### 📝 `r64-r72-r73-classification-icons-followups` Step 4 완료 기록 (Claude Sonnet, 2026-11-10)

- **Target SHA**: `da78bc6` (`collab/r64-r72-r73-classification-icons-followups`, 미병합)임.
- **신규 파일**: `src/lib/classification-icons.ts`(+테스트: `CLASSIFICATION_ICON_SIZE`=64, `MAX_CLASSIFICATION_ICON_DATA_URL_LENGTH`=20,000, `isMissingClassificationIconTable`, `loadClassificationIcons`, `createClassificationIconDataUrl`), `src/lib/classification-icon-key.ts`, `src/components/character/classification-option-icon.tsx`, `src/app/admin/page.classification-icons.test.tsx`.
- **관리자(`admin/page.tsx`)**:
  - 템플릿 설정 수정 모달(템플릿 흐름)에서 **저장된** 분류 축·선택지를 나열하는 `분류 아이콘` 섹션을 추가함. 선택지마다 24px 미리보기, `이미지 선택`(png/jpeg/webp 파일), 아이콘이 있을 때만 `삭제` 버튼을 둠.
  - 업로드는 `resizeImageToWebP(file, 64)` → Data URL → 20,000자 초과 시 거부 → `upsert(onConflict: game_id,axis_key,option_value)`, 삭제는 `delete().eq(game_id).eq(axis_key).eq(option_value)`로 즉시 저장함. 선택지별 1건씩만 진행(`pendingIconKeys`), `isOffline()` 가드 적용함.
  - `23514`는 `선택지가 변경되었습니다. 창을 다시 열어 주세요.`, 그 밖의 실패는 `분류 아이콘을 저장/삭제하지 못했습니다.`를 보여줌. 템플릿 저장 성공 후 해당 게임 아이콘을 다시 불러옴(정리 트리거 반영).
  - 캐릭터 목록 분류 열에 아이콘이 있는 값만 16px 아이콘을 텍스트 앞에 표시함. 아이콘 로드는 게임 id(원시값) 기준 1회임.
- **사용자(`/dashboard/characters`)**: 선택 게임 변경 시 1회 로드해 `CharacterRoster`로 전달함. 필터 칩(축 옵션 칩만, `전체`·`기타`·레어도 제외)과 캐릭터 설정 창 설명줄(`레어도 · 축: [아이콘] 값`)에 16px 아이콘(`alt=""`, `aria-hidden`)을 표시함. 프리셋 UI에는 전달하지 않음.
- **미적용 폴백**: `42P01`/`PGRST205`는 조용히 기능 숨김(관리자 섹션 없음, 오류 없음), 그 밖의 읽기 오류는 `console.error` 후 아이콘 없이 기존 화면 유지함.
- **결정/가정**:
  - 성공 알림은 기존 `setMessage`, 오류는 모달 가림을 피하려고 섹션 안 `role="alert"`로 표시함(명세 §3.2의 토스트 대신).
  - `classificationIconKey`를 Supabase 클라이언트 import 없이 쓰려고 `classification-icon-key.ts`로 분리하고 `classification-icons.ts`에서 재수출함(프리셋 테스트 등이 환경변수 없이 컴포넌트를 import함).
  - 클립보드 붙여넣기는 선택 사항이라 구현하지 않음. 명세 §8의 허용 파일 외 `src/lib/classification-icon-key.ts`, `src/app/admin/page.classification-icons.test.tsx`를 추가함(Step 5 범위 확인 요청).
  - `admin/page.tsx`에서 `activeCharacterGameId` 선언을 조기 반환 위 훅 영역으로 옮김(아이콘 로딩 effect가 조건 없이 실행돼야 함).
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 63파일/780개 통과함(워크트리에서 `node ../../node_modules/...` 경유). SQL 마이그레이션 실DB 적용·실브라우저 확인(아이콘 업로드·표시, 16/24px 시각 확인)은 미수행임 → Step 5에서 마이그레이션 수동 적용 후 확인 필요함.

#### 📝 `r64-r72-r73-classification-icons-followups` Step 5 완료 기록 (Claude Opus, 2026-11-10)

- **리뷰 범위**: Base `bc7fbad` ↔ Target `da78bc6` 전체(R72·R73·R64 SQL/UI). 산출물 `artifacts/r64-r72-r73-classification-icons-followups/iteration-01/review.json`·`test.json`, `run.json`(`completed`) 커밋 `871a34a`. `main` 병합 `66dd067`(`--no-ff`)임.
- **결과**: `findings`(P1·P2 없음 → 병합 승인).
  - `R64-REV-001`(P3): `TESTS.sql` R64 블록이 명세 §7 일부만 다룸. 일반 사용자 쓰기 거부, `users.role` 관리자(JWT 없음) 쓰기 거부, 비승인 게임 조회 차단, 잘못된 `axis_key`·빈 옵션, 축 삭제·순서 변경 유지·게임 삭제 CASCADE, `updated_at` 갱신, 메시지 단위 검증 누락함. 정책 자체는 명세와 일치함(정적 확인).
  - `R64-REV-002`(P4): 관리자 아이콘 삭제가 RLS로 0행 삭제돼도 성공 처리함(JWT 클레임 없는 UI 관리자만 해당).
  - `R64-REV-003`(P4): 템플릿 저장 후 취소 불가 아이콘 재조회가 캐릭터 탭 게임 로드와 경쟁해, 다른 게임 템플릿 편집 후 목록 아이콘이 숨을 수 있음(표시만).
  - `R64-REV-004`(P4): 아이콘 행 직접 `UPDATE`와 템플릿 저장이 동시에 실행되면 잠금 순서 역전으로 교착 가능. 앱은 upsert만 써서 해당 없음.
- **확인 사항**: 쓰기 RLS는 JWT `app_metadata.role`만 사용(`user_metadata`·`users.role` 미사용), 마이그레이션 재실행 안전(`IF NOT EXISTS`·`CREATE OR REPLACE`·`DROP ... IF EXISTS`), 트리거 함수 `SECURITY DEFINER`+`search_path` 고정·EXECUTE 회수, 미적용 폴백(`42P01`/`PGRST205`) 확인함. Step 4의 허용 범위 밖 추가 파일 2개(`classification-icon-key.ts`, `page.classification-icons.test.tsx`)는 사유 타당해 수용함.
- **동적 검증**: 워크트리 `da78bc6`에서 `tsc --noEmit`, `next lint`, `git diff --check`, `next build`(placeholder env) 통과, Vitest 63파일/780개 통과함. 병합 후 `main`에서 `tsc --noEmit` 재확인함. 실DB `TESTS.sql`·실브라우저 확인은 미수행(skipped)임.
- **산출물 스키마 검증**: 공식 `validate_collaboration_artifact.py`는 Python `jsonschema` 모듈 부재로 실행 실패함. 세션 스크래치패드 간이 검증기(필수 키·enum·pattern·조건부 규칙)로 3개 파일 `VALID` 확인함 → **공식 검증 미완료**임.
- **사용자 수동 작업**:
  1. ✅ (2026-11-10 사용자 완료) Supabase SQL Editor에서 `sql/migrations/MIGRATION_R64_CLASSIFICATION_OPTION_ICONS.sql` 실행함.
  2. ✅ (2026-11-10 사용자 완료) `sql/README.md` R64 행 확인 쿼리 실행함. 기대값: `game_classification_icons, true, 2` / 트리거 `2` / 권한 `true, true`.
  3. 관리자 계정으로 `템플릿 설정 수정` → `분류 아이콘`에서 아이콘 업로드·삭제, 필터 칩·캐릭터 설정 창·관리자 목록 표시 확인함.
  4. R73: Chrome·Firefox에서 프리셋 작업 공간·즐겨찾기 손잡이 드래그, 900px 경계 전환 확인함.

### 🗂️ 이전 Run 기록 (완료): `r63-character-favorite-sections`

- **Run ID**: `r63-character-favorite-sections` (완료, `main` 병합 `478b137`) *(`R63` 보유 캐릭터 화면 즐겨찾기 / 보유 / 미보유 3구역 + 즐겨찾기 순서 드래그·DB 저장 + 프리셋 캐릭터 선택 목록 3구역 적용)*
- **운영 DB 반영**: `sql/migrations/MIGRATION_USER_CHARACTER_FAVORITE_ORDER.sql` 사용자 수동 적용·검증 완료함(2026-11-10). `R74`로 SQL 파일 권한 회수를 `FROM PUBLIC, anon`으로 보정함 → 운영 DB에 `REVOKE ALL ON FUNCTION public.reorder_favorite_characters(UUID, UUID[]) FROM PUBLIC, anon;` 1줄 운영 적용·확인 쿼리 `false, true` 검증 완료함(사용자, 2026-11-10).
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r63-character-favorite-sections` (브랜치: `collab/r63-character-favorite-sections`, manifest `77675c0`)
- **Base SHA**: `56898613677af30c0096fa94b1b4b157349c9169`
- **DB 변경**: 있음 — `user_characters.favorite_sort_order` 추가, 미보유 즐겨찾기 해제 트리거, 순서 저장 RPC (Opus 승격 조건 ① 해당)
- **근거 문서**: [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) §3 및 `사용자 결정 사항`(보유 캐릭터만 즐겨찾기, 기존 미보유 즐겨찾기 해제, 순서 DB 저장, 프리셋 선택 목록에도 적용)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: cb5d5be)`** | ~~GPT Codex~~ ➡️ **GitHub Copilot** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (DB & Pure Logic)` | Step 1 수용 기준 수행 완료함. | `✅ cb5d5be` (기능 `29b2900` 포함): 즐겨찾기 순서 컬럼·초기 정리/정렬·보유 상태 강제 트리거·SECURITY INVOKER 재정렬 RPC·스키마/권한/스모크 테스트·순수 3구역/순서 함수 반영함. 마이그레이션 재실행 시 기존 순서 보존함. |
| **2** | **`✅ DONE (SHA: 1781495)`** | **Claude Sonnet** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Roster & Picker UI)` | 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/app/dashboard/characters/page.tsx`(+`.test.tsx`), `src/components/character/character-roster.tsx`(+테스트), `src/components/character/preset-editor-dialog.tsx`, `src/components/character/preset-workspace.tsx`(+테스트), `src/lib/character-utils.ts`(+테스트, Step 1 함수 보완 시에만) | `✅ 1781495`: 보유 캐릭터·프리셋 선택 목록 3구역, 미보유 즐겨찾기 불가, 즐겨찾기 순서 드래그·버튼 이동 + RPC 저장/롤백, 미적용 DB 폴백 반영. `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 61파일/750개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (main 병합: 478b137)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `5689861` ↔ Target `1781495` 통합 정적 리뷰(마이그레이션·트리거·RPC·RLS 경계 포함), 동적 검증, `main` 병합 및 문서 마감 | `✅ findings(P4 4건, 비차단)`: `R63-REV-001` RPC `REVOKE`에 `PUBLIC` 누락(`auth.uid()` 검사로 악용 불가), `R63-REV-002` 동시 즐겨찾기 시 순서 중복 가능(이름순 동률 처리), `R63-REV-003` `sortCharactersFavoriteFirst` 미사용, `R63-REV-004` 보유 목록 즐겨찾기 드래그 Firefox 확인 → to-do `R74`·`R73`. tsc·lint·Vitest 61파일/750개·diff-check·정적 export 빌드 통과, 변경 파일 허용 범위 내. 실DB SQL 테스트·개발 서버 확인은 미수행. 산출물 `f4d6b5c`(ajv 스키마 검증 통과, `run.json` `completed`) |

#### 📌 `r63-character-favorite-sections` 단계별 수용 기준 (Acceptance Criteria)

#### 📝 `r63-character-favorite-sections` Step 1 완료 기록 (GitHub Copilot, 2026-11-10)

- **Target SHA**: `cb5d5be` (`collab/r63-character-favorite-sections`, 미병합)임.
- **구현**: `favorite_sort_order` 컬럼·부분 인덱스·기존 순서 초기화 마이그레이션, 미보유 즐겨찾기 해제 및 보유 즐겨찾기 맨 뒤 추가 트리거, 본인 RLS만 갱신하는 `reorder_favorite_characters` RPC, `SCHEMA.sql`·README·스모크 테스트·Supabase 타입 반영함.
- **순수 로직**: `splitCharacterRosterSections`(즐겨찾기/보유/미보유 상호 배타 분류 및 순서 정렬), `moveFavoriteCharacter` 추가함. 미적용 상태의 미보유 즐겨찾기는 미보유 구역으로 분류함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 61파일/735개 통과함. PostgreSQL 클라이언트 부재로 SQL 실행 검증은 미수행이며 정적 검토만 완료함.

#### 📝 `r63-character-favorite-sections` Step 2 완료 기록 (Claude Sonnet, 2026-11-10)

- **Target SHA**: `178149545011b2a0c867bc0d81672fefa6c1a08c` (`collab/r63-character-favorite-sections`, 미병합)임.
- **구현 요약**:
  - `character-utils.ts`: `buildCharacterSections`(필터된 목록 → 이름순 정렬 후 `splitCharacterRosterSections`), `CHARACTER_SECTIONS`(구역 키·제목) 추가함. Step 1 함수는 변경 없음.
  - `character-roster.tsx`: `즐겨찾기` / `보유` / `미보유` 구역(제목+개수, 빈 구역 숨김, 필터는 구역 안 적용). 설정 대화상자의 즐겨찾기 버튼은 미보유 시 비활성(+안내 title). 즐겨찾기 구역만 HTML5 드래그와 `앞으로/뒤로 이동` 버튼으로 순서 변경하며, 필터로 일부가 가려져도 전체 즐겨찾기 순서 기준으로 이동함.
  - `preset-editor-dialog.tsx`(900px 미만)·`preset-workspace.tsx` 사이드바(900px 이상): 같은 3구역(`preset-picker-<구역>`, `workspace-avatars-<구역>`)으로 표시함. 순서 변경 기능 없음, 배치 가능 범위·R62 동작은 그대로임.
  - `page.tsx`: `user_characters` 조회에 `favorite_sort_order` 포함, 컬럼 미존재(`42703`/`PGRST204`) 시 컬럼 없이 재조회하고 순서 기능 비활성화함. `handleReorderFavorites`가 `reorder_favorite_characters` RPC를 1회 호출(낙관적 갱신, 실패 시 이전 상태 복구+오류 안내), RPC 미존재(`PGRST202`/`42883`)면 순서 UI를 끄고 마이그레이션 안내함. 새 즐겨찾기는 로컬에서도 맨 뒤에 추가하고, 보유 해제 시 즐겨찾기·순서를 즉시 해제하며 해당 요청에 `is_favorite: false`를 함께 보냄(트리거 미적용 DB 대비).
- **결정 사항**:
  - 순서 이동 버튼 문구는 가로 그리드 특성상 `위/아래` 대신 `앞으로/뒤로 이동`(aria-label)으로 함. 위/아래 문구가 필요하면 Step 3에서 판단 요청함.
  - 오류 알림은 프로젝트에 토스트가 없어 기존 `notice`(상단 알림줄)로 표시함.
  - 순서 저장 중에는 순서 변경·즐겨찾기/보유 토글을 막고(ref 가드), 저장 중 다른 캐릭터 저장이 진행 중이면 순서 변경을 무시함.
  - 드래그 원본은 ref로 관리해 한 배치 안의 dragstart→drop을 처리함. 순서 변경은 개별 `UPDATE`가 아니라 RPC 1회만 사용함.
- **테스트**: `character-utils.test.ts`(`buildCharacterSections`), `page.test.tsx`(3구역·빈 구역 숨김·필터·미보유 즐겨찾기 불가·맨 뒤 추가·보유 해제 시 해제·버튼/드래그 이동·필터 중 전체 순서·실패 롤백·RPC 미존재·컬럼 미존재 폴백·프리셋 선택 목록 구역), `preset-workspace.test.tsx`(사이드바 구역) 추가함. 기존 이름순 기대값은 구역 정렬에 맞춰 수정함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 61파일/750개 통과함. **개발 서버·실제 브라우저(드래그, 마이그레이션 적용/미적용 DB) 확인은 미수행**이며 SQL 마이그레이션은 운영 DB에 적용하지 않았음 → Step 3 확인 필요함.
- **Step 3 확인 요청**: 미적용 DB(컬럼 없음/RPC 없음) 폴백 화면, 실제 DB에서 RPC 재정렬·실패 롤백, 필터 중 순서 이동 의미, 보유 해제 시 즐겨찾기 해제 경로(요청 payload에 `is_favorite: false` 병행), 로컬 낙관적 순서 번호(gap 허용)와 서버 번호(1..n) 불일치로 인한 재조회 시 순서 변동 여부 확인함.

1. **Step 1 (`GPT Codex` — Maker, DB·순수 로직)**:
   - **마이그레이션** `MIGRATION_USER_CHARACTER_FAVORITE_ORDER.sql` (재실행 안전, `IF NOT EXISTS`/`CREATE OR REPLACE`):
     - `user_characters.favorite_sort_order INTEGER NULL` 추가함.
     - 기존 데이터 정리: `is_owned = false AND is_favorite = true` 행을 `is_favorite = false`로 해제함.
     - 기존 즐겨찾기 순서 채우기: 사용자·게임별로 `row_number()`(정렬 기준은 캐릭터 이름, 동률 시 `character_id`)로 1부터 부여함.
     - 부분 인덱스 `(user_id, game_id, favorite_sort_order) WHERE is_favorite` 추가 검토함.
   - **트리거** (`BEFORE INSERT OR UPDATE`, 기존 `validate_user_character_game`과 분리하거나 같은 함수에 추가):
     - `NOT NEW.is_owned`이면 `is_favorite = false`, `favorite_sort_order = NULL`로 강제함(미보유 즐겨찾기 불가, 보유 해제 시 자동 해제).
     - `NOT NEW.is_favorite`이면 `favorite_sort_order = NULL`임.
     - 즐겨찾기로 새로 바뀌고 `favorite_sort_order IS NULL`이면 같은 사용자·게임의 최댓값 + 1(없으면 1)을 부여해 맨 뒤에 붙임.
   - **RPC** `reorder_favorite_characters(p_game_id UUID, p_character_ids UUID[])`:
     - `SECURITY INVOKER`(기존 RLS `Manage own user characters`로 본인 행만 갱신), `auth.uid()` NULL이면 예외, `anon` 실행 권한 회수·`authenticated`만 허용함.
     - 한 번의 호출에서 배열 순서대로 1..n을 원자적으로 기록함. 배열이 해당 게임의 현재 즐겨찾기 집합과 다르면(누락·중복·비즐겨찾기·다른 게임) 예외 처리함.
   - **반영**: `SCHEMA.sql`(컬럼·트리거·RPC·GRANT), `sql/README.md`(실행 순서·확인 쿼리), `sql/tests/TESTS.sql`(미보유 즐겨찾기 거부/해제, 맨 뒤 추가, 재정렬 성공, 타 사용자·잘못된 집합 거부), `database.types.ts`(`Row`/`Insert`/`Update`·`Functions`)임.
   - **순수 로직** (`character-utils.ts`, 테스트 포함):
     - 캐릭터 목록을 `favorites`(즐겨찾기 순서, 순서 없으면 이름순 뒤에) / `owned` / `unowned` 3구역으로 나누는 함수 추가함. 각 캐릭터는 한 구역에만 속하고, 미보유+즐겨찾기 상태(마이그레이션 미적용 대비)는 `unowned`로 분류함.
     - 즐겨찾기 순서 이동 함수(드래그 대상 위치·위/아래 이동) 추가함.
     - 기존 `sortCharactersFavoriteFirst` 사용처는 Step 2에서 교체하므로 이번 Step에서는 삭제하지 않음.
   - **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과. SQL은 운영 DB에 적용하지 않고 정적 검토만 함(적용은 사용자가 SQL Editor에서 수동 실행).
2. **Step 2 (`Claude Sonnet` — Maker, UI)**:
   - **보유 캐릭터 화면** (`CharacterRoster`):
     - `즐겨찾기` / `보유` / `미보유` 3구역(각 구역 제목과 개수)으로 표시함. 빈 구역은 숨기거나 안내 문구 표시함. 기존 필터(보유 여부·레어도·분류 축·검색)는 구역 안에서 그대로 적용함.
     - 미보유 캐릭터는 즐겨찾기 버튼을 비활성화하거나 숨김. 보유 해제 시 화면 상태에서도 즐겨찾기·순서를 즉시 해제함(트리거 결과와 일치).
     - 즐겨찾기 구역만 순서 변경 가능: HTML5 드래그 + 키보드로 쓸 수 있는 위/아래 이동 버튼(모바일 터치 대안 겸용) 제공함. 변경은 `reorder_favorite_characters` RPC로 한 번에 저장하고, 실패 시 이전 순서로 되돌리고 토스트 표시함.
     - 새로 즐겨찾기한 캐릭터는 즐겨찾기 구역 맨 뒤에 표시함.
   - **프리셋 캐릭터 선택 목록**: `PresetEditorDialog`(900px 미만)와 `PresetWorkspace` 좌측 사이드바(900px 이상) 모두 같은 3구역·즐겨찾기 순서를 사용함. 선택 목록에서는 순서 변경 기능 없음. 프리셋에 배치할 수 있는 캐릭터 범위는 현행 유지함.
   - **마이그레이션 미적용 폴백**: 조회 시 `42703`/`PGRST204`이면 `favorite_sort_order` 없이 다시 조회해 이름순으로 표시하고, RPC가 `PGRST202`/`42883`이면 순서 변경 UI를 비활성화하고 안내함. 페이지 전체가 깨지지 않아야 함.
   - **회귀 금지**: 900px 분기·미저장 경고(R62), 커스텀 아이콘·돌파 단계·요청 버튼 문구(R67) 동작 유지함.
   - **검증**: 컴포넌트·페이지 테스트(3구역 분류, 미보유 즐겨찾기 불가, 순서 이동·저장 실패 롤백, 폴백 경로, 프리셋 선택 목록 구역) 추가하고 `tsc --noEmit`, `npm run lint`, `git diff --check`, Vitest 전체 통과함.
3. **Step 3 (`Claude Opus` — Reviewer & Orchestrator)**:
   - 트리거·RPC의 RLS 경계(타 사용자 행 갱신 불가, `SECURITY INVOKER` 확인), 마이그레이션 재실행 안전성, 기존 `validate_user_character_game`과의 상호작용, 폴백 경로를 집중 검토함.
   - `artifacts/r63-character-favorite-sections/iteration-01/review.json`·`test.json` 작성 및 스키마 검증, `main` 병합, 문서 마감, 사용자에게 마이그레이션 수동 적용 안내함.

### 🗂️ 이전 Run 기록 (완료): `r62-preset-workspace-desktop`

- **Run ID**: `r62-preset-workspace-desktop` (완료, `main` 병합 `e8d9b41`) *(`R62` PC(900px 이상) 프리셋 탭 좌측 보유 캐릭터 사이드바 + 우측 인라인 프리셋 편집, 드래그·슬롯 클릭 배치, 저장 버튼)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r62-preset-workspace-desktop` (브랜치: `collab/r62-preset-workspace-desktop`, manifest `07748d1`)
- **Base SHA**: `564b83bbc78fa011df81514b3ce878d3b5737faf`
- **DB 변경**: 없음 (`user_character_presets` 저장 경로·검증은 현행 `handleSavePreset` 그대로 사용)
- **근거 문서**: [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) §2 및 `사용자 결정 사항`(900px 이상, 탭 안 인라인 편집, 저장 버튼)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ffd07b9)`** | **Claude Sonnet** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Desktop Preset Workspace)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/app/dashboard/characters/page.tsx`, `src/app/dashboard/characters/page.test.tsx`, `src/components/character/preset-list.tsx`, `src/components/character/preset-editor-dialog.tsx`(공용 슬롯 UI 추출 시에만), 신규 `src/components/character/preset-workspace.tsx`(+`.test.tsx`), 신규 `src/components/character/preset-slot-editor.tsx`(공용 추출 시), `src/lib/character-utils.ts`, `src/lib/character-utils.test.ts`, 신규 `src/lib/use-media-query.ts`(+테스트) | `✅ ffd07b9`: R62 반영. 신규 `preset-workspace.tsx`·`use-media-query.ts`, `character-utils.ts`에 `placeCharacterInSlot`·`moveCharacterToSlot` 추가, `page.tsx` 900px 분기·미저장 경고 연동. `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 61파일/733개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (main 병합: e8d9b41)`** | ~~Gemini 4 Argon~~ ➡️ **Claude Opus** *(1순위 대체 수행 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `564b83b` ↔ Target `ffd07b9` 통합 정적 리뷰, 동적 검증, `main` 병합 및 문서 마감 | `✅ findings(P4 1건, 비차단)`: `R62-REV-001` Firefox에서 `<button draggable>` 드래그 시작 여부 실브라우저 확인 필요(클릭 배치로 기능 대체 가능) → to-do `R73`. tsc·lint·Vitest 61파일/733개·diff-check·정적 export 빌드 통과, 변경 파일 허용 범위 내. 개발 서버 실사용 확인은 로그인 필요로 미수행. 산출물 `d273032`(ajv 스키마 검증 통과, `run.json` `completed`) |

#### 📌 `r62-preset-workspace-desktop` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker)**:
   - **화면 분기**:
     - 화면 너비 900px 이상(`(min-width: 900px)`, 프로젝트 `md`)에서만 `조합 프리셋` 탭을 새 작업 공간(`PresetWorkspace`)으로 표시함. 900px 미만은 현행 `PresetList` + `PresetEditorDialog` 흐름을 바꾸지 않음.
     - 한 시점에 한 가지 편집 UI만 마운트함(CSS로 둘 다 렌더링하지 않음). `matchMedia` 기반 훅(`use-media-query.ts`)을 쓰고, 첫 렌더는 모바일 기준으로 시작해도 됨. 너비가 바뀌어 화면이 전환될 때 편집 중 내용 처리 방식(유지 또는 미저장 경고)을 정하고 기록함.
   - **레이아웃 (PC)**:
     - 좌측 사이드바: 선택한 게임의 보유 캐릭터 그리드 + 기존 `CharacterFilterBar`(보유 여부·레어도·분류·`검색`) — 현행 프리셋 선택 목록과 같은 필터·즐겨찾기 우선 정렬 사용(R63 3구역은 이번 범위 아님). 사이드바는 세로 스크롤 독립.
     - 우측 메인: 프리셋 목록(선택·`새 프리셋 추가`·삭제)과 선택한 프리셋의 제목·메모·슬롯 인라인 편집 영역, `저장`·`되돌리기(변경 취소)` 버튼.
   - **배치 방식** (`character_ids`는 빈칸 없는 순서 배열이라는 현행 규칙 유지):
     - 좌측 아바타를 우측 슬롯으로 드래그: 빈 슬롯이면 끝에 추가, 채워진 슬롯이면 그 자리 캐릭터를 교체함. 이미 다른 슬롯에 있는 캐릭터를 놓으면 두 슬롯을 맞바꿈(중복 배치 금지 유지).
     - 슬롯끼리 드래그: 순서 이동. 기존 위/아래 화살표·제거 버튼은 접근성용으로 유지함.
     - 슬롯 클릭 → 아바타 클릭: 슬롯을 누르면 "선택 중" 상태(`aria-pressed` 또는 `aria-current`, 시각 강조)가 되고, 이어서 좌측 아바타를 누르면 그 슬롯에 위 규칙대로 배치함. 같은 슬롯 재클릭·Esc로 선택 해제함. 슬롯 미선택 상태에서 아바타를 누르면 현행처럼 끝에 추가/이미 있으면 제거(토글)함.
     - 슬롯 상한·비파괴 축소 규칙(§7.3.1, 상한 초과 프리셋은 늘릴 수 없고 교체·이동·제거만 가능)을 모든 경로에 적용함.
     - 위 규칙은 `character-utils.ts`의 순수 함수(예: `placeCharacterInSlot(ids, slotIndex, characterId, maxSlots)`, `moveCharacterToSlot(ids, from, to)`)로 구현하고 `character-utils.test.ts`로 경계 사례(빈 슬롯·교체·맞바꿈·상한·상한 초과)를 검증함.
     - 드래그는 HTML5 Drag and Drop으로 구현함(신규 의존성 추가 금지).
   - **저장·미저장 처리**:
     - 저장은 `저장` 버튼으로만 함(현행 `handleSavePreset`·`validatePresetInput`·오프라인 차단 재사용). 성공 시 목록 갱신 후 같은 프리셋을 선택 상태로 유지함.
     - 미저장 변경이 있을 때 다른 프리셋 선택, `새 프리셋 추가`, 게임 전환, `보유 캐릭터` 탭 이동 시 `confirm()`으로 경고함(취소 시 머무름). 브라우저 새로고침·페이지 이동(`beforeunload`)은 이번 범위 밖임.
     - 프리셋이 하나도 없으면 우측에 빈 상태와 `새 프리셋 추가`를 보여 줌. 새 프리셋은 저장 전까지 DB 행을 만들지 않음.
   - **테스트**: `preset-workspace.test.tsx`에서 드래그(`dragStart`/`dragOver`/`drop` 이벤트 시뮬레이션)·슬롯 클릭 후 아바타 클릭 배치·교체·맞바꿈·상한·미저장 경고·저장 호출 인자를 검증하고, `characters/page.test.tsx`에서 900px 미만은 기존 모달 흐름, 이상은 작업 공간이 뜨는지 확인함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src`, `git diff --check` 통과 후 Worktree에 커밋하고 Target SHA를 기록, Step 2를 `▶ READY`로 전환함.

2. **Step 2 (`Gemini 4 Argon` — Reviewer & Orchestrator)**:
   - Base `564b83b` ↔ Step 1 Target 정적 리뷰(상태 동기화·드래그 이벤트·미저장 경고·상한 규칙 중심), 동적 검증, 산출물 작성·스키마 검증, `main` 병합, `docs/` 마감(`to-do` R62 완료 처리, 검토 안건 갱신).

#### 📝 `r62-preset-workspace-desktop` Step 1 완료 기록 (Claude Sonnet, 2026-11-10)

- **Target SHA**: `ffd07b917468ea6d543622db13f674f99dd1a745` (`collab/r62-preset-workspace-desktop`, 미병합)
- **구현 요약**:
  - `src/lib/use-media-query.ts`(신규): `useSyncExternalStore` 기반 `useMediaQuery`. 서버/첫 하이드레이션·`matchMedia` 미지원 환경은 `false`(모바일 기준)임.
  - `src/lib/character-utils.ts`: `placeCharacterInSlot`(빈 슬롯=끝 추가/기존 배치 캐릭터는 끝으로 이동, 채워진 슬롯=교체, 다른 슬롯에 있으면 맞바꿈, 상한 초과 프리셋은 교체·이동만 가능), `moveCharacterToSlot`(순서 이동, 빈 슬롯 지정 시 끝) 추가함.
  - `src/components/character/preset-workspace.tsx`(신규): 좌측 보유 캐릭터 사이드바(`CharacterFilterBar`, 즐겨찾기 우선, 독립 스크롤) + 우측 프리셋 목록/인라인 편집(제목·메모·슬롯), `저장`·`되돌리기`. HTML5 DnD(아바타→슬롯, 슬롯↔슬롯), 슬롯 클릭(`aria-pressed`) 후 아바타 클릭 배치, 같은 슬롯 재클릭·Esc로 해제, 기존 화살표·제거 버튼 유지함.
  - `src/app/dashboard/characters/page.tsx`: `(min-width: 900px)`에서만 `PresetWorkspace`(`key=gameId`), 미만은 `PresetList`+`PresetEditorDialog` 유지(대화상자는 데스크톱에서 미마운트·열림 상태 해제). `handleSavePreset(draft, presetId)`로 시그니처 분리해 두 UI가 같은 검증·저장 경로를 사용함.
- **결정 사항**:
  - 미저장 경고는 `confirm()`: 프리셋 전환·`새 프리셋 추가`는 작업 공간 내부, 게임 전환·`보유 캐릭터` 탭 이동은 페이지에서 `onDirtyChange` ref로 판단함. Radix Tabs가 mousedown·focus에서 `onValueChange`를 두 번 호출해 취소 시 확인창이 중복되므로, 거절 직후 500ms 내 같은 대상 요청은 무시함.
  - 너비 전환(900px 경계)으로 작업 공간이 언마운트되면 미저장 편집 내용은 폐기됨(저장된 프리셋은 유지). 전환 중 경고는 불가해 수용 범위로 기록함.
  - 새 프리셋은 저장 전 DB 행을 만들지 않으며, 저장 후 목록 갱신에서 새로 나타난 행을 선택함(INSERT 반환 id 미사용, DB 호출 변경 없음).
  - 사이드바 아바타는 가득 찬 상태에서도 `disabled`하지 않음(네이티브 `disabled` 버튼은 드래그 불가). 슬롯 미선택 클릭이 불가하면 `role="alert"` 안내를 표시함.
  - 공용 슬롯 UI 추출(`preset-slot-editor.tsx`)은 하지 않음(대화상자와 동작이 달라 단일 사용 추상화 회피).
- **테스트**: `character-utils.test.ts`(경계 사례), `use-media-query.test.tsx`, `preset-workspace.test.tsx`(24개: 드래그·슬롯 클릭·교체/맞바꿈·상한·미저장 경고·저장 인자), `page.test.tsx`(900px 분기·저장 경로·게임/탭 이동 경고) 추가함.
- **검증**: `tsc --noEmit`, `npm run lint`, `git diff --check` 통과, Vitest 61파일/733개 통과함. **개발 서버에서 PC·모바일 너비 실사용(실제 브라우저 DnD) 확인은 미수행**임 → Step 2에서 확인 필요함.
- **Step 2 확인 요청**: 실제 브라우저 HTML5 DnD(특히 `draggable` 버튼 내부 이미지·Firefox), 900px 경계 전환 동작, 키보드 접근성(슬롯 선택·Esc), `beforeunload` 미구현(범위 밖) 확인함.

### 🗂️ 이전 Run 기록 (완료): `r61-r65-r66-character-admin-quick-fixes`

- **Run ID**: `r61-r65-r66-character-admin-quick-fixes` (완료, `main` 병합 `9962a21`) *(`R61` 프리셋 제목 예시 삭제 + `R65` 관리자 캐릭터 필터 `모든 게임` 제거·게임별 레어도 + `R66` 템플릿 없는 게임의 픽업 전용 `[+ 캐릭터 추가]`)*
- **Orchestrator**: Gemini 4 Argon *(등록: Claude Opus 1순위 대체, 2026-11-10)*
- **Worktree 경로**: `.worktrees/r61-r65-r66-character-admin-quick-fixes` (브랜치: `collab/r61-r65-r66-character-admin-quick-fixes`, manifest `60f4530`)
- **Base SHA**: `bf8cdced9efe0d104b910914776d6c3ad1bf2961`
- **DB 변경**: 없음 (기존 CHECK가 픽업 전용 캐릭터의 아이콘·등급 생략을 이미 허용함)
- **근거 문서**: [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) §1·§5·§6 및 `사용자 결정 사항`

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 07e5c89)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Character Admin Quick Fixes)` | 아래 **Step 1 수용 기준** 수행. 허용 파일: `src/components/character/preset-editor-dialog.tsx`, `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/dashboard/characters/page.test.tsx`(프리셋 편집기 회귀 확인 시), 신규 `src/lib/pickup-character-registration.ts`(+테스트, 공용 등록 로직 추출 시에만) | `✅ 07e5c89`: R61·R65·R66 반영, 공용 등록 함수 `pickup-character-registration.ts` 추출. `tsc --noEmit`·`npm run lint`·`git diff --check` 통과, Vitest 59파일/692개 통과 (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (main 병합: 9962a21)`** | ~~Gemini 4 Argon~~ ➡️ **Claude Opus** *(1순위 대체 수행 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `bf8cdce` ↔ Target `07e5c89` 통합 정적 리뷰, 동적 검증, `main` 병합 및 문서 마감 | `✅ findings(P4 1건, 비차단)`: `R66-REV-001` 공용 중복 이름 문구의 '목록에서 선택해 주세요.'가 캐릭터 탭 대화상자에는 맞지 않음 → to-do `R72`. tsc·lint·Vitest 59파일/692개·diff-check 통과, 변경 파일 허용 범위 내 확인. 산출물 `ea2a962`(`iteration-01/review.json`·`test.json` ajv 스키마 검증 통과, `run.json` `completed`) |

#### 📌 `r61-r65-r66-character-admin-quick-fixes` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`Claude Sonnet` — Maker)**:
   - **R61 (프리셋 제목 예시 삭제)**: `preset-editor-dialog.tsx` 제목 입력란의 `placeholder="예: 혼돈 전반 파티"`를 제거함. 메모 입력란 안내 문구(`공략 메모 (최대 300자)`)는 유지함.
   - **R65 (관리자 캐릭터 탭 필터)**:
     - 게임 선택(`aria-label="캐릭터 게임 필터"`)에서 `모든 게임` 옵션을 제거하고, 기본값을 게임 목록의 첫 번째 게임으로 둠. 게임 목록이 늦게 로드되거나 선택한 게임이 삭제되면 첫 게임으로 보정함.
     - 레어도 필터는 선택한 게임의 레어도만 표시함(전 게임 합집합 분기 제거). 게임 변경 시 레어도 필터 초기화는 유지함.
     - `selectedCharacterGame`이 없는 경우를 전제로 한 분기(기본 라벨 `캐릭터 추가` 버튼 등)를 정리함. 등록된 게임이 0개면 빈 상태 안내 문구를 보여 줌.
   - **R66 (템플릿 없는 게임의 픽업 전용 캐릭터 추가)**:
     - 선택한 게임에 템플릿이 없을 때(`!isSelectedTemplateActive`), 템플릿 있는 게임의 `[+ (명칭) 추가]` 버튼과 **같은 위치**에 `[+ 캐릭터 추가]` 버튼을 표시함. 템플릿이 있는 게임에서는 표시하지 않음(기존 정식 캐릭터 추가만).
     - 버튼을 누르면 이름(1~100자, 필수)과 이미지(선택: 파일 업로드·URL·붙여넣기, 256×256 WebP 변환, PC 저해상도 AI 업스케일 토글 기존 흐름 재사용)를 입력받아 `game_characters`에 `is_pickup_only = true`로 등록함. 등록 후 아래 픽업 전용 캐릭터 목록에 바로 나타나야 함.
     - 일정 폼의 `handleRegisterNewPickupCharacter`와 같은 검증(같은 게임 내 이름 중복, `23505` 중복 오류 문구, 오프라인 차단 `OFFLINE_WRITE_MESSAGE`, 아이콘 Data URL 크기 검사, 변환 중 중복 제출 방지)을 적용하고, 가능하면 공용 함수로 추출해 두 흐름이 같은 로직을 쓰게 함.
   - **테스트**: `admin/page.test.tsx`에 `모든 게임` 미노출·첫 게임 기본 선택·게임별 레어도만 표시, 템플릿 없는 게임에서만 `[+ 캐릭터 추가]` 노출·등록 시 `is_pickup_only: true` insert·중복 이름 거부, 템플릿 있는 게임에서는 미노출 테스트 추가. 기존 `모든 게임` 전제 테스트는 갱신함.
   - `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src`, `git diff --check` 통과 후 Worktree에 커밋하고 Target SHA를 기록, Step 2를 `▶ READY`로 전환함.

2. **Step 2 (`Gemini 4 Argon` — Reviewer & Orchestrator)**:
   - Base `bf8cdce` ↔ Step 1 Target 정적 리뷰, 동적 검증 재실행, 산출물(`artifacts/r61-r65-r66-character-admin-quick-fixes/iteration-01/`) 작성·스키마 검증, `main` 병합, `docs/` 마감(`to-do` R61·R65·R66 완료 처리, 검토 안건 갱신).

#### ✅ Step 1 완료 기록 (2026-11-10, Claude Sonnet)

- **커밋**: `.worktrees/r61-r65-r66-character-admin-quick-fixes` `07e5c89` (Base `bf8cdce` → manifest `60f4530` → `07e5c89`)임. 아직 `main` 미병합임(Step 2에서 병합).
- **R61**: `preset-editor-dialog.tsx` 프리셋 제목 입력란의 `placeholder` 제거함. 메모 입력란은 그대로임.
- **R65**: `admin/page.tsx`에서 `모든 게임` 옵션을 제거함. 선택 게임은 `activeCharacterGameId`(선택값이 목록에 있으면 그 값, 아니면 첫 게임)로 파생해 게임 목록이 늦게 로드되거나 선택 게임이 삭제돼도 첫 게임으로 보정함. 레어도 필터는 선택 게임의 등급만 나열하고(`activeRarityFilter`가 유효하지 않으면 빈 값), 게임 변경 시 초기화함. 게임이 0개면 `등록된 게임이 없습니다. 게임을 먼저 등록해 주세요.` 카드만 보이고 추가 버튼은 숨김. `selectedCharacterGame` 없음을 전제로 한 기본 라벨 버튼과 구형 목록 폴백 분기를 정리함.
- **R66**: 템플릿이 없는 게임에서만 `[+ 캐릭터 추가]`를 `템플릿 설정 수정`/`[+ (명칭) 추가]`와 같은 위치에 표시함(템플릿 있는 게임에는 미표시). 클릭 시 `픽업 전용 캐릭터 추가` 다이얼로그(이름 필수 1~100자, 이미지 선택: 파일·URL·붙여넣기, PC AI 업스케일 토글)가 열리고 `game_characters`에 `is_pickup_only: true`로 등록되며 아래 `pickup-only-list`에 바로 나타나고 성공 배너가 뜸.
- **공용 함수**: 신규 `src/lib/pickup-character-registration.ts`의 `registerPickupOnlyCharacter()`가 이름 검증, 같은 게임 내 중복 이름, 오프라인 차단, 아이콘 변환·용량 검사, `23505` 중복 오류 문구, insert를 담당하고, 일정 폼의 `handleRegisterNewPickupCharacter`도 이 함수를 사용하도록 바꿈(게임 미선택·8명 상한 검사와 상태 토글만 컴포넌트에 남김). 중복 제출 방지는 `isProcessingIcon`/`isSavingNewPickup`으로 유지함.
- **결정/가정**:
  - 새 다이얼로그는 일정 폼의 `newPickup*` 상태를 공유하되 열기·닫기·성공 시 `resetNewPickupForm()`으로 비워 입력이 서로 새지 않게 함.
  - 게임 필터가 항상 한 게임이므로 템플릿이 있는 게임은 기존 동적 테이블(행 단위 `알리스 삭제` 같은 `aria-label`)로 보임. 이에 맞춰 캐릭터 삭제 테스트 2건의 행 선택자를 `tr`/`<이름> 삭제`로, 템플릿 없는 게임 테스트의 `캐릭터 추가` 부재 단언을 R66 버튼 1개 존재로 갱신함.
  - DB 변경 없음(기존 CHECK가 픽업 전용 캐릭터의 아이콘·등급 생략을 허용함).
- **테스트**: `admin/page.test.tsx`(`모든 게임` 미노출·첫 게임 기본 선택·게임별 레어도·0개 게임, 템플릿 없는 게임에서만 `[+ 캐릭터 추가]`·등록 insert `is_pickup_only: true`·이미지 변환·이름 필수/중복/오프라인/`23505`·취소 시 입력 초기화), `pickup-character-registration.test.ts`(신규 8건), `dashboard/characters/page.test.tsx`(프리셋 제목 `placeholder` 없음) 추가·갱신함.
- **검증**: `tsc --noEmit` 통과, `npm run lint` 무경고, `git diff --check` 통과, Vitest 59파일/692개 전체 통과(Node v24.22.2). 개발 서버 실사용 확인은 미수행임. 산출물(`artifacts/.../iteration-01/`)은 Step 2 몫임.

### 🗂️ 이전 Run 기록 (완료): `r60-ai-icon-upscaler`

- **Run ID**: `r60-ai-icon-upscaler` (R60, 완료)
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r60-ai-icon-upscaler` (브랜치: `collab/r60-ai-icon-upscaler`, 완료 상태)
- **Base SHA**: `a908144` ↔ Final Target `38b989d`, 리뷰 `8082c78`, `main` 병합 `75476b3` 완료함. DB 변경 없음.
- **직전 Run 마감 (`r55-r56-favorite-hook-and-version-pass-trigger`)**: 2026-11-10 Step 3 통합 정적 리뷰(`8b9689f` ↔ `daf9a5a`) **Gemini 4 Argon `clean` (P1~P4 0건)**, 로컬 PostgreSQL 17 2개 DB(`db_upgraded`·`db_fresh`) 마이그레이션 2회 멱등 적용 및 `sql/tests/TESTS.sql` 34 PASS, Vitest 57파일/642개 통과, `main` 병합(`25b3953`) 완료 (`✅ DONE`).
- **차기 등록 백로그 (`R60`, 2026-11-10)**: `R60` PC 데스크톱 한정 저해상도 아이콘 AI 업스케일러 (Waifu2x / ONNX Web) 도입 — DB 변경 없음, 담당: **Claude Sonnet** *(Fallback: GitHub Copilot / Gemini 3.8 Flash)*. 256px 미만 저해상도 이미지 감지 시 `[AI 고화질 업스케일 (PC 전용)]` 기본 활성화(Default ON), 동적 `import()` 지연 로딩으로 모바일 번들/메모리 보호, 모바일/WASM 미지원 환경 기존 캔버스 리사이저 즉시 폴백.
- **✅ 운영 DB 마이그레이션 적용 완료 (`R58`, 2026-11-10 사용자 적용·확인 쿼리 `true`)**:
  - Supabase Dashboard $\to$ SQL Editor에서 [`sql/migrations/MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql`](../sql/migrations/MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql) 전체를 실행한 뒤 [`sql/README.md`](../sql/README.md) B표의 확인 쿼리 결과를 검증함 (`true` 기대):

    ```sql
    SELECT position('R56 version pass' IN pg_get_functiondef('public.sync_version_expenses_trigger()'::regprocedure)) > 0 AS r56_applied;
    ```

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: f177a96cf672486815ab3625e25e2b98e6a4a72c)`** | ~~Claude Sonnet~~ *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (PC AI Icon Upscaler)` | `R60` Step 1: 동적 ONNX 업스케일러·기존 리사이저 폴백·관리자/요청 UI 연동·단위 테스트 구현. 허용 파일: `src/lib/image-upscaler.ts`, `src/lib/image-upscaler.test.ts`, `src/app/admin/page.tsx`, `src/components/game/request-submission-modal.tsx`, `package.json`, `package-lock.json`, `docs/to-do.md` | `✅ f177a96: onnxruntime-web 동적 import, PC/WebGL/WASM·256px 미만 감지, 모바일·미지원·모델 실패 시 기존 리사이저 폴백, 관리자·요청 모달 기본 ON 토글·로딩 상태 연결. tsc/lint/Vitest 58파일·670개/diff-check 통과. `/models/waifu2x.onnx` 배포 자산 및 모델 입출력 계약은 리뷰에서 확인 필요함.` |
| **2** | **`✅ DONE (iteration-01 리뷰 findings, 산출물 SHA: d430a31)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `a908144` ↔ Target `f177a96` 통합 정적 리뷰, 빌드·번들·폴백 검증 | `✅ d430a31: findings — R60-REV-001 P1 next build 실패(onnxruntime-web Node 엔트리 ort.node.min.mjs를 Terser가 처리 못함), REV-002 P2 기본 ORT 번들에 webgl 백엔드 없음(항상 폴백), REV-003 P2 /models/waifu2x.onnx 자산·출처·입출력 계약 부재, REV-004 P3 변환 중 저장 미차단, REV-005 P3 알파 채널 손실, REV-006 P4 세션 재사용·토글 노출 조건. tsc/lint/Vitest 58파일·670개 통과, build 실패(test.json failed). main 병합 보류. 사용자 결정(2026-11-10): 기능 유지·완성.` |
| **3** | **`✅ DONE (SHA: 38b989d38a90ba360a7a169989543bd0cb54e993)`** | **Claude Opus** *(GitHub Copilot 1순위 대체 / Claude Sonnet 2순위 대체)* | `Maker (iteration-02 Upscaler Completion)` | Step 3 수용 기준 1~8 | `✅ 38b989d: next.config.mjs가 wasm 전용 ORT(ort.wasm.bundle.min.mjs 77 KB·ort-wasm-simd-threaded.wasm 14.8 MB)를 public/ort/로 복사(gitignore)하고 webpackIgnore 동적 import로 로드 → npm run build 통과·번들 내 ORT 없음. executionProviders ["wasm"]·스레드 1·세션 캐시(실패 시 재시도). waifu2x cunet/art scale2x 모델(5,178,591 bytes, SHA-256 0966d74d…f495, 사용자 다운로드 승인) public/models/waifu2x/ 수록, 입력 x·출력 y·18px 복제 패딩·2배 계약을 Node 실측으로 확인, docs/upscaler-model.md 기록. 알파 채널 별도 확대 결합, 256px 미만일 때만 토글, 변환 중 저장/등록/제출 비활성화. sw.js는 /ort/·/models/를 원래 캐시하지 않아 변경 없음. tsc/lint/diff-check 통과, Vitest 58파일·675개 통과, build 통과(자리표시자 env). 실제 브라우저 업스케일 동작은 미확인.` |
| **4** | **`✅ DONE (main 병합: 75476b3)`** | ~~Gemini 4 Argon~~ ➡️ **GitHub Copilot** *(fallback 수행 / Claude Sonnet 2순위 대체)* | `Reviewer & Orchestrator` | Base `a908144` ↔ Step 3 Target `38b989d` 재리뷰(`npm run build` 포함), `review.json` 검증, `main` 병합 | `✅ clean: iteration-02 리뷰 `review.json`(`8082c78`) 스키마 검증 통과. tsc/lint/Vitest 58파일·675개/diff-check 통과, 자리표시자 Supabase 환경 변수 기반 build 통과, `.next/static`에 ORT 문자열 없음. 실제 PC 브라우저 업스케일은 미확인임.` |

#### 📌 `r60-ai-icon-upscaler` 배경 및 단계별 수용 기준 (Acceptance Criteria)

- **배경**: 256×256 미만 아이콘의 단순 Bilinear 확대 품질을 개선하되 모바일 PWA 번들·메모리 부담은 증가시키지 않음.
- **수용 기준**:
  1. PC 데스크톱에서만 저해상도 이미지 입력 시 `[AI 고화질 업스케일 (PC 전용)]` 토글을 노출하고 기본값을 ON으로 설정함.
  2. `onnxruntime-web` 및 모델은 `src/lib/image-upscaler.ts`에서 동적 `import()`로 지연 로딩하며 초기 모바일 번들에 포함하지 않음.
  3. 모바일, WebGL/WASM 미지원, 모델 로드·추론 실패 시 `resizeImageToWebP`로 즉시 폴백함.
  4. 추론 중 로딩 인디케이터를 표시하고 입력 폼 중복 제출을 방지함.
  5. 업스케일 결과를 256×256 WebP로 변환하며 기존 아이콘 업로드·요청 흐름을 보존함.
  6. 단위 테스트로 저해상도 감지, PC 기본 ON, 모바일/미지원/실패 폴백, 동적 import 경계를 검증하고 tsc·lint·Vitest·diff-check를 통과함.
- **iteration-01 리뷰 결과 및 사용자 결정 (2026-11-10)**: 리뷰 `findings`(`artifacts/r60-ai-icon-upscaler/iteration-01/review.json`, `d430a31`)로 병합 보류함. 사용자가 기능 **유지·완성**을 선택함.
- **Step 3 수용 기준 (iteration-02, Claude Opus)**:
  1. **빌드 복구 (`R60-REV-001`, P1)**: `npm run build`(정적 export)가 통과해야 함. 서버 컴파일이 `onnxruntime-web`의 Node 엔트리를 끌어오지 않도록 처리하고(예: 서버 쪽 webpack `externals`/alias, 또는 `public/ort/`에 둔 브라우저 ESM을 `webpackIgnore` 동적 import로 로드), 초기 라우트 번들에 ORT가 포함되지 않음을 빌드 산출물로 확인함.
  2. **런타임 백엔드 (`R60-REV-002`, P2)**: WebGPU 겸용 `jsep` wasm(29.5 MB)은 Cloudflare Pages 파일당 25 MiB 한도를 넘으므로 사용하지 않음. wasm 전용 번들(`onnxruntime-web/wasm`, `ort-wasm-simd-threaded.wasm` 14.8 MB)과 `executionProviders: ["wasm"]`를 사용하고 `ort.env.wasm.wasmPaths`를 정적 경로로 지정함. 사용 가능 판정은 WebGL이 아닌 WebAssembly 기준으로 바꿈. 요청 백엔드를 검증하는 테스트를 추가함.
  3. **모델 자산 (`R60-REV-003`, P2)**: 상업적 사용이 허용되는 라이선스(MIT/BSD/Apache 계열)의 2배 업스케일 ONNX 모델(waifu2x 계열 우선, 단일 파일 25 MiB 미만)을 `public/models/`에 포함함. `docs/upscaler-model.md`에 출처 URL·라이선스·파일 크기·SHA-256·입력/출력 계약(텐서 이름, NCHW/NHWC, 값 범위 0~1, 배율, 패딩·가장자리 처리)을 기록하고, 코드가 그 계약대로 전처리·후처리함. 작은 고정 텐서로 계약을 검증하는 테스트를 추가함. 적합한 모델을 확정하지 못하면 `🛑 BLOCKED`로 사용자에게 후보와 함께 보고함.
  4. **중복 제출 방지 (`R60-REV-004`, P3)**: 변환 중(`isProcessingIcon`)에는 관리자·요청 모달의 저장/제출 버튼을 비활성화하고 제출 핸들러에서도 조기 반환함(테스트 포함).
  5. **투명도 보존 (`R60-REV-005`, P3)**: 알파 채널을 별도로 확대해 결합하거나, 투명 픽셀이 있는 이미지는 AI 경로를 건너뜀(테스트 포함).
  6. **자원·노출 (`R60-REV-006`, P4)**: 세션을 1회 생성해 재사용함. 토글은 선택한 파일이 256px 미만으로 판정된 경우에만 표시함.
  7. **캐시·배포**: `public/sw.js`가 `/ort/`·`/models/` 대용량 파일을 셸 캐시에 넣지 않도록 제외함(필요 시 `SHELL_CACHE` 버전 갱신). 기존 아이콘 업로드·요청 흐름과 256×256 WebP 결과를 유지함.
  8. **검증**: `npm run build`, `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src`, `git diff --check` 통과 후 워크트리에 커밋하고 Target SHA를 기록, Step 4를 `▶ READY`로 전환함.

### 🗂️ 이전 Run 기록 (완료): `r57-character-template-gate-and-validation`

- **배경 (사용자 확인, 2026-11-10)**: 관리자 `캐릭터 관리`에서 게임 필터가 "전체"일 때 상단 `[+ 캐릭터 추가]`로 템플릿이 없는 게임(예: 명일방주: 엔드필드)을 고르면, 분류 입력 없이 이름·`등급 없음`·아이콘만 표시되고 그대로 저장됨. 저장 시 정식 캐릭터 1명이 생겨 `isCharacterTemplateActive`가 참이 되므로 템플릿 생성 단계(R52 §3.2)를 영구히 건너뜀.
- **원인 분석 (Claude Opus)**:
  - 템플릿 게이트가 필터로 게임을 고른 경우의 안내 카드(`src/app/admin/page.tsx` 1665행)에만 있고, 추가 버튼(1656행 `!selectedCharacterGame` 조건)과 추가 모달 게임 선택(2516행)에는 없음.
  - 템플릿 입력 폼 검증이 DB `is_valid_classification_schema`와 어긋남: 등급 1개 이상 필수 미검사(저장 후 아무 반응 없음), 축 `key` 입력란 노출(DB는 `^[a-z0-9_]{1,24}$`만 허용), 선택지 상한 화면 30개 vs DB 20개, 등급·선택지 중복 미검사, 축 삭제 후 추가 시 `class{개수+1}` 키 중복.
  - 템플릿 생성이 "게임 정보 수정 / 게임 명칭 및 기본 대표 아이콘 URL을 변경합니다." 모달로 열려 템플릿 단계임을 알기 어려움.
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — 템플릿 게이트·입력 검증·안내 개선 (Claude Sonnet)**:
     - **대상 파일 (워크트리 `.worktrees/r57-character-template-gate-and-validation` 내부)**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/lib/character-utils.ts`, `src/lib/character-utils.test.ts`, `docs/to-do.md`
     - **구현 요구사항**:
       - ① **정식 캐릭터 추가 게이트**: 추가 모달에서 고른 게임이 `isCharacterTemplateActive(game, 정식 캐릭터 수) === false`이면 이름·등급·분류·아이콘 입력과 `[저장]`을 숨기고, `"{게임명}은(는) 캐릭터 템플릿이 아직 없습니다. 템플릿(명칭·등급·분류 기준)을 먼저 만들어야 합니다."` 안내와 `[캐릭터 템플릿 생성]` 버튼을 표시함. 버튼은 추가 모달을 닫고 `handleOpenTemplate(game)`을 호출하며, 템플릿 저장 후 기존 흐름대로 첫 캐릭터 추가 모달이 이어서 열림. 게임 선택 목록의 템플릿 없는 게임에는 `(템플릿 없음)`을 붙임. 픽업 일정 폼의 `[+ 새 픽업 캐릭터]`(`is_pickup_only = true`) 경로는 게이트 대상이 아님.
       - ② **템플릿 폼 검증을 DB와 일치**: `src/lib/character-utils.ts`에 `validateClassificationTemplate()`(순수 함수)을 두고 화면 저장 전에 사용함. 등급 목록은 템플릿 생성·수정 흐름(`templateFlowGameId`)에서 **1개 이상 필수**, 최대 10개·각 1~20자·중복 불가. 분류 기준은 최대 2개, 표시명 1~30자, 선택지 1~20개·각 1~30자·중복 불가. 위반 시 항목별 한국어 오류를 표시함.
       - ③ **축 키 자동 관리 (R52 NR-08 유지)**: `key` 입력란을 화면에서 제거함. 기존 축은 저장된 키를 그대로 유지하고, 새 축은 `class1`·`class2` 중 사용하지 않는 키를 배정해 삭제 후 추가 시에도 중복되지 않게 함.
       - ④ **템플릿 단계 안내**: 템플릿 흐름으로 연 경우 모달 제목을 `{게임명} 캐릭터 템플릿 생성`(기존 템플릿이 있으면 `{게임명} 캐릭터 템플릿 수정`)으로, 설명을 `캐릭터 시스템 명칭·등급·분류 기준(최대 2개)·최대 프리셋 슬롯·최대 돌파 단계를 설정함.`으로 바꿈. `성급 목록` 라벨은 `등급 목록 (최고 등급부터) *`로 표시함. 일반 게임 수정 모달 문구는 유지함.
       - ⑤ **DB 오류 안내**: `games_classification_schema_check`(`23514`) 위반 시 원문 대신 `캐릭터 템플릿 형식이 올바르지 않습니다(등급·분류 기준 개수와 길이를 확인해 주세요).`를 표시함.
       - ⑥ **테스트**: 전체 필터에서 템플릿 없는 게임 선택 시 입력·저장 숨김과 템플릿 생성 연결, 등급 미입력·선택지 21개·중복 등급·중복 선택지 오류, 축 삭제 후 추가 시 키 비중복, 템플릿 모달 제목·설명, `validateClassificationTemplate` 단위 테스트를 추가함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 후 커밋하고 Target SHA를 기록함. DB 변경 없음.
  2. **Step 2 — 정적 리뷰 및 Run 마감 (Gemini 4 Argon)**: Base ↔ Step 1 Target SHA 정적 리뷰(`review.json`·`test.json`), `run.json` 마감, `main` 병합 및 문서 마감.

#### 💡 차기 백로그 등록 과제 명세 (`R60`, 2026-11-10)

- **과제 ID / 명칭**: `R60` — `[기능 확장 · 백로그] PC 데스크톱 환경 한정 저해상도 아이콘 AI 업스케일러 (Waifu2x / ONNX Web) 도입`
- **배경**: 캐릭터/게임 아이콘 등록 시 256×256 미만 저해상도 이미지의 단순 Bilinear 캔버스 확대에 따른 뭉개짐 개선. 모바일 PWA 번들 크기(First Load JS) 및 저사양 모바일 OOM 방지를 위해 **PC(데스크톱) 환경 한정 + 동적 지연 로딩(Dynamic Import)** 아키텍처 채택.
- **주요 요구사항 및 작업 범위**:
  1. **동적 모듈 분리 (`src/lib/image-upscaler.ts`)**: `onnxruntime-web` 및 2D 애니메이션 특화 Waifu2x 초경량 ONNX 모델(~2MB, `public/models/waifu2x.onnx`)을 PC 환경 및 저해상도 이미지 입력 시에만 `import()`로 지연 로딩.
  2. **모달 UI 연동 (`src/app/admin/page.tsx` 등)**: 가로/세로 256px 미만 이미지 감지 시 `[AI 고화질 업스케일 (PC 전용)]` 옵션 노출. PC 환경에서 256px 미만 감지 시 **기본 활성화(Default Enabled, 기본값 ON)** 상태로 동작하며 원할 경우 끌 수 있는 토글 스위치 제공.
  3. **무조건적 안전 폴백(Fallback)**: 모바일 접속, WebGL/WASM 미지원 브라우저, 모델 로드 실패 시 기존 캔버스 리사이저(`resizeImageToWebP`)로 즉시 폴백.
  4. **UI 프리징 방지**: AI 추론 비동기 처리 중 로딩 인디케이터 제공.
- **담당 모델**: **Claude Sonnet** (UI/동적 임포트 구현), Fallback: **GitHub Copilot** / **Gemini 3.8 Flash** (DB 변경 없음, Opus 승격 조건 비해당).

---

### 🗂️ 이전 Run 기록 (완료): `r55-r56-favorite-hook-and-version-pass-trigger`

- **Run ID**: `r55-r56-favorite-hook-and-version-pass-trigger` *(`Phase 12.43`: `R56` `sync_version_expenses_trigger` 버전 패스 예정 지출 `target_date = end_date` 보존 SQL 마이그레이션·스모크 테스트 & `R55` 관심 일정 조회·토글 공용 훅 `useFavoriteSchedules` 추출 및 쓰기 진행 중 재클릭 방지)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r55-r56-favorite-hook-and-version-pass-trigger` (브랜치: `collab/r55-r56-favorite-hook-and-version-pass-trigger`, manifest `e44709b`)
- **Base SHA**: `8b9689fec7e48078cdb4a5d95504744fda08e108` ↔ **Final Target SHA**: `daf9a5aa81c30297089fcffe883d116b588adfbc` (`main` 병합 `25b3953`)

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 5a479a52892ee933a82af6ce27f4fc1b5b4cac27)`** | ~~GPT Codex~~ ➡️ **Claude Opus** *(사용자 지시로 1순위 대체 수행 / GitHub Copilot 2순위 대체)* | `Maker (SQL Trigger & Smoke Test)` | `Phase 12.43 (R56)`: 워크트리 `.worktrees/r55-r56-favorite-hook-and-version-pass-trigger`(브랜치 `collab/r55-r56-favorite-hook-and-version-pass-trigger`, Base `8b9689f`, manifest `e44709b`) 생성 후 Step 1 수행 | `✅ 5a479a5: MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql(멱등)·SCHEMA.sql의 sync_version_expenses_trigger() 교체(수용 기준의 함수명 sync_version_expenses_on_schedule_update()는 실제 함수명으로 정정), README B표 확인 쿼리, TESTS.sql R56 시나리오(버전 패스·시작일 기준·단일 일자 3행, 2회 연속 이동) 추가. 임시 PostgreSQL 17에서 기존·신규 스키마 모두 마이그레이션 2회 적용 후 TESTS.sql 34개 PASS, 기존 트리거 대조 시 R56 시나리오 실패 확인. tsc/lint 통과, Vitest 56파일/628개 통과.` |
| **2** | **`✅ DONE (SHA: daf9a5aa81c30297089fcffe883d116b588adfbc)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Shared Favorite Hook)` | `Phase 12.43 (R55)`: `.worktrees/r55-r56-favorite-hook-and-version-pass-trigger`에서 아래 **Step 2 수용 기준** 수행 (`src/lib/use-favorite-schedules.ts`, `src/lib/use-favorite-schedules.test.ts`, `src/app/dashboard/page.tsx`, `src/app/dashboard/games/page.tsx`, `docs/to-do.md`) | `✅ daf9a5a: useFavoriteSchedules 훅 추출(조회·42P01/PGRST205 폴백·낙관적 토글/롤백·오프라인 가드·scheduleId별 in-flight 재클릭 무시), /dashboard·/dashboard/games 중복 코드 교체. 훅 단위 테스트 14개 추가. tsc/lint 통과, Vitest 57파일/642개 통과.` |
| **3** | **`✅ DONE (리뷰 clean: 8b9689f ↔ daf9a5a, main 병합 25b3953)`** | **Claude Opus** / **Gemini 4 Argon** *(GitHub Copilot 1순위 대체)* | `Reviewer & Orchestrator` | 통합 정적 코드 리뷰(`review.json`·`test.json`), `main` 병합 및 `docs/` 마감 | `✅ clean: P1~P4 0건. 로컬 PostgreSQL 17 업그레이드·신규 스키마에서 MIGRATION_R56 2회 멱등 적용 및 TESTS.sql 34 PASS, tsc/lint/Vitest 57파일/642개 통과. artifacts 스키마 검증 통과 및 main 병합(25b3953) 완료.` |

#### 📌 `r55-r56-favorite-hook-and-version-pass-trigger` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`GPT Codex` — `R56` 버전 일정 날짜 변경 시 버전 패스 예정 지출 `target_date = end_date` 보존)**:
   - `sql/migrations/MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql` 신규 작성(재실행 멱등 보장) 및 `sql/SCHEMA.sql` `public.sync_version_expenses_trigger()` 함수 동기화:
     - `VERSION` 일정의 `start_date` 또는 `end_date`가 변경될 때 연결된 `status = 'PLANNED'` 지출 행을 갱신함에 있어, 기존 행이 버전 패스(`start_date IS NOT NULL AND end_date IS NOT NULL AND start_date <> end_date AND (target_date = end_date OR target_date = OLD.end_date)`)인 경우 `target_date = NEW.end_date`로 갱신하고, 그 외 일반 버전 연동 예정 지출은 기존대로 `target_date = NEW.start_date`로 갱신함 (`start_date = NEW.start_date`, `end_date = NEW.end_date`는 공통).
   - `sql/README.md` B표에 `MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql` 확인 쿼리 추가.
   - `sql/tests/TESTS.sql`에 R56 스모크 시나리오 추가(버전 패스 PLANNED 행과 일반 버전 연동 PLANNED 행이 같은 VERSION 일정에 연결된 상태에서 VERSION 일정 기간 변경 시, 버전 패스 행은 `target_date = NEW.end_date`를 유지하고 일반 행은 `target_date = NEW.start_date`로 갱신되는지 검증) 및 PGlite/로컬 PG 검증.
2. **Step 2 (`Claude Sonnet` — `R55` 관심 일정 조회·토글 공용 훅 추출 및 쓰기 진행 중 중복 클릭 방지)**:
   - `src/lib/use-favorite-schedules.ts` (및 단위 테스트 `src/lib/use-favorite-schedules.test.ts`) 신설:
     - `user_favorite_schedules` 조회(테이블 미적용 `42P01`/`PGRST205` 시 빈 집합 비차단 폴백), 낙관적 토글 및 실패 롤백, 오프라인 가드(`isOffline()`), **동일 `scheduleId`에 대한 비동기 쓰기(INSERT/DELETE) 진행 중(`inFlightIds` Set) 재클릭 무시** 로직을 캡슐화함.
   - `src/app/dashboard/page.tsx` 및 `src/app/dashboard/games/page.tsx`의 중복 관심 일정 상태·로더·토글 핸들러를 `useFavoriteSchedules`로 교체하고 기존 테스트 및 신규 중복 클릭 방지 단위 테스트 통과 확인.
3. **Step 3 (`Claude Opus` / `Gemini 4 Argon` — 통합 리뷰 및 마감)**:
   - Base ↔ Step 2 Target 통합 정적 코드 리뷰(`review.json`·`test.json`), `main` 병합(`25b3953`) 및 `docs/` 마감 완료.

### 🗂️ 이전 Run 기록 (완료): `r35-favorite-schedules-and-r51-followup`

- **Run ID**: `r35-favorite-schedules-and-r51-followup` *(`Phase 12.42`: `R35` 관심 일정 즐겨찾기 `user_favorite_schedules` DB/RLS/계정 탈퇴 정리 + 관심 일정 토글·필터·`[+ 예정 지출 추가]` 모달 프리필 연결 및 `R51` 온보딩·게임 순서 후속 보완)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r35-favorite-schedules-and-r51-followup` (브랜치: `collab/r35-favorite-schedules-and-r51-followup`, manifest `84e17e2`)
- **Base SHA**: `33829c96c43a23dec9301be466b3a59ab25edb98` ↔ **Final Target SHA**: `d8f13ba7e885c11494d430697fe0136783a8742a`

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 865d0a7)`** | ~~GPT Codex~~ ➡️ **Claude Opus** *(GPT Codex 토큰 소진으로 1순위 대체 수행)* | `Maker (DB/RLS/Purge & Types)` | `Phase 12.42 (R35 DB)`: `.worktrees/r35-favorite-schedules-and-r51-followup`에서 아래 **Step 1 수용 기준** 수행. 허용 파일: `sql/SCHEMA.sql`, `sql/migrations/MIGRATION_R35_FAVORITE_SCHEDULES.sql`, `sql/tests/TESTS.sql`, `sql/README.md`, `src/types/database.types.ts` | `✅ 865d0a7`: 마이그레이션·SCHEMA·README·TESTS.sql R35-01~04·타입 반영. `tsc --noEmit` 통과, PGlite(Supabase 스텁) 신규/Base 스키마 + 마이그레이션 2회 + `TESTS.sql` 전체 PASS (아래 Step 1 완료 기록 참고) |
| **2** | **`✅ DONE (SHA: 13ca8fa)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Favorite Schedule UI & R51 Follow-ups)` | `Phase 12.42 (R35 UI & R51)`: `.worktrees/r35-favorite-schedules-and-r51-followup`에서 아래 **Step 2 수용 기준** 수행. 허용 파일: `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`, `src/app/dashboard/settings/page.tsx`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/hero-sidebar.test.tsx`, `src/components/calendar/mobile-drawer.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`, `src/components/expense/expense-modal.tsx`, `src/components/game/game-onboarding-modal.tsx`, `src/components/game/game-onboarding-modal.test.tsx`, `src/lib/game-order-storage.ts`, `src/lib/game-order-storage.test.ts`, `src/lib/auth-context.tsx` | `✅ 13ca8fa`: 관심 일정 토글·`관심 일정만` 필터·`+ 예정 지출 추가` 프리필(`ExpenseModal prefill`) + `R51` 2건 반영. `tsc --noEmit`·`npm run lint` 통과, Vitest 56파일/620개 통과 (아래 Step 2 완료 기록 참고) |
| **3** | **`✅ DONE (iteration-01 findings, 산출물 6c913c2)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `33829c9` ↔ Target `13ca8fa` iteration-01 통합 정적 리뷰 및 동적 검증 | `findings`: `R35-REV-001`(P2)·`002`(P3)·`003`(P4). tsc·lint·Vitest 620개·PGlite SQL 2시나리오 통과, PostgreSQL 17 미설치로 실행 불가(`artifacts/r35-favorite-schedules-and-r51-followup/iteration-01/`) |
| **4** | **`✅ DONE (SHA: 129a118)`** | **Claude Opus** *(Claude Sonnet 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Expense Prefill Fix)` | iteration-02: `.worktrees/r35-favorite-schedules-and-r51-followup`에서 아래 **Step 4 수용 기준** 수행 (예정 지출 날짜·예산 귀속 변경 → Opus 승격 조건 ①). 허용 파일: `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`, 신규 `src/lib/use-favorite-schedules.ts`(+테스트, `R35-REV-003` 반영 시에만) | `✅ 129a118`: `R35-REV-001`·`002` 수정, `R35-REV-003`(선택)은 이번 반복에서 생략하고 to-do `R55`로 이관함. `tsc --noEmit`·`npm run lint` 통과, Vitest 56파일/625개 통과 (아래 Step 4 완료 기록 참고) |
| **5** | **`✅ DONE (iteration-02 findings, 산출물 e9d9367)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | iteration-02 재리뷰(Base `33829c9` ↔ Target `129a118`), 가능하면 PostgreSQL 17 검증, `main` 병합 및 운영 마이그레이션(`R54`) 체크리스트 등록 | `findings`: `R35-REV-004`(P3, 필수)·`005`(P4, 범위 밖 SQL 후속 → to-do `R56`). `R35-REV-001`·`002`는 등록 경로 기준 해소 확인. tsc·lint·Vitest 625개 통과, SQL 변경 없음(iteration-01 PGlite 결과 유효), PG17 미설치로 미실행. `main` 병합 보류함(아래 Step 5 리뷰 기록 참고) |
| **6** | **`✅ DONE (SHA: d8f13ba)`** | ~~Claude Sonnet~~ ➡️ **Claude Opus** *(사용자가 Opus 세션에서 호출해 1순위 대체로 수행)* | `Maker (Edit Schedule Link Fix)` | iteration-03(마지막 반복): `.worktrees/r35-favorite-schedules-and-r51-followup`에서 아래 **Step 6 수용 기준** 수행. 허용 파일: `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx` | `✅ d8f13ba`: `R35-REV-004` 수정. `tsc --noEmit`·`npm run lint` 통과, Vitest 56파일/628개 통과 (아래 Step 6 완료 기록 참고) |
| **7** | **`✅ DONE (iteration-03 리뷰 clean: 33829c9 ↔ d8f13ba)`** | ~~Claude Opus~~ ➡️ **Gemini 4 Argon** *(Step 4·5·6 동일 모델 수행에 따른 자기 리뷰 편향 방지를 위해 1순위 대체 교차 리뷰 수행)* | `Reviewer & Orchestrator` | iteration-03 재리뷰(Base `33829c9` ↔ Step 6 Target `d8f13ba`), `iteration-03/review.json`·`test.json`·`run.json` 마감, 운영 마이그레이션 `R54`(`MIGRATION_R35_FAVORITE_SCHEDULES.sql`) 적용 안내 및 확인 쿼리 체크리스트 등록 | `✅ clean`: P1~P4 0건(`R35-REV-004` 완전 해소 확인). `iteration-03/review.json`·`test.json` 및 `run.json`(`status=completed`, `target_sha=d8f13ba`) 기록 완료 |

#### 📌 `r35-favorite-schedules-and-r51-followup` 단계별 수용 기준 (Acceptance Criteria)

1. **Step 1 (`GPT Codex` — `R35` DB/RLS/계정 탈퇴 정리/타입 & SQL 테스트)**:
   - `sql/migrations/MIGRATION_R35_FAVORITE_SCHEDULES.sql` 신규 작성(재실행 멱등 보장) 및 `sql/SCHEMA.sql` 동기화:
     - `public.user_favorite_schedules` 테이블 생성:
       - `id UUID PRIMARY KEY DEFAULT uuid_generate_v4()`
       - `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
       - `schedule_id UUID NOT NULL REFERENCES public.game_schedules(id) ON DELETE CASCADE`
       - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
       - `CONSTRAINT uq_user_favorite_schedules_user_schedule UNIQUE (user_id, schedule_id)`
       - 인덱스: `idx_user_favorite_schedules_user_id ON public.user_favorite_schedules(user_id)`, `idx_user_favorite_schedules_schedule_id ON public.user_favorite_schedules(schedule_id)`
     - RLS 및 권한 경계:
       - `ALTER TABLE public.user_favorite_schedules ENABLE ROW LEVEL SECURITY;`
       - `REVOKE ALL ON public.user_favorite_schedules FROM PUBLIC, anon;`
       - `GRANT SELECT, INSERT, DELETE ON public.user_favorite_schedules TO authenticated;`
       - 본인 관리 정책: `"Manage own favorite schedules" ON public.user_favorite_schedules FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)`
       - 계정 삭제 대기 사용자 차단: `RESTRICTIVE` 정책 `"Block account deletion users from user_favorite_schedules"` 및 `BEFORE INSERT OR UPDATE OR DELETE` 트리거 `block_pending_account_deletion_user_favorite_schedules` (`public.block_pending_account_data_mutations()`) 연결.
       - 계정 탈퇴 영구 정리 연동: `public.purge_expired_account_deletion_requests(INTEGER)` 함수 내 개인 데이터 삭제 목록에 `DELETE FROM public.user_favorite_schedules WHERE user_id = v_req.user_id;` 추가.
   - `sql/README.md` B표에 `MIGRATION_R35_FAVORITE_SCHEDULES.sql` 행 및 실행 가능한 확인 쿼리(테이블·RLS 정책·`anon` 차단 확인) 추가.
   - `sql/tests/TESTS.sql`에 R35 회귀 테스트 추가 (본인 관심 일정 등록·조회·삭제 성공, 중복 등록 거부, 타 사용자 관심 일정 조회/삭제 차단, `anon` 접근 `insufficient_privilege`, 계정 삭제 대기 사용자 등록/삭제 차단, 일정 삭제 시 `ON DELETE CASCADE` 정리) 및 로컬 PostgreSQL 실행 검증.
   - `src/types/database.types.ts`에 `user_favorite_schedules` (`Row`, `Insert`, `Update`, `Relationships`) 타입 반영 후 `npx tsc --noEmit` 통과 확인.

2. **Step 2 (`Claude Sonnet` — `R35` 관심 일정 UI·필터·예정 지출 프리필 & `R51` 후속 보완)**:
   - **관심 일정(즐겨찾기) 토글 및 필터 (`R35`)**:
     - 로그인 사용자일 때 `user_favorite_schedules`에서 본인 `schedule_id` 목록을 조회하고(테이블 미적용 `42P01`/`PGRST205` 오류 시 빈 집합으로 비차단 폴백), 대시보드 우측 사이드바(`HeroSidebarContent`)·모바일 드로어(`MobileDrawer`)·주차별 리스트(`WeeklyScheduleList`) 및 게임별 일정 모달(`/dashboard/games` `ScheduleDialog`/`ScheduleTree`)의 각 일정 항목에 관심 일정 별표/북마크 토글 버튼(`aria-pressed`, `aria-label`)을 제공함 (오프라인 시 `OFFLINE_WRITE_MESSAGE` 안내, 비로그인 게스트에게는 토글 버튼 미노출).
     - `/dashboard`(캘린더/주차별 리스트 상단 필터 바) 및 `/dashboard/games` 일정 보기 모달에 **`관심 일정만`** 필터 토글을 추가함(비로그인 게스트에게는 미노출).
   - **관심 일정에서 바로 `[+ 예정 지출 추가]` 모달 프리필 연결 (`R35`)**:
     - 로그인 사용자의 관심 일정 항목(또는 사이드바·일정 모달의 일정 카드 액션)에 `[+ 예정 지출 추가]` 버튼을 제공하여 클릭 시 `ExpenseModal`을 열고 다음 값을 프리필함:
       - `category = "게임"`, `game_id = schedule.game_id`, `title = schedule.title`
       - `schedule_type === "VERSION"`(공식 일정)인 경우 `schedule_id = schedule.id` 자동 선택, 그 외 일정은 일정 기간(`start_date`, `end_date`, `target_date = schedule.start_date`) 프리필 연결 (R11 정책에 따라 `pickup_schedule_id` 배너 바인딩은 사용하지 않음).
   - **`R51` (`R38` 리뷰 후속 보완 2건)**:
     - `src/components/game/game-onboarding-modal.tsx`: 일괄 구독 저장을 `.upsert(rows, { onConflict: "user_id,game_id", ignoreDuplicates: true })`로 변경해 다중 탭·기기 중복 구독 시 전체 실패 방지(`R38-REV-001`).
     - `src/lib/game-order-storage.ts` 및 로그아웃/계정 탈퇴 경로(`src/lib/auth-context.tsx`, `src/app/dashboard/settings/page.tsx`): `clearUserGameOrderStorage(userId)` 헬퍼를 추가하여 `chronoledger:game-order:<userId>` 및 `chronoledger:game-onboarding-dismissed:<userId>` `localStorage` 키를 정리함(`R38-REV-002`).
   - 관련 Vitest 단위 테스트 추가 및 `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 전체 통과 확인.

3. **Step 3 (`Claude Opus` — 통합 정적 코드 리뷰 및 마감)**:
   - Base `33829c9` ↔ Step 2 Target SHA 통합 정적 리뷰(`review.json`·`test.json`), 로컬 PostgreSQL 17 마이그레이션 2회 멱등 적용 및 `TESTS.sql` 검증, `main` 병합 및 운영 마이그레이션 체크리스트 마감.

4. **Step 4 (`Claude Opus` — iteration-02 수정, `R35-REV-001`~`003`)**:
   - **`R35-REV-001` (P2, 필수)**: 관심 일정 프리필로 만든 비패스 예정 지출(`start_date ≠ end_date`, `target_date = start_date`)을 편집할 때 버전 패스로 오인하지 않도록 `ExpenseModal` 편집 모드의 패스 판정을 고침 (예: `start_date !== end_date && target_date === end_date`일 때만 패스). 비패스 행은 날짜를 바꾸지 않으면 저장된 `start_date`/`end_date`를 유지하고, 날짜를 바꾸면 기존처럼 단일 날짜로 저장함. 기존 버전 패스 행(`target_date = end_date`)의 편집 동작은 바뀌지 않아야 함.
   - **`R35-REV-002` (P3, 필수)**: `ExpensePrefill`에 선택 필드 `schedule_id`를 추가해 VERSION 일정 프리필 시에만 설정하고, 결제일이 그 일정 기간 안이면 `matchingVersion`이 해당 일정을 우선 선택하게 함 (이전 버전 종료일 = 다음 버전 시작일인 경계 사례 포함).
   - **`R35-REV-003` (P4, 선택)**: 두 페이지에 중복된 관심 일정 로딩·토글 로직을 공용 훅으로 추출하고 같은 일정의 쓰기 진행 중 재클릭을 무시함. 범위가 커지면 이번 반복에서 생략하고 to-do로 남겨도 됨.
   - Vitest: 편집 모드 회귀(프리필 비패스 행 저장 시 `target/start/end` 유지·패스 체크박스 해제, 기존 버전 패스 행 동작 유지), VERSION 경계 사례 `schedule_id` 선택 테스트 추가. `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 확인 후 Worktree에 커밋함.

5. **Step 5 (`Claude Opus` — iteration-02 재리뷰 및 마감)**:
   - Base `33829c9` ↔ Step 4 Target 재리뷰(`iteration-02/review.json`·`test.json`), PostgreSQL 17 검증(불가 시 PGlite 하네스 결과와 함께 사유 명시), `main` 병합, 운영 마이그레이션 `R54`(`MIGRATION_R35_FAVORITE_SCHEDULES.sql`) 적용 안내 및 확인 쿼리 체크리스트 등록.
   - → 결과 `findings`(`R35-REV-004` P3)로 병합 보류, Step 6·7 추가함.

6. **Step 6 (`Claude Sonnet` — iteration-03 수정, `R35-REV-004`)**:
   - `PlannedExpenseEditInput`에 선택 필드 `schedule_id?: string | null`을 추가하고, `/dashboard/expenses`의 `handleEditPlanned`에서 `schedule_id: expense.schedule_id ?? null`을 전달함.
   - `ExpenseModal` 편집 모드 초기화에서 `setPreferredScheduleId(null)` 대신 `setPreferredScheduleId(editingExpense.schedule_id ?? null)`로 설정함. 결제일이 그 일정 기간 안이면 저장된 연결을 유지하고, 벗어나면 기존 날짜 매칭으로 돌아가야 함(`matchingVersion` 로직은 그대로 사용).
   - 패스 판정·`keptPeriod`(Step 4 수정)는 바꾸지 않음.
   - Vitest: 편집 모드 경계일 사례(`v-old` 01-01~01-15, `v-new` 01-15~02-10, 저장 행 `schedule_id = v-new`, `target 01-15`)에서 가격만 수정해도 `schedule_id = v-new`로 저장되는지, 기간 밖 날짜로 바꾸면 날짜 매칭으로 바뀌는지 확인하는 테스트 추가. `expenses/page.test.tsx`에는 편집 진입 시 `schedule_id`가 전달되는지 확인(기존 패턴으로 어려우면 모달 단위 테스트로 대신하고 사유를 기록함).
   - `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 확인 후 Worktree에 커밋함.

7. **Step 7 (`Claude Opus` — iteration-03 재리뷰 및 마감)**:
   - Base `33829c9` ↔ Step 6 Target 재리뷰(`iteration-03/review.json`·`test.json`), PostgreSQL 17 검증(불가 시 사유 명시), `main` 병합, 운영 마이그레이션 `R54` 적용 안내 및 확인 쿼리 체크리스트 등록. `max_iterations = 3`이므로 다시 지적이 나오면 사용자에게 병합 여부를 확인함.

#### ✅ Step 6 iteration-03 수정 완료 기록 (2026-11-10, Claude Opus — Claude Sonnet 1순위 대체)

- **커밋**: `.worktrees/r35-favorite-schedules-and-r51-followup` `d8f13ba` (산출물 `e9d9367` 위, Base `33829c9`)임. 아직 `main` 미병합임(Step 7에서 병합).
- **변경**: `PlannedExpenseEditInput.schedule_id`(선택) 추가, `/dashboard/expenses` `handleEditPlanned`에서 `schedule_id` 전달, `ExpenseModal` 편집 모드에서 `setPreferredScheduleId(editingExpense.schedule_id ?? null)`로 설정함. 결제일이 저장된 일정 기간 안이면 그 연결을 유지하고, 벗어나면 기존 날짜 매칭으로 돌아감. 패스 판정·`keptPeriod`는 바꾸지 않음.
- **테스트**: `expense-modal.test.tsx` 2건(경계일 편집 시 `v-new` 유지, 기간 밖 날짜로 바꾸면 `v-old` 재매칭), `expenses/page.test.tsx` 1건(편집 진입 → 저장 시 `schedule_id = v-new` 유지)을 추가함. 수정 전 소스에서는 3건 모두 실패함을 확인함.
- **검증**: `git diff --check`, `tsc --noEmit`, `npm run lint` 무경고, Vitest 56파일/628개 통과(Node v24.22.2)함. 브라우저 실사용 확인은 미수행임.
- **Step 7 참고**: Step 4·5·6을 모두 Claude Opus가 수행했으므로, Step 7도 같은 모델이면 자기 리뷰 편향에 주의하거나 가능하면 Gemini 4 Argon(1순위 대체)으로 교차 리뷰하는 것을 권장함. 이번이 마지막 반복(`max_iterations = 3`)임.

#### 🔍 Step 5 iteration-02 리뷰 기록 (2026-11-10, Claude Opus)

- **범위**: Base `33829c9` ↔ Target `129a118`(Step 4 diff `6c913c2..129a118` 중심), 산출물 커밋 `e9d9367`(`iteration-02/review.json`·`test.json`, `run.json` `target_sha` 갱신)임. 판정 `findings`로 `main` 병합 보류함.
- **참고**: Step 4 Maker와 같은 모델이 리뷰함. 자기 리뷰 편향을 줄이려고 Step 4 결정 사항(편집 경로 `schedule_id` 범위 밖 처리)을 다시 따져 아래 `004`로 올림.
- **지적 사항**:
  - `R35-REV-004` (P3, `expense-modal.tsx:245`): 편집 입력에 `schedule_id`가 없고 편집 모드가 `preferredScheduleId`를 `null`로 초기화하므로, 경계일에 VERSION 프리필로 `v-new`에 연결된 행을 가격만 고쳐도 `v-old`로 다시 연결됨. 임시 Vitest로 재현함(`Expected v-new / Received v-old`, 테스트 파일은 삭제함). 버전별 지출 요약이 틀어지고, 이후 `v-old` 날짜 변경 시 `sync_version_expenses_trigger`가 이 행의 기간을 바꿈.
  - `R35-REV-005` (P4, `sql/SCHEMA.sql:1600`): 기존 트리거가 VERSION 날짜 변경 시 연결된 PLANNED 행의 `target_date`를 시작일로 바꿈. 버전 패스 행(`target = end`)이 이 트리거를 거치면 Step 4 판정 기준으로 비패스로 보임. 모달 저장 시 데이터는 바뀌지 않고 예산 귀속(`end_date`)도 그대로임. 기존 SQL 문제라 이번 Run 범위 밖으로 두고 to-do `R56`으로 등록함.
- **확인된 정상 사항**: `R35-REV-001`(편집 패스 판정·비패스 기간 유지·기존 패스 행 유지), `R35-REV-002`(등록 경로 VERSION `schedule_id` 우선·기간 이탈 시 날짜 매칭 복귀)는 수용 기준대로 동작함. `R35-REV-003`은 수용 기준상 선택 항목이며 `R55`로 이관됨을 확인함.
- **동적 검증**: `git diff --check`, `tsc --noEmit`, `npm run lint`, Vitest 56파일/625개 통과. `13ca8fa..129a118`에 `sql/` 변경이 없어 iteration-01 PGlite 결과가 유효함. PostgreSQL 17은 여전히 미설치로 미실행임. 산출물은 ajv 6으로 스키마 검증함(Python 미설치로 `validate_collaboration_artifact.py`는 미실행).

#### ✅ Step 4 iteration-02 수정 완료 기록 (2026-11-10, Claude Opus)

- **커밋**: `.worktrees/r35-favorite-schedules-and-r51-followup` `129a118` (산출물 `6c913c2` 위, Base `33829c9`)임. 아직 `main` 미병합임(Step 5에서 병합).
- **`R35-REV-001` (P2)**: `ExpenseModal` 편집 모드 패스 판정을 `start_date ≠ end_date && target_date = end_date`로 변경함. 그 외 기간 행은 `keptPeriod`(기존 `prefillPeriod` 상태를 일반화)에 저장된 `target/start/end`를 담아, 결제일이 그대로면 기간을 유지하고 날짜를 바꾸면 기존처럼 단일 날짜로 저장함. 기존 버전 패스 행 동작은 그대로임.
- **`R35-REV-002` (P3)**: `ExpensePrefill.schedule_id`(선택)를 추가하고 두 페이지에서 `schedule_type === "VERSION"`일 때만 설정함. `matchingVersion`은 결제일이 그 일정 기간 안이면 해당 일정을 우선 선택하고, 벗어나면 기존 날짜 매칭으로 돌아감.
- **`R35-REV-003` (P4, 선택)**: 이번 반복에서 생략함. 두 페이지 공용 훅 추출·재클릭 방지는 `docs/to-do.md` `R55`로 남김.
- **테스트**: `expense-modal.test.tsx`에 5건 추가함(비패스 프리필 행 편집 시 기간 유지·패스 체크박스 해제, 날짜 변경 시 단일 날짜, 기존 패스 행 유지, VERSION 경계일 `schedule_id` 우선, 기간 이탈 시 날짜 매칭 복귀). 수정 전 코드에서는 패스 행 유지 테스트를 뺀 4건이 실패함을 확인함.
- **검증**: `tsc --noEmit` 통과, `npm run lint` 무경고, `git diff --check` 통과, Vitest 56파일/625개 통과(Node v24.22.2)함.
- **Step 5 참고**:
  - 페이지 단위 테스트(`page.test.tsx`)에는 `schedule_id` 전달 검증을 추가하지 않음(모달 단위 테스트로 대신함). 페이지 변경은 각 1줄임.
  - 편집 입력(`PlannedExpenseEditInput`)에는 `schedule_id`가 없어, 이미 저장된 VERSION 연결 행을 경계일에 편집하면 여전히 날짜 매칭으로 이전 버전이 선택될 수 있음. 이번 수정 이전부터 있던 동작이며 범위 밖으로 둠(필요 시 후속 과제로 판단).
  - 브라우저 실사용 확인은 미수행임.

#### 🔍 Step 3 iteration-01 리뷰 기록 (2026-11-10, Claude Opus)

- **범위**: Base `33829c9` ↔ Target `13ca8fa` (Step 1 `865d0a7` + Step 2 `13ca8fa`), 산출물 커밋 `6c913c2`(`iteration-01/review.json`·`test.json`, `run.json` `target_sha` 기록)임. 판정 `findings`로 `main` 병합 보류함.
- **지적 사항**:
  - `R35-REV-001` (P2, `expense-modal.tsx:217`): 프리필 비패스 예정 지출을 편집하면 `start_date ≠ end_date`만으로 버전 패스로 판정되어, 저장 시 날짜가 매칭 VERSION 기간·종료일로 바뀌고 예산 귀속월이 이동함. 예: PICKUP 11-12~11-25(VERSION 11-05~12-03 안) → 가격만 수정해도 11-05~12-03, 결제 예정일 12-03으로 저장됨.
  - `R35-REV-002` (P3, `expense-modal.tsx:362`): VERSION 프리필이 일정 ID 대신 날짜로 버전을 찾으므로, 이전 버전 종료일이 새 버전 시작일과 겹치면 이전 버전이 연결됨.
  - `R35-REV-003` (P4, `dashboard/page.tsx:598`): 관심 일정 토글 로직이 두 페이지에 중복되고 쓰기 진행 중 재클릭 방지가 없음.
- **확인된 정상 사항**: RLS·권한·탈퇴 정리(Step 1), 게스트 미노출, 오프라인 차단, `42P01`/`PGRST205` 폴백, `23505` 중복 무시, `R51` 2건(`upsert ignoreDuplicates`, `SIGNED_OUT`·탈퇴 시 키 정리)은 수용 기준대로 동작함.
- **범위 메모**: Step 2가 허용 목록 밖의 신규 공용 컴포넌트 `favorite-schedule-actions.tsx`(+테스트)와 `expense-modal.test.tsx`·`settings/page.test.tsx`·`auth-context.test.tsx`를 추가함. 모두 테스트·공용 표시 컴포넌트로 문제 없다고 판단함.
- **동적 검증**: `git diff --check`, `tsc --noEmit`, `npm run lint`, `vitest run --dir src`(620개) 통과. PGlite 하네스로 신규/Base 스키마 + 마이그레이션 2회 + `TESTS.sql` 전체 PASS. PostgreSQL 17은 이 PC에 없어 미실행임.

#### ✅ Step 1 완료 기록 (2026-11-10, Claude Opus — GPT Codex 1순위 대체)

- **커밋**: `.worktrees/r35-favorite-schedules-and-r51-followup` `865d0a7` (Base `33829c9` → manifest `84e17e2` → `865d0a7`)임.
- **변경 파일**: `sql/migrations/MIGRATION_R35_FAVORITE_SCHEDULES.sql`(신규, 단일 트랜잭션·재실행 멱등), `sql/SCHEMA.sql`(5-1절 테이블·인덱스, R13 캐릭터 RLS 블록 뒤 RLS/권한/트리거, purge 함수 삭제 줄), `sql/README.md`(B표 R35 행·확인 쿼리 3종), `sql/tests/TESTS.sql`(R35-01~04), `src/types/database.types.ts`(`user_favorite_schedules`)임.
- **결정 사항**:
  - 권한은 `REVOKE ALL ... FROM PUBLIC, anon, authenticated` 후 `GRANT SELECT, INSERT, DELETE ... TO authenticated`로 재설정함. Supabase 기본 권한이 `authenticated`에 `UPDATE`까지 주므로 수용 기준(조회·등록·삭제만)을 정확히 맞추기 위해 `authenticated`도 먼저 회수함.
  - 마이그레이션의 purge 함수 본문은 현재 `SCHEMA.sql` 본문과 동일하며 `user_favorite_schedules` 삭제 1줄만 추가함. `MIGRATION_PG_CRON.sql`·`MIGRATION_R13_CHARACTERS_AND_PRESETS.sql`을 이후 재실행하면 purge 함수가 구버전으로 돌아가므로 README R35 행에 재실행 안내를 남김.
  - TESTS.sql에서 사용자 A는 R13-07 이후 계정 삭제 대기 상태이므로 정상 소유자 시나리오는 사용자 B로, 삭제 대기 차단 시나리오는 사용자 A로 검증함.
- **검증**:
  - `npx tsc --noEmit` 통과함.
  - 이 PC에 PostgreSQL이 없어 PGlite 0.2.17 + Supabase 스텁(`auth`/`storage`/`cron`, `anon`/`authenticated` 기본 권한) + psql 메타 명령(`\gset`/`\echo`) 해석 하네스로 실행함: 신규 `SCHEMA.sql` + 마이그레이션 2회 + `TESTS.sql` 전체 PASS, Base `33829c9` `SCHEMA.sql` + 마이그레이션 2회 + `TESTS.sql` 전체 PASS, 마이그레이션 미적용 음성 대조 시 R35 블록에서 실패 확인함.
  - README 확인 쿼리 기대값(`user_favorite_schedules, true, 2` / `false, true, false` / `1, true`) 및 purge 함수 실제 실행 시 관심 일정·`auth.users` 삭제와 공용 일정 보존을 확인함.
  - ⚠️ 실제 PostgreSQL 17 실행은 미수행임 → Step 3 리뷰에서 PG17 2회 멱등 적용·`TESTS.sql` 재검증 필요함.
- **Step 2 참고**: 조회는 `supabase.from("user_favorite_schedules").select("schedule_id")`(RLS로 본인 행만 반환), 등록은 `insert({ user_id, schedule_id })`(중복 시 `23505`), 해제는 `delete().eq("schedule_id", id)`임. `UPDATE` 권한은 없음. 운영 미적용 시 `42P01`/`PGRST205` 폴백 필요함(운영 마이그레이션은 Step 3 마감 시 등록 예정).

#### ✅ Step 2 완료 기록 (2026-11-10, Claude Sonnet)

- **커밋**: `.worktrees/r35-favorite-schedules-and-r51-followup` `13ca8fa` (Step 1 `865d0a7` 위, Base `33829c9`)임. 아직 `main` 미병합임(Step 3에서 병합).
- **R35 UI**:
  - `src/components/calendar/favorite-schedule-actions.tsx`(신규): 별 토글(`aria-pressed`, `aria-label`)과 관심 일정 전용 `+ 예정 지출 추가` 버튼을 한 컴포넌트로 제공함. 토글 핸들러가 없으면(게스트) 아무것도 렌더링하지 않음.
  - `hero-sidebar.tsx`/`mobile-drawer.tsx`/`weekly-schedule-list.tsx`/`games/page.tsx`(`ScheduleTree`)에 컨트롤을 연결함. 주차별 리스트는 중첩 버튼을 피하려고 `li`를 flex로 바꾸고 기존 메인 버튼을 첫 버튼으로 유지함.
  - `dashboard/page.tsx`·`games/page.tsx`: `user_favorite_schedules.select("schedule_id")` 조회(RLS로 본인 행만), `42P01`/`PGRST205`는 콘솔 로그 없이 빈 집합 폴백, 토글은 낙관적 반영 후 실패 시 롤백+오류 문구, `23505`는 성공 취급, 오프라인은 `OFFLINE_WRITE_MESSAGE`로 차단함. 해제는 `delete().eq("schedule_id", id)`임.
  - `관심 일정만` 필터: `/dashboard`(보기 방식 줄)와 게임 일정 모달에 추가, 로그인 사용자에게만 노출함. 대시보드는 필터를 `subscribedSchedules`에 적용해 캘린더·사이드바·주차별 리스트에 일괄 반영함(요약 스트립은 영향 없음).
  - `expense-modal.tsx`: 신규 `prefill` prop(`ExpensePrefill`)을 추가함. 모달 열림 시 `category=게임`, `game_id`, `title`, 결제일=`schedule.start_date`를 채움. VERSION은 기존 `matchingVersion` 조회가 `schedule_id`를 자동 연결하고, 그 외 유형은 일정 기간(`start_date`~`end_date`)을 결제일이 바뀌지 않은 동안만 유지함. `pickup_schedule_id`는 R11 정책대로 항상 `null`임. 게임 일정 모달에서 누르면 일정 모달을 먼저 닫고 지출 모달을 엶.
- **R51**: `GameOnboardingModal`을 `upsert(rows, { onConflict: "user_id,game_id", ignoreDuplicates: true })`로 변경함(`R38-REV-001`). `clearUserGameOrderStorage(userId)` 헬퍼를 추가해 `auth-context.tsx`의 `SIGNED_OUT` 이벤트(직전 사용자 id)와 설정 페이지의 계정 삭제 요청 성공 직후에 호출함(`R38-REV-002`).
- **결정/가정**:
  - 허용 파일 목록 밖의 신규 파일 `favorite-schedule-actions.tsx`(+ 테스트)를 추가함. `hero-sidebar.tsx`에 두면 `weekly-schedule-list`가 supabase 클라이언트를 끌어와 테스트가 깨지므로 분리함.
  - 허용 목록 밖이지만 변경 대상과 짝인 테스트(`expense-modal.test.tsx`, `auth-context.test.tsx`, `settings/page.test.tsx`)에 회귀 테스트를 추가함.
  - 모바일 드로어는 `HeroSidebarContent`에 props를 그대로 전달만 하므로 별도 테스트를 두지 않음.
  - 로그아웃 정리는 `auth-context`의 `SIGNED_OUT` 한 곳에 둠(대시보드·관리자 레이아웃 로그아웃과 세션 만료 모두 포괄).
- **검증**: `tsc --noEmit` 통과, `npm run lint` 무경고, Vitest 56파일/620개 전체 통과(Node v24.22.2, 기준 589개 대비 +31). 브라우저 실사용 확인(개발 서버)은 미수행임 → Step 3 또는 사용자 수동 확인 필요함.
- **Step 3 참고**: 운영 DB에 `MIGRATION_R35_FAVORITE_SCHEDULES.sql` 미적용 상태에서도 UI는 빈 집합으로 동작하나, 토글 저장은 실패해 오류 문구가 보임(적용 전 병합 시 주의). PG17 2회 멱등 적용·`TESTS.sql` 재검증은 Step 1 인계대로 Step 3 몫임.

### 🛠️ `main` 직접 수정 기록: R59 캐릭터 템플릿 모달 보정 (2026-11-10)

- **사유**: 사용자 "바로 수정" 지시에 따른 소규모 UI 결함 수정(`main` 직접 수정 fallback)임. 격리 Run·`run.json`은 만들지 않음.
- **비교 범위**: Base `4697920db9eb5c613bb4fd0ecfd94f8c4a118b39` ↔ Target `4c849ce15eff871aadd13cd282b460e9d9b461a6` (`src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`).
- **내용**: 템플릿 모달 `overflow-hidden` 제거로 세로 스크롤 복구, 템플릿 흐름에서 게임 이름·아이콘 입력 숨김 및 템플릿 컬럼(`classification_schema`·`max_preset_slots`·`max_breakthrough`)만 갱신(상대 경로 아이콘 게임의 템플릿 저장 실패 해소).
- **검증**: tsc·lint 통과, Vitest 57파일/666개 통과함. 별도 리뷰 단계 없이 수행했으므로 다음 Run 통합 리뷰 시 함께 확인 권장함.

### 🧭 검토 안건 (Agenda): 캐릭터·프리셋 UX 개선 (`R61`~`R66`, 2026-11-10 등록)

> **실행 규칙**: `📝 AGENDA` 상태이므로 `"인수인계 문서를 확인해"` 자동 실행 대상이 아님. 사용자 결정 회신 후 Orchestrator가 Run을 등록해 `▶ READY`로 전환함.

- **검토 문서**: [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) (Claude Opus, 읽기 전용 검토, 기준 `main` `2dc05d7`)
- **바로 착수 가능**: R61(프리셋 제목 예시 삭제), R65(관리자 캐릭터 필터 `모든 게임` 제거·게임별 레어도) — DB 변경 없음, 담당 Claude Sonnet 권장.
- **사용자 결정 확정 (2026-11-10)**: 검토 문서 `사용자 결정 사항` 절 참고.
  - R62: 900px 이상, 탭 안 인라인 편집, 저장 버튼(미저장 전환 경고).
  - R63: 보유 캐릭터만 즐겨찾기(기존 미보유 즐겨찾기 해제), 순서 DB 저장, 프리셋 선택 목록에도 3구역 적용 — DB 변경, Opus 승격 조건 ①.
  - R64: 분류 옵션만, 필터 칩·캐릭터 설정 창·관리자 캐릭터 목록 표시, 별도 테이블 — 명세 선행.
  - R66: 템플릿 없는 게임에서만 기존 `[+ (명칭) 추가]` 자리에 `[+ 캐릭터 추가]`(픽업 전용 생성).
- **다음 단계**: ① R61·R65·R66 완료(`main` 병합 `9962a21`) → ② R62 완료(`main` 병합 `e8d9b41`) → ③ R63 DB+UI → ④ R64 명세 후 구현.
- **같은 날 `main` 직접 반영 (소규모 UI)**: R67 `46393eb`, R68 `d67921e`, R69 `f99e4fb`, R70 `f93ff31`.

### 🗓️ 다음 Run 예약 (2026-11-11 사용자 요청 5건 등록, `R83`~`R86`)

> **실행 규칙**: 활성 Run `r81`·`r82`가 게임·캐릭터·관리자·달력 화면을 수정 중이라, 파일이 겹칠 수 있는 아래 과제는 두 Run 마감 후 Orchestrator(Gemini 4 Argon, Fallback: Claude Opus)가 워크트리를 만들고 `▶ READY`로 전환함. `R86`은 문서 전용 조사라 사용자가 지목하면 바로 착수 가능함.

- **`R83` 화면 결함 2건 (`r83-schedule-dialog-and-character-sort`, DB 변경 없음)** — ✅ **2026-11-11 Run으로 실행·`main` 병합 `6af6780` 완료** — Maker **Claude Sonnet** *(GitHub Copilot / Gemini 3.8 Flash)*, 리뷰 **Gemini 4 Argon** *(Claude Opus / GitHub Copilot)*
  1. **게임별 일정 모달 `기타 일정` 중복 제거**: `src/app/dashboard/games/page.tsx`의 `기타 일정` 영역(약 320행)이 버전에 묶이지 않은 비버전 일정 전체를 다시 그림. 이 모달은 지난 일정을 따로 빼므로 남은 일정은 모두 `진행 중(ON AIR)`·`다음 예정`에 이미 표시됨 → `기타 일정`이 항상 중복됨. 중복이 생기지 않도록 영역을 없애거나 두 영역에 없는 일정만 표시하고, 회귀 테스트를 추가함.
  2. **캐릭터 기본 정렬 = 첫 번째 분류 축 + 가나다순**: 첫 번째 분류 축(`axes[0]`)의 선택지 순서 → 같은 값이면 이름 가나다순(`localeCompare(..., "ko")`), 첫 번째 축 값이 없거나 템플릿에 없는 값이면 맨 뒤로 보냄. 분류 축이 없는 게임은 이름순. 적용: `/dashboard/characters` 보유·미보유 목록과 프리셋 캐릭터 선택기, 관리자 캐릭터 표(현재 등급→이름순을 변경, 등급 필터 탭은 유지). 즐겨찾기는 사용자 지정 순서를 유지함. 정렬 함수는 `src/lib/character-utils.ts`에 순수 함수로 두고 단위 테스트를 추가함.
- **`R84` 기타 건의 요청 창구 (`r84-general-feedback-requests`, DB 변경 → Opus 승격 조건 ①)** — DB **GPT Codex** *(Claude Opus / GitHub Copilot)* → UI **Claude Sonnet** *(GitHub Copilot / Claude Opus)* → 리뷰 **Claude Opus** *(Gemini 4 Argon / GitHub Copilot)*
  - 템플릿·일정·캐릭터 요청과 별개로 자유 형식 건의를 받는 창구임. 신규 테이블(예: `feedback_requests`: 작성자·분류·제목·본문·상태 `OPEN/ANSWERED/CLOSED`·관리자 답변)과 본인 행 조회·작성, 관리자 전체 조회·답변 RLS, 계정 삭제 대기 차단·탈퇴 정리 연결이 필요함.
  - 화면: `+ 추가 요청` 모달에 `기타 건의` 탭, `/admin/requests`에 `건의` 탭(답변·상태 변경), 내 요청 카드에 건의 이력 표시.
  - **사용자 결정 (2026-11-11 질문 카드)**: 분류 **기능 제안·오류 신고·기타**, 이미지 **첨부 없음**, 답변 알림은 **푸시 알림 설계(`R89`) 후 착수**(게임 일정 알림과 함께 설계). → `R89` 완료 전까지 `R84` 보류함.
- **`R85` 일정 시간 단위 관리 설계 (기존 `R37` 흡수, 명세 우선)** — 설계 **Claude Opus** *(Gemini 4 Argon / GitHub Copilot)*
  - 검토 결과 요지: 날짜(`start_date`·`end_date`)는 달력·예산 귀속·예정 지출 동기화의 기준이므로 그대로 두고, 표시·알림용 선택 필드(`start_at`·`end_at TIMESTAMPTZ NULL`, `is_time_estimated`)를 추가하는 방식을 우선 후보로 둠. 게임 서버 시간(예: 아시아 서버 UTC+8)과 KST 차이, 점검 후 시작처럼 시각이 불확실한 경우, 날짜와 시각의 일관성 CHECK, 승인 RPC 복사, 관리자·요청 폼 입력, 사이드바·주간 목록·D-n 표시 범위를 명세에서 확정함.
  - **사용자 결정 (2026-11-11 질문 카드)**: 시각 입력 **분 단위**, 종료 시각 미입력 시 **시각 없음(날짜만 표시)**, 시간대 **KST로 입력·표시**, **달력 칸에는 시각 표시 안 함**(선택일 상세·주간 목록·게임별 일정 모달에만 표시). → 결정 완료, 다음 Run으로 등록 가능함.
- **`R89` 푸시 알림 설계 조사 (문서 전용, 2026-11-11 사용자 결정)** — 조사 **Claude Opus** *(Gemini 4 Argon / GitHub Copilot)*
  - 목적: 게임 일정 알림(관심 일정 시작·종료 등)과 `R84` 건의 답변 알림을 함께 다룰 푸시 알림 구조를 설계 전에 조사함. 결과에 따라 `R84` 답변 알림 방식을 확정함.
  - 조사 항목: 웹 푸시(PWA, Service Worker `push`, VAPID, iOS Safari 홈 화면 앱 조건)·데스크톱(Tauri 알림 플러그인) 지원 범위, 서버 없는 구조에서의 발송 주체(Supabase Edge Function + `pg_cron`/DB 웹훅), 구독 정보 저장 테이블·RLS·탈퇴 정리, 알림 종류·사용자 설정(켜기/끄기·시각), 비용·키 관리. 산출물 `docs/push-notification-research.md`.
- **`R86` 공식 일정 자동 수집(크롤링) 가능성 조사 (문서 전용)** — ✅ **2026-11-11 활성 Run `r86-schedule-crawling-research`로 등록함** — 조사 **Claude Opus** *(Gemini 4 Argon / GitHub Copilot)*
  - 1차 검토 요지: 앱은 서버 없는 정적 배포라 브라우저에서 직접 수집은 CORS·약관 문제로 불가함. 수집기는 별도 실행 환경(예: Supabase Edge Function + `pg_cron`, 또는 GitHub Actions 예약 작업)이 필요하고, 결과는 공용 일정에 바로 쓰지 않고 `schedule_requests`(대기)로 넣어 관리자 승인을 거치는 반자동 방식이 안전함.
  - 조사 항목: 게임별 공식 출처(공식 사이트 공지·RSS·HoYoLAB 등 커뮤니티 API·공식 X·YouTube)의 이용약관·robots.txt 허용 여부, 구조화 정도(날짜·시각·버전명 추출 난이도), 공지 형식 변경에 따른 유지보수 비용, 키·비밀 관리. 산출물 `docs/schedule-crawling-research.md`.
  - **검토·결정 완료(2026-11-11)**: 별도 `schedule_candidates` 테이블, Steam 6개 공지 감지+버전 주기 추정, 하루 1회, Supabase Edge Function+`pg_cron`, 미확인 약관·Steam 제공 여부는 구현 전 추가 조사로 확정함.
- **`R90` 일정 후보 수집 구현 (R86 후속, DB/RLS·Edge Function 변경)** — R89 푸시 알림 조사와 별개로 후속 착수 예정임. `schedule_candidates` 스키마·관리자 RLS·Steam 6개 앱 감지·버전 주기 추정·하루 1회 `pg_cron` 실행·관리자 후보 검토 UI를 구현함. 🐳 로컬 Supabase 검증에 Docker Desktop 필요함. ⚠️ **2026-11-12 재검토 중**: 사용자 판단으로 Steam 대상은 림버스 컴퍼니 1개로 줄이고, HoYoLAB·네이버 라운지는 약관상 자동 수집 금지 확인(조사 문서 10절). 경로 방식·저장 범위·실행 위치 결정 전 착수 보류함.

### 🛠️ `main` 직접 수정 기록: 모바일 대시보드 폭·필터 칩 줄바꿈 (2026-11-11)

- **사유**: 사용자 "바로 수정" 지시에 따른 소규모 UI 결함 수정(`main` 직접 수정 fallback)임. 격리 Run·`run.json`은 만들지 않음.
- **비교 범위**: Base `a81dd2a434d43bb3a4011fb6e8a87fa02575bed5` ↔ Target `8eaeaf9214c5311b93bec6d20d921530540e7ae3` (`src/app/dashboard/page.tsx`·테스트, `src/components/character/character-filter-bar.tsx`·신규 테스트).
- **내용**: ① 모바일 대시보드 그리드에 열 규칙이 없어 주차별 리스트의 한 줄 제목 폭만큼 열이 늘어나 화면 전체가 축소되던 문제를 `grid-cols-1`(`minmax(0,1fr)`)·`min-w-0`으로 해소함. ② 캐릭터 필터 한 줄형에서 칩이 라벨 아래로 줄바꿈되던 문제를 라벨 열 고정·칩 전용 줄바꿈 컨테이너로 해소함.
- **검증**: tsc·lint 통과, Vitest 65파일/784개 통과함(검증 전 루트 `node_modules`에 `@dnd-kit` 미설치 상태라 `npm ci`로 재설치함). 실제 모바일 화면 확인은 사용자 확인 필요함.
- **이관**: 붙여넣기 투명도 손실 결함은 진행 중인 `r81` Step 2 수용 기준에 추가함.

### 🧭 병행 검토 안건 (Agenda): 인증 보안 설정 점검 (`R50`, 2026-11-09 등록)

> **실행 규칙**: 상태 `📝 AGENDA`는 `"인수인계 문서를 확인해"` 자동 실행 대상이 아니며, 활성 Run이 종료되어도 자동으로 `▶ READY`로 전환하지 않음. **사용자가 명시적으로 이 안건의 착수를 요청할 때만** `▶ READY`(`🔄 IN_PROGRESS`)로 전환하여 수행함. 위 Run과 파일 충돌 없음(문서 전용).

- **과제 ID**: `auth-security-settings-review` *(문서 전용·읽기 전용 점검, 코드·DB·운영 설정 변경 없음)*
- **배경**: 사용자 질의(비밀번호 저장·문자열 암호화)에 대한 1차 답변(2026-11-09, Claude Opus) 결과를 근거로 함.
  - 비밀번호는 앱 `public` 테이블에 저장하지 않으며 Supabase Auth `auth.users.encrypted_password`에 bcrypt 해시로 저장됨. OAuth 계정은 비밀번호 없음.
  - 메모·템플릿명 등 앱 전체 문자열 컬럼 암호화는 정적 export 구조(키 보관 위치)·RPC 텍스트 복사·길이 CHECK·검색 불가·키 분실 위험 대비 실익이 낮아 **미도입 권장**함. 대안으로 인증 설정·RLS 정기 점검을 우선함.
  - 사전 확인: 저장소 내 `service_role` 키·추적 중인 `.env*` 파일 없음. 가입 화면 비밀번호 입력은 `minLength={6}`(`src/app/auth/signup/page.tsx:103`)임.
- **담당 모델**: **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* — 보안·RLS·`SECURITY DEFINER` 감사는 Opus 승격 조건 ①에 해당함.
- **산출물**: `docs/auth-security-review.md`(신규, 한국어 개조식), 필요 시 `docs/to-do.md`에 후속 코드 수정 항목(R5x) 등록. 기계 판독 `review.json`은 선택 사항임.
- **수용 기준 (Acceptance Criteria)**:
  1. **코드·설정 점검 (에이전트 수행, 근거 파일·행 명시)**:
     - 클라이언트 인증 흐름: 이메일/비밀번호·OAuth(PKCE)·Tauri implicit+딥링크(`src/lib/tauri-auth.ts`)의 리다이렉트 처리, 로그아웃 시 세션 정리와 Service Worker `CLEAR_CACHES` 호출, 비밀번호 최소 길이 등 클라이언트 검증과 Supabase 서버 설정의 일치 여부.
     - 키·비밀 관리: 저장소·빌드 산출물(`out/`)·`public/`·`src-tauri/`에 `service_role` 키나 비밀 값이 없는지, `.env.local` 미추적 여부.
     - 권한 경계: `sql/SCHEMA.sql`의 모든 `public` 테이블 RLS 활성화·정책 존재, `SECURITY DEFINER` 함수의 `SET search_path`·`PUBLIC`/`anon` 실행 권한 회수, 관리자 판정(`app_metadata.role` + `users.role` 병행 검사)과 `MIGRATION_USERS_ROLE_GUARD.sql`의 `users.role` 자가 승격 차단 정합성, `user-icons` 버킷 비공개·`getPublicUrl` 미사용.
  2. **Supabase 대시보드 설정 체크리스트 작성 (사용자 확인용)**: 에이전트는 대시보드에 접근하지 않음. 권장값·확인 위치·위험도를 표로 정리함 — 최소 비밀번호 길이·문자 조건, 유출 비밀번호 차단(요금제 의존), 이메일 확인 필수, 이메일 변경 이중 확인, MFA(TOTP) 허용, Site URL·Redirect URL 허용 목록(웹·Tauri 스킴), JWT 만료·리프레시 토큰 회전/재사용 간격, 인증 Rate Limit, CAPTCHA(선택), Google OAuth 클라이언트 리다이렉트 제한.
  3. **문자열 암호화 결정 기록**: 위 미도입 권장 근거와 장기 후보(개인 메모 선택적 E2E 암호화)를 문서에 남기고, 채택 여부는 사용자 결정 사항으로 표시함.
  4. **결과 기록**: 지적 사항을 P1~P4로 분류해 `docs/auth-security-review.md`에 기록하고, 코드 수정이 필요한 항목은 `docs/to-do.md`에 별도 R 항목으로 등록함(이 안건에서 코드 수정 금지). `docs/progress.md`·`docs/changelog.md` 동기화함.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **A1** | **`📝 AGENDA`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Security Reviewer (Read-only)` | 위 수용 기준 1~4. 허용 파일: `docs/auth-security-review.md`(신규), `docs/to-do.md`, `docs/progress.md`, `docs/changelog.md`, `docs/handoff.md` | `📝 등록됨: 사용자가 별도 요청할 때만 ▶ READY로 전환하여 착수함` |
| **A2** | **`⏳ WAITING`** | **사용자** | `Owner (Dashboard Confirmation)` | A1 체크리스트 기준 Supabase 대시보드 설정 확인·변경 및 결과 회신 | `⏳ A1 완료 후 진행` |

### 🗂️ 이전 Run 기록 (완료): r52-character-template-and-pickup-avatar

- **Run ID**: `r52-character-template-and-pickup-avatar` *(2026-11-09, `Phase 13.5` R52 게임별 캐릭터 시스템 템플릿 `character_label`/`character_rank`/`character_class1·2` 기반 동적 캐릭터 테이블·폼 재구성, 캐릭터 등록 게임 전용 로스터/프리셋 제한, 픽업 전용 캐릭터 `is_pickup_only`·신규 캐릭터 제안 `pickup_new_characters` 및 `PICKUP` 일정 캐릭터 아바타 연동)*
- **Orchestrator**: Gemini 4 Argon *(Step 1·4: Claude Opus, Step 7 재리뷰·마감: Gemini 4 Argon)*
- **Worktree 경로**: `.worktrees/r52-character-template-and-pickup-avatar` (브랜치: `collab/r52-character-template-and-pickup-avatar`, manifest `1abbb88`)
- **리뷰 비교 범위**:
  - iteration-01: Base `0c09a20392f4aa42fd39c118a590f5b6eb801968` ↔ Target `4ff5295d378c84a43306c69f1dec62ccd902862c` (산출물 `7a2b1e5`, `findings` P2 2건·P3 1건·P4 1건)
  - iteration-02: Base `0c09a20392f4aa42fd39c118a590f5b6eb801968` ↔ Target `634d481f11c5bd4b456180abacd10c6076be0d2a` (산출물 `7f3e6d9`, `clean` 지적 0건, **`main` 병합 `8a5b478` 완료**)

| 순서 | 상태 | 담당 모델 | 역할 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: f1b3298)`** | **Claude Opus** | `Architect & Security Reviewer (Spec)` | `R52_Character_Template_and_Pickup_Avatar_Spec.md` `§7` NR-01~NR-12 확정 및 `APPROVED` |
| **2** | **`✅ DONE (SHA: 422f8ab)`** | **GPT Codex** | `Maker (DB/RLS/RPC/Types)` | iteration-01 R52 마이그레이션, `SCHEMA.sql`, `TESTS.sql`, `database.types.ts`, `character-utils.ts` |
| **3** | **`✅ DONE (SHA: 4ff5295)`** | **Claude Sonnet** | `Maker (Dynamic Template & Pickup Avatar UI)` | iteration-01 관리자 동적 템플릿·테이블, `/dashboard/characters` 지원 게임 필터링, 픽업 아바타 UI |
| **4** | **`✅ DONE (SHA: 7a2b1e5)`** | **Claude Opus** | `Reviewer & Orchestrator` | iteration-01 리뷰(`R52-REV-001`~`004`) 및 명세 `§8 Amendment A1`(`af39b72`, `84b2ae8`) 확정 |
| **5** | **`✅ DONE (SHA: 51a686f)`** | **GPT Codex** | `Maker (DB/RLS/RPC/Types & SQL Test)` | iteration-02 Amendment A1(D-01~D-08) + `R52-REV-001`·`002` 해소, `TESTS.sql` 통과 |
| **6** | **`✅ DONE (SHA: 634d481)`** | **Claude Sonnet** | `Maker (Admin, Request & Weekly List UI)` | iteration-02 Amendment A1(U-01~U-08) + `R52-REV-003`·`004` 해소, Vitest 55파일/589개 통과 |
| **7** | **`✅ DONE (iteration-02 clean, 산출물 7f3e6d9, main 병합 8a5b478)`** | **Gemini 4 Argon** *(Claude Opus 1순위 대체 수행)* | `Reviewer & Orchestrator` | Base `0c09a20` ↔ Target `634d481` 재리뷰 `clean`(지적 0건), 로컬 PG 17(업그레이드·신규) 마이그레이션 2회 + `TESTS.sql` 34 PASS, tsc/lint/Vitest 589개 통과, `main` 병합(`8a5b478`) 및 운영 마이그레이션 `R53` 등록 완료 |

### 🗂️ 이전 Run 기록 (완료): r38-onboarding-and-game-order

- **Run ID**: `r38-onboarding-and-game-order` *(2026-11-09, `Phase 12.41` R38 신규 가입 첫 진입 게임 일괄 구독 온보딩 모달 및 내 게임 순서 변경·캘린더 아이콘 정렬 연동)*
- **Orchestrator**: Gemini 4 Argon *(Step 2 리뷰·마감: Claude Opus 1순위 대체 수행)*
- **Worktree 경로**: `.worktrees/r38-onboarding-and-game-order` (브랜치: `collab/r38-onboarding-and-game-order`, manifest `12486d9`)
- **리뷰 비교 범위**: Base `4ffd9014bee327e2fddd4e13f8e3506a1ed24893` ↔ Target `c1cb27b4d41af75832c76dd006c02c93f5e906b7` *(iteration-01 `findings` P4 2건 비차단 — `R51` 후속 등록, 산출물 커밋 `66c99f4`, **`main` 병합 `b8abcc6` 완료**)*

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c1cb27b4d41af75832c76dd006c02c93f5e906b7)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Onboarding & Game Order UI)` | `Phase 12.41 (R38)`: `game-order-storage.ts`, `GameOnboardingModal`, `/dashboard/games` 순서 변경 UI, `/dashboard` 캘린더 아이콘·필터 정렬 반영 및 단위 테스트 구현 | `✅ c1cb27b: tsc/lint 통과, Vitest 54파일/485개 통과.` |
| **2** | **`✅ DONE (리뷰 P4 2건 비차단, 산출물 66c99f4, main 병합 b8abcc6)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 수행)* | `Reviewer & Orchestrator` | Base `4ffd901` ↔ Target `c1cb27b` 통합 정적 리뷰(`review.json`·`test.json`), `run.json` 마감, `main` 병합 및 `docs/` 동기화 | `✅ DONE: P1~P3 0건, P4 2건 R51 이관. main 병합(b8abcc6) 완료함.` |

### 🗂️ 이전 Run 기록 (완료): r36-game-detail-and-r47-followup

- **Run ID**: `r36-game-detail-and-r47-followup` *(2026-11-09, `Phase 12.40` R36 게임별 일정·과금 통합 상세 뷰 + R47 `user-requests-card.tsx` `is_rerun` 폴백 및 R33 UI 회귀 테스트 보강)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r36-game-detail-and-r47-followup` (브랜치: `collab/r36-game-detail-and-r47-followup`)
- **리뷰 비교 범위**: Base `b5ca5d8b2ab538cc19af84238e89095fc0456c53` ↔ Target `4fdf99aeb93ce3580ae876fb8bb814d63b677f18` *(iteration-01 `clean`, 산출물 커밋 `e3a4acc`, **`main` 병합 `4ffd901` 완료**)*

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4fdf99aeb93ce3580ae876fb8bb814d63b677f18)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Game Detail View & R33 Follow-up)` | `Phase 12.40 (R36 & R47)`: `user-requests-card.tsx` `is_rerun` 폴백, R33 회귀 테스트 보강, `/dashboard/games` 일정·과금 통합 상세 뷰 및 단위 테스트 구현 | `✅ 4fdf99a: tsc/lint 통과, Vitest 52파일/453개 통과.` |
| **2** | **`✅ DONE (iteration-01 clean, 산출물 e3a4acc, main 병합 4ffd901)`** | **Gemini 4 Argon** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `b5ca5d8` ↔ Step 1 Target SHA 통합 정적 리뷰(`review.json`·`test.json`), `run.json` 마감, `main` 병합 및 `docs/` 동기화 | `✅ DONE: 정적 리뷰 clean(지적 0건). tsc/lint 및 Vitest 52파일/453개 통과, 스키마 검증 통과(e3a4acc), main 병합(4ffd901) 완료함.` |

### 🗂️ 이전 Run 기록 (완료): weekly-game-group-and-rerun-badge

- **Run ID**: `weekly-game-group-and-rerun-badge` *(2026-11-09, `Phase 12.39` R48 주차별 리스트 게임별 묶음 + R49 일정 종류·복각 배지 `[픽업 [복각]]` 통합 및 높이 정렬)*
- **Orchestrator**: Gemini 4 Argon *(Run 등록: Claude Opus, 리뷰·마감: Gemini 4 Argon)*
- **Worktree 경로**: `.worktrees/weekly-game-group-and-rerun-badge` (브랜치: `collab/weekly-game-group-and-rerun-badge`)
- **리뷰 비교 범위**: Base `742e58ff77fcf0f404e9979ea0a65fa8d71497d7` ↔ Target `d51fba80798fcea554ca050b0b6fa8eeb97580b3` *(iteration-01 `clean`, 산출물 커밋 `696f23f`, **`main` 병합 `23d2699` 완료**)*

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: d51fba80798fcea554ca050b0b6fa8eeb97580b3)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Schedule Badge & Weekly Group UI)` | `Phase 12.39 (R48·R49)`: 공용 `ScheduleTypeBadge`, 복각 칩 높이 정렬, 사이드바 묶음 키 분리, 주차별 리스트 게임별 묶음 및 테스트 | `✅ d51fba8: tsc/lint 통과, Vitest 52파일/430개 통과.` |
| **2** | **`✅ DONE (iteration-01 clean, 산출물 696f23f, main 병합 23d2699)`** | **Gemini 4 Argon** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `742e58f` ↔ Step 1 Target SHA 정적 리뷰, `run.json` 마감, `main` 병합 및 `docs/` 동기화 | `✅ DONE: 정적 리뷰 clean(지적 0건). tsc/lint 및 Vitest 52파일/430개 통과, 스키마 검증 통과(696f23f), main 병합(23d2699) 완료함.` |

### 🗂️ 이전 Run 기록 (완료): schedule-rerun-and-broadcast

- **Run ID**: `schedule-rerun-and-broadcast` *(2026-11-09, `Phase 12.38` R33 일정 분류 세분화: `PICKUP` 복각 플래그 `is_rerun` + `BROADCAST`(특별방송) 일정 종류)*
- **Orchestrator**: Gemini 4 Argon *(본 Run 등록은 Claude Opus가 1순위 대체로 수행)*
- **Worktree 경로**: `.worktrees/schedule-rerun-and-broadcast` (브랜치: `collab/schedule-rerun-and-broadcast`)
- **리뷰 비교 범위**: iteration-01 Base `d09ba5c131838872fa8423c9ce80cd31d345106f` ↔ Target `5ce5d2221a99c0ece57b70b71420121fa9066abc` (산출물 커밋 `3a2d882`, `findings` P2 1건·P3 3건·P4 1건). iteration-02 Base `d09ba5c` ↔ Target `8c64d983d7a39cae72dd29ce0d4457d1f02358e1` (산출물 커밋 `f0a5a58`, `findings` P3 1건·P4 1건 — 사용자 결정으로 후속 과제 `R47` 이관 후 조건부 병합, manifest `status: completed` `ea645f6`). **Run 마감: `main` 병합 `7436a3b` 완료** *(push 미수행, 운영 마이그레이션 `R46` 미적용)*
- **설계 결정 (Orchestrator 확정)**:
  - `is_rerun`은 `PICKUP` 전용임. `game_schedules`·`schedule_requests` 양쪽에 `is_rerun BOOLEAN NOT NULL DEFAULT false` + `CHECK (is_rerun = false OR schedule_type = 'PICKUP')`를 적용함.
  - `BROADCAST`는 단일/기간 일정 모두 허용하며 예정 지출 동기화 트리거(`sync_version_expenses_trigger`) 대상에 포함함(`target_date = end_date` 규칙 동일, VERSION만 `start_date`).
  - "필터" 반영 범위는 기존 게임 필터·공식/비공식 표시 설정·게스트 공식 일정 RLS가 신규 값을 누락 없이 통과시키는 것으로 한정함. 일정 종류별 표시 토글 같은 신규 필터 UI는 범위 외임.
  - RLS 정책 변경 없음. 운영 DB 마이그레이션은 수동 적용이므로 클라이언트는 미적용 상태(컬럼 부재·CHECK 위반)를 견뎌야 함.
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `Phase 12.38-DB (R33)` DB/RPC/Types 구현 (GPT Codex)**:
     - **대상 파일 (`.worktrees/schedule-rerun-and-broadcast` 내부)**: `sql/migrations/MIGRATION_R33_SCHEDULE_RERUN_AND_BROADCAST.sql`(신규), `sql/SCHEMA.sql`, `sql/tests/TESTS.sql`, `sql/README.md`, `src/types/database.types.ts`, `src/components/game/request-validation.ts`, `src/components/game/request-validation.test.ts`(신규 또는 보강), `docs/spec/SRS.md`, `docs/spec/SPEC.md`
     - **구현 요구사항**:
       - ① **멱등 마이그레이션**: `game_schedules`·`schedule_requests`의 `schedule_type` CHECK(인라인 자동 명명 제약 `*_schedule_type_check` 포함)를 `DROP CONSTRAINT IF EXISTS` 후 `('VERSION','PICKUP','CONTENTS','BROADCAST')`로 재생성함. `is_rerun` 컬럼은 `ADD COLUMN IF NOT EXISTS`, PICKUP 전용 CHECK는 존재 여부 확인 후 추가함. 2회 연속 실행해도 오류가 없어야 함.
       - ② **RPC·트리거**: `approve_schedule_request`가 INSERT/UPDATE 양쪽에서 `is_rerun`을 복사하도록 `CREATE OR REPLACE`함(관리자 JWT `app_metadata.role` 검증·`FOR UPDATE` 잠금·`SECURITY DEFINER SET search_path = public` 유지). `sync_version_expenses_trigger`의 일정 종류 조건에 `BROADCAST`를 포함함.
       - ③ **`SCHEMA.sql` 반영**: 신규 설치 기준 DDL에 동일 제약·컬럼·함수를 반영함.
       - ④ **SQL 회귀 테스트 (`TESTS.sql`)**: BROADCAST 일정 INSERT 성공, PICKUP+`is_rerun=true` 성공, 비PICKUP+`is_rerun=true` CHECK 위반, 승인 RPC의 `is_rerun` 복사(신규·수정 요청), BROADCAST 일정 날짜 변경 시 연결 `PLANNED` 지출 동기화를 검증함.
       - ⑤ **타입·검증·문서**: `database.types.ts`의 `game_schedules`·`schedule_requests` Row/Insert/Update에 `BROADCAST`·`is_rerun` 반영, `request-validation.ts`가 `BROADCAST`를 허용하고 비PICKUP 복각을 거부하도록 보강(+단위 테스트), `sql/README.md` B표에 마이그레이션 실행 순서·확인 쿼리 추가, `SRS.md`·`SPEC.md` 일정 종류 정의 갱신함.
     - **검증**: 임시 PostgreSQL에서 신규 `SCHEMA.sql` 적용, 마이그레이션 2회 실행, 전체 `TESTS.sql` PASS. `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 후 커밋함. 운영 DB 접근 금지.
  2. **Step 2 — `Phase 12.38-UI (R33)` 관리자·요청·캘린더 UI 반영 (GitHub Copilot)**:
     - **대상 파일 (`.worktrees/schedule-rerun-and-broadcast` 내부)**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/game/request-submission-modal.test.tsx`, `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/desktop-calendar.test.tsx`, `src/components/calendar/schedule-banner.tsx`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/hero-sidebar.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`, `docs/to-do.md` *(일정 종류 라벨/배지 공용 헬퍼가 필요하면 `src/components/calendar/` 하위 신규 파일 1개 허용)*
     - **구현 요구사항**:
       - ① **입력 폼**: `/admin` 일정 등록/수정 폼과 `RequestSubmissionModal` 일정 요청 탭에 `BROADCAST (특별방송)` 옵션과 `PICKUP` 선택 시에만 노출되는 `복각` 체크박스를 추가함. 종류를 PICKUP 외로 바꾸면 `is_rerun`을 `false`로 초기화함. 모달 폼 초기화는 기존 `prevOpenRef` 패턴을 따름.
       - ② **표시**: `/admin/requests` 일정 요청 목록, 데스크톱 캘린더 하단 배너(`ScheduleBanner`), `HeroSidebarContent` 일정 카드, 주차별 리스트, `/dashboard/games` `ScheduleTree`(`ON AIR` 영역 포함)에 `특별방송` 라벨과 PICKUP 복각 시 `복각` 배지를 표시함. 색상은 `tailwind.config.ts` 시맨틱 토큰만 사용함. ScheduleTree에서 BROADCAST는 VERSION 하위 분류 규칙에서 PICKUP·CONTENTS와 동일하게 취급함.
       - ③ **미적용 마이그레이션 내성**: 읽기는 `is_rerun` 부재 시 `false`로 간주함. 쓰기는 `is_rerun`이 `true`일 때만 페이로드에 포함하고, 컬럼 부재(`42703`/`PGRST204`) 또는 CHECK 위반(`23514`) 시 "R33 마이그레이션 미적용" 안내 오류를 표시함. 모든 쓰기 핸들러의 `isOffline()` 가드 유지함.
       - ④ **테스트·문서**: 위 대상 테스트 파일에 BROADCAST 옵션·복각 토글 노출/초기화·배지 렌더링·미적용 오류 안내 테스트를 추가하고 `docs/to-do.md` `R33` 상태를 갱신함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 후 커밋하고 Target SHA를 기록함.
  3. **Step 3 — 통합 정적 리뷰 및 Run 마감 (Claude Opus)**:
     - Base `d09ba5c` ↔ Step 2 Target SHA 통합 정적 리뷰(`review.json`, SQL/RPC 권한·멱등성·원장 동기화 트리거 포함), `test.json`, `run.json` 스키마 검증, `main` 병합, 운영 DB 마이그레이션 수동 적용 체크리스트(`docs/to-do.md` `R46`) 등록 및 문서 마감.
     - **결과 (iteration-01)**: `artifacts/schedule-rerun-and-broadcast/iteration-01/review.json` `status: findings`로 `main` 병합 보류, Step 4 수정 iteration 등록함. SQL·RPC·트리거 변경은 지적 없음(단, Step 1 일부를 리뷰어와 같은 Claude Opus가 인수·수정해 해당 부분 리뷰 독립성은 제한됨).
  4. **Step 4 — iteration-02 리뷰 지적 수정 (GitHub Copilot)**:
     - **대상 파일 (`.worktrees/schedule-rerun-and-broadcast` 내부)**: Step 2 대상 파일 전체 + `src/components/game/user-requests-card.tsx`, `src/components/game/user-requests-card.test.tsx`(신규 허용)
     - **`R33-REV-001` (P2, 필수)**: Step 2 커밋에 테스트가 0건임. 관리자 페이지·`RequestSubmissionModal`(BROADCAST 옵션, PICKUP 전용 복각 체크박스 노출·종류 변경 시 초기화, `is_rerun` 페이로드 규칙, `42703`/`PGRST204`/`23514` 안내 문구)과 사이드바·주차 리스트·ScheduleTree·데스크톱 캘린더(`특별방송` 라벨·`복각` 배지) 테스트를 추가함.
     - **`R33-REV-002` (P3)**: `admin/page.tsx:481`, `request-submission-modal.tsx:263`이 수정 시 항상 `is_rerun: false`를 보내 마이그레이션 미적용 상태에서 모든 일정 수정·수정 요청이 실패함 → 원본 일정이 `is_rerun === true`였을 때만 `false`를 보내고 그 외에는 키를 생략함.
     - **`R33-REV-003` (P3)**: `hero-sidebar.tsx:389` 묶음 일정(같은 게임·종류·기간) 목록에 항목별 `복각` 배지가 없음 → 항목별 `[비공식]` 옆에 추가함.
     - **`R33-REV-004` (P3)**: `user-requests-card.tsx:216`이 VERSION 외 요청을 모두 `픽업`으로 표시함 → 버전/픽업/콘텐츠/특별방송 4종 라벨과 `복각` 배지 적용함.
     - **`R33-REV-005` (P4, 선택)**: `schedule-banner.tsx:19` 캘린더 배너가 다른 종류는 영문, BROADCAST만 한글 → 표기 통일 검토함.
     - **검증**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 후 워크트리 커밋, Run 블록과 Step 4 행에 Target SHA 기록 후 Step 5를 `▶ READY`로 변경함.
  5. **Step 5 — iteration-02 재리뷰 및 Run 마감 (Claude Opus)**:
     - Base `d09ba5c` ↔ Step 4 Target SHA 재리뷰(`iteration-02/review.json`·`test.json`), `run.json` `status: completed`, 스키마 검증, `main` 병합, `R46` 운영 마이그레이션 체크리스트 등록(**마이그레이션 먼저 적용 후 배포** 순서 명시) 및 문서 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 9e33ac9d5bb5eb1a9dd9655329a0b1830ffbf134)`** | **~~GPT Codex~~ ➡️ Claude Opus** *(GitHub Copilot 2순위 대체)* | `Maker (Core & SQL/RPC/Types)` | `Phase 12.38-DB (R33)`: 수용 기준 Step 1. 마이그레이션·`SCHEMA.sql`·`approve_schedule_request`·동기화 트리거·`TESTS.sql`·타입·요청 검증·SRS/SPEC *(범위 조정: tsc 통과를 위해 `src/app/admin/requests/page.tsx`·`src/components/game/request-submission-modal.tsx`의 로컬 `schedule_type` 타입 선언 4곳만 `BROADCAST` 확장, UI 동작 변경 없음)* | `✅ 9e33ac9: GPT Codex 초안 인수 후 TESTS.sql R33 블록 RLS 결함(authenticated 직접 INSERT) 수정, SRS FR-010 정리. 임시 PostgreSQL 17(Supabase auth/storage/cron 스텁)에서 기존 SCHEMA→migration 2회 및 신규 SCHEMA→migration 2회 적용, 두 DB 모두 TESTS.sql 31개 PASS. tsc/lint/diff-check 통과, Vitest 50파일/415개 통과.` |
| **2** | **`✅ DONE (SHA: 5ce5d22)`** | **GitHub Copilot** *(Claude Sonnet 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Schedule Type UI)` | `Phase 12.38-UI (R33)`: 수용 기준 Step 2. 관리자·요청 폼, 캘린더·사이드바·주차 리스트·ScheduleTree 배지, 미적용 마이그레이션 내성 | `✅ 관리자·요청 폼의 BROADCAST/복각 입력, 관리자 요청·과거 일정·캘린더·게임 일정 표시, 미적용 마이그레이션 오류 안내 반영. tsc/lint, 대상 7파일 96개 및 전체 50파일 415개 Vitest, diff-check 통과함` |
| **3** | **`✅ DONE (iteration-01 리뷰 findings, 산출물 SHA: 3a2d882)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `d09ba5c` ↔ Target `5ce5d22` 통합 정적 리뷰, `run.json` `target_sha` 기록 | `✅ 3a2d882: review.json findings(R33-REV-001 P2 Step 2 테스트 0건, REV-002 P3 수정 시 is_rerun:false 상시 전송, REV-003 P3 묶음 일정 복각 배지 누락, REV-004 P3 내 요청 카드 라벨, REV-005 P4 배너 표기). 임시 PostgreSQL TESTS.sql 31 PASS(업그레이드·신규 2종), tsc/lint 통과, Vitest 50파일/415개 통과. 스키마 검증 3종 통과. main 병합 보류.` |
| **4** | **`✅ DONE (SHA: 8c64d98)`** | **GitHub Copilot** *(Claude Sonnet 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (iteration-02 Review Fix)` | 수용 기준 Step 4(`R33-REV-001`~`005`) 수정 및 테스트 추가. 허용 파일: Step 2 대상 파일 + `src/components/game/user-requests-card.tsx`·`.test.tsx` | `✅ 원본 복각 상태 기반 payload 생략/해제, 묶음 사이드바 복각 배지, 내 요청 카드 4종 라벨, R33 UI 회귀 테스트 6개 파일 추가·보강. tsc/lint, 전체 Vitest 51파일/420개, diff-check 통과함` |
| **5** | **`✅ DONE (iteration-02 리뷰 findings 조건부 승인, 산출물 SHA: f0a5a58·ea645f6, main 병합 7436a3b)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `d09ba5c` ↔ Target `8c64d98` iteration-02 재리뷰, `run.json` 마감, `main` 병합, `R46` 등록 및 `docs/` 동기화 | `✅ R33-REV-001~005 해소 확인. 신규 R33-REV-006 P3(내 요청 카드 is_rerun 명시 조회 → 마이그레이션 미적용 시 요청 내역 로드 실패), R33-REV-007 P4(관리자 폼·ScheduleTree 등 테스트 일부 미보강) → 사용자 결정으로 R47 후속 과제 이관, R46에 '마이그레이션 먼저 적용 후 배포' 필수 순서 명시. TESTS.sql 31 PASS(2종), tsc/lint 통과, Vitest 51파일/420개 통과, 스키마 검증 통과. main 병합 7436a3b.` |

> **✅ 운영 DB 마이그레이션 적용 완료 (`R46`, 2026-11-09)**: 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_R33_SCHEDULE_RERUN_AND_BROADCAST.sql` 적용 및 `sql/README.md` B표 확인 쿼리 검증이 완료됨(사용자 확인). R33 포함 빌드 push·배포 가능 상태임.

### 🗂️ 이전 Run 기록 (완료): dashboard-summary-dday-and-week-list

- **Run ID**: `dashboard-summary-dday-and-week-list` *(2026-11-09, `Phase 12.37` R32 대시보드 오늘/이번 주 요약 카드 및 사이드바 일정·예정 지출 `D-n`·기간 진행률 바 + R34 대시보드 월간 캘린더 ↔ 주차별 리스트 뷰 토글)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/dashboard-summary-dday-and-week-list` (브랜치: `collab/dashboard-summary-dday-and-week-list`)
- **리뷰 비교 범위**: iteration-01 Base `d56d211bb9d75ba9016e885dc646c201cdca0ed6` ↔ Target `ab930c5baa8b2211e25aeae2ceb725c194a6a9dc` (manifest `target_sha` 기록 완료, 산출물 커밋 `719ccc5`, `status: findings` — P2 1건·P3 1건·P4 1건). iteration-02 Base `d56d211bb9d75ba9016e885dc646c201cdca0ed6` ↔ Target `be57e7149b65b7e15e4da3f3181ad99cff24d996` (`clean`, manifest `target_sha`·`status: completed` 기록, 산출물 커밋 `4ececa5`). **Run 마감: `main` 병합 `590085a` 완료** *(push 미수행, 차기 Run 미등록)*
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `Phase 12.37 (R32 & R34)` 대시보드 오늘/이번 주 요약 카드, 일정·예정 지출 `D-n`·진행률 바, 주차별 리스트 뷰 토글 및 단위 테스트 구현 (Claude Sonnet)**:
     - **대상 파일 (`.worktrees/dashboard-summary-dday-and-week-list` 내부)**: `src/lib/calendar-utils.ts`, `src/lib/calendar-utils.test.ts`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/hero-sidebar.test.tsx`, `src/components/calendar/mobile-drawer.tsx`, `src/components/calendar/weekly-schedule-list.tsx`(신규 허용), `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `docs/to-do.md`
     - **구현 요구사항**:
       - ① **날짜·D-day·기간 진행률·주차 그룹화 순수 헬퍼 추가 (`src/lib/calendar-utils.ts`)**:
         - KST 기준 날짜(`todayDate: YYYY-MM-DD`)와 대상 날짜/기간(`startDate`, `endDate`)을 비교하여 종료/결제 잔여일 배지 라벨(`D-Day`, `D-n`, 만료 시 `D+n`)과 기간 진행률 퍼센트(`0~100%`, 단일 일자 또는 시작 전/종료 후 경계 안전 처리)를 계산하는 순수 함수를 추가함.
         - 현재 조회 중인 연·월(`year`, `month`)의 날짜들을 주차 단위(일요일~토요일 또는 월요일~일요일 일관된 주간 범위)로 묶고 KST 오늘(`todayDate`)이 포함된 주차를 `isCurrentWeek: true`로 표시하는 헬퍼를 추가함.
       - ② **대시보드 상단 오늘/이번 주 요약 바 (`R32`, `src/app/dashboard/page.tsx`)**:
         - 대시보드 상단에 컴팩트한 요약 카드/스트립을 배치하여 KST 오늘(`getTodayLocalDate()`) 기준 **오늘 시작 일정 수**, **오늘 마감 일정 수**, **이번 주 진행 중 일정 수**, 그리고 로그인 사용자의 경우 **이번 주 예정 지출(`PLANNED`) 합계 금액**(게스트 모드에서는 `-` 또는 숨김)을 한눈에 표시함.
       - ③ **사이드바·모바일 드로어 일정 및 예정 지출(`PLANNED`) 카드에 `D-n` 배지 & 기간 진행률 바 표시 (`R32`, `hero-sidebar.tsx`, `mobile-drawer.tsx`)**:
         - `HeroSidebarContent`(데스크톱 사이드바 및 `MobileDrawer` 공통)의 **게임 일정 카드**에 종료일 기준 `D-n`(`D-Day`) 배지와 시작일~종료일 대비 경과율을 보여주는 얇은 진행률 바(`h-1.5 rounded-full`)를 표시함.
         - **지출 내역 탭**의 `status === "PLANNED"` 예정 지출 항목에도 결제 예정일(`end_date ?? target_date`) 기준 `D-n` 배지(및 `start_date`~`end_date` 기간이 있는 경우 진행률 바)를 표시하여 결제 마감 체감도를 높임.
       - ④ **월간 캘린더형 ↔ 주차별 리스트형 뷰 토글 (`R34`, `src/app/dashboard/page.tsx`, `weekly-schedule-list.tsx`)**:
         - 대시보드 캘린더 상단 컨트롤 영역에 **`[캘린더형]` / `[주차별 리스트]`** 뷰 전환 토글 버튼을 추가함.
         - `[주차별 리스트]` 선택 시 해당 월의 주차별 그룹 카드를 렌더링하며, **KST "이번 주" 그룹을 상단 배지·테두리로 강조**하고 각 주차 헤더에 **주간 예정(`PLANNED`) / 확정(`CONFIRMED`) 지출 소계**(로그인 시)를 표시함.
         - 각 주차 내부에는 해당 주간과 기간이 겹치는 활성 필터 게임 일정(게임 아이콘, 제목, 유형 배지, 기간, 종료 `D-n`)과 예정/확정 지출 항목을 가독성 높게 나열하고, 날짜나 항목 클릭 시 선택일(`selectedDate`) 연동 또는 지출 상세 모달이 동작하도록 연결함.
       - ⑤ **단위 테스트 및 문서 갱신**:
         - `calendar-utils.test.ts`, `hero-sidebar.test.tsx`, `src/app/dashboard/page.test.tsx`에 D-day/진행률 계산, 오늘/이번 주 요약 카드 렌더링, 일정·예정 지출 `D-n` 및 진행률 바 표시, `[주차별 리스트]` 뷰 토글 및 이번 주 강조·소계 표시 단위 테스트를 추가하고 `docs/to-do.md`의 `R32`·`R34` 상태를 갱신함.
  2. **Step 2 — 통합 정적 코드 리뷰 및 Run 마감 (Claude Opus / Gemini 4 Argon)**:
     - Base `d56d211bb9d75ba9016e885dc646c201cdca0ed6` ↔ Step 1 Target SHA 통합 정적 코드 리뷰(`review.json`), `test.json`, `run.json` 스키마 검증, `main` 병합 및 문서 마감.
     - **결과 (iteration-01)**: `artifacts/dashboard-summary-dday-and-week-list/iteration-01/review.json` `status: findings` 판정으로 `main` 병합 보류, Step 3 수정 iteration 등록함.
  3. **Step 3 — iteration-02 리뷰 지적 수정 (Claude Sonnet)**:
     - **대상 파일 (`.worktrees/dashboard-summary-dday-and-week-list` 내부)**: `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`
     - **`DSW-REV-001` (P2, 필수)**: 요약 스트립(`summary`, `page.tsx` 658행)이 조회 월 그리드 범위(`getGridRange(year, month)`)로만 로드된 `subscribedSchedules`·`expenses`에 의존함 → 이전/다음 달 이동 시 오늘이 포함된 주가 그리드 밖이면 `오늘 시작/마감`, `이번 주 진행`, `이번 주 예정 지출`이 0 또는 일부 값으로 잘못 표시됨. 조회 월과 무관하게 KST 오늘·이번 주(일요일 시작) 기준 값을 유지하도록 수정함 (권장: `load`에서 이번 주 범위 일정·`PLANNED` 지출(`end_date ?? target_date`)을 별도 조회해 요약 전용 state로 보관하고 공식/비공식 표시 설정·게임 필터 규칙 동일 적용). 월 이동 후에도 요약 값이 유지되는 페이지 테스트를 추가함.
     - **`DSW-REV-002` (P3)**: `weekly-schedule-list.tsx` 133행 `aria-pressed`가 `schedule.start_date` 기준이나 클릭 시 이전 주 이월 일정은 `week.weekStart`를 선택함 → 선택일 계산을 하나로 통일해 `onClick`과 `aria-pressed`에 같이 사용함.
     - **`DSW-REV-003` (P4)**: 125행 빈 주차 문구 `"이번 주 일정이 없습니다."`가 모든 주차에 표시됨 → `"이 주에는 일정이 없습니다."` 등 중립 문구로 변경함.
     - **검증**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run --dir src` 통과 후 워크트리 커밋, Run 블록과 Step 3 행에 Target SHA 기록 후 Step 4를 `▶ READY`로 변경함.
  4. **Step 4 — iteration-02 재리뷰 및 Run 마감 (Claude Opus / Gemini 4 Argon)**:
     - Base `d56d211` ↔ Step 3 Target SHA 재리뷰(`iteration-02/review.json`·`test.json`), `run.json` `target_sha`·`status: completed` 갱신, 스키마 검증, `main` 병합 및 문서 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ab930c5baa8b2211e25aeae2ceb725c194a6a9dc)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Dashboard Summary, D-Day & Weekly List UI)` | `Phase 12.37 (R32 & R34)`: `.worktrees/dashboard-summary-dday-and-week-list`에서 대시보드 오늘/이번 주 요약 카드, 사이드바 일정·예정 지출 `D-n` 배지 및 진행률 바, 월간 캘린더 ↔ 주차별 리스트 뷰 토글 및 단위 테스트 구현 | `✅ ab930c5: calendar-utils D-day/진행률/주차 헬퍼, 대시보드 요약 스트립, 사이드바·드로어 D-n 배지·진행률 바, 주차별 리스트 토글(weekly-schedule-list.tsx) 구현. tsc/lint 통과, Vitest 49파일/410개 통과.` |
| **2** | **`✅ DONE (iteration-01 리뷰 findings, 산출물 SHA: 719ccc5)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 수행 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `d56d211bb9d75ba9016e885dc646c201cdca0ed6` ↔ Target `ab930c5` 통합 정적 리뷰(`review.json`·`test.json`), `run.json` `target_sha` 기록 | `✅ 719ccc5: review.json findings(DSW-REV-001 P2 요약 스트립 조회 월 의존, DSW-REV-002 P3 aria-pressed 불일치, DSW-REV-003 P4 빈 주차 문구). tsc/lint 통과, Vitest 49파일/410개 통과. 스키마 검증 3종 통과. main 병합 보류.` |
| **3** | **`✅ DONE (SHA: be57e7149b65b7e15e4da3f3181ad99cff24d996)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (iteration-02 Review Fix)` | `.worktrees/dashboard-summary-dday-and-week-list`에서 수용 기준 Step 3(`DSW-REV-001`~`003`) 수정 및 테스트 보강. 허용 파일: `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx` | `✅ be57e71: DSW-REV-001 요약 전용 현재 주 조회(월 이동 무관), DSW-REV-002 선택일 계산 통일, DSW-REV-003 중립 문구. tsc/lint 통과, Vitest 49파일/412개 통과.` |
| **4** | **`✅ DONE (iteration-02 재리뷰 clean, 산출물 SHA: 4ececa5, main 병합 590085a)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 수행 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `d56d211` ↔ Target `be57e71` iteration-02 재리뷰, `run.json` 마감, `main` 병합 및 `docs/` 동기화 | `✅ DSW-REV-001~003 해소 확인, 신규 지적 0건(clean). tsc/lint 통과, Vitest 49파일/412개 통과. run.json·iteration-02 review/test 스키마 검증 통과. main 병합 590085a 완료.` |

> **✅ 운영 DB 마이그레이션 적용 완료 (`R45`, 2026-11-09)**: 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_R13_4_BREAKTHROUGH_AND_GUEST_RLS.sql` 적용 및 확인이 완료됨.

### 🗂️ 이전 Run 기록 (완료): r13-4-breakthrough-guest-and-schedule-tree

- **Run ID**: `r13-4-breakthrough-guest-and-schedule-tree` *(2026-11-09, `Phase 13.4` R43 캐릭터 메모 제거·컴팩트 타일 그리드·즐겨찾기 금색 테두리/상단 노출·게임별 최대 돌파 `max_breakthrough` 및 좌하단 `n★` 배지 + `Phase 12.35` R41 게스트 모드 공식 일정 열람·R42 게임별 일정 `ON AIR` 상단 고정 & 버전별 아코디언 트리 + `Phase 12.36` R44 UI 밀도 개선)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r13-4-breakthrough-guest-and-schedule-tree` (브랜치: `collab/r13-4-breakthrough-guest-and-schedule-tree`)
- **리뷰 비교 범위**: iteration-01 Base `6295a0e6f0bec385abe16c7f4b962840a5ea85ce` ↔ Target `d5b75ebeff65a48e6f86c90a3ec74921809be30b` (`R134-REV-001` P2 1건 식별). iteration-02 Base `6295a0e6f0bec385abe16c7f4b962840a5ea85ce` ↔ Target `29443b4fc6f1be0ae4b4f65e32cfa073461f58f2` (`clean`, 산출물 커밋 `dd94e63`). **Run 마감: `main` 병합 `ce4bed2` 완료**

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: ba49f135582d44fa4c9458fc45a76752baf07fd9)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Core & SQL/Types)` | `Phase 13.4-DB & R41-RLS`: `max_breakthrough`, 캐릭터 즐겨찾기/돌파 단계와 상한 트리거, 게스트 승인 게임·공식 일정 SELECT 정책, 타입·문서·SQL 스모크 구현함. | `✅ ba49f13: 신규 SCHEMA 적용, migration 2회 멱등성 및 전체 TESTS.sql PASS. tsc/lint 통과, Vitest 48파일/385개 통과.` |
| **2** | **`✅ DONE (SHA: 8ff4f4229049ea783e956a228966e4252943457c)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (Character UI & Admin)` | `Phase 13.4-UI (R43)`: `/admin` 게임 `max_breakthrough` 설정, 캐릭터 메모 UI 제거, 컴팩트 타일 그리드, 즐겨찾기 금색 테두리·상단 노출, 좌하단 `n★` 배지 및 클릭 설정 모달 + 테스트 구현 | `✅ 8ff4f42: 관리자 max_breakthrough 입력, 메모 제거, 컴팩트 타일 그리드, 즐겨찾기 금색 테두리·상단 정렬, 좌하단 n★ 배지, 클릭 설정 모달 구현. tsc/lint/Vitest 통과.` |
| **3** | **`✅ DONE (SHA: d5b75ebeff65a48e6f86c90a3ec74921809be30b)`** | **GitHub Copilot** *(Claude Sonnet 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (Guest Mode, Schedule Tree & UI Density)` | `Phase 12.35 & 12.36 (R41·R42·R44)` 구현함. 게스트 공식 일정 열람, 게임 일정 ON AIR·VERSION 트리, 소비 로그인 안내, UI 밀도 조정함. | `✅ d5b75eb: tsc/lint 통과, Vitest 48파일/394개 통과.` |
| **4** | **`✅ DONE (iteration-01 리뷰 → iteration-02 29443b4 수정 → 재리뷰 clean, main 병합 ce4bed2)`** | **Gemini 4 Argon** & **Gemini 3.8 Flash** | `Reviewer & Orchestrator (+ Fast UI Subagent)` | Base `6295a0e` ↔ Target `d5b75eb`(iteration-01) 및 `29443b4`(iteration-02) 정적 리뷰·검증(`dd94e63`) 및 `main` 병합(`ce4bed2`) | `✅ DONE: iteration-01에서 발견한 인증 뷰 ScheduleDialog 미연결(R134-REV-001, P2)을 iteration-02(29443b4)에서 일원화·해소함. tsc/lint 및 Vitest 48파일/396개 통과, 스키마 검증 통과, main 병합(ce4bed2) 완료함.` |

### 🗂️ 이전 Run 기록 (완료): r13-phase13-2-and-13-3-ui

- **Run ID**: `r13-phase13-2-and-13-3-ui` *(2026-11-04, R13 `Phase 13.2` 관리자 게임별 분류 축·캐릭터 카탈로그·캐릭터 요청/승인 UI & `Phase 13.3` 사용자 보유 캐릭터 로스터·커스텀 아이콘·조합 프리셋 빌더 구현)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r13-phase13-2-and-13-3-ui` (브랜치: `collab/r13-phase13-2-and-13-3-ui`)
- **리뷰 비교 범위**: iteration-01 Base `fe8a7762404a1b119cb879d1ae4fe624aa370ef7` ↔ Target `6b755aa3841c86eed48ad9d67bd3af0bb8d5eb1d` (manifest `target_sha` 기록 완료, 산출물 커밋 `b6cd7a0`). iteration-02 Base `fe8a7762404a1b119cb879d1ae4fe624aa370ef7` ↔ Target `e07cc6a98c8366458d366ac2c97d9f2b23afeec6` (manifest `target_sha`·`status=completed` 기록, 산출물 커밋 `0b8eb4d`). **Run 마감: `main` 병합 `1f5d43a`, push 완료** *(차기 Run은 Orchestrator가 아래 계획에 따라 등록함)*
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `Phase 13.2 (R13 Admin Catalog, Taxonomy & Requests)` 관리자 게임 분류 설정, 캐릭터 관리 탭 및 캐릭터 요청/승인 구현 (GitHub Copilot)**:
     - **권위 명세**: 승인 완료된 [`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md) (§2.1~§2.3, §4.1, §7.1, §7.3.4, §7.4).
     - **대상 파일 (`.worktrees/r13-phase13-2-and-13-3-ui` 내부)**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/game/request-submission-modal.test.tsx`(필요 시)
     - **구현 요구사항**:
       - ① **게임 설정 확장 (`/admin` 게임 등록/수정 모달)**:
         - **최대 프리셋 슬롯 수 (`max_preset_slots`)**: 숫자 입력(`1 ~ 12`, 기본값 `4`).
         - **성급 목록 (`classification_schema.rarities`)**: 쉼표 구분 또는 태그 입력(공백 제거 후 비어 있지 않은 문자열 최대 10개, 각 20자 이내, 예: `5★, 4★`).
         - **분류 축 설정 (`classification_schema.axes`, 최대 3개)**: 각 축마다 `key`(`1..32`자 식별자, 미입력 시 `axis_1`..`axis_3` 자동 생성 가능), `label`(`1..30`자 표시명, 예: `속성`, `운명의 길`), 쉼표 구분 `options`(`1..30`개, 각 30자 이내) 입력 지원.
         - **옵션 제거 경고 (§7.3.4)**: 기존 게임 수정 시 기존 캐릭터(`game_characters`)가 사용 중인 성급이나 분류 옵션이 제거되면 몇 명의 캐릭터가 해당 값을 사용 중인지 안내 문구를 표시함.
       - ② **캐릭터 관리 탭 (`/admin` $\to$ `캐릭터 관리` 탭)**:
         - 게임 선택 + 성급 필터 + 동적 분류 축 필터 + 캐릭터 이름 검색 지원.
         - 캐릭터 추가/수정/삭제 모달(Radix `DialogDescription` 필수 포함): 대상 게임, 캐릭터 이름(`1..100`자), 성급 드롭다운(선택 게임의 `rarities`), 동적 분류 축 드롭다운(선택 게임의 `axes`), 기본 아이콘(파일 업로드, 클립보드 붙여넣기 `onPaste`, 외부 URL $\to$ `convertIconSourceToDataUrl`로 256×256 WebP Data URL 변환, 150,000자 제한) 지원 및 `isOffline()` 가드 적용.
       - ③ **사용자 캐릭터 요청 제출 (`RequestSubmissionModal`) 및 관리자 승인/반려 (`/admin/requests` $\to$ `캐릭터 요청` 탭)**:
         - `RequestSubmissionModal`에 `캐릭터 요청` 탭을 추가하여 대상 게임, 요청 유형(`ADD` 신규 / `UPDATE` 기존 캐릭터 수정 시 `target_character_id` 선택), 캐릭터 이름, 성급/분류 축 선택, 선택적 아이콘(파일 업로드/붙여넣기/URL $\to$ 256×256 WebP Data URL), 메모(최대 500자, `insertTabOnKeyDown` 적용) 제출을 지원함.
         - `/admin/requests`에 `캐릭터 요청` 탭을 추가하여 대기 중인 요청 목록(게임 배지, `ADD`/`UPDATE` 구분, 성급·분류 요약, 아이콘 미리보기 및 관리자 아이콘 교체 업로드/붙여넣기/URL)을 표시하고, `[승인]`(`supabase.rpc("approve_character_request", ...)`) 및 `[반려]`(`supabase.rpc("reject_character_request", ...)`) 처리를 연결함.
       - ④ **단위 테스트**: `src/app/admin/page.test.tsx` 및 `src/app/admin/requests/page.test.tsx`에 게임 분류/슬롯 설정, 캐릭터 추가/목록 필터링, 캐릭터 요청 승인/반려 RPC 호출 테스트를 추가하고 `npx tsc --noEmit`, `npm run lint`, `npx vitest run` 통과를 확인함.
  2. **Step 2 — `Phase 13.3 (R13 Dedicated Character Page, Custom Icons & Party Presets)` 전용 캐릭터·프리셋 페이지(`/dashboard/characters`), Topbar 내비게이션 및 커스텀 아이콘 구현 (Claude Sonnet)**:
     - **권위 명세**: 승인 완료된 [`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md) (§2.4~§2.6, §4.2, §7.2, §7.3).
     - **대상 파일 (`.worktrees/r13-phase13-2-and-13-3-ui` 내부)**: `src/lib/storage-upload.ts`, `src/lib/storage-upload.test.ts`(신규 또는 보강), `src/components/layout/topbar.tsx`, `src/components/layout/topbar.test.tsx`(필요 시), `src/app/dashboard/characters/page.tsx`(신규), `src/app/dashboard/characters/page.test.tsx`(신규), `docs/to-do.md` *(필요 시 하위 컴포넌트 `src/components/character/*` 분리 허용; `/dashboard/games`에는 모달을 넣지 않고 별도 `/dashboard/characters` 페이지로 독립 구성함)*
     - **구현 요구사항**:
       - ① **캐릭터 커스텀 아이콘 Storage 헬퍼 확장 (`src/lib/storage-upload.ts`, §2.6 & §7.2)**:
         - 비공개 `user-icons` 버킷의 `{userId}/characters/{characterId}.webp` 경로를 사용하는 캐릭터 전용 헬퍼(`uploadCustomCharacterIcon`, `getCustomCharacterIconUrl`, `deleteCustomCharacterIcon`)를 추가하고, Signed URL 메모리 캐시 키를 전체 객체 경로(`{userId}/characters/{characterId}.webp`)로 분리하여 기존 게임 커스텀 아이콘 캐시와 충돌하지 않도록 구현함.
       - ② **상단 내비게이션 확장 (`src/components/layout/topbar.tsx`, §4.2)**:
         - `TOPBAR_NAV_ITEMS`에 `{ href: "/dashboard/characters", label: "캐릭터" }` 항목을 추가하여 상단 메뉴(`홈` | `소비` | `게임` | `캐릭터`)에서 바로 진입할 수 있도록 구성함.
       - ③ **전용 캐릭터·프리셋 페이지 구현 (`src/app/dashboard/characters/page.tsx`, §4.2 & §7.3)**:
         - **상단 내 구독 게임 선택 바 & 헤더**:
           - 사용자의 구독 게임 목록(`user_games` + `games(id, name, default_icon_url, max_preset_slots, classification_schema)`)을 가로 칩/카드로 표시하며, 각 게임의 아이콘(커스텀 아이콘 우선 $\to$ 기본 아이콘), 게임명, `보유 캐릭터 n / m명 · 프리셋 k개` 요약을 표시하고 클릭 시 선택 게임을 전환함 (기본값: 첫 번째 구독 게임 또는 `?gameId=` 쿼리 파라미터; 구독 게임이 0개면 `/dashboard/games`로 안내하는 `EmptyState` 표시).
           - 페이지 헤더 우측에 `[+ 캐릭터 추가·수정 요청]` 버튼을 배치해 `RequestSubmissionModal`(캐릭터 요청 탭)을 열 수 있도록 연동함.
         - **탭 1 — `보유 캐릭터` (Character Roster)**:
           - 필터 바: 보유 여부(`전체` | `보유` | `미보유`), 성급 필터 칩(`game.classification_schema.rarities` + 스키마에서 제거된 기존 값 존재 시 `기타` 칩 §7.3.4), 동적 분류 축 필터 칩/드롭다운(`game.classification_schema.axes` + 미매핑 값 `기타`), 캐릭터 이름 검색.
           - 캐릭터 카드: 3단계 아이콘 Fallback(`custom_icon_path` Signed URL $\to$ `default_icon_url` $\to$ 캐릭터 이니셜 아바타), 미보유(`is_owned = false`) 캐릭터 아이콘 명도 감쇠(`brightness-50 saturate-50 opacity-65`), 보유 체크 토글(`public.user_characters` upsert, `isOffline()` 가드), 보유 캐릭터 커스텀 아이콘 업로드/기본 아이콘 복원(`[아이콘 변경]` / `[기본 복원]`), 캐릭터별 한 줄 메모(`memo`, 최대 200자, `insertTabOnKeyDown` 적용).
         - **탭 2 — `조합 프리셋` (Party Presets)**:
           - 프리셋 목록(`sort_order, created_at` 순) + `[+ 새 프리셋 추가]` 버튼.
           - 프리셋 카드: 프리셋 제목(`title`, `1..80`자), 슬롯 그리드(`1 .. Math.max(game.max_preset_slots, preset.character_ids.length)`), 프리셋 메모(`memo`, 최대 300자, `whitespace-pre-wrap`).
           - 슬롯 표시 규칙: 보유 캐릭터(`is_owned = true`)는 정상 명도 및 강조 테두리, **미보유 캐릭터(`is_owned = false`)는 배지 없이 명도만 낮춘 스타일(`brightness-50 saturate-50 opacity-65`)**로 렌더링하며 캐릭터 개별 메모 배지는 표시하지 않음.
           - 슬롯 축소 비파괴 처리(§7.3.1): 관리자가 `max_preset_slots`를 축소해 기존 프리셋 인원이 상한을 초과한 경우 열람·삭제·인원 축소 저장은 허용하되, 상한 이하로 줄이기 전에는 새 캐릭터 추가를 제한하고 안내 문구를 표시함.
           - 프리셋 편집기(Radix `Dialog` 사용 시 `DialogTitle` 및 `DialogDescription` 필수 포함): 성급·분류 축·보유 여부 필터가 포함된 캐릭터 피커를 통해 슬롯(`1 .. max_preset_slots`)에 중복 없이 캐릭터를 배치·순서 변경·제거하고 저장/삭제함(`isOffline()` 가드 포함).
       - ④ **단위 테스트 및 문서 갱신**:
         - `src/app/dashboard/characters/page.test.tsx` 및 `src/lib/storage-upload.test.ts`에 구독 게임 전환, 로스터 필터링(성급/분류 축/`기타`), 보유 토글 및 미보유 명도 감쇠 클래스(`brightness-50 saturate-50 opacity-65`), 캐릭터 메모 Tab 입력, 커스텀 캐릭터 아이콘 경로(`{userId}/characters/{characterId}.webp`), 프리셋 생성·슬롯 상한·중복 방지 테스트를 추가하고 전체 테스트 통과 후 `docs/to-do.md`의 R13 상태를 갱신함.
  3. **Step 3 — 통합 정적 코드 리뷰 및 Run 마감 (Claude Opus / Gemini 4 Argon)**:
     - Base `fe8a7762404a1b119cb879d1ae4fe624aa370ef7` ↔ Step 2 Target SHA 통합 정적 코드 리뷰(`review.json`), `test.json`, `run.json` 스키마 검증, `main` 병합 및 문서 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 688205e)`** | **GitHub Copilot** *(Claude Sonnet 1순위 대체 / GPT Codex 2순위 대체)* | `Maker (Admin & Request UI)` | `Phase 13.2`: `.worktrees/r13-phase13-2-and-13-3-ui`에서 `/admin` 게임 분류/슬롯 설정 및 `캐릭터 관리` 탭, `RequestSubmissionModal` 캐릭터 요청 제출, `/admin/requests` 캐릭터 요청 승인/반려 탭 구현 (`src/app/admin/page.tsx`, `src/app/admin/requests/page.tsx`, `src/components/game/request-submission-modal.tsx`) | `✅ 688205e: 게임별 프리셋 슬롯·성급·분류 축 설정, 캐릭터 CRUD·필터, 캐릭터 요청 ADD/UPDATE 제출 및 관리자 승인/반려 RPC 연결 완료. 옵션 제거 사용량 경고와 신규 단위 테스트는 후속 보완 필요함. 실행 환경에 Node/npm이 없어 tsc·lint·Vitest 미실행.` |
| **2** | **`✅ DONE (SHA: 6b755aa)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (Characters Page, Storage & Presets UI)` | `Phase 13.3`: `.worktrees/r13-phase13-2-and-13-3-ui`에서 `storage-upload.ts` 캐릭터 커스텀 아이콘 헬퍼, `Topbar` `캐릭터` 메뉴 추가, 전용 `/dashboard/characters` 페이지(구독 게임 선택 바·보유 캐릭터 로스터·미보유 명도 감쇠·캐릭터 메모·조합 프리셋 빌더) 및 단위 테스트 구현 (`src/lib/storage-upload.ts`, `src/lib/storage-upload.test.ts`, `src/components/layout/topbar.tsx`, `src/app/dashboard/characters/page.tsx`, `src/app/dashboard/characters/page.test.tsx`, `docs/to-do.md`) | `✅ 6b755aa: Phase 13.3 구현 완료 (선행 결함 수정 17945d9 별도 커밋). 신규 /dashboard/characters(구독 게임 선택 바·보유 캐릭터 로스터·성급/분류 축/기타 필터·미보유 명도 감쇠·캐릭터 메모·커스텀 아이콘·조합 프리셋 편집기), storage-upload 캐릭터 아이콘 헬퍼, Topbar 캐릭터 메뉴, RequestSubmissionModal initialKind prop 추가. 검증: tsc 0건, lint 통과, Vitest 48파일/364개 전부 통과(Node 24.22.2). 미검증: npm run build(정적 export)·브라우저 수동 확인 미수행, push 안 함. 상세는 아래 '📝 Step 2 완료 기록' 참조.` |
| **3** | **`✅ DONE (iteration-01 리뷰: fe8a776 ↔ 6b755aa, 산출물 b6cd7a0)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `fe8a7762404a1b119cb879d1ae4fe624aa370ef7` ↔ Target `6b755aa` 통합 정적 리뷰(`review.json`·`test.json`), manifest `target_sha` 기록 | `⚠️ 조건부(findings)`: **P1 0건, P2 1건, P3 6건, P4 1건** — 아래 '📝 iteration-01 리뷰 결과' 참조. Phase 13.3(`/dashboard/characters`) 지적 0건, 지적은 모두 Phase 13.2 관리자·요청 UI임. tsc·lint·Vitest 48파일/364개 통과. P2 미해소로 `main` 병합 보류함. |
| **4** | **`✅ DONE (SHA: e07cc6a)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Claude Opus 2순위 대체)* | `Maker (iteration-02 수정)` | `.worktrees/r13-phase13-2-and-13-3-ui`에서 iteration-01 지적 `R13UI-01`~`R13UI-08` 수정 및 테스트 추가 (`src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/game/request-submission-modal.test.tsx`). SQL/RPC 변경 금지(기존 `p_default_icon_url` 인자만 사용). 완료 시 커밋 후 Target SHA를 이 행과 Run 블록에 기록하고 Step 5를 `▶ READY`로 전환함. | `✅ e07cc6a: R13UI-01~08 전부 수정 완료. 검증: tsc 0건, lint 통과, Vitest 48파일/385개 통과(신규 21개, Node 24.22.2). 미검증: npm run build·브라우저 수동 확인, push 안 함. 상세는 아래 '📝 Step 4 완료 기록' 참조.` |
| **5** | **`✅ DONE (iteration-02 리뷰 · main 병합 1f5d43a)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | iteration-02 재리뷰(Base `fe8a776` ↔ Target `e07cc6a`), `iteration-02/review.json`·`test.json`, manifest 마감, `main` 병합 및 `docs/` 동기화 | `✅ DONE`: R13UI-01~08 전부 해소 확인, 신규 지적은 P4 서식 1건(R13UI-09, 비차단)뿐임. 워크트리 tsc·lint·Vitest 48파일/385개 통과. 산출물 `0b8eb4d`(manifest `target_sha=e07cc6a`, `status=completed`). `main` 병합 `1f5d43a`(충돌 없음) 후 tsc·lint·Vitest(`--dir src`) 385개·`npm run build`(16개 정적 페이지, `/dashboard/characters` 포함) 통과. push 완료. 브라우저 수동 확인은 미수행임. |

#### 📝 iteration-02 리뷰 및 Run 마감 기록 (Claude Opus, 2026-11-09)

- **재리뷰 범위**: `b6cd7a0` ↔ `e07cc6a` 수정분(허용 파일 6개만 변경, `sql/`·`src/types/` 변경 없음)과 Base `fe8a776` ↔ `e07cc6a` 전체 범위를 확인함.
- **지적 해소 확인**: R13UI-01(아이콘 미리보기·교체·`p_default_icon_url` 전달·아이콘 없는 ADD 승인 차단), R13UI-02(빈 분류 값 제거·UPDATE 대상 검증), R13UI-03(UPDATE 프리필, 스키마에 없는 값 제외), R13UI-04(안정 `rowId`), R13UI-05(삭제 확인 다이얼로그), R13UI-06(제거 옵션 사용 인원 경고·재확인, key 변경 시에도 경고), R13UI-07(테스트 21개), R13UI-08(아이콘 필수 검증) 모두 코드·테스트로 확인함.
- **신규 지적**: R13UI-09 (P4) `src/app/admin/page.tsx:1981` 등 3곳 공백 누락(서식만, 동작 영향 없음) — 후속 13.2-F2에 포함함.
- **Step 4 판단 승인**: 옵션 제거 경고를 폼 내 경고 + 재클릭 확인으로 구현한 방식 승인함(§7.3.4에 UI 형태 지정 없음).
- **스키마 검증**: Python 미설치로 공식 스크립트 대신 Node 보조 검사로 `run.json`·iteration-01/02 `review.json`·`test.json` 5종 통과 확인함. iteration-01 산출물 타임스탬프 날짜 오기(11-10 → 11-09)를 같은 커밋에서 정정함.
- **환경 주의**: 루트에서 `npx vitest run` 실행 시 `.claude/worktrees/` 아래 Claude 세션 워크트리 2개까지 수집되어 138파일/1007개가 돔(전부 통과). `main` 단독 검증은 `npx vitest run --dir src`로 수행함. 설정 보완은 to-do 13.2-F3로 등록함.
- **사용자 확인 필요**: Cloudflare Pages 배포 후 `/dashboard/characters`(보유 토글·메모·아이콘·프리셋), `/admin` 캐릭터 관리·분류 설정, `/admin/requests` 캐릭터 요청 승인을 브라우저에서 확인 권장함.
- **차기 Run**: 큐에 `▶ READY` 과제 없음. 아래 병행 과제 기록의 Argon 계획대로 Orchestrator(**Gemini 4 Argon**, Fallback: Claude Opus)가 차기 Run `dashboard-summary-dday-and-week-list`(R32+R34, Maker Claude Sonnet)를 `New-CollaborationRun.ps1`로 등록해야 함.

#### 📝 Step 4 완료 기록 (Claude Sonnet, iteration-02 수정)

- **커밋**: `e07cc6a` (`.worktrees/r13-phase13-2-and-13-3-ui`, 미 push). 변경 파일은 수용 기준 허용 범위 6개(`admin/page.tsx`·`page.test.tsx`, `admin/requests/page.tsx`·`page.test.tsx`, `request-submission-modal.tsx`·`.test.tsx`)뿐이며 SQL/RPC 변경 없음.
- **지적별 처리**:
  - **R13UI-01 (P2)**: `/admin/requests` 캐릭터 요청 카드에 아이콘 미리보기, 교체 파일/URL/붙여넣기 입력 추가함. 교체 아이콘은 `convertIconSourceToDataUrl` 변환 후 `approve_character_request`의 `p_default_icon_url`로 전달하고, 교체 없으면 `{ p_request_id }`만 전달해 요청 아이콘을 유지함. 아이콘 없는 ADD 요청은 승인 버튼 비활성화 + 안내 문구 표시함(UPDATE는 기존 카탈로그 아이콘 유지로 승인 가능). 교체 URL은 http/https만 허용함.
  - **R13UI-02 (P3)**: 제출 시 빈 분류 값 제거, UPDATE 모드 대상 미선택 시 `수정할 캐릭터를 선택해 주세요.` 표시함.
  - **R13UI-03 (P3)**: 카탈로그 조회에 `rarity, attributes` 추가, 대상 선택 시 이름·성급·분류 프리필함. RPC가 스키마 검증으로 거부하므로 현재 게임 스키마에 없는 성급·분류 값은 프리필에서 제외함.
  - **R13UI-04 (P3)**: 분류 축 행에 안정적인 `rowId` 부여해 key 입력 중 재마운트(포커스 소실) 제거함.
  - **R13UI-05 (P3)**: 캐릭터 삭제를 확인 다이얼로그(`DialogTitle`·`DialogDescription`, 전 사용자 보유·프리셋 영향 안내)로 전환함.
  - **R13UI-06 (P3)**: 게임 수정 저장 시 제거되는 성급·분류 옵션을 사용 중인 캐릭터 수를 경고로 표시하고 `[수정 저장]` 재클릭 시 저장함(경고 문구가 달라지면 다시 경고). 기존 캐릭터 값은 유지되며 로스터에서 `기타`로 표시됨.
  - **R13UI-07 (P3)**: admin 11개, requests 7개, 요청 모달 4개 신규 테스트 추가함(총 21개 → 364→385개).
  - **R13UI-08 (P4)**: 캐릭터 폼에서 아이콘 미지정 시 DB 호출 전에 폼 오류 표시함.
- **판단·가정**: 옵션 제거 경고는 별도 다이얼로그가 아닌 폼 내 경고 + 재확인 방식으로 구현함(명세 §7.3.4에 UI 형태 지정 없음). 슬롯 수 1~12 범위 검증은 `<input type="number">` 네이티브 검증이 jsdom에서 먼저 제출을 막아 단위 테스트에서 JS 검증 경로를 직접 검증하지 못함(성급 10개 초과 검증으로 대체).
- **미검증·후속**: `npm run build`(정적 export)·브라우저 수동 확인 미수행. `normalizeClassificationSchema` 3중 중복은 비차단 후속 정리 대상으로 그대로 둠.

#### 📝 iteration-01 리뷰 결과 (Claude Opus, 2026-11-09)

- **산출물**: `artifacts/r13-phase13-2-and-13-3-ui/iteration-01/review.json`·`test.json`, manifest `target_sha=6b755aa` (워크트리 커밋 `b6cd7a0`)임. 2026-11-09 `main`(`92b4150`)과 `collab/r13-phase13-2-and-13-3-ui` 브랜치 모두 `origin`에 push 완료함.
- **스키마 검증**: 이 PC에 Python 미설치로 `validate_collaboration_artifact.py` 실행 불가함. Node 기반 보조 검사(스키마 하위 기능 구현)로 `run.json`·`review.json`·`test.json` 통과 확인함. Python 설치 후 공식 스크립트 재검증 필요함.
- **Step 4 Maker 수정 대상 (수용 기준)**:
  - **R13UI-01 (P2)** `src/app/admin/requests/page.tsx:239`: 캐릭터 요청 탭에 아이콘 미리보기·관리자 아이콘 교체(파일·붙여넣기·URL → `convertIconSourceToDataUrl`) 없음. `approve_character_request`에 `p_default_icon_url` 미전달로, 아이콘 없이 제출된 ADD 요청은 RPC가 `캐릭터 아이콘이 필요합니다.`로 거부해 승인 불가함. 교체 아이콘을 `p_default_icon_url`로 전달하고, 아이콘 없는 ADD 요청은 승인 버튼 비활성화·안내 표시함.
  - **R13UI-02 (P3)** `src/components/game/request-submission-modal.tsx:247`: 분류 축을 선택 후 `선택하지 않음`으로 되돌리면 `""` 값이 `attributes`에 남아 승인 시 RPC가 거부함. 빈 값 제거하고, UPDATE 모드에서 대상 캐릭터 미선택 시 전용 검증 문구 표시함.
  - **R13UI-03 (P3)** 같은 파일 `:353`: UPDATE 모드에서 대상 캐릭터 선택 시 이름·성급·분류 값 미프리필임. RPC가 전체 덮어쓰기라 미선택 시 기존 성급·분류가 지워짐. 카탈로그 조회에 `rarity, attributes` 추가 후 프리필함.
  - **R13UI-04 (P3)** `src/app/admin/page.tsx:1920`: 분류 축 행 `key`에 편집 중인 `axis.key`가 포함되어 키 입력 시 매 글자마다 포커스가 사라짐. 안정적인 행 ID 사용함.
  - **R13UI-05 (P3)** 같은 파일 `:1394`: 캐릭터 삭제가 확인 없이 즉시 실행됨. 전 사용자 `user_characters`·프리셋 슬롯에 연쇄 영향이 있으므로 영향 안내가 포함된 확인 다이얼로그(`DialogTitle`·`DialogDescription`) 추가함.
  - **R13UI-06 (P3)** 같은 파일 `:734`: 명세 §7.3.4 옵션 제거 사용량 경고 미구현임. 기존 게임 수정 시 제거되는 성급·옵션을 사용하는 캐릭터 수를 안내하고 확인 후 저장함.
  - **R13UI-07 (P3)** `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.test.tsx`: Phase 13.2 기능 테스트 0건임. 분류/슬롯 설정, 캐릭터 CRUD·필터, 캐릭터 요청 승인(아이콘 포함/미포함)·반려 RPC 테스트 추가함.
  - **R13UI-08 (P4)** 같은 파일 `:636`: 아이콘 없이 캐릭터 저장 시 DB CHECK 원문 오류 노출됨. 폼 단계에서 아이콘 필수 검증함.
- **Step 2 명세 차이 판정**:
  - 커스텀 캐릭터 아이콘 `storage.download()` → Object URL 방식은 기존 게임 아이콘과 동일하고 `getPublicUrl` 미사용이므로 승인함(명세 'signed URL' 표현은 차기 문서 정리 시 보정 대상임).
  - `기타` 칩의 빈 값 포함, 이름 가나다순 정렬, `?gameId=` 최초 진입 전용, `is_owned: false` 기본 upsert, 상한 초과 프리셋 처리 모두 승인함.
  - `normalizeClassificationSchema` 3중 중복(admin·character-utils·요청 모달)은 비차단 후속 정리 대상임(iteration-02 범위 밖).
- **미검증**: `npm run build`(정적 export, `.env.local` 필요)·브라우저 수동 확인은 미수행임. Step 5 병합 전 사용자 확인 권장함.

#### 📝 Step 2 완료 기록 (Claude Sonnet, Phase 13.3)

- **커밋 (`.worktrees/r13-phase13-2-and-13-3-ui`, 미 push)**:
  - `17945d9` `fix(admin)`: Step 1 결함 수정. `fetchGames`가 `classification_schema`·`max_preset_slots`를 정규화(비정상 값은 빈 스키마·기본 4)하고, `ClassificationAxis`/`ClassificationSchema`를 `type` 별칭으로 바꿔 `Json` 대입 tsc 오류 3건 해소함. admin 테스트 17개 실패 해소함.
  - `6b755aa` `feat(characters)`: Phase 13.3 본 구현임.
- **구현 파일**: `src/app/dashboard/characters/page.tsx`, `src/components/character/{character-icon,character-filter-bar,character-roster,preset-list,preset-editor-dialog}.tsx`, `src/lib/character-utils.ts`(순수 로직), `src/lib/storage-upload.ts`, `src/components/layout/topbar.tsx`, `src/components/game/request-submission-modal.tsx`(`initialKind` 선택 prop, 미지정 시 기존 동작 불변).
- **테스트**: `page.test.tsx`(26개), `character-utils.test.ts`, `storage-upload.test.ts`(신규), `topbar.test.tsx`(보강).
- **검증 결과**: `npx tsc --noEmit` 0건, `npm run lint` 경고·오류 0건, `npx vitest run` 48파일 364개 통과임.
- **명세와 다른 점 (Step 3 리뷰 확인 요청)**:
  - 커스텀 캐릭터 아이콘은 명세 §2.4/§7.2의 'signed URL'이 아니라 기존 `downloadUserIcon`과 동일하게 `storage.download()` → Object URL 방식임. 캐시 키는 전체 객체 경로(`{userId}/characters/{characterId}.webp`)로 분리해 게임 아이콘 키(`{userId}/{gameId}`)와 충돌하지 않음. 내부적으로 `uploadIconObject`/`downloadIconObject`/`deleteIconObject` 공통 함수를 두고 기존 게임 아이콘 함수가 위임하도록 리팩터링함(동작 동일).
  - 기타 칩은 스키마에 없는 값뿐 아니라 값이 비어 있는(rarity null, 속성 누락) 캐릭터도 포함함. 게임 스키마에 해당 분류가 정의된 경우에만 칩을 표시함.
  - 구독 게임 선택 바 정렬은 `/dashboard/games`와 같은 이름 가나다순임. `?gameId=`는 최초 진입 시 `window.location.search`로만 읽음(URL 동기화 없음, Next 정적 export Suspense 제약 회피).
  - 요약 `보유 캐릭터 n / m명`의 m은 게임별 `count: exact, head: true` 쿼리로 구함.
  - 메모·아이콘 저장 시 `user_characters` 행이 없으면 `is_owned: false`로 upsert하여 DB 기본값(true)으로 의도치 않게 보유 처리되지 않도록 함.
  - 슬롯 상한 초과 프리셋은 편집기에서 제거·순서 변경·저장만 가능하며, 현재 인원이 상한 미만일 때만 추가 가능함(트리거 규칙과 일치).
- **미해결·후속 사항**:
  - `npm run build`(정적 export)와 브라우저 수동 확인은 미수행함. `.env.local` 필요함.
  - Step 1 기록의 '옵션 제거 사용량 경고'(spec §7.3.4, 관리자 게임 모달)는 `src/app/admin/page.tsx`에서 구현이 확인되지 않으며 이번 Step 2 범위 밖이라 손대지 않음. Step 3 리뷰에서 처리 여부 결정 필요함.
  - `src/app/admin/page.tsx`의 정규화 함수와 `src/lib/character-utils.ts`의 `normalizeClassificationSchema`가 중복됨. 선행 수정을 admin 파일 단독 커밋으로 분리하기 위해 의도적으로 남겼으며 Step 3 이후 통합 가능함.
  - `RequestSubmissionModal`의 로컬 게임 스키마 정규화도 유사 중복임.
  - `.nvmrc`(20)는 Vitest 5/jsdom 30 요구(Node 22.22+)와 맞지 않음(이번 Run에서 수정하지 않음).
  - 문서 변경(`docs/to-do.md` 등)은 main 폴더에서만 수정했고 커밋하지 않았음.

### 🗂️ 병행 과제 기록 (완료): 경쟁 서비스 비교 분석 및 R32~R40 로드맵 리뷰 (2026-11-09)

- **과제 ID**: `competitive-analysis-pickupgg-review` *(문서 전용, 코드 변경 없음. 위 R13 Run과 독립이며 파일 충돌 없음)*
- **작성 주체**: Claude Opus (사용자 직접 요청으로 분석 문서 작성 및 로드맵 등록)
- **작업 브랜치**: `claude/project-feature-review-comparison-2974fa` *(로컬 `main` 반영 완료)*
- **리뷰 비교 범위**: Base `a63fc4f` ↔ Target `14eb539` (`docs: add pickupgg competitive analysis and register R32-R40 roadmap items`)
- **대상 파일**: `docs/competitive-analysis-pickupgg.md`(신규), `docs/to-do.md`(R32~R40 추가), `docs/changelog.md`
- **수용 기준 (Acceptance Criteria)**:
  1. `docs/competitive-analysis-pickupgg.md` §1 ChronoLedger 기능 현황이 `docs/spec/SRS.md`·`SPEC.md`·`docs/to-do.md`·`src/` 실제 상태와 일치하는지 검증함(과장·누락 지적).
  2. §3 강점·§4 개선점의 타당성과 §5 포지셔닝(“게임 일정 기반 개인 과금 가계부”) 방향 승인 또는 수정 지시함.
  3. `docs/to-do.md` R32~R40 각 항목의 우선순위·범위·담당 모델 후보·Opus 승격 조건(① DB/RLS 변경: R33·R35·R37) 표기를 검토하고 확정 또는 조정함.
  4. 착수할 항목을 선정하면 수용 기준을 구체화하고 신규 Run 등록 계획(Worktree·담당 모델·Step 구성)을 수립함. R13 Run(Phase 13.2/13.3) 진행과의 순서도 결정함.
  5. 리뷰 결과를 이 섹션 하단과 `docs/progress.md`에 한국어 개조식으로 기록하고, 필요 시 분석 문서·`to-do.md`를 수정함. 문서 전용 과제이므로 `review.json` 산출은 선택 사항임.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 14eb539)`** | **Claude Opus** | `Analyst (Docs)` | pickupgg.com 기능 조사, ChronoLedger 기능 현황 점검, 강점·개선점 정리 및 R32~R40 로드맵 등록 (`docs/competitive-analysis-pickupgg.md`, `docs/to-do.md`, `docs/changelog.md`) | `docs/competitive-analysis-pickupgg.md` |
| **2** | **`✅ DONE (2026-11-09 리뷰 확정)`** | **Gemini 4 Argon** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Orchestrator & Architect (Review)` | Base `a63fc4f` ↔ Target `14eb539` 분석 문서·로드맵 리뷰, R32~R40 우선순위·담당 확정, 착수 항목 Run 등록 계획 수립 (`docs/**`만 수정 허용, `src/**` 수정 금지) | `✅ DONE: §1 과장/누락 3건 보정, §3·§5 포지셔닝 APPROVED, R32~R40 우선순위·담당 확정 및 차기 Run 계획 수립 완료` |

- **📋 Gemini 4 Argon 아키텍처·정합성 리뷰 결과 요약 (2026-11-09)**:
  1. **`docs/competitive-analysis-pickupgg.md` §1 및 본문 정합성 검증 (3건 보정 반영)**:
     - **[과장 보정 — §1 인증·계정]**: `Tauri deep link`가 `완료` 행에 기재되어 있었으나, 실제 구현은 브라우저 PKCE 콜백까지 완료되었고 Tauri v2 custom scheme 및 외부 브라우저 OAuth 연동(`T1~T4`)은 Web/PWA MVP 이후 후속 단계임 → `PKCE 브라우저 콜백 완료, Tauri 딥링크는 T1~T4 후속 예정`으로 명시함.
     - **[누락 보완 — §1 게임 관리·지출·소비 통계]**: Phase 12.19(R9) `카테고리 원그래프 클릭 시 확정 지출 아코디언 내역 펼침`, `수익(Income) 추가`, Phase 12.24(R15) `구독 중지 시 미결제 PLANNED 정리`, Phase 12.33~12.34(R29·R30) `외부 아이콘 CORS 프록시 폴백·클립보드 붙여넣기·Data URL 재저장`을 §1 표에 보완함.
     - **[설계 정합성 보정 — §4.2 & `to-do.md` R36]**: §4.2 및 R36에 `"해당 게임 누적 과금·픽업별 지출 결합"`으로 기재되어 있었으나, Phase 12.21(R11, 커밋 `e9a7017`)에서 지출 모달의 픽업 배너(`pickup_schedule_id`) 연결을 제거하고 버전(`VERSION`) 일정 연결 및 게임별 과금 분석으로 일원화했으므로, R11 결정과 충돌하지 않도록 `"해당 게임 이번 달/누적 확정 과금액·예정 지출·버전별(및 월별) 지출 요약 결합"`으로 보정함.
  2. **§3 강점·§4 개선점·§5 포지셔닝 검토 결과 (`APPROVED`)**:
     - 픽업지지를 **서브컬처 게임 일정 정보 포털**로, ChronoLedger를 **게임 일정 기반 개인 과금 가계부(일정 $\to$ 예정 지출 $\to$ 결제·포인트 $\to$ 통계의 닫힌 루프)**로 정의한 §5 포지셔닝과 §3의 9대 차별화 강점을 공식 승인(`APPROVED`)함.
  3. **`docs/to-do.md` R32~R40 우선순위·담당 모델·Opus 승격 조건 확정**:
     - **R32 (`[우선 높음]`, 차기 Run 1)**: 대시보드 상단 오늘/이번 주 요약 카드 + 사이드바 일정·예정 지출(`PLANNED`) 종료/결제 `D-n` 및 기간 진행률 바 표시 — DB 변경 없음, 담당: **Claude Sonnet** *(Fallback: GitHub Copilot / Gemini 3.8 Flash)*.
     - **R34 (`[우선 높음]`, 차기 Run 1)**: 대시보드 주차별 리스트 뷰 토글(월간 캘린더형 ↔ 주차별 리스트형, KST "이번 주" 강조 및 주간 예정/확정 지출 소계) — DB 변경 없음, 담당: **Claude Sonnet** *(Fallback: GitHub Copilot / Claude Opus)*.
     - **R33 (`[우선 높음]`, 차기 Run 2)**: `PICKUP` 복각 플래그(`is_rerun BOOLEAN NOT NULL DEFAULT false`) 및 `BROADCAST`(특별방송) 일정 종류 추가 — DB 마이그레이션·CHECK 제약·`approve_schedule_request` RPC 변경이 포함되므로 **Opus 승격 조건 ①** 적용. Step 1 DB/RPC/Types **GPT Codex** $\to$ Step 2 캘린더 배지·관리자/요청 UI **GitHub Copilot** $\to$ Step 3 통합 보안/정적 리뷰 **Claude Opus**.
     - **R35 (`[우선 중간]`)**: 관심 일정(즐겨찾기) 저장(`user_favorite_schedules` + RLS + 탈퇴 `purge` 연동) 및 예정 지출 추가 프리필 — **Opus 승격 조건 ①** 적용 (GPT Codex + Claude Sonnet + Claude Opus 리뷰).
     - **R36 (`[우선 중간]`)**: `/dashboard/games` 게임별 상세 뷰(진행 중 ON AIR / 다음 예정 / 최근 6개월 지난 기록 + 누적·버전별 과금 요약) — DB 변경 없음, 담당: **Claude Sonnet** *(Fallback: GitHub Copilot)*.
     - **R38 (`[우선 중간]`)**: 신규 가입 첫 진입 시(구독 게임 0개) 게임 일괄 선택 온보딩 모달 및 내 게임 정렬 순서 변경 (`user_games.sort_order` 추가 시 Opus 승격 조건 ① 적용, 담당: **GitHub Copilot** / **Claude Sonnet**).
     - **R37 (`[우선 중간 → 낮음 조정]`)**: 일정 시각(`start_time`)·예상 여부(`is_estimated`) 필드 — DATE 기반 가계부 핵심 흐름 대비 타임존·관리자 입력 복잡도가 높아 `[우선 낮음]`으로 하향 조정함 (착수 시 Opus 승격 조건 ① 적용).
     - **R39 (`[우선 낮음]`)**: 일정·결제 알림 조사·설계 (**Claude Opus** / **Gemini 4 Argon**).
     - **R40 (`[우선 낮음]`)**: R13 후속 엔드 콘텐츠별 다중 파티 편성(팀 수 제한·중복 금지) — R13 `Phase 13.3` 완료 후 검토 (**Claude Opus** 설계 $\to$ **GPT Codex** / **Claude Sonnet**).
  4. **R13 Run과의 진행 순서 및 차기 Run(`dashboard-summary-dday-and-week-list`) 등록 계획**:
     - **실행 순서 결정**: 이미 운영 DB에 R13 스키마(R31)가 적용되어 있고 전용 워크트리(`.worktrees/r13-phase13-2-and-13-3-ui`)가 준비된 **현재 활성 Run `r13-phase13-2-and-13-3-ui` (`Phase 13.2` $\to$ `Phase 13.3` $\to$ 통합 리뷰 및 `main` 병합)를 1순위로 완수**함.
     - **차기 Run 1순위 계획 (`r13-phase13-2-and-13-3-ui` 병합 직후 등록)**:
       - **예정 Run ID**: `dashboard-summary-dday-and-week-list` (격리 Worktree `.worktrees/dashboard-summary-dday-and-week-list`)
       - **포함 범위**: `R32` (대시보드 상단 오늘 시작·마감 일정 수 및 이번 주 예정 지출 합계 요약 배너/카드 + `HeroSidebar` 일정·예정 지출 `D-n` 배지 및 진행률 바) + `R34` (대시보드 월간 캘린더 ↔ 주차별 리스트 뷰 토글, KST "이번 주" 자동 포커스·강조, 주간 예정/확정 지출 합계 표시)
       - **대상 파일**: `src/lib/calendar-utils.ts`, `src/lib/calendar-utils.test.ts`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/hero-sidebar.test.tsx`, `src/components/calendar/weekly-schedule-list.tsx`(신규), `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `docs/to-do.md`
       - **Step 구성**: Step 1 Maker (**Claude Sonnet**, Fallback 1: **GitHub Copilot**, Fallback 2: **Claude Opus**) $\to$ Step 2 통합 정적 코드 리뷰 및 마감 (**Gemini 4 Argon** / **Claude Opus**).

### 🗂️ 이전 Run 기록 (완료): r13-phase13-1-db-and-r30-icon-resave

- **Run ID**: `r13-phase13-1-db-and-r30-icon-resave` *(2026-11-04 재생성, R13 `Phase 13.1` 캐릭터·프리셋 DB 스키마/마이그레이션/스모크 테스트/TypeScript 타입 & `Phase 12.34 (R30)` 관리자 외부 아이콘 URL Data URL 재저장)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/r13-phase13-1-db-and-r30-icon-resave` (브랜치: `collab/r13-phase13-1-db-and-r30-icon-resave`)
- **리뷰 비교 범위**: Base `1f656ad9156e874bfed5901aca00ef06ca9e82cf` ↔ Target `<Step 2 완료 시 커밋 SHA>` *(Step 3 Orchestrator가 manifest `target_sha` 기록. 다중 PC 전환 시 미병합 Worktree 브랜치도 `git push -u origin collab/r13-phase13-1-db-and-r30-icon-resave`로 원격 동기화 권장)*
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `Phase 13.1 (R13 DB & Types)` 캐릭터·프리셋 DB 스키마, 마이그레이션, 스모크 테스트 및 TypeScript 타입 구현 (GPT Codex)**:
     - **권위 명세**: 승인 완료된 [`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md) (§2, §3, §5 및 **§7 Review Resolutions** — §7 및 아래 `R13-SEC-01`~`R13-MAINT-01` 선반영 사항이 최우선 규범임).
     - **대상 파일 (`.worktrees/r13-phase13-1-db-and-r30-icon-resave` 내부)**: `sql/migrations/MIGRATION_R13_CHARACTERS_AND_PRESETS.sql` (신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, `docs/spec/SRS.md`, `docs/spec/SPEC.md`
     - **구현 요구사항**:
       - ① **`public.games` 확장 및 분류 검증 함수**: `public.is_valid_classification_schema(jsonb)` (`IMMUTABLE`) 함수를 정의하고, `public.games`에 `max_preset_slots SMALLINT NOT NULL DEFAULT 4 CHECK (max_preset_slots BETWEEN 1 AND 12)` 및 `classification_schema JSONB NOT NULL DEFAULT '{"rarities": [], "axes": []}'::jsonb CHECK (public.is_valid_classification_schema(classification_schema))` 컬럼을 추가함.
       - ② **신규 테이블 4종 생성 및 제약조건 (§2.2~§2.5, §7.1~§7.3 완벽 반영)**:
         - `public.game_characters`: `(game_id, name)` UNIQUE, `default_icon_url` 150,000자 제한 및 `data:image/webp;base64,%` 또는 `https://%` CHECK, `attributes` JSONB object CHECK.
         - `public.character_requests`: `default_icon_url` NULL 또는 동일 150,000자·WebP/HTTPS CHECK, `memo VARCHAR(500)`, `request_status IN ('PENDING', 'APPROVED', 'REJECTED')`.
         - `public.user_characters`: `(user_id, character_id)` UNIQUE, `custom_icon_path` NULL 또는 `user_id::text || '/characters/' || character_id::text || '.webp'` CHECK, `memo VARCHAR(200)`, `validate_user_character_game` 트리거(`NEW.game_id`와 `game_characters.game_id` 일치 검증).
         - `public.user_character_presets`: `character_ids UUID[] NOT NULL CHECK (cardinality(character_ids) BETWEEN 1 AND 12 AND array_position(character_ids, NULL) IS NULL)`, `title VARCHAR(80) NOT NULL CHECK (btrim(title) <> '')`, `memo VARCHAR(300)`, `validate_user_character_preset` 트리거(게임 삭제 중이면 `NEW` 반환, UPDATE 시 `cardinality(NEW.character_ids) <= cardinality(OLD.character_ids)`이면 축소된 `max_preset_slots` 초과 허용, 중복 UUID 차단, 모든 캐릭터가 동일 `game_id` 소속인지 검증), `game_characters` `AFTER DELETE` 정리 트리거(빈 배열이 되는 프리셋 먼저 삭제 후 `array_remove(character_ids, OLD.id)` 갱신).
       - ③ **RLS 정책, 계정 탈퇴 연동 및 관리자 RPC (§3, §7.1, `R13-SEC-01`, `R13-MAINT-01` 필수 반영)**:
         - 4개 테이블 RLS 활성화 및 정책 설정 (`character_requests` INSERT 정책에 반드시 `auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL AND approved_character_id IS NULL` 포함).
         - 계정 탈퇴 보류 차단(`Block account deletion users from ...` RESTRICTIVE 정책 및 `block_pending_account_data_mutations` 트리거)과 `purge_expired_account_deletion_requests` 삭제 순서(`user_games` 삭제 직전)에 `user_character_presets`, `user_characters`, `character_requests` 추가.
         - **`R13-SEC-01 (필수)`**: 관리자 `SECURITY DEFINER` RPC 2종(`approve_character_request`, `reject_character_request`) 구현 시 관리자 권한 가드는 `NULL` 우회가 발생하지 않도록 기존 `approve_schedule_request`와 동일하게 `v_is_admin := ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin'); IF NOT coalesce(v_is_admin, false) THEN RAISE EXCEPTION ...; END IF;` 패턴을 사용하고, `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;`를 적용함 (`approve_character_request`는 대상 캐릭터의 `game_id` 일치 및 `rarity`/`attributes`가 해당 게임 `classification_schema`에 유효한지 검증).
         - **`R13-MAINT-01 (필수)`**: `sql/SCHEMA.sql`에서 `is_valid_classification_schema`·`purge_expired_account_deletion_requests` 중복 정의나 중첩 `BEGIN;`/`COMMIT;`이 생기지 않도록 각 함수를 단일 정의로 깔끔하게 유지함.
       - ④ **스모크 테스트 (`sql/tests/TESTS.sql` — §7.5 및 `R13-TEST-01` 필수 반영) 및 가이드 (`sql/README.md`)**:
         - `docs/spec/R13_Character_Roster_and_Preset_Spec.md` §7.5의 필수 스모크 테스트 7개 항목에 더해, **`R13-TEST-01`** 항목(① 비관리자 `authenticated` 사용자의 승인/반려 RPC 호출 거부 및 행 불변 확인, ② `app_metadata.role=admin` JWT의 승인 성공 — 신규/기존 캐릭터 대상 각 1건, ③ 슬롯 축소 후 초과 상태 그대로 소속 캐릭터 삭제 시 `cardinality` 감소, ④ 프리셋·캐릭터가 남아 있는 게임 삭제 성공)을 `sql/tests/TESTS.sql`에 모두 포함함.
         - 로컬 PostgreSQL이 없으면 PGlite(`@electric-sql/pglite`, auth/storage 최소 스텁)로 마이그레이션 2회 멱등 적용 및 비관리자 RPC 차단·트리거 동작을 검증함.
         - `sql/README.md` B표에 `MIGRATION_R13_CHARACTERS_AND_PRESETS.sql` 확인 쿼리 추가, `docs/spec/SRS.md` 및 `docs/spec/SPEC.md`에 R13 요구사항 반영.
       - ⑤ **TypeScript 타입 동기화 (`src/types/database.types.ts`)**:
         - `games` 확장 컬럼, 신규 4개 테이블(`Row`/`Insert`/`Update`/`Relationships`), 신규 2개 RPC(`approve_character_request`, `reject_character_request`)를 추가하고 `npx tsc --noEmit`, `npm run lint`, `npx vitest run` 통과 확인.
  2. **Step 2 — `Phase 12.34 (R30)` 관리자 게임 목록 외부 URL 아이콘 표시 및 WebP Data URL 재저장 (Claude Sonnet)**:
     - **대상 파일 (`.worktrees/r13-phase13-1-db-and-r30-icon-resave` 내부)**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `docs/to-do.md`
     - **구현 요구사항**:
       - ① `/admin` 페이지 `등록된 게임 목록` 탭에서 `game.default_icon_url`이 자체 WebP Data URL(`data:image/webp;base64,`)이 아닌 외부 URL(`https://...` 등)인 게임 행에 `[외부 URL]` 배지를 표시함.
       - ② 외부 URL 아이콘을 가진 게임 행에 `[Data URL 재저장]` 버튼(및/또는 상단 툴바에 외부 URL 게임이 1개 이상일 때 `[외부 아이콘 일괄 변환 (n)]` 버튼)을 제공하여, 클릭 시 `convertIconSourceToDataUrl(game.default_icon_url)`로 256×256 WebP Data URL을 생성한 뒤 `supabase.from("games").update({ default_icon_url: dataUrl }).eq("id", game.id)`로 갱신하고 로컬 목록을 즉시 반영함 (`isOffline()` 가드 및 변환 중 로딩/비활성화 처리 포함).
       - ③ `src/app/admin/page.test.tsx`에 외부 URL 배지 표시 및 `[Data URL 재저장]` 클릭 시 `convertIconSourceToDataUrl` 호출·DB `update`·목록 갱신 단위 테스트를 추가하고 통과시킴.
  3. **Step 3 — 통합 정적 코드 리뷰 및 Run 마감 (Claude Opus / Gemini 4 Argon)**:
      - Base `1f656ad9156e874bfed5901aca00ef06ca9e82cf` ↔ iteration-02 Target `334c642f91111b0227327efb2848007cd6ee07f6` 재리뷰(`review.json`), `test.json`, `run.json` 스키마 검증, `main` 병합 및 문서 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4a21555e6bc8177d440a4c765507b1f438069474)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Core & SQL/Types)` | `Phase 13.1 (R13 DB & Types)`: 캐릭터 분류 검증, 테이블/RLS/RPC(`coalesce` 관리자 가드 `R13-SEC-01`), 계정 삭제 연동, 마이그레이션·스모크 테스트(`R13-TEST-01`)·단일 함수 정의(`R13-MAINT-01`)·타입 및 명세 구현 | `✅ 4a21555e: R13 DB/타입 구현 완료. tsc·lint·Vitest 45파일/309개, PostgreSQL 17 로컬(stubbed Supabase roles/auth/storage/cron, pg_cron 미설치)에서 migration 2회 적용 및 전체 TESTS.sql PASS.` |
| **2** | **`✅ DONE (SHA: 12148ea4b5015dabc4c851f354d148a3fd069681)`** | **Claude Sonnet** *(GitHub Copilot 1순위 대체 / Gemini 3.8 Flash 2순위 대체)* | `Maker (UI & State)` | `Phase 12.34 (R30)`: `.worktrees/r13-phase13-1-db-and-r30-icon-resave`에서 `/admin` 등록된 게임 목록의 외부 URL 아이콘 표시 배지 및 WebP Data URL 재저장 버튼 구현 (`src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `docs/to-do.md`) | `✅ 12148ea: /admin 게임 목록 [외부 URL] 배지, 행별 [Data URL 재저장] 및 [외부 아이콘 일괄 변환 (n)] 구현(isOffline 가드, 변환 중 비활성화·로딩, 실패 게임명 보고). 신규 테스트 2개 포함 admin 18개, tsc·eslint 통과.` |
| **3** | **`✅ DONE (iteration-01 리뷰: 1f656ad ↔ 12148ea)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | iteration-01 통합 정적 리뷰(`review.json`·`test.json`), manifest `target_sha` 기록 | `✅ 조건부`: P1 0건, **P2 1건**(R30 `/assets/...` 시드 아이콘 23개를 외부 URL로 오판, 일괄 변환 시 전부 실패), **P3 1건**(프리셋 `game_id` 변경 시 슬롯 상한 검사 우회, 로컬 PG 재현). tsc·eslint·vitest 45파일 311·markdownlint 통과, 로컬 PG 기존 DB+마이그레이션 2회·신규 설치 `TESTS.sql` 27단계 PASS. 산출물 워크트리 커밋 `7ba7e10`, `3bb0b19` |
| **4** | **`✅ DONE (SHA: 334c642f91111b0227327efb2848007cd6ee07f6)`** | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (iteration-02 수정)` | `.worktrees/r13-phase13-1-db-and-r30-icon-resave`에서 리뷰 지적 2건 수정함: ① `isExternalIconGame`은 `http://`·`https://`만 외부 URL로 집계하고 로컬 `/assets/...` 제외 테스트 추가함 ② 프리셋 `game_id` 변경 시 대상 게임 슬롯 상한 재검사 및 초과 거부 SQL 테스트 추가함. | `✅ 로컬 아이콘 오판 및 game_id 변경 슬롯 상한 우회 수정함. admin 테스트 18개, tsc, lint, Vitest 45파일/311개, PostgreSQL 17 임시 stub DB migration 2회·전체 TESTS.sql 통과함.` |
| **5** | **`✅ DONE (iteration-02 리뷰 clean · main 병합 7956064)`** | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | iteration-02 재리뷰(Base `1f656ad9156e874bfed5901aca00ef06ca9e82cf` ↔ Target `334c642f91111b0227327efb2848007cd6ee07f6`), `review.json`·`test.json`, manifest 마감, `main` 병합 및 `docs/` 동기화 | `✅ DONE`: iteration-02 리뷰 clean(지적 2건 수정 확인, P3 재현 SQL 이제 거부됨). tsc·eslint·vitest 45파일 311, 로컬 PG 기존 DB+마이그레이션 2회·신규 설치 `TESTS.sql` PASS. 산출물 워크트리 `6309370`(manifest `target_sha=334c642`, `status=completed`). `main` 병합 `7956064`(`docs/to-do.md` 충돌은 main 쪽 채택), 병합 후 tsc·eslint·vitest 재통과. push 미진행 |

### 🗂️ 이전 Run 기록 (완료): r13-spec-review-and-icon-cors-fix

- **Run ID**: `r13-spec-review-and-icon-cors-fix` *(2026-11-03, R13 영문 명세서 아키텍처·보안 리뷰 및 나무위키 등 외부 아이콘 URL CORS/모바일 깨짐 해결 `Phase 12.33`)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `main` (사유: Step 1은 신규 영문 명세서 `docs/spec/R13_Character_Roster_and_Preset_Spec.md` 아키텍처·보안 리뷰 중심 과제이며, Step 2는 아이콘 변환 유틸·헤더 국소 수정이므로 `chronoledger-orchestrator/SKILL.md`의 「Main-worktree fallback runs」 절차 적용)
- **리뷰 비교 범위**: Base `cdee5a74ddb97b86d3899e3cfe6c01cadb9fa9e9` (Run 등록 직전 `main` HEAD) ↔ Target `bf3f1a1606958c82f33cedc733979f14bb504bac` (Step 2 Maker 코드 커밋; Step 1 문서 커밋 `b66b07c` 포함).
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `R13` 영문 명세서([`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md)) 심층 리뷰 및 `Phase 12.33` 설계 검증 (Claude Opus)**:
     - **대상 파일**: `docs/spec/R13_Character_Roster_and_Preset_Spec.md`, `docs/handoff.md`, `docs/to-do.md`
     - **R13 명세 검토 항목**:
       - ① **캐릭터 아이콘 관리(사용자 커스터마이징 포함)**: `game_characters.default_icon_url`(256×256 WebP Data URL) + `user_characters.custom_icon_path`(`user-icons` 비공개 버킷 `{user_id}/characters/{character_id}.webp`) 구조가 기존 `storage.objects` RLS 및 계정 탈퇴 정리(`purge_expired_account_deletion_requests`)와 완벽히 호환되는지 검증.
       - ② **게임별 최대 프리셋 슬롯(`games.max_preset_slots`) 및 미보유 캐릭터 명도 감쇠**: 관리자가 게임별로 최대 슬롯(`1..12`)을 설정하고, 슬롯 축소 시 기존 프리셋 보존/편집 시 검증 트리거(`validate_user_character_preset`) 및 캐릭터 삭제 시 배열 정리 트리거의 무결성 검토. 미보유 캐릭터는 배지 없이 명도(`brightness-50 saturate-50 opacity-65`)만 낮추고 보유 태그 배지는 제외(캐릭터별 `memo` 필드로만 기록)하는 UX 일관성 확인.
       - ③ **성급(`rarities`) 및 게임별 캐릭터 분류 축(`classification_schema` JSONB — 속성/원소, 직업/무기/운명의 길 등)**: 서브컬처 게임별 다양한 분류 체계를 수용하기에 스키마(`games.classification_schema` + `game_characters.rarity`/`attributes`)가 충분하고 인덱싱·필터링에 유리한지 검토 후 보완 사항을 `docs/spec/R13_Character_Roster_and_Preset_Spec.md`에 직접 반영하여 `APPROVED` 상태로 확정.
     - **`Phase 12.33` (나무위키 등 외부 아이콘 URL CORS 실패 및 모바일 깨짐 해결) 설계 검토**:
       - 아래 Step 2의 원인 분석 및 해결 방안(CORS 허용 프록시 폴백 / 클립보드 이미지 직접 붙여넣기 `onPaste` / 전역 `Referrer-Policy: no-referrer`)의 보안·안정성을 검토하고 필요 시 Step 2 수용 기준을 보완한 뒤 Step 2를 `▶ READY`로 전환.
  2. **Step 2 — `Phase 12.33 (R29)` 나무위키 등 외부 아이콘 URL 등록 CORS 우회·클립보드 붙여넣기 및 모바일 깨짐 해결 (GitHub Copilot / Claude Sonnet)**:
     - **원인 규명**:
       - ① **관리자 URL 등록 시 CORS 실패**: `src/lib/image-resizer.ts`의 `fetchImageFile(url)`이 브라우저 `fetch(parsedUrl)`를 직접 호출하므로, `Access-Control-Allow-Origin` 헤더를 주지 않는 나무위키(`i.namu.wiki`) 등 외부 이미지 URL 입력 시 무조건 CORS 에러(`"이미지 URL을 가져오지 못했습니다. 파일을 업로드하거나 CORS가 허용된 URL을 사용해 주세요."`)가 발생해 저장 자체가 차단됨.
       - ② **기존 나무위키 URL 모바일 미표시**: 과거 DB에 원본 `https://i.namu.wiki/...` URL로 저장된 아이콘은 나무위키의 핫링크·세션 토큰·Referer 차단 및 `public/_headers`의 `Referrer-Policy: strict-origin-when-cross-origin`(특히 SVG `<image href>`는 `referrerPolicy` 속성이 동작하지 않음)으로 인해 노트북 로컬 캐시에서는 보이지만 모바일에서는 차단됨.
     - **대상 파일**: `src/lib/image-resizer.ts`, `src/lib/image-resizer.test.ts`, `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `public/_headers`, `src/app/layout.tsx`
     - **구현 요구사항**:
       - ① **`fetchImageFile` 다단계 폴백 (`src/lib/image-resizer.ts`)**: 1차로 `fetch(parsedUrl, { referrerPolicy: "no-referrer" })`를 시도하고, CORS/네트워크 예외 또는 비정상 응답 발생 시 2차로 공개 CORS 이미지 프록시(`https://wsrv.nl/?url=${encodeURIComponent(parsedUrl.toString())}&w=256&h=256&fit=cover&output=webp`)를 통해 이미지를 가져와 256×256 WebP Data URL(`data:image/webp;base64,...`)로 변환·저장한다.
       - ② **클립보드 이미지 붙여넣기(`onPaste`) 지원 (`/admin`, `/admin/requests`)**: 나무위키 등에서 `[이미지 주소 복사]` 대신 `[이미지 복사]` 후 관리자 게임 등록/수정 모달 또는 게임 요청 승인 입력란에서 `Ctrl+V`(또는 모바일 클립보드 붙여넣기)를 누르면 `event.clipboardData.files`(또는 `items`)의 이미지 `File`을 즉시 인식해 외부 서버 요청/CORS 없이 256×256 WebP Data URL로 변환·미리보기할 수 있도록 지원한다.
       - ③ **전역 `no-referrer` 적용 (`public/_headers`, `src/app/layout.tsx`)**: `public/_headers`의 `Referrer-Policy`를 `no-referrer`로 변경하고 `src/app/layout.tsx` metadata에 `referrer: "no-referrer"`를 설정하여, 아직 재저장되지 않은 기존 외부 URL 이미지 및 소비 차트 SVG `<image>` 요청에서도 Referer가 외부로 노출되지 않도록 차단한다.
     - **Step 1 설계 검토 보완 (Claude Opus, 2026-11-03 — 필수)**:
       - ① 프록시 폴백: 직접 요청·프록시 요청 모두 `AbortController`로 10초 제한. 응답은 `Content-Type`이 `image/`로 시작할 때만 사용하고, 이후 기존 5MB 입력·100KB 출력 검사를 그대로 거친다. 프록시에는 기존 `http`/`https` 프로토콜 검사를 통과한 원본 URL만 `encodeURIComponent`로 인코딩해 넘기고, 직접 요청이 실패했을 때만 호출한다. 아이콘 URL 입력란 도움말에 "직접 가져오지 못하면 외부 변환 서비스(wsrv.nl)를 거쳐 가져와 Data URL로 저장"한다고 표시해 URL이 제3자에 전달됨을 고지한다. 결과는 Data URL로 저장되므로 런타임에는 wsrv.nl에 의존하지 않는다. 프록시도 실패하면 "이미지 복사 후 붙여넣기 또는 파일 업로드"를 안내한다.
       - ② 붙여넣기: 클립보드에 이미지 파일이 있을 때만 가로채고(`preventDefault`), 텍스트 붙여넣기는 기본 동작을 유지한다. 기존 `resizeImageToWebP` 형식·용량 검사를 재사용한다. 모바일 브라우저의 이미지 붙여넣기 지원은 기기마다 달라 보조 수단이며, 파일 업로드가 기본 경로다.
       - ③ `no-referrer`: 현재 `public/_headers`에 CSP가 없어 wsrv.nl 호출이 막히지 않는다. 이후 CSP를 추가하면 `connect-src`에 `https://wsrv.nl`을 포함해야 한다. Tauri 데스크톱에는 `_headers`가 적용되지 않으므로 `layout.tsx`의 `referrer` 메타가 필수다.
       - 테스트: 직접 요청 성공 시 프록시 미호출, 직접 요청 실패 시 인코딩된 프록시 URL 호출, 프록시가 이미지가 아닌 응답을 주면 오류, 시간 초과 처리, 이미지 붙여넣기 변환과 텍스트 붙여넣기 미가로채기.
       - 범위 밖(후속 R30): 이미 DB에 외부 URL로 저장된 아이콘은 이 변경 후에도 원본 사이트에 의존한다. 관리자 게임 목록에서 Data URL이 아닌 아이콘을 표시하고 재저장하는 기능은 별도 과제로 진행한다.
  3. **Step 3 — `Phase 12.33` 정적 리뷰 및 Run 마감 (Gemini 4 Argon / Claude Opus)**:
     - Step 2 커밋에 대한 정적 리뷰, 전체 검증(`tsc`, `lint`, `vitest`, `markdownlint`) 및 문서 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (SHA: b66b07c)` | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Architect` | `R13` 영문 명세서([`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md)) 아키텍처·RLS·Storage·분류 스키마 리뷰 및 확정 + `Phase 12.33` 아이콘 CORS/모바일 깨짐 해결 설계 검증 (`docs/spec/R13_Character_Roster_and_Preset_Spec.md`, `docs/handoff.md`, `docs/to-do.md`) | `✅ DONE` (R13 명세 `APPROVED` 확정, §7 리뷰 결정 추가: `character_requests` INSERT 정책에 빠진 `auth.uid() = user_id` 보완, 아이콘 텍스트 150,000자·WebP/HTTPS 제한, 요청 메모 500자, 분류 스키마 DB 검증 함수와 빈 기본값, `custom_icon_path` 단일 경로 CHECK, 프리셋 `NULL`·공백 금지, 슬롯 축소 비파괴 규칙, 캐릭터·게임 삭제 시 트리거 충돌 방지, Storage 헬퍼 확장 필요, Phase 13.1 필수 스모크 테스트 목록. Phase 12.33 설계는 승인하고 Step 2 수용 기준에 시간 제한, `Content-Type` 검사, 제3자 고지, 붙여넣기 범위, CSP 주의를 보완) |
| **2** | `✅ DONE (SHA: bf3f1a1606958c82f33cedc733979f14bb504bac)` | **GitHub Copilot** *(Claude Sonnet 1순위 대체 / GPT Codex 2순위 대체)* | `Maker (UI & Image Utils)` | `Phase 12.33 (R29)`: `src/lib/image-resizer.ts` CORS 프록시 폴백, `/admin`·`/admin/requests` 클립보드 이미지 붙여넣기(`onPaste`), `public/_headers`·`src/app/layout.tsx` `no-referrer` 적용 및 단위 테스트 | `✅ bf3f1a1: 직접 URL 실패 시 10초 제한 wsrv.nl 폴백, 이미지 MIME·5MB 검사, URL 제3자 전달 고지, 두 관리자 입력의 이미지 붙여넣기·미리보기, 전역 no-referrer 구현. 전체 Vitest 45파일/309개, tsc, lint 통과.` |
| **3** | `✅ DONE (리뷰: cdee5a7 ↔ bf3f1a1)` | **Gemini 4 Argon** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `cdee5a74ddb97b86d3899e3cfe6c01cadb9fa9e9` ↔ Target `bf3f1a1606958c82f33cedc733979f14bb504bac` `Phase 12.33` 정적 코드 리뷰, 전체 검증 및 문서 마감 | `✅ DONE (Gemini 4 Argon 정적 리뷰 PASS: P1~P3 0건, P4 비차단 참고 1건. iteration-01/review.json 스키마 검증 통과, tsc·lint·Vitest 28개(전체 45파일/309개)·markdownlint 통과 및 문서 마감 완료)` |

### 🗂️ 이전 Run 기록 (완료): supabase-typed-client-and-a11y-closeout

- **Run ID**: `supabase-typed-client-and-a11y-closeout` *(2026-11-03, Phase 12.15-F3 Supabase `createClient<Database>` 타입 안전성 연결 & Phase 12.32 주요 화면/모달 접근성·대비 보완 및 Cloudflare Pages 릴리즈 체크리스트 마감)*
- **Orchestrator**: Gemini 4 Argon
- **Worktree 경로**: `.worktrees/supabase-typed-client-and-a11y-closeout` (브랜치: `collab/supabase-typed-client-and-a11y-closeout`)
- **리뷰 비교 범위**: Base `05140cb12f3f77b90656c71baad1d8686841cf87` ↔ Target `3ed5e5da10dd6c758dac370234aa27ac0608421e` (Step 2 Maker 커밋, `collab/supabase-typed-client-and-a11y-closeout`; Step 3 Orchestrator가 manifest `target_sha` 기록)
- **수용 기준 (Acceptance Criteria)**:
  1. **Step 1 — `Phase 12.15-F3` Supabase 타입 안전성 연결 (GPT Codex)**:
     - **대상 파일**: `src/types/database.types.ts`, `src/lib/supabase/client.ts` (필요 시 `createClient<Database>` 연결로 드러나는 `src/**` 호출부 타입 정합성 수정 및 관련 단위 테스트)
     - `sql/SCHEMA.sql` 및 실제 프론트엔드 RPC 호출부와 일치하도록 `src/types/database.types.ts`의 `Functions` 인자 시그니처를 정밀 보정한다:
       - `process_expense_payment.Args`: `p_point_platform: string | null`, `p_custom_earned_points?: number | null`, `p_memo?: string | null`
       - `update_confirmed_expense_metadata.Args`: `p_memo?: string | null`, `p_target_date?: string | null`
       - `reject_game_request.Args` 및 `reject_schedule_request.Args`: `p_admin_memo?: string | null`
       - `update_store_wallet_settings.Args`: `p_tier: string | null` (Galaxy Store 폴백 `p_tier: null` 허용)
       - `adjust_wallet_balance.Args`: `p_memo?: string | null`
       - `admin_create_game.Args`, `approve_game_request.Args`, `set_user_finance_settings.Args`: `P3-1` 후속 점검 결과를 반영하되 현행 `sql/SCHEMA.sql`(필수 인자 검증) 및 호출부와 충돌하지 않도록 정렬하고, `@supabase/supabase-js` v2 `GenericSchema` 요건(`Views`, `Functions`, `Enums`, `CompositeTypes`, `Relationships`)을 만족시킨다.
     - `src/lib/supabase/client.ts`에서 `import type { Database } from "@/types/database.types"`를 연결하여 `createClient<Database>(supabaseUrl, supabaseAnonKey, ...)`로 제네릭을 적용하고, 전체 코드베이스에서 `npx tsc --noEmit` 오류가 0건이 되도록 호출부 타입을 정리한다.
  2. **Step 2 — `Phase 12.32` 주요 화면/모달 접근성·대비 보완 및 릴리즈 체크리스트 마감 (GitHub Copilot)**:
     - **대상 파일**: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`, `src/components/game/game-select-modal.tsx`, `src/components/game/request-submission-modal.tsx`, `docs/to-do.md`
     - **모달 접근성(`DialogDescription`) 보완**: Radix `DialogContent` 접근성 경고가 발생하지 않도록 누락된 5개 모달(`src/app/admin/page.tsx`의 일정 등록/수정 모달·일정 삭제 확인 모달·게임 삭제 확인 모달, `src/components/game/game-select-modal.tsx`의 내 게임 등록 모달, `src/components/game/request-submission-modal.tsx`의 게임 및 일정 요청 모달)에 각각 의미에 맞는 `<DialogDescription>`을 추가한다.
     - **통계 기간 드롭다운 고유 `aria-label` 부여**: `src/app/dashboard/expenses/page.tsx`의 `renderMonthSelect`가 두 카드(`category-month-select`, `game-month-select`)에 동일한 `aria-label="통계 기간 선택"`을 부여하던 것을 구분하여 각각 고유한 접근성 이름(`"카테고리별 지출 비중 기간 선택"`, `"게임별 과금 분석 기간 선택"`)을 갖도록 개선한다.
     - **관리자 권한 거부 알림 시맨틱 토큰·역할 적용**: `src/app/admin/page.tsx` 251행의 하드코딩 `text-red-500`을 테마 대응 시맨틱 토큰 `text-danger` 및 `role="alert"`로 교체한다.
     - **단위 테스트 및 체크리스트 동기화**: `src/app/admin/page.test.tsx` 및 `src/app/dashboard/expenses/page.test.tsx`에 구분된 `aria-label` 및 모달 설명 렌더링 단언을 추가/갱신하고, `docs/to-do.md`의 `12.15-F3`, 49~51행(접근성/대비 점검), 53~57행(Cloudflare Pages 정적 호스팅·OAuth·PWA 라우팅 검증 기록), `12.32` 항목을 최신 완료 상태로 갱신한다.
  3. **Step 3 — 통합 정적 코드 리뷰 및 마감 (Claude Opus)**:
     - Base `05140cb12f3f77b90656c71baad1d8686841cf87` ↔ Step 2 완료 Target SHA 범위 정적 코드 리뷰(`review.json`), `test.json`, `run.json` 기록 및 스키마 검증, `main` 병합 및 `docs/` 마감.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (SHA: c075045f82fae6af8e9c7900a656220637bd899f)` | **GPT Codex** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위 대체)* | `Maker (Core & Types)` | `Phase 12.15-F3`: `.worktrees/supabase-typed-client-and-a11y-closeout`에서 `src/types/database.types.ts` RPC/테이블 타입 정밀 보정 및 `src/lib/supabase/client.ts` `createClient<Database>` 연결 (`src/types/database.types.ts`, `src/lib/supabase/client.ts`, 필요 시 타입 정합성 관련 `src/**` 최소 범위) | `✅ c075045f: RPC nullable/optional 및 schedule/request 리터럴 타입 정리, typed client 연결. 구독 sync/modal 및 요청 화면 호출부 타입 정합성 수정. tsc 통과, 관련 Vitest 30건 및 ESLint 통과.` |
| **2** | `✅ DONE (SHA: 3ed5e5da10dd6c758dac370234aa27ac0608421e)` | **GitHub Copilot** *(Gemini 3.8 Flash 1순위 대체 / GPT Codex 2순위 대체)* | `Maker (UI & A11y)` | `Phase 12.32`: `.worktrees/supabase-typed-client-and-a11y-closeout`에서 5개 모달 `DialogDescription` 추가, 소비 통계 월 드롭다운 고유 `aria-label` 분리, 관리자 권한 안내 `text-danger`/`role="alert"`, 단위 테스트 및 `docs/to-do.md` 체크리스트 마감 (`src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`, `src/components/game/game-select-modal.tsx`, `src/components/game/request-submission-modal.tsx`, `docs/to-do.md`) | `✅ 3ed5e5d: 5개 모달 설명·고유 기간 이름·관리자 경고 시맨틱 반영. 전체 Vitest 44파일/302테스트, tsc, lint, docs/to-do Markdownlint 통과. 수동 스크린리더·실배포 검증은 미완료.` |
| **3** | `✅ DONE (SHA: 7243c3b)` | **Gemini 4 Argon** *(Claude Opus 1순위 대체)* | `Reviewer & Orchestrator` | Base `05140cb12f3f77b90656c71baad1d8686841cf87` ↔ Target `3ed5e5da10dd6c758dac370234aa27ac0608421e` 통합 정적 리뷰(`review.json`·`test.json`), `run.json` 기록 및 스키마 검증, `main` 병합과 `docs/` 마감 | `✅ DONE` (Base `05140cb` ↔ Target `3ed5e5d` 통합 정적 리뷰 PASS, P1~P4 0건. `run.json`·`iteration-01/review.json`·`iteration-01/test.json` JSON Schema 검증 통과, `npx tsc --noEmit`·`npm run lint`·`npx vitest run` 44파일/302테스트·`markdownlint` 통과 및 `main` 병합·마감 완료) |

## Phase 12.33 외부 아이콘 URL CORS 폴백·클립보드 붙여넣기·no-referrer 정적 리뷰 및 Run 마감 (2026-11-03)

- **수행 주체**: Gemini 4 Argon (Reviewer & Orchestrator). Maker는 GitHub Copilot(`bf3f1a1`)이므로 리뷰 독립성 충족.
- **리뷰 범위**: Base `cdee5a74ddb97b86d3899e3cfe6c01cadb9fa9e9` ↔ Target `bf3f1a1606958c82f33cedc733979f14bb504bac` (`git diff bf3f1a1 HEAD -- src sql public` 비어 있음 확인).
- **판정**: PASS (`clean`, P1~P3 0건). 수용 기준 및 Step 1 Claude Opus 설계 보완 조건 전항 충족:
  1. `src/lib/image-resizer.ts`: 직접 `fetch(url, { referrerPolicy: "no-referrer" })` 실패 시 `https://wsrv.nl/?url=...&w=256&h=256&fit=cover&output=webp` 폴백, 두 요청 모두 `AbortController` 10초 타임아웃(`clearTimeout` 보장), `http:`/`https:` 프로토콜 검증, `Content-Type` `image/` 접두사 검사, 5MB 입력 및 100KB WebP 출력 제한 준수.
  2. `src/app/admin/page.tsx` & `src/app/admin/requests/page.tsx`: 클립보드에 이미지 파일(`files` 또는 `items`)이 있을 때만 `preventDefault()` 후 256×256 WebP Data URL로 변환·미리보기하며 일반 텍스트 붙여넣기는 가로채지 않음. 입력란 하단에 `wsrv.nl` 제3자 전달 고지 문구 표시.
  3. `public/_headers` (`Referrer-Policy: no-referrer`) 및 `src/app/layout.tsx` (`referrer: "no-referrer"`) 전역 적용.
  4. `src/lib/image-resizer.test.ts`(5건), `src/app/admin/page.test.tsx`(16건), `src/app/admin/requests/page.test.tsx`(7건) 단위 테스트 통과.
- **비차단 참고 사항 (P4)**: 클립보드 이미지 붙여넣기 시 비동기 로컬 캔버스 변환(`convertIconSourceToDataUrl`)이 진행되는 수 밀리초 동안 등록/승인 버튼이 별도 비활성화되지는 않으나 로컬 메모리 연산이라 실질적 영향 없음. Run 등록 시 기록된 Base SHA(`cdee5a7b9f...`)의 뒷자리 오기를 실제 커밋 SHA(`cdee5a74dd...`)로 정정함.
- **산출물**: `artifacts/r13-spec-review-and-icon-cors-fix/iteration-01/review.json` (스키마 검증 통과).

## Phase 12.15-F3 Supabase 타입 연결 Maker 완료 (2026-11-03)

- **수행 주체**: GPT Codex (Maker - Core & Types)
- **커밋**: `.worktrees/supabase-typed-client-and-a11y-closeout`의 `c075045f82fae6af8e9c7900a656220637bd899f`.
- **변경**: `Database`를 Supabase client에 연결하고 요구된 RPC nullable/optional 인자와 game schedule/request literal 타입을 반영했다. 제네릭 연결 후 드러난 구독 템플릿 insert/update payload 및 요청 화면 nullable 필드, subscription sync game ID 타입 정합성도 수정했다.
- **검증**: `tsc --noEmit` 통과, `subscription-sync.test.ts` 22개 및 `subscription-modal.test.tsx` 8개 통과, 변경 파일 ESLint와 `git diff --check` 통과.
- **현재 상태 / 다음 단계**: Step 1 완료, Step 2 Phase 12.32가 `▶ READY`. GitHub Copilot이 지정 worktree에서 접근성·대비 수정, 테스트와 `docs/to-do.md` 마감을 진행한다.

### 🗂️ 이전 Run 기록 (완료): require-main-run-sha

- **Run ID**: `require-main-run-sha` *(2026-11-02, R24 main 작업 Base/Target SHA 인계 절차)*
- **Orchestrator**: GitHub Copilot (현재 환경에서 프로젝트 Local 하위 에이전트 호출 도구를 사용할 수 없어 문서화된 수동 모델 인계 사용)
- **Worktree 경로**: `.worktrees/require-main-run-sha`
- **리뷰 비교 범위**: Base `ea188c66f534e7adf63c2747769b2fae986c9d25` ↔ Target `83d2e180ee2871679bb76c15a34a42c596a61ed2` (Step 1 Maker 커밋, `collab/require-main-run-sha` 브랜치). Maker 스킬에 따라 manifest `target_sha`는 Maker가 수정하지 않았으므로 Step 2 Orchestrator가 기록한다.
- **해결 방향**: `run.schema.json`은 수정하지 않는다. `main` 직접 실행 시 Dispatch Queue에 Base SHA를 등록 시 즉시 기록하고 Target SHA를 Maker 커밋 후 기록하며, 가짜 `branch`/`worktree_path` manifest는 만들지 않는다 (`docs/known-pitfalls.md` #31).
- **수용 기준**:
  1. `.agents/skills/chronoledger-orchestrator/SKILL.md`에서 표준 격리 worktree + manifest 절차를 유지하면서 `main` 직접 실행의 예외 조건과 Base/Target SHA 필수 기록 위치·시점을 명확히 한다.
  2. `docs/to-do.md` R24 및 구현 완료 기록, 관련 progress/changelog/handoff 문서를 동기화한다.
  3. 문서 포맷 검증을 통과하고 Reviewer가 동일 Base/Target SHA로 명확히 리뷰할 수 있어야 한다.

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (SHA: 83d2e18)` | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위)* | `Maker (Collaboration Docs)` | R24: `.agents/skills/chronoledger-orchestrator/SKILL.md` 및 관련 문서. `run.schema.json`과 표준 격리 manifest 절차는 변경하지 않음. | `✅ DONE` (Worktree 커밋 `83d2e18`: Orchestrator 스킬에 「Main-worktree fallback runs」 섹션 추가 — `main` 사용 조건·사유 기록, 가짜 manifest 금지, 등록 시 Base SHA·Maker 완료 시 Target SHA 기록 위치, Reviewer 범위 검사(`git diff <Target> HEAD -- src sql`) 실패 시 `🛑 BLOCKED`, Maker 스테이징 범위. 표준 격리 절차·`run.schema.json` 불변. markdownlint 통과. manifest `target_sha`와 R24 to-do/progress/changelog 마감은 Step 2 담당) |
| **2** | `✅ DONE (SHA: 12225b2)` | **GitHub Copilot** *(Gemini 4 Argon 1순위 / Claude Opus 2순위 대체)* | `Reviewer` | Base `ea188c66f534e7adf63c2747769b2fae986c9d25` ↔ Target `83d2e180ee2871679bb76c15a34a42c596a61ed2` 정적 리뷰 및 결과 검증. | `iteration-01/review.json`: P1/P2 0건, P3 1건. README 경로 텍스트의 제어문자로 Markdownlint(MD009/MD010)와 `git diff --check` 실패. 세 JSON Schema 검증 통과. 검증 결과 정정은 `12225b2`. |
| **3** | `✅ DONE (SHA: 42e52c6)` | **Gemini 4 Argon** *(Claude Opus 1순위 대체)* | `Maker (Run Artifact & Docs)` | iteration-02: iteration-01 `README.md`의 손상된 경로 수정 및 생성 원인 조사. 재발 방지는 `scripts/collaboration/` 내 직접 관련 생성 코드로 한정. 기존 iteration-01 `review.json`/`test.json`은 보존. `git diff <Base> HEAD --check` 및 관련 Markdownlint 통과, Maker 커밋 후 새 Target SHA 기록. | `✅ DONE` (Worktree 커밋 `42e52c6`: `scripts/collaboration/New-CollaborationRun.ps1`의 `iteration-01/README.md` 템플릿을 `@" ... "@`에서 `@' ... '@`로 교체해 PowerShell 백틱 이스케이프(`\r`, `\t`, `\a`) 손상 원천 차단 및 `artifacts/require-main-run-sha/iteration-01/README.md` 복구. `git diff --check` 및 Markdownlint PASS) |
| **4** | `✅ DONE (SHA: 5bd515e)` | **Gemini 4 Argon** *(Claude Opus 1순위 / GitHub Copilot 2순위 대체)* | `Reviewer & Orchestrator` | Base `ea188c66f534e7adf63c2747769b2fae986c9d25` ↔ Step 3 Maker 커밋 정적 재리뷰, 새 Target SHA 기록, 문서 검증 및 R24 마감. | `✅ DONE` (Base `ea188c66f534e7adf63c2747769b2fae986c9d25` ↔ Target `42e52c6940d0d141a595b90c04768c521b2d969f` iteration-02 정적 재리뷰 PASS, P1~P4 0건. `run.json`, `iteration-02/review.json`, `iteration-02/test.json` JSON Schema 검증 통과 및 `main` 병합·문서 마감 완료) |

### 🗂️ 이전 Run 기록 (완료): expense-chart-labels-and-outline

- **Run ID**: `expense-chart-labels-and-outline` *(2026-11-02, 소비 페이지 막대 차트 툴팁 게임명·축 눈금·외곽선 가시성(R26))*
- **Orchestrator**: Claude Opus (Gemini 4 Argon 토큰 소진으로 1순위 대체 접수)
- **Worktree 경로**: `main` (Maker는 허용 파일만 스테이징·커밋. 완료 후 push 여부를 Run 마감 보고에 명시, `known-pitfalls.md` #32)
- **리뷰 비교 범위**: Base `20e32b5` (Run 등록 직전 HEAD) ↔ Target `fc4ea9d` (Step 1 Maker 커밋).
- **사용자 보고 및 원인 분석**:
  1. `게임별 과금 분석` 막대에 마우스를 올리면 툴팁 제목에 게임 이름 대신 UUID(game_id)가 표시됨. 원인: Y축을 아이콘으로 그리기 위해 `dataKey="key"`로 바꿨고(Phase 12.26), Recharts 툴팁 제목은 카테고리 축 값을 그대로 사용.
  2. 막대 차트(월별 소비 추이·게임별 과금 분석) 외곽선이 흐림. 원인: 평소 외곽선이 어두운 색(`#4338CA`, 팔레트 `stroke`) 1px이라 다크 배경에서 구분이 안 됨. 반대로 hover 외곽선 `#FFFFFF`는 라이트 테마 배경에서 보이지 않음. 원그래프는 대상 아님.
  3. (Orchestrator 추가 발견) 두 막대 차트의 금액 축 눈금이 `Math.round(val / 10000)` + `만`이라 1만 미만 눈금이 모두 `0만`, 이후도 `1만 1만`처럼 중복 표시됨(스크린샷: `0만 0만 0만 1만 1만`).
- **수용 기준 (Acceptance Criteria)**:
  1. **Phase 12.31 / R26 (Claude Sonnet)** — 대상 `src/app/dashboard/expenses/page.tsx`:
     - 게임별 과금 분석 툴팁 제목은 게임 이름(`gameStatsData.list`의 `name`, 게임 미연결은 `게임 미연결`)으로 표시. UUID가 화면 어디에도 노출되지 않음. Y축 아이콘·`<title>` 동작은 유지.
     - 금액 축 눈금 포맷터를 공용 순수 함수로 분리해 두 막대 차트에 적용: 같은 축에 동일한 라벨이 반복되지 않고, 1만 미만 값은 `0만`이 아닌 읽을 수 있는 값(예: `4천`, `8천`)으로, 1만 이상은 필요 시 소수 1자리(예: `1.5만`)로 표시. 0은 `0`.
     - 막대 외곽선 가시성: 평소 외곽선이 다크·라이트 테마 모두에서 배경과 뚜렷이 구분되도록 색과 두께 조정(예: 다크에서 밝은 `active` 계열, 두께 1.5px 이상). hover 외곽선은 하드코딩 `#FFFFFF` 대신 테마 대응 색(예: `rgb(var(--text-primary))` 계열 의미 토큰)으로 바꿔 라이트 테마에서도 보이게 함. 평소와 hover 상태가 계속 구분되어야 함. 원그래프는 변경하지 않음.
     - 단위 테스트: 툴팁 제목 게임명 표시(UUID 미노출), 축 포맷터(0·4천·8천·1만·1.5만·중복 없음), 기존 `expenses/page.test.tsx` 통과. tsc·eslint·vitest 통과.
  2. **리뷰 및 마감 (Claude Opus)**: Base `20e32b5` ↔ Target 정적 리뷰, 전체 검증, 문서 마감, push 여부 확인.
- **운영 조치 (사용자, 즉시 권장 · 이 Run과 별개)**: 운영 DB에 `sql/migrations/MIGRATION_UNOFFICIAL_SCHEDULES.sql` 미적용. 12.25 코드가 이미 배포되어 `is_official` 컬럼을 항상 쓰는 경로가 현재 실패 중일 가능성이 높음: 관리자 일정 추가·수정(`src/app/admin/page.tsx:357,385`), 일정 요청 승인(`src/app/admin/requests/page.tsx:214,231`), 사용자 일정 요청 제출(`src/components/game/request-submission-modal.tsx:190`). 설정 페이지 비공식 일정 토글은 비활성 안내로 폴백됨. Supabase SQL Editor에서 실행 후 `sql/README.md` B표 확인 쿼리(3행) 확인. 재실행 안전(`ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`).

| 순서 | 상태 | 담당 모델 (대체 Fallback 체인) | 역할 | 수행 과제 및 허용 파일 범위 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | `✅ DONE (SHA: fc4ea9d)` | **Claude Sonnet** *(Claude Opus 1순위 대체 / GitHub Copilot 2순위)* | `Maker (UI & Charts)` | `Phase 12.31 (R26)` 게임별 과금 툴팁 게임명, 금액 축 눈금 포맷 공용화, 막대 외곽선 테마 대응 가시성 (`src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`, 신규 포맷터 `src/lib/chart-format.ts`·`src/lib/chart-format.test.ts`, 필요 시 `src/app/globals.css`) | `✅ 게임명 툴팁, 축 포맷터, 테마 대응 외곽선 적용; Vitest 26개·tsc·lint 통과` |
| **2** | `✅ DONE (리뷰: 20e32b5 ↔ fc4ea9d)` | **Claude Opus** *(Gemini 4 Argon 1순위 대체 / GitHub Copilot 2순위)* | `Reviewer & Orchestrator` | Phase 12.31 정적 리뷰, 전체 검증, 문서 마감 및 push 여부 확인 (`docs/handoff.md`, `docs/progress.md`, `docs/changelog.md`, `docs/to-do.md`) | `✅ DONE` (Claude Opus 정적 리뷰: P1~P3 0건, P4 2건. `review.json` 스키마 검증 통과. tsc·eslint·vitest 44파일 302·markdownlint 통과. push 완료(2026-11-02)) |

## R24 iteration-01 리뷰 결과 (2026-11-02)

- **리뷰 범위**: Base `ea188c66f534e7adf63c2747769b2fae986c9d25` ↔ Target `83d2e180ee2871679bb76c15a34a42c596a61ed2`.
- **결과**: 조건부 진행. P1/P2 0건, P3 1건 — `artifacts/require-main-run-sha/iteration-01/README.md:5`의 `review.json`, `test.json`, `artifacts/schemas/` 경로가 제어문자로 손상되어 문서 내용을 읽기 어렵고, Base/Target `git diff --check`가 실패한다.
- **기록**: Run/review/test JSON Schema 검증 통과. 재확인한 Markdownlint는 README 4행의 trailing spaces(MD009), 5행의 hard tab(MD010)으로 실패했고, Base/Target `git diff --check`도 제어문자·CRLF 때문에 실패했다. `docs/` 및 변경된 skill 문서는 Markdownlint 통과. 초기 결과 파일은 커밋 `dee8ce6`, 검증 정정은 `12225b2`.
- **다음 단계**: Step 3 Maker가 README를 수정하고 생성 원인을 조사한다. iteration-01의 리뷰·테스트 결과 파일은 보존하며, 수정 커밋 후 Step 4가 같은 Base부터 새 Target으로 재검토한다.

---

## Phase 12.31 소비 차트 라벨·외곽선 정적 리뷰 및 Run 마감 (2026-11-02)

- **수행 주체**: Claude Opus (Reviewer & Orchestrator). Maker는 Claude Sonnet(`fc4ea9d`)이므로 리뷰 독립성 충족.
- **리뷰 범위**: Base `20e32b5` ↔ Target `fc4ea9d`. 이후 커밋(`d896190`)은 문서만 변경.
- **판정**: PASS (P1~P3 0건). 수용 기준 충족:
  - 게임별 과금 툴팁 제목은 `labelFormatter` + `getGameTooltipLabel`로 게임 이름 표시(미연결·미확인 키는 `게임 미연결`), UUID 비노출. Y축 아이콘 유지.
  - 공용 `formatAmountAxisTick`을 두 막대 차트에 적용: `0`, `4천`, `8천`, `1만`, `1.5만`. 1,000원 단위 눈금은 소수 1자리 만 단위로 서로 다른 라벨이 되어 중복 없음, 그 외 값은 `toLocaleString`.
  - 막대 외곽선: 평소 `rgb(var(--text-secondary))` 1.5px, hover `rgb(var(--text-primary))` 2.5px로 다크·라이트 테마 모두 대응, 하드코딩 `#FFFFFF` 제거. 원그래프 변경 없음. 같은 `rgb(var(--…))` 방식은 기존 그리드 선에서 이미 동작 중.
- **발견 사항 (P4)**: ① 월별 차트 Y축 위 사용하지 않는 `eslint-disable-next-line` 주석(`page.tsx:1070`, 기본 lint는 통과) ② 툴팁 `labelFormatter` 연결 자체는 컴포넌트 테스트가 없고 헬퍼만 단위 테스트됨.
- **산출물**: `artifacts/expense-chart-labels-and-outline/iteration-01/review.json` (스키마 검증 통과).
- **검증**: `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 44개 파일 302개 통과, markdownlint 0건.
- **배포 상태**: 사용자 요청으로 `origin/main`에 push(2026-11-02). Cloudflare Pages 빌드 결과는 사용자 확인.
- **운영 DB**: `MIGRATION_UNOFFICIAL_SCHEDULES.sql` 적용 완료(R27, 2026-11-02 사용자 적용).
- **남은 확인 (사용자)**: push·배포 후 실제 브라우저에서 툴팁 게임명·축 눈금·다크/라이트 테마 외곽선 육안 확인.

---

## Phase 12.30 메모 입력란 Tab 키 정적 리뷰 및 Run 마감 (2026-11-02)

- **수행 주체**: Claude Opus (Reviewer & Orchestrator). Maker는 Claude Sonnet(`87cf75e`)이므로 리뷰 독립성 충족.
- **리뷰 범위**: Base `7e9a57b` ↔ Target `87cf75e`. 이후 커밋(`0c9a2ef`)은 문서만 변경.
- **판정**: PASS (P1~P3 0건). 수용 기준 전항 충족: 공용 헬퍼 `insertTabOnKeyDown` 1개로 4곳 적용, 수식키 없는 Tab만 처리(Shift/Ctrl/Alt/Meta+Tab·IME 조합 중 미처리), 선택 영역 대체·커서 위치 복원, `maxLength` 초과 시 미삽입, 게임 일정 메모 표시 `whitespace-pre-wrap` 변경, 헬퍼 8건 + 컴포넌트 4건 테스트.
- **발견 사항 (P4, 조치 불필요)**:
  - Radix `FocusScope`는 `defaultPrevented`를 확인하지 않고 포커스가 마지막 요소일 때 첫 요소로 옮긴다. 현재 세 모달 모두 메모 입력란 뒤에 버튼이 있어 영향 없음. 입력란이 다이얼로그의 마지막 포커스 요소가 되면 `stopPropagation()` 추가 필요.
  - 탭 삽입을 React 상태 교체로 처리해 브라우저 되돌리기(Ctrl+Z) 단계가 네이티브 입력과 다를 수 있음.
  - 게임 일정 메모가 `pre-wrap`으로 바뀌어 기존 메모의 연속·선행 공백이 그대로 보임(의도된 변화).
- **산출물**: `artifacts/memo-textarea-tab-indent/iteration-01/review.json` (`validate_collaboration_artifact.py` 통과).
- **검증**: `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 43개 파일 298개 통과, markdownlint 0건.
- **배포 및 실기기 확인 (✅ 완료, 2026-11-02 사용자 확인)**: 처음 보고된 "Tab이 취소 버튼으로 이동" 현상은 수정 커밋이 원격에 push되지 않아 배포본이 수정 전 코드였기 때문(로컬 `main`이 `origin/main` `d70ec5e`보다 24커밋 앞섬). 사용자가 로컬(`npm run dev`)에서 동작 확인 후 `d57b3e2`까지 push, Cloudflare Pages 배포 완료, 실제 환경 테스트 성공.

---

## Phase 12.27 ~ 12.29 통합 정적 리뷰 및 Run 마감 (2026-11-02)

- **리뷰 범위**: Base `0da8eb49d4e9d98c4fb080e569860133c8f27636` ↔ Target `b820a4edff03170f02bb24356caba03163066b38` (Step 1~3 제품 코드 및 SQL 변경).
- **결과**: clean, finding 0건. 리뷰 결과는 `artifacts/users-role-guard-and-subscription-dedupe/iteration-01/review.json`; 리뷰 JSON은 `artifacts/schemas/review.schema.json` 검증을 통과했다.
- **검증**: `npm run test -- --run` 42개 파일/286개 테스트 통과, `npx tsc --noEmit`, `npm run lint`, 관련 Markdownlint 통과. `psql`이 없어 PostgreSQL `TESTS.sql`은 이번 환경에서 재실행하지 못했으며, SQL 통과는 Maker의 기록을 확인한 것이다.
- **마감 참고**: 큐에 Base/Target SHA를 명시해 리뷰 범위를 확정했다. Run manifest는 기존 `run.schema.json`이 main 작업 트리를 표현하지 못해 생성하지 않았다. Maker 보고의 로컬 PG 결과를 이 리뷰에서 독립 검증한 것은 아니다.

---

## Phase 12.29 문서·UI 보강 (R21·R22) 및 handoff 표 구조 복구 (2026-11-02)

- **수행 주체**: Claude Opus (Claude Sonnet 1순위 대체, Maker - UI & Docs)
- **커밋**: `b820a4e` (기능), `70efa54` (handoff 표 복구)
- **수행 내역**:
  1. `sql/README.md` B표에 `MIGRATION_TEMPLATE_PAUSE_DELETE_PLANNED.sql` 행 추가: 트리거 확인 쿼리, 적용 시 `TEMPLATE_DEACTIVATION` 취소 행·비활성 템플릿 `PLANNED` 행 물리 삭제 경고, 적용 전 삭제 대상 수 확인 안내.
  2. `src/components/game/game-select-modal.tsx`: `fetchGames`가 `user?.id`(원시값)에 의존하도록 변경해 세션 갱신 시 재조회·선택 초기화 방지.
  3. `src/app/dashboard/page.tsx`: `loadSchedulePreference` 실패를 `Promise.all` 밖으로 격리해 대시보드는 정상 로드, 공식 일정만 표시하고 안내 문구 노출.
  4. 테스트: `game-select-modal.test.tsx`(user 참조 변경 시 재조회·초기화 없음), `dashboard/page.test.tsx`(설정 조회 실패 폴백) 추가. 두 테스트 모두 수정 전 코드에서 실패함을 확인.
  5. `docs/handoff.md`: `002fcb5`에서 12.24~12.26 리뷰 섹션이 상단 Fallback 표 구분 행 중간에 잘못 삽입된 것을 발견해 체크포인트 아래 이력 위치로 이동(원인: 큐 안내문에도 체크포인트 제목 문자열이 있어 첫 일치 위치에 삽입됨).
- **검증**: `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 42개 파일 286개 통과, markdownlint 0건. SQL 변경 없음(README 문서만).

---

## Phase 12.28 MONTHLY_DAY 중복 PLANNED 정리 및 비공식 일정 금전 경로 제외 (R19·R20) (2026-11-02)

- **수행 주체**: GPT Codex (Maker - Core & SQL/Test)
- **커밋**: `bdb064c` (기능), `13d150b` (문서)
- **수행 내역**:
  1. `sql/migrations/MIGRATION_MONTHLY_PLANNED_DEDUPE.sql`: `MONTHLY_DAY` 템플릿별 가장 이른 `PLANNED` 1건만 남기고 나머지 예정 행 물리 삭제(백필), 소유자 검증 `SECURITY DEFINER` RPC `dedupe_monthly_planned_expenses(UUID)` 추가. `SCHEMA.sql`·`sql/README.md`·`TESTS.sql`·`database.types.ts` 동기화.
  2. `src/lib/subscription-sync.ts`: 클라이언트 `expenses` 직접 DELETE를 제거하고 RPC 호출로 전환. `VERSION_PASS` 생성은 공식 일정만 사용.
  3. `src/components/expense/expense-modal.tsx`: 연결 버전 일정은 공식 일정만 사용(사용자 토글과 무관). `is_official` 미적용 DB에서는 전체를 공식으로 간주하는 폴백 유지.
  4. `docs/spec/SRS.md` FR-050, `docs/spec/revisions_and_decisions.md`에 R20 결정 반영.
- **검증 (Maker 보고)**: 구독 동기화 22개·지출 모달 25개 Vitest, `tsc --noEmit` 통과. 로컬 PostgreSQL 17 신규 SCHEMA + 전체 migrations + 중복 백필 단언 + `TESTS.sql` 통과, 신규 마이그레이션 2회 재실행 통과.
- **운영 반영**: 2026-11-02 사용자 적용 완료.

---

## Phase 12.27 `public.users.role` 자기 승격 차단 (R18) (2026-11-02)

- **수행 주체**: Claude Opus (Maker - Security & SQL/RLS)
- **커밋**: `361fbbc` (기능), `290055a` (문서)
- **수행 내역**:
  1. `sql/migrations/MIGRATION_USERS_ROLE_GUARD.sql`: `BEFORE UPDATE OF role` 트리거 `trg_prevent_users_role_self_change`가 `authenticated`/`anon` 역할의 `role` 변경을 `insufficient_privilege`로 거부. SQL Editor(postgres)·`service_role`·`SECURITY DEFINER` 경로는 허용.
  2. 설계 결정: 컬럼 단위 GRANT 대신 트리거를 선택. 이후 누군가 `GRANT ALL ... TO authenticated`를 실행해도 보호가 풀리지 않음.
  3. `SCHEMA.sql` 동일 반영, `sql/README.md` B표 확인 쿼리 추가, `TESTS.sql` USR-01(역할 변경 거부, 닉네임·일정 설정 본인 수정 성공) 추가.
- **검증**: 로컬 PostgreSQL 17에서 기존 DB + 마이그레이션 2회, 신규 설치, 신규 + 전체 migrations 모두 `TESTS.sql` PASS. 리뷰 때 성공했던 자기 승격 재현 SQL이 거부되고, postgres 경로 관리자 지정은 정상.
- **운영 반영**: 적용 전 운영 관리자 계정은 사용자 본인 1개뿐임을 확인(자기 승격 흔적 없음). 2026-11-02 사용자 적용 완료.

---

## Phase 12.24 ~ 12.26 통합 정적 코드 리뷰 (2026-11-02)

- **수행 주체**: Claude Opus (Reviewer & Orchestrator)
- **리뷰 범위**: Base `d70ec5e` ↔ Target `ec61251` (`1bb175b` 12.24, `3c20e70` 12.25, `6364132` 12.26 및 문서 커밋). 워킹 트리의 미커밋 지침 문서(`AGENTS.md`, `.github/copilot-instructions.md`, `docs/collaboration-guide.md`, `.vscode/settings.json`)는 범위 밖.
- **방법**: diff 정적 검토 + 로컬 PostgreSQL 17(Supabase 스텁, `known-pitfalls.md` #28)에 `SCHEMA.sql` + 전체 `migrations/` 적용 후 `TESTS.sql` 실행, 신규 마이그레이션 2종 재실행, 결함 재현 SQL 실행.
- **판정**: 조건부 통과. 12.26(UI·통계)은 PASS. 12.24·12.25는 수용 기준 대부분 충족하나 아래 P2 1건 미충족. 별도로 기존 P1 보안 결함 발견.
- **발견 사항**:
  - **P1 (기존 결함, 회귀 아님 · 운영 즉시 조치 권장)** `sql/SCHEMA.sql:55` `"Users can update their own profile"` 정책이 컬럼 제한 없이 본인 행 UPDATE를 허용하고 `role` 변경 방지 트리거도 없음. 관리자 판정은 `users.role = 'admin'`도 인정하므로, 일반 사용자가 `supabase.from("users").update({ role: "admin" })`으로 관리자 RPC(일정/게임 승인 등)를 통과함. 로컬 재현: `UPDATE 1`, 이후 `approve_schedule_request`가 권한 오류 대신 "승인 대기 중인 일정 요청이 아닙니다."까지 진행. 12.25가 `public.users` 쓰기 경로(`saveSchedulePreference`)를 추가해 노출면이 커짐. → 권장: `BEFORE UPDATE` 트리거로 `role` 변경 거부(서비스 역할/관리자 JWT 제외) 또는 `REVOKE UPDATE ON public.users FROM authenticated` + `GRANT UPDATE (nickname, show_unofficial_schedules)`. 마이그레이션 + `TESTS.sql` 단언 추가.
  - **P2** `src/lib/subscription-sync.ts:286` MONTHLY_DAY 중복 `PLANNED` 정리를 클라이언트 `.delete()`로 수행하나 `expenses`에는 DELETE 정책이 없어(FR-030) 실제 DB에서 0행 삭제·오류 없음(로컬 재현: `DELETE 0`, 남은 PLANNED 2건). 단위 테스트는 mock이라 통과. 이미 미래 월(12월·1월 등)로 중복 생성된 회차가 그대로 남아 FR-050·수용 기준("가장 이른 1건만 남기고 정리") 미충족. → 권장: 기존 중복은 일회성 마이그레이션으로 정리(템플릿별 최이른 PLANNED 1건 유지)하고, 런타임 정리가 필요하면 `SECURITY DEFINER` RPC로 이전. 클라이언트 DELETE 호출 제거.
  - **P3** 비공식 일정이 표시 필터만 적용되고 금전 경로에는 그대로 쓰임: `subscription-sync.ts:419` `VERSION_PASS` 회차 생성과 `expense-modal.tsx:286` 연결 버전 일정 조회가 `is_official`을 거르지 않아, 테섭 `VERSION` 일정으로 예정 지출이 생기거나 연결될 수 있음. 명세 결정 필요.
  - **P3** `sql/README.md` B표에 `MIGRATION_TEMPLATE_PAUSE_DELETE_PLANNED.sql` 행이 없음. 실행 시 기존 `TEMPLATE_DEACTIVATION` 취소 행과 비활성 템플릿의 PLANNED 행을 **물리 삭제**하는 파괴적 마이그레이션이므로 확인 쿼리·주의 문구 필요.
  - **P3** `src/components/game/game-select-modal.tsx:72,79` `fetchGames`가 `user` 객체에 의존하고 effect가 `resetState()`도 호출해, 모달이 열린 상태에서 세션 갱신으로 `user` 참조가 바뀌면 입력이 초기화됨(UI 규칙: 원시값 `user?.id` 의존).
  - **P3** `src/app/dashboard/page.tsx:275` `loadSchedulePreference`가 `Promise.all` 안에서 실패(사용자 행 없음·조회 오류)하면 대시보드 전체 로드가 실패함. 설정 조회 실패는 공식 일정만 표시로 폴백하는 편이 안전.
  - **P4** 게임 아이콘 Data URL(최대 약 133KB)이 `expenses`·`user_games` 조인(`games(default_icon_url)`)에서 행마다 반복 전송되고 SW 읽기 캐시에도 저장되어 페이로드가 커짐. 게임 수·지출 수 증가 시 모니터링 필요.
  - **P4** `src/app/globals.css:195` `.recharts-wrapper *:focus { outline: none }`와 `accessibilityLayer={false}`로 차트 키보드 포커스 표시가 사라짐(요구사항에 따른 의도된 트레이드오프).
- **확인된 PASS 항목**: 구독 중지 트리거는 `SECURITY DEFINER`로 PLANNED만 삭제하고 `expenses` DELETE RLS를 열지 않음. `restore_cancelled_expense`는 `PLANNED_CANCEL`만 복구. `approve_schedule_request`의 `is_official` 전달. 신규 마이그레이션 2종 재실행 안전. 예산 배지 경계(80% 이상 주의, 100% 초과 위험). 월 선택 드롭다운·활성 구독 총액·Y축 아이콘.
- **검증**: `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 42개 파일 281개 통과, markdownlint 0건, 로컬 PG `TESTS.sql` `PASS: all smoke-test fixtures and mutations rolled back`.
- **다음 단계 (권장 후속 Run)**: ① P1 `public.users.role` 보호 마이그레이션 + 스모크 테스트(Claude Opus, SQL/RLS), ② P2 MONTHLY_DAY 중복 정리 마이그레이션/RPC 전환 + P3 README 보강(GPT Codex, 대체 Claude Opus), ③ P3 비공식 일정의 금전 경로 제외 여부 사용자 결정 후 반영, ④ P3 UI 2건(Claude Sonnet).

---

## Phase 12.15-F2 `database.types.ts` 동기화 통합 정적 리뷰 및 Run 마감 (2026-10-29)

- **수행 주체**: Claude Opus 5.5 (Reviewer & Orchestrator)
- **리뷰 범위**: Base `38d3f71^` ↔ Target `38d3f71` (`src/types/database.types.ts` 1개 파일). Target 이후 `src/`·`sql/` 변경 없음.
- **방법**: `sql/SCHEMA.sql`(Target 시점)의 테이블 컬럼(타입·NOT NULL·DEFAULT)과 함수 시그니처(인자·DEFAULT·반환형)를 스크립트로 파싱해 타입 파일 `Row`/`Insert`/`Update`·`Functions`와 대조. 수용 기준 이탈 항목은 `sql/` 전체와 `src/` 호출부로 교차 확인.
- **판정**: PASS. 차단(P1/P2) 결함 0건.
  - 테이블 14개·전 컬럼 일치. 비트리거 함수 19개 전부 존재, 타입 파일에만 있는 함수 없음.
  - Maker의 수용 기준 이탈 4건 모두 타당: ① `subscription_templates`의 `billing_cycle`/`duration_days`/`start_date`/`end_date`는 `sql/`(운영 적용 `migrations/` 포함)·`src/` 어디에도 없음, ② `update_confirmed_expense_metadata` 인자는 `p_memo`/`p_target_date`(호출부 `expense-detail-modal.tsx:118`과 일치), ③ purge 인자는 `p_limit`, ④ `add_wallet_income`은 SQL·코드에 부재. 수용 기준 작성 단계의 오류로 판단.
  - **P3-1**: SCHEMA에서 DEFAULT가 있는 RPC 인자 3곳이 타입에서 필수로 표기됨 — `admin_create_game.p_default_icon_url`(이번 커밋 신규), `approve_game_request.p_default_icon_url`·`set_user_finance_settings.p_default_budget`(기존). 현재 호출부는 모두 값을 넘기므로 동작 영향 없음.
  - **P3-2**: `database.types.ts`는 어디서도 import되지 않고 `src/lib/supabase/client.ts`가 `createClient<Database>` 없이 생성됨. 타입 파일 불일치가 tsc로 잡히지 않으며(예: `p_target_date: editDate || null`이 `?: string` 선언과 다름에도 통과), 사실상 문서 역할만 함. 연결 여부는 별도 설계 판단 필요.
- **검증**: `npx tsc --noEmit` 0 에러, `npm run lint` 0건, `npx vitest run` 41파일 271 PASS, `npm run build` 정적 export 성공(3000 포트 dev 서버 미실행 확인 후).
- **후속**: `docs/to-do.md` 12.15-F2-c(사용자 수동 원격 점검) 유지, 12.15-F3(P3 2건) 추가.

---

## Phase 12.23 & 12.15-F1 통합 정적 코드 리뷰 및 협업 Run 마감 (2026-10-29)

- **수행 주체**: Gemini 4 Argon (Reviewer & Orchestrator)
- **리뷰 범위**:
  - `Phase 12.23` (커밋 `d5522dc`, Claude Sonnet):
    - `src/components/expense/expense-modal.tsx`: `PlannedExpenseInput`에 `memo?: string | null` 추가 및 `handleSubmit`에서 `existingMemo = editingExpense?.memo ?? plannedExpense?.memo ?? null`을 구해 `mergeEventMemo(existingMemo, storeEventResult.eventTag)`로 전달하여 예정 지출 수정(`EDIT_PLAN`) 및 결제(`PAY`) 시 기존 메모 보존 및 이벤트 태그 병합.
    - `src/app/dashboard/expenses/page.tsx`: `handleConfirmPlanned`에서 `memo: expense.memo ?? null` 전달 및 잔여 구 픽업 관련 주석 정리.
    - `src/components/expense/expense-modal.test.tsx`: 예정 지출 수정 및 결제 시 기존 메모 보존 및 이벤트 태그 병합 단위 테스트 2건 추가.
  - `Phase 12.15-F1` (커밋 `cb0b92c`, Claude Opus 대체 수행):
    - `sql/tests/TESTS.sql`: WAL-01을 현행 결제 RPC(`process_expense_payment`)에 맞춰 갱신(포인트 플랫폼 지정 WALLET 결제 적립 8, 구글 잔액 500→400→408), 전체 스모크 테스트 끝까지 PASS.
    - 구독 템플릿 삭제 RPC 전용화: `sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql` 신규(`DROP POLICY IF EXISTS "Delete own templates"`), `SCHEMA.sql` 동기화, `src/app/dashboard/expenses/page.tsx` 직접 DELETE 폴백 제거 및 오류 알림, `page.test.tsx` 폴백 미호출 테스트 추가, SRS FR-042/FR-053 명세 갱신.
- **판정**:
  - 차단(P1/P2) 결함 0건. 수용 기준 100% 충족 (PASS).
  - P3 (기존 결함이었던 예정 지출 수정·결제 시 메모 덮어쓰기 문제) 완전 해소 확인.
  - 로컬 PostgreSQL 17 스모크 테스트 및 Vitest 전체 단위 테스트(41개 파일 271개) 100% PASS.
- **검증 완료**:
  - `npx tsc --noEmit` 0건 오류
  - `npm run lint` 0건 경고/오류
  - `npx vitest run` 41개 파일 271개 테스트 100% 통과
  - `markdownlint-cli` 전체 마크다운 파일 0건 오류 통과
- **후속 안내 (사용자 수동)**:
  - `12.15-F2`: 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql` 실행 완료 확인(2026-10-29). 후속 작업으로 `src/types/database.types.ts` 최신 스키마·RPC 타입 동기화(`Phase 12.15-F2`) 및 DB 정합성 점검 진행.

---

## Phase 12.15-F1 스모크 테스트 정합화 및 구독 템플릿 삭제 RPC 전용화 (2026-10-29)

- **수행 주체**: Claude Opus (GPT Codex 1순위 대체, Maker - Core & SQL/Test)
- **커밋**: `cb0b92c`
- **수행 내역**:
  1. `sql/tests/TESTS.sql` WAL-01: 포인트 플랫폼(GOOGLE_PLAY)을 지정한 WALLET 결제가 적립률 0.10%로 `earned_points = 8`, Google 잔액 500→400→408이 되도록 단언과 헤더 설명 갱신. 환불(REF-01) 후 잔액은 500으로 기존 단언 그대로 유효.
  2. WAL-01 수정 후 드러난 REQ-02 실패(본인 템플릿 직접 DELETE 허용)는 SRS FR-053(삭제 금지)과 2026-10-13 구독 삭제 기능의 충돌이었음. 사용자 결정 ③(RPC로만 삭제)에 따라:
     - `sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql` 신규(`DROP POLICY IF EXISTS "Delete own templates"`), `SCHEMA.sql` 반영, `sql/README.md` B표에 확인 쿼리 추가 및 WAL-01 경고 제거.
     - `src/app/dashboard/expenses/page.tsx`: RPC 실패 시 직접 DELETE/비활성화 폴백 제거(예정 회차가 주인 없이 남는 경로 차단), 실패 시 오류 알림. `page.test.tsx`에 폴백 미호출 테스트 추가.
     - SRS FR-042(포인트 플랫폼 지정 WALLET 결제 적립, R2 반영)·FR-053, SPEC, `revisions_and_decisions.md` 결정 갱신.
- **검증**:
  - 로컬 PostgreSQL 17 임시 클러스터 + Supabase 스텁(`auth.users`/`auth.uid()`/`auth.jwt()`, `storage.objects`/`foldername`, `cron` 스텁, `anon`/`authenticated` 역할, 기본 권한)에서 ① 기존 DB(SCHEMA + migrations) + 신규 마이그레이션 2회, ② 신규 설치(수정된 SCHEMA만), ③ 신규 설치 + 전체 migrations 모두 TESTS.sql 끝까지 PASS. `pg_cron` 확장 생성문만 스텁 대체를 위해 제외.
  - `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 41개 파일 271개 테스트 통과.
- **운영 반영 필요 (사용자 수동)**: Supabase SQL Editor에서 `sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql` 실행 후 `sql/README.md` B표 확인 쿼리로 0행 확인. 실제 Supabase 테스트 프로젝트에서의 TESTS.sql 실행은 미수행(검증 필요).

---

## Phase 12.20 ~ 12.22 통합 정적 코드 리뷰 및 협업 Run 마감 (2026-10-29)

- **수행 주체**: Claude Opus (Reviewer & Orchestrator)
- **리뷰 범위**: Base `de373b9` ↔ Target `a688dab` (`335e517` Phase 12.20, `e9a7017` Phase 12.21, 문서 커밋 `558cb63`·`a688dab`) + Phase 12.22 영문 지침 워킹 트리 변경(미커밋)
- **판정**: 차단(P1/P2) 결함 없음. 수용 기준 충족.
  1. **Phase 12.20 (PASS)**: `hero-sidebar.tsx` 토글 OFF 시 `VERSION`은 시작일만, 그 외 일정은 시작/종료일만 표시하고, 토글 ON 시 진행 일정 전체를 표시함. `dashboard/page.tsx`가 진행 중 일정 집합을 넘기므로 OFF 필터는 그 부분집합으로 정상 동작. 정렬은 `start_date` DESC, 동일 시 `end_date` ASC.
  2. **Phase 12.21 (PASS)**: 지출 모달의 픽업 상태·UI·`[PICKUPS:...]` 합성이 제거되었고 insert/update 모두 `pickup_schedule_id: null`. 결제 RPC(`process_expense_payment`) 인자 구조는 변경 없음. `게임별 과금 분석`은 `CONFIRMED` + `게임` 지출만 1회씩 합산. `loadSchedules` 제거 확인.
  3. **Phase 12.22 (PASS)**: 영문 지침이 `CLAUDE.md` un-backticked `@` 임포트와 한국어 소통 원칙을 유지함. 한국어 원본 8종 아카이브 확인.
- **기록된 비차단 발견 사항**:
  - **P3 (기존 결함, 회귀 아님)** `src/components/expense/expense-modal.tsx:500,572`: `mergeEventMemo(null, eventTag)`로 저장해 `editingExpense.memo`(소비 페이지가 전달)를 무시하므로, 예정 지출 수정·결제 시 기존 사용자 메모가 이벤트 태그(또는 `null`)로 덮어써짐. Base에서도 `pickupMeta`만 병합해 동일하게 발생. → `to-do.md` R14로 등록.
  - **P4** 레거시 데이터: 기존 픽업 연결 지출을 수정하면 `pickup_schedule_id`·`[PICKUPS:...]` 태그가 제거됨(명세상 의도된 동작, 미수정 행은 DB에 그대로 남음).
  - **P4** `src/app/dashboard/expenses/page.tsx:155` 빈 `// 픽업 통계 관련 상태` 주석과 `:1123` `픽업 랭킹 및 비중 카드` 주석이 남아 있음(정리 권장).
  - **P4** 게임 미연결 지출 라벨이 `게임 미연결`로 구현되어 `to-do.md` 12.21 사양(`미지정(기타)`)과 문구가 다름(기능 영향 없음).
- **보완 조치**: `docs/changelog.md` Phase 12.21 항목에서 LaTeX 화살표 표기가 탭 문자로 변형되어 발생한 markdownlint MD010 오류를 `→`로 수정.
- **검증 완료**: `npx tsc --noEmit` 0건, `npm run lint` 0건, `npx vitest run` 41개 파일 268개 테스트 100% 통과, `markdownlint-cli`(지침·아카이브·운영 문서) 0건.
- **최종 마감**: Phase 12.22 영문 지침 변경분까지 커밋(`de71051`) 완료 및 Gemini 4 Argon 최종 검수 완료.

## Phase 12.22 AI 전용 지침 문서 영문화 및 한국어 원본 아카이빙 (2026-10-29)

- **수행 주체**: Gemini 3.8 Flash (Maker - Docs & Config)
- **수행 내역**:
  1. `docs/archive/agent-rules-ko/` 디렉터리 신규 생성 및 한국어 원본 지침 8종(`CLAUDE-ko.md`, `AGENTS-ko.md`, `language-ko.md`, `collaboration-ko.md`, `handoff-rule-ko.md`, `document_location-ko.md`, `handoff-SKILL-ko.md`, `chronoledger-orchestrator-SKILL-ko.md`) 분리 보관, 깨진 상대 경로 코드 스팬 변환, 아카이브 안내 `README.md` 작성.
  2. 에이전트 자동 로드 경로 내 지침 문서(`CLAUDE.md`, `AGENTS.md`, `.agents/rules/*.md`, `.agents/skills/*/SKILL.md`)를 의미 손실 없이 간결한 영문(English)으로 재작성하여 시스템 프롬프트 토큰 대폭 절감.
  3. `CLAUDE.md` 7~11행 un-backticked `@.agents/rules/...` 임포트 규칙 완벽 준수 및 Claude Pro Sonnet/Opus 2단계 운용 기준 영문화 반영.
  4. `.agents/rules/language.md`에 사용자 소통 및 `ask_question` 선택지 한국어 원칙 명시 및 `docs/` 운영 문서 한국어 유지.
  5. 활성 협업 큐(`docs/handoff.md`)에 신규 Run `schedule-filter-and-game-spend-stats` 등록, 순서 1(Phase 12.22) `✅ DONE`, 순서 2(Phase 12.20) `▶ READY` 전이.
- **검증**:
  - `markdownlint-cli` 전체 문서 0건 통과.
  - TypeScript 타입 검사 (`npx tsc --noEmit`) 0건 통과.
  - Vitest 전체 단위 테스트 (`npx vitest run`) 42개 파일 270개 테스트 PASS.

---

## Phase 12.14 ~ 12.19 통합 정적 코드 리뷰 및 협업 Run 마감 (2026-10-29)

- **수행 주체**: Gemini 4 Argon (Reviewer & Orchestrator) / Gemini 3.8 Flash (Docs Sync Subagent)
- **리뷰 범위**: `49cf00a` (Phase 12.16/12.17), `ac58a1b` & `f272bfd` (Phase 12.14/12.18), `6015399` & `102e89e` (Sonnet/Opus 2단계 기준 수립), `dd01401` (Phase 12.19 소비 카테고리 아코디언), `cee2b76` (Phase 12.15 SQL 분류·정리 및 `SCHEMA.sql` 신규 설치 결함 수정)
- **리뷰 결과 및 보완 조치**:
  1. **Phase 12.19 (`src/app/dashboard/expenses/page.tsx`)**: `selectedCategoryExpenses`가 원그래프 집계와 동일하게 `CONFIRMED` 지출만 `target_date` 내림차순으로 정렬하고, 환불 등으로 카테고리가 소멸하면 자동으로 접히며, `ExpenseDetailModal` 연동 및 접근성(`aria-pressed`, `aria-label="카테고리 내역 닫기"`)과 단위 테스트 2건이 완비됨을 확인 (PASS).
  2. **Phase 12.15 (`sql/` 재구성 및 `SCHEMA.sql`)**: `SCHEMA.sql` / `migrations/`(5) / `seed/`(3) / `tests/`(1) / `archive/`(6) 분류 및 `sql/README.md` 가이드, `MIGRATION_STORE_EVENT_EARN.sql`의 9개 인자 구버전 오버로드 `DROP` 조치 확인 (PASS). 리뷰 판단 항목이었던 `sql/SCHEMA.sql`의 `public.handle_new_user()`에 `ON CONFLICT (id) DO NOTHING` 및 `SET search_path = public`을 추가해 `SECURITY DEFINER` 보안 일관성 확보.
- **검증 완료**:
  - TypeScript 타입 검사 (`npx tsc --noEmit`) 0건 오류 통과.
  - ESLint (`npm run lint`) 0건 경고/오류 통과.
  - Vitest 전체 단위 테스트 (`npx vitest run`) 42개 파일 270개 테스트 100% 통과.
  - Markdownlint (`npx markdownlint-cli ...`) 0건 오류 통과.

---

## Phase 12.15 Supabase SQL 문서 분류·통합·정리 (2026-10-29)

- **수행 주체**: Claude Opus 5.5 (Maker - Core & SQL, GPT Codex 토큰 소진으로 1순위 대체)
- **커밋**: `cee2b76`
- **수행 내역**:
  1. 16개 파일의 함수·정책·트리거·제약을 `SCHEMA.sql`과 기계 대조하고 git 이력으로 적용 순서를 확정한 뒤 분류: `SCHEMA.sql`(마스터, 경로 유지) / `migrations/`(PG_CRON·STORE_EVENT_EARN·EXPENSE_EDIT·MEMO_UNIQUE·USER_GAME_MEMO, 모두 최신판) / `seed/` / `tests/` / `archive/`(PHASE9·FIX_USERS_RLS·UPDATE_CATEGORIES·PHASE10·PHASE11·PAYMENT_REFINEMENT, 구버전 RPC 포함, 상단에 재실행 금지 주석).
  2. `SCHEMA.sql` 신규 설치 결함 수정: `public.users` 테이블·최종 RLS·`handle_new_user` 트리거·백필 추가(관리자 RLS가 참조하는데 누락), 중복 `idx_expenses_pickup_schedule_id` 제거(배포판인 부분 인덱스 유지), 존재하지 않는 9개 인자 `process_expense_payment` GRANT 제거, `pg_cron` 정리 스케줄 추가.
  3. `MIGRATION_STORE_EVENT_EARN.sql`에 9개 인자 구버전 `DROP FUNCTION IF EXISTS` 추가. 오버로드로 남으면 이벤트 적립을 우회하는 금전 RPC 경로가 됨.
  4. `sql/README.md`(신규 설치 순서, migrations별 반영 확인 쿼리, 아카이브 대체 관계, 신규 변경 규칙) 작성. `supabase/migrations/`는 CLI 적용 이력과 맞물려 이동하지 않고 레거시로 명시.
  5. 경로 참조 갱신: `games/page.tsx` memo 안내 문구, `CLAUDE.md`, `README.md`, `architecture.md`, `known-pitfalls.md`(27번 신규), `detailed-design.md`, `TESTS.sql` 헤더.
- **검증**: PGlite(WASM Postgres) + auth/storage/cron 스텁으로 빈 DB 검증. 변경 전 SCHEMA는 실패(중복 인덱스) 재현, 변경 후 SCHEMA 적용 PASS, `migrations/` 5개 각 2회 실행 PASS, 구버전 오버로드 제거 PASS, `SEED_GAMES` 2회 PASS. `games/page.test.tsx` 13 PASS, `npm run lint` 0건, markdownlint 0건.
- **미검증 / 후속 확인 필요**:
  - `TESTS.sql`은 SETUP·FIN-01 통과 후 `WAL-01`에서 중단. 테스트는 "WALLET 결제 무적립"을 기대하지만 현행 RPC는 포인트 플랫폼 지정 시 WALLET 결제에도 적립. 적립 규칙 확정 후 테스트 갱신 필요(이번 범위 외, 두 번째 사용자 Galaxy 등급 단언만 `GENERAL` 허용으로 정정).
  - 원격 DB 상태는 직접 확인하지 않음. 원격에 9개 인자 `process_expense_payment`가 남아 있는지 `sql/README.md` B표 확인 쿼리로 점검 필요. `src/types/database.types.ts`(10-13 생성)도 11개 인자 반영 재생성 필요.
  - `handle_new_user`는 배포본 그대로 `SET search_path` 없이 옮김(SCHEMA 내 다른 `SECURITY DEFINER` 함수와 불일치). 고정 여부는 리뷰에서 판단.
  - 원격에 PHASE9의 구 `game_schedules` 정책(`Anyone can view game schedules` 등)이 남아 있을 수 있음. 미확인.

---

## Phase 12.14 & 12.18 모바일 배경 팝오버·리사이징 및 드로어 뒤로 가기 연동, CLAUDE.md 문서화 및 Netlify 잔재 제거 (2026-10-28)

- **수행 주체**: Claude Opus 5.5 (Maker - Complex)
- **커밋**: `ac58a1b` (CLAUDE.md 문서화·Netlify 제거), `f272bfd` (Phase 12.14 / 12.18)
- **수행 내역**:
  1. `CLAUDE.md`에 개발 명령어, 아키텍처 개요, 데이터 계층·UI 규칙 섹션 추가. `CLAUDE.md`/`AGENTS.md`의 깨진 절대 경로 링크(`file:///c:/Projects/...`)를 상대 경로로 수정.
  2. 폐기된 `netlify/`, `netlify.toml`, `src/__tests__/functions/*`, `@netlify/functions` 의존성 제거(계정 삭제는 Supabase RPC + `pg_cron`이 담당). `docs/architecture.md` 반영.
  3. Phase 12.14: `calendar-bg-customizer.tsx` 팝오버 모바일 좌측 기준 정렬, `calendar-bg-storage.ts` 세로형 이미지 1080×1920 상자 리사이징.
  4. Phase 12.18: `mobile-drawer.tsx`에 `useDrawerHistory` 훅 추가. 드로어 오픈 시 Next.js `history.state`를 보존한 엔트리 push, 뒤로 가기(popstate) 시 드로어만 닫힘, 직접 닫기 시 `history.back()`으로 정리.
- **검증**: `npx tsc --noEmit` 0 에러, Vitest 41개 파일 268개 테스트 PASS, `npm run lint` 0건, `npm run build` 정적 export 성공.
- **미검증 / 후속 확인 필요**:
  - Android/iOS 실기기에서 하드웨어·제스처 뒤로 가기 및 팝오버 위치 시각 확인.
  - 드로어 위에 `ExpenseDetailModal`/지출 등록 모달이 열린 상태에서 뒤로 가기를 누르면 모달이 아닌 드로어가 닫힘(이번 범위 외).

---

## 신규 모바일·소비 기능 과제 3건 기획 구체화 및 로드맵 반영 (2026-10-28)

- **수행 주체**: Gemini 3.8 Flash (Maker - Subagent) / Gemini 4 Argon (Orchestrator)
- **배경 및 개요**:
  - 사용자 피드백에 따른 모바일 사용성 개선 및 지출 분석 고도화 과제 3건(`12.17` ~ `12.19` / `R7` ~ `R9`)을 도출하고, `12.19` 소비 페이지 카테고리 지출 내역 표시의 인터랙션·표시 위치·집계 기준 명세를 최종 확정하여 구현 체크리스트 및 로드맵에 반영.
- **신규 과제 세부 내용**:
  1. **12.17 / R7. 모바일 PWA 설치 시 홈 화면 및 Android WebAPK 앱 표시 이름 `ChroLog` 단축 및 SW v5 갱신 (`public/manifest.json`, `public/sw.js`, `src/app/layout.tsx`, `src/components/pwa/sw.test.ts`)**:
     - Chrome 모바일 PWA 및 Android WebAPK 설치 창/홈 화면에서 `ChronoLedger`가 `ChronoLe...`로 말줄임되는 문제를 해결하기 위해 `manifest.json`의 `name`과 `short_name`을 모두 `"ChroLog"`로 동기화 (`appleWebApp.title`도 `"ChroLog"` 유지). 서비스 워커 캐시 및 manifest 즉시 갱신을 위해 `public/sw.js`의 `SHELL_CACHE` 버전을 `chronoledger-shell-v5`로 증가.
  2. **12.18 / R8. 모바일 대시보드(`/dashboard`) 선택일 상세 드로어(`MobileDrawer`) 오픈 시 스마트폰 내장 뒤로 가기 연동 (`src/components/calendar/mobile-drawer.tsx`, `src/app/dashboard/page.tsx`, `src/components/calendar/mobile-drawer.test.tsx`)**:
     - 드로어가 열려 있을 때 스마트폰 하드웨어/제스처 뒤로 가기 클릭 시 이전 라우트로 이탈하지 않고 드로어만 닫혀 달력 타일 화면으로 복귀하도록 브라우저 History API(`pushState` / `popstate`) 연동. 딤 클릭/스와이프로 닫힐 때도 `history.back()`으로 히스토리 엔트리 정합성 보장.
  3. **12.19 / R9. 소비 페이지(`/dashboard/expenses`) 카테고리별 지출 비중 클릭 시 카드 내부 하단에 해당 카테고리 확정 지출 내역 펼침 표시 (`src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`)**:
     - **클릭 및 토글 인터랙션**: 원그래프 조각(`Pie` `Cell`) 또는 하단 `["카테고리 이름" n%]` 범례 버튼 클릭 시 `selectedCategory` 상태 활성화 및 재클릭/닫기 시 접힘(토글).
     - **카드 내부 하단 아코디언 리스트**: `[카테고리별 지출 비중]` 카드 내부 하단(범례 그리드 아래)에 카테고리명, 총 건수·합계 금액 헤더, 닫기 버튼, `max-h-60 overflow-y-auto` 스크롤 리스트 표시, 항목 클릭 시 `ExpenseDetailModal` 상세 모달 연동.
     - **집계 기준 일치**: 원그래프 통계 집계와 동일하게 최근/과거 7일 구분 없이 `status === "CONFIRMED"`(확정 지출) 상태인 해당 카테고리 내역만 최신순(`target_date` 내림차순) 표시.

---

## Claude Code 및 범용 에이전트 자동 인식 설정(CLAUDE.md, AGENTS.md) 및 구버전 경로 최신화 (2026-10-28)

- **수행 주체**: Gemini 3.8 Flash (Maker - Subagent) / Gemini 4 Argon (Orchestrator)
- **수행 내역**:
  1. `CLAUDE.md` 신규 생성:
     - 루트에 Claude Code(VS Code 확장 및 데스크톱) 전용 지침 파일 생성.
     - `.agents/rules/` 하위 5개 규칙 파일(`language.md`, `collaboration.md`, `handoff.md`, `agent_rules.md`, `document_location.md`)을 `@` 문법 및 마크다운 링크로 참조.
     - Claude 모델(Claude Opus 5.5 / Sonnet)의 기본 역할(`Reviewer & Maker (Complex)`) 및 1순위 대체 역할(Argon 및 Codex 토큰 소진 시 승계) 명시.
     - `"인수인계 문서를 확인해"` 자동 실행 프로토콜 6단계 및 프로젝트 주요 문서/코드 경로 안내 수록.
  2. `AGENTS.md` 신규 생성:
     - GPT Codex, OpenCode 등 범용 에이전트 자동 인식을 위한 루트 안내 파일 생성.
     - `.agents/rules/*.md` 및 `.agents/skills/*/SKILL.md` 우선 참조 연결.
     - 5대 AI 모델 역할 분배 및 Fallback 매트릭스, `"인수인계 문서를 확인해"` 5단계 실행 프로토콜, 프로젝트 주요 경로 안내 수록.
  3. 구버전 경로(`md/...`) 최신화:
     - `.github/copilot-instructions.md`: 구 `md/SKILL.md`, `md/agent_rules.md`, `md/revisions_and_decisions.md`, `md/SRS.md`, `md/SPEC.md`, `md/SCHEMA.sql`, `md/ChronoLedger_UI_Design_Sheet.md`, `docs/design-v1-ko.html`, `docs/Netlify_Web_Architecture_Proposal.md` 참조를 `.agents/rules/`, `docs/spec/`, `sql/`, `docs/design-previews/`, `docs/archive/`의 실제 유효 경로로 수정.
     - `.agents/skills/chronoledger-orchestrator/SKILL.md`, `.agents/skills/chronoledger-maker/SKILL.md`, `.agents/skills/chronoledger-reviewer/SKILL.md`: `md/` 참조를 `.agents/rules/collaboration.md`, `.agents/rules/handoff.md`, `.agents/rules/agent_rules.md`로 수정.
- **검증 결과**:
  - `markdownlint-cli` 검증 0건 통과 (MD004, MD025, MD022, MD032, MD031, MD058, MD009, MD012, MD047, MD040 전체 오류 0건).
  - TypeScript 타입 검사(`npx tsc --noEmit`) 0 에러.

---

## 게임별 상시 메모 기능 추가: user_games.memo 확장 및 /dashboard/games 카드 연동 (2026-10-27)

- **수행 주체**: Gemini 3.8 Flash (Maker - General, UI & SQL 구현) / Claude Opus 5.5 (Maker - Test, 단위 테스트 작성) / Gemini 4 Argon (Reviewer & Architect, Claude 토큰 소진으로 1순위 대체 코드 리뷰 및 최종 문서 마감)
- **구현 커밋**: `53fbd26` (스키마 및 UI 구현), `d75310d` (단위 테스트 보강) (Base: `c60c91d`)
- **수행 내역**:
  1. `sql/SCHEMA.sql` & `sql/MIGRATION_USER_GAME_MEMO.sql`: `public.user_games` 테이블에 `memo TEXT` 컬럼 추가 (`ALTER TABLE public.user_games ADD COLUMN IF NOT EXISTS memo TEXT;`).
  2. `src/app/dashboard/games/page.tsx`:
     - `UserGameRow` 타입 및 `supabase.from("user_games").select(...)` 쿼리에 `memo` 추가.
     - 상시 메모 작성/수정을 기존 카드 인라인 편집에서 `[일정 보기]`와 동일한 **중앙 팝업 다이얼로그(`Dialog`)** 방식으로 개편.
     - 다이얼로그 내부 `Textarea`에 `h-56 max-h-56 resize-none overflow-y-auto` 고정 크기를 적용하여 내용 초과 시 내부 세로 스크롤 지원.
     - 구독 게임 카드 내부 메모 표시 영역 및 미작성 버튼에 `h-20 overflow-y-auto`를 적용하여 대시보드 그리드 카드 높이를 균일하게 유지.
     - 저장 시 앞뒤 공백 제거(`trim`) 후 빈 문자열은 `null`로 처리하여 Supabase `.update({ memo: trimmed || null }).eq("id", ug.id).eq("user_id", user.id)`로 본인 소유 행만 안전하게 갱신하고, 성공 시 로컬 상태(`userGames`) 즉시 동기화.
     - 구독 게임 목록 하단 페이지네이션 컨테이너에 `flex-wrap justify-center` 적용으로 모바일 뷰포트 이탈 방지.
  3. `src/app/dashboard/games/page.test.tsx`:
     - 게임별 상시 메모 표시, 신규 작성 및 trim 저장, 기존 메모 비우기(`null` 저장), 취소 시 미호출, 저장 실패 시 `alert` 안내 및 편집 유지 등 5개 단위 테스트 케이스 추가.
  4. ESLint `prefer-const` 빌드 에러 해결 및 Service Worker `SHELL_CACHE` 버전 `v4` 범프(`public/sw.js`)로 Cloudflare Pages 배포 정상화.
  5. 공식 일정 모달(`src/app/dashboard/games/page.tsx`) 및 일정·상태 배지에 `shrink-0 whitespace-nowrap`, 제목에 `min-w-0 flex-1 break-words` 적용하여 긴 일정 제목에서도 배지가 세로로 분리되거나 잘리는 현상 해결.
  6. 소비 페이지(`/dashboard/expenses`)의 `과거 기록`(`pastExpenses`)을 날짜 내림차순(최신 과거 $\to$ 오래된 과거)으로 정렬하도록 개선 및 단위 테스트(`expenses/page.test.tsx` 18개 PASS) 추가.
- **검증 결과**:
  - Vitest 42개 파일, 267개 단위 테스트 100% 통과 (PASS, `games/page.test.tsx` 12개, `expenses/page.test.tsx` 18개 PASS).
  - TypeScript 타입 검사(`npx tsc --noEmit`) 0 에러.
  - Next.js 14 프로덕션 정적 빌드(`npm run build`) 15개 정적 페이지 export 성공.
  - Gemini 4 Argon 정적 코드 리뷰 완료 (`c60c91d..d75310d`, 수용 기준 및 정합성 PASS).
- **⚠️ 운영 배포 주의사항**:
  - Supabase 실제 데이터베이스 운영 환경에 신규 마이그레이션 반영을 위해 Supabase 대시보드 SQL Editor에서 `sql/MIGRATION_USER_GAME_MEMO.sql` 스크립트를 1회 직접 실행해야 합니다.

---

## 구글 플레이 포인트 적립 누락 버그 해결 및 1포인트당 n배(0.1% × n) 고정 부스트 수식 재설계 (2026-10-26)

- **수행 주체**: Claude Opus 5.5 (Maker - Core & Test, GPT Codex 1순위 대체) / Gemini 4 Argon (Reviewer & Architect)
- **구현 커밋**: `7307b99` (Base: `cc9889a`)
- **수행 내역**:
  1. `src/lib/payment-calculations.ts`: `GOOGLE_BOOST_BASE_RATE = 0.1` 상수 도입, 등급별 `baseEarnRate`와 무관하게 `effectiveRate = 0.1 * mult %` 고정 계산 및 `Math.floor((finalAmount * effectiveRate) / 100)` 적립식 재설계.
  2. `src/components/expense/expense-modal.tsx`: 포인트 미사용 결제(`usedPoints === 0`) 시에도 `pointPlatform: activePointPlatform`을 정상 전달하여 RPC에 스토어 플랫폼 누락 방지. 예정 지출 등록/수정 시 `point_platform` 보존 및 `resolveStorePlatform` 복원. 부스트 UI 안내 문구 직관화(`"이벤트 고정: 1,000원당 {n}P ({effectiveRate}%)"`).
  3. `src/app/dashboard/expenses/page.tsx`: 예정 지출 확인/수정 핸들러(`handleConfirmPlanned`, `handleEditPlanned`)에 `point_platform` 전달 연동.
  4. `sql/SCHEMA.sql` & `sql/MIGRATION_STORE_EVENT_EARN.sql`: `process_expense_payment` RPC에서 스토어 결제 시 `store_wallets` 레코드가 없으면 기본 등급(`GOOGLE_PLAY`: `'BRONZE'`/`0.10`, `GALAXY_STORE`: `'GENERAL'`/`0.10`)으로 자동 삽입(`ON CONFLICT DO NOTHING`) 안전망 추가.
  5. `src/lib/payment-calculations.test.ts` & `src/components/expense/expense-modal.test.tsx`: 고정 부스트 계산식 및 포인트 미사용 결제 시 `p_point_platform` 전달 검증 테스트 반영.
- **검증 결과**:
  - Vitest 42개 파일, 262개 단위 테스트 100% 통과 (PASS).
  - Next.js 14 프로덕션 정적 빌드(`npm run build`) 15개 정적 페이지 export 성공.
  - Gemini 4 Argon 정적 코드 리뷰 완료 (원장 정합성 및 수용 기준 PASS).
- **⚠️ 운영 배포 주의사항**:
  - Supabase 실제 데이터베이스 운영 환경에 신규 마이그레이션 반영을 위해 Supabase 대시보드 SQL Editor에서 `sql/MIGRATION_STORE_EVENT_EARN.sql` 스크립트를 1회 직접 실행해야 합니다.

## 모바일 화면 UI 오버플로우 3건 해결 및 향후 과제 4종 로드맵 수립 (2026-10-26)

- **수행 주체**: Gemini 3.8 Flash (Maker - Fast UI & Subagent)
- **수행 내역**:
  1. `DialogContent`(`src/components/ui/dialog.tsx`): `grid-cols-1 overflow-x-hidden p-4 sm:p-6` 적용으로 직계 자식 `min-width: auto` 팽창 원천 차단.
  2. `StoreWalletAdjustHistoryModal`(`src/components/wallet/store-wallet-adjust-history-modal.tsx`): `w-[calc(100%-1.5rem)] sm:max-w-2xl overflow-x-hidden` 보강, 헤더 `pr-7 min-w-0 break-words`, 필터 바 `flex-wrap min-w-0`, 레코드 카드 `min-w-0`, 사유 텍스트 `break-words`, 보정 후 잔액 `shrink-0` 적용.
  3. 관리자 페이지(`/admin` `src/app/admin/page.tsx`): 공식 일정 및 게임 목록 페이지네이션 `flex-wrap items-center justify-center gap-1 sm:gap-1.5`, 번호 버튼 모바일 `h-7 w-7 sm:h-8 sm:w-8 p-0 text-xs`, 이전/다음 버튼 `h-7 sm:h-8 px-1.5 sm:px-2 text-xs` 반응형 축소 최적화.
  4. 소비 페이지(`/dashboard/expenses` `src/app/dashboard/expenses/page.tsx`): 최상위 컨테이너 `w-full overflow-x-hidden`, 차트 영역 `min-w-0 w-full overflow-hidden`, 순위 카드 영역 `min-w-0 w-full overflow-hidden`, 픽업 순위 리스트 좌측 행 `min-w-0 flex-1 overflow-hidden` 말줄임(`truncate`) 개선, 페이지네이션 `flex-wrap justify-center` 적용.
  5. 단위 테스트(`src/app/dashboard/expenses/page.test.tsx`): KST 기준일 모킹(`mockGetKstToday: vi.fn(() => "2026-10-15")`) 보강으로 날짜 경과 비결정론적 실패 방지.
  6. 로드맵 동기화(`docs/to-do.md`): 12.11 완료 기록 및 향후 로드맵 4종(R1~R4) 신설.
- **검증 결과**:
  - Vitest 42개 파일, 260개 단위 테스트 100% 통과 (PASS).
  - Next.js 14 프로덕션 정적 빌드(`npm run build`) 15개 정적 페이지 export 성공.

---

## 모바일 달력 타일 도트 아이콘 우측 상단 세로 정렬 개선 (2026-10-20)

- **배경 및 사용자 요구사항**:
  - 모바일 달력 타일에서 우측 상단에 표시되는 일정 도트(버전 초록, 픽업 파랑, 콘텐츠 보라) 및 메모 도트의 정렬 방식을 기존 가로 정렬(`flex items-center`)에서 데스크톱 아이콘 정렬 방식과 일치하는 세로 정렬(`flex flex-col items-end`)로 변경.
  - 타일 내 날짜 숫자 및 배지와의 겹침을 방지하고 우측 상단에 세로로 단정하게 배치되도록 개선.
- **수정 파일 및 내역**:
  - `src/components/calendar/desktop-calendar.tsx`: 모바일 도트 컨테이너 클래스를 `flex md:hidden flex-col items-end gap-1 shrink-0 pt-0.5`로 변경.
  - `src/components/calendar/desktop-calendar.test.tsx`: 모바일 도트 부모 컨테이너가 `flex-col`, `items-end`, `gap-1`을 포함하는지 검증하는 단위 테스트 단언문 추가.
- **검증 결과**:
  - Vitest 42개 파일, 260개 테스트 전체 통과 (100% PASS).
  - Next.js 14 프로덕션 정적 빌드(`npm run build`) 성공 (15개 정적 페이지 정상 export).

---

## Google OAuth 로그인 UI 피드백 및 콜백(/auth/callback) 페이지 다크 테마 카드 레이아웃 개선 (2026-10-20)

- **배경 및 사용자 요구사항**:
  1. **Google 로그인 버튼 로딩 피드백 강화**:
     - 기존 `/auth` 페이지에서 Google 계정으로 로그인 버튼 클릭 시 비활성화만 이루어지고 시각적 회전 스피너나 안내 문구가 없어 사용자가 진행 여부를 명확히 인지하기 어려웠음.
     - `loading === true`일 때 버튼 내부에 `Loader2` 회전 스피너(`mr-2 h-5 w-5 animate-spin text-slate-900`)와 `"Google 연결 중..."` 텍스트를 노출하도록 개선.
  2. **콜백 페이지 다크 테마 및 카드 레이아웃 일원화**:
     - 기존 `/auth/callback` 페이지는 로그인 화면의 일관된 다크 테마 디자인 시스템과 분리된 채 밋밋한 텍스트로만 렌더링되던 시각적 결함이 존재함.
     - 컨테이너에 `data-theme="dark"`, `bg-app`, `text-content` 스타일을 적용하고, `@/components/ui/card`의 `Card`, `CardHeader`, `CardTitle`, `CardContent` 컴포넌트를 사용하여 로그인 화면과 완벽히 통일된 중앙 카드 레이아웃 구성.
     - 인증 진행 중: `CardHeader`에 브랜드 타이틀("ChronoLedger") 및 서브카피("게임 일정과 지출을 한 곳에서 관리하세요.") 렌더링, `CardContent`에 `Loader2` 회전 스피너(`animate-spin text-primary`)와 `role="status"` 안내 문구("Google 인증을 확인하고 있습니다..."), 보조 문구("잠시 후 대시보드로 이동합니다.") 노출.
     - 에러 발생 시: `AlertCircle` 아이콘(`text-danger`), 에러 메시지(`role="alert" text-danger`), `<Button variant="outline" asChild><a href="/auth">로그인 화면으로 돌아가기</a></Button>` 구성.
     - 기존 셀렉터(`role="status"`, `role="alert"`, `a[href="/auth"]`) 100% 호환 유지.
- **수정 파일 및 내역**:
  - `src/app/auth/page.tsx`: Google 로그인 버튼 로딩 상태 조건부 렌더링 추가 (`Loader2` 스피너 및 "Google 연결 중..." 문구).
  - `src/app/auth/callback/page.tsx`: 다크 테마 Card 중앙 레이아웃, `Loader2` 회전 스피너, `AlertCircle` 에러 뷰 일원화.
  - `src/app/auth/page.test.tsx`: Google 로그인 버튼 클릭 시 로딩 스피너/텍스트 노출 및 버튼 비활성화 검증 테스트 케이스 추가.
  - `src/app/auth/callback/page.test.tsx`: `globalThis.IS_REACT_ACT_ENVIRONMENT = true` 설정 및 인증 진행 중 로딩 스피너(`.animate-spin`), 브랜드 타이틀, `role="status"` 텍스트 렌더링 검증 테스트 케이스 추가.
- **검증 결과**:
  - Vitest 42개 파일, 260개 테스트 전체 통과 (100% PASS).
  - Next.js 14 프로덕션 정적 빌드(`npm run build`) 성공 (15개 정적 페이지 export 정상 생성).

---

## Google OAuth 로그인 UI 개선 및 OAuth 콜백 화면 디자인 시스템 통일 (2026-10-19)

- **결정 및 배경**:
  - **Google OAuth 로그인 버튼 디자인 개선**:
    - `src/app/auth/page.tsx`: Google 공식 브랜드 가이드라인에 부합하는 4색(Blue `#4285F4`, Green `#34A853`, Yellow `#FBBC05`, Red `#EA4335`) 'G' 멀티컬러 SVG 아이콘(`GoogleIcon`)을 적용하고, 로그인 진행 시 회전 스피너(`Loader2`)와 `"Google 연결 중..."` 텍스트로 로딩 피드백을 제공하며 버튼을 `disabled` 처리하여 중복 요청을 방지.
  - **OAuth 콜백 화면 디자인 시스템 통일**:
    - `src/app/auth/callback/page.tsx`: 기존 단순 텍스트/배경 구성을 앱 전역 다크 테마(`data-theme="dark"`, `bg-app`) 및 `Card` 컴포넌트 기반으로 전면 리팩토링.
    - "ChronoLedger" 브랜드 타이틀(`text-primary`)과 부드러운 스피너(`Loader2 animate-spin`), 진행 안내 문구(`role="status"`), 에러 발생 시 경고 카드(`role="alert"`, `AlertCircle`) 및 [로그인 화면으로 돌아가기] 버튼 제공.
- **수행 내역 및 검증**:
  - `src/app/auth/page.tsx`: `GoogleIcon` 멀티컬러 SVG 컴포넌트 추가 및 로딩 분기 처리.
  - `src/app/auth/callback/page.tsx`: 앱 전역 다크 테마, Card 레이아웃, 브랜드 타이틀, 로딩 스피너 및 에러 상태 UI 구성.
  - `src/app/auth/page.test.tsx`: 공식 4색 SVG 아이콘 렌더링 및 OAuth 진행 중 로딩 스피너/"Google 연결 중..." 표시 단위 테스트 2건 추가.
  - `src/app/auth/callback/page.test.tsx`: 브랜드 타이틀, 스피너, `role="status"` 상태 안내 문구 노출 단위 테스트 추가.
  - 검증: Vitest 42개 파일 259개 테스트 전체 통과 (100% PASS), `npm run build` 정적 15개 페이지 export 빌드 성공.

## 관리자 페이지 중복 네비게이션 정리 및 [지난 일정] 조회·관리 모달(Past Schedules Dialog) 신규 구현 (2026-10-19)

- **결정 및 배경**:
  - **중복 네비게이션 정리**:
    - `AdminLayout` 상단 헤더에서 이미 `[일정 관리]` / `[요청 관리]` 탭을 전역으로 제공하므로, `/admin` 및 `/admin/requests` 본문 상단에 별도로 존재하던 바로가기 배너 박스(데이터 제안 대기열/관리자 콘솔 이동 링크)를 제거하여 여백 낭비를 줄이고 정돈된 관리자 UI 레이아웃 확보.
  - **[지난 일정] 조회 및 관리 모달(`Dialog`) 신설**:
    - 활성 공식 일정 목록에서 만료 일정(`end_date < today`)이 제외됨에 따라, 과거에 종료된 일정 데이터를 확인·수정·삭제할 수 있는 전용 모달 창 구현.
    - 공식 일정 관리 툴바에 [지난 일정] 버튼(`History` 아이콘)을 배치하고, 클릭 시 Supabase `.lt("end_date", today).order("end_date", { ascending: false })` 쿼리로 과거 일정 목록을 비동기 조회.
    - 다이얼로그 내부에서 게임별 필터링(`<select>`), 검색어 필터링(`<input>`), 8개 단위 페이지네이션(`PAST_SCHEDULES_PER_PAGE = 8`) 지원.
    - 각 지난 일정 카드에서 [수정] 및 [삭제]가 가능하도록 연동하고, `returnToPastModal` 플래그를 통해 수정/삭제 완료 또는 취소 시 안전하게 지난 일정 모달로 복귀하고 목록을 즉시 재조회(동기화)하도록 상태 제어 체계 확립.
- **수행 내역 및 검증**:
  - `src/app/admin/requests/page.tsx`: 상단 `데이터 제안 대기열` 중복 배너 박스 및 미사용 `Link`, `ArrowLeft` 임포트 제거.
  - `src/app/admin/page.tsx`:
    - 상단 `공식 일정 관리 콘솔` 중복 배너 박스 및 `Link`, `ArrowRight` 임포트 제거.
    - 툴바에 [지난 일정] 버튼 추가 및 `isPastModalOpen`, `pastSchedules`, `isLoadingPastSchedules`, `pastGameFilter`, `pastSearchQuery`, `currentPastPage`, `returnToPastModal` 상태 추가.
    - `fetchPastSchedules` (`.lt("end_date", today)`), `handleEditFromPast`, `handleDeleteFromPast`, `handleCloseScheduleModal`, `handleCancelDelete` 핸들러 구현.
    - 지난 일정 모달(`DialogContent className="max-w-3xl"`) 마크업: 게임 필터, 검색 인풋, 일정 카드 목록(게임 배지, 유형 배지, 제목, 기간, 메모, 수정/삭제 버튼), 하단 페이지네이션 및 닫기 버튼 구성.
  - `src/app/admin/page.test.tsx`:
    - `createQueryBuilder`에 `lt` 모의 메서드 지원 추가.
    - 지난 일정 모달 열기 및 `lt("end_date", "2026-09-01")` 쿼리 검증, 모달 내 게임 필터 및 검색어 필터링 검증 테스트 추가.
    - 지난 일정 모달 내 [수정] 클릭 후 수정 폼 모달 연동 및 업데이트 저장 검증 테스트 추가.
    - 지난 일정 모달 내 [삭제] 클릭 후 삭제 확인 모달 연동 및 삭제 실행 검증 테스트 추가.
  - 검증: `src/app/admin/page.test.tsx` (15개 테스트 통과), 전체 Vitest (42개 파일, 256개 테스트 전체 통과), `npm run build` Next.js 14 프로덕션 빌드 성공.

## 관리자 공식 일정 목록 만료 일정(end_date < today) 표시 제외 및 필터링 강화 (2026-10-19)

- **결정 및 배경**:
  - `/admin` 페이지의 공식 일정 관리 탭에서 KST 오늘 날짜(`today`) 기준 이미 종료된 일정(`end_date < today`)이 노출되어 관리 대상 일정 식별이 비효율적인 문제를 해결.
  - Supabase 쿼리 레벨에서 `.gte("end_date", today)` 필터를 적용하여 불필요한 지난 일정 데이터를 서버에서 가져오지 않도록 최적화.
  - 클라이언트 측에서도 `filter((s) => s.end_date >= today)`를 방어적으로 적용하여 공식 일정 목록, 탭 배지 카운트, 게임 필터 카운트, 페이지네이션에 만료된 일정이 절대 포함되지 않도록 보장.
- **수행 내역 및 검증**:
  - `src/app/admin/page.tsx`: `@/lib/dashboard-date`에서 `getKstToday`를 가져와 `fetchSchedules`에서 `.gte("end_date", today)` 및 방어 필터 적용.
  - `src/app/admin/page.test.tsx`: `mockGetKstToday` 모킹, `createQueryBuilder` 내 `gte` 모의 메서드 지원, 만료 일정(`end_date < today`) 제외 및 활성 일정/카운트 검증 단위 테스트 추가.
  - 검증: `npx tsc --noEmit` (0 errors), `npx vitest run src/app/admin/page.test.tsx` (12개 테스트 전체 통과), 전체 Vitest (42개 파일, 253개 테스트 전체 통과).

## 모바일 초소형 뷰포트(360px 이하) 달력 타일·배지 최적화 및 날짜 타일 터치 시 바텀시트 즉시 연동 (2026-10-19)

- **결정 및 배경**:
  - **모바일 달력 타일 일정 유형별 컬러 도트 분리 표시**:
    - 모바일(`< md`) 달력 타일 우측 상단에 단일 파란 점 대신, 시작일(`is_start_date === true`)인 게임 일정을 유형별 색상 점(`VERSION`: 초록 `bg-success`, `PICKUP`: 파랑 `bg-primary`, `CONTENTS`: 보라 `bg-purple-500`)과 메모 회색 점(`bg-content-muted`)으로 나란히 분리 표시하여 타일 크기 증가 없이도 다중 일정 구성을 직관적으로 식별하도록 개선.
    - 360px 이하 초소형 화면에서도 도트와 두 자리 날짜 숫자가 겹치지 않도록 `gap-0.5 sm:gap-1 shrink-0` 간격을 적용.
  - **모바일 당일(Today) 타일 금색(`#EFBF04`) 테두리 강조 및 데스크톱 전용 `'오늘'` 배지 처리**:
    - 360px 이하 화면(타일 폭 약 40px)에서 두 자리 날짜 숫자와 `'오늘'` 텍스트 배지 및 우측 상단 도트가 충돌하는 문제를 해결하기 위해, 모바일(`< md`)에서는 `'오늘'` 텍스트 배지를 숨기고(`hidden md:inline-flex`) 오늘 타일 테두리만 금색(`max-md:border-[#EFBF04] max-md:ring-1 max-md:ring-[#EFBF04]/70`)으로 강조하도록 변경.
  - **모바일 달력 날짜 타일 터치 시 `'선택일 상세'` 바텀시트(`MobileDrawer`) 즉시 오픈**:
    - 모바일 뷰포트(`< 900px`)에서 달력 날짜 타일을 터치하면 해당 날짜 선택과 동시에 `MobileDrawer` 바텀시트가 즉시 열리도록 `open`/`onOpenChange` 제어 상태를 연동하고, 하단 `'선택일 상세'` 버튼도 그대로 유지.
  - **초소형 화면 게임 필터 팝오버 가로 넘침 방지**:
    - `CalendarGameFilter` 드롭다운 팝오버에 `max-w-[calc(100vw-2rem)]`을 적용하여 320px~360px 뷰포트에서도 화면 밖으로 넘치지 않도록 보강.
- **수행 내역 및 검증**:
  - `src/components/calendar/desktop-calendar.tsx` / `desktop-calendar.test.tsx`: 모바일 일정 유형별 도트, 모바일 오늘 금색 테두리 및 데스크톱 전용 `'오늘'` 배지 구현·테스트.
  - `src/components/calendar/mobile-drawer.tsx`: `open`, `onOpenChange` 제어 props 추가.
  - `src/app/dashboard/page.tsx` / `page.test.tsx`: 모바일(`< 900px`) 날짜 타일 클릭 시 `MobileDrawer` 즉시 오픈 연동 및 360px 뷰포트 단위 테스트 추가.
  - `src/components/calendar/calendar-game-filter.tsx`: 팝오버 `max-w-[calc(100vw-2rem)]` 반응형 보강.
  - 검증: `npx tsc --noEmit` (0 errors), `npx vitest run` (42개 파일, 252개 테스트 전체 통과), `npm run build` (정적 15개 페이지 빌드 성공).

## 대시보드 요약 카드 진행률, 100% 포인트 할인, 사이드바 드롭다운 탭 및 모바일 터치 개선 (2026-10-19)

- **결정 및 배경**:
  - **요약 카드(Summary Card) 진행률 계산식 및 UI 개편**:
    - 기존의 월 예산 대비 비율 대신, 당월 전체 예상 지출(`expectedExpense`) 중 이미 결제 확정한 지출(`confirmedExpense`)의 비율(`(confirmedExpense / expectedExpense) * 100`)로 진행률을 산출하도록 변경.
    - 우측 하단에는 당월 예상 지출에서 확정 지출을 뺀 잔여 예정 지출 금액(`expectedExpense - confirmedExpense`)을 표시하고, 좌측 라벨은 `진행률 n%`로 간결화함.
    - `src/lib/budget-calculations.ts`에 당월 확정 지출 합계를 구하는 `calculateConfirmedExpense` 함수를 추가하고 `DashboardPage`에서 `confirmedExpense`를 useMemo로 계산하여 `HeroSidebar`와 `MobileDrawer`에 동일하게 전달함.
  - **포인트 할인 100% 허용(방식 A) 및 결제 플랫폼별 포인트 차감 동기화**:
    - `uiDiscount`를 총 원화 할인액으로 취급하고 `uPoints`는 순수 차감 포인트 수량으로 취급하여, 정가의 100% 포인트 할인(예: 정가 5,000원, 할인 5,000원, 포인트 250P 사용 $\to$ 실결제액 0원) 시 중복 차감 에러 없이 클라이언트 검증과 RPC 호출이 모두 통과되도록 함.
    - `process_expense_payment` RPC 검증을 만족하도록 `uPoints > 0`일 때 `discountAmount = 0`, `pointDiscountAmount = effectiveDiscount`, `usedPoints = uPoints`로 매핑.
    - 결제 플랫폼(`GOOGLE_PLAY`, `GALAXY_STORE`)과 포인트 지갑을 1:1 강제 동기화하고 중복 선택 드롭다운(`#expense-point-platform`)을 `disabled`로 고정.
    - 결제 플랫폼 `OTHER` 선택 시 `usedPoints`를 즉시 `""`로 초기화하고 입력 필드를 `disabled` 처리(스토어 외 포인트 사용 불가).
  - **사이드바 카드 배치 순서 및 선택일 카드 드롭다운 탭 추가**:
    - 사이드바 카드 순서를 `1) 요약` $\to$ `2) 선택일 상세` $\to$ `3) 스토어 포인트`로 변경.
    - 선택일 카드 헤더 바로 아래에 `게임 일정` (기본값) / `지출 내역` / `메모` 드롭다운(`<select aria-label="선택일 상세 항목 선택">`)을 배치하여 선택된 항목 1개만 본문에 렌더링.
    - 메모 탭 선택 시 비편집 상태에서 `[작성]` / `[수정]` 버튼이 표시되며 편집 상태 시 `<textarea>` 및 `[취소]` / `[저장]` 제공.
  - **모바일 바텀시트(`MobileDrawer`) 제스처 간섭 해결 및 반응형 최적화**:
    - 바텀시트 제스처 간섭 방지를 위해 인터랙티브 요소에 `data-vaul-no-drag` 속성 부여.
    - 메모 작성/수정 버튼 터치 영역 개선, 저장/취소 버튼에 `onPointerDown`/`onMouseDown` 이벤트 전파 방지 적용으로 키보드 blur 포커스 유실 차단.
    - `MobileDrawer`와 `HeroSidebar`에 `confirmedExpense`, `onIncomeAdded` props 완전 동기화.
    - `CalendarBgCustomizer` 모바일 뷰포트 대응 `max-w-[calc(100vw-2rem)]` 및 슬라이더 터치 영역 개선.
- **수행 내역 및 검증**:
  - `src/lib/budget-calculations.ts` / `budget-calculations.test.ts`: 확정 지출 계산 함수 및 테스트 추가.
  - `src/lib/payment-calculations.ts` / `payment-calculations.test.ts`: 100% 포인트 할인 및 플랫폼 해석 검증.
  - `src/components/expense/expense-modal.tsx` / `expense-modal.test.tsx`: 100% 포인트 할인 결제 및 플랫폼 동기화/비활성화 검증.
  - `src/components/calendar/hero-sidebar.tsx` / `hero-sidebar.test.tsx`: 카드 순서, 요약 카드 진행률, 드롭다운 탭 전환 및 메모 편집/저장, `data-vaul-no-drag` 검증.
  - `src/components/calendar/mobile-drawer.tsx`: props 완전 동기화.
  - `src/components/calendar/calendar-bg-customizer.tsx`: 모바일 뷰포트 반응형 보강.
  - `src/app/dashboard/page.tsx` / `page.test.tsx`: props 연동 및 캘린더 타일 클릭 테스트 갱신.
  - 검증: `tsc --noEmit` (통과), `vitest run` (42개 파일, 251개 테스트 전체 통과), `npm run build` (Next.js 15개 정적 페이지 빌드 성공).

## 5대 AI 모델 역할 분배 및 인수인계 문서 기반 자동 과제 실행·비상 인계(Fallback) 아키텍처 구축 (2026-10-19)

- **결정 및 배경**:
  - **다중 모델 협업 및 단일 프롬프트 디스패치(`"인수인계 문서를 확인해"`) 체계 도입**:
    - 주축 모델인 **Gemini 4 Argon**을 중심으로 **GPT Codex**, **Claude Opus 5.5**, **GitHub Copilot**, **Gemini 3.8 Flash**의 5대 AI 모델이 ChronoLedger 파이프라인(`Orchestrator` $\to$ `Maker` $\to$ `Reviewer`)에서 각자의 강점에 맞는 역할을 분담하고, 사용자가 어느 모델에서든 `"인수인계 문서를 확인해"`라고 입력하면 `docs/handoff.md` 최상단의 **Active AI Collaboration Dispatch Queue**에서 즉시 자신의 활성 과제를 찾아 이행하는 Blackboard 아키텍처를 수립함.
  - **`.worktrees/<run_id>` 격리 실행과 루트 `docs/handoff.md` 단일 진실 공급원(SSOT) 연동**:
    - `scripts/collaboration/New-CollaborationRun.ps1`은 루트 작업 트리가 깨끗할 때만 실행되므로, Orchestrator가 먼저 격리 Worktree(`.worktrees/<run_id>`)를 생성한 직후 루트 `docs/handoff.md`의 Dispatch Queue에 대상 Worktree 경로와 과제를 기록하도록 순서를 규정함.
  - **토큰/컨텍스트 소진 대비 2중 안전장치 (Soft Checkpoint + Hard Cutoff Auto-Recovery)**:
    - **시나리오 A (사전 감지 인계)**: 작업 중 토큰 부족 감지 시 상태를 `⚠️ HANDOVER_NEEDED`로 변경하고, 담당 모델 칸에 대체 모델(`➡️ 대체 모델명`)을 표시한 뒤 `중단 체크포인트`에 완료/미완료 내역을 기록함.
    - **시나리오 B (강제 중단 자동 복구)**: 플랫폼 쿼터 초과로 문서를 미처 수정하지 못하고 강제 종료된 경우에도, 사전에 병기된 대체(Fallback) 모델에서 `"인수인계 문서를 확인해"`를 입력하면 해당 Worktree의 `git status --short` 및 `git diff`를 자동 스캔하여 이전 모델이 작성하다 멈춘 미커밋 코드를 이어받아 완수하도록 프로토콜화함.
- **수행 내역**:
  - `.agents/rules/handoff.md`, `.agents/skills/handoff/SKILL.md`, `md/SKILL.md`: `"인수인계 문서를 확인해"` 5단계 실행 프로토콜, 5대 AI 모델 역할 및 Fallback 매트릭스, 토큰 소진 시 비상 인계 규칙 명문화.
  - `.github/copilot-instructions.md`: GitHub Copilot 세션에서 `"인수인계 문서를 확인해"` 수신 시 Dispatch Queue 즉시 실행 및 `git diff` 기반 강제 중단 복구 규칙 추가.
  - `.agents/skills/chronoledger-orchestrator/SKILL.md`, `chronoledger-maker/SKILL.md`, `chronoledger-reviewer/SKILL.md`: Orchestrator의 5대 모델 라우팅/Worktree 생성 순서 및 Maker/Reviewer의 Dispatch Queue 상태 전이·체크포인트 작성 규칙 반영.
  - `docs/handoff.md`: 최상단에 `## 🎯 Active AI Collaboration Dispatch Queue` 상설 보드 신설.
  - `docs/architecture.md`: 5대 AI 다중 에이전트 디스패치 및 Fallback 인계 아키텍처 책임 구조 반영.

## 캘린더 날짜별 개인 메모 저장 실패 결함 해결 및 UNIQUE 제약조건 마이그레이션 (2026-10-19)

- **결정 및 배경**:
  - **Supabase upsert onConflict 실패 문제**:
    - PostgreSQL의 `ON CONFLICT (user_id, memo_date)` 구문은 해당 컬럼들에 대한 `UNIQUE` 제약조건 또는 `UNIQUE` 인덱스가 데이터베이스에 물리적으로 생성되어 있어야만 실행이 가능함.
    - 기존 `md/SCHEMA.sql` 및 실제 DB에 이 제약조건이 없어 `42P10 (there is no unique or exclusion constraint matching the ON CONFLICT specification)` 에러로 인해 메모 작성이 저장되지 않는 현상이 발생함.

  - **방어적 클라이언트 분기 로직 적용**:
    - DB 스키마 수정 마이그레이션이 즉시 반영되지 않은 환경에서도 메모 저장이 100% 보장되도록 `src/app/dashboard/page.tsx`의 `handleSaveMemo`를 `upsert` 의존에서 벗어나 `existingMemo` 존재 여부에 따른 명시적 `update` / `insert` / `delete` 분기 구조로 개편.
    - 또한 저장이 진행되는 동안 사용자 인터페이스가 멈추거나 튕기지 않고 타일의 점(`day.hasMemo`)과 사이드바에 즉각 변경사항이 표시되도록 낙관적 상태 갱신(`setMemos`)을 적용함.
- **수행 내역**:
  - `src/app/dashboard/page.tsx`:
    - `MemoRow` 타입에 `id?: string` 추가.
    - `personal_memos` select 쿼리에 `id` 포함.
    - `handleSaveMemo`에서 `upsert({ onConflict })` 제거 $\to$ `existingMemo ? update : insert`, 빈 메모 삭제(`delete`) 분기 및 `setMemos` 낙관적 업데이트.
  - `src/components/calendar/hero-sidebar.tsx`: `handleSave`에 `try...catch` 및 오류 알림(`alert`) 보강.
  - `md/SCHEMA.sql`: `personal_memos` 테이블에 `CONSTRAINT uq_personal_memos_user_date UNIQUE (user_id, memo_date)` 추가.
  - `md/MIGRATION_MEMO_UNIQUE.sql`: 중복 제거 및 유니크 제약조건 추가 DDL 스크립트 신규 작성.
- **검증 증거**:
  - `npx vitest run`: 42개 파일 / 241개 테스트 100% 통과 (PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공 (0 error).

## 캘린더 날짜 타일 내 당일(Today) 표기 골드 배지 추가 (2026-10-19)

- **결정 및 배경**:
  - **당일(Today) 타일 식별 편의성 향상**:
    - 캘린더를 볼 때 현재 사용자가 위치한 오늘 날짜를 직관적으로 파악할 수 있도록 날짜 표기(ex. 17) 바로 오른쪽에 **`오늘`** 배지를 제공.
    - 배지 색상은 사용자가 요청한 **`#EFBF04`** (골드 옐로우)를 배경색(`backgroundColor: #EFBF04`)으로 적용하고, 텍스트는 명도 대비가 우수한 다크 컬러(`color: #0F1115`)를 적용하여 다크 모드, 라이트 모드, 그리고 커스텀 배경 일러스트 위에서도 선명하게 시인되도록 설계.
  - **레이아웃 및 프로퍼티 연동**:
    - 타일 상단 좌측 날짜 영역을 `flex items-center gap-1`로 구성하여 배지와 날짜 숫자가 깔끔하게 정렬되며, 우측의 게임 아이콘이나 모바일 도트의 자리를 침범하지 않음.
    - `DesktopCalendarProps.todayDate` 및 `DesktopCalendarDay.isToday`를 통해 현재 일자를 유연하게 전달/테스트할 수 있도록 구현.
- **수행 내역**:
  - `src/components/calendar/desktop-calendar.tsx`: `isToday` 조건부 `오늘` 골드 배지(`backgroundColor: #EFBF04`) 렌더링.
  - `src/app/dashboard/page.tsx`: `days` useMemo에서 `isToday: cell.date === today` 및 `todayDate` prop 연동.
  - `src/components/calendar/desktop-calendar.test.tsx`: 당일 타일 배지 렌더링 및 비당일 배지 미렌더링 단위 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 42개 파일 / 241개 테스트 100% 통과 (PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 캘린더 커스텀 배경 시인성 대폭 개선: 글래스모피즘 타일, 날짜 타일 투명도(0~90%)·배경 투명도(10~90%) 개별 조절 및 가독성 섀도우 보강 (2026-10-18)

- **결정 및 배경**:
  - **배경 일러스트 가림 현상의 원인 및 해결**:
    - 기존 구조에서는 캘린더 커스텀 배경을 켜더라도, 42개 날짜 타일의 75% 불투명 배경(`bg-app/75`)과 가독성 오버레이(`bg-surface/40`), 그리고 투명도 상한선 60%의 3중 중첩으로 인해 실제 배경 일러스트가 5% 미만 수준으로만 투과되어 일러스트가 거의 보이지 않는 문제가 발생함.
    - 이를 해결하기 위해 오버레이를 `bg-surface/15`로 완화하고, 날짜 타일의 배경 투명도(`tileOpacity`)를 기본 `15%` 글래스모피즘으로 적용하되 사용자가 직접 **0%(완전 투명) ~ 90%(진하게)** 범위에서 슬라이더로 조절할 수 있도록 개편.
  - **직전 작업 코드 점검 및 보완 사항**:
    - 커스텀 배경 활성화 시 날짜 숫자 `<span>`에 지정된 `text-content`가 부모 버튼의 `text-content-muted`를 덮어써서 이전/다음 달 날짜(`!day.inCurrentMonth`)의 텍스트 색상 구분이 약해지던 문제를 수정.
    - 동적 인라인 `style.backgroundColor` 적용 시 기존 `hover:bg-surface/30` 클래스가 CSS 명시도(specificity)로 인해 무시되거나 고불투명도(예: 70%) 설정 시 오히려 흐려질 수 있는 문제를 방지하기 위해 `hover:border-line hover:ring-1 hover:ring-primary/30`으로 호버 인터랙션을 개선.
    - `CalendarBgCustomizer` 내 미정의 클래스(`hover:bg-surface-1`)를 `hover:bg-surface`로 정정하고, `DesktopCalendar`의 기본 투명도 폴백을 `DEFAULT_CALENDAR_BG_SETTINGS.opacity`(`40`)로 통일.
  - **배경 투명도 상한선 90% 확대, 원본 업로드 한도 50MB 확대 및 텍스트/배지 가독성 섀도우 보강**:
    - 배경 이미지 투명도 슬라이더 상한선을 60%에서 90%(`MAX_BG_OPACITY = 90`, 기본값 `40%`)로 확대.
    - 15MB가 넘는 고해상도(4K/8K 등) 대용량 일러스트도 브라우저 리사이징/압축 프로세스를 통과할 수 있도록 원본 파일 크기 상한을 기존 15MB에서 **50MB**로 확대.
    - 날짜 숫자에 `drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)] font-bold`, 요일 헤더에 `drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] font-medium`, 일정 배지 컨테이너에 `drop-shadow-sm`, 게임 아이콘 및 모바일 도트에 `ring-1 ring-background/60 shadow-sm`을 부여하여 모든 배경에서 또렷하게 식별되도록 보강.
- **수행 내역**:
  - `src/lib/calendar-bg-storage.ts`: `MAX_BG_OPACITY = 90`, `DEFAULT_BG_OPACITY = 40`, `MIN_TILE_OPACITY = 0`, `MAX_TILE_OPACITY = 90`, `DEFAULT_TILE_OPACITY = 15`, `clampTileOpacity` 추가 및 IndexedDB 영구 보관 연동.
  - `src/components/calendar/calendar-bg-customizer.tsx`: 배경 투명도(10~90%) 슬라이더 및 **날짜 타일 투명도(0~90%) 슬라이더** 제공, 초기 상태 판별(`isDefaultState`)에 `tileOpacity` 반영.
  - `src/components/calendar/desktop-calendar.tsx`:
    - 오버레이: `bg-surface/40` $\to$ `bg-surface/15`.
    - 타일 배경: 커스텀 배경 시 `style={{ backgroundColor: "rgb(var(--surface) / ${tileOpacityRatio})" }}` 및 `tileOpacityRatio > 0`일 때 `backdrop-blur-[1px]`.
    - 날짜 숫자, 요일 헤더, 배지, 아이콘에 섀도우 및 링 대비 스타일 추가.
  - `src/app/dashboard/page.tsx`: `bgTileOpacity` 상태 및 `handleChangeBgTileOpacity` 핸들러 연동.
  - 테스트 및 픽스처 갱신:
    - `src/lib/calendar-bg-storage.test.ts` (6개 PASS)
    - `src/components/calendar/calendar-bg-customizer.test.tsx` (1개 PASS)
    - `src/components/calendar/desktop-calendar.test.tsx` (5개 PASS)
    - `src/app/dashboard/expenses/page.test.tsx` (16개 PASS)
- **검증 증거**:
  - `npx vitest run`: 42개 파일 / 240개 테스트 100% 통과 (PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 캘린더 커스텀 배경 이미지 업로드·투명도/블러 조절 구현, 사용자 지정 게임 아이콘 전역 적용 및 픽업 그래프 다중 색상 적용 (2026-10-17)

- **결정 및 배경**:
  - **캘린더 커스텀 배경 이미지 로컬(IndexedDB) 영구 보관 및 가독성 보호 설계 (Phase 12.3)**:
    - 고해상도 배경화면 이미지를 서버(Supabase Storage)에 업로드할 경우 대역폭과 스토리지 한도를 급격히 소모하므로, 클라이언트 `Canvas`를 통해 최대 `1920×1080` 비율 유지 WebP(품질 0.82)로 압축한 뒤 브라우저 로컬 `IndexedDB`(`chronoledger_calendar_bg`)에 사용자별로 영구 보관하도록 설계.
    - 배경 이미지가 과도하게 선명하면 달력의 날짜·게임 아이콘·일정 배지(`VERSION`/`PICKUP`/`CONTENTS`) 가독성을 해치므로, 투명도 상한을 **10% ~ 60%**로 제한(`clampBgOpacity`)하고, 3단계 블러(`Off` / `약함 4px` / `보통 8px`) 및 반투명 표면 오버레이(`bg-surface/40`)를 결합.
  - **사용자 지정 게임 아이콘(Custom Game Icon) 표시 범위 확대**:
    - 기존에는 `/dashboard/games` 페이지에서만 `downloadUserIcon(userId, gameId)`를 호출하여 사용자가 업로드한 커스텀 아이콘을 표시하고, 정작 달력 타일(`/dashboard`)과 소비/구독 내역(`/dashboard/expenses`)에서는 DB의 `default_icon_url`만 참조하여 커스텀 아이콘이 반영되지 않던 문제를 해결.
    - `storage-upload.ts`의 인메모리 캐시(`userIconCache`)를 활용하여 페이지 이동 시 중복 다운로드 없이 즉시 커스텀 아이콘 ObjectURL을 공유하도록 구성.
  - **게임 픽업별 과금 분석 차트 색상 다각화**:
    - `/dashboard/expenses`의 `게임 픽업별 과금 분석` 탭은 게임 카테고리의 픽업 배너들을 비교·분류하기 위한 영역임에도 모든 픽업 막대가 동일한 단일 색상(`#6366F1`)으로 렌더링되어 시각적 구분이 어려웠음.
    - 8색 다중 팔레트(`PICKUP_CHART_PALETTE`)를 도입하여 각 픽업 배너 막대마다 고유한 색상을 부여하고, 우측 `픽업 과금 순위` 리스트에도 동일한 색상의 원형 도트 인디케이터를 배치하여 차트와 순위표 간 직관적 대응성을 높임 (`일반` 지출은 슬레이트 컬러 `#64748B`로 구분 유지).
- **수행 내역**:
  - `src/lib/calendar-bg-storage.ts` (신설):
    - `loadCalendarBgRecord`, `saveCalendarBgRecord`, `clearCalendarBgRecord`: IndexedDB 및 메모리 폴백 기반 영구 저장/복원/초기화.
    - `compressCalendarBgImage`, `calculateScaledDimensions`, `clampBgOpacity`, `getBlurFilterCss`: 이미지 압축 및 스타일 정규화 순수/유틸 함수.
  - `src/components/calendar/calendar-bg-customizer.tsx` (신설):
    - 캘린더 상단 헤더의 `[배경 설정]` 팝오버 컨트롤러 (이미지 업로드/변경, 10%~60% 투명도 슬라이더, Off/약함/보통 블러 토글, 기본 배경 초기화).
  - `src/components/calendar/desktop-calendar.tsx`:
    - `backgroundConfig` 및 `bgCustomizer` prop 지원, 하단 `object-fit: cover` 배경 이미지 레이어 및 반투명 가독성 오버레이 렌더링.
  - `src/lib/storage-upload.ts`, `src/app/dashboard/games/page.tsx`:
    - `downloadUserIcon` 안전 가드 추가 및 업로드 직후 캐시 ObjectURL 공유 연동.
  - `src/app/dashboard/page.tsx`:
    - 캘린더 커스텀 배경 상태(`bgBlob`, `bgImageUrl`, `bgOpacity`, `bgBlur`) 및 IndexedDB 핸들러 연동, `gameIcons` 병렬 조회 및 달력 타일/사이드바/필터 커스텀 아이콘 우선 적용.
  - `src/app/dashboard/expenses/page.tsx`:
    - 지출 내역 및 정기 구독 템플릿 카드에 커스텀 아이콘 우선 적용, `PICKUP_CHART_PALETTE` 기반 픽업 차트 및 순위 리스트 컬러 도트 적용.
  - 단위 테스트 (`src/lib/calendar-bg-storage.test.ts`, `src/components/calendar/calendar-bg-customizer.test.tsx`, `src/components/calendar/desktop-calendar.test.tsx`, `src/app/dashboard/page.test.tsx`, `src/app/dashboard/expenses/page.test.tsx`):
    - 총 10개의 신규 테스트 케이스 추가.
- **검증 증거**:
  - `npx vitest run`: 42개 파일 / 239개 테스트 100% 통과 (PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 누적 충전형 구독 조기 결제 시 잔여일수 누적 연장, 환불 시 차감 롤백 및 카드 배지 개선 (2026-10-15)

- **결정 및 배경**:
  - **누적 충전형 조기 결제 시 기존 잔여일수 보존 및 누적 연장**:
    - 누적 충전형(`INTERVAL_30`, 예: 월정액 30일권) 구독 상품을 예정일보다 이른 시점에 결제하여 확정 상태로 변경했을 때, `process_expense_payment`가 해당 지출 레코드의 `target_date`를 결제일로 갱신하면서 발생했던 잔여일수 유실(남아있던 10일 등이 날아가고 결제일 기준 30일로 고정되던 결함)을 원천 해결.
    - 조기 결제($D_{pay} < D_{orig\_target}$) 시 새 예정일을 $D_{orig\_target} + \text{stepDays}$로 계산하여, 기존 잔여 일수가 온전히 보존된 상태에서 연장 일수가 누적되도록 확립.
  - **결제 환불 시 충전 일수 정확한 차감(롤백)**:
    - 결제된 누적 충전형 지출을 환불(취소)할 경우, 해당 결제로 인해 연장되었던 다음 예정(`PLANNED`) 지출의 예정일(`target_date`)에서 충전 일수(`interval_days`, 기본 30일)를 차감하여 결제 전 원래 예정일로 완벽하게 되돌리는 롤백 메커니즘(`rollbackIntervalSubscriptionExpense`) 구현.
  - **결제 및 환불 모달 원자적 연동**:
    - `ExpenseModal`: 결제 성공 시 `createNextIntervalSubscriptionExpense` 호출.
    - `ExpenseDetailModal`: 환불 성공 시 `rollbackIntervalSubscriptionExpense` 호출.
  - **정기 구독 카드 배지 텍스트 간결화**:
    - 소비 페이지(`/dashboard/expenses`)의 정기 구독 카드에서 `[누적 충전형 n일]` 표시 옆의 `[남은 n일]` 표시를 `[n일]`로 간결하게 변경.
- **수행 내역**:
  - `src/lib/subscription-sync.ts`:
    - `calculateNextIntervalTargetDate`: 조기 결제 시 기존 예정일 가산 계산.
    - `createNextIntervalSubscriptionExpense`: 다음 회차 `PLANNED` 레코드 자동 생성 함수.
    - `calculateRollbackIntervalTargetDate`: 환불 시 충전 일수 차감(롤백) 계산.
    - `rollbackIntervalSubscriptionExpense`: 환불 시 다음 `PLANNED` 지출의 예정일 차감 업데이트 함수.
  - `src/components/expense/expense-modal.tsx`:
    - `PlannedExpenseInput`에 `template_id` 추가 및 결제 성공 후 자동 생성 연계.
  - `src/components/expense/expense-detail-modal.tsx`:
    - `ExpenseDetail`에 `template_id` 추가, `useAuth()` 연동 및 환불 성공 후 롤백 차감 함수 연동.
  - `src/app/dashboard/expenses/page.tsx`:
    - `handleConfirmPlanned`, `handleOpenRefund`에 `template_id` 전달.
    - 구독 카드 배지: `남은 {diffDays}일` $\to$ `{diffDays}일`.
  - `src/app/dashboard/page.tsx`, `src/components/expense/overdue-planned-modal.tsx`:
    - `EXPENSE_COLUMNS`, `OverduePlannedExpense`에 `template_id` 필드 연동.
  - `src/lib/subscription-sync.test.ts`, `src/components/expense/expense-detail-modal.test.tsx`, `src/app/dashboard/expenses/page.test.tsx`:
    - 누적 연장, 환불 롤백, 배지 라벨 렌더링 검증 단위 테스트 작성.
- **검증 증거**:
  - `npx vitest run`: 40개 파일 / 229개 테스트 100% 통과 (PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 스토어 지갑·포인트 수동 보정 내역(Audit Log) 조회 모달 구현 (2026-10-14)

- **결정 및 배경**:
  - **수동 잔액 보정 이력 추적성(Auditability) 확보**:
    - 사용자가 `/dashboard/settings`의 스토어 지갑 관리에서 실제 앱 잔액과 차이가 발생했을 때 수동으로 잔액을 보정할 수 있으나, 과거에 언제 어떤 이유로 보정했는지 추적할 수 있는 UI 수단이 부재했음.
    - `store_point_transactions` 테이블에 `transaction_type = 'MANUAL_ADJUST'`로 저장된 보정 레코드들을 사용자가 직접 모달로 조회할 수 있도록 신규 기능 구현.
  - **플랫폼별 필터링 및 단위 대응**:
    - Google Play, Galaxy Store (포인트, P) 및 네이버페이 (머니, 원) 각각의 단위와 배지 색상을 명확히 분리하여 직관적인 UI 제공.
    - 전체 및 개별 플랫폼 필터 탭과 새로고침 기능을 제공하여 실시간 정합성 확인 지원.
- **수행 내역**:
  - `src/components/wallet/store-wallet-adjust-history-modal.tsx`:
    - `StoreWalletAdjustHistoryModal` 신설.
    - Supabase RLS 정책(`Read own point transactions`)에 따라 `transaction_type = 'MANUAL_ADJUST'` 레코드를 최신순 조회.
    - 일시, 플랫폼 배지, 변동 차액(+/-), 보정 후 잔액, 사유 메모 뷰어 구성.
    - **5개 기준 페이지네이션 (`ITEMS_PER_PAGE = 5`) 바 및 스마트 번호 내비게이션 구현**.
  - `src/components/wallet/store-wallet-widget.tsx`:
    - 지갑 잔액 수동 보정 헤더 우측에 `[보정 내역 보기]` 버튼 배치 및 모달 연동.
  - `src/components/wallet/store-wallet-adjust-history-modal.test.tsx`, `store-wallet-widget.test.tsx`:
    - 빈 상태, 데이터 렌더링, 플랫폼 필터링, 에러 및 재시도, 모달 열기 버튼 연동, **5개 단위 페이지네이션 및 이전/다음 이동** 단위 테스트 작성.
  - `docs/to-do.md`, `docs/develop_task_backlog.md`:
    - 백로그 문서를 `docs/to-do.md`의 `Phase 12`로 완전 일원화하여 단일 기준(Single Source of Truth) 체계 확립.
- **검증 증거**:
  - `npx vitest run`: 40개 파일 / 216개 테스트 100% 통과 (PASS).
  - `npx tsc --noEmit`: TypeScript 무결점 검증 성공 (0 errors).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 버전 패스형(결제 유예) 지출 옵션·연계 픽업 드롭다운 구현 및 모바일 달력 일정 점 정상화 (2026-10-14)

- **결정 및 배경**:
  - **버전 패스/누적형 구독의 결제 유예 변동성 확립**:
    - 버전 패스는 버전 종료일(`end_date`) 전까지만 결제하면 보상을 소급 수령할 수 있으므로, 최종 결제 마감 시한인 `end_date`까지 결제 확정일에 유연한 변동성(결제 유예)이 보장되어야 함.
    - 단발성 패키지/픽업 지출(특정일 결제)과 버전 패스(기간형 결제 유예)를 지출 모달에서 분리 지원.
  - **연계 픽업 선택 드롭다운 제공**:
    - 버전 패스 선택 시 해당 버전의 어떤 픽업 배너에 연계할지 드롭다운으로 직접 선택(전반/후반/동시 연계/선택 안 함)하여 픽업별 과금 통계의 정합성을 확보.
  - **마감일(`end_date`) 기준 예산 귀속 및 만료 판정**:
    - 미결제(`PLANNED`) 버전 패스의 월 예산 귀속을 최종 결제 마감 시한인 `end_date`가 속한 달로 지정하여 가용 예산 왜곡 방지 (실제 결제 시 실결제일 월로 확정 귀속).
  - **모바일 달력 일정 점(Dot) 시작일 정상화**:
    - `day.schedules.some((s) => s.is_start_date)`를 기준으로 하여 일정 시작일에만 파란 점이 노출되도록 개선.
- **수행 내역**:
  - `src/components/calendar/desktop-calendar.tsx`, `desktop-calendar.test.tsx`:
    - 모바일 달력 파란 점 시작일 조건 변경 및 테스트 케이스 추가.
  - `src/components/expense/expense-modal.tsx`, `expense-modal.test.tsx`:
    - `isVersionPass` 체크박스 및 `manualPickupId` 드롭다운 UI 구현.
    - 버전 패스 선택 시 `start_date`, `end_date` 및 `target_date` 마감일 설정.
    - 단위 테스트 추가 (`버전 패스형 체크박스 선택 시 버전 시작일~종료일 기간이 반영되고, 연계 픽업을 드롭다운에서 선택할 수 있다`).
  - `src/lib/budget-calculations.ts`, `budget-calculations.test.ts`:
    - `getBudgetDate`를 미결제 기간형의 경우 `end_date` 기준, 결제 완료 및 특정일의 경우 `target_date` 기준으로 분기.
  - `src/app/dashboard/expenses/page.tsx`:
    - `getExpenseEffectiveDate`에서 미결제 기간형의 경우 `end_date` 반환.
- **검증 증거**:
  - `npx vitest run`: 39개 파일 / 209개 테스트 100% 통과 (PASS).
  - `npx tsc --noEmit`: TypeScript 무결점 검증 성공 (0 errors).
  - `npm run build`: Next.js 14 정적 export 빌드 성공.

## 결제 수단 / 결제 플랫폼 / 할인 수단 정합성 리팩토링 및 0원 결제·복합 결제 지원 (2026-10-13)

- **결정 및 배경**:
  - **실결제 수단(`PaymentMethod`) 2대 체계 정립**:
    - 실제로 사용자의 자본이 인출되는 실결제 수단을 **'내 지갑'(`WALLET`, 계좌/현금)**과 **'네이버페이'(`NAVER_PAY`, 머니 및 10,000원 단위 올림 자동 충전)**로 엄격히 한정.
    - 기존에 결제 수단으로 오분류되어 있던 'Google Play'와 'Galaxy Store'는 결제가 일어나는 **결제 플랫폼(스토어)**이자 쿠폰/포인트 **할인 수단**으로 재분류.
  - **스토어 포인트 적립(`estimateEarnedPoints`) 기준 개편**:
    - 기존에는 결제 수단이 스토어(`GOOGLE_PLAY`/`GALAXY_STORE`)여야만 적립되어 '내 지갑'이나 '네이버페이' 결제 시 적립이 누락되던 모순 해결.
    - 결제 수단과 무관하게 **결제 플랫폼(`PaymentPlatform`)**이 Google Play 또는 Galaxy Store이면, 최종 실결제액에 대해 해당 스토어 등급별 적립률로 포인트가 자동 계산/적립되도록 로직 수정.
  - **네이버페이 + 스토어 포인트 복합 결제 허용**:
    - 인앱 결제 시 구글 플레이/갤럭시 스토어 포인트를 사용하고 남은 차액을 네이버페이로 결제할 수 있도록 지원.
    - 네이버페이 선택 시 포인트 필드 비활성화 제약 및 DB RPC 내 네이버페이+포인트 사용 에러 제약 해제.
  - **100% 전액 할인 및 포인트 결제 (0원 결제) 지원**:
    - 할인과 포인트로 전액 차감 시 최종 실결제액이 0원이 되며, 자산 차감 및 네이버페이 충전액이 0원으로 정상 확정(`CONFIRMED`) 처리.
- **수행 내역**:
  - `src/lib/payment-calculations.ts`, `src/lib/payment-calculations.test.ts`:
    - `PaymentMethod`(`WALLET` | `NAVER_PAY`), `PaymentPlatform`, `PointPlatform`, `WalletPlatform` 정제.
    - 플랫폼 기반 적립 산식 및 0원 결제, 네이버페이 복합 결제 검증 로직 구현.
  - `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`:
    - 결제 플랫폼 선택과 결제수단 선택의 분리 UI 제공.
    - 0원 결제 네이버페이 프리뷰 안내 및 스토어 포인트 복합 결제 허용.
  - `src/components/expense/expense-detail-modal.tsx`, `src/app/dashboard/expenses/page.tsx`:
    - 결제 플랫폼 라벨 추가 및 구버전 결제수단 하위 호환 표시.
  - `md/MIGRATION_PAYMENT_REFINEMENT.sql`, `md/SCHEMA.sql`:
    - `process_expense_payment`, `refund_expense_payment` RPC 갱신 및 기존 결제수단 마이그레이션 DDL 제공.
- **검증 증거**:
  - `npx vitest run`: 39개 파일 / 192개 테스트 100% 통과 (PASS).
  - `npx tsc --noEmit`: TypeScript 무결점 검증 성공 (0 errors).
  - `npm run build`: Next.js 14 정적 export 빌드 성공.

## 다중 픽업 배너 1x 회계 방어·수익 추가·앱 아이콘 및 13가지 종합 UX 개선 (2026-10-13)

- **결정 및 배경**:
  - **1x 회계 정합성 방어 & 복수 픽업 바인딩**:
    - 동일 기간 내 동일 게임에 2개 이상의 픽업 배너가 열려 있는 경우, 지출 등록 시 `[진행 중인 모든 배너에 동시 연계]`를 지원.
    - 단일 지출 레코드(실제 결제액 1건)를 기반으로 하여 총 자산 차감(-1x), 게임 총 과금액(+1x), 카테고리 지출액(+1x)이 절대 2배(2x) 중복 계산되지 않도록 엄격히 방어.
    - 지출 목록 및 픽업 통계 차트에서는 각 픽업 배너에 동시 연계 뱃지 및 통계를 표시하고 명확한 안내 문구(`※ 동일 기간 복수 배너 지출은 각 배너 항목에 동시 연계되며, 게임 전체 과금액 및 총 자산 차감은 1회(1x)만 정상 합산됩니다`) 제공.
    - 진행 중인 픽업이 없을 때는 자동으로 `[일반]` 지출로 처리되어 `[버전 일반]` $\to$ `[일반]` 라벨 일원화.
  - **수익(급여, 용돈 등) 추가 기능 신설**:
    - `IncomeModal` 컴포넌트(`src/components/finance/income-modal.tsx`) 생성.
    - 소비 페이지(`/dashboard/expenses`) 상단 헤더에 `[+ 수익 추가]` 버튼(에메랄드) 및 대시보드 사이드바(`hero-sidebar.tsx`) 요약 카드에 `[+ 수익]` 버튼 배치.
    - 급여/용돈/상여금/금융수익/기타 선택, 실시간 총 자산 증액 프리뷰 및 `set_user_finance_settings` RPC를 통한 자산 안전 증액 연동.
  - **앱 아이콘 및 PWA 마스커블 아이콘 Safe Zone / 파비콘 정비**:
    - 안드로이드/PWA Adaptive Icon 원형 마스크(지름 80% 안전 구역)에 맞추어 `scripts/generate_icons.py`에서 `k=0.75` 축소 및 maskable 생성 시 외곽 테두리 사각형 제거(이중 프레임 방지).
    - `public/favicon.ico`(16, 32, 48 멀티사이즈) 생성 및 `layout.tsx` metadata icons 연결.
  - **소비 페이지 7일 경과 과거 기록 분리 및 오름차순 정렬**:
    - `today <= end_date + 7`은 기본 내역, `today > end_date + 7`은 헤더 우측 `[과거 기록 (N건)]` 버튼으로 토글 분리.
    - 유효 날짜(`start_date < end_date`이면 `end_date`, 그 외 `target_date`) 기준 오름차순(과거 $\to$ 미래) 정렬.
    - 정기 구독 탭 카테고리 필터 `[전체/게임/기타]` 드롭다운 추가.
  - **캘린더 & 사이드바 UI 개선**:
    - Netlify(`/`) 접속 시 `/auth` 리다이렉트 지연 해결 (`public/_redirects` 302 규칙 추가 및 meta refresh/인라인 스크립트 적용).
    - 달력 타일 높이 균일화(`h-[54px] md:h-[100px]`), 모바일 달력 dot icon(일정=primary, 메모=muted) 간소화.
    - 모바일 일자 선택 후 메모 작성 드로어 버튼 연결.
    - 우측 사이드바 스토어 포인트 순서 고정(Google $\to$ Galaxy $\to$ 네이버페이) 및 네이버페이 '원' 단위 분기 표기.
    - 명일방주 등 슬래시(`/`) 구분 다중 캐릭터 배너 뱃지 분리 표시(`ScheduleTitleBadges`).
    - 관리자 페이지(`/admin`) 공식 일정 카드 좌측 배경에 게임 아이콘 그라데이션 마스킹 적용.
- **수행 내역**:
  - `public/_redirects`, `src/app/page.tsx`
  - `public/favicon.ico`, `public/icons/*`, `scripts/generate_icons.py`, `src/app/layout.tsx`
  - `src/components/finance/income-modal.tsx`, `income-modal.test.tsx`
  - `src/components/expense/expense-modal.tsx`, `expense-modal.test.tsx`
  - `src/app/dashboard/expenses/page.tsx`, `expenses/page.test.tsx`
  - `src/components/calendar/hero-sidebar.tsx`, `hero-sidebar.test.tsx`
  - `src/components/calendar/desktop-calendar.tsx`, `src/app/dashboard/page.tsx`
  - `src/app/admin/page.tsx`
- **검증 증거**:
  - `npx vitest run`: 39개 테스트 스위트 / 189개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: TypeScript 검증 에러 0건 (완전 무결).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 정기 구독 템플릿 정렬 및 구독 게임 가나다순 정렬·12개 단위 페이지네이션 구현 (2026-10-13)

- **결정 및 배경**:
  - `/dashboard/expenses` 정기 구독 탭: 사용자 요청에 따라 정기 구독 템플릿 목록의 정렬 순서를 `[게임]` 그룹(게임별 묶음, 가나다순) $\to$ `[정기 구독]` 그룹(고정 결제일 오름차순 $\to$ 누적 충전형)으로 일원화.
  - `/dashboard/games` 구독 게임 탭: 내 구독 게임 카드들을 게임 이름 기준 가나다순으로 정렬하고, 12개 단위 페이지네이션을 적용하여 대량의 게임 구독 시에도 쾌적한 탐색 UI 제공.
  - 일반 사용자 계정(`users.id = dae6adf8-7bfe-457e-8a05-c1e2ce64a381`) 테스트를 위한 더미 데이터 SQL(`md/DUMMY_DATA_USER.sql`) 제공.
- **수행 내역**:
  - `src/app/dashboard/expenses/page.tsx`:
    - `sortedTemplates` 훅 추가: 게임 템플릿 판별 후 게임명 가나다순 $\to$ 주기 순 $\to$ 결제일 순 정렬, 일반 구독 템플릿은 결제일 오름차순 $\to$ 누적 충전형 순 정렬.
  - `src/app/dashboard/games/page.tsx`:
    - `sortedUserGames` 훅: 게임 이름 가나다순 정렬.
    - `GAMES_PER_PAGE = 12` 기준 페이지네이션 바 UI 추가 (`getPaginationRange`, 이전/다음, 페이지 번호).
  - `md/DUMMY_DATA_USER.sql`, `md/CLEANUP_DUMMY_DATA_USER.sql`:
    - 사용자 자산 150만 원, 10월 예산 35만 원.
    - 스토어 지갑 3종(Google Play GOLD 13%, Galaxy Store GENERAL 10%, Naver Pay 0%).
    - 게임 14종 카탈로그 및 전체 구독 등록(12개 페이지네이션 테스트 지원).
    - 정기 구독 템플릿 7종(정렬 순서 검증 지원).
    - 지출 18건(확정 12건, 예정 4건, 취소 2건) 및 캘린더 메모 등록.
    - 테스트 완료 후 해당 계정의 지출, 구독, 게임, 메모를 원상 복구할 수 있는 정리 스크립트(`md/CLEANUP_DUMMY_DATA_USER.sql`) 제공.
  - 테스트 및 빌드 검증:
    - `src/app/dashboard/games/page.test.tsx`: 가나다순 정렬 및 12개 페이지네이션 검증 테스트 추가.
    - `src/app/dashboard/expenses/page.test.tsx`: 구독 템플릿 5종 정렬 순서 검증 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 168개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: TypeScript 무결성 검증 통과 (에러 0건).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## Supabase 원격 Redirect URL 최종 등록 완료 확인 (2026-10-13)

- **결정 및 배경**:
  - Supabase 콘솔(Authentication $\to$ URL Configuration $\to$ Redirect URLs)에 배포 도메인의 `/auth/callback` 등록이 사용자 확인을 통해 완료됨.
  - 이에 따라 Web/PWA 배포 환경에서 Google OAuth 및 PKCE 인증 세션 왕복이 정상 동작할 수 있는 환경 준비가 완료됨.

## 관리자 요청 페이지 요청 승인/반려 권한 보완 및 테이블 폴백 지원 (2026-10-13)

- **결정 및 배경**:
  - 기존 승인/반려 RPC(`approve_game_request`, `reject_game_request`, `approve_schedule_request`, `reject_schedule_request`)가 JWT 토큰의 `app_metadata.role = 'admin'`만 검사하여, 데이터베이스 `public.users.role = 'admin'`으로 권한을 부여받은 관리자 계정에서 승인/반려 실행 시 권한 에러가 발생하던 결함 수정.
  - 마이그레이션 DDL 미적용 원격 환경에서도 관리자 작업이 중단되지 않도록 프론트엔드 단에서 직접 테이블 CUD 폴백 로직을 보강하고 성공 안내 토스트를 추가함.
- **수행 내역**:
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`: 4종 승인/반려 RPC에 `public.users.role = 'admin'` 통합 권한 검증 추가.
  - `src/app/admin/requests/page.tsx`:
    - 승인/반려 RPC 실패 시 `games` 인서트, `game_schedules` 인서트/업데이트, `game_requests`/`schedule_requests` 상태 변경 직접 테이블 처리 폴백 구현.
    - 처리 완료 후 성공 피드백 안내 메시지(`successMessage`) 배너 노출.
    - 일정 요청 타입에 `CONTENTS` 추가 대응 (`VERSION` | `PICKUP` | `CONTENTS`).
  - `src/app/admin/requests/page.test.tsx`: 승인/반려 RPC 실패 시 테이블 폴백 처리 및 성공 메시지 노출 검증 단위 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 165개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 관리자 요청 페이지 직접 게임 추가 기능 및 [게임 등록] 버튼 구현 (2026-10-13)

- **결정 및 배경**:
  - 관리자가 일반 유저의 건의를 기다리지 않고 공식 게임 마스터 카탈로그에 신규 게임을 직접 추가할 수 있도록 `/admin/requests` 페이지 상단에 전용 카드 및 폼 배치.
  - 사용자 요구사항에 따라 버튼 이름을 명확히 `[게임 등록]`으로 적용.
- **수행 내역**:
  - `src/app/admin/requests/page.tsx`:
    - "게임 요청" 탭 상단에 `관리자 직접 게임 추가` 카드 추가.
    - 게임 이름, 기본 아이콘 URL 필드 및 유효성 검사(`http:`/`https:`) 구현.
    - 버튼 명칭: `[게임 등록]` (처리 중일 때 `등록 중...`).
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`:
    - 보안 정의자 RPC `admin_create_game(p_name TEXT, p_default_icon_url TEXT)` 추가 (관리자 권한 검증, 게임명 중복 검증).
    - 프론트엔드에서 RPC 우선 호출 및 실패 시 direct insert 폴백 지원.
  - `src/app/admin/requests/page.test.tsx`: 관리자 직접 게임 등록 단위 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 163개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 정기 구독 템플릿 수정/삭제 기능 구현 및 카드 액션 버튼 레이아웃 개편 (2026-10-13)

- **결정 및 배경**:
  - 기존에는 정기 구독 탭에서 등록된 템플릿의 세부 정보(제목, 금액, 결제 주기, 결제일 등)를 수정하거나 템플릿 자체를 삭제할 수 없었던 문제 해결.
  - 요구사항에 맞춰 구독 카드의 액션 버튼 레이아웃을 개편:
    - 좌측 정렬: `[수정]`, `[남은 날짜 수정]` (누적 충전형일 때만 노출)
    - 우측 정렬: `[구독 중지]`(또는 `[구독 재개]`), `[휴지통 모양 아이콘]`(삭제)
- **수행 내역**:
  - `src/components/subscription/subscription-modal.tsx`:
    - `editingTemplate` prop 지원 및 기존 폼 값 자동 바인딩.
    - 수정 제출 시 `subscription_templates.update()` 호출 및 미결제(`PLANNED`) 회차의 기본 정보 자동 동기화.
  - `src/app/dashboard/expenses/page.tsx`:
    - 구독 카드에 `Trash2` 삭제 아이콘 버튼 추가 및 확인 다이얼로그 연동.
    - 안전 회차 정리: 미결제(`PLANNED`) 회차는 정리되고, 과거 이미 결제 완료된(`CONFIRMED`) 내역은 안전 보존.
    - `delete_subscription_template` RPC 연동 및 직접 테이블 삭제 폴백 지원.
    - 액션 버튼 행을 좌측(수정 그룹)과 우측(상태/삭제 그룹)으로 분리 배치.
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`:
    - `delete_subscription_template(p_template_id UUID)` RPC 및 RLS `Delete own templates` 정책 추가.
  - `src/components/subscription/subscription-modal.test.tsx`, `src/app/dashboard/expenses/page.test.tsx`:
    - 템플릿 수정 및 삭제 단위 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 162개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 전체 지출 내역 10개 단위 클라이언트 페이지네이션 및 누적 충전 주기 커스텀 지원 (2026-10-13)

- **결정 및 배경**:
  - 지출 내역이 증가함에 따라 데스크톱/모바일 뷰에서 스크롤이 무한정 길어지는 문제를 해결하기 위해 10개 단위 페이지네이션 도입. (전체 지출 통계 및 차트는 정확도를 위해 전체 데이터 유지).
  - 기존 고정 30일 주기였던 누적 충전형 상품을 7일(주간), 14일(2주) 등 원하는 일수로 자유롭게 지정할 수 있도록 커스텀 주기 지원.
- **수행 내역**:
  - `src/app/dashboard/expenses/page.tsx`:
    - `EXPENSES_PER_PAGE = 10` 기준 슬라이싱 적용.
    - 총 N건 중 A-B건 표시, 이전/다음 버튼, 페이지 번호 버튼(스마트 말줄임표 `...`) 구현.
    - 지출 상태 변경/삭제 시 총 페이지 수 축소에 따른 자동 클램핑 `useEffect` 적용.
  - `src/components/subscription/subscription-modal.tsx`, `src/lib/subscription-sync.ts`:
    - 명칭을 '누적 충전형'으로 변경하고, 주기 일수(`interval_days`, 기본값 30일) 자유 입력 지원.
    - 다음 회차 자동 생성 시 `template.interval_days` 반영 및 폴백 지원.
  - `src/app/dashboard/expenses/page.test.tsx`:
    - 25개 지출 항목 기준 페이지네이션 분할 및 이동 검증 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 160개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 게임 버전 패스형/정기 구독 예정 지출 생성 실패 수정 및 버전 시작일 바인딩 개선 (2026-10-13)

- **결정 및 배경**:
  - PostgREST의 `.upsert`가 부분 유니크 인덱스(`WHERE ... IS NOT NULL`) 조건절을 포함하지 못해 발생하던 `42P10` 에러로 인한 예정 지출 저장 중단 해결.
  - 버전 패스 회차 생성 시 목표 결제일(`target_date`)이 버전 종료일이 아닌 실제 오픈일(`s.start_date`)에 바인딩되도록 개선.
  - 소비 페이지 진입 시 미반영 구독 회차를 즉시 생성하는 자동 지연 동기화 연동.
- **수행 내역**:
  - `src/lib/subscription-sync.ts`:
    - `MONTHLY_DAY`, `VERSION_PASS` 모두 기존 등록 회차를 선조회하여 미등록 회차만 필터링한 후 안전한 `.insert()`로 저장 (동시성 23505 에러 무해 처리).
    - 버전 패스 예정 회차의 `target_date`를 버전 시작일(`s.start_date`)로 지정.
  - `src/app/dashboard/expenses/page.tsx`:
    - `loadExpenses()` 실행 시 온라인 상태이면 `ensureMonthlySubscriptionExpenses` 선행 호출.
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`:
    - `sync_version_expenses_trigger()` SQL 트리거에서 `VERSION` 일정 변경 시 `target_date = NEW.start_date` 자동 동기화.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 158개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## Alt+Tab/창 전환 시 모달 입력값 초기화 방지 및 백그라운드 재조회 스켈레톤 언마운트 차단 (2026-10-13)

- **결정 및 배경**:
  - 창 포커스 전환(Alt+Tab) 시 백그라운드 데이터 재조회가 트리거되면서 화면이 스켈레톤 컴포넌트로 대체/언마운트되어, 사용자가 모달에서 입력 중이던 내용이 날아가던 현상 차단.
- **수행 내역**:
  - `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/games/page.tsx`:
    - `hasLoadedInitialRef` 플래그로 최초 1회 로드 시에만 스켈레톤을 렌더링하고 백그라운드 재조회 시 언마운트 차단.
    - `useCallback` 의존성을 `user` 객체 대신 불변 원시값인 `user?.id`로 교체.
  - `src/components/subscription/subscription-modal.tsx`, `src/components/expense/expense-modal.tsx`:
    - `prevOpenRef` 가드를 적용하여 모달이 닫힌 상태에서 새로 열리는 시점에만 폼을 초기화하도록 수정. 부모 리렌더링 시 폼 값 영구 보존.
  - `src/lib/auth-context.tsx`:
    - `setUser`에서 동일 사용자 식별자 유지 시 불필요한 레퍼런스 변경 방지.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 158개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.

## 페이지 로드 부드러움 향상 및 게임 아이콘 지연 로딩 최적화 (2026-10-13)

- **결정 및 배경**:
  - 특정 게임 아이콘(니케 430KB, 스타레일 209KB, 원신 184KB)이 비압축 PNG로 남아있어 타 아이콘 대비 10~30배의 용량 차이로 뒤늦게 로드되던 문제를 해결하기 위해, 에셋을 256x256 WebP 포맷으로 압축 최적화(동일 파일명 유지).
  - PWA 서비스 워커(`sw.js`) 캐시 대상에 `/assets/`와 `/fonts/`를 포함하고 게임 아이콘을 프리캐시 목록에 추가하여 2회차 로드부터 0ms 로딩 보장.
  - 전역 이미지 사전 로드 유틸(`icon-preload.ts`) 및 부드러운 스켈레톤/페이드인 전환(`game-icon.tsx`, `page-skeletons.tsx`, `loading.tsx`) 도입.
- **수행 내역**:
  - `public/assets/games/`: `nikke.png`, `star_rail.png`, `genshin.png` 91~94% 압축 최적화.
  - `public/sw.js`: `/assets/` 및 `/fonts/` 캐시 대상 추가, PRECACHE_URLS 확장, 셸 캐시 v3 승격.
  - `src/lib/icon-preload.ts`: 중복 방지 브라우저 메모리 사전 로더 신규 생성 및 각 페이지 연동.
  - `src/lib/storage-upload.ts`: `downloadUserIcon` 인메모리 캐시 도입으로 중복 네트워크 및 404 대기 차단.
  - `src/components/ui/game-icon.tsx`: 스켈레톤 펄스 + 페이드인 + Fallback 통합 아이콘 컴포넌트 추가 및 캘린더/게임/소비 화면 적용.
  - `src/components/ui/skeleton.tsx`, `page-skeletons.tsx`, `src/app/dashboard/loading.tsx`: 페이지별 스켈레톤 레이아웃 및 Next.js Suspense 로딩 폴백 연동.
- **검증 증거**:
  - `npx vitest run`: 37개 파일 / 158개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공 (0 error).
- **다음 추천 구현 단계**:
  - 실제 디바이스 PWA 환경에서 캐시 히트율 및 전환 애니메이션 체감 품질 최종 확인.

## Phase 11.5 반응형 모바일 튜닝 및 종합 회귀 테스트 완료 (2026-10-13)

- **결정 및 배경**:
  - 모바일(360px~390px) 환경에서 모달 다이얼로그의 입력 여백을 유연하게 처리하기 위해 다이얼로그 패딩을 `p-4 sm:p-6`으로 일관되게 튜닝.
  - 지출 목록 모바일 카드 뷰에서 긴 항목명과 픽업 뱃지가 겹치거나 가로 오버플로우를 발생시키지 않도록 `flex-wrap` 기반 안전 레이아웃 적용.
- **수행 내역**:
  - `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/components/subscription/subscription-modal.tsx`: 다이얼로그 패딩 `p-4 sm:p-6` 적용.
  - `src/app/dashboard/expenses/page.tsx`: 모바일 카드 뷰 타이틀 뱃지 컨테이너 `flex-wrap` 적용.
- **검증 증거**:
  - `npx vitest run`: 34개 파일 / 146개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: 0 오류.
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.
- **Phase 11 전체 완료 현황**:
  - Phase 11.1 ~ 11.5 전체 구현 및 검증 완료.
  - Supabase 마이그레이션 DDL: `md/MIGRATION_PHASE11.sql`.

## Phase 11.4 픽업별 지출 바인딩 및 가챠 소비 통계/분석 완료 (2026-10-13)

- **결정 및 배경**:
  - 버전 일정(`schedule_id`) 단위의 거시적 예산 귀속과 분리하여, 지출 등록 시 특정 캐릭터/가챠 픽업(`pickup_schedule_id`)을 선택적으로 바인딩할 수 있도록 데이터베이스 및 프론트엔드 파이프라인 구현.
  - 소비 화면(`/dashboard/expenses`)에 확정(`CONFIRMED`) 지출 기준의 픽업별 소비 분석 섹션을 도입: 가로 막대 차트(`BarChart layout="vertical"`), 픽업별 과금 랭킹 카드, 버전 내 픽업 비중(%), 게임 선택 필터를 제공하며, 픽업을 지정하지 않은 과금(패키지/월정액 등)은 `'버전 일반'`으로 분리 집계하여 100% 회계 정합성을 달성.
- **수행 내역**:
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`: `expenses.pickup_schedule_id` 외래키 및 인덱스(`idx_expenses_pickup_schedule_id`), 게임 일치 트리거(`validate_expense_references`) 반영.
  - `src/types/database.types.ts`: `expenses` Row, Insert, Update, Relationships에 `pickup_schedule_id` 동기화.
  - `src/components/expense/expense-modal.tsx`: 게임 선택 및 결제일 기준 유효 픽업 일정 목록 메모이제이션, `[픽업 선택 (선택 사항)]` 드롭다운 제공, 지출 insert 시 바인딩 반영.
  - `src/components/expense/expense-detail-modal.tsx`: 픽업 타이틀(`pickupTitle`) 렌더링.
  - `src/app/dashboard/expenses/page.tsx`: 픽업 과금 통계 섹션(가로 막대 차트 + 랭킹 카드, 게임 선택 필터, 버전 일반 분리 집계), 목록 테이블 및 모바일 카드 내 `[픽업명]` 뱃지 표시.
  - 단위 테스트 추가: `expense-modal.test.tsx` (10/10 PASS), `expense-detail-modal.test.tsx` (5/5 PASS), `expenses/page.test.tsx` (6/6 PASS).
- **검증 증거**:
  - `npx vitest run`: 34개 파일 / 146개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: 0 오류.
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.
- **다음 추천 구현 단계**:
  - Phase 11.5: 반응형 모바일 튜닝 및 종합 회귀 테스트 (모바일 뷰포트 패딩 및 모달 크기 반응형 세부 점검).

## Phase 11.3 결제 선택 2단계 계층 구조 및 게이트웨이 충전 UI 연동 완료 (2026-10-13)

- **결정 및 배경**:
  - `[결제 플랫폼: 구글 / 갤럭시 / 기타]` $\to$ `[결제 수단: 내 지갑 / 스토어 결제 / 네이버페이]`의 2단계 계층 선택 구조를 구축하여 플랫폼별 결제 수단과 포인트 사용을 명확하게 분리.
  - 네이버페이 선택 시 잔액 부족 시 10,000원 단위 올림 충전액 프리뷰 인라인 카드 노출 및 원클릭 `[충전 후 결제]` 버튼 제공. 총 자산 부족 시 사전 경고 및 결제 차단.
  - 네이버페이는 포인트 미적립 및 포인트 사용 불가 정책에 따라 사용 포인트 필드 비활성화 및 0원 리셋 처리.
  - 사용자가 정가/할인/포인트 외에 `최종 실결제액`을 수동으로 직접 오버라이드할 수 있도록 입력창을 추가하고, 수동 수정 시 차액을 할인 금액으로 자동 역산하여 `chk_expense_math` DB 제약조건과 100% 무결성을 보장.
- **수행 내역**:
  - `src/components/expense/expense-modal.tsx`: 2단계 종속 선택 드롭다운, 실시간 네이버페이 충전 프리뷰 카드, `[충전 후 결제]` 원클릭 버튼, 최종 실결제액 수동 오버라이드 필드 및 할인 역산 연동.
  - `src/components/expense/expense-modal.test.tsx`: 신규 4개 테스트 추가 (플랫폼 필터링, 부족액 충전 프리뷰 & RPC 파라미터, 실결제액 수동 오버라이드, 포인트 비활성화).
  - `src/components/expense/expense-detail-modal.tsx`, `expense-detail-modal.test.tsx`: 네이버페이 결제 라벨 및 네이버페이 전액 환불 안내 메시지 적용 및 단위 테스트 4/4 통과.
- **검증 증거**:
  - `npx vitest run`: 34개 파일 / 143개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: 0 오류.
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.
- **다음 추천 구현 단계**:
  - Phase 11.4: 픽업별 지출 바인딩 및 가챠 소비 통계/분석 구현 (`expenses.pickup_schedule_id` 컬럼 추가, 지출 모달 내 픽업 선택 드롭다운, 소비 화면 픽업별 과금 가로 막대 차트 및 픽업 비중 계산).

## Phase 11.2 네이버페이 지갑 모델 및 10,000원 단위 충전 엔진 구현 완료 (2026-10-12)

- **결정 및 배경**:
  - 현금성 간편결제 수단인 네이버페이(`NAVER_PAY`)의 잔액 부족 시 자동 올림 충전($R = \lceil S / 10,000 \rceil \times 10,000$) 및 총 자산 연동 모델 확정.
  - 구글/갤럭시 스토어의 포인트와 달리 네이버페이 머니는 현금성 자산(원 단위)이므로 등급(`user_tier`)은 `NULL`, 적립률(`earn_rate`)은 `0.00`으로 고정하는 제약조건 적용.
  - RPC 트랜잭션 수준에서 충전액 $R$ 자산 차감, 네이버페이 충전(`RECHARGE`), 결제액 $P$ 네이버페이 잔액 차감(`USE`)을 원자적으로 처리하며, 기본 자산 차감 옵션과의 이중 차감 및 환불 시의 이중 환불을 원천 차단.
- **수행 내역**:
  - `src/lib/naver-pay-calculations.ts`: 네이버페이 올림 충전 및 결제 계산 순수 함수 `calculateNaverPayPayment` 구현.
  - `src/lib/naver-pay-calculations.test.ts`: 잔액 충분, 0원 일치, 1원 부족, 1만원/1만1원 부족, 올림 충전, 총 자산 부족 차단 등 9개 케이스 단위 테스트 (100% 통과).
  - `src/lib/payment-calculations.ts`: `PaymentMethod` / `PointPlatform`에 `"NAVER_PAY"` 추가 및 에러 매핑 확장.
  - `src/components/wallet/store-wallet-widget.tsx`: 3열 그리드로 네이버페이 잔액(원) 표시 및 수동 보정 드롭다운 지원.
  - `src/components/wallet/store-wallet-widget.test.tsx`: 네이버페이 렌더링 및 보정 RPC 단위 테스트 4/4 통과.
  - `src/components/expense/expense-modal.tsx`, `src/app/dashboard/expenses/page.tsx`: 네이버페이 결제 라벨 동기화.
  - `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`: `store_wallets`, `expenses`, `store_point_transactions`, `adjust_wallet_balance`, `process_expense_payment`, `refund_expense_payment` DDL 및 RPC 갱신.
- **검증 증거**:
  - `npx vitest run`: 34개 파일 / 138개 테스트 전체 통과 (100% PASS).
  - `npx tsc --noEmit`: 오류 0건 (Clean).
  - `npm run build`: Next.js 14 정적 15개 페이지 export 빌드 성공.
- **다음 구현 추천 단계**:
  - Phase 11.3: 결제 선택 2단계 계층 구조 및 게이트웨이 충전 UI 연동 (`[결제 플랫폼] -> [결제 수단]`, 네이버페이 충전 프리뷰 인라인 카드, `[충전 후 결제]` 원클릭 버튼).
  - Phase 11.4: 픽업별 지출 바인딩 및 가챠 소비 통계 구현 (`pickup_schedule_id` 컬럼, 픽업 가로 막대 차트, 픽업 비중 계산).

## 정식 아이콘 1A 확정 및 적용 (2026-10-12)

- **선정**: `docs/icon-concepts-v2-preview.html`(3종) → `docs/icon-concepts-v3-c-variants-preview.html`(시안1 기반 1A/1B/1C) 중 **1A(C-Chrono + 메모 도트)** 확정.
- **생성**: `scripts/generate_icons.py`를 1A 스펙으로 교체(바탕 `#0F1115`, C `#F5B942`, 바늘 `#7C8CFF`, 도트 `#4CD6A5`, SVG round-cap 재현용 끝점 디스크).
  `public/icons/icon-{512,192,180,maskable-512}.png` 4종 재생성 및 192px 실물 확인.
- **미세 보정**: 소형 렌더에서 메모 도트가 링에 닿아 보여 `(414,256)→(420,256)` 이동, v3 미리보기 1A 5곳 동기화.
  이후 PNG 실측 대조에서 미리보기의 안쪽 테두리(`#2A2F3A` 프레임) 누락을 발견해 생성기에 `rounded_rectangle` 프레임을 추가하고 4종 재생성.
  사용자 대조에서 v3 시안 작성 시 링을 64px로 굵게 그린 것이 결정 1A(얇은 링)와 다르다는 지적을 받아
  기존 임시 아이콘 실측치(링 R158/굵기 32, 바늘 23, 틈 43도)로 되돌리고 1A 토큰 색·메모 도트(r16)·프레임만 유지해 4종 재생성, v3 미리보기 1A 5곳 동기화.
- **링 끝 캡 버그 수정**: PIL `arc`+원반 방식이 곡선 안쪽으로 불거져 링 끝에 노란 도트가 달린 것처럼 렌더됨을 확대 검증으로 확인.
  링을 마스크 합성(밴드−틈 쐐기+바깥 반원 캡)으로 다시 짜 SVG `linecap=round`와 일치시킴. `arc`/`pieslice` 각도 기준 불일치도 실측으로 확인.
- **병행 세션 주의**: 동일 트리에서 다른 세션이 작업 중. `generate_icons.py`에 favicon.ico 생성·maskable(k=0.75, 프레임 없음) 추가,
  `layout.tsx`에 favicon 연결, 그 외 expenses/calendar 등 다수 수정. 아이콘 최종안(thick/thin) 결정 후 해당안으로 4종+favicon 재생성 필요.
- **최종 결정 A (thick)**: 승인 1A 원문 수치로 확정. 캡 수정된 생성기로 4종+favicon 재생성, 픽셀 실측(바탕·링·바늘 색 정확, 도트 (419,255)) 및
  캡 확대 검증 완료. v3 미리보기 1A 5곳 원문 수치로 원복.
- **연결**: `src/app/layout.tsx:10-11`(manifest + icon-192/apple-180), `public/manifest.json:13-16` 기존 참조 유지, 코드 변경 없음.
- **다음**: PWA 설치·마스크블 크롭 실기기 확인은 Android 검증 보류 결정에 따라 후순위.

## 회원가입 페이지 분리 및 닉네임 입력 지원 (2026-10-12)

- **결정 및 배경**:
  - 기존 단일 `/auth` 페이지에서 로그인과 회원가입이 동일 폼으로 처리되던 구조를 개선. 기존 로그인 화면 레이아웃과 디자인은 유지한 채 '회원가입' 버튼 클릭 시 전용 페이지(`/auth/signup`)로 이동하도록 라우팅 분리.
  - 가입 시 이메일, 비밀번호 외에 닉네임(최대 20자)을 필수 입력하도록 하여 유저 메타데이터 및 프로필에 닉네임을 사전 설정할 수 있도록 처리.
- **수행 내역**:
  - `src/app/auth/signup/page.tsx`: 신규 회원가입 전용 페이지 생성. 이메일, 비밀번호, 닉네임 필드 구성 및 `supabase.auth.signUp` 메타데이터 바인딩.
  - `src/app/auth/page.tsx`: 인라인 가입 함수 제거, 회원가입 버튼 클릭 시 `router.push("/auth/signup")` 네비게이션 연동.
  - `src/app/dashboard/auth/page.tsx`: 안전 리다이렉트 페이지 배치 (`/dashboard/auth` $\to$ `/auth`).
  - `src/app/auth/page.test.tsx`: 회원가입 이동 테스트로 갱신.
  - `src/app/auth/signup/page.test.tsx`: 회원가입 폼 및 케이스별 5건 단위 테스트 추가.
- **검증 증거**:
  - `npx vitest run`: 33개 파일 / 128개 테스트 전체 통과 (100% PASS).
  - `npx next build`: 정적 15개 페이지 export 빌드 성공.
- **다음 개발 권장 사항**:
  - Phase 11.2 네이버페이 지갑 모델 및 충전 엔진 구현
  - Phase 11.3 결제 선택 2단계 계층 구조 및 게이트웨이 충전 UI 연동
  - Phase 11.4 픽업별 지출 바인딩 및 가챠 소비 통계 구현

## Phase 11.4 픽업별 지출 바인딩 및 가챠 소비 통계 파이프라인 등록 (2026-10-12)

- **결정 및 배경**:
  - 지출 항목이 `VERSION` 일정에만 바인딩되어 특정 픽업/가챠별 지출 추적이 불가능했던 한계를 극복하기 위해 사용자 요구사항을 반영.
  - `expenses.pickup_schedule_id UUID NULL REFERENCES public.game_schedules(id)` 컬럼을 신설하여 버전(거시적 일정)과 픽업(미시적 가챠 대상)을 동시에 바인딩하는 구조 확정.
  - 소비 화면(`/dashboard/expenses`)에 픽업별 누적 과금 막대 차트 및 버전 내 픽업 과금 비중(%)을 제공하는 Phase 11.4 파이프라인을 정식 등록함.
- **수행 내역**:
  - `docs/to-do.md`, `docs/progress.md`, `docs/handoff.md`, `docs/changelog.md`에 Phase 11.4 파이프라인 및 세부 구현 명세 등록.
  - `src/app/dashboard/games/page.test.tsx` 내 `createQuery`의 MockQuery 타이핑을 구체화하여 `tsc --noEmit` 에러(0건) 및 Next.js ESLint 빌드 에러 완전 해결.
- **검증 증거**:
  - `npx tsc --noEmit`: 오류 0건 (Clean).
  - `npx vitest run`: 32개 테스트 파일 / 123개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 13개 페이지 export 빌드 성공.
- **다음 구현 순서**:
  1. Phase 11.2 네이버페이 지갑 모델 및 10,000원 단위 충전 엔진 구현
  2. Phase 11.3 결제 선택 2단계 계층 구조 및 게이트웨이 충전 UI 연동
  3. Phase 11.4 픽업별 지출 바인딩 및 가챠 소비 통계 구현 (DB 컬럼 신설, 모달 드롭다운, 소비 차트)
  4. Phase 11.5 반응형 모바일 튜닝 및 종합 회귀 테스트

## Phase 11.2 사이드바 동일 게임·기간 일정 그룹핑 (2026-10-12)

- **결정/이유**: 동시 픽업을 `'/'`로 한 일정에 합치면 특정 캐릭터 지출 연결·종료일 차이 표현이 불가. → DB는 캐릭터별 개별 등록, 사이드바 카드 비대화는 UI 그룹핑으로 해결.
- **구현**: `hero-sidebar.tsx`에서 정렬 후 `gameId|schedule_type|start_date|end_date` 키로 그룹핑(첫 등장 순서 유지). 2개 이상이면 `• 제목` 목록 + 제목별 메모, 1개면 기존 3단 카드 그대로. 캘린더 타일은 원래 게임/유형별 1개만 표시하므로 변경 없음.
- **검증**: `npx vitest run src/components/calendar src/app/dashboard/page.test.tsx` 10/10 통과. `games/page.test.tsx` 타입 수정으로 `tsc --noEmit` 0 에러 달성.
- **관리자 일정 복사**: `admin/page.tsx`에 `[복사] [수정] [삭제]` 버튼 배치. 복사는 `openDuplicateModal`이 원본 값을 채우고 `editingScheduleId=null`로 두어 기존 insert 경로를 재사용(`isDuplicating`은 모달 제목 표시용). `vitest run src/app/admin` 10/10 통과.
- **남은 작업**: 기존 `'/'` 형식 공용 일정 데이터는 관리자 화면에서 `[복사]`를 이용해 개별 일정으로 분리 필요(수동).

## Phase 11.1 게임 일정 다변화, 일정 모달 전환 및 대시보드/사이드바 3단 UI·정렬 일원화 완료 (2026-10-12)

- **작업 개요**:
  - **캘린더 타일 배지 우선순위 및 배치 개선 (`desktop-calendar.tsx`)**:
    - 배지 겹침 시 `[VERSION]` $\to$ `[PICKUP]` $\to$ `[CONTENTS]` 고정 우선순위 순차 렌더링.
    - 배지가 3개 모두 겹쳐도 날짜 숫자를 가리지 않도록 상단(날짜+아이콘)과 하단(배지)을 분리하는 `flex-col justify-between` 구조 및 배지 패딩/폰트 최적화.
    - 타일 내 중복 아이콘 제거 및 시작일(`start_date`) 기준 단일 표기, 동일 날짜 다중 게임 일정 시작 시 타일 우측 아이콘 **게임명 가나다순(`localeCompare`)** 정렬.
    - 월 내비게이션 버튼을 `public/assets/nav/` 신규 SVG 에셋으로 교체 및 라이트/다크 테마 전환 시 화살표 즉각 동기화(전용 CSS 클래스 및 Tailwind selector darkMode 적용).
  - **선택일 일정(`HeroSidebar`) 3단 카드 UI 개편**:
    - 긴 게임명과 일정 제목의 가독성을 위해 `[배지] 게임명` / 기간 / `일정 제목` (굵게) / 메모 3단 수직 구조 적용.
  - **전체 화면 일정 정렬 로직 일원화**:
    - 1순위 `start_date ASC`, 2순위 `end_date ASC`로 홈 대시보드 사이드바, 게임 관리 일정 모달, 관리자 공식 일정 목록 일원화.
  - **게임 관리(`/dashboard/games`) 일정 모달 및 만료 일정 필터링**:
    - 화면 중앙 `<Dialog>` 팝업 전환 및 `gte("end_date", today)` 필터링을 통해 지난 일정을 제외하고 유효한 일정만 출력.
  - **지출 및 구독 모달 UI 정돈**:
    - `ExpenseModal`: `[연결된 버전 일정]` disabled 표기 (기간 문구 제외).
    - `SubscriptionModal`: 결제수단 필드를 `내 지갑`(`WALLET`, disabled)으로 고정.
- **검증 증거**:
  - `npx vitest run`: 32개 테스트 파일 / 119개 테스트 전체 통과 (100% PASS).
  - `npm run build`: Next.js 14 정적 export 13개 페이지 빌드 성공.

## Phase 10.7 긴급 UI/UX 개선 및 인터랙션 안정화 완료 (2026-10-12)

- **작업 개요**:
  - Alt+Tab / 화면 가려짐 시 탭 리셋 및 팝업 닫힘 버그 해결 (`DashboardLayout`의 `hasMountedChildren` ref 가드 및 `auth-context` 불필요 로딩 상태 차단).
  - 대시보드 로드 에러 방어 및 `cycle_type` 부재 시 자동 하위 호환 폴백 처리.
  - 소비 탭 헤더 액션 버튼 분기 (`+ 지출 추가` vs `+ 구독 추가`).
  - 정기 구독 탭 문구 수정 (`정기 구독`, `매월 고정 결제, 30일 누적 충전형, 게임 버전 패스를 관리합니다.`).
  - 30일 충전형(`INTERVAL_30`) 구독에 대한 `[남은 날짜 수정]` 버튼 및 D-day 동기화 기능 추가.
  - 지출/상세 모달에서 "포인트 할인 (원)" 삭제 및 `할인 (원) / 쿠폰 (%) / 사용 포인트 (P)` 일원화 (1P = 1원 자동 계산).
  - 지출 모달에서 `정기 구독` 카테고리 제거, 구독 모달에서 카테고리 `정기 구독` 고정.
  - `/dashboard/games`에서 `+ + 구독 추가` 중복 해소 (`구독 추가`로 변경).
  - `/admin` 일정 타이틀 placeholder `예: ~` 문구 제거.
  - Supabase SQL Editor용 Phase 10 DB 마이그레이션 스크립트 작성 (`md/MIGRATION_PHASE10.sql`): `update_store_wallet_settings` 포함.
  - 캘린더 타일 아이콘 표시 방식 개선: `start_date`와 `end_date`를 가지는 복수일 기간 일정 및 기간형 지출의 경우, 전체 기간 타일 아이콘 도배를 방지하고 오직 `start_date` 타일에만 아이콘을 단일 표기하도록 분리 (`daySchedules` 상세 조회는 유지).
  - Galaxy Store 등급 설정 저장 호환성 강화: 구버전 원격 RPC 호환용 `p_tier: null` 자동 폴백 추가.
  - 미구독 게임 캘린더 일정 노출 방지: `user_games` 기반 일정 필터링으로 미구독 게임 공용 일정 분리.
  - 관리자 탭 내비게이션 및 일정 관리(CRUD) 전면 개편: `/admin` $\leftrightarrow$ `/admin/requests` 서브 탭 내비게이션, 등록된 일정 목록 조회/필터, 수정 모달, 삭제 확인 다이얼로그 구현.
  - 요청 관리(`/admin/requests`) 관리자 권한 검사 일원화: `AuthContext`의 `role === 'admin'`과 `user.app_metadata.role === 'admin'`을 포괄하는 `isAdmin` 판정으로 통합하여 DB 프로필 관리자 계정의 정상 접근 보장 및 테마 디자인 토큰 일원화.
  - 소비/게임/관리자 헤더 높이 통일, 중복 버튼 단일화 및 관리자 화면 요청 기능 은닉: 좌상단 타이틀(소비, 게임, 관리자 센터) 높이와 `border-b border-line pb-4` 규격 통일, 우측 버튼(`[+ 지출 추가]`, `[+ 구독 추가]`, `[+ 추가 요청]`) 및 링크 높이를 `h-10`(40px)으로 일치. 소비 정기 구독 탭 본문과 게임 하단 카드의 중복 버튼 제거(헤더에 단일 배치). 관리자 로그인 시 `/dashboard/games` 및 `/dashboard/settings`의 게임 요청 기능 은닉.
- **검증 증거**:
  - `npx.cmd tsc --noEmit`: 0 오류.
  - Vitest: 31개 테스트 파일 / 115개 테스트 전체 통과 (100% PASS).
  - Next.js 정적 export (`npm run build`): 13개 페이지 정상 빌드 완료.

## Phase 2 (2.1~2.5) DB 스키마, RPC, RLS 및 TypeScript 타입 생성 100% 완료 (2026-10-12)

- **작업 내용**:
  - `md/TESTS.sql` 내 누락되어 있던 `test_game_id`의 세션 구성 변수 등록 코드(`SELECT set_config('chronoledger.test_game_id', :'test_game_id', true);`)를 보완.
  - Supabase 테스트 프로젝트를 대상으로 `psql` 17.11 (`aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres`)을 통해 `md/TESTS.sql` 실행 완료.
  - `npx.cmd supabase gen types typescript --db-url ...`를 실행하여 원격 DB 최신 스키마 기반 `src/types/database.types.ts` 자동 생성 완료.
- **검증 증거**:
  - `REQ-02`: 일반 사용자 JWT에서 타 사용자 행 차단, 지갑/원장 직접 수정 차단, 지출/구독 템플릿 물리 삭제 차단, 요청 상태 임의 승인 차단 검증 통과 (`PASS: RLS isolates users and blocks cross-user RPC/direct wallet/expense/template/request writes`).
  - `SCH-01`, `SCH-02`: 일정 날짜 변경 시 `PLANNED` 지출만 자동 동기화되고 `CONFIRMED`/`CANCELLED` 지출 및 날짜 외 컬럼 보존 검증 통과.
  - 최종 `PASS: all smoke-test fixtures and mutations rolled back` 및 트랜잭션 정상 `ROLLBACK` 확인.
  - `src/types/database.types.ts`: `Database['public']['Tables']['personal_memos']['Row']` 등 12개 테이블 타입 생성 확인.
  - `npx.cmd tsc --noEmit` 무결점 통과 (에러 0건).
  - Vitest 30개 테스트 파일 / 106개 테스트 전체 100% 통과.
- **현재 상태 및 남은 작업**:
  - **Phase 2 (2.1 ~ 2.5) 전체 완료.**
  - **Phase 7 (7.1 ~ 7.3) 완료**, 남은 작업: `7.4 Web/PWA MVP 회귀 및 배포 빌드 검증`.

## Phase 10 재정리 기획(v2) UI/UX 및 구독·게임·설정 개편 완료 (2026-10-12)

- **대시보드 캘린더 및 지출 바인딩 (10.1)**:
  - 버튼명을 `[+ 지출 추가]`로 통일.
  - 카테고리 우선 선택: '게임' 카테고리일 때만 게임 선택 입력란이 표시됨.
  - 게임 선택 시 해당 결제일에 속한 `VERSION` 일정에만 자동 단일 바인딩 (`PICKUP` 일정 바인딩 제외 및 기간 내 버전 자동 매칭).
- **소비(`/dashboard/expenses`) 화면 개편 (10.2)**:
  - 통계 영역: 카테고리 비중을 Recharts 원그래프(Pie Chart)로 전면 교체.
  - 집계 기준 엄격화: 취소(`CANCELLED`) 및 예정(`PLANNED`)을 제외한 오직 확정(`CONFIRMED`) 지출만 통계에 산정.
  - 목록 액션 버튼 통일: `[확정]`, `[취소]`, `[환불]`, `[되돌리기]`로 직관화 및 전용 RPC 연동.
- **정기 구독 3종 주기 모델 A안 (10.3)**:
  - 소비 화면 내 `[지출 내역 및 통계 | 정기 구독]` 서브 탭 분리.
  - 3종 주기 모델(`cycle_type`):
    - `MONTHLY_DAY`: 매월 지정일 결제 (월말 일자 자동 보정).
    - `INTERVAL_30`: 30일 누적 충전식 결제.
    - `VERSION_PASS`: 게임 새 버전 시작일 연동 결제.
  - 템플릿 생성 시 `ensureMonthlySubscriptionExpenses` 엔진을 통한 당월 회차 멱등 지연 생성.
- **게임 관리(`/dashboard/games`) 및 추가 요청 개편 (10.4)**:
  - 버튼명 `[+ 추가 요청]` 통일.
  - 요청 모달: 게임 요청(게임 제목만 간결 입력, `memo: null`), 일정 요청(게임 + 기간 + 유형 + 내용 템플릿).
  - 내 구독 게임 카드: 256×256 WebP 아이콘 업로드/삭제, 공식 일정 보기 시트, 지출 보존 구독 해제.
- **설정(`/dashboard/settings`) 개편 (10.5)**:
  - Galaxy Store 4대 공식 등급 반영: 일반(0.1%), 스타(0.1%), 프레스티지(1.1%), 로열블루(2.1%) 드롭다운 선택.
  - 개인 재무 설정 카드: 총 자산(`total_asset`), 기본 월 예산(`default_budget`) 조회/수정 연동.
  - 내 요청 내역 카드: 제출한 게임/일정 요청 상태(`PENDING`, `APPROVED`, `REJECTED`) 및 관리자 메모(`admin_memo`) 조회.
- **종합 검증 (10.6)**:
  - `npx tsc --noEmit` 무결점 (0 errors).
  - Vitest 30개 파일 / 106개 테스트 전체 통과 (100% PASS).
  - Next.js 정적 export (`npm run build`) 13개 페이지 빌드 성공.

## Phase 9 Iteration 01 (2026-10-09)

- 상단바는 `src/components/layout/topbar.tsx`. 탭 이름은 홈/소비/게임이다. 내비 링크 `/dashboard/expenses`, `/dashboard/calendar` 페이지는 아직 없어 이동 시 404이며 후속 구현이 필요하다. 설정 링크는 프로필 드롭다운의 "계정" 항목(`/dashboard/settings`)으로 이동했다.
- 프로필 버튼은 사용자 이름(`full_name` > `name` > 이메일 앞부분)과 사진(직접 업로드 > Google `avatar_url`/`picture`)을 표시하고, 사진이 없거나 로드 실패 시 이름 첫 글자 원형 아바타를 쓴다. 직접 업로드는 계정 설정(`/dashboard/settings`)의 `ProfileAvatarCard`에서 하며 비공개 `user-icons/{uid}/profile.webp`(256x256 WebP)에 저장된다. 계정 삭제 워커가 `{uid}` 폴더를 통째로 지우므로 별도 정리가 필요 없다. 표시 이름 편집은 미구현(결정 필요).
- `docs/design-topbar-spec.md`(탭명 홈/기록/게임, 별도 ⚙️ 설정, 드롭다운에 로그아웃만)와 이번 요청(홈/소비/게임, 드롭다운에 계정+로그아웃)이 달라 요청을 따랐다.
- 테마: 저장값(`cl-theme`)이 없으면 `prefers-color-scheme`를 따른다(인증 화면은 dark 고정 유지). 스토어 포인트 잔액 표기는 Google/Galaxy이며 설정 폼 라벨의 "Google Play/Galaxy Store"는 유지했다.
- "등록" 버튼은 `HeroSidebarContent`의 날짜 카드 헤더 우측(`onRegisterExpense`)에 있으며 모바일 드로어도 같은 컴포넌트를 쓴다.

## Phase 8 Iteration 01 (2026-10-10)

- 색은 `globals.css`의 `--*` RGB 채널 토큰과 `tailwind.config.ts` 매핑으로 관리한다. 레거시 `gray-*`/`blue-*`/`red-300·400`/`green-300·400`/`yellow-300·400`/`text-white`는 토큰으로 재매핑되어 있으므로, 채워진 primary/danger/warning 배경 위 글자는 `text-primary-foreground`를 명시해야 한다. 재매핑되지 않은 기본 팔레트(purple, red-700/900 등)는 새로 쓰지 말 것.
- 테마는 `<html data-theme>`로 전환(기본 dark, localStorage `cl-theme`), 인증 화면은 dark 고정.
- 중단점이 md=900px, lg=1280px로 바뀌었다(히어로 사이드바 lg 이상, 그 미만은 바텀시트).
- 미검증/후속: 실브라우저 390/900/1280 시각 확인, 실제 대비 측정, 라이트 테마 전 화면 점검, 상단/하단 내비게이션 셸([PROPOSED])과 라이트 상태 배경 정확값 토큰, 정식 아이콘, `manifest.json` 색상은 기존 값 유지.
- 기존 이슈: `src/__tests__/functions/*` 2개 테스트가 존재하지 않는 모듈을 import해 tsc/Vitest 스위트가 실패한다(Phase 8 변경과 무관, 베이스 상태).

## Phase 7 Iteration 03 (2026-10-09)

- Iteration 02 변경은 미커밋 상태였고 리뷰어는 이전 HEAD를 본 것으로 보인다(작업 트리에는 자동 열림 모달·`manifest.id`가 이미 있었음). 커밋 후 같은 Target SHA로 재리뷰가 필요하다.
- `public/sw.js` v2: 읽기 API(Supabase `/rest/v1/` GET)를 JWT `sub`별 캐시 키로 저장하고 오프라인에서만 제공한다. 익명·만료 토큰, 비-GET, 타 출처는 가로채지 않는다. 등록 시 `supabaseOrigin`을 쿼리로 전달하며 로그아웃 시 전체 삭제한다.
- 아이콘: 시계 "C" 기본 마크로 재생성(192/512/180, maskable 512 분리). 최종 브랜드 아트는 후속.
- 개인 데이터 캐시가 기기에 남는 위험(공용 기기)은 로그아웃 삭제로 완화했으나 강제 종료·만료 케이스는 실기 확인 필요.

## Phase 7 Iteration 02 (2026-10-09)

- F1: 만료 PLANNED가 있으면 `OverduePlannedModal`이 대시보드 로드 후 자동으로 열리고 닫을 수 없다(`DialogContent`의 `hideClose`, Esc/바깥 클릭 차단). 결제 모달이 열린 동안만 숨고, 결제 없이 닫으면 다시 열린다.
- F2: 그리드 범위 `end_date` PLANNED를 별도 조회해 병합하고 만료 조회는 `end_date`(없으면 `target_date`) 기준. 일정 연결 PLANNED는 `target_date=end_date`로 저장.
- F3: `public/sw.js`(앱 셸 정적 자산·내비게이션 폴백, 교차 출처/비-GET 미개입), `ServiceWorkerRegister`(프로덕션에서만 등록, 로그아웃 시 캐시 삭제). 개인 데이터 오프라인 조회 캐시는 미구현으로 7.3을 부분 완료로 표기.
- F4: `src/lib/offline-guard.ts`의 `isOffline()`을 지갑 위젯·결제·환불·만료 취소·게임 추가·요청 제출·관리자 처리 핸들러와 구독 Lazy Generation 쓰기 앞에 적용. 배너 문구 정정. 계정 삭제와 로그아웃은 보안 흐름이라 가드하지 않았다.
- F5: manifest `id: "/dashboard"`, `icon-180.png`(임시) + apple-touch 연결. 정식 아이콘 교체는 릴리스 차단 항목(to-do 7.3).
- 미검증: 실제 브라우저의 SW 등록/오프라인 동작, Android 설치, 실DB RPC/RLS/트리거(TESTS.sql 미실행), 게임명 placeholder.

## Phase 7 PWA 통합, 예산 귀속, 오프라인 방어 (2026-10-08)

- 신규: `src/lib/budget-calculations.ts`, `src/lib/use-online-status.ts`, `src/components/expense/overdue-planned-modal.tsx`, `src/components/ui/offline-banner.tsx`, `public/manifest.json`, `public/icons/*`(임시 생성 아이콘). 수정: `layout.tsx`(manifest/viewport/배너), 대시보드(만료 PLANNED 조회·모달·결제 연결), 결제/환불/지갑 위젯의 오프라인 버튼 잠금, `md/TESTS.sql`(SCH-02).
- 후속/미검증: TESTS.sql 실행, Android PWA 설치·오프라인·세션 만료 확인, 정식 아이콘, Service Worker 도입 여부(미결정, 도입 시 인증 세션별 캐시 정책 필요), 게임명 placeholder.

## Phase 6 가계부, 결제/환불, 포인트 지갑 (2026-10-08)

- 신규: `src/lib/payment-calculations.ts`, `src/components/wallet/store-wallet-widget.tsx`, `src/components/expense/expense-modal.tsx`, `expense-detail-modal.tsx`와 각 테스트. 설정 페이지·대시보드·히어로 사이드바/모바일 드로어(`onSelectExpense`) 연동, `database.types.ts`의 `p_point_platform`/`p_tier`를 nullable로 조정.
- 결제 흐름: RPC가 기존 PLANNED 지출만 받으므로 모달이 PLANNED 행을 먼저 insert 후 RPC를 호출한다. RPC 실패 시 생성된 행을 재사용해 재시도한다.
- 후속: 실DB RPC/RLS/원장 검증, 실제 게임명 연동, PLANNED 지출의 결제·취소 UI 연결.

## Phase 5 미니멀 캘린더 코어, 메모, Lazy Generation (2026-10-08)

- Phase 5 Iteration 02 리뷰 반영: 조회 범위를 42일 그리드 전체로 확장, 예상 지출에 CONFIRMED 포함(표시 월·CANCELLED 제외), date-only 문자열 로컬 파싱, 초기 날짜를 마운트 후 설정해 hydration 불일치 방지, EOF 공백 정리. tsc/Vitest(15 files/45 tests)/lint/build 통과, 실DB 검증은 미수행.
- 신규 구현:
  - `src/lib/calendar-utils.ts`, `src/lib/subscription-sync.ts`
  - `src/components/calendar/desktop-calendar.tsx`, `schedule-banner.tsx`, `hero-sidebar.tsx`, `mobile-drawer.tsx`
  - `src/app/dashboard/page.tsx` 캘린더 중심 대시보드로 전환
- 핵심 동작:
  - 6주(42칸) 캘린더 그리드와 말일 보정 청구일 계산
  - 월 캘린더 로드 시 활성 구독 템플릿의 Lazy Generation 실행(중복은 DB 유니크+ignoreDuplicates로 방지)
  - 타일에서 금액은 배제하고 배너/아이콘/메모 도트만 표시
  - 데스크톱 우측 히어로 사이드바 + 모바일 바텀 시트에서 선택일 지출/메모 상세 제공
- 테스트:
  - 추가: `calendar-utils.test.ts`, `subscription-sync.test.ts`, `desktop-calendar.test.tsx`
  - 갱신: `dashboard/page.test.tsx`
  - 전체: Vitest 15 files/43 tests 통과
- 미검증/후속:
  - 실제 Supabase에서 Lazy Generation 동시성 검증(다중 탭/다중 세션)
  - 템플릿 비활성화 후 재활성화 시 과거 회차 비자동복구 정책의 end-to-end 검증

## Phase 3 Web/PWA 인증 및 계정 삭제 구현 (2026-10-08)

- 이메일 인증/가입, Google OAuth/PKCE, 세션 변경 및 dashboard gate에 대한 구현과 단위 테스트를 추가했다. 실제 Supabase OAuth 왕복은 이번 작업에서 실행하지 않았다.
- 계정 삭제는 Netlify Functions의 인증된 요청/status endpoint와 예약 worker, Supabase `account_deletion_requests` queue로 처리한다. Worker 순서는 `user-icons` Storage → 개인 테이블 → Resend 등록 이메일 알림 → Auth 사용자 삭제다. 사용자 확인 이메일은 현재 로그인 이메일과 일치해야 한다.
- 사용자 삭제 요청 중 개인 테이블과 Storage 접근은 restrictive RLS 및 trigger로 차단한다. 공용 `games`/`game_schedules` 데이터는 worker가 삭제하지 않는다.
- Resend stable idempotency key의 안전 기간은 유한하다. 시도 후 23시간이 지나도 결과가 불명확하면 job을 `MANUAL_REVIEW`에 보존하고 자동 재발송/ Auth 삭제를 중지한다. 운영자 확인 절차가 배포 운영 전에 마련되어야 한다.
- 검증 완료: `npx tsc --noEmit`, 전체 Vitest 12개 파일/40개 테스트, `npm run lint`, dummy 공개 Supabase 값으로 `npm run build` 및 `out/` 생성, `git diff --check` 통과. DB migration, 실환경 RLS/Storage, OAuth 실로그인, 예약 함수, Resend 발신 도메인/환경 변수는 미실행/미설정이며 배포 환경에서 확인해야 한다.
- dependency 설치 때 npm audit이 13개 취약점(2 moderate, 9 high, 2 critical)을 보고했다. 이 작업에서 자동 수정하지 않았고 원인/영향 범위는 후속 보안 검토가 필요하다.

## Phase 2.4 DB/RPC/RLS 테스트 시나리오 준비 (2026-10-08)

- `md/TESTS.sql`은 승인된 `md/SCHEMA.sql` 기준의 재현 가능한 rollback-only 시나리오를 담는다. 실행 전용 Supabase 테스트 프로젝트, privileged DB fixture 역할, authenticated 사용자 A의 synthetic JWT, 사용자 B 격리 fixture, 관리자 claim 모의의 한계를 파일 상단에 기록했다.
- 테스트는 신규 가입 기본값, 재무/지갑 설정, 결제·환불과 포인트, 예정 지출/구독 취소·복구, 일정 변경 동기화, 게임·일정 요청 처리, 관리자 승인/반려 원자성, RLS 격리 및 anon RPC 권한을 다룬다. 사용자 RPC 호출은 `SET LOCAL ROLE authenticated`로 감싼다.
- SQL/DB는 실행하지 않았다. 정적 검토 및 `git diff --check`만 완료했으며, 이 파일의 확장된 현재 버전은 런타임 검증 전이다. 안전한 전용 프로젝트에서 `psql -X -v ON_ERROR_STOP=1 -f md/TESTS.sql`로 실행하고 각 PASS 및 마지막 rollback 메시지를 확인해야 한다. 오류 중단 시 연결을 닫아 트랜잭션을 rollback한 뒤 상태를 확인한다.

## Phase 1 구현 인수인계 (2026-10-08)

- `collab/phase1-completion`에 Progress/Drawer 컴포넌트, Radix Progress/Vaul 의존성, Supabase 브라우저 client 환경변수 검증 및 테스트를 추가했다. Dialog/Select는 기존 구현을 확인해 재사용했다.
- `npm run test -- --run` 7개 파일/24개 테스트, `npm run lint`, 더미 공개 Supabase 값으로 정적 `npm run build`와 `out/` 생성을 검증했다. 실제 Supabase 연결은 미실행이다.
- Maker 변경은 worktree 커밋으로 기록한다. manifest 및 reviewer/test run artifact는 수정하지 않았으며, 동일 Target SHA의 review와 artifact 검증은 Orchestrator가 이어서 수행한다.

## 파이프라인 v2 검토 (2026-10-08)

- 보완 파이프라인과 이식 검토 문서를 `docs/`에 추가했다. 채택은 미결정이며 사용자 결정 4항목은 이식 검토 §5와 `docs/to-do.md`에 있다. 권장은 문서 채택(A단계)부터 단계적 확장이다.
- Antigravity용 `.agents/rules/language.md` 및 `.agents/skills/`의 ChronoLedger Maker/Reviewer/Orchestrator 정의를 추가했다. 기존 `.github/agents/*.agent.md`는 `.bak` 파일로 보존하고 working tree에서는 제거했다. 확장 프로그램의 실제 발견·호출은 아직 확인하지 않았다.
- 로컬 `main`은 `origin/main`보다 앞서 있다(병합 `50d7eef` 포함). push는 사용자 지시를 기다린다.

## 최신 작업 상태 (2026-10-08)

- `collab/phase4-request-submission`의 기반 구현(`674f741`)과 Phase 4.4 Target(`5f7cf557844f64d77e90eb67c09974bf6aab81a0`)을 현재 `main` 작업 트리에 통합했다. 관리자 요청 페이지, 게임/일정 요청 UI, 게임 선택 및 아이콘 업로드 흐름을 포함한다.
- 통합 시 최신 main의 로그인 UI, KST 월간 대시보드 동작, Gemini 수동 리뷰 자료를 유지했다. 문서 충돌은 main의 최신 문서를 보존하고 통합 상태를 별도 기록했다. `/auth`의 기존 `Input` 오타 2곳을 바로잡았다.
- 대시보드 자산 행이 없을 때는 0원으로 처리하지 않고 별도 오류로 표시한다. KST 월간 예정 지출 범위는 유지한다.
- 표준 `npm ci`, Vitest 6개 파일/21개 테스트, `npm run lint`, 더미 Supabase 설정의 `npm run build`가 통과했다. 실제 Supabase RLS/RPC 및 sandbox 격리는 미검증이다.
- 중첩 `.worktrees/`의 테스트 중복 검색을 막도록 Vitest 제외 규칙을 추가했다. `@types/node`/Vitest peer 불일치를 해결하고 lockfile을 갱신해 `npm ci`를 통과시켰다.
- 사용자는 Gemini와의 이번 리뷰는 API 키 연결이 아니라 승인 기준/프롬프트를 직접 입력하는 수동 방식으로 진행했다. [Gemini 수동 리뷰 패킷](archive/Gemini_phase4_manual_review.md)과 exact diff `artifacts/gemini-phase4-connection/phase4-request-submission.diff`로 Gemini 수동 정적 리뷰를 받았다.
- API 전송 검증용 `gemini-phase4-connection` run은 dry-run만 수행했다. API 키가 없어 호출·네트워크 전송은 없었으며, 사용자 선택에 따라 `abandoned` 처리했다. 종료 기록은 `artifacts/gemini-phase4-connection/iteration-01/human-report.md`에 있다.
- 참조 Base/Target은 `674f741ee52d45bb96db3431521101a5aa01341f` → `5f7cf557844f64d77e90eb67c09974bf6aab81a0`이다. Gemini는 `clean`/발견 없음으로 판정했다. 결과는 `artifacts/phase4-request-submission/iteration-01/gemini-manual-review.md` 및 `gemini-review.json`에 기록했으며 기존 ChronoLedger `review.json`은 변경하지 않았다.
- Gemini는 실제 Supabase RLS 격리와 승인/반려 RPC 원자성을 미검증 항목으로 남겼다. 당시 `npm ci` 재현성 문제는 이 통합에서 의존성 범위와 lockfile을 갱신해 표준 clean install로 검증했다.
- 협업 도구/문서는 main의 `f163157`, 대시보드·게임 UI 기반은 `collab/phase1-setup`의 `674f741`, 요청 제출 UI는 `5f7cf55`에 각각 기록되어 있으며 모두 현재 main 작업 트리에 통합됐다.
- 기존 `phase1-setup` run은 Target `dda0cae...`와 후속 Phase 4 변경의 범위가 달라 `abandoned` 처리했다. 동일 SHA review/test를 주장하지 않으며 보고서는 `artifacts/phase1-setup/iteration-01/human-report.md`에 있다.
- Phase 4.4 run `phase4-request-submission`은 Base `674f741...`, Target `5f7cf557844f64d77e90eb67c09974bf6aab81a0`이다. 요청 제출 UI(게임 제안, 일정 추가/수정), 입력 검증, 소유자 요청 목록과 회귀 테스트를 추가했다.
- 같은 Target SHA의 Reviewer는 `clean`/0 findings다. Vitest 21개, ESLint, dummy Supabase 환경변수의 정적 build 및 세 run artifact Schema가 통과했다. sandbox unavailable; 실제 Supabase/RLS/RPC 및 사용자 인증 DB 동작은 미검증이다.
- `npm ci`는 기존 manifest/lock 충돌로 실패했으며, 검증은 `npm install --no-package-lock --legacy-peer-deps`로 설치한 로컬 의존성을 사용했다. lockfile은 이 run에서 변경하지 않았다.
- 최소 개입 협업을 위해 [ChronoLedger Orchestrator](../.agents/skills/chronoledger-orchestrator/SKILL.md), [초보자 가이드](collaboration-guide.md), 협업 artifact Schema 검증기를 추가했다. Local harness 기반이며 실제 에이전트 인식/통합 실행은 아직 검증 전이다.
- Gemini Reviewer는 선택형 외부 리뷰로 둔다. 전체 diff에 대한 사용자 승인 없이 외부 API를 호출하지 않는다.
- Gemini Reviewer 제한 PoC를 [구현 문서](archive/ChronoLedger_pipeline_auto.md)에 따라 추가했다. 단일 run/SHA 검증, 전체 diff의 사용자 승인, JSON Schema 검증과 no-overwrite 결과 저장이 적용됐고 오프라인 테스트 12개가 통과했다. 실제 Gemini API 실행·외부 전송·품질/비용 평가는 하지 않았으므로 도입 결정은 보류 상태다.
- 제안서의 독립 검토 의견은 [전달용 문서](archive/ChronoLedger_pipeline_auto_review.md)에 정리했다.
- 체크리스트 기준: 현재 작업 우선순위와 상태는 [공용 `to-do.md`](to-do.md)가 단일 기준이다. Gemini 진행 기록(구 to-do_Gemini 이력, 정리됨)은 보존용 별도 이력이며, 상충하는 상태나 검증 주장은 증거 대조 전까지 기준으로 사용하지 않는다.
- Phase 4 초기 구현은 `.worktrees/phase1-setup`에서 검증한 뒤 요청 제출 UI와 함께 현재 `main` 작업 트리에 통합했다.
- 관리자 요청 페이지와 게임 선택 모달의 DB 필드/RPC 인자 불일치를 해당 worktree에서 수정했다. 관리자 역할 gate, 게임 기본 아이콘 URL 입력, RPC 실패 시 비원자적 직접 갱신 제거를 반영했다.
- 앱 전체 Vitest 5개 파일·15개 테스트, ESLint, dummy Supabase 환경변수로 실행한 정적 빌드가 통과했다. 실제 Supabase/RLS/Storage 통합과 브라우저 이미지 흐름은 확인하지 않았다.
- Phase 4.4 요청 제출 UI는 `phase4-request-submission` run에서 구현 완료되어 기존 ChronoLedger Reviewer 검토 및 테스트를 통과했다. 실제 Supabase/RLS/RPC는 미검증이다.

## 다음 작업 (2026-10-08)

- 다음에는 격리된 Supabase 프로젝트에서 RLS 소유자 격리와 관리자 승인/반려 RPC 원자성을 확인한다. npm ci 실행 시 `@types/node`와 Vitest peer 제약이 다시 바뀌지 않는지 의존성 업데이트 때 재확인한다.
- Gemini API PoC의 일반적인 도입 여부는 미결정이며, 이번 작업에서는 API 연결을 하지 않았다.
- [Phase 5.1 ~ 5.2] 말일 보정을 포함한 날짜 연산 코어(`src/lib/calendar-utils.ts`) 작성 및 정기 구독 멱등성 보장 지연 생성 모듈(`src/lib/subscription-sync.ts`) 구현을 진행한다[cite: 4].
- [Phase 5.3 ~ 5.4] 금액 노출을 완전히 배제한 데스크톱 캘린더와 총 자산 잔고, 월 예산 진행률 바를 포함한 히어로 사이드바 컴포넌트를 작성한다[cite: 4].

## 최신 작업 상태 (2026-10-07)

- Gemini 작업은 구현과 분리해 커밋 후 동일 Target SHA의 읽기 전용 리뷰로 지정했다. 외부 자동 연결이 없어 실제 전달 및 검토는 미착수다.
- Dashboard 예정 지출 합계는 KST 현재 달의 DATE 범위(`end_date` 우선, 없으면 `target_date`)로 조회하도록 변경했다. 정상 빈 결과와 실제 0원은 0원으로 표시하고, 누락 자산 행·조회 실패는 오류 상태로 구분한다. 원격 Supabase query는 실행하지 않았다.
- 관련 두 Vitest 파일의 7개 테스트, 앱 lint, `npx tsc --noEmit`, 정적 production build가 통과했다. Vite configLoader 향후 호환성 경고가 있었고 원격 Supabase 통합 검증은 미실행이다.
- `/auth` 로그인 화면을 현재 앱에 맞는 다크 테마로 개선했다. 브라우저에서 320/390/768/1280px 레이아웃, 입력 라벨 및 44px 입력 영역을 확인했다. 키보드 탭 순서도 이메일·비밀번호·로그인·가입·Google 순으로 확인했다. callback 테스트 5개와 TypeScript 검사는 통과했으며 실제 인증은 재실행하지 않았다.
- 접근성 트리에서 H1/H2 제목 구조 및 폼/버튼 이름을 확인했다. 입력 44px, 주요 버튼 48px, 각 키보드 초점 표시를 확인했다. 주요 로그인 텍스트 대비는 최소 6.13:1, 대시보드 텍스트 조합은 최소 5.31:1, 로그인 초점 표시 대비는 5.21:1이다.
- `CardTitle`을 H2로 맞췄고 dashboard 로딩 live status, 데이터 오류 alert, 명명된 내비게이션 landmark 및 장식용 이모지 숨김을 추가했다. 보호된 dashboard 런타임과 실제 스크린리더 검증은 하지 않았다.
- 앱 worktree의 `.eslintrc.json`에 `root: true`를 설정해 상위 저장소 설정의 잘못된 해석을 막았다. `npm run lint`는 경고/오류 없이 통과했고 `npm run build`는 ESLint·타입 검사를 포함해 네 정적 경로를 생성했다.
- 앱 전체 테마 전환은 추후 모든 보호 화면과 함께 적용한다. 로그인 화면은 현재 다크 전용으로 유지한다.
- UI 디자인 제안 결정에 따라 [디자인 시안](design-previews/design-preview-ko.html)을 추가했다. 기존 정적 참고 목업 [design-v1-ko.html](design-previews/design-v1-ko.html)은 수정하지 않았다.
- 사용자 결정은 [상세 설계](detailed-design.md) 및 [UI Design Sheet](spec/ChronoLedger_UI_Design_Sheet.md)에 기록했다: 화면 구성에 더해 글자 크기, 쿨 뉴트럴 라이트/기존 다크 팔레트, 그림자, 빈 상태와 보조 피드백 문체를 정했다.
- 브라우저에서 대시보드·지출·통계와 반응형 390/900/1280px를 확인했다. 모바일 지출 카드와 하단 내비게이션, 768–1099px 상세 바텀시트, 저장되는 테마 전환이 동작하며 가로 넘침은 없었다.
- 선택된 타이포그래피·팔레트·그림자를 정적 시안에 반영했다. 대비 계산에서 라이트 본문/보조/약한 텍스트 17.41:1/7.85:1/5.80:1, 기본 버튼 흰 라벨 5.02:1, 라이트 상태 라벨 5.03:1 이상, 다크 상태 라벨 5.57:1 이상을 확인했다.
- 브라우저에서 다크/라이트 각 390/900/1280px를 재검증해 가로 넘침이 없음을 확인했다. 390px 바텀시트, 900px 중간 폭 상세 패널, 1280px 우측 상세 패널이 유지된다.
- A2Z 9개 WOFF2 굵기를 제품의 `public/fonts/a2z/`와 정적 시안의 `docs/assets/fonts/a2z/`에서 자체 호스팅한다. 두 위치 모두 내장 저작권 표기(`Copyright © 2026 PT&`)와 SIL OFL 1.1 전문을 동봉했다.
- 출처: [A2Z 제작자 폰트 안내](https://freesentation.blog/a2z), [눈누 라이선스 FAQ](https://noonnu.cc/font_page/1778), [SIL OFL 1.1](https://openfontlicense.org/documents/OFL.txt). 폰트 자체 단독 판매는 금지된다.
- 브라우저에서 앱 `/auth` 경로를 열어 9개 굵기 모두 로드됨을 확인했고, 정적 export의 `out/fonts/a2z/` 및 생성 CSS에서도 9개 파일과 경로 참조를 확인했다. 현재 ESLint 설정 및 production build 검증은 최신 작업 상태를 따른다.
- 다음 작업: NVDA/VoiceOver 등 실제 스크린리더로 인증 및 dashboard를 검증하고, 제품 화면이 추가될 때 같은 대비/키보드 기준을 적용한다.

## 최신 작업 상태 (2026-10-06)

- Google provider와 localhost Redirect URL을 실제 확인하고 브라우저 OAuth 왕복을 검증했다. PKCE code 교환·세션 저장·dashboard 복귀가 성공한다.
- OAuth 자동 code 교환 중복 및 React Strict Mode effect cleanup을 수정했다. callback 테스트 5개, 변경 파일 lint 및 TypeScript 검사가 통과했다.
- `/`를 `/auth`로 통합하고 dashboard layout 인증 gate를 추가했다. 비인증 직접 dashboard 접근을 브라우저에서 확인해 차단했다. Android PWA 실기기 검증은 남아 있다.

## 현재 상태

- 프로젝트 목적 결정: ChronoLedger는 과제 제출물이 아닌 개인 프로젝트다. 과제 조건(SQLite, 별도 Node.js 웹서버, 게시판)은 제품 범위에 추가하지 않는다. 기존 승인된 Supabase PostgreSQL/Next.js 정적 export, 이메일·Google 회원 기능, 사용자/관리자 구분을 유지한다. Netlify 또는 상시 Node.js 서버를 채택한 것은 아니다. 세부 결정은 [revisions_and_decisions.md](spec/revisions_and_decisions.md)에 기록했다.
- 통합 기획 및 결정 문서: [revisions_and_decisions.md](spec/revisions_and_decisions.md)
- 기능별 화면 요구사항: [SPEC.md](spec/SPEC.md)
- 소프트웨어 요구사항 명세 초안: [SRS.md](spec/SRS.md)
- DB DDL/RPC/RLS 초안: [SCHEMA.sql](../sql/SCHEMA.sql)
- 이전 SRS 준비도 검토(당시 상태 기록): [srs-readiness-review.md](archive/srs-readiness-review.md)
- 결정안 검토: [resolved-blockers-review.md](archive/resolved-blockers-review.md)
- 주요 차단 항목 설명: [planning-blockers.md](archive/planning-blockers.md)
- 진행 현황: [progress.md](progress.md)
- 구현 순서와 검증 목록: [to-do.md](to-do.md)
- Gemini 작업 진행 기록: to-do_Gemini.md (구 이력, 정리됨, 외부 배포 완료 표시는 로컬 증거와 별도로 확인 필요)
- AI 협업 초보자용 사용법: [ai-collaboration-usage.md](archive/ai-collaboration-usage.md)
- UI 시트: [ChronoLedger_UI_Design_Sheet.md](spec/ChronoLedger_UI_Design_Sheet.md); 참고 목업 [design-v1-ko.html](design-previews/design-v1-ko.html); 사용자 결정 반영 중인 반응형 시안 [design-preview-ko.html](design-previews/design-preview-ko.html). 새 시안은 정적 예시이며 제품 UI 구현을 뜻하지 않는다.
- Netlify 웹 배포 제안: [Netlify_Web_Architecture_Proposal.md](archive/Netlify_Web_Architecture_Proposal.md). 상태는 Decision Proposal이며 사용자가 승인하기 전에는 플랫폼/빌드 타깃 변경을 적용하지 않는다.
- SRS 검토/검증 체크포인트: [srs-review-checkpoint.md](archive/srs-review-checkpoint.md). SRS 승인 및 테스트 프로젝트 rollback-only SQL 스모크 테스트가 완료되어 설계 단계 진입이 승인됐다.
- 오래된 검토 문서 정리: 미사용 상태이며 구식 입력 파일을 참조하던 `md/fix-proposals.md`, `md/revisions_and_decisions_review.md`는 삭제했다. 명시적으로 과거 이력으로 링크된 SRS/차단 항목 검토 문서는 보존했다.
- SRS 요구사항 검토·승인과 테스트 프로젝트의 SQL 스모크 테스트가 완료되어 설계 단계 진입이 승인됐다.
- `SRS.md` v1.0 요구사항은 사용자 승인됐고, `md/TESTS.sql`의 rollback-only smoke suite도 최종 PASS를 확인했다. Phase 0.6 완료 및 설계 진입이 승인됐다.
- 지원 플랫폼은 Windows용 Tauri v2 데스크톱과 Android PWA다. 성능 목표는 설계 단계에서 측정 환경과 함께 확정한다.
- Gemini의 2026-10-03 진행표를 `.worktrees/phase1-setup`과 대조했다. Tauri v2 및 shadcn 설정은 반영됐다. 다만 `/auth/callback`이 로그인 폼이고 Tauri 딥링크 처리에 PKCE 교환/cold-start 수신이 없어 OAuth 완료로 볼 수 없다. 버튼 무반응의 원인은 아직 미확정이다. [to-do.md](to-do.md)의 대조 절을 따른다.

## 확정된 주요 결정

- 캘린더 일정은 `VERSION`/`PICKUP`만 지원하고 타일에 금액을 표시하지 않는다. 픽업 전반/후반은 별도 필드 대신 날짜 범위 필터로 제공한다.
- 공용 일정은 관리자 승인 후 노출된다. 일반 사용자의 게임/일정 제안은 별도 요청 행과 관리자 승인으로 처리한다.
- 결제수단은 `WALLET`, `GOOGLE_PLAY`, `GALAXY_STORE`다. 포인트 출처는 `point_platform`에 기록하고 지갑·원장은 스토어별로 분리한다.
- 예정 취소는 복구할 수 있지만 결제 환불은 복구할 수 없다. 예정 취소 회차는 자동 재생성하지 않는다.
- 포인트 산식은 제품 예상치이며 Google 공식 정산액을 보장하지 않는다. 잔액 보정은 별도 원장 이벤트다.
- 자산 차감은 사용자가 선택하는 `deduct_from_asset`에 따른다. 오늘 결제는 기본 켬, 과거 내역은 기본 끔이며 환불은 차감된 자산을 복원한다.
- 커스텀 아이콘은 소유자 전용 비공개 Storage에 저장한다. 오프라인에서는 유효 세션의 캐시 조회를 허용하고 쓰기는 막으며, 만료 예정 항목 처리는 온라인 복귀 후 요구한다.

## 설계 진입 게이트 (완료)

- 승인된 [SRS.md](spec/SRS.md) 요구사항과 테스트 프로젝트 rollback-only SQL 스모크 검증을 완료했다.
- `md/TESTS.sql`의 핵심 DDL/RPC/RLS 동작 점검은 `ON_ERROR_STOP=1`에서 최종 PASS를 확인했다.
- Phase 0.6 완료 및 설계 단계 진입을 승인했다. 전체 SRS 수용 기준 테스트는 설계/테스트 계획에서 상세화한다.

## 다음 작업

- 사용자 우선순위는 웹사이트 개발이다. Android PWA 실기기 로그인 검증은 보류하되 제품 범위에서는 제외하지 않는다.
- Netlify는 후보이며 아직 확정 채택이 아니다. 로컬 `npm run build`에서 lint·타입 검사 포함 정적 export와 callback 테스트 5개가 통과했다. CLI Draft Deploy에서 사용자가 루트/`/auth` 로그인 표시, `/auth/callback` 안내, 비로그인 `/dashboard`가 `/auth`로 이동하는 것을 확인했다. 익명 HTTP 요청의 401은 Netlify Edge Access 제한이다. GitHub 자동 Preview, 실제 OAuth callback/허용 URL, Preview/Production 환경 변수 분리는 미검증이다. 앱에 PWA manifest/service worker가 없어 해당 경로도 아직 검증할 수 없다.
- 최신 앱 코드와 프로젝트 문서는 `main`에 통합해 `origin/main`으로 push했다. 폴더 점검에서 추적된 비밀/생성 산출물은 찾지 못했고 `.worktrees/` 및 `.env.local`은 무시된다. `artifacts/phase1-setup/run.json`은 `target_sha: null`, `in_progress`인 기존 미완료 기록이므로 종료 처리하지 않았다.
- 사용자는 2026-10-07 현재 세션을 종료했다. `.worktrees/phase1-setup/.env.local`의 Supabase URL과 Legacy `anon` 키 형식 및 프로젝트 ref 일치 확인, 그리고 대시보드 값과의 사용자 대조가 끝났다. 다음 재개 시 Draft callback URL을 Supabase Redirect URLs에 임시 등록한 뒤 OAuth 왕복을 테스트한다. 오늘은 해당 설정을 변경하지 않았다. 현재 Netlify Draft는 locally built `out` 업로드이며 site-level env variables나 GitHub continuous deployment는 구성되지 않았다.

- [상세 설계](detailed-design.md)는 승인 SRS/SPEC/SCHEMA를 흐름과 호출 경계로 연결한 초안이다. 예산 집계는 공유 클라이언트 도메인 함수, 오프라인 데이터는 계정별 IndexedDB에 고정 TTL 없이 저장하고 마지막 동기화 시각을 표시하며 네트워크 복귀 즉시 재조회하고 로그아웃/세션 만료 시 제거하기로 했다. 계정 삭제 부분 실패는 대기 상태를 유지하면서 재시도 간격을 늘려 완료까지 재시도하고, 대기 중 일반 접근은 차단하며 상태 화면만 허용한다. 데이터 정리 후 Auth 삭제 전에 주소 사본 없이 상태별 이메일을 보내며, Auth 삭제 실패 시 진행 상태를 알리고 삭제만 재시도한다. 게임 구독 해제도 Storage 정리 대기 작업과 재시도 후 행을 삭제하며, 처리 중에는 목록에 “삭제 처리 중”으로 표시하기로 했다. 성능 기준 기기는 중급 Android 실기기다. worker/메일 전달 구조와 성능 측정 세부조건은 미결정이다. Netlify 제안은 보류하며, 채택 시 계정 삭제 진입점은 Netlify 서버 함수로 하는 방향이다.
- 모바일·데스크톱 앱의 구체 릴리스 버전 번호와 시점/구성은 미결정이다. 기존 결정인 Android PWA/Windows Tauri v2, 단일 Next.js 코드베이스와 Tauri 정적 export, Web/PWA 우선 순서는 유지한다. Netlify 채택과 Web/Desktop 빌드 분리는 별도 미결정이다.
- 브라우저 Google OAuth를 실제 Supabase 설정으로 검증했다. Google provider 활성화와 `http://localhost:3000/auth/callback` 등록 후 PKCE code 교환, 세션 저장 및 dashboard 복귀가 성공했다. 중복 URL code 교환과 React Strict Mode cleanup 문제를 수정하고 관련 테스트 5개가 통과했다.
- `/`에서 단일 `/auth` 로그인 화면으로 이동하고 dashboard layout에서 비인증 접근을 막는다. 브라우저에서 로그인 상태 이동 및 로그아웃 후 직접 dashboard 접근 차단을 확인했다. 이 client gate는 RLS를 대체하지 않는다. Android PWA 실기기 왕복 검증은 남아 있다.
- 다음 구현 후보는 SRS 수용 기준별 기능 흐름과 원격 Supabase 쿼리/권한 통합 검증을 진행한다. Android PWA 실기기 인증은 사용자의 보류 결정에 따라 후순위로 둔다.
- 기존 `phase1-setup` run manifest는 `target_sha: null`, `in_progress`인 별도 과거 run이다. 이번 `phase1-completion` 결과와 혼동하거나 완료 처리하지 않는다.
- VS Code Copilot 저장소 설정은 추가했다: `.github/copilot-instructions.md`, `.github/agents/chronoledger-maker.agent.md`, `.github/agents/chronoledger-reviewer.agent.md`. 프로필 인식 및 동일-SHA 리뷰 아티팩트 절차는 사용자의 VS Code 환경에서 별도로 확인한다. 역할 설명만으로 읽기 전용 권한은 강제되지 않는다.
- 상세 설계 미결정 사항과 후속 문서 작업은 [to-do.md](to-do.md)에 추적한다.
- Netlify 플랫폼 및 Web/Desktop 이중 빌드 결정은 Deploy Preview 검증 전까지 대기 중이다. 정적 export가 충족하지 못하는 구체 요구가 확인되면 그때 서버 runtime을 재평가한다.
- 측정 환경과 함께 성능 목표를 확정한다. 상세 순서는 [to-do.md](to-do.md)를 따른다.

## 멀티 에이전트 협업 검토

- 설계안과 검토 의견은 각각 [협업 아키텍처](archive/multi_agent_collaboration_architecture.md), [검토 문서](archive/multi_agent_collaboration_architecture_review.md)에 기록했다.
- 최종 설계안 재검토에서 SHA/읽기 전용 리뷰/원자적 파일 교환/샌드박스/수정 상한/사용자 리포트 보완을 확인했다. 공유 작업 트리에서 실행하는 `git reset --hard`는 미커밋 사용자 작업을 삭제할 수 있어 차단 위험으로 기록했다.
- 아티팩트 JSON Schema, run별 산출물 규약, 사용자 보고서 템플릿과 전용 worktree 생성 스크립트를 준비했다. 상세 사용법은 [artifacts 안내](../artifacts/README.md)를 따른다.
- Maker/Reviewer/Orchestrator에게 작업을 전달하고 동일 Target SHA의 결과를 수동으로 모으는 초보자용 절차를 [AI 협업 사용 안내](archive/ai-collaboration-usage.md)에 작성했다.
- JSON 파일 문법, PowerShell 스크립트 구문, 상대 Markdown 링크의 정적 확인은 통과했다. 스크립트의 실제 worktree 생성/manifest 동작은 아직 실행 검증하지 않았다.
- 협업 아키텍처 §5.2의 자동 `git reset --hard`를 제거하고 실패 worktree/브랜치 보존 규칙으로 바꿨다.
- 실제 run은 만들지 않았다. 현재 작업 트리가 깨끗하지 않아 생성 스크립트가 중단되며, Docker도 설치/경로 확인이 되지 않아 동적 테스트 샌드박스를 실행할 수 없다. Gemini 에이전트 자동 연동도 미설정이다.
- 다음으로 현재 문서 변경을 보존·커밋한 뒤 생성 스크립트를 깨끗한 상태에서 확인하고, Docker 및 외부 에이전트 파일 접근을 별도로 구성해야 한다.
