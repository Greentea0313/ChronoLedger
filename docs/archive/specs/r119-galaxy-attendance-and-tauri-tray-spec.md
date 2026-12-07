# R119 갤럭시 스토어 출석체크 모바일 알림·Tauri 시스템 트레이 상주 및 데스크톱 알림 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-11-30. `📐 SPEC_NEEDED`(갤럭시 스토어 출석체크 KST 09:00 알림·Tauri 데스크톱 푸시/OS 알림 검토) 산출물임. 명세·결정·인수 기준만 담으며 `src/**`·`src-tauri/**`·`sql/**`·`supabase/**`는 수정하지 않음. Run 등록·워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 요구사항 접수 기록은 [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (2026-11-30)」, 기존 알림·푸시 기준 문서는 [`docs/push-notification-research.md`](../../push-notification-research.md) §3·§5·§8·§11 및 [`docs/r118-payment-notification-report-popup-spec.md`](r118-payment-notification-report-popup-spec.md)임.

## 0. 범위와 ID

| ID | 내용 | DB / 백엔드 변경 |
| :--- | :--- | :--- |
| `R119-A` | 갤럭시 스토어 출석체크 KST 09:00 일일 알림(기본 `OFF`), 모바일 전용 발송·노출, 주간 출석체크 링크 개인 설정 및 `/dashboard/open-galaxy-store` 실행 브리지 | 있음 (`notification_settings` 열 2개, `notifications_kind_check`, `enqueue_daily_notifications()`, `claim_pending_push_notifications()`, Edge Function `send-notifications`) 🐳 |
| `R119-B` | Tauri 데스크톱 시스템 트레이 상주(창 닫기 시 트레이 숨김 토글·백그라운드 60초 폴링 유지) + 설정 내 데스크톱 OS 알림 ON/OFF·권한 표시·테스트 알림 발송 | 없음 (`src-tauri/**` Rust 트레이·창 이벤트 및 클라이언트 설정/폴링만 변경) |

## 1. 사용자 확정 결정 (2026-11-30 질문 카드)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 출석체크 알림 기본값·주기 | **기본 꺼짐(`OFF`, `DEFAULT false`)** — 설정에서 직접 켠 사용자에게만 매일 KST 09:00 발송함 |
| U2 | 출석체크 알림 플랫폼·클릭 동작 | **모바일 전용 동작** + 클릭 시 등록된 주간 출석체크 링크가 있으면 해당 출석체크 화면으로 즉시 이동하고, 없으면 갤럭시 스토어 앱을 실행함 |
| U3 | Tauri 데스크톱 알림 범위 | **시스템 트레이 상주(창 닫기 시 트레이 숨김 토글) + 설정 내 데스크톱 OS 알림 ON/OFF·테스트 알림 버튼 추가함** (Windows 부팅 자동 실행 `autostart`는 제외함) |
| U4 | 실행 우선순위 | **이번 `R119` 알림 과제를 먼저 착수**하고 대기 중인 `R116`(`r116-public-game-pages`)은 `R119` 완료 후 재개함 |
| U5 | 주간 출석체크 링크 입력 방식·도메인 | **알림 설정 화면(출석체크 토글 아래)에서 각 사용자가 직접 입력·저장함** — 삼성 공식 도메인(`https://*.samsung.com`, `https://*.samsungapps.com`) 허용, PC·모바일 모두 편집 가능함 |
| U6 | PC에서의 출석체크 알림 노출 범위 | **웹 푸시 발송·상단 알림함(벨)·Tauri 데스크톱 OS 알림 모두 모바일에서만 표시·동작함** — PC에서는 설정 ON/OFF 및 주간 링크 편집만 허용함 |

## 2. 현행 구조 및 기술 검토 요약 (`main` `d410424` 기준)

### 2.1 현행 알림·Web Push 경계와 모바일 전용 발송 제약

- **일일 알림 생성 (`sql/SCHEMA.sql`)**: `enqueue_daily_notifications()`가 매일 00:00 UTC(KST 09:00) `pg_cron`으로 실행되어 `public.notifications`에 행을 적재함. 중복 방지는 부분 고유 인덱스 `uq_notifications_daily_source (user_id, kind, source_id, scheduled_for) WHERE scheduled_for IS NOT NULL`임.
- **3중 상대 경로 보안 가드**:
  1. `public.notifications.link_path`: `CHECK (link_path ~ '^/' AND link_path !~ '^//' AND length(link_path) <= 200)`
  2. `supabase/functions/send-notifications/index.ts` `sanitizeLinkPath()`
  3. `public/sw.js` `sanitizePushLinkPath()` 및 `src/components/layout/notification-bell.tsx` `isSafeLinkPath()`
  - 위 3곳 모두 동일 출처 상대 경로(`^/(?!/)`)만 허용하고 외부 URL·커스텀 스킴을 `/dashboard`로 강제 대체함.
