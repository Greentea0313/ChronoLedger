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
| **1** | `✅ DONE (2026-12-02)` | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`; 그 외 설계 권한 fallback 없음)* | `Chief Architect (설계만, src/**·sql/** 수정 금지)` | 아래 `요구사항 접수 기록`의 구독 게임 정렬 순서 DB 저장 스키마·RLS/RPC·기존 `localStorage` 이관·다른 화면 적용 범위 및 수용 기준을 명세함 | [`docs/r129-user-game-sort-order-spec.md`](r129-user-game-sort-order-spec.md) 확정 (`U1`~`U3`·`A1`, `129-1`~`129-9`, `src/**`·`sql/**` 미수정) |
| **2** | **`▶ READY`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`)* | `Orchestrator` | [`docs/r129-user-game-sort-order-spec.md`](r129-user-game-sort-order-spec.md) §4·§5 근거로 `r129-user-game-sort-order`(🐳) 격리 워크트리(`New-CollaborationRun.ps1`) 생성 및 Step별 모델 배정(Step 1 `GPT Codex` SQL·타입 🐳 → Step 2 `Gemini 4 Hydrogen Medium` 공용 헬퍼·4개 화면·온보딩·테스트 → Step 3 `Claude Opus High` 🐳 통합 리뷰·병합 → Step 4 사용자 운영 적용·데스크톱 릴리스)을 등록하고 이 `SPEC_NEEDED` 절을 `handoff-archive.md`로 이관함 | Run 등록 대기 |

#### 📝 `R129` Chief Architect 명세 확정 요약 (2026-12-02, Gemini 4 Carbon `High`)

- **확정 문서**: [`docs/r129-user-game-sort-order-spec.md`](r129-user-game-sort-order-spec.md) (`R129`, 🐳 로컬 DB 게이트 필수, 병합 시 데스크톱 릴리스 대상)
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

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **현재 활성 Run 없음** *(직전 `R128`·`r128-p4-followups` 마감 2026-12-01. 상세 기록은 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 「`R128` 상세 기록」 절)*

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

### 🗂️ 직전 완료 Run 기록: `r128-simulation-payment-roundtrip` *(`R128` 봇 결제 확정·환불 원장 왕복 + `r128-p4-followups`)*

- **Run ID**: `r128-simulation-payment-roundtrip` **(완료, `main` 병합 `75750fa`, Step 3 수동 실행 확인 2026-12-01)** · **Orchestrator**: Gemini 4 Hydrogen `Medium` · **Maker**: GPT Codex · **Reviewer**: Claude Opus `High`
- **Worktree 경로**: `.worktrees/r128-simulation-payment-roundtrip` (브랜치 `collab/r128-simulation-payment-roundtrip`, 매니페스트 `artifacts/r128-simulation-payment-roundtrip/run.json`)
- **Base / Target**: `ff34bfee07dce5b778a1aec801ec70119d434739` ↔ `4b9dcb19c033d4d58292ac60a0131deccebb9d7c` *(산출물 `37225e8`, `main` 병합 `75750fa`)*
- **후속 Run**: `r128-p4-followups`(`main` 직접) — Base `a0fa679` ↔ Target `5848c68`(GPT Codex), 리뷰 clean(Claude Opus), `R128-REV-001·002` 해소.
- **명세**: [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md). Step 기록 상세는 `docs/archive/handoff-archive.md`로 옮김.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 4b9dcb19c033d4d58292ac60a0131deccebb9d7c)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | `scripts/ops/usage-simulation-core.mjs`·`usage-simulation.mjs`·`usage-simulation.test.ts` 확장(`user_finances` 기존 행 보존/미존재 시 `(0,0)` 초기화, `PLANNED` → `process_expense_payment`(`-1000원`/`+10P`) → `refund_expense_payment`(`before === after`), `title="[SIM-BOT] payment-check"`+`memo="[SIM-BOT] roundtrip"` 격리 `pre_cleanup`/`finally` 이중 복구, 4종 RPC 화이트리스트, `R127-REV-002` `sanitizeReason` 로그 정화), Vitest·`tsc`·`lint`·`build` | 명세 §2~§3(`128-1`~`128-7`). 허용 파일: `scripts/ops/usage-simulation-core.mjs`, `scripts/ops/usage-simulation.mjs`, `scripts/ops/usage-simulation.test.ts`, 루트 `docs/handoff.md`·`docs/progress.md` |
| **2** | **`✅ DONE (SHA: 37225e8aacf6ca6f8a4897d9893bd11ab37717b4, main 병합 75750fa)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer: 공유 계정 자산 비침해 경계, 전후 잔액 일치 단언, `pre_cleanup`/`finally` 복구, 허용 4종 RPC 화이트리스트 및 `R127-REV-002` 정적 리뷰(`review.json`)·검증(`test.json`, `tsc`·`lint`·Vitest·`next build`)·통과 시 `main` 병합·문서 마감 | `src/**`·`sql/**`·`src-tauri/**`·`.github/**` 변경 0건 확인. 허용: `artifacts/r128-simulation-payment-roundtrip/**`, 루트 운영 문서 |
| **3** | **`✅ DONE (2026-12-01, 사용자 확인)`** | **사용자** | `main` push 후 `workflow_dispatch` 수동 실행 1회 | 모든 단계 `status=ok`(`step=payment_roundtrip status=ok` 포함). 잔액 전후 일치는 봇이 단언하고 통과함 |

#### 📝 `r128-simulation-payment-roundtrip` 핵심 요약 (2026-12-01)

- **동작**: 시뮬레이션 봇이 `[SIM-BOT] payment-check` 예정 지출(1,000원)을 만들고 내 지갑 결제(총자산 -1,000원·구글플레이 +10P)로 확정한 뒤 즉시 환불해 총자산·포인트가 실행 전과 같은지 단언함. 공유 계정의 기존 재무·지갑 설정·다른 지출은 건드리지 않음. 중단 시 `finally`와 다음 실행 `pre_cleanup`이 봇 표식 지출만 복구하고, `finally` 정리 실패는 경고 로그로 남김.
- **수동 실행 로그 (사용자, 2026-12-01)**: `web_check` 2건 200, `auth_sign_in`·`mute_notifications`·`pre_cleanup`·`memo_roundtrip`·`favorite_roundtrip`·`payment_roundtrip` 모두 `status=ok`, `read_dashboard games=14 schedules=50 user_games=14 expenses=0 unread=0`.
- **열린 후속**: 없음(`R127`의 웹훅 강제 실패 알림 확인은 `R127` 항목에 남음).
