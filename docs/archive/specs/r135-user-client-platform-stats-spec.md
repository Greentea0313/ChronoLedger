# R135 유저 통계 접속 수단별(웹 · 데스크톱 앱 · 모바일 PWA) 집계 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-06. `📐 SPEC_NEEDED`(`R135` 유저 통계 접속 수단별 집계 추가) 산출물임. 명세·프라이버시 경계·테이블/RLS/`SECURITY DEFINER` RPC 규격·인수 기준만 담으며 `src/**`·`sql/**` 구현 파일은 수정하지 않음. Run 등록·격리 워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 선행·관련 문서: [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md), [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (`2026-12-06` 접수)」, [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql), [`src/lib/admin-user-stats.ts`](../../../src/lib/admin-user-stats.ts), [`src/app/admin/stats/page.tsx`](../../../src/app/admin/stats/page.tsx), [`src/app/dashboard/layout.tsx`](../../../src/app/dashboard/layout.tsx).

## 0. 범위와 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R135` | 로그인 사용자의 접속 수단(`web` · `desktop` · `mobile_pwa` 3분류)을 대시보드 진입 시 KST 1일 1회 경량 기록(`user_client_platforms` + `record_user_client_platform` RPC + 기존 `push_subscriptions` 초기 백필)하고, `get_admin_user_stats`의 DAU·WAU·MAU 활성 판정 연동 및 `/admin/stats` 접속 수단별 누적·최근 30일 활성 이용 분포 섹션을 추가함 | 있음 (신규 경량 테이블 1개, 탈퇴 정리 연동, RPC 1종 신설·1종 확장 `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` + 대시보드 레이아웃·`/admin/stats` UI 변경) 🐳 |

## 1. 사용자 확정 결정 (2026-12-06 질문 카드)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 접속 수단 분류 단위 | **3분류(단순화)**: ① `web` — 웹 브라우저(PC·모바일 일반 탭 통합), ② `desktop` — Windows 데스크톱 앱(Tauri), ③ `mobile_pwa` — 모바일 PWA(Android·iOS 홈 화면 설치 앱 통합) |
| U2 | 복수 기기 이용자 집계 및 표시 기간 | **수단별 중복 허용 집계**(데스크톱 앱과 모바일 PWA를 함께 쓰면 두 수단 모두 카운트) + 각 수단의 **전체 누적 이용자 수**와 **최근 30일 활성 이용자 수**를 함께 표시함 |
| U3 | 기존 유저 초기 백필 및 DAU 연동 | **배포 이후 대시보드 진입 시(하루 1회 경량 기록) 수집 + 기존 `push_subscriptions` 데이터를 초기 백필**하며, 이 접속 기록 타임스탬프도 **`R134`의 DAU·WAU·MAU 활성 판정에 반영**함 |

