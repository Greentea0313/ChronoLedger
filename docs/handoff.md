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
| **1** | **`✅ DONE (2026-12-01, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/**·scripts/** 수정 금지)` | 아래 `요구사항 접수 기록`의 봇 결제·환불 왕복 확장 범위를 사용자 질문 카드로 결정하고, 원장·포인트·`expenses` 무결성 경계와 구현 명세(`R128` 등) 및 모델 배정 권고를 확정함 | [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) 확정 |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) §3·§4 근거로 Run `r128-simulation-payment-roundtrip` 등록·격리 워크트리 생성·Step별 모델 배정(`Step 1 GPT Codex` → `Step 2 Claude Opus High`, `SPEC_NEEDED` 기록은 `handoff-archive.md`로 이관) | `▶ 착수 가능` |

#### 📝 `R128` Chief Architect 명세 확정 기록 (2026-12-01, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) 확정 및 [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) 상단 개정 포인터 추가(`src/**`·`scripts/**`·`.github/**`·`sql/**` 직접 수정 없음).
- **확정 결정(`U1`~`U4`)**: ① 전체 원장 왕복(`PLANNED` 생성 → `process_expense_payment` 내 지갑 자산 차감 `-1,000원`·구글플레이 포인트 `+10P` 적립·`CONFIRMED` 단언 → 즉시 `refund_expense_payment`로 `CANCELLED`/`PAYMENT_REFUND` 및 총자산·포인트 전후 일치 `before === after` 단언) ② `R123` 홍보용 더미 데이터 공유 계정 보호(`user_finances` 기존 행 존재 시 `set_user_finance_settings` 미호출로 기존 자산·예산 무손상 보존, `title = "[SIM-BOT] payment-check"` + `memo = "[SIM-BOT] roundtrip"` 이중 일치 행만 복구 대상으로 격리) ③ `pre_cleanup` 및 `finally` 이중 자동 복구(`CONFIRMED` 자동 환불·`PLANNED` 자동 취소) ④ 허용 4종 RPC 화이트리스트(`set_user_finance_settings`·`process_expense_payment`·`refund_expense_payment`·`cancel_planned_expense`) 불변식 개정 및 `R127-REV-002` 실패 콘솔 로그 정화 동시 반영.
- **권장 Run 구성**: `r128-simulation-payment-roundtrip`(DB 변경 없음·🐳 불필요) — Step 1 Maker `GPT Codex`(Fallback: `Gemini 4 Neon High` / `Claude Opus High`) → Step 2 Reviewer `Claude Opus (High — 도구에서 High 선택)`(Fallback: `Gemini 4 Carbon High`) → Step 3 사용자 수동 실행 1회 확인.

#### 📝 요구사항 접수 기록 (2026-12-01, Gemini 4 Hydrogen `Medium`)

1. **요청 이해**: 기존 실사용 시뮬레이션 봇(`R127`, 현재 `personal_memos`·`user_favorite_schedules` 왕복만 수행)에 **결제 확정 및 환불 왕복**을 추가하고 싶음.
2. **에스컬레이션 조건** (`.agents/rules/collaboration.md` §2·§2.1): ① 금전·원장·포인트·`expenses` 금액/상태 전이 및 `SECURITY DEFINER` RPC(`process_expense_payment`, `refund_expense_payment`) 경계 설계, ② 기존 승인 명세 [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §1 `U1` · §2.6 `B6`(모든 `SECURITY DEFINER` RPC 호출 및 `expenses` 쓰기 금지) 개정 및 열린 제품 결정 포함.
3. **열린 질문 (Carbon이 사용자 질문 카드로 결정)**:
   - **계정 분리 vs 더미 계정 공유**: `expenses`는 물리 삭제가 금지되어 환불 후에도 `CANCELLED` 행과 포인트 원장 이력이 남을 수 있음 — 홍보용 더미 CSV 계정과 분리해 전용 봇 계정을 쓸지 여부.
   - **결제 수단 및 자산·포인트 영향**: `WALLET`(`deduct_from_asset = false`)으로 총자산 변동을 막을지, 또는 `deduct_from_asset = true` / 스토어 포인트 적립·환불 회수까지 검증할지.
   - **결제 대상 지출 및 정리 규칙**: 봇이 매 실행마다 `PLANNED` 1건을 생성 → `process_expense_payment` → `refund_expense_payment`로 `CANCELLED` 마감할지(이때 `127-5` 정적 불변식 개정 필요), 월간 리포트/예산 집계에 미치는 영향은 없는지.
   - **결제 후 환불 실패 시 복구**: 중간 실패 시 `finally` 환불 재시도 및 실패 알림 정책.
4. **관련 문서·코드**: [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md) §1 `U1` · §2.6 `B6`, `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.test.ts`, `sql/SCHEMA.sql` (`process_expense_payment`, `refund_expense_payment`, `expenses` RLS).

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **활성 Run**: 없음 *(직전 `R127`은 2026-12-01 사용자 수동 실행 확인까지 마쳐 마감함. 새 Run은 사용자가 지목하면 Orchestrator가 등록함)*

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

