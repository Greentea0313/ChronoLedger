# R120~R123 알림·건의 제한·모바일 푸시·설정/Tauri/주차별 UX 및 개인 GIF 업로드 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-11-30. `📐 SPEC_NEEDED`(2026-11-30 신규 요구사항 12건 중 사실 확인 완료 1건 제외 설계·판단 대상 11건) 산출물임. 명세·제품 결정·인수 기준만 담으며 `src/**`·`src-tauri/**`·`sql/**`·`public/**`·`supabase/**`는 수정하지 않음. Run 등록·격리 워크트리 생성·모델 배정은 Orchestrator가 이 문서를 근거로 순차 수행함.
> 선행 기준 문서: [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](r119-galaxy-attendance-and-tauri-tray-spec.md), [`docs/r113-r116-data-budget-public-spec.md`](r113-r116-data-budget-public-spec.md) §4·§5·§6, [`docs/push-notification-research.md`](../../push-notification-research.md), [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql).

## 0. 요구사항 12건 전체 분류 및 Run 분할 개요

| 원문 번호 | 배정 ID | 요약 | DB / Rust 변경 | 실행 구분 |
| :-: | :--- | :--- | :--- | :--- |
| ④ | *(확인 완료)* | 정기 구독 자동 확정(`R107-C` `auto_confirm_due_expenses`) 동작 확인 — 매일 08:50 KST 배치에서 스토어 결제수단·활성·`auto_confirm = true` 템플릿의 기한 도래(`today-2 ~ today`) `PLANNED` 지출을 정가로 자동 확정 후 다음 회차 생성 및 `EXPENSE_AUTO_CONFIRMED` 요약 알림 적재 확인 완료 | 없음 | 추가 구현 불필요 |
| ⑧ | `R120-A` | 매주 일요일 24:00(= 월요일 00:00 KST) 갤럭시 스토어 주간 출석체크 링크(`galaxy_store_attendance_url`) 자동 초기화(비우기) | DB(`pg_cron`·함수·보조 타임스탬프) 🐳 | **Run 1 (`R120`)** |
| ⑨ | `R120-B` | 게임 월 예산 알림(`enqueue_game_budget_notifications`)을 확정 지출(`CONFIRMED`) 기준으로 전환하고 80% 알림 폐지(100% 도달 월 1회만 유지) | DB(함수)·설정 문구 🐳 | **Run 1 (`R120`)** |
| ⑪ | `R120-C` | 기타 건의(`feedback_requests`) 사용자당 KST 1일 최대 3건 제한(트리거 직렬화 + 모달 잔여 횟수 표시, 관리자 무제한) | DB(트리거)·클라이언트 🐳 | **Run 1 (`R120`)** |
| ⑩ | `R120-D` | 모바일 상단 푸시 알림 클릭 시 앱 미실행·알림만 삭제되는 현상 수정(`public/sw.js` `notificationclick` 포커스 선행 및 `openWindow` 폴백 보장) | 없음 (`public/sw.js`) | **Run 1 (`R120`)** |
| ① | `R121-A` | 설정(`/dashboard/settings`) 단일 페이지 내 `[개인 / 알림]` 상단 탭 분할(`?tab=notifications` 지원, `UserRequestsCard`는 `[개인]` 배치) | 없음 | **Run 2 (`R121`)** |
| ⑫ | `R121-B` | `[개인]` 설정에 Tauri 데스크톱 전용 시작 기본 해상도 선택(`720p: 1280×720` / `900p: 1600×900` 기본, 웹/PWA 비표시, 즉시 적용·재시작 유지) | Rust(`src-tauri`) + UI | **Run 2 (`R121`)** |
| ⑤·⑥ | `R121-C` | 주차별 리스트 지출 행 결제 예정일(`DD(요일)`)·`[확정]` 버튼(결제 확정 모달 호출) 추가 및 연결 지출이 모두 확정된 일정 행 어둡게 표시 | 없음 | **Run 2 (`R121`)** |
| ⑦ | `R121-D` | 캐릭터 페이지 구독 게임 가로 목록(`overflow-x-auto`) 등 기본 스크롤바 노출 해소(`globals.css` Chromium `scrollbar-width` 충돌 분리) | 없음 | **Run 2 (`R121`)** |
| ② | `R122` | 개인 이미지 4종(프로필 아바타·커스텀 게임/캐릭터 아이콘·캘린더 로컬 배경) 애니메이션 GIF 원본 업로드 허용(최대 2MB, 공용 카탈로그는 정적 WebP 유지) | DB·Storage(`user-icons`)·클라이언트 🐳 | **Run 3 (`R122`)** |
| ③ | `R123` | 홍보용 테스트 계정 삽입을 위한 9~11월 더미 지출 CSV 생성 — 사용자가 향후 예시 CSV를 직접 제공할 때 생성·안내함 | 없음 | **후순위 보류 (`⏸️ 예시 CSV 대기`)** |

## 1. 사용자 확정 결정 (`U1` ~ `U8`, 2026-11-30)