## 2. 설계 결정

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| P1 | **초경량 복합 기본키 테이블 `public.user_client_platforms` 신설**: 열은 `user_id UUID`, `client_platform VARCHAR(20)`(`'web' \| 'desktop' \| 'mobile_pwa'`), `first_seen_at TIMESTAMPTZ`, `last_seen_at TIMESTAMPTZ` 4개뿐이며 `PRIMARY KEY (user_id, client_platform)`으로 유저당 최대 3행만 유지함 | 접속마다 이벤트 로그 행을 쌓는 방식은 기각함(테이블 비대화 방지). 복합 PK 업서트로 스토리지·인덱스 비용을 사실상 0으로 유지하면서 누적(`first_seen_at`)과 최근 활성(`last_seen_at`)을 모두 정확히 산출함 |
| P2 | **Zero-PII 저장 계약**: 원시 `User-Agent`, IP 주소, OS 세부 버전, 기기 해상도·지문은 일절 저장하거나 전송하지 않고 오직 3개 열거형 코드(`web`, `desktop`, `mobile_pwa`)만 전송·저장함 | `R134` `U2` 완전 익명 원칙 유지 |
| P3 | **직접 접근 전면 차단 + 전용 `SECURITY DEFINER` 쓰기 RPC (`record_user_client_platform`)**: 테이블에는 `ENABLE ROW LEVEL SECURITY` 및 `REVOKE ALL ON public.user_client_platforms FROM PUBLIC, anon, authenticated`를 적용해 클라이언트의 직접 `SELECT`/`INSERT`/`UPDATE`/`DELETE`를 모두 막고, 오직 `record_user_client_platform(p_platform VARCHAR)` RPC로만 본인(`auth.uid()`) 행을 업서트함 | 사용자가 임의의 과거/미래 타임스탬프나 타인 `user_id`를 주입할 수 없게 서버 시각(`NOW()`)으로만 기록을 강제함 |
| P4 | **계정 탈퇴 차단·영구 삭제(Purge) 4박자 동기화**: 기존 개인 데이터 테이블(`push_subscriptions`, `user_expense_presets`)과 동일하게 ① `RESTRICTIVE` 정책 `"Block account deletion users from user_client_platforms"`, ② 트리거 `block_pending_account_deletion_user_client_platforms`, ③ `record_user_client_platform` 본문의 `account_deletion_is_pending` 검사, ④ `purge_expired_account_deletion_requests` 함수 내 `DELETE FROM public.user_client_platforms WHERE user_id = v_req.user_id;`를 모두 반영함 | 기존 `TESTS.sql`(`R96`·`R102`) 수준의 탈퇴 보안·정리 무결성 일관 유지 |
| P5 | **`push_subscriptions` 초기 백필 시 순수 등록 시각(`created_at`)만 사용**: 마이그레이션에서 `push_subscriptions`의 `'android_pwa'`·`'ios_pwa'`는 `'mobile_pwa'`로, `'web'`은 `'web'`으로 매핑해 백필하되(탈퇴 대기 계정 제외), `first_seen_at = MIN(ps.created_at)`, `last_seen_at = MAX(ps.created_at)`만 사용하고 **`updated_at`·`last_success_at`은 절대 사용하지 않음** | `last_success_at`·`updated_at`은 매일 아침 푸시 발송 워커(`complete_push_notification_delivery`)가 갱신하므로, 이를 쓰면 앱을 열지 않은 휴면 유저가 오늘 활성 유저(DAU)로 오염됨. `created_at`만 쓰면 실제 기기 등록일만 반영되어 오염이 0건이며 2회 실행해도 `LEAST`/`GREATEST`로 멱등임 |
| P6 | **클라이언트 3분류 판별(`detectClientPlatform`) 기준**: ① `isTauriRuntime()`이 `true`이면 `'desktop'`, ② 비-Tauri이고 모바일 OS(`Android` UA 또는 `iPhone`/`iPad`/`iPod`/터치 Mac `isIosDevice`)이면서 standalone 실행(`display-mode: standalone`, `navigator.standalone === true`, 또는 `document.referrer.startsWith('android-app://')`)이면 `'mobile_pwa'`, ③ 그 외 모든 브라우저 실행(PC 브라우저, 모바일 일반 브라우저 탭)은 `'web'` | U1의 3분류 정의와 정확히 일치함(PC에서 브라우저 PWA 창으로 연 경우는 모바일이 아니므로 `'web'`으로 분류됨) |
| P7 | **대시보드 진입 시 KST 1일 1회 스로틀 동기화(`syncUserClientPlatform`)**: `DashboardLayout`에서 인증 완료된 활성 로그인 사용자(`!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && user?.id`)에 한해 실행함(비로그인 게스트 `/dashboard` 열람 시 미호출). `localStorage` 키 `chronoledger:client-platform-synced:${userId}:${platform}` 값이 KST 오늘 날짜(`YYYY-MM-DD`)와 같으면 RPC 호출을 생략하고, 다를 때만 호출 후 성공 시 오늘 날짜를 저장함(모듈 내 동시 중복 호출 `Set` 가드 포함, 오프라인·미적용 RPC `42883`/`PGRST202`·네트워크 오류는 대시보드 동작에 영향 없이 무음 처리) | 수단당 하루 최대 1회만 DB에 기록해 부하를 최소화하면서, 쓰기 작업 없이 일정만 열람하러 들어온 로그인 유저도 당일 DAU·WAU·MAU 및 최근 30일 수단 활성 지표에 정확히 포착됨 |
| P8 | **`get_admin_user_stats` 확장 및 `R134-REV-002` 동시 보완**: ① `activity_events`에 `user_client_platforms`의 `first_seen_at`·`last_seen_at`을 추가해 DAU·WAU·MAU에 반영함(`<= p_reference_at` 필터 동일 적용) ② 고정 순서(`'web'`, `'desktop'`, `'mobile_pwa'`) 길이 3 배열 `client_platforms`(`platform`, `total_users`, `active_users_30d`)와 `summary.tracked_platform_users`(1개 이상 수단이 기록된 `eligible_users` 인원수)를 추가 반환함 ③ `R134` 정적 리뷰 P4 지적(`R134-REV-002`)이던 `(au.raw_app_meta_data ->> 'is_simulation_bot')::boolean` 캐스트를 형 변환 예외가 없는 문자열 비교 `lower(btrim(coalesce(au.raw_app_meta_data ->> 'is_simulation_bot', ''))) = 'true'`로 함께 보강함 | 관리자·`[SIM-BOT]`·탈퇴 대기 제외 규칙과 KST 30일 경계를 `R134`와 100% 동일하게 유지함 |
| P9 | **구버전 RPC 응답 하위 호환**: 운영 배포 과도기에 `get_admin_user_stats`가 아직 `R134` 스키마(`client_platforms` 키 없음)를 반환하더라도 `parseAdminUserStats`는 실패하지 않고 `client_platforms: null`로 파싱해 기존 4개 섹션은 정상 렌더링하며, 접속 수단 섹션에만 `"DB 업데이트(R135) 적용 후 접속 수단별 통계를 조회할 수 있습니다."` 안내를 표시함 | 웹·데스크톱 배포와 운영 SQL 적용 순서가 어긋나도 장애가 발생하지 않음 |

