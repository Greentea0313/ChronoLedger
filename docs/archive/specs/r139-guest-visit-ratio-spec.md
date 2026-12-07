# R139 게스트·로그인 접속 비율 자체 집계 명세서 (`r139-guest-login-visit-ratio`)

> 작성: Gemini 4 Carbon (`High`), Chief Architect, 2026-12-07. `📐 SPEC_NEEDED`(`R139` 게스트·로그인 접속 비율 자체 집계) 산출물임. 명세·프라이버시/보안 경계·테이블/RLS/`SECURITY DEFINER` RPC/`pg_cron` 규격·인수 기준만 담으며 `src/**`·`sql/**` 구현 파일은 직접 수정하지 않음.
> 선행·관련 문서: [`docs/r134-admin-user-stats-spec.md`](r134-admin-user-stats-spec.md), [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](r135-user-client-platform-stats-spec.md), [`sql/SCHEMA.sql`](../../../sql/SCHEMA.sql), [`src/lib/client-platform.ts`](../../../src/lib/client-platform.ts), [`src/app/dashboard/layout.tsx`](../../../src/app/dashboard/layout.tsx), [`src/lib/admin-user-stats.ts`](../../../src/lib/admin-user-stats.ts), [`src/app/admin/stats/page.tsx`](../../../src/app/admin/stats/page.tsx).

---

## 0. 범위와 목표

| 항목 | 내용 |
| :--- | :--- |
| **요구사항 ID** | `R139` (권장 Run ID: `r139-guest-login-visit-ratio`) |
| **목표** | 외부 분석 스크립트·쿠키 없이 `/dashboard` 게스트 모드 진입 기기를 익명(`SHA-256` 해시)으로 KST 1일 1회 자체 집계하고, `/admin/stats`에서 오늘(1일)·최근 7일·최근 30일 구간의 **[게스트 vs 로그인 활성 유저] 인원·비율**과 **게스트 접속 수단(`web` · `desktop` · `mobile_pwa`) 최근 30일 분포**를 확인함 |
| **DB / 크론 변경** | 있음 (**🐳 Docker 로컬 Supabase 검증 필수** — 신규 테이블 2개 `guest_client_visits`·`guest_visit_daily_rate_limits`, `record_guest_client_visit`·`purge_expired_guest_visits` 신설, `record_user_client_platform`·`get_admin_user_stats` 확장, `pg_cron` 일일 정리 잡 1개 추가) |
| **CSP / 외부 의존성** | 변경 없음 (기존 Supabase 프로젝트 엔드포인트만 호출하므로 `scripts/inject-csp.mjs`·`public/_headers`·`package.json` 무변경) |
| **데스크톱 릴리스 영향** | 있음 (`src/**` 대시보드 레이아웃·관리자 통계 UI 변경 포함 — Step 3 `main` 병합 시 `🚀 배포 필요(웹·데스크톱)` 고지 대상) |

---

## 1. 사용자 확정 결정 (2026-12-07 질문 카드)

| # | 질문 항목 | 확정 결정 |
| :-: | :--- | :--- |
| `U1` | 집계 방식 및 진입 경로 범위 | **외부 도구 없는 자체 DB 집계 + `/dashboard/**` 게스트 모드(`DashboardLayout`) 진입자만 집계함** — 로그인 활성도(`R135`)와 동일한 진입 기준으로 1:1 비교하고, 정적 공개 페이지(`/`, `/games/**`)의 검색엔진 봇 오염과 정적 번들 증가를 원천 차단함 |
| `U2` | 집계 단위 및 로그인 전환 시 이중 집계 처리 | **KST 고유 익명 기기 수(오늘·최근 7일·최근 30일)로 집계**하고, **같은 기기에서 로그인하면 기존 익명 게스트 기록을 삭제 정리해 이중 집계를 막음**(단, 유저 계정 `user_id`와 과거 익명 방문 기록은 절대 연결·저장하지 않음) |
| `U3` | 개인정보 보호·남용 방어 및 보관 기간 | **무쿠키·Zero-PII(`SHA-256` 해시만 저장, 원문 IP·UA 미저장)** + **일시 IP 해시 기반 동일 회선 하루 최대 20대 신규 등록 상한·봇 UA 차단** + **마지막 접속 후 `90일` 경과 익명 기록 자동 삭제** |
| `U4` | `/admin/stats` 표시 지표 구성 | **오늘(1일)·최근 7일·최근 30일 3개 구간의 `[게스트 vs 로그인 활성 유저]` 인원·비율 누적 막대 카드** + **게스트 접속 수단(`웹 브라우저` · `Windows 데스크톱 앱` · `모바일 PWA`) 최근 30일 분포**를 함께 표시함 |