| ID | 항목 | 확정 결정 |
| :-: | :--- | :--- |
| `U1` | 설정 페이지 분할 및 건의 카드 배치 | 단일 페이지(`/dashboard/settings`) 내 상단 `[개인 / 알림]` 2탭 전환(`?tab=notifications` 쿼리 연동)으로 구현하며, `UserRequestsCard`(요청·건의 내역)는 `[개인]` 탭에 배치함 |
| `U2` | Tauri 시작 기본 해상도 프리셋 | 초기 안건의 `720 / 1080` 대신 현행 기본 창 비율에 맞춰 **`720p (1280×720)` / `900p (1600×900, 기본값)`** 2종으로 변경함(웹·모바일 PWA에서는 비표시) |
| `U3` | GIF 애니메이션 업로드 범위·용량 | **개인 이미지 전체**(프로필 아바타, 구독 게임 커스텀 아이콘, 보유 캐릭터 커스텀 아이콘, 대시보드 캘린더 로컬 배경)에 GIF 원본(최대 `2 MiB`) 업로드를 허용하고, 공용 카탈로그(`game-assets`·분류 아이콘·건의 첨부)는 정적 WebP를 유지함 |
| `U4` | 홍보용 더미 CSV 생성(`R123`) | 당장 구현하지 않는 **후순위 요구사항**으로 분류함. 이후 사용자가 예시 CSV를 직접 제공하면 이를 기반으로 9~11월 더미 CSV를 생성해 테스트 계정의 `[CSV 가져오기]`로 삽입함 |
| `U5` | 주차별 지출 `[확정]` 및 일정 흐림 기준 | `[확정]` 버튼 클릭 시 기존 결제 확정 모달(할인·포인트·결제수단 확인)을 호출하며, 연결된 지출이 1건 이상 존재하고 미확정(`PLANNED`) 없이 모두 확정(`CONFIRMED`)된 일정 행을 어둡게 표시함 |
| `U6` | 게임 월 예산 초과 알림 개선 | 예정 지출(`PLANNED`)을 제외하고 **실제 확정 지출(`CONFIRMED`)만 집계**하며, 80% 사전 경고(`GAME_BUDGET_80`)는 폐지하고 **100% 도달 시 게임당 월 1회(`GAME_BUDGET_100`)** 만 발송함 |
| `U7` | 유저 건의 1일 최대 3건 제한 범위 | **기타 건의(`feedback_requests`)에만** KST 기준 1일 최대 3건 제한을 적용함(`PENDING`/`ANSWERED`/`CLOSED` 상태 불문 당일 등록분 합산, 게임·일정·캐릭터 카탈로그 제보는 제외, 관리자는 무제한) |
| `U8` | 브랜치 동기화 및 `R116` 대비 우선순위 | 원격 `origin/main`(`R119` 반영본)과 로컬 `main`을 먼저 동기화(`a4e7191` 완료)한 뒤, 신규 요구사항(`R120` → `R121` → `R122`)을 대기 중인 `R116`보다 우선 착수함 |

---

## 2. Run 1 — `R120`: 알림 주기·예산 기준·건의 제한 SQL 및 모바일 푸시 클릭 수정 (`r120-alerts-feedback-limit-and-sw`) 🐳

### 2.1 설계 결정 (`R120-A` ~ `R120-D`)

#### A. 매주 일요일 24:00(= 월요일 00:00 KST) 갤럭시 스토어 주간 링크 초기화 (`R120-A`)

- **배경**: `R119`에서 도입된 `public.notification_settings.galaxy_store_attendance_url`은 삼성 갤럭시 스토어의 주간 출석체크 이벤트 공유 링크를 저장하며, 이벤트 링크가 매주 월요일 00:00 KST마다 새로 갱신되므로 지난주 링크를 자동으로 비워야 함.
- **DB 스키마·트리거·크론 설계 (`sql/migrations/MIGRATION_R120_ALERTS_AND_FEEDBACK_LIMIT.sql`)**:
  1. `public.notification_settings`에 `galaxy_store_url_updated_at TIMESTAMPTZ` 열을 추가함. 기존 행 중 `galaxy_store_attendance_url IS NOT NULL AND galaxy_store_url_updated_at IS NULL`인 행은 마이그레이션 시 `COALESCE(updated_at, NOW())`로 백필함.
  2. `BEFORE INSERT OR UPDATE ON public.notification_settings` 트리거 `trg_notification_settings_galaxy_url_timestamp`(함수 `public.sync_galaxy_store_url_updated_at()`)를 두어:
     - `NEW.galaxy_store_attendance_url IS NULL`이면 `NEW.galaxy_store_url_updated_at := NULL`;
     - `TG_OP = 'INSERT'`이거나 `NEW.galaxy_store_attendance_url IS DISTINCT FROM OLD.galaxy_store_attendance_url`이면 `NEW.galaxy_store_url_updated_at := NOW()`로 자동 기록함.
  3. 주간 초기화 함수 `public.reset_weekly_galaxy_store_attendance_urls() RETURNS INTEGER` (`SECURITY DEFINER SET search_path = public`, `service_role` 전용 실행 권한):
     - `galaxy_store_attendance_url IS NOT NULL`인 모든 행에 대해 `galaxy_store_attendance_url = NULL, galaxy_store_url_updated_at = NULL, updated_at = NOW()`로 갱신하고 처리 건수를 반환함.
     - **주의**: `galaxy_store_attendance` 알림 ON/OFF 불리언 값은 변경하지 않음(월요일 09:00 KST 알림 수신 시 브리지 페이지 `/dashboard/open-galaxy-store`가 링크 미등록 안내 및 갤럭시 스토어 앱 실행·설정 이동 버튼을 표시함).
  4. `pg_cron` 주간 스케줄 등록 (`cron.job` 존재 시 재등록 멱등 블록):
     - 잡 이름: `'chronoledger-galaxy-url-weekly-reset'`
     - 크론 식: `'0 15 * * 0'` (일요일 15:00 UTC = **월요일 00:00 KST = 일요일 24:00 KST**).
  5. 크론 지연 대비 보조 가드: `public.enqueue_daily_notifications()` 8번 절(`GALAXY_STORE_ATTENDANCE`) 실행 직전에, 현재 KST 주의 시작 시각 `v_week_start_utc := date_trunc('week', NOW() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul'`(PostgreSQL ISO 주 기준 월요일 00:00:00 KST) 이전에 저장된 링크(`galaxy_store_attendance_url IS NOT NULL AND (galaxy_store_url_updated_at IS NULL OR galaxy_store_url_updated_at < v_week_start_utc)`)를 먼저 `NULL`로 정리함.

#### B. 게임 월 예산 초과 알림 확정 지출 100% 단일화 (`R120-B`)