## 3. DB 마이그레이션 및 RPC 규격 (`sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`)

### 3.1 테이블·정책·트리거·탈퇴 정리 (재실행 멱등)

1. **테이블 생성**:
   ```sql
   CREATE TABLE IF NOT EXISTS public.user_client_platforms (
       user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
       client_platform VARCHAR(20) NOT NULL
           CONSTRAINT chk_user_client_platforms_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
       first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
       PRIMARY KEY (user_id, client_platform),
       CONSTRAINT chk_user_client_platforms_seen_order CHECK (last_seen_at >= first_seen_at)
   );
   ALTER TABLE public.user_client_platforms ENABLE ROW LEVEL SECURITY;
   REVOKE ALL ON public.user_client_platforms FROM PUBLIC, anon, authenticated;
   ```
2. **탈퇴 대기 차단 정책·트리거 및 `purge_expired_account_deletion_requests` 갱신**:
   - `"Block account deletion users from user_client_platforms"` `RESTRICTIVE` 정책(`DROP POLICY IF EXISTS` 후 생성) 및 `block_pending_account_deletion_user_client_platforms` 트리거(`DROP TRIGGER IF EXISTS` 후 생성), `SCHEMA.sql` 공통 루프 배열 2곳(`1842행`·`2068행` 부근)에 `'user_client_platforms'` 추가.
   - `public.purge_expired_account_deletion_requests(INTEGER)` 본문의 사용자 테이블 삭제 목록(`push_subscriptions` 삭제 줄 바로 위/아래)에 `DELETE FROM public.user_client_platforms WHERE user_id = v_req.user_id;` 추가(`REVOKE`/`GRANT` `service_role` 유지).
3. **`push_subscriptions` 초기 백필 (멱등)**:
   ```sql
   INSERT INTO public.user_client_platforms (user_id, client_platform, first_seen_at, last_seen_at)
   SELECT
       ps.user_id,
       CASE WHEN ps.platform IN ('android_pwa', 'ios_pwa') THEN 'mobile_pwa' ELSE 'web' END AS mapped_platform,
       min(ps.created_at) AS first_seen_at,
       max(ps.created_at) AS last_seen_at
   FROM public.push_subscriptions ps
   WHERE NOT public.account_deletion_is_pending(ps.user_id)
   GROUP BY ps.user_id, CASE WHEN ps.platform IN ('android_pwa', 'ios_pwa') THEN 'mobile_pwa' ELSE 'web' END
   ON CONFLICT (user_id, client_platform) DO UPDATE
   SET first_seen_at = LEAST(public.user_client_platforms.first_seen_at, EXCLUDED.first_seen_at),
       last_seen_at = GREATEST(public.user_client_platforms.last_seen_at, EXCLUDED.last_seen_at);
   ```

### 3.2 쓰기 RPC (`public.record_user_client_platform`)

- 시그니처: `public.record_user_client_platform(p_platform VARCHAR) RETURNS VOID`
- 속성: `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`
- 검증 및 동작:
  - `auth.uid() IS NULL` → `ERRCODE = '42501'`
  - `public.account_deletion_is_pending(auth.uid())` → `ERRCODE = '42501'`
  - `lower(btrim(coalesce(p_platform, ''))) NOT IN ('web', 'desktop', 'mobile_pwa')` → `ERRCODE = '23514'`
  - `(auth.uid(), v_platform, NOW(), NOW())` 업서트(`first_seen_at = LEAST(...)`, `last_seen_at = GREATEST(...)`).
