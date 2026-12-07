# R127 운영 실사용 시뮬레이션 테스트 봇(GitHub Actions 예약 워크플로) 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-01. `📐 SPEC_NEEDED`(운영 Supabase 실사용 시뮬레이션 테스트 봇) 산출물임. 명세·보안 경계·인수 기준·모델 배정 권고만 담으며 `src/**`·`scripts/**`·`.github/**` 구현 파일은 수정하지 않음. Run 등록·격리 워크트리 생성·모델 배정은 Orchestrator가 이 문서를 근거로 수행함.
> **개정 주석 (2026-12-01, `R128`)**: 결제 확정·환불 원장 왕복 확장 및 공유 테스트 계정(`R123`) 운용 결정에 따라 아래 §1 `U1`·`U2`, §2.6 `B6`, §3 `127-5`의 RPC·`expenses` 접근 경계는 후속 명세 [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md) §1~§3의 허용 4종 RPC 화이트리스트 규격으로 대체됨(그 외 스케줄·보안·마스킹·웹훅 규격은 그대로 유효함).
> 참조 문서: [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (2026-12-01)」, [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml), [`.github/workflows/desktop-release.yml`](../../../.github/workflows/desktop-release.yml), [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql), [`docs/known-pitfalls.md`](../../known-pitfalls.md) 47번.

## 0. 범위 및 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R127` | GitHub Actions 예약(`schedule`)·수동(`workflow_dispatch`) 워크플로에서 경량 Node.js 스크립트를 일 1회 실행해 30일간 전용 테스트 계정으로 배포 웹(`gacha-note.pages.dev`) 및 운영 Supabase(Auth + PostgREST RLS)에 로그인·핵심 조회·비회계 쓰기/물리 삭제 왕복을 수행하고, 실패 시 GitHub 기본 알림 및 Discord/Slack 웹훅으로 알림을 발송함 | 없음 (`sql/**`·`src/**`·`src-tauri/**` 무변경, 🐳 Docker 불필요) |

## 1. 사용자 확정 결정 (`U1` ~ `U6`, 2026-12-01)

| ID | 항목 | 확정 결정 |
| :-: | :--- | :--- |
| `U1` | DB 쓰기 범위 및 원장 경계 | **원장 무오염 왕복**: Auth 로그인 + 핵심 테이블 조회(게임·일정·구독·지출·알림) + 물리 삭제가 가능한 개인 메모(`personal_memos`)·관심 일정(`user_favorite_schedules`) 생성·수정 후 **같은 실행 내 즉시 물리 삭제**함. 모든 결제·환불·지갑·수익·배치가져오기 `SECURITY DEFINER` RPC 호출 및 `expenses` 쓰기를 금지해 잔여 행과 회계 오염을 0건으로 유지함 |
| `U2` | 테스트 계정 분리·알림 격리 | **봇 전용 별도 테스트 계정 신설**: 홍보용 더미 계정(`R123`)과 분리하며, 봇 계정의 `notification_settings` 모든 알림 토글을 `false`로 고정해 일일 알림 배치(`enqueue_daily_notifications`) 적재를 차단함 |
| `U3` | 총 운영 기간 및 종료 방식 | **시작일로부터 30일간 운영**: 기본 종료일 상수 `DEFAULT_SIMULATION_UNTIL = "2026-12-31"`(KST 기준 `2026-12-01 ~ 2026-12-31` 포괄) 및 선택적 Repository Variable `SIMULATION_UNTIL`을 두어 종료일 경과 시 오류 없이 자동 skip(`exit 0`) 종료함(변수 수정만으로 무코드 연장·조기 종료 가능) |
| `U4` | 예약 실행 주기 | **하루 1회 실행**(KST 낮 시간대 정각 회피 스케줄 + 예약 실행 시 랜덤 수 분 지연) 및 `workflow_dispatch` 수동 즉시 실행을 지원함 |
| `U5` | 실행 엔진 및 실패 알림 | **경량 Node.js 스크립트**(`@supabase/supabase-js` + 배포 웹 HTTP 응답 확인, Playwright 미사용) + GitHub Actions 기본 실패 메일/알림 + **Discord / Slack 인커밍 웹훅 Secret 실패 알림**을 함께 지원함 |
| `U6` | 선행 테스트 커밋(`39313fe`·`7bd16ba`) 검토 | 병행 세션에서 `Claude Sonnet (Medium)`이 반영한 `public-catalog.test.ts` 환경변수 격리(`39313fe`)·`dashboard/page.test.tsx` 제한 시간 보정(`7bd16ba`)은 제품 코드 무변경 단위 테스트 수정으로 §1 소관 범위 안이며, Chief Architect 직접 diff 검증 결과 이상 없어 별도 리뷰 단계 없이 `R127` 착수 가능함 |

## 2. 아키텍처 및 보안 경계 설계 (`B1` ~ `B9`)

### 2.1 공개 저장소 GitHub Actions 보안 경계 (`B1`, `.github/workflows/usage-simulation.yml`)

1. **트리거 제한**: 오직 `schedule` (`cron: '17 5 * * *'` — 매일 05:17 UTC = **14:17 KST**, 정각 러너 혼잡 회피) 및 `workflow_dispatch` (`inputs.force_run: boolean`, 기본값 `false`)만 허용함. 포크 PR에서 Secrets 접근이나 임의 코드 실행 여지를 만들지 않도록 **`pull_request`·`pull_request_target`·`issue_comment` 트리거는 절대 선언하지 않음**.
2. **최소 권한·시간 상한**: 최상위 `permissions: contents: read`만 부여함(`write` 권한 없음). `concurrency: { group: usage-simulation, cancel-in-progress: false }` 및 잡 `timeout-minutes: 8`(지터 최대 3분 + 실행 여유 포함)을 설정함.
3. **경량 실행 환경**: `ubuntu-latest`에서 `actions/checkout@v7.0.1` → `actions/setup-node@v7.1.0` (`node-version: 24`, `cache: npm`) → `npm ci --ignore-scripts` (빌드·브라우저 설치 생략) → `node scripts/ops/usage-simulation.mjs` 순으로 실행함.

### 2.2 Secrets·Variables 및 권한 분리 (`B2`)

- **필수 Repository Secrets** (`Settings → Secrets and variables → Actions → Repository secrets`; Codespaces secrets는 Actions에서 읽히지 않으므로 사용 금지):
  - `NEXT_PUBLIC_SUPABASE_URL`: 운영 Supabase 프로젝트 URL(기존 릴리스용 Secret 재사용 가능).
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: 운영 Supabase 공개 `anon` 키(**`SUPABASE_SERVICE_ROLE_KEY` 절대 사용·등록 금지** — 반드시 일반 인증 사용자 JWT와 RLS 정책 경계 안에서만 동작해야 함).
  - `SIMULATION_BOT_EMAIL`: 신설 전용 테스트 계정 이메일.
  - `SIMULATION_BOT_PASSWORD`: 신설 전용 테스트 계정 비밀번호.
- **선택 Repository Secret**:
  - `SIMULATION_ALERT_WEBHOOK_URL`: 실패 알림 수신용 Discord 또는 Slack Incoming Webhook HTTPS URL(미설정·빈 문자열일 때는 웹훅 단계를 건너뛰고 GitHub 기본 실패 알림만 동작함).
- **선택 Repository Variables** (`Actions → Variables`, 미설정 시 스크립트 기본값 사용):
  - `SIMULATION_UNTIL`: `YYYY-MM-DD` 형식 KST 운영 종료일(기본값 `"2026-12-31"`).
  - `SIMULATION_SITE_URL`: HTTP 가용성 점검 대상 배포 웹 주소(기본값 `"https://gacha-note.pages.dev"`).

### 2.3 민감 정보 마스킹 및 로그 위생 (`B3`)

1. 스크립트는 환경변수를 읽자마자 비어 있지 않은 `SIMULATION_BOT_EMAIL`, `SIMULATION_BOT_PASSWORD`, `SIMULATION_ALERT_WEBHOOK_URL` 값과 로그인 직후 획득한 `session.access_token`, `session.refresh_token`, `user.id`에 대해 단일 행 정화 후 `::add-mask::<value>`를 표준 출력에 기록함.
2. 콘솔 로그, `$GITHUB_OUTPUT`, `$GITHUB_STEP_SUMMARY`, 웹훅 페이로드 어디에도 **이메일, 비밀번호, JWT, 사용자 UUID, 웹훅 URL, DB 행 제목·메모 원문, 원시 PostgREST 응답 본문**을 출력하지 않음. 오직 단계 식별자(`step`), 행 건수(`count`), HTTP 상태 코드(`status`), 경과 시간(`ms`), 정화된 오류 코드/유형만 기록함.

### 2.4 관리자 계정 오연결 차단 가드 (`B4`)

- 로그인 직후 `user.app_metadata?.role === "admin"`이거나 `public.users` 본인 행 조회 결과 `role === "admin"`인 경우, 어떤 쓰기 단계도 실행하지 않고 즉시 `signOut({ scope: "local" })` 후 `ADMIN_ACCOUNT_FORBIDDEN` 오류(`exit 1`)로 중단함.

### 2.5 원장 무오염 실사용 시뮬레이션 단계 (`B5`, `scripts/ops/usage-simulation.mjs`)

1. **기간 가드 (`step=period_guard`)**:
   - KST 현재 일자(`Asia/Seoul` `YYYY-MM-DD`)를 계산함. `SIMULATION_UNTIL`(형식 검증 `^\d{4}-\d{2}-\d{2}$`, 잘못된 형식이면 `INVALID_UNTIL_DATE`로 실패)보다 KST 오늘이 뒤이고 `FORCE_RUN !== "true"`이면 `"Simulation period ended (until YYYY-MM-DD). Skipping."`을 남기고 `exit 0`으로 정상 종료함.
2. **예약 실행 지터 (`step=jitter_wait`)**:
   - `GITHUB_EVENT_NAME === "schedule"`일 때만 `0 ~ 180,000ms`(최대 3분, `crypto.randomInt`) 랜덤 대기함(`workflow_dispatch` 및 로컬 테스트에서는 대기 `0ms`).
3. **배포 웹 HTTP 응답 확인 (`step=web_check`)**:
   - `SIMULATION_SITE_URL`(기본 `https://gacha-note.pages.dev`) 루트 `/` 및 공개 일정 목록 `/games`에 각각 `GET` 요청(타임아웃 `10,000ms`)을 보내 HTTP `200` 응답을 확인함.
4. **전용 계정 로그인 (`step=auth_sign_in`)**:
   - `createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })`로 클라이언트를 생성하고 `signInWithPassword({ email, password })`를 호출함. 직후 `B4` 관리자 계정 차단 가드를 검증함.
5. **일일 알림 전체 OFF 고정 (`step=mute_notifications`)**:
   - `public.notification_settings`에 본인 `user_id` 행으로 모든 알림 스위치(`favorite_schedule_start`, `favorite_schedule_end_d1`, `planned_expense_d1`, `expense_due_today`, `request_result`, `game_budget_alert`, `monthly_report`, `galaxy_store_attendance`, `push_enabled`)를 `false`로 `upsert`(`onConflict: "user_id"`)함.
6. **선행 잔여분 청소 (`step=pre_cleanup`)**:
   - 이전 실행 비정상 종료에 대비해 본인 `personal_memos` 중 `content LIKE '[SIM-BOT]%'` 행을 선제 `DELETE`함.
7. **대시보드·지출 핵심 읽기 (`step=read_dashboard`)**:
   - 실제 앱 진입과 동일한 읽기 경로 5종을 순차/병렬 조회함: ① `games` 승인 목록(`select("id, name").limit(20)`), ② `game_schedules` 현재 KST 월 구간(`select("id, game_id, schedule_type, start_date, end_date").gte("end_date", monthStart).lte("start_date", monthEnd).limit(50)`), ③ 본인 `user_games`(`select("game_id, monthly_budget")`), ④ 본인 `expenses` 현재 KST 월 조회(`select("id, status, final_amount, target_date").gte("target_date", monthStart).lte("target_date", monthEnd).limit(50)`), ⑤ 본인 `notifications` 미읽음 건수(`select("id", { count: "exact", head: true }).is("read_at", null)`).
8. **개인 메모 생성·수정·즉시 물리 삭제 왕복 (`step=memo_roundtrip`)**:
   - 본인 `personal_memos`에 `{ user_id, memo_date: kstToday, content: "[SIM-BOT] ping" }` `INSERT` → 반환된 `id`로 `content: "[SIM-BOT] updated"` `UPDATE` → 단건 `SELECT`로 변경 반영 확인 → 동일 `id` 즉시 물리 `DELETE` → 재조회 `maybeSingle()` 결과가 `null`임을 검증함.
9. **관심 일정 등록·즉시 물리 삭제 왕복 (`step=favorite_roundtrip`)**:
   - 7단계에서 조회된 `game_schedules`가 1건 이상이면 첫 번째 `schedule.id`에 대해 본인 `user_favorite_schedules`에 이미 존재하는지 확인하고, 없을 때 `{ user_id, schedule_id }` `INSERT` → 단건 조회 확인 → 즉시 물리 `DELETE` → 재조회 `null` 확인을 수행함(조회된 일정이 0건이면 안전하게 건너뜀).
10. **`finally` 정리 및 로그아웃 (`step=final_cleanup`)**:
    - 중간 단계 성공/실패 여부와 무관하게 `finally` 블록에서 이번 실행에 생성했을 수 있는 `personal_memos`(`content LIKE '[SIM-BOT]%'`) 및 임시 `user_favorite_schedules` 행 삭제를 최선을 다해(best-effort) 시도한 뒤 `supabase.auth.signOut({ scope: "local" })`을 호출함.

### 2.6 결제·원장·지출 쓰기 금지 불변식 (`B6`)

- 스크립트는 `supabase.rpc(...)`를 **단 한 번도 호출하지 않으며**, `expenses`, `incomes`, `store_wallets`, `store_point_transactions`, `subscription_templates`, `feedback_requests`, `game_requests`, `schedule_requests`, `character_requests` 테이블에 대해 어떠한 `insert` / `update` / `upsert` / `delete`도 호출하지 않음.

### 2.7 Discord / Slack 인커밍 웹훅 실패 알림 (`B7`)

1. **호출 구조**:
   - 시뮬레이션 스크립트가 실패할 때 현재 단계명(`failed_step`)과 오류 요약 코드(`reason`, 민감값 제거·최대 120자)를 `$GITHUB_OUTPUT`에 기록한 뒤 `process.exit(1)`로 종료함.
   - 워크플로의 후속 스텝 `Notify failure via webhook`(`if: failure() && env.SIMULATION_ALERT_WEBHOOK_URL != ''`)이 전용 알림 헬퍼(`node scripts/ops/usage-simulation.mjs --notify-failure` 또는 분리 엔트리)를 호출해 스크립트 외 단계(예: `npm ci` 실패)까지 포괄해 알림을 전송함.
2. **웹훅 URL 허용 목록(SSRF 방지)**:
   - 반드시 `https:` 프로토콜이어야 하며, 호스트·경로가 다음 둘 중 하나와 정확히 일치할 때만 전송함(그 외 URL·사설 IP·임의 도메인은 전송 거부 및 경고 후 종료):
     - **Discord**: 호스트 `discord.com` 또는 `discordapp.com` 이고 경로가 `/api/webhooks/`로 시작 → JSON 본문 `{"content": "<메시지>"}` 전송
     - **Slack**: 호스트 `hooks.slack.com` 이고 경로가 `/services/`로 시작 → JSON 본문 `{"text": "<메시지>"}` 전송
3. **알림 메시지 형식**:
   - 예: `🚨 [가챠노트 실사용 시뮬레이션 실패] 실행 #<run_number> (<event_name>) · 단계: <failed_step> · 사유: <reason> · 로그: <server_url>/<repository>/actions/runs/<run_id>`
   - 웹훅 전송 자체의 네트워크 오류는 본래 워크플로 실패 상태를 가리지 않도록 타임아웃(`5,000ms`) 처리함.

## 3. 인수 기준 (`127-1` ~ `127-8`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| `127-1` | `.github/workflows/usage-simulation.yml`에 `schedule` (`'17 5 * * *'`)과 `workflow_dispatch`(`force_run`)만 정의되고 `pull_request`·`pull_request_target` 트리거가 없으며, `permissions: contents: read` 및 `SUPABASE_SERVICE_ROLE_KEY` 미참조가 보장됨 | YAML 정적 검사 + 테스트 |
| `127-2` | 기간 가드가 KST 오늘 `<= untilDate`일 때 실행하고 `> untilDate`일 때(`force_run` 아님) 외부 요청 없이 `exit 0`으로 skip 종료하며, 잘못된 날짜 형식은 오류로 거부함 | Vitest |
| `127-3` | 모킹된 Supabase 클라이언트에 대해 로그인 → 관리자 계정 여부 검증(`admin`이면 즉시 중단·로그아웃) → `notification_settings` 전체 `false` upsert → 선행 청소 → 5종 읽기 → 메모 `INSERT/UPDATE/SELECT/DELETE` 0건 확인 → 관심 일정 `INSERT/SELECT/DELETE` 0건 확인 → `signOut` 전 과정이 순서대로 수행됨 | Vitest |
| `127-4` | 중간 단계(예: 메모 `UPDATE` 또는 읽기)에서 오류가 발생해도 `finally` 블록이 임시 행 정리와 `signOut`을 반드시 실행한 뒤 실패 코드를 반환함 | Vitest |
| `127-5` | 시뮬레이션 코드 전체에 `.rpc(` 호출, `service_role` 문자열, 회계·요청 테이블(`expenses`·`incomes`·`store_wallets`·`store_point_transactions`·`*_requests`) 쓰기 호출이 존재하지 않음 | Vitest + 정적 리뷰 |
| `127-6` | 웹훅 헬퍼가 `discord.com`/`discordapp.com`에는 `{"content": ...}`, `hooks.slack.com`에는 `{"text": ...}`를 전송하고, `http://`·비허용 호스트·잘못된 경로는 요청하지 않고 거부하며, 로그·메시지에 이메일·비밀번호·토큰·웹훅 URL을 노출하지 않음(`::add-mask::` 출력 확인 포함) | Vitest |
| `127-7` | `tsc --noEmit`·`npm run lint`·`npm run test -- --run`·`npm run build` 전체 통과 및 `src/**`·`sql/**`·`src-tauri/**` 변경 0건 | CI 표준 게이트 |
| `127-8` | 전용 테스트 계정 생성·Repository Secrets 등록·`main` push 후 GitHub Actions `workflow_dispatch` 수동 실행 1회 녹색 통과 및 운영 DB 내 `[SIM-BOT]` 잔여 메모 0건·알림 설정 `false` 반영 확인 | 사용자 확인 |

## 4. 권장 Run 구성 및 모델 배정 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r127-usage-simulation-bot` (격리 워크트리 `.worktrees/r127-usage-simulation-bot`, DB 변경 없음 · 🐳 불필요)
- **Step 구성**:
  1. **Step 1 — Maker (`Gemini 4 Hydrogen (Medium)`)** *(Fallback 1: `Claude Sonnet (Medium)`, Fallback 2: `GitHub Copilot` / `GPT Codex`)*:
     - 허용 파일: 신규 `scripts/ops/usage-simulation.mjs`(필요 시 순수 로직 분리 모듈 `scripts/ops/usage-simulation-core.mjs`), 신규 `scripts/ops/usage-simulation.test.ts`, 신규 `.github/workflows/usage-simulation.yml`, 루트 `docs/handoff.md`·`docs/progress.md`. (`src/**`·`sql/**`·`src-tauri/**` 수정 금지).
  2. **Step 2 — Reviewer (`Claude Opus (High — 도구에서 High 선택)`)** *(Fallback 1: `GPT Codex` / `Gemini 4 Neon (High — 도구에서 High 선택)`)*:
     - 공개 저장소 워크플로 트리거·권한·Secrets 노출 방지·웹훅 SSRF 화이트리스트·원장 무접근 불변식·`finally` 정리 정적 리뷰(`review.json`) 및 표준 검증(`test.json`), 통과 시 `main` 병합·문서 마감.
  3. **Step 3 — 사용자 운영 설정 및 수동 실행 확인**: 아래 §5 체크리스트 수행.

## 5. 사용자 운영 준비 및 제어 체크리스트 (Step 3 안내용)

1. **전용 테스트 계정 1개 생성**:
   - 배포 웹(`https://gacha-note.pages.dev/auth`) 또는 Supabase 대시보드(`Authentication → Users → Add user`, `Auto Confirm User` 체크)에서 일반 사용자 역할(`role = 'user'`)로 봇 전용 이메일·강력한 비밀번호 계정을 1개 생성함(홍보용 `R123` 계정과 별도).
2. **GitHub Repository Secrets 등록** (`https://github.com/Greentea0313/ChronoLedger/settings/secrets/actions` — **Codespaces secrets 아님**):
   - 기존 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 존재 확인(`SUPABASE_SERVICE_ROLE_KEY`는 등록하지 않음).
   - 신규 `SIMULATION_BOT_EMAIL`, `SIMULATION_BOT_PASSWORD` 등록.
   - Discord 또는 Slack 채널의 Incoming Webhook URL을 생성해 신규 `SIMULATION_ALERT_WEBHOOK_URL`로 등록함.
3. **수동 1회 검증 실행**:
   - `main` push 후 GitHub `Actions → Usage Simulation Bot → Run workflow`를 실행해 전 단계 성공(녹색 체크) 및 로그 내 민감값 비노출을 확인함.
4. **기간 연장 또는 조기 중지 방법 (코드 수정 불필요)**:
   - **기간 변경**: `Settings → Secrets and variables → Actions → Variables`에 `SIMULATION_UNTIL` 변수(예: `2027-01-31` 연장 또는 `2026-01-01` 즉시 skip 종료)를 설정함(미설정 시 `2026-12-31` 뒤 자동 skip 종료).
   - **완전 비활성화**: GitHub `Actions → Usage Simulation Bot → 우측 상단 ... → Disable workflow` 클릭.
