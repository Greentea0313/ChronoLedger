# R146 사용자 행동(화면·탭·버튼) 사용 통계 수집 명세

> 작성: Claude Opus (High), 2026-12-10, 직접 요청(Claude 프로젝트 스레드). Chief Architect(`Gemini 4 Carbon`) Fallback 1로 명세·설계 결정·인수 기준만 담음. `src/**`·`sql/**` 구현과 운영 DB 적용은 하지 않음(설계 결정 커밋, `collaboration.md` §2.1-5).
> 상태: **1차 결정 확정(2026-12-10), Carbon 검토 반영 완료, D9-A·D6-B 확정 — 사용자 결정 모두 완료** — D0 확정, D1~D8은 사용자가 「1차는 권고안대로」 채택함(D4는 Opus 리뷰 P2-2 반영으로 「90일 후 삭제만」). Opus 독립 리뷰 P2 3건 반영함(부록 A). P3·P4는 Carbon 검토·구현 Step에서 확정함. 검토: Opus 독립 리뷰(PR 코멘트) + `Gemini 4 Carbon (High)` 검토(`docs/handoff.md` 큐, 사용자 선택 2026-12-10).
> 계기: 사용자가 「별도 테이블로 어느 버튼을 자주 누르는지, 어떤 화면에 오래 머무는지, 어떤 페이지·탭을 자주 쓰는지」 수집하고 싶다고 요청함(2026-12-10).
> 참고: [`r134-admin-user-stats-spec.md`](archive/specs/r134-admin-user-stats-spec.md), [`r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md), [`r139-guest-visit-ratio-spec.md`](archive/specs/r139-guest-visit-ratio-spec.md), [`r142-account-deletion-storage-spec.md`](archive/specs/r142-account-deletion-storage-spec.md), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`src/lib/client-platform.ts`](../src/lib/client-platform.ts), [`src/app/admin/stats/page.tsx`](../src/app/admin/stats/page.tsx).

## 0. 범위와 ID

| ID | 내용 | DB / 번들 변경 |
| :--- | :--- | :--- |
| `R146-A` | 사용량 저장 테이블·쓰기 RPC·보존 정리 cron·탈퇴 정리 연동 | 있음 (`MIGRATION_R146_USAGE_ANALYTICS.sql`) 🐳 |
| `R146-B` | 클라이언트 수집기(화면·탭 조회, 화면 체류 시간, 허용 목록 버튼 클릭) + 배치 전송 | 있음 (`src/lib/usage-tracker.ts` 신설, 대시보드 레이아웃·대상 버튼에 `data-track` 부착) |
| `R146-C` | 관리자 통계 조회 RPC + `/admin/stats` 「화면·기능 사용 현황」 섹션 | 있음 (RPC 1종 신설, 관리자 화면) 🐳 |
| `R146-D` | 개인정보 고지 문구 + 설정 화면 수집 거부 토글 + 공개 `/privacy` 안내 페이지(D5-A·D6-B) | 있음 (설정 화면·신규 공개 페이지) |

- **범위 밖**: 세션 녹화·마우스 이동·스크롤 깊이 추적, 외부 분석 SaaS(GA·Mixpanel 등) 도입, 퍼널·경로(이벤트 순서) 분석, 금액·게임명·메모 등 입력 내용 수집, 일반 사용자에게 통계 노출.

## 1. 현재 상태 조사 결과 (2026-12-10, `main` `0b44221`)

- **기존 행동 수집 테이블 없음**: 사용자 행동·성능 로그 테이블과 Web Vitals 수집 코드는 저장소에 0건. 요청 시 말한 `log_performance`는 예시로 든 이름일 뿐 실존 테이블이 아님(사용자 확인, 2026-12-10, D0).
- **가장 가까운 기존 패턴 3종**:
  - `user_client_platforms`(R135): 이벤트 로그 대신 `PRIMARY KEY (user_id, client_platform)` 요약 행 업서트, Zero-PII(열거형 코드만), 테이블 직접 접근 전면 `REVOKE`, `SECURITY DEFINER` 쓰기 RPC 단일 진입점, 탈퇴 대기 차단 4박자(RESTRICTIVE 정책·차단 트리거·RPC 내부 검사·purge 목록).
  - `guest_client_visits`(R139): 게스트는 무작위 UUID를 해시(`sha256('chronoledger-guest-v1:'||token)`)로만 저장, IP는 일자별 해시 레이트리밋에만 쓰고 당일 폐기, 봇 UA 차단, 전역 일일 상한, `pg_cron` 90일 보존 정리.
  - `get_admin_user_stats`(R134): 관리자 JWT/`users.role` 검사, 관리자·`[SIM-BOT]`·탈퇴 대기 계정 제외, KST 기준 집계, 구버전 응답 하위 호환 파싱.
- **클라이언트 쪽 기반**: `syncUserClientPlatform`의 KST 1일 스로틀·모듈 `Set` 중복 가드·`isOffline()` 가드·미적용 RPC(`42883`/`PGRST202`) 무음 처리 패턴을 그대로 재사용 가능함. CSP `connect-src`는 Supabase 원점만 허용하므로 외부 분석 도구는 CSP 변경 없이는 불가함.
- **측정 대상 화면·탭(현재 코드 기준)**: `/dashboard`(캘린더, 사이드바 상세 탭 `SCHEDULE`·`EXPENSE`·`MEMO`), `/dashboard/expenses`(탭 `expenses`·`subscriptions`), `/dashboard/games`, `/dashboard/characters`(탭 `roster`·`presets`), `/dashboard/settings`(탭 `personal`·`notifications`). `/admin/**`·`/auth/**`·공개 `/games/**`는 수집 제외.
- **개인정보 고지 화면**: 저장소에서 개인정보처리방침 페이지·문구를 찾지 못함. 고지 위치는 D6에서 정함.

## 2. 설계 방향 요약 (권고안 기준)

1. **원시 이벤트 로그 대신 「사용자·KST 일자·이벤트 키」 일별 집계 행 업서트**(R135 철학 유지). 버튼 1회 클릭마다 행을 쌓지 않고 `count`·`duration_ms`를 더함 → 행 수 상한 = 사용자 수 × 일수 × 허용 키 수(약 60개)로 고정, 스팸이 행 폭증으로 이어지지 않음.
2. **90일 보존 후 삭제(1차)**: 사용자 식별 일별 행(`user_usage_daily`)은 **90일**만 보관하고 매일 cron이 만료분을 삭제함. 익명 전역 롤업(장기 추이용)은 소비 화면이 없어 1차에서 제외하고 2차 후보로 둠(§12).
3. **허용 목록(allowlist) 키만 수집**: 클라이언트는 `data-track` 속성이 붙은 요소와 정해진 화면·탭 키만 보냄. 서버 RPC는 키 정규식 + 허용 목록 테이블로 재검증하고 모르는 키는 버림. 자유 텍스트·금액·ID·URL 쿼리는 수집하지 않음.
4. **클라이언트 메모리 선집계 + 2분 주기 배치 전송**: 같은 키는 브라우저에서 먼저 합산하고 2분마다(또는 화면이 숨겨질 때) RPC 1회로 보냄. 사용자당 RPC 호출은 활성 시간 1시간에 최대 약 30회.
5. **운영 영향 최소화**: 수집 실패는 화면 동작에 영향 없이 버림(무음). 렌더링 경로에 상태(`useState`)를 추가하지 않고 모듈 변수·이벤트 위임 리스너 1개만 씀.

## 3. 설계 결정 (2026-12-10 1차 권고안 채택)

| # | 질문 | 선택지 | 권고 | 근거 |
| :-: | :--- | :--- | :--- | :--- |
| D0 | 기존 테이블 확장 여부 | **확정(2026-12-10): 기존 테이블 없음, 신규 테이블로 설계** | — | `log_performance`는 사용자가 예시로 든 이름임 |
| D1 | 저장 단위 | **A. 일별 집계 업서트**(사용자·일자·키당 1행) / B. 원시 이벤트 로그(클릭 1회 = 1행, 순서·시각 보존) / C. A + 최근 7일 원시 로그 병행 | **A** | B는 퍼널·순서 분석이 되지만 행이 사용자·일당 수백 개로 늘고 스팸 방어·보존 정리 부담이 큼. 요청 목적(자주 누르는 버튼·오래 머무는 화면·자주 쓰는 탭)은 A로 모두 답할 수 있음. 퍼널이 필요해지면 C로 확장 가능함 |
| D2 | 사용자 식별 수준 | **A. `user_id` 그대로 저장 + 90일 후 삭제** / B. 처음부터 사용자 식별 없이 전역 카운트만 / C. 사용자별 가명 해시 | **A** | 「몇 명이 썼는지(고유 사용자 수)」를 정확히 세려면 사용자 단위 키가 필요함. B는 1명이 100번 누른 것과 100명이 1번씩 누른 것을 구별 못 함. C는 탈퇴 시 삭제 대상을 찾기 어렵고 해시 솔트 관리 부담만 늘어 실익이 적음(어차피 `SECURITY DEFINER`로만 접근) |
| D3 | 게스트(비로그인 `/dashboard` 열람) 포함 여부 | **A. 1차 제외** / B. 전역 집계에만 익명 포함(R139 게스트 토큰·레이트리밋 재사용) | **A** | 익명 쓰기 RPC는 남용 방어(IP 해시 레이트리밋·전역 상한)가 별도로 필요해 범위가 커짐. 게스트 화면은 읽기 전용이라 버튼 데이터 가치도 낮음. 필요 시 후속 R로 분리 |
| D4 | 보존 기간 | **A. 사용자 일별 행 90일 후 삭제만(1차)** / B. 90일 후 익명 전역 롤업으로 장기 보존 / C. 30·180일 | **A (채택)** | R139 게스트 방문 90일과 같은 기준. 관리자 조회가 최대 90일이라 롤업 데이터를 읽을 곳이 없고, 일별 고유 사용자 수는 기간 합산이 불가해 롤업 설계가 복잡해짐(Opus 리뷰 P2-2). 장기 추이 화면이 필요해지면 B를 2차로 |
| D5 | 수집 동의 방식 | **A. 기본 수집 + 설정에서 끄기(opt-out) + 고지** / B. 기본 끔 + 설정에서 켜기(opt-in) / C. 고지만, 끄기 없음 | **A** | 계정과 연결된 이용 행태 정보는 개인정보에 해당할 수 있어 수집 항목·목적·보존 기간 고지가 필요함. 서비스 개선 목적의 최소 수집이므로 opt-out으로 운영 가능하다고 보지만 **법률 판단이 아니므로 사용자 확인 필요**. B는 표본이 거의 모이지 않음 |
| D6 | 고지 위치 | A. 설정 화면 토글 아래 안내문만 / **B. A + 공개 `/privacy` 안내 페이지 1차 신설** | **B (확정 2026-12-10, 사용자 선택)** | 저장소에 처리방침 페이지가 없어 1차에 함께 만듦(§8.1) |
| D7 | 오프라인 중 발생한 이벤트 | **A. 메모리에만 보관, 같은 탭에서 온라인 복귀 시 전송, 탭 종료 시 버림** / B. 오프라인 중 이벤트는 즉시 버림 / C. `localStorage`에 저장해 다음 실행 때 전송 | **A** | SRS `NFR-006`「오프라인 쓰기 큐잉 금지」는 사용자 데이터 쓰기를 겨냥한 규칙임. 통계는 손실 허용이므로 영속 큐(C)는 금지하되 메모리 보관(A)은 허용하는 해석을 권고함. 엄격 해석을 원하면 B |
| D9 | 수집을 끌 때 기존 본인 기록 처리 | A. 같은 RPC 안에서 즉시 삭제 / B. 남겨 두고 90일 뒤 자연 삭제 | **A (확정 2026-12-10, 사용자 선택)** | 끄는 사용자의 의사에 가장 부합하고 구현도 한 줄임 |
| D8 | 관리자 화면 범위 | **A. `/admin/stats`에 섹션 추가(기간 7/30/90일 선택, 상위 N개 표)** / B. 별도 `/admin/usage` 페이지 | **A** | 기존 R134·R135 카드 패턴 재사용, 관리자 탭 구조 변경 없음 |

## 4. 수집 이벤트 규격

### 4.1 이벤트 종류

| `event_type` | 의미 | 키(`target_key`) 형식 | 값 |
| :--- | :--- | :--- | :--- |
| `screen_view` | 화면 진입 1회 | `screen:<화면>` 예: `screen:calendar`, `screen:expenses`, `screen:games`, `screen:characters`, `screen:settings` | `count` +1 |
| `tab_view` | 탭 전환·초기 탭 표시 1회 | `tab:<화면>.<탭>` 예: `tab:expenses.subscriptions`, `tab:settings.notifications`, `tab:characters.presets`, `tab:calendar.sidebar_expense` | `count` +1 |
| `screen_dwell` | 화면이 보이는 상태로 머문 시간 | `screen:<화면>`만(1차는 탭 단위 체류 미측정, CREV-001) | `duration_ms` 누적, `count` = 체류 구간 수 |
| `ui_click` | 허용 목록 버튼 클릭 | `btn:<영역>.<동작>` 예: `btn:expense.add`, `btn:expense.confirm_payment`, `btn:calendar.month_next`, `btn:wallet.adjust`, `btn:subscription.add`, `btn:export.csv` | `count` +1 |

- **유형↔접두사·값 행렬(CREV-001, DB `CHECK`와 RPC 양쪽 적용)**: `screen_view`→`screen:%`·`duration_ms = 0`, `tab_view`→`tab:%`·`duration_ms = 0`, `ui_click`→`btn:%`·`duration_ms = 0`, `screen_dwell`→`screen:%`·`duration_ms >= 1000`.
- **키 규칙**: `^(screen|tab|btn):[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$`, 최대 64자. 화면 키는 경로가 아니라 고정 별칭으로 매핑함(동적 세그먼트·쿼리 문자열 수집 금지).
- **허용 목록**: 서버 테이블 `public.usage_event_keys(target_key PK, label, is_active)`에 등록된 키만 저장함. 1차 등록 대상은 화면 5·탭 약 9·버튼 약 30~40개(구현 Step에서 `data-track` 부착 목록과 함께 확정, 관리자 화면 라벨도 이 테이블 `label` 사용).
- **수집 금지 항목**: 입력값·금액·게임/일정/지출 ID·검색어·URL 쿼리·User-Agent·IP·화면 해상도·정확한 클릭 시각(일자 단위만 남음).

### 4.2 체류 시간 측정 규칙

- 화면 진입 시 시작 시각(`performance.now()`)을 기록하고, 다음 경우 구간을 닫아 `duration_ms`에 더함: 다른 **화면**으로 이동(같은 화면 안 탭 전환은 구간을 끊지 않음, CREV-001), `visibilitychange`로 숨김, 창 `blur`(데스크톱), 로그아웃, 5분 동안 입력(`pointerdown`·`keydown`·`wheel`·`touchstart`) 없음(유휴 판정 시점까지만 인정).
- 다시 보이거나 입력이 생기면 새 구간을 시작함.
- **보이는 상태 가드(CREV-003)**: `document.visibilityState !== 'visible'`인 상태에서 마운트되면(데스크톱 `--autostart` 트레이 상주 등) 초기 `screen_view`·`tab_view` 기록과 체류 시작을 보류하고, `visibilitychange`로 처음 `visible`이 될 때 시작함.
- 한 구간 상한 30분, 한 키의 일일 합계 상한 24시간(서버에서도 재검증). 1초 미만 구간은 버림.
- 타이머(`setInterval`)로 매초 증가시키지 않음. 시작·종료 시각 차이만 계산함.

### 4.3 버튼 클릭 수집 방식

- `document`에 `click` 위임 리스너 1개(`capture: true`, `passive: true`)를 달고 `event.target.closest('[data-track]')`의 속성값만 읽음. Radix `Dialog`·`Drawer`·`Sheet`·`Select`는 `document.body` 포털로 렌더되어 레이아웃 DOM을 거치지 않으므로 레이아웃 루트가 아닌 `document`에 달아야 모달 안 버튼(`btn:expense.confirm_payment` 등)도 집계됨(Opus 리뷰 P2-1).
- 리스너는 수집기가 활성(`startUsageTracking` 이후, `stopUsageTracking` 전)일 때만 등록하고, 정지 시 제거함.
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
    event_count INTEGER NOT NULL DEFAULT 0 CHECK (event_count BETWEEN 0 AND 1000),
    duration_ms BIGINT NOT NULL DEFAULT 0 CHECK (duration_ms BETWEEN 0 AND 86400000),
    CONSTRAINT chk_user_usage_daily_positive CHECK (event_count > 0 OR duration_ms > 0),
    CONSTRAINT chk_user_usage_daily_type_key CHECK (
        (event_type = 'screen_view'  AND target_key LIKE 'screen:%' AND duration_ms = 0)
     OR (event_type = 'tab_view'     AND target_key LIKE 'tab:%'    AND duration_ms = 0)
     OR (event_type = 'ui_click'     AND target_key LIKE 'btn:%'    AND duration_ms = 0)
     OR (event_type = 'screen_dwell' AND target_key LIKE 'screen:%' AND duration_ms >= 1000)
    ),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, kst_date, event_type, target_key, client_platform)
);
CREATE INDEX idx_user_usage_daily_date_key ON public.user_usage_daily (kst_date, event_type, target_key);

```

- `client_platform` 열은 R135 3분류 재사용(웹·데스크톱·PWA별 사용 습관 비교용). 불필요하면 D1 확정 시 제거 가능.
- **용량 추정**: 활성 사용자 30명 × 하루 평균 키 40개 = 1,200행/일, 90일 약 10.8만 행(행+인덱스 약 25~35MB 이하).

### 5.2 권한·RLS

- 2개 테이블 모두 `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL ... FROM PUBLIC, anon, authenticated`(R135 P3와 동일, 직접 `SELECT`·쓰기 전면 차단). `service_role`도 테이블 직접 권한을 회수하고(`REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role`), `purge_expired_usage(INTEGER)`만 `GRANT EXECUTE TO service_role`(CREV-007).
- 쓰기는 §5.3 RPC, 읽기는 §5.5 관리자 RPC로만 함.
- **탈퇴 연동(R135 P4 4박자)**: ① `"Block account deletion users from user_usage_daily"` RESTRICTIVE 정책(공통 루프 배열에 추가), ② `block_pending_account_deletion_user_usage_daily` 트리거, ③ 쓰기 RPC 내부 `account_deletion_is_pending` 검사, ④ `purge_expired_account_deletion_requests`에 `DELETE FROM public.user_usage_daily WHERE user_id = v_req.user_id;` 추가.
- 탈퇴 즉시 처리 여부를 다루는 별도 스레드 결과로 `account_deletion_is_pending` 구조가 바뀌면 그 시점 패턴을 따름.

### 5.3 쓰기 RPC `public.record_usage_events(p_platform VARCHAR, p_events JSONB) RETURNS INTEGER`

- 속성: `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`, `REVOKE ... FROM PUBLIC, anon` / `GRANT EXECUTE ... TO authenticated`.
- 입력: `p_events`는 `[{ "t": "ui_click", "k": "btn:expense.add", "c": 3, "d": 0 }, ...]` 배열(일자는 클라이언트가 보내지 않음, 서버 `NOW()` KST 기준).
- 검증·동작:
  - `auth.uid()` 없음 또는 탈퇴 대기 → `42501`.
  - 수집 거부 사용자(D5, `users.usage_analytics_opt_out = true`), 관리자(`users.role = 'admin'` 또는 JWT `app_metadata.role = 'admin'`), `[SIM-BOT]`(`is_simulation_bot = 'true'`) → 아무것도 저장하지 않고 `0` 반환(오류 아님, CREV-007).
  - `p_platform` 3분류 외 → `23514`. `jsonb_typeof(p_events) <> 'array'` 또는 길이 > 100 → `22023`.
  - 원소별: 객체가 아니거나 `c`·`d`가 정수가 아닌 원소(형 변환 예외 없이 `jsonb_typeof` 검사), `t` 4종 외·`k` 형식 불일치·허용 목록(`is_active`) 미등록·§4.1 유형↔접두사 행렬 위반은 **조용히 건너뜀**(배치 전체 실패 방지). `c`는 0~200, `d`는 0~1,800,000으로 자르고, 실질 증가분이 없는 원소(`screen_view`·`tab_view`·`ui_click`은 `c <= 0`, `screen_dwell`은 `c <= 0 OR d < 1000`)도 건너뜀(유령 0행 방지, CREV-002).
  - `(auth.uid(), KST 오늘, t, k, p_platform)` 업서트: `event_count = LEAST(1000, 기존 + c)`, `duration_ms = LEAST(86400000, 기존 + d)`.
  - 반환값: 저장된 원소 수.
- **스팸 방지**: 행 수는 키 허용 목록으로 상한이 고정되고 값은 일일 상한으로 잘리므로 악의적 반복 호출도 저장 공간·통계 왜곡에 한계가 있음. PostgREST에는 사용자별 기본 호출 제한이 없으므로 1명이 순위를 좌우하지 않도록 관리자 순위를 고유 사용자 수 우선으로 정렬함(§5.5, CREV-006). 분당 호출 제한은 1차 미도입.

### 5.4 보존 정리 cron `public.purge_expired_usage(p_retention_days INTEGER DEFAULT 90) RETURNS INTEGER`

- `service_role` 전용. `pg_cron` 작업 `chronoledger-usage-purge`를 매일 KST 04:30(`30 19 * * *` UTC)에 실행(R139 `15 19 * * *` 정리 작업과 겹치지 않게 15분 차이).
- 동작: `kst_date < KST 오늘 - (p_retention_days - 1)`인 `user_usage_daily` 행을 삭제하고 삭제 건수를 반환함(관리자 조회 최대 90일 구간과 정확히 일치, 재실행 멱등). 관리자·`[SIM-BOT]` 행도 같은 규칙으로 삭제됨.

### 5.5 관리자 조회 RPC `public.get_admin_usage_stats(p_days INTEGER DEFAULT 30, p_reference_at TIMESTAMPTZ DEFAULT NOW()) RETURNS JSONB`

- 권한 검사·제외 규칙은 `get_admin_user_stats`와 동일(`42501`, 관리자·`[SIM-BOT]`·탈퇴 대기 제외). `p_days`는 7·30·90만 허용(그 외 `22023`).
- 기간 `[KST 기준일 - (p_days-1), 기준일]`의 `user_usage_daily` 행만으로 계산함.
- **집계 필터(CREV-001)**: `screens.views` = `screen_view`의 `SUM(event_count)`, `screens.total_dwell_ms`·`avg_dwell_ms_per_user_day` = `screen_dwell` 기준, `screens.unique_users` = `event_type IN ('screen_view','screen_dwell')`의 `COUNT(DISTINCT user_id)`, `tabs` = `tab_view`만, `buttons` = `ui_click`만, `by_platform` = `screen_view` 기준 `{ platform, views, unique_users }`.
- **정의**: `unique_users` = 기간 안에 그 키 행이 1개 이상 있는 서로 다른 `user_id` 수(일자·수단을 넘어 `DISTINCT`, 합산 아님). `active_tracked_users` = 기간 안에 행이 1개 이상 있는 서로 다른 `user_id` 수. `avg_dwell_ms_per_user_day` = 체류 합계 ÷ 그 키 체류 행이 있는 (`user_id`, `kst_date`) 쌍 수(수단 합산).
- 반환 예:

```json
{
  "period_days": 30,
  "active_tracked_users": 18,
  "screens": [{ "key": "screen:calendar", "label": "캘린더", "views": 812, "unique_users": 17, "total_dwell_ms": 9120000, "avg_dwell_ms_per_user_day": 95000 }],
  "tabs": [{ "key": "tab:expenses.subscriptions", "label": "지출 > 정기 구독", "views": 120, "unique_users": 9 }],
  "buttons": [{ "key": "btn:expense.add", "label": "지출 추가", "clicks": 233, "unique_users": 15 }],
  "by_platform": [{ "platform": "web", "views": 400, "unique_users": 12 }, { "platform": "desktop", "views": 300, "unique_users": 6 }, { "platform": "mobile_pwa", "views": 112, "unique_users": 4 }]
}
```

- `buttons`는 `unique_users DESC, clicks DESC, target_key ASC` 정렬 상위 20개(CREV-006), `screens`·`tabs`는 전체. 0건 키도 허용 목록에 있으면 `0`으로 포함(「아무도 안 쓰는 버튼」 확인용) — 버튼만 별도 `unused_buttons` 배열로 분리.

### 5.6 Step 1 구현 확정 사항 (2026-12-10, Claude Opus `High`, 구현 커밋보다 먼저 기록)

- **허용 목록 1차 시드(49개)**: 화면 5(`screen:calendar`·`expenses`·`games`·`characters`·`settings`), 탭 9(`tab:calendar.sidebar_schedule`·`sidebar_expense`·`sidebar_memo`, `tab:expenses.expenses`·`subscriptions`, `tab:characters.roster`·`presets`, `tab:settings.personal`·`notifications`), 버튼 35(`btn:calendar.*` 10, `btn:expense.*` 7, `btn:income.add`, `btn:subscription.*` 4, `btn:wallet.*` 3, `btn:game.*` 7, `btn:character.preset_add`, `btn:export.csv`, `btn:notification.open`). 정확한 목록·라벨은 `MIGRATION_R146_USAGE_ANALYTICS.sql` §6이 정본이며 Step 3 `data-track` 값과 1:1로 맞춤(146-10). 부착할 곳이 없는 키는 후속 마이그레이션에서 `is_active = false`로 내림(키 추가·비활성은 운영 SQL 선적용 후 앱 배포).
- **opt-out 직접 변경 차단**: `public.users`는 본인 행 `UPDATE` 정책이 있어 클라이언트가 `usage_analytics_opt_out`을 직접 바꾸면 D9-A 즉시 삭제를 건너뛸 수 있음. 역할 보호(`prevent_users_role_self_change`)와 같은 방식의 트리거 `trg_prevent_users_usage_opt_out_direct_change`로 `authenticated`·`anon`의 직접 변경을 `42501`로 막고, `set_usage_analytics_opt_out`(SECURITY DEFINER)만 허용함. 읽기는 기존 「본인 행 SELECT」 정책 그대로 씀.
- **opt-out 경합 직렬화(PR 15 독립 리뷰 P3-1 반영)**: `record_usage_events`는 수집 거부·관리자 여부를 본인 `users` 행 `FOR SHARE` 잠금으로 읽음. opt-out RPC의 행 갱신과 직렬화되어, 배치가 먼저면 opt-out이 커밋을 기다린 뒤 그 행까지 삭제하고, opt-out이 먼저면 배치가 새 값을 읽고 `0`을 반환함.
- **`set_usage_analytics_opt_out` 반환값**: 저장한 값(`BOOLEAN`). `public.users` 행이 없으면 `role = 'user'`로 만들고 값을 넣음.
- **`record_usage_events` 원소 판정 순서**: 객체·`t`/`k` 문자열·`c`/`d` 정수(없으면 0) → 유형 4종 → 키 형식·64자 → 유형↔접두사·값 행렬(비체류 유형은 `d`가 0이 아니면 건너뜀) → 허용 목록(`is_active`) → `c`·`d` 자르기 → 실질 증가분 없음 건너뜀. 같은 배치 안 중복 키는 각각 업서트되어 합산되고 반환값에 각각 셈.
- **`get_admin_usage_stats` 응답 보강**: §5.5 필드에 `generated_at`·`kst_today`·`period_start`(R134 응답과 같은 메타데이터)와 `unused_buttons: [{ key, label }]`(활성 버튼 키 중 기간 내 클릭 0건)를 둠. `screens`는 체류 합계 내림차순, `tabs`는 키 오름차순(화면별 묶음 표시용), `buttons`는 클릭 1건 이상만. 비활성 키는 기간 내 기록이 있을 때만 표시함. `avg_dwell_ms_per_user_day`는 반올림 정수.

## 6. 클라이언트 규격 (`src/lib/usage-tracker.ts`, 구현 Step에서 작성)

- 공개 함수: `startUsageTracking(userId)`, `stopUsageTracking()`(남은 버퍼를 **항상 폐기**하고 정지, 아래 계정 경계 규칙), `trackScreen(screenKey)`, `trackTab(tabKey)`, `trackClick(key)`(위임 리스너 내부용), `flushUsageNow()`(테스트·로그아웃 직전용).
- 시작 조건: R135 `syncUserClientPlatform`과 같은 조건(`!isLoading && !isAccountDeletionStatusLoading && !accountDeletionStatus && user?.id`)이고 `role !== 'admin'`이며 수집 거부(D5)가 아니고 자동화 환경(`isAutomatedClientEnvironment()`)이 아닐 때만(CREV-007).
- 수집 거부 여부는 `auth-context`의 `users` 조회를 바꾸지 않고 별도로 조회함. `42703`(열 미존재 = 마이그레이션 미적용)이면 이번 세션은 수집기를 시작하지 않음(CREV-004).
- 화면 키 매핑: `DashboardLayout`에서 `usePathname()` 값을 고정 별칭 표로 바꿔 `trackScreen` 호출. 탭은 각 페이지의 기존 탭 상태 변경 지점(`setActiveTab` 등)에서 `trackTab` 1줄 호출.
- 버퍼: `Map<string, { c: number; d: number }>`(키 = `${type}|${key}`)와 소유자 `ownerUserId`를 한 묶음으로 둠. 원소 100개 초과 시 즉시 전송.
- **계정 경계 규칙(Opus 리뷰 P2-3)**: 서버는 `auth.uid()`로 행을 귀속하므로 버퍼는 반드시 소유자 세션으로만 전송함.
  - `onAuthStateChange`의 `SIGNED_OUT`, 사용자 ID 변경(같은 탭 계정 전환·다른 탭 로그아웃 후 재로그인), 탈퇴 대기 진입, 수집 거부 전환 시 버퍼를 **즉시 폐기**하고 정지함(전송하지 않음).
  - 로그아웃 버튼 경로에서는 `signOut()` 호출 **전**에만 `flushUsageNow()`를 1회 시도함(실패해도 로그아웃 진행, 이후 폐기).
  - 모든 전송 직전 `supabase.auth.getSession()`의 현재 사용자 ID가 `ownerUserId`와 같은지 확인하고, 다르거나 세션이 없으면 전송하지 않고 폐기함.
- 전송 시점: 2분 주기(`setInterval`, 화면이 숨겨진 동안은 건너뜀), `visibilitychange → hidden`, `pagehide`, 로그아웃 직전(`signOut()` 전). 숨김·종료 시 전송은 실패할 수 있으며 손실을 허용함(`sendBeacon`은 인증 헤더를 붙일 수 없어 쓰지 않음). `visibilitychange → hidden`·`pagehide` 전송은 현재 세션 사용자 = `ownerUserId`이고 본문 16KB 이하일 때 `fetch(..., { keepalive: true })`(`apikey`·`Authorization` 헤더 포함)로 보내며, `pagehide` 경로는 단발성(실패 시 버퍼 복원·재시도 없음)으로 처리함(CREV-008).
- 오프라인: `isOffline()`이면 전송 생략, 버퍼 유지(D7-A). 버퍼는 영속 저장하지 않음.
- 실패 처리: 네트워크 오류는 버퍼에 되돌려 다음 주기 재시도(최대 3회, 그 뒤 버림). `42883`/`PGRST202`(마이그레이션 미적용)는 이번 실행 동안 수집 중지. `42501`은 즉시 중지·버퍼 폐기.
- 성능: 리스너 1개, React 상태·컨텍스트 추가 없음, 렌더 경로 연산 없음. 2분마다 JSON 1건(보통 1KB 미만) 전송. 서비스 워커 읽기 캐시 대상 아님(`rpc/record_usage_events`는 POST라 기존 캐시 규칙과 충돌 없음, 구현 시 `public/sw.js` 확인).

### 6.1 Step 2 구현 확정 사항 (2026-12-10, Claude Opus `High`, 구현 커밋보다 먼저 기록)

- **시작 판정 책임 분리**: 로그인·탈퇴 대기·인증 로딩 조건은 호출자(Step 3 `DashboardLayout` effect)가 판정하고, 수집기는 자동화 환경·`users`의 `role`·`usage_analytics_opt_out`(본인 행 1회 `SELECT`)만 판정함. 탈퇴 대기 진입·수집 거부 전환·로그아웃은 호출자가 `stopUsageTracking()`을 부르고(effect 정리 함수 포함), 수집기는 자체 `onAuthStateChange`에서 `SIGNED_OUT`·사용자 ID 변경을 받아 스스로 폐기·정지함(React 경계와 무관하게 계정 경계 보장).
- **시작 실패 처리**: `42703`이면 같은 페이지 실행 동안 재시작하지 않음. 그 밖의 조회 실패(오프라인 포함)는 이번 시작만 포기함(수집 거부 여부를 모르면 수집하지 않는 쪽을 택함). 관리자·수집 거부면 시작하지 않음.
- **비동기 경합**: 시작·정지마다 세대 번호를 올리고, `await` 뒤 세대가 바뀌었으면 결과를 버림(시작 중 정지·다른 사용자 시작, 전송 중 정지). 전송 중 정지된 뒤 실패한 묶음은 새 버퍼로 되돌리지 않음.
- **화면·탭 기억**: `trackScreen`·`trackTab`은 수집기 비활성일 때도 현재 화면·탭을 기억만 하고, 활성화되거나 처음 `visible`이 될 때 그 화면·탭 조회를 1회 기록함(자식 페이지 effect가 레이아웃 effect보다 먼저 실행되는 순서 대응). 기억한 탭은 화면 이름이 같을 때만 기록함(`tab:<화면>.*` ↔ `screen:<화면>`). 같은 화면 키 재호출은 무시함.
- **유휴 판정**: 별도 유휴 타이머 없이 마지막 입력 시각만 갱신하고, 구간을 닫을 때 끝 시각을 `min(지금, 마지막 입력 + 5분)`으로 자름. 유휴 뒤 첫 입력은 이전 구간을 그 지점에서 닫고 새 구간을 시작함. 구간 시작도 입력으로 봄.
- **체크포인트**: 2분 주기 전송은 열린 체류 구간을 끊지 않음(구간 수 부풀림 방지). `flushUsageNow()`(로그아웃 직전)·숨김·`pagehide`는 구간을 닫고 보냄.
- **재시도**: 전송 실패(네트워크·기타 오류)는 묶음을 버퍼에 되돌리고 연속 실패 3회째에 버퍼를 비움(성공 시 횟수 초기화). 동시에 둘 이상의 일반 전송을 하지 않음(진행 중이면 건너뜀).
- **`keepalive` 전송**: `NEXT_PUBLIC_SUPABASE_URL` `/rest/v1/rpc/record_usage_events`에 `apikey`·`Authorization: Bearer <현재 access_token>` 헤더로 보냄. 본문 16KB(UTF-8 바이트) 초과 시 숨김 경로는 일반 RPC 전송으로 대신하고 `pagehide` 경로는 버림. 숨김 경로 실패는 일반 전송과 같은 재시도 규칙을 따름.
- **클라이언트 키 검사**: §4.1 키 정규식과 유형↔접두사 규칙을 클라이언트에서도 확인해 어긋난 키는 버퍼에 넣지 않음. 원소 값은 서버 상한(`c` 200·`d` 1,800,000)으로 잘라 보냄.

## 7. 관리자 화면 (`/admin/stats` 「화면·기능 사용 현황」 섹션)

- 위치: R135 「접속 수단별 이용 분포」 아래. 기간 선택 7/30/90일(기본 30일).
- 구성: ① 화면별 표(조회 수·사용자 수·사용자당 하루 평균 체류 시간, 체류 시간 기준 막대) ② 탭 비율(같은 화면 안 탭끼리 비율 막대, 예: 지출 72% / 정기 구독 28%) ③ 버튼 상위 20개 표(클릭 수·사용자 수) ④ 접힌 영역 「사용 기록 없는 버튼」 목록 ⑤ 수단별 조회 비율.
- 구버전 응답(RPC 없음 `42883`/`PGRST202`)이면 「DB 업데이트(R146) 적용 후 조회할 수 있음」 안내만 표시하고 기존 섹션은 그대로 둠(R135 P9 패턴).
- 표본이 적다는 점을 고려해 `unique_users < 3`인 항목은 수치 옆에 「표본 적음」 표시(숨기지는 않음, 관리자 전용 화면).

## 8. 개인정보·고지 (R146-D)

- **수집 항목 고지 문구 초안**(설정 화면 토글 아래 + D6 문서):
  > 서비스 개선을 위해 앱 안에서 어떤 화면·탭을 열었는지, 화면에 머문 시간, 주요 버튼을 누른 횟수를 접속 수단(웹·데스크톱·모바일 앱)별로 하루 단위로 모아 저장함. 입력한 금액·메모·게임 정보와 IP·기기 고유 식별정보는 수집하지 않음. 계정과 연결된 기록은 90일 뒤 자동 삭제되며, 계정 탈퇴 처리 완료 시 함께 영구 삭제됨. 설정에서 언제든 수집을 끌 수 있음. (CREV-006 확정 문구)
- **수집 거부 토글**(D5-A): 설정 > 개인 탭 「사용 통계 수집」 스위치. 저장 위치는 `public.users`에 `usage_analytics_opt_out BOOLEAN NOT NULL DEFAULT false` 열 추가. 변경은 `SECURITY DEFINER` RPC `set_usage_analytics_opt_out(p_opt_out BOOLEAN)`으로만 하며, 첫 줄에서 `auth.uid() IS NULL OR account_deletion_is_pending(auth.uid())`이면 `42501`, `p_opt_out IS NULL`이면 `22023`(CREV-004). `p_opt_out = true`이면 같은 트랜잭션에서 본인 `user_usage_daily` 행을 즉시 삭제함(**D9-A 확정**, 2026-12-10).
- **`NFR-006` 예외 기록(CREV-006)**: 구현 Run에서 `docs/spec/revisions_and_decisions.md`에 「`NFR-006` 오프라인 쓰기 큐잉 금지는 사용자 도메인 데이터 변경과 영속 저장소 큐잉에 적용하며, 손실 허용 사용 통계(R146)의 같은 유효 세션 한정 비영속 메모리 버퍼(로그아웃·세션 만료·탭 종료 시 폐기)는 허용함」을 기록함. 자정 경계·오프라인 복귀분은 서버 수신 시점 KST 일자로 귀속되고, 체류는 원소당 30분 상한에 잘리는 것을 수용 한계로 둠.
### 8.1 공개 `/privacy` 안내 페이지 (D6-B)

- 경로 `/privacy`, 비로그인 접근 가능한 정적 페이지(`src/app/privacy/page.tsx`, 서버 데이터 조회 없음). 랜딩(`/`)·설정 화면 고지·설정 토글 아래에서 링크함. `sitemap.ts`에 추가하고 `scripts/check-public-pages.mjs` 점검 대상에 넣음.
- 범위: 이 서비스 전체의 수집 항목 안내 페이지임(R146 사용 통계만이 아님). 최소 항목: ① 수집 항목(계정 정보·가계부 데이터·접속 수단 기록 R135·게스트 방문 해시 R139·사용 통계 R146) ② 목적 ③ 보존 기간(사용 통계 90일, 게스트 방문 90일, 탈퇴 처리 시 삭제) ④ 처리 위탁(Supabase·Cloudflare) ⑤ 사용 통계 끄는 방법 ⑥ 문의처 ⑦ 시행일.
- 본문 초안은 구현 Step 3b에서 작성하고, 사용자가 최종 문구를 확인한 뒤 배포함(법률 검토는 범위 밖). 문의처는 사용자가 정함.
- 인수 기준 146-15로 검증함.

- **국외 이전·제3자 제공 없음**: Supabase 기존 저장소만 사용, 외부 분석 서비스 미사용.
- 법률 검토는 이 명세 범위 밖이며, 고지 문구 최종안은 사용자가 확인함.

## 9. 단계별 구현 계획 (결정 확정 후 Run 등록)

| Step | 담당(권고) | 작업 | 검증 |
| :-: | :--- | :--- | :--- |
| 0 | 사용자 | 고지 문구·`/privacy` 본문 최종 확인(D0~D9 확정됨) | — |
| 1 | `Gemini 4 Carbon (High)` *(Fallback: Claude Opus)* | 이 명세 검토·결정 반영본 확정(인수 기준 보강) | ✅ 완료([PR 11 코멘트](https://github.com/Greentea0313/ChronoLedger/pull/11#issuecomment-7580716948), 부록 B) |
| 2 | Claude Opus (High) 또는 GPT Codex | `R146-A`·`R146-C` SQL: 마이그레이션·`SCHEMA.sql`·`sql/README.md`·`TESTS.sql`·`database.types.ts` | 🐳 로컬 DB 2경로·2회 실행, `TESTS.sql` PASS (클라우드는 `⚠️ LOCAL_DB_DEFERRED`) |
| 3a | Claude Opus (High) 또는 Gemini 4 Neon (High) | `R146-B` 수집기 코어(`usage-tracker.ts`: 라이프사이클·계정 경계·배치 전송)·단위 테스트 (CREV-005) | Vitest |
| 3b | Claude Sonnet (Medium) 또는 Gemini 4 Hydrogen | 화면별 `data-track` 정적 부착·`R146-D` 토글·고지·공개 `/privacy` 페이지(§8.1) | `tsc`·lint·Vitest(수집기 단위·레이아웃·토글), 더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` |
| 4 | 같은 Maker | `R146-C` 관리자 섹션 | Vitest(`admin-usage-stats` 파서·페이지), 390/900/1280·라이트/다크 확인 |
| 5 | Maker와 다른 모델(Opus/Carbon) | 통합 리뷰(SQL·RLS·RPC 포함이라 독립 리뷰 필수) | PR 코멘트 |
| 6 | 사용자 | 운영 SQL 적용 → `release.bat` 배포 → 하루 뒤 `/admin/stats` 확인 | — |

## 10. 인수 기준 (Carbon 검토 반영 확정)

| # | 기준 | 검증 |
| :-: | :--- | :--- |
| 146-1 | `anon`·탈퇴 대기 사용자의 `record_usage_events` 호출 `42501`, 2개 테이블(`usage_event_keys`·`user_usage_daily`)에 대한 `anon`/`authenticated`/`service_role` 직접 `SELECT`·`INSERT`·`UPDATE`·`DELETE` 모두 거부, `purge_expired_usage`는 `service_role` 외 실행 거부 | `TESTS.sql` |
| 146-2 | 허용 목록 밖 키·형식 오류 키·유형-접두사 행렬 위반·비객체/비정수·`c=0,d=0`·1초 미만 체류·`tab:*` 체류 원소는 건너뛰고 나머지는 저장(유령 0행 없음), 101개 이상 배열은 `22023` | `TESTS.sql` |
| 146-3 | 같은 날 같은 키 재호출 시 행 1개에 합산, `event_count` 1,000·`duration_ms` 24시간 상한 유지, 일자는 서버 KST 기준, 관리자·`[SIM-BOT]` 호출은 저장 0건·반환 `0` | `TESTS.sql` |
| 146-4 | 수집 거부 사용자는 저장 0건·반환 `0`, `set_usage_analytics_opt_out` 탈퇴 대기 `42501`·`NULL` `22023`·끌 때 기존 본인 행 즉시 삭제(D9-A), 클라이언트는 미적용 DB `42703`에서 수집기 미시작 | `TESTS.sql` |
| 146-5 | 정리 cron이 90일 보존 구간 밖 행만 삭제하고 구간 안 행은 남기며, 2회 실행해도 결과 동일 | `TESTS.sql` |
| 146-6 | `purge_expired_account_deletion_requests`가 `user_usage_daily`를 삭제하고 차단 트리거·RESTRICTIVE 정책이 존재함 | `TESTS.sql` |
| 146-7 | `get_admin_usage_stats` 비관리자 `42501`, `p_days` 7/30/90 외 `22023`, 기간 경계 KST 정확, 여러 날·여러 수단을 쓴 사용자가 `unique_users`·`active_tracked_users`에 1명으로 집계됨, 같은 화면 키의 `screen_view`/`screen_dwell` 공존 시 `views` 미오염, `buttons` 고유 사용자 우선 정렬, `by_platform`은 `screen_view`만 | `TESTS.sql` |
| 146-8 | 수집기가 비로그인·탈퇴 대기·수집 거부·자동화 환경에서 시작하지 않고, 오프라인 시 전송 생략·버퍼 유지, 2분 주기·숨김 시 전송, 실패 3회 후 폐기, 미적용 RPC 시 중지, `SIGNED_OUT`·사용자 ID 변경·탈퇴 대기·수집 거부 전환 시 이전 버퍼 미전송·폐기, 전송 직전 세션 사용자 ≠ 소유자이면 미전송 | Vitest |
| 146-9 | 체류 시간이 숨김·blur·5분 유휴에서 멈추고 30분 구간 상한·1초 미만 폐기를 지키며, 같은 화면 안 탭 전환은 화면 체류를 끊지 않음 | Vitest(가짜 타이머) |
| 146-10 | `data-track` 값이 모두 정적 문자열이며 서버 허용 목록 시드와 1:1 일치 | Vitest(소스 스캔 또는 상수 모듈 공유) |
| 146-11 | `/admin/stats` 새 섹션 렌더, 구버전 응답에서 기존 섹션 유지 + 안내 | Vitest |
| 146-12 | `tsc --noEmit`·`npm run lint`·전체 Vitest·`npm run build` 통과, 마이그레이션 2회 멱등, 업그레이드·신규 2경로 `TESTS.sql` PASS | 표준 게이트 + 🐳 |
| 146-13 | 포털(모달·드로어·시트) 안 `data-track` 버튼 클릭이 집계되고, 수집기 정지 후에는 리스너가 제거되어 집계되지 않음 | Vitest |
| 146-14 | `visibilityState === 'hidden'`으로 마운트(데스크톱 `--autostart` 트레이 상주)되면 창이 보이기 전까지 조회·체류가 기록되지 않음 | Vitest |
| 146-15 | `/privacy`가 비로그인으로 열리고 §8.1 최소 항목 7개를 담으며, 설정 토글·랜딩에서 링크되고 `sitemap`·`check-public-pages`에 포함됨 | Vitest + `check-public-pages` |

## 11. 리스크

| 리스크 | 영향 | 완화 |
| :--- | :--- | :--- |
| 표본 수 적음(가입 22명) | 버튼별 수치가 1~2명 습관에 좌우됨 | 고유 사용자 수 병기·「표본 적음」 표시, 판단은 30·90일 기간으로 |
| 숨김·종료 시 전송 손실 | 체류 시간이 실제보다 짧게 잡힘(마지막 2분 이내 분량) | 숨김 시 즉시 전송, 손실 허용을 명세에 명시 |
| `data-track` 누락·오타 | 일부 버튼 통계 누락 | 키 상수 모듈 공유 + 146-10 테스트 |
| 허용 목록 변경과 앱 배포 시점 불일치 | 신규 키가 서버 미등록이면 버려짐 | 건너뛰기 처리로 오류 없음, 마이그레이션 먼저 적용 후 배포 |
| 개인정보 고지 미비 | 신뢰·법적 리스크 | opt-out 토글·`/privacy` 페이지를 수집기와 같은 릴리스로 출시 |
| 탈퇴 처리 구조 변경(병행 스레드) | 4박자 연동 대상 함수명 변경 가능 | 구현 Step 착수 시 최신 `main` 기준으로 재확인 |
| Supabase 무료 플랜 용량(500MB) | 원시 로그(D1-B) 선택 시 압박 | 일별 집계(D1-A) 채택, 90일 후 삭제 |

## 12. 2차 후보

- 익명 전역 일별 롤업(`usage_daily_global`) + 장기 추이 화면: 소비 화면을 먼저 정의하고, 일별 고유 사용자 수는 「일별 값, 기간·수단 합산 금지」로 정의해야 함(Opus 리뷰 P2-2).
- 게스트 포함(D3-B), 퍼널·순서 분석(D1-C).

## 부록 A. Opus 독립 리뷰 반영 현황 ([PR 11 코멘트](https://github.com/Greentea0313/ChronoLedger/pull/11#issuecomment-7576669684), 2026-12-10)

| # | 등급 | 지적 | 처리 |
| :-: | :-: | :--- | :--- |
| 1 | P2 | 레이아웃 루트 리스너는 포털(모달·드로어) 안 클릭을 놓침 | 반영: §4.3 `document` 리스너, 146-13 |
| 2 | P2 | 전역 롤업 소비자 없음·고유 사용자 수 합산 불가 | 반영: 1차 롤업 제거·90일 후 삭제(D4-A), §5.5 정의 정리, §12 2차 후보 |
| 3 | P2 | 로그아웃·계정 전환 시 버퍼가 다른 사용자로 전송될 수 있음 | 반영: §6 계정 경계 규칙, 146-8 |
| 4 | P3 | opt-out 열을 `auth-context` 조회에 붙이면 미적용 DB에서 역할 로딩 실패, 끌 때 기존 행 삭제 여부는 사용자 결정(D9 후보) | Carbon 검토·구현 Step |
| 5 | P3 | 분당 호출 제한 근거 약함, 1명이 클릭 순위 좌우 가능 → 고유 사용자 수 우선 순위, 클릭 일일 상한 1,000, `c=0`·`d=0` 건너뛰기 | Carbon 검토·구현 Step |
| 6 | P3 | `event_type`↔접두사 규칙 행렬로 고정(`screen_view`→`screen:`, `tab_view`→`tab:`, `screen_dwell`→`screen:`·`tab:`, `ui_click`→`btn:`), 화면·탭 체류 분리 표시 | Carbon 검토·구현 Step |
| 7 | P3 | 고지 문구: 접속 수단 구분 저장 명시, 「탈퇴 처리 시 함께 삭제」로 정정 | Carbon 검토·구현 Step |
| 8 | P3 | D7-A 채택 시 `revisions_and_decisions.md`에 NFR-006 통계 예외 기록, 자정·장기 오프라인 귀속 규칙 명시 | Carbon 검토·구현 Step |
| 9 | P4 | 관리자 계정은 쓰기 RPC에서 `0` 반환이 더 단순 | 구현 Step |
| 10 | P4 | 숨김·`pagehide` 전송에 `fetch(..., { keepalive: true })` 검토 | 구현 Step |
| 11 | P4 | 허용 키 추가 시 운영 SQL 선적용 절차 명시, `service_role` 권한 범위 일관성 | 구현 Step |
| 12 | P4 | 지표 분모 정의 | 반영: §5.5 정의 |

## 부록 B. Carbon 검토 반영 현황 ([PR 11 코멘트](https://github.com/Greentea0313/ChronoLedger/pull/11#issuecomment-7580716948), 2026-12-10, 조건부 승인)

| ID | 등급 | 처리 |
| :--- | :-: | :--- |
| CREV-001 탭 전환 시 화면 체류 증발·`event_type` 혼입 | P2 | 반영: 체류는 화면 단위만, 유형↔접두사·값 행렬 CHECK, §5.5 집계 필터, 146-7·146-9 |
| CREV-002 유령 0행·`146-1` 3테이블 잔재 | P2 | 반영: `chk_user_usage_daily_positive`, 무효·0값 원소 건너뛰기, 146-1·146-2 |
| CREV-003 데스크톱 `--autostart` 숨김 창 오집계 | P2 | 반영: §4.2 보이는 상태 가드, 146-14 |
| CREV-004 opt-out 열과 `auth-context` 충돌·탈퇴 대기 가드 | P3 | 반영: §6·§8, 146-4. 기존 행 처리는 D9 |
| CREV-005 Step 3 모델 배정 | P3 | 반영: §9 Step 3a(Opus/Neon)·3b(Sonnet/Hydrogen) 분리 |
| CREV-006 상한·정렬·고지 문구·`NFR-006` 예외 | P3 | 반영: 상한 1,000(원소당 200), 고유 사용자 우선 정렬, 고지 문구 확정, 예외 기록 절차 |
| CREV-007 관리자·봇 쓰기 차단·`service_role` 권한 | P4 | 반영: §5.2·§5.3·§6, 146-1·146-3 |
| CREV-008 `keepalive` 전송 | P4 | 반영: §6 |
| 사용자 결정 2건 | — | D9-A 확정(끌 때 즉시 삭제), D6-B 확정(공개 `/privacy` 페이지 1차 신설) |