- **W3C Push API `userVisibleOnly` 제약**: 브라우저 표준상 Service Worker `push` 이벤트에서 `showNotification()`을 호출하지 않으면 Chrome 등이 `"사이트가 백그라운드에서 업데이트됨"` 강제 경고 알림을 노출함. 따라서 PC 브라우저로 푸시가 가지 않게 하려면 `public/sw.js`에서 무시해서는 안 되며, **반드시 서버(`claim_pending_push_notifications` 및 `send-notifications` Edge Function)가 모바일 구독 endpoint에만 발송**해야 함.
- **기존 구독 플랫폼 식별**: `push_subscriptions.platform`은 `'web' | 'ios_pwa' | 'android_pwa'` 3종이며, Android 일반 모바일 브라우저 탭(비-standalone)에서 구독한 행은 `platform = 'web'`이되 `user_agent_label`에 `'Chrome · Android'`, `'Samsung Internet · Android'`처럼 OS 라벨이 저장됨(`src/lib/push-notifications.ts` `buildUserAgentLabel`).

### 2.2 Tauri 데스크톱 푸시/OS 알림 기술 검토 결과

- **종료 상태 원격 푸시 불가 사유**: Windows Tauri(WebView2)는 브라우저 제조사의 백그라운드 푸시 데몬 연결이 없어 앱 프로세스가 완전히 종료된 상태에서는 표준 Web Push(`PushManager`)를 수신할 수 없음([`docs/push-notification-research.md`](../../push-notification-research.md) §3). 별도 Windows WNS 인증서·클라우드 중계 서버 도입은 개인 프로젝트 규모 대비 과도함.
- **실용 해법 (시스템 트레이 상주 + 백그라운드 폴링)**:
  - 현재 `src-tauri`에는 이미 `tauri-plugin-notification = "2.0.0"`과 `NotificationBell`의 60초 폴링(`notifyNewTauriNotifications`)이 구현되어 있음.
  - 창 닫기(`X`) 클릭 시 프로세스를 종료하는 대신 **시스템 트레이 아이콘으로 숨기고(`window.hide()`)**, 숨김 상태의 WebView2 JS 타이머 스로틀링을 막기 위해 **Rust 백그라운드 스레드가 60초마다 폴링 이벤트를 발행**하면, 앱 창을 닫아 둔 채로도 매일 KST 09:00 정기 알림과 요청 결과 알림을 Windows 네이티브 토스트로 즉시 받을 수 있음.

## 3. `R119-A` 갤럭시 스토어 출석체크 모바일 알림 및 주간 링크 브리지

