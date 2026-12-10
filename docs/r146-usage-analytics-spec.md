# R146 사용자 행동(화면·탭·버튼) 사용 통계 수집 명세

> 작성: Claude Opus (High), 2026-12-10, 직접 요청(Claude 프로젝트 스레드). Chief Architect(`Gemini 4 Carbon`) Fallback 1로 명세·설계 결정·인수 기준만 담음. `src/**`·`sql/**` 구현과 운영 DB 적용은 하지 않음(설계 결정 커밋, `collaboration.md` §2.1-5).
> 상태: **초안 — 사용자 결정 대기**. §3 열린 결정(D1~D8)을 사용자가 확정해야 구현 Run을 등록할 수 있음. 검토: Opus 독립 리뷰(PR 코멘트) + `Gemini 4 Carbon (High)` 검토(`docs/handoff.md` 큐, 사용자 선택 2026-12-10).
> 계기: 사용자가 「`log_performance` 같은 테이블로 어느 버튼을 자주 누르는지, 어떤 화면에 오래 머무는지, 어떤 페이지·탭을 자주 쓰는지」 수집하고 싶다고 요청함(2026-12-10).
> 참고: [`r134-admin-user-stats-spec.md`](archive/specs/r134-admin-user-stats-spec.md), [`r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md), [`r139-guest-visit-ratio-spec.md`](archive/specs/r139-guest-visit-ratio-spec.md), [`r142-account-deletion-storage-spec.md`](archive/specs/r142-account-deletion-storage-spec.md), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`src/lib/client-platform.ts`](../src/lib/client-platform.ts), [`src/app/admin/stats/page.tsx`](../src/app/admin/stats/page.tsx).

## 0. 범위와 ID

| ID | 내용 | DB / 번들 변경 |
| :--- | :--- | :--- |
| `R146-A` | 사용량 저장 테이블·쓰기 RPC·보존 정리 cron·탈퇴 정리 연동 | 있음 (`MIGRATION_R146_USAGE_ANALYTICS.sql`) 🐳 |
| `R146-B` | 클라이언트 수집기(화면·탭 조회, 화면 체류 시간, 허용 목록 버튼 클릭) + 배치 전송 | 있음 (`src/lib/usage-tracker.ts` 신설, 대시보드 레이아웃·대상 버튼에 `data-track` 부착) |
| `R146-C` | 관리자 통계 조회 RPC + `/admin/stats` 「화면·기능 사용 현황」 섹션 | 있음 (RPC 1종 신설, 관리자 화면) 🐳 |
| `R146-D` | 개인정보 고지 문구 + 설정 화면 수집 거부 토글(D5 결정에 따름) | 있음 (설정 화면·고지 문서) |

- **범위 밖**: 세션 녹화·마우스 이동·스크롤 깊이 추적, 외부 분석 SaaS(GA·Mixpanel 등) 도입, 퍼널·경로(이벤트 순서) 분석, 금액·게임명·메모 등 입력 내용 수집, 일반 사용자에게 통계 노출.

## 1. 현재 상태 조사 결과 (2026-12-10, `main` `0b44221`)

- **`log_performance` 테이블은 저장소에 없음**: `sql/SCHEMA.sql`·`sql/migrations/**`·`src/**`·`docs/**` 전체에서 `log_performance`·`performance_log`·Web Vitals 수집 코드 0건. 운영 DB에만 수동으로 만든 테이블이 있다면 이 명세 확정 전에 사용자가 이름·열 구조를 알려 줘야 함(§3 D0).
- **가장 가까운 기존 패턴 3종**:
  - `user_client_platforms`(R135): 이벤트 로그 대신 `PRIMARY KEY (user_id, client_platform)` 요약 행 업서트, Zero-PII(열거형 코드만), 테이블 직접 접근 전면 `REVOKE`, `SECURITY DEFINER` 쓰기 RPC 단일 진입점, 탈퇴 대기 차단 4박자(RESTRICTIVE 정책·차단 트리거·RPC 내부 검사·purge 목록).
  - `guest_client_visits`(R139): 게스트는 무작위 UUID를 해시(`sha256('chronoledger-guest-v1:'||token)`)로만 저장, IP는 일자별 해시 레이트리밋에만 쓰고 당일 폐기, 봇 UA 차단, 전역 일일 상한, `pg_cron` 90일 보존 정리.
  - `get_admin_user_stats`(R134): 관리자 JWT/`users.role` 검사, 관리자·`[SIM-BOT]`·탈퇴 대기 계정 제외, KST 기준 집계, 구버전 응답 하위 호환 파싱.
- **클라이언트 쪽 기반**: `syncUserClientPlatform`의 KST 1일 스로틀·모듈 `Set` 중복 가드·`isOffline()` 가드·미적용 RPC(`42883`/`PGRST202`) 무음 처리 패턴을 그대로 재사용 가능함. CSP `connect-src`는 Supabase 원점만 허용하므로 외부 분석 도구는 CSP 변경 없이는 불가함.
- **측정 대상 화면·탭(현재 코드 기준)**: `/dashboard`(캘린더, 사이드바 상세 탭 `SCHEDULE`·`EXPENSE`·`MEMO`), `/dashboard/expenses`(탭 `expenses`·`subscriptions`), `/dashboard/games`, `/dashboard/characters`(탭 `roster`·`presets`), `/dashboard/settings`(탭 `personal`·`notifications`). `/admin/**`·`/auth/**`·공개 `/games/**`는 수집 제외.
- **개인정보 고지 화면**: 저장소에서 개인정보처리방침 페이지·문구를 찾지 못함. 고지 위치는 D6에서 정함.

## 2. 설계 방향 요약 (권고안 기준)

1. **원시 이벤트 로그 대신 「사용자·KST 일자·이벤트 키」 일별 집계 행 업서트**(R135 철학 유지). 버튼 1회 클릭마다 행을 쌓지 않고 `count`·`duration_ms`를 더함 → 행 수 상한 = 사용자 수 × 일수 × 허용 키 수(약 60개)로 고정, 스팸이 행 폭증으로 이어지지 않음.
2. **2계층 보존**: 사용자 식별 일별 행(`user_usage_daily`)은 **90일**만 보관, 매일 cron이 만료분을 사용자 식별 없는 전역 일별 행(`usage_daily_global`: 일자·키별 고유 사용자 수·횟수·체류 합계)으로 롤업한 뒤 삭제함. 전역 행은 익명이라 장기 보관·탈퇴와 무관함.
3. **허용 목록(allowlist) 키만 수집**: 클라이언트는 `data-track` 속성이 붙은 요소와 정해진 화면·탭 키만 보냄. 서버 RPC는 키 정규식 + 허용 목록 테이블로 재검증하고 모르는 키는 버림. 자유 텍스트·금액·ID·URL 쿼리는 수집하지 않음.
4. **클라이언트 메모리 선집계 + 2분 주기 배치 전송**: 같은 키는 브라우저에서 먼저 합산하고 2분마다(또는 화면이 숨겨질 때) RPC 1회로 보냄. 사용자당 RPC 호출은 활성 시간 1시간에 최대 약 30회.
5. **운영 영향 최소화**: 수집 실패는 화면 동작에 영향 없이 버림(무음). 렌더링 경로에 상태(`useState`)를 추가하지 않고 모듈 변수·이벤트 위임 리스너 1개만 씀.

## 3. 열린 설계 결정 (사용자 결정 필요)

| # | 질문 | 선택지 | 권고 | 근거 |
| :-: | :--- | :--- | :--- | :--- |
| D0 | 운영 DB에 `log_performance`가 실제로 있는지 | ① 없음(이 명세대로 신설) ② 있음(구조를 알려 주면 맞춰 확장) | ① 전제로 작성 | 저장소 전체에서 0건 |
| D1 | 저장 단위 | **A. 일별 집계 업서트**(사용자·일자·키당 1행) / B. 원시 이벤트 로그(클릭 1회 = 1행, 순서·시각 보존) / C. A + 최근 7일 원시 로그 병행 | **A** | B는 퍼널·순서 분석이 되지만 행이 사용자·일당 수백 개로 늘고 스팸 방어·보존 정리 부담이 큼. 요청 목적(자주 누르는 버튼·오래 머무는 화면·자주 쓰는 탭)은 A로 모두 답할 수 있음. 퍼널이 필요해지면 C로 확장 가능함 |
| D2 | 사용자 식별 수준 | **A. `user_id` 그대로 저장 + 90일 후 익명 전역 롤업** / B. 처음부터 사용자 식별 없이 전역 카운트만 / C. 사용자별 가명 해시 | **A** | 「몇 명이 썼는지(고유 사용자 수)」를 정확히 세려면 사용자 단위 키가 필요함. B는 1명이 100번 누른 것과 100명이 1번씩 누른 것을 구별 못 함. C는 탈퇴 시 삭제 대상을 찾기 어렵고 해시 솔트 관리 부담만 늘어 실익이 적음(어차피 `SECURITY DEFINER`로만 접근) |
| D3 | 게스트(비로그인 `/dashboard` 열람) 포함 여부 | **A. 1차 제외** / B. 전역 집계에만 익명 포함(R139 게스트 토큰·레이트리밋 재사용) | **A** | 익명 쓰기 RPC는 남용 방어(IP 해시 레이트리밋·전역 상한)가 별도로 필요해 범위가 커짐. 게스트 화면은 읽기 전용이라 버튼 데이터 가치도 낮음. 필요 시 후속 R로 분리 |
| D4 | 보존 기간 | 사용자 일별 행 **90일**(30/180 선택 가능), 전역 롤업 **무기한**(또는 2년) | **90일 / 무기한** | R139 게스트 방문 90일과 같은 기준. 전역 롤업은 개인 식별이 없어 보존 제한 근거가 약함 |
| D5 | 수집 동의 방식 | **A. 기본 수집 + 설정에서 끄기(opt-out) + 고지** / B. 기본 끔 + 설정에서 켜기(opt-in) / C. 고지만, 끄기 없음 | **A** | 계정과 연결된 이용 행태 정보는 개인정보에 해당할 수 있어 수집 항목·목적·보존 기간 고지가 필요함. 서비스 개선 목적의 최소 수집이므로 opt-out으로 운영 가능하다고 보지만 **법률 판단이 아니므로 사용자 확인 필요**. B는 표본이 거의 모이지 않음 |
| D6 | 고지 위치 | A. 설정 화면 토글 아래 안내문만 / **B. A + 개인정보처리방침(또는 공개 안내 페이지) 항목 추가** | **B** | 현재 저장소에 처리방침 페이지가 없음. 없다면 공개 페이지 신설 여부는 별도 결정 |
| D7 | 오프라인 중 발생한 이벤트 | **A. 메모리에만 보관, 같은 탭에서 온라인 복귀 시 전송, 탭 종료 시 버림** / B. 오프라인 중 이벤트는 즉시 버림 / C. `localStorage`에 저장해 다음 실행 때 전송 | **A** | SRS `NFR-006`「오프라인 쓰기 큐잉 금지」는 사용자 데이터 쓰기를 겨냥한 규칙임. 통계는 손실 허용이므로 영속 큐(C)는 금지하되 메모리 보관(A)은 허용하는 해석을 권고함. 엄격 해석을 원하면 B |
| D8 | 관리자 화면 범위 | **A. `/admin/stats`에 섹션 추가(기간 7/30/90일 선택, 상위 N개 표)** / B. 별도 `/admin/usage` 페이지 | **A** | 기존 R134·R135 카드 패턴 재사용, 관리자 탭 구조 변경 없음 |

## 4. 수집 이벤트 규격

### 4.1 이벤트 종류

| `event_type` | 의미 | 키(`target_key`) 형식 | 값 |
| :--- | :--- | :--- | :--- |
| `screen_view` | 화면 진입 1회 | `screen:<화면>` 예: `screen:calendar`, `screen:expenses`, `screen:games`, `screen:characters`, `screen:settings` | `count` +1 |
| `tab_view` | 탭 전환·초기 탭 표시 1회 | `tab:<화면>.<탭>` 예: `tab:expenses.subscriptions`, `tab:settings.notifications`, `tab:characters.presets`, `tab:calendar.sidebar_expense` | `count` +1 |
| `screen_dwell` | 화면이 보이는 상태로 머문 시간 | `screen:<화면>`(탭 단위 체류는 `tab:<화면>.<탭>`) | `duration_ms` 누적, `count` = 체류 구간 수 |
| `ui_click` | 허용 목록 버튼 클릭 | `btn:<영역>.<동작>` 예: `btn:expense.add`, `btn:expense.confirm_payment`, `btn:calendar.month_next`, `btn:wallet.adjust`, `btn:subscription.add`, `btn:export.csv` | `count` +1 |

- **키 규칙**: `^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$`, 최대 64자. 화면 키는 경로가 아니라 고정 별칭으로 매핑함(동적 세그먼트·쿼리 문자열 수집 금지).
- **허용 목록**: 서버 테이블 `public.usage_event_keys(target_key PK, label, is_active)`에 등록된 키만 저장함. 1차 등록 대상은 화면 5·탭 약 9·버튼 약 30~40개(구현 Step에서 `data-track` 부착 목록과 함께 확정, 관리자 화면 라벨도 이 테이블 `label` 사용).
- **수집 금지 항목**: 입력값·금액·게임/일정/지출 ID·검색어·URL 쿼리·User-Agent·IP·화면 해상도·정확한 클릭 시각(일자 단위만 남음).

### 4.2 체류 시간 측정 규칙

- 화면 진입 시 시작 시각(`performance.now()`)을 기록하고, 다음 경우 구간을 닫아 `duration_ms`에 더함: 다른 화면·탭으로 이동, `visibilitychange`로 숨김, 창 `blur`(데스크톱), 로그아웃, 5분 동안 입력(`pointerdown`·`keydown`·`wheel`·`touchstart`) 없음(유휴 판정 시점까지만 인정).
- 다시 보이거나 입력이 생기면 새 구간을 시작함.
- 한 구간 상한 30분, 한 키의 일일 합계 상한 24시간(서버에서도 재검증). 1초 미만 구간은 버림.
- 타이머(`setInterval`)로 매초 증가시키지 않음. 시작·종료 시각 차이만 계산함.

### 4.3 버튼 클릭 수집 방식

- 대시보드 레이아웃 루트에 `click` 위임 리스너 1개(`capture: true`, `passive: true`)를 달고 `event.target.closest('[data-track]')`의 속성값만 읽음.
- 각 버튼에는 `data-track="btn:expense.add"`처럼 정적 문자열만 씀(템플릿 문자열로 ID를 넣는 것 금지, ESLint 규칙 또는 Vitest 스냅숏으로 검사).
- 비활성(`disabled`·`aria-disabled="true"`) 요소 클릭은 세지 않음.

## 5. DB 규격 (`sql/migrations/MIGRATION_R146_USAGE_ANALYTICS.sql`, 구현 Step에서 작성)

### 5.1 테이블

```sql
-- 허용 키 목록(관리자·마이그레이션만 변경)
CREATE TABLE public.usage_event_keys (
    target_key VARCHAR(64) PRIMARY KEY
        CONSTRAINT chk_usage_event_keys_format CHECK (target_key ~ '^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$'),
    label TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 60),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 사용자 식별 일별 집계(90일 보존)
CREATE TABLE public.user_usage_daily (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kst_date DATE NOT NULL,
    event_type VARCHAR(16) NOT NULL
        CONSTRAINT chk_user_usage_daily_type CHECK (event_type IN ('screen_view', 'tab_view', 'screen_dwell', 'ui_click')),
    target_key VARCHAR(64) NOT NULL REFERENCES public.usage_event_keys(target_key) ON UPDATE CASCADE,
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_user_usage_daily_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    event_count INTEGER NOT NULL DEFAULT 0 CHECK (event_count BETWEEN 0 AND 5000),
    duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (duration_ms BETWEEN 0 AND 86400000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, kst_date, event_type, target_key, client_platform)
);
CREATE INDEX idx_user_usage_daily_date_key ON public.user_usage_daily (kst_date, event_type, target_key);

-- 익명 전역 일별 롤업(장기 보존, 사용자 식별 없음)
CREATE TABLE public.usage_daily_global (
    kst_date DATE NOT NULL,
    event_type VARCHAR(16) NOT NULL,
    target_key VARCHAR(64) NOT NULL,
    client_platform VARCHAR(20) NOT NULL,
    unique_users INTEGER NOT NULL CHECK (unique_users >= 0),
    event_count BIGINT NOT NULL CHECK (event_count >= 0),
    duration_ms BIGINT NOT NULL CHECK (duration_ms >= 0),
    PRIMARY KEY (kst_date, event_type, target_key, client_platform)
);
```

- `client_platform` 열은 R135 3분류 재사용(웹·데스크톱·PWA별 사용 습관 비교용). 불필요하면 D1 확정 시 제거 가능.
- **용량 추정**: 활성 사용자 30명 × 하루 평균 키 40개 = 1,200행/일, 90일 약 10.8만 행(행+인덱스 약 25~35MB 이하). 전역 롤업은 하루 키 수(최대 약 60 × 3수단)행이라 무시할 수준.

### 5.2 권한·RLS

- 3개 테이블 모두 `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL ... FROM PUBLIC, anon, authenticated`(R135 P3와 동일, 직접 `SELECT`·쓰기 전면 차단). `usage_daily_global`·`usage_event_keys`는 `service_role`도 cron 함수 경유만 쓰도록 `REVOKE`.
- 쓰기는 §5.3 RPC, 읽기는 §5.5 관리자 RPC로만 함.
- **탈퇴 연동(R135 P4 4박자)**: ① `"Block account deletion users from user_usage_daily"` RESTRICTIVE 정책(공통 루프 배열에 추가), ② `block_pending_account_deletion_user_usage_daily` 트리거, ③ 쓰기 RPC 내부 `account_deletion_is_pending` 검사, ④ `purge_expired_account_deletion_requests`에 `DELETE FROM public.user_usage_daily WHERE user_id = v_req.user_id;` 추가. 전역 롤업은 익명이라 삭제 대상 아님(롤업 전 데이터는 함께 삭제되므로 탈퇴자 기여분은 90일 이내 부분이 전역에서 빠짐 — 허용).
- 탈퇴 즉시 처리 여부를 다루는 별도 스레드 결과로 `account_deletion_is_pending` 구조가 바뀌면 그 시점 패턴을 따름.

### 5.3 쓰기 RPC `public.record_usage_events(p_platform VARCHAR, p_events JSONB) RETURNS INTEGER`

- 속성: `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`, `REVOKE ... FROM PUBLIC, anon` / `GRANT EXECUTE ... TO authenticated`.
- 입력: `p_events`는 `[{ "t": "ui_click", "k": "btn:expense.add", "c": 3, "d": 0 }, ...]` 배열(일자는 클라이언트가 보내지 않음, 서버 `NOW()` KST 기준).
- 검증·동작:
  - `auth.uid()` 없음 또는 탈퇴 대기 → `42501`.
  - 수집 거부 사용자(D5, `users.usage_analytics_opt_out = true` 등) → 아무것도 저장하지 않고 `0` 반환(오류 아님, 클라이언트 재시도 방지).
  - `p_platform` 3분류 외 → `23514`. `jsonb_typeof(p_events) <> 'array'` 또는 길이 > 100 → `22023`.
  - 원소별: `t` 4종 외·`k` 형식 불일치·허용 목록(`is_active`) 미등록·`t`와 `k` 접두사 불일치(`ui_click`↔`btn:`, `tab_*`↔`tab:`, `screen_*`↔`screen:`·`tab:`)는 **조용히 건너뜀**(구버전 클라이언트가 지워진 키를 보내도 전체 실패 방지). `c`는 0~500, `d`는 0~1,800,000으로 자름.
  - `(auth.uid(), KST 오늘, t, k, p_platform)` 업서트: `event_count = LEAST(5000, 기존 + c)`, `duration_ms = LEAST(86400000, 기존 + d)`.
  - 반환값: 저장된 원소 수.
- **스팸 방지**: 행 수는 키 허용 목록으로 상한이 고정되고 값은 일일 상한으로 잘리므로 악의적 반복 호출도 저장 공간·통계 왜곡에 한계가 있음. 추가로 사용자당 분당 호출 수 제한이 필요하면 구현 리뷰에서 판단(1차 미도입 권고 — 요청량은 PostgREST 기본 제한으로 충분).

### 5.4 보존·롤업 cron `public.rollup_and_purge_usage(p_retention_days INTEGER DEFAULT 90) RETURNS INTEGER`

- `service_role` 전용. `pg_cron` 작업 `chronoledger-usage-rollup`을 매일 KST 04:30(`30 19 * * *` UTC)에 실행(R139 `15 19 * * *` 정리 작업과 겹치지 않게 15분 차이).
- 동작: `kst_date < KST 오늘 - p_retention_days`인 `user_usage_daily` 행을 `(kst_date, event_type, target_key, client_platform)`별로 `count(DISTINCT user_id)`·`sum`해 `usage_daily_global`에 `ON CONFLICT DO UPDATE`(합산, 재실행 시 중복 합산 방지를 위해 같은 트랜잭션에서 롤업 후 삭제)로 넣고 원본을 삭제함.
- 관리자 통계 대상 제외 규칙(관리자·`[SIM-BOT]`)은 롤업 시점에도 적용해 전역 행에 섞이지 않게 함(탈퇴 대기 계정 행은 롤업하지 않고 삭제).

### 5.5 관리자 조회 RPC `public.get_admin_usage_stats(p_days INTEGER DEFAULT 30, p_reference_at TIMESTAMPTZ DEFAULT NOW()) RETURNS JSONB`

- 권한 검사·제외 규칙은 `get_admin_user_stats`와 동일(`42501`, 관리자·`[SIM-BOT]`·탈퇴 대기 제외). `p_days`는 7·30·90만 허용(그 외 `22023`).
- 기간 `[KST 기준일 - (p_days-1), 기준일]`을 사용자 일별 행 + 전역 롤업(90일 넘는 구간이 생길 때만)을 합쳐 계산함.
- 반환 예:

```json
{
  "period_days": 30,
  "active_tracked_users": 18,
  "screens": [{ "key": "screen:calendar", "label": "캘린더", "views": 812, "unique_users": 17, "total_dwell_ms": 9120000, "avg_dwell_ms_per_user_day": 95000 }],
  "tabs": [{ "key": "tab:expenses.subscriptions", "label": "지출 > 정기 구독", "views": 120, "unique_users": 9 }],
  "buttons": [{ "key": "btn:expense.add", "label": "지출 추가", "clicks": 233, "unique_users": 15 }],
  "by_platform": [{ "platform": "web", "views": 400 }, { "platform": "desktop", "views": 300 }, { "platform": "mobile_pwa", "views": 112 }]
}
```

- `buttons`는 클릭 수 상위 20개, `screens`·`tabs`는 전체. 0건 키도 허용 목록에 있으면 `0`으로 포함(「아무도 안 쓰는 버튼」 확인용) — 버튼만 별도 `unused_buttons` 배열로 분리.

## 6. 클라이언트 규격 (`src/lib/usage-tracker.ts`, 구현 Step에서 작성)

- 공개 함수: `startUsageTracking(userId)`, `stopUsageTracking()`(로그아웃·탈퇴 대기 진입 시 남은 버퍼 버림 또는 1회 전송 후 정지), `trackScreen(screenKey)`, `trackTab(tabKey)`, `trackClick(key)`(위임 리스너 내부용), `flushUsageNow()`(테스트·로그아웃 직전용).
- 시작 조건: R135 `syncUserClientPlatform`과 같은 조건(`!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && user?.id`)이고 수집 거부(D5)가 아니고 자동화 환경(`isAutomatedClientEnvironment()`)이 아닐 때만. 관리자 계정도 수집하되 서버 집계에서 제외(구현 단순화).
- 화면 키 매핑: `DashboardLayout`에서 `usePathname()` 값을 고정 별칭 표로 바꿔 `trackScreen` 호출. 탭은 각 페이지의 기존 탭 상태 변경 지점(`setActiveTab` 등)에서 `trackTab` 1줄 호출.
- 버퍼: `Map<string, { c: number; d: number }>`(키 = `${type}|${key}`), 원소 100개 초과 시 즉시 전송.
- 전송 시점: 2분 주기(`setInterval`, 화면이 숨겨진 동안은 건너뜀), `visibilitychange → hidden`, `pagehide`, 로그아웃 직전. 숨김·종료 시 전송은 실패할 수 있으며 손실을 허용함(`sendBeacon`은 인증 헤더를 붙일 수 없어 쓰지 않음).
- 오프라인: `isOffline()`이면 전송 생략, 버퍼 유지(D7-A). 버퍼는 영속 저장하지 않음.
- 실패 처리: 네트워크 오류는 버퍼에 되돌려 다음 주기 재시도(최대 3회, 그 뒤 버림). `42883`/`PGRST202`(마이그레이션 미적용)는 이번 실행 동안 수집 중지. `42501`은 즉시 중지·버퍼 폐기.
- 성능: 리스너 1개, React 상태·컨텍스트 추가 없음, 렌더 경로 연산 없음. 2분마다 JSON 1건(보통 1KB 미만) 전송. 서비스 워커 읽기 캐시 대상 아님(`rpc/record_usage_events`는 POST라 기존 캐시 규칙과 충돌 없음, 구현 시 `public/sw.js` 확인).

## 7. 관리자 화면 (`/admin/stats` 「화면·기능 사용 현황」 섹션)

- 위치: R135 「접속 수단별 이용 분포」 아래. 기간 선택 7/30/90일(기본 30일).
- 구성: ① 화면별 표(조회 수·사용자 수·사용자당 하루 평균 체류 시간, 체류 시간 기준 막대) ② 탭 비율(같은 화면 안 탭끼리 비율 막대, 예: 지출 72% / 정기 구독 28%) ③ 버튼 상위 20개 표(클릭 수·사용자 수) ④ 접힌 영역 「사용 기록 없는 버튼」 목록 ⑤ 수단별 조회 비율.
- 구버전 응답(RPC 없음 `42883`/`PGRST202`)이면 「DB 업데이트(R146) 적용 후 조회할 수 있음」 안내만 표시하고 기존 섹션은 그대로 둠(R135 P9 패턴).
- 표본이 적다는 점을 고려해 `unique_users < 3`인 항목은 수치 옆에 「표본 적음」 표시(숨기지는 않음, 관리자 전용 화면).

## 8. 개인정보·고지 (R146-D)

- **수집 항목 고지 문구 초안**(설정 화면 토글 아래 + D6 문서):
  > 서비스 개선을 위해 앱 안에서 어떤 화면·탭을 열었는지, 화면에 머문 시간, 주요 버튼을 누른 횟수를 하루 단위로 모아 저장함. 입력한 금액·메모·게임 정보와 IP·기기 정보는 수집하지 않음. 계정과 연결된 기록은 90일 뒤 계정 정보 없는 전체 통계로 바뀌고 삭제되며, 탈퇴하면 즉시 삭제됨. 설정에서 언제든 수집을 끌 수 있음.
- **수집 거부 토글**(D5-A): 설정 > 개인 탭 「사용 통계 수집」 스위치. 저장 위치는 `public.users`에 `usage_analytics_opt_out BOOLEAN NOT NULL DEFAULT false` 열 추가 + 본인 전용 변경 RPC `set_usage_analytics_opt_out(p_opt_out BOOLEAN)`(기존 `users` RLS·민감 열 보호 정책과 충돌 여부를 구현 Step에서 확인). 끌 때 기존 본인 `user_usage_daily` 행을 함께 삭제할지는 Carbon 검토에서 확정(권고: 삭제).
- **국외 이전·제3자 제공 없음**: Supabase 기존 저장소만 사용, 외부 분석 서비스 미사용.
- 법률 검토는 이 명세 범위 밖이며, 고지 문구 최종안은 사용자가 확인함.

## 9. 단계별 구현 계획 (결정 확정 후 Run 등록)

| Step | 담당(권고) | 작업 | 검증 |
| :-: | :--- | :--- | :--- |
| 0 | 사용자 | §3 D0~D8 결정, 고지 문구 확인 | — |
| 1 | `Gemini 4 Carbon (High)` *(Fallback: Claude Opus)* | 이 명세 검토·결정 반영본 확정(인수 기준 보강) | 명세 PR 코멘트 또는 커밋 |
| 2 | Claude Opus (High) 또는 GPT Codex | `R146-A`·`R146-C` SQL: 마이그레이션·`SCHEMA.sql`·`sql/README.md`·`TESTS.sql`·`database.types.ts` | 🐳 로컬 DB 2경로·2회 실행, `TESTS.sql` PASS (클라우드는 `⚠️ LOCAL_DB_DEFERRED`) |
| 3 | Claude Sonnet (Medium) 또는 Gemini 4 Hydrogen | `R146-B` 수집기·`data-track` 부착·`R146-D` 토글·고지 | `tsc`·lint·Vitest(수집기 단위·레이아웃·토글), 더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` |
| 4 | 같은 Maker | `R146-C` 관리자 섹션 | Vitest(`admin-usage-stats` 파서·페이지), 390/900/1280·라이트/다크 확인 |
| 5 | Maker와 다른 모델(Opus/Carbon) | 통합 리뷰(SQL·RLS·RPC 포함이라 독립 리뷰 필수) | PR 코멘트 |
| 6 | 사용자 | 운영 SQL 적용 → `release.bat` 배포 → 하루 뒤 `/admin/stats` 확인 | — |

## 10. 인수 기준 (초안, Step 1에서 확정)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 146-1 | `anon`·탈퇴 대기 사용자의 `record_usage_events` 호출 `42501`, 3개 테이블에 대한 `anon`/`authenticated` 직접 `SELECT`·`INSERT`·`UPDATE`·`DELETE` 모두 거부 | `TESTS.sql` |
| 146-2 | 허용 목록 밖 키·형식 오류 키·유형-접두사 불일치 원소는 건너뛰고 나머지는 저장, 101개 이상 배열은 `22023` | `TESTS.sql` |
| 146-3 | 같은 날 같은 키 재호출 시 행 1개에 합산, `event_count` 5000·`duration_ms` 24시간 상한 유지, 일자는 서버 KST 기준 | `TESTS.sql` |
| 146-4 | 수집 거부 사용자는 저장 0건·반환 `0` | `TESTS.sql` |
| 146-5 | 롤업 cron이 90일 초과 행을 익명 전역 행으로 옮기고 원본 삭제, 2회 실행해도 합계 불변, 관리자·`[SIM-BOT]` 제외 | `TESTS.sql` |
| 146-6 | `purge_expired_account_deletion_requests`가 `user_usage_daily`를 삭제하고 차단 트리거·RESTRICTIVE 정책이 존재함 | `TESTS.sql` |
| 146-7 | `get_admin_usage_stats` 비관리자 `42501`, `p_days` 7/30/90 외 `22023`, 기간 경계 KST 정확, 롤업 구간과 사용자 구간 합산이 이중 계산 없음 | `TESTS.sql` |
| 146-8 | 수집기가 비로그인·탈퇴 대기·수집 거부·자동화 환경에서 시작하지 않고, 오프라인 시 전송 생략·버퍼 유지, 2분 주기·숨김 시 전송, 실패 3회 후 폐기, 미적용 RPC 시 중지 | Vitest |
| 146-9 | 체류 시간이 숨김·blur·5분 유휴에서 멈추고 30분 구간 상한·1초 미만 폐기를 지킴 | Vitest(가짜 타이머) |
| 146-10 | `data-track` 값이 모두 정적 문자열이며 서버 허용 목록 시드와 1:1 일치 | Vitest(소스 스캔 또는 상수 모듈 공유) |
| 146-11 | `/admin/stats` 새 섹션 렌더, 구버전 응답에서 기존 섹션 유지 + 안내 | Vitest |
| 146-12 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build` 통과, 마이그레이션 2회 멱등, 업그레이드·신규 2경로 `TESTS.sql` PASS | 표준 게이트 + 🐳 |

## 11. 리스크

| 리스크 | 영향 | 완화 |
| :--- | :--- | :--- |
| 표본 수 적음(가입 22명) | 버튼별 수치가 1~2명 습관에 좌우됨 | 고유 사용자 수 병기·「표본 적음」 표시, 판단은 30·90일 기간으로 |
| 숨김·종료 시 전송 손실 | 체류 시간이 실제보다 짧게 잡힘(마지막 2분 이내 분량) | 숨김 시 즉시 전송, 손실 허용을 명세에 명시 |
| `data-track` 누락·오타 | 일부 버튼 통계 누락 | 키 상수 모듈 공유 + 146-10 테스트 |
| 허용 목록 변경과 앱 배포 시점 불일치 | 신규 키가 서버 미등록이면 버려짐 | 건너뛰기 처리로 오류 없음, 마이그레이션 먼저 적용 후 배포 |
| 개인정보 고지 미비 | 신뢰·법적 리스크 | D5·D6 결정 후에만 배포, opt-out 토글 동시 출시 |
| 탈퇴 처리 구조 변경(병행 스레드) | 4박자 연동 대상 함수명 변경 가능 | 구현 Step 착수 시 최신 `main` 기준으로 재확인 |
| Supabase 무료 플랜 용량(500MB) | 원시 로그(D1-B) 선택 시 압박 | 일별 집계(D1-A) 권고, 90일 롤업 |