- 권한: `REVOKE ALL ON FUNCTION public.record_user_client_platform(VARCHAR) FROM PUBLIC, anon;` 및 `GRANT EXECUTE ON FUNCTION public.record_user_client_platform(VARCHAR) TO authenticated;`

### 3.3 읽기 RPC 확장 (`public.get_admin_user_stats`)

- 기존 `R134` 반환 구조에 아래 필드만 무중단 확장함:
  - `summary.tracked_platform_users`: `eligible_users` 중 `first_seen_at <= p_reference_at`인 `user_client_platforms` 행을 1개 이상 가진 고유 유저 수(`INTEGER`).
  - 최상위 `client_platforms` 배열(항상 `['web', 'desktop', 'mobile_pwa']` 순서 3개 원소):
    ```json
    "client_platforms": [
      { "platform": "web", "total_users": 0, "active_users_30d": 0 },
      { "platform": "desktop", "total_users": 0, "active_users_30d": 0 },
      { "platform": "mobile_pwa", "total_users": 0, "active_users_30d": 0 }
    ]
    ```
  - 각 수단의 `total_users`는 `ucp.first_seen_at <= p_reference_at`인 `eligible_users` 수이며, `active_users_30d`는 `ucp.first_seen_at <= p_reference_at`이면서 유효 최근 접속 시각(`CASE WHEN ucp.last_seen_at <= p_reference_at THEN ucp.last_seen_at ELSE ucp.first_seen_at END`)의 KST 날짜가 `BETWEEN (v_today - 29) AND v_today`인 `eligible_users` 수임.

## 4. 클라이언트 및 `/admin/stats` UI 규격

1. **클라이언트 접속 수단 감지·동기화 (`src/lib/client-platform.ts` & `src/app/dashboard/layout.tsx`)**:
   - `ClientPlatform = "web" | "desktop" | "mobile_pwa"` 타입 및 `detectClientPlatform(overrides?)`, `syncUserClientPlatform(userId)` 함수를 제공함.
   - `DashboardLayout`에서 로그인 활성 사용자일 때 `useEffect`로 `void syncUserClientPlatform(user.id)`를 호출함.
2. **`/admin/stats` 접속 수단별 이용 분포 섹션 (`src/app/admin/stats/page.tsx`)**:
   - `실사용 활성도 (DAU · WAU · MAU)` 섹션 바로 아래에 `접속 수단별 이용 분포` 카드를 배치함(실사용 활성도 설명 문구에도 `대시보드 접속` 포함 명시).
   - `stats.client_platforms === null`(`R135` 마이그레이션 미적용 구버전 응답)이면 경고/안내 박스로 `"DB 업데이트(R135) 적용 후 접속 수단별 통계를 조회할 수 있습니다."`를 표시함.
   - `stats.client_platforms` 존재 시 3열 카드 그리드(`sm:grid-cols-3`)로 표시함:
     - 라벨 매핑: `web` → `웹 브라우저`, `desktop` → `Windows 데스크톱 앱`, `mobile_pwa` → `모바일 PWA (Android · iOS)`.
     - 각 카드에 **누적 이용자 수**(`total_users`명 + 총 가입자 `summary.total_users` 대비 비율 `%`), **최근 30일 활성**(`active_users_30d`명), 점유율 막대를 표시함.
   - 카드 하단 보조 문구: `"여러 수단을 함께 쓰는 유저는 각 수단에 중복 집계됨 · 수단 확인 유저 {tracked_platform_users}명 / 총 가입자 {total_users}명"` (`total_users > tracked_platform_users`이면 `" (업데이트 후 미접속 {차이}명)"` 병기).