### 3.1 설계 결정

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| A1 | 새 알림 종류 코드 `GALAXY_STORE_ATTENDANCE`를 `public.notifications` `notifications_kind_check`에 추가함(누적 12종) | 기존 결제·일정·리포트 알림과 명확히 분리해 모바일 전용 필터링 규칙을 단일 `kind`로 적용함 |
| A2 | `public.notification_settings`에 `galaxy_store_attendance BOOLEAN NOT NULL DEFAULT false`와 `galaxy_store_attendance_url TEXT NULL` 두 열을 추가함 | U1·U5 반영. 행이 없거나 기본 상태인 사용자에게는 발송하지 않음(`DEFAULT false`) |
| A3 | `galaxy_store_attendance_url` 허용 규칙: `NULL` 허용, 값 존재 시 앞뒤 공백 없음·공백 문자 미포함·길이 `1~500`자·`https://` 프로토콜·호스트가 정확히 `samsung.com`, `*.samsung.com`, `samsungapps.com`, `*.samsungapps.com` 중 하나여야 함(포트·자격증명 금지). 빈 문자열 입력은 저장 시 `NULL`로 정규화함 | 임의 외부 피싱 도메인·`javascript:`·`data:`·`https://samsung.com.evil.kr` 우회를 DB `CHECK`와 클라이언트 양쪽에서 원천 차단함 |
| A4 | `enqueue_daily_notifications()` 8번 절 추가: `ns.galaxy_store_attendance = true`이고 `NOT public.account_deletion_is_pending(ns.user_id)`인 사용자마다 일일 1건 생성함. `title = '갤럭시 스토어 출석체크 알림'`, `body = '오늘의 갤럭시 스토어 출석체크를 진행하세요.'`, `link_path = '/dashboard/open-galaxy-store'`, `source_id = ns.user_id`, `scheduled_for = v_today`, `ON CONFLICT … DO NOTHING` | `notification_settings` 내부 조인만으로 대상자를 좁혀 전체 사용자 스캔을 피함. 같은 날 재실행 시 중복 생성 없음 |
| A5 | `notifications.link_path`에 외부 URL을 직접 저장하지 않고 내부 브리지 경로 `'/dashboard/open-galaxy-store'`를 고정 사용함 | ① 기존 3중 상대 경로 보안 가드(`SCHEMA.sql`·Edge Function·`sw.js`) 무수정 유지 ② 알림 발송 뒤 사용자가 주간 링크를 갱신해도 클릭 시 최신 링크로 이동함 ③ SW `clients.openWindow()`의 커스텀 스킴(`samsungapps://`) 제약 회피 |
| A6 | 모바일 구독(`push_subscriptions`) 판별식: `platform IN ('android_pwa', 'ios_pwa')` 또는 `user_agent_label`에 `Android`·`iPhone`·`iPad` 단어 포함(`~* '(^|[^a-z])(android|iphone|ipad)([^a-z]|$)'` / `/\b(Android\|iPhone\|iPad)\b/i`) | 기존에 Android Chrome·Samsung Internet 일반 탭(`platform = 'web'`, `user_agent_label = '... · Android'`)으로 등록된 기기도 재구독 없이 모바일로 인식함 |
| A7 | 서버 측 모바일 전용 푸시 필터(이중 방어): ① `claim_pending_push_notifications()`에서 `v_notif.kind = 'GALAXY_STORE_ATTENDANCE'`일 때 해당 사용자에게 A6 조건을 만족하는 모바일 구독이 0개이거나 알림 생성 시각이 첫 모바일 구독 생성 시각보다 이전이면 즉시 `push_status = 'SKIPPED'`로 마감함 ② `supabase/functions/send-notifications/index.ts`에서도 `GALAXY_STORE_ATTENDANCE`는 모바일 구독 목록에만 암호화·발송하고 대상 구독이 0개면 `SKIPPED`로 완료 처리함 | PC 브라우저 구독과 모바일 구독을 함께 등록한 사용자에게도 모바일 기기로만 푸시가 전송되며, PC 브라우저의 W3C `userVisibleOnly` 강제 경고 알림이 발생하지 않음 |
| A8 | 클라이언트 모바일 런타임 판별 함수 `isMobileClientRuntime(overrides?)`(`src/lib/push-notifications.ts`에 추가): `isTauriRuntime()`이면 `false`, 그 외 `Android` UA 또는 `isIosDevice(ua, platform, maxTouchPoints)`이면 `true`, 나머지 데스크톱 브라우저(`Windows`, 비터치 `Mac`, 데스크톱 `Linux`)는 `false` | U6 반영을 위한 단일 클라이언트 판별 기준 |
| A9 | PC 화면 비노출 규칙(U6): `!isMobileClientRuntime()`일 때 `NotificationBell`은 `kind === 'GALAXY_STORE_ATTENDANCE'` 항목을 알림함 목록 렌더링과 미읽음 배지 개수(`unreadCount`) 계산에서 모두 제외함(단, `[모두 읽음]`은 기존 `mark_notifications_read(NULL)` 그대로 호출 가능하며, `[전체 삭제]` 확인 후 삭제 시에도 본인 알림 일괄 삭제 유지). `tauri-notifications.ts`도 해당 `kind`는 OS 토스트 후보에서 제외함 | PC 웹·Tauri 데스크톱에서 출석체크 알림이 벨 배지·목록·토스트 어디에도 노출되지 않으며, 모바일 웹/PWA에서만 노출·동작함 |
| A10 | 브리지 페이지 `src/app/dashboard/open-galaxy-store/page.tsx`: 마운트 시 로그인 사용자의 `notification_settings.galaxy_store_attendance_url`을 조회함. ① A3 검증을 통과한 URL이 있으면 `window.location.replace(url)`로 즉시 이동하고 화면에 수동 `[출석체크 페이지 열기]`·`[알림 설정으로 이동]` 버튼을 함께 렌더함. ② URL이 `NULL`/미설정이거나 비로그인 상태이면 `window.location.assign('samsungapps://MainPage')`로 갤럭시 스토어 앱 실행을 시도하고 화면에 `[갤럭시 스토어 앱 열기]`(`samsungapps://MainPage`)·`[갤럭시 스토어 웹 열기]`(`https://galaxystore.samsung.com/`)·`[알림 설정에서 주간 링크 등록]`(`/dashboard/settings`) 안내 카드를 표시함 | U2 반영. 삼성 기기에서 주간 링크 등록 시 해당 이벤트 화면 직행, 미등록 시 갤럭시 스토어 앱 즉시 실행, 커스텀 스킴 미지원 환경(iOS·브라우저 차단)에서도 수동 폴백 버튼으로 막힘 없이 이동 가능함 |
| A10-R1 | **A10 ① 개정 (2026-11-30, 실기기 확인 후 사용자 결정 — Claude Opus `High`, Chief Architect Fallback 1)**: 유효한 주간 URL이 있으면 **자동 이동하지 않고** `[출석체크 열기]` 버튼(해당 URL, 사용자 터치로 이동)과 `[알림 설정으로 이동]` 버튼만 렌더함. URL이 없거나 비로그인·조회 실패·비허용 URL이면 A10 ②(`samsungapps://MainPage` 자동 실행 + 폴백 카드)를 그대로 유지함 | 실기기(Android, 갤럭시)에서 공유 링크(`gmp.samsungapps.com/s/…`)는 페이지 스크립트가 `intent://GMPLaunch?action=each_event&url=…#Intent;scheme=samsungapps;package=com.sec.android.app.samsungapps;S.browser_fallback_url=…;end;`로 앱 내 출석체크를 여는 구조임. 브리지의 자동 `location.replace`로 들어가면 사용자 제스처가 없어 Chrome이 앱 전환을 막고 공유 화면으로 폴백함. 메신저·메모에서 링크를 직접 누르면 앱 출석체크가 열림을 확인함. 저장 시 서버에서 딥링크를 추출하는 방안은 Edge Function·열 추가 대비 이득(탭 1회)이 작아 기각함 |
| A11 | 설정 화면(`src/components/settings/notification-settings-card.tsx`): `갤럭시 스토어 출석체크` 스위치(`켜짐`/`꺼짐`, 기본 `꺼짐`)를 일일 알림 목록에 추가함(PC·모바일 모두 표시·편집 가능). 스위치가 `켜짐`이거나 저장된 URL이 있으면 바로 아래에 `주간 출석체크 링크` 입력란·`[링크 저장]`·`[비우기]` 버튼을 노출함. `R119` 컬럼 미적용 DB(`42703`/`PGRST204`)에서는 기존 `R114` 폴백 패턴과 동일하게 출석체크 토글과 링크 입력란만 숨기고 나머지 토글은 정상 동작함 | U5·U6 반영 및 무중단 배포 호환성 보장 |