- **SQL 변경 (`public.enqueue_game_budget_notifications(p_today DATE)`)**:
  1. `public.expenses` 조인 조건에서 `'PLANNED'`를 제외하고 **`e.status = 'CONFIRMED'`** 및 **`e.target_date >= v_month_start AND e.target_date < v_next_month`** 만 합산함.
  2. 80% 임계치(`'GAME_BUDGET_80'`) 적재 분기를 제거하고, **`WHERE u.used >= u.monthly_budget`** 인 경우에만 `kind = 'GAME_BUDGET_100'` 1건을 적재함(`ON CONFLICT (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL DO NOTHING` 유지로 게임·월당 최대 1건 보장).
  3. 알림 제목은 `'게임 월 예산을 모두 사용했습니다'`, 본문은 `left(coalesce(nullif(btrim(u.game_name), ''), '게임'), 100) || ' 이번 달 확정 지출이 월 예산에 도달했습니다. 지출 관리에서 확인하세요.'` 로 갱신함.
  4. **과거 데이터 호환**: `public.notifications`의 `notifications_kind_check` 제약 및 클라이언트 타입에는 이미 적재된 과거 `'GAME_BUDGET_80'` 알림 행이 깨지지 않도록 `'GAME_BUDGET_80'` 허용값을 그대로 유지함. `enqueue_monthly_report_notifications()`(매월 1일 전월 확정 지출 리포트)의 전월 초과 게임 수 집계도 동일하게 전월 `CONFIRMED` 지출 기준으로 정합성을 맞춤(기존 `B9`의 전월 귀속은 이미 확정 후 시점이나 `status = 'CONFIRMED'` 단일 기준으로 명시 일치).
- **클라이언트 문구 갱신 (`src/components/settings/notification-settings-card.tsx`)**:
  - `game_budget_alert` 스위치 설명을 `'구독 게임의 이번 달 확정 지출이 설정한 월 예산(100%)에 도달하면 알림을 받습니다.'`로 수정함.

#### C. 기타 건의(`feedback_requests`) KST 1일 최대 3건 제한 (`R120-C`)

- **DB 방어선 (`public.enforce_daily_feedback_request_limit()`)**:
  1. `BEFORE INSERT ON public.feedback_requests FOR EACH ROW` 트리거 `trg_enforce_daily_feedback_limit`을 생성함(`SECURITY DEFINER SET search_path = public`, 함수 직접 호출 권한은 `PUBLIC, anon, authenticated`에서 `REVOKE`).
  2. 관리자 예외: `coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = NEW.user_id AND u.role = 'admin')` 이면 횟수 제한 없이 통과함.
  3. 동시성 직렬화 및 KST 일자 경계 계산:
     - `PERFORM pg_advisory_xact_lock(hashtext('feedback_daily_limit:' || NEW.user_id::text));` 로 동일 사용자의 병렬 `INSERT` 경쟁 상태를 차단함.
     - `v_kst_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;`
     - `v_day_start := (v_kst_today::timestamp AT TIME ZONE 'Asia/Seoul');`
     - `v_day_end := ((v_kst_today + 1)::timestamp AT TIME ZONE 'Asia/Seoul');`
     - `SELECT count(*) INTO v_count FROM public.feedback_requests WHERE user_id = NEW.user_id AND created_at >= v_day_start AND created_at < v_day_end;` (`request_status`가 `'PENDING'`, `'ANSWERED'`, `'CLOSED'` 어느 것이든 당일 생성분 모두 포함).
     - `IF v_count >= 3 THEN RAISE EXCEPTION '하루 최대 3건까지만 건의를 등록할 수 있습니다.' USING ERRCODE = 'check_violation'; END IF;`
  4. `game_requests`, `schedule_requests`, `character_requests` 테이블은 기존대로 일일 제한을 두지 않음.
- **클라이언트 UI (`src/components/game/request-submission-modal.tsx`)**:
  1. 본인 `feedback_requests` 목록 조회 `select`에 `created_at`을 추가해 KST 오늘(`getKstToday()`) 생성된 건수 `todayFeedbackCount`를 계산함(`created_at`을 `Asia/Seoul` `YYYY-MM-DD`로 변환해 비교).
  2. 비관리자(`role !== "admin"`)가 `기타 건의` 탭을 열었을 때 상단에 잔여 횟수 안내(`오늘 남은 건의 횟수: ${Math.max(0, 3 - todayFeedbackCount)} / 3건 · 매일 00:00 KST 초기화`)를 표시하고, 잔여 횟수가 `0`이면 제출 버튼을 비활성화하며 안내 문구(`오늘 등록 가능한 건의 횟수(3건)를 모두 사용했습니다.`)를 노출함. 제출 직후 재조회로 잔여 횟수를 즉시 갱신함.

#### D. 모바일 상단 푸시 알림 클릭 시 앱 실행·이동 보장 (`R120-D`, `public/sw.js`)

- **원인**: 기존 `notificationclick` 핸들러가 `windowClients` 매칭 시 비동기 `client.navigate(targetUrl)` 완료를 먼저 기다린 뒤 `client.focus()`를 호출해 모바일 브라우저/설치형 PWA(WebAPK)에서 일시적 사용자 활성화(transient user activation)가 만료되거나, 백그라운드 동결/비제어(`includeUncontrolled: true`) 창에서 `focus()` 실패 시 `self.clients.openWindow(targetUrl)` 폴백으로 넘어가지 않고 종료되어 알림만 닫히던 현상임.
- **수정 규격 (`public/sw.js`)**:
  1. `SHELL_CACHE` 상수를 `"chronoledger-shell-v9"`로 상향함.
  2. `notificationclick` 처리 순서:
     - 동일 출처(`new URL(client.url).origin === self.location.origin`) `windowClients`를 추출해 `visibilityState === "visible"`인 창을 앞세워 순회함.
     - 각 후보 클라이언트에 대해 `typeof client.focus === "function"`이면 **즉시 `await client.focus()`를 먼저 시도**함(사용자 제스처 활성화 유지).
     - `focus()`가 유효한 클라이언트 객체를 반환해 포그라운드 전환이 성공하면, 현재 URL이 `targetUrl`과 다를 때 `client.navigate(targetUrl)`를 시도함(내비게이션 예외는 무시하거나 클라이언트 유지).
     - 후보 클라이언트가 없거나 모든 후보에서 `focus()`가 reject/`null`을 반환한 경우, 반드시 **`return self.clients.openWindow(targetUrl)`** 를 호출해 OS가 PWA/브라우저 창을 실행하도록 보장함.
  3. Vitest 단위 테스트(`src/lib/sw-notification-click.test.ts` 등)로 ① 포커스 성공 후 `navigate` 호출 순서(`focus` → `navigate`), ② 백그라운드 창 `focus()` reject 시 `openWindow(targetUrl)` 폴백 호출, ③ 열린 창 없음 시 `openWindow(targetUrl)` 호출, ④ 외부 URL 주입 시 `/dashboard` 강제 정화 유지를 검증함.

