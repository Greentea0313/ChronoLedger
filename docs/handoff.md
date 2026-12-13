# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r146-usage-analytics` *(`R146` 사용자 행동(화면·탭·버튼·체류 시간) 사용 통계 수집 구현 🐳)* · **Orchestrator**: Claude Sonnet `Medium` *(프로젝트 스레드, 2026-12-10 등록)*

- **워크트리·브랜치**: 별도 워크트리·`run.json` 없음(클라우드 등록, `New-CollaborationRun.ps1` 미실행). 각 Maker Step은 `collaboration.md` §5.1에 따라 `claude/*` 브랜치·PR로 진행하고 이 행 비고에 스레드 제목·PR 링크를 적음. 로컬 도구가 맡는 Step(Codex)은 PR 브랜치를 `git fetch origin <브랜치>`로 받아 읽음.
- **명세**: [`docs/r146-usage-analytics-spec.md`](r146-usage-analytics-spec.md) §4~§9(구현 순서)·§10(`146-1`~, 인수 기준)·부록 B(`CREV-001`~`008`). 명세 [PR 11](https://github.com/Greentea0313/ChronoLedger/pull/11) 병합 완료(Base = 병합 후 `main`).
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

#### 🧩 Run: `r146-spec-review` *(`R146` 사용자 행동(화면·탭·버튼) 사용 통계 수집 명세 검토)* · **Orchestrator**: Claude Opus `High` *(프로젝트 스레드, 2026-12-10 등록)*

- **배경**: 사용자가 명세 PR에 Opus 독립 리뷰와 함께 Carbon 검토를 받기로 선택함(2026-12-10 결정 카드). 명세 작성자는 Claude Opus(Carbon Fallback 1 자격).
- **워크트리·브랜치**: 별도 워크트리·`run.json` 없음. 명세 [PR 11](https://github.com/Greentea0313/ChronoLedger/pull/11) 브랜치 `claude/project-thread-zwgcnr`를 `git fetch origin claude/project-thread-zwgcnr` 후 읽음.
- **명세**: [`docs/r146-usage-analytics-spec.md`](r146-usage-analytics-spec.md)(PR 브랜치에만 있음). DB 변경은 명세만 있고 구현 없음(🐳 불필요).

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE ([코멘트 7580716948](https://github.com/Greentea0313/ChronoLedger/pull/11#issuecomment-7580716948))`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex — 작성자와 다른 모델, Claude 계열 대체 불가)* | `Chief Architect (Spec Review)` | ① §3 설계 결정(1차 권고안 채택)과 부록 A P3 항목(D9 후보 포함) 확정 ② §5 테이블·RLS·`SECURITY DEFINER` RPC·탈퇴 4박자·롤업 cron 설계의 보안·정합성 ③ §6 수집기 오프라인(`NFR-006` 해석)·성능 ④ §8 개인정보 고지·opt-out ⑤ §10 인수 기준 누락 검토 | 결과는 명세 PR GitHub 코멘트 1건(P1–P4)이 정본. `src/**`·`sql/**` 수정 금지, 명세 수정이 필요하면 같은 브랜치에 커밋 가능. 끝나면 이 행을 `✅ DONE (코멘트 링크)`로 바꿈 |
| **2** | **`✅ DONE (PR 11 병합, 2026-12-10)`** | **사용자** | `결정` | 명세 PR 11 병합 여부 결정(D9-A 끌 때 즉시 삭제·D6-B 공개 `/privacy` 1차 신설 확정, 2026-12-10) | Carbon 조건부 승인(P2 3건·P3 3건·P4 2건 모두 명세에 반영, 부록 B). 병합 후 구현 Run(§9 Step 2~6) 별도 등록 |

> **`R146` 다음 단계**: 명세 PR 11 병합 완료 → 구현은 위 Run `r146-usage-analytics`에서 진행함. 자동 착수 대상 없음.

#### 🧩 Run: `r141-desktop-autostart` *(`R141` 데스크톱 앱 부팅 시 자동 실행 옵션)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1 대행, 2026-12-07 등록)*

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

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R123` | **CSV 생성 완료 · 삽입은 사용자 수행** (2026-12-01) | 홍보용 9~11월 더미 지출 CSV 123건을 사용자 예시 CSV(R113 자체 형식)로 다운로드 폴더의 `gachanote-expenses-20261201.csv`에 덮어써 생성함(확정 행만, 새 ID, 개인 메모 없음, 파서 검증 통과). 남음: 테스트 계정 지출 페이지 `[CSV 가져오기]`로 삽입(실행 취소는 `가져오기 취소` 1클릭) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) §5 |
| `R107` | `R107-A·B` 운영 적용 완료 · **`R107-C` `main` 병합 (`9268bf0`)·운영 DB 적용 완료** | 정기·반복 지출 자동화: `R107-A`·`R107-B` 운영 적용 완료 → `R107-C` 자동 확정·원자 환불 롤백 `main` 병합 완료, 운영 `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(2026-11-26), 앱 배포·구독 모달 동작 1회 확인은 사용자 수행. 후속: `R107C-REV-001·002`(P4), `R107-A-CLEANUP`(1주 관찰 후) | [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md) §6, `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/archive/r109-icon-storage-migration-spec.md`](archive/specs/r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R111` | **`main` 커밋 · 운영 DB 적용·확인 쿼리 완료 · `⚠️ LOCAL_DB_DEFERRED`** | 보안 상위 3건(S1 `users` 노출 축소 마이그레이션, S2 CSP·HSTS, S3 CI) `main` 작업 트리 구현. 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26). 로컬 DB 통과 전 `main` 커밋은 사용자 지시에 따른 예외임. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포, 데스크톱 CSP 확인. 나머지 항목은 `R112` 후보 | `docs/to-do.md` `R111`·`R112`, [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) |
| `R144` | `📝 AGENDA` | 페르소나(배역) 기반 UX 시뮬레이션 봇. 기존 `Usage Simulation Bot`(`usage-simulation.yml`, 일 1회·API·HTTP 점검, `2026-12-31` 종료)과 별도 워크플로로, Playwright로 Preview·로컬 테스트 환경을 열고 Claude가 페르소나 관점에서 과업을 수행해 막힌 지점·혼동 문구·심각도를 구조화 출력함. 경계: 운영 계정·데이터 사용 금지, `schedule`·`workflow_dispatch`만 허용(포크 PR Secrets 차단), Anthropic API 키 Secret·실행 횟수·토큰 상한, 로그 위생. 설계·보안 경계 결정이 필요해 착수 시 `📐 SPEC_NEEDED`(Carbon/Opus)부터 시작함. **관리자(사용자)가 직접 지목할 때만 착수**, 자동 착수·재개 추천 금지(2026-12-08 사용자 결정) | `docs/to-do.md` `R144`, `docs/archive/specs/r127-usage-simulation-bot-spec.md` |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |

### 🗂️ 직전 완료 Run 기록: `r145-pr8-cross-review` *(`R145` 관심 일정 알림 N건 묶음·일정 팝업, [PR 8](https://github.com/Greentea0313/ChronoLedger/pull/8) 교차 모델 리뷰)* · **Orchestrator**: Claude Opus `High` *(프로젝트 스레드, 2026-12-10 등록)*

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
