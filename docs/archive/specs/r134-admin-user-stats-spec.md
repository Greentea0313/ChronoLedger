# R134 관리자 페이지 유저 통계(`/admin/stats`) 명세

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-06. `📐 SPEC_NEEDED`(관리자 페이지 유저 통계 추가) 산출물임. 명세·프라이버시 경계·`SECURITY DEFINER` RPC 규격·인수 기준만 담으며 `src/**`·`sql/**` 구현 파일은 수정하지 않음. Run 등록·격리 워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 관련 문서: [`docs/handoff.md`](../../handoff.md) 「요구사항 접수 기록 (`2026-12-06` 접수)」, [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql), [`src/app/admin/layout.tsx`](../../../src/app/admin/layout.tsx), [`docs/r127-usage-simulation-bot-spec.md`](r127-usage-simulation-bot-spec.md), [`docs/r128-simulation-payment-roundtrip-spec.md`](r128-simulation-payment-roundtrip-spec.md).

## 0. 범위와 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R134` | 관리자 센터 상단 메뉴에 `유저 통계`(`src/app/admin/stats/page.tsx`) 전용 화면을 추가하고, 관리자 전용 읽기 `SECURITY DEFINER` RPC `public.get_admin_user_stats`로 순수 일반 유저의 가입·유지 현황, 실사용 활성도(DAU·WAU·MAU), 최근 30일 일별 가입 추이 막대차트, 승인 게임별 구독·캐릭터 이용 순위를 완전 익명 집계로 조회함 | 있음 (신규 테이블 없음, 읽기 전용 RPC 1종 추가 `MIGRATION_R134_ADMIN_USER_STATS.sql` + `src/app/admin/**` UI 변경) 🐳 |

## 1. 사용자 확정 결정 (2026-12-06 질문 카드)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 표시할 유저 통계 지표 | **4개 묶음 확정**: ① 가입·유지 현황(총 가입자 수, 오늘·최근 7일·30일 신규 가입자 수, 탈퇴 대기 건수), ② 실사용 활성도(로그인 및 앱 활동 통합 DAU·WAU·MAU), ③ 게임별 인기 순위(승인 게임별 구독 유저 수·캐릭터 로스터 이용 유저 수), ④ 최근 30일 일별 신규 가입자 추이 막대그래프. *(기능별·푸시·출석체크 알림 도입률 세분 지표는 범위에서 제외함)* |
| U2 | 개인정보·과금 노출 경계 | **완전 익명 인원수 집계만 반환함** — 개별 유저 이메일·닉네임·UUID·IP 및 개인 자산·예산·과금 금액(합계 포함) 원문 일절 비노출 |
| U3 | 관리자·시뮬레이션 봇 제외 여부 | **순수 일반 유저만 본 통계에 집계함** — `role = 'admin'` 관리자 계정 및 `[SIM-BOT]` 시뮬레이션 테스트 계정은 본 지표 모수에서 모두 제외하고, 제외된 계정 수만 화면 하단에 별도 표기함 |
| U4 | 관리자 센터 화면 배치·조회 시점 | 상단 관리자 메뉴(`일정 관리` · `요청 관리` 옆)에 **`유저 통계`(`/admin/stats`) 전용 페이지**를 추가하고, 페이지 진입 시 및 `[새로고침]` 버튼 클릭 시에만 조회함 |

