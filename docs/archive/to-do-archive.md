# 개발 체크리스트 보관 기록 (to-do-archive.md)

- `docs/to-do.md`에서 옮긴 완료 구간과 완료 항목임(2026-11-18 분리). 새로 옮기는 항목은 이 머리말 바로 아래(맨 위)에 넣음.
- 평소 작업에서는 읽지 않음.

### 2026-12-29 이관 (`R155` 완료)

- [x] R155. [**완료(2026-12-29 사용자 확인)** · 명세 [PR #57](https://github.com/Greentea0313/ChronoLedger/pull/57) · 사용자 결정 U1~U4(2026-12-21) · Carbon 조건부 승인(`#issuecomment-7914574759`)·`CREV-001~006` 반영 · 구현 PR [PR #58](https://github.com/Greentea0313/ChronoLedger/pull/58) · 독립 Opus 리뷰 승인(`#issuecomment-7915693793`, P3 3건 비차단) · 🐳 로컬 Supabase 게이트 통과(2026-12-21, `LOCAL_DB_DEFERRED` 해소)] 일정 「주기 콘텐츠」 지정 필드(`is_recurring_content`, 지정 시 항상 「상시·주기 콘텐츠」, 미지정 걸침 콘텐츠는 「버전 밖 일정」) — [`docs/r155-recurring-content-flag-spec.md`](specs/r155-recurring-content-flag-spec.md)
  - [x] 🐳 로컬 Supabase: 업그레이드(마이그레이션 2회)·신규 설치 두 경로 `TESTS.sql` 통과(2026-12-21, `#issuecomment-7915850417`)
  - [x] 사용자: 운영 SQL Editor에서 `MIGRATION_R155_RECURRING_CONTENT_FLAG.sql` 적용(2026-12-29 사용자 확인)
  - [x] 사용자: `sql/README.md` B절 `R155` 확인 쿼리 결과 확인 — 완료(2026-12-29 사용자 확인)
  - [x] 사용자: 백필 후보(명세 §8.2 Q1·Q2) 검토 → 고른 id만 §8.3 틀로 지정 → Q3 부분 지정 점검 (**구현 PR 병합 전**) — 백필 완료(2026-12-29 사용자 확인)
  - [x] 구현 PR `main` 병합(베타) → 베타 주소에서 명조 `역경의 탑` 화면 확인 → `release.bat` — 완료(2026-12-29 사용자 확인)

### 2026-12-29 이관 (주간 문서 감사, 완료 항목 13건)

- [x] R111. [2026-11-26 `main` 직접 커밋(사용자 지시, 로컬 DB 통과 전 병합 예외) · 운영 DB 적용·확인 쿼리 완료(사용자) · 🐳 로컬 `TESTS.sql`·데스크톱 CSP·빌드 명령 확인 완료(사용자, 2026-12-20)] 보안 상위 3건: ① S1 `MIGRATION_USERS_PROFILE_PRIVACY.sql`(`users` 본인 행 SELECT, 가입 닉네임 이메일 미사용, 닉네임 64자 CHECK) ② S2 빌드 후 인라인 스크립트 해시 기반 CSP 메타 주입(`scripts/inject-csp.mjs`)·HSTS·Permissions-Policy ③ S3 CI 워크플로(`.github/workflows/ci.yml`)
  - [x] 🐳 로컬 Supabase에서 마이그레이션 2회 멱등·`TESTS.sql` `PRIV-01` 포함 전체 PASS 확인(사용자, 2026-12-20)
  - [x] 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26)
  - [x] 데스크톱(Tauri) 설치본에서 CSP 적용 후 로그인·알림·업데이트 배너 동작 확인(사용자, 2026-12-20)
  - [x] Cloudflare Pages 빌드 명령이 `npm run build`인지 확인(`next build` 직접 실행 시 CSP 미주입)(사용자, 2026-12-20)
- [x] R113. [Run `r113-data-export` 완료·`main` 병합 `7f2e4d9`(2026-11-26, Iteration 02 리뷰 `clean`) · 사용자 웹·Windows 설치본 저장 확인 완료(113-7) · 후속: CSV 날짜순 정렬 `e0e3f84`] 데이터 내보내기·백업(JSON 전체, 지출·수익 CSV, 복원 제외) — 명세 [`docs/r113-r116-data-budget-public-spec.md`](archive/specs/r113-r116-data-budget-public-spec.md) §3
  - [x] 사용자 확인: 웹과 Windows 설치본에서 파일 저장 1회씩 확인(113-7)
- [x] R114. [**운영 DB 적용·확인 쿼리·실기기 예산 목록 확인 완료(사용자, 2026-11-26)** · Run `r114-game-budgets` 병합 `b161592`(2026-11-26, Iteration 02 리뷰 clean, 🐳 격리 DB 업그레이드·신규 경로 PASS, Vitest 1,122개 통과)] 게임별 월 예산(경고·알림만)·월간 과금 리포트 — 같은 명세 §4
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 예산 UI·알림·월간 리포트 확인
- [x] R115. [**운영 DB 적용·확인 쿼리·배포·실제 가져오기·취소 확인 완료(사용자, 2026-11-27)** · Run `r115-csv-import` 병합 `35f4461`(2026-11-26, Iteration 02 리뷰 clean, 🐳 격리 DB 업그레이드·신규 경로 PASS, Vitest 1,146개 통과)] CSV 결제 내역 가져오기(확정 기록, 자산·포인트 미반영) — 같은 명세 §5
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 실제 CSV 1개 가져오기·취소 확인
- [x] R117. [**운영 적용·배포·화면 확인 완료(사용자 확인, 2026-11-27)** · Step 1·2 완료 · `main` 병합 `065fe4a` · 🐳 격리 DB 두 경로 PASS] 게임별 캐릭터 분류 축 최대 2개 → 3개 확대(`R116`보다 먼저).
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 게임 하나의 세 번째 축 설정 및 390/900/1280 화면·필터 확인
- [x] R123. [CSV 생성 완료(2026-12-01, 123건·R115 파서 검증 통과) · 테스트 계정 `[CSV 가져오기]` 삽입 확인 완료(사용자, 2026-12-20)] 홍보용 테스트 계정 삽입을 위한 9~11월 더미 지출 CSV 생성 — 같은 명세 §5
- [x] R146. [명세 [PR #11](https://github.com/Greentea0313/ChronoLedger/pull/11) Opus·Carbon 검토 완료(2026-12-10, `#issuecomment-7580716948`) · `D9-A`·`D6-B` 확정 · 구현 PR #15~#19 `main` 병합·배포·운영 DB 적용·문의처 확정(2026-12-13 사용자 확인) · Step 5 사후 통합·보안 재리뷰 승인(Claude Opus `High`, 2026-12-13, P1·P2 없음) · 🐳] 사용자 행동(화면·탭·버튼·화면 체류 시간) 일별 집계 수집(`usage_event_keys`·`user_usage_daily` 90일 보존, opt-out 토글·고지) 및 `/admin/stats` 표시 — [`docs/r146-usage-analytics-spec.md`](specs/r146-usage-analytics-spec.md)
  - [x] 명세 초안(`Claude Opus High`) · [x] 독립·교차 명세 검토(`Claude Opus High` · `Gemini 4 Carbon High`) · [x] `CREV-001`~`008` 명세 반영
  - [x] 사용자 결정: `D9-A`(끌 때 기존 기록 즉시 삭제)·`D6-B`(공개 `/privacy` 1차 신설) · [x] PR #11 병합 → 구현·사후 재리뷰 승인
- [x] R147. [설계 확정 D1-A·D2-A · 구현 [PR #20](https://github.com/Greentea0313/ChronoLedger/pull/20) · 독립 Opus 리뷰 완료(2026-12-10, PR #20 코멘트) · 🐳 로컬 DB 통과 · `main` 병합 `3caa0f3`·배포·운영 DB 적용 완료(2026-12-13 사용자 확인)] 일정 종류 「기타(`OTHER`)」 추가(콜라보·외부 행사 등 인게임 외 일정) — [`docs/r147-schedule-other-category-spec.md`](specs/r147-schedule-other-category-spec.md)
- [x] R156. [설계·구현 [PR #64](https://github.com/Greentea0313/ChronoLedger/pull/64) · 독립 Opus 리뷰 승인(`#issuecomment-7933780826`·`#issuecomment-7934788285`) · `main` 병합됨(2026-12-22) · 🐳 로컬 DB 통과(2026-12-22) · 운영 DB 적용·배포 완료(`desktop-v0.7.10`, 2026-12-22 사용자 확인)] 결제 예정 알림 기준일을 종료일로 통일, 처리된 결제 예정 알림 숨김 — [`docs/spec/revisions_and_decisions.md`](spec/revisions_and_decisions.md) R156
  - [x] 사용자: 운영 `MIGRATION_R156_PAYMENT_NOTICE_DUE_DATE.sql` 적용·확인 쿼리 → 바로 `release.bat` 배포(이 순서)
- [x] R141. [Run `r141-desktop-autostart` Step 1~2 완료 · `main` 병합 `1e379ab`(2026-12-07, P4 2건 비차단) · 사용자 Step 3 확인 완료(2026-12-20)] Windows 데스크톱 앱 부팅 시 자동 실행 옵션(`tauri-plugin-autostart`, 기본 꺼짐, 설정 카드 토글, 자동 실행 시 `--autostart`로 트레이만 상주) — 기준은 `docs/handoff.md` 예약·보류·안건 표 `R141` 행(Run 기록은 `docs/archive/handoff-archive.md`)
  - [x] Step 1 (`Gemini 4 Hydrogen` Maker) · [x] Step 2 (`Claude Opus` 리뷰·병합)
  - [x] 사용자 확인 1부(2026-12-07): 토글을 켜면 작업 관리자 `시작 앱`에 항목이 표시됨(이름 `app`, 상태 `사용`)
  - [x] 사용자 확인 2부 ①(2026-12-08): 재부팅 후 부팅 직후 트레이에 아이콘 표시됨
  - [x] 사용자 확인 2부 ②(2026-12-20): 창 깜빡임 여부·알림 폴링 확인 → 토글 끄고 재부팅해 자동 실행 안 됨 확인
- [x] R174. [완료(2026-12-24, `Gemini 4 Hydrogen Medium`) — `R150` `[ ]` 정정·`handoff.md` 미push 문구 제거·`progress.md` 순서 이탈 14건 정리·보관 머리말 갱신·`R146`/`R147` 리뷰 상태 정리·병합 완료 워크트리 2개/로컬 브랜치 4개/원격 브랜치 35개 삭제 완료] 2026-12-20 주간 문서 감사 미결 경고·정리 후보 해소([`doc-audit-report.md`](doc-audit-report.md))
- [x] R168. [완료(2026-12-24, `Gemini 4 Hydrogen Medium`) — `.nvmrc` `24`, `ci.yml` 주석, `package.json` `engines.node >=24` 통일] Node 버전 통일(`.nvmrc` 20은 지원 종료, CI는 24, 테스트 도구는 22.22 이상 필요)
- [x] R175. [해소 확인(2026-12-24, `Gemini 4 Hydrogen Medium`) — Node v24.22.2에서 `npx vitest run` **134파일 1,662건 전원 통과**(기존 실패 5건은 클라우드 Node 22 환경 차이였음)] 기존 Vitest 기준선 실패 5건 해소(`image-resizer`·`classification-icons`)

### 2026-12-13 이관 (`R145` 완료)

- [x] R145. [직접 요청 · 설계 결정 2026-12-10 · Gemini 4 Carbon 교차 리뷰 차단 0건(비차단 P4 3건) · PR #8 `main` 병합 `452ebc5` · 🐳 로컬 DB 게이트 통과(2026-12-10) · 운영 DB 적용·배포 완료(2026-12-13 사용자 확인)] 관심 일정 알림(`FAVORITE_START`·`FAVORITE_END_D1`) 사용자·일자당 `N건` 묶음 + 알림함 클릭 시 관심 일정 팝업 — [`docs/r145-schedule-notification-summary-spec.md`](r145-schedule-notification-summary-spec.md)

### 2026-12-07 이관 (`R142` 완료)

- [x] R142. [Run `r142-account-deletion-storage` Step 1~4 완료 · Step 1 `97ed7d4`(GPT Codex)·Step 2 `44ebcd5`(Gemini 4 Neon)·Step 3 리뷰 `clean`·`main` 병합 `a13ed9e`(Claude Opus) · 사용자 운영 적용·정체 1건 `COMPLETED`·`release.bat` 배포 완료(2026-12-07) · 🐳] 계정 탈퇴 정리 실패 수정 — 운영 `chronoledger-account-purge`가 `storage.objects` 직접 삭제 차단(`protect_delete()`)으로 실패하던 구조를 개편해 `request_account_deletion` 직후 `pg_net` + 5분 `pg_cron`이 Edge Function(`purge-account-deletions`)으로 `user-icons/{user_id}/**`를 Storage API 삭제·검증한 뒤 DB 21개 개인 테이블 및 `auth.users`를 원자 삭제함(1~30분 백오프 최대 10회 후 `MANUAL_REVIEW`, `MANUAL_REVIEW` 문구 정정) — [`docs/r142-account-deletion-storage-spec.md`](specs/r142-account-deletion-storage-spec.md)
  - [x] Step 1 명세 확정(`Gemini 4 Carbon High`)
  - [x] Step 1 SQL·RPC·Cron·Types 구현(`GPT Codex Maker`, `97ed7d4`)
  - [x] Step 2 Edge Function·Client Copy·Vitest·아키텍처(`Gemini 4 Neon High`, `44ebcd5`) · [x] Step 3 리뷰·병합(`Claude Opus High`, `a13ed9e`) · [x] 운영 적용 및 정체된 기존 요청 1건 `COMPLETED` 확인(사용자, 2026-12-07)

### 2026-12-07 이관 (`R136` 완료)

- [x] R136. [Run `r136-pickup-expense-linking` Step 1~3 완료 · `main` 병합 `7d6a720`(2026-12-07, P4 1건 비차단) · 사용자 Step 4 확인 완료(2026-12-07) · DB 변경 없음] 지출↔픽업 배너(`pickup_schedule_id`) 연결 부활(지출당 최대 1개 직접 선택·기본값 `선택 안 함`·같은 버전 내 픽업 한정·1x 합산·레거시 `[PICKUPS:...]` 정화·미시작 픽업 조기 흐림 보정) + `/dashboard/games` 픽업 과금 요약 + `/dashboard/expenses` `픽업별 과금 분석(일반 과금 분리)` 추가 — [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md)
  - [x] 사용자 확인: `release.bat` 배포 후 지출 픽업 연결·게임 상세 과금 요약·지출 관리 픽업 분석 실화면 확인 완료(2026-12-07, handoff Step 4 기록과 일치)
  - [x] `R136-REV-001` 0원 확정 지출도 분석 카드에서 건수 기준으로 표시 — `main` `e539407`(2026-12-07)

### 2026-12-07 이관 (`R137` 완료)

- [x] R137. [Step 1·2·3-1 완료 · Step 3-2 재리뷰 통과·`main` 병합 `6be6cfd`(2026-12-07, Claude Opus) · 사용자 Step 4 확인 완료(2026-12-07) · 🐳] 확정(`CONFIRMED`) 지출 `정보 수정` 모달에서 소속 게임(`game_id`)·픽업 배너(`pickup_schedule_id`) 사후 지정·변경·해제 허용(같은 버전 내 종료된 과거 픽업 포함 노출, 정기 구독 행 게임 고정, 원장 불변) — [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](r137-confirmed-expense-pickup-edit-spec.md)

### 2026-12-07 이관 (`R135`·`R138` 완료)

- [x] R135. [Run `r135-user-client-platform-stats` Step 1~3 완료 · `main` 병합 `1635998`(2026-12-06, 리뷰 `clean`) · 사용자 Step 4 확인 완료(2026-12-07) · 🐳] 유저 통계 접속 수단별(`web` · `desktop` · `mobile_pwa` 3분류) 누적·최근 30일 활성 이용 분포 추가(대시보드 진입 KST 1일 1회 기록, `push_subscriptions` `created_at` 초기 백필, DAU·WAU·MAU 연동, `R134-REV-002` 보완) — [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md)
  - [x] 사용자 확인: 운영 DB `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` 적용·README 확인 쿼리 → `release.bat` 배포 → 대시보드 진입 후 `/admin/stats` 접속 수단 분포 실화면 확인
- [x] R138. [Run `r138-weekly-carried-schedule` Step 1·2 완료 · `main` 병합 `a6e14b2`(2026-12-07, Claude Sonnet 리뷰 `clean`) · 사용자 Step 3 확인 완료(2026-12-07) · DB 변경 없음] 주차별 리스트 「이어지는 일정」 접이식 구역(기본 접힘) 분리 — 명세 [`docs/archive/specs/r138-weekly-carried-schedule-spec.md`](archive/specs/r138-weekly-carried-schedule-spec.md)
  - [x] 사용자 확인: `release.bat` 배포 후 390/900/1280px·라이트/다크에서 구역 헤더 모양·가로 넘침 확인(`138-10`) → 명세는 `docs/archive/specs/`로 이관함

### 2026-12-05 이관 (`R129` 완료)

- [x] R129. [**완료(2026-12-05)** · `main` 병합 `3f2441f` · `desktop-v0.5.7` · 운영 적용·순서 유지 확인(사용자)] R129. [Run `r129-user-game-sort-order` 등록 2026-12-02 · Base `a719a49` · `main` 병합 `3f2441f` · 운영 DB·웹 push·`desktop-v0.5.7` 릴리스 완료 · 순서 유지 확인 대기 · 🐳] 내 구독 게임 정렬 순서 DB 영구 저장(`public.user_games.sort_order` + `SECURITY INVOKER` 원자적 RPC `public.reorder_user_games`, 기존 `localStorage` 조건부 1회 자동 이관, `/dashboard/games`·`/dashboard`·`/dashboard/characters`·`/dashboard/expenses` 4개 화면 정렬 통일 및 미적용 DB 폴백) — [`docs/r129-user-game-sort-order-spec.md`](specs/r129-user-game-sort-order-spec.md)
  - [x] Step 1 (`GPT Codex` Maker 🐳): `MIGRATION_R129_USER_GAME_SORT_ORDER.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`(`R129-01`)·`database.types.ts` 구현 및 로컬 Supabase 2경로 PASS
  - [x] Step 2 (`Gemini 4 Hydrogen Medium` Maker): `game-order-storage.ts` 공용 헬퍼, 4개 화면·온보딩 모달 동기화·폴백 및 Vitest 테스트 구현
  - [x] Step 3 (`Claude Opus High` Reviewer 🐳): 정적 리뷰(`review.json`), 로컬 DB 게이트·전체 빌드 검증(`test.json`), `main` 병합
  - [x] Step 4-①: 운영 DB 마이그레이션·확인 쿼리 적용 (사용자, 2026-12-02)
  - [x] Step 4-②·③: 웹 배포(`main` push)·데스크톱 설치본 릴리스(`desktop-v0.5.7`까지 완료, 사용자, 2026-12-02)
  - [x] 사용자 확인: 로그아웃·타 기기 접속 시 구독 게임 정렬 순서 유지 확인(2026-12-05)
  - [x] `R129-REV-001` (P3)·`R129-REV-002` (P4): 내 게임 순서 이동 오류 안내 표시·조회 폴백 조건 정리 — `R130-B`에서 처리함

### 2026-12-05 이관 (`R131` 완료)

- [x] R131. [**완료(2026-12-05)** · `main` 병합 `501d335` · `desktop-v0.5.8` · 운영 적용·확인(사용자)] R131. [명세 확정 2026-12-03(Gemini 4 Carbon `High`) · `main` 병합 `501d335` · 사용자 Step 4 `▶ READY` · 🐳] 스토어 지갑 3종(`Google Play`·`Galaxy Store`·`네이버페이`) 단순 `+N` 포인트·잔액 추가(`SECURITY DEFINER` 원자적 RPC `public.add_wallet_balance` + `store_point_transactions` `MANUAL_ADD` 분리, `포인트/잔액 추가` 기본 탭 ↔ `목표 잔액 맞추기` 보조 탭, 수동 내역 모달 `[추가]`/`[보정]` 배지 구분) — [`docs/r131-wallet-delta-addition-spec.md`](specs/r131-wallet-delta-addition-spec.md)
  - [x] Step 1 (`GPT Codex` Maker 🐳): `MIGRATION_R131_WALLET_ADD_BALANCE.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`(`R131-01`)·`database.types.ts` 구현 및 로컬 Supabase 2경로 PASS
  - [x] Step 2 (`Gemini 4 Neon High` Maker): `store-wallet-widget.tsx` 모드 전환 탭·미리보기·미적용 안전 가드, `store-wallet-adjust-history-modal.tsx` 통합 조회·배지 구분 및 Vitest 테스트 구현
  - [x] Step 3 (`Claude Opus High` Reviewer 🐳): 정적 리뷰(`review.json`), 로컬 DB 게이트·전체 빌드 검증(`test.json`), `main` 병합
  - [x] Step 4 (사용자, 2026-12-05 확인): 운영 DB 마이그레이션·확인 쿼리 적용, 웹 배포(`main` push), 데스크톱 설치본 릴리스(`release.bat`), 실기기 동작 확인

### 2026-12-05 이관 (`R132` 완료)

- [x] R132. [**완료(2026-12-05)** · 명세·규칙 갱신 · `R132-B` `main` 병합 · Cloudflare 프로덕션 분기 `release` 전환·Preview 확인] R132. [명세 확정 2026-12-05(Claude Opus `High`) · 규칙·문서 갱신 완료 · `R132-B` `main` 병합(2026-12-05) · 사용자 설정 대기] 웹 배포 거름망: Cloudflare Pages 운영 브랜치 `release`, `main` push는 Preview, `release.bat`가 웹·데스크톱 함께 배포 — [`docs/r132-web-release-branch-spec.md`](specs/r132-web-release-branch-spec.md)
  - [x] 사용자 설정(1회): `release` 브랜치 생성, Pages Production branch를 `release`로 변경, Preview 환경 변수 확인(명세 §3) — 완료(2026-12-05): `release` 생성·프로덕션 분기 변경, `main` push가 Preview로만 배포됨·Preview 변수 확인
  - [x] `R132-B`: `release.bat`(`scripts/release-desktop.ps1`)에 `main:release` fast-forward push 추가 — 리뷰 P4 1건(사전 fast-forward 확인, 선택), `main` 병합 2026-12-05

### 2026-12-02 이관 (`R130` 완료)

- [x] R130. [명세 확정 2026-12-02 · `R130-A` `main` 병합 `06f9f5d` + `R130-B` `main` 병합 `01c0c37`(완료) · DB·패키지 변경 없음] 웹·OS 기본 CSS/네이티브 UI(`select` 42건, `checkbox` 19·`date` 8·`time` 5·`range` 2·노출 `file` 2건, `alert`/`confirm` 8건, 일반 버튼·상태 배지 원시 색상) 가챠노트 커스텀 디자인 전면 통일 개편 — [`docs/r130-custom-ui-unification-spec.md`](specs/r130-custom-ui-unification-spec.md)
  - [x] `R130-A` (`main` 병합 `06f9f5d`, 2026-12-02) (`r130a-custom-ui-foundation-and-modals`, `R129` 파일 비충돌 병행): Step 1 `Gemini 4 Neon High` 공용 UI 7종·`Dialog` 포털 가드 → Step 2 `Gemini 4 Hydrogen Medium` 모달·위젯 13종 → Step 3 `Claude Sonnet Medium` `admin`·`request-submission-modal` → Step 4 `Claude Opus High` 통합 리뷰(2026-12-02 `findings`, P2 `R130A-REV-001` 병합 보류) → Step 5 `Claude Sonnet Medium` iteration-02 수정 → Step 6 `Claude Opus High` 재리뷰·병합
  - [x] `R130-B` (`main` 병합 `01c0c37`, 2026-12-02) (`r130b-games-expenses-ui-unification`, `R129`·`R130-A` `main` 병합 후): Step 1 `Gemini 4 Hydrogen Medium` `games`·`expenses` 잔여 전환 및 `custom-ui-audit.test.ts` 전역 0건 가드 → Step 2 `Claude Sonnet Medium` 리뷰·병합·마감

### 2026-12-01 이관 (`R128` 완료)
- [x] R128. [**완료(2026-12-01)** · Run `r128-simulation-payment-roundtrip` Step 1~3 완료 · `main` 병합 `75750fa` · P4 후속 `5848c68` · 수동 실행 `payment_roundtrip status=ok`] R128. [Run `r128-simulation-payment-roundtrip` · Step 1~2 완료 · `main` 병합 `75750fa`(2026-12-01, 리뷰 P4 2건 비차단) · Step 3 사용자 대기 · DB 변경 없음] 실사용 시뮬레이션 봇 결제 확정·환불 원장 왕복 확장(`PLANNED` 생성 → 내 지갑 자산 차감·구글플레이 포인트 적립 `CONFIRMED` → 즉시 환불 `CANCELLED` 및 잔액 `before === after` 검증, `R123` 공유 계정 기존 재무·지출 비침해 격리, `pre_cleanup`·`finally` 이중 자동 복구, 허용 4종 RPC 화이트리스트 및 `R127-REV-002` 반영) — [`docs/r128-simulation-payment-roundtrip-spec.md`](specs/r128-simulation-payment-roundtrip-spec.md)
  - [x] 사용자 확인 완료(2026-12-01, 모든 단계 `status=ok`): `main` push 후 workflow 수동 실행 1회 녹색(`step=payment_roundtrip status=ok`)·테스트 계정 총자산·포인트 변동 0원/0P(`128-8`)
  - [x] 후속(P4): `R128-REV-001` `finally` 정리 RPC 오류 로그, `R128-REV-002` 화이트리스트 테스트의 비리터럴 `.rpc(` 호출 탐지 보강 완료(`5848c68`, 2026-12-01). Step 2 리뷰 clean(Claude Opus, 2026-12-01).

### 2026-12-01 이관 (`R124` 완료)

- [x] R124. [완료 · 구현 `main` `b8e3eca`(결정 `ed2c846`) · 독립 리뷰 Gemini 4 Neon `740da7c`·P4 보완 `fde294e` · 사용자 확인 2026-12-01] 관리자 페이지 진입 후 설정 화면 프로필 사진이 깨지던 문제 — 공유 아이콘 캐시 Blob URL을 화면이 해제하지 않도록 수정(`topbar.tsx`·`profile-avatar-card.tsx`)
  - [x] 독립 리뷰: Gemini 4 Neon (`High`) — 차단 0건, P4 2건은 `fde294e`로 반영(2026-12-01)
  - [x] 사용자 확인: 배포 후 관리자 페이지 진입 → 설정 화면 아바타 정상 표시(2026-12-01)

### 2026-12-01 이관 (`R125` 완료)

- [x] R125. [Run `r125-gachanote-rename` 완료 · `main` 병합 `3395b91` · Step 3 전환 완료(사용자, 2026-12-01)] 앱 이름 변경 ChronoLedger → 가챠노트(GachaNote): 화면 이름·웹 주소 `gacha-note.pages.dev`·데스크톱 ID·딥링크·저장 키까지 변경, 개발 코드명은 유지 — [`docs/r125-gachanote-rename-spec.md`](specs/r125-gachanote-rename-spec.md)
  - [x] 사용자: 새 Cloudflare Pages 프로젝트 `gacha-note` 생성·환경 변수·push 배포(2026-12-01, `gachanote`는 선점돼 주소 변경)
  - [x] 옛 Cloudflare Pages 프로젝트 `chronoledger` 삭제(2026-12-01, `cf` CLI로 Git 연결 해제 → 배포 207개 삭제 → 프로젝트 삭제, Claude Opus 실행·사용자 승인)
  - [x] 사용자 확인: 명세 §4 Step 3 전환 절차 2~8(Supabase·Edge Function 재배포·푸시 구독 정리·새 주소 확인·데스크톱 0.5.0 재설치·Search Console·옛 설정 정리, 2026-12-01)

### 2026-12-01 이관 (`R122` 완료)

- [x] R122. [Run `r122-personal-gif-uploads` 완료 · `main` 병합 `dac4af6` · P4 보완 `058abfe` · Step 4 운영 적용·실기기 확인 완료(사용자, 2026-12-01) · 🐳] 개인 이미지 4종(프로필 아바타·커스텀 게임/캐릭터 아이콘·캘린더 로컬 배경) 애니메이션 GIF 원본 업로드 허용(최대 2MB, `user-icons` 버킷/DB 경로 확장, 공용 카탈로그는 정적 WebP 유지) — 같은 명세 §4
  - [x] 사용자 확인: 운영 적용·배포 후 프로필 아바타·구독 게임 아이콘·보유 캐릭터 아이콘 움직이는 GIF 업로드·표시 확인(사용자, 2026-12-01)
  - [x] 사용자 확인: 캘린더 배경 움직이는 GIF 업로드·새로고침 유지(사용자, 2026-12-01)
  - [x] `R122-REV-001`~`003` (P4) 프로필 아바타 옛 GIF 잔존 가능성 보완, `image-upscaler.ts` GIF 시그니처 검사 재사용, 도달 불가 `??` 경로 폴백 제거 — `main` 작업 트리 보완(2026-11-30)

### 2026-11-30 이관 (`R121` 완료)

- [x] R121. [Run `r121-settings-tauri-weekly-and-scrollbar` 완료 · `main` 병합 `310b17e` · Step 3 실기기 확인 완료(사용자, 2026-11-30)] 설정(`/dashboard/settings`) `[개인 / 알림]` 2탭 분할(`?tab=notifications`), Tauri 전용 시작 기본 해상도(`720p: 1280×720` / `900p: 1600×900` 기본), 주차별 리스트 지출 예정일(`DD(요일)`)·`[확정]` 모달 호출 및 연결 지출 모두 `CONFIRMED`인 일정 어둡게 표시, 캐릭터 가로 스크롤바 등 전역 캡슐 스크롤바 통일 — [`docs/r120-r122-ux-alerts-and-gif-spec.md`](specs/r120-r122-ux-alerts-and-gif-spec.md) §3

### 2026-11-30 추가 이관 (`R118` 마감)

- [x] R118. [Run `r118-payment-notification-popup` 완료 · `main` 병합 `df6af75` · 운영 DB 적용(2026-11-27) 및 배포·실화면 확인 완료(2026-11-29) · 🐳] 전날 결제 예정 요약 알림·알림 팝업·월간 리포트 차트·일별 누적 추이 — [`docs/archive/r118-payment-notification-report-popup-spec.md`](specs/r118-payment-notification-report-popup-spec.md)
  - [x] 운영 DB `MIGRATION_R118_EXPENSE_D1_SUMMARY.sql` 적용·확인 쿼리 검증 완료(사용자 확인, 2026-11-27)
  - [x] 사용자 확인: 배포(빌드 릴리스), 알림 팝업·월간 차트·누적 추이 화면 확인 완료(사용자 확인, 2026-11-29)

### 2026-11-30 일괄 이관 (`to-do.md` 완료 항목)

1. [x] **[Web/PWA MVP · callback 구현]** `.worktrees/phase1-setup`에서 PKCE callback과 provider 오류/취소, code 누락, 교환 실패 처리를 구현했다. Supabase URL 자동 세션 감지를 끄고 callback에서 code를 한 번만 교환하며 React Strict Mode에서도 완료되도록 수정했다. 관련 단위 테스트 5개 통과.
2. [x] Google provider 활성화와 `http://localhost:3000/auth/callback` Redirect URL 등록을 사용자 확인 및 성공한 실제 OAuth 왕복으로 검증했다. 키·비밀값은 문서에 기록하지 않았다.
3. [x] **[실환경 인증 · 브라우저]** localhost에서 Google OAuth, PKCE code 교환, 세션 저장 및 `/dashboard` 복귀를 확인했다.
5. [x] `/`는 `/auth`로 이동하고 로그인 UI를 단일화했다. dashboard 레이아웃에 인증 gate를 적용했으며 로그인 상태의 root 이동과 로그아웃 후 직접 `/dashboard` 접근이 `/auth`로 돌아오는 동작을 브라우저에서 확인했다. 데이터 접근 권한의 최종 집행은 SRS대로 RLS가 담당한다.
6. [x] Dashboard 예정 지출을 KST 현재 달 DATE 범위로 조회하며 `end_date` 우선 귀속과 다음 달 시작일 exclusive 조건을 적용했다. 실제 0원, 빈 결과, 누락 자산 행, 조회 오류를 테스트로 구분했다. 원격 Supabase 조회는 미실행이다.
7. [x] 가계부, 캘린더, 설정 기능을 Web/PWA MVP 조건에 맞춰 구현하고 승인 SRS 수용 기준별 테스트를 추적한다. (Phase 4, 5, 6, 10, 11, 12에서 100% 구현 및 단위 테스트 통과 완료)
8. [x] 기존 `phase1-setup` run은 Target SHA(`dda0cae`)와 후속 Phase 4 변경의 범위가 달라 review/test 증거 없이 종료했다. 상태를 `abandoned`로 기록하고 [종료 보고서](../artifacts/phase1-setup/iteration-01/human-report.md)를 보존했다. Tauri 검증은 Web/PWA MVP 이후로 둔다.
9. [x] `phase4-request-submission` run에서 Phase 4 기반 및 4.4 요청 제출 UI를 구현·검증해 `main`에 통합했다. Target `5f7cf557844f64d77e90eb67c09974bf6aab81a0`; 동일 SHA Reviewer clean, 원 run의 Vitest 21개/lint/build/Schema 통과, 통합 상태의 표준 `npm ci`, Vitest 21개, lint/build도 통과했다. 실제 Supabase/RLS/RPC는 미검증이고 sandbox는 unavailable이다. 산출물: [`artifacts/phase4-request-submission/`](../artifacts/phase4-request-submission).
10. [x] Gemini Phase 4 계획을 승인 스키마 재사용, 마이그레이션 및 상세 검증 케이스 중심으로 갱신한다. (Phase 2 및 Phase 4에서 DDL/RPC 적용 및 검증 완료)
11. [x] 버튼 무반응이 브라우저에서도 재현되는지 확인한다. (웹 브라우저에서 모든 버튼 정상 동작 확인 완료. Tauri 전용 점검은 데스크톱 통합 단계에서 웹뷰 로그를 수집해 진행 예정)
- [x] R13. 게임별 보유 캐릭터 체크(사용자 커스텀 아이콘 + 캐릭터별 메모), 게임별 성급·분류 축(`classification_schema`) 최적화, 게임별 최대 슬롯(`max_preset_slots`) 기반 캐릭터 조합 프리셋(미보유 캐릭터 명도 감쇠) 저장 기능 — 영문 명세서 [`docs/spec/R13_Character_Roster_and_Preset_Spec.md`](spec/R13_Character_Roster_and_Preset_Spec.md) 승인 완료 (`APPROVED`, 2026-11-09 `/dashboard/characters` 전용 페이지 분리 반영). Phase 13.1 DB/타입 구현(`4a21555e`, `334c642f`) 및 운영 DB 적용(R31) 완료함. Phase 13.2 관리자 카탈로그·분류 설정·캐릭터 요청 UI 구현(`688205e`) 완료함. Phase 13.3(Topbar `캐릭터` 메뉴·전용 `/dashboard/characters` 페이지 보유 캐릭터 로스터·커스텀 아이콘·조합 프리셋 빌더) 구현(`6b755aa`, 선행 결함 수정 `17945d9`) 완료함. Step 3 iteration-01 통합 리뷰(2026-11-09, P2 1건·P3 6건·P4 1건, 산출물 `b6cd7a0`) 완료함. iteration-02 수정(13.2-F1, `e07cc6a`) 및 재리뷰(지적 8건 해소, P4 서식 1건만 남음, 산출물 `0b8eb4d`) 완료함. `main` 병합 `1f5d43a` 완료함(병합 후 tsc·lint·Vitest 385개·`npm run build` 통과). 남은 확인: 브라우저 수동 확인(사용자), 비차단 후속 13.2-F2.
- [x] R39. [Run `r39-daily-notifications` 완료·`main` 병합 `9ae05f9`(2026-11-24, iteration-01 리뷰 P4 1건 비차단, 🐳 로컬 DB 업그레이드 2회·신규 `SCHEMA.sql`·`TESTS.sql` 42개 PASS, Vitest 960개 통과) · 운영 DB `MIGRATION_R39_DAILY_NOTIFICATIONS.sql` 수동 적용·확인 쿼리 완료(사용자, 2026-11-24) · **남음: 실브라우저 설정 카드·KST 09:00 알림 생성 확인(사용자)**] 일일 정기 알림 생성: `public.notification_settings` 테이블 + KST 09:00(`0 0 * * *` UTC) `pg_cron` `enqueue_daily_notifications()` 함수(관심 일정 시작 당일 `FAVORITE_START`, 관심 일정 종료 1일 전 `FAVORITE_END_D1`, 예정 지출 결제 예정일 1일 전 `EXPENSE_D1` 3종) + 설정 화면 알림 토글 카드 — 설계 [`docs/push-notification-research.md`](push-notification-research.md) §4.2·§5.2·§8·§9 (담당: Step 1 GPT Codex DB `▶ READY` → Step 2 Claude Sonnet UI `⏳ WAITING` → Step 3 Claude Opus 리뷰 `⏳ WAITING`)
- [x] R84. [Run `r84-feedback-and-inbox` 완료·`main` 병합 `660c3fc`(2026-11-19, iteration-03 독립 리뷰 clean, 🐳 로컬 DB 마이그레이션 2회·신규 `SCHEMA.sql`·`TESTS.sql` 40개 PASS, `main` Vitest 895개 통과) · 운영 DB `MIGRATION_R84_FEEDBACK_AND_NOTIFICATIONS.sql` 수동 적용·확인 쿼리 완료(사용자, 2026-11-19) · **남음: 실브라우저 확인(사용자)**] 기타 건의 요청 창구(`feedback_requests`: 기능 제안·오류 신고·기타, 첨부 없음) + `public.notifications` 테이블(본인 조회·`mark_notifications_read` RPC·30일 보관 `pg_cron` 정리)·앱 내 알림함(상단 벨 아이콘·읽지 않은 수 배지) + 관리자 건의 답변·요청 승인/반려 시 알림 행 원자적 생성 — 설계 [`docs/push-notification-research.md`](push-notification-research.md) §5.3·§8·§9
- [x] R96. [Run `r96-web-push` 완료·`main` 병합 `18d5f0c`(2026-11-24, iteration-02 리뷰 P3 1건·P4 2건 비차단, 🐳 로컬 DB 2회·신규 `SCHEMA.sql`·`TESTS.sql` 43개 PASS) · 운영 DB 마이그레이션 적용·확인 쿼리 완료(사용자, 2026-11-24) · 운영 배포 1~5단계·실기기 수신(`SENT`) 확인 완료(사용자, 2026-11-25) · 안드로이드 배지 흰 사각형 → 투명 배지 `badge-96.png` `main` 직접 수정(2026-11-25) · **남음(사용자): 배포 후 안드로이드 상태 표시줄 아이콘 재확인** · DB/Edge Function/SW 변경 → Opus/Argon 승격 조건] Web Push 외부 발송: VAPID 키·`public.push_subscriptions`(공용 기기 `endpoint` 소유자 교체·로그아웃 시 구독 해제)·4개 `SECURITY DEFINER` RPC(`upsert_push_subscription`·`delete_push_subscription`·`claim_pending_push_notifications`·`complete_push_notification_delivery`)·순수 Web Crypto(`crypto.subtle`) RFC 8291/8292 암호화 모듈 및 Edge Function `send-notifications`·예외 격리된 `pg_net` 웹훅·`public/sw.js` `push`/`notificationclick` 핸들러·iOS 홈 화면 추가 안내 — 확정 명세 [`docs/push-notification-research.md`](push-notification-research.md) §11 (담당: Step 1 GPT Codex / Gemini 4 Neon DB → Step 2 Gemini 4 Neon / Claude Opus Web Crypto·Edge Function·SW·UI → Step 3 Claude Opus 통합 리뷰)
- [x] R85. [Run `r85-schedule-times` 완료·`main` 병합 `6204346`(2026-11-21, iteration-01 리뷰 clean, 🐳 로컬 DB 업그레이드 2회·신규 `SCHEMA.sql`·`TESTS.sql` 41개 PASS, Vitest 950개 통과) · 운영 DB `MIGRATION_R85_SCHEDULE_TIMES.sql` 수동 적용·확인 쿼리 완료(사용자, 2026-11-21) · **남음: 실브라우저 확인(사용자)** · 후속 판단: 사용자 게임별 일정 모달 서버 초기화 시각 표시 · 설계 [`docs/r85-schedule-time-design.md`](specs/r85-schedule-time-design.md) §10] 일정 시간 단위 관리: `start_at`·`end_at TIMESTAMPTZ NULL`·예상 표시 + 게임별 서버 초기화 시각 `games.daily_reset_time` 구현 (DB/RPC → 공용 로직·UI → 통합 리뷰)
- [x] R102. [Run `r102-expense-presets` 완료·`main` 병합 `9ff2ae6`(2026-11-24, iteration-01 P2 1건 → iteration-02 `56e4ab8` clean, 🐳 R96+R102 로컬 DB 각 2회·`TESTS.sql` 44개 PASS) · 운영 DB 적용(R96 다음)·확인 쿼리 완료(사용자, 2026-11-24) · **남음(사용자): 실브라우저 확인**] 자주 쓰는 과금 프리셋 사용자 DB 저장(`public.user_expense_presets`, 계정당 최대 20개 상한 트리거·본인 CRUD RLS·계정 삭제 대기 차단·탈퇴 정리) 및 `ExpenseModal` 상단 칩 원클릭 적용·삭제·**`[프리셋 저장]`** 버튼 — 명세 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §3 (담당: Step 1 GPT Codex / Gemini 4 Neon DB → Step 2 Claude Sonnet / Gemini 4 Hydrogen UI → Step 3 Claude Opus 통합 리뷰)
- [x] R110. [명세·구현·리뷰 완료, `main` 병합 `a83503a`, 릴리스 `desktop-v0.2.0`·`0.2.1` 배포·자동 업데이트 실기기 확인 완료(2026-11-26) · 남음: 둥근 아이콘 `0.2.2` 태그 배포(사용자)] Tauri 데스크톱 앱 자동 업데이트: GitHub Releases `latest.json`·`tauri-plugin-updater`/`process`·태그 `desktop-vX.Y.Z` GitHub Actions 빌드·서명·시작 시 확인 배너 — 명세 [`docs/r110-desktop-auto-update-spec.md`](specs/r110-desktop-auto-update-spec.md)

### 2026-11-26 일괄 이관 (`to-do.md` 완료 항목, 원래 절 제목 유지)

#### Phase 0. SRS 및 설계 진입 게이트

- [x] 0.1 예정 취소/복구와 환불 상태 전이를 분리하고 물리 삭제 금지 정책 및 RPC 경로를 명세했다.
- [x] 0.2 앱 예상 적립식을 `floor(final_amount * rate / 100)`으로 정하고 공식 정산 비보장 및 수동 보정 정책을 명세했다.
- [x] 0.3 일정-게임 일치, 템플릿 소유권 및 게임 일치 검증 규칙을 명세하고 SQL 트리거 초안을 추가했다.
- [x] 0.4 만료 예정 지출과 온라인 강제 처리, 오프라인 캐시 읽기 선택을 명세했다.
- [x] 0.5 가입 시 초기 재무/지갑 기본값과 멱등 초기화 트리거 초안을 추가했다.
- [x] 0.6 SRS 작성·사용자 승인 및 SQL 실행 검증 완료. 설계 단계 진입을 승인한다.
  - 참고: [SRS 초안](spec/SRS.md), [이전 준비도 검토](archive/srs-readiness-review.md), [차단 항목 설명](archive/planning-blockers.md), [결정안 검토](archive/resolved-blockers-review.md). 검토 기록은 당시 상태의 이력이며 최신 기준은 SRS/결정 보완이다.
  - 현황: SRS 검토와 사용자 승인은 완료됐다. 사용자가 확인한 전용 테스트 프로젝트의 스키마 메타데이터를 대조했고, 승인한 `user-icons` 버킷(private, 102,400 bytes, `image/webp`) 설정도 검증했다. 사용자는 [`sql/TESTS.sql`](../sql/TESTS.sql)을 `ON_ERROR_STOP=1`로 실행해 `PASS: all smoke-test fixtures and mutations rolled back` 최종 메시지를 확인했다. 따라서 스크립트의 선행 스모크 검증이 오류 없이 완료되고 테스트 변경이 롤백된 것으로 판정한다. Phase 0 게이트를 통과해 설계 단계 진입을 승인한다. 이 스모크 테스트는 전체 SRS 수용 기준을 모두 망라하지 않으므로 상세 케이스는 설계/테스트 계획에서 추적한다. 전체 DDL은 재실행하지 않는다.

#### R41~R44 게스트 일정 열람 및 UI 밀도 개편

- [x] 비로그인 사용자의 게스트 대시보드·게임 일정 열람 경로를 추가함.
- [x] 게스트에게 공식 일정만 제공하고 로그인 안내를 표시함.
- [x] 게임 일정 모달에 ON AIR 영역 및 VERSION 아코디언 트리를 추가함.
- [x] 소비 화면에 게스트 로그인 안내 빈 상태를 추가함.
- [x] [사용자 수동 검증 완료 2026-11-26] 실제 배포 환경의 anon RLS, 스크린리더, OAuth 왕복을 수동 검증함.

#### 상세 설계 문서

- [x] 승인 SRS/SPEC/SCHEMA를 런타임 경계, 데이터 책임, RPC 계약, 주요 흐름, 보안, 오류 및 검증 추적으로 연결하는 [상세 설계](detailed-design.md) 초안을 작성했다.
- [x] 모바일·데스크톱 앱의 구체 릴리스 버전 번호와 시점/구성은 미결정으로 유지한다. 기존 결정인 Android PWA + Windows Tauri v2, 단일 Next.js 코드베이스/Tauri 정적 export, Web/PWA 우선 순서는 그대로 유지한다. **Netlify 배포 시 Web/Desktop 이중 빌드 분리는 하지 않고 단일 정적 export를 유지하기로 결정했다.**
- [x] 상세 설계 항목 반영 (게임 구독 및 아이콘 연동, IndexedDB 캐시 등 Phase 4/12 구현 완료): 게임 구독 해제 시 사용자 커스텀 아이콘 연동 삭제 및 관리 구현 완료(Phase 4, Phase 10), 브라우저 로컬 저장소(IndexedDB) 기반 커스텀 자산 보관 및 동기화 구현 완료(Phase 12.3). 백그라운드 Storage 정리 워커의 재시도 보강 및 실기기 접근성 점검은 릴리스 검증(Phase 7.4)에서 계속 추적.

#### 설계 자료 검토 및 협업 파이프라인

- [x] 파이프라인 v2 및 5대 AI 모델 협업 체계 확립 완료 (2026-10-19):
  - `Gemini 4 Argon`(주축 Orchestrator & Architect), `GPT Codex`(Core Logic & Test Maker), `Claude Opus 5.5`(Reviewer & Complex Maker), `GitHub Copilot`(General Maker & Fallback Hub), `Gemini 3.8 Flash`(Fast UI Maker & Subagent) 5대 모델 역할 분배 및 토큰 소진 시 대체(Fallback) 체인을 [`docs/handoff.md`](handoff.md) 및 [`.agents/skills/`](../.agents/skills)에 정식 반영 완료.
  - `"인수인계 문서를 확인해"` 명령어 기반 자동 과제 실행(`Active Dispatch Queue`), 미커밋 강제 중단 자동 복구, 토큰 부족 시 비상 인계(`⚠️ HANDOVER_NEEDED` 및 `중단 체크포인트`) 프로토콜 구축 완료.
- [x] UI 디자인 시트와 한국어 HTML 목업을 SRS와 대조하고 아키텍처/구현 체크리스트에 참조를 추가했다.
- [x] VS Code GitHub Copilot 저장소 지침과 Maker/Reviewer 프로필을 추가하고 사용자 안내를 연결했다. 기존 `.github/agents/*.agent.md` 파일은 Antigravity 전환 실험 시 `.bak`으로 보존했다.
- [x] Antigravity용 `.agents/rules/language.md` 및 `.agents/skills/` (`handoff`, `chronoledger-orchestrator`, `chronoledger-maker`, `chronoledger-reviewer`) 구성을 완료하고 5대 AI 모델 자동 위임/대체 체인과 연동했다.
- [x] Claude Code 및 범용 에이전트 자동 인식 체계 구축 및 구버전 경로 최신화 완료 (2026-10-28):
  - Claude Code 전용 루트 지침 [`CLAUDE.md`](../CLAUDE.md) 신규 생성 (`@.agents/rules/*.md` 링크 임포트, Claude Pro Opus / Sonnet 역할 및 세부 운용 기준, `"인수인계 문서를 확인해"` 자동 실행 프로토콜, 프로젝트 권위 경로 안내).
  - 범용 에이전트 전용 루트 지침 [`AGENTS.md`](../AGENTS.md) 신규 생성 (GPT Codex, OpenCode 자동 인식, 5대 AI 모델 역할 분배표, Claude Pro Opus/Sonnet 세부 역할 및 5단계 실행 프로토콜 안내).
  - 지침 파일 내 구버전 경로 일괄 최신화 (`.github/copilot-instructions.md`, `.agents/skills/chronoledger-orchestrator/SKILL.md`, `.agents/skills/chronoledger-maker/SKILL.md`, `.agents/skills/chronoledger-reviewer/SKILL.md` 내 `md/` 참조를 `.agents/rules/`, `docs/spec/`, `sql/`, `docs/design-previews/`, `docs/archive/`로 변경).
- [x] 실제 변경 커밋이 존재할 때 같은 Base/Target SHA를 사용해 Reviewer를 실행하고, 결과를 review JSON 스키마로 검증한다. Reviewer 권한 제한과 run 아티팩트 기록 절차도 확인한다. (`완료` - `require-main-run-sha` 및 `12.15-F2` 등 다수 Run 검증 완료)
- [x] 대시보드·지출·통계 반응형 시안을 만들고 주요 화면 구성과 반응형 동작을 브라우저에서 검증한다. 사용자는 대시보드 그래프 제외, 데스크톱 표/모바일 그룹 카드, 아이콘 전체 표시, 월별 세로 막대/분류별 가로 막대를 결정했다.
- [x] 시안 검토 후 글자 크기, 쿨 뉴트럴 라이트 팔레트/대비, 기존 다크 팔레트, 그림자, 빈 상태와 보조 피드백 문체를 확정해 UI 디자인 시트·상세 설계에 기록했다.
- [x] A2z 제작자 페이지의 SIL OFL 1.1 및 눈누의 상업 사용/수정/재배포 허용 안내를 확인했다. 재배포 시 저작권 고지와 OFL 전문이 필요하며, 폰트 자체 단독 판매는 허용되지 않는다.
- [x] A2Z의 내장 저작권 표기와 SIL OFL 1.1을 확인하고 9개 WOFF2 굵기를 시안 및 웹 앱에서 자체 호스팅한다. 두 배포 위치에 OFL 전문을 동봉한다.
- [x] 업데이트된 시안을 양 테마와 390/900/1280px에서 재검증해 가로 넘침과 주요 반응형 패널 위치를 확인했다.
- [x] [사용자 수동 검증 완료 2026-11-26] 제품 UI 구현 시 키보드/스크린리더와 컴포넌트별 대비를 점검한다.
  - 진행: 로그인 폼의 이름·제목 구조·키보드 초점·44px 입력/48px 버튼 및 주요 텍스트/초점 대비를 확인했다. dashboard 접근성 상태는 코드 수준으로 보완했고, Phase 12.32에서 관리자/게임 요청 모달 설명·통계 기간 이름·관리자 권한 오류 시맨틱을 테스트했다.
  - 남음: 실제 NVDA/VoiceOver 실행, 인증된 dashboard 동작 점검, 이후 구현될 화면의 접근성/대비 검증.
- [x] 배포 플랫폼 다각화 재평가 및 리스크 식별 완료 (2026-10-13): Netlify 무료 플랜의 빌드 시간(월 300분) 및 대역폭(월 100GB) 소진 시 신규 배포 차단 및 사이트 자동 정지(Hard Limit) 리스크를 식별하고, 플랫폼별 적합도 비교 평가(1위 Cloudflare Pages, 2위 Vercel, 3위 Netlify, 4위 GitHub Pages)를 [`Netlify_Web_Architecture_Proposal.md`](archive/Netlify_Web_Architecture_Proposal.md)에 반영했다.
- [x] [사용자 수동 검증 완료 2026-11-26] 배포 플랫폼 이관 및 최적화 검증 (Cloudflare Pages + Supabase pg_cron 권장안):
  - [x] **Cloudflare Pages 호스팅 환경 구성**: [`.nvmrc`](../.nvmrc) (Node.js 20 LTS), [`public/_headers`](../public/_headers) (불변 캐싱 및 보안 헤더), [`public/_redirects`](../public/_redirects) 설정 완료.
  - [x] **백그라운드 스케줄러 분리 이관 준비**: 5분 주기 탈퇴 워커를 Supabase PostgreSQL 내부 완결 원자적 함수(`purge_expired_account_deletion_requests`) 및 `pg_cron` 스케줄러로 이관하는 마이그레이션 스크립트([`sql/MIGRATION_PG_CRON.sql`](../sql/MIGRATION_PG_CRON.sql)) 작성 완료.
  - [x] **탈퇴 API Supabase RPC 완전 통합**: Netlify Functions 호출(`fetch`)을 제거하고 `request_account_deletion`, `get_account_deletion_status` `SECURITY DEFINER` RPC 함수로 프론트엔드 직접 연동 완료 ([`src/lib/account-deletion.ts`](../src/lib/account-deletion.ts)).
  - [x] [사용자 수동 검증 완료 2026-11-26] **웹 정적 호스팅 이관 검증**: Cloudflare Pages에 Next.js 정적 export(`out/`) 배포 설정, 도메인 연결, `/auth/callback` Google OAuth 왕복 및 PWA 자산 라우팅을 실제 배포 환경에서 검증한다. 저장소 코드 검증만으로 배포·도메인·OAuth 성공을 완료 처리하지 않는다.
- [x] ~~(폐기/대안) Netlify 후보 유지 시 점검 사항:~~ (Cloudflare Pages 공식 채택으로 제외)
  - Cloudflare Pages + Supabase pg_cron으로 배포 환경이 공식 확정되어 Netlify 관련 점검 사항은 폐기 및 제외 처리함. (Supabase OAuth Redirect URLs 원격 등록 이력 보존 완료).

#### 문서 정리

- [x] 오래된 기획 검토 문서를 참조 상태와 최신 기준 문서에 따라 정리
  - 삭제: `md/fix-proposals.md`, `md/revisions_and_decisions_review.md` (구식 Gemini.sql/Downloads 기준, 활성 문서 참조 없음)
  - 보존: 현재 체크리스트/인수인계에서 참조하는 SRS 준비도 및 차단 항목 검토 이력
- [x] SKILL에서 지정한 개발 운영 문서를 `docs/`로 이동하고 문서 링크를 갱신
  - 완료 파일: `docs/architecture.md`, `docs/handoff.md`, `docs/to-do.md`, `docs/known-pitfalls.md`, `docs/progress.md`, `docs/changelog.md`
  - 기획 기준 문서는 `docs/spec/`으로 이관하고, SQL은 `sql/`로 분리하여 `md/` 폴더 완전 정리 완료
- [x] 중구난방으로 파편화된 프로젝트 전체 문서 체계 전면 통합 및 정리
  - **불필요/중복 파일 삭제 (4종)**: `docs/develop_task_backlog.md`(Phase 12에 흡수 완료), `docs/to-do_Gemini.md`(과거 보존본), `md/agent_rules.md`(중복), `md/SKILL.md`(구버전) 영구 삭제
  - **비(非)문서 파일 전용 디렉터리 분리**:
    - `md/*.sql` (15종: SCHEMA, MIGRATION_*, TESTS, SEED 등) -> `sql/`로 이관하여 문서와 코드/DB 스크립트 격리
    - `docs/*.html` (8종: 디자인 프리뷰, 아이콘 목업) -> `docs/design-previews/`로 이동하여 `docs/` 루트 정리
  - **기획 기준 문서 일원화**: `md/SRS.md`, `md/SPEC.md`, `md/revisions_and_decisions.md`, `md/ChronoLedger_UI_Design_Sheet.md`, `docs/design-topbar-spec.md` -> `docs/spec/`으로 이관하고 `md/` 폴더 완전 삭제
  - **과거 검토/구버전 계획 문서 아카이빙 (14종)**: `docs/archive/` 생성 후 1회성 마일스톤 리뷰, 차단 항목 검토, 구버전 계획서(v1/v2) 등 이관 보존
  - **AI 협업 가이드 단일화**: 파편화된 4개 협업 문서(`ai-collaboration-usage.md`, `ChronoLedger_collaboration_guide.md`, `ChronoLedger_multi_agent_pipeline_v2.md`, `ChronoLedger_pipeline_auto.md`)를 5대 모델 파이프라인 최신 규약에 맞추어 `docs/collaboration-guide.md`로 단일 통합하고 구버전 문서는 아카이브 이관
  - **최종 `docs/` 최상위 구조 (8대 핵심 운영 문서)**: `architecture.md`, `changelog.md`, `collaboration-guide.md`, `detailed-design.md`, `handoff.md`, `known-pitfalls.md`, `progress.md`, `to-do.md`
- [x] 멀티 에이전트 협업 아키텍처 검토 의견을 별도 문서로 작성
  - 결과: `md/multi_agent_collaboration_architecture_review.md` (§8에 최종 보완안 재검토 추가)
  - 검토만 완료했으며 파이프라인 채택이나 구현은 결정하지 않음
- [x] 협업 산출물 Schema, 저장 규칙, 보고서 템플릿 및 안전한 worktree 생성 스크립트 추가
  - 결과: `artifacts/`, `scripts/collaboration/New-CollaborationRun.ps1`
  - 정적 확인: JSON 문법, PowerShell 구문, 상대 Markdown 링크 통과
  - 현재 실행 환경은 깨끗하지 않고 Docker가 없어 실제 run/샌드박스 검증은 보류
- [x] 초보 개발자용 AI 협업 사용 안내 작성 (`docs/ai-collaboration-usage.md`)
- [x] VS Code GitHub Copilot 저장소 지침 및 Maker/Reviewer custom agent 프로필 추가 (`.github/`)
- [x] UI 디자인 시트/목업과 Netlify 배포 제안 검토 결과를 진행 문서에 기록
- [x] 최소 사용자 개입을 위한 ChronoLedger Orchestrator 프로필과 초보자 가이드 추가
  - Local harness에서 Maker/Reviewer 하위 에이전트 위임, 필수 사용자 승인 지점 및 Gemini 외부 전송 게이트를 정의했다.
- [x] 협업 리뷰/테스트 JSON용 Schema validator 추가
- [x] ~~VS Code Local harness에서 Orchestrator, Maker, Reviewer 인식 및 동일-SHA 전체 run 통합 검증~~ (대체됨/불필요)
  - 현황: Antigravity 5대 모델 파이프라인(Argon, Codex, Opus, Copilot, Flash) 및 서브에이전트 시스템이 완전히 정착되어 VS Code Local harness 전용 통합 검증은 불필요해져 Antigravity 통합 협업 체계로 대체 완료.
- [x] Netlify와 두 빌드 타깃 제안에 대한 사용자 결정
  - 결정: **현재는 Web/Desktop 이중 빌드로 분리하지 않고 단일 정적 빌드(`output: 'export'`)를 유지한다.**
  - 이유: 앱 특성상 SSR/SEO 필요성이 낮고, 복잡한 서버 로직은 Netlify Functions로, 보안은 Supabase RLS로 이미 해결되어 단일 빌드로 요구사항을 모두 충족한다. 관리 포인트(환경 변수, 빌드 설정, 테스트)가 두 배로 늘어나는 비용 대비 이득이 적다. 추후 웹에 서버 전용 기능(SSR, 쿠키 세션 등)이 필수가 되거나 정적 빌드 배포에 한계가 명확히 확인될 경우에만 환경 변수 분기 방식으로 재검토한다.
- [x] 깨끗한 커밋 상태에서 run 생성 스크립트를 검증하고 생성된 전용 worktree/manifest가 일치하는지 확인
  - 검증: Phase 5·6·7 run을 깨끗한 `main`에서 `New-CollaborationRun.ps1`로 생성했고, worktree 경로·브랜치·`base_sha`가 manifest와 일치했다.
  - 후속 발견: 스크립트가 만든 `artifacts/<run>/run.json`이 `main`에 미추적 상태로 남아 새 worktree에서 보이지 않았다. Phase 5~7에서는 Orchestrator가 manifest를 `main`에 커밋한 뒤 worktree에 병합하는 수동 절차로 우회했다.
- [x] `New-CollaborationRun.ps1`이 manifest를 커밋·전파하도록 개선
  - 변경: manifest와 `iteration-01/README.md`를 새 worktree 안에 생성하고 `collab/<RunId>` 브랜치의 첫 커밋으로 남긴다. 메인 작업 폴더는 건드리지 않으며 `base_sha`는 기준 커밋 그대로다. 기준 커밋에 같은 run 아티팩트가 이미 있으면 중단하고, 커밋 실패 시 worktree를 보존한 채 오류를 알린다.
  - 검증: 임시 run(`script-selftest`)으로 메인 clean 유지, worktree clean, manifest 첫 커밋, `run.schema.json` 검증 통과를 확인한 뒤 임시 worktree/브랜치를 삭제했다. 구문 오류 0건. Orchestrator 스킬 4단계와 사용 안내를 갱신했다.
- [x] ~~Gemini Code Assist/Spark가 같은 run 아티팩트와 커밋을 읽고 쓸 수 있는지 수동 연결 확인~~ (취소)
  - 현황: Antigravity(AGY) 도입으로 인해 다중 에이전트(Orchestrator, Maker, Reviewer) 파이프라인이 자동화되었으므로 개별 수동 연결 확인은 불필요해짐.
- [x] Gemini Reviewer 제한 PoC 구현 및 오프라인 회귀 테스트
  - 단일 run/SHA 고정, 외부 전송 전 전체 diff의 인터랙티브 승인, 기존 리뷰 JSON Schema 검증 및 결과 no-overwrite 저장을 구현했다. `scripts/collaboration`의 오프라인 테스트 12개 통과.
- [x] Phase 4.4 변경에 대해 [Gemini 수동 리뷰 패킷](archive/Gemini_phase4_manual_review.md)과 exact Target diff를 Gemini에 직접 제공하고 결과를 기존 Copilot 리뷰와 분리해 기록했다. Gemini 판정은 `clean`/발견 없음이며, 실제 Supabase RLS·관리자 RPC 원자성은 미검증이다. API 호출은 하지 않았다.
- [x] ~~Gemini Reviewer PoC 외부 API 사용 및 도입 여부 결정~~ (대체됨)
  - 현황: Antigravity 시스템 내장 서브에이전트(chronoledger-reviewer)로 리뷰 과정이 성공적으로 대체되어 기존 수동 PoC 및 단일 API 스크립트 도입은 폐기함.

#### Phase 8 & 9. UI/UX 폴리싱 및 추가 피드백 구현

- [x] A2Z 전역 폰트(자체 호스팅 9 weight, OFL), dark/Cool Neutral Light 토큰, 테마 토글, 컴포넌트·빈 상태·반응형(900/1280) 다듬기
- [x] [사용자 수동 검증 완료 2026-11-26] 실브라우저 390/900/1280 시각·대비·라이트 테마 검증
- [x] 캘린더 타일 레이아웃: 일정 시작일에만 버전 태그 표시(PICKUP과 겹칠 경우 VERSION 위, PICKUP 아래). 게임 아이콘과 메모 도트는 우측 정렬.
- [x] 캘린더 월 전환 애니메이션 추가
- [x] 닉네임 변경 후 새로고침(F5) 없이 즉각 반영
- [x] 대시보드 예상 지출 UI 개선: 막대 우측 하단에 남은 금액 대신 실제 예상 지출액을 표시
- [x] 지출 내역 되돌리기(CANCELLED -> PLANNED) 기능 및 취소된 지출 홈 화면 숨김 처리
- [x] 예정 지출 모달: 결제 확정 외에 "예정 지출로 등록" 버튼 추가하여 총 자산 즉시 차감 방지
- [x] 카테고리 축약(식비, 교통, 생활) 및 소비 페이지 그래프 퍼센트(%) 표시

#### Phase 7. Web/PWA 통합, 안정화 및 릴리스 검증

- [x] 7.1 게임 버전/픽업 패스 일정 안전 동기화 검증
  - 대상 파일: `md/SCHEMA.sql` (트리거 검증)
  - 작업: 관리자가 버전 또는 픽업 일정의 시작일·종료일을 변경했을 때 DB 트리거 동작 확인
  - verify: 2026-10-12 `md/TESTS.sql`의 SCH-01 및 SCH-02 시나리오 psql 실행에서 관리자의 일정 날짜 변경 시 연결된 `PLANNED` 지출의 시작일·종료일·예정일만 동기화되고 `CONFIRMED`/`CANCELLED` 지출 및 날짜 외 컬럼은 완벽히 보존됨을 검증했다.
- [x] 7.2 두 달에 걸치는 픽업 일정의 예산 이월/차감 연동 및 만료 모달
  - 대상 파일: `src/components/expense/overdue-planned-modal.tsx`, `src/lib/budget-calculations.ts`
  - 작업: 미결제 항목은 종료일 속한 달의 예산으로 배정, 이전 달 결제 시 익월 예정액에서 자동 차감 및 만료 처리 구현
  - verify: 10/25~11/12 픽업 지출을 10월에 결제했을 때 11월 총 예상 소비액이 즉시 줄어드는지 확인
- [x] 7.3 PWA 매니페스트, Service Worker(앱 셸 + 사용자별 읽기 API 캐시) 및 오프라인 방어 배너
  - 대상 파일: `public/manifest.json`, `public/sw.js`, `src/components/pwa/service-worker-register.tsx`, `src/components/ui/offline-banner.tsx`
  - 작업: PWA 홈 화면 추가 설정, 앱 셸 캐시, 인증 세션의 읽기 API(Supabase REST GET) 캐시 조회, 오프라인 시 쓰기 비활성화(버튼 + 핸들러 가드)
  - 완료: manifest(`id`, 분리된 maskable 아이콘), `sw.js`(앱 셸 + Supabase `/rest/v1/` GET을 JWT `sub`별 키로 저장, 익명·만료 토큰·비-GET·타 출처 미개입), 로그아웃/세션 없음 시 `caches` 전체 삭제, 쓰기 가드. SW 로직은 `sw.test.ts`로 단위 검증.
  - 제한: 오프라인 조회는 온라인에서 한 번 이상 본 요청에 한한다. 만료된 토큰으로는 캐시를 제공하지 않으므로 세션 만료 후 오프라인 조회는 막힌다.
  - verify(7.4에서 실기 확인): 실제 브라우저에서 SW 등록·오프라인 셸/데이터 조회, 로그아웃 후 캐시 삭제
  - 후속(완료): 정식 브랜드 아이콘 1A(C-Chrono + 메모 도트) 확정 및 에셋 교체 완료 (`public/icons/icon-{512,192,180,maskable-512}.png`).
- [x] [사용자 수동 검증 완료 2026-11-26] 7.4 Web/PWA MVP 회귀 및 배포 빌드 검증
  - 대상 파일: Next.js 앱 및 Web/PWA 테스트 설정
  - 작업: 승인 SRS 수용 기준과 모바일 주요 흐름을 점검하고 정적 export 산출물을 배포 환경에서 검증
  - verify: 브라우저 빌드/테스트 통과, Android PWA 설치·인증 세션·오프라인 읽기와 쓰기 차단 확인

#### Phase 13: 게임별 보유 캐릭터 및 조합 프리셋 (R13)

- [x] 13.1 R13 캐릭터·프리셋 DB 스키마, 마이그레이션(MIGRATION_R13_CHARACTERS_AND_PRESETS.sql), SQL 스모크 테스트 및 TypeScript 타입 구현 (완료 - `4a21555e`, PostgreSQL 17 로컬 stub DB에서 migration 2회 및 전체 TESTS.sql 통과; tsc/lint/Vitest 통과)
- [x] 13.2 관리자 게임별 성급/분류 축/최대 프리셋 슬롯 설정, 캐릭터 관리 탭, 캐릭터 추가/수정 요청 및 승인/반려 UI 구현 (구현 `688205e`, 결함 수정 `17945d9`. iteration-01 리뷰에서 P2 1건·P3 6건 지적 — iteration-02 수정 진행 예정)
  - [x] 13.2-F1 iteration-01 지적 수정 (완료 - `e07cc6a`, tsc/lint/Vitest 385개 통과, 빌드·수동 확인 미수행): 캐릭터 요청 아이콘 미리보기·관리자 아이콘 교체 및 `p_default_icon_url` 전달(R13UI-01, P2), 요청 빈 분류 값 제거·UPDATE 대상 검증(R13UI-02), UPDATE 대상 프리필(R13UI-03), 분류 축 행 안정 key(R13UI-04), 캐릭터 삭제 확인 다이얼로그(R13UI-05), §7.3.4 옵션 제거 사용량 경고(R13UI-06), Phase 13.2 단위 테스트(R13UI-07), 캐릭터 아이콘 필수 검증(R13UI-08) (담당: Claude Sonnet)
  - [x] 13.2-F2 (2026-11-19 완료) `normalizeClassificationSchema` 중복 통합 확인(`character-utils.ts` 단일 정의), `docs/spec/R13_Character_Roster_and_Preset_Spec.md` §2.4/§7.2 `signed URL` 표현을 Object URL 방식으로 보정, P4 서식 3곳 정리 확인함.
  - [x] 13.2-F3 (2026-11-19 완료) `vitest.config.ts` exclude에 `.claude/worktrees/**` 추가함(루트 `npx vitest run` 시 69파일만 실행됨 확인).
- [x] 13.3 상단 내비게이션(`Topbar` `캐릭터` 메뉴) 및 전용 캐릭터·프리셋 페이지(`/dashboard/characters`: 구독 게임 선택 바, 보유 캐릭터 체크·커스텀 아이콘·메모 및 조합 프리셋 빌더·미보유 명도 감쇠) 구현 (완료 - `6b755aa`, tsc 0건·lint 통과·Vitest 48파일 364개 통과. 정적 export 빌드·브라우저 수동 확인은 미수행)
- [x] 13.4 캐릭터 메모 UI 제거, 컴팩트 아이콘 타일 그리드, 즐겨찾기(`is_favorite`) 금색 테두리 및 최상단 노출, 게임별 최대 돌파(`games.max_breakthrough`, `0~12`) 및 보유 캐릭터 아이콘 좌하단 `n★` 배지·클릭 설정 모달 구현 (R43, DB/Types `ba49f13` + UI `8ff4f42`; Vitest 48파일/396개 통과, `main` 병합 `ce4bed2`)

#### 향후 / 진행 로드맵 (Active & Planned Roadmap)

- [x] R1. 모바일 화면 UI 오버플로우(수동 보정 내역 모달, 관리자 페이지네이션, 소비 페이지 픽업 과금 분석 카드) 해결 (`완료` - Gemini 3.8 Flash 완료)
- [x] R2. 구글 플레이 포인트 적립 누락 버그 해결 및 이벤트 부스트 수식(`1,000원당 n포인트 = 0.1% × n배 고정`) 재설계 (`완료` - 커밋 `7307b99`, Gemini 4 Argon 리뷰 완료)
  - 지출 등록 및 결제 계산 모듈(`src/lib/payment-calculations.ts`)에서 구글 플레이 포인트 적립식 보정 및 단위 테스트 작성
- [x] R3. 게임별 상시 메모 기능 추가 (`/dashboard/games` 내 구독 게임 카드 연동, `user_games.memo` 컬럼 확장) (`완료` - 커밋 `53fbd26`, `d75310d`, Gemini 4 Argon 리뷰 완료)
- [x] R4. 모바일 캘린더 배경 커스터마이징 UI 화면 이탈 해결 및 모바일 버전 배경 리사이징 기준 최적화 (`완료` - 커밋 `f272bfd`, Claude Opus)
- [x] R5. Supabase SQL Editor용 SQL 문서(sql/*.sql) 분류 및 통합·정리 (`완료` - 커밋 `cee2b76`, Claude Opus)
- [x] R6. 공식 일정 보기에서 "/" 입력 시 자동 줄바꿈 표시 (`완료` - Gemini 3.8 Flash 완료)
- [x] R7. 모바일 PWA 설치 시 홈 화면 아이콘 표시 이름(short_name) 'ChroLog' 단축 적용 (`완료` - Gemini 3.8 Flash 완료)
- [x] R8. 모바일 대시보드(/dashboard) 선택일 상세 드로어 오픈 시 스마트폰 내장 뒤로 가기 연동 (페이지 이탈 방지) (`완료` - 커밋 `f272bfd`, Claude Opus)
- [x] R9. 소비 페이지(/dashboard/expenses) 카테고리별 지출 비중 클릭 시 카드 내부 하단에 해당 카테고리 확정 지출 내역 펼침 표시 (`완료` - 커밋 `dd01401`, Claude Sonnet)
- [x] R10. 대시보드 홈(/dashboard) 선택일 게임 일정 표시 조건(start_date/end_date 일치, VERSION은 end_date 제외) 및 전체 진행 일정 토글 + 정렬(start_date 내림차순, 동일 시작일 end_date 오름차순) 변경 (`완료` - 커밋 `335e517`, Claude Sonnet, Claude Opus 통합 리뷰 완료)
- [x] R11. 소비 페이지 게임 픽업별 과금 분석을 게임별 과금 분석으로 변경 및 지출 모달 내 픽업 배너 연결 제거(버전 일정/패스 유예는 유지) (`완료` - 커밋 `e9a7017`, Claude Sonnet, Claude Opus 통합 리뷰 완료)
- [x] R12. AI 전용 지침 문서(CLAUDE.md, AGENTS.md, .agents/**, .github/**) 영문화 및 한국어 원본(*-ko.md) docs/archive/agent-rules-ko/ 분리 보관 (`완료` - 커밋 `de71051`, Gemini 3.8 Flash 완료)
- [x] R14. 지출 모달(`expense-modal.tsx`) 수정·결제 시 기존 사용자 메모(`editingExpense.memo`)가 이벤트 태그로 덮어써지는 기존 결함 보정 (`mergeEventMemo(null, ...)` → 기존 메모 보존, 단위 테스트 추가) 및 잔여 주석 정리 (`완료` - 커밋 `d5522dc`, Claude Sonnet, Gemini 4 Argon 통합 리뷰 완료)
- [x] R15. 구독 템플릿 동기화 및 중지 시 PLANNED 삭제 개편 (`Phase 12.24`, GPT Codex, 커밋 `1bb175b`)
- [x] R16. 관리자/게임 모달 정비, 아이콘 자체 WebP Data URL 저장, 비공식 일정 분류 및 설정 토글 (`Phase 12.25`, GitHub Copilot, 커밋 `3c20e70`)
- [x] R17. 소비 차트 Y축 아이콘·포커스 테두리·모바일 툴팁 교정, 월별 통계 드롭다운, 활성 구독 총액, 예산 경고 배지 (`Phase 12.26`, Claude Sonnet 담당)
- [x] R18. [P1 보안] `public.users` 본인 UPDATE 정책으로 `role`을 `admin`으로 자기 승격 가능 → `role` 변경 차단 마이그레이션(트리거 또는 컬럼 단위 GRANT) + `TESTS.sql` 단언 추가, 운영 DB 즉시 적용 (Claude Opus) (`완료` - 커밋 `361fbbc`, 운영 DB 적용 완료 2026-11-02 사용자 확인)
- [x] R19. [P2] MONTHLY_DAY 중복 `PLANNED` 정리가 RLS로 무동작 → `MIGRATION_MONTHLY_PLANNED_DEDUPE.sql` 백필과 소유권 검증 RPC로 전환, 클라이언트 `.delete()` 제거 (Phase 12.28, GPT Codex, 커밋 `bdb064c`; 로컬 PG 신규 설치·마이그레이션 재실행·TESTS 통과)
- [x] R20. [P3] 비공식 일정을 `VERSION_PASS` 회차 생성·지출 모달 버전 연결에서 항상 제외(토글과 무관, 2026-11-02 사용자 결정) (Phase 12.28, GPT Codex, 커밋 `bdb064c`; 컬럼 미적용 DB 공식 폴백 테스트 통과)
- [x] R21. [P3] `sql/README.md` B표에 `MIGRATION_TEMPLATE_PAUSE_DELETE_PLANNED.sql`(파괴적 정리) 확인 쿼리·주의 문구 추가
- [x] R22. [P3] `game-select-modal.tsx` `fetchGames`를 `user?.id` 의존으로 변경, 대시보드 `loadSchedulePreference` 실패 시 공식 일정만 표시로 폴백 (Claude Sonnet) (`완료` - 커밋 `b820a4e`, Claude Opus 대체 수행)
- [x] R23. 운영 Supabase에 `MIGRATION_USERS_ROLE_GUARD.sql`(R18)·`MIGRATION_MONTHLY_PLANNED_DEDUPE.sql`(R19) 적용 (`완료` - 2026-11-02 사용자 실행 확인)
- [x] R24. `main` 직접 실행의 Base SHA를 Dispatch Queue에 등록 즉시 기록하고 Target SHA를 Maker 커밋 후 기록하도록 Orchestrator 스킬에 명시한다. `run.schema.json`은 확장하지 않고 가짜 `branch`/`worktree_path` manifest를 만들지 않는다. iteration-01 리뷰에서 발견한 Run README 경로 문자열의 제어문자 손상(P3)을 수정하고 같은 Base SHA부터 새 Target SHA까지 재리뷰해야 완료 처리한다 (`완료` - 커밋 `83d2e18`, `42e52c6`, `5bd515e`; Gemini 4 Argon iteration-02 재리뷰 PASS 및 `main` 병합 완료)
- [x] R25. 메모 입력란(사이드바·게임·지출 상세·일정 요청) Tab 키를 `\t` 입력으로 동작시키고 Shift+Tab은 포커스 이동 유지, 게임 일정 메모 표시를 `whitespace-pre-wrap`으로 변경 (`Phase 12.30`, Claude Sonnet)
- [x] R26. 소비 페이지 막대 차트: 게임별 과금 툴팁에 UUID 대신 게임명, 금액 축 눈금 중복(`0만 0만 1만 1만`) 제거, 막대 외곽선 다크·라이트 테마 가시성 개선 (`Phase 12.31`, Claude Sonnet) (`완료` - 커밋 `fc4ea9d`, Claude Opus 리뷰 PASS, 배포 대기)
- [x] R27. [운영 긴급] 운영 Supabase에 `sql/migrations/MIGRATION_UNOFFICIAL_SCHEDULES.sql` 적용 (미적용 시 관리자 일정 추가·수정, 일정 요청 제출·승인 실패) (사용자 수동) (`완료` - 2026-11-02 사용자 적용)
- [x] R28. Phase 12.15-F3 & Phase 12.32: `createClient<Database>` 연결 및 RPC/테이블 타입 정밀 보정(`c075045f`, GPT Codex), 관리자·게임 요청 모달 5종 `DialogDescription` 추가·소비 통계 기간 선택 고유 `aria-label` 분리·관리자 권한 거부 시맨틱 danger 토큰 및 `role="alert"` 적용(`3ed5e5d`, GitHub Copilot) (`완료` - Gemini 4 Argon 통합 리뷰 `7243c3b` PASS 및 `main` 병합 완료).
- [x] R29 (`Phase 12.33`). 나무위키 등 외부 아이콘 URL 등록 시 CORS 실패 해결(`image-resizer.ts` CORS 프록시 폴백 + `/admin`·`/admin/requests` 클립보드 이미지 붙여넣기 `onPaste` 지원) 및 모바일 외부 아이콘 핫링크 차단 방지(`public/_headers`·`layout.tsx` `no-referrer` 적용) (완료 - 커밋 bf3f1a1, GitHub Copilot, Gemini 4 Argon 리뷰 PASS)
  - 구현: `bf3f1a1` (GitHub Copilot), 정적 리뷰: Gemini 4 Argon PASS (`artifacts/r13-spec-review-and-icon-cors-fix/iteration-01/review.json`). 전체 테스트·타입 검사·린트·문서 마감 완료.
- [x] R30. 외부 HTTP(S) 게임 아이콘 표시 및 Data URL 재저장 기능 (`Phase 12.34`, 구현 `12148ea`, iteration-02 수정 `334c642f`; iteration-02 리뷰 clean, `main` 병합 `7956064`)
- [x] R31. [운영] Supabase SQL Editor에서 `sql/migrations/MIGRATION_R13_CHARACTERS_AND_PRESETS.sql` 적용 후 `sql/README.md` B표 확인 쿼리 확인 (사전 조건: `MIGRATION_USERS_ROLE_GUARD.sql` 적용 완료). 앱 배포는 `main` push 후 진행 (사용자 수동) (`완료` - 2026-11-04 사용자 적용, 테이블 4·함수 3·정책 10행 확인)

#### 경쟁 서비스(픽업지지) 비교 기반 개선 후보 (2026-11-09 등록 · Gemini 4 Argon 리뷰 확정)

- [x] R39-REV-01. [2026-11-25 `r108` 반영·병합 `32ea55d`] [P4 · 선택 후속 · 2026-11-24 리뷰] `src/types/database.types.ts`의 `notification_settings` `Update` 타입에서 `user_id`만 필수로 되어 있음. 다음 타입 갱신 때 선택(`?`)으로 맞춤(동작 영향 없음).
- [x] R87. [2026-11-19 완료] ① 공용 이미지 모달(`ImageSourceDialog`) 오프라인 시 URL 입력란 blur/Enter 변환 건너뛰기 ② 관리자 분류 아이콘 모달 닫을 때 `iconError` 초기화 ③ 모달 안내·설명 문구 어투(`~합니다`) 통일함.
- [x] R96-REV-07. [P3 · Run `r96-rev07-webhook-config` 완료·`main` 병합 `7445447`(2026-11-24, iteration-01 리뷰 clean, 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 44개 PASS) · 운영 SQL Editor 적용·`set_push_webhook_config` 등록 완료(사용자, 2026-11-25)] 배포 절차 §11.5의 `ALTER DATABASE postgres SET app.settings.*`가 호스팅 Supabase에서 `42501: permission denied`로 차단됨. 단일 행 비공개 설정 테이블 `public.push_webhook_config`(`REVOKE ALL FROM PUBLIC, anon, authenticated, service_role` + RLS 무정책) + `public.set_push_webhook_config` SQL Editor 등록 헬퍼 + 3단계 조회(`push_webhook_config` → 동적 `vault.decrypted_secrets` → `current_setting`)를 도입하는 증분 마이그레이션(`MIGRATION_R96_WEBHOOK_CONFIG.sql`)·`MIGRATION_R96_WEB_PUSH.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql` 반영(1~3단계 Edge Function 배포·시크릿 등록은 사용자 완료, `R96-REV-06` Vault 연동 지원 포함).
- [x] R96-REV-05. [2026-11-25 `r108` 반영·병합 `32ea55d`] [P4 · 선택 후속 (`R96-REV-06` Vault 조회 연동은 `R96-REV-07`로 완료)] Edge Function 암호화 사본의 RFC 8291 부록 A 고정 벡터 테스트 추가.
- [x] R97. [2026-11-23 구현·검증 완료 · DB 변경 없음 · `cargo check` 통과 및 실기기 데스크톱 OS 토스트 수신 확인 완료(`npm run tauri dev` 개발 실행 환경 특성상 발신 앱이 `Windows PowerShell`로 표기됨, 설치본에서는 `ChronoLedger`로 표기)] Windows 데스크톱(Tauri v2) `@tauri-apps/plugin-notification` 연동 및 앱 실행 중 새 알림 OS 네이티브 표시 (`src/lib/tauri-notifications.ts`, `NotificationBell` 연동, `src-tauri` 플러그인·권한 등록) — 설계 [`docs/push-notification-research.md`](push-notification-research.md) §3.3·§8
- [x] R97-REV-001. [2026-11-25 `r108` 반영·병합 `32ea55d`] [P4 · 선택 후속 · 2026-11-23 리뷰] `src/lib/tauri-notifications.ts`에서 이미 본 ID 저장이 권한 확인 앞이라 권한 질의 IPC 예외 시 그 묶음의 OS 토스트가 재시도 없이 사라짐. 예외 때 이전 `seenIds`로 되돌리거나 권한 응답 뒤에 저장하도록 보완함(직렬화 큐가 있어 중복 위험 없음, DB 변경 없음, 담당: Claude Sonnet)
- [x] R108-REV-001. [Run `p4-followups-r108-r109` 완료·`main` 병합 `c52705c`(2026-11-25) · P4 · 선택 후속 · 2026-11-25 리뷰] `src/lib/web-push-crypto.test.ts`의 RFC 8291 벡터 테스트가 `crypto.getRandomValues`·`crypto.subtle.generateKey`·`JSON.stringify` 전역 스파이에 결합돼 있어 워커 구현이 바뀌면 암호 회귀 없이 깨질 수 있음. `handleSendNotificationsRequest`에 salt·임시 키쌍·페이로드를 주입할 수 있게 해 스파이를 없앰(DB 변경 없음, 담당: Claude Sonnet)
- [x] R95. [2026-11-19 완료] ① 수익 삭제 실패 시 RPC 사유(`error.message`)를 화면에 표시함 ② README 표 위치 정정 완료됨.
- [x] R98. [Run `r98-character-icon-remove` 완료·`main` 병합 `56c26ce`(2026-11-21, 정적 리뷰 clean, `tsc`·`lint`·Vitest 70파일/900개·`next build` 통과) · DB 변경 없음] 캐릭터 아바타/아이콘 이미지 제거 기능 추가: 관리자 캐릭터 추가/수정 모달(픽업 전용 기존 아이콘 제거 포함), 사용자 캐릭터 등록 요청 모달, 관리자 캐릭터 요청 대기열에 `이미지 제거` 버튼 및 `default_icon_url: null` 반영
- [x] R100. [2026-11-23 완료 · DB 변경 없음] `/dashboard/characters` 캐릭터 아바타 크기 조절 3단계 프리셋(`작게`/`보통`/`크게`, `localStorage` 저장) 도입함.
- [x] R101. [2026-11-24 구현·리뷰·병합 완료(`c942e1e`) · 1차 Run `r101-r103-two-month-budget-and-shortcuts` · DB 변경 없음] 당월 + 익월(2개월) 예산(미설정 시 기본 예산 폴백)·고정 구독비(미생성 활성 `MONTHLY_DAY` 정기 구독 포함, 중복 제외)·`PLANNED` 지출·예상 잔여 예산 나란히 비교 뷰 — 명세 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §2.1 (담당: Step 1 Gemini 4 Hydrogen → Step 2 Claude Sonnet 리뷰)
- [x] R103. [2026-11-24 구현·리뷰·병합 완료(`c942e1e`) · 1차 Run `r101-r103-two-month-budget-and-shortcuts` · DB 변경 없음] 데스크톱 키보드 단축키(`[ / ]` 달 이동·`T` 오늘·`V` 보기 전환·`N` 새 지출 등록·`?` 도움말 토글, 입력창·모달 포커스 가드) 및 선택형 접이식 빠른 시작 안내(`FR-001` 강제 온보딩 금지 준수) — 명세 [`docs/r101-r103-budget-presets-shortcuts-spec.md`](specs/r101-r103-budget-presets-shortcuts-spec.md) §2.2
- [x] R101-REV-001. [Run `t1-t4-desktop-and-followups` 완료·`main` 병합 `5e63007`(2026-11-25) · 명세 `docs/t1-t4-desktop-and-followups-spec.md` §2.4, `D3`] `src/lib/budget-calculations.ts` `calculateMonthBudgetBreakdown`에서 해당 월(`billing_cycle` 우선, 없으면 귀속월 일치) `CANCELLED` 구독 지출의 `template_id`도 `coveredTemplateIds`에 포함해 당월 고정 구독 예정액에서 제외하고(`EXPENSE_COLUMNS` `billing_cycle` 추가), 익월 예측은 유지함(담당: GPT Codex).
- [x] R105. [Run `r105-dashboard-summary-bar` 완료·`main` 병합 `fe5bf77`(2026-11-24, 정적 리뷰 clean, `tsc`·`lint`·Vitest 76파일/1021개·`next build` 통과) · DB 변경 없음] 대시보드 홈 상태바(`dashboard-summary`)를 컴팩트 KPI + 월간 예산 페이스 연동 바(오늘 일정·이번 주 관심 일정·이번 주 예정 지출·이번 달 예산 잔여/소진율)로 개편
- [x] R106. [Run `r106-notification-delete` 완료·`main` 병합 `0ddc229`(2026-11-25, iteration-01 P4 2건 비차단, 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 45개 PASS) · 운영 DB 적용·확인 쿼리·실배포 확인 완료(사용자, 2026-11-25)] 앱 내 알림함(`NotificationBell`) 알림 직접 삭제 기능: `public.delete_notifications(p_notification_ids UUID[] DEFAULT NULL)` `SECURITY DEFINER` RPC(본인 알림 개별·전체 하드 `DELETE`, 비로그인·계정 삭제 대기 차단, 테이블 직접 `DELETE` 미부여) + 알림 항목별 개별 삭제 버튼 및 헤더 `'전체 삭제'` 버튼 — 확정 명세 [`docs/push-notification-research.md`](push-notification-research.md) §12 (담당: Step 1 GPT Codex / Gemini 4 Neon DB → Step 2 Gemini 4 Hydrogen / Claude Sonnet UI → Step 3 Claude Opus 통합 리뷰)
- [x] R106-REV-001·002. [Run `t1-t4-desktop-and-followups` 완료·`main` 병합 `5e63007`(2026-11-25, 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 49개 PASS) · **운영 DB 적용·확인 쿼리 검증 완료(사용자, 2026-11-25)** · 명세 §2.5~§2.6, `D4`·`D5`] ① 알림함 헤더 `[전체 삭제]` 인라인 2단계 확인(`[삭제 확인]` / `[취소]`) 후 전체 삭제(`null`) 실행(Step 2, Gemini 4 Neon `High`), ② 워커 점유 중 알림 삭제 시 `complete_push_notification_delivery`가 `no_data_found` 대신 만료/성공 엔드포인트 갱신 후 조용히 `RETURN`하도록 마이그레이션 반영(Step 1, GPT Codex).

#### 후속 단계: Windows Tauri 데스크톱 통합 (`t1-t4-desktop-and-followups` 명세 확정 2026-11-25 — [`docs/t1-t4-desktop-and-followups-spec.md`](specs/t1-t4-desktop-and-followups-spec.md))

- [x] T1. [`main` 병합 `5e63007`, 2026-11-25] 웹/Tauri 플랫폼 차이를 `src/lib/auth-adapter.ts`로 분리하고 웹·데스크톱 모두 PKCE(`flowType: 'pkce'`, `exchangeCodeForSession`) 단일 콜백 계약으로 고정함(해시 토큰 `implicit` 경로 제거, Tauri 내 Service Worker 등록 건너뛰기).
- [x] [사용자 수동 검증 완료 2026-11-26] T2. [코드 `main` 병합 `5e63007` · Redirect URL 등록 완료(사용자, 2026-11-25) · **남음: Rust `cargo check`·`Cargo.lock` 갱신, 실기기 확인**] Tauri v2 `chronoledger://auth/callback` 커스텀 스킴 외부 브라우저 OAuth(동일 Supabase origin 검증)를 연결함. cold-start URL은 프로세스당 1회 `getCurrent()`로 처리하고, Windows 실행 중 링크 전달 및 창 포커스 복원을 위해 `tauri-plugin-single-instance`(`features = ["deep-link"]`)를 `deep-link`보다 먼저 등록함.
- [x] [사용자 수동 검증 완료 2026-11-26] T3. [단위 테스트 완료 `5e63007` · **남음: Windows 실기기 확인**] OAuth 성공·취소(`access_denied`)·코드 누락/중복·만료 세션 및 상단바 `[로그아웃]` 클릭 시 `/auth` 복귀를 검증함(단위 테스트 + Windows 데스크톱 실기기 확인).
- [x] [사용자 수동 검증 완료 2026-11-26] T4. [빌드·`Cargo.lock` 완료(`t4-rust-build-and-lock`, `main` 병합 `2829bb7`, `T1T4-REV-002` 버전 불일치 없음) · 사용자 실기기 확인 완료: 로그인 복귀·`single-instance`·캘린더·결제 흐름] Tauri v2 Windows production build(`npm run tauri build`)를 생성하고 단독 실행해 로그인(Supabase Redirect URLs에 `chronoledger://auth/callback` 등록), 캘린더, 결제 흐름을 검증함.

- [x] R64. [Run `r64-r72-r73-classification-icons-followups` 구현·리뷰 완료, `main` 병합 `66dd067` · 운영 DB 마이그레이션 적용·확인 쿼리 완료(사용자, 2026-11-10) · **관리자 아이콘 업로드·표시 실브라우저 확인 완료(사용자, 2026-11-26)**] · 명세: `docs/spec/R64_Classification_Option_Icons_Spec.md` · 캐릭터·프리셋 UX · DB 변경 · 명세 선행 · 결정 확정: 분류 옵션만·필터 칩/캐릭터 설정 창/관리자 목록 표시·별도 테이블] 관리자 캐릭터 템플릿 생성 후 분류 옵션별 아이콘 등록 기능 구현 중임. DB 마이그레이션·RLS·검증/정리 트리거 완료함. 레어도 아이콘은 대상에서 제외함 — 검토 문서 §4
- [x] R37. [→ `R85`로 흡수 (2026-11-11) · 종료 확인(사용자, 2026-11-26) · `R85` 완료·`main` 병합 `6204346`] [우선 낮음 (중간→낮음 조정)] 일정 표시용 시각·예상 여부 필드(`start_time`, `is_estimated`) 도입 검토 (DATE 기반 가계부 핵심 흐름 대비 타임존·관리자 입력 복잡도가 높아 후순위 조정; DB 변경 → Opus 승격 조건 ①, 담당: GPT Codex + Claude Opus)
- [x] R89. [Run `r89-push-notification-research` 완료(2026-11-18) · 문서 전용 · 산출물 [`docs/push-notification-research.md`](../push-notification-research.md)] 푸시 알림 설계 조사: 웹 푸시(PWA)·iOS·Tauri 알림 지원 범위, Supabase Edge Function + `pg_cron`/`pg_net` 발송 구조, 구독·설정·알림함 테이블 및 RLS/로그아웃·탈퇴 정리 설계 완료. 사용자 결정(2026-11-18): 1차(`R84` 건의 창구 + 앱 내 알림함, 30일 보관) → 2차(`R39` 일일 알림 3종, KST 09:00) → 3차(`R96` Web Push) → 4차(`R97` Tauri 실행 중 OS 알림) 단계별 분리 진행 확정.

### Phase 1. Web/PWA 환경 및 테스트 기반

- [x] 1.1 Next.js 14+ (App Router) 정적 export 프로젝트 초기화
  - 대상 파일: `package.json`, `next.config.mjs`, `src/app/layout.tsx`
  - 작업: `output: 'export'` 설정, `images.unoptimized: true` 설정, Tailwind 보일러플레이트 세팅
  - verify: `npm run build` 성공 및 `out/` 생성 확인 (2026-10-08)
- [x] 1.2 Vitest 단위 테스트 환경 구성
  - 대상 파일: `vitest.config.ts`, `package.json`
  - 작업: `vitest`, `@testing-library/react` 설치 및 기본 단언문 테스트 등록
  - verify: `npm run test -- --run`에서 7개 파일/24개 테스트 통과 (2026-10-08)
- [x] 1.3 shadcn/ui 컴포넌트 라이브러리 세팅
  - 대상 파일: `components.json`, `src/components/ui/`
  - 작업: Button, Dialog, Card, Input, Select, Progress, Drawer(바텀시트) 설치
  - Dialog/Select는 기존 구현을 재사용하고 Progress/Drawer를 추가했다. `npm run build`에서 타입 검사 및 정적 export를 확인했다.
- [x] 1.4 Supabase 클라이언트 SDK 싱글톤 구성
  - 대상 파일: `.env.local`, `src/lib/supabase/client.ts`
  - 작업: 서버 쿠키 세션을 배제하고 `@supabase/supabase-js` 싱글톤 브라우저 클라이언트 유틸 작성
  - 환경변수 누락 오류 및 PKCE/Tauri flow 설정은 단위 테스트로 확인했다. 실제 Supabase 인증/조회는 미검증이며 placeholder 연결을 성공으로 간주하지 않는다.

---

### Phase 2. 데이터베이스 스키마, RPC 및 RLS 배포

- [x] 2.1 12개 핵심 테이블 DDL 마이그레이션 적용
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: Supabase 대시보드 SQL 에디터에서 통합 DDL 스크립트 실행
  - verify: 12개 테이블 및 유니크 인덱스가 Table Editor에 에러 없이 생성되었는지 확인
- [x] 2.2 결제/환불, 지갑, 요청 승인 RPC 및 일정 동기화 트리거 배포
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: `process_expense_payment`, `refund_expense_payment`, 지갑 설정/보정 RPC, 게임·일정 승인/반려 RPC, 트리거 등록
  - verify: 결제/환불 RPC의 금액·잔액·상태 검증과 게임/일정 승인 원자성 확인
- [x] 2.3 RLS 보안 격리 및 원장 쓰기 봉쇄 검증
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: 일반 사용자 역할/JWT로 자산, 확정 지출, 지갑, 원장 및 요청 승인 상태에 직접 쓰기를 시도
  - verify: 2026-10-12 `md/TESTS.sql` psql 실행에서 RLS 격리, 교차 사용자 쓰기 차단, wallets 직접 수정 거부, expenses/구독 템플릿 물리 삭제 거부, 요청 임의 승인 차단이 모두 검증되고 전 테스트 PASS 및 롤백 완료됨을 확인했다.
- [x] 2.4 재현 가능한 DB/RPC/RLS 검증 케이스 준비 및 실행 검증
  - 대상 파일: `md/TESTS.sql`, `md/SCHEMA.sql`
  - 작업: 테스트 역할/JWT, 초기 데이터, 실행 순서, 각 케이스의 기대 성공/실패 결과를 문서화했다. 결제/환불·지갑, 구독/일정 트리거, 사용자 요청, 관리자 RPC, RLS/grants 케이스를 rollback-only SQL로 준비하고 실행했다.
  - verify: 2026-10-12 격리된 Supabase 테스트 프로젝트에서 `md/TESTS.sql`을 `ON_ERROR_STOP=1`로 psql 실행하여 결제/환불, 지갑, 트리거, RLS, 관리자 권한 등 전체 시나리오가 통과하고 `PASS: all smoke-test fixtures and mutations rolled back` 출력을 확인했다.
- [x] 2.5 TypeScript Database 타입 자동 생성
  - 대상 파일: `src/types/database.types.ts`
  - 작업: `npx.cmd supabase gen types typescript --db-url ...` 실행하여 원격 DB 기반 타입 갱신
  - verify: 2026-10-12 `src/types/database.types.ts` 생성 완료. `Database['public']['Tables']['personal_memos']['Row']` 타입 포함 12개 테이블/뷰/함수 타입 갱신 확인, `npx.cmd tsc --noEmit` 에러 0건 통과, Vitest 30개 파일 / 106개 테스트 100% 통과 확인.

---

### Phase 3. Web/PWA 인증(Auth)

- [x] 3.1 이메일 가입/로그인 및 구글 OAuth 연동
  - 대상 파일: `src/app/auth/page.tsx` 또는 통합 로그인 경로, `src/app/auth/callback/page.tsx`, `src/lib/auth-context.tsx`
  - 작업: 이메일 가입/로그인, Google OAuth/PKCE callback, 세션 상태 및 protected routes를 Web/PWA 기준으로 연결했다. 별도 callback route는 기존 공유 callback 흐름을 재사용한다.
  - [x] 로그인 화면을 기존 앱과 맞는 다크 테마로 정리하고, 레이블이 있는 입력과 이메일 로그인/가입/Google 액션을 배치했다. 320/390/768/1280px 화면에서 넘침이 없고 입력 높이가 44px 이상임을 확인했다.
  - [x] Google OAuth 로그인 버튼 공식 4색 SVG 아이콘 및 로딩 스피너 피드백(`Loader2` 회전 스피너, "Google 연결 중..." 문구), OAuth 콜백(`/auth/callback`) 화면 앱 전역 다크 테마 및 Card 디자인 시스템(스피너/안내 문구/에러 UI) 일원화 완료 (2026-10-19 ~ 2026-10-20).
  - 후속: 앱 전체 테마 전환은 보호 화면과 함께 적용한다. 키보드/스크린리더 심화 검증은 별도로 수행한다.
  - verify: 인증 화면/상태 단위 테스트로 검증한다. 실환경 OAuth 왕복과 Android PWA 실기기 검증은 아직 수행하지 않았다.
- [x] 3.2 사용자 계정 삭제 및 개인 데이터/Storage 정리 흐름
  - 대상 파일: 인증 설정 화면, 서버 측 계정 삭제 경로, `user-icons` Storage 정책
  - 작업: Netlify Functions 내구성 queue/worker에서 본인 확인 후 아이콘·개인 행을 정리하고 등록 이메일 알림 뒤 Auth 계정을 삭제한다. 대기 중 RLS/trigger로 개인 접근을 차단하고 공용 게임/일정은 보존한다.
  - verify: 단위 테스트에서 순서, 재시도, provider 멱등성 경계 및 Auth 최종 삭제를 확인했다. 실제 Supabase migration/RLS/Storage, Netlify 예약 실행과 Resend 전달은 배포 환경에서 검증해야 한다. Idempotency 기간 만료 전에 발송 결과를 확정할 수 없으면 `MANUAL_REVIEW`로 멈추며 운영자 조치가 필요하다.

---

### Phase 4. 게임 마스터, 256x256 아이콘 및 요청 시스템

- [x] 4.1 클라이언트 Canvas 256x256 WebP 리사이징 모듈
  - 대상 파일: `src/lib/image-resizer.ts`
  - 작업: PNG/JPG/JPEG/WebP 입력(원본 5 MiB 이하)을 1:1 중앙 크롭 후 Canvas로 256×256 WebP 변환 (Safari 폴백 포함)
- [x] 4.2 Supabase Storage `user-icons` 버킷 업로드 연동
  - 대상 파일: `src/lib/storage-upload.ts`
  - 작업: 비공개 `user-icons` 버킷 안에 `{user_id}/{game_id}.webp` 고정 객체 경로를 사용하고 소유자만 인증 조회/교체/삭제하도록 설정.
- [x] 4.3 공용 게임 카탈로그 구독 및 커스텀 아이콘 등록 UI
  - 대상 파일: `src/components/game/game-select-modal.tsx`
  - 작업: 공용 `games` 중 내 게임으로 `user_games`에 등록 및 커스텀 아이콘 교체 기능 구현.
- [x] 4.4 일반 유저 게임/일정 추가·수정 요청 모달 및 관리자 승인 UI
  - 대상 파일: `src/components/game/schedule-request-modal.tsx`, `src/app/admin/requests/page.tsx`
  - 작업: 게임 요청(`game_requests`)과 일정 요청(`schedule_requests`)을 분리하고 승인/반려 RPC 연동. 사용자 게임/일정 제안 제출 UI와 관리자 페이지를 구현했다.
  - verify: run Target `5f7cf557844f64d77e90eb67c09974bf6aab81a0`에서 Vitest 21개, lint, 정적 build, run/review/test Schema 및 동일 SHA Reviewer 검토를 통과했다. 실제 Supabase RLS/승인 RPC 통합과 sandbox 격리는 미검증이다.

---

### Phase 5. 미니멀 캘린더 코어, 개인 메모 및 Lazy Generation

- [x] 5.1 날짜 연산 코어 및 말일 보정 함수 작성
  - 대상 파일: `src/lib/calendar-utils.ts`
  - 작업: 6주 캘린더 그리드 및 `getAdjustedBillingDate(year, month, billingDay)` 구현
  - verify: `calendar-utils.test.ts`에서 31일 결제일이 2월 평년=28일, 윤년=29일, 4월=30일로 보정되는 케이스와 6주(42칸) 그리드를 검증했다.
- [x] 5.2 정기 구독 멱등성 보장 지연 생성 (Lazy Generation)
  - 대상 파일: `src/lib/subscription-sync.ts`
  - 작업: 당월 캘린더 로드 시 `is_active=true` 템플릿을 기준으로 `expenses`에 `PLANNED` 회차를 upsert하고, `template_id+billing_cycle` 충돌은 `ignoreDuplicates`로 무시한다. 취소 회차 자동 복구 로직은 추가하지 않았다.
  - verify: `subscription-sync.test.ts`에서 billing cycle 기반 삽입 파라미터와 중복 무시 옵션을 검증했다. 실제 동시 접속 중복 생성 방지는 DB 유니크 인덱스(`idx_expenses_template_billing_cycle`)에 의존하며 실DB 동시성 검증은 후속 과제다.
- [x] 5.3 미니멀 데스크톱 캘린더 (금액 완전 배제, 버전/픽업 배너 및 메모 도트)
  - 대상 파일: `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/schedule-banner.tsx`
  - 작업: 타일 내부에서 금액을 렌더링하지 않고, 일정 유형 배너(`VERSION`/`PICKUP`), 게임 아이콘, 메모 도트만 표시하도록 구현했다.
  - verify: `desktop-calendar.test.tsx`에서 배너/아이콘/메모 도트 렌더링과 타일 내 통화 텍스트 미표시를 검증했다.
- [x] 5.4 우측 히어로 사이드바 (Hero Area) 및 모바일 바텀 시트
  - 대상 파일: `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/mobile-drawer.tsx`
  - 작업: 우측 사이드바에 총 자산/예산 진행률/스토어 포인트/선택일 지출·메모를 표시하고, 모바일에서는 Drawer 바텀 시트로 동일 상세를 제공한다.
  - verify: `dashboard/page.test.tsx`에서 캘린더와 선택일 상세(지출/메모/자산) 렌더링을 확인했다.

---

### Phase 6. 가계부, 결제/환불 RPC 연동 및 포인트 지갑

- [x] 6.1 스토어 포인트 지갑 위젯 및 계정 등급 설정
  - 대상 파일: `src/components/wallet/store-wallet-widget.tsx`, `src/app/settings/page.tsx`
  - 작업: `update_store_wallet_settings` RPC 연동(구글 등급별 적립률, 갤럭시 적립률 수정) 및 잔액 수동 보정 UI 구현
  - verify: 설정 변경 시 지갑 레코드가 정상 갱신되고 수동 보정 시 원장에 `MANUAL_ADJUST`가 기록되는지 확인
- [x] 6.2 정밀 결제 모달 및 `process_expense_payment` 연동
  - 대상 파일: `src/components/expense/expense-modal.tsx`
  - 작업: 계층형 등록(카테고리 $\to$ 게임 $\to$ 버전/픽업 탭), `WALLET`/`GOOGLE_PLAY`/`GALAXY_STORE` 결제수단, 할인/포인트할인 분리 입력, 자산 차감 토글 및 RPC 호출
  - verify: 정가 119,000원, 쿠폰 5,000원(250P 소모) 입력 시 실결제액 114,000원 산출 및 잔액 차감 확인
- [x] 6.3 결제 취소/환불 UI 및 `refund_expense_payment` 연동
  - 대상 파일: `src/components/expense/expense-detail-modal.tsx`
  - 작업: 지출 상세에서 [결제 취소] 클릭 시 환불 RPC 호출 (포인트 반환, 적립 회수, 자산 복원)
  - verify: 적립 포인트를 이미 써서 잔액이 부족한 경우 환불 거부 에러 메시지가 정상 노출되는지 확인

---

### Phase 10. 재정리된 기획(v2) 기반 UI/UX 및 정기 구독·지갑 개편

- [x] 10.1 대시보드 캘린더 및 지출 바인딩 로직 개선
  - 대상 파일: `src/components/calendar/hero-sidebar.tsx`, `src/components/expense/expense-modal.tsx`, `src/components/calendar/mobile-drawer.tsx`
  - 작업: `[+ 지출 추가]` 버튼명 변경, 지출 모달 내 카테고리 우선 선택(게임 시에만 게임 선택 노출), 해당 날짜의 `VERSION` 일정에만 바인딩 (`PICKUP` 일정 바인딩 제외)
  - verify: 지출 추가 시 카테고리='게임'일 때만 게임 선택란이 보이고, 해당 날짜의 `VERSION` 일정이 자동 바인딩되는지 확인
- [x] 10.2 소비(`/dashboard/expenses`) 화면 UI 개편
  - 대상 파일: `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`
  - 작업: 헤더 버튼명 `[+ 지출 추가]`로 변경 및 모달 연동, 목록 액션 버튼 `[확정]`, `[취소]`, `[환불]`, `[되돌리기]`로 통일, 카테고리별 비중을 **원그래프(Pie Chart)**로 교체, 집계 기준을 `CONFIRMED` 지출만으로 한정
  - verify: 취소/예정 지출을 제외한 확정 지출만 원그래프로 비율 계산되는지 확인, 버튼 레이블 통일 및 RPC 연동 확인, 단위 테스트 4개 통과 및 정적 export 빌드 성공
- [x] 10.3 정기 구독 탭 및 3종 주기 모델(A안) 구현
  - 대상 파일: `src/app/dashboard/expenses/page.tsx`, `src/lib/subscription-sync.ts`, `src/components/subscription/subscription-modal.tsx`, `md/SCHEMA.sql`
  - 작업: 소비 화면 내 서브 탭(`[지출 내역 및 통계 | 정기 구독]`), `[+ 구독 추가]` 버튼 및 모달(카테고리='게임'일 때만 게임 노출), `cycle_type` 3종(`MONTHLY_DAY`, `INTERVAL_30`, `VERSION_PASS`) 모델 적용 및 회차 생성 로직 확장, `is_active` 활성화/비활성화 토글
  - verify: 매월 지정일, 30일 누적 충전, 새 버전 시작일 연동에 따른 회차 생성 테스트 통과, Vitest 28개 파일/99개 테스트 통과, 정적 export 빌드 성공
- [x] 10.4 게임 관리(`/dashboard/games`) 추가 요청 모달 개선
  - 대상 파일: `src/app/dashboard/games/page.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/game/game-select-modal.tsx`, `src/app/dashboard/games/page.test.tsx`
  - 작업: `[+ 추가 요청]` 버튼으로 변경 및 모달 연동, 모달에서 [게임 요청 | 일정 요청] 선택 분기(게임은 제목만, 일정은 게임+기간+종류+내용 템플릿 제공), 내 구독 게임 그리드 카드(커스텀 아이콘 등록/변경, 구독 해제, 일정 보기), 하단 카탈로그 검색 및 `[+ 구독 추가]`, `[+ 추가 요청]` 배너 연동
  - verify: 각각의 요청이 `game_requests` 및 `schedule_requests`로 정상 분기 인입 확인, 단위 테스트 9개 통과(modal 5개 + page 4개), Vitest 29개 파일/103개 테스트 전체 통과, `npm run build` 정적 export 빌드 성공
- [x] 10.5 설정(`/dashboard/settings`) Galaxy Store 등급 개편 및 내 요청 내역
  - 대상 파일: `src/components/wallet/store-wallet-widget.tsx`, `src/app/dashboard/settings/page.tsx`, `src/components/finance/finance-settings-card.tsx`, `src/components/game/user-requests-card.tsx`, `md/SCHEMA.sql`
  - 작업: Galaxy Store 적립률 입력을 4대 공식 등급(일반 0.1%, 스타 0.1%, 프레스티지 1.1%, 로열블루 2.1%) 선택 드롭다운으로 개편하고 DB 제약 동기화, 개인 재무 설정(`total_asset`, `default_budget`) 카드 연동, 사용자 본인의 게임/일정 요청 상태(`PENDING`, `APPROVED`, `REJECTED`) 및 관리자 메모 조회 UI 추가
  - verify: Galaxy Store 등급 선택 시 올바른 적립률 저장 및 원장/지갑 갱신 확인, 내 요청 내역 정상 조회 확인, `settings/page.test.tsx` 3개 테스트 및 `store-wallet-widget.test.tsx` 3개 테스트 통과
- [x] 10.6 종합 검증 및 회귀 테스트
  - 작업: `npx tsc --noEmit`, Vitest 테스트 실행, `npm run build` 정적 export 빌드 검증
  - verify: TypeScript 타입 에러 0건, Vitest 30개 파일 / 106개 테스트 전체 통과 (100% PASS), `npm run build` 정적 13개 페이지 export 생성 성공

### Phase 11. 게임 일정 구조 다변화, 대시보드 중앙 모달 전환 및 네이버페이 충전 결제 연동

- [x] 11.1 게임 일정 스키마 확장(`CONTENTS`, 단일 목표일), 일정 모달 전환 및 대시보드/사이드바 3단 UI·정렬 일원화
  - 대상 파일: `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`, `src/types/database.types.ts`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/page.tsx`, `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/schedule-banner.tsx`, `src/components/expense/expense-modal.tsx`, `src/components/subscription/subscription-modal.tsx`
  - 작업:
    1. DB `game_schedules.schedule_type`에 `CONTENTS` 추가 (`chk_schedule_type` 제약 갱신), 단일 목표 일정(`start_date = end_date = target_date`) 지원 및 관리자 등록 UI(`AdminPage`) 확장.
    2. 게임 관리(`/dashboard/games`): 내 구독 게임 '일정 보기' 우측 Sheet를 화면 중앙 팝업 다이얼로그(`<Dialog>`)로 전환하고, `end_date >= today` 필터링으로 만료된 일정 제외.
    3. 홈 대시보드(`/dashboard`): 사이드바(`HeroSidebar`) 레이아웃 원상 복구, 캘린더 타일에서 지출 항목에 의한 아이콘 증식 제거(공식 일정 시작일에만 아이콘 노출), 개인 메모 인라인 편집/저장 UI 연동.
    4. 캘린더 타일 배지 및 내비게이션(`desktop-calendar.tsx`): 배지 겹침 시 `[VERSION]` $\to$ `[PICKUP]` $\to$ `[CONTENTS]` 우선순위 렌더링, 상/하단 수직 분리 레이아웃으로 날짜 가림 방지, `VERSION` 배지 옆 중복 아이콘 제거, `PICKUP`/`CONTENTS` 배지 시작일(`start_date`) 한정 노출, 동일 날짜 다중 게임 일정 시작 시 타일 우측 아이콘 게임명 가나다순(`localeCompare`) 정렬, 내비게이션 버튼을 `public/assets/nav/` SVG 에셋으로 교체 및 테마별 화살표 동기화.
    5. 선택일 일정(`HeroSidebar`): 3단 수직 카드 구조(`[배지] 게임명` / 기간 / 일정 제목(볼드) / 메모) 개편.
    6. 전체 화면 일정 정렬 로직 일원화: 1순위 `start_date ASC`, 2순위 `end_date ASC` (대시보드 사이드바, 게임 일정 모달, 관리자 공식 일정 목록).
    7. 지출 모달(`ExpenseModal`): `[연결된 버전 일정]` 레이블 변경, 비활성화 안내 텍스트 제거, 상시 disabled 상태로 매칭 버전 명칭만 노출(기간 텍스트 제외).
    8. 정기 구독 모달(`SubscriptionModal`): 결제수단 필드를 '내 지갑'(`WALLET`, disabled)으로 고정.
  - verify: `CONTENTS` 등록 및 캘린더/배너 정상 표시, 게임 일정 중앙 모달 동작 및 만료 일정 필터링 확인, 타일 배지 엄격한 순서 렌더링 검증, 타일 아이콘 가나다순 정렬 단위 테스트 검증, 사이드바 3단 레이아웃 및 2차 정렬 단위 테스트 검증, Vitest 32개 파일 / 119개 테스트 전체 통과 (100% PASS), `npm run build` 정적 13개 페이지 export 빌드 성공
- [x] 11.2 네이버페이 지갑 모델 및 10,000원 단위 충전 엔진 구현
  - 대상 파일: `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`, `src/lib/naver-pay-calculations.ts`, `src/lib/naver-pay-calculations.test.ts`, `src/lib/payment-calculations.ts`, `src/components/wallet/store-wallet-widget.tsx`, `src/components/wallet/store-wallet-widget.test.tsx`
  - 작업:
    1. `store_wallets`, `expenses`, `store_point_transactions`에 `NAVER_PAY` 플랫폼/결제수단/`RECHARGE` 트랜잭션 지원 및 DB 제약조건(`chk_wallet_platform_settings`: 네이버페이는 등급 NULL, 적립률 0%) 추가.
    2. 네이버페이 충전 및 결제 계산 순수 함수 `calculateNaverPayPayment` 모듈화 (부족액 $S$, 1만원 단위 올림 충전액 $R$, 총 자산 잔액 검증 $B_{total} \ge R$, 최종 잔액 계산).
    3. `process_expense_payment` 및 `refund_expense_payment` RPC에 네이버페이 결제 시 부족액 충전($R$ 자산 차감 + 네이버페이 머니 충전) 및 결제($P$ 차감) 원자적 단일 트랜잭션 구현, 자산 이중 차감 및 이중 환불 원천 차단.
    4. 스토어 지갑 위젯(`StoreWalletWidget`)에 네이버페이 잔액(원) 표시 및 수동 목표 잔액 보정(`adjust_wallet_balance`) 지원.
  - verify: 단위 테스트(잔액 충분, 1만원 단위 올림 충전, 총 자산 부족 차단 등 9개 시나리오) 및 위젯 렌더링/보정 테스트 통과, Vitest 34개 파일 / 138개 테스트 전체 통과 (100% PASS), `tsc --noEmit` 0 에러, Next.js 15개 정적 페이지 빌드 성공
- [x] 11.3 결제 선택 2단계 계층 구조 및 게이트웨이 충전 UI 연동
  - 대상 파일: `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/components/expense/expense-detail-modal.test.tsx`
  - 작업:
    1. 결제 모달 내 [결제 플랫폼(구글/갤럭시/기타)] -> [결제 수단(내 지갑/스토어/네이버페이)] 2단계 종속 선택 구조 구현.
    2. 네이버페이 선택 시 실시간 잔액 비교 및 "부족 금액 안내 / 1만원 단위 자동 충전 프리뷰" 인라인 카드 노출, 사용 포인트 입력 비활성화 및 리셋 가드.
    3. 네이버페이 잔액 부족 시 `[충전 후 결제]` 원클릭 승인 버튼 라벨 전환 및 단일 트랜잭션 RPC 연동, 총 자산 부족 시 `[총 자산 부족]` 경고 및 비활성화.
    4. 자동 계산값 기본 채움 및 최종 실결제액 수동 오버라이드 지원 (수동 금액 입력 시 할인액 자동 역산 및 DB 제약조건 무결성 보장).
    5. 지출 상세 모달(`ExpenseDetailModal`) 내 네이버페이 결제 라벨 및 전액 환불 안내 메시지 적용.
  - verify: 단위 테스트(플랫폼별 수단 필터링, 네이버페이 부족액 올림 충전 프리뷰, 원클릭 결제 RPC 파라미터, 실결제액 수동 오버라이드 역산, 상세 모달 환불 문구 등 13개 케이스) 통과, Vitest 34개 파일 / 143개 테스트 전체 통과 (100% PASS), `tsc --noEmit` 0 에러, Next.js 15개 정적 페이지 빌드 성공
- [x] 11.4 픽업별 지출 바인딩 및 가챠 소비 통계/분석 구현
  - 대상 파일: `md/SCHEMA.sql`, `md/MIGRATION_PHASE11.sql`, `src/types/database.types.ts`, `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/components/expense/expense-detail-modal.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`
  - 작업:
    1. DB 스키마: `expenses.pickup_schedule_id UUID NULL REFERENCES public.game_schedules(id) ON DELETE SET NULL` 컬럼 및 인덱스(`idx_expenses_pickup_schedule_id`), 일정 게임 일치 트리거 검증(`validate_expense_references`) 반영, `md/MIGRATION_PHASE11.sql` 마이그레이션 DDL 추가, TypeScript 데이터베이스 타입 동기화.
    2. 지출 등록 모달(`ExpenseModal`): 카테고리가 '게임'일 때 결제일(`paymentDate`) 기준 진행 중인 픽업 일정(`schedule_type = 'PICKUP'`) 목록을 `[픽업 선택 (선택 사항)]` 드롭다운으로 조회 및 바인딩 지원 (`pickup_schedule_id` insert 반영).
    3. 지출 상세 모달(`ExpenseDetailModal`): 바인딩된 픽업 타이틀(`pickupTitle`) 항목 표시.
    4. 소비 화면(`/dashboard/expenses`) 통계 UI: 게임별 픽업 과금 통계 섹션 추가 (확정 `CONFIRMED` 지출 기준 픽업별 총 과금액 가로 막대 차트 `BarChart layout="vertical"`, 랭킹 카드, 버전 내 픽업 과금 비중(%) 표시, 게임 선택 필터 드롭다운, 미지정 지출 '버전 일반' 분리 표기로 정합성 100% 보장).
    5. 지출 목록 테이블 및 모바일 카드: 게임 지출 항목에 `[픽업명]` 뱃지 렌더링.
  - verify: 단위 테스트(ExpenseModal 픽업 드롭다운 바인딩, ExpenseDetailModal 픽업 타이틀 노출, ExpensesPage 픽업 통계 집계 및 배지 렌더링 등) 통과, Vitest 34개 파일 / 146개 테스트 전체 통과 (100% PASS), `tsc --noEmit` 0 에러, Next.js 15개 정적 페이지 빌드 성공
- [x] 11.5 반응형 모바일 튜닝 및 종합 회귀 테스트
  - 대상 파일: `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/components/subscription/subscription-modal.tsx`, 전체 테스트 스위트
  - 작업: 모바일 뷰포트 패딩 최적화(`p-4 sm:p-6`), 중앙 모달 반응형 크기 세부 조정, 지출 목록 모바일 카드 타이틀-배지 줄바꿈 래핑, `npx tsc --noEmit`, Vitest 전체 테스트 실행, `npm run build` 정적 export 검증.
  - verify: Vitest 34개 파일 / 146개 테스트 전체 통과 (100% PASS), `tsc --noEmit` 0 에러, Next.js 15개 정적 페이지 빌드 성공.

### Phase 12. 지갑 편의 기능(Audit Log), 캘린더 커스터마이징 및 대시보드/모바일 고도화

- [x] 12.1 스토어 지갑·포인트 수동 보정 내역(Audit Log) 조회 모달 구현 (2026-10-14)
  - 대상 파일: `src/components/wallet/store-wallet-adjust-history-modal.tsx`, `src/components/wallet/store-wallet-widget.tsx`
  - 작업: `store_point_transactions` 테이블에서 `transaction_type = 'MANUAL_ADJUST'` 레코드 조회, 플랫폼별(전체/구글 플레이/갤럭시 스토어/네이버페이) 필터 탭, 5개 기준 페이지네이션(`ITEMS_PER_PAGE = 5`, 이전/다음/페이지 번호/범위 안내) 바, 새로고침, 증감 차액(+/-) 및 사유 메모 뷰어 제공, 지갑 잔액 수동 보정 헤더에 `[보정 내역 보기]` 버튼 배치 및 모달 연동.
  - verify: 단위 테스트 11개(모달 6개, 위젯 5개) 통과, Vitest 40개 파일 216개 테스트 통과, Next.js 14 정적 export 빌드 성공.
- [x] 12.2 누적 충전형(INTERVAL_30) 구독 조기 결제 시 잔여일수 누적 연장, 환불 시 차감(롤백) 및 카드 배지 변경 (2026-10-15)
  - 대상 파일: `src/lib/subscription-sync.ts`, `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/page.tsx`, `src/components/expense/overdue-planned-modal.tsx`
  - 작업:
    1. 결제 예정일보다 이른 날짜에 결제 확정 시 기존 남은 잔여일수에 연장 일수(`interval_days`, 기본 30일)를 누적 가산하는 계산 로직(`calculateNextIntervalTargetDate`) 및 다음 회차 `PLANNED` 자동 생성 함수(`createNextIntervalSubscriptionExpense`) 구현.
    2. 결제 확정 모달(`ExpenseModal`) 결제 성공 시 `template_id`를 인식하여 조기 결제일 경우 기존 예정일 기준 연장된 다음 회차를 즉시 생성하도록 연동.
    3. 누적 충전형 구독 결제 환불(취소) 시 충전했던 일수만큼 다음 예정 회차(`PLANNED`)의 예정일에서 차감(롤백)하는 함수(`calculateRollbackIntervalTargetDate`, `rollbackIntervalSubscriptionExpense`) 구현 및 지출 상세/환불 모달(`ExpenseDetailModal`) 연동.
    4. 소비 페이지(`/dashboard/expenses`) 정기 구독 카드의 `[누적 충전형 n일]` 옆 잔여일수 배지 텍스트를 `[남은 n일]`에서 `[n일]`로 간결화.
  - verify: 단위 테스트(조기/당일/만료후 결제일 산출, 자동 생성, 환불 시 일수 롤백 차감, 배지 텍스트) 12개 추가 통과, Vitest 40개 파일 229개 테스트 100% 통과, Next.js 14 정적 export 빌드 15개 페이지 성공.
- [x] 12.3 사용자 지정 게임 아이콘 전역 적용, 픽업 과금 차트 다중 색상 및 캘린더 커스텀 배경·글래스모피즘 타일 구현 (2026-10-17 ~ 2026-10-19)
  - 대상 파일: `src/lib/storage-upload.ts`, `src/lib/calendar-bg-storage.ts`, `src/components/calendar/calendar-bg-customizer.tsx`, `src/components/calendar/desktop-calendar.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/expenses/page.tsx`
  - 작업:
    1. **사용자 지정 게임 아이콘 전역 적용 및 픽업 차트 다중 팔레트** (`2026-10-17`): `downloadUserIcon` 커스텀 아이콘을 대시보드 달력 타일, 선택일 사이드바, 소비/구독 내역 전반에 기본 아이콘보다 우선 적용하고, 픽업별 과금 분석 그래프 및 순위 리스트에 8색 다중 팔레트(`PICKUP_CHART_PALETTE`) 적용.
    2. **브라우저 로컬 저장소(IndexedDB) 기반 커스텀 배경 보관** (`2026-10-17 ~ 2026-10-18`): `chronoledger_calendar_bg`에 사용자별 이미지 Blob과 설정(`opacity`, `tileOpacity`, `blur`) 영구 보관, 원본 업로드 허용 용량 **50MB(`MAX_BG_FILE_SIZE_BYTES`)** 확대 후 최대 1920×1080 Canvas WebP 리사이징/압축 저장.
    3. **글래스모피즘 타일 및 개별 투명도 조절**: 가독성 보호용 반투명 오버레이(`bg-surface/15`), 날짜 타일 글래스모피즘(`rgb(var(--surface) / tileOpacity)` + `backdrop-blur-[1px]`), **배경 투명도 슬라이더(10%~90%)**, **날짜 타일 투명도 슬라이더(0%~90%)**, 블러 효과 단계(Off/약함/보통) 토글, 날짜/요일/일정 배지 텍스트 그림자(`drop-shadow`) 보강.
    4. **오늘 날짜 황금색(`#EFBF04`) `오늘` 배지 추가** (`2026-10-19`): 달력 타일 내 오늘(`day.isToday`) 날짜 숫자 우측에 황금색 `#EFBF04` 배경의 `오늘` 캡슐 배지(`data-testid="today-badge-..."`) 노출.
  - verify: 대용량(50MB) 이미지 리사이징/압축 및 배경(10~90%)/타일(0~90%) 투명도 클램핑 검증(`calendar-bg-storage.test.ts`), 가독성 오버레이·배경 레이어·타일 투명도·황금색 `오늘` 배지 렌더링 검증(`desktop-calendar.test.tsx`), 설정 컨트롤러 조작 검증(`calendar-bg-customizer.test.tsx`), Vitest 42개 파일 241개 테스트 100% 통과, Next.js 14 정적 export 빌드 성공.
- [x] 12.4 개인 메모 저장 안정화(Update/Insert 분기 및 Unique 제약 보강) (2026-10-19)
  - 대상 파일: `src/app/dashboard/page.tsx`, `src/app/dashboard/page.test.tsx`, `md/SCHEMA.sql`, `md/MIGRATION_PHASE12_MEMO_FIX.sql`
  - 작업:
    1. 원격 Supabase DB에 `(user_id, target_date)` 복합 유니크 제약이 누락된 경우 `.upsert(..., { onConflict: "user_id,target_date" })` 호출 시 발생하던 `42P10` 에러를 해결하기 위해, 기존 메모 `id` 유무에 따라 명시적 `.update()` 또는 `.insert()`로 분기하고 `23505` 충돌 시 `.update()` 폴백 처리.
    2. 중복 행 자동 정리 및 `uq_personal_memos_user_target_date` 고유 제약 조건을 보강하는 마이그레이션 스크립트(`md/MIGRATION_PHASE12_MEMO_FIX.sql`) 추가.
  - verify: 신규 메모 `.insert()` 및 기존 메모 `.update()` 분기 단위 테스트 통과, Vitest 42개 파일 242개 테스트 100% 통과.
- [x] 12.5 대시보드 요약 카드 진행률 개편, 100% 포인트 할인(방식 A), 사이드바 드롭다운 탭 및 모바일 바텀시트 터치 개선 (2026-10-19)
  - 대상 파일: `src/lib/budget-calculations.ts`, `src/lib/payment-calculations.ts`, `src/components/expense/expense-modal.tsx`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/mobile-drawer.tsx`, `src/components/calendar/calendar-bg-customizer.tsx`, `src/app/dashboard/page.tsx`
  - 작업:
    1. **요약 카드 진행률 및 잔여 예정 지출 표시**: 당월 예상 지출 대비 확정 지출 비율(`(confirmedExpense / expectedExpense) * 100`)로 진행률 바를 개편하고, 좌측 `진행률 n%`, 우측 잔여 예정 지출(`expectedExpense - confirmedExpense`)원 표시 (`calculateConfirmedExpense` 함수 추가).
    2. **100% 포인트 할인 허용(방식 A) 및 플랫폼별 포인트 지갑 강제 동기화**: `할인 (원)`을 총 원화 할인액, `사용 포인트 (P)`를 차감 포인트 수량으로 취급하여 정가 100% 할인(실결제액 0원) 결제를 허용하고, 결제 플랫폼(`GOOGLE_PLAY`/`GALAXY_STORE`)과 포인트 지갑을 1:1 고정(`disabled`) 동기화하며 `OTHER` 선택 시 포인트 입력을 비활성화.
    3. **사이드바 카드 배치 순서 및 선택일 드롭다운 탭 추가**: 사이드바 순서를 `요약` $\to$ `선택일 상세` $\to$ `스토어 포인트`로 재배치하고, 선택일 상세 카드 내 `[게임 일정 | 지출 내역 | 메모]` 드롭다운 선택기를 추가하여 선택한 섹션만 깔끔하게 노출.
    4. **모바일 바텀시트(`MobileDrawer`) 메모 작성/저장 터치 버그 해결 및 배경 설정기 모바일 반응형 개선**: Vaul 드래그 가로채기 방지를 위해 `data-vaul-no-drag` 속성과 `onPointerDown`/`onMouseDown` 포커스 유지 가드를 적용하고, `CalendarBgCustomizer` 팝오버 폭(`max-w-[calc(100vw-2rem)]`) 및 슬라이더 터치 영역을 개선.
  - verify: 단위 테스트(`budget-calculations.test.ts`, `payment-calculations.test.ts`, `expense-modal.test.tsx`, `hero-sidebar.test.tsx`, `dashboard/page.test.tsx`) 전체 갱신 및 추가 검증 완료, `npx tsc --noEmit` 0 에러, Vitest 42개 파일 / 247개 테스트 100% 통과, `npm run build` 정적 15개 페이지 빌드 성공.
- [x] 12.6 모바일 초소형 뷰포트(360px 이하) 타일·배지 세부 최적화 및 바텀시트 즉시 연동 (2026-10-19)
  - 대상 파일: `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/calendar-game-filter.tsx`, `src/components/calendar/mobile-drawer.tsx`, `src/app/dashboard/page.tsx`
  - 작업:
    1. **모바일 일정 유형별 컬러 도트 분리 표시**: 모바일(`< md`) 달력 타일 우측 상단에 게임 일정 시작일(`is_start_date`)을 유형별 색상 점(`VERSION` 초록 `bg-success`, `PICKUP` 파랑 `bg-primary`, `CONTENTS` 보라 `bg-purple-500`)과 메모 회색 점(`bg-content-muted`)으로 나란히 분리 표시하고 360px 이하 초소형 타일 간격(`gap-0.5 sm:gap-1`) 최적화.
    2. **모바일 당일(Today) 타일 금색 테두리 강조 및 데스크톱 전용 배지 처리**: 360px 이하 초소형 화면에서 두 자리 날짜 숫자와 `'오늘'` 글자 배지 및 도트가 겹치는 현상을 방지하기 위해 모바일(`< md`)에서는 오늘 타일 테두리만 금색(`#EFBF04`, `max-md:border-[#EFBF04] max-md:ring-1 max-md:ring-[#EFBF04]/70`)으로 강조하고, `'오늘'` 텍스트 배지는 데스크톱(`hidden md:inline-flex`)에서만 표시.
    3. **모바일 달력 날짜 타일 터치 시 바텀시트(`MobileDrawer`) 즉시 오픈**: 모바일 뷰포트(`< 900px`)에서 달력 날짜 타일을 터치/클릭하면 해당 날짜 선택과 동시에 `'선택일 상세'` 바텀시트(`MobileDrawer`)가 즉시 열리도록 `open`/`onOpenChange` 제어 상태 연동(하단 `'선택일 상세'` 버튼도 함께 유지).
    4. **초소형 뷰포트 팝오버 가로 넘침 방지**: `CalendarGameFilter` 드롭다운 팝오버에 `max-w-[calc(100vw-2rem)]`을 적용하여 320px~360px 화면에서 좌우 넘침 차단.
  - verify: 모바일 일정 유형별 도트/오늘 금색 테두리/데스크톱 전용 배지 단위 테스트(`desktop-calendar.test.tsx`) 및 모바일(360px) 날짜 타일 클릭 시 바텀시트 오픈 테스트(`dashboard/page.test.tsx`) 통과, Vitest 42개 파일 252개 테스트 100% 통과, Next.js 14 정적 export 빌드 성공. *(남은 실기기 점검은 Phase 7.4 Android PWA 실기기 검증과 함께 수행)*
- [x] 12.7 관리자 공식 일정 목록 만료 일정(`end_date < today`) 표시 제외 및 필터링 강화 (2026-10-19)
  - 대상 파일: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`
  - 작업:
    1. `fetchSchedules`에서 `getKstToday`로 KST 오늘 날짜를 구하고 Supabase 조회에 `.gte("end_date", today)` 필터 적용.
    2. 응답 데이터에 대해 클라이언트 측 `.filter((s) => s.end_date >= today)` 방어 로직을 적용하여 공식 일정 목록, 탭 배지 카운트, 게임 필터 카운트, 페이지네이션에서 만료된 일정 제외.
    3. `src/app/admin/page.test.tsx`에 `gte` 모의 메서드 지원 및 만료 일정 제외/카운트 단위 테스트 추가.
  - verify: `src/app/admin/page.test.tsx` 단위 테스트(12개) 통과, `npx tsc --noEmit` 0 에러, Vitest 42개 파일 253개 테스트 100% 통과.
- [x] 12.8 관리자 페이지 중복 네비게이션 정리 및 [지난 일정] 조회·관리 모달 구현 (2026-10-19)
  - 대상 파일: `src/app/admin/page.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/page.test.tsx`
  - 작업:
    1. **중복 네비게이션 배너 정리**: `AdminLayout` 상단 헤더 탭([일정 관리] / [요청 관리])과의 중복을 해소하기 위해 `/admin` 및 `/admin/requests` 본문 상단 배너 박스(데이터 제안 대기열/관리자 콘솔 바로가기) 제거.
    2. **[지난 일정] 조회 및 관리 모달(`Dialog`) 신설**: 공식 일정 관리 툴바에 [지난 일정] 버튼(`History` 아이콘)을 추가하고, 클릭 시 Supabase `.lt("end_date", today)` 쿼리로 만료된 과거 일정 목록 로드.
    3. **다이얼로그 내 탐색 및 관리 연동**: 게임별 필터링, 검색, 8개 단위 페이지네이션(`PAST_SCHEDULES_PER_PAGE = 8`) 지원 및 카드별 [수정]·[삭제] 버튼을 기존 수정 폼 모달 및 삭제 확인 모달과 안전하게 연동(`returnToPastModal` 플래그로 완료/취소 시 지난 일정 모달 복귀 및 목록 자동 갱신).
    4. **테스트 및 검증**: `src/app/admin/page.test.tsx`에 `lt` 쿼리 모킹 및 지난 일정 모달 오픈/필터링/수정/삭제 단위 테스트 추가.
  - verify: `src/app/admin/page.test.tsx` 15개 단위 테스트 통과, Vitest 42개 파일 / 256개 테스트 전체 통과 (100% PASS), `npm run build` 정적 15개 페이지 export 빌드 성공.
- [x] 12.9 Google OAuth 로그인 버튼 디자인 개선 및 OAuth 콜백 화면 디자인 시스템 통일 (2026-10-19 ~ 2026-10-20)
  - 대상 파일: `src/app/auth/page.tsx`, `src/app/auth/callback/page.tsx`, `src/app/auth/page.test.tsx`, `src/app/auth/callback/page.test.tsx`
  - 작업:
    1. **Google OAuth 로그인 버튼 디자인 및 UI 피드백 개선**: Google 공식 브랜드 가이드라인에 부합하는 4색(Blue, Green, Yellow, Red) 'G' 멀티컬러 SVG 아이콘 적용, 로그인 진행 시 회전 스피너(`Loader2 animate-spin`) 및 `"Google 연결 중..."` 텍스트 노출과 `disabled` 처리로 중복 클릭 방지.
    2. **OAuth 콜백 화면 디자인 시스템 통일 및 카드 레이아웃 개선**: `/auth/callback` 페이지를 앱 전역 다크 테마(`data-theme="dark"`, `bg-app`, `text-content`) 및 `Card` 중앙 레이아웃으로 일원화. "ChronoLedger" 브랜드 타이틀/서브카피, `Loader2` 회전 스피너, 진행 상태 문구(`role="status"`, "Google 인증을 확인하고 있습니다..."), 에러 발생 시 경고 카드(`role="alert"`, `AlertCircle`) 및 [로그인 화면으로 돌아가기] 버튼 제공.
  - verify: 단위 테스트 보강 (`auth/page.test.tsx`, `auth/callback/page.test.tsx`), Vitest 42개 파일 / 260개 테스트 전체 통과 (100% PASS), `npm run build` 정적 15개 페이지 export 빌드 성공.
- [x] 12.10 모바일 달력 타일 도트 아이콘 우측 상단 세로 정렬 개선 (2026-10-20)
  - 대상 파일: `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/desktop-calendar.test.tsx`
  - 작업: 모바일 달력 타일 우측 상단 도트 컨테이너 클래스를 기존 가로 정렬(`flex md:hidden items-center gap-0.5 sm:gap-1 shrink-0 pt-0.5`)에서 데스크톱과 일치하는 세로 정렬(`flex md:hidden flex-col items-end gap-1 shrink-0 pt-0.5`)로 변경하여 버전/픽업/콘텐츠/메모 도트가 우측 상단에 수직으로 깔끔하게 나열되도록 설정.
  - verify: 모바일 도트 컨테이너 클래스(`flex-col`, `items-end`, `gap-1`) 단위 테스트 보강(`desktop-calendar.test.tsx`), Vitest 42개 파일 260개 테스트 100% PASS, Next.js 14 정적 빌드(`npm run build`) 성공.
- [x] 12.11 모바일 화면 UI 오버플로우 해결 (수동 보정 내역 모달, 관리자 페이지네이션, 소비 페이지 픽업 과금 분석 카드) (2026-10-26)
  - 대상 파일: `src/components/ui/dialog.tsx`, `src/components/wallet/store-wallet-adjust-history-modal.tsx`, `src/app/admin/page.tsx`, `src/app/dashboard/expenses/page.tsx`
  - 작업:
    1. **모달(`DialogContent` & `StoreWalletAdjustHistoryModal`) 모바일 화면 이탈 해결**:
       - `DialogContent`의 grid 직계 자식 `min-width: auto` 팽창 방지를 위해 `grid-cols-1 overflow-x-hidden p-4 sm:p-6` 적용.
       - `StoreWalletAdjustHistoryModal`의 `DialogContent`에 `w-[calc(100%-1.5rem)] sm:max-w-2xl overflow-x-hidden` 보강, 헤더 텍스트 래퍼에 `pr-7 min-w-0` 및 `break-words` 적용으로 우측 상단 닫기(`X`) 버튼 겹침 방지.
       - 플랫폼 필터 바 컨테이너를 `flex-wrap min-w-0`으로 변경하여 모바일에서 '네이버페이' 버튼 잘림 해결.
       - 내역 리스트 영역과 개별 레코드 카드에 `min-w-0`, 사유 텍스트 `break-words`, 보정 후 잔액 영역 `shrink-0` 적용.
    2. **관리자 페이지(`/admin`) 공식 일정 및 게임 목록 페이지네이션 반응형 개선**:
       - 페이지네이션 래퍼를 `flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full`로 변경.
       - 페이지 번호 버튼 컨테이너를 `flex flex-wrap items-center justify-center gap-1`로 변경하고, 번호 버튼 크기를 모바일 `h-7 w-7 sm:h-8 sm:w-8 p-0 text-xs`, 이전/다음 버튼을 `h-7 sm:h-8 px-1.5 sm:px-2 text-xs`로 최적화.
    3. **소비 페이지(`/dashboard/expenses`) 픽업별 과금 분석 & 순위 카드 반응형 개선**:
       - 페이지 최상위 컨테이너에 `w-full overflow-x-hidden` 추가로 모바일 가로 스크롤/쏠림 원천 차단.
       - `게임 픽업별 과금 분석` 카드 내부 좌측 차트 영역(`lg:col-span-7`) 및 우측 순위 카드 영역(`lg:col-span-5`)에 `min-w-0 w-full overflow-hidden` 적용.
       - 픽업 순위 리스트 행 좌측 영역을 `flex items-center gap-2 min-w-0 flex-1 overflow-hidden`으로 수정하여 긴 픽업 이름과 `동시 픽업` 배지가 카드 우측을 밀어내지 않고 말줄임(`truncate`)되도록 보완.
       - 지출 내역 및 구독 탭 하단 페이지네이션 컨테이너에 `flex-wrap justify-center` 추가.
  - verify: 단위 테스트(`store-wallet-adjust-history-modal.test.tsx`, `dashboard/expenses/page.test.tsx`) 통과.

- [x] 12.12 구글 플레이 포인트 적립 누락 해결 및 1포인트당 n배(0.1% × n) 고정 부스트 수식 재설계 (2026-10-26)
  - 대상 파일: `src/lib/payment-calculations.ts`, `src/lib/payment-calculations.test.ts`, `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-modal.test.tsx`, `src/app/dashboard/expenses/page.tsx`, `sql/SCHEMA.sql`, `sql/MIGRATION_STORE_EVENT_EARN.sql`
  - 작업:
    1. **포인트 미사용 결제 시 스토어 포인트 적립 누락 버그 해결**: `ExpenseModal`에서 `usedPoints === 0`일 때도 `pointPlatform: activePointPlatform`을 정상 전달하여 `process_expense_payment` RPC 적립 누락 차단. 예정 지출 등록/수정 시 `point_platform` 보존 및 모달 재오픈 복원 연동.
    2. **구글 플레이 부스트 고정 적립률(`0.1% × n배`) 재설계**: 등급 무관 기본 1,000원당 `n`P(`0.1% × n배`)로 고정 계산하도록 `calculateStoreEventEarn` 수식 재설계 및 안내 UI 문구 명확화.
    3. **스토어 지갑 미생성 안전망 보강**: `process_expense_payment` RPC에서 스토어 지갑 미생성 시 기본 등급(`BRONZE` / `GENERAL`)으로 자동 생성(`ON CONFLICT DO NOTHING`) 후 적립 처리.
    4. **단위 테스트 및 빌드 검증**: 변경 수식 및 모달 전달 파라미터 단위 테스트 보강.
  - verify: Vitest 42개 파일 262개 테스트 통과, 정적 빌드(`npm run build`) 성공 (커밋 `7307b99`, Gemini 4 Argon 코드 리뷰 통과).

- [x] 12.13 게임별 상시 메모 기능 추가 (/dashboard/games 구독 게임 카드 연동 및 user_games.memo 확장) (2026-10-27)
  - 대상 파일: `sql/SCHEMA.sql`, `sql/MIGRATION_USER_GAME_MEMO.sql`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`
  - 작업:
    1. **DB 스키마 확장 및 마이그레이션**: `user_games` 테이블에 `memo TEXT` 컬럼 추가 (`sql/MIGRATION_USER_GAME_MEMO.sql` 및 `sql/SCHEMA.sql` 반영).
    2. **구독 게임 상시 메모 다이얼로그(`Dialog`) UI 구현 및 카드 높이 균일화**: `UserGameRow`에 `memo` 필드 추가, 상시 메모 작성/수정 방식을 `[일정 보기]`와 일관된 중앙 팝업 다이얼로그로 개편(`h-56` 세로 스크롤 `Textarea`), 카드 내부 메모 영역 `h-20 overflow-y-auto` 적용으로 그리드 카드 높이 균일 유지, `trim` 후 빈 문자열은 `null` 저장, 본인 소유(`eq("id", ug.id).eq("user_id", user.id)`) 안전 갱신 및 로컬 상태 동기화.
    3. **모바일 반응형 보강**: 구독 게임 목록 하단 페이지네이션에 `flex-wrap justify-center` 적용.
    4. **단위 테스트 보강**: 상시 메모 표시, 신규 작성 및 trim 저장, 비우기(null) 저장, 취소 시 미호출, 저장 실패 시 안내 및 편집 유지 등 5개 단위 테스트 케이스 추가.
  - verify: Vitest 42개 파일 267개 테스트 100% 통과, 정적 빌드(`npm run build`) 성공 (커밋 `53fbd26`, `d75310d`, Gemini 4 Argon 코드 리뷰 통과).

- [x] 12.14 모바일 캘린더 배경 커스터마이징 팝오버 화면 이탈 해결 및 모바일 배경 이미지 리사이징 최적화 (2026-10-28, `f272bfd`)
  - 대상 파일: `src/components/calendar/calendar-bg-customizer.tsx`, `src/components/calendar/desktop-calendar.tsx`, `src/lib/calendar-bg-storage.ts`
  - 작업:
    1. 모바일에서 캘린더 헤더 줄바꿈(flex-wrap) 시 좌측 끝에 위치한 [배경 설정] 버튼의 팝오버(absolute right-0)가 화면 좌측 바깥으로 잘리는(overflow-hidden 클리핑) 문제를 해결 (모바일 좌측 기준 정렬 left-0 sm:left-auto sm:right-0 또는 모바일 중앙 모달/고정 위치 적용).
    2. 현재 데스크톱 가로형 고정 해상도(1920×1080)로만 동작하는 compressCalendarBgImage / calculateScaledDimensions 리사이징 로직을 점검하여, 모바일 뷰포트 및 세로형 이미지 비율에 맞춘 리사이징·표시 최적화 적용.
  - verify: 모바일(360px~412px) 및 데스크톱 뷰포트에서 배경 설정 패널 위치·리사이징 단위 테스트 통과.
  - 결과: 팝오버 `left-0 sm:left-auto sm:right-0` 적용, `calculateScaledDimensions`가 세로형 이미지는 1080×1920 상자로 축소(예: 1080×1920 원본 유지, 1440×3200 → 864×1920). 팝오버 정렬·리사이징 단위 테스트 추가. 실기기 시각 확인은 미수행.

- [x] 12.15 Supabase SQL Editor 실행용 SQL 문서(sql/*.sql) 분류 및 통합·정리 (`완료` - 커밋 `cee2b76`, Claude Opus)
  - 대상 파일: `sql/*.sql` (현재 `SCHEMA.sql`, `MIGRATION_*.sql` 등 16개 파일), `supabase/migrations/`
  - 작업: SQL Editor 입력을 위해 생성했던 산재된 마이그레이션·패치·시드·더미·테스트 SQL 문서들을 역할별(① 최신 통합 마스터 스키마, ② 미적용/운영 마이그레이션, ③ 시드·더미·스모크 테스트, ④ 아카이브)로 분류·통합하고 실행 순서 가이드를 정리.
  - verify: 통합된 SQL 스크립트의 문법·멱등성 점검 및 문서 참조 경로 동기화.
  - 결과: `sql/{migrations,seed,tests,archive}/` 분류, [`sql/README.md`](../sql/README.md) 작성. PGlite 빈 DB에서 SCHEMA 적용·migrations 2회 멱등·seed PASS. SCHEMA 신규 설치 결함 3건 수정. `supabase/migrations/`는 CLI 이력 때문에 유지.
- [x] 12.15-F1 `sql/tests/TESTS.sql` WAL-01 이후 단언을 현행 결제/적립 RPC에 맞게 갱신 (`완료` - 커밋 `cb0b92c`, Claude Opus. 구독 템플릿 직접 DELETE 정책 제거 포함)
- [x] 12.15-F2-a 운영 Supabase SQL Editor에서 sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql 실행 완료 (2026-10-29 사용자 실행 완료)
- [x] 12.15-F2-b src/types/database.types.ts를 최신 sql/SCHEMA.sql 테이블(user_games.memo, subscription_templates) 및 11개 인자 process_expense_payment 등 전체 RPC 시그니처에 맞게 동기화 (담당: Claude Sonnet) (`완료` - 커밋 `38d3f71`, Claude Opus 통합 리뷰 PASS)
- [x] 12.15-F2-c 원격 DB 정합성 점검: `sql/README.md` B표 확인 쿼리 실행(특히 9개 인자 `process_expense_payment` 잔존 여부) 및 전용 테스트 프로젝트에서 `TESTS.sql` 실행 확인 (사용자 수동) (`완료` - 2026-11-02)
  - 결과: `process_expense_payment` 11개 인자·`update_confirmed_expense_metadata` 5개 인자, pg_cron 작업·`user_games.memo`·`public.users`·가입 트리거 2종 정상, 템플릿 직접 DELETE 정책 0. 운영에 누락돼 있던 `uq_personal_memos_user_date`는 `MIGRATION_MEMO_UNIQUE.sql`로 적용, 구 PHASE9 `game_schedules` 정책 1건 DROP. 신규 테스트 프로젝트(`SCHEMA.sql` 설치)에서 `TESTS.sql` 최종 PASS.
- [x] 12.15-F3 `database.types.ts` 리뷰 P3 후속: SQL DEFAULT/nullable 인자 타입을 보정하고 `createClient<Database>`를 연결해 타입 불일치를 검출한다 (`완료` - 커밋 `c075045f`, GPT Codex; Gemini 4 Argon 통합 리뷰 `7243c3b` PASS).
  - `SCHEMA.sql` 기준 필수 인자(`admin_create_game.p_default_icon_url`, `approve_game_request.p_default_icon_url`, `set_user_finance_settings.p_default_budget`)는 필수로 유지하고, `process_expense_payment`, `update_confirmed_expense_metadata`, `reject_game_request`, `reject_schedule_request`, `update_store_wallet_settings`, `adjust_wallet_balance`의 nullable/optional 인자와 `game_schedules`·`game_requests`·`schedule_requests` 리터럴 유니온 타입을 스키마·호출부와 정렬했다.
  - Supabase client에 `Database` 제네릭을 연결하고 노출된 호출부 타입 불일치를 정리했다. `tsc --noEmit`, 전체 Vitest(44파일 302테스트) 및 ESLint 통과; 통합 리뷰(`7243c3b`) 및 `main` 병합 완료.

- [x] 12.16 공식 일정 보기에서 "/" 구분자 입력 시 자동 줄바꿈 표시 (2026-10-28)
  - 대상 파일: `src/app/dashboard/games/page.tsx`, `src/app/dashboard/games/page.test.tsx`
  - 작업: 게임 페이지([일정 보기] 공식 일정 중앙 팝업 다이얼로그)에서 `sch.title` 및 `sch.memo`에 "/"가 포함된 경우 `split("/").map(part => part.trim()).filter(Boolean)`으로 분리하여 각 줄 단위 블록(`span className="block"`)으로 줄바꿈 렌더링하도록 개선.
  - verify: `src/app/dashboard/games/page.test.tsx` 단위 테스트 통과 (13개 테스트 PASS).

- [x] 12.17 모바일 PWA 설치 시 홈 화면 및 Android WebAPK 앱 표시 이름 `ChroLog` 단축 및 SW v5 갱신 (2026-10-28 ~ 2026-10-29)
  - 대상 파일: `public/manifest.json`, `public/sw.js`, `src/app/layout.tsx`, `src/components/pwa/sw.test.ts`
  - 작업: 모바일 Chrome 및 Android WebAPK 설치 창/홈 화면에서 `ChronoLedger`가 `ChronoLe...`로 끊어지는 문제를 원천 해결하기 위해 `manifest.json`의 `name`과 `short_name`을 모두 `"ChroLog"`로 동기화하고 `description`은 `"ChronoLedger - 게임 일정 및 지출 관리 매니저"`로 보완. `layout.tsx`의 `appleWebApp.title`도 `"ChroLog"` 유지. 모바일 브라우저의 서비스 워커 및 캐시된 `manifest.json`을 강제 갱신하기 위해 `public/sw.js`의 `SHELL_CACHE` 버전을 `"chronoledger-shell-v5"`로 증가.
  - verify: `src/components/pwa/sw.test.ts` 단위 테스트(SHELL_CACHE v5 및 manifest name/short_name 단언) 추가 및 통과, 정적 빌드(`npm run build`) 통과.

- [x] 12.18 모바일 대시보드(`/dashboard`) 선택일 상세 드로어(`MobileDrawer`) 오픈 시 스마트폰 내장 뒤로 가기 연동 (2026-10-28, `f272bfd`)
  - 대상 파일: `src/components/calendar/mobile-drawer.tsx`, `src/app/dashboard/page.tsx`, `src/components/calendar/mobile-drawer.test.tsx`
  - 작업: 모바일 환경에서 선택일 상세 드로어(`MobileDrawer`)가 열린 상태에서 스마트폰 내장(하드웨어/제스처) 뒤로 가기 실행 시, 이전 페이지(소비, 게임, 관리자 등)로 라우트가 이탈하지 않고 선택일 상세 드로어만 닫혀 달력 타일 화면으로 돌아가도록 브라우저 History API(`window.history.pushState` 및 `popstate` 이벤트) 연동. 사용자가 드로어를 딤 클릭/스와이프로 직접 닫을 때는 푸시된 히스토리 엔트리를 정리(`history.back()`)하여 히스토리 정합성 보장.
  - verify: 드로어 오픈 후 `popstate` 발생 시 페이지 이동 없이 드로어 닫힘 동작 단위 테스트 통과.
  - 결과: `mobile-drawer.tsx`에 `useDrawerHistory` 훅 추가(`dashboard/page.tsx` 변경 불필요). Next.js App Router `history.state`(`__NA`) 보존, 직접 닫기 시 `history.back()` 후 popstate 1회 무시, back 처리 중 재오픈 시 popstate 도착 후 push. 단위 테스트 5건 추가. 실기기 Android 뒤로 가기 확인은 미수행.

- [x] 12.19 소비 페이지(`/dashboard/expenses`) 카테고리별 지출 비중 클릭 시 카드 내부 하단에 해당 카테고리 확정 지출 내역 펼침 표시 (`완료` - 커밋 `dd01401`, Claude Sonnet)
  - 대상 파일: `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`
  - 작업 (구체화 확정안):
    1. **클릭 및 토글 인터랙션**: `[카테고리별 지출 비중]` 카드 내 원그래프 조각(`Pie` `Cell`) 또는 하단 `["카테고리 이름" n%]` 범례 버튼을 클릭하면 `selectedCategory` 상태가 활성화되며, 선택된 카테고리를 재클릭하거나 닫기 버튼을 누르면 펼쳐진 목록이 접힘(토글).
    2. **카드 내부 하단 아코디언 리스트 표시**: `[카테고리별 지출 비중]` 카드 내부 하단(`["카테고리 이름" n%]` 그리드 아래)에 선택된 카테고리의 지출 내역 리스트 섹션을 즉시 펼쳐서 표시 (카테고리명, 총 건수·합계 금액 헤더, 닫기 버튼, 내부 스크롤 리스트 `max-h-60 overflow-y-auto`, 개별 항목 클릭 시 `ExpenseDetailModal` 상세 모달 연동).
    3. **집계 기준 일치**: 원그래프 통계 집계 기준과 동일하게 최근/과거 7일 구분 없이 **`status === "CONFIRMED"`(확정 지출)** 상태인 해당 카테고리 내역만 최신순(`target_date` 내림차순)으로 모아 표시.
  - verify: 원그래프/범례 버튼 클릭 시 카드 내부 하단에 해당 카테고리의 `CONFIRMED` 지출 내역만 펼쳐지고 재클릭 시 닫히는 단위 테스트 통과.
  - 결과: `selectedCategory` 상태 관리, 원그래프 조각 및 범례 클릭 토글, 카드 내부 하단 아코디언 내역(헤더 건수/합계/닫기, `max-h-60` 스크롤, `CONFIRMED`만 `target_date` 내림차순), `ExpenseDetailModal` 연동 완료. 접근성(`aria-pressed`, `aria-label`) 적용 및 신규 단위 테스트 2건 추가(`dashboard/expenses/page.test.tsx`, 전체 270개 테스트 통과).

- [x] 12.20 대시보드 홈(`/dashboard`) 선택일 게임 일정 표시 조건(`start_date`/`end_date` 일치) 및 전체 진행 일정 토글 + 정렬 변경
  - 대상 파일: `src/components/calendar/hero-sidebar.tsx`, `src/app/dashboard/page.tsx`, `src/components/calendar/hero-sidebar.test.tsx`
  - 작업 (세부 확정 사양):
    1. **기본 표시 조건 (토글 OFF)**:
       - `VERSION` 일정: `s.start_date === selectedDateLabel`일 때만 표시 (`end_date`에는 표시하지 않음).
       - 그 외 일정(`PICKUP`, `CONTENTS` 등): `s.start_date === selectedDateLabel || s.end_date === selectedDateLabel` (선택일과 시작일 또는 종료일이 일치하는 일정)만 표시.
    2. **진행 중 전체 보기 토글 (토글 ON)**:
       - 선택일 상세 카드 내 `게임 일정` 탭 상단에 토글 버튼을 추가하고, 활성화 시 `VERSION` 일정을 포함한 모든 일정(`VERSION`, `PICKUP`, `CONTENTS`)에 대해 `s.start_date <= selectedDateLabel && selectedDateLabel <= s.end_date`인 진행 중 일정을 모두 표시.
    3. **정렬 기준 변경**:
       - 기본 1차 정렬을 `start_date` **내림차순**(`b.start_date.localeCompare(a.start_date)`)으로 변경하고, 동일 `start_date` 내에서는 `end_date` **오름차순**(`a.end_date.localeCompare(b.end_date)`)으로 정렬.
  - verify: `src/components/calendar/hero-sidebar.test.tsx`에 기본 표시(`VERSION` 시작일만, 타 일정 시작/종료일만), 토글 활성화 시 `VERSION` 포함 전체 진행 일정 표시, `start_date DESC` + 동일 시작일 `end_date ASC` 정렬 단위 테스트 통과.

- [x] 12.21 소비 페이지 `게임 픽업별 과금 분석`을 `게임 카테고리별(게임별) 과금 분석`으로 변경 및 픽업 배너 연결 제거(경량화)
  - 대상 파일: `src/app/dashboard/expenses/page.tsx`, `src/components/expense/expense-modal.tsx`, `src/components/expense/expense-detail-modal.tsx`, `src/app/dashboard/expenses/page.test.tsx`, `src/components/expense/expense-modal.test.tsx`
  - 작업 (세부 확정 사양):
    1. **지출 모달(`expense-modal.tsx`) 픽업 배너 연결 제거 및 버전 일정 유지**:
       - `연결된 버전 일정` 및 `버전 패스형(버전 종료일까지 결제 유예)` 기능은 그대로 유지.
       - `연결된 픽업 일정` UI 및 픽업 배너 연결 관련 상태·로직(`pickupSchedules`, `pickupScheduleId`, `manualPickupId`, `availablePickups`, `versionPickups`, `ALL_CURRENT`, `[PICKUPS:...]` 메모 태그 합성 등)을 전면 제거하고 `pickup_schedule_id`는 `null`로 처리(DB 스키마 하위 호환 유지).
       - `expense-detail-modal.tsx`에서도 `pickupTitle` 표시 줄 제거.
    2. **소비 페이지(`expenses/page.tsx`) `게임별 과금 분석` 전환 및 쿼리 경량화**:
       - 기존 `게임 픽업별 과금 분석` 카드를 `게임별 과금 분석`(게임 카테고리 과금 통계)으로 변경하여, `status === "CONFIRMED"`이고 `category === "게임"`인 확정 지출을 게임별(`game_id` / `games.name`, 미지정 시 `'미지정(기타)'`)로 합산·내림차순 정렬해 가로 막대 차트 및 과금 순위·비중 카드로 표시.
       - 불필요해진 `loadSchedules()`(`game_schedules` 조회), `schedulesMap`, `getExpensePickupIds` 로직을 제거하여 초기 로딩 경량화.
  - verify: 지출 모달 및 소비 페이지 단위 테스트(`expense-modal.test.tsx`, `expenses/page.test.tsx`) 갱신 및 100% 통과.

- [x] 12.22 AI 전용 지침 문서 영문화(토큰 절감) 및 한국어 원본(`*-ko.md`) `docs/archive/agent-rules-ko/` 분리 보관 (`완료` - 커밋 `de71051`, Gemini 3.8 Flash)
  - 대상 파일: `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`, `.agents/rules/*.md` (5종), `.agents/skills/*/SKILL.md` (4종), `docs/archive/agent-rules-ko/*-ko.md`
  - 작업 (세부 확정 사양):
    1. **한국어 원본 아카이빙**: 에이전트 자동 스캔 경로(`.agents/`) 바깥인 `docs/archive/agent-rules-ko/` 폴더를 생성하고, 기존 한국어 지침 문서 8종의 원본을 `*-ko.md` 이름으로 일괄 보관하여 중복 로드를 원천 차단 (`README.md` 작성).
    2. **AI 전용 지침 영문 재작성**: `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`, `.agents/rules/*.md`, `.agents/skills/*/SKILL.md`를 의미 손실 없이 간결한 영문(English)으로 작성하여 매 턴 시스템 프롬프트 토큰 소모량을 절감.
    3. **사용자 소통 및 운영 문서 한국어 유지**: `.agents/rules/language.md`에 사용자 대면 응답·보고 및 `ask_question` 질의/선택지는 반드시 한국어(`Korean`)로 작성하도록 명시하고, 사용자가 직접 열람하는 `docs/` 운영 문서(`handoff.md`, `to-do.md`, `progress.md`, `changelog.md`, `collaboration-guide.md`, `docs/spec/*`)는 한국어를 유지.
  - verify: `docs/archive/agent-rules-ko/` 원본 보존 확인, 영문 지침 링크 및 `markdownlint-cli` 0 errors 통과.
  - 결과: `docs/archive/agent-rules-ko/`에 한국어 원본 8종 및 `README.md` 보관, 활성 지침 영문 전환(`CLAUDE.md` 7~11행 un-backticked `@.agents/rules/...` 임포트 준수), `markdownlint-cli` 0건 통과 (커밋 `de71051`).

- [x] 12.23 지출 모달(`expense-modal.tsx`) 예정 지출 수정·결제 시 기존 사용자 메모 보존 및 소비 페이지 잔여 픽업 주석 정리 (R14) (`완료` - 커밋 `d5522dc`, Claude Sonnet, Gemini 4 Argon 통합 리뷰 완료)
  - 대상 파일: `src/components/expense/expense-modal.tsx`, `src/app/dashboard/expenses/page.tsx`, `src/components/expense/expense-modal.test.tsx`
  - 작업 (세부 확정 사양):
    1. `PlannedExpenseInput` 인터페이스에 `memo?: string | null`을 추가하고, `src/app/dashboard/expenses/page.tsx`의 `handleConfirmPlanned`에서 `memo: expense.memo ?? null`을 전달하도록 보강.
    2. `src/components/expense/expense-modal.tsx`의 `handleSubmit` 내 `EDIT_PLAN`(500행) 및 `PAY`(572행)에서 `mergeEventMemo(null, storeEventResult.eventTag)` 대신 기존 메모(`editingExpense?.memo ?? plannedExpense?.memo ?? null`)를 첫 번째 인자로 전달하여 예정 지출 수정·결제 시 기존 사용자 메모가 증발하지 않고 보존(이벤트 태그 활성 시 병합)되도록 수정.
    3. `src/app/dashboard/expenses/page.tsx`에 남아 있는 구 픽업 관련 주석(`// 픽업 통계 관련 상태`, `픽업 랭킹 및 비중 카드`)을 `게임별 과금 통계` 문맥에 맞게 정리.
  - verify: `src/components/expense/expense-modal.test.tsx`에 예정 지출 수정(`EDIT_PLAN`) 및 예정 지출 결제(`PAY`) 시 기존 메모 보존 및 이벤트 태그 병합 단위 테스트 추가 및 통과.
  - 결과: `PlannedExpenseInput.memo` 추가, `handleSubmit`에서 기존 메모(`editingExpense?.memo ?? plannedExpense?.memo ?? null`)를 추출해 `mergeEventMemo`로 전달하여 수정·결제 시 사용자 메모 보존 및 이벤트 태그 병합, `expenses/page.tsx`에서 예정 메모 전달 및 잔여 구 픽업 주석 정리, 단위 테스트 2건 추가 (커밋 `d5522dc`, 전체 271개 테스트 통과).

- [x] 12.24 구독 템플릿 동기화 및 중지 시 PLANNED 삭제 개편 (R15, 커밋 `1bb175b`; Vitest 20개 및 tsc 통과; SQL 스모크 미실행)
  - 대상 파일: `sql/migrations/MIGRATION_TEMPLATE_PAUSE_DELETE_PLANNED.sql`, `sql/SCHEMA.sql`, `sql/tests/TESTS.sql`, `docs/spec/SRS.md`, `src/lib/subscription-sync.ts`, `src/lib/subscription-sync.test.ts`, `src/components/expense/expense-modal.tsx`
  - 작업 (세부 확정 사양):
    1. **구독 중지 시 PLANNED 완전 삭제**: 구독 중지(`is_active: true → false`) 시 미결제 `PLANNED` 지출을 완전히 물리 삭제(`DELETE`)하고, 구독 재개(`is_active: true`) 시 수정된 템플릿 정보로 새 `PLANNED` 회차가 깨끗하게 재생성되도록 개선. 기존 `TEMPLATE_DEACTIVATION` 취소 행 정리 마이그레이션(`MIGRATION_TEMPLATE_PAUSE_DELETE_PLANNED.sql`) 작성 및 `SCHEMA.sql`, `TESTS.sql`, `docs/spec/SRS.md` 명세 갱신.
    2. **매월 지정일형(`MONTHLY_DAY`) 미래 월 과다 생성 해결**: 대시보드 달력 미래 월(12월, 1월 등) 탐색 시 불필요한 미래 회차가 미리 누적 생성되지 않도록, `MONTHLY_DAY` 템플릿은 언제나 바로 다음 결제 예정 회차 1건만 `PLANNED`로 유지/생성 보장(이미 `PLANNED` 회차가 존재하면 추가 생성 방지, 기존 미래 중복 행 정리). 당월 회차가 결제 확정(`PAY` / `CONFIRMED`)되거나 이미 `CONFIRMED`/`CANCELLED`인 경우 다음 달 회차 1건을 생성.
    3. **버전 패스형(`VERSION_PASS`) 과거 버전 생성 차단**: `game_schedules`에서 `VERSION` 일정 조회 시 `.gte("end_date", today)` 조건을 적용하여 이미 종료된 과거 버전 일정에 대한 `PLANNED` 지출 생성 원천 차단.
  - verify: `src/lib/subscription-sync.test.ts` 단위 테스트 보강 및 통과, 스모크 테스트 정합성 확인.

- [x] 12.25 관리자/게임 모달 정비, 아이콘 자체 WebP Data URL 저장, 비공식 일정 분류 및 설정 토글 (R16, 구현 및 로컬 검증 완료)
  - 대상 파일: `sql/migrations/MIGRATION_UNOFFICIAL_SCHEDULES.sql`, `sql/SCHEMA.sql`, `src/types/database.types.ts`, `src/lib/schedule-preferences.ts`, `src/app/admin/requests/page.tsx`, `src/app/admin/page.tsx`, `src/components/game/game-select-modal.tsx`, `src/components/game/game-modal.tsx`, `src/components/game/request-submission-modal.tsx`, `src/components/ui/game-icon.tsx`, `src/app/dashboard/settings/page.tsx`, `src/app/dashboard/games/page.tsx`, `src/app/dashboard/page.tsx`
  - 작업 (세부 확정 사양):
    1. **중복 UI 제거 및 미구독 게임 필터**: `/admin/requests`의 `[관리자 직접 게임 추가]` 중복 카드 및 핸들러 삭제. `GameSelectModal`에서 현재 사용자가 이미 구독 중(`user_games`)인 게임을 제외하고 미구독 게임만 표시.
    2. **게임 아이콘 자체 WebP Data URL 변환·저장**: 관리자가 게임 등록/수정 및 게임 요청 승인 시 이미지 파일 업로드 또는 외부 이미지 URL 입력에 대해 `resizeImageToWebP`(256×256 WebP)를 거쳐 자체 `data:image/webp;base64,...` Data URL로 변환해 `games.default_icon_url`에 저장(모바일 핫링크 차단/만료 원천 해결). `GameIcon` 컴포넌트에 외부 URL 로드 실패 시 1회 재시도 안전망 추가.
    3. **비공식 일정 DB 스키마 및 관리자/사용자 기능**: `game_schedules` 및 `schedule_requests`에 `is_official BOOLEAN NOT NULL DEFAULT true`, `public.users`에 `show_unofficial_schedules BOOLEAN NOT NULL DEFAULT false` 컬럼 추가(`MIGRATION_UNOFFICIAL_SCHEDULES.sql`, `SCHEMA.sql`, `database.types.ts`). 관리자 일정 추가/수정 및 일정 요청 모달에서 공식/비공식 여부 분류 지원, 계정 설정 페이지(`/dashboard/settings`)에 `비공식 일정(테스트 서버·유출 등) 표시` 토글 버튼 제공, 대시보드 및 게임 페이지 일정 보기에서 토글 설정에 따른 필터링 및 `[비공식]` 배지 표시.
  - verify: 관련 8개 Vitest 파일의 57개 테스트, `npx tsc --noEmit`, `npm run lint` 통과.
  - [x] 후속: 운영 Supabase SQL Editor에서 `MIGRATION_UNOFFICIAL_SCHEDULES.sql`을 수동 적용하고 설정 토글 및 일정 조회를 확인한다. (`완료` - 2026-11-02 사용자 적용, R27)

- [x] 12.26 소비 차트 Y축 아이콘·포커스 테두리·모바일 툴팁 교정, 월별 통계 드롭다운, 활성 구독 총액, 예산 경고 배지 (R17)
  - 대상 파일: `src/app/dashboard/expenses/page.tsx`, `src/app/dashboard/expenses/page.test.tsx`, `src/app/globals.css`, `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/hero-sidebar.test.tsx`
  - 작업 (세부 확정 사양):
    1. **게임별 과금 분석 가로 막대 차트 좌측 Y축 아이콘화**: 좌측 Y축 게임 이름 텍스트를 24×24px 게임 아이콘으로 대체하고, 우측 순위 목록에만 게임 이름 텍스트 유지.
    2. **차트 포커스 테두리 제거 및 모바일 툴팁 이탈 교정**: Recharts SVG 포커스 테두리(`outline: none`, `accessibilityLayer={false}`) 제거 및 모바일 터치 시 `<Tooltip>`이 카드 우측 화면 밖으로 벗어나지 않도록 위치·최대 너비·줄바꿈 교정.
    3. **카테고리별 지출 비중 & 게임별 과금 분석 월별 자동 갱신 및 이전 달 드롭다운**: 두 통계 카드 모두 기본값을 현재 KST 연·월(`YYYY-MM`)로 설정하여 매달 자동 갱신되도록 하고, 각 카드 우측 상단에 월 선택 드롭다운(이번 달, 이전 기록이 있는 과거 연·월, 전체 기간)을 추가해 이전 기록 조회 지원.
    4. **활성 정기 구독 템플릿 총액 표시**: `/dashboard/expenses` 정기 구독 탭 상단에 현재 활성(`is_active === true`) 구독 템플릿들의 총액(전체 합산 및 주기별 소계) 요약 표시.
    5. **홈 대시보드 예산 경고 배지**: `hero-sidebar.tsx` 요약 카드의 `예상 지출: n원` 행 우측에 `budgetAmount > 0` 기준 80% 이상 시 주황색 `[주의: 예산 근접]`, 100% 초과 시 빨간색 `[위험: 예산 초과]` 배지 배치.
  - verify: `expenses/page.test.tsx`, `hero-sidebar.test.tsx` 단위 테스트 갱신 및 전체 통과.

- [x] 12.33 나무위키 등 외부 아이콘 URL 등록 CORS 프록시 폴백·클립보드 붙여넣기 및 전역 no-referrer 적용 (R29, 완료 - 커밋 bf3f1a1, GitHub Copilot, Gemini 4 Argon 리뷰 PASS)
  - 대상 파일: `src/lib/image-resizer.ts`, `src/lib/image-resizer.test.ts`, `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, `src/app/admin/requests/page.tsx`, `src/app/admin/requests/page.test.tsx`, `public/_headers`, `src/app/layout.tsx`
  - 작업: 외부 URL 직접 요청 실패 시 10초 제한 wsrv.nl 프록시 폴백(`image/*` 및 5MB 제한), `/admin` 및 `/admin/requests` 클립보드 이미지 붙여넣기(`onPaste`) 및 WebP Data URL 미리보기/변환, `public/_headers` 및 `layout.tsx` 전역 `Referrer-Policy: no-referrer` 설정.
  - verify: 관련 단위 테스트(28개) 및 전체 Vitest 45개 파일/309개 테스트 통과, `tsc --noEmit`, ESLint 통과.
- [x] 12.34 관리자 게임 목록 외부 HTTP(S) URL 아이콘 배지 및 WebP Data URL 재저장 (R30, `12148ea` 구현 + `334c642f` iteration-02 리뷰 수정, admin 테스트 18개 통과; iteration-02 리뷰 clean, `main` 병합 `7956064`)
- [x] 12.35 비로그인 게스트 모드 공식 일정 열람(R41) 및 게임별 일정 보기 모달 `ON AIR` 상단 고정 + `VERSION` 아코디언 트리 개편(R42) (`ba49f13` DB/RLS + `d5b75eb` UI + `29443b4` iteration-02 게스트·로그인 뷰 `ScheduleDialog` 일원화 및 `ScheduleTree` 보강; Vitest 48파일/396개 통과, `main` 병합 `ce4bed2`)
- [x] 12.36 대시보드·게임·소비 페이지 전반의 카드 패딩·섹션 간격·타이포그래피 밀도 개선 (R44, `d5b75eb`, `main` 병합 `ce4bed2`)
- [x] 12.37 대시보드 상단 오늘/이번 주 요약 카드, 사이드바 일정·예정 지출 `D-n`·기간 진행률 바(R32) 및 월간 캘린더 ↔ 주차별 리스트 뷰 토글(R34) 구현 (`ab930c5` + iteration-02 `be57e71`, `main` 병합 `d09ba5c`)
- [x] 12.38 일정 분류 세분화: `PICKUP` 복각 플래그(`is_rerun`) 및 `BROADCAST`(특별방송) 일정 종류 추가 (R33, DB `9e33ac9` + UI `5ce5d22` + iteration-02 `8c64d98`, `main` 병합 `7436a3b`, 운영 마이그레이션 R46 적용 완료)
- [x] 12.39 대시보드 주차별 리스트 게임별 묶음(R48) 및 공용 `ScheduleTypeBadge` `[픽업 [복각]]` 통합·높이 정렬(R49) 구현 (`d51fba8`, Gemini 4 Argon 정적 리뷰 `clean` `696f23f`, Vitest 52파일/430개 통과, `main` 병합 `23d2699`)

---

### 사용자 추가 검토 확정 과제 (2026-11-09 완료 · Run `r13-4-breakthrough-guest-and-schedule-tree` 병합 `ce4bed2`)
- [x] R41 (`Phase 12.35`). 비로그인 게스트 모드 도입: 로그인 없이 `/dashboard` 및 `/dashboard/games` 진입을 허용하여 전체 승인 게임의 공식 일정(`is_official = true`, `anon` SELECT RLS 정책 추가)을 캘린더·게임별 일정 모달에서 열람할 수 있게 하고, 과금·내 게임 구독·캐릭터 메뉴는 로그인 유도 배너/안내를 표시함 (`ba49f13` DB/RLS + `d5b75eb` UI, `main` 병합 `ce4bed2`)
- [x] R42 (`Phase 12.35`). 게임별 일정 보기 모달 구조 개편(`/dashboard/games`): 상단에 현재 진행 중(`ON AIR`) 일정을 고정 노출하고, 하단에 버전(`VERSION`) 일정을 아코디언 헤더(진행 중 버전 기본 펼침)로 묶어 클릭 시 해당 버전 기간에 속하는 픽업(`PICKUP`)·콘텐츠(`CONTENTS`) 상세 일정이 하위 트리 목록으로 펼쳐지도록 개편함(버전 외 일정은 `기타 일정` 그룹 분리; `d5b75eb` 구현 + `29443b4` iteration-02 게스트·로그인 뷰 `ScheduleDialog` 일원화 및 `ScheduleTree` 보강, `main` 병합 `ce4bed2`)
- [x] R43 (`Phase 13.4`). 캐릭터 로스터 UX 개편(`/dashboard/characters` & `/admin`): ① 캐릭터별 텍스트 메모(`memo`) UI 제거, ② 긴 가로형 카드를 아이콘 중심 컴팩트 타일 그리드로 개편, ③ 즐겨찾기(`is_favorite`) 체크 시 금색 테두리(`ring-2 ring-amber-400`) 표시 및 목록 최상단 노출, ④ 관리자가 게임별 최대 돌파 단계(`games.max_breakthrough`, `0~12`, 기본 `6`)를 지정하고 캐릭터 아이콘 클릭 시 보유·즐겨찾기·돌파 단계(`0..max_breakthrough`)·커스텀 아이콘을 설정하며 보유 캐릭터 아이콘 좌하단에 `n★` 배지로 표시함 (`ba49f13` DB/Types + `8ff4f42` UI, `main` 병합 `ce4bed2`)
- [x] R44 (`Phase 12.36`). 대시보드·게임·소비 페이지 전반의 카드 여백·테두리·타이포그래피 밀도 개선으로 한 화면 정보 가독성 향상 (`d5b75eb`, `main` 병합 `ce4bed2`)
- [x] R45. [운영] Supabase SQL Editor에서 `sql/migrations/MIGRATION_R13_4_BREAKTHROUGH_AND_GUEST_RLS.sql` 적용 후 `sql/README.md` B표 확인 쿼리 확인 (사전 조건: `MIGRATION_R13_CHARACTERS_AND_PRESETS.sql` 적용 완료, 사용자 수동) (`완료` - 2026-11-09 사용자 적용 확인)
- [x] R46. [운영 · 배포 전 필수] Supabase SQL Editor에서 `sql/migrations/MIGRATION_R33_SCHEDULE_RERUN_AND_BROADCAST.sql` 적용 후 `sql/README.md` B표 확인 쿼리 확인. **반드시 R33 포함 빌드 배포(push) 전에 적용**함 (미적용 배포 시 내 요청 내역 로드 실패·BROADCAST/복각 저장 실패, 사용자 수동) (`완료` - 2026-11-09 사용자 적용·검증 확인)
- [x] R47 (`Phase 12.40`). [완료 · `r36-game-detail-and-r47-followup` (`0e15b18`, 리뷰 `e3a4acc`, `main` 병합 `4ffd901`)] ① `src/components/game/user-requests-card.tsx` `schedule_requests` 조회가 `is_rerun` 컬럼 부재(`42703`/`PGRST204`) 시 해당 컬럼 없이 재조회하도록 폴백 추가(`R33-REV-006`, P3), ② 관리자 일정 폼 복각 토글·`originalIsRerun` 수정 페이로드, `RequestSubmissionModal` EDIT 모드 `is_rerun: false` 분기, R33 마이그레이션 오류 문구, `/dashboard/games` ScheduleTree 배지 테스트 보강(`R33-REV-007`, P4) (담당: Claude Sonnet, Fallback: GitHub Copilot)
- [x] R48 (`Phase 12.39`). [완료 · `weekly-game-group-and-rerun-badge` (`d51fba8`, 리뷰 `696f23f`, `main` 병합 `23d2699`)] 대시보드 주차별 리스트를 주차 카드 안에서 게임별 하위 그룹(아이콘·게임명 헤더, 시작일순 일정, 미연결 `기타`)으로 묶음 (2026-11-09 사용자 피드백, 담당: Claude Sonnet)
- [x] R49 (`Phase 12.39`). [완료 · `weekly-game-group-and-rerun-badge` (`d51fba8`, 리뷰 `696f23f`, `main` 병합 `23d2699`)] 공용 `ScheduleTypeBadge`로 일정 종류·복각 배지를 `[픽업 [복각]]` 형태로 통일하고 복각 칩 높이·기준선 불일치 해소(관리자 목록·게임 ScheduleTree·사이드바·주차 리스트), 사이드바 묶음 키에 복각 여부 포함 (2026-11-09 사용자 피드백)
- [x] R52 (`Phase 13.5`). [완료 · `r52-character-template-and-pickup-avatar` (Step 1 명세 `f1b3298` → Step 2 DB `422f8ab` → Step 3 UI `4ff5295` → iteration-01 리뷰 `7a2b1e5` → Amendment A1 `af39b72` → Step 5 DB `51a686f` → Step 6 UI `634d481` → Step 7 iteration-02 재리뷰 `7f3e6d9` clean, `main` 병합 `8a5b478`)] 게임별 동적 캐릭터 템플릿(`character_label`, `character_rank`, `character_class1·2`) 및 캐릭터 페이지, `is_pickup_only` 기반 픽업 전용 카탈로그/요청 제안/승인과 일정 아바타 표시를 완성함. 관리자 탭 가로 스크롤·요청 제목 통합·주차별 게임 접기 UI, 픽업 전용 입력/승격·요청 제안(`pickup_new_characters`), nullable 아이콘(이니셜 아바타 폴백) 및 구 `pickup_image_url` 제거 검증을 마침 — 명세서 [`docs/spec/R52_Character_Template_and_Pickup_Avatar_Spec.md`](spec/R52_Character_Template_and_Pickup_Avatar_Spec.md).
- [x] R53. [운영 · 배포 전 필수] Supabase SQL Editor에서 [`sql/migrations/MIGRATION_R52_CHARACTER_TEMPLATE_AND_PICKUP_AVATAR.sql`](../sql/migrations/MIGRATION_R52_CHARACTER_TEMPLATE_AND_PICKUP_AVATAR.sql) 적용 후 [`sql/README.md`](../sql/README.md) B표 확인 쿼리 확인 (`완료` - 2026-11-10 사용자 적용 및 5행·4행·`true, false, false` 검증 완료)
- [x] R54. [운영 · 배포 전 필수] Supabase SQL Editor에서 [`sql/migrations/MIGRATION_R35_FAVORITE_SCHEDULES.sql`](../sql/migrations/MIGRATION_R35_FAVORITE_SCHEDULES.sql) 적용 후 [`sql/README.md`](../sql/README.md) B표 확인 쿼리 3종(`user_favorite_schedules, true, 2` / `false, true, false` / `1, true`) 확인. **반드시 R35 포함 빌드 배포 전에 적용 권장** (미적용 시 `42P01`/`PGRST205` 빈 집합 폴백으로 동작하나 관심 일정 저장 불가, 사용자 수동) (`완료` - 2026-11-10 사용자 적용·검증 확인)


### 경쟁 서비스(픽업지지) 비교 기반 개선 후보 (2026-11-09 등록 · Gemini 4 Argon 리뷰 확정)
- [x] R32. [우선 높음 · 차기 Run 1 (`dashboard-summary-dday-and-week-list`)] 대시보드 상단 오늘/이번 주 요약 카드(오늘 시작·마감 일정 수, 이번 주 예정 지출 합계) 추가 및 사이드바 일정·예정 지출(`PLANNED`) 카드에 종료/결제 `D-n`·기간 진행률 바 표시 (DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot / Gemini 3.8 Flash)
- [x] R33. [우선 높음 · 완료 (`schedule-rerun-and-broadcast`, Step 1 `9e33ac9`·Step 2 `5ce5d22`·iteration-02 `8c64d98`, `main` 병합 `7436a3b`)] R33. [우선 높음 · Step 1 `9e33ac9`·Step 2 `5ce5d22`·iteration-02 `8c64d98` 완료, Step 5 통합 재리뷰 Claude Opus `▶ READY` (`schedule-rerun-and-broadcast`)] 일정 분류 세분화: `PICKUP` 복각 여부 플래그(`is_rerun BOOLEAN NOT NULL DEFAULT false`) 및 `BROADCAST`(특별방송) 일정 종류 추가, `approve_schedule_request` RPC·캘린더 배지·필터·관리자/요청 모달 반영함. Step 5에서 Base/Target 재리뷰·`main` 병합·R46 운영 마이그레이션 체크리스트를 마감함.
- [x] R34. [우선 높음 · 차기 Run 1 (`dashboard-summary-dday-and-week-list`)] 대시보드 주차별 리스트 뷰 토글(월간 캘린더형 ↔ 주차별 리스트형, KST "이번 주" 강조 및 주간 예정/확정 지출 소계 표시, 모바일 가독성 최적화) (DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot / Claude Opus)
- [x] R35 (`Phase 12.42`). [우선 중간 · 완료 · `r35-favorite-schedules-and-r51-followup` (Step 1 DB `865d0a7` → Step 2 UI `13ca8fa` → Step 3 iteration-01 리뷰 `6c913c2` → Step 4 수정 `129a118` → Step 5 iteration-02 리뷰 `e9d9367` → Step 6 수정 `d8f13ba` → Step 7 Gemini 4 Argon iteration-03 교차 리뷰 `clean` 완료)] 관심 일정(즐겨찾기) 저장(`user_favorite_schedules` + 소유자 RLS + 계정 탈퇴 `purge` 연동), "관심 일정만" 필터 및 관심 일정에서 바로 `[+ 예정 지출 추가]` 모달 프리필 연결 (사용자 소유 테이블·RLS 필요 → Opus 승격 조건 ①, 담당: GPT Codex + Claude Sonnet + Claude Opus / Gemini 4 Argon 리뷰)
- [x] R36 (`Phase 12.40`). [우선 중간 · 완료 · `r36-game-detail-and-r47-followup` (`4fdf99a`, 리뷰 `e3a4acc`, `main` 병합 `4ffd901`)] 게임별 일정·과금 통합 상세 뷰(`/dashboard/games` 일정 보기 확장): 진행 중(ON AIR, D-n·진행 바) / 다음 예정 / 지난 일정 기록(최근 6개월) 구분 + 해당 게임 이번 달/누적 확정 과금액·예정 지출·버전별 지출 요약 결합 (Phase 12.21 R11의 픽업 배너 연결 제거 정책과 정합성 유지, 담당: Claude Sonnet, Fallback: GitHub Copilot)
- [x] R38 (`Phase 12.41`). [완료 · `r38-onboarding-and-game-order` (`c1cb27b`, 리뷰 `66c99f4`, `main` 병합 `b8abcc6`)] 신규 가입 첫 진입 시(구독 게임 0개) 게임 일괄 구독 선택 온보딩 모달 자동 표시 및 내 게임 순서 변경(캘린더 아이콘 정렬 반영; `user_games.sort_order` 추가 시 Opus 승격 조건 ① 적용, 담당: GitHub Copilot / Claude Sonnet)
- [x] R51 (`Phase 12.42`). [후속 · 완료 · `r35-favorite-schedules-and-r51-followup` (`13ca8fa`, Step 7 Gemini 4 Argon iteration-03 교차 리뷰 `clean` 완료)] ① `GameOnboardingModal` 일괄 구독을 `upsert(..., { onConflict: "user_id,game_id", ignoreDuplicates: true })`로 바꿔 타 탭·기기 중복 구독 시 전체 실패 방지(`R38-REV-001`, P4), ② 로그아웃·계정 탈퇴 시 `chronoledger:game-order:<userId>`·`chronoledger:game-onboarding-dismissed:<userId>` localStorage 키 정리(`R38-REV-002`, P4) (담당: Claude Sonnet, Fallback: GitHub Copilot)
- [x] R55 (`Phase 12.43`). [후속 · 완료 · `r55-r56-favorite-hook-and-version-pass-trigger` (`daf9a5a`, Gemini 4 Argon 리뷰 `clean`, `main` 병합 `25b3953`) · `R35-REV-003`(P4) 이관] `/dashboard`·`/dashboard/games`에 중복된 관심 일정 조회·토글 로직을 공용 훅(`src/lib/use-favorite-schedules.ts`)으로 추출하고, 같은 일정의 쓰기 진행 중 재클릭을 무시함 (DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot)
- [x] R56 (`Phase 12.43`). [완료 · `r55-r56-favorite-hook-and-version-pass-trigger` (`5a479a5`, Claude Opus 대체 수행, Gemini 4 Argon 리뷰 `clean`, `main` 병합 `25b3953`) · `R35-REV-005`(P4) 이관] `sync_version_expenses_trigger`가 VERSION 날짜 변경 시 연결된 PLANNED 행의 `target_date`를 무조건 시작일로 바꿔 버전 패스 행(`target_date = end_date`)이 비패스로 보이는 문제 수정: 기존 `target_date = end_date`였던 행은 새 `end_date`를 유지하도록 마이그레이션·`SCHEMA.sql`·`TESTS.sql` 반영 (SQL/트리거 변경 → Opus 승격 조건 ①, 담당: GPT Codex + Claude Opus / Gemini 4 Argon 리뷰)
- [x] R58. [운영] Supabase SQL Editor에서 [`sql/migrations/MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql`](../sql/migrations/MIGRATION_R56_VERSION_PASS_TARGET_DATE_SYNC.sql) 적용 후 [`sql/README.md`](../sql/README.md) B표 확인 쿼리(`SELECT position('R56 version pass' IN pg_get_functiondef('public.sync_version_expenses_trigger()'::regprocedure)) > 0 AS r56_applied;` → `true`) 확인 (사용자 수동) (`완료` - 2026-11-10 사용자 적용·확인 쿼리 `true` 확인)
- [x] R57. [완료 · `r57-character-template-gate-and-validation` (`15c0d14`, 리뷰 `dbf1109`, `main` 병합 `6712a24`)] R57. [진행 중 · 활성 Run (`r57-character-template-gate-and-validation`) Step 1 `▶ READY` (Claude Sonnet) · 2026-11-10 사용자 확인 결함] 관리자 캐릭터 추가 모달의 템플릿 게이트(전체 필터에서 템플릿 없는 게임 선택 시 입력 차단·`[캐릭터 템플릿 생성]` 연결), 템플릿 폼 검증을 DB `is_valid_classification_schema`와 일치(등급 1개 이상 필수·선택지 20개·중복 불가), 축 `key` 입력 제거·자동 비중복 배정, 템플릿 모달 제목·설명 안내, 스키마 CHECK 오류 안내 (DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot / Gemini 3.8 Flash, 리뷰: Gemini 4 Argon)
- [x] R59. [완료 · `main` 직접 수정 `4c849ce` (Base `4697920`), 2026-11-10 사용자 확인 결함] 캐릭터 템플릿 모달 세로 스크롤 복구(`overflow-hidden` 제거) 및 템플릿 흐름의 게임 이름·아이콘 입력 제거·템플릿 컬럼만 저장(상대 경로 아이콘 게임 템플릿 저장 실패 해소)
- [x] R60. [기능 확장 · 완료 · `r60-ai-icon-upscaler` (`38b989d`, 리뷰 `8082c78`, `main` 병합 예정)] PC 데스크톱 환경 한정 저해상도 아이콘 AI 업스케일러 (Waifu2x / ONNX Web) 도입
  - [x] wasm 전용 ONNX Runtime 동적 로딩, PC/WebAssembly·256px 미만 판정, 기존 `resizeImageToWebP` 폴백, 관리자·사용자 요청 흐름의 기본 ON 토글·로딩 상태·중복 제출 방지 구현함.
  - [x] waifu2x cunet/art scale2x 모델과 입력/출력 계약을 `docs/upscaler-model.md`에 기록하고 단위 테스트 추가함.
  - [x] tsc, lint, Vitest 58파일/675개, diff-check, 자리표시자 환경 변수 기반 `npm run build` 통과함.
  - 대상 파일: `src/lib/image-upscaler.ts`, `src/lib/image-resizer.ts`, `src/app/admin/page.tsx`, `src/components/game/schedule-request-modal.tsx` 등
  - 배경:
    - 캐릭터/게임 아이콘 등록 시 원본이 256×256 미만인 저해상도 이미지일 경우 단순 캔버스 Bilinear 확대에 따른 뭉개짐 발생.
    - 모바일 PWA 번들 크기(First Load JS) 및 저사양 모바일 기기의 OOM 리스크를 원천 방지하기 위해 **PC(데스크톱) 환경 한정 + 동적 지연 로딩(Dynamic Import)** 아키텍처 채택.
  - 작업 (주요 요구사항 및 작업 범위):
    1. **동적 모듈 분리 (`src/lib/image-upscaler.ts`)**: `onnxruntime-web` 및 2D 애니메이션 특화 Waifu2x 초경량 ONNX 모델(~2MB, `public/models/waifu2x.onnx`)을 PC 환경 및 저해상도 이미지 입력 시에만 `import()`로 지연 로딩.
    2. **모달 UI 연동 (`src/app/admin/page.tsx` 등)**: 업로드 이미지 가로/세로가 256px 미만인 경우 `[AI 고화질 업스케일 (PC 전용)]` 옵션 노출. PC 환경에서 256px 미만의 저해상도 이미지가 감지되었을 때 해당 옵션은 **기본 활성화(Default Enabled, 기본값 ON)** 상태로 동작하도록 설정(원할 경우 끌 수 있는 토글 스위치는 유지).
    3. **무조건적 안전 폴백(Fallback)**: 모바일 접속, WebGL/WASM 미지원 브라우저, 모델 로드 실패 시 기존 캔버스 리사이저(`resizeImageToWebP`)로 즉시 폴백.
    4. **UI 프리징 방지**: AI 추론 비동기 처리 중 로딩 인디케이터 제공.
  - verify: PC 데스크톱 브라우저에서 256px 미만 이미지 입력 시 Waifu2x ONNX 동적 로딩 및 256×256 고화질 WebP 변환 단위/통합 테스트, 모바일/WASM 미지원 환경 폴백 테스트, 빌드 번들 크기(First Load JS) 영향 없음 확인.
  - 담당 모델: Claude Sonnet (UI/동적 임포트 구현), Fallback: GitHub Copilot / Gemini 3.8 Flash (DB 변경 없음, Opus 승격 조건 비해당).
- [x] R61. [캐릭터·프리셋 UX · 완료 · `main` 병합 `9962a21` · Run `r61-r65-r66-character-admin-quick-fixes` Step 1 `✅ 07e5c89` 구현 완료 (Claude Sonnet), Step 2 리뷰·병합 `▶ READY` (Gemini 4 Argon)] 프리셋 제목 입력란의 예시 `placeholder`("예: 혼돈 전반 파티") 삭제 (`preset-editor-dialog.tsx`, DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot) — 검토 문서 [`docs/character-preset-ux-review.md`](character-preset-ux-review.md) §1
- [x] R62. [캐릭터·프리셋 UX · 완료 · `main` 병합 `e8d9b41` · Run `r62-preset-workspace-desktop` (Step 1 `ffd07b9` Claude Sonnet, Step 2 리뷰 Claude Opus) · 결정: 900px 이상·탭 인라인 편집·저장 버튼] PC 프리셋 탭을 좌측 보유 캐릭터 사이드바 + 우측 프리셋 편집으로 분할하고, 아바타 드래그 또는 슬롯 클릭 → 아바타 클릭으로 특정 슬롯에 배치 (모바일 현행 유지·추후 논의, DB 변경 없음, 결정: 적용 너비 `md`/`lg`, 인라인 편집 vs 넓은 모달, 저장 시점, 담당: Claude Sonnet + Claude Opus 리뷰) — 검토 문서 §2
- [x] R63. [캐릭터·프리셋 UX · 완료 · `main` 병합 `478b137` · Run `r63-character-favorite-sections` (Step 1 `cb5d5be` GitHub Copilot, Step 2 `1781495` Claude Sonnet, Step 3 리뷰 Claude Opus) · 마이그레이션 `MIGRATION_USER_CHARACTER_FAVORITE_ORDER.sql` 운영 적용·검증 완료(사용자, 2026-11-10)] 보유 캐릭터 화면을 즐겨찾기 / 보유 / 미보유 3구역으로 나누고 즐겨찾기 순서를 드래그로 조정 (`favorite_sort_order` 마이그레이션·트리거·RPC·순수 로직 완료, UI·프리셋 선택 목록·통합 리뷰 남음) — 검토 문서 §3
- [x] R65. [캐릭터·프리셋 UX · 완료 · `main` 병합 `9962a21` · Run `r61-r65-r66-character-admin-quick-fixes` Step 1 `✅ 07e5c89` 구현 완료 (Claude Sonnet), Step 2 리뷰·병합 `▶ READY` (Gemini 4 Argon)] 관리자 캐릭터 탭 게임 필터에서 `모든 게임` 제거(기본값 첫 게임), 레어도 필터는 선택한 게임 레어도만 표시 (`src/app/admin/page.tsx`, DB 변경 없음, 담당: Claude Sonnet, Fallback: GitHub Copilot) — 검토 문서 §5
- [x] R66. [캐릭터·프리셋 UX · 완료 · `main` 병합 `9962a21` · Run `r61-r65-r66-character-admin-quick-fixes` Step 1 `✅ 07e5c89` 구현 완료 (Claude Sonnet), Step 2 리뷰·병합 `▶ READY` (Gemini 4 Argon) · 개선 채택: 템플릿 없는 게임에서만 기존 `[+ (명칭) 추가]` 자리에 `[+ 캐릭터 추가]`(픽업 전용 생성) 버튼] 픽업 전용 캐릭터 생성 경로 확인: 관리자 일정(`PICKUP`) 폼의 `[+ 새 픽업 캐릭터]` 또는 사용자 일정 요청 제안 승인으로만 생성되며 캐릭터 탭 직접 생성 버튼 없음 → 채택 시 캐릭터 탭에 템플릿 무관 `[+ 픽업 전용 캐릭터 추가]` 추가 (DB 변경 없음, 담당: Claude Sonnet) — 검토 문서 §6
- [x] R67. [캐릭터·프리셋 UX · 완료 · `main` 직접 수정] 모바일(`md` 900px 미만) 캐릭터 페이지 상단 요청 버튼을 관리자 캐릭터 시스템 명칭 대신 `+ 캐릭터 추가·수정 요청`으로 고정 표시함(PC는 `+ (명칭) 추가·수정 요청` 유지). `RequestSubmissionModal.triggerText`를 `ReactNode`로 확장함 (DB 변경 없음, Claude Opus)
- [x] R68. [캐릭터 UX · 완료 · `main` 직접 수정 `d67921e`] 캐릭터 페이지(보유 목록·프리셋 선택 공용 필터)와 관리자 캐릭터 탭의 캐릭터 이름 검색 입력란 문구를 `검색`으로 통일함(화면 낭독기용 `aria-label="캐릭터 이름 검색"`은 유지, 관리자 일정 폼 픽업 검색란은 범위 밖)
- [x] R69. [일정 UX · 완료 · `main` 직접 수정 `f99e4fb`] 사이드바(단일·묶음 일정)와 게임별 일정 모달 카드의 관심 일정 별 버튼·`+ 예정 지출 추가`를 일정 제목 오른쪽으로 옮겨 카드 줄 수를 줄임(주차별 리스트는 기존부터 오른쪽 배치)
- [x] R70. [일정 UX · 완료 · `main` 직접 수정 `f93ff31`] 주차별 리스트의 각 주차 헤더를 눌러 접기/펼치기, 이번 주만 기본 펼침. 접힌 상태에서도 주간 예정/확정 소계는 헤더에 표시함(게임별 그룹·지출 섹션 기본값은 기존과 동일: 이번 주만 펼침)
- [x] R71. [일정 UX · 완료 · `main` 직접 수정] 픽업 일정 제목 글자가 캐릭터 아바타보다 높게 보이던 문제 보정: 사이드바(인라인 `align-middle`) 제목을 아바타가 있을 때 2px 내리고(`relative top-0.5`), 게임별 일정 창은 첫 줄을 아바타 중심에 맞춤(`pt-1`). 주차별 리스트는 이미 중앙 정렬이라 변경 없음
- [x] R72. [완료 · Run `r64-r72-r73-classification-icons-followups` Step 1 `e17e960`, `main` 병합 `66dd067`] · 후속 · 우선 낮음 · `R66-REV-001`(P4) 이관] `src/lib/pickup-character-registration.ts` 공용 중복 이름 오류 문구에서 '목록에서 선택해 주세요.'를 빼거나 호출부별 안내로 나누고 관련 테스트 2건 갱신 (캐릭터 탭 픽업 전용 추가 대화상자에는 선택할 목록이 없음, DB 변경 없음, 담당: Claude Sonnet)
- [x] R73. [종료 · 손잡이 방식은 사용자 확인 결과 드래그가 원활하지 않아 R76(`@dnd-kit` 그리드 편집)으로 대체함, 2026-11-10] · 후속 · 우선 낮음 · `R62-REV-001`(P4) 이관] 개발 서버에서 PC 프리셋 작업 공간의 실제 드래그(Chromium·Firefox)·900px 경계 전환·키보드(슬롯 선택·Esc)를 확인하고, 보유 캐릭터 화면 즐겨찾기 구역 순서 드래그(`R63-REV-004`)도 함께 확인함. Firefox가 `<button draggable>`(또는 버튼을 감싼 `<li draggable>`)에서 드래그를 시작하지 않으면 드래그 대상을 버튼이 아닌 래퍼(또는 전용 손잡이)로 바꿈 (DB 변경 없음, 담당: Claude Sonnet / 사용자 수동 확인)
- [x] R74. [완료 · 2026-11-10 · Claude Opus · 운영 DB `REVOKE` 적용·권한 확인(`false, true`) 완료(사용자)] [후속 · 우선 낮음 · `R63-REV-001`·`R63-REV-003`(P4) 이관] ① `MIGRATION_USER_CHARACTER_FAVORITE_ORDER.sql`·`SCHEMA.sql`의 `reorder_favorite_characters` 권한 회수를 `FROM PUBLIC, anon`으로 맞춤(마이그레이션은 이미 적용됨 → 파일 수정 후 운영 DB에서 `REVOKE ALL ON FUNCTION public.reorder_favorite_characters(UUID, UUID[]) FROM PUBLIC, anon;` 1줄 추가 실행 필요) ② 미사용 `sortCharactersFavoriteFirst`와 테스트 삭제 (`R63-REV-002` 순서 중복은 수용, 담당: Claude Sonnet / GPT Codex)
- [x] R76. [Run `r76-r77-preset-grid-dnd-and-icon-modal` 완료(`main` 병합 `e5e6140`, 리뷰 수정 `434e6aa`·`8dcfecc`) · R76 마이그레이션 운영 적용·확인 쿼리 완료(사용자, 2026-11-10) · **사용자 남은 작업: Chrome·Firefox·터치 실기기 드래그 확인** · 명세: `docs/spec/R76_Preset_Grid_Editing_Spec.md` · 추가 결정: 빈 프리셋 허용, 프리셋 간 이동, 끌어내기+X 제거, 모바일 빈 슬롯 탭 선택 창 · 캐릭터·프리셋 UX · DB 변경 완료 · 결정 확정: `@dnd-kit` 도입, pickupgg(`https://pickupgg.com/party?game=endfield`)식 전체 프리셋 카드 그리드 편집·즉시 저장, 터치 드래그 지원] 손잡이 없이 아바타·카드 전체를 끄는 드래그(사이드바→슬롯, 슬롯 끼워넣기 정렬, 프리셋 간 이동, 프리셋 카드 순서)와 R63 즐겨찾기 정렬 dnd-kit 전환. R62 저장 버튼·R73 손잡이 방식을 대체함 (담당: Claude Opus 명세·UI → GPT Codex(DB))
- [x] R77. [Run `r76-r77-preset-grid-dnd-and-icon-modal` Step 1 Claude Sonnet `✅ f3fdd91`(`main` 병합 `e5e6140`, 실브라우저 확인 대기) · DB 변경 없음] 관리자 분류 아이콘 `이미지 선택`을 다른 이미지 입력과 같은 등록 모달(URL·붙여넣기·파일, 미리보기, 취소·등록)로 바꾸고 모든 입력을 64×64 WebP로 재인코딩함 (담당: Claude Sonnet)
- [x] R78. [Run `r78-r76-followups-and-browser-check` 완료(`main` 병합 `519ac81`, 리뷰 수정 `e2d1de9`) · **사용자 남은 작업: 미리보기 위치·필터 배치·즐겨찾기 드래그·R77 파일명 초기화 실브라우저 재확인** · 사용자 추가 요청 `f61e90f`·`7c683cc` 포함, 실브라우저 확인 나머지 정상(사용자) · 후속 · 우선 낮음 · `R76-REV-003`(P3)·`R76-REV-004`~`006`(P4) 이관] ① 완료: `sql/tests/TESTS.sql` R76 블록에 명세 §4.5 누락 시나리오 추가함(리뷰 수정 `e2d1de9`). ② 완료: R77 모달에서 URL 입력·붙여넣기 시 파일 입력 표시값 초기화 ③ 완료: 명세 §10·`docs/architecture.md`에 `use-board-sensors.ts` 반영 ④ 실기기 확인 결과 모바일 카드 사이 놓기로 인한 실수 제거가 잦으면 명시적 제거 영역 검토, 키보드 드래그 대상 확인 (DB 스키마 변경 없음, 담당: GPT Codex(완료) / Claude Sonnet(완료) / 사용자 확인(④))
- [x] R79. [Run `r79-sql-tests-local-run` 완료(`main` 병합 `b38d65e`, 2026-11-11) · 후속 · 우선 낮음] `sql/README.md:61-62`의 잘못된 `psql` 명령을 `-h/-p/-U/-d` 형식으로 수정하고 재리뷰·main 병합함. Target `270f2c7` 정적 리뷰 clean, 기존 로컬 Supabase 38개 블록 PASS·최종 rollback PASS 확인함. Docker 엔진 미실행으로 재실행은 보류함.
- [x] R80. [Run `r80-classification-icon-admin-policy` 완료(`main` 병합 `dbded69`, 확인 쿼리 수정 `e08c2f0`) · R80 마이그레이션 운영 적용·확인 쿼리 `true`(사용자, 2026-11-11) · **사용자 남은 확인: 아이콘 등록 재시도·보유 캐릭터 크기** · DB 변경(RLS)] 분류 아이콘 저장 실패(RLS `42501`) 해결: 쓰기 정책을 JWT 또는 `users.role` 관리자 조건으로 통일하고 실패 원인을 화면에 표시함. 보유 캐릭터 아바타·이름 확대(게임 무관 고정 크기) 포함 (담당: Claude Opus → Gemini 4 Argon → 사용자)
- [x] R81. [Run `r81-image-input-unification` 완료(`main` 병합 `3c87917`) · **사용자 남은 확인: 각 위치 실브라우저 등록** · 사용자 요청·결정 2026-11-11 · DB 변경 없음(예정)] 이미지 입력을 공용 등록 모달(URL·붙여넣기·파일·미리보기)로 통일함. 대상: 사용자 화면 4곳(게임 커스텀 아이콘 2곳, 보유 캐릭터 커스텀 아이콘, 프로필 사진) + 관리자·요청 화면 8곳 + R77 모달. 캘린더 배경 제외. 사용자 화면도 wsrv.nl 프록시 대체 경로 사용 (담당: Claude Opus 명세 → Claude Sonnet 구현 → Claude Opus 리뷰)
- [x] R88. [Run `r88-optional-character-icons` 완료(`main` 병합 `66d55d8`, 리뷰 clean) · R88 마이그레이션 운영 적용·확인 쿼리 완료(사용자, 2026-11-11) · **사용자 남은 확인: 실브라우저** · 사용자 보고·결정 2026-11-11 · DB 변경] 템플릿 게임 일반 캐릭터도 아이콘 없이 등록(기본 아바타): Step 1에서 DB 제약·승인 RPC·SQL 테스트 반영함(운영 DB 미적용). 관리자 캐릭터 폼·요청 승인·요청 모달 필수 해제 예정 (담당: Claude Opus 대체 DB → Claude Sonnet UI → Claude Opus 리뷰)
- [x] R82. [Run `r82-version-grouped-schedules` 진행 중(Step 1 Claude Sonnet `✅ 58aa956`, Step 2 Claude Opus `▶ READY`) · 사용자 요청·결정 2026-11-11 · DB 변경 없음] 버전 일정이 있는 게임은 픽업·콘텐츠 일정을 시작일 기준으로 소속 버전 아래에 접어서(유형별 개수·픽업 아바타 요약) 표시함. 대상: 주간 일정 목록, 선택일 상세(사이드바·모바일 하단 창). 달력 칸·방송 일정은 그대로 (담당: Claude Sonnet → Claude Opus 리뷰) (`완료` - 2026-11-11 리뷰 clean, `main` 병합 `2c1f5c5`)
- [x] R83. [Run `r83-schedule-dialog-and-character-sort` 완료(`main` 병합 `6af6780`, 리뷰 clean) · **사용자 남은 확인: 일정 모달·캐릭터 정렬 실브라우저**] ① 게임별 일정 모달 `기타 일정`이 진행 중·다음 예정 일정과 항상 중복 표시되는 결함 수정 ② 캐릭터 기본 정렬을 첫 번째 분류 축 선택지 순서 + 가나다순으로 변경(캐릭터 페이지·프리셋 선택기·관리자 표, 즐겨찾기는 사용자 순서 유지) (DB 변경 없음, 담당: Claude Sonnet, 리뷰: Gemini 4 Argon)
- [x] R86. [Run `r86-schedule-crawling-research` 완료(2026-11-11) · 조사 · 문서 전용] 공식 일정 자동 수집 가능성을 검토함. 별도 `schedule_candidates`, Steam 6개+버전 주기 추정, 하루 1회, Supabase Edge Function+`pg_cron`, 구현 전 추가 조사로 결정함. 후속 구현은 R90으로 예약함.
- [x] R91. [2026-11-16 완료 · `main` 병합 `703362e` (`r91-r94-weekly-timeline-and-template-delete`)] 주차별 리스트(`WeeklyScheduleList`)에 표시되는 일정도 `end_date < todayDate`인 경우 표시에서 제외함 (DB 변경 없음)
- [x] R92. [2026-11-16 완료 · `main` 병합 `703362e` (`r91-r94-weekly-timeline-and-template-delete`)] 관리자 캐릭터 관리(`/admin`)에 게임별 '캐릭터 템플릿(명칭·등급·분류 기준)' 삭제/초기화 버튼 및 확인 다이얼로그 추가(`classification_schema`를 빈 배열 기본값으로 초기화, 정식 캐릭터 존재 시 함께 삭제 경고·픽업 일정/대기 요청 영향 안내·정리 후 미생성 상태로 복귀, 픽업 전용 캐릭터는 유지, DB 변경 없음)
- [x] R93. [Run `r93-income-history-db-and-ui` 완료(`main` 병합 `a1f17e0`, 리뷰 P4 2건 `R95` 이관) · R93 마이그레이션 운영 적용·확인 쿼리 완료(사용자, 2026-11-16) · **사용자 남은 확인: 실브라우저** · DB/RPC 변경 → Opus 승격 조건 ①] `public.incomes` 테이블(RLS·탈퇴 정리)·원장 동기화 RPC(`record_income`, `delete_income`) 신설 및 `/dashboard/expenses` 내 '전체 지출 내역' 카드에 `[지출 내역 | 수익 내역]` 전환 탭을 추가해 수익 목록 조회 및 삭제(총 자산 자동 차감 복원) 지원 (담당: GPT Codex / Claude Opus / Gemini 4 Hydrogen DB → Claude Sonnet / Gemini 4 Hydrogen UI → Claude Opus 리뷰)
- [x] R94. [2026-11-16 완료 · `main` 병합 `703362e` (`r91-r94-weekly-timeline-and-template-delete`)] 주차별 리스트(`WeeklyScheduleList`)를 첨부 레퍼런스 이미지 스타일로 전면 개편: 상단 `[전체 | 픽업(신규·복각·진행 중) | 버전 | 콘텐츠 | 방송]` 필터 바 + 주차 카드 내 좌측 `MM/DD(요일)`(`TODAY` 배지) 날짜 열 + 캐릭터/게임 아바타(우하단 게임 아이콘 배지 오버레이) + 굵은 제목 + 하단 게임명·기간 + 우측 관심 일정 버튼 타임라인 행 구조로 통합 표시(주간 지출 섹션은 주차 하단 유지, DB 변경 없음)