---

## 2. 핵심 아키텍처 및 보안 설계 결정 (`G1`~`G9`)

| ID | 설계 결정 | 근거 및 방어 효과 |
| :--- | :--- | :--- |
| `G1` | **대칭형 초경량 복합 기본키 테이블 `public.guest_client_visits` 신설**: 컬럼은 `visitor_hash CHAR(64)`, `client_platform VARCHAR(20)`(`'web' \| 'desktop' \| 'mobile_pwa'`), `first_seen_at TIMESTAMPTZ`, `last_seen_at TIMESTAMPTZ` 4개뿐이며 `PRIMARY KEY (visitor_hash, client_platform)`으로 구성함 | `R135` `user_client_platforms`와 완전히 대칭인 구조임. 고유 게스트 인원은 `COUNT(DISTINCT visitor_hash)`로 중복 없이 산출하고, 수단별 분포는 수단별 행으로 정확히 집계하며 이벤트 로그 누적 없이 기기당 최대 1~3행만 유지함 |
| `G2` | **서버 측 도메인 분리 `SHA-256` 해싱 & UUID v4 형식 강제**: 브라우저는 `localStorage`(`chronoledger:guest-visitor-id`)에 무작위 UUID v4를 생성해 전달하고, 서버 RPC가 UUID v4 정규식을 검증한 뒤 `encode(sha256(convert_to('chronoledger-guest-v1:' \|\| lower(v_token), 'UTF8')), 'hex')`만 저장함 | 원문 토큰·원문 IP·원문 UA·브라우저 지문·쿠키를 일절 저장하지 않아 Zero-PII 원칙을 지키며 별도 쿠키 동의 팝업이 불필요함 |
| `G3` | **직접 테이블 접근 전면 차단 (`REVOKE ALL`)**: `guest_client_visits`와 `guest_visit_daily_rate_limits` 모두 `ENABLE ROW LEVEL SECURITY` 및 `REVOKE ALL FROM PUBLIC, anon, authenticated`를 적용해 직접 `SELECT`/`INSERT`/`UPDATE`/`DELETE`를 봉쇄하고 전용 `SECURITY DEFINER` RPC로만 제어함 | `anon` 클라이언트가 타 해시를 열람·변조하거나 임의 타임스탬프를 주입하는 공격을 원천 차단함 |
| `G4` | **`anon` 쓰기 남용 방어 3중 가드 (`record_guest_client_visit`)**: ① **봇/자동화 차단**: 클라이언트(`navigator.webdriver` 및 봇 UA 정규식)와 서버 PostgREST `request.headers ->> 'user-agent'` 양쪽에서 봇·크롤러·CLI 도구(`bot\|crawl\|spider\|slurp\|headless\|lighthouse\|playwright\|puppeteer\|selenium\|curl\|wget\|python\|httpie\|postman`)를 감지하면 예외 없이 무음 종료(`RETURN false`)함. ② **일시 IP 해시 회선당 일일 신규 상한(`20대/일`)**: 기존 `(visitor_hash, client_platform)` 행의 `last_seen_at` 갱신은 즉시 허용하되, **신규 행 `INSERT`** 시에는 `request.headers`의 클라이언트 IP(`cf-connecting-ip` 우선, 없으면 `x-forwarded-for` 첫 번째 쉼표 앞 IP)로 당일 한정 해시 `sha256(v_today::text \|\| ':guest-rl:' \|\| v_ip)`를 계산해 `guest_visit_daily_rate_limits`에서 KST 당일 카운트가 `20` 이상이면 무음 거절(`RETURN false`)함. ③ **전역 일일 신규 서킷 브레이커(`5,000건/일`)**: 프록시 헤더 누락이나 분산 봇 공격 시에도 당일 신규 생성(`(first_seen_at AT TIME ZONE 'Asia/Seoul')::date = v_today`) 총합이 `5,000` 이상이면 무음 거절함 | 일반 공유기(가정·카페·학교)의 정상 게스트 방문과 재방문은 100% 통과시키면서, 단일 IP 대량 스팸과 분산 봇에 의한 스토리지 고갈(DoS) 및 지표 오염을 추가 인프라 없이 순수 DB 수준에서 차단함 |
| `G5` | **인증 확정 후 호출 & 로그인 전환 시 무연결 즉시 삭제 (`U2`)**: ① `DashboardLayout`에서 반드시 `isLoading === false`(세션 복원 완료)이고 `!user`일 때만 `syncGuestClientPlatform()`을 실행해 기존 로그인 사용자의 초기 로딩 중 오집계를 방지함. ② `record_user_client_platform`을 단일 2인자 시그니처 `(p_platform VARCHAR, p_guest_visitor_token TEXT DEFAULT NULL)`(구 1인자 `DROP FUNCTION IF EXISTS` 선행)로 확장하여, 같은 기기에서 로그인 시 로컬에 남아 있던 `chronoledger:guest-visitor-id`의 해시 행을 `guest_client_visits`에서 즉시 `DELETE`하고 로컬 키도 삭제함(`user_id`와는 일절 매핑·기록하지 않음) | 로그인 유저가 게스트로 중복 집계되는 현상을 제거하면서도 개인 식별 결합(De-anonymization) 가능성을 0으로 유지함. 구 앱의 1인자 호출도 `DEFAULT NULL`로 100% 하위 호환됨 |
| `G6` | **KST 1일 1회 클라이언트 스로틀**: 게스트 기기도 `localStorage` 키 `chronoledger:guest-visit-synced:${platform}` 값이 KST 오늘(`YYYY-MM-DD`)과 같으면 RPC를 생략함. 또한 로그인 유저가 `syncUserClientPlatform`을 호출할 때 로컬에 `chronoledger:guest-visitor-id`가 남아 있으면 당일 플랫폼 스로틀 여부와 무관하게 1회 호출해 당일 로그아웃→게스트→재로그인 케이스까지 즉시 정리함 | 정상 게스트 기기당 하루 최대 1회만 RPC가 발생함 |
| `G7` | **`90일` 보관 주기 및 `pg_cron` 일일 자동 정리 (`U3`)**: `public.purge_expired_guest_visits(p_retention_days INTEGER DEFAULT 90)`(`SECURITY DEFINER`, `service_role` 전용)가 ① `last_seen_at < NOW() - make_interval(days => p_retention_days)`인 만료 게스트 행과 ② `kst_date < (NOW() AT TIME ZONE 'Asia/Seoul')::date`인 지난 날짜의 IP 해시 속도 제한 버킷을 일괄 삭제함. `pg_cron`에 `chronoledger-guest-visits-cleanup`(`15 19 * * *`, 매일 04:15 KST)으로 멱등 등록함 | 익명 기기 행은 90일간 보존되어 향후 분기 통계 확장에 대비하고, 임시 IP 해시 버킷은 자정 경과 후 파기되어 회선 추적성도 남지 않음 |
| `G8` | **`get_admin_user_stats` 무중단 확장 및 결정론적 시점 필터**: 최상위 응답에 `guest_stats` 객체를 추가함: `dau`(`1일`), `wau`(`7일`), `mau`(`30일`), `tracked_guests_90d`(`p_reference_at` 기준 최근 90일 내 고유 게스트 수), `platforms_30d`(`web` · `desktop` · `mobile_pwa` 고정 3원소 배열, 각 수단의 최근 30일 활성 고유 게스트 수 `active_guests_30d` 및 90일 누적 `total_guests_90d`). 모든 날짜 계산은 기존 `R134`·`R135`와 동일하게 `p_reference_at` 및 `Asia/Seoul` 기준을 따름 | 상단 `summary.dau/wau/mau`와 시점·타임존 경계가 100% 일치하여 비율 왜곡이 없으며 `TESTS.sql`에서 임의 기준 시각으로 재현 가능함 |
| `G9` | **구버전 DB 폴백 안전성**: 운영 DB 마이그레이션 적용 전에는 ① 게스트 클라이언트의 `record_guest_client_visit` 미존재(`42883`/`PGRST202`) 오류가 무음 무시되어 게스트 열람 UX에 영향이 없고, ② 로그인 클라이언트의 `record_user_client_platform` 2인자 호출이 `42883`/`PGRST202`로 실패하면 기존 1인자 호출로 1회 폴백하며, ③ `/admin/stats`에서 `guest_stats === null`이면 기존 5개 섹션은 정상 표시하고 해당 카드에만 `"DB 업데이트(R139) 적용 후 게스트·로그인 접속 비율을 조회할 수 있습니다."` 안내를 표시함 | SQL 적용과 웹·데스크톱 배포 순서가 어긋나는 과도기에도 장애가 발생하지 않음 |