## 2. 설계 결정

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| S1 | 신규 테이블이나 이벤트 로그 적재 테이블을 만들지 않고, 기존 `auth.users`·`public` 도메인 테이블을 읽는 단일 읽기 전용 `SECURITY DEFINER` RPC `public.get_admin_user_stats(p_reference_at TIMESTAMPTZ DEFAULT NOW()) RETURNS JSONB`로 구현함 | 과거 가입·활동 데이터를 마이그레이션 직후 즉시 소급 산출할 수 있으며, 일반 유저 요청 경로에 쓰기 오버헤드를 전혀 추가하지 않음. `p_reference_at` 기본 인자를 두어 `TESTS.sql`에서 고정 시각 기반 결정론적 검증이 가능함 |
| S2 | **3중 접근 제어**: ① `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;` 및 `GRANT EXECUTE ... TO authenticated;` ② 함수 본문 첫머리에서 `auth.uid() IS NOT NULL` 및 기존 관리자 판정식(`coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin')`)을 검사해 미충족 시 `ERRCODE = 'insufficient_privilege'`(`42501`) 예외 발생 ③ `SET search_path = public` 고정(단 `auth.users`는 스키마 한정 `auth.users`로 명시 참조) | 기존 관리자 RPC(`approve_character_request` 등)와 동일한 권한 경계를 유지하고 일반 로그인 사용자·비로그인 호출을 DB 레벨에서 차단함 |
| S3 | **계정 모수 배타적 분류 (`auth.users au LEFT JOIN public.users pu ON pu.id = au.id`)**: ① **관리자 계정**: `pu.role = 'admin' OR (au.raw_app_meta_data ->> 'role') = 'admin'` → `excluded_admins`에 집계 ② **시뮬레이션 봇 계정**(비관리자 중): `expenses`에 `(title = '[SIM-BOT] payment-check' AND memo = '[SIM-BOT] roundtrip')` 행 존재(`R128` 영구 환불 흔적), 또는 `personal_memos`에 `content LIKE '[SIM-BOT]%'` 행 존재, 또는 `coalesce((au.raw_app_meta_data ->> 'is_simulation_bot')::boolean, false) = true` → `excluded_bots`에 집계 ③ **탈퇴 진행 중 계정**(비관리자·비봇 중): `account_deletion_requests`에 `status <> 'COMPLETED'` 행 존재 → `pending_deletions`에 집계 ④ **순수 일반 활성 모수(`eligible_users`)**: 위 ①·②·③에 모두 해당하지 않는 계정 | 관리자→봇→탈퇴대기 순 배타적 판정으로 중복 차감을 막고, 매일 자동 로그인·원장 왕복을 수행하는 `R127`·`R128` 봇 계정이 DAU·MAU를 상시 +1 왜곡하는 현상을 추가 수동 설정 없이 차단함 |
| S4 | **크론·관리자 작업 오염이 없는 순수 사용자 활동 시각(`last_active_at`) 산출**: 각 `eligible_users`의 최근 활동 시각은 다음 **11개 사용자 직접 행동 타임스탬프의 최댓값(`GREATEST`)**으로 정의함 — ① `au.last_sign_in_at`, ② `expenses.created_at`(`WHERE template_id IS NULL` — 직접 등록·CSV 가져오기만 인정하고 `pg_cron` 정기 구독 자동 생성 행은 제외), ③ `incomes.created_at`, ④ `subscription_templates.created_at`, ⑤ `GREATEST(user_games.created_at, user_games.updated_at)`, ⑥ `GREATEST(user_characters.created_at, user_characters.updated_at)`, ⑦ `GREATEST(user_character_presets.created_at, user_character_presets.updated_at)`, ⑧ `user_favorite_schedules.created_at`, ⑨ `personal_memos.created_at`, ⑩ 4종 요청(`game_requests`·`schedule_requests`·`character_requests`·`feedback_requests`)의 `created_at`(`updated_at`은 관리자 처리 시 변하므로 제외), ⑪ `push_subscriptions.created_at`(`updated_at`·`last_success_at`은 발송 워커가 갱신하므로 제외). `notifications` 및 `notification_settings.updated_at`(주간 초기화 배치 `R120`이 갱신함)은 원천에서 제외함 | 로그인 세션을 유지한 채 재로그인 없이 가계부·캐릭터·일정을 쓰는 사용자를 정확히 활성 유저로 포착하면서도, `pg_cron` 일일·주간 자동 배치가 휴면 유저를 활성 유저로 부풀리는 오류를 원천 차단함 |
| S5 | **KST 달력 일자 기준 구간 통일 (`v_today := (p_reference_at AT TIME ZONE 'Asia/Seoul')::date`)**: 가입일(`(au.created_at AT TIME ZONE 'Asia/Seoul')::date`)과 최근 활동일(`(last_active_at AT TIME ZONE 'Asia/Seoul')::date`) 모두 KST 일자로 변환해 판정함 — **오늘(1일)**: `= v_today`, **최근 7일**: `BETWEEN (v_today - 6) AND v_today`, **최근 30일**: `BETWEEN (v_today - 29) AND v_today` | 요약 카드의 `최근 30일 신규 가입` 수와 `최근 30일 일별 가입 추이` 30개 막대(`v_today - 29` ~ `v_today`)의 합계가 항상 정확히 일치함 |
| S6 | *주의 — 기간별 누적 활동 누락 방지*: DAU·WAU·MAU 판정 시 단순히 계정별 단일 `last_active_at`만 보더라도 `last_active_at`이 오늘이면 오늘·7일·30일 모두 포함되고, 5일 전이면 7일·30일에 포함되며, 미래 시각 이상치(`> v_today`)만 `LEAST(..., v_today)` 또는 `<= v_today`가 아닌 실제 과거 활동 유무와 무관하게 정상 시계(`p_reference_at >= 활동시각`)에서 `last_active_date <= v_today`가 성립함. 단 테스트에서 기준 시각(`p_reference_at`)을 과거로 주었을 때 미래 행이 끼지 않도록 모든 원천 타임스탬프 집계 시 `<= p_reference_at` 필터를 적용함 | 임의 기준 시각 `p_reference_at` 검증 시 시간 역전 오염 방지 |
| S7 | **게임별 인기 순위 집계 기준 (`games_ranking`)**: `public.games WHERE status = 'APPROVED'` 전체를 대상으로 `eligible_users`에 속하는 유저만 조인하여 ① **구독 유저 수**(`COUNT(DISTINCT ug.user_id)` from `user_games`), ② **캐릭터 로스터 보유 유저 수**(`COUNT(DISTINCT uc.user_id)` from `user_characters WHERE is_owned = true`)를 산출함. 정렬은 `subscriber_count DESC, character_user_count DESC, g.name ASC, g.id ASC`로 고정하며 0명인 승인 게임도 포함함 | 미승인 게임·탈퇴 대기 유저·봇 계정이 순위에 섞이지 않으며, 모든 승인 게임의 상대적 인기도를 결정론적 순서로 비교 가능함 |
| S8 | **Zero-PII 반환 계약**: RPC 반환 `JSONB`에는 카운트 정수, 기준 시각 문자열, KST 날짜(`YYYY-MM-DD`), 공개 승인 게임의 `game_id`·`game_name`·`default_icon_url`만 담음. 유저 식별자·이메일·닉네임·금액 필드는 쿼리 `SELECT` 절 밖으로 절대 내보내지 않음 | U2 준수 |
| S9 | **라우팅·크롤러·정적 빌드 경계**: `/admin/stats`는 기존 `AdminLayout`(`src/app/admin/layout.tsx`) 하위의 클라이언트 페이지(`"use client"`)로 구현함. `src/app/robots.ts`가 이미 `disallow: ["/dashboard", "/admin", "/auth"]`로 `/admin` 하위 전체를 차단하므로 `robots.ts`·`sitemap.ts` 수정은 불필요함 | 정적 export(`output: "export"`) 및 기존 보안·SEO 경계와 충돌 없음 |
| S10 | **온디맨드 조회 및 미적용 DB 폴백**: `/admin/stats` 마운트 시(`user && role === 'admin'`) 1회 호출 및 `[새로고침]` 클릭 시에만 재호출함(자동 폴링 타이머 없음). RPC 미적용 오류(`42883` / `PGRST202`) 수신 시 화면이 깨지지 않고 `"DB 업데이트(R134) 적용 후 유저 통계를 조회할 수 있습니다."` 안내 배너를 표시함 | U4 반영 및 운영 DB 마이그레이션 전후 배포 순서 유연성 확보 |

