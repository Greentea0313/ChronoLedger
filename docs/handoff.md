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
| **1** | **`✅ DONE (2026-12-01, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High`)* | `Chief Architect (No Direct src/**)` | 아래 `요구사항 접수 기록`의 열린 질문을 사용자 질문 카드로 결정하고, 실사용 시뮬레이션 봇(GitHub Actions 예약 워크플로)의 명세·보안 경계·단계별 인수 기준·모델 배정 권고를 `docs/` 명세로 확정함. `src/**`·`.github/**` 구현은 하지 않음 | [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §3·§4 근거로 Run `r127-usage-simulation-bot` 등록·격리 워크트리 생성·Step별 모델 배정(`SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 `R127` Chief Architect 명세 확정 기록 (2026-12-01, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) 작성 완료(`src/**`·`scripts/**`·`.github/**`·`sql/**` 직접 수정 없음).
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
4. **관련 문서·파일**: `.github/workflows/ci.yml`·`desktop-release.yml`(기존 워크플로·Secrets 사용 예), `sql/SCHEMA.sql`(`expenses` RLS·INSERT 정책), [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §5(`import_confirmed_expenses`·`delete_import_batch` 설계 I1~I6), `scripts/generate_dummy_expenses.py`(R123 더미 계정 데이터), `docs/known-pitfalls.md` 47번, 사용자와의 대화에서 제시한 구성 A(휴면 방지)·B(실사용 시뮬레이션)·C(E2E 감시) 설명.

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **활성 Run**: 없음 *(`R124` 리뷰·`R125` 이름 변경·`R126` 로고 리뷰 모두 마감함. 새 Run은 사용자 지목 시 Orchestrator가 등록함)*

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

