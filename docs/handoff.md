# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**


### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r127-usage-simulation-bot` *(`R127` 실사용 시뮬레이션 테스트 봇)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-01 등록)*

- **워크트리·브랜치**: `.worktrees/r127-usage-simulation-bot`, `collab/r127-usage-simulation-bot` *(매니페스트 `artifacts/r127-usage-simulation-bot/run.json`)*
- **명세**: [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §2~§5(`127-1`~`127-8`). `src/**`·`sql/**`·`src-tauri/**` 변경 금지함.
- **리뷰 범위**: Base `838cdd20b7392e3b4e9caafd7b5401fb0a9cf7cb` ↔ Target `2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd`.
- **DB 변경**: 없음(🐳 Docker 불필요).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `scripts/ops/usage-simulation.mjs`(필요 시 `usage-simulation-core.mjs`)·`.test.ts`, `.github/workflows/usage-simulation.yml` 구현(`schedule` `'17 5 * * *'`·`workflow_dispatch`만, `pull_request`·`service_role`·`.rpc(` 금지, KST `untilDate` 가드, 비관리자 검사, `notification_settings` 전체 `false`, 5종 조회+메모·관심일정 생성·즉시 삭제 왕복, `finally` 정리·`signOut`, Discord/Slack 허용 호스트 웹훅, `::add-mask::`), Vitest·`tsc`·`lint`·`build` | 명세 §2~§3(`127-1`~`127-7`). 허용 파일: 신규 `scripts/ops/usage-simulation*.mjs`·`scripts/ops/usage-simulation.test.ts`, 신규 `.github/workflows/usage-simulation.yml`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 01a6c70, main 병합 817f2e7)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: GPT Codex / Gemini 4 Neon `High — 도구에서 High 선택`)* | Reviewer: 워크플로 트리거·권한·Secrets 노출 방지(`::add-mask::`)·웹훅 SSRF 화이트리스트·원장/RPC 무접근·`finally` 정리 정적 리뷰(`review.json`)·표준 검증(`test.json`, `tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `src/**`·`sql/**`·`src-tauri/**` 변경 0건 확인. 허용: `artifacts/r127-usage-simulation-bot/**`, 루트 운영 문서 |
| **3** | **`▶ READY`** | **사용자** | 전용 테스트 계정 생성, Repository Secrets(`SIMULATION_BOT_EMAIL`·`SIMULATION_BOT_PASSWORD`·`SIMULATION_ALERT_WEBHOOK_URL`) 등록, `main` push 후 `workflow_dispatch` 1회 수동 실행·`[SIM-BOT]` 잔여 0건 확인(`127-8`) | 명세 §5 체크리스트, Step 2 병합 후 안내함 |

> **다음 단계**: **사용자** `R127` Step 3 — 명세 [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §5: 봇 전용 일반 계정 생성 → Repository Secrets `SIMULATION_BOT_EMAIL`·`SIMULATION_BOT_PASSWORD`·(선택) `SIMULATION_ALERT_WEBHOOK_URL` 등록 → `main` push → Actions `Usage Simulation Bot` 수동 실행 1회 녹색·로그 민감값 비노출·운영 DB `[SIM-BOT]` 잔여 0건 확인(`127-8`). 실패 알림 조건(`R127-REV-001`)은 `main`에서 `if: failure()`로 보완함. 웹훅을 등록했다면 강제 실패로 알림 도착 1회 확인 권장.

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

### 🗂️ 직전 완료 리뷰 과제 기록: `brand-logo-inner-outline` *(`R126` 가챠노트 로고 안쪽 외곽선 A안 · `main` 직접 수정)* · **등록**: Claude Opus `High` *(2026-12-01)*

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