## 3. DB 마이그레이션 및 RPC 규격 (`sql/migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`)

1. **테이블·컬럼·RLS 변경 없음**: 기존 테이블 DDL과 RLS 정책은 일절 수정하지 않음.
2. **함수 정의 (`public.get_admin_user_stats`)**:
   - 시그니처: `public.get_admin_user_stats(p_reference_at TIMESTAMPTZ DEFAULT NOW()) RETURNS JSONB`
   - 속성: `LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public` (`STABLE` 읽기 전용 함수로 선언해 부수효과 없음을 보장)
   - 반환 `JSONB` 스키마:
     ```json
     {
       "generated_at": "2026-12-06T03:20:00.000Z",
       "kst_today": "2026-12-06",
       "summary": {
         "total_users": 0,
         "new_users_today": 0,
         "new_users_7d": 0,
         "new_users_30d": 0,
         "pending_deletions": 0,
         "dau": 0,
         "wau": 0,
         "mau": 0,
         "excluded_admins": 0,
         "excluded_bots": 0
       },
       "daily_signups_30d": [
         { "date": "2026-11-07", "count": 0 }
       ],
       "games_ranking": [
         {
           "game_id": "00000000-0000-0000-0000-000000000000",
           "game_name": "게임명",
           "default_icon_url": null,
           "subscriber_count": 0,
           "character_user_count": 0
         }
       ]
     }
     ```
   - `daily_signups_30d`는 `generate_series(v_today - 29, v_today, INTERVAL '1 day')`를 사용해 항상 길이 **30**인 오름차순 배열을 반환하며, 가입자가 없는 날짜도 `"count": 0`으로 채움(`au.created_at <= p_reference_at`인 `eligible_users`만 집계).
   - `total_users` 역시 `au.created_at <= p_reference_at`인 `eligible_users` 인원수로 집계함.