### 3.2 DB 및 Edge Function 변경 상세 (`sql/migrations/MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql`)

1. **`public.notification_settings` 열 및 제약 추가 (멱등)**:
   - `ALTER TABLE public.notification_settings ADD COLUMN IF NOT EXISTS galaxy_store_attendance BOOLEAN NOT NULL DEFAULT false;`
   - `ALTER TABLE public.notification_settings ADD COLUMN IF NOT EXISTS galaxy_store_attendance_url TEXT;`
   - `chk_notification_settings_galaxy_url` 제약(`DROP CONSTRAINT IF EXISTS` 후 추가, 또는 `pg_constraint` 존재 확인):
     ```sql
     CHECK (
         galaxy_store_attendance_url IS NULL OR (
             length(galaxy_store_attendance_url) BETWEEN 1 AND 500
             AND galaxy_store_attendance_url !~ '\s'
             AND galaxy_store_attendance_url ~* '^https://([a-z0-9-]+\.)*(samsung|samsungapps)\.com([/?#]|$)'
         )
     )
     ```
2. **`public.notifications` `notifications_kind_check` 갱신 (멱등)**:
   - 기존 11종 + `'GALAXY_STORE_ATTENDANCE'` 포함 12종 허용으로 교체함.
3. **`public.enqueue_daily_notifications()` 갱신**:
   - 기존 1~5번 절과 6·7번 함수 호출은 글자 그대로 유지하고, 8번 절(`GALAXY_STORE_ATTENDANCE`, A4)을 추가함. `REVOKE ALL ... FROM PUBLIC, anon, authenticated` 및 `GRANT EXECUTE ... TO service_role` 유지.
4. **`public.claim_pending_push_notifications(INTEGER)` 갱신**:
   - 일반 알림의 구독 확인·백로그 차단 규칙은 그대로 유지하되, `v_notif.kind = 'GALAXY_STORE_ATTENDANCE'`인 경우에는 모바일 구독(`ps.platform IN ('android_pwa', 'ios_pwa') OR ps.user_agent_label ~* '(^|[^a-z])(android|iphone|ipad)([^a-z]|$)'`)만 대상으로 존재 여부(`v_has_subscription`)와 최초 구독 시각(`v_first_subscribed_at`)을 계산함. `REVOKE`/`GRANT`(`service_role` 전용) 유지.