## 5. 인수 기준 (`R135`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 135-1 | 비로그인(`anon`) 및 탈퇴 대기 사용자의 `record_user_client_platform` 호출이 `42501`로 거부되고, `user_client_platforms` 테이블에 대한 `anon`/`authenticated` 직접 `SELECT`·`INSERT`·`UPDATE`·`DELETE`가 모두 거부됨 | `TESTS.sql` |
| 135-2 | `record_user_client_platform`이 `'web'`·`'desktop'`·`'mobile_pwa'`만 허용(그 외 `'23514'` 거부)하고, 재호출 시 `first_seen_at`은 최초 시각 유지·`last_seen_at`은 최신 시각으로 갱신함 | `TESTS.sql` |
| 135-3 | `push_subscriptions` 초기 백필이 `'android_pwa'`·`'ios_pwa'`를 `'mobile_pwa'`로, `'web'`을 `'web'`으로 매핑하며 `ps.created_at`만 사용해 푸시 워커의 `last_success_at`·`updated_at`이 휴면 유저 DAU를 오염시키지 않음 | `TESTS.sql` |
| 135-4 | `purge_expired_account_deletion_requests` 정의에 `public.user_client_platforms` 정리가 포함되고, `block_pending_account_deletion_user_client_platforms` 트리거가 존재함 | `TESTS.sql` |
| 135-5 | `get_admin_user_stats`에서 ① 데스크톱+모바일 PWA 복수 이용자가 두 수단 모두 집계되고 `summary.tracked_platform_users`에는 1명으로 집계됨, ② 대시보드 접속 기록만 있는 유저가 당일 DAU·WAU·MAU에 반영됨, ③ 관리자·`[SIM-BOT]`(비불리언 문자열 메타데이터 안전 처리 포함 `R134-REV-002`)·탈퇴 대기 계정이 `client_platforms`에서도 제외됨, ④ Zero-PII 유지 | `TESTS.sql` |
| 135-6 | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS 및 함수 정의 일치 | 🐳 격리 로컬 Supabase 2경로 |
| 135-7 | `detectClientPlatform`이 Tauri(`desktop`), Android/iOS standalone PWA(`mobile_pwa`), PC/모바일 일반 브라우저 및 PC standalone PWA(`web`)를 정확히 구분하고, `syncUserClientPlatform`이 KST 당일 중복 호출 생략·비로그인/탈퇴대기/오프라인 미호출·실패 시 무음 격리를 보장함 | Vitest(`client-platform`·`dashboard/layout`) |
| 135-8 | `/admin/stats`가 3개 접속 수단 카드(누적·30일 활성·비율)와 확인/미접속 요약 문구를 렌더링하고, `client_platforms`가 없는 구버전 RPC 응답에서도 기존 섹션을 유지한 채 `R135` 안내 문구를 표시함 | Vitest(`admin-user-stats`·`admin/stats`) |
| 135-9 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build`(CSP 해시 주입 포함) 통과, 390/900/1280 너비·라이트/다크 테마에서 레이아웃 넘침 없음 | 표준 게이트 + 실화면 확인 |

## 6. Run 구성 권고 및 운영 배포 순서

### 6.1 Run 분할 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r135-user-client-platform-stats` (격리 워크트리 `.worktrees/r135-user-client-platform-stats`, 🐳 로컬 Supabase 필요)

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback | 허용 파일 및 범위 요약 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (R135 SQL·RPC·Types)` 🐳 | **GPT Codex** *(Fallback 1: **Gemini 4 Neon (`High` — 도구에서 High 선택)** / **Claude Opus (`High` — 도구에서 High 선택)**, Fallback 2: **Gemini 4 Hydrogen (`Medium`)**)* | 신규 `sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 운영 문서 (`135-1`~`135-6`) |
| **2** | `Maker (R135 플랫폼 기록·관리자 UI·Vitest)` | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: **Claude Sonnet (`Medium`)**, Fallback 2: **GitHub Copilot** / **GPT Codex**)* | 신규 `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 운영 문서 (`135-7`~`135-9`) |
| **3** | `Reviewer & Local DB Gate` 🐳 | **Claude Opus (`High` — 도구에서 High 선택)** *(또는 Maker와 겹치지 않는 **Gemini 4 Carbon (`High` — 도구에서 High 선택)** / **GPT Codex** 독립 리뷰어)* | Base ↔ Target 정적 리뷰(직접 접근 차단·탈퇴 정리 4박자·백필 오염 방지·Zero-PII·하위 호환), `review.json`·`test.json`, 🐳 격리 DB 업그레이드·신규 2경로 검증, `tsc`·`lint`·Vitest·`npm run build`, 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | `운영 DB 적용·배포·실화면 확인` | **사용자** | ① 운영 Supabase SQL Editor에서 `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` 실행 및 `sql/README.md` 확인 쿼리 점검 ② `release.bat` 실행(웹·데스크톱 동시 배포로 데스크톱 앱 접속 기록 활성화) 후 대시보드 진입 및 `/admin/stats` 접속 수단 분포 확인 |