3. **동기화 대상 파일**:
   - `sql/SCHEMA.sql`에 동일 함수·권한 부여 반영
   - `sql/README.md`에 `MIGRATION_R134_ADMIN_USER_STATS.sql` 항목 및 확인 쿼리 추가
   - `sql/tests/TESTS.sql`에 `R134-01` 검증 블록 추가(익명·일반 유저 호출 거부 `42501`, 관리자·시뮬레이션 봇·탈퇴 대기 제외 검증, `pg_cron` 정기 지출·주간 URL 초기화 타임스탬프 비오염 검증, KST 자정 경계 DAU·WAU·MAU 및 30일 배열 합계 일치, 게임 순위 정렬, 반환 JSON 내 이메일·닉네임·금액 키 부재 검증)
   - `src/types/database.types.ts`의 `Functions`에 `get_admin_user_stats` 타입 정의 반영

## 4. UI 및 라우팅 규격 (`/admin/stats` & `AdminLayout`)

1. **관리자 상단 메뉴 확장 (`src/app/admin/layout.tsx`)**:
   - 기존 `일정 관리`(`href="/admin"`), `요청 관리`(`href="/admin/requests"`) 옆에 3번째 링크 **`유저 통계`(`href="/admin/stats"`, `BarChart3` 아이콘)**를 추가함.
   - `pathname === '/admin/stats'`(또는 `pathname?.startsWith('/admin/stats')`)일 때 활성 스타일(`bg-primary text-primary-foreground shadow-sm`)을 적용함.
   - 390px 모바일 폭에서 제목과 메뉴 버튼 3개가 가로 넘침 없이 배치되도록 `flex-wrap` 또는 가로 스크롤을 허용함.