5. **동기화 대상 파일**:
   - `sql/SCHEMA.sql` 동일 반영, `sql/README.md` 마이그레이션 목록·확인 쿼리·Edge Function 재배포 안내 추가, `sql/tests/TESTS.sql` 신규 검증 블록(`R119A-01` 등) 추가, `src/types/database.types.ts`에 `notification_settings` 신규 열 2개 반영.
6. **Edge Function (`supabase/functions/send-notifications/index.ts`)**:
   - `push_subscriptions` 조회 `select`에 `platform,user_agent_label` 추가(기존 테스트 픽스처에서 두 필드가 생략된 경우 안전하게 기본 처리하되, `GALAXY_STORE_ATTENDANCE`일 때는 `isMobilePushSubscription(sub)`가 `true`인 구독만 발송 대상으로 선택).

### 3.3 인수 기준 (`R119-A`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 119A-1 | `notification_settings` 행이 없거나 `galaxy_store_attendance = false`인 사용자에게는 `GALAXY_STORE_ATTENDANCE` 알림이 생성되지 않음. `true`인 활성 사용자에게만 당일(`v_today`) 1건 생성되며 탈퇴 대기 사용자는 제외됨 | `TESTS.sql` |
| 119A-2 | 같은 날 `enqueue_daily_notifications()`를 2회 실행해도 중복 생성되지 않으며, 기존 1~7번 알림 생성 결과는 불변임 | `TESTS.sql` |
| 119A-3 | `galaxy_store_attendance_url`에 `NULL` 및 유효 삼성 HTTPS URL(`https://galaxystore.samsung.com/...`, `https://gmp.samsungapps.com/...`, `https://www.samsung.com/...`)은 저장 성공하고, `http://`, `javascript:`, 공백 포함 문자열, 500자 초과, 위장 도메인(`https://samsung.com.evil.kr`, `https://evil@samsung.com`)은 `check_violation`으로 거부됨 | `TESTS.sql` + Vitest |
| 119A-4 | `claim_pending_push_notifications()`에서 PC 구독(`platform = 'web'`, `user_agent_label = 'Chrome · Windows'`)만 있는 사용자의 `GALAXY_STORE_ATTENDANCE` 행은 `SKIPPED` 처리되고, 모바일 구독(`android_pwa`, `ios_pwa`, 또는 `'Samsung Internet · Android'`)이 있는 사용자의 행만 클레임됨 | `TESTS.sql` |
| 119A-5 | `send-notifications` Edge Function이 PC + 모바일 구독을 동시에 가진 사용자의 `GALAXY_STORE_ATTENDANCE` 알림에 대해 모바일 endpoint로만 전송하고 PC endpoint로는 요청하지 않음(타 `kind` 알림은 기존대로 모든 등록 기기에 전송) | Vitest(`send-notifications`) |
| 119A-6 | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS 및 함수 본문 일치 | 🐳 격리 로컬 Supabase 2경로 |
| 119A-7 | `NotificationBell`이 모바일 런타임에서는 `GALAXY_STORE_ATTENDANCE`를 배지 수와 목록에 표시하고 클릭 시 `/dashboard/open-galaxy-store`로 이동시키며, 데스크톱 웹·Tauri 런타임에서는 배지 수와 목록에서 모두 숨김 | Vitest(`notification-bell`) |
| 119A-8 | *(A10-R1 개정)* `/dashboard/open-galaxy-store`가 유효 주간 URL 존재 시 자동 이동(`location.replace`/`assign`) 없이 `[출석체크 열기]` 버튼(href = 저장 URL)을 렌더하고, 미설정/`NULL` 시 `samsungapps://MainPage` 실행 시도 및 수동 열기/설정 이동 폴백 UI를 표시함(손상·비허용 URL이 DB에서 내려오더라도 리다이렉트하지 않고 기본 폴백으로 안전 처리) | Vitest(`open-galaxy-store`) |
| 119A-9 | `NotificationSettingsCard`에서 출석체크 토글 저장·복원, 주간 링크 유효성 검증·저장·비우기(`NULL`), `42703`/`PGRST204` 미적용 DB 컬럼 폴백이 정상 동작함 | Vitest(`notification-settings-card`) |
| 119A-10 | 결제·환불 RPC, 다른 알림 종류 팝업(`R118`), `public/sw.js` 상대 경로 검증 로직 변경 없음 | diff + 기존 Vitest 회귀 |