### 2.2 인수 기준 (`R120`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| `120-1` | `reset_weekly_galaxy_store_attendance_urls()` 실행 시 저장된 `galaxy_store_attendance_url`과 `galaxy_store_url_updated_at`이 모두 `NULL`로 비워지고 `galaxy_store_attendance` 불리언 토글 값은 그대로 유지됨 | `TESTS.sql` |
| `120-2` | 지난주(현재 KST 주 월요일 00:00 이전)에 저장된 `galaxy_store_attendance_url`이 남아 있는 상태에서 `enqueue_daily_notifications()` 실행 시 보조 가드가 URL을 `NULL`로 정리하며, 이번 주 월요일 00:00 KST 이후 저장한 URL은 유지됨. `pg_cron`에 `'chronoledger-galaxy-url-weekly-reset'`(`'0 15 * * 0'`)이 등록됨 | `TESTS.sql` |
| `120-3` | `enqueue_game_budget_notifications()`가 `PLANNED` 지출만으로 월 예산 80%·100%를 넘긴 경우 알림을 0건 적재하고, `CONFIRMED` 지출 합계가 80%~99%일 때도 0건(`GAME_BUDGET_80` 미생성), `CONFIRMED` 합계가 100% 이상일 때만 게임·월당 `GAME_BUDGET_100` 1건을 적재함(과거 `GAME_BUDGET_80` 행 조회·제약 호환 유지) | `TESTS.sql` |
| `120-4` | 일반 사용자가 같은 KST 날짜에 `feedback_requests`를 3건까지 `INSERT` 성공하고 4번째 `INSERT`(`PENDING`/`ANSWERED`/`CLOSED` 상태 혼합 포함)는 `check_violation`(`하루 최대 3건까지만 건의를 등록할 수 있습니다.`)으로 거부됨. 다음 KST 날짜(00:00 KST 이후)에는 다시 등록 가능하며, 관리자와 `game_requests`·`schedule_requests`·`character_requests`는 4건 이상 등록 가능함 | `TESTS.sql` |
| `120-5` | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS 및 함수 본문 일치 | 🐳 격리 로컬 Supabase 2경로 |
| `120-6` | `RequestSubmissionModal` 기타 건의 탭이 KST 당일 등록 건수를 기준으로 잔여 횟수(`N / 3건`)를 표시하고 3건 도달 시(비관리자) 제출 버튼을 비활성화하며, 게임·일정·캐릭터 요청 탭은 영향받지 않음 | Vitest |
| `120-7` | `public/sw.js` `notificationclick`이 기존 동일 출처 창에 대해 `focus()`를 `navigate()`보다 먼저 호출하고, `focus()`가 reject되거나 `null`을 반환하면 `clients.openWindow(targetUrl)`로 폴백함 | Vitest |
| `120-8` | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build` 통과 및 결제·환불 RPC 무변경 | CI 표준 게이트 + diff |
| `120-9` | 운영 DB 마이그레이션 적용 및 웹 배포 후 모바일 실기기에서 상단 푸시 알림 탭 시 PWA/앱 화면이 즉시 포그라운드로 열리는지 확인 | 사용자 확인 |

---

## 3. Run 2 — `R121`: 설정 탭 분할·Tauri 시작 해상도·주차별 지출 확정/흐림·스크롤바 통일 (`r121-settings-tauri-weekly-and-scrollbar`)

### 3.1 설계 결정 (`R121-A` ~ `R121-D`)

#### A. 설정 페이지 `[개인 / 알림]` 탭 분할 (`R121-A`, `src/app/dashboard/settings/page.tsx`)

1. 상단 헤더 아래에 `Tabs` (`TabsList` 2열: `value="personal"` 라벨 `개인`, `value="notifications"` 라벨 `알림`)를 배치함.
2. 쿼리 파라미터 연동(정적 export 호환):
   - 클라이언트 마운트 시 `new URLSearchParams(window.location.search).get("tab") === "notifications"`이면 초기 탭을 `"notifications"`로 선택함(그 외 기본값 `"personal"`).
   - 사용자가 탭을 전환하면 `window.history.replaceState(null, "", nextTab === "notifications" ? "/dashboard/settings?tab=notifications" : "/dashboard/settings")`로 주소창을 갱신함.
3. 탭별 카드 배치:
   - **`[개인]` 탭**: `ProfileAvatarCard` → `ProfileNicknameCard` → `DesktopResolutionCard`(Tauri 런타임 전용) → `FinanceSettingsCard` → `StoreWalletWidget` → `{!isAdmin && <UserRequestsCard />}` → `일정 표시 설정` 카드 → `{user?.id && <DataExportCard userId={user.id} />}` → `계정 삭제` 카드.
   - **`[알림]` 탭**: `{user?.id && <NotificationSettingsCard userId={user.id} />}`.
4. `/dashboard/open-galaxy-store/page.tsx` 내 `'알림 설정으로 이동'` 링크(저장 링크 상태·폴백 상태 모두)를 `/dashboard/settings?tab=notifications`로 갱신함.

#### B. Tauri 데스크톱 전용 시작 기본 해상도 설정 (`R121-B`, `720p` / `900p`)

1. **표시 경계**: `isTauriDesktop()`이 `true`일 때만 `[개인]` 탭에 `시작 기본 해상도` 카드(`src/components/settings/desktop-resolution-card.tsx`)를 렌더링함. 일반 웹 브라우저와 모바일/데스크톱 PWA에서는 카드를 렌더링하지 않음.
2. **해상도 프리셋**:
   - `'720p'` → 논리 크기 `1280 × 720`
   - `'900p'` → 논리 크기 `1600 × 900` *(기본값, 현행 `tauri.conf.json`과 동일)*
   - 최소 창 크기(`960 × 540`)와 실행 중 사용자 자유 리사이즈(`resizable: true`)는 그대로 유지함.
3. **Rust 영속화 및 즉시 적용 (`src-tauri/src/lib.rs`)**:
   - 저장 파일: `app.path().app_config_dir()` 하위 `desktop-prefs.json` (`{"startup_resolution":"900p"}`). 파일 미존재·손상·미허용 값일 때는 오류 없이 `"900p"`로 폴백함.
   - Tauri 커맨드 등록:
     - `get_startup_resolution(app: tauri::AppHandle) -> String`: 저장된 `"720p"` 또는 `"900p"` 반환.
     - `set_startup_resolution(resolution: String, app: tauri::AppHandle) -> Result<String, String>`: `"720p"` / `"900p"`만 허용(그 외 `Err`), `desktop-prefs.json`에 저장한 뒤 `"main"` 창이 전체화면/최대화 상태가 아니면 `window.set_size(tauri::Size::Logical(tauri::LogicalSize::new(w, h)))` 및 `window.center()`를 즉시 실행함.
   - `setup` 단계 초기 적용: 저장값이 `"720p"`이면 앱 시작 시 `"main"` 창에 `LogicalSize::new(1280.0, 720.0)` 및 `center()`를 적용해 초기 깜빡임 없이 선택한 해상도로 시작하게 함.

#### C. 주차별 리스트 지출 예정일·`[확정]` 버튼 및 확정 일정 어둡게 표시 (`R121-C`)

1. **주차별 지출 행 개선 (`src/components/calendar/weekly-schedule-list.tsx`)**:
   - 각 지출 행 좌측에 날짜 `expense.date`(`YYYY-MM-DD`)로부터 계산한 **`DD(요일)`** 배지(예: `05(목)`, `15(일)`, `data-testid="expense-due-date"`)를 고정 폭으로 표시함.
   - 행 레이아웃은 중첩 `<button>`을 피하기 위해 바깥 컨테이너 `div` 안에 ① 상세 열람 버튼(`onSelectExpense?.(expense.id)`, 날짜·제목·상태·금액 포함)과 ② `expense.status === "PLANNED" && onConfirmExpense`일 때만 노출되는 우측 **`[확정]`** 버튼(`onClick={() => onConfirmExpense(expense.id)}`, `disabled={confirmDisabled}`, `aria-label={`${expense.title} 확정`}`)을 형제로 배치함.
   - `dashboard/page.tsx`에서 `onConfirmExpense={(id) => { const found = expenses.find((e) => e.id === id && e.status === "PLANNED"); if (found) setPayingExpense(found); }}` 및 `confirmDisabled={!isOnline}`을 전달해, 클릭 시 기존 결제 확정 모달(`<ExpenseModal plannedExpense={payingExpense} />`)이 열리게 함.
   - `expense.status === "CONFIRMED"`인 지출 행은 `opacity-65` 클래스로 예정 지출과 시각적 위계를 구분함.
2. **연결 지출 확정 일정 어둡게 표시 (`src/app/dashboard/page.tsx` + `weekly-schedule-list.tsx`)**:
   - `dashboard/page.tsx`의 `EXPENSE_COLUMNS`에 `schedule_id, pickup_schedule_id`를 추가함(`ExpenseRow` 인터페이스 동기화).
   - 로그인 상태에서 현재 로드된 지출(`status !== "CANCELLED"`)을 순회하여 각 지출이 참조하는 일정 ID(`schedule_id`, `pickup_schedule_id` 중 non-null 값 모두)별로 `{ plannedCount, confirmedCount }`를 집계함.
   - **`confirmedCount >= 1 && plannedCount === 0`**(연결된 지출이 최소 1건 있고 미확정 예정 지출 없이 모두 확정됨)을 만족하는 일정 ID 집합 `confirmedScheduleIds: ReadonlySet<string>`을 계산해 `WeeklyScheduleList`에 prop으로 전달함(게스트 모드는 미전달).
   - `WeeklyScheduleList`의 일정 타임라인에서 `confirmedScheduleIds?.has(schedule.id)`가 참인 일정 카드 버튼에 `opacity-55` 스타일과 `data-expense-confirmed="true"` 속성을 적용함(날짜 선택·관심 일정 토글 동작은 유지).

#### D. 캐릭터 페이지 가로 스크롤바 등 잔여 기본 스크롤바 통일 (`R121-D`, `src/app/globals.css`)

- **원인**: `globals.css` `@layer base`에 `* { scrollbar-width: thin; scrollbar-color: ... }`가 전역 선언되어 있어, Chromium 121+ 및 Tauri WebView2가 표준 속성 존재 시 `*::-webkit-scrollbar` / `*::-webkit-scrollbar-button { display: none }` 캡슐 규칙을 무시하고 OS 네이티브 스크롤바(가로 스크롤 시 양끝 화살표 버튼 및 각진 트랙 노출)로 렌더링함.
- **해결**:
  - `* { scrollbar-width: thin; scrollbar-color: ... }` 규칙을 `@supports not selector(::-webkit-scrollbar)` 내부로 이동시켜 `::-webkit-scrollbar` 미지원 브라우저(Firefox)에서만 폴백으로 작동하게 함.
  - Chromium·Safari·WebView2에서는 `*::-webkit-scrollbar`(폭·높이 6px, 투명 트랙, 화살표 버튼 `display: none`, 투명 1px 보더 + `rounded-full` 캡슐 thumb, 호버 시 `--primary` 강조)가 `characters/page.tsx`의 구독 게임 가로 내비게이션(`overflow-x-auto`)을 포함한 모든 세로·가로 내부 스크롤 컨테이너에 동일하게 적용되게 함(`html`·`body` 바깥 스크롤바 숨김 규칙은 그대로 유지).

### 3.2 인수 기준 (`R121`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| `121-1` | `/dashboard/settings`가 `[개인]`(기본)·`[알림]` 2탭으로 렌더링되며, `[개인]` 탭에 프로필·닉네임·재무·지갑·요청 내역(비관리자)·일정 표시·데이터 내보내기·계정 삭제가 표시되고 `[알림]` 탭에 `NotificationSettingsCard`가 표시됨 | Vitest |
| `121-2` | `/dashboard/settings?tab=notifications`로 진입 시 `[알림]` 탭이 즉시 활성화되며, `/dashboard/open-galaxy-store`의 알림 설정 이동 링크가 `/dashboard/settings?tab=notifications`를 가리킴 | Vitest |
| `121-3` | `DesktopResolutionCard`가 Tauri 데스크톱 런타임에서만 `[개인]` 탭에 노출되고 웹·모바일 PWA 런타임에서는 렌더링되지 않음. `720p (1280×720)` / `900p (1600×900)` 선택 시 `set_startup_resolution` Tauri 커맨드가 호출되며, Rust 측이 유효값만 허용해 `desktop-prefs.json` 저장 및 창 리사이즈·시작 크기 반영을 수행함 | Vitest + `cargo check` |
| `121-4` | `WeeklyScheduleList` 지출 행마다 `DD(요일)` 예정일/결제일 배지가 표시되고, `PLANNED` 행에만 `[확정]` 버튼이 노출되어 클릭 시 상세 모달 대신 결제 확정 모달(`ExpenseModal` `plannedExpense`)을 호출함(오프라인 시 비활성화, 중첩 `<button>` 없음) | Vitest |
| `121-5` | 연결된 지출(`schedule_id` 또는 `pickup_schedule_id`)이 1건 이상이고 모두 `CONFIRMED`인 일정은 주차별 타임라인에서 `data-expense-confirmed="true"`(`opacity-55`)로 어둡게 표시되며, 연결 지출이 없거나 `PLANNED` 지출이 1건이라도 남은 일정 및 게스트 모드는 기존 밝기를 유지함 | Vitest |
| `121-6` | `src/app/globals.css`에서 `scrollbar-width: thin`이 `@supports not selector(::-webkit-scrollbar)`로 격리되고 `*::-webkit-scrollbar`(가로 `height: 6px`·화살표 숨김·캡슐 thumb) 및 `html`/`body` 외부 스크롤바 숨김이 유지됨 | CSS 검사 + 빌드 |
| `121-7` | `cargo check --manifest-path src-tauri/Cargo.toml`·`cargo metadata --locked`·`tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build` 통과 | CI·Rust 게이트 |
| `121-8` | 웹 배포 및 데스크톱 빌드에서 설정 탭 전환, 캐릭터 가로 스크롤바 캡슐 표시, 주차별 지출 확정 모달 호출, Tauri `720p`/`900p` 즉시 변경·재시작 유지 확인 | 사용자 확인 |

---

## 4. Run 3 — `R122`: 개인 이미지 전체 GIF 애니메이션 업로드 지원 (`r122-personal-gif-uploads`) 🐳

### 4.1 설계 결정

1. **지원 경계**:
   - **개인 이미지 4종 GIF 원본 허용**:
     1. 프로필 아바타 (`user-icons` 버킷: `{uid}/profile.webp` 또는 `{uid}/profile.gif`)
     2. 구독 게임 커스텀 아이콘 (`user-icons` 버킷 + `user_games.custom_icon_path`: `{uid}/{gameId}.webp` 또는 `{uid}/{gameId}.gif`)
     3. 보유 캐릭터 커스텀 아이콘 (`user-icons` 버킷 + `user_characters.custom_icon_path`: `{uid}/characters/{characterId}.webp` 또는 `{uid}/characters/{characterId}.gif`)
     4. 대시보드 캘린더 커스텀 배경 (`src/lib/calendar-bg-storage.ts` IndexedDB 로컬 Blob 저장)
   - **공용·인라인 이미지 현행 정적 WebP 유지**:
     - `game-assets` 공개 버킷(게임·캐릭터 기본 아이콘), `game_classification_icons`(64×64 속성 아이콘 Data URL), `character_requests`·`schedule_requests`(제보용 인라인 Data URL)는 용량·SW 캐시 보호를 위해 현행 정적 WebP(PNG/JPG/JPEG/WebP 입력 → WebP 변환, 100KB/20KB 상한)를 그대로 유지함.
2. **클라이언트 GIF 검증 및 프레임 보존 (`src/lib/image-resizer.ts`)**:
   - 상수 `MAX_GIF_INPUT_SIZE = 2 * 1024 * 1024` (`2,097,152 bytes`, 2MB), `MAX_GIF_DIMENSION = 4096`.
   - 개인 이미지 업로드용 헬퍼 `preparePersonalImageBlob(source: File | string, outputSize?: number): Promise<{ blob: Blob; contentType: "image/webp" | "image/gif"; ext: "webp" | "gif" }>` 추가:
     - `File`이 `image/gif`이거나 첫 6바이트가 `GIF87a`/`GIF89a`(`47 49 46 38 37 61` / `47 49 46 38 39 61`)인 경우:
       - 용량이 `2MB`를 초과하면 `"GIF 이미지는 2MB 이하만 업로드 가능합니다."` 오류 발생.
       - 매직 바이트 불일치 또는 `HTMLImageElement` 로드 실패 시 `"올바른 GIF 이미지 파일이 아닙니다."` 오류 발생, 가로 또는 세로가 `4096px` 초과 시 `"GIF 해상도는 가로·세로 4096px 이하만 지원합니다."` 오류 발생.
       - `<canvas>` 재인코딩을 생략하고 원본 바이트 `Blob`(`type: "image/gif"`)과 `ext: "gif"`를 그대로 반환해 모든 애니메이션 프레임을 보존함(렌더링 시 기존 `object-cover` CSS로 1:1 정방형 또는 캘린더 배경 비율 처리).
     - 외부 이미지 URL 입력(`fetchImageFile`) 시: 직접 `fetch` 응답이 `image/gif`이면 그대로 `File`로 감싸 위 GIF 검증을 통과시키고, CORS 실패로 `wsrv.nl` 프록시를 호출할 때 원본 URL 경로가 `.gif`(대소문자 무관)로 끝나면 `output=gif` 및 `n=-1`(애니메이션 전체 프레임 유지) 파라미터를 사용함(그 외 정적 이미지는 기존 `output=webp` 유지).
     - PNG/JPG/JPEG/WebP 입력은 기존 `resizeImageToWebP(file, outputSize)`(5MB 이하 입력 → 256×256 WebP 100KB 이하)를 그대로 호출해 `{ blob, contentType: "image/webp", ext: "webp" }`를 반환함.
   - 데스크톱 AI 업스케일러(`src/lib/image-upscaler.ts` `isLowResolutionFile`): GIF 파일(`file.type === "image/gif"`)은 정적 업스케일 시 애니메이션이 소실되므로 후보 판정에서 `false`를 반환해 AI 업스케일 토글을 노출하지 않음.
   - 개인 이미지 선택 `<input type="file" accept=...>` 속성(프로필 아바타, 게임 커스텀 아이콘, 캐릭터 커스텀 아이콘, 공용 `ImageSourceDialog`의 개인 모드, 캘린더 배경 커스터마이저)에 `image/gif`를 추가함(공용/관리자 전용 호출부에서는 `allowGif` prop 기본값 `false`로 구분).
3. **Storage 업로드·다운로드 및 반대 확장자 자동 정리 (`src/lib/storage-upload.ts`)**:
   - 슬롯별 객체 경로를 `{basePath}.webp` 또는 `{basePath}.gif`로 관리함(`blob.type === "image/gif"`이면 `.gif`, 아니면 `.webp`).
   - 업로드 성공 직후 동일 슬롯의 반대 확장자 객체(예: `.gif` 업로드 시 기존 `.webp`, `.webp` 업로드 시 기존 `.gif`)가 폴더 목록에 존재하면 비동기로 삭제(실패 시 무시)하고 `folderNamesCache` 및 `userIconCache`를 갱신함.
   - 다운로드 시 `customIconPath` 인자가 전달되면 해당 경로를 우선 조회하고, 전달되지 않는 경로(프로필 아바타 `downloadProfileAvatar`, 기존 호출부 호환)는 `listFolderNames(folder)`에서 `{name}.gif` 존재 여부를 먼저 확인한 뒤 없으면 `{name}.webp`를 확인함. 삭제(`deleteUserIcon`, `deleteCustomCharacterIcon`, `deleteProfileAvatar`)는 존재하는 확장자(`.gif`·`.webp`)를 모두 제거함.
   - `user_games.custom_icon_path`와 `user_characters.custom_icon_path` DB 열에는 업로드된 실제 객체 경로(`{uid}/{gameId}.{ext}`, `{uid}/characters/{charId}.{ext}`)를 기록함.
4. **DB·Storage 마이그레이션 (`sql/migrations/MIGRATION_R122_PERSONAL_GIF_ICONS.sql`) 🐳**:
   - `storage.buckets`에 비공개 `user-icons` 버킷 구성을 명시적 멱등 선언:
     ```sql
     INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
     VALUES ('user-icons', 'user-icons', false, 2097152, ARRAY['image/webp', 'image/gif'])
     ON CONFLICT (id) DO UPDATE
     SET public = false,
         file_size_limit = EXCLUDED.file_size_limit,
         allowed_mime_types = EXCLUDED.allowed_mime_types;
     ```
   - `storage.objects`의 `"Users upload own icons"`(INSERT) 및 `"Users update own icons"`(UPDATE `WITH CHECK`) 정책에 경로 traversal 차단 및 허용 경로·확장자 정규식 가드를 추가함:
     ```sql
     bucket_id = 'user-icons'
     AND (storage.foldername(name))[1] = auth.uid()::text
     AND position('..' IN name) = 0
     AND name ~ ('^' || auth.uid()::text || '/(profile|[0-9a-f-]{36}|characters/[0-9a-f-]{36})\.(webp|gif)$')
     ```
   - `public.user_characters`의 `custom_icon_path` `CHECK` 제약을 `.webp` 및 `.gif` 모두 허용하도록 교체함(`custom_icon_path IS NULL OR custom_icon_path IN (user_id::text || '/characters/' || character_id::text || '.webp', user_id::text || '/characters/' || character_id::text || '.gif')`).
   - `public.user_games`에도 `chk_user_games_custom_icon_path`(`custom_icon_path IS NULL OR custom_icon_path IN (user_id::text || '/' || game_id::text || '.webp', user_id::text || '/' || game_id::text || '.gif')`, 기존 위반 행 유무 점검 가드 포함)를 추가함.
   - CSP(`scripts/inject-csp.mjs`)는 이미 `img-src 'self' data: blob: https:`를 포함하므로 변경하지 않음(`public/sw.js`도 비공개 `user-icons` 요청을 가로채지 않는 기존 불변식 유지).

### 4.2 인수 기준 (`R122`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| `122-1` | `user-icons` 버킷이 `public = false`, `file_size_limit = 2097152`, `allowed_mime_types = ['image/webp', 'image/gif']`로 설정되고, 본인 폴더의 `profile.(webp|gif)`·`{game_uuid}.(webp|gif)`·`characters/{char_uuid}.(webp|gif)`만 업로드 허용되며 `.svg`/`.html`/`..`/타 사용자 폴더 업로드는 RLS에서 차단됨 | `TESTS.sql` |
| `122-2` | `user_characters.custom_icon_path`와 `user_games.custom_icon_path`에 `.webp` 및 `.gif` 경로 모두 저장 가능하고 그 외 확장자·타인 UID 경로는 `check_violation`으로 거부됨. 공용 `game-assets` 버킷은 기존 `image/webp`·100KB 제한 불변임 | `TESTS.sql` |
| `122-3` | 마이그레이션 2회 연속 실행 멱등, 업그레이드·신규 2경로 모두 `TESTS.sql` 전체 PASS | 🐳 격리 로컬 Supabase 2경로 |
| `122-4` | 유효 GIF(`GIF89a`/`GIF87a`, 2MB 이하) 입력 시 Canvas 변환 없이 원본 GIF 바이트가 그대로 보존되고, 2MB 초과 GIF·비정상 시그니처 위장 파일(예: HTML 바이트에 `type: "image/gif"` 부여)·4096px 초과 GIF는 명확한 한국어 오류로 거부됨 | Vitest |
| `122-5` | 프로필 아바타·게임 커스텀 아이콘·캐릭터 커스텀 아이콘에서 `.webp` → `.gif` 또는 `.gif` → `.webp` 교체 시 반대 확장자 이전 객체가 정리되고 새 이미지가 즉시 표시되며, 캘린더 배경에도 애니메이션 GIF 업로드·미리보기·복원이 동작함 | Vitest |
| `122-6` | 관리자 카탈로그(`game-assets`), 분류 아이콘(`game_classification_icons`), 카탈로그 제보 첨부는 정적 WebP 전용으로 유지되며 GIF 선택 시 AI 업스케일 토글이 비노출됨 | Vitest |
| `122-7` | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build` 통과 | CI 표준 게이트 |
| `122-8` | 운영 DB 마이그레이션 적용 및 배포 후 프로필 아바타·구독 게임·캐릭터·캘린더 배경에 움직이는 GIF 업로드·새로고침 유지 확인 | 사용자 확인 |