2. **유저 통계 페이지 (`src/app/admin/stats/page.tsx`)**:
   - **상단 컨트롤 바**: 조회 기준 시각(`기준: YYYY-MM-DD HH:mm KST`) 및 `[새로고침]` 버튼(로딩 중 비활성화 + 스피너, 오프라인 시 `isOffline()` 안내 메시지 표시).
   - **섹션 1 — 가입·유지 현황 카드**:
     - `총 가입자`, `오늘 신규 가입`, `최근 7일 신규`, `최근 30일 신규`, `탈퇴 대기` 인원수(`명`) 표시.
   - **섹션 2 — 실사용 활성도(DAU · WAU · MAU) 카드**:
     - `오늘 활성 (DAU)`, `최근 7일 활성 (WAU)`, `최근 30일 활성 (MAU)` 인원수(`명`) 및 `total_users > 0`일 때 총 가입자 대비 비율(`%`, 소수 첫째 자리 반올림 또는 정수 `%`) 표시(`total_users === 0`이면 `0%`).
     - 기준 안내 문구: `"한국 시간(KST) 기준 · 로그인 및 직접 활동(가계부·구독·게임·캐릭터·관심일정·메모·요청·푸시 등록) 통합 집계"`.
   - **섹션 3 — 최근 30일 일별 신규 가입 추이 카드**:
     - `recharts` `ResponsiveContainer` + `BarChart`(`accessibilityLayer={false}`, 래퍼 `aria-label="최근 30일 일별 신규 가입 추이 차트"`, Y축 `allowDecimals={false}`)로 30일 일별 막대를 표시함.
     - 데이터가 모두 0명일 때도 빈 축/0막대 또는 안내 문구가 깨지지 않고 표시됨.
   - **섹션 4 — 게임별 인기 순위 카드**:
     - 승인 게임 목록을 순위대로 표시하며 각 행에 순위 번호, `GameIcon` + 게임명, `구독 유저 수`(`subscriber_count`명 + 점유율 막대 또는 비율), `캐릭터 등록 유저 수`(`character_user_count`명)를 표시함. 승인 게임이 0개이면 빈 상태 문구를 표시함.
   - **하단 모수·프라이버시 각주**:
     - `"순수 일반 유저 기준 집계임 (제외 계정: 관리자 {excluded_admins}명 · 시뮬레이션 봇 {excluded_bots}명 · 탈퇴 대기 {pending_deletions}명). 비로그인 게스트 열람 및 개인 식별정보·과금 금액은 포함하지 않음."`