## 4. `R119-B` Tauri 데스크톱 시스템 트레이 상주 및 OS 알림 제어

### 4.1 설계 결정

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| B1 | `src-tauri/Cargo.toml`의 `tauri` 의존성에 `features = ["tray-icon"]`만 활성화함(외부 서드파티 크레이트 추가 없음, `tauri-plugin-autostart` 미도입) | U3 반영. Tauri v2 코어 내장 `TrayIconBuilder`·`Menu`만으로 요구 기능을 최소 의존성으로 충족함 |
| B2 | 시스템 트레이 아이콘 및 메뉴(`src-tauri/src/lib.rs`, `#[cfg(desktop)]`): 앱 기본 아이콘(`app.default_window_icon()`)과 툴팁 `"ChronoLedger"`로 트레이 아이콘을 생성함. 우클릭 메뉴는 `"ChronoLedger 열기"`(`main` 창 `show` + `unminimize` + `set_focus`)와 `"종료"`(`app.exit(0)`) 2개 항목을 두고, 트레이 아이콘 좌클릭(버튼 Up) 시에도 `main` 창을 복원·포커스함. 아이콘/트레이 생성 실패 시 패닉(`unwrap`) 대신 `log::warn!`으로 기록하고 앱 실행은 계속함 | 트레이 우클릭 `종료`를 통해 트레이 숨김이 켜져 있을 때도 언제든 완전 종료할 수 있는 명확한 출구를 보장함 |
| B3 | 창 닫기(`CloseRequested`) 가로채기 및 상태 동기화: Rust에 `CloseToTrayState(AtomicBool)`(초기값 `true`)와 Tauri 커맨드 `set_close_to_tray(enabled: bool)`·`get_close_to_tray() -> bool`을 등록함. `main` 창의 `WindowEvent::CloseRequested` 발생 시 상태가 `true`이면 `api.prevent_close()` 후 `window.hide()`를 호출하고, `false`이면 기본 종료를 허용함 | 사용자가 설정 화면에서 런타임 중 즉시 창 닫기 동작을 바꿀 수 있음 |
| B4 | 숨김 창 백그라운드 폴링 유지: Rust `.setup`에서 경량 백그라운드 스레드가 60초 간격으로 `app_handle.emit("chronoledger://poll-notifications", ())` 이벤트를 발행함. `NotificationBell`은 `isTauri()`일 때 기존 포커스·`setInterval`에 더해 이 이벤트를 구독하되, 최근 조회 시각 기준 최소 25초 디바운스를 두어 창이 열려 있을 때 중복 요청이 나가지 않게 함 | 창이 `window.hide()`로 트레이에 숨겨져 WebView2 JS 타이머가 스로틀링되더라도 정시(KST 09:00 등)에 최대 1분 이내 OS 토스트가 울리도록 보장함 |
| B5 | 기기별 로컬 설정 저장소(`src/lib/tauri-notifications.ts`): 데스크톱 알림·트레이 동작은 기기 고유 설정이므로 DB가 아닌 `localStorage` 키 2개로 영속화함 — ① `chronoledger:tauri-os-notifications-enabled` (기본 `true`), ② `chronoledger:tauri-close-to-tray` (기본 `true`). 대시보드 레이아웃(또는 앱 초기 마운트)에서 `isTauri()`이면 저장된 `close-to-tray` 값을 1회 `set_close_to_tray` 커맨드로 Rust와 동기화함 | 설정 페이지를 열지 않은 세션에서도 직전 사용자의 트레이 숨김 설정이 즉시 반영됨 |
| B6 | 데스크톱 OS 알림 OFF 시 `seenIds` 처리 규칙: `getTauriOsNotificationsEnabled() === false`인 동안 도착한 미읽음 알림은 OS 토스트를 띄우지 않되 `seenIds`에는 기록함. 또한 `kind === 'GALAXY_STORE_ATTENDANCE'`는 설정 ON/OFF와 무관하게 토스트 발송 대상에서 제외함 | 데스크톱 알림을 껐다가 나중에 다시 켰을 때 과거 미읽음 알림이 한꺼번에 쏟아지는 현상을 방지함 + U6 준수 |
| B7 | 테스트 알림 발송 함수 `sendTestTauriNotification()`(`src/lib/tauri-notifications.ts`): `isTauri()` 확인 → `isPermissionGranted()` / `requestPermission()` 수행 → 허용 시 `sendNotification({ title: "ChronoLedger 테스트 알림", body: "데스크톱 OS 알림이 정상적으로 동작합니다." })` 호출 후 성공 여부(`ok` / `permission_denied` / `not_tauri` / `error`)를 반환함 | U3 반영. Windows 알림 센터/방해 금지 설정이나 권한 문제를 사용자가 설정 화면에서 즉시 자가 진단할 수 있음 |
| B8 | 설정 화면 데스크톱 전용 제어 영역(`NotificationSettingsCard`): `supportState === "tauri_desktop"`일 때 기존의 정적 안내 문구를 **데스크톱 앱 알림 설정 블록**으로 확장함 — ① `데스크톱 OS 알림` 스위치(`켜짐`/`꺼짐`) 및 OS 권한 배지(`허용됨`/`권한 필요`/`차단됨`), ② `창 닫기(X) 시 시스템 트레이로 숨기기` 스위치(`켜짐`/`꺼짐`, 트레이 우클릭 `종료` 안내 병기), ③ `[테스트 알림 보내기]` 버튼 및 실행 결과 상태 문구 | 웹 브라우저/모바일 화면에는 노출되지 않고 Tauri 데스크톱 앱에서만 깔끔하게 나타남 |
| B9 | `single-instance` 기존 동작 유지: 트레이에 숨겨진 상태에서 앱 바로가기나 딥링크(`chronoledger://auth/callback`)가 실행되면 기존 `lib.rs`의 `single-instance` 콜백(`unminimize` + `show` + `set_focus`)이 그대로 숨겨진 창을 화면 앞으로 복원함 | `T1`~`T4` 데스크톱 인증·단일 인스턴스 동작과 자연스럽게 결합됨 |