---

## 5. 후순위 보류 안건 — `R123`: 홍보용 9~11월 더미 지출 CSV 생성 (`⏸️ 예시 CSV 대기`)

- **목적 (결정 `U4`)**: 홍보 화면·테스트 계정 시연을 위한 9~11월 지출 내역 더미 CSV 생성 및 테스트 계정 삽입.
- **처리 방식**: 현 시점에서는 코드/스크립트 Run을 열지 않고 `docs/handoff.md` 예약·보류 요약 및 `docs/to-do.md`에 `⏸️ 보류 (사용자 예시 CSV 제공 대기)`로 기록함. 이후 사용자가 예시 CSV를 제공하면 `R113`/`R115` 자체 내보내기·가져오기 규격 호환 9~11월 더미 CSV를 생성하고, 테스트 계정의 지출 관리 `[CSV 가져오기]`(`import_confirmed_expenses`, 자산·포인트 원장 미오염 + 배치 1클릭 취소 지원)로 안전하게 삽입함.

---

## 6. 전체 실행 순서 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

> **진행 순서**: **`R120` → `R121` → `R122` → `R116`(재개)**. 한 시점에 하나의 Run만 활성(`▶ READY`)으로 운영함.

| 순서 | Run ID | Step 구성 및 권장 모델 (Fallback 체인) | 주요 게이트 |
| :-: | :--- | :--- | :--- |
| **1** | `R120` (`r120-alerts-feedback-limit-and-sw`) | • **Step 1 (Maker — SQL·크론·트리거 🐳)**: **GPT Codex** *(Fallback 1: Gemini 4 Neon `High` / Claude Opus `High`, Fallback 2: Gemini 4 Hydrogen `Medium`)*<br>• **Step 2 (Maker — SW 클릭·건의 모달 UI·설정 문구·Vitest)**: **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot)*<br>• **Step 3 (Reviewer & Local DB Gate 🐳)**: **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High`)*<br>• **Step 4 (사용자)**: 운영 DB 마이그레이션 적용·웹 배포·모바일 푸시 탭 실기기 확인 | 🐳 로컬 DB 2경로 + `TESTS.sql` + Vitest + `next build` |
| **2** | `R121` (`r121-settings-tauri-weekly-and-scrollbar`) | • **Step 1 (Maker — 설정 2탭·Tauri 해상도·주차별 확정/흐림·스크롤바)**: **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(다중 컴포넌트 상태 + Tauri Rust 창 제어; Fallback 1: Claude Opus `High`, Fallback 2: Claude Sonnet `Medium`)*<br>• **Step 2 (Reviewer & Rust Gate)**: **GPT Codex** *(Fallback 1: Claude Opus `High`, Fallback 2: Claude Sonnet `Medium`)*<br>• **Step 3 (사용자)**: 웹 배포·데스크톱 릴리스(`desktop-vX.Y.Z`) 및 실화면/해상도 확인 | `cargo check` + `--locked` + Vitest + `next build` |
| **3** | `R122` (`r122-personal-gif-uploads`) | • **Step 1 (Maker — `user-icons` 버킷/DB 제약 마이그레이션 🐳)**: **GPT Codex** *(Fallback 1: Claude Opus `High` / Gemini 4 Neon `High`)*<br>• **Step 2 (Maker — GIF 검증·업로드/다운로드·교체 정리·UI·Vitest)**: **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Sonnet `Medium` / Claude Opus `High`)*<br>• **Step 3 (Reviewer & Local DB Gate 🐳)**: **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High`)*<br>• **Step 4 (사용자)**: 운영 DB 마이그레이션 적용·배포·개인 GIF 업로드 확인 | 🐳 로컬 DB 2경로 + `TESTS.sql` + Vitest + `next build` |
| **4** | `R116` (`r116-public-game-pages`) | 기존 등록된 워크트리 `.worktrees/r116-public-game-pages` 재개 (`R122` 마감 후 Base 최신화 여부 점검 포함) | `next build` + `out/games/*.html` 검증 |
