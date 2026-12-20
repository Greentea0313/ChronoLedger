# 변경 이력

## 2026-12-19 (`R151` 관리자 요청·건의 접수 알림)

- **알림**: 사용자가 일정·캐릭터·게임 요청이나 건의를 제출하면 관리자에게 알림함 알림(`ADMIN_REQUEST_SUBMITTED`, 링크 `/admin/requests`)이 감. 관리자별 하루 1건으로 묶어 첫 제출 때만 푸시하고, 이후 제출은 대기 건수만 갱신하고 안읽음으로 되돌림. 요청 제목·건의 내용·제출자는 표시하지 않음. 수신 토글 없음. SQL `MIGRATION_R151_ADMIN_REQUEST_NOTIFICATION.sql` 적용 필요.

## 2026-12-14 (`R150` 희귀도별 보유 캐릭터 일괄 체크·해제 — `main` 병합 `86e729f`)

- **캐릭터 로스터**: 툴바에 희귀도별 `모두 보유`·`모두 해제` 버튼을 추가함(검색·필터와 무관하게 해당 희귀도 전체 대상, 확인 다이얼로그에서 바뀌는 인원과 해제 시 함께 해제되는 즐겨찾기 수 표시). `user_characters`를 4개 키 `upsert` 1회로 갱신해 돌파·커스텀 아이콘·메모를 보존함. DB 변경 없음.

## 2026-12-14 (배포 시 베타 기능 일괄 졸업, R149 D10)

- **레지스트리**: 베타 기능을 `src/lib/beta-features.json`(`status`·`ready`·`sql`·`note`)에 등록하고 `<BetaFeatureGate feature="<ID>">`로 지정함. `status: alpha`면 모든 유저에게 렌더됨. R148 투어는 `guided-tour`(`ready: false`)로 등록함.
- **release.bat**: 마지막 `desktop-v*` 태그 이후 준비된 베타 기능을 목록으로 보여주고 번호로 제외·확인받은 뒤 `alpha`로 바꿔 tsc·lint·Vitest 통과 시 커밋하고 기존 배포를 이어 감. 후보가 없으면 기존과 같음. `-Graduate`·`-DryRun` 지원.

## 2026-12-11 (기타 일정 표시색 변경, R147 후속)