### 4.2 인수 기준 (`R119-B`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 119B-1 | `src-tauri`가 `cargo check --manifest-path src-tauri/Cargo.toml` 및 `cargo metadata --manifest-path src-tauri/Cargo.toml --locked`를 경고/오류 없이 통과함(`Cargo.lock` 동기화 포함) | Rust CLI 검증 |
| 119B-2 | `tauri-notifications.ts`에서 ① 데스크톱 OS 알림 기본값 `true` 및 ON/OFF 토글 저장, ② OFF 상태에서 새 미읽음 알림 유입 시 `sendNotification` 미호출 + `seenIds` 기록(재활성화 시 과거 알림 미폭주), ③ `GALAXY_STORE_ATTENDANCE` 제외, ④ `sendTestTauriNotification()` 권한 허용/거부 분기, ⑤ `syncTauriCloseToTray()`의 `invoke("set_close_to_tray", { enabled })` 호출이 모두 검증됨 | Vitest(`tauri-notifications`) |
| 119B-3 | `NotificationBell`이 Tauri 환경에서 `"chronoledger://poll-notifications"` 이벤트 수신 시 알림을 재조회하고, 짧은 간격 중복 호출은 디바운스하며 언마운트 시 `unlisten`을 정리함 | Vitest(`notification-bell`) |
| 119B-4 | `NotificationSettingsCard`가 `tauri_desktop` 상태에서 `데스크톱 OS 알림` 스위치, `창 닫기(X) 시 시스템 트레이로 숨기기` 스위치, `[테스트 알림 보내기]` 버튼을 렌더하고 조작 시 상태·커맨드·결과 문구가 반영됨(일반 웹/모바일 상태에서는 미노출) | Vitest(`notification-settings-card`) |
| 119B-5 | 대시보드 진입 시 `isTauri()`이면 저장된 `close-to-tray` 설정이 Rust `set_close_to_tray`로 초기 동기화됨(비-Tauri 웹에서는 no-op) | Vitest |
| 119B-6 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build`(CSP 해시 주입 포함) 통과 | 표준 빌드·테스트 |
| 119B-7 | Windows 실기기(`tauri dev` 또는 릴리스 설치본)에서 ① `[테스트 알림 보내기]` 클릭 시 Windows 토스트 표시, ② 트레이 숨김 `켜짐`에서 창 `X` 클릭 시 트레이 상주 및 좌클릭/`열기` 복원, ③ 트레이 우클릭 `종료` 및 트레이 숨김 `꺼짐` 상태에서 프로세스 정상 종료 확인 | Step 4 사용자 실기기 확인(또는 Rust 가능 환경 사전 확인) |

## 5. 비범위 및 불변 경계 (Out of Scope & Invariants)

- **비범위**: Windows 부팅 시 자동 시작(`tauri-plugin-autostart`), 앱 완전 종료 상태에서의 별도 클라우드 데스크톱 푸시 데몬(WNS), 삼성 공식 도메인 외 사설 단축 URL 허용, 관리자 공용 링크 테이블 신설은 모두 범위 밖임.
- **불변 경계**: 결제·환불·구독·예산 원장 RPC, 기존 11종 알림의 내용·팝업 동작(`R118`), `public/sw.js`의 캐시 정책·상대 경로 검증, Tauri 자동 업데이트(`R110`) 및 OAuth 딥링크(`T1`~`T4`)는 변경하지 않음.

## 6. 단계별 Run 구성·모델 배정 권고 및 운영 배포 순서

### 6.1 Run 분할 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r119-galaxy-attendance-and-tauri-tray` (단일 격리 워크트리 `.worktrees/r119-galaxy-attendance-and-tauri-tray`)
  - 근거: `R119-A`와 `R119-B`가 `notification-settings-card.tsx`, `notification-bell.tsx`, `tauri-notifications.ts`, `push-notifications.ts`를 함께 수정하므로 단일 워크트리에서 순차 Maker 2단계로 실행해 병합 충돌을 원천 방지함. `R116`(`r116-public-game-pages`)은 사용자 결정 U4에 따라 `R119` 완료 후 재개함.

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback | 범위 요약 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (R119-A SQL·Edge Function)` 🐳 | **GPT Codex** *(Fallback 1: **Gemini 4 Neon (`High` — 도구에서 High 선택)** / **Claude Opus (`High` — 도구에서 High 선택)**, Fallback 2: **Gemini 4 Hydrogen (`Medium`)**)* | `MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, `supabase/functions/send-notifications/index.ts` 및 Edge Function 단위 테스트 (`119A-1`~`119A-6`) |
| **2** | `Maker (R119-A UI·브리지 + R119-B Tauri 트레이·알림)` | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: **Claude Opus (`High` — 도구에서 High 선택)**, Fallback 2: **Claude Sonnet (`Medium`)** / **GitHub Copilot**)* | `push-notifications.ts`, `tauri-notifications.ts`, `/dashboard/open-galaxy-store/page.tsx`, `notification-bell.tsx`, `notification-settings-card.tsx`, `dashboard/layout.tsx`(초기 동기화), `src-tauri/Cargo.toml`·`Cargo.lock`·`src/lib.rs` 및 Vitest·`cargo check` (`119A-7`~`119A-10`, `119B-1`~`119B-6`) |
| **3** | `Reviewer & Local DB·Rust Gate` 🐳 | **Claude Opus (`High` — 도구에서 High 선택)** *(또는 Maker와 겹치지 않는 **Gemini 4 Carbon (`High` — 도구에서 High 선택)** / **GPT Codex** 독립 리뷰어)* | Base ↔ Target 정적 리뷰(URL allowlist·모바일 전용 경계·RLS·Tauri 수명주기), `review.json`·`test.json`, 🐳 격리 DB 업그레이드·신규 2경로 검증, `cargo check`·`cargo metadata --locked`·`tsc`·`lint`·Vitest·`npm run build`, 통과 시 `main` 병합·문서 마감 |
| **4** | `운영 적용·배포·실기기 확인` | **사용자** | 아래 §6.2 순서로 운영 DB·Edge Function·웹·데스크톱 릴리스 적용 및 모바일/Windows 실기기 동작 확인 |