---

## 3. DB 마이그레이션 및 RPC 규격 (`sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`)

### 3.1 신규 테이블 2종 및 권한 차단 (재실행 멱등)

```sql
CREATE TABLE IF NOT EXISTS public.guest_client_visits (
    visitor_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_client_visits_hash_hex CHECK (visitor_hash ~ '^[0-9a-f]{64}$'),
    client_platform VARCHAR(20) NOT NULL
        CONSTRAINT chk_guest_client_visits_platform CHECK (client_platform IN ('web', 'desktop', 'mobile_pwa')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (visitor_hash, client_platform),
    CONSTRAINT chk_guest_client_visits_seen_order CHECK (last_seen_at >= first_seen_at)
);

CREATE INDEX IF NOT EXISTS idx_guest_client_visits_last_seen_at
    ON public.guest_client_visits (last_seen_at DESC);

ALTER TABLE public.guest_client_visits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_client_visits FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.guest_visit_daily_rate_limits (
    kst_date DATE NOT NULL,
    ip_day_hash CHAR(64) NOT NULL
        CONSTRAINT chk_guest_visit_rate_limits_hash_hex CHECK (ip_day_hash ~ '^[0-9a-f]{64}$'),
    new_visit_count INTEGER NOT NULL DEFAULT 1
        CONSTRAINT chk_guest_visit_rate_limits_count_positive CHECK (new_visit_count >= 1),
    PRIMARY KEY (kst_date, ip_day_hash)
);

ALTER TABLE public.guest_visit_daily_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_visit_daily_rate_limits FROM PUBLIC, anon, authenticated;
```
*(주의: 두 테이블 모두 `user_id`가 없는 비개인 익명 통계 테이블이므로 `account_deletion` 개인 테이블 루프 대상이 아님.)*

