# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**


### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r128-simulation-payment-roundtrip` *(`R128` 봇 결제 확정·환불 원장 왕복 확장)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-01 등록)*

- **워크트리·브랜치**: `.worktrees/r128-simulation-payment-roundtrip`, `collab/r128-simulation-payment-roundtrip` *(매니페스트 `artifacts/r128-simulation-payment-roundtrip/run.json`)*
- **명세**: [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) §2~§4(`128-1`~`128-8`). `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 수정 불필요·금지함.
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
- **근거**: [`artifacts/r128-simulation-payment-roundtrip/iteration-01/review.json`](../artifacts/r128-simulation-payment-roundtrip/iteration-01/review.json) `R128-REV-001`·`002`, 명세 [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) §2.4·§2.5. DB 변경 없음(🐳 불필요).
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

### 🗂️ 직전 완료 Run 기록: `r127-usage-simulation-bot` *(`R127` 실사용 시뮬레이션 테스트 봇)*

- **Run ID**: `r127-usage-simulation-bot` **(완료, `main` 병합 `817f2e7`, Step 3 수동 실행 확인 2026-12-01)** · **Orchestrator·Maker**: Gemini 4 Hydrogen `Medium` · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r127-usage-simulation-bot` (브랜치 `collab/r127-usage-simulation-bot`, 매니페스트 `artifacts/r127-usage-simulation-bot/run.json`, 미삭제·원격 미push)
- **Base / Target**: `838cdd20b7392e3b4e9caafd7b5401fb0a9cf7cb` ↔ `2d8da7216e36fbc98ce5fdbadef26452a5e3e1fd` *(Step 2 산출물 `01a6c70`, `main` 병합 `817f2e7`, 후속 수정 `7c58eb3`)*
- **명세**: [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md). Step 1~2 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md)로 옮김.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 2d8da72)`** | **Gemini 4 Hydrogen (`Medium`)** | 시뮬레이션 스크립트·워크플로·테스트 | `handoff-archive.md` 참조 |
| **2** | **`✅ DONE (main 병합 817f2e7)`** | **Claude Opus (`High`)** | 리뷰(P3·P4 각 1건)·재검증·병합, P3는 `7c58eb3`로 보완 | `handoff-archive.md` 참조 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | 봇 전용 계정·Secrets 등록, `workflow_dispatch` 수동 실행 #1 녹색(25초) | Run 종료 |

#### 📝 `r127-usage-simulation-bot` 핵심 요약 (2026-12-01)

- **동작**: 매일 14:17 KST(최대 3분 지연)에 봇 전용 일반 계정으로 웹 응답 2건·로그인·알림 끄기·선행 정리·대시보드 읽기 5종·메모와 관심 일정 생성·삭제를 수행. 결제·원장·RPC 무접근. 기본 운영 기간 2026-12-31.
- **수동 실행 #1 로그**: 모든 단계 `status=ok`, `games=14 schedules=50 user_games=14 expenses=0 unread=0`. 민감값은 출력되지 않아 `***` 치환도 없음(정상). 봇 계정은 사용자 확인상 전용 계정임(알림 끄기 단계가 실제 사용자 알림에 영향 없음).
- **열린 후속**: 웹훅 등록 시 강제 실패로 알림 도착 확인(사용자), `R127-REV-002`(P4, 실패 로그 정화).