### 6.2 운영 배포 순서 (Step 4 필수 체크리스트)

1. **운영 Supabase DB 마이그레이션 적용**: SQL Editor에서 `sql/migrations/MIGRATION_R119_GALAXY_ATTENDANCE_ALERT.sql` 실행 후 `sql/README.md` 확인 쿼리로 새 컬럼·제약·함수 반영 확인(당일 KST 09:00 이후 `enqueue_daily_notifications()` 수동 재실행 금지).
2. **Edge Function `send-notifications` 재배포 (필수)**: `npx supabase functions deploy send-notifications --no-verify-jwt` 실행 — 재배포 전까지는 구버전 함수가 PC 구독을 구분하지 못하므로 반드시 DB 마이그레이션 직후 함께 배포함.
3. **웹 배포 (`main` push)**: 모바일 기기에서 알림 설정 → `갤럭시 스토어 출석체크` `켜짐` 및 주간 링크 저장/비우기, `/dashboard/open-galaxy-store` 이동, 다음 날 KST 09:00 모바일 전용 푸시 수신 확인.
4. **데스크톱 앱 배포 (`desktop-vX.Y.Z` 태그 릴리스)**: 버전 상향 후 태그 push로 새 설치본을 배포하고 Windows에서 `[테스트 알림 보내기]`·창 닫기 트레이 상주·트레이 복원/종료 동작 확인(`119B-7`).