### 3.2 게스트 방문 기록 RPC (`public.record_guest_client_visit`)

- **시그니처**: `public.record_guest_client_visit(p_visitor_token TEXT, p_platform VARCHAR) RETURNS BOOLEAN`
  - 반환값: 정상 기록(신규 또는 갱신) 시 `true`, 로그인 세션 호출·봇 UA·속도 제한 초과로 무음 스킵 시 `false` (형식 위반 입력은 `22023`/`23514` 예외 발생).
- **속성 및 권한**:
  - `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public`
  - `REVOKE ALL ON FUNCTION public.record_guest_client_visit(TEXT, VARCHAR) FROM PUBLIC;`
  - `GRANT EXECUTE ON FUNCTION public.record_guest_client_visit(TEXT, VARCHAR) TO anon, authenticated;` *(클라이언트에서 만료 직전 토큰 등 경계 상태를 고려해 입구에서 `IF auth.uid() IS NOT NULL THEN RETURN false; END IF;`로 로그인 세션을 안전하게 무시함)*
- **상세 검증 및 동작 순서**:
  1. `IF auth.uid() IS NOT NULL THEN RETURN false; END IF;` (로그인 세션 이중 집계 원천 차단).
  2. `v_platform := lower(btrim(coalesce(p_platform, '')));` → `'web'`, `'desktop'`, `'mobile_pwa'` 외 값은 `RAISE EXCEPTION ... USING ERRCODE = '23514'`.
  3. `v_token := lower(btrim(coalesce(p_visitor_token, '')));` → UUID v4 정규식(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`) 불일치 시 `RAISE EXCEPTION ... USING ERRCODE = '22023'`.
  4. `v_headers := coalesce( NULLIF(current_setting('request.headers', true), ''), '{}' )::jsonb;` (JSON 파싱 예외 시 `'{}'::jsonb` 폴백).
  5. `v_ua := lower(coalesce(v_headers ->> 'user-agent', ''));` → `v_ua ~ '(bot|crawl|spider|slurp|headless|lighthouse|playwright|puppeteer|selenium|curl|wget|python|httpie|postman)'`이면 `RETURN false;`.
  6. `v_hash := encode(sha256(convert_to('chronoledger-guest-v1:' || v_token, 'UTF8')), 'hex');`
  7. **기존 등록 기기 빠른 갱신 경로**:
     ```sql
     UPDATE public.guest_client_visits
     SET last_seen_at = GREATEST(last_seen_at, NOW())
     WHERE visitor_hash = v_hash
       AND client_platform = v_platform;
     IF FOUND THEN
         RETURN true;
     END IF;
     ```
  8. **신규 기기 등록 속도 제한 검사**:
     - `v_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;`
     - 지난 날짜 버킷 경량 정리: `DELETE FROM public.guest_visit_daily_rate_limits WHERE kst_date < v_today;`
     - 전역 일일 서킷 브레이커: `(SELECT count(*) FROM public.guest_client_visits WHERE (first_seen_at AT TIME ZONE 'Asia/Seoul')::date = v_today) >= 5000`이면 `RETURN false;`.
     - 클라이언트 IP 추출: `v_ip := btrim(coalesce(NULLIF(v_headers ->> 'cf-connecting-ip', ''), split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)));`
     - `v_ip <> ''`이면 `v_ip_hash := encode(sha256(convert_to(v_today::text || ':guest-rl:' || v_ip, 'UTF8')), 'hex');`를 계산해 원자적 상한(`<= 20`) 업서트 수행:
       ```sql
       INSERT INTO public.guest_visit_daily_rate_limits (kst_date, ip_day_hash, new_visit_count)
       VALUES (v_today, v_ip_hash, 1)
       ON CONFLICT (kst_date, ip_day_hash) DO UPDATE
           SET new_visit_count = public.guest_visit_daily_rate_limits.new_visit_count + 1
           WHERE public.guest_visit_daily_rate_limits.new_visit_count < 20
       RETURNING new_visit_count INTO v_bucket_count;

       IF v_bucket_count IS NULL THEN
           RETURN false;
       END IF;
       ```
  9. **신규 게스트 행 삽입**:
     ```sql
     INSERT INTO public.guest_client_visits (visitor_hash, client_platform, first_seen_at, last_seen_at)
     VALUES (v_hash, v_platform, NOW(), NOW())
     ON CONFLICT (visitor_hash, client_platform) DO UPDATE
         SET first_seen_at = LEAST(public.guest_client_visits.first_seen_at, EXCLUDED.first_seen_at),
             last_seen_at = GREATEST(public.guest_client_visits.last_seen_at, EXCLUDED.last_seen_at);
     RETURN true;
     ```

### 3.3 로그인 전환 시 익명 기록 정리 연동 (`public.record_user_client_platform` 교체)

- 구 1인자 시그니처를 먼저 제거(`DROP FUNCTION IF EXISTS public.record_user_client_platform(VARCHAR);`)한 뒤 기본값 인자를 가진 **단일 2인자 함수**로 생성함(`pronargs = 2`, 오버로드 모호성 방지):
  - 시그니처: `public.record_user_client_platform(p_platform VARCHAR, p_guest_visitor_token TEXT DEFAULT NULL) RETURNS VOID`
  - 기존 `auth.uid()`·`account_deletion_is_pending`·`p_platform` 검증 및 `user_client_platforms` 업서트 로직은 그대로 유지함.
  - 추가 동작: `p_guest_visitor_token`이 `NULL`/빈 문자열이 아니고 UUID v4 정규식과 일치하면 동일한 `'chronoledger-guest-v1:' || lower(btrim(p_guest_visitor_token))` `SHA-256` 해시를 계산해 `DELETE FROM public.guest_client_visits WHERE visitor_hash = v_guest_hash;`를 실행함(정규식 불일치 시 예외 없이 무시하여 로그인 플랫폼 기록을 방해하지 않음).
  - 권한: `REVOKE ALL ON FUNCTION public.record_user_client_platform(VARCHAR, TEXT) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.record_user_client_platform(VARCHAR, TEXT) TO authenticated;`

### 3.4 만료 데이터 정리 RPC 및 `pg_cron` 등록 (`public.purge_expired_guest_visits`)

- 시그니처: `public.purge_expired_guest_visits(p_retention_days INTEGER DEFAULT 90) RETURNS INTEGER`
- 속성 및 권한: `SECURITY DEFINER SET search_path = public`, `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`
- 동작:
  - `p_retention_days IS NULL OR p_retention_days < 1`이면 `RAISE EXCEPTION ... USING ERRCODE = '22023'`.
  - `DELETE FROM public.guest_visit_daily_rate_limits WHERE kst_date < (NOW() AT TIME ZONE 'Asia/Seoul')::date;`
  - `DELETE FROM public.guest_client_visits WHERE last_seen_at < NOW() - make_interval(days => p_retention_days);` 후 삭제된 `guest_client_visits` 행 수(`GET DIAGNOSTICS v_deleted = ROW_COUNT`)를 반환함.
- `pg_cron` 스케줄 등록 (기존 `SCHEMA.sql` `cron.schedule` DO 블록 패턴 준수, `pg_cron` 확장 존재 시에만 실행):
  - 잡 이름: `'chronoledger-guest-visits-cleanup'`, 스케줄: `'15 19 * * *'` (매일 KST 04:15), 명령: `SELECT public.purge_expired_guest_visits(90);` (기존 동명 잡이 있으면 `cron.unschedule` 후 재등록하여 2회 실행 멱등 보장).

### 3.5 관리자 통계 읽기 RPC 확장 (`public.get_admin_user_stats`)

- 기존 반환 JSON에 최상위 `"guest_stats"` 키만 추가함(`R134`·`R135` 기존 키·타입 100% 유지):
  - 유효 기준 창: `gcv.first_seen_at <= p_reference_at` 이고 유효 최근 시각 `v_eff_seen := CASE WHEN gcv.last_seen_at <= p_reference_at THEN gcv.last_seen_at ELSE gcv.first_seen_at END`가 `(v_eff_seen AT TIME ZONE 'Asia/Seoul')::date >= v_today - 89`인 90일 보관 범위 내 행.
  - 반환 구조:
    ```json
    "guest_stats": {
      "dau": 0,
      "wau": 0,
      "mau": 0,
      "tracked_guests_90d": 0,
      "platforms_30d": [
        { "platform": "web", "active_guests_30d": 0, "total_guests_90d": 0 },
        { "platform": "desktop", "active_guests_30d": 0, "total_guests_90d": 0 },
        { "platform": "mobile_pwa", "active_guests_30d": 0, "total_guests_90d": 0 }
      ]
    }
    ```
  - 지표 정의:
    - `dau`: `(v_eff_seen AT TIME ZONE 'Asia/Seoul')::date = v_today`인 `COUNT(DISTINCT gcv.visitor_hash)::INTEGER`
    - `wau`: `(v_eff_seen AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 6 AND v_today`인 `COUNT(DISTINCT gcv.visitor_hash)::INTEGER`
    - `mau`: `(v_eff_seen AT TIME ZONE 'Asia/Seoul')::date BETWEEN v_today - 29 AND v_today`인 `COUNT(DISTINCT gcv.visitor_hash)::INTEGER`
    - `tracked_guests_90d`: 90일 창 내 전체 `COUNT(DISTINCT gcv.visitor_hash)::INTEGER`
    - `platforms_30d`: `('web', 1), ('desktop', 2), ('mobile_pwa', 3)` 고정 순서로 각 수단의 `active_guests_30d`(`BETWEEN v_today - 29 AND v_today` 행 수) 및 `total_guests_90d`(90일 창 내 행 수).

---

## 4. 클라이언트 및 `/admin/stats` UI 규격

### 4.1 게스트 방문 동기화 및 로그인 전환 정리 (`src/lib/client-platform.ts` & `src/app/dashboard/layout.tsx`)

1. **스토리지 키 상수**:
   - 익명 방문 토큰 키: `chronoledger:guest-visitor-id`
   - 게스트 일일 스로틀 키: `chronoledger:guest-visit-synced:${platform}` (값: KST `YYYY-MM-DD`)
2. **봇·자동화 환경 판별 (`isAutomatedClientEnvironment`)**:
   - `navigator.webdriver === true` 이거나 `userAgent`가 봇 정규식에 매칭되면 `true` 반환하여 클라이언트에서도 RPC를 생략함(단위 테스트를 위해 `overrides` 주입 지원).
3. **`syncGuestClientPlatform(options?)`**:
   - 오프라인(`isOffline()`) 또는 자동화 환경이면 `false` 반환.
   - `chronoledger:guest-visit-synced:${platform}` 값이 `todayKst`와 같으면 `false` 반환.
   - `localStorage`에서 `chronoledger:guest-visitor-id`를 읽고, 유효한 UUID v4가 아니면 `crypto.randomUUID()`(또는 `crypto.getRandomValues` 기반 UUID v4 생성기)로 생성해 저장함(`localStorage` 읽기/쓰기 자체가 차단된 시크릿 제한 환경이면 무분별한 매회 신규 생성 방지를 위해 호출을 생략하고 `false` 반환).
   - `supabase.rpc("record_guest_client_visit", { p_visitor_token: token, p_platform: platform })` 호출 → 오류 시 무음 `false`, 성공(`data === true`) 시 스로틀 키에 `todayKst` 기록 후 `true` 반환(동시 중복 호출 `inFlight` 가드 포함).
4. **`syncUserClientPlatform(userId, options?)` 확장**:
   - 로컬 `localStorage`에 `chronoledger:guest-visitor-id`가 존재하는지 먼저 확인함(`pendingGuestToken`).
   - `pendingGuestToken`이 없고 이미 `chronoledger:client-platform-synced:${userId}:${platform} === today`이면 기존대로 생략함(**단, `pendingGuestToken`이 있으면 당일 스로틀 키가 있어도 게스트 기록 삭제를 위해 1회 실행함**).
   - `record_user_client_platform` 호출 시 `{ p_platform: platform, p_guest_visitor_token: pendingGuestToken ?? null }`을 전달함. 만약 미적용 DB 시그니처 오류(`42883`/`PGRST202`) 발생 시 기존 `{ p_platform: platform }` 1인자로 1회 폴백 호출함.
   - 2인자 호출 성공 시 `localStorage`에서 `chronoledger:guest-visitor-id`와 모든 `chronoledger:guest-visit-synced:*` 키를 삭제함.
5. **`DashboardLayout` (`src/app/dashboard/layout.tsx`) 연동**:
   - 기존 로그인 유저 `useEffect`와 함께, `!isLoading && !isAccountDeletionStatusLoading && !user`일 때 `void syncGuestClientPlatform()`을 호출함(`isLoading`이 `true`인 초기 세션 확인 중에는 절대 호출하지 않음).
   - 루트 `/` (`src/app/page.tsx`) 및 `/games/**` 공개 페이지에는 집계 코드를 넣지 않음(`U1` 준수).

### 4.2 `/admin/stats` 게스트·로그인 접속 비율 섹션 (`src/lib/admin-user-stats.ts` & `src/app/admin/stats/page.tsx`)

1. **파서 확장 (`parseAdminUserStats`)**:
   - `record.guest_stats`가 유효한 객체이면 `AdminGuestStats`(`dau`, `wau`, `mau`, `tracked_guests_90d`, `platforms_30d`)로 정규화하고, 없거나 `null`이면 `guest_stats: null`로 반환해 `R139` 미적용 DB와 하위 호환함(`MISSING_GUEST_STATS_MESSAGE = "DB 업데이트(R139) 적용 후 게스트·로그인 접속 비율을 조회할 수 있습니다."`).
2. **UI 배치 및 표시 (`src/app/admin/stats/page.tsx`)**:
   - `실사용 활성도 (DAU · WAU · MAU)` 섹션 바로 아래에 `<section aria-label="게스트 및 로그인 접속 비율">` 카드를 배치함.
   - 카드 부제: `"한국 시간(KST) · 대시보드 진입 고유 익명 기기(게스트) 대비 로그인 활성 유저 비율 (같은 기기 로그인 전환 시 게스트에서 자동 제외)"`.
   - **3열 기간 비교 카드 (`sm:grid-cols-3`)**:
     - ① `오늘 접속 비율 (1일)`: `guest_stats.dau` vs `summary.dau`
     - ② `최근 7일 비율`: `guest_stats.wau` vs `summary.wau`
     - ③ `최근 30일 비율`: `guest_stats.mau` vs `summary.mau`
     - 각 카드에 전체 활성 합계(`총 {guest + member}명`), 게스트 인원·비율(`게스트 {guest}명 ({pct}%)`), 로그인 인원·비율(`로그인 {member}명 ({pct}%)`), 2색 누적 가로 막대(게스트 `bg-info` / 로그인 `bg-primary`, 합계 0명일 때는 빈 `bg-surface` 트랙)를 렌더링함.
   - **게스트 접속 수단 분포 (최근 30일)**:
     - 구분선 아래에 `최근 30일 게스트 접속 수단` 소제목과 함께 `웹 브라우저` · `Windows 데스크톱 앱` · `모바일 PWA (Android · iOS)` 3열 요약(`active_guests_30d`명 및 `guest_stats.mau` 대비 비율 `%`)을 표시하고, 하단 보조 문구로 `"최근 90일 보관 중인 순수 게스트 기기 {tracked_guests_90d}대 (90일 경과 자동 삭제 · 원문 IP/기기정보 미수집)"`을 안내함.

---

## 5. 인수 기준 (`Acceptance Criteria`)

| # | 인수 기준 | 검증 방법 |
| :-: | :--- | :--- |
| `139-1` | `guest_client_visits`·`guest_visit_daily_rate_limits` 두 테이블 모두 `anon`/`authenticated` 직접 `SELECT`·`INSERT`·`UPDATE`·`DELETE`가 거부되며, `record_guest_client_visit`은 유효한 UUID v4와 3개 플랫폼(`web`·`desktop`·`mobile_pwa`)만 허용(형식 오류 `22023`/`23514`)하고 원문 UUID 대신 64자 `SHA-256` 해시만 저장함 | `TESTS.sql` (`R139-01`) |
| `139-2` | ① 로그인된 세션(`auth.uid() IS NOT NULL`)의 `record_guest_client_visit` 호출은 `false`로 무시됨, ② 봇 User-Agent 헤더 호출은 `false`로 무시됨, ③ 동일 IP 헤더에서 같은 날 20개 신규 토큰까지는 `true`로 기록되고 21번째 신규 토큰은 `false`로 차단되며 기존 등록 토큰의 재방문 `last_seen_at` 갱신은 20건 도달 후에도 `true`로 통과함 | `TESTS.sql` (`R139-01`) |
| `139-3` | `record_user_client_platform`이 단일 2인자 함수(`pronargs = 2`, 기본값 포함)로 존재해 구 1인자 호출과 새 2인자 호출 모두 동작하며, `p_guest_visitor_token` 전달 시 해당 기기의 `guest_client_visits` 행들이 즉시 삭제되고 `user_client_platforms` 등 어디에도 토큰/해시가 남지 않음 | `TESTS.sql` (`R139-01`) |
| `139-4` | `purge_expired_guest_visits(90)`가 90일 초과 게스트 행과 지난 날짜 속도 제한 버킷만 정확히 삭제하고 90일 이내 행은 보존하며 `anon`/`authenticated` 실행은 거부됨 | `TESTS.sql` (`R139-01`) |
| `139-5` | `get_admin_user_stats`가 `p_reference_at` 기준으로 `guest_stats`(`dau`·`wau`·`mau`·`tracked_guests_90d`·`platforms_30d`)를 정확히 반환하며 복수 수단을 쓴 동일 `visitor_hash`가 `dau`/`wau`/`mau`에서는 1대로, `platforms_30d`에서는 각 수단에 집계됨 | `TESTS.sql` (`R139-01`) |
| `139-6` | 마이그레이션 2회 연속 실행 멱등, 업그레이드 경로(현행 `SCHEMA.sql` → 마이그레이션 2회)와 신규 설치 경로(새 `SCHEMA.sql` → 마이그레이션 2회) 모두 `TESTS.sql` 전체 PASS | 🐳 로컬 Supabase 2경로 |
| `139-7` | `DashboardLayout`이 인증 로딩 완료 후 비로그인 게스트일 때만 KST 1일 1회 `syncGuestClientPlatform`을 호출하고(오프라인·`webdriver`·봇 UA·`localStorage` 불가·오류 시 무음 격리), 로그인 시 `syncUserClientPlatform`이 남아 있던 게스트 토큰을 서버에 전달해 정리한 뒤 로컬 키를 삭제함(미적용 DB 1인자 폴백 포함). `/`, `/games/**` 공개 페이지 코드 변경 0건 | Vitest (`client-platform`·`dashboard/layout`) |
| `139-8` | `/admin/stats`가 오늘·7일·30일 게스트 vs 로그인 인원·비율 막대와 최근 30일 게스트 접속 수단 분포를 렌더링하며, `guest_stats`가 없는 구버전 RPC 응답에서도 기존 섹션을 유지한 채 `R139` 안내 배너를 표시함 | Vitest (`admin-user-stats`·`admin/stats`) |
| `139-9` | `npx tsc --noEmit`·`npm run lint`·전체 Vitest(`custom-ui-audit.test.ts` 포함)·`npm run build`(CSP 해시 주입 및 `check-public-pages` 포함) 전 항목 통과 | 표준 빌드·테스트 게이트 |

---

## 6. 권장 Run 분할 및 모델 배정 (`.agents/rules/collaboration.md` §1 기준)

- **권장 Run ID**: `r139-guest-login-visit-ratio` (격리 워크트리 `.worktrees/r139-guest-login-visit-ratio`, **🐳 로컬 Supabase 필수**)

| Step | 역할 | 권장 담당 모델 (추론 수준) 및 Fallback 체인 | 허용 파일 및 수행 범위 |
| :-: | :--- | :--- | :--- |
| **1** | `Maker (SQL·RPC·Cron·Types)` 🐳 | **`GPT Codex`** *(Fallback 1: **`Gemini 4 Neon (`High` — 도구에서 High 선택)`** / **`Claude Opus (`High` — 도구에서 High 선택)`**)* | 신규 `sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`(`R139-01`), `src/types/database.types.ts`, 루트 운영 문서 (`139-1`~`139-6`) |
| **2** | `Maker (Client Sync & Admin Stats UI·Vitest)` | **`Gemini 4 Hydrogen (`Medium`)`** *(Fallback 1: **`Claude Sonnet (`Medium`)`**, Fallback 2: **`GitHub Copilot`** / **`GPT Codex`**)* | `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 운영 문서 (`139-7`~`139-9`, `sql/**` 및 공개 `/`, `/games/**` 수정 금지) |
| **3** | `Reviewer & Local DB Gate` 🐳 | **`Claude Opus (`High` — 도구에서 High 선택)`** *(Fallback 1: **`Gemini 4 Carbon (`High` — 도구에서 High 선택)`** — `anon` 공개 쓰기 RPC·남용 방어·Zero-PII 통합 감사)* | Base ↔ Target 통합 정적 리뷰(`review.json`), 🐳 로컬 DB 업그레이드·신규 2경로 재검증 및 전체 테스트·빌드(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| **4** | `운영 DB 적용·배포·실화면 확인` | **사용자** | ① 운영 Supabase SQL Editor에 `MIGRATION_R139_GUEST_VISIT_STATS.sql` 적용 및 `sql/README.md` 확인 쿼리 점검 → ② 루트 `release.bat` 배포 → ③ 시크릿 창으로 `/dashboard` 게스트 진입 후 관리자 계정 `/admin/stats`에서 게스트·로그인 비율 반영 확인 |