- **기타(`OTHER`) 일정 색**: 복각·비공식 표시와 겹치던 warning(황색)에서 전용 토큰 `--schedule-other`로 바꿈([PR 23](https://github.com/Greentea0313/ChronoLedger/pull/23) 청록 → [PR 24](https://github.com/Greentea0313/ChronoLedger/pull/24) 다홍으로 값 교체). 최종 값은 다크 `#FF7A50`, 라이트 `#C2411F`(`globals.css`·`tailwind.config.ts`). 일정 배너·종류 배지(사이드바·주간 목록·요청 화면)·모바일 도트에 공통 적용됨.

## 2026-12-10 (일정 종류 「기타(OTHER)」 추가, R147)

- **DB**: `MIGRATION_R147_SCHEDULE_OTHER_TYPE.sql`로 `game_schedules`·`schedule_requests`의 `schedule_type` CHECK 제약에 `OTHER`를 추가하고 `sync_version_expenses_trigger()`의 종류 목록에도 반영함. `SCHEMA.sql`·`TESTS.sql`(`R147-01`) 동기화. 설계 결정은 D1-A(게임 필수 유지)·D2-A(예정 지출 연결 없이 표시 전용)임.
- **화면**: 캘린더 배너·종류 배지·주간 목록 필터·관리자 일정 폼·사용자 일정 요청 폼·공개 게임 페이지가 `OTHER`를 표시·입력함. 명세는 [`docs/r147-schedule-other-category-spec.md`](r147-schedule-other-category-spec.md), 구현은 [PR 20](https://github.com/Greentea0313/ChronoLedger/pull/20)임.

## 2026-12-10 (사용자 행동 사용 통계 수집, R146)

- **DB(Step 1, [PR 15](https://github.com/Greentea0313/ChronoLedger/pull/15))**: `MIGRATION_R146_USAGE_ANALYTICS.sql`로 허용 키 49개 목록·일별 집계 `user_usage_daily`·`users.usage_analytics_opt_out`(직접 변경 차단 트리거)·`record_usage_events`·`set_usage_analytics_opt_out`(끄면 기존 기록 즉시 삭제, D9-A)·`purge_expired_usage`(`pg_cron`, 90일 정리)·`get_admin_usage_stats`를 추가하고 탈퇴 정리에 연동함.
- **수집기(Step 2, [PR 18](https://github.com/Greentea0313/ChronoLedger/pull/18))**: `src/lib/usage-tracker.ts`가 클릭·화면·탭·체류 시간을 모아 2분·화면 숨김·`pagehide`에 일괄 전송함. 계정 경계 폐기, 끄기·관리자·자동화 환경 제외, 오프라인 버퍼 유지, 재시도 3회를 포함함. `NFR-006` 예외를 `revisions_and_decisions.md`에 기록함.
- **배선·고지(Step 3, [PR 19](https://github.com/Greentea0313/ChronoLedger/pull/19))**: 버튼 `data-track` 35개·탭 4곳·화면 별칭 표·로그아웃 직전 전송, 설정 「사용 통계 수집」 토글, 공개 `/privacy` 페이지(랜딩·sitemap 링크)를 추가함.
- **관리자 화면(Step 4, [PR 17](https://github.com/Greentea0313/ChronoLedger/pull/17))**: `/admin/stats`에 「화면 · 기능 사용 현황」 섹션(7/30/90일 화면표·탭 비율·버튼 상위 20·미사용 버튼·수단별 비율, 표본 적음 표시)을 추가함.
- **문구 보정**: `/privacy`에 웹 푸시 위탁 업체(브라우저 제조사의 푸시 서비스)를 더해 위탁 4곳으로 하고, IP 해시 용도를 「게스트 방문 등록 수 제한」으로 바로잡음(`914d3e0`).

## 2026-12-10 (관리자 유저 통계 '탈퇴 처리' 문구)

- **관리자 유저 통계**: 가입·유지 현황 카드와 제외 계정 안내문의 `탈퇴 대기` 표기를 `탈퇴 처리`로 바꿈. 탈퇴는 유예 없이 즉시 시도되는 구조라 오해를 줄이기 위함이며, RPC·내부 필드(`pending_deletions`)는 그대로임.

## 2026-12-10 (관심 일정 알림 N건 묶음·일정 팝업, R145)

- **관심 일정 알림 요약(`R145-A`)**: `enqueue_daily_notifications()` 1·2번 절을 사용자·일자·종류당 1행(`오늘 시작하는 관심 일정 N건`·`내일 종료되는 관심 일정 N건`, `source_id = user_id`)으로 바꿈. 본문은 1건이면 기존 문구, 2건 이상이면 `<대표 제목> 외 (N-1)건이 …`. `sql/migrations/MIGRATION_R145_FAVORITE_SCHEDULE_SUMMARY.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`(R39 갱신·`R145A-01` 추가). 설정 카드 두 토글 설명에 묶음 안내 추가.
- **알림함 일정 팝업(`R145-B`)**: 알림함에서 두 알림을 누르면 그 날짜의 관심 일정(유형 배지·게임·제목·기간) 팝업을 띄움(`notification-schedule-popup.tsx`). `캘린더에서 보기`는 기존 `link_path`로 이동. 기기 푸시 클릭 동작은 그대로임.

## 2026-12-09 (캘린더 사이드바 일정 동률 정렬)

- **사이드바 일정 목록**: 시작일·종료일이 모두 같은 일정은 내 게임 순서로 정렬함(`compareByGameOrder`, `src/lib/game-order-storage.ts`·`dashboard/page.tsx` `daySchedules`). 이전에는 쿼리의 미정렬 순서에 따라 임의로 표시됨. 내 게임 순서에 없는 게임은 그 뒤, 게임 없는 일정은 맨 뒤, 비로그인은 기존 순서 유지함. `hero-sidebar.tsx`는 안정 정렬이라 입력 순서를 그대로 따름(변경 없음). DB·RPC 변경 없음.

## 2026-12-09 (결제수단 표시 문구 복원)

- **결제수단 표시**: 지출 페이지·지출 상세·캘린더 사이드바·내보내기에서 `GOOGLE_PLAY`·`GALAXY_STORE`를 `내 지갑 (구 …)` 대신 `Google Play`·`Galaxy Store`로 표시함. 저장 값 변경 없음.

## 2026-12-08 (재시작 시 창이 트레이로 숨겨지는 문제 수정)

- **데스크톱 재시작**: 트레이 `재시작`과 업데이트 설치 후 재시작이 자동 시작 인자(`--autostart`)를 물려받아 창이 다시 트레이로 숨겨지던 문제를 수정함. 인자를 뺀 채 새 프로세스를 띄우는 `restart_app` 명령으로 교체함(`src-tauri/src/lib.rs`, `src/lib/desktop-updater.ts`).

## 2026-12-08 (캐릭터 등급·분류 미입력 기본값 `미분류`)

- **캐릭터 폼**: 관리자 캐릭터 폼과 캐릭터 건의 폼에서 등급·분류를 비워 두면 `미분류`로 처리함(필수 `*`·필수 검증 제거, 기본 선택지 문구 `미분류`). DB 변경 없음.
- **로스터·프리셋 필터**: 값이 없거나 템플릿에 없는 캐릭터를 묶던 `기타` 칩을 삭제함(`미분류` 캐릭터는 `전체`에서만 보임). 미사용이 된 `hasOtherRarity`·`hasOtherAxisValue`·`OTHER_FILTER_VALUE`도 제거함.

## 2026-12-07 (`R143` 데스크톱 실행 파일명 `GachaNote.exe` 변경 및 자동 실행 경로 복구 — `main` 병합 `bacf147`)

- **데스크톱 실행 파일**: `tauri.conf.json`에 `mainBinaryName: "GachaNote"`를 적용해 Windows 설치·실행 파일명을 `app.exe`에서 `GachaNote.exe`로 변경함(NSIS 업데이트 시 옛 `app.exe` 자동 정리 및 바로 가기·딥링크 갱신).
- **부팅 자동 실행 이전**: Windows 릴리스 빌드 시작 시 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`에 기존 `GachaNote` 값이 있고 경로가 현재 실행 파일과 다를 때만 `"<현재 exe>" --autostart`로 경로를 복구함(꺼짐 상태 및 작업 관리자 `사용 안 함` 상태 보존, 웹·모바일 PWA·DB 영향 없음).
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (`R142` 계정 탈퇴 정리 실패 수정 — `main` 병합 `a13ed9e`)

- **계정 탈퇴**: 탈퇴 요청이 `요청을 접수했습니다` 화면에서 멈추던 문제를 고침. 비공개 아이콘(`user-icons`)을 DB에서 직접 지우던 방식이 Supabase에 막혀 정리 전체가 실패했음. 이제 Edge Function `purge-account-deletions`가 Storage API로 아이콘을 지운 뒤 DB가 개인 데이터와 계정을 한 번에 삭제함. 요청 직후 바로 호출하고, 실패하면 1분~30분 간격으로 최대 10번 다시 시도한 뒤 운영자 확인 상태로 멈춤.
- **문구**: 운영자 확인 상태 안내를 `정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다.`로 바꿈.
- **배포**: 🚀 배포 필요(웹·데스크톱). Edge Function 배포와 운영 DB 마이그레이션(`MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`)·웹훅 설정을 먼저 적용함.

## 2026-12-07 (`R141` 데스크톱 부팅 시 자동 실행 — `main` 병합 `1e379ab`)
- **데스크톱 설정**: `부팅 시 자동 실행` 토글을 추가함(기본 꺼짐, Windows 시작 앱 등록 여부를 그대로 표시). 웹·모바일 PWA에서는 카드가 보이지 않음.
- **데스크톱 앱**: 부팅 자동 실행(`--autostart`)일 때는 창 없이 시스템 트레이에만 상주하며 알림을 확인함. 트레이 `열기`나 앱을 다시 실행하면 창이 열림. DB 변경 없음.
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (`R136-REV-001` 픽업별 과금 분석 0원 지출 표시 — `main` 직접 수정)
- **지출 관리**: `픽업별 과금 분석` 카드가 확정 금액 합계가 0원이면 데이터 없음으로 표시하던 것을 건수 기준으로 바꿔, 0원 확정 지출만 있는 게임·기간에도 픽업별 건수가 보임.
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (`R139` 게스트·로그인 접속 비율 집계 — `main` 병합 `71359c0`)
- **대시보드**: 로그인하지 않은 게스트가 `/dashboard`에 들어오면 기기별 무작위 토큰의 `SHA-256` 해시만 KST 1일 1회 기록함(원문 IP·기기 정보·쿠키 미저장, 봇·자동화 제외). 같은 기기에서 로그인하면 게스트 기록을 계정과 연결하지 않고 지움.
- **관리자 통계**: `/admin/stats`에 오늘·최근 7일·최근 30일 게스트 대 로그인 인원·비율 막대와 최근 30일 게스트 접속 수단 분포를 추가함. DB 미적용 시 안내 배너만 표시함.
- **DB**: `MIGRATION_R139_GUEST_VISIT_STATS.sql` — 익명 방문·일시 IP 해시 상한 테이블, `record_guest_client_visit`(회선당 20대/일·전역 5,000건/일), 2인자 `record_user_client_platform`, 90일 보관 `pg_cron` 정리, `get_admin_user_stats.guest_stats`. 운영 DB 적용 필요.
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (관리자 일정 목록 `공식 전환` 버튼 — `main` 직접 수정)
- **관리자 센터**: 비공식 일정 행에 `공식 전환` 버튼을 추가함. 확인창에서 승인하면 `is_official=true`로 한 번에 바뀌며 모든 사용자·게스트에게 공식 일정으로 보임. 단방향(되돌리기는 일정 수정에서 직접). DB·RLS 변경 없음(기존 `Allow admin manage schedules` 정책 사용).
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (`R138` 주차별 리스트 이어지는 일정 구역 분리 — `main` 병합 `a6e14b2`)
- **주차별 리스트**: 이전 주에 시작해 이어지는 일정을 이번 주 시작 일정과 섞지 않고 각 주차 아래 `이어지는 일정 N건` 접이식 구역(기본 접힘)으로 분리함. 모든 유형 필터에 적용하고 픽업 `신규`·`복각`은 이어지는 일정을 계속 제외함. 구역 안 행은 날짜 열 없이 `진행 중` 칩을 유지하고 종료 임박 순으로 정렬함. DB·금액 변경 없음.
- **배포**: 🚀 배포 필요(웹·데스크톱).

## 2026-12-07 (`R137` 확정 지출 게임·픽업 사후 연결 — `main` 병합 `6be6cfd`)

- **지출 상세**: 결제 완료 지출의 `정보 수정`에서 소속 게임과 픽업 배너를 나중에 지정·변경·해제할 수 있음. 같은 버전 안의 종료된 픽업도 고를 수 있고, 정기 구독으로 생긴 지출은 게임이 고정됨. 금액·포인트·자산·원장은 바뀌지 않음.
- **DB**: `update_confirmed_expense_metadata`를 단일 8인자로 교체함(`MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`). 구 앱의 5인자 호출도 그대로 동작함. DB 업데이트 전 새 앱에서는 게임·픽업 연결 변경만 안내 문구로 막히고 나머지 수정은 됨.
- **배포**: 🚀 배포 필요(웹·데스크톱). 운영 DB 마이그레이션을 먼저 적용함.

## 2026-12-07 (`R136` 지출↔픽업 연결·과금 분석 — `main` 병합 `7d6a720`)

- **지출·일정**: 지출당 픽업 배너를 선택해 연결하고 지출 상세·목록에 표시함. 게임 상세 픽업 카드에 확정·예정 과금을 보여 주고, 지출 관리에 일반 과금을 분리한 픽업별 과금 분석을 추가함. 기존 게임별 분석은 유지함.
- **배포**: 🚀 배포 필요(웹·데스크톱). DB 변경 없음.


## 2026-12-06 (`R135` 유저 통계 접속 수단별 분포 — `main` 병합 `1635998`)

- **관리자 유저 통계**: `/admin/stats`에 `접속 수단별 이용 분포` 카드 3개(웹 브라우저 · Windows 데스크톱 앱 · 모바일 PWA)를 추가함. 수단별 누적 이용자·가입자 대비 비율·최근 30일 활성 수를 보여 주고, 여러 수단을 쓰는 유저는 각 수단에 중복 집계함. DB 업데이트 전에는 안내 문구만 보임.
- **접속 기록**: 로그인한 일반 유저가 대시보드에 들어오면 현재 접속 수단을 한국 시간 기준 하루 1번만 기록함(게스트·탈퇴 대기 제외, 실패해도 화면에 영향 없음). 기존 푸시 구독 기록으로 초기값을 채움.
- **DB**: `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` — 수단 코드와 처음·마지막 접속 시각만 저장하는 `user_client_platforms` 테이블과 기록 RPC 추가, 탈퇴 정리 연결, `get_admin_user_stats` 확장(시뮬레이션 봇 판정 오류 보완 포함).
- **적용 순서**: 운영 DB 마이그레이션 적용 → `release.bat` 배포.

## 2026-12-06 (`R134` 관리자 유저 통계 — `main` 병합 `b908839`)

- **관리자 센터**: 상단 메뉴에 `유저 통계`(`/admin/stats`)를 추가함. 가입·유지 현황(총 가입자·오늘/7일/30일 신규·탈퇴 대기), 실사용 활성도(DAU·WAU·MAU와 가입자 대비 비율), 최근 30일 일별 신규 가입 막대그래프, 승인 게임별 구독·캐릭터 등록 유저 순위를 보여 줌. 진입할 때와 `[새로고침]`을 누를 때만 조회함.
- **DB**: `MIGRATION_R134_ADMIN_USER_STATS.sql` — 관리자만 호출 가능한 읽기 전용 `get_admin_user_stats()` 추가. 관리자·시뮬레이션 봇·탈퇴 대기 계정은 집계에서 빼고 수만 따로 표시하며, 이메일·닉네임·금액 같은 개인 정보는 반환하지 않음. 테이블·RLS 변경 없음.
- **적용 순서**: 운영 DB 마이그레이션 적용 → `release.bat` 배포.

> 2026-12-05 이전 기록은 [docs/archive/changelog-archive.md](archive/changelog-archive.md)로 옮김.