## 5. 인수 기준 (`R134`)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 134-1 | 비로그인(`anon`) 및 일반 로그인 사용자(`role = 'user'`)가 `get_admin_user_stats` 호출 시 `insufficient_privilege`(`42501`)로 거부되고, 관리자(`users.role = 'admin'` 또는 JWT `app_metadata.role = 'admin'`)만 호출 성공함 | `TESTS.sql` |
| 134-2 | 관리자 계정, `[SIM-BOT]` 흔적 계정(`expenses` 왕복 흔적·`personal_memos` 흔적·`is_simulation_bot` 메타데이터), 탈퇴 진행 중 계정이 `total_users`·신규 가입·`dau`/`wau`/`mau`·`daily_signups_30d`·`games_ranking`에서 모두 제외되고 각각의 제외/대기 건수가 `summary`에 정확히 집계됨 | `TESTS.sql` |
| 134-3 | 세션을 유지한 채 재로그인 없이 직접 활동(`expenses` 직접 등록, `user_characters` 갱신, `personal_memos` 작성 등)만 한 일반 유저가 해당 KST 일자의 DAU·WAU·MAU에 포함되며, 반대로 `pg_cron` 정기 지출(`template_id IS NOT NULL`)이나 `notification_settings.updated_at`만 갱신된 휴면 유저는 활성 유저로 집계되지 않음 | `TESTS.sql` |
| 134-4 | `daily_signups_30d`가 KST 기준 `v_today - 29`부터 `v_today`까지 정확히 30개 날짜 오름차순 배열을 반환하고, 원소들의 `count` 합이 `summary.new_users_30d`와 일치함 | `TESTS.sql` + Vitest |
| 134-5 | `games_ranking`이 승인(`APPROVED`) 게임별 순수 일반 유저 구독자 수·보유 캐릭터(`is_owned = true`) 등록 유저 수를 `subscriber_count DESC, character_user_count DESC, game_name ASC` 순으로 반환함 | `TESTS.sql` |
| 134-6 | 반환 `JSONB` 문자열 전체에 테스트 유저의 이메일, 닉네임, 유저 UUID, 지출·자산 금액 값이 단 하나도 포함되지 않음(Zero-PII) | `TESTS.sql` |
| 134-7 | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS 및 함수 정의 일치 | 🐳 격리 로컬 Supabase 2경로 |
| 134-8 | `AdminLayout`에 `유저 통계`(`href="/admin/stats"`) 탭이 표시·활성화되며, 비관리자/비로그인 접근 시 기존과 동일하게 `/dashboard` 또는 `/auth`로 리다이렉트됨 | Vitest |
| 134-9 | `/admin/stats` 진입 시 1회 및 `[새로고침]` 클릭 시에만 `get_admin_user_stats` RPC를 호출해 4개 섹션과 제외 계정 각주를 렌더링하며, 미적용 DB 오류(`42883`/`PGRST202`)·일반 오류·오프라인·0명 빈 상태를 깨짐 없이 표시함 | Vitest(`admin/stats`) |
| 134-10 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build`(CSP 해시 주입 포함) 통과, 390/900/1280 너비·라이트/다크 테마에서 레이아웃 넘침 없음 | 표준 게이트 + 실화면 확인 |

## 6. Run 구성 권고 및 운영 배포 순서

### 6.1 Run 분할 및 모델 배정 권고 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r134-admin-user-stats` (격리 워크트리 `.worktrees/r134-admin-user-stats`, 🐳 로컬 Supabase 필요)

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback | 허용 파일 및 범위 요약 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (R134 SQL·타입)` 🐳 | **GPT Codex** *(Fallback 1: **Gemini 4 Neon (`High` — 도구에서 High 선택)** / **Claude Opus (`High` — 도구에서 High 선택)**, Fallback 2: **Gemini 4 Hydrogen (`Medium`)**)* | 신규 `sql/migrations/MIGRATION_R134_ADMIN_USER_STATS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 운영 문서 (`134-1`~`134-7`) |
| **2** | `Maker (R134 관리자 UI·차트·Vitest)` | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: **Claude Sonnet (`Medium`)**, Fallback 2: **GitHub Copilot** / **GPT Codex**)* | `src/app/admin/layout.tsx`(+`.test.tsx`), 신규 `src/app/admin/stats/page.tsx`·`page.test.tsx`, 필요 시 `src/lib/admin-user-stats.ts`·`.test.ts`, 루트 운영 문서 (`134-8`~`134-10`) *(쿼터 여건에 따라 Orchestrator가 Step 1·2를 상위 Maker 단일 Step으로 통합 등록 가능)* |
| **3** | `Reviewer & Local DB Gate` 🐳 | **Claude Opus (`High` — 도구에서 High 선택)** *(또는 Maker와 겹치지 않는 **Gemini 4 Carbon (`High` — 도구에서 High 선택)** / **GPT Codex** 독립 리뷰어)* | Base ↔ Target 정적 리뷰(`auth.users` 권한 경계·Zero-PII·크론 오염 차단·차트/반응형), `review.json`·`test.json`, 🐳 격리 DB 업그레이드·신규 2경로 검증, `tsc`·`lint`·Vitest·`npm run build`, 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | `운영 DB 적용·배포·실화면 확인` | **사용자** | ① 운영 Supabase SQL Editor에서 `MIGRATION_R134_ADMIN_USER_STATS.sql` 실행 및 `sql/README.md` 확인 쿼리 점검 ② `release.bat` 실행 후 `/admin/stats` 지표·차트·순위표·`[새로고침]` 동작 확인 |
