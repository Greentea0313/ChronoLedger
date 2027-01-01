-- ============================================================================
-- ChronoLedger deployed-schema DB/RPC/RLS smoke tests (rollback-only)
--
-- 실행 전제:
--   1) 운영이 아닌 전용 Supabase 테스트 프로젝트를 선택한다.
--   2) auth.users fixture 생성 및 SET ROLE authenticated/anon이 가능한
--      DB 연결 역할로 접속한다. Supabase anon/service_role API 키를 DB 비밀번호
--      대신 사용하지 않는다. 연결 문자열은 셸 환경 변수 등 안전한 경로로 전달한다.
--   3) SCHEMA.sql과 필요한 user-icons Storage bucket/policies가 먼저 배포되어
--      있어야 한다. 이 파일은 이미 배포된 스키마를 검증하며 설치하지 않는다.
--
-- PowerShell 실행 예:
--   psql "$env:SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f sql/tests/TESTS.sql
--
-- 역할/JWT:
--   DB fixture 역할: 테스트 계정/초기 row를 만들고 검증값을 읽는 privileged
--     연결 역할. 이 역할로 앱 RPC를 호출하지 않는다.
--   authenticated 사용자 A: request.jwt.claim.sub와 request.jwt.claims.sub를
--     같은 fixture UUID로 설정하고 SET LOCAL ROLE authenticated로 실행한다.
--   사용자 B: 교차 사용자 RLS 격리용 별도 auth.users fixture.
--   authenticated 관리자: JWT의 app_metadata.role=admin만 설정해 관리자 RPC
--     권한을 모의한다. 실제 Supabase Auth에서 발급한 admin JWT 테스트가 아니다.
--   anon: PUBLIC/anon 실행 권한 회수 여부를 확인한다.
--
-- 초기 데이터:
--   사용자 A/B는 임의 UUID와 example.invalid 이메일로 트랜잭션 안에서 생성한다.
--   가입 트리거로 A/B 각각 finances(0/0)와 GOOGLE_PLAY(0.10/BRONZE),
--     GALAXY_STORE(0.10/NULL) 지갑을 만든다.
--   사용자 A의 자산/기본 예산은 100,000/20,000, Google Play 포인트는 500,
--     Galaxy Store 포인트는 0으로 설정한다. 두 게임, PICKUP 일정, 예정 지출,
--     구독 템플릿은 이후 순서에서 필요한 FK/trigger fixture로 생성한다.
--
-- 실행 순서 및 기대 결과 (실제 assertion은 아래 같은 순서의 SQL 블록):
--   ID     역할/JWT               동작 및 기대 결과
--   SETUP  DB fixture 역할         auth.users A/B 생성 -> 각각 finance 0/0,
--                                  Google(BRONZE/0.10)/Galaxy(NULL/0.10) 지갑 생성.
--   FIN-01 authenticated / A       설정 RPC -> asset=100000, budget=20000.
--   WAL-00 authenticated / A       수동 보정 -> Google point=500,
--                                  MANUAL_ADJUST 원장 amount/balance_after=500.
--   WAL-01 authenticated / A       WALLET 결제(포인트 플랫폼 GOOGLE_PLAY) -> final=8900,
--                                  asset=91100, earned=floor(8900*0.10%)=8,
--                                  Google point=500-100+8=408.
--   WAL-02 authenticated / A       같은 CONFIRMED 결제 재호출 -> 거부, no mutation.
--   REF-01 authenticated / A       환불 -> asset/used points 원복, manual adjust 보존.
--   REF-02 authenticated / A       PAYMENT_REFUND 복구 시도 -> 거부.
--   ST-01  authenticated / A       Google 결제 -> earned=floor(9000*0.10%)=9;
--                                  deduct_from_asset=false는 자산 불변.
--   ST-02  authenticated / A       환불 -> 적립 9 회수, 자산 불변.
--   EXP-01 authenticated / A       예정 취소 후 restore -> PLANNED로 복구.
--   SUB-01 DB fixture + A JWT       템플릿 비활성화 -> 연결 PLANNED 회차 삭제;
--                                  재활성화 후 새 회차 INSERT 허용.
--   SUB-02 authenticated / A       월간 구독 중복 정리 RPC -> 가장 이른 PLANNED 1건 유지;
--                                  CANCELLED/CONFIRMED 보존, 타인/없는 템플릿 거부.
--   SCH-01 DB fixture 역할         PICKUP 날짜 변경 -> 연결 PLANNED expense 동기화.
--   SCH-02 DB fixture 역할         일정 날짜 변경 -> PLANNED만 동기화, CONFIRMED/CANCELLED 보존,
--                                  날짜 외 컬럼 변경은 동기화 없음.
--   REF-03 DB fixture 역할         다른 게임 ID와 일정 ID 연결 -> trigger 거부.
--   REQ-01 authenticated / A       본인 game/schedule 요청 INSERT -> PENDING 성공.
--   REQ-02 authenticated / A       다른 사용자 expense 조회/RPC 결제 및 직접 요청
--                                  상태 변경 -> 타 사용자 row 은닉/write 거부.
--   USR-01 authenticated / A       본인 users.role -> admin 변경 거부(role=user 유지),
--                                  nickname/show_unofficial_schedules 본인 수정은 성공.
--   ADM-01 authenticated / A       app_metadata.role 없는 승인 RPC -> 관리자 오류,
--                                  요청 PENDING 유지.
--   ADM-02 authenticated / A+admin game/schedule 승인·반려 -> 카탈로그/일정 생성,
--                                  요청 상태·admin memo 기록, 연결 예정 지출 동기화.
--   ADM-03 authenticated / A+admin 잘못된 game/target 일정 승인 -> 오류, 요청 PENDING,
--                                  대상 일정 값 불변.
--   R13-01 authenticated / A       타인 ID, invalid icon/oversize character request -> 거부.
--   R13-02 authenticated / A       중복/NULL/다른 게임/최대 초과 preset -> 거부.
--   R13-03 authenticated / A       슬롯 축소 후 기존 preset 유지·축소 및 캐릭터 삭제 정리.
--   R13-04 authenticated / A       비관리자 character approval/rejection RPC -> 거부·행 불변.
--   R13-05 authenticated / A+admin metadata JWT
--                                  신규 및 기존 캐릭터 request 승인 성공.
--   R13-06 DB fixture 역할         캐릭터 삭제 시 preset 배열 정리/빈 preset 삭제,
--                                  캐릭터와 preset이 남은 게임 삭제 성공.
--   R13-07 authenticated / A       custom icon path 제한 및 pending deletion 쓰기 차단.
--   R43-DB authenticated / A       max_breakthrough 초과 거부, 상한 축소 후 기존 값 유지·축소 허용.
--   R41-RLS anon                   공식 일정 SELECT 허용, 비공식 일정 행 은닉.
--   WAL-03 authenticated / A       일치하는 tier/rate 변경 성공, 불일치/음수 잔액 거부.
--   R35-01 authenticated / B       관심 일정 본인 등록·조회·삭제 성공, 중복 등록 unique_violation,
--                                  타인 user_id 등록·타인 행 조회/삭제 차단, UPDATE 권한 없음.
--   R35-02 DB fixture 역할         일정 삭제 시 관심 일정 ON DELETE CASCADE, 계정 purge 함수 정리 포함.
--   R35-03 authenticated / A       계정 삭제 대기 사용자 관심 일정 등록/조회/삭제 차단.
--   R35-04 anon                   관심 일정 SELECT/INSERT -> insufficient_privilege.
--   R93-01 authenticated / B       record_income -> 수익 행 생성·total_asset 증액, 잘못된 유형/0 이하 금액/빈 항목명 거부,
--                                  직접 INSERT/UPDATE/DELETE 거부, 타인 수익 은닉·delete_income 거부,
--                                  delete_income -> 행 삭제·total_asset 차감 복원, 같은 행 재삭제 거부.
--   R93-02 authenticated / A       계정 삭제 대기 사용자 record_income/delete_income 거부, 수익 조회 0행.
--   R93-03 DB fixture 역할         사용자 A 수익·자산 불변, 계정 purge 함수 incomes 정리 포함, 차단 트리거 존재.
--   R93-04 anon                   수익 SELECT, record_income/delete_income 실행 -> insufficient_privilege.
--   R84-01 authenticated / B       feedback_requests PENDING 등록·직접 UPDATE/DELETE 거부·타인 행 은닉,
--                                  일반 사용자 answer_feedback_request 거부, 관리자 답변·알림 생성·재답변 거부,
--                                  approve/reject_game_request 요청자 알림 1건(관리자 메모 미포함),
--                                  mark_notifications_read 단건/전체 읽음 및 link_path 검증.
--   R84-02 authenticated / A       계정 삭제 대기 사용자 건의 등록·알림 읽음 거부, 조회 차단.
--   R84-03 DB fixture 역할         purge_expired_notifications 30일 초과 삭제, 탈퇴 purge 연동·차단 트리거.
--   R84-04 anon                   feedback_requests/notifications/RPC 접근 -> insufficient_privilege.
--   R39-01 authenticated / B       notification_settings 본인 등록·조회·수정 성공, 타인 행 등록/조회/수정 차단,
--                                  직접 DELETE 및 enqueue_daily_notifications() 실행 -> insufficient_privilege.
--   R39-02 DB fixture 역할         enqueue_daily_notifications() 3종(FAVORITE_START/FAVORITE_END_D1/EXPENSE_D1) 생성·
--                                  설정 OFF 제외·기본값(행 없음=true)·중복 방지(재실행 0건)·민감정보(금액/메모) 비노출·
--                                  계정 삭제 대기 사용자 제외·탈퇴 purge 연동·차단 트리거·pg_cron 스케줄 검증.
--   R39-03 authenticated / A       계정 삭제 대기 사용자 notification_settings 조회 은닉 및 INSERT/UPDATE 차단.
--   R39-04 anon                   notification_settings 조회 및 enqueue_daily_notifications() 실행 -> insufficient_privilege.
--   R96-01 authenticated / B       push_subscriptions 직접 쓰기 거부, upsert_push_subscription 유효성·등록·공용 기기 endpoint 소유자 교체·
--                                  push_enabled 자동 true, 타인 행 은닉, delete_push_subscription 삭제·0건 시 push_enabled false,
--                                  service_role 전용 claim/complete RPC 및 push_webhook_config/set_push_webhook_config 접근 -> insufficient_privilege.
--   R96-02 DB fixture 역할         claim_pending_push_notifications(request_result=false/push_enabled=false/구독 0건/계정 삭제 대기 SKIPPED),
--                                  complete_push_notification_delivery(만료 endpoint 삭제·last_success_at·3회 재시도 후 FAILED·
--                                  삭제 알림 ID 무예외 종료 및 만료/성공 구독 정리 R106-REV-002),
--                                  claim 5분 점유(재선점 금지)·1일 초과/첫 구독 이전 알림 SKIPPED·재시도 cron 등록,
--                                  set_push_webhook_config 유효성·등록·NULL 시크릿 갱신·service_role 차단,
--                                  pg_net 웹훅 트리거 예외 격리, 탈퇴 purge 연동 및 차단 트리거 검증.
--   R96-03 authenticated / A       계정 삭제 대기 사용자 push_subscriptions 조회 은닉 및 upsert/delete RPC 차단.
--   R96-04 anon                   push_subscriptions·push_webhook_config 조회/쓰기 및 5개 RPC 실행 -> insufficient_privilege.
--   R102-01 authenticated / B      user_expense_presets 본인 CRUD·타인 행 은닉 및 쓰기 차단·CHECK 검증·20개 상한 트리거(21번째 23514 거부·삭제 후 재등록 성공).
--   R102-02 DB fixture 역할        게임 삭제 시 game_id ON DELETE SET NULL, 탈퇴 purge 연동 및 트리거 존재 검증.
--   R102-03 authenticated / A      계정 삭제 대기 사용자 user_expense_presets 조회 은닉 및 INSERT/UPDATE/DELETE 차단.
--   R102-04 anon                   user_expense_presets SELECT/INSERT -> insufficient_privilege.
--   R106-01 authenticated / B      notifications 직접 DELETE 거부, delete_notifications 빈 배열 0건·선택 삭제(타인 ID 혼입 무시)·
--                                  전체 삭제(NULL) 0건 전환 및 재호출 0건 반환.
--   R106-02 DB fixture 역할        사용자 B 선택/전체 삭제 이후 사용자 A 알림 보존 검증.
--   R106-03 authenticated / A      계정 삭제 대기 사용자 delete_notifications(선택/전체) 호출 -> insufficient_privilege.
--   R106-04 anon                   delete_notifications 호출 -> insufficient_privilege.
--   R107B-01 DB fixture 역할       EXPENSE_DUE_TODAY 당일 PLANNED N건 요약 1행·N=0 미생성·연체/확정/취소 제외·
--                                  민감정보(금액/항목명/메모) 비노출·당일 재실행 멱등·다음 날 새 행 생성·
--                                  설정 행 없음 기본 true·expense_due_today=false 및 탈퇴 대기 사용자 제외.
--   R107B-02 DB fixture 역할       EXPENSE_DUE_TODAY 푸시 선점·완료: 미구독/push_enabled=false -> SKIPPED,
--                                  push_enabled=true+구독 보유 -> claim 반환 및 SENT 전이.
--   R118A-01 DB fixture 역할       EXPENSE_D1 사용자·결제일당 요약 1행('내일 결제 예정 N건', source_id=user_id)·N=0 미생성·
--                                  확정/취소/다른 날짜 제외·건별 행 미생성·민감정보 비노출·당일 재실행 N 불변·다음 결제일 새 행·
--                                  설정 행 없음 기본 true·planned_expense_d1=false 및 탈퇴 대기 사용자 제외.
--   R145A-01 DB fixture 역할       FAVORITE_START/FAVORITE_END_D1 사용자·일자·종류당 요약 1행('… 관심 일정 N건', source_id=user_id)·
--                                  N=0 미생성·1건 기존 본문·N건 '<대표> 외 (N-1)건' 본문·비관심/다른 날짜 제외·메모 비노출·
--                                  당일 재실행 N 불변·설정 행 없음 기본 true·토글 끔 및 탈퇴 대기 사용자 제외.
--   R156-01 DB fixture 역할        EXPENSE_D1·EXPENSE_DUE_TODAY 결제일 = COALESCE(end_date, target_date): 기간 예정은 종료일에만
--                                  집계·시작일 미집계·확정 제외·기간 없는 예정은 target_date 유지.
--   R152-01 DB fixture 역할        FAVORITE_END_D1 단일 일정(start_date=end_date) 제외·단일 일정 FAVORITE_START 유지·
--                                  START N=1/END N=2 본문 대칭 단언·대표 제목은 표시 식(btrim·폴백) 기준 정렬.
--   R119A-01 DB fixture 역할       GALAXY_STORE_ATTENDANCE 기본 OFF·당일 1회/멱등·설정 없음/탈퇴 대기 제외,
--                                  삼성 HTTPS URL CHECK 허용/거부, PC-only SKIPPED·모바일 구독 클레임,
--                                  일반 알림은 PC 구독으로도 기존 클레임 유지.
--   R120-01 DB fixture / auth      Galaxy Store 링크 주간 초기화·KST 주 지연 가드(지난주 링크 정리·이번 주 유지)·크론, 확정 지출 100%만 알림·월간 초과 집계,
--                                  feedback_requests 상태 혼합 3건 제한·4번째 거부·관리자 예외·KST 전날 기록 제외.
--   R122-01 fixture / B            user-icons 비공개·2MiB·WebP/GIF, canonical 프로필/게임/캐릭터 경로만 INSERT/UPDATE,
--                                  타 사용자·확장자 위장·경로 traversal 거부, 두 custom_icon_path CHECK의 GIF/WebP 허용.
--   R129-01 DB fixture / C·D·E     sort_order CHECK·인덱스·SECURITY INVOKER/권한, 순서 일괄 갱신·updated_at,
--                                  빈 배열·NULL/중복·집합 불일치·미인증·anon·타인 격리·탈퇴 대기 거부.
--   R131-01 DB fixture / C·D       세 지갑 양수 원자 증액·미생성 Google 지갑 기본값·MANUAL_ADD 원장·메모,
--                                  total_asset/타인 격리·잘못된 입력·anon·미인증·탈퇴 대기 시 add/adjust 차단.
--   R134-01 DB fixture / admin      비로그인·일반 사용자 거부(42501), 관리자 성공, 관리자·3종 SIM-BOT·탈퇴대기 배타 제외,
--                                  KST 신규 가입/활동·30일 배열/게임 구독·보유 캐릭터 집계 및 Zero-PII 반환 확인,
--                                  관리자 캐릭터 삭제가 프리셋 updated_at·활성 집계를 바꾸지 않음.
--   R135-01 authenticated / A       플랫폼 RPC만 허용, 직접 테이블 권한 회수, 열거값·탈퇴대기 가드,
--                                  upsert 시 최초 시각 유지, 관리자 응답의 3개 플랫폼·활성 집계 확인.
--   R64    anon / B / admin        game_classification_icons 관리자 INSERT·UPSERT(updated_at 전진)·DELETE,
--                                  일반 사용자·user_metadata 스푸핑 쓰기 거부(INSERT 42501·UPDATE/DELETE 0행)·anon 쓰기 거부,
--                                  승인 게임 조회(anon/일반/관리자)·비승인 게임 차단(games_status_check + APPROVED RLS 정책 정의),
--                                  CHECK(non-WebP·https·20,001자·axis_key·빈 옵션)·트리거(없는 축/옵션) 23514 메시지 단위 검증,
--                                  옵션 순서 변경 유지·옵션 제거·축 제거 정리 및 게임 삭제 ON DELETE CASCADE.
--   R170   DB fixture / authenticated / A   관리자 근거 단일화: app_metadata 변경이 users.role 사본에 반영, 근거와 다른 users.role 변경은 SQL Editor·SECURITY DEFINER에서도 거부,
--                                     토큰에 claim이 없으면 사본이 admin이어도 쓰기 거부, is_admin()은 NULL 없음·anon 실행 불가, is_admin() 밖의 판정식 0건.
--   R171   authenticated / A / admin    게임 5·일정 20·캐릭터 20건 검토 대기 상한(경계·한 문장 여러 행·종류별 독립·반려 후 재제출·다른 사용자 무영향·관리자 제외).
--   R85-01 DB fixture / B / admin  games.daily_reset_time 분 단위 CHECK, game_schedules/schedule_requests 시각·날짜·순서·분·예상 CHECK,
--                                  approve_schedule_request 신규/수정 시각·예상 복사(+R84 알림 유지), 시각만 수정 시 예정 지출 날짜 불변, anon 조회.
--   R107A-01 DB fixture 역할       generate_subscription_expenses_core 날짜 규칙 이식(MONTHLY_DAY 당월·말일 보정·지난 결제일 다음 달·확정 회차 건너뛰기·
--                                  중복 PLANNED 정리, INTERVAL_30 첫 회차·최근 확정+충전일수·단일 PLANNED 유니크, VERSION_PASS 공식·미종료만),
--                                  재실행 멱등, 계정 삭제 대기 사용자 생성 없음.
--   R107A-02 DB fixture 역할       run_daily_subscription_automation 사용자 단위 오류 격리, cron 1건 등록, 함수 권한.
--   R107A-03 authenticated / B     advance/rollback_interval_subscription 조기·정시 결제·환불 롤백, 타인 행 IDOR 거부,
--                                  내부 함수 실행 거부, ensure_subscription_expenses 호출, anon 실행 거부.
--   R109-01 DB fixture 역할       game-assets 버킷(공개·102400B·image/webp)·정책 4종·user-icons 비공개/정책 불변,
--                                  approve_schedule_request 단일 오버로드(R155 이후 (uuid, jsonb, boolean))·권한, 픽업 제안 game-assets 아이콘 허용·http 거부(R173 이후).
--   R109-02~06 anon / B / admin   game-assets anon·일반 사용자 쓰기 거부(INSERT 42501, UPDATE/DELETE 0행, user-icons→game-assets 이동 거부),
--                                  관리자 유효 경로 INSERT/UPDATE/DELETE·잘못된 경로 거부, user-icons 본인 업로드 유지,
--                                  p_pickup_icon_overrides 적용(URL·빈 문자열 NULL·키 없음 폴백)·이미지 본문 제안의 1인자 승인 거부와 PENDING 유지(R109-CLEANUP)·잘못된 주소 거부·R84 알림 유지.
--   R107C-01 DB fixture / C       auto_confirm 컬럼·WALLET CHECK, 내부 함수(core·auto_confirm·run_daily) service_role 전용·공개 RPC 권한 불변,
--                                  자동 확정 매트릭스(옵션·스토어·blocked·창 2일·당일 생성·강제 실패 격리·탈퇴 대기·타 사용자), 예정일 결제(월 경계),
--                                  스냅샷 금액·스토어 적립·EARN 원장·자산 차감이 수동 결제와 동일, 다음 회차(MONTHLY·INTERVAL_30, VERSION_PASS 추가 없음), 재실행 멱등.
--   R107C-02 authenticated / C    자동 확정 INTERVAL_30 환불 시 자산·포인트 복원과 같은 트랜잭션 롤백(blocked=true, 최신 확정만, 비활성 템플릿 생략),
--                                  구버전 rollback RPC 재호출 무동작, cron 재확정 없음, restore 시 blocked=true·INTERVAL_30 중복 23505 문구.
--   R107C-03 DB fixture 역할      EXPENSE_AUTO_CONFIRMED 사용자·일자당 1건·금액/항목명 미포함·expense_due_today=false 제외, 실패 행 DUE_TODAY 포함, 일 배치 실행.
--   R75-REV-001 DB fixture 역할   검증 트리거를 끈 상태에서 R64 axis_key 형식·빈 옵션 CHECK 제약 이름을 정확히 고정(트리거 경로는 트리거 메시지만 허용).
--   R107C-REV-002 fixture / C     chk_expense_auto_confirmed_status 검증됨, PLANNED 행 auto_confirmed_at 삽입·본인 수정 -> check_violation.
--   PRIV-01 fixture / B           users SELECT 본인 행만(B는 A 프로필 조회 불가), 가입 닉네임은 메타데이터 nickname 공백 제거·20자(없으면 NULL),
--                                  65자·공백 닉네임 -> chk_users_nickname_length check_violation.
--   R114/R120-01 DB fixture 역할  게임 월 예산 알림(확정 지출만·100% 단일 임계치·예정/취소/환불/game_id 없음 제외),
--                                  한 달 종류별 1회·같은 날 재실행 0건·토글 false 제외·100% 직행 시 100만·본문 금액 미포함·내부 함수 권한.
--   R114-02 DB fixture 역할       MONTHLY_REPORT 1일만·전월 확정 합·전월 대비 ±%·전월 기록 없음·예산 초과 게임 수·토글 false/확정 0건 제외·재실행 0건.
--   R115-01 authenticated / I1    가져오기 행 CONFIRMED·WALLET·자산 미차감·할인/포인트 0·제목 trim·빈 메모 NULL, 가져오기와 환불 후
--                                  총자산·지갑 3종·포인트 원장 불변, 환불 행 CANCELLED/PAYMENT_REFUND.
--   R115-02 authenticated / I1    I4 위반 1행(미래·2000년 이전·없는 날짜·금액 0/소수/문자/상한 초과·빈/151자 제목·분류·없는/형식 틀린 game_id·
--                                  501자 메모·객체 아님) 시 행 번호 오류와 전체 미반영, 0행·1,001행 거부, 1,000행 성공, anon 실행 거부.
--   R115-03 authenticated / I1·I2 배치 취소는 본인·I1 값 행만(환불 행 포함) 삭제(자산 차감·정가≠실결제액 행 유지), 다른 사용자·NULL 배치 0건, 탈퇴 대기 시 두 RPC 거부.
--   R117-01 fixture / admin     분류 축 3개 허용·4개 거부(검증 함수·games CHECK)·키 중복 거부·2축 유효, 세 번째 축 아이콘 트리거(없는 선택지 거부),
--                                  세 번째 축 값 요청 승인·없는 값 거부, 세 번째 축 삭제 시 해당 아이콘만 정리.
--   R137-01 fixture / authenticated A  단일 8인자 함수·구 5인자 호환/비게임 연결 정리·게임/버전/픽업 연결·해제·검증 거부·템플릿 게임/픽업 규칙·템플릿 게임 변경 뒤 메타데이터 수정·원장 불변·anon 거부.
--   R139-01 DB fixture / anon·authenticated·admin  게스트 해시·직접 접근 차단·UUID/플랫폼 검증·봇/로그인 무시·IP 20대/일·전역 5,000건 상한(KST 자정 경계)·재방문·로그인 정리·구 1인자 호환·90일 정리/권한·pg_cron·관리자 KST 통계 및 기존 응답 보존.
--   R142-01 DB fixture / service_role  Storage DELETE 제거·22개 테이블 정리(R146 user_usage_daily 포함)·권한·웹훅 설정 유효성·cron·남은 객체 차단·클레임/재시도/최대 시도·중복 요청 보존·Storage 빈 행 영구 삭제.
--   R146-01 DB fixture / A·admin·bot·anon  사용 통계 2개 테이블 RLS·전 역할 직접 접근 차단·RPC 권한, 허용 목록·형식·유형↔접두사 행렬·비정수/비객체·0값·1초 미만 체류 건너뜀,
--                                  101개 배열·비배열 22023·플랫폼 23514, KST 일자 업서트 합산·원소당/일일 상한, 관리자·SIM-BOT 저장 0건,
--                                  opt-out 즉시 삭제(D9-A)·FOR SHARE 경합 직렬화·직접 열 수정 차단·재수집, 탈퇴 대기 42501·anon 거부, 90일 정리 경계·멱등·service_role 전용·pg_cron,
--                                  관리자 집계(제외 계정·고유 사용자·체류 평균·7/30일·KST 자정 경계·고유 사용자 우선 정렬·미사용 버튼·수단별), 탈퇴 purge 연동.
--   R147-01 DB fixture / admin      OTHER 일정 등록·연결 PLANNED 지출 날짜 동기화·OTHER 복각과 미정의 종류 거부·OTHER 요청 승인 반영.
--   R151-01 DB fixture / A·admin    요청·건의 제출 시 관리자 알림: 관리자별 KST 하루 1행 묶음·오늘 접수 건수(처리 후 불변·자정 전/다음 자정 제외·비관리자 created_at 고정, N2)·안읽음 복귀·push_status 유지, 제출자·삭제 대기 관리자 제외,
--                                  비PENDING 삽입 무시, 일정·캐릭터 삽입 건수·다음 KST 일자 새 행(N3), 내용·제출자 미노출, 함수 API 실행 차단, 알림 실패 시 제출 유지.
--   R155-01 DB fixture / B / admin / anon  is_recurring_content boolean NOT NULL DEFAULT false·CONTENTS 전용 CHECK(4종 거부·종류 변경 시 거부/해제 후 허용), 기존 행 false,
--                                  일반 사용자 수정 0행·RPC 거부, anon 공식 행만 조회, 플래그만 수정 시 예정 지출 불변, 단일 (uuid, jsonb, boolean) 오버로드·권한,
--                                  승인 시 신규 NULL→false·true 저장·비CONTENTS true는 23514로 PENDING 유지, 수정 NULL→대상 값 유지·종류 변경 시 false·false 명시, 1인자 호환, R84 알림.
--   R157-01 DB fixture 역할         VERSION 기간 변경 시 직접 정한 하루짜리 예정일 유지(새 기간 밖 포함)·시작일/종료일과 같은 예정일만 이동,
--                                  버전 기간 지출(패스·패키지)은 새 기간 반영, 픽업 기간 지출 불변.
--   R157-02 DB fixture 역할         취소 후 복구 등으로 기간이 어긋난 패스는 다음 변경 때 새 기간 반영, 하루짜리 버전의 하루짜리 예정은 하루 유지,
--                                  CONFIRMED·CANCELLED 불변.
--   R158-01 DB fixture 역할         다른 달로 옮긴 매월 구독 회차 확정·취소 시 청구일 7일 이내 달로 billing_cycle 정정(8일·같은 달·이미 있는 달은 유지),
--                                  이미 확정된 달보다 앞선 회차 재생성 없음, 말일 보정, 내부 함수 API 실행 차단.
--   R158-02 authenticated          청구일 변경 시 오지 않은 회차만 새 날짜·달 표시로 이동(직접 옮긴 날짜·지난 예정·새 청구일이 지난 달 유지, 고정 날짜는 R158-01),
--                                  결제·취소 RPC 뒤 다음 회차 1건. R159(버전 패스 종료일 자동 확정)는 R107C-01에서 검증.
--   R160-01 authenticated          직접 입력 적립 포인트가 실결제액을 넘으면 거부(포인트 사용·네이버페이 충전 포함 전체 롤백), 같은 값은 허용·환불 회수,
--                                  미입력 시 적립률 100% 자동 계산 허용, 실결제액 0원·스토어 미지정 결제는 검사하지 않고 적립 0.
--   R172-01 authenticated          총자산보다 큰 네이버페이 자동 충전 허용(음수 차감·RECHARGE/USE 원장·잔액), 이미 음수일 때 잔액 결제·환불·WALLET 결제,
--                                  총자산 행이 없으면 거부하고 잔액·원장·지출 불변.
--   R176-01 DB fixture / B / admin / anon  games.character_source_url text NULL·chk_games_character_source_url 메타데이터 및 RLS 정책 불변,
--                                  관리자 https://·2,048자·NULL 수정 성공, 빈 문자열/http/javascript/data/호스트 누락/공백·탭·개행/2,049자 23514 거부,
--                                  일반 사용자 수정 0행, anon/일반 사용자 승인 게임 조회, character_source_url만 수정 시 분류 아이콘 정리 트리거 미발동.
--   R179-01 DB fixture / admin      get_admin_user_stats.daily_active_users_30d 30일 오름차순·하루 1인 1회(여러 행·수단 중복 제외)·KST 자정 경계,
--                                  관리자·SIM-BOT·탈퇴 대기 제외, 첫 기록일 이전 null·기록 시작 후 무접속일 0, 기록 전무 시 전부 null, 기존 키 유지.
--   R164-01 anon / DB fixture / B / admin  record_client_error 가림·허용 목록·같은 오류 합산·하루 200종 상한, error_logs 직접 접근 거부, 식별 칼럼 없음,
--                                  구독 일 배치가 삼킨 생성·자동 확정 실패 기록과 기록 실패 시 배치 계속, 디스코드 주소 검사·등록 확인 메시지, 전날 화면 오류·24시간 작업 실패 집계 경계(시작 못 한 실행 포함),
--                                  90일 정리, pg_cron 스케줄, get_admin_error_report 관리자 전용·묶음·첫 줄만 노출.
--   R173-01 DB fixture / 사용자    아이콘 칸 4곳(games·game_characters·character_requests·픽업 제안)이 game-assets 정식 주소·게임 내장 그림만 받고(WebP Data URL은 요청·제안만, R109-CLEANUP)
--                                  외부·유사 호스트·다른 버킷·쿼리·경로 이탈 주소를 거부, 일반 사용자 요청 등록 유지.
--   R169-01 DB fixture             schema_migration_log API 역할 접근 차단·RLS, 재실행 행 누적, 파일 이름·적용 시각 CHECK
--   R180-01 DB fixture             옛 결제 함수(인자 9개)·옛 구독 중지 트리거 없음
--   ACL-01 anon                   authenticated 전용 RPC 실행 -> insufficient_privilege.
--   END    DB fixture 역할         ROLLBACK 출력 -> fixture 및 데이터 변경 전부 제거.
--
-- 각 단계는 PASS 출력과 assertion으로 확인한다. 예상된 실패는 명시적으로
-- 예외를 잡고 기대 SQL 오류/상태를 검증한다. 예외를 잡지 못하거나 assertion이
-- 실패하면 ON_ERROR_STOP으로 중단되며 최종 ROLLBACK에 도달하지 않을 수 있으므로,
-- 해당 연결을 종료해 열린 트랜잭션을 rollback한 뒤 상태를 확인한다.
-- 성공 시에도 모든 fixture와 변경은 마지막 ROLLBACK으로 취소된다.
-- ============================================================================

\set ON_ERROR_STOP on
\pset pager off

BEGIN;

SELECT gen_random_uuid() AS test_user_id \gset
SELECT gen_random_uuid() AS other_user_id \gset
SELECT set_config('chronoledger.test_user_id', :'test_user_id', true);
SELECT set_config('chronoledger.other_user_id', :'other_user_id', true);
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text,
    true
);

-- Synthetic auth users are transaction-scoped. The first insert exercises the
-- auth.users initialization trigger; the second supports cross-user RLS checks.
INSERT INTO auth.users (id, aud, role, email, encrypted_password,
                        raw_app_meta_data, raw_user_meta_data)
VALUES (
    :'test_user_id'::uuid, 'authenticated', 'authenticated',
    'codex-sqltest-' || replace(:'test_user_id', '-', '') || '@example.invalid',
    '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
);

INSERT INTO auth.users (id, aud, role, email, encrypted_password,
                        raw_app_meta_data, raw_user_meta_data)
VALUES (
    :'other_user_id'::uuid, 'authenticated', 'authenticated',
    'codex-sqltest-' || replace(:'other_user_id', '-', '') || '@example.invalid',
    '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
);

DO $$
DECLARE
    v_user UUID := current_setting('chronoledger.test_user_id')::uuid;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances
        WHERE user_id = v_user AND total_asset = 0 AND default_budget = 0
    ) THEN
        RAISE EXCEPTION 'FAIL: auth.users trigger did not create default finances';
    END IF;
    IF (SELECT count(*) FROM public.store_wallets WHERE user_id = v_user) <> 2 THEN
        RAISE EXCEPTION 'FAIL: auth.users trigger did not create two store wallets';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY'
          AND current_balance = 0 AND user_tier = 'BRONZE' AND earn_rate = 0.10
    ) OR NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GALAXY_STORE'
          AND current_balance = 0 AND (user_tier = 'GENERAL' OR user_tier IS NULL) AND earn_rate = 0.10
    ) THEN
        RAISE EXCEPTION 'FAIL: initial store wallet values are incorrect';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND total_asset = 0 AND default_budget = 0
    ) OR (
        SELECT count(*) FROM public.store_wallets
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
    ) <> 2 THEN
        RAISE EXCEPTION 'FAIL: second auth.users trigger did not create default finance/wallet rows';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND (
              current_balance <> 0 OR earn_rate <> 0.10 OR
              (platform = 'GOOGLE_PLAY' AND user_tier <> 'BRONZE') OR
              (platform = 'GALAXY_STORE' AND coalesce(user_tier, 'GENERAL') <> 'GENERAL')
          )
    ) THEN
        RAISE EXCEPTION 'FAIL: second user initial store wallet values are incorrect';
    END IF;
END;
$$;
\echo PASS: auth.users trigger creates finance row and both wallets for both fixtures

SET LOCAL ROLE authenticated;
SELECT public.set_user_finance_settings(100000, 20000);
SELECT public.adjust_wallet_balance('GOOGLE_PLAY', 500, 'rollback smoke-test seed');
RESET ROLE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances
        WHERE user_id = current_setting('chronoledger.test_user_id')::uuid
          AND total_asset = 100000 AND default_budget = 20000
    ) THEN
        RAISE EXCEPTION 'FAIL: finance settings RPC did not save expected asset/budget';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets AS w
        JOIN public.store_point_transactions AS t
          ON t.user_id = w.user_id AND t.platform = w.platform
        WHERE w.user_id = current_setting('chronoledger.test_user_id')::uuid
          AND w.platform = 'GOOGLE_PLAY' AND w.current_balance = 500
          AND t.transaction_type = 'MANUAL_ADJUST' AND t.amount = 500
          AND t.balance_after = 500
    ) THEN
        RAISE EXCEPTION 'FAIL: wallet adjustment RPC did not save balance/ledger';
    END IF;
END;
$$;
\echo PASS: finance settings and manual wallet adjustment RPCs

INSERT INTO public.games (name, default_icon_url, created_by)
VALUES (
    'Codex SQL test game ' || :'test_user_id',
    '/assets/games/codex-sql-test.webp',
    :'test_user_id'::uuid
)
RETURNING id AS test_game_id \gset
SELECT set_config('chronoledger.test_game_id', :'test_game_id', true);

INSERT INTO public.games (name, default_icon_url, created_by)
VALUES (
    'Codex SQL test other game ' || :'other_user_id',
    '/assets/games/codex-sql-test-other.webp',
    :'test_user_id'::uuid
)
RETURNING id AS other_game_id \gset
SELECT set_config('chronoledger.other_game_id', :'other_game_id', true);

INSERT INTO public.game_schedules (game_id, title, schedule_type, start_date, end_date)
VALUES (
    :'test_game_id'::uuid,
    'Codex SQL test schedule',
    'PICKUP',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 20,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 25
)
RETURNING id AS test_schedule_id \gset
SELECT set_config('chronoledger.test_schedule_id', :'test_schedule_id', true);

INSERT INTO public.expenses (
    user_id, game_id, title, category, target_date,
    original_price, final_amount
)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid,
    'Codex SQL test wallet payment', '게임',
    (now() AT TIME ZONE 'Asia/Seoul')::date,
    10000, 10000
)
RETURNING id AS wallet_payment_id \gset

SELECT set_config('chronoledger.wallet_payment_id', :'wallet_payment_id', true);
SET LOCAL ROLE authenticated;
SELECT public.process_expense_payment(
    :'wallet_payment_id'::uuid,
    10000, 1000, 100, 100,
    'GOOGLE_PLAY', 'WALLET', true,
    (now() AT TIME ZONE 'Asia/Seoul')::date
);
RESET ROLE;

DO $$
DECLARE
    v_user UUID := auth.uid();
    v_expense UUID := current_setting('chronoledger.wallet_payment_id')::uuid;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = v_expense AND status = 'CONFIRMED'
          AND final_amount = 8900 AND earned_points = 8
    ) THEN
        RAISE EXCEPTION 'FAIL: WALLET payment values or point-platform earn are incorrect';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances
        WHERE user_id = v_user AND total_asset = 91100
    ) THEN
        RAISE EXCEPTION 'FAIL: payment did not deduct the final amount from assets';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY' AND current_balance = 408
    ) THEN
        RAISE EXCEPTION 'FAIL: payment did not deduct used points and credit earned points';
    END IF;
END;
$$;
\echo PASS: WALLET payment with store points deducts points/assets and earns at the point-platform rate

SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.process_expense_payment(
            current_setting('chronoledger.wallet_payment_id')::uuid,
            10000, 1000, 100, 100,
            'GOOGLE_PLAY', 'WALLET', true,
            (now() AT TIME ZONE 'Asia/Seoul')::date
        );
        RAISE EXCEPTION 'FAIL: already confirmed expense was paid twice';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '결제할 수 있는 본인 소유의 예정 지출이 아닙니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;
\echo PASS: duplicate payment of a confirmed expense is rejected

SET LOCAL ROLE authenticated;
SELECT public.refund_expense_payment(:'wallet_payment_id'::uuid);
RESET ROLE;
DO $$
DECLARE v_user UUID := auth.uid();
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.wallet_payment_id')::uuid
          AND status = 'CANCELLED' AND cancellation_kind = 'PAYMENT_REFUND'
    ) THEN
        RAISE EXCEPTION 'FAIL: refund did not mark payment as non-restorable refund';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances WHERE user_id = v_user AND total_asset = 100000
    ) THEN
        RAISE EXCEPTION 'FAIL: refund did not restore assets';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY' AND current_balance = 500
    ) THEN
        RAISE EXCEPTION 'FAIL: refund did not restore used points';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_point_transactions
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY'
          AND transaction_type = 'MANUAL_ADJUST' AND amount = 500
    ) THEN
        RAISE EXCEPTION 'FAIL: refund removed the independent manual adjustment';
    END IF;
END;
$$;
\echo PASS: refund restores ledgered payment effects and preserves manual adjustment

SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.restore_cancelled_expense(
            current_setting('chronoledger.wallet_payment_id')::uuid
        );
        RAISE EXCEPTION 'FAIL: payment refund was restored as a planned expense';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '복구 가능한 예정 취소 항목이 아닙니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;
\echo PASS: payment-refunded expense cannot use planned-expense restore RPC

INSERT INTO public.expenses (
    user_id, game_id, title, category, target_date,
    original_price, final_amount
)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid,
    'Codex SQL test store payment', '게임',
    (now() AT TIME ZONE 'Asia/Seoul')::date,
    10000, 10000
)
RETURNING id AS store_payment_id \gset
SELECT set_config('chronoledger.store_payment_id', :'store_payment_id', true);

SET LOCAL ROLE authenticated;
SELECT public.process_expense_payment(
    :'store_payment_id'::uuid,
    10000, 1000, 0, 0,
    'GOOGLE_PLAY', 'GOOGLE_PLAY', false,
    (now() AT TIME ZONE 'Asia/Seoul')::date
);
RESET ROLE;
DO $$
DECLARE v_user UUID := auth.uid();
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.store_payment_id')::uuid
          AND status = 'CONFIRMED' AND final_amount = 9000 AND earned_points = 9
    ) THEN
        RAISE EXCEPTION 'FAIL: store payment did not compute expected 0.10%% earn';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY' AND current_balance = 509
    ) THEN
        RAISE EXCEPTION 'FAIL: earned points were not credited';
    END IF;
END;
$$;
\echo PASS: selected Google Play payment earns floor(final amount * rate / 100)

SET LOCAL ROLE authenticated;
SELECT public.refund_expense_payment(:'store_payment_id'::uuid);
RESET ROLE;
DO $$
DECLARE v_user UUID := auth.uid();
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY' AND current_balance = 500
    ) THEN
        RAISE EXCEPTION 'FAIL: refund did not recover the earned points';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.user_finances WHERE user_id = v_user AND total_asset = 100000
    ) THEN
        RAISE EXCEPTION 'FAIL: refund changed assets despite deduct_from_asset=false';
    END IF;
END;
$$;
\echo PASS: store refund reverses earned points and respects asset-deduction toggle

INSERT INTO public.expenses (user_id, game_id, title, category, target_date)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid,
    'Codex SQL test planned cancellation', '기타',
    (now() AT TIME ZONE 'Asia/Seoul')::date
)
RETURNING id AS planned_cancel_id \gset
SELECT set_config('chronoledger.planned_cancel_id', :'planned_cancel_id', true);
SET LOCAL ROLE authenticated;
SELECT public.cancel_planned_expense(:'planned_cancel_id'::uuid);
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.planned_cancel_id')::uuid
          AND status = 'CANCELLED' AND cancellation_kind = 'PLANNED_CANCEL'
    ) THEN
        RAISE EXCEPTION 'FAIL: planned cancellation state is incorrect';
    END IF;
END;
$$;
SET LOCAL ROLE authenticated;
SELECT public.restore_cancelled_expense(:'planned_cancel_id'::uuid);
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.planned_cancel_id')::uuid
          AND status = 'PLANNED' AND cancellation_kind IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: planned cancellation was not restored';
    END IF;
END;
$$;
\echo PASS: planned cancellation and restoration RPCs

INSERT INTO public.subscription_templates (
    user_id, game_id, title, billing_day, default_price, payment_method, is_active
)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid,
    'Codex SQL test subscription', 1, 3000, 'WALLET', true
)
RETURNING id AS test_template_id \gset
SELECT set_config('chronoledger.test_template_id', :'test_template_id', true);

INSERT INTO public.expenses (
    user_id, game_id, template_id, title, category, target_date,
    original_price, final_amount
)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid, :'test_template_id'::uuid,
    'Codex SQL test subscription cycle', '정기 구독',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 1,
    3000, 3000
)
RETURNING id AS template_expense_id \gset
SELECT set_config('chronoledger.template_expense_id', :'template_expense_id', true);

UPDATE public.subscription_templates
SET is_active = false
WHERE id = :'test_template_id'::uuid;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.template_expense_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: template deactivation did not delete its planned cycle';
    END IF;
END;
$$;
UPDATE public.subscription_templates
SET is_active = true
WHERE id = :'test_template_id'::uuid;
INSERT INTO public.expenses (
    user_id, game_id, template_id, title, category, target_date,
    original_price, final_amount
)
VALUES (
    :'test_user_id'::uuid, :'test_game_id'::uuid, :'test_template_id'::uuid,
    'Codex SQL test resumed subscription cycle', '정기 구독',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 1,
    3000, 3000
)
RETURNING id AS template_expense_id \gset
SELECT set_config('chronoledger.template_expense_id', :'template_expense_id', true);
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.template_expense_id')::uuid
          AND status = 'PLANNED' AND cancellation_kind IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: reactivated template did not accept a fresh planned cycle';
    END IF;
END;
$$;
\echo PASS: template pause deletes planned cycle and resume accepts a fresh cycle

WITH target_dates AS (
    SELECT (date_trunc('month', now() AT TIME ZONE 'Asia/Seoul')::date + INTERVAL '1 month' + INTERVAL '10 days')::date AS target_date
    UNION ALL
    SELECT (date_trunc('month', now() AT TIME ZONE 'Asia/Seoul')::date + INTERVAL '1 month' + INTERVAL '45 days')::date
    UNION ALL
    SELECT (date_trunc('month', now() AT TIME ZONE 'Asia/Seoul')::date + INTERVAL '1 month' + INTERVAL '80 days')::date
    UNION ALL
    SELECT (date_trunc('month', now() AT TIME ZONE 'Asia/Seoul')::date + INTERVAL '1 month' + INTERVAL '110 days')::date
)
INSERT INTO public.expenses (
    user_id, game_id, template_id, billing_cycle, title, category,
    status, cancellation_kind, target_date, original_price, final_amount
)
SELECT
    :'test_user_id'::uuid, :'test_game_id'::uuid, :'test_template_id'::uuid,
    to_char(target_date, 'YYYY-MM'), 'Codex SQL test dedupe cycle', '정기 구독',
    CASE WHEN row_number = 3 THEN 'CANCELLED'
         WHEN row_number = 4 THEN 'CONFIRMED'
         ELSE 'PLANNED' END,
    CASE WHEN row_number = 3 THEN 'PLANNED_CANCEL' ELSE NULL END,
    target_date, 3000, 3000
FROM (
    SELECT target_date, ROW_NUMBER() OVER (ORDER BY target_date) AS row_number
    FROM target_dates
) AS candidates;

SET LOCAL ROLE authenticated;
SELECT public.dedupe_monthly_planned_expenses(:'test_template_id'::uuid);
RESET ROLE;
DO $$
BEGIN
    IF (SELECT COUNT(*) FROM public.expenses
        WHERE template_id = current_setting('chronoledger.test_template_id')::uuid
          AND status = 'PLANNED') <> 1 THEN
        RAISE EXCEPTION 'FAIL: MONTHLY_DAY dedupe did not retain exactly one planned cycle';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.template_expense_id')::uuid
          AND status = 'PLANNED'
    ) THEN
        RAISE EXCEPTION 'FAIL: MONTHLY_DAY dedupe did not retain the earliest planned cycle';
    END IF;
    IF (SELECT COUNT(*) FROM public.expenses
        WHERE template_id = current_setting('chronoledger.test_template_id')::uuid
          AND status = 'CANCELLED' AND cancellation_kind = 'PLANNED_CANCEL') <> 1 THEN
        RAISE EXCEPTION 'FAIL: MONTHLY_DAY dedupe changed a cancelled cycle';
    END IF;
    IF (SELECT COUNT(*) FROM public.expenses
        WHERE template_id = current_setting('chronoledger.test_template_id')::uuid
          AND status = 'CONFIRMED') <> 1 THEN
        RAISE EXCEPTION 'FAIL: MONTHLY_DAY dedupe changed a confirmed cycle';
    END IF;
END;
$$;
\echo PASS: monthly planned dedupe retains earliest plan and preserves cancelled/confirmed rows

SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.dedupe_monthly_planned_expenses('00000000-0000-0000-0000-000000000000'::uuid);
        RAISE EXCEPTION 'FAIL: monthly planned dedupe accepted a template the user does not own';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '정리할 수 있는 본인 소유의 활성 월간 구독 템플릿이 아닙니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;
\echo PASS: monthly planned dedupe requires an owned active template

INSERT INTO public.expenses (
    user_id, game_id, schedule_id, title, category, target_date,
    start_date, end_date
)
SELECT
    :'test_user_id'::uuid, s.game_id, s.id,
    'Codex SQL test schedule sync', '게임', s.end_date, s.start_date, s.end_date
FROM public.game_schedules AS s
WHERE s.id = :'test_schedule_id'::uuid
RETURNING id AS schedule_expense_id \gset
SELECT set_config('chronoledger.schedule_expense_id', :'schedule_expense_id', true);

UPDATE public.game_schedules
SET start_date = start_date + 1, end_date = end_date + 1
WHERE id = :'test_schedule_id'::uuid;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses AS e
        JOIN public.game_schedules AS s ON s.id = e.schedule_id
        WHERE e.id = current_setting('chronoledger.schedule_expense_id')::uuid
          AND e.status = 'PLANNED'
          AND e.start_date = s.start_date
          AND e.end_date = s.end_date
          AND e.target_date = s.end_date
    ) THEN
        RAISE EXCEPTION 'FAIL: schedule update did not synchronize planned expense dates';
    END IF;
END;
$$;
\echo PASS: schedule change synchronizes linked planned expense dates

INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'Codex SQL test broadcast sync','BROADCAST',CURRENT_DATE,CURRENT_DATE + 1)
RETURNING id AS broadcast_schedule_id \gset
INSERT INTO public.expenses(user_id,game_id,schedule_id,title,category,target_date,start_date,end_date)
VALUES (:'test_user_id'::uuid, :'test_game_id'::uuid, :'broadcast_schedule_id'::uuid,
        'Codex SQL test broadcast expense','게임',CURRENT_DATE + 1,CURRENT_DATE,CURRENT_DATE + 1)
RETURNING id AS broadcast_expense_id \gset
SELECT set_config('chronoledger.broadcast_expense_id', :'broadcast_expense_id', true);
UPDATE public.game_schedules SET start_date=start_date + 2,end_date=end_date + 3 WHERE id=:'broadcast_schedule_id'::uuid;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.expenses e JOIN public.game_schedules s ON s.id=e.schedule_id
  WHERE e.id=current_setting('chronoledger.broadcast_expense_id')::uuid AND e.status='PLANNED'
    AND e.start_date=s.start_date AND e.end_date=s.end_date AND e.target_date=s.end_date) THEN
  RAISE EXCEPTION 'FAIL: BROADCAST date change did not synchronize planned expense';
 END IF;
END $$;
\echo PASS: BROADCAST schedule change synchronizes linked planned expense dates

-- R147 OTHER schedule kind: insert, PLANNED expense date sync, PICKUP-only fields rejected.
INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'R147 other collab','OTHER',CURRENT_DATE,CURRENT_DATE + 1)
RETURNING id AS r147_other_schedule_id \gset
INSERT INTO public.expenses(user_id,game_id,schedule_id,title,category,target_date,start_date,end_date)
VALUES (:'test_user_id'::uuid, :'test_game_id'::uuid, :'r147_other_schedule_id'::uuid,
        'R147 other expense','게임',CURRENT_DATE + 1,CURRENT_DATE,CURRENT_DATE + 1)
RETURNING id AS r147_other_expense_id \gset
SELECT set_config('chronoledger.r147_other_expense_id', :'r147_other_expense_id', true);
UPDATE public.game_schedules SET start_date=start_date + 2,end_date=end_date + 3 WHERE id=:'r147_other_schedule_id'::uuid;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.expenses e JOIN public.game_schedules s ON s.id=e.schedule_id
  WHERE e.id=current_setting('chronoledger.r147_other_expense_id')::uuid AND e.status='PLANNED'
    AND e.start_date=s.start_date AND e.end_date=s.end_date AND e.target_date=s.end_date) THEN
  RAISE EXCEPTION 'FAIL: OTHER date change did not synchronize planned expense';
 END IF;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,is_rerun,start_date,end_date)
  VALUES (current_setting('chronoledger.test_game_id')::uuid,'R147 invalid rerun','OTHER',true,CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'FAIL: OTHER rerun was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
  VALUES (current_setting('chronoledger.test_game_id')::uuid,'R147 invalid kind','ETC',CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'FAIL: unknown schedule kind was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
\echo PASS: R147 OTHER schedule inserts and syncs planned expenses; OTHER rerun and unknown kinds are rejected

-- SCH-02: 일정 날짜 변경 시 CONFIRMED/CANCELLED 지출은 보존되고 PLANNED만 동기화된다.
INSERT INTO public.expenses (
    user_id, game_id, schedule_id, title, category, status, target_date,
    start_date, end_date, original_price, final_amount
)
SELECT
    :'test_user_id'::uuid, s.game_id, s.id,
    'Codex SQL test schedule confirmed', '게임', 'CONFIRMED',
    s.start_date, s.start_date, s.end_date, 5000, 5000
FROM public.game_schedules AS s
WHERE s.id = :'test_schedule_id'::uuid
RETURNING id AS schedule_confirmed_id \gset
SELECT set_config('chronoledger.schedule_confirmed_id', :'schedule_confirmed_id', true);

INSERT INTO public.expenses (
    user_id, game_id, schedule_id, title, category, status, cancellation_kind,
    target_date, start_date, end_date
)
SELECT
    :'test_user_id'::uuid, s.game_id, s.id,
    'Codex SQL test schedule cancelled', '게임', 'CANCELLED', 'PLANNED_CANCEL',
    s.end_date, s.start_date, s.end_date
FROM public.game_schedules AS s
WHERE s.id = :'test_schedule_id'::uuid
RETURNING id AS schedule_cancelled_id \gset
SELECT set_config('chronoledger.schedule_cancelled_id', :'schedule_cancelled_id', true);

SELECT set_config('chronoledger.before_start', start_date::text, true),
       set_config('chronoledger.before_end', end_date::text, true)
FROM public.game_schedules
WHERE id = :'test_schedule_id'::uuid;

UPDATE public.game_schedules
SET start_date = start_date + 2, end_date = end_date + 3
WHERE id = :'test_schedule_id'::uuid;
DO $$
DECLARE
    v_before_start DATE := current_setting('chronoledger.before_start')::date;
    v_before_end DATE := current_setting('chronoledger.before_end')::date;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses AS e
        JOIN public.game_schedules AS s ON s.id = e.schedule_id
        WHERE e.id = current_setting('chronoledger.schedule_expense_id')::uuid
          AND e.status = 'PLANNED'
          AND e.start_date = s.start_date AND e.end_date = s.end_date
          AND e.target_date = s.end_date
          AND s.start_date = v_before_start + 2 AND s.end_date = v_before_end + 3
    ) THEN
        RAISE EXCEPTION 'FAIL: second schedule change did not synchronize the planned expense';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.schedule_confirmed_id')::uuid
          AND status = 'CONFIRMED'
          AND start_date = v_before_start AND end_date = v_before_end
          AND target_date = v_before_start
          AND final_amount = 5000
    ) THEN
        RAISE EXCEPTION 'FAIL: CONFIRMED expense was changed by schedule sync';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = current_setting('chronoledger.schedule_cancelled_id')::uuid
          AND status = 'CANCELLED'
          AND start_date = v_before_start AND end_date = v_before_end
          AND target_date = v_before_end
    ) THEN
        RAISE EXCEPTION 'FAIL: CANCELLED expense was changed by schedule sync';
    END IF;
END;
$$;

-- 날짜가 아닌 컬럼(title)만 변경하면 PLANNED 지출 날짜도 바뀌지 않아야 한다.
UPDATE public.expenses
SET start_date = start_date - 1, end_date = end_date - 1, target_date = target_date - 1
WHERE id = current_setting('chronoledger.schedule_expense_id')::uuid;
UPDATE public.game_schedules
SET title = 'Codex SQL test schedule renamed'
WHERE id = :'test_schedule_id'::uuid;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.expenses AS e
        JOIN public.game_schedules AS s ON s.id = e.schedule_id
        WHERE e.id = current_setting('chronoledger.schedule_expense_id')::uuid
          AND e.start_date = s.start_date
    ) THEN
        RAISE EXCEPTION 'FAIL: non-date schedule update triggered expense sync';
    END IF;
END;
$$;
\echo PASS: schedule sync updates only PLANNED expenses and preserves CONFIRMED/CANCELLED

-- R56: a VERSION date change keeps version-pass PLANNED rows due on the new end date,
-- while other VERSION-linked PLANNED rows follow the new start date. Rolled back via savepoint.
SAVEPOINT r56_version_pass_sync;
INSERT INTO public.game_schedules (game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R56 version sync', 'VERSION', CURRENT_DATE + 10, CURRENT_DATE + 30)
RETURNING id AS r56_version_id \gset
SELECT set_config('chronoledger.r56_version_id', :'r56_version_id', true);
INSERT INTO public.expenses (user_id, game_id, schedule_id, title, category, target_date, start_date, end_date)
VALUES
    (:'test_user_id'::uuid, :'test_game_id'::uuid, :'r56_version_id'::uuid, 'R56 version pass', '게임', CURRENT_DATE + 30, CURRENT_DATE + 10, CURRENT_DATE + 30),
    (:'test_user_id'::uuid, :'test_game_id'::uuid, :'r56_version_id'::uuid, 'R56 version period start', '게임', CURRENT_DATE + 10, CURRENT_DATE + 10, CURRENT_DATE + 30),
    (:'test_user_id'::uuid, :'test_game_id'::uuid, :'r56_version_id'::uuid, 'R56 version single day', '게임', CURRENT_DATE + 10, CURRENT_DATE + 10, CURRENT_DATE + 10);
UPDATE public.game_schedules
SET start_date = CURRENT_DATE + 13, end_date = CURRENT_DATE + 35
WHERE id = :'r56_version_id'::uuid;
DO $$
DECLARE
    v_id UUID := current_setting('chronoledger.r56_version_id')::uuid;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE schedule_id = v_id AND title = 'R56 version pass'
                   AND target_date = CURRENT_DATE + 35 AND start_date = CURRENT_DATE + 13 AND end_date = CURRENT_DATE + 35) THEN
        RAISE EXCEPTION 'FAIL: R56 version pass target_date did not follow the new end date';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE schedule_id = v_id AND title = 'R56 version period start'
                   AND target_date = CURRENT_DATE + 13 AND start_date = CURRENT_DATE + 13 AND end_date = CURRENT_DATE + 35) THEN
        RAISE EXCEPTION 'FAIL: R56 start-dated VERSION expense did not follow the new start date';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE schedule_id = v_id AND title = 'R56 version single day'
                   AND target_date = CURRENT_DATE + 13 AND start_date = CURRENT_DATE + 13 AND end_date = CURRENT_DATE + 13) THEN
        RAISE EXCEPTION 'FAIL: R56 single-day VERSION expense did not follow the new start date';
    END IF;
END;
$$;
-- A second move must keep the pass on the end date (its row now matches the new period).
UPDATE public.game_schedules
SET start_date = CURRENT_DATE + 15, end_date = CURRENT_DATE + 40
WHERE id = :'r56_version_id'::uuid;
DO $$
DECLARE
    v_id UUID := current_setting('chronoledger.r56_version_id')::uuid;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE schedule_id = v_id AND title = 'R56 version pass' AND target_date = CURRENT_DATE + 40) THEN
        RAISE EXCEPTION 'FAIL: R56 version pass lost its end-date due date after a second move';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE schedule_id = v_id AND title = 'R56 version period start' AND target_date = CURRENT_DATE + 15) THEN
        RAISE EXCEPTION 'FAIL: R56 start-dated VERSION expense drifted to the end date after a second move';
    END IF;
END;
$$;
\echo PASS: R56 VERSION date change keeps version-pass due date on the end date and others on the start date
ROLLBACK TO SAVEPOINT r56_version_pass_sync;

-- R157: a VERSION date change moves only the due dates taken from the version. Rolled back via savepoint.
SAVEPOINT r157_keep_planned_date;
INSERT INTO public.game_schedules (game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R157 version sync', 'VERSION', CURRENT_DATE + 10, CURRENT_DATE + 50)
RETURNING id AS r157_version_id \gset
SELECT set_config('chronoledger.r157_version_id', :'r157_version_id', true);
INSERT INTO public.expenses (user_id, game_id, schedule_id, title, category, target_date, start_date, end_date)
SELECT :'test_user_id'::uuid, :'test_game_id'::uuid, :'r157_version_id'::uuid, v.title, '게임',
       CURRENT_DATE + v.d, CURRENT_DATE + v.s, CURRENT_DATE + v.e
FROM (VALUES
    ('R157 own date', 12, 12, 12),
    ('R157 own date, no period', 20, NULL, NULL),
    ('R157 start day', 10, 10, 10),
    ('R157 end day', 50, 50, 50),
    ('R157 pass', 50, 10, 50),
    ('R157 period package', 10, 10, 50),
    ('R157 pickup period', 10, 10, 30),
    ('R157 pickup period end', 30, 10, 30)
) AS v(title, d, s, e);
INSERT INTO public.game_schedules (game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R157 pickup', 'PICKUP', CURRENT_DATE + 10, CURRENT_DATE + 30)
RETURNING id AS r157_pickup_id \gset
UPDATE public.expenses SET pickup_schedule_id = :'r157_pickup_id'::uuid WHERE title = 'R157 pickup period end';
-- Two moves in a row: end only, then a delay that leaves the +12 date before the new start.
UPDATE public.game_schedules SET end_date = CURRENT_DATE + 52 WHERE id = :'r157_version_id'::uuid;
UPDATE public.game_schedules SET start_date = CURRENT_DATE + 15, end_date = CURRENT_DATE + 57 WHERE id = :'r157_version_id'::uuid;
DO $$
DECLARE
    v_bad TEXT;
BEGIN
    SELECT string_agg(format('%s -> %s (%s ~ %s)', x.title, e.target_date, e.start_date, e.end_date), ', ') INTO v_bad
    FROM (VALUES
        ('R157 own date', 12, 12, 12),
        ('R157 own date, no period', 20, 20, 20),
        ('R157 start day', 15, 15, 15),
        ('R157 end day', 57, 57, 57),
        ('R157 pass', 57, 15, 57),
        ('R157 period package', 15, 15, 57),
        ('R157 pickup period', 10, 10, 30),
        ('R157 pickup period end', 30, 10, 30)
    ) AS x(title, d, s, e)
    LEFT JOIN public.expenses AS e
        ON e.title = x.title AND e.schedule_id = current_setting('chronoledger.r157_version_id')::uuid
    WHERE (e.target_date, e.start_date, e.end_date)
        IS DISTINCT FROM (CURRENT_DATE + x.d, CURRENT_DATE + x.s, CURRENT_DATE + x.e);
    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R157 due dates after a version move: %', v_bad;
    END IF;
END;
$$;
\echo PASS: R157 VERSION date change keeps user-chosen due dates and moves only the ones taken from the version
-- R157: a pass restored after a cancel catches up on the next move, a one-day version keeps single-day expenses single-day,
-- and CONFIRMED/CANCELLED rows never move.
INSERT INTO public.subscription_templates (user_id, game_id, title, category, cycle_type, default_price, payment_method)
VALUES (:'test_user_id'::uuid, :'test_game_id'::uuid, 'R157 pass template', '게임', 'VERSION_PASS', 1000, 'WALLET')
RETURNING id AS r157_template_id \gset
INSERT INTO public.game_schedules (game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R157 one-day version', 'VERSION', CURRENT_DATE + 10, CURRENT_DATE + 10)
RETURNING id AS r157_day_version_id \gset
INSERT INTO public.expenses (user_id, game_id, schedule_id, template_id, title, category, status, cancellation_kind, target_date, start_date, end_date)
SELECT :'test_user_id'::uuid, :'test_game_id'::uuid,
       CASE WHEN v.one_day THEN :'r157_day_version_id'::uuid ELSE :'r157_version_id'::uuid END,
       CASE WHEN v.generated THEN :'r157_template_id'::uuid END, v.title, '게임', v.status, v.kind,
       CURRENT_DATE + v.d, CURRENT_DATE + v.s, CURRENT_DATE + v.e
FROM (VALUES
    ('R157 stale pass', false, false, 'PLANNED', NULL, 50, 10, 50),
    ('R157 stale generated pass', false, true, 'PLANNED', NULL, 10, 10, 50),
    ('R157 confirmed', false, false, 'CONFIRMED', NULL, 15, 15, 57),
    ('R157 cancelled', false, false, 'CANCELLED', 'PLANNED_CANCEL', 57, 15, 57),
    ('R157 one-day single', true, false, 'PLANNED', NULL, 10, 10, 10),
    ('R157 one-day generated pass', true, true, 'PLANNED', NULL, 10, 10, 10)
) AS v(title, one_day, generated, status, kind, d, s, e);
UPDATE public.game_schedules SET start_date = CURRENT_DATE + 17, end_date = CURRENT_DATE + 59 WHERE id = :'r157_version_id'::uuid;
UPDATE public.game_schedules SET start_date = CURRENT_DATE + 11, end_date = CURRENT_DATE + 40 WHERE id = :'r157_day_version_id'::uuid;
DO $$
DECLARE
    v_bad TEXT;
BEGIN
    SELECT string_agg(format('%s -> %s (%s ~ %s)', x.title, e.target_date, e.start_date, e.end_date), ', ') INTO v_bad
    FROM (VALUES
        ('R157 stale pass', 59, 17, 59),
        ('R157 stale generated pass', 17, 17, 59),
        ('R157 confirmed', 15, 15, 57),
        ('R157 cancelled', 57, 15, 57),
        ('R157 one-day single', 11, 11, 11),
        ('R157 one-day generated pass', 11, 11, 40)
    ) AS x(title, d, s, e)
    LEFT JOIN public.expenses AS e ON e.title = x.title
    WHERE (e.target_date, e.start_date, e.end_date)
        IS DISTINCT FROM (CURRENT_DATE + x.d, CURRENT_DATE + x.s, CURRENT_DATE + x.e);
    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R157 stale pass, one-day version or settled row after a version move: %', v_bad;
    END IF;
END;
$$;
\echo PASS: R157 stale passes catch up, one-day versions keep single-day expenses and settled rows stay
ROLLBACK TO SAVEPOINT r157_keep_planned_date;

DO $$
DECLARE
    v_user UUID := auth.uid();
    v_game UUID := current_setting('chronoledger.other_game_id')::uuid;
    v_schedule UUID := current_setting('chronoledger.test_schedule_id')::uuid;
BEGIN
    BEGIN
        INSERT INTO public.expenses (user_id, game_id, schedule_id, title, category, target_date)
        VALUES (v_user, v_game, v_schedule, 'Codex SQL test invalid reference', '게임',
                (now() AT TIME ZONE 'Asia/Seoul')::date);
        RAISE EXCEPTION 'FAIL: mismatched game/schedule reference was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '지출 게임과 일정 게임이 일치해야 합니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
\echo PASS: invalid expense game/schedule reference is rejected

-- 사용자 요청은 authenticated 역할과 사용자 A JWT로 생성한다.
SET LOCAL ROLE authenticated;
INSERT INTO public.game_requests (user_id, name, memo)
VALUES (
    auth.uid(),
    'ChronoLedger SQL approved game ' || :'test_user_id',
    'rollback test'
)
RETURNING id AS approved_game_request_id \gset

INSERT INTO public.game_requests (user_id, name, memo)
VALUES (
    auth.uid(),
    'ChronoLedger SQL rejected game ' || :'test_user_id',
    'rollback test'
)
RETURNING id AS rejected_game_request_id \gset

-- R33 schedule kind and PICKUP-only rerun constraint coverage.
-- Direct catalog writes are fixture-role only (authenticated is blocked by RLS);
-- the savepoint discards these rows and restores the authenticated role afterwards.
SAVEPOINT r33_direct_schedule_checks;
RESET ROLE;
INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'Chrono broadcast insert','BROADCAST',CURRENT_DATE,CURRENT_DATE);
INSERT INTO public.game_schedules(game_id,title,schedule_type,is_rerun,start_date,end_date)
VALUES (:'test_game_id'::uuid,'Chrono pickup rerun','PICKUP',true,CURRENT_DATE,CURRENT_DATE);
DO $$ BEGIN
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,is_rerun,start_date,end_date)
  VALUES (current_setting('chronoledger.test_game_id')::uuid,'Invalid rerun','BROADCAST',true,CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'FAIL: non-PICKUP rerun was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
\echo PASS: BROADCAST and PICKUP rerun schedules insert; non-PICKUP rerun is rejected
ROLLBACK TO SAVEPOINT r33_direct_schedule_checks;

INSERT INTO public.schedule_requests (
    user_id, game_id, title, schedule_type, start_date, end_date, memo
)
VALUES (
    auth.uid(), :'test_game_id'::uuid,
    'Chrono test schedule addition', 'BROADCAST',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 40,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 45,
    'rollback test'
)
RETURNING id AS schedule_add_request_id \gset

INSERT INTO public.schedule_requests (
    user_id, game_id, title, schedule_type, start_date, end_date, memo
)
VALUES (
    auth.uid(), :'test_game_id'::uuid,
    'R147 other request', 'OTHER',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 40,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 41,
    'rollback test'
)
RETURNING id AS r147_other_request_id \gset

INSERT INTO public.schedule_requests (
    user_id, game_id, target_schedule_id, title, schedule_type,
    start_date, end_date, memo, is_rerun
)
VALUES (
    auth.uid(), :'test_game_id'::uuid, :'test_schedule_id'::uuid,
    'Chrono test schedule edit', 'PICKUP',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 50,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 55,
    'rollback test', true
)
RETURNING id AS schedule_edit_request_id \gset

INSERT INTO public.schedule_requests (
    user_id, game_id, title, schedule_type, start_date, end_date, memo
)
VALUES (
    auth.uid(), :'test_game_id'::uuid,
    'Chrono test schedule rejection', 'PICKUP',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 60,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 65,
    'rollback test'
)
RETURNING id AS schedule_reject_request_id \gset

-- Existing target belongs to test_game_id, so approving this mismatched
-- request must fail atomically and leave both request and schedule unchanged.
INSERT INTO public.schedule_requests (
    user_id, game_id, target_schedule_id, title, schedule_type,
    start_date, end_date, memo
)
VALUES (
    auth.uid(), :'other_game_id'::uuid, :'test_schedule_id'::uuid,
    'Chrono test invalid schedule target', 'PICKUP',
    (now() AT TIME ZONE 'Asia/Seoul')::date + 70,
    (now() AT TIME ZONE 'Asia/Seoul')::date + 75,
    'rollback test'
)
RETURNING id AS schedule_invalid_request_id \gset
RESET ROLE;

SELECT set_config(
    'chronoledger.approved_game_request_id',
    :'approved_game_request_id',
    true
);
SELECT set_config(
    'chronoledger.rejected_game_request_id',
    :'rejected_game_request_id',
    true
);
SELECT set_config(
    'chronoledger.schedule_add_request_id',
    :'schedule_add_request_id',
    true
);
SELECT set_config(
    'chronoledger.schedule_edit_request_id',
    :'schedule_edit_request_id',
    true
);
SELECT set_config(
    'chronoledger.schedule_reject_request_id',
    :'schedule_reject_request_id',
    true
);
SELECT set_config(
    'chronoledger.schedule_invalid_request_id',
    :'schedule_invalid_request_id',
    true
);
\echo PASS: authenticated user can submit own pending game and schedule requests

-- The second synthetic account's row must not be visible to the first account.
INSERT INTO public.expenses (user_id, title, category, target_date)
VALUES (
    :'other_user_id'::uuid,
    'Codex SQL test foreign expense ' || :'other_user_id',
    '기타', (now() AT TIME ZONE 'Asia/Seoul')::date
)
RETURNING id AS other_user_expense_id \gset
SELECT set_config(
    'chronoledger.other_user_expense_id',
    :'other_user_expense_id',
    true
);

SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_other UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_id UUID := current_setting('chronoledger.planned_cancel_id')::uuid;
    v_rows INTEGER;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'FAIL: authenticated test JWT did not resolve auth.uid()';
    END IF;
    IF EXISTS (SELECT 1 FROM public.expenses WHERE user_id = v_other) THEN
        RAISE EXCEPTION 'FAIL: RLS exposed a foreign expense';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id = v_id AND user_id = v_user) THEN
        RAISE EXCEPTION 'FAIL: RLS hid an owned expense';
    END IF;

    BEGIN
        PERFORM public.process_expense_payment(
            current_setting('chronoledger.other_user_expense_id')::uuid,
            10000, 0, 0, 0,
            NULL, 'WALLET', true,
            (now() AT TIME ZONE 'Asia/Seoul')::date
        );
        RAISE EXCEPTION 'FAIL: user A paid user B expense through RPC';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '결제할 수 있는 본인 소유의 예정 지출이 아닙니다.' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        UPDATE public.store_wallets
        SET current_balance = current_balance + 1
        WHERE user_id = v_user AND platform = 'GOOGLE_PLAY';
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: direct wallet update bypassed RPC-only policy';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        UPDATE public.expenses SET status = 'CONFIRMED'
        WHERE id = v_id AND user_id = v_user AND status = 'PLANNED';
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: direct planned expense confirmation bypassed policy';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        DELETE FROM public.expenses WHERE id = v_id AND user_id = v_user;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: expense physical deletion bypassed policy';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id = v_id AND user_id = v_user) THEN
        RAISE EXCEPTION 'FAIL: direct delete removed planned expense';
    END IF;

    BEGIN
        DELETE FROM public.subscription_templates
        WHERE id = current_setting('chronoledger.test_template_id')::uuid
          AND user_id = v_user;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: subscription template physical deletion bypassed policy';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    IF NOT EXISTS (
        SELECT 1 FROM public.subscription_templates
        WHERE id = current_setting('chronoledger.test_template_id')::uuid
          AND user_id = v_user
    ) THEN
        RAISE EXCEPTION 'FAIL: direct delete removed subscription template';
    END IF;

    BEGIN
        UPDATE public.game_requests
        SET request_status = 'APPROVED'
        WHERE id = current_setting('chronoledger.approved_game_request_id')::uuid;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: user directly changed game request status';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    IF NOT EXISTS (
        SELECT 1 FROM public.game_requests
        WHERE id = current_setting('chronoledger.approved_game_request_id')::uuid
          AND request_status = 'PENDING'
    ) THEN
        RAISE EXCEPTION 'FAIL: direct request update changed its pending status';
    END IF;
END;
$$;
\echo PASS: RLS isolates users and blocks cross-user RPC/direct wallet/expense/template/request writes

RESET ROLE;

-- 일반 사용자는 본인 users.role을 바꿀 수 없고, 그 외 프로필 컬럼은 수정할 수 있다.
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_rows INTEGER;
BEGIN
    BEGIN
        UPDATE public.users SET role = 'admin' WHERE id = auth.uid();
        RAISE EXCEPTION 'FAIL: user promoted own role to admin';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> '사용자 역할은 변경할 수 없습니다.' THEN
            RAISE;
        END IF;
    END;

    UPDATE public.users
    SET nickname = 'codex-sqltest-renamed', show_unofficial_schedules = true
    WHERE id = auth.uid();
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN
        RAISE EXCEPTION 'FAIL: user could not update own nickname/schedule preference';
    END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = current_setting('chronoledger.test_user_id')::uuid
          AND role = 'user' AND nickname = 'codex-sqltest-renamed'
          AND show_unofficial_schedules = true
    ) THEN
        RAISE EXCEPTION 'FAIL: users role guard or own profile update state is incorrect';
    END IF;
END;
$$;
\echo PASS: users cannot change own role but can update own profile preferences

-- 일반 사용자 JWT로 관리자 RPC를 호출하면 권한 오류가 나고 상태는 유지된다.
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.approve_game_request(
            current_setting('chronoledger.approved_game_request_id')::uuid,
            '/assets/games/approved-game.webp'
        );
        RAISE EXCEPTION 'FAIL: non-admin approved a game request';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '관리자 권한이 필요합니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.game_requests
        WHERE id = current_setting('chronoledger.approved_game_request_id')::uuid
          AND request_status = 'PENDING' AND approved_game_id IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: rejected non-admin approval changed the request';
    END IF;
END;
$$;
\echo PASS: non-admin approval is denied without changing request state

-- 관리자 권한은 JWT app_metadata claim으로만 모의한다. 사용자 row 자체는
-- fixture 사용자 A이며, 이 테스트는 실제 Auth-issued admin token을 대체하지 않는다.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', :'test_user_id',
        'role', 'authenticated',
        'app_metadata', jsonb_build_object('role', 'admin')
    )::text,
    true
);
SET LOCAL ROLE authenticated;
SELECT public.approve_game_request(
    :'approved_game_request_id'::uuid,
    '/assets/games/approved-game.webp'
) AS approved_game_id \gset
SELECT set_config('chronoledger.approved_game_id', :'approved_game_id', true);
SELECT public.reject_game_request(
    :'rejected_game_request_id'::uuid,
    'duplicate proposal'
);
SELECT public.approve_schedule_request(:'schedule_add_request_id'::uuid);
SELECT public.approve_schedule_request(:'schedule_edit_request_id'::uuid);
SELECT public.approve_schedule_request(:'r147_other_request_id'::uuid);
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE title='Chrono test schedule addition' AND schedule_type='BROADCAST' AND is_rerun=false) THEN RAISE EXCEPTION 'FAIL: approved BROADCAST schedule fields were not copied'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE id=current_setting('chronoledger.test_schedule_id')::uuid AND schedule_type='PICKUP' AND is_rerun=true) THEN RAISE EXCEPTION 'FAIL: approved PICKUP rerun fields were not copied'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE title='R147 other request' AND schedule_type='OTHER' AND is_rerun=false) THEN RAISE EXCEPTION 'FAIL: approved R147 OTHER schedule was not copied'; END IF;
END $$;
SELECT public.reject_schedule_request(
    :'schedule_reject_request_id'::uuid,
    'insufficient detail'
);

DO $$
BEGIN
    BEGIN
        PERFORM public.approve_schedule_request(
            current_setting('chronoledger.schedule_invalid_request_id')::uuid
        );
        RAISE EXCEPTION 'FAIL: mismatched schedule/game target was approved';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '요청 대상 일정이 없거나 게임이 일치하지 않습니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.game_requests
        WHERE id = current_setting('chronoledger.approved_game_request_id')::uuid
          AND request_status = 'APPROVED'
          AND approved_game_id = current_setting('chronoledger.approved_game_id')::uuid
    ) OR NOT EXISTS (
        SELECT 1 FROM public.games
        WHERE id = current_setting('chronoledger.approved_game_id')::uuid
          AND created_by = current_setting('chronoledger.test_user_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: game approval did not atomically create/link the catalog row';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.game_requests
        WHERE id = current_setting('chronoledger.rejected_game_request_id')::uuid
          AND request_status = 'REJECTED' AND admin_memo = 'duplicate proposal'
    ) THEN
        RAISE EXCEPTION 'FAIL: game request rejection state/memo is incorrect';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.schedule_requests
        WHERE id = current_setting('chronoledger.schedule_add_request_id')::uuid
          AND request_status = 'APPROVED'
    ) OR NOT EXISTS (
        SELECT 1 FROM public.game_schedules
        WHERE game_id = current_setting('chronoledger.test_game_id')::uuid
          AND title = 'Chrono test schedule addition'
    ) THEN
        RAISE EXCEPTION 'FAIL: schedule addition approval did not create schedule';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.schedule_requests
        WHERE id = current_setting('chronoledger.schedule_edit_request_id')::uuid
          AND request_status = 'APPROVED'
    ) OR NOT EXISTS (
        SELECT 1 FROM public.expenses AS e
        JOIN public.game_schedules AS s ON s.id = e.schedule_id
        WHERE e.id = current_setting('chronoledger.schedule_expense_id')::uuid
          AND e.status = 'PLANNED'
          AND e.start_date = s.start_date
          AND e.end_date = s.end_date
          AND e.target_date = s.end_date
    ) THEN
        RAISE EXCEPTION 'FAIL: schedule edit was not approved/synchronized atomically';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.schedule_requests
        WHERE id = current_setting('chronoledger.schedule_reject_request_id')::uuid
          AND request_status = 'REJECTED' AND admin_memo = 'insufficient detail'
    ) THEN
        RAISE EXCEPTION 'FAIL: schedule request rejection state/memo is incorrect';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.schedule_requests
        WHERE id = current_setting('chronoledger.schedule_invalid_request_id')::uuid
          AND request_status = 'PENDING'
    ) OR NOT EXISTS (
        SELECT 1 FROM public.game_schedules
        WHERE id = current_setting('chronoledger.test_schedule_id')::uuid
          AND title = 'Chrono test schedule edit'
          AND start_date = (now() AT TIME ZONE 'Asia/Seoul')::date + 50
          AND end_date = (now() AT TIME ZONE 'Asia/Seoul')::date + 55
    ) THEN
        RAISE EXCEPTION 'FAIL: failed schedule approval changed request or target state';
    END IF;
END;
$$;
\echo PASS: admin request approval/rejection and invalid-target atomicity

SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text,
    true
);
SET LOCAL ROLE authenticated;
SELECT public.update_store_wallet_settings('GOOGLE_PLAY', 'SILVER', 0.11);
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.store_wallets
        WHERE user_id = auth.uid() AND platform = 'GOOGLE_PLAY'
          AND user_tier = 'SILVER' AND earn_rate = 0.11
    ) THEN
        RAISE EXCEPTION 'FAIL: valid Google Play tier/rate was not saved';
    END IF;

    BEGIN
        PERFORM public.update_store_wallet_settings('GOOGLE_PLAY', 'SILVER', 0.10);
        RAISE EXCEPTION 'FAIL: invalid Google Play tier/rate pair was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Google Play 등급 또는 공식 적립률이 올바르지 않습니다.' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.adjust_wallet_balance('GOOGLE_PLAY', -1, 'invalid test');
        RAISE EXCEPTION 'FAIL: negative wallet target balance was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '플랫폼 또는 목표 잔액이 올바르지 않습니다.' THEN
            RAISE;
        END IF;
    END;
END;
$$;
RESET ROLE;
\echo PASS: wallet settings accept matching tier/rate and reject invalid values

-- R13 character catalog, requests, owned roster, and presets.
INSERT INTO public.games (name, default_icon_url, max_preset_slots, classification_schema)
VALUES ('R13 smoke game', '/assets/games/game.webp', 4,
        '{"rarities":["5★","4★"],"axes":[{"key":"element","label":"속성","options":["불","물"]}]}'::jsonb)
RETURNING id AS r13_game_id \gset
SELECT set_config('chronoledger.r13_game_id', :'r13_game_id', true);
INSERT INTO public.games (name, default_icon_url) VALUES ('R13 other game', '/assets/games/other.webp') RETURNING id AS r13_other_game_id \gset
SELECT set_config('chronoledger.r13_other_game_id', :'r13_other_game_id', true);
UPDATE public.games SET max_preset_slots = 1 WHERE id = :'r13_other_game_id';
INSERT INTO public.games (name, default_icon_url) VALUES ('R13 delete game', '/assets/games/delete.webp') RETURNING id AS r13_delete_game_id \gset
SELECT set_config('chronoledger.r13_delete_game_id', :'r13_delete_game_id', true);

INSERT INTO public.game_characters(game_id, name, default_icon_url, rarity, attributes) VALUES (:'r13_game_id', 'R13 character 1', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c1', 32) || '.webp', '5★', '{"element":"불"}') RETURNING id AS r13_character_1 \gset
SELECT set_config('chronoledger.r13_character_1_id', :'r13_character_1', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url, rarity, attributes) VALUES (:'r13_game_id', 'R13 character 2', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c2', 32) || '.webp', '4★', '{"element":"물"}') RETURNING id AS r13_character_2 \gset
SELECT set_config('chronoledger.r13_character_2_id', :'r13_character_2', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_game_id', 'R13 character 3', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c3', 32) || '.webp') RETURNING id AS r13_character_3 \gset
SELECT set_config('chronoledger.r13_character_3_id', :'r13_character_3', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_game_id', 'R13 character 4', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c4', 32) || '.webp') RETURNING id AS r13_character_4 \gset
SELECT set_config('chronoledger.r13_character_4_id', :'r13_character_4', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_game_id', 'R13 character 5', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c5', 32) || '.webp') RETURNING id AS r13_character_5 \gset
SELECT set_config('chronoledger.r13_character_5_id', :'r13_character_5', true);
INSERT INTO public.game_characters(game_id, name, rarity, attributes)
VALUES (:'r13_game_id', 'R13 iconless character', '4★', '{"element":"물"}')
RETURNING id AS r13_iconless_character \gset
SELECT set_config('chronoledger.r13_iconless_character_id', :'r13_iconless_character', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_other_game_id', 'R13 other character', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_other_game_id' || '/' || repeat('d1', 32) || '.webp') RETURNING id AS r13_other_character \gset
SELECT set_config('chronoledger.r13_other_character_id', :'r13_other_character', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_other_game_id', 'R13 other character 2', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_other_game_id' || '/' || repeat('d2', 32) || '.webp') RETURNING id AS r13_other_character_2 \gset
SELECT set_config('chronoledger.r13_other_character_2_id', :'r13_other_character_2', true);
INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (:'r13_delete_game_id', 'R13 delete character', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_delete_game_id' || '/' || repeat('d3', 32) || '.webp') RETURNING id AS r13_delete_character \gset
SELECT set_config('chronoledger.r13_delete_character_id', :'r13_delete_character', true);

INSERT INTO public.character_requests(user_id, game_id, name, default_icon_url, rarity, attributes)
VALUES (:'test_user_id', :'r13_game_id', 'R13 new request', 'data:image/webp;base64,request', '5★', '{"element":"불"}') RETURNING id AS r13_new_request \gset
SELECT set_config('chronoledger.r13_new_request_id', :'r13_new_request', true);
INSERT INTO public.character_requests(user_id, game_id, target_character_id, name, rarity, attributes)
VALUES (:'test_user_id', :'r13_game_id', :'r13_character_1', 'R13 renamed character', '4★', '{"element":"물"}') RETURNING id AS r13_update_request \gset
SELECT set_config('chronoledger.r13_update_request_id', :'r13_update_request', true);
INSERT INTO public.character_requests(user_id, game_id, name, rarity, attributes)
VALUES (:'test_user_id', :'r13_game_id', 'R13 iconless request', '4★', '{"element":"물"}')
RETURNING id AS r13_iconless_request \gset
SELECT set_config('chronoledger.r13_iconless_request_id', :'r13_iconless_request', true);

SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, name) VALUES (current_setting('chronoledger.other_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid, 'forged owner');
        RAISE EXCEPTION 'FAIL: character request accepted another user_id';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, name, default_icon_url) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'bad icon', 'http://example.invalid/icon.png');
        RAISE EXCEPTION 'FAIL: character request accepted invalid icon';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, name, default_icon_url) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'oversized icon', repeat('x', 150001));
        RAISE EXCEPTION 'FAIL: character request accepted oversized icon';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, name, admin_memo) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'forged admin memo', 'forged');
        RAISE EXCEPTION 'FAIL: character request accepted admin_memo';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        PERFORM public.approve_character_request(current_setting('chronoledger.r13_new_request_id')::uuid);
        RAISE EXCEPTION 'FAIL: non-admin approved character request';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
        PERFORM public.reject_character_request(current_setting('chronoledger.r13_update_request_id')::uuid, 'forbidden');
        RAISE EXCEPTION 'FAIL: non-admin rejected character request';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
    IF (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_new_request_id')::uuid) <> 'PENDING'
       OR (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_update_request_id')::uuid) <> 'PENDING'
       OR (SELECT name FROM public.game_characters WHERE id = current_setting('chronoledger.r13_character_1_id')::uuid) <> 'R13 character 1' THEN
        RAISE EXCEPTION 'FAIL: non-admin character RPC changed data';
    END IF;
END $$;
\echo PASS: character request constraints and null-safe non-admin RPC denial

SET LOCAL ROLE authenticated;
DO $$ BEGIN
    BEGIN
        INSERT INTO public.user_characters(user_id, game_id, character_id, custom_icon_path) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, current_setting('chronoledger.r13_character_1_id')::uuid, 'wrong/path.webp');
        RAISE EXCEPTION 'FAIL: invalid custom icon path accepted';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'duplicate', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, current_setting('chronoledger.r13_character_1_id')::uuid]);
        RAISE EXCEPTION 'FAIL: duplicate preset characters accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'null member', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, NULL]::uuid[]);
        RAISE EXCEPTION 'FAIL: NULL preset member accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'wrong game', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, current_setting('chronoledger.r13_other_character_id')::uuid]);
        RAISE EXCEPTION 'FAIL: cross-game preset accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'too many', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, current_setting('chronoledger.r13_character_2_id')::uuid, current_setting('chronoledger.r13_character_3_id')::uuid, current_setting('chronoledger.r13_character_4_id')::uuid, current_setting('chronoledger.r13_character_5_id')::uuid]);
        RAISE EXCEPTION 'FAIL: over-limit preset accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;

INSERT INTO public.user_characters(user_id, game_id, character_id, custom_icon_path)
VALUES (:'test_user_id', :'r13_game_id', :'r13_character_1', :'test_user_id' || '/characters/' || :'r13_character_1' || '.webp');
INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids)
VALUES (:'test_user_id', :'r13_game_id', 'over-limit preserved', ARRAY[:'r13_character_1'::uuid, :'r13_character_2'::uuid, :'r13_character_3'::uuid, :'r13_character_4'::uuid]) RETURNING id AS r13_over_limit_preset \gset
SELECT set_config('chronoledger.r13_over_limit_preset_id', :'r13_over_limit_preset', true);
INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids)
VALUES (:'test_user_id', :'r13_game_id', 'game change slot guard', ARRAY[:'r13_character_1'::uuid, :'r13_character_2'::uuid]) RETURNING id AS r13_game_change_preset \gset
SELECT set_config('chronoledger.r13_game_change_preset_id', :'r13_game_change_preset', true);
INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids)
VALUES (:'test_user_id', :'r13_game_id', 'kept when empty', ARRAY[:'r13_character_5'::uuid]) RETURNING id AS r13_empty_preset \gset
SELECT set_config('chronoledger.r13_empty_preset_id', :'r13_empty_preset', true);
INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids)
VALUES (:'test_user_id', :'r13_delete_game_id', 'cascade preset', ARRAY[:'r13_delete_character'::uuid]) RETURNING id AS r13_delete_preset \gset
SELECT set_config('chronoledger.r13_delete_preset_id', :'r13_delete_preset', true);
UPDATE public.games SET max_preset_slots = 2 WHERE id = :'r13_game_id';
DELETE FROM public.game_characters WHERE id = :'r13_character_4'::uuid;
DELETE FROM public.game_characters WHERE id = :'r13_character_5'::uuid;
DO $$ BEGIN
    IF (SELECT cardinality(character_ids) FROM public.user_character_presets WHERE id = current_setting('chronoledger.r13_over_limit_preset_id')::uuid) <> 3 THEN RAISE EXCEPTION 'FAIL: character delete did not shrink over-limit preset'; END IF;
    IF (SELECT character_ids FROM public.user_character_presets WHERE id = current_setting('chronoledger.r13_empty_preset_id')::uuid) IS DISTINCT FROM '{}'::uuid[] THEN RAISE EXCEPTION 'FAIL: empty preset was not preserved'; END IF;
END $$;
DO $$ BEGIN
    BEGIN
        UPDATE public.user_character_presets
        SET game_id = current_setting('chronoledger.r13_other_game_id')::uuid,
            character_ids = ARRAY[
                current_setting('chronoledger.r13_other_character_id')::uuid,
                current_setting('chronoledger.r13_other_character_2_id')::uuid
            ]
        WHERE id = current_setting('chronoledger.r13_game_change_preset_id')::uuid;
        RAISE EXCEPTION 'FAIL: game change bypassed target slot limit';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
UPDATE public.user_character_presets SET character_ids = ARRAY[:'r13_character_1'::uuid, :'r13_character_2'::uuid] WHERE id = :'r13_over_limit_preset';
\echo PASS: preset limits, non-destructive slot reduction, game-change slot cap, and character-delete cleanup

SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_request UUID; v_constraint TEXT;
BEGIN
    -- R109-CLEANUP: without an uploaded URL the request's Data URL is refused and the request stays PENDING.
    BEGIN
        PERFORM public.approve_character_request(current_setting('chronoledger.r13_new_request_id')::uuid);
        RAISE EXCEPTION 'FAIL: R109-CLEANUP approval stored a request Data URL in the catalog';
    EXCEPTION WHEN check_violation THEN NULL; END;
    IF (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_new_request_id')::uuid) <> 'PENDING' THEN
        RAISE EXCEPTION 'FAIL: R109-CLEANUP refused approval did not keep the request PENDING';
    END IF;
    -- Same refusal for an edit request and a game request (each fixture rolls back with its own block).
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, target_character_id, name, default_icon_url)
        VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, current_setting('chronoledger.r13_character_2_id')::uuid, 'R109 data edit', 'data:image/webp;base64,AAAA')
        RETURNING id INTO v_request;
        PERFORM public.approve_character_request(v_request);
        RAISE EXCEPTION 'FAIL: R109-CLEANUP edit approval stored a request Data URL in the catalog';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint <> 'chk_game_characters_icon_valid' THEN RAISE; END IF;
    END;
    BEGIN
        INSERT INTO public.game_requests(user_id, name) VALUES (auth.uid(), 'R109 data game') RETURNING id INTO v_request;
        PERFORM public.approve_game_request(v_request, 'data:image/webp;base64,AAAA');
        RAISE EXCEPTION 'FAIL: R109-CLEANUP game approval stored a Data URL in the catalog';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint <> 'chk_games_default_icon_url' THEN RAISE; END IF;
    END;
END $$;
SELECT public.approve_character_request(:'r13_new_request'::uuid, 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || :'r13_game_id' || '/' || repeat('c6', 32) || '.webp');
SELECT public.approve_character_request(:'r13_update_request'::uuid);
SELECT public.approve_character_request(:'r13_iconless_request'::uuid);
RESET ROLE;
DO $$ BEGIN
    IF (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_new_request_id')::uuid) <> 'APPROVED'
       OR NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid AND name = 'R13 new request' AND rarity = '5★' AND default_icon_url LIKE '%/' || repeat('c6', 32) || '.webp') THEN RAISE EXCEPTION 'FAIL: admin could not approve new character'; END IF;
    IF (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_update_request_id')::uuid) <> 'APPROVED'
       OR NOT EXISTS (SELECT 1 FROM public.game_characters WHERE id = current_setting('chronoledger.r13_character_1_id')::uuid AND name = 'R13 renamed character' AND default_icon_url LIKE '%/' || repeat('c1', 32) || '.webp') THEN RAISE EXCEPTION 'FAIL: admin update did not preserve omitted icon'; END IF;
    IF (SELECT request_status FROM public.character_requests WHERE id = current_setting('chronoledger.r13_iconless_request_id')::uuid) <> 'APPROVED'
       OR NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid AND name = 'R13 iconless request' AND default_icon_url IS NULL) THEN
        RAISE EXCEPTION 'FAIL: admin could not approve iconless regular character';
    END IF;
END $$;
\echo PASS: admin metadata JWT approves new and existing character requests

DELETE FROM public.games WHERE id = :'r13_delete_game_id'::uuid;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM public.user_character_presets WHERE id = current_setting('chronoledger.r13_delete_preset_id')::uuid)
       OR EXISTS (SELECT 1 FROM public.game_characters WHERE id = current_setting('chronoledger.r13_delete_character_id')::uuid) THEN RAISE EXCEPTION 'FAIL: game deletion did not cascade characters and presets'; END IF;
END $$;
\echo PASS: deleting game with characters and presets succeeds

-- 게임별 최대 돌파 상한 검증 및 상한 축소 시 기존 행 보존 동작을 확인한다.
UPDATE public.games SET max_breakthrough = 2 WHERE id = current_setting('chronoledger.r13_game_id')::uuid;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
    BEGIN
        INSERT INTO public.user_characters(user_id, game_id, character_id, breakthrough_level)
        VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, current_setting('chronoledger.r13_character_3_id')::uuid, 3);
        RAISE EXCEPTION 'FAIL: breakthrough insert exceeded game limit';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
INSERT INTO public.user_characters(user_id, game_id, character_id, breakthrough_level)
VALUES (:'test_user_id', :'r13_game_id', :'r13_character_3', 2);
UPDATE public.games SET max_breakthrough = 1 WHERE id = :'r13_game_id';
SET LOCAL ROLE authenticated;
UPDATE public.user_characters SET is_favorite = true WHERE user_id = auth.uid() AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid;
UPDATE public.user_characters SET breakthrough_level = 1 WHERE user_id = auth.uid() AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid;
DO $$ BEGIN
    BEGIN
        UPDATE public.user_characters SET breakthrough_level = 2
        WHERE user_id = auth.uid() AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid;
        RAISE EXCEPTION 'FAIL: breakthrough increase exceeded reduced game limit';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
    IF (SELECT breakthrough_level FROM public.user_characters WHERE user_id = current_setting('chronoledger.test_user_id')::uuid AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid) <> 1
       OR NOT (SELECT is_favorite FROM public.user_characters WHERE user_id = current_setting('chronoledger.test_user_id')::uuid AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: breakthrough reduction/favorite update was not preserved';
    END IF;
END $$;
\echo PASS: game breakthrough cap rejects excess values and preserves existing values on cap reduction

-- R63 favorite sections, ownership guard, append ordering, and atomic reorder.
RESET ROLE;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SET LOCAL ROLE authenticated;
INSERT INTO public.user_characters(user_id, game_id, character_id, is_owned, is_favorite)
VALUES (:'other_user_id', :'r13_game_id', :'r13_character_1', true, true),
       (:'other_user_id', :'r13_game_id', :'r13_character_2', true, true),
       (:'other_user_id', :'r13_game_id', :'r13_character_3', false, true);
DO $$
DECLARE v_first INTEGER; v_second INTEGER; v_third INTEGER;
BEGIN
    SELECT favorite_sort_order INTO v_first FROM public.user_characters
    WHERE user_id = current_setting('chronoledger.other_user_id')::uuid AND character_id = current_setting('chronoledger.r13_character_1_id')::uuid;
    SELECT favorite_sort_order INTO v_second FROM public.user_characters
    WHERE user_id = current_setting('chronoledger.other_user_id')::uuid AND character_id = current_setting('chronoledger.r13_character_2_id')::uuid;
    IF v_first <> 1 OR v_second <> 2 OR EXISTS (
        SELECT 1 FROM public.user_characters
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid AND is_favorite
    ) THEN RAISE EXCEPTION 'FAIL: R63 initial favorite ordering or unowned guard'; END IF;
END $$;
UPDATE public.user_characters SET is_owned = true, is_favorite = true
WHERE user_id = :'other_user_id' AND character_id = :'r13_character_3';
SELECT public.reorder_favorite_characters(
    :'r13_game_id',
    ARRAY[:'r13_character_2'::uuid, :'r13_character_1'::uuid, :'r13_character_3'::uuid]
);
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.user_characters
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND game_id = current_setting('chronoledger.r13_game_id')::uuid
          AND is_favorite AND favorite_sort_order = 1
          AND character_id = current_setting('chronoledger.r13_character_2_id')::uuid
    ) OR NOT EXISTS (
        SELECT 1 FROM public.user_characters
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND character_id = current_setting('chronoledger.r13_character_3_id')::uuid
          AND favorite_sort_order = 3
    ) THEN RAISE EXCEPTION 'FAIL: R63 reorder did not persist atomically'; END IF;
    BEGIN
        PERFORM public.reorder_favorite_characters(current_setting('chronoledger.r13_game_id')::uuid, ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid]);
        RAISE EXCEPTION 'FAIL: R63 incomplete favorite set was accepted';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
\echo PASS: R63 favorite ownership guard, append ordering, and reorder RPC

INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status) VALUES (:'test_user_id', repeat('a', 64), 'PENDING');
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
-- auth.uid() reads request.jwt.claim.sub first; the R63 block left it on the other user.
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
    BEGIN
        INSERT INTO public.character_requests(user_id, game_id, name) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'blocked');
        RAISE EXCEPTION 'FAIL: pending user inserted character request';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        INSERT INTO public.user_characters(user_id, game_id, character_id) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, current_setting('chronoledger.r13_character_2_id')::uuid);
        RAISE EXCEPTION 'FAIL: pending user inserted user character';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids) VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'blocked', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid]);
        RAISE EXCEPTION 'FAIL: pending user inserted preset';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
\echo PASS: pending deletion user is blocked from writes to all R13 personal tables

INSERT INTO public.game_schedules(game_id, title, schedule_type, is_official, start_date, end_date)
VALUES (:'r13_game_id', 'R41 official guest schedule', 'VERSION', true, CURRENT_DATE, CURRENT_DATE),
       (:'r13_game_id', 'R41 unofficial guest schedule', 'CONTENTS', false, CURRENT_DATE, CURRENT_DATE);

-- SECURITY DEFINER RPC execute 권한은 authenticated에만 있어야 한다.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id', 'role', 'anon')::text,
    true
);
SELECT set_config('request.jwt.claim.sub', '', true);
SET LOCAL ROLE anon;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.games WHERE id = current_setting('chronoledger.r13_game_id')::uuid AND status = 'APPROVED')
       OR (SELECT count(*) FROM public.game_schedules WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid AND title LIKE 'R41 %') <> 1
       OR NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid AND title = 'R41 official guest schedule')
       OR EXISTS (SELECT 1 FROM public.game_schedules WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid AND title = 'R41 unofficial guest schedule') THEN
        RAISE EXCEPTION 'FAIL: anon schedule policy did not expose official schedules only';
    END IF;
END $$;
\echo PASS: anon can read approved games and official schedules but not unofficial schedules

-- R52 + Amendment A1: template validation, pickup references, deletion cleanup, pickup-only catalog characters, user proposals, approval and anon boundary.
RESET ROLE;
DO $$
DECLARE
 v_game UUID := current_setting('chronoledger.r13_game_id')::uuid;
 v_other_game UUID := current_setting('chronoledger.r13_other_game_id')::uuid;
 v_user UUID := current_setting('chronoledger.other_user_id')::uuid;
 v_pickup UUID; v_guard UUID; v_canonical UUID := current_setting('chronoledger.r13_character_1_id')::uuid;
 v_cleanup_character UUID; v_approved_req UUID;
 v_request UUID; v_schedule UUID; v_ids UUID[]; v_many UUID[]; v_before INTEGER;
BEGIN
 UPDATE public.games SET classification_schema='{"character_label":"Operative","rarities":["5★"],"axes":[{"key":"element","label":"속성","options":["불"]}]}'::jsonb WHERE id=v_game;
 IF NOT public.is_valid_classification_schema('{"rarities":[],"axes":[]}'::jsonb)
 OR NOT public.is_valid_classification_schema('{"character_label":"Operative","rarities":[],"axes":[]}'::jsonb)
 OR public.is_valid_classification_schema('{"character_label":"","rarities":[],"axes":[]}'::jsonb)
 OR public.is_valid_classification_schema('{"character_label":"123456789012345678901","rarities":[],"axes":[]}'::jsonb)
 OR public.is_valid_classification_schema('{"character_label":7,"rarities":[],"axes":[]}'::jsonb)
 OR NOT public.is_valid_classification_schema('{"rarities":[],"axes":[{"key":"a","label":"a","options":["1"]},{"key":"b","label":"b","options":["1"]},{"key":"c","label":"c","options":["1"]}]}'::jsonb)
 OR public.is_valid_classification_schema('{"rarities":[],"axes":[{"key":"a","label":"a","options":["1"]},{"key":"b","label":"b","options":["1"]},{"key":"c","label":"c","options":["1"]},{"key":"d","label":"d","options":["1"]}]}'::jsonb)
 THEN RAISE EXCEPTION 'FAIL: character template validation regression'; END IF;

 v_ids := ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, current_setting('chronoledger.r13_character_2_id')::uuid];
 INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
 VALUES(v_game,'R52 pickup characters','PICKUP',v_ids,CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_schedule;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 non pickup','VERSION',v_ids,CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_NON_PICKUP_REJECTION';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 bad character game','PICKUP',ARRAY[current_setting('chronoledger.r13_other_character_id')::uuid],CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_CROSS_GAME_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_SCHEDULE_CROSS_GAME_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%같은 게임의 카탈로그%' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 duplicate characters','PICKUP',ARRAY[v_ids[1],v_ids[1]],CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_DUPLICATE_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_SCHEDULE_DUPLICATE_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%같은 게임의 카탈로그%' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 null character ID','PICKUP',ARRAY[v_ids[1],NULL]::uuid[],CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_NULL_ID_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_SCHEDULE_NULL_ID_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%같은 게임의 카탈로그%' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 missing character ID','PICKUP',ARRAY['ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid],CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_MISSING_ID_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_SCHEDULE_MISSING_ID_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%같은 게임의 카탈로그%' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_user,v_game,'R52 request non pickup','VERSION',v_ids,CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_REQUEST_NON_PICKUP_REJECTION';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_user,v_game,'R52 request cross game','PICKUP',ARRAY[current_setting('chronoledger.r13_other_character_id')::uuid],CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_REQUEST_CROSS_GAME_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_REQUEST_CROSS_GAME_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%같은 게임의 카탈로그%' THEN RAISE; END IF; END;

 INSERT INTO public.game_characters(game_id,name,default_icon_url)
 SELECT v_game,'R52 many '||n,NULL FROM generate_series(1,9) n;
 SELECT array_agg(id) INTO v_many FROM public.game_characters WHERE game_id=v_game AND name LIKE 'R52 many %';
 BEGIN
  INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
  VALUES(v_game,'R52 too many characters','PICKUP',v_many,CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_SCHEDULE_OVER_EIGHT_REJECTION';
 EXCEPTION WHEN check_violation THEN NULL; END;
 DELETE FROM public.game_characters WHERE game_id=v_game AND name LIKE 'R52 many %';

 -- Deletion cleanup removes deleted IDs from schedules and PENDING requests while keeping APPROVED requests intact.
 INSERT INTO public.game_characters(game_id,name,default_icon_url)
 VALUES(v_game,'R52 cleanup character',NULL) RETURNING id INTO v_cleanup_character;
 INSERT INTO public.game_schedules(game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
 VALUES(v_game,'R52 cleanup schedule','PICKUP',ARRAY[v_cleanup_character],CURRENT_DATE,CURRENT_DATE);
 INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,start_date,end_date)
 VALUES(v_user,v_game,'R52 cleanup pending request','PICKUP',ARRAY[v_cleanup_character],CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_request;
 INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,request_status,start_date,end_date)
 VALUES(v_user,v_game,'R52 cleanup approved request','PICKUP',ARRAY[v_cleanup_character],'APPROVED',CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_approved_req;
 DELETE FROM public.game_characters WHERE id=v_cleanup_character;
 IF NOT EXISTS(SELECT 1 FROM public.game_schedules WHERE title='R52 cleanup schedule' AND cardinality(pickup_character_ids)=0) THEN
  RAISE EXCEPTION 'FAIL: character deletion did not clean schedule references';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.schedule_requests WHERE id=v_request AND cardinality(pickup_character_ids)=0) THEN
  RAISE EXCEPTION 'FAIL: character deletion did not clean pending request references';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.schedule_requests WHERE id=v_approved_req AND cardinality(pickup_character_ids)=1) THEN
  RAISE EXCEPTION 'FAIL: character deletion mutated non-PENDING request history';
 END IF;

 INSERT INTO public.game_characters(game_id,name,default_icon_url,is_pickup_only)
 VALUES(v_game,'R52 iconless pickup',NULL,true) RETURNING id INTO v_pickup;
 BEGIN
  INSERT INTO public.user_characters(user_id,game_id,character_id) VALUES(v_user,v_game,v_pickup);
  RAISE EXCEPTION 'R52_EXPECTED_USER_CHARACTER_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_USER_CHARACTER_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%정식 캐릭터%' THEN RAISE; END IF; END;
 BEGIN
  INSERT INTO public.user_character_presets(user_id,game_id,title,character_ids) VALUES(v_user,v_game,'R52 pickup preset',ARRAY[v_pickup]);
  RAISE EXCEPTION 'R52_EXPECTED_PRESET_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_PRESET_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%정식 캐릭터%' THEN RAISE; END IF; END;
 INSERT INTO public.character_requests(user_id,game_id,target_character_id,name)
 VALUES(v_user,v_game,v_canonical,'R52 target guard') RETURNING id INTO v_request;
 BEGIN
  UPDATE public.character_requests SET target_character_id=v_pickup WHERE id=v_request;
  RAISE EXCEPTION 'R52_EXPECTED_TARGET_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_TARGET_REJECTION' THEN RAISE; ELSIF SQLERRM NOT LIKE '%정식 캐릭터%' THEN RAISE; END IF; END;
 INSERT INTO public.game_characters(game_id,name,default_icon_url) VALUES(v_game,'R52 downgrade guard',NULL) RETURNING id INTO v_guard;
 INSERT INTO public.user_characters(user_id,game_id,character_id) VALUES(v_user,v_game,v_guard);
 BEGIN
  UPDATE public.game_characters SET is_pickup_only=true WHERE id=v_guard;
  RAISE EXCEPTION 'R52_EXPECTED_DOWNGRADE_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_DOWNGRADE_REJECTION' THEN RAISE; ELSIF SQLERRM <> '사용자 보유 또는 프리셋에서 참조 중인 정식 캐릭터는 픽업 전용으로 변경할 수 없습니다.' THEN RAISE; END IF; END;
 DELETE FROM public.user_characters WHERE user_id=v_user AND character_id=v_guard;
 INSERT INTO public.user_character_presets(user_id,game_id,title,character_ids) VALUES(v_user,v_game,'R52 downgrade preset',ARRAY[v_guard]);
 BEGIN
  UPDATE public.game_characters SET is_pickup_only=true WHERE id=v_guard;
  RAISE EXCEPTION 'R52_EXPECTED_PRESET_DOWNGRADE_REJECTION';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='R52_EXPECTED_PRESET_DOWNGRADE_REJECTION' THEN RAISE; ELSIF SQLERRM <> '사용자 보유 또는 프리셋에서 참조 중인 정식 캐릭터는 픽업 전용으로 변경할 수 없습니다.' THEN RAISE; END IF; END;
 DELETE FROM public.user_character_presets WHERE user_id=v_user AND title='R52 downgrade preset';
 UPDATE public.game_characters SET is_pickup_only=true WHERE id=v_guard;
 UPDATE public.game_characters SET is_pickup_only=false WHERE id=v_guard;
 IF NOT public.is_valid_pickup_new_characters('[{"name":" 신규 ","icon_url":null}]'::jsonb)
 OR public.is_valid_pickup_new_characters('[{"name":" ","icon_url":null}]'::jsonb)
 OR public.is_valid_pickup_new_characters(jsonb_build_array(jsonb_build_object('name',repeat('x',101),'icon_url',NULL)))
 OR public.is_valid_pickup_new_characters('[{"name":"dup","icon_url":null},{"name":" dup ","icon_url":null}]'::jsonb)
 OR public.is_valid_pickup_new_characters('[{"name":"external","icon_url":"http://example.invalid/a.webp"}]'::jsonb)
 OR public.is_valid_pickup_new_characters(jsonb_build_array(jsonb_build_object('name','large','icon_url','data:image/webp;base64,'||repeat('A',150001))))
 THEN RAISE EXCEPTION 'FAIL: pickup proposal validation accepted invalid data'; END IF;
 INSERT INTO public.game_characters(game_id,name,default_icon_url) SELECT v_game,'R52 count '||n,NULL FROM generate_series(1,8) n;
 SELECT array_agg(id) INTO v_ids FROM public.game_characters WHERE game_id=v_game AND name LIKE 'R52 count %';
 BEGIN
  INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,pickup_new_characters,start_date,end_date)
  VALUES(v_user,v_game,'R52 combined limit','PICKUP',v_ids,'[{"name":"ninth","icon_url":null}]',CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_NINE_CHARACTER_REJECTION';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_new_characters,start_date,end_date)
  VALUES(v_user,v_game,'R52 invalid non-pickup proposal','VERSION','[{"name":"x","icon_url":null}]',CURRENT_DATE,CURRENT_DATE);
  RAISE EXCEPTION 'R52_EXPECTED_NON_PICKUP_REJECTION';
 EXCEPTION WHEN check_violation THEN NULL; END;
 v_ids := ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid,current_setting('chronoledger.r13_character_2_id')::uuid];
 INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,pickup_new_characters,start_date,end_date)
 VALUES(v_user,v_game,'R52 proposal approval','PICKUP',ARRAY[v_ids[1]],'[ {"name":"R52 proposed no icon","icon_url":null}, {"name":"R13 character 2","icon_url":null} ]',CURRENT_DATE,CURRENT_DATE)
 RETURNING id INTO v_request;
 PERFORM set_config('chronoledger.r52_approval_request',v_request::text,true);
 INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
 VALUES(v_game,'R52 edit target','PICKUP',CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_schedule;
 PERFORM set_config('chronoledger.r52_edit_target',v_schedule::text,true);
 INSERT INTO public.schedule_requests(user_id,game_id,target_schedule_id,title,schedule_type,pickup_character_ids,start_date,end_date)
 VALUES(v_user,v_game,v_schedule,'R52 edited pickup','PICKUP',ARRAY[v_ids[2]],CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_request;
 PERFORM set_config('chronoledger.r52_edit_request',v_request::text,true);
END $$;

SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id','role','authenticated','app_metadata',jsonb_build_object('role','admin'))::text,true);
SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SET LOCAL ROLE authenticated;
SELECT public.approve_schedule_request(current_setting('chronoledger.r52_approval_request')::uuid);
SELECT public.approve_schedule_request(current_setting('chronoledger.r52_edit_request')::uuid);
DO $$
DECLARE v_game UUID := current_setting('chronoledger.r13_game_id')::uuid; v_new UUID; v_schedule UUID; v_result_ids UUID[];
BEGIN
 SELECT id INTO v_new FROM public.game_characters WHERE game_id=v_game AND name='R52 proposed no icon';
 IF v_new IS NULL OR (SELECT is_pickup_only OR default_icon_url IS NOT NULL FROM public.game_characters WHERE id=v_new) IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: proposal was not created as iconless pickup-only'; END IF;
 SELECT id,pickup_character_ids INTO v_schedule,v_result_ids FROM public.game_schedules WHERE title='R52 proposal approval';
 IF cardinality(v_result_ids)<>3 OR v_result_ids[1]<>current_setting('chronoledger.r13_character_1_id')::uuid OR v_result_ids[2]<>(SELECT id FROM public.game_characters WHERE game_id=v_game AND name='R52 proposed no icon') OR v_result_ids[3]<>current_setting('chronoledger.r13_character_2_id')::uuid THEN RAISE EXCEPTION 'FAIL: approval did not preserve selection/proposal order and reuse existing character'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.game_schedules WHERE id=current_setting('chronoledger.r52_edit_target')::uuid AND title='R52 edited pickup' AND pickup_character_ids=ARRAY[current_setting('chronoledger.r13_character_2_id')::uuid]) THEN RAISE EXCEPTION 'FAIL: edit approval did not copy pickup character references'; END IF;
END $$;

RESET ROLE;
DO $$
DECLARE v_game UUID := current_setting('chronoledger.r13_game_id')::uuid; v_user UUID := current_setting('chronoledger.other_user_id')::uuid; v_ids UUID[]; v_req UUID; v_new_name TEXT := 'R52 rollback proposal';
BEGIN
 INSERT INTO public.game_characters(game_id,name,default_icon_url) SELECT v_game,'R52 limit '||n,NULL FROM generate_series(1,8) n;
 SELECT array_agg(id) INTO v_ids FROM public.game_characters WHERE game_id=v_game AND name LIKE 'R52 limit %';
 ALTER TABLE public.schedule_requests DROP CONSTRAINT chk_schedule_requests_pickup_new_characters_valid;
 INSERT INTO public.schedule_requests(user_id,game_id,title,schedule_type,pickup_character_ids,pickup_new_characters,start_date,end_date)
 VALUES(v_user,v_game,'R52 overlimit atomic','PICKUP',v_ids,jsonb_build_array(jsonb_build_object('name',v_new_name,'icon_url',NULL)),CURRENT_DATE,CURRENT_DATE) RETURNING id INTO v_req;
 PERFORM set_config('chronoledger.r52_overlimit_request',v_req::text,true);
END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 PERFORM public.approve_schedule_request(current_setting('chronoledger.r52_overlimit_request')::uuid);
 RAISE EXCEPTION 'R52_EXPECTED_APPROVAL_ROLLBACK';
EXCEPTION WHEN check_violation THEN NULL; END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.game_characters WHERE name='R52 rollback proposal') OR EXISTS(SELECT 1 FROM public.game_schedules WHERE title='R52 overlimit atomic') THEN RAISE EXCEPTION 'FAIL: over-limit approval did not roll back atomically'; END IF;
END $$;
DELETE FROM public.schedule_requests WHERE id=current_setting('chronoledger.r52_overlimit_request')::uuid;
ALTER TABLE public.schedule_requests ADD CONSTRAINT chk_schedule_requests_pickup_new_characters_valid CHECK (public.is_valid_pickup_new_characters(pickup_new_characters) AND (schedule_type='PICKUP' OR jsonb_array_length(pickup_new_characters)=0) AND cardinality(pickup_character_ids)+jsonb_array_length(pickup_new_characters)<=8);

SET LOCAL ROLE anon;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.game_characters WHERE id=current_setting('chronoledger.r13_character_2_id')::uuid AND is_pickup_only IS NOT NULL) THEN RAISE EXCEPTION 'FAIL: anon could not read is_pickup_only'; END IF;
 BEGIN PERFORM created_by FROM public.game_characters LIMIT 1; RAISE EXCEPTION 'R52_EXPECTED_ANON_CREATED_BY_DENIAL'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.user_characters LIMIT 1; RAISE EXCEPTION 'R52_EXPECTED_ANON_DENIAL'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.user_character_presets LIMIT 1; RAISE EXCEPTION 'R52_EXPECTED_ANON_DENIAL'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.character_requests LIMIT 1; RAISE EXCEPTION 'R52_EXPECTED_ANON_DENIAL'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.schedule_requests LIMIT 1; RAISE EXCEPTION 'R52_EXPECTED_ANON_DENIAL'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
\echo PASS: R52 + Amendment A1 template validation, pickup references, deletion cleanup, proposals, atomic approval and anon boundary
-- R35: favorite schedules are owner-only, hidden from other users and anon,
-- blocked for pending-deletion users, cleaned up on schedule delete and account purge.
-- User A has a PENDING account deletion request since R13-07, so user B is the regular owner here.
RESET ROLE;
INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R35 favorite target', 'VERSION', CURRENT_DATE, CURRENT_DATE + 7)
RETURNING id AS r35_schedule_id \gset
INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date)
VALUES (:'test_game_id'::uuid, 'R35 cascade target', 'PICKUP', CURRENT_DATE, CURRENT_DATE + 3)
RETURNING id AS r35_cascade_schedule_id \gset
SELECT set_config('chronoledger.r35_schedule_id', :'r35_schedule_id', true);
SELECT set_config('chronoledger.r35_cascade_schedule_id', :'r35_cascade_schedule_id', true);
-- Pre-existing favorite of user A (pending deletion) for cross-user and pending-delete checks.
INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
VALUES (:'test_user_id'::uuid, :'r35_schedule_id'::uuid);

SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_other UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_schedule UUID := current_setting('chronoledger.r35_schedule_id')::uuid;
    v_cascade UUID := current_setting('chronoledger.r35_cascade_schedule_id')::uuid;
    v_rows INTEGER;
BEGIN
    IF v_user IS DISTINCT FROM current_setting('chronoledger.other_user_id')::uuid THEN
        RAISE EXCEPTION 'FAIL: R35 JWT did not resolve user B';
    END IF;

    INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_user, v_schedule);
    IF (SELECT count(*) FROM public.user_favorite_schedules) <> 1
       OR NOT EXISTS (SELECT 1 FROM public.user_favorite_schedules WHERE user_id = v_user AND schedule_id = v_schedule) THEN
        RAISE EXCEPTION 'FAIL: R35 owner could not read only own favorite';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_favorite_schedules WHERE user_id = v_other) THEN
        RAISE EXCEPTION 'FAIL: R35 RLS exposed another user favorite';
    END IF;

    BEGIN
        INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_user, v_schedule);
        RAISE EXCEPTION 'FAIL: R35 duplicate favorite was accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_other, v_cascade);
        RAISE EXCEPTION 'FAIL: R35 user B inserted a favorite for user A';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    DELETE FROM public.user_favorite_schedules WHERE user_id = v_other;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL: R35 user B deleted user A favorite';
    END IF;

    BEGIN
        UPDATE public.user_favorite_schedules SET schedule_id = v_cascade WHERE user_id = v_user;
        RAISE EXCEPTION 'FAIL: R35 favorite UPDATE was not denied';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    DELETE FROM public.user_favorite_schedules WHERE user_id = v_user AND schedule_id = v_schedule;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN
        RAISE EXCEPTION 'FAIL: R35 owner could not delete own favorite';
    END IF;

    INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_user, v_cascade);
END $$;
RESET ROLE;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.user_favorite_schedules
        WHERE user_id = current_setting('chronoledger.test_user_id')::uuid
          AND schedule_id = current_setting('chronoledger.r35_schedule_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: R35 user A favorite changed by user B';
    END IF;
    DELETE FROM public.game_schedules WHERE id = current_setting('chronoledger.r35_cascade_schedule_id')::uuid;
    IF EXISTS (
        SELECT 1 FROM public.user_favorite_schedules
        WHERE schedule_id = current_setting('chronoledger.r35_cascade_schedule_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: R35 schedule delete did not cascade to favorites';
    END IF;
    IF position('user_favorite_schedules' IN pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R35 account purge does not delete favorite schedules';
    END IF;
END $$;

-- Pending-deletion user A cannot add, read or remove favorites.
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_rows INTEGER;
BEGIN
    BEGIN
        INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
        SELECT auth.uid(), id FROM public.game_schedules WHERE title = 'R41 official guest schedule' LIMIT 1;
        RAISE EXCEPTION 'FAIL: R35 pending user inserted favorite';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    IF EXISTS (SELECT 1 FROM public.user_favorite_schedules) THEN
        RAISE EXCEPTION 'FAIL: R35 pending user could read favorites';
    END IF;
    BEGIN
        DELETE FROM public.user_favorite_schedules WHERE user_id = auth.uid();
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 0 THEN
            RAISE EXCEPTION 'FAIL: R35 pending user deleted favorite';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.user_favorite_schedules
        WHERE user_id = current_setting('chronoledger.test_user_id')::uuid
          AND schedule_id = current_setting('chronoledger.r35_schedule_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: R35 pending user favorite was removed';
    END IF;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
    BEGIN
        PERFORM 1 FROM public.user_favorite_schedules LIMIT 1;
        RAISE EXCEPTION 'FAIL: R35 anon read favorites';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
        VALUES (current_setting('chronoledger.other_user_id')::uuid, current_setting('chronoledger.r35_schedule_id')::uuid);
        RAISE EXCEPTION 'FAIL: R35 anon inserted favorite';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R35 favorite schedules owner CRUD, duplicate/cross-user/UPDATE denial, cascade, purge, pending-deletion and anon boundary

-- R93: income history is owner-read-only, written only through record_income/delete_income,
-- which keep user_finances.total_asset in sync; pending-deletion users and anon are blocked.
-- User A still has a PENDING account deletion request here, so user B is the regular owner.
RESET ROLE;
-- auth.uid() must not be user A while the fixture role inserts A's row (pending-deletion trigger).
SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
INSERT INTO public.incomes(user_id, category, title, amount, income_date)
VALUES (:'test_user_id'::uuid, '기타', 'R93 user A income', 5000, CURRENT_DATE)
RETURNING id AS r93_a_income_id \gset
SELECT set_config('chronoledger.r93_a_income_id', :'r93_a_income_id', true);
SELECT total_asset AS r93_a_asset FROM public.user_finances WHERE user_id = :'test_user_id'::uuid \gset
SELECT set_config('chronoledger.r93_a_asset', :'r93_a_asset', true);

SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_other_income UUID := current_setting('chronoledger.r93_a_income_id')::uuid;
    v_before BIGINT;
    v_after BIGINT;
    v_income_id UUID;
BEGIN
    IF v_user IS DISTINCT FROM current_setting('chronoledger.other_user_id')::uuid THEN
        RAISE EXCEPTION 'FAIL: R93 JWT did not resolve user B';
    END IF;
    SELECT total_asset INTO v_before FROM public.user_finances WHERE user_id = v_user;

    v_income_id := public.record_income('급여', '  R93 salary  ', 30000, CURRENT_DATE, 'R93 memo');
    IF NOT EXISTS (
        SELECT 1 FROM public.incomes
        WHERE id = v_income_id AND user_id = v_user AND category = '급여' AND title = 'R93 salary'
          AND amount = 30000 AND income_date = CURRENT_DATE AND memo = 'R93 memo'
    ) THEN
        RAISE EXCEPTION 'FAIL: R93 record_income did not store the trimmed income row';
    END IF;
    SELECT total_asset INTO v_after FROM public.user_finances WHERE user_id = v_user;
    IF v_after <> v_before + 30000 THEN
        RAISE EXCEPTION 'FAIL: R93 record_income did not raise total_asset (before %, after %)', v_before, v_after;
    END IF;

    BEGIN
        PERFORM public.record_income('부업', 'R93 bad category', 1000, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 invalid category was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '수익 유형%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_income('기타', 'R93 zero amount', 0, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 zero amount was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '수익 금액%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_income('기타', 'R93 negative amount', -1, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 negative amount was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '수익 금액%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_income('기타', '   ', 1000, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 blank title was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '수익 항목명%' THEN RAISE; END IF;
    END;
    IF (SELECT total_asset FROM public.user_finances WHERE user_id = v_user) <> v_before + 30000
       OR (SELECT count(*) FROM public.incomes) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R93 rejected record_income calls changed data or RLS exposed another user income';
    END IF;

    BEGIN
        INSERT INTO public.incomes(user_id, category, title, amount, income_date)
        VALUES (v_user, '기타', 'R93 direct insert', 1000, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 direct INSERT was not denied';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        UPDATE public.incomes SET amount = 1 WHERE id = v_income_id;
        RAISE EXCEPTION 'FAIL: R93 direct UPDATE was not denied';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        DELETE FROM public.incomes WHERE id = v_income_id;
        RAISE EXCEPTION 'FAIL: R93 direct DELETE was not denied';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        PERFORM public.delete_income(v_other_income);
        RAISE EXCEPTION 'FAIL: R93 user B deleted user A income';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '삭제할 수 있는%' THEN RAISE; END IF;
    END;

    PERFORM public.delete_income(v_income_id);
    IF EXISTS (SELECT 1 FROM public.incomes WHERE id = v_income_id) THEN
        RAISE EXCEPTION 'FAIL: R93 delete_income did not delete the row';
    END IF;
    SELECT total_asset INTO v_after FROM public.user_finances WHERE user_id = v_user;
    IF v_after <> v_before THEN
        RAISE EXCEPTION 'FAIL: R93 delete_income did not restore total_asset (before %, after %)', v_before, v_after;
    END IF;
    BEGIN
        PERFORM public.delete_income(v_income_id);
        RAISE EXCEPTION 'FAIL: R93 second delete_income of the same row was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '삭제할 수 있는%' THEN RAISE; END IF;
    END;
    IF (SELECT total_asset FROM public.user_finances WHERE user_id = v_user) <> v_before THEN
        RAISE EXCEPTION 'FAIL: R93 rejected delete_income changed total_asset';
    END IF;
END $$;
RESET ROLE;

-- Pending-deletion user A cannot record, delete or read incomes.
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
    BEGIN
        PERFORM public.record_income('기타', 'R93 pending user', 1000, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 pending user recorded an income';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '계정 삭제가 진행 중%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.delete_income(current_setting('chronoledger.r93_a_income_id')::uuid);
        RAISE EXCEPTION 'FAIL: R93 pending user deleted an income';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' OR SQLERRM NOT LIKE '계정 삭제가 진행 중%' THEN RAISE; END IF;
    END;
    IF EXISTS (SELECT 1 FROM public.incomes) THEN
        RAISE EXCEPTION 'FAIL: R93 pending user could read incomes';
    END IF;
END $$;
RESET ROLE;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.incomes WHERE id = current_setting('chronoledger.r93_a_income_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R93 user A income was removed';
    END IF;
    IF (SELECT total_asset FROM public.user_finances WHERE user_id = current_setting('chronoledger.test_user_id')::uuid)
       <> current_setting('chronoledger.r93_a_asset')::bigint THEN
        RAISE EXCEPTION 'FAIL: R93 user A total_asset changed';
    END IF;
    IF position('public.incomes' IN pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R93 account purge does not delete incomes';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_incomes' AND tgrelid = 'public.incomes'::regclass) THEN
        RAISE EXCEPTION 'FAIL: R93 pending-deletion trigger is missing on incomes';
    END IF;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
    BEGIN
        PERFORM 1 FROM public.incomes LIMIT 1;
        RAISE EXCEPTION 'FAIL: R93 anon read incomes';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.record_income('기타', 'R93 anon', 1000, CURRENT_DATE);
        RAISE EXCEPTION 'FAIL: R93 anon executed record_income';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.delete_income(current_setting('chronoledger.r93_a_income_id')::uuid);
        RAISE EXCEPTION 'FAIL: R93 anon executed delete_income';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R93 income RPCs keep total_asset in sync, validate input, deny direct writes, isolate users, block pending deletion and anon

-- The fixture role must not act as user A here: user A is pending deletion until the cleanup line below,
-- and the pending-deletion trigger blocks writes to user A rows while auth.uid() is user A (known-pitfalls #40).
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
-- R84: feedback_requests and notifications (owner isolation, admin answer + atomic notification,
-- read RPC, 30-day purge, pending deletion block, and anon denial).
WITH inserted_fb AS (
    INSERT INTO public.feedback_requests(user_id, category, title, content)
    VALUES (:'test_user_id'::uuid, '기타', 'R84 user A feedback', 'user A content')
    RETURNING id
)
SELECT set_config('chronoledger.r84_a_fb_id', id::text, true) FROM inserted_fb;

WITH inserted_gr AS (
    INSERT INTO public.game_requests(user_id, name, memo)
    VALUES
        (:'other_user_id'::uuid, 'R84 approve game ' || :'other_user_id', 'r84'),
        (:'other_user_id'::uuid, 'R84 reject game ' || :'other_user_id', 'r84')
    RETURNING id, name
)
SELECT set_config(
    CASE WHEN name LIKE 'R84 approve%' THEN 'chronoledger.r84_approve_gr_id' ELSE 'chronoledger.r84_reject_gr_id' END,
    id::text, true
) FROM inserted_gr;

INSERT INTO public.notifications(user_id, kind, title, body, link_path, source_id, created_at)
VALUES
    (:'test_user_id'::uuid, 'FEEDBACK_ANSWERED', 'R84 old', 'old body', '/dashboard/games', NULL, NOW() - INTERVAL '31 days'),
    (:'other_user_id'::uuid, 'REQUEST_APPROVED', 'R84 fresh', 'fresh body', '/dashboard/games', NULL, NOW());

SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_fb_id UUID;
    v_other_fb_id UUID := current_setting('chronoledger.r84_a_fb_id')::uuid;
    v_read_count INTEGER;
    v_nt_id UUID;
BEGIN
    INSERT INTO public.feedback_requests(user_id, category, title, content)
    VALUES (v_user, '기능 제안', 'R84 user B feedback', 'B content')
    RETURNING id INTO v_fb_id;
    PERFORM set_config('chronoledger.r84_b_fb_id', v_fb_id::text, true);

    IF EXISTS (SELECT 1 FROM public.feedback_requests WHERE id = v_other_fb_id) THEN
        RAISE EXCEPTION 'FAIL: R84 RLS exposed another user feedback';
    END IF;

    BEGIN
        UPDATE public.feedback_requests SET title = 'tamper' WHERE id = v_fb_id;
        RAISE EXCEPTION 'FAIL: R84 direct UPDATE on feedback_requests succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        DELETE FROM public.feedback_requests WHERE id = v_fb_id;
        RAISE EXCEPTION 'FAIL: R84 direct DELETE on feedback_requests succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        INSERT INTO public.notifications(user_id, kind, title, body, link_path)
        VALUES (v_user, 'FEEDBACK_ANSWERED', 'bad', 'bad', '/dashboard');
        RAISE EXCEPTION 'FAIL: R84 direct INSERT on notifications succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        PERFORM public.answer_feedback_request(v_fb_id, 'unauthorized answer', 'ANSWERED');
        RAISE EXCEPTION 'FAIL: R84 non-admin executed answer_feedback_request';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    SELECT id INTO v_nt_id FROM public.notifications WHERE user_id = v_user LIMIT 1;
    v_read_count := public.mark_notifications_read(ARRAY[v_nt_id]);
    IF v_read_count <> 1 THEN
        RAISE EXCEPTION 'FAIL: R84 mark_notifications_read single expected 1, got %', v_read_count;
    END IF;
    -- User B also holds the approve/reject notifications created above: clear them, then a repeat call reads nothing.
    PERFORM public.mark_notifications_read(NULL);
    v_read_count := public.mark_notifications_read(NULL);
    IF v_read_count <> 0 THEN
        RAISE EXCEPTION 'FAIL: R84 second mark_notifications_read expected 0, got %', v_read_count;
    END IF;
END $$;
RESET ROLE;

-- Admin answer creates FEEDBACK_ANSWERED notification atomically for feedback owner.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_fb_id UUID := current_setting('chronoledger.r84_b_fb_id')::uuid;
BEGIN
    PERFORM public.answer_feedback_request(v_fb_id, '관리자 답변 완료', 'ANSWERED');
    IF NOT EXISTS (
        SELECT 1 FROM public.feedback_requests
        WHERE id = v_fb_id AND request_status = 'ANSWERED' AND admin_answer = '관리자 답변 완료'
    ) THEN
        RAISE EXCEPTION 'FAIL: R84 answer_feedback_request did not update feedback row';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND kind = 'FEEDBACK_ANSWERED'
          AND source_id = v_fb_id
          AND read_at IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R84 answer_feedback_request did not create notification';
    END IF;

    BEGIN
        PERFORM public.answer_feedback_request(v_fb_id, 'second answer', 'ANSWERED');
        RAISE EXCEPTION 'FAIL: R84 answer_feedback_request accepted a non-PENDING feedback';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    IF (SELECT count(*) FROM public.notifications WHERE kind = 'FEEDBACK_ANSWERED' AND source_id = v_fb_id) <> 1
       OR NOT EXISTS (SELECT 1 FROM public.feedback_requests WHERE id = v_fb_id AND admin_answer = '관리자 답변 완료') THEN
        RAISE EXCEPTION 'FAIL: R84 second answer changed the feedback or added a notification';
    END IF;

    -- Existing request RPCs create exactly one requester notification without the admin memo.
    PERFORM public.approve_game_request(current_setting('chronoledger.r84_approve_gr_id')::uuid, '/assets/games/r84-icon.webp');
    PERFORM public.reject_game_request(current_setting('chronoledger.r84_reject_gr_id')::uuid, 'R84 secret admin memo');
    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND kind = 'REQUEST_APPROVED'
          AND source_id = current_setting('chronoledger.r84_approve_gr_id')::uuid) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R84 approve_game_request did not create exactly one REQUEST_APPROVED notification';
    END IF;
    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND kind = 'REQUEST_REJECTED'
          AND source_id = current_setting('chronoledger.r84_reject_gr_id')::uuid
          AND position('R84 secret admin memo' IN title || body) = 0) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R84 reject_game_request notification missing or leaked admin memo';
    END IF;
END $$;
RESET ROLE;

-- Pending-deletion user A cannot submit feedback or mark notifications read.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id'::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        INSERT INTO public.feedback_requests(user_id, category, title, content)
        VALUES (auth.uid(), '기타', 'pending user', 'blocked');
        RAISE EXCEPTION 'FAIL: R84 pending user inserted feedback';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        PERFORM public.mark_notifications_read(NULL);
        RAISE EXCEPTION 'FAIL: R84 pending user executed mark_notifications_read';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    IF EXISTS (SELECT 1 FROM public.notifications) THEN
        RAISE EXCEPTION 'FAIL: R84 pending user could read notifications';
    END IF;
END $$;
RESET ROLE;

-- The fixture role must not act as user A here: user A is pending deletion until the cleanup line below,
-- and the pending-deletion trigger blocks writes to user A rows while auth.uid() is user A (known-pitfalls #40).
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
-- DB fixture role checks 30-day purge, account purge linkage, and link_path check.
DO $$
DECLARE
    v_purged INTEGER;
    v_purge_def TEXT := pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure);
BEGIN
    BEGIN
        INSERT INTO public.notifications(user_id, kind, title, body, link_path)
        VALUES (current_setting('chronoledger.other_user_id')::uuid, 'FEEDBACK_ANSWERED', 'bad link', 'body', 'https://evil.example');
        RAISE EXCEPTION 'FAIL: R84 external link_path was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    v_purged := public.purge_expired_notifications();
    IF v_purged < 1 THEN
        RAISE EXCEPTION 'FAIL: R84 purge_expired_notifications deleted % rows', v_purged;
    END IF;
    IF position('public.feedback_requests' IN v_purge_def) = 0 OR position('public.notifications' IN v_purge_def) = 0 THEN
        RAISE EXCEPTION 'FAIL: R84 account purge function missing feedback_requests or notifications cleanup';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_feedback_requests')
       OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_notifications') THEN
        RAISE EXCEPTION 'FAIL: R84 pending-deletion trigger missing';
    END IF;
END $$;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM 1 FROM public.feedback_requests LIMIT 1;
        RAISE EXCEPTION 'FAIL: R84 anon read feedback_requests';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM 1 FROM public.notifications LIMIT 1;
        RAISE EXCEPTION 'FAIL: R84 anon read notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.mark_notifications_read(NULL);
        RAISE EXCEPTION 'FAIL: R84 anon executed mark_notifications_read';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R84 feedback_requests, notifications, answer/read RPCs, 30-day purge, pending-deletion and anon checks

-- R39: notification_settings RLS/grants, enqueue_daily_notifications() (FAVORITE_START, FAVORITE_END_D1, EXPENSE_D1),
-- dedupe, privacy (no amount/memo leak), pending-deletion block, account purge linkage, pg_cron schedule, and anon ACL.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_s_start UUID;
    v_s_end UUID;
    v_s_other UUID;
    v_e_planned UUID;
    v_e_confirmed UUID;
BEGIN
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R39 오늘 시작 일정', 'CONTENTS', v_today, v_today + 3, 'R39 비밀 메모 START')
    RETURNING id INTO v_s_start;

    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R39 내일 종료 일정', 'PICKUP', v_today - 2, v_tomorrow, 'R39 비밀 메모 END')
    RETURNING id INTO v_s_end;

    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R39 먼 미래 일정', 'CONTENTS', v_today + 5, v_today + 10, 'R39 미래 메모')
    RETURNING id INTO v_s_other;

    INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
    VALUES
        (v_user_b, v_s_start),
        (v_user_b, v_s_end),
        (v_user_b, v_s_other),
        (v_user_a, v_s_start),
        (v_user_a, v_s_end);

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R39 비밀 지출 제목 99000원', '게임', 'PLANNED', v_tomorrow, 99000, 99000, 'R39 비밀 지출 메모')
    RETURNING id INTO v_e_planned;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R39 확정 지출', '게임', 'CONFIRMED', v_tomorrow, 5000, 5000, 'R39 확정 메모')
    RETURNING id INTO v_e_confirmed;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_a, 'R39 대기 사용자 지출', '게임', 'PLANNED', v_tomorrow, 10000, 10000, 'R39 대기 메모');

    -- Fixture row for pending-deletion user A to test cross-user isolation and pending-user read hiding.
    INSERT INTO public.notification_settings(user_id, favorite_schedule_start, favorite_schedule_end_d1, planned_expense_d1)
    VALUES (v_user_a, true, true, true)
    ON CONFLICT (user_id) DO UPDATE
    SET favorite_schedule_start = true, favorite_schedule_end_d1 = true, planned_expense_d1 = true;

    PERFORM set_config('chronoledger.r39_s_start_id', v_s_start::text, true);
    PERFORM set_config('chronoledger.r39_s_end_id', v_s_end::text, true);
    PERFORM set_config('chronoledger.r39_s_other_id', v_s_other::text, true);
    PERFORM set_config('chronoledger.r39_e_planned_id', v_e_planned::text, true);
    PERFORM set_config('chronoledger.r39_e_confirmed_id', v_e_confirmed::text, true);
END $$;

-- R39-01: User B manages own notification_settings, cannot access user A, cannot DELETE or run enqueue function.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user_b UUID := auth.uid();
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_row public.notification_settings%ROWTYPE;
BEGIN
    IF EXISTS (SELECT 1 FROM public.notification_settings WHERE user_id = v_user_a) THEN
        RAISE EXCEPTION 'FAIL: R39 RLS exposed another user notification_settings';
    END IF;

    BEGIN
        INSERT INTO public.notification_settings(user_id) VALUES (v_user_a);
        RAISE EXCEPTION 'FAIL: R39 user B inserted notification_settings for user A';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    INSERT INTO public.notification_settings(user_id, favorite_schedule_end_d1)
    VALUES (v_user_b, false);

    SELECT * INTO v_row FROM public.notification_settings WHERE user_id = v_user_b;
    IF NOT FOUND
       OR v_row.favorite_schedule_start IS NOT TRUE
       OR v_row.favorite_schedule_end_d1 IS NOT FALSE
       OR v_row.planned_expense_d1 IS NOT TRUE
       OR v_row.request_result IS NOT TRUE
       OR v_row.push_enabled IS NOT FALSE THEN
        RAISE EXCEPTION 'FAIL: R39 notification_settings defaults or insert mismatch';
    END IF;

    UPDATE public.notification_settings SET favorite_schedule_start = false WHERE user_id = v_user_a;
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R39 user B updated user A notification_settings';
    END IF;

    BEGIN
        DELETE FROM public.notification_settings WHERE user_id = v_user_b;
        RAISE EXCEPTION 'FAIL: R39 direct DELETE on notification_settings succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        PERFORM public.enqueue_daily_notifications();
        RAISE EXCEPTION 'FAIL: R39 authenticated user executed enqueue_daily_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R39-02: DB fixture role runs enqueue_daily_notifications() and verifies 3 kinds, opt-out, privacy, dedupe,
-- default-enabled (no settings row), pending-deletion exclusion, purge linkage, trigger, and pg_cron job.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_s_start UUID := current_setting('chronoledger.r39_s_start_id')::uuid;
    v_s_end UUID := current_setting('chronoledger.r39_s_end_id')::uuid;
    v_s_other UUID := current_setting('chronoledger.r39_s_other_id')::uuid;
    v_e_planned UUID := current_setting('chronoledger.r39_e_planned_id')::uuid;
    v_e_confirmed UUID := current_setting('chronoledger.r39_e_confirmed_id')::uuid;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_inserted INTEGER;
    v_purge_def TEXT := pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure);
BEGIN
    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted < 2 THEN
        RAISE EXCEPTION 'FAIL: R39 first enqueue expected at least 2 rows, got %', v_inserted;
    END IF;

    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = v_user_b
          AND kind = 'FAVORITE_START'
          AND source_id = v_user_b
          AND scheduled_for = v_today
          AND link_path = '/dashboard?date=' || to_char(v_today, 'YYYY-MM-DD')
          AND title LIKE '오늘 시작하는 관심 일정 %건'
          AND position('R39 비밀 메모 START' IN title || body) = 0) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R39 FAVORITE_START notification missing, malformed, or leaked memo';
    END IF;

    IF EXISTS (SELECT 1 FROM public.notifications
        WHERE user_id = v_user_b AND kind = 'FAVORITE_END_D1' AND scheduled_for = v_tomorrow) THEN
        RAISE EXCEPTION 'FAIL: R39 FAVORITE_END_D1 was generated despite user opt-out';
    END IF;

    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = v_user_b
          AND kind = 'EXPENSE_D1'
          AND source_id = v_user_b
          AND scheduled_for = v_tomorrow
          AND title = '내일 결제 예정 1건'
          AND link_path = '/dashboard/expenses'
          AND position('99000' IN title || body) = 0
          AND position('R39 비밀 지출 메모' IN title || body) = 0
          AND position('R39 비밀 지출 제목' IN title || body) = 0) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R39 EXPENSE_D1 notification missing, malformed, or leaked sensitive data';
    END IF;

    IF EXISTS (SELECT 1 FROM public.notifications
        WHERE user_id = v_user_b AND source_id IN (v_s_other, v_e_confirmed)) THEN
        RAISE EXCEPTION 'FAIL: R39 generated notification for non-qualifying schedule or confirmed expense';
    END IF;

    IF EXISTS (SELECT 1 FROM public.notifications
        WHERE user_id = v_user_a
          AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1')
          AND scheduled_for IN (v_today, v_tomorrow)) THEN
        RAISE EXCEPTION 'FAIL: R39 generated daily notification for pending-deletion user A';
    END IF;

    -- Repeat call on the same day must be deduplicated (0 rows inserted).
    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted <> 0 THEN
        RAISE EXCEPTION 'FAIL: R39 repeat enqueue was not deduplicated (inserted %)', v_inserted;
    END IF;

    -- Verify account purge linkage, trigger, and pg_cron registration.
    IF position('public.notification_settings' IN v_purge_def) = 0 THEN
        RAISE EXCEPTION 'FAIL: R39 account purge function missing notification_settings cleanup';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_notification_settings') THEN
        RAISE EXCEPTION 'FAIL: R39 pending-deletion trigger missing';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM cron.job
        WHERE jobname = 'chronoledger-daily-notifications' AND schedule = '0 0 * * *'
    ) THEN
        RAISE EXCEPTION 'FAIL: R39 pg_cron job chronoledger-daily-notifications missing or wrong schedule';
    END IF;
END $$;

-- User B re-enables favorite_schedule_end_d1 via authenticated UPDATE policy, then enqueue adds only FAVORITE_END_D1.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
UPDATE public.notification_settings
SET favorite_schedule_end_d1 = true, updated_at = NOW()
WHERE user_id = auth.uid();
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_s_start UUID := current_setting('chronoledger.r39_s_start_id')::uuid;
    v_s_end UUID := current_setting('chronoledger.r39_s_end_id')::uuid;
    v_e_planned UUID := current_setting('chronoledger.r39_e_planned_id')::uuid;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date + 1;
    v_inserted INTEGER;
BEGIN
    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted <> 1 THEN
        RAISE EXCEPTION 'FAIL: R39 enqueue after enabling FAVORITE_END_D1 expected 1 row, got %', v_inserted;
    END IF;
    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = v_user_b
          AND kind = 'FAVORITE_END_D1'
          AND source_id = v_user_b
          AND scheduled_for = v_tomorrow
          AND link_path = '/dashboard?date=' || to_char(v_tomorrow, 'YYYY-MM-DD')
          AND title LIKE '내일 종료되는 관심 일정 %건'
          AND position('R39 비밀 메모 END' IN title || body) = 0) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R39 FAVORITE_END_D1 notification missing, malformed, or leaked memo';
    END IF;

    -- User without a notification_settings row defaults to all 3 daily notifications enabled.
    DELETE FROM public.notification_settings WHERE user_id = v_user_b;
    DELETE FROM public.notifications
    WHERE user_id = v_user_b
      AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1')
      AND source_id = v_user_b
      AND scheduled_for IN (v_today, v_tomorrow);
    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted <> 3 THEN
        RAISE EXCEPTION 'FAIL: R39 default-enabled enqueue without settings row expected 3 rows, got %', v_inserted;
    END IF;
END $$;

-- R39-03: Pending-deletion user A cannot read, insert, or update notification_settings.
SELECT set_config('request.jwt.claim.sub', :'test_user_id'::text, true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id'::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.notification_settings) THEN
        RAISE EXCEPTION 'FAIL: R39 pending user could read notification_settings';
    END IF;

    UPDATE public.notification_settings SET favorite_schedule_start = false WHERE user_id = auth.uid();
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R39 pending user updated notification_settings';
    END IF;

    BEGIN
        INSERT INTO public.notification_settings(user_id, favorite_schedule_start)
        VALUES (auth.uid(), false)
        ON CONFLICT (user_id) DO UPDATE SET favorite_schedule_start = EXCLUDED.favorite_schedule_start;
        RAISE EXCEPTION 'FAIL: R39 pending user upserted notification_settings';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

-- R39-04: anon cannot read notification_settings or execute enqueue_daily_notifications().
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM 1 FROM public.notification_settings LIMIT 1;
        RAISE EXCEPTION 'FAIL: R39 anon read notification_settings';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.enqueue_daily_notifications();
        RAISE EXCEPTION 'FAIL: R39 anon executed enqueue_daily_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R39 notification_settings RLS, enqueue_daily_notifications 3 kinds, dedupe, privacy, pending-deletion, purge, cron and anon checks

-- R96: push_subscriptions RLS/grants, upsert/delete RPCs (shared-device endpoint takeover, push_enabled sync),
-- claim/complete delivery queue RPCs (SKIPPED rules, 3-retry FAILED cap, expired endpoint cleanup, last_success_at),
-- exception-isolated pg_net webhook trigger, pending-deletion block, account purge linkage, and anon ACL.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_shared_ep TEXT := 'https://push.example.test/r96/shared-device-endpoint';
    v_a_private_ep TEXT := 'https://push.example.test/r96/user-a-private-endpoint';
    v_p256dh TEXT := repeat('P', 65);
    v_auth TEXT := repeat('A', 22);
    v_a_sub_id UUID;
BEGIN
    -- Seed user A subscriptions via fixture role (user A is pending deletion).
    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label)
    VALUES (v_user_a, v_shared_ep, v_p256dh, v_auth, 'web', 'Chrome · Shared PC');

    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label)
    VALUES (v_user_a, v_a_private_ep, v_p256dh, v_auth, 'web', 'Edge · User A')
    RETURNING id INTO v_a_sub_id;

    PERFORM set_config('chronoledger.r96_a_sub_id', v_a_sub_id::text, true);
END $$;

-- R96-01: User B direct writes denied, validation enforced, upsert & shared-device takeover, isolation, delete sync.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user_b UUID := auth.uid();
    v_a_sub_id UUID := current_setting('chronoledger.r96_a_sub_id')::uuid;
    v_shared_ep TEXT := 'https://push.example.test/r96/shared-device-endpoint';
    v_b_ep_2 TEXT := 'https://push.example.test/r96/user-b-second-endpoint';
    v_p256dh TEXT := repeat('Q', 65);
    v_auth TEXT := repeat('B', 22);
    v_sub_id_1 UUID;
    v_sub_id_2 UUID;
    v_deleted INTEGER;
BEGIN
    -- User B cannot see user A's subscriptions.
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE id = v_a_sub_id) THEN
        RAISE EXCEPTION 'FAIL: R96 RLS exposed another user push_subscriptions';
    END IF;

    -- Direct table writes are revoked.
    BEGIN
        INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth)
        VALUES (v_user_b, v_b_ep_2, v_p256dh, v_auth);
        RAISE EXCEPTION 'FAIL: R96 direct INSERT on push_subscriptions succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    -- Validation checks in upsert_push_subscription.
    BEGIN
        PERFORM public.upsert_push_subscription('http://insecure.example/ep', v_p256dh, v_auth, 'web', 'Bad');
        RAISE EXCEPTION 'FAIL: R96 non-https endpoint accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.upsert_push_subscription(v_b_ep_2, 'short', v_auth, 'web', 'Bad');
        RAISE EXCEPTION 'FAIL: R96 short p256dh accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.upsert_push_subscription(v_b_ep_2, v_p256dh, 'short', 'web', 'Bad');
        RAISE EXCEPTION 'FAIL: R96 short auth accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.upsert_push_subscription(v_b_ep_2, v_p256dh, v_auth, 'desktop', 'Bad');
        RAISE EXCEPTION 'FAIL: R96 invalid platform accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- Shared-device endpoint takeover: user A's shared endpoint transfers atomically to user B.
    v_sub_id_1 := public.upsert_push_subscription(v_shared_ep, v_p256dh, v_auth, 'android_pwa', 'Chrome · Android');
    IF NOT EXISTS (
        SELECT 1 FROM public.push_subscriptions
        WHERE id = v_sub_id_1 AND user_id = v_user_b AND endpoint = v_shared_ep AND platform = 'android_pwa'
    ) THEN
        RAISE EXCEPTION 'FAIL: R96 shared-device endpoint takeover did not transfer ownership to user B';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = true
    ) THEN
        RAISE EXCEPTION 'FAIL: R96 upsert_push_subscription did not enable push_enabled';
    END IF;

    -- Direct UPDATE/DELETE on own row are also revoked.
    BEGIN
        UPDATE public.push_subscriptions SET user_agent_label = 'tamper' WHERE id = v_sub_id_1;
        RAISE EXCEPTION 'FAIL: R96 direct UPDATE on push_subscriptions succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        DELETE FROM public.push_subscriptions WHERE id = v_sub_id_1;
        RAISE EXCEPTION 'FAIL: R96 direct DELETE on push_subscriptions succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    -- Cannot delete another user's subscription.
    v_deleted := public.delete_push_subscription(NULL, v_a_sub_id);
    IF v_deleted <> 0 THEN
        RAISE EXCEPTION 'FAIL: R96 user B deleted another user subscription (deleted %)', v_deleted;
    END IF;

    -- Register a second subscription, delete one (push_enabled stays true), delete last (push_enabled becomes false).
    v_sub_id_2 := public.upsert_push_subscription(v_b_ep_2, v_p256dh, v_auth, 'ios_pwa', 'Safari · iPhone');
    v_deleted := public.delete_push_subscription(NULL, v_sub_id_1);
    IF v_deleted <> 1 OR NOT EXISTS (
        SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = true
    ) THEN
        RAISE EXCEPTION 'FAIL: R96 deleting 1 of 2 subscriptions failed or cleared push_enabled prematurely';
    END IF;

    v_deleted := public.delete_push_subscription(v_b_ep_2, NULL);
    IF v_deleted <> 1 OR NOT EXISTS (
        SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = false
    ) THEN
        RAISE EXCEPTION 'FAIL: R96 deleting last subscription failed or did not disable push_enabled';
    END IF;

    -- Re-register two subscriptions for R96-02 delivery queue tests.
    PERFORM public.upsert_push_subscription(v_shared_ep, v_p256dh, v_auth, 'web', 'Chrome · Desktop');
    PERFORM public.upsert_push_subscription(v_b_ep_2, v_p256dh, v_auth, 'ios_pwa', 'Safari · iPhone');

    -- Authenticated user cannot call service_role delivery RPCs or access push_webhook_config.
    BEGIN
        PERFORM * FROM public.claim_pending_push_notifications(10);
        RAISE EXCEPTION 'FAIL: R96 authenticated user executed claim_pending_push_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.complete_push_notification_delivery(gen_random_uuid(), 'SENT');
        RAISE EXCEPTION 'FAIL: R96 authenticated user executed complete_push_notification_delivery';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM 1 FROM public.push_webhook_config LIMIT 1;
        RAISE EXCEPTION 'FAIL: R96 authenticated user read push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.push_webhook_config(id, url, secret)
        VALUES (true, 'https://example.invalid/functions/v1/send-notifications', repeat('s', 32));
        RAISE EXCEPTION 'FAIL: R96 authenticated user inserted push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.set_push_webhook_config('https://example.invalid/functions/v1/send-notifications', repeat('s', 32));
        RAISE EXCEPTION 'FAIL: R96 authenticated user executed set_push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R96-02: Fixture role tests claim/complete RPCs, SKIPPED rules, 3-attempt FAILED cap, expired cleanup,
-- webhook trigger exception isolation, purge linkage, and pending-deletion trigger.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_ep_1 TEXT := 'https://push.example.test/r96/shared-device-endpoint';
    v_ep_2 TEXT := 'https://push.example.test/r96/user-b-second-endpoint';
    v_n_req UUID;
    v_n_fav UUID;
    v_n_pending_a UUID;
    v_n_sent UUID;
    v_n_expire_last UUID;
    v_n_off UUID;
    v_n_old UUID;
    v_n_before_sub UUID;
    v_claimed_count INTEGER;
    v_claimed_id UUID;
    v_claimed_attempts SMALLINT;
    v_purge_def TEXT := pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure);
BEGIN
    -- Clear prior PENDING notifications from earlier smoke blocks so claim ordering is deterministic.
    UPDATE public.notifications SET push_status = 'SKIPPED', pushed_at = NOW() WHERE push_status = 'PENDING';

    -- User B has push_enabled=true and request_result=false.
    UPDATE public.notification_settings
    SET push_enabled = true, request_result = false, updated_at = NOW()
    WHERE user_id = v_user_b;

    -- User A has push_enabled=true and a subscription, but is pending account deletion.
    UPDATE public.notification_settings
    SET push_enabled = true, request_result = true, updated_at = NOW()
    WHERE user_id = v_user_a;

    -- Confirm webhook trigger does not break INSERT even with an unreachable/unset setting.
    PERFORM set_config('app.settings.send_notifications_url', '', true);
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'REQUEST_APPROVED', 'R96 req skipped', 'req body', '/dashboard/games')
    RETURNING id INTO v_n_req;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'FAVORITE_START', 'R96 fav claim', 'fav body', '/dashboard')
    RETURNING id INTO v_n_fav;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_a, 'FAVORITE_START', 'R96 pending user', 'a body', '/dashboard')
    RETURNING id INTO v_n_pending_a;

    -- Claim pass 1: only v_n_fav is returned (attempts=1); v_n_req and v_n_pending_a become SKIPPED.
    SELECT count(*), min(notification_id::text)::uuid, max(push_attempts)
    INTO v_claimed_count, v_claimed_id, v_claimed_attempts
    FROM public.claim_pending_push_notifications(50);

    IF v_claimed_count <> 1 OR v_claimed_id <> v_n_fav OR v_claimed_attempts <> 1 THEN
        RAISE EXCEPTION 'FAIL: R96 claim pass 1 unexpected result (count=%, id=%, attempts=%)',
            v_claimed_count, v_claimed_id, v_claimed_attempts;
    END IF;
    IF (SELECT push_status FROM public.notifications WHERE id = v_n_req) <> 'SKIPPED' THEN
        RAISE EXCEPTION 'FAIL: R96 request_result=false notification was not marked SKIPPED';
    END IF;
    IF (SELECT push_status FROM public.notifications WHERE id = v_n_pending_a) <> 'SKIPPED' THEN
        RAISE EXCEPTION 'FAIL: R96 pending-deletion user notification was not marked SKIPPED';
    END IF;

    -- Lease: a second worker right after the first must not claim the same row again.
    -- Backlog: rows older than 1 day or created before the first subscription are SKIPPED, never pushed.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, created_at)
    VALUES (v_user_b, 'FAVORITE_START', 'R96 old backlog', 'body', '/dashboard', NOW() - INTERVAL '2 days')
    RETURNING id INTO v_n_old;
    INSERT INTO public.notifications(user_id, kind, title, body, link_path, created_at)
    VALUES (v_user_b, 'FAVORITE_START', 'R96 before first sub', 'body', '/dashboard', NOW() - INTERVAL '1 hour')
    RETURNING id INTO v_n_before_sub;
    SELECT count(*) INTO v_claimed_count FROM public.claim_pending_push_notifications(50);
    IF v_claimed_count <> 0 THEN
        RAISE EXCEPTION 'FAIL: R96 second claim re-claimed a leased or backlog notification (count=%)', v_claimed_count;
    END IF;
    IF (SELECT push_status FROM public.notifications WHERE id = v_n_old) <> 'SKIPPED'
       OR (SELECT push_status FROM public.notifications WHERE id = v_n_before_sub) <> 'SKIPPED' THEN
        RAISE EXCEPTION 'FAIL: R96 backlog notification was not marked SKIPPED';
    END IF;
    IF (SELECT push_claimed_at FROM public.notifications WHERE id = v_n_fav) IS NULL THEN
        RAISE EXCEPTION 'FAIL: R96 claim did not record push_claimed_at lease';
    END IF;

    -- Retry attempt 1: transient failure ('PENDING') + expire v_ep_1 (v_ep_2 remains so push_enabled stays true).
    PERFORM public.complete_push_notification_delivery(v_n_fav, 'PENDING', ARRAY[v_ep_1]::TEXT[], '{}'::TEXT[]);
    IF (SELECT push_status FROM public.notifications WHERE id = v_n_fav) <> 'PENDING'
       OR EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = v_user_b AND endpoint = v_ep_1)
       OR NOT EXISTS (SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = true) THEN
        RAISE EXCEPTION 'FAIL: R96 attempt 1 completion did not preserve PENDING or clean expired endpoint';
    END IF;

    -- Retry attempt 2 -> still PENDING.
    SELECT push_attempts INTO v_claimed_attempts FROM public.claim_pending_push_notifications(50) LIMIT 1;
    IF v_claimed_attempts <> 2 THEN
        RAISE EXCEPTION 'FAIL: R96 claim pass 2 expected attempts=2, got %', v_claimed_attempts;
    END IF;
    PERFORM public.complete_push_notification_delivery(v_n_fav, 'PENDING', '{}'::TEXT[], '{}'::TEXT[]);
    IF (SELECT push_status FROM public.notifications WHERE id = v_n_fav) <> 'PENDING' THEN
        RAISE EXCEPTION 'FAIL: R96 attempt 2 did not remain PENDING';
    END IF;

    -- Retry attempt 3 -> server enforces FAILED at attempts >= 3 even if caller passes PENDING.
    SELECT push_attempts INTO v_claimed_attempts FROM public.claim_pending_push_notifications(50) LIMIT 1;
    IF v_claimed_attempts <> 3 THEN
        RAISE EXCEPTION 'FAIL: R96 claim pass 3 expected attempts=3, got %', v_claimed_attempts;
    END IF;
    PERFORM public.complete_push_notification_delivery(v_n_fav, 'PENDING', '{}'::TEXT[], '{}'::TEXT[]);
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications WHERE id = v_n_fav AND push_status = 'FAILED' AND pushed_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R96 attempt 3 did not transition to FAILED';
    END IF;

    -- Successful delivery updates push_status='SENT' and subscription last_success_at.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'EXPENSE_D1', 'R96 sent ok', 'body', '/dashboard/expenses')
    RETURNING id INTO v_n_sent;

    PERFORM * FROM public.claim_pending_push_notifications(50);
    PERFORM public.complete_push_notification_delivery(v_n_sent, 'SENT', '{}'::TEXT[], ARRAY[v_ep_2]::TEXT[]);
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE id = v_n_sent AND push_status = 'SENT' AND pushed_at IS NOT NULL)
       OR NOT EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = v_user_b AND endpoint = v_ep_2 AND last_success_at IS NOT NULL) THEN
        RAISE EXCEPTION 'FAIL: R96 SENT delivery did not update notification or last_success_at';
    END IF;

    -- Expiring the final remaining endpoint disables push_enabled automatically.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'EXPENSE_D1', 'R96 expire last', 'body', '/dashboard/expenses')
    RETURNING id INTO v_n_expire_last;

    PERFORM * FROM public.claim_pending_push_notifications(50);
    PERFORM public.complete_push_notification_delivery(v_n_expire_last, 'FAILED', ARRAY[v_ep_2]::TEXT[], '{}'::TEXT[]);
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = v_user_b)
       OR NOT EXISTS (SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = false) THEN
        RAISE EXCEPTION 'FAIL: R96 expiring last endpoint did not disable push_enabled';
    END IF;

    -- R106-REV-002: Calling complete_push_notification_delivery on a deleted/missing notification ID
    -- must not raise; it still updates succeeded endpoints and cleans expired endpoints (+ push_enabled sync).
    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label)
    VALUES
        (v_user_b, 'https://push.example.test/r106-rev002/ok', repeat('P', 65), repeat('A', 22), 'web', 'Chrome · Quiet OK'),
        (v_user_b, 'https://push.example.test/r106-rev002/expired', repeat('P', 65), repeat('A', 22), 'web', 'Chrome · Quiet Expired');
    UPDATE public.notification_settings SET push_enabled = true, updated_at = NOW() WHERE user_id = v_user_b;

    PERFORM public.complete_push_notification_delivery(
        gen_random_uuid(),
        'SENT',
        ARRAY['https://push.example.test/r106-rev002/expired']::TEXT[],
        ARRAY['https://push.example.test/r106-rev002/ok']::TEXT[]
    );
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE endpoint = 'https://push.example.test/r106-rev002/expired')
       OR NOT EXISTS (
           SELECT 1 FROM public.push_subscriptions
           WHERE endpoint = 'https://push.example.test/r106-rev002/ok' AND last_success_at IS NOT NULL
       )
       OR NOT EXISTS (SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = true) THEN
        RAISE EXCEPTION 'FAIL: R106-REV-002 missing-notification completion did not clean expired or update succeeded endpoint';
    END IF;

    PERFORM public.complete_push_notification_delivery(
        gen_random_uuid(),
        'FAILED',
        ARRAY['https://push.example.test/r106-rev002/ok']::TEXT[],
        '{}'::TEXT[]
    );
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = v_user_b)
       OR NOT EXISTS (SELECT 1 FROM public.notification_settings WHERE user_id = v_user_b AND push_enabled = false) THEN
        RAISE EXCEPTION 'FAIL: R106-REV-002 missing-notification final endpoint expiry did not disable push_enabled';
    END IF;

    -- With push_enabled=false / 0 subscriptions, new notification is immediately SKIPPED.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'FAVORITE_START', 'R96 push off', 'body', '/dashboard')
    RETURNING id INTO v_n_off;

    SELECT count(*) INTO v_claimed_count FROM public.claim_pending_push_notifications(50);
    IF v_claimed_count <> 0 OR (SELECT push_status FROM public.notifications WHERE id = v_n_off) <> 'SKIPPED' THEN
        RAISE EXCEPTION 'FAIL: R96 notification with push_enabled=false was not SKIPPED';
    END IF;

    -- Verify account purge linkage, pending-deletion trigger, and webhook trigger.
    IF position('public.push_subscriptions' IN v_purge_def) = 0 THEN
        RAISE EXCEPTION 'FAIL: R96 account purge function missing push_subscriptions cleanup';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_push_subscriptions') THEN
        RAISE EXCEPTION 'FAIL: R96 pending-deletion trigger missing';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_notifications_send_webhook') THEN
        RAISE EXCEPTION 'FAIL: R96 webhook trigger trg_notifications_send_webhook missing';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-push-retry' AND schedule = '*/5 * * * *') THEN
        RAISE EXCEPTION 'FAIL: R96 retry cron job chronoledger-push-retry missing';
    END IF;

    -- R96-REV-07: push_webhook_config validation, upsert/update (including NULL secret), service_role ACL block,
    -- and exception-isolated invoke_send_notifications_webhook() with config present and cleared.
    BEGIN
        PERFORM public.set_push_webhook_config('http://insecure.example.invalid/functions/v1/send-notifications', repeat('s', 32));
        RAISE EXCEPTION 'FAIL: R96-REV-07 non-https webhook url accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.set_push_webhook_config('https://example.invalid/functions/v1/send-notifications', 'too-short-secret');
        RAISE EXCEPTION 'FAIL: R96-REV-07 short webhook secret (<32 chars) accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    PERFORM public.set_push_webhook_config('https://example.invalid/functions/v1/send-notifications', repeat('s', 32));
    IF (SELECT count(*) FROM public.push_webhook_config) <> 1
       OR NOT EXISTS (
           SELECT 1
           FROM public.push_webhook_config
           WHERE id = true
             AND url = 'https://example.invalid/functions/v1/send-notifications'
             AND secret = repeat('s', 32)
       ) THEN
        RAISE EXCEPTION 'FAIL: R96-REV-07 set_push_webhook_config did not persist singleton row';
    END IF;

    -- Calling invoke_send_notifications_webhook() with config present must never raise.
    PERFORM public.invoke_send_notifications_webhook();

    -- Updating singleton row with NULL secret (for Vault-backed secret) keeps 1 row and clears secret.
    PERFORM public.set_push_webhook_config('https://updated.example.invalid/functions/v1/send-notifications', NULL);
    IF (SELECT count(*) FROM public.push_webhook_config) <> 1
       OR NOT EXISTS (
           SELECT 1
           FROM public.push_webhook_config
           WHERE id = true
             AND url = 'https://updated.example.invalid/functions/v1/send-notifications'
             AND secret IS NULL
       ) THEN
        RAISE EXCEPTION 'FAIL: R96-REV-07 set_push_webhook_config update with NULL secret failed';
    END IF;

    IF has_table_privilege('service_role', 'public.push_webhook_config', 'SELECT')
       OR has_function_privilege('service_role', 'public.set_push_webhook_config(text,text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R96-REV-07 service_role still has privilege on push_webhook_config or set_push_webhook_config';
    END IF;

    DELETE FROM public.push_webhook_config;
    PERFORM public.invoke_send_notifications_webhook();
END $$;

-- R96-03: Pending-deletion user A cannot read, upsert, or delete push_subscriptions.
SELECT set_config('request.jwt.claim.sub', :'test_user_id'::text, true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id'::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.push_subscriptions) THEN
        RAISE EXCEPTION 'FAIL: R96 pending user could read push_subscriptions';
    END IF;

    BEGIN
        PERFORM public.upsert_push_subscription(
            'https://push.example.test/r96/pending-a',
            repeat('P', 65),
            repeat('A', 22),
            'web',
            'Blocked'
        );
        RAISE EXCEPTION 'FAIL: R96 pending user executed upsert_push_subscription';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    BEGIN
        PERFORM public.delete_push_subscription(NULL, current_setting('chronoledger.r96_a_sub_id')::uuid);
        RAISE EXCEPTION 'FAIL: R96 pending user deleted push_subscriptions';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

-- R96-04: anon cannot read push_subscriptions or execute any R96 RPC.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM 1 FROM public.push_subscriptions LIMIT 1;
        RAISE EXCEPTION 'FAIL: R96 anon read push_subscriptions';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.upsert_push_subscription('https://push.example.test/r96/anon', repeat('P', 65), repeat('A', 22));
        RAISE EXCEPTION 'FAIL: R96 anon executed upsert_push_subscription';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.delete_push_subscription('https://push.example.test/r96/anon', NULL);
        RAISE EXCEPTION 'FAIL: R96 anon executed delete_push_subscription';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM * FROM public.claim_pending_push_notifications(10);
        RAISE EXCEPTION 'FAIL: R96 anon executed claim_pending_push_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.complete_push_notification_delivery(gen_random_uuid(), 'SENT');
        RAISE EXCEPTION 'FAIL: R96 anon executed complete_push_notification_delivery';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM 1 FROM public.push_webhook_config LIMIT 1;
        RAISE EXCEPTION 'FAIL: R96 anon read push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.push_webhook_config(id, url, secret)
        VALUES (true, 'https://example.invalid/functions/v1/send-notifications', repeat('s', 32));
        RAISE EXCEPTION 'FAIL: R96 anon inserted push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.set_push_webhook_config('https://example.invalid/functions/v1/send-notifications', repeat('s', 32));
        RAISE EXCEPTION 'FAIL: R96 anon executed set_push_webhook_config';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R96 push_subscriptions RLS, upsert/delete RPCs, delivery queue RPCs, webhook trigger, pending-deletion, purge and anon checks

-- R102: user_expense_presets CRUD/owner isolation, CHECK constraints, 20-item limit trigger,
-- ON DELETE SET NULL on games, pending-deletion block, account purge linkage, and anon ACL.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_temp_game_id UUID;
    v_a_preset_id UUID;
BEGIN
    INSERT INTO public.games(name, default_icon_url, status)
    VALUES ('R102 temp game ' || v_user_a::text, '/assets/games/r102.webp', 'APPROVED')
    RETURNING id INTO v_temp_game_id;

    INSERT INTO public.user_expense_presets(user_id, title, category, game_id, original_price, payment_method, point_platform, deduct_from_asset)
    VALUES (v_user_a, 'R102 User A Preset', '게임', v_temp_game_id, 119000, 'WALLET', 'GOOGLE_PLAY', true)
    RETURNING id INTO v_a_preset_id;

    PERFORM set_config('chronoledger.r102_temp_game_id', v_temp_game_id::text, true);
    PERFORM set_config('chronoledger.r102_a_preset_id', v_a_preset_id::text, true);
END $$;

-- R102-01: User B owner isolation, CHECK constraints, CRUD, and 20-preset limit trigger.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user_b UUID := auth.uid();
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_a_preset_id UUID := current_setting('chronoledger.r102_a_preset_id')::uuid;
    v_temp_game_id UUID := current_setting('chronoledger.r102_temp_game_id')::uuid;
    v_game_preset_id UUID;
    v_last_preset_id UUID;
    v_idx INTEGER;
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_expense_presets WHERE id = v_a_preset_id) THEN
        RAISE EXCEPTION 'FAIL: R102 RLS exposed another user expense preset';
    END IF;

    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price)
        VALUES (v_user_a, 'R102 cross user insert', 5900);
        RAISE EXCEPTION 'FAIL: R102 user B inserted preset for user A';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    UPDATE public.user_expense_presets SET title = 'tamper' WHERE id = v_a_preset_id;
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R102 user B updated user A preset';
    END IF;

    DELETE FROM public.user_expense_presets WHERE id = v_a_preset_id;
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R102 user B deleted user A preset';
    END IF;

    -- CHECK constraints
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price) VALUES (v_user_b, '   ', 1000);
        RAISE EXCEPTION 'FAIL: R102 blank title accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price) VALUES (v_user_b, '음수 금액', -1);
        RAISE EXCEPTION 'FAIL: R102 negative original_price accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, category, original_price) VALUES (v_user_b, '불가 카테고리', '정기 구독', 5900);
        RAISE EXCEPTION 'FAIL: R102 invalid category accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price, payment_method) VALUES (v_user_b, '불가 결제수단', 5900, 'GOOGLE_PLAY');
        RAISE EXCEPTION 'FAIL: R102 invalid payment_method accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price, point_platform) VALUES (v_user_b, '불가 플랫폼', 5900, 'NAVER_PAY');
        RAISE EXCEPTION 'FAIL: R102 invalid point_platform accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- Insert game-linked preset (1 of 20) and update it.
    INSERT INTO public.user_expense_presets(user_id, title, category, game_id, original_price, payment_method, point_platform, deduct_from_asset, sort_order)
    VALUES (v_user_b, '월정액', '게임', v_temp_game_id, 5900, 'WALLET', 'GOOGLE_PLAY', true, 1)
    RETURNING id INTO v_game_preset_id;
    PERFORM set_config('chronoledger.r102_b_game_preset_id', v_game_preset_id::text, true);

    UPDATE public.user_expense_presets
    SET title = '월정액(수정)', original_price = 6000, updated_at = NOW()
    WHERE id = v_game_preset_id;
    IF NOT EXISTS (SELECT 1 FROM public.user_expense_presets WHERE id = v_game_preset_id AND title = '월정액(수정)' AND original_price = 6000) THEN
        RAISE EXCEPTION 'FAIL: R102 user B update on own preset did not persist';
    END IF;

    -- Insert remaining 19 common presets (total 20).
    FOR v_idx IN 2..20 LOOP
        INSERT INTO public.user_expense_presets(user_id, title, category, game_id, original_price, payment_method, point_platform, deduct_from_asset, sort_order)
        VALUES (v_user_b, 'R102 프리셋 #' || v_idx, '기타', NULL, v_idx * 1000, 'NAVER_PAY', NULL, false, v_idx)
        RETURNING id INTO v_last_preset_id;
    END LOOP;

    -- 21st preset must be rejected with check_violation (23514).
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price)
        VALUES (v_user_b, 'R102 21번째 초과', 1000);
        RAISE EXCEPTION 'FAIL: R102 21st expense preset was accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%최대 20개%' THEN RAISE; END IF;
    END;

    -- After deleting one preset, inserting a new one succeeds again.
    DELETE FROM public.user_expense_presets WHERE id = v_last_preset_id;
    INSERT INTO public.user_expense_presets(user_id, title, original_price)
    VALUES (v_user_b, 'R102 삭제 후 재등록', 9900);
END $$;
RESET ROLE;

-- R102-02: Deleting linked game sets preset.game_id to NULL; verify purge linkage and triggers.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_temp_game_id UUID := current_setting('chronoledger.r102_temp_game_id')::uuid;
    v_b_game_preset_id UUID := current_setting('chronoledger.r102_b_game_preset_id')::uuid;
    v_purge_def TEXT := pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure);
BEGIN
    DELETE FROM public.games WHERE id = v_temp_game_id;
    IF NOT EXISTS (
        SELECT 1 FROM public.user_expense_presets WHERE id = v_b_game_preset_id AND game_id IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R102 deleting linked game did not set user_expense_presets.game_id to NULL';
    END IF;

    IF position('public.user_expense_presets' IN v_purge_def) = 0 THEN
        RAISE EXCEPTION 'FAIL: R102 account purge function missing user_expense_presets cleanup';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_user_expense_presets')
       OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_enforce_user_expense_presets_limit') THEN
        RAISE EXCEPTION 'FAIL: R102 required triggers missing';
    END IF;
END $$;

-- R102-03: Pending-deletion user A cannot read, insert, update, or delete user_expense_presets.
SELECT set_config('request.jwt.claim.sub', :'test_user_id'::text, true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id'::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_expense_presets) THEN
        RAISE EXCEPTION 'FAIL: R102 pending user could read user_expense_presets';
    END IF;

    UPDATE public.user_expense_presets SET title = 'blocked' WHERE user_id = auth.uid();
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R102 pending user updated user_expense_presets';
    END IF;

    DELETE FROM public.user_expense_presets WHERE user_id = auth.uid();
    IF FOUND THEN
        RAISE EXCEPTION 'FAIL: R102 pending user deleted user_expense_presets';
    END IF;

    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price)
        VALUES (auth.uid(), 'blocked insert', 1000);
        RAISE EXCEPTION 'FAIL: R102 pending user inserted user_expense_presets';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    WHEN raise_exception THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

-- R102-04: anon cannot read or insert user_expense_presets.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM 1 FROM public.user_expense_presets LIMIT 1;
        RAISE EXCEPTION 'FAIL: R102 anon read user_expense_presets';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.user_expense_presets(user_id, title, original_price)
        VALUES (current_setting('chronoledger.other_user_id')::uuid, 'anon', 1000);
        RAISE EXCEPTION 'FAIL: R102 anon inserted user_expense_presets';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R102 user_expense_presets RLS, CHECKs, 20-item limit trigger, game SET NULL, pending-deletion, purge and anon checks

-- R106: delete_notifications SECURITY DEFINER RPC (selective/all hard delete, cross-user isolation,
-- direct DELETE denial, pending-deletion block, and anon ACL).
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_a_nt_id UUID;
    v_b_nt_1 UUID;
    v_b_nt_2 UUID;
    v_b_nt_3 UUID;
BEGIN
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_a, 'FAVORITE_START', 'R106 User A notif', 'keep a', '/dashboard')
    RETURNING id INTO v_a_nt_id;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'FAVORITE_START', 'R106 User B notif 1', 'body 1', '/dashboard')
    RETURNING id INTO v_b_nt_1;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'EXPENSE_D1', 'R106 User B notif 2', 'body 2', '/dashboard/expenses')
    RETURNING id INTO v_b_nt_2;

    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_b, 'REQUEST_APPROVED', 'R106 User B notif 3', 'body 3', '/dashboard/games')
    RETURNING id INTO v_b_nt_3;

    PERFORM set_config('chronoledger.r106_a_nt_id', v_a_nt_id::text, true);
    PERFORM set_config('chronoledger.r106_b_nt_1', v_b_nt_1::text, true);
    PERFORM set_config('chronoledger.r106_b_nt_2', v_b_nt_2::text, true);
    PERFORM set_config('chronoledger.r106_b_nt_3', v_b_nt_3::text, true);
END $$;

-- R106-01: User B cannot directly DELETE public.notifications, can selectively delete own rows (ignoring user A's ID),
-- and can delete all own notifications via delete_notifications(NULL).
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_a_nt_id UUID := current_setting('chronoledger.r106_a_nt_id')::uuid;
    v_b_nt_1 UUID := current_setting('chronoledger.r106_b_nt_1')::uuid;
    v_b_nt_2 UUID := current_setting('chronoledger.r106_b_nt_2')::uuid;
    v_b_nt_3 UUID := current_setting('chronoledger.r106_b_nt_3')::uuid;
    v_before_count INTEGER;
    v_deleted INTEGER;
BEGIN
    -- Direct DELETE on public.notifications must remain revoked.
    BEGIN
        DELETE FROM public.notifications WHERE id = v_b_nt_1;
        RAISE EXCEPTION 'FAIL: R106 direct DELETE on public.notifications succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    SELECT count(*) INTO v_before_count FROM public.notifications;
    IF v_before_count < 3 THEN
        RAISE EXCEPTION 'FAIL: R106 expected at least 3 notifications for user B, got %', v_before_count;
    END IF;

    -- Empty array deletes 0 rows.
    v_deleted := public.delete_notifications('{}'::uuid[]);
    IF v_deleted <> 0 THEN
        RAISE EXCEPTION 'FAIL: R106 empty array delete expected 0, got %', v_deleted;
    END IF;

    -- Selective delete with mixed own + other user's notification ID deletes only own matching row.
    v_deleted := public.delete_notifications(ARRAY[v_b_nt_1, v_a_nt_id]);
    IF v_deleted <> 1
       OR EXISTS (SELECT 1 FROM public.notifications WHERE id = v_b_nt_1)
       OR NOT EXISTS (SELECT 1 FROM public.notifications WHERE id = v_b_nt_2)
       OR NOT EXISTS (SELECT 1 FROM public.notifications WHERE id = v_b_nt_3) THEN
        RAISE EXCEPTION 'FAIL: R106 selective delete unexpected result (deleted=%)', v_deleted;
    END IF;

    -- Delete all own notifications (p_notification_ids = NULL) removes all remaining rows for user B.
    v_deleted := public.delete_notifications(NULL);
    IF v_deleted <> (v_before_count - 1) OR EXISTS (SELECT 1 FROM public.notifications) THEN
        RAISE EXCEPTION 'FAIL: R106 delete-all expected %, got %', (v_before_count - 1), v_deleted;
    END IF;

    -- Calling delete-all again when empty returns 0.
    v_deleted := public.delete_notifications(NULL);
    IF v_deleted <> 0 THEN
        RAISE EXCEPTION 'FAIL: R106 second delete-all expected 0, got %', v_deleted;
    END IF;
END $$;
RESET ROLE;

-- R106-02: Verify user A's notification survived user B's selective (mixed-ID) and delete-all calls.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_a_nt_id UUID := current_setting('chronoledger.r106_a_nt_id')::uuid;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE id = v_a_nt_id) THEN
        RAISE EXCEPTION 'FAIL: R106 user B delete_notifications removed user A notification';
    END IF;
END $$;

-- R106-03: Pending-deletion user A cannot execute delete_notifications.
SELECT set_config('request.jwt.claim.sub', :'test_user_id'::text, true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', :'test_user_id'::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_a_nt_id UUID := current_setting('chronoledger.r106_a_nt_id')::uuid;
BEGIN
    BEGIN
        PERFORM public.delete_notifications(ARRAY[v_a_nt_id]);
        RAISE EXCEPTION 'FAIL: R106 pending user executed selective delete_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.delete_notifications(NULL);
        RAISE EXCEPTION 'FAIL: R106 pending user executed delete-all delete_notifications';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R106-04: anon cannot execute delete_notifications.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
SET LOCAL ROLE anon;
DO $$
DECLARE
    v_a_nt_id UUID := current_setting('chronoledger.r106_a_nt_id')::uuid;
BEGIN
    BEGIN
        PERFORM public.delete_notifications(NULL);
        RAISE EXCEPTION 'FAIL: R106 anon executed delete_notifications(NULL)';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.delete_notifications(ARRAY[v_a_nt_id]);
        RAISE EXCEPTION 'FAIL: R106 anon executed delete_notifications(ARRAY)';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R106 delete_notifications RPC selective/all delete, cross-user isolation, direct DELETE denial, pending-deletion and anon checks

-- R107B-01: EXPENSE_DUE_TODAY daily summary notification (N>=1 summary 1 row, N=0 none, excludes overdue/confirmed/cancelled,
-- no amount/title/memo leak, same-day dedupe, next-day new row, missing settings defaults true, opt-out & pending-deletion excluded).
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_e1 UUID;
    v_e2 UUID;
    v_e3 UUID;
    v_e_overdue UUID;
    v_e_confirmed UUID;
    v_e_cancelled UUID;
    v_e_a UUID;
    v_inserted INTEGER;
    v_claimed_count INTEGER;
    v_nt public.notifications%ROWTYPE;
BEGIN
    -- Clear prior notifications/settings for user B so R107B assertions are isolated.
    DELETE FROM public.notifications WHERE user_id IN (v_user_a, v_user_b) AND kind = 'EXPENSE_DUE_TODAY';
    DELETE FROM public.notification_settings WHERE user_id = v_user_b;

    -- B-1 (N=0): no today PLANNED expenses -> no EXPENSE_DUE_TODAY created.
    DELETE FROM public.expenses WHERE user_id = v_user_b AND status = 'PLANNED' AND target_date = v_today;
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today
    ) THEN
        RAISE EXCEPTION 'FAIL: R107B generated EXPENSE_DUE_TODAY when user B had 0 due-today PLANNED expenses';
    END IF;

    -- Seed 2 due-today PLANNED expenses (with sensitive title/amount/memo), plus overdue, confirmed, cancelled, and pending user A.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R107B 비밀 지출 항목A 88000원', '게임', 'PLANNED', v_today, 88000, 88000, 'R107B 비밀 메모 A')
    RETURNING id INTO v_e1;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R107B 비밀 지출 항목B 12000원', '정기 구독', 'PLANNED', v_today, 12000, 12000, 'R107B 비밀 메모 B')
    RETURNING id INTO v_e2;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R107B 연체 예정', '게임', 'PLANNED', v_today - 1, 5000, 5000, 'overdue')
    RETURNING id INTO v_e_overdue;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_b, 'R107B 오늘 확정', '게임', 'CONFIRMED', v_today, 5000, 5000, 'confirmed')
    RETURNING id INTO v_e_confirmed;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, cancellation_kind, memo)
    VALUES (v_user_b, 'R107B 오늘 취소', '게임', 'CANCELLED', v_today, 5000, 5000, 'PLANNED_CANCEL', 'cancelled')
    RETURNING id INTO v_e_cancelled;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES (v_user_a, 'R107B 대기 사용자 지출', '게임', 'PLANNED', v_today, 15000, 15000, 'pending a')
    RETURNING id INTO v_e_a;

    -- B-1, B-3 (missing settings defaults true, pending-deletion user A excluded), B-4 (privacy & link_path).
    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted < 1 THEN
        RAISE EXCEPTION 'FAIL: R107B first enqueue expected >= 1 row, got %', v_inserted;
    END IF;

    SELECT * INTO v_nt
    FROM public.notifications
    WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today;
    IF NOT FOUND
       OR v_nt.source_id <> v_user_b
       OR v_nt.title <> '오늘 결제 예정 2건'
       OR v_nt.body <> '오늘 결제 예정인 지출을 지출 관리에서 확인하세요.'
       OR v_nt.link_path <> '/dashboard/expenses'
       OR v_nt.link_path !~ '^/' OR v_nt.link_path ~ '^//'
       OR position('88000' IN v_nt.title || v_nt.body) > 0
       OR position('12000' IN v_nt.title || v_nt.body) > 0
       OR position('R107B 비밀' IN v_nt.title || v_nt.body) > 0 THEN
        RAISE EXCEPTION 'FAIL: R107B EXPENSE_DUE_TODAY notification missing, malformed, or leaked sensitive data (title=%, body=%)',
            v_nt.title, v_nt.body;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_a AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today
    ) THEN
        RAISE EXCEPTION 'FAIL: R107B generated EXPENSE_DUE_TODAY for pending-deletion user A';
    END IF;

    -- B-2 (same-day dedupe): adding a 3rd PLANNED row and re-running keeps the original 1 row unchanged.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_user_b, 'R107B 추가 지출 3', '기타', 'PLANNED', v_today, 3000, 3000)
    RETURNING id INTO v_e3;

    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted <> 0
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today) <> 1
       OR (SELECT title FROM public.notifications WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today) <> '오늘 결제 예정 2건' THEN
        RAISE EXCEPTION 'FAIL: R107B same-day repeat enqueue was not deduplicated (inserted=%)', v_inserted;
    END IF;

    -- B-2 (next day creates a new row): shift previous row to v_today - 1, then enqueue inserts a fresh row for v_today.
    UPDATE public.notifications
    SET scheduled_for = v_today - 1
    WHERE id = v_nt.id;

    v_inserted := public.enqueue_daily_notifications();
    IF v_inserted <> 1
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY') <> 2
       OR (SELECT title FROM public.notifications WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today) <> '오늘 결제 예정 3건' THEN
        RAISE EXCEPTION 'FAIL: R107B next-day enqueue did not create a new summary row (inserted=%)', v_inserted;
    END IF;

    -- B-3 (opt-out): expense_due_today = false prevents EXPENSE_DUE_TODAY generation.
    DELETE FROM public.notifications WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY';
    INSERT INTO public.notification_settings(user_id, expense_due_today)
    VALUES (v_user_b, false)
    ON CONFLICT (user_id) DO UPDATE SET expense_due_today = false, updated_at = NOW();

    v_inserted := public.enqueue_daily_notifications();
    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today
    ) THEN
        RAISE EXCEPTION 'FAIL: R107B generated EXPENSE_DUE_TODAY despite expense_due_today = false';
    END IF;

    -- R107B-02 (B-5): Push queue handling for EXPENSE_DUE_TODAY (unsubscribed -> SKIPPED, subscribed + push_enabled -> SENT).
    UPDATE public.notifications SET push_status = 'SKIPPED', pushed_at = NOW() WHERE push_status = 'PENDING';
    UPDATE public.notification_settings
    SET expense_due_today = true, push_enabled = false, updated_at = NOW()
    WHERE user_id = v_user_b;
    DELETE FROM public.push_subscriptions WHERE user_id = v_user_b;

    PERFORM public.enqueue_daily_notifications();
    SELECT * INTO v_nt
    FROM public.notifications
    WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'FAIL: R107B failed to re-enqueue EXPENSE_DUE_TODAY after re-enabling setting';
    END IF;

    SELECT count(*) INTO v_claimed_count FROM public.claim_pending_push_notifications(50);
    IF v_claimed_count <> 0
       OR (SELECT push_status FROM public.notifications WHERE id = v_nt.id) <> 'SKIPPED' THEN
        RAISE EXCEPTION 'FAIL: R107B unsubscribed/disabled EXPENSE_DUE_TODAY was not marked SKIPPED (claimed=%)', v_claimed_count;
    END IF;

    -- Subscribed + push_enabled=true -> claimed and completed as SENT.
    DELETE FROM public.notifications WHERE id = v_nt.id;
    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label, created_at)
    VALUES (v_user_b, 'https://push.example.test/r107b/user-b', repeat('P', 65), repeat('A', 22), 'web', 'Chrome · R107B', NOW() - INTERVAL '1 minute');
    UPDATE public.notification_settings SET push_enabled = true, updated_at = NOW() WHERE user_id = v_user_b;

    PERFORM public.enqueue_daily_notifications();
    SELECT * INTO v_nt
    FROM public.notifications
    WHERE user_id = v_user_b AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today;

    SELECT count(*) INTO v_claimed_count
    FROM public.claim_pending_push_notifications(50)
    WHERE notification_id = v_nt.id AND kind = 'EXPENSE_DUE_TODAY';
    IF v_claimed_count <> 1 THEN
        RAISE EXCEPTION 'FAIL: R107B subscribed EXPENSE_DUE_TODAY was not claimed for push delivery (claimed=%)', v_claimed_count;
    END IF;

    PERFORM public.complete_push_notification_delivery(v_nt.id, 'SENT', '{}'::TEXT[], ARRAY['https://push.example.test/r107b/user-b']::TEXT[]);
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications WHERE id = v_nt.id AND push_status = 'SENT' AND pushed_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R107B subscribed EXPENSE_DUE_TODAY did not transition to SENT';
    END IF;

    -- Clean up R107B fixture rows so subsequent test blocks remain unaffected.
    DELETE FROM public.notifications WHERE id = v_nt.id;
    DELETE FROM public.push_subscriptions WHERE user_id = v_user_b AND endpoint = 'https://push.example.test/r107b/user-b';
    DELETE FROM public.expenses WHERE id IN (v_e1, v_e2, v_e3, v_e_overdue, v_e_confirmed, v_e_cancelled, v_e_a);
END $$;
\echo PASS: R107B EXPENSE_DUE_TODAY daily summary, privacy, dedupe, opt-out, pending-deletion, and push SKIPPED/SENT checks

-- R118A-01: EXPENSE_D1 is one summary row per user and payment date (title '내일 결제 예정 N건', source_id = user_id),
-- N=0 none, CONFIRMED/CANCELLED/other dates excluded, no per-expense rows, no amount/title/memo leak, same-day rerun keeps N,
-- next payment date gets a new row, missing settings defaults true, planned_expense_d1=false and pending-deletion excluded.
-- Uses a dedicated user C so earlier R39/R107B fixtures do not affect N.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_c UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_nt public.notifications%ROWTYPE;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user_c, 'authenticated', 'authenticated', 'r118a-' || replace(v_user_c::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    DELETE FROM public.notification_settings WHERE user_id = v_user_c;

    -- N=0: no PLANNED expense tomorrow -> no EXPENSE_D1 row.
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') THEN
        RAISE EXCEPTION 'FAIL: R118A generated EXPENSE_D1 for user with 0 PLANNED expenses tomorrow';
    END IF;

    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, memo)
    VALUES
        (v_user_c, 'R118A 비밀 항목1 77000원', '게임', 'PLANNED', v_tomorrow, 77000, 77000, 'R118A 비밀 메모1'),
        (v_user_c, 'R118A 비밀 항목2', '정기 구독', 'PLANNED', v_tomorrow, 12000, 12000, 'R118A 비밀 메모2'),
        (v_user_c, 'R118A 비밀 항목3', '기타', 'PLANNED', v_tomorrow, 3000, 3000, NULL),
        (v_user_c, 'R118A 내일 확정', '게임', 'CONFIRMED', v_tomorrow, 5000, 5000, NULL),
        (v_user_c, 'R118A 모레 예정', '게임', 'PLANNED', v_tomorrow + 1, 5000, 5000, NULL),
        (v_user_c, 'R118A 오늘 예정', '게임', 'PLANNED', v_today, 5000, 5000, NULL);
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, cancellation_kind, memo)
    VALUES (v_user_c, 'R118A 내일 취소', '게임', 'CANCELLED', v_tomorrow, 5000, 5000, 'PLANNED_CANCEL', NULL);
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_user_a, 'R118A 대기 사용자 내일 예정', '게임', 'PLANNED', v_tomorrow, 4000, 4000);

    PERFORM public.enqueue_daily_notifications();
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R118A expected exactly 1 EXPENSE_D1 summary row for user C, got %',
            (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1');
    END IF;
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1';
    IF v_nt.title <> '내일 결제 예정 3건'
       OR v_nt.body <> '내일 결제 예정인 지출을 지출 관리에서 확인하세요.'
       OR v_nt.source_id IS DISTINCT FROM v_user_c
       OR v_nt.scheduled_for IS DISTINCT FROM v_tomorrow
       OR v_nt.link_path <> '/dashboard/expenses'
       OR position('R118A' IN v_nt.title || v_nt.body) > 0
       OR position('77000' IN v_nt.title || v_nt.body) > 0
       OR position('77,000' IN v_nt.title || v_nt.body) > 0
       OR position('메모' IN v_nt.title || v_nt.body) > 0 THEN
        RAISE EXCEPTION 'FAIL: R118A EXPENSE_D1 summary malformed or leaked sensitive data (title=%, body=%, source=%, date=%)',
            v_nt.title, v_nt.body, v_nt.source_id, v_nt.scheduled_for;
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.notifications n
        JOIN public.expenses e ON e.id = n.source_id
        WHERE n.user_id = v_user_c AND n.kind = 'EXPENSE_D1'
    ) THEN
        RAISE EXCEPTION 'FAIL: R118A still generated a per-expense EXPENSE_D1 row';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_a AND kind = 'EXPENSE_D1' AND scheduled_for = v_tomorrow
    ) THEN
        RAISE EXCEPTION 'FAIL: R118A generated EXPENSE_D1 for pending-deletion user A';
    END IF;

    -- Same-day rerun after adding a 4th PLANNED row: still 1 row, title unchanged.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_user_c, 'R118A 비밀 항목4', '기타', 'PLANNED', v_tomorrow, 1000, 1000);
    PERFORM public.enqueue_daily_notifications();
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') <> 1
       OR (SELECT title FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') <> '내일 결제 예정 3건' THEN
        RAISE EXCEPTION 'FAIL: R118A same-day rerun was not deduplicated or changed N';
    END IF;

    -- Next payment date: shift the existing row to an earlier date, rerun creates a fresh row with the current N.
    UPDATE public.notifications SET scheduled_for = v_today WHERE id = v_nt.id;
    PERFORM public.enqueue_daily_notifications();
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') <> 2
       OR (SELECT title FROM public.notifications
           WHERE user_id = v_user_c AND kind = 'EXPENSE_D1' AND scheduled_for = v_tomorrow) <> '내일 결제 예정 4건' THEN
        RAISE EXCEPTION 'FAIL: R118A next payment date did not create a new summary row';
    END IF;

    -- Opt-out: planned_expense_d1 = false -> no row. Default (no settings row) was covered above.
    DELETE FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1';
    INSERT INTO public.notification_settings(user_id, planned_expense_d1)
    VALUES (v_user_c, false)
    ON CONFLICT (user_id) DO UPDATE SET planned_expense_d1 = false, updated_at = NOW();
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_c AND kind = 'EXPENSE_D1') THEN
        RAISE EXCEPTION 'FAIL: R118A generated EXPENSE_D1 despite planned_expense_d1 = false';
    END IF;

    -- Clean up user C and the pending-user fixture so later blocks are unaffected.
    DELETE FROM public.notifications WHERE user_id = v_user_c;
    DELETE FROM public.notification_settings WHERE user_id = v_user_c;
    DELETE FROM public.expenses WHERE user_id = v_user_c;
    DELETE FROM public.expenses WHERE user_id = v_user_a AND title = 'R118A 대기 사용자 내일 예정';
    DELETE FROM auth.users WHERE id = v_user_c;
END $$;
\echo PASS: R118A EXPENSE_D1 per-user payment-date summary, privacy, dedupe, next-date, opt-out, and pending-deletion checks

-- R145A-01: FAVORITE_START / FAVORITE_END_D1 are one summary row per user, date and kind ('오늘 시작하는 관심 일정 N건' /
-- '내일 종료되는 관심 일정 N건', source_id = user_id). N=0 none, N=1 keeps the old body, N>=2 body is
-- '<first title by title asc> 외 (N-1)건이 …', non-favourite and other-date schedules excluded, memo never leaked,
-- same-day rerun keeps N, missing settings defaults true, toggle off and pending-deletion excluded.
-- Uses a dedicated user C so earlier R35/R39 fixtures do not affect N.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_user_c UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_s1 UUID;
    v_s2 UUID;
    v_s3 UUID;
    v_end1 UUID;
    v_far UUID;
    v_not_fav UUID;
    v_nt public.notifications%ROWTYPE;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user_c, 'authenticated', 'authenticated', 'r145a-' || replace(v_user_c::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    DELETE FROM public.notification_settings WHERE user_id = v_user_c;

    -- N=0: no favourite schedule -> no FAVORITE_* row.
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_c AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1')) THEN
        RAISE EXCEPTION 'FAIL: R145A generated FAVORITE_* for user with 0 favourite schedules';
    END IF;

    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 나 시작', 'PICKUP', v_today, v_today + 5, 'R145A 비밀 메모1') RETURNING id INTO v_s1;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 가 시작', 'VERSION', v_today, v_today + 20, 'R145A 비밀 메모2') RETURNING id INTO v_s2;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 다 시작', 'CONTENTS', v_today, v_today + 2, NULL) RETURNING id INTO v_s3;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 내일 종료', 'PICKUP', v_today - 3, v_tomorrow, 'R145A 비밀 메모3') RETURNING id INTO v_end1;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 먼 일정', 'PICKUP', v_today + 3, v_today + 6, NULL) RETURNING id INTO v_far;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R145A 비관심 시작', 'PICKUP', v_today, v_tomorrow, NULL) RETURNING id INTO v_not_fav;

    INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
    VALUES (v_user_c, v_s1), (v_user_c, v_s2), (v_user_c, v_s3), (v_user_c, v_end1), (v_user_c, v_far);

    PERFORM public.enqueue_daily_notifications();

    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_START') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R145A expected exactly 1 FAVORITE_START summary row for user C, got %',
            (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_START');
    END IF;
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_START';
    IF v_nt.title <> '오늘 시작하는 관심 일정 3건'
       OR v_nt.body <> 'R145A 가 시작 외 2건이 오늘 시작합니다.'
       OR v_nt.source_id IS DISTINCT FROM v_user_c
       OR v_nt.scheduled_for IS DISTINCT FROM v_today
       OR v_nt.link_path <> '/dashboard?date=' || to_char(v_today, 'YYYY-MM-DD')
       OR position('메모' IN v_nt.title || v_nt.body) > 0 THEN
        RAISE EXCEPTION 'FAIL: R145A FAVORITE_START summary malformed (title=%, body=%, source=%, date=%)',
            v_nt.title, v_nt.body, v_nt.source_id, v_nt.scheduled_for;
    END IF;

    -- N=1 keeps the old body; only the title becomes the count form.
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_END_D1') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R145A expected exactly 1 FAVORITE_END_D1 summary row for user C';
    END IF;
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_END_D1';
    IF v_nt.title <> '내일 종료되는 관심 일정 1건'
       OR v_nt.body <> 'R145A 내일 종료 일정이 내일 종료합니다.'
       OR v_nt.source_id IS DISTINCT FROM v_user_c
       OR v_nt.scheduled_for IS DISTINCT FROM v_tomorrow
       OR v_nt.link_path <> '/dashboard?date=' || to_char(v_tomorrow, 'YYYY-MM-DD') THEN
        RAISE EXCEPTION 'FAIL: R145A FAVORITE_END_D1 single summary malformed (title=%, body=%)', v_nt.title, v_nt.body;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_c AND source_id IN (v_s1, v_s2, v_s3, v_end1, v_far, v_not_fav)
    ) THEN
        RAISE EXCEPTION 'FAIL: R145A still generated a per-schedule FAVORITE_* row';
    END IF;

    -- Same-day rerun after favouriting a 4th schedule starting today: still 1 row, title unchanged.
    INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_user_c, v_not_fav);
    PERFORM public.enqueue_daily_notifications();
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_START') <> 1
       OR (SELECT title FROM public.notifications WHERE user_id = v_user_c AND kind = 'FAVORITE_START') <> '오늘 시작하는 관심 일정 3건' THEN
        RAISE EXCEPTION 'FAIL: R145A same-day rerun was not deduplicated or changed N';
    END IF;

    -- Pending-deletion user A favouriting the same schedules gets nothing.
    INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
    VALUES (v_user_a, v_s1), (v_user_a, v_end1)
    ON CONFLICT DO NOTHING;
    DELETE FROM public.notifications WHERE user_id = v_user_a AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1') AND scheduled_for IN (v_today, v_tomorrow);
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (
        SELECT 1 FROM public.notifications
        WHERE user_id = v_user_a AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1') AND scheduled_for IN (v_today, v_tomorrow)
    ) THEN
        RAISE EXCEPTION 'FAIL: R145A generated FAVORITE_* for pending-deletion user A';
    END IF;

    -- Opt-out: both toggles false -> no rows. Default (no settings row) was covered above.
    DELETE FROM public.notifications WHERE user_id = v_user_c AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1');
    INSERT INTO public.notification_settings(user_id, favorite_schedule_start, favorite_schedule_end_d1)
    VALUES (v_user_c, false, false)
    ON CONFLICT (user_id) DO UPDATE SET favorite_schedule_start = false, favorite_schedule_end_d1 = false, updated_at = NOW();
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_c AND kind IN ('FAVORITE_START', 'FAVORITE_END_D1')) THEN
        RAISE EXCEPTION 'FAIL: R145A generated FAVORITE_* despite both toggles off';
    END IF;

    -- Clean up user C, the pending-user favourites and the schedules so later blocks are unaffected.
    DELETE FROM public.notifications WHERE user_id = v_user_c;
    DELETE FROM public.notification_settings WHERE user_id = v_user_c;
    DELETE FROM public.user_favorite_schedules WHERE schedule_id IN (v_s1, v_s2, v_s3, v_end1, v_far, v_not_fav);
    DELETE FROM public.game_schedules WHERE id IN (v_s1, v_s2, v_s3, v_end1, v_far, v_not_fav);
    DELETE FROM auth.users WHERE id = v_user_c;
END $$;
\echo PASS: R145A FAVORITE_START/FAVORITE_END_D1 per-user summary, single-item body, privacy, dedupe, opt-out, and pending-deletion checks

-- R152-01: FAVORITE_END_D1 skips single schedules (start_date = end_date); FAVORITE_START still covers them.
-- Also closes R145-XREV-001 (FAVORITE_START N=1 body, FAVORITE_END_D1 N=2 body) and R145-XREV-002 (the
-- representative title is ordered by the displayed btrim/fallback expression, so a blank title shown as
-- '관심 일정' does not jump ahead of '가 …' titles just because its raw value is whitespace).
-- Uses a dedicated user D so earlier fixtures do not affect N.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_user_d UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_single_today UUID;
    v_single_tomorrow UUID;
    v_end_ga UUID;
    v_end_na UUID;
    v_end_blank UUID;
    v_nt public.notifications%ROWTYPE;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user_d, 'authenticated', 'authenticated', 'r152-' || replace(v_user_d::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    DELETE FROM public.notification_settings WHERE user_id = v_user_d;

    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R152 오늘 단일', 'BROADCAST', v_today, v_today, 'R152 비밀 메모1') RETURNING id INTO v_single_today;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, 'R152 내일 단일', 'OTHER', v_tomorrow, v_tomorrow, NULL) RETURNING id INTO v_single_tomorrow;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, '나 R152 종료', 'PICKUP', v_today - 4, v_tomorrow, NULL) RETURNING id INTO v_end_na;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, '가 R152 종료', 'VERSION', v_today - 2, v_tomorrow, 'R152 비밀 메모2') RETURNING id INTO v_end_ga;

    INSERT INTO public.user_favorite_schedules(user_id, schedule_id)
    VALUES (v_user_d, v_single_today), (v_user_d, v_single_tomorrow), (v_user_d, v_end_na), (v_user_d, v_end_ga);

    PERFORM public.enqueue_daily_notifications();

    -- A single schedule starting today still gets the start notice (N=1 keeps the old body).
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_START';
    IF NOT FOUND
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_START') <> 1
       OR v_nt.title <> '오늘 시작하는 관심 일정 1건'
       OR v_nt.body <> 'R152 오늘 단일 일정이 오늘 시작합니다.'
       OR v_nt.scheduled_for IS DISTINCT FROM v_today THEN
        RAISE EXCEPTION 'FAIL: R152 FAVORITE_START N=1 for a single schedule malformed (title=%, body=%)', v_nt.title, v_nt.body;
    END IF;

    -- The single schedule ending tomorrow is left out: N=2, not 3 (N>=2 body).
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_END_D1';
    IF NOT FOUND
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_END_D1') <> 1
       OR v_nt.title <> '내일 종료되는 관심 일정 2건'
       OR v_nt.body <> '가 R152 종료 외 1건이 내일 종료합니다.'
       OR v_nt.scheduled_for IS DISTINCT FROM v_tomorrow
       OR position('메모' IN v_nt.title || v_nt.body) > 0 THEN
        RAISE EXCEPTION 'FAIL: R152 FAVORITE_END_D1 did not exclude the single schedule or N=2 body malformed (title=%, body=%)',
            v_nt.title, v_nt.body;
    END IF;

    -- R145-XREV-002: a whitespace-only title is displayed as '관심 일정' and must sort by that, after '가 …'.
    -- Titles start with Hangul so the expectation holds under any collation ('가' < '관' everywhere).
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
    VALUES (v_game_id, '   ', 'PICKUP', v_today - 1, v_tomorrow, NULL) RETURNING id INTO v_end_blank;
    INSERT INTO public.user_favorite_schedules(user_id, schedule_id) VALUES (v_user_d, v_end_blank);
    DELETE FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_END_D1';
    PERFORM public.enqueue_daily_notifications();
    SELECT * INTO v_nt FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_END_D1';
    IF NOT FOUND
       OR v_nt.title <> '내일 종료되는 관심 일정 3건'
       OR v_nt.body <> '가 R152 종료 외 2건이 내일 종료합니다.' THEN
        RAISE EXCEPTION 'FAIL: R152 representative title not ordered by displayed title (title=%, body=%)', v_nt.title, v_nt.body;
    END IF;

    -- Only single schedules end tomorrow -> no FAVORITE_END_D1 row at all.
    DELETE FROM public.user_favorite_schedules WHERE user_id = v_user_d AND schedule_id IN (v_end_ga, v_end_na, v_end_blank);
    DELETE FROM public.notifications WHERE user_id = v_user_d;
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_END_D1') THEN
        RAISE EXCEPTION 'FAIL: R152 generated FAVORITE_END_D1 for a user whose only ending favourite is a single schedule';
    END IF;
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_user_d AND kind = 'FAVORITE_START') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R152 single schedule lost its FAVORITE_START notice';
    END IF;

    DELETE FROM public.notifications WHERE user_id = v_user_d;
    DELETE FROM public.notification_settings WHERE user_id = v_user_d;
    DELETE FROM public.user_favorite_schedules WHERE schedule_id IN (v_single_today, v_single_tomorrow, v_end_ga, v_end_na, v_end_blank);
    DELETE FROM public.game_schedules WHERE id IN (v_single_today, v_single_tomorrow, v_end_ga, v_end_na, v_end_blank);
    DELETE FROM auth.users WHERE id = v_user_d;
END $$;
\echo PASS: R152 FAVORITE_END_D1 single-schedule exclusion, START N=1 / END N=2 bodies, and displayed-title ordering checks

-- R156-01: EXPENSE_D1 / EXPENSE_DUE_TODAY count a planned period on its end date, not on its start date (target_date).
DO $$
DECLARE
    v_user_d UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tomorrow DATE := v_today + 1;
    v_titles TEXT[];
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user_d, 'authenticated', 'authenticated', 'r156-' || replace(v_user_d::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

    -- Periods starting today / tomorrow (next version's pass and packages): no notice on the start day.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, start_date, end_date, original_price, final_amount)
    VALUES
        (v_user_d, 'R156 오늘 시작', '게임', 'PLANNED', v_today, v_today, v_today + 44, 5000, 5000),
        (v_user_d, 'R156 내일 시작', '게임', 'PLANNED', v_tomorrow, v_tomorrow, v_today + 45, 5000, 5000);
    PERFORM public.enqueue_daily_notifications();
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user_d AND kind IN ('EXPENSE_D1', 'EXPENSE_DUE_TODAY')) THEN
        RAISE EXCEPTION 'FAIL: R156 a planned period was announced on its start date';
    END IF;

    -- Ending today: 1 planned period + 1 single-day row + 1 row without a period; ending tomorrow: 1 period. Confirmed rows are ignored.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, start_date, end_date, original_price, final_amount)
    VALUES
        (v_user_d, 'R156 오늘 종료', '게임', 'PLANNED', v_today - 41, v_today - 41, v_today, 5000, 5000),
        (v_user_d, 'R156 오늘 하루', '게임', 'PLANNED', v_today, v_today, v_today, 5000, 5000),
        (v_user_d, 'R156 오늘 기간 없음', '기타', 'PLANNED', v_today, NULL, NULL, 5000, 5000),
        (v_user_d, 'R156 내일 종료', '게임', 'PLANNED', v_today - 41, v_today - 41, v_tomorrow, 5000, 5000),
        (v_user_d, 'R156 미리 확정', '게임', 'CONFIRMED', v_today - 13, v_today - 41, v_today, 5000, 5000),
        (v_user_d, 'R156 미리 확정 내일', '게임', 'CONFIRMED', v_today - 13, v_today - 41, v_tomorrow, 5000, 5000);
    PERFORM public.enqueue_daily_notifications();
    SELECT array_agg(title ORDER BY kind) INTO v_titles
    FROM public.notifications
    WHERE user_id = v_user_d AND kind IN ('EXPENSE_D1', 'EXPENSE_DUE_TODAY');
    IF v_titles IS DISTINCT FROM ARRAY['내일 결제 예정 1건', '오늘 결제 예정 3건'] THEN
        RAISE EXCEPTION 'FAIL: R156 payment notices do not follow the end date (titles=%)', v_titles;
    END IF;

    DELETE FROM public.notifications WHERE user_id = v_user_d;
    DELETE FROM public.expenses WHERE user_id = v_user_d;
    DELETE FROM auth.users WHERE id = v_user_d;
END $$;
\echo PASS: R156 EXPENSE_D1 / EXPENSE_DUE_TODAY count planned periods on their end date

-- User A's PENDING account deletion request (R13-07) is only needed up to R35; later blocks write as user A.
DELETE FROM public.account_deletion_requests WHERE user_id = :'test_user_id'::uuid AND status_token_hash = repeat('a', 64);

-- R64 classification option icons (spec §7 + R80 amendment):
-- admin CRUD/upsert/updated_at, non-admin & user_metadata spoof denial, anon write denial,
-- approved/non-approved read scope, SQLSTATE+message-level CHECK/trigger negatives,
-- reorder keep, option/axis removal cleanup, and game delete ON DELETE CASCADE.
UPDATE public.games
SET status = 'APPROVED'
WHERE id = current_setting('chronoledger.r13_game_id')::uuid;

INSERT INTO public.games (name, default_icon_url, status, classification_schema)
VALUES (
    'R64 Approved Test Game',
    '/assets/games/r64-approved.webp',
    'APPROVED',
    '{
        "rarities": ["5성"],
        "axes": [
            {"key": "element", "label": "속성", "options": ["불", "물", "바람", "번개"]},
            {"key": "weapon", "label": "무기", "options": ["검", "활"]}
        ]
    }'::jsonb
)
RETURNING id AS r64_approved_game_id \gset
SELECT set_config('chronoledger.r64_approved_game_id', :'r64_approved_game_id', true);

-- Verify R64 CHECK constraints, non-approved game CHECK guard (games_status_check),
-- and the two RLS policies (APPROVED-only public read + admin ALL).
DO $$
DECLARE
    v_cnt INT;
    v_read_qual TEXT;
    v_admin_cmd CHAR(1);
BEGIN
    SELECT count(*) INTO v_cnt
    FROM pg_constraint
    WHERE conrelid = 'public.game_classification_icons'::regclass
      AND convalidated = true
      AND conname IN (
          'chk_game_classification_icons_axis_key',
          'chk_game_classification_icons_option',
          'chk_game_classification_icons_icon'
      );
    IF v_cnt <> 3 THEN
        RAISE EXCEPTION 'FAIL: R64 expected 3 validated CHECK constraints, got %', v_cnt;
    END IF;

    -- Schema enforces status = 'APPROVED' on public.games (so non-approved rows cannot exist directly);
    -- verify both that CHECK and the APPROVED filter inside the Read icons of approved games RLS policy.
    BEGIN
        INSERT INTO public.games (name, default_icon_url, status)
        VALUES ('R64 Pending Test Game', '/assets/games/r64-pending.webp', 'PENDING');
        RAISE EXCEPTION 'FAIL: R64 non-approved game row was unexpectedly accepted by public.games';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM NOT LIKE '%games_status_check%' THEN
            RAISE EXCEPTION 'FAIL: R64 non-approved game unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    SELECT pg_get_expr(polqual, polrelid) INTO v_read_qual
    FROM pg_policy
    WHERE polrelid = 'public.game_classification_icons'::regclass
      AND polname = 'Read icons of approved games'
      AND polcmd = 'r';
    IF v_read_qual IS NULL OR v_read_qual NOT LIKE '%APPROVED%' THEN
        RAISE EXCEPTION 'FAIL: R64 Read icons of approved games policy missing APPROVED filter (%)', v_read_qual;
    END IF;

    SELECT polcmd INTO v_admin_cmd
    FROM pg_policy
    WHERE polrelid = 'public.game_classification_icons'::regclass
      AND polname = 'Admin manage classification icons';
    IF v_admin_cmd IS DISTINCT FROM '*' THEN
        RAISE EXCEPTION 'FAIL: R64 Admin manage classification icons policy expected cmd=*, got %', v_admin_cmd;
    END IF;
END;
$$;

-- §7-1: Admin (JWT app_metadata.role = admin) inserts icons (including exact 20,000-char boundary),
-- upserts with updated_at advancing, and deletes an icon.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', current_setting('chronoledger.other_user_id'),
        'role', 'authenticated',
        'app_metadata', jsonb_build_object('role', 'admin')
    )::text,
    true
);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SET LOCAL ROLE authenticated;

INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
VALUES
    (current_setting('chronoledger.r13_game_id')::uuid, 'element', '불', 'data:image/webp;base64,' || repeat('A', 32)),
    (current_setting('chronoledger.r64_approved_game_id')::uuid, 'element', '불', 'data:image/webp;base64,' || repeat('A', 32)),
    (current_setting('chronoledger.r64_approved_game_id')::uuid, 'element', '물', 'data:image/webp;base64,' || repeat('B', 20000 - 23)),
    (current_setting('chronoledger.r64_approved_game_id')::uuid, 'element', '바람', 'data:image/webp;base64,' || repeat('C', 32)),
    (current_setting('chronoledger.r64_approved_game_id')::uuid, 'weapon', '검', 'data:image/webp;base64,' || repeat('D', 32)),
    (current_setting('chronoledger.r64_approved_game_id')::uuid, 'weapon', '활', 'data:image/webp;base64,' || repeat('E', 32));
-- Verify BEFORE INSERT and BEFORE UPDATE trigger enforces NEW.updated_at := NOW() even if caller supplies a stale timestamp.
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
    v_stale_ts TIMESTAMPTZ := NOW() - INTERVAL '1 hour';
    v_new_ts TIMESTAMPTZ;
    v_new_url TEXT;
    v_deleted INT;
BEGIN
    INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url, updated_at)
    VALUES (v_game_id, 'element', '불', 'data:image/webp;base64,' || repeat('Z', 32), v_stale_ts)
    ON CONFLICT (game_id, axis_key, option_value)
    DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url, updated_at = v_stale_ts
    RETURNING updated_at, icon_data_url INTO v_new_ts, v_new_url;

    IF v_new_ts <= v_stale_ts OR v_new_ts <> NOW() OR v_new_url <> 'data:image/webp;base64,' || repeat('Z', 32) THEN
        RAISE EXCEPTION 'FAIL: R64 admin upsert did not refresh updated_at to NOW() or update icon_data_url (stale=%, new=%)', v_stale_ts, v_new_ts;
    END IF;

    DELETE FROM public.game_classification_icons
    WHERE game_id = v_game_id AND axis_key = 'weapon' AND option_value = '활';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    IF v_deleted <> 1 THEN
        RAISE EXCEPTION 'FAIL: R64 admin delete expected 1 row, got %', v_deleted;
    END IF;

    -- Restore weapon/활 (with stale updated_at to verify BEFORE INSERT override too) for the axis-removal cleanup check below.
    INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url, updated_at)
    VALUES (v_game_id, 'weapon', '활', 'data:image/webp;base64,' || repeat('E', 32), v_stale_ts)
    RETURNING updated_at INTO v_new_ts;
    IF v_new_ts <= v_stale_ts OR v_new_ts <> NOW() THEN
        RAISE EXCEPTION 'FAIL: R64 admin insert did not refresh updated_at to NOW() (stale=%, new=%)', v_stale_ts, v_new_ts;
    END IF;
END;
$$;

-- §7-5, §7-6, §7-8: Negative CHECK and validation-trigger assertions (SQLSTATE + message/constraint).
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
BEGIN
    -- Unknown option -> validation trigger (23514, 'classification option not found').
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'element', '없는 옵션', 'data:image/webp;base64,' || repeat('A', 32));
        RAISE EXCEPTION 'FAIL: R64 invalid classification option accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM <> 'classification option not found' THEN
            RAISE EXCEPTION 'FAIL: R64 unknown option unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- Unknown axis -> validation trigger (23514, 'classification option not found').
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'unknown_axis', '불', 'data:image/webp;base64,' || repeat('A', 32));
        RAISE EXCEPTION 'FAIL: R64 unknown axis accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM <> 'classification option not found' THEN
            RAISE EXCEPTION 'FAIL: R64 unknown axis unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- Invalid axis_key (uppercase/hyphen and >24 chars): the BEFORE trigger runs before CHECK constraints, so with the
    -- trigger enabled the trigger message is the only accepted error. The CHECK guard alone is pinned below (R75-REV-001).
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'Bad-Key!', '불', 'data:image/webp;base64,' || repeat('A', 32));
        RAISE EXCEPTION 'FAIL: R64 bad axis_key accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM <> 'classification option not found' THEN
            RAISE EXCEPTION 'FAIL: R64 bad axis_key unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'a' || repeat('b', 24), '불', 'data:image/webp;base64,' || repeat('A', 32));
        RAISE EXCEPTION 'FAIL: R64 overlong axis_key accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM <> 'classification option not found' THEN
            RAISE EXCEPTION 'FAIL: R64 overlong axis_key unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- Blank/whitespace option_value: also stopped by the trigger first (not an option of the axis).
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'element', '   ', 'data:image/webp;base64,' || repeat('A', 32));
        RAISE EXCEPTION 'FAIL: R64 blank option_value accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM <> 'classification option not found' THEN
            RAISE EXCEPTION 'FAIL: R64 blank option_value unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- Non-WebP Data URL -> chk_game_classification_icons_icon.
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'element', '물', 'data:image/png;base64,' || repeat('A', 32))
        ON CONFLICT (game_id, axis_key, option_value)
        DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url;
        RAISE EXCEPTION 'FAIL: R64 non-WebP data URL accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM NOT LIKE '%chk_game_classification_icons_icon%' THEN
            RAISE EXCEPTION 'FAIL: R64 non-WebP data URL unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- External https:// URL -> chk_game_classification_icons_icon.
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'element', '물', 'https://example.invalid/icon.webp')
        ON CONFLICT (game_id, axis_key, option_value)
        DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url;
        RAISE EXCEPTION 'FAIL: R64 https URL accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM NOT LIKE '%chk_game_classification_icons_icon%' THEN
            RAISE EXCEPTION 'FAIL: R64 https URL unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- Exact 20,001-char WebP Data URL -> chk_game_classification_icons_icon.
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game_id, 'element', '물', 'data:image/webp;base64,' || repeat('A', 20001 - 23))
        ON CONFLICT (game_id, axis_key, option_value)
        DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url;
        RAISE EXCEPTION 'FAIL: R64 20001-char icon accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLSTATE <> '23514' OR SQLERRM NOT LIKE '%chk_game_classification_icons_icon%' THEN
            RAISE EXCEPTION 'FAIL: R64 oversized icon unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    -- §7-4 (admin): Admin can read all 5 icons of the test game.
    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = v_game_id) <> 5 THEN
        RAISE EXCEPTION 'FAIL: R64 admin could not read approved game icons';
    END IF;
END;
$$;
RESET ROLE;

-- R75-REV-001: each CHECK guard on its own. The validation trigger is disabled inside this rollback-only transaction so
-- the axis_key format and blank option CHECK constraints are the only guards left; the constraint name is pinned exactly.
ALTER TABLE public.game_classification_icons DISABLE TRIGGER trg_validate_game_classification_icon;
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
    v_case RECORD;
    v_constraint TEXT;
BEGIN
    FOR v_case IN
        SELECT * FROM (VALUES
            ('Bad-Key!', '불', 'chk_game_classification_icons_axis_key'),
            ('a' || repeat('b', 24), '불', 'chk_game_classification_icons_axis_key'),
            ('element', '   ', 'chk_game_classification_icons_option')
        ) AS c(axis_key, option_value, expected)
    LOOP
        BEGIN
            INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
            VALUES (v_game_id, v_case.axis_key, v_case.option_value, 'data:image/webp;base64,' || repeat('A', 32));
            RAISE EXCEPTION 'FAIL: R64 CHECK guard % accepted axis_key=% option=%', v_case.expected, v_case.axis_key, v_case.option_value;
        EXCEPTION WHEN check_violation THEN
            GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
            IF v_constraint IS DISTINCT FROM v_case.expected THEN
                RAISE EXCEPTION 'FAIL: R64 expected constraint %, got % (%)', v_case.expected, v_constraint, SQLERRM;
            END IF;
        END;
    END LOOP;
END;
$$;
ALTER TABLE public.game_classification_icons ENABLE TRIGGER trg_validate_game_classification_icon;
\echo PASS: R75-REV-001 R64 axis_key format and blank option CHECK guards isolated from the validation trigger

-- §7-2, §7-4 (regular authenticated user): can read APPROVED game icons;
-- INSERT fails with 42501 RLS, UPDATE and DELETE affect 0 rows.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', current_setting('chronoledger.test_user_id'),
        'role', 'authenticated'
    )::text,
    true
);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_approved_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
    v_rows INT;
BEGIN
    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = v_approved_id) <> 5 THEN
        RAISE EXCEPTION 'FAIL: R64 regular user could not read approved-game icons';
    END IF;

    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_approved_id, 'element', '번개', 'data:image/webp;base64,' || repeat('X', 32));
        RAISE EXCEPTION 'FAIL: R64 regular user INSERT succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLSTATE <> '42501' OR SQLERRM NOT LIKE '%row-level security%' THEN
            RAISE EXCEPTION 'FAIL: R64 regular user INSERT unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    UPDATE public.game_classification_icons
    SET icon_data_url = 'data:image/webp;base64,' || repeat('X', 32)
    WHERE game_id = v_approved_id AND axis_key = 'element' AND option_value = '불';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL: R64 regular user UPDATE affected % rows', v_rows;
    END IF;

    DELETE FROM public.game_classification_icons
    WHERE game_id = v_approved_id AND axis_key = 'element' AND option_value = '불';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL: R64 regular user DELETE affected % rows', v_rows;
    END IF;
END;
$$;
RESET ROLE;

-- §7-3 (R80-amended security boundary): user_metadata.role = 'admin' is NEVER accepted as admin.
-- (Note: public.users.role alone is not accepted either since R170; verified in the R170 block below.)
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', current_setting('chronoledger.test_user_id'),
        'role', 'authenticated',
        'user_metadata', jsonb_build_object('role', 'admin')
    )::text,
    true
);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_approved_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
    v_rows INT;
BEGIN
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_approved_id, 'element', '번개', 'data:image/webp;base64,' || repeat('S', 32));
        RAISE EXCEPTION 'FAIL: R64 user_metadata admin spoof INSERT succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLSTATE <> '42501' OR SQLERRM NOT LIKE '%row-level security%' THEN
            RAISE EXCEPTION 'FAIL: R64 user_metadata spoof INSERT unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;

    UPDATE public.game_classification_icons
    SET icon_data_url = 'data:image/webp;base64,' || repeat('S', 32)
    WHERE game_id = v_approved_id AND axis_key = 'element' AND option_value = '불';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL: R64 user_metadata spoof UPDATE affected % rows', v_rows;
    END IF;

    DELETE FROM public.game_classification_icons
    WHERE game_id = v_approved_id AND axis_key = 'element' AND option_value = '불';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN
        RAISE EXCEPTION 'FAIL: R64 user_metadata spoof DELETE affected % rows', v_rows;
    END IF;
END;
$$;
RESET ROLE;

-- §7-4 (anon): reads APPROVED game icons (both r13 and r64_approved) and cannot write.
SET LOCAL ROLE anon;
DO $$
DECLARE
    v_approved_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.game_classification_icons
        WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid
          AND axis_key = 'element'
          AND option_value = '불'
    ) THEN
        RAISE EXCEPTION 'FAIL: R64 approved-game anon read denied';
    END IF;

    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = v_approved_id) <> 5 THEN
        RAISE EXCEPTION 'FAIL: R64 anon did not read all 5 approved-game icons';
    END IF;

    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (v_approved_id, 'element', '불', 'data:image/webp;base64,' || repeat('N', 32));
        RAISE EXCEPTION 'FAIL: R64 anon INSERT succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLSTATE <> '42501' OR SQLERRM NOT LIKE '%permission denied%' THEN
            RAISE EXCEPTION 'FAIL: R64 anon INSERT unexpected error (% / %)', SQLSTATE, SQLERRM;
        END IF;
    END;
END;
$$;
RESET ROLE;

-- §7-7: Cleanup trigger (reorder keeps all, option removal deletes only that option,
-- axis removal deletes all icons of that axis) and game delete ON DELETE CASCADE.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', current_setting('chronoledger.other_user_id'),
        'role', 'authenticated',
        'app_metadata', jsonb_build_object('role', 'admin')
    )::text,
    true
);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SET LOCAL ROLE authenticated;

-- Reorder options on r64_approved_game_id: all 5 icons must be preserved.
UPDATE public.games
SET classification_schema = '{
    "rarities": ["5성"],
    "axes": [
        {"key": "element", "label": "속성", "options": ["바람", "물", "불"]},
        {"key": "weapon", "label": "무기", "options": ["활", "검"]}
    ]
}'::jsonb
WHERE id = current_setting('chronoledger.r64_approved_game_id')::uuid;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = current_setting('chronoledger.r64_approved_game_id')::uuid) <> 5 THEN
        RAISE EXCEPTION 'FAIL: R64 option reorder dropped classification icons';
    END IF;
END;
$$;

-- Remove one option ('불') from element: only element/불 is deleted, remaining 4 stay.
UPDATE public.games
SET classification_schema = '{
    "rarities": ["5성"],
    "axes": [
        {"key": "element", "label": "속성", "options": ["바람", "물"]},
        {"key": "weapon", "label": "무기", "options": ["활", "검"]}
    ]
}'::jsonb
WHERE id = current_setting('chronoledger.r64_approved_game_id')::uuid;

DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.game_classification_icons
        WHERE game_id = v_game_id AND axis_key = 'element' AND option_value = '불'
    ) THEN
        RAISE EXCEPTION 'FAIL: R64 removed option icon was not cleaned';
    END IF;
    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = v_game_id) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R64 removing one option affected unrelated icons';
    END IF;
END;
$$;

-- Remove the entire 'weapon' axis: both weapon icons are deleted, 2 element icons remain.
UPDATE public.games
SET classification_schema = '{
    "rarities": ["5성"],
    "axes": [
        {"key": "element", "label": "속성", "options": ["바람", "물"]}
    ]
}'::jsonb
WHERE id = current_setting('chronoledger.r64_approved_game_id')::uuid;

DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r64_approved_game_id')::uuid;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.game_classification_icons
        WHERE game_id = v_game_id AND axis_key = 'weapon'
    ) THEN
        RAISE EXCEPTION 'FAIL: R64 removed axis icons were not cleaned';
    END IF;
    IF (SELECT count(*) FROM public.game_classification_icons WHERE game_id = v_game_id) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R64 removing weapon axis affected element icons';
    END IF;
END;
$$;

-- Keep original r13_game_id cleanup check and state expected by R80/R76 below.
UPDATE public.games
SET classification_schema = jsonb_set(classification_schema, '{axes,0,options}', '["물"]'::jsonb)
WHERE id = current_setting('chronoledger.r13_game_id')::uuid;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.game_classification_icons
        WHERE game_id = current_setting('chronoledger.r13_game_id')::uuid
          AND axis_key = 'element'
          AND option_value = '불'
    ) THEN
        RAISE EXCEPTION 'FAIL: R64 removed classification option icon was not cleaned';
    END IF;
END;
$$;
RESET ROLE;

-- Deleting the dedicated R64 game must cascade-delete all remaining classification icons.
DELETE FROM public.games
WHERE id = current_setting('chronoledger.r64_approved_game_id')::uuid;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.game_classification_icons
        WHERE game_id = current_setting('chronoledger.r64_approved_game_id')::uuid
    ) THEN
        RAISE EXCEPTION 'FAIL: R64 game deletion did not cascade-delete classification icons';
    END IF;
END;
$$;
\echo PASS: R64 classification option icon CRUD, RLS/read scope, SQLSTATE/message validation, cleanup, and CASCADE

-- R170: app_metadata.role is the only admin source; users.role is a guarded copy. (Replaces the R80 users.role fallback.)
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
CREATE FUNCTION pg_temp.r170_definer_promote(p_user UUID) RETURNS VOID AS $$
    UPDATE public.users SET role = 'admin' WHERE id = p_user;
$$ LANGUAGE sql SECURITY DEFINER;
DO $$
DECLARE
    v_user UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_new UUID := gen_random_uuid();
    v_opt_out BOOLEAN;
    v_left TEXT;
BEGIN
    IF public.is_admin() IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'FAIL: R170 is_admin() without a token must be false';
    END IF;
    IF has_function_privilege('anon', 'public.is_admin()', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.is_admin()', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.sync_users_role_from_auth()', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.prevent_users_role_self_change()', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R170 function grants';
    END IF;

    -- The copy cannot be set directly, not even by the SQL Editor role or a SECURITY DEFINER function.
    BEGIN
        UPDATE public.users SET role = 'admin' WHERE id = v_user;
        RAISE EXCEPTION 'FAIL: R170 users.role set without app_metadata';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    BEGIN
        PERFORM pg_temp.r170_definer_promote(v_user);
        RAISE EXCEPTION 'FAIL: R170 SECURITY DEFINER function promoted a user';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    -- An upsert with a fixed role (set_usage_analytics_opt_out) keeps working for admins and never changes the role.
    UPDATE auth.users SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb WHERE id = v_user;
    SELECT usage_analytics_opt_out INTO v_opt_out FROM public.users WHERE id = v_user;
    PERFORM public.set_usage_analytics_opt_out(true);
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_user AND role = 'admin' AND usage_analytics_opt_out) THEN
        RAISE EXCEPTION 'FAIL: R170 admin could not opt out of usage analytics';
    END IF;
    PERFORM public.set_usage_analytics_opt_out(v_opt_out);
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data - 'role' WHERE id = v_user;

    -- app_metadata drives the copy on sign-up, grant, unrelated change, revoke; other role values mean user.
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_new, 'authenticated', 'authenticated', 'r170-' || replace(v_new::text, '-', '') || '@example.invalid', '', '{"role":"admin"}'::jsonb, '{"role":"admin"}'::jsonb);
    IF (SELECT role FROM public.users WHERE id = v_new) <> 'admin' THEN
        RAISE EXCEPTION 'FAIL: R170 sign-up with app_metadata admin';
    END IF;
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || '{"provider":"google"}'::jsonb WHERE id = v_new;
    IF (SELECT role FROM public.users WHERE id = v_new) <> 'admin' THEN
        RAISE EXCEPTION 'FAIL: R170 unrelated app_metadata change demoted the copy';
    END IF;
    BEGIN
        UPDATE public.users SET role = 'user' WHERE id = v_new;
        RAISE EXCEPTION 'FAIL: R170 users.role demoted without app_metadata';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data - 'role' WHERE id = v_new;
    IF (SELECT role FROM public.users WHERE id = v_new) <> 'user' THEN
        RAISE EXCEPTION 'FAIL: R170 revoke did not reach the copy';
    END IF;
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}'::jsonb, raw_user_meta_data = '{"role":"admin"}'::jsonb WHERE id = v_new;
    IF (SELECT role FROM public.users WHERE id = v_new) <> 'user' THEN
        RAISE EXCEPTION 'FAIL: R170 user_metadata or unknown role became admin';
    END IF;

    -- No admin expression may live outside is_admin(); new code must call it.
    SELECT string_agg(x.name, ', ') INTO v_left FROM (
        SELECT 'function ' || p.proname AS name FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f' AND p.prosrc LIKE '%''admin''%'
          -- Allowed: is_admin() itself, the users.role copy, and account classification by raw_app_meta_data.
          AND (p.proname NOT IN ('is_admin', 'prevent_users_role_self_change', 'sync_users_role_from_auth',
                                'notify_admins_of_request_submission', 'get_admin_user_stats', 'get_admin_usage_stats')
               OR p.prosrc ~ $re$\mrole\M\s*=\s*'admin'$re$)
        UNION ALL
        SELECT 'policy ' || pp.policyname FROM pg_policies pp
        WHERE pp.schemaname IN ('public', 'storage')
          AND coalesce(pp.qual, '') || coalesce(pp.with_check, '') LIKE '%''admin''%'
    ) x;
    IF v_left IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R170 admin checks outside is_admin(): %', v_left;
    END IF;
    IF (SELECT count(*) FROM pg_policies WHERE schemaname IN ('public', 'storage')
        AND coalesce(qual, '') || coalesce(with_check, '') LIKE '%is_admin()%') <> 11 THEN
        RAISE EXCEPTION 'FAIL: R170 expected 11 admin policies';
    END IF;

    -- User A is an admin in the database but keeps the old token for the next check.
    UPDATE auth.users SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb WHERE id = v_user;
END;
$$;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.test_user_id'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF (SELECT role FROM public.users WHERE id = auth.uid()) <> 'admin' OR public.is_admin() THEN
        RAISE EXCEPTION 'FAIL: R170 stale-token fixture';
    END IF;
    BEGIN
        INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
        VALUES (current_setting('chronoledger.r13_game_id')::uuid, 'element', '물', 'data:image/webp;base64,' || repeat('C', 32))
        ON CONFLICT (game_id, axis_key, option_value) DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url;
        RAISE EXCEPTION 'FAIL: R170 users.role alone wrote a classification icon';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM NOT LIKE '%row-level security%' THEN
            RAISE;
        END IF;
    END;
END;
$$;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.test_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
VALUES (current_setting('chronoledger.r13_game_id')::uuid, 'element', '물', 'data:image/webp;base64,' || repeat('B', 32))
ON CONFLICT (game_id, axis_key, option_value) DO UPDATE SET icon_data_url = EXCLUDED.icon_data_url;
RESET ROLE;
UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data - 'role' WHERE id = :'test_user_id'::uuid;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.test_user_id'), 'role', 'authenticated')::text, true);
\echo PASS: R170 app_metadata is the only admin source, users.role is a guarded copy, every admin check uses is_admin()

-- R76 empty presets, atomic slot changes, preset ordering, and RPC ACL.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.test_user_id'), 'role', 'authenticated')::text,
    true
);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SET LOCAL ROLE authenticated;
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (
    current_setting('chronoledger.test_user_id')::uuid,
    current_setting('chronoledger.r13_game_id')::uuid,
    'R76 empty',
    '{}'::uuid[]
) RETURNING id AS r76_empty_preset \gset
SELECT set_config('chronoledger.r76_empty_preset_id', :'r76_empty_preset', true);
SELECT public.update_character_preset_slots(
    jsonb_build_array(jsonb_build_object(
        'id', :'r76_empty_preset'::uuid,
        'expected', ARRAY[]::uuid[],
        'next', ARRAY[:'r13_character_1'::uuid]
    ))
);
DO $$
BEGIN
    BEGIN
        PERFORM public.update_character_preset_slots(
            jsonb_build_array(jsonb_build_object(
                'id', current_setting('chronoledger.r76_empty_preset_id')::uuid,
                'expected', ARRAY[]::uuid[],
                'next', ARRAY[]::uuid[]
            ))
        );
        RAISE EXCEPTION 'FAIL: R76 stale preset update succeeded';
    EXCEPTION WHEN serialization_failure THEN NULL;
    END;
END;
$$;
SELECT public.reorder_character_presets(
    current_setting('chronoledger.r13_game_id')::uuid,
    ARRAY[
        current_setting('chronoledger.r76_empty_preset_id')::uuid,
        current_setting('chronoledger.r13_over_limit_preset_id')::uuid,
        current_setting('chronoledger.r13_game_change_preset_id')::uuid,
        current_setting('chronoledger.r13_empty_preset_id')::uuid
    ]
);
DO $$
BEGIN
    IF (SELECT sort_order FROM public.user_character_presets
        WHERE id = current_setting('chronoledger.r76_empty_preset_id')::uuid) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R76 preset order was not saved';
    END IF;
END;
$$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.reorder_character_presets(
            current_setting('chronoledger.r13_game_id')::uuid,
            ARRAY[]::uuid[]
        );
        RAISE EXCEPTION 'FAIL: R76 anon reorder RPC executed';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.update_character_preset_slots('[]'::jsonb);
        RAISE EXCEPTION 'FAIL: R76 anon slot RPC executed';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;
-- R76 RPC edge cases (spec 4.5). psql does not substitute :'vars' inside dollar-quoted DO bodies,
-- so every id is passed through set_config/current_setting.
SET LOCAL ROLE authenticated;
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 move source', ARRAY[current_setting('chronoledger.r13_character_3_id')::uuid])
RETURNING id AS r76_move_source \gset
SELECT set_config('chronoledger.r76_move_source_id', :'r76_move_source', true);
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 move target', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid])
RETURNING id AS r76_move_target \gset
SELECT set_config('chronoledger.r76_move_target_id', :'r76_move_target', true);
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 full target', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid, current_setting('chronoledger.r13_character_2_id')::uuid])
RETURNING id AS r76_full_target \gset
SELECT set_config('chronoledger.r76_full_target_id', :'r76_full_target', true);
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 duplicate source', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid])
RETURNING id AS r76_dup_source \gset
SELECT set_config('chronoledger.r76_dup_source_id', :'r76_dup_source', true);
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 duplicate target', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid])
RETURNING id AS r76_dup_target \gset
SELECT set_config('chronoledger.r76_dup_target_id', :'r76_dup_target', true);
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.test_user_id')::uuid, current_setting('chronoledger.r13_other_game_id')::uuid,
        'R76 other game', ARRAY[current_setting('chronoledger.r13_other_character_id')::uuid])
RETURNING id AS r76_other_game_preset \gset
SELECT set_config('chronoledger.r76_other_game_preset_id', :'r76_other_game_preset', true);
RESET ROLE;
INSERT INTO public.user_character_presets (user_id, game_id, title, character_ids)
VALUES (current_setting('chronoledger.other_user_id')::uuid, current_setting('chronoledger.r13_game_id')::uuid,
        'R76 other user', ARRAY[current_setting('chronoledger.r13_character_1_id')::uuid])
RETURNING id AS r76_other_user_preset \gset
SELECT set_config('chronoledger.r76_other_user_preset_id', :'r76_other_user_preset', true);

SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_c1 UUID := current_setting('chronoledger.r13_character_1_id')::uuid;
    v_c2 UUID := current_setting('chronoledger.r13_character_2_id')::uuid;
    v_c3 UUID := current_setting('chronoledger.r13_character_3_id')::uuid;
    v_other UUID := current_setting('chronoledger.r13_other_character_id')::uuid;
    v_source UUID := current_setting('chronoledger.r76_move_source_id')::uuid;
    v_target UUID := current_setting('chronoledger.r76_move_target_id')::uuid;
    v_full UUID := current_setting('chronoledger.r76_full_target_id')::uuid;
    v_dup UUID := current_setting('chronoledger.r76_dup_source_id')::uuid;
    v_dup_target UUID := current_setting('chronoledger.r76_dup_target_id')::uuid;
    v_other_game UUID := current_setting('chronoledger.r76_other_game_preset_id')::uuid;
    v_other_user UUID := current_setting('chronoledger.r76_other_user_preset_id')::uuid;
    v_all UUID[];
BEGIN
    -- Cross-preset move succeeds and saves both rows.
    PERFORM public.update_character_preset_slots(jsonb_build_array(
        jsonb_build_object('id', v_source, 'expected', ARRAY[v_c3], 'next', ARRAY[]::uuid[]),
        jsonb_build_object('id', v_target, 'expected', ARRAY[v_c1], 'next', ARRAY[v_c1, v_c3])
    ));
    IF (SELECT character_ids FROM public.user_character_presets WHERE id = v_source) IS DISTINCT FROM ARRAY[]::uuid[]
       OR (SELECT character_ids FROM public.user_character_presets WHERE id = v_target) IS DISTINCT FROM ARRAY[v_c1, v_c3] THEN
        RAISE EXCEPTION 'FAIL: R76 cross-preset move was not applied';
    END IF;

    -- Atomicity: the second row would exceed the game slot limit (2), so the first row must roll back too.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_target, 'expected', ARRAY[v_c1, v_c3], 'next', ARRAY[v_c1]),
            jsonb_build_object('id', v_full, 'expected', ARRAY[v_c1, v_c2], 'next', ARRAY[v_c1, v_c2, v_c3])
        ));
        RAISE EXCEPTION 'FAIL: R76 move over the slot limit was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE '%최대 슬롯%' THEN RAISE; END IF;
    END;
    IF (SELECT character_ids FROM public.user_character_presets WHERE id = v_target) IS DISTINCT FROM ARRAY[v_c1, v_c3]
       OR (SELECT character_ids FROM public.user_character_presets WHERE id = v_full) IS DISTINCT FROM ARRAY[v_c1, v_c2] THEN
        RAISE EXCEPTION 'FAIL: R76 failed move partially committed';
    END IF;

    -- A duplicate in the target (multiset-preserving move) is rejected by the validation trigger; both rows stay.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_dup, 'expected', ARRAY[v_c1], 'next', ARRAY[]::uuid[]),
            jsonb_build_object('id', v_dup_target, 'expected', ARRAY[v_c1], 'next', ARRAY[v_c1, v_c1])
        ));
        RAISE EXCEPTION 'FAIL: R76 duplicate in target was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE '%중복%' THEN RAISE; END IF;
    END;
    IF (SELECT character_ids FROM public.user_character_presets WHERE id = v_dup) IS DISTINCT FROM ARRAY[v_c1]
       OR (SELECT character_ids FROM public.user_character_presets WHERE id = v_dup_target) IS DISTINCT FROM ARRAY[v_c1] THEN
        RAISE EXCEPTION 'FAIL: R76 rejected duplicate move partially committed';
    END IF;

    -- A two-row change that loses or invents a character is not a move.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_target, 'expected', ARRAY[v_c1, v_c3], 'next', ARRAY[v_c1]),
            jsonb_build_object('id', v_full, 'expected', ARRAY[v_c1, v_c2], 'next', ARRAY[v_c1, v_c2])
        ));
        RAISE EXCEPTION 'FAIL: R76 non-move two-row change was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;

    -- Presets of different games cannot be changed together.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_target, 'expected', ARRAY[v_c1, v_c3], 'next', ARRAY[v_c1, v_c3]),
            jsonb_build_object('id', v_other_game, 'expected', ARRAY[v_other], 'next', ARRAY[v_other])
        ));
        RAISE EXCEPTION 'FAIL: R76 different-game change was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;

    -- Three objects are rejected.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_target, 'expected', ARRAY[v_c1, v_c3], 'next', ARRAY[v_c1, v_c3]),
            jsonb_build_object('id', v_full, 'expected', ARRAY[v_c1, v_c2], 'next', ARRAY[v_c1, v_c2]),
            jsonb_build_object('id', v_dup, 'expected', ARRAY[v_c1], 'next', ARRAY[v_c1])
        ));
        RAISE EXCEPTION 'FAIL: R76 three-object change was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;

    -- Another user's preset is invisible under RLS, so it reads as changed.
    BEGIN
        PERFORM public.update_character_preset_slots(jsonb_build_array(
            jsonb_build_object('id', v_other_user, 'expected', ARRAY[v_c1], 'next', ARRAY[]::uuid[])
        ));
        RAISE EXCEPTION 'FAIL: R76 other-user slot change was accepted';
    EXCEPTION WHEN serialization_failure THEN NULL;
    END;

    -- reorder_character_presets needs exactly the caller's presets of the game.
    SELECT array_agg(id ORDER BY sort_order, created_at, id) INTO v_all
    FROM public.user_character_presets
    WHERE user_id = auth.uid() AND game_id = v_game;
    BEGIN
        PERFORM public.reorder_character_presets(v_game, v_all[2:]);
        RAISE EXCEPTION 'FAIL: R76 reorder with a missing preset was accepted';
    EXCEPTION WHEN serialization_failure THEN NULL;
    END;
    BEGIN
        PERFORM public.reorder_character_presets(v_game, v_all || gen_random_uuid());
        RAISE EXCEPTION 'FAIL: R76 reorder with an extra id was accepted';
    EXCEPTION WHEN serialization_failure THEN NULL;
    END;
    BEGIN
        PERFORM public.reorder_character_presets(v_game, v_all || v_other_user);
        RAISE EXCEPTION 'FAIL: R76 reorder with another user''s preset was accepted';
    EXCEPTION WHEN serialization_failure THEN NULL;
    END;
    PERFORM public.reorder_character_presets(v_game, v_all);
END;
$$;
RESET ROLE;
\echo PASS: R76 empty presets, atomic slot RPC, preset ordering, and anon ACL

-- R85: schedule start_at/end_at/estimated flags, games.daily_reset_time, approve_schedule_request copy,
-- expense trigger immunity to time-only edits, and anon visibility.
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_user_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_sched_id UUID;
    v_exp_id UUID;
    v_exp_start DATE;
    v_exp_end DATE;
    v_exp_target DATE;
BEGIN
    -- 1) games.daily_reset_time rejects seconds and sub-seconds, accepts HH:MM and NULL.
    BEGIN
        UPDATE public.games SET daily_reset_time = TIME '05:00:30' WHERE id = v_game_id;
        RAISE EXCEPTION 'FAIL: R85 daily_reset_time accepted seconds';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        UPDATE public.games SET daily_reset_time = TIME '05:00:00.5' WHERE id = v_game_id;
        RAISE EXCEPTION 'FAIL: R85 daily_reset_time accepted fractional seconds';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    UPDATE public.games SET daily_reset_time = TIME '00:00' WHERE id = v_game_id;
    UPDATE public.games SET daily_reset_time = NULL WHERE id = v_game_id;
    UPDATE public.games SET daily_reset_time = TIME '05:00' WHERE id = v_game_id;

    -- 2) game_schedules CHECKs: KST date mismatch, UTC/KST midnight boundary, order, seconds, estimated without timestamp.
    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at)
        VALUES (v_game_id, 'R85 bad start date', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-21 00:00:00+09');
        RAISE EXCEPTION 'FAIL: R85 start_at date mismatch was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        -- 2026-11-19T15:00:00Z is 2026-11-20 00:00 KST, so start_date 2026-11-19 must fail.
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at)
        VALUES (v_game_id, 'R85 utc boundary mismatch', 'CONTENTS', DATE '2026-11-19', DATE '2026-11-27', TIMESTAMPTZ '2026-11-19 15:00:00+00');
        RAISE EXCEPTION 'FAIL: R85 UTC/KST boundary mismatch was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, end_at)
        VALUES (v_game_id, 'R85 bad end date', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-28 04:59:00+09');
        RAISE EXCEPTION 'FAIL: R85 end_at date mismatch was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at, end_at)
        VALUES (v_game_id, 'R85 end before start', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-20',
                TIMESTAMPTZ '2026-11-20 20:00:00+09', TIMESTAMPTZ '2026-11-20 19:00:00+09');
        RAISE EXCEPTION 'FAIL: R85 end_at < start_at was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at, end_at)
        VALUES (v_game_id, 'R85 end equals start', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-20',
                TIMESTAMPTZ '2026-11-20 20:00:00+09', TIMESTAMPTZ '2026-11-20 20:00:00+09');
        RAISE EXCEPTION 'FAIL: R85 end_at = start_at was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at)
        VALUES (v_game_id, 'R85 start seconds', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-20 11:00:30+09');
        RAISE EXCEPTION 'FAIL: R85 start_at with seconds was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, end_at)
        VALUES (v_game_id, 'R85 end millis', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-27 04:59:00.25+09');
        RAISE EXCEPTION 'FAIL: R85 end_at with millis was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, start_at_estimated)
        VALUES (v_game_id, 'R85 start est no at', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', true);
        RAISE EXCEPTION 'FAIL: R85 start_at_estimated without start_at was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, end_at_estimated)
        VALUES (v_game_id, 'R85 end est no at', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', true);
        RAISE EXCEPTION 'FAIL: R85 end_at_estimated without end_at was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- 3) Time-only update on game_schedules must not trigger sync_version_expenses_trigger.
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_official)
    VALUES (v_game_id, 'R85 version target', 'VERSION', DATE '2026-11-20', DATE '2026-11-27', true)
    RETURNING id INTO v_sched_id;
    PERFORM set_config('chronoledger.r85_target_sched_id', v_sched_id::text, true);

    INSERT INTO public.expenses(user_id, game_id, schedule_id, title, category, status, original_price, final_amount, start_date, end_date, target_date)
    VALUES (v_user_a, v_game_id, v_sched_id, 'R85 planned check', '게임', 'PLANNED', 12000, 12000,
            DATE '2026-11-20', DATE '2026-11-27', DATE '2026-11-22')
    RETURNING id INTO v_exp_id;

    UPDATE public.game_schedules
    SET start_at = TIMESTAMPTZ '2026-11-19 15:00:00+00', -- 2026-11-20 00:00 KST (UTC boundary valid)
        end_at = TIMESTAMPTZ '2026-11-27 04:59:00+09',
        start_at_estimated = true,
        end_at_estimated = false
    WHERE id = v_sched_id;

    SELECT start_date, end_date, target_date INTO v_exp_start, v_exp_end, v_exp_target
    FROM public.expenses WHERE id = v_exp_id;
    IF v_exp_start <> DATE '2026-11-20' OR v_exp_end <> DATE '2026-11-27' OR v_exp_target <> DATE '2026-11-22' THEN
        RAISE EXCEPTION 'FAIL: R85 time-only schedule update mutated planned expense dates (%, %, %)',
            v_exp_start, v_exp_end, v_exp_target;
    END IF;
END $$;

-- 4) Authenticated user B validates schedule_requests CHECKs and submits ADD & EDIT requests with times.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_game_id UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_target_sched_id UUID := current_setting('chronoledger.r85_target_sched_id')::uuid;
    v_add_req_id UUID;
    v_edit_req_id UUID;
BEGIN
    BEGIN
        INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date, start_at)
        VALUES (v_user, v_game_id, 'R85 req bad date', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-21 11:00:00+09');
        RAISE EXCEPTION 'FAIL: R85 schedule_requests date mismatch was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date, start_at, end_at)
        VALUES (v_user, v_game_id, 'R85 req bad order', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-20',
                TIMESTAMPTZ '2026-11-20 15:00:00+09', TIMESTAMPTZ '2026-11-20 14:00:00+09');
        RAISE EXCEPTION 'FAIL: R85 schedule_requests end_at <= start_at was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date, start_at)
        VALUES (v_user, v_game_id, 'R85 req seconds', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', TIMESTAMPTZ '2026-11-20 11:00:15+09');
        RAISE EXCEPTION 'FAIL: R85 schedule_requests seconds were accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date, end_at_estimated)
        VALUES (v_user, v_game_id, 'R85 req est no at', 'CONTENTS', DATE '2026-11-20', DATE '2026-11-27', true);
        RAISE EXCEPTION 'FAIL: R85 schedule_requests estimated without timestamp was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO public.schedule_requests(
        user_id, game_id, title, schedule_type, start_date, end_date,
        start_at, end_at, start_at_estimated, end_at_estimated, is_official
    )
    VALUES (
        v_user, v_game_id, 'R85 approved new schedule', 'BROADCAST', DATE '2026-11-21', DATE '2026-11-21',
        TIMESTAMPTZ '2026-11-21 20:00:00+09', TIMESTAMPTZ '2026-11-21 22:00:00+09', true, false, true
    )
    RETURNING id INTO v_add_req_id;
    PERFORM set_config('chronoledger.r85_add_req_id', v_add_req_id::text, true);

    INSERT INTO public.schedule_requests(
        user_id, game_id, target_schedule_id, title, schedule_type, start_date, end_date,
        start_at, end_at, start_at_estimated, end_at_estimated, is_official
    )
    VALUES (
        v_user, v_game_id, v_target_sched_id, 'R85 version target edited', 'VERSION', DATE '2026-11-20', DATE '2026-11-27',
        TIMESTAMPTZ '2026-11-20 11:00:00+09', TIMESTAMPTZ '2026-11-27 04:59:00+09', false, true, true
    )
    RETURNING id INTO v_edit_req_id;
    PERFORM set_config('chronoledger.r85_edit_req_id', v_edit_req_id::text, true);
END $$;
RESET ROLE;

-- 5) Admin approves both requests: approve_schedule_request copies times/flags on INSERT and UPDATE and keeps R84 notifications.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_target_sched_id UUID := current_setting('chronoledger.r85_target_sched_id')::uuid;
    v_add_req_id UUID := current_setting('chronoledger.r85_add_req_id')::uuid;
    v_edit_req_id UUID := current_setting('chronoledger.r85_edit_req_id')::uuid;
    v_new_sched_id UUID;
BEGIN
    PERFORM public.approve_schedule_request(v_add_req_id);
    SELECT id INTO v_new_sched_id
    FROM public.game_schedules
    WHERE game_id = v_game_id
      AND title = 'R85 approved new schedule'
      AND start_at = TIMESTAMPTZ '2026-11-21 20:00:00+09'
      AND end_at = TIMESTAMPTZ '2026-11-21 22:00:00+09'
      AND start_at_estimated = true
      AND end_at_estimated = false;
    IF v_new_sched_id IS NULL THEN
        RAISE EXCEPTION 'FAIL: R85 approve_schedule_request INSERT did not copy time/estimated fields';
    END IF;
    PERFORM set_config('chronoledger.r85_new_sched_id', v_new_sched_id::text, true);

    PERFORM public.approve_schedule_request(v_edit_req_id);
    IF NOT EXISTS (
        SELECT 1 FROM public.game_schedules
        WHERE id = v_target_sched_id
          AND title = 'R85 version target edited'
          AND start_at = TIMESTAMPTZ '2026-11-20 11:00:00+09'
          AND end_at = TIMESTAMPTZ '2026-11-27 04:59:00+09'
          AND start_at_estimated = false
          AND end_at_estimated = true
    ) THEN
        RAISE EXCEPTION 'FAIL: R85 approve_schedule_request UPDATE did not copy time/estimated fields';
    END IF;

    IF (SELECT count(*) FROM public.notifications
        WHERE user_id = current_setting('chronoledger.other_user_id')::uuid
          AND kind = 'REQUEST_APPROVED'
          AND source_id IN (v_add_req_id, v_edit_req_id)) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R85 approve_schedule_request did not preserve R84 REQUEST_APPROVED notifications';
    END IF;
END $$;
RESET ROLE;

-- 6) Anon can read games.daily_reset_time and official game_schedules time columns.
SET LOCAL ROLE anon;
DO $$
DECLARE
    v_reset TIME;
    v_start TIMESTAMPTZ;
    v_end TIMESTAMPTZ;
    v_start_est BOOLEAN;
BEGIN
    SELECT daily_reset_time INTO v_reset
    FROM public.games
    WHERE id = current_setting('chronoledger.r13_game_id')::uuid;
    IF v_reset IS DISTINCT FROM TIME '05:00' THEN
        RAISE EXCEPTION 'FAIL: R85 anon could not read games.daily_reset_time (got %)', v_reset;
    END IF;

    SELECT start_at, end_at, start_at_estimated INTO v_start, v_end, v_start_est
    FROM public.game_schedules
    WHERE id = current_setting('chronoledger.r85_new_sched_id')::uuid;
    IF v_start <> TIMESTAMPTZ '2026-11-21 20:00:00+09'
       OR v_end <> TIMESTAMPTZ '2026-11-21 22:00:00+09'
       OR v_start_est IS NOT TRUE THEN
        RAISE EXCEPTION 'FAIL: R85 anon could not read official schedule time columns';
    END IF;
END $$;
RESET ROLE;
\echo PASS: R85 schedule times, estimated flags, games.daily_reset_time, approve RPC copy, expense trigger immunity, and anon read

-- R107-A: server-side subscription generation core (TS scenario port with fixed p_today), INTERVAL_30 single-PLANNED index,
-- advance/rollback RPCs, privileges/IDOR, pending-deletion skip, daily batch isolation and cron registration.
INSERT INTO public.games (name, default_icon_url, created_by)
VALUES ('R107 test game ' || :'other_user_id', '/assets/games/r107.webp', :'test_user_id'::uuid)
RETURNING id AS r107_game_id \gset
SELECT set_config('chronoledger.r107_game_id', :'r107_game_id', true);
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);

-- R107A-01: DB fixture role ports the subscription-sync.test.ts date scenarios onto generate_subscription_expenses_core.
DO $$
DECLARE
    v_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_game UUID := current_setting('chronoledger.r107_game_id')::uuid;
    v_tpl UUID;
    v_exp UUID;
    v_n INTEGER;
    v_date DATE;
    v_cycle TEXT;
    v_title TEXT;
BEGIN
    -- Only this block's templates stay active for user B so each core call is deterministic.
    UPDATE public.subscription_templates SET is_active = false WHERE user_id = v_b AND is_active;

    -- MONTHLY_DAY: this month's cycle (TS "당월 회차 예정 지출을 생성").
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_b, 'R107 monthly 15', '정기 구독', 'MONTHLY_DAY', 15, 9900, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    v_n := public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    SELECT target_date, billing_cycle INTO v_date, v_cycle FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED';
    IF v_n <> 1 OR v_date <> DATE '2026-03-15' OR v_cycle <> '2026-03' THEN
        RAISE EXCEPTION 'FAIL: R107A monthly current cycle (n=%, date=%, cycle=%)', v_n, v_date, v_cycle;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = v_tpl AND user_id = v_b AND final_amount = 9900 AND original_price = 9900
          AND payment_method = 'GOOGLE_PLAY' AND point_platform = 'GOOGLE_PLAY' AND deduct_from_asset
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A monthly row does not copy the template price and payment method';
    END IF;
    -- Idempotent re-run.
    v_n := public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    IF v_n <> 0 OR (SELECT count(*) FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R107A monthly re-run created another row (n=%)', v_n;
    END IF;
    -- Current cycle confirmed -> only next month (TS "당월 회차가 이미 확정됐으면 다음 달 한 건만").
    UPDATE public.expenses SET status = 'CONFIRMED' WHERE template_id = v_tpl AND status = 'PLANNED' RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107_monthly_confirmed_id', v_exp::text, true);
    v_n := public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    SELECT target_date, billing_cycle INTO v_date, v_cycle FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED';
    IF v_n <> 1 OR v_date <> DATE '2026-04-15' OR v_cycle <> '2026-04' THEN
        RAISE EXCEPTION 'FAIL: R107A monthly next month after confirmed cycle (n=%, date=%, cycle=%)', v_n, v_date, v_cycle;
    END IF;
    -- Duplicate PLANNED rows are cleaned to the earliest one (TS dedupe_monthly_planned_expenses delegation).
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date)
    VALUES (v_b, v_tpl, '2026-05', 'R107 monthly dup', '정기 구독', 'PLANNED', DATE '2026-05-15');
    PERFORM public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    IF (SELECT count(*) FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED') <> 1
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED' AND target_date = DATE '2026-04-15') THEN
        RAISE EXCEPTION 'FAIL: R107A monthly duplicate PLANNED cleanup did not keep the earliest row';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- MONTHLY_DAY: billing day 31 clamps to the month's last day.
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_b, 'R107 monthly 31', '정기 구독', 'MONTHLY_DAY', 31, 1000, 'WALLET') RETURNING id INTO v_tpl;
    PERFORM public.generate_subscription_expenses_core(v_b, DATE '2026-02-10');
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = v_tpl AND status = 'PLANNED' AND target_date = DATE '2026-02-28' AND billing_cycle = '2026-02'
          AND payment_method = 'WALLET' AND point_platform IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A monthly last-day clamp or WALLET point_platform';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- MONTHLY_DAY: billing day already passed this month -> next month.
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_b, 'R107 monthly 5', '정기 구독', 'MONTHLY_DAY', 5, 1000, 'WALLET') RETURNING id INTO v_tpl;
    PERFORM public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = v_tpl AND status = 'PLANNED' AND target_date = DATE '2026-04-05' AND billing_cycle = '2026-04'
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A monthly passed billing day did not move to next month';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- INTERVAL_30: nothing paid yet -> today; re-run keeps one PLANNED; a second PLANNED is rejected by the index.
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_b, 'R107 interval 30', '정기 구독', 'INTERVAL_30', 30, 3300, 'GALAXY_STORE') RETURNING id INTO v_tpl;
    v_n := public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    v_n := v_n + public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    IF v_n <> 1 OR NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = v_tpl AND status = 'PLANNED' AND target_date = DATE '2026-03-10' AND billing_cycle IS NULL
          AND point_platform = 'GALAXY_STORE'
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A interval first cycle or re-run (n=%)', v_n;
    END IF;
    BEGIN
        INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date)
        VALUES (v_b, v_tpl, 'R107 interval dup', '정기 구독', 'PLANNED', DATE '2026-04-09');
        RAISE EXCEPTION 'FAIL: R107A second interval PLANNED row was accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- INTERVAL_30 with interval_days 15: latest CONFIRMED + 15 days (TS "설정된 일수만큼 연장").
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_b, 'R107 interval 15', '정기 구독', 'INTERVAL_30', 15, 1100, 'WALLET') RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date)
    VALUES (v_b, v_tpl, 'R107 interval old', '정기 구독', 'CONFIRMED', DATE '2026-02-01'),
           (v_b, v_tpl, 'R107 interval latest', '정기 구독', 'CONFIRMED', DATE '2026-03-01');
    PERFORM public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED' AND target_date = DATE '2026-03-16') THEN
        RAISE EXCEPTION 'FAIL: R107A interval latest CONFIRMED + interval_days';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- VERSION_PASS: only official VERSION schedules that have not ended; one row per schedule.
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_official)
    VALUES (v_game, 'R107 v1', 'VERSION', DATE '2026-03-20', DATE '2026-04-30', true),
           (v_game, 'R107 ended', 'VERSION', DATE '2026-01-01', DATE '2026-03-01', true),
           (v_game, 'R107 unofficial', 'VERSION', DATE '2026-03-20', DATE '2026-05-01', false),
           (v_game, 'R107 pickup', 'PICKUP', DATE '2026-03-20', DATE '2026-04-01', true);
    INSERT INTO public.subscription_templates(user_id, game_id, title, category, cycle_type, default_price, payment_method)
    VALUES (v_b, v_game, 'R107 pass', '게임', 'VERSION_PASS', 22000, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    v_n := public.generate_subscription_expenses_core(v_b, DATE '2026-03-10');
    SELECT title INTO v_title FROM public.expenses WHERE template_id = v_tpl;
    IF v_n <> 1 OR v_title <> 'R107 pass (R107 v1)' OR NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE template_id = v_tpl AND game_id = v_game AND target_date = DATE '2026-03-20'
          AND start_date = DATE '2026-03-20' AND end_date = DATE '2026-04-30' AND billing_cycle IS NULL
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A version pass rows (n=%, title=%)', v_n, v_title;
    END IF;
    IF public.generate_subscription_expenses_core(v_b, DATE '2026-03-10') <> 0 THEN
        RAISE EXCEPTION 'FAIL: R107A version pass re-run created another row';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- Pending account deletion: the core does nothing for that user.
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_b, 'R107 pending', '정기 구독', 'MONTHLY_DAY', 15, 1000, 'WALLET') RETURNING id INTO v_tpl;
    INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status) VALUES (v_b, repeat('7', 64), 'PENDING');
    IF public.generate_subscription_expenses_core(v_b, DATE '2026-03-10') <> 0
       OR EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl) THEN
        RAISE EXCEPTION 'FAIL: R107A core generated rows for a pending-deletion user';
    END IF;
    DELETE FROM public.account_deletion_requests WHERE user_id = v_b AND status_token_hash = repeat('7', 64);
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- Templates for the authenticated RPC checks below (no PLANNED row yet: created after the last core call).
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_b, 'R107 advance 30', '정기 구독', 'INTERVAL_30', 30, 5500, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    PERFORM set_config('chronoledger.r107_advance30_tpl', v_tpl::text, true);
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date)
    VALUES (v_b, v_tpl, 'R107 advance paid', '정기 구독', 'CONFIRMED', DATE '2026-04-01') RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107_advance30_paid', v_exp::text, true);
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_b, 'R107 advance 15', '정기 구독', 'INTERVAL_30', 15, 1500, 'WALLET') RETURNING id INTO v_tpl;
    PERFORM set_config('chronoledger.r107_advance15_tpl', v_tpl::text, true);
END $$;
\echo PASS: R107A-01 core ports MONTHLY_DAY/INTERVAL_30/VERSION_PASS date rules, idempotency, interval unique index and pending skip

-- R107A-02: DB fixture role runs the daily batch: user A is processed even when user B's template fails (A-5, A-7).
DO $$
DECLARE
    v_a UUID := current_setting('chronoledger.test_user_id')::uuid;
    v_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_tpl_a UUID;
    v_tpl_a_interval UUID;
    v_tpl_bad UUID;
    v_a_planned UUID;
BEGIN
    UPDATE public.subscription_templates SET is_active = false WHERE user_id = v_a AND is_active;
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_a, 'R107 batch A', '정기 구독', 'MONTHLY_DAY', 1, 1000, 'WALLET') RETURNING id INTO v_tpl_a;
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_a, 'R107 batch A interval', '정기 구독', 'INTERVAL_30', 30, 1000, 'WALLET') RETURNING id INTO v_tpl_a_interval;
    -- expenses.category CHECK rejects this category, so user B's generation fails inside the batch and the batch's
    -- per-user subtransaction rolls back every row it created for B (B's other active templates included).
    INSERT INTO public.subscription_templates(user_id, title, category, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_b, 'R107 batch bad', 'R107 invalid category', 'MONTHLY_DAY', 1, 1000, 'WALLET') RETURNING id INTO v_tpl_bad;

    PERFORM public.run_daily_subscription_automation();

    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl_a AND status = 'PLANNED')
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl_a_interval AND status = 'PLANNED') THEN
        RAISE EXCEPTION 'FAIL: R107A batch did not generate user A rows after user B failed';
    END IF;
    IF EXISTS (SELECT 1 FROM public.expenses WHERE template_id = v_tpl_bad) THEN
        RAISE EXCEPTION 'FAIL: R107A batch kept a partial row for the failing user';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl_bad;
    SELECT id INTO v_a_planned FROM public.expenses WHERE template_id = v_tpl_a_interval AND status = 'PLANNED';
    PERFORM set_config('chronoledger.r107_a_interval_planned', v_a_planned::text, true);

    IF (SELECT count(*) FROM cron.job WHERE jobname = 'chronoledger-subscription-daily' AND schedule = '50 23 * * *') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R107A cron job chronoledger-subscription-daily missing or duplicated';
    END IF;
    IF has_function_privilege('authenticated', 'public.generate_subscription_expenses_core(uuid,date)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.run_daily_subscription_automation()', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.ensure_subscription_expenses()', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.advance_interval_subscription(uuid,date,date)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.rollback_interval_subscription(uuid)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.ensure_subscription_expenses()', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R107A function privileges';
    END IF;
END $$;
\echo PASS: R107A-02 daily batch isolates a failing user, cron registered once, function privileges

-- R107A-03: authenticated user B: advance/rollback rules (TS calculateNext/Rollback ports), IDOR, internal functions denied.
SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_tpl30 UUID := current_setting('chronoledger.r107_advance30_tpl')::uuid;
    v_tpl15 UUID := current_setting('chronoledger.r107_advance15_tpl')::uuid;
    v_paid UUID := current_setting('chronoledger.r107_advance30_paid')::uuid;
    v_a_planned UUID := current_setting('chronoledger.r107_a_interval_planned')::uuid;
    v_date DATE;
BEGIN
    -- Early payment keeps the remaining days: original 04-10 paid 04-01 -> 05-10.
    IF NOT public.advance_interval_subscription(v_tpl30, DATE '2026-04-10', DATE '2026-04-01') THEN
        RAISE EXCEPTION 'FAIL: R107A advance returned false for an early payment';
    END IF;
    SELECT target_date INTO v_date FROM public.expenses WHERE template_id = v_tpl30 AND status = 'PLANNED';
    IF v_date <> DATE '2026-05-10' THEN
        RAISE EXCEPTION 'FAIL: R107A advance early payment date %', v_date;
    END IF;
    IF public.advance_interval_subscription(v_tpl30, DATE '2026-05-10', DATE '2026-05-10') THEN
        RAISE EXCEPTION 'FAIL: R107A advance created a second PLANNED row';
    END IF;
    -- Refund rollback moves the PLANNED row back by interval_days: 05-10 -> 04-10.
    IF NOT public.rollback_interval_subscription(v_paid) THEN
        RAISE EXCEPTION 'FAIL: R107A rollback returned false';
    END IF;
    SELECT target_date INTO v_date FROM public.expenses WHERE template_id = v_tpl30 AND status = 'PLANNED';
    IF v_date <> DATE '2026-04-10' THEN
        RAISE EXCEPTION 'FAIL: R107A rollback date %', v_date;
    END IF;
    -- On-time payment with interval 15: payment date + 15.
    IF NOT public.advance_interval_subscription(v_tpl15, DATE '2026-04-01', DATE '2026-04-01') THEN
        RAISE EXCEPTION 'FAIL: R107A advance returned false for an on-time payment';
    END IF;
    SELECT target_date INTO v_date FROM public.expenses WHERE template_id = v_tpl15 AND status = 'PLANNED';
    IF v_date <> DATE '2026-04-16' THEN
        RAISE EXCEPTION 'FAIL: R107A advance interval 15 date %', v_date;
    END IF;
    -- Non-interval expense: rollback does nothing.
    IF public.rollback_interval_subscription(current_setting('chronoledger.r107_monthly_confirmed_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R107A rollback changed a non-interval template';
    END IF;
    -- IDOR: user A's interval row is not touched.
    SELECT target_date INTO v_date FROM public.expenses WHERE id = v_a_planned;
    IF v_date IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R107A user B can read user A expenses';
    END IF;
    IF public.rollback_interval_subscription(v_a_planned) THEN
        RAISE EXCEPTION 'FAIL: R107A user B rolled back user A interval row';
    END IF;

    BEGIN
        PERFORM public.generate_subscription_expenses_core(auth.uid(), DATE '2026-03-10');
        RAISE EXCEPTION 'FAIL: R107A authenticated executed generate_subscription_expenses_core';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.run_daily_subscription_automation();
        RAISE EXCEPTION 'FAIL: R107A authenticated executed run_daily_subscription_automation';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    -- The lazy RPC runs with the server's KST date and needs no arguments.
    PERFORM public.ensure_subscription_expenses();
END $$;
RESET ROLE;

DO $$
DECLARE
    v_a_planned UUID := current_setting('chronoledger.r107_a_interval_planned')::uuid;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.expenses
        WHERE id = v_a_planned AND status = 'PLANNED' AND target_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date
    ) THEN
        RAISE EXCEPTION 'FAIL: R107A user A interval row changed after user B rollback attempt';
    END IF;
END $$;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.ensure_subscription_expenses();
        RAISE EXCEPTION 'FAIL: R107A anon executed ensure_subscription_expenses';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.advance_interval_subscription(gen_random_uuid(), NULL, DATE '2026-04-01');
        RAISE EXCEPTION 'FAIL: R107A anon executed advance_interval_subscription';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R107A-03 advance/rollback date rules, IDOR, internal function denial, lazy RPC and anon denial

-- ============================================================================
-- R109: game-assets public bucket, admin-only write policies, pickup https icons,
-- approve_schedule_request(UUID, JSONB) icon overrides.
-- ============================================================================

-- R109-01) Fixture role: bucket settings, policy set, single RPC overload, validator, request fixtures.
DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_other UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_req UUID;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM storage.buckets
        WHERE id = 'game-assets' AND public = true AND file_size_limit = 102400 AND allowed_mime_types = ARRAY['image/webp']
    ) THEN
        RAISE EXCEPTION 'FAIL: R109 game-assets bucket missing or misconfigured';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'user-icons' AND public = false) THEN
        RAISE EXCEPTION 'FAIL: R109 user-icons bucket must stay private';
    END IF;
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname IN ('Public read game assets', 'Admins insert game assets', 'Admins update game assets', 'Admins delete game assets')) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R109 game-assets policies missing';
    END IF;
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname IN ('Users read own icons', 'Users upload own icons', 'Users update own icons', 'Users delete own icons')) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R109 user-icons policies changed';
    END IF;
    IF (SELECT array_agg(oid::regprocedure::text) FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace AND proname = 'approve_schedule_request')
       <> ARRAY['approve_schedule_request(uuid,jsonb,boolean)'] THEN
        -- R155 added p_is_recurring_content; still a single overload (S8).
        RAISE EXCEPTION 'FAIL: R109/R155 approve_schedule_request must have only the (uuid, jsonb, boolean) overload';
    END IF;
    IF has_function_privilege('anon', 'public.approve_schedule_request(uuid, jsonb, boolean)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.approve_schedule_request(uuid, jsonb, boolean)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R109 approve_schedule_request grants are wrong';
    END IF;
    IF NOT public.is_valid_pickup_new_characters('[{"name":"storage","icon_url":"https://r173test.supabase.co/storage/v1/object/public/game-assets/games/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.webp"}]'::jsonb)
       OR NOT public.is_valid_pickup_new_characters('[{"name":"data","icon_url":"data:image/webp;base64,AAAA"}]'::jsonb)
       OR public.is_valid_pickup_new_characters('[{"name":"plain","icon_url":"http://example.invalid/a.webp"}]'::jsonb)
       OR public.is_valid_pickup_new_characters(jsonb_build_array(jsonb_build_object('name','large','icon_url','https://'||repeat('a',150000)))) THEN
        RAISE EXCEPTION 'FAIL: R109 pickup proposal icon validation is wrong';
    END IF;

    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, pickup_new_characters, start_date, end_date)
    VALUES (v_other, v_game, 'R109 override request', 'PICKUP',
            jsonb_build_array(
                jsonb_build_object('name', 'R109 override A', 'icon_url', 'data:image/webp;base64,AAAA'),
                jsonb_build_object('name', 'R109 override B', 'icon_url', 'data:image/webp;base64,BBBB'),
                jsonb_build_object('name', 'R109 override C', 'icon_url', 'https://r173test.supabase.co/storage/v1/object/public/game-assets/characters/' || v_game::text || '/' || repeat('cc', 32) || '.webp')
            ),
            CURRENT_DATE, CURRENT_DATE)
    RETURNING id INTO v_req;
    PERFORM set_config('chronoledger.r109_override_req', v_req::text, true);

    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, pickup_new_characters, start_date, end_date)
    VALUES (v_other, v_game, 'R109 legacy request', 'PICKUP',
            '[{"name":"R109 legacy","icon_url":"data:image/webp;base64,DDDD"}]'::jsonb, CURRENT_DATE, CURRENT_DATE)
    RETURNING id INTO v_req;
    PERFORM set_config('chronoledger.r109_legacy_req', v_req::text, true);

    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, pickup_new_characters, start_date, end_date)
    VALUES (v_other, v_game, 'R109 invalid override request', 'PICKUP',
            '[{"name":"R109 invalid","icon_url":null}]'::jsonb, CURRENT_DATE, CURRENT_DATE)
    RETURNING id INTO v_req;
    PERFORM set_config('chronoledger.r109_invalid_req', v_req::text, true);

    PERFORM set_config('chronoledger.r109_game_path', 'games/' || md5('r109-game') || md5('r109-game-2') || '.webp', true);
    PERFORM set_config('chronoledger.r109_char_path', 'characters/' || v_game::text || '/' || md5('r109-char') || md5('r109-char-2') || '.webp', true);
END $$;
\echo PASS: R109-01 game-assets bucket/policies, single approve_schedule_request overload, pickup https validation

-- R109-02) anon: public read allowed, any write rejected.
SET LOCAL ROLE anon;
DO $$
BEGIN
    PERFORM count(*) FROM storage.objects WHERE bucket_id = 'game-assets';
    BEGIN
        INSERT INTO storage.objects(bucket_id, name) VALUES ('game-assets', current_setting('chronoledger.r109_game_path'));
        RAISE EXCEPTION 'FAIL: R109 anon inserted a game asset';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R109-03) Non-admin authenticated user B: game-assets writes rejected, own user-icons upload still allowed.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated')::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_rows INT;
BEGIN
    BEGIN
        INSERT INTO storage.objects(bucket_id, name) VALUES ('game-assets', current_setting('chronoledger.r109_game_path'));
        RAISE EXCEPTION 'FAIL: R109 non-admin inserted a game asset';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.approve_schedule_request(
            current_setting('chronoledger.r109_override_req')::uuid,
            '{"R109 override A":"https://example.invalid/a.webp"}'::jsonb
        );
        RAISE EXCEPTION 'FAIL: R109 non-admin approved a schedule request';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '관리자 권한이 필요합니다.' THEN RAISE; END IF;
    END;
    INSERT INTO storage.objects(bucket_id, name)
    VALUES ('user-icons', current_setting('chronoledger.other_user_id') || '/profile.webp');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R109 user-icons own-folder upload broke'; END IF;
END $$;
RESET ROLE;

-- R109-04) Admin (JWT app_metadata.role=admin): valid paths written, invalid paths rejected.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game TEXT := current_setting('chronoledger.r13_game_id');
    v_hash TEXT := md5('r109-bad') || md5('r109-bad-2');
    v_path TEXT;
    v_rows INT;
BEGIN
    INSERT INTO storage.objects(bucket_id, name) VALUES ('game-assets', current_setting('chronoledger.r109_game_path'));
    INSERT INTO storage.objects(bucket_id, name) VALUES ('game-assets', current_setting('chronoledger.r109_char_path'));
    FOREACH v_path IN ARRAY ARRAY[
        'games/' || left(v_hash, 63) || '.webp',
        'games/' || upper(v_hash) || '.webp',
        'games/' || v_hash || '.png',
        'games/sub/' || v_hash || '.webp',
        'icons/' || v_hash || '.webp',
        'characters/' || v_hash || '.webp',
        'characters/' || v_game || '/../' || v_hash || '.webp',
        'characters/not-a-game-id-not-a-game-id-not-a-gam/' || v_hash || '.webp'
    ] LOOP
        BEGIN
            INSERT INTO storage.objects(bucket_id, name) VALUES ('game-assets', v_path);
            RAISE EXCEPTION 'FAIL: R109 admin inserted invalid game asset path %', v_path;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END LOOP;

    UPDATE storage.objects SET metadata = '{"r109":true}'::jsonb
    WHERE bucket_id = 'game-assets' AND name = current_setting('chronoledger.r109_game_path');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R109 admin could not update a game asset'; END IF;
    BEGIN
        UPDATE storage.objects SET name = 'games/renamed.webp'
        WHERE bucket_id = 'game-assets' AND name = current_setting('chronoledger.r109_game_path');
        RAISE EXCEPTION 'FAIL: R109 admin renamed a game asset to an invalid path';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R109-05) Non-admin user B cannot update or delete the admin's game assets (RLS hides them from writes).
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated')::text,
    true
);
SELECT set_config('storage.allow_delete_query', 'true', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_rows INT;
BEGIN
    IF (SELECT count(*) FROM storage.objects WHERE bucket_id = 'game-assets'
        AND name IN (current_setting('chronoledger.r109_game_path'), current_setting('chronoledger.r109_char_path'))) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R109 authenticated user cannot read public game assets';
    END IF;
    UPDATE storage.objects SET metadata = '{"r109":"hijack"}'::jsonb
    WHERE bucket_id = 'game-assets' AND name = current_setting('chronoledger.r109_game_path');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN RAISE EXCEPTION 'FAIL: R109 non-admin updated a game asset'; END IF;
    DELETE FROM storage.objects
    WHERE bucket_id = 'game-assets' AND name = current_setting('chronoledger.r109_game_path');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN RAISE EXCEPTION 'FAIL: R109 non-admin deleted a game asset'; END IF;
    BEGIN
        UPDATE storage.objects SET bucket_id = 'game-assets', name = current_setting('chronoledger.r109_game_path') || '.moved'
        WHERE bucket_id = 'user-icons' AND name = current_setting('chronoledger.other_user_id') || '/profile.webp';
        RAISE EXCEPTION 'FAIL: R109 non-admin moved an own icon into game-assets';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

-- R109-06) Admin: delete a game asset; approve_schedule_request applies overrides and stays backward compatible.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_rows INT;
    v_storage_url TEXT := 'https://r173test.supabase.co/storage/v1/object/public/game-assets/' || current_setting('chronoledger.r109_char_path');
BEGIN
    DELETE FROM storage.objects
    WHERE bucket_id = 'game-assets' AND name = current_setting('chronoledger.r109_game_path');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R109 admin could not delete a game asset'; END IF;

    -- A: override URL, B: empty override -> NULL icon, C: no key -> proposal icon (a managed URL).
    PERFORM public.approve_schedule_request(
        current_setting('chronoledger.r109_override_req')::uuid,
        jsonb_build_object('R109 override A', v_storage_url, 'R109 override B', '')
    );
    -- R109-CLEANUP: a legacy single-argument call cannot copy the proposal's Data URL into the catalog.
    BEGIN
        PERFORM public.approve_schedule_request(current_setting('chronoledger.r109_legacy_req')::uuid);
        RAISE EXCEPTION 'FAIL: R109-CLEANUP approval stored a proposal Data URL in the catalog';
    EXCEPTION WHEN check_violation THEN NULL; END;

    BEGIN
        PERFORM public.approve_schedule_request(
            current_setting('chronoledger.r109_invalid_req')::uuid,
            '{"R109 invalid":"http://example.invalid/a.webp"}'::jsonb
        );
        RAISE EXCEPTION 'FAIL: R109 invalid icon override was accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM <> '픽업 캐릭터 아이콘 주소가 올바르지 않습니다.' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
SELECT set_config('storage.allow_delete_query', 'false', true);

DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_storage_url TEXT := 'https://r173test.supabase.co/storage/v1/object/public/game-assets/' || current_setting('chronoledger.r109_char_path');
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R109 override A' AND default_icon_url = v_storage_url AND is_pickup_only)
       OR NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R109 override B' AND default_icon_url IS NULL)
       OR NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R109 override C' AND default_icon_url LIKE '%/' || repeat('cc', 32) || '.webp')
       OR EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R109 legacy') THEN
        RAISE EXCEPTION 'FAIL: R109 approve_schedule_request icon overrides were not applied';
    END IF;
    IF (SELECT cardinality(pickup_character_ids) FROM public.game_schedules WHERE game_id = v_game AND title = 'R109 override request') <> 3 THEN
        RAISE EXCEPTION 'FAIL: R109 approved schedule did not link all new pickup characters';
    END IF;
    IF (SELECT request_status FROM public.schedule_requests WHERE id = current_setting('chronoledger.r109_override_req')::uuid) <> 'APPROVED'
       OR (SELECT request_status FROM public.schedule_requests WHERE id = current_setting('chronoledger.r109_legacy_req')::uuid) <> 'PENDING'
       OR (SELECT request_status FROM public.schedule_requests WHERE id = current_setting('chronoledger.r109_invalid_req')::uuid) <> 'PENDING'
       OR EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R109 invalid') THEN
        RAISE EXCEPTION 'FAIL: R109 request status or invalid-override rollback is wrong';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE source_id = current_setting('chronoledger.r109_override_req')::uuid AND kind = 'REQUEST_APPROVED') THEN
        RAISE EXCEPTION 'FAIL: R109 approve_schedule_request lost the R84 approval notification';
    END IF;
END $$;
\echo PASS: R109-02~06 anon/non-admin write denial, admin path rules, user-icons unchanged, pickup icon overrides and legacy Data URL refusal

-- R173 / R109-CLEANUP: catalog icons accept only the game-assets bucket (plus bundled images for games);
-- request icons also accept WebP Data URLs until an admin uploads them.
DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.r13_game_id')::uuid;
    v_user UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_hash TEXT := repeat('0a', 32);
    v_base TEXT := 'https://r173test.supabase.co/storage/v1/object/public/game-assets/';
    v_url TEXT;
BEGIN
    IF NOT public.is_game_asset_url(v_base || 'games/' || v_hash || '.webp')
       OR NOT public.is_game_asset_url(v_base || 'characters/' || v_game::text || '/' || v_hash || '.webp') THEN
        RAISE EXCEPTION 'FAIL: R173 a managed game-assets URL was rejected';
    END IF;

    UPDATE public.games SET default_icon_url = v_base || 'games/' || v_hash || '.webp' WHERE id = v_game;
    UPDATE public.games SET default_icon_url = '/assets/games/star_rail.png' WHERE id = v_game;
    INSERT INTO public.game_characters(game_id, name, default_icon_url)
    VALUES (v_game, 'R173 managed', v_base || 'characters/' || v_game::text || '/' || v_hash || '.webp'),
           (v_game, 'R173 none', NULL);

    FOREACH v_url IN ARRAY ARRAY[
        'https://example.invalid/icon.webp',
        'http://r173test.supabase.co/storage/v1/object/public/game-assets/games/' || v_hash || '.webp',
        'https://r173test.supabase.co.example.invalid/storage/v1/object/public/game-assets/games/' || v_hash || '.webp',
        'https://example.invalid/?u=' || v_base || 'games/' || v_hash || '.webp',
        'https://r173test.supabase.co/storage/v1/object/public/user-icons/games/' || v_hash || '.webp',
        v_base || 'games/../' || v_hash || '.webp',
        v_base || 'games/' || v_hash || '.webp?x=1',
        v_base || 'games/' || v_hash || E'.webp\n',
        '//example.invalid/icon.webp',
        '/assets/games/../../icon.webp',
        'data:image/svg+xml;base64,AAAA'
    ] LOOP
        IF public.is_game_asset_url(v_url) THEN RAISE EXCEPTION 'FAIL: R173 is_game_asset_url accepted %', v_url; END IF;
        BEGIN
            UPDATE public.games SET default_icon_url = v_url WHERE id = v_game;
            RAISE EXCEPTION 'FAIL: R173 games accepted %', v_url;
        EXCEPTION WHEN check_violation THEN NULL; END;
        BEGIN
            INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (v_game, 'R173 bad', v_url);
            RAISE EXCEPTION 'FAIL: R173 game_characters accepted %', v_url;
        EXCEPTION WHEN check_violation THEN NULL; END;
        BEGIN
            INSERT INTO public.character_requests(user_id, game_id, name, default_icon_url) VALUES (v_user, v_game, 'R173 bad', v_url);
            RAISE EXCEPTION 'FAIL: R173 character_requests accepted %', v_url;
        EXCEPTION WHEN check_violation THEN NULL; END;
        IF public.is_valid_pickup_new_characters(jsonb_build_array(jsonb_build_object('name', 'bad', 'icon_url', v_url))) THEN
            RAISE EXCEPTION 'FAIL: R173 pickup proposal accepted %', v_url;
        END IF;
    END LOOP;
    DELETE FROM public.game_characters WHERE game_id = v_game AND name LIKE 'R173 %';

    BEGIN
        UPDATE public.games SET default_icon_url = 'data:image/webp;base64,AAAA' WHERE id = v_game;
        RAISE EXCEPTION 'FAIL: R109-CLEANUP games accepted a Data URL';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO public.game_characters(game_id, name, default_icon_url) VALUES (v_game, 'R109 data', 'data:image/webp;base64,AAAA');
        RAISE EXCEPTION 'FAIL: R109-CLEANUP game_characters accepted a Data URL';
    EXCEPTION WHEN check_violation THEN NULL; END;
END $$;

-- R173: the CHECK functions must be callable by the role that writes the rows.
SET LOCAL ROLE authenticated;
INSERT INTO public.character_requests(user_id, game_id, name, default_icon_url)
VALUES (auth.uid(), current_setting('chronoledger.r13_game_id')::uuid, 'R173 user request', 'data:image/webp;base64,AAAA');
RESET ROLE;
\echo PASS: R173/R109-CLEANUP catalog icons limited to game-assets and bundled game images, request icons keep WebP Data URLs

-- ============================================================================
-- R107-C: per-template auto confirm (spec docs/r107-recurring-expense-automation-spec.md §5, C-1..C-10).
-- Fresh fixture users C (auto confirm owner), D (pending deletion) and E (expense_due_today=false) keep the matrix
-- independent from users A/B. Fixed past dates (p_today 2026-10-01) keep window/month checks deterministic.
-- ============================================================================
SELECT gen_random_uuid() AS r107c_user_c \gset
SELECT gen_random_uuid() AS r107c_user_d \gset
SELECT gen_random_uuid() AS r107c_user_e \gset
SELECT set_config('chronoledger.r107c_user_c', :'r107c_user_c', true);
SELECT set_config('chronoledger.r107c_user_d', :'r107c_user_d', true);
SELECT set_config('chronoledger.r107c_user_e', :'r107c_user_e', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
SELECT u.id, 'authenticated', 'authenticated', 'codex-sqltest-' || replace(u.id::text, '-', '') || '@example.invalid',
       '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
FROM (VALUES (:'r107c_user_c'::uuid), (:'r107c_user_d'::uuid), (:'r107c_user_e'::uuid)) AS u(id);

-- R107C-01) Fixture role: schema, constraint, privileges (C-10) and the eligibility matrix (C-2..C-4, C-6, C-8).
DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_d UUID := current_setting('chronoledger.r107c_user_d')::uuid;
    v_b UUID := current_setting('chronoledger.other_user_id')::uuid;
    v_cut TIMESTAMPTZ := TIMESTAMPTZ '2026-09-01 09:00:00+09';
    v_game UUID;
    v_sched UUID;
    v_tpl UUID;
    v_exp UUID;
    v_n INTEGER;
    v_fn TEXT;
BEGIN
    UPDATE public.user_finances SET total_asset = 100000 WHERE user_id = v_c;
    UPDATE public.user_finances SET total_asset = 100000 WHERE user_id = v_d;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'subscription_templates'
                   AND column_name = 'auto_confirm' AND column_default = 'false' AND is_nullable = 'NO')
       OR (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'expenses'
           AND column_name IN ('auto_confirmed_at', 'auto_confirm_blocked')) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R107C columns missing';
    END IF;
    BEGIN
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method, auto_confirm)
        VALUES (v_c, 'R107C wallet auto', 'MONTHLY_DAY', 1, 1000, 'WALLET', true);
        RAISE EXCEPTION 'FAIL: R107C WALLET template accepted auto_confirm';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- C-10: internal functions are service_role only; public RPC grants are unchanged.
    FOREACH v_fn IN ARRAY ARRAY[
        'public._process_expense_payment_core(uuid,uuid,bigint,bigint,bigint,bigint,character varying,character varying,boolean,date,bigint,text)',
        'public._advance_interval_subscription_core(uuid,uuid,date,date)',
        'public._rollback_interval_subscription_core(uuid,uuid)',
        'public.auto_confirm_due_expenses(uuid,date)',
        'public.run_daily_subscription_automation()'
    ] LOOP
        IF has_function_privilege('authenticated', v_fn, 'EXECUTE') OR has_function_privilege('anon', v_fn, 'EXECUTE')
           OR NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
            RAISE EXCEPTION 'FAIL: R107C privileges of %', v_fn;
        END IF;
    END LOOP;
    IF NOT has_function_privilege('authenticated', 'public.process_expense_payment(uuid,bigint,bigint,bigint,bigint,character varying,character varying,boolean,date,bigint,text)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.process_expense_payment(uuid,bigint,bigint,bigint,bigint,character varying,character varying,boolean,date,bigint,text)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.refund_expense_payment(uuid)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.advance_interval_subscription(uuid,date,date)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.rollback_interval_subscription(uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R107C public RPC privileges changed';
    END IF;

    INSERT INTO public.games(name, default_icon_url) VALUES ('R107C game ' || v_c::text, '/assets/games/r107c.webp') RETURNING id INTO v_game;
    INSERT INTO public.game_schedules(game_id, title, schedule_type, is_official, start_date, end_date)
    VALUES (v_game, 'R107C version', 'VERSION', true, DATE '2026-08-20', DATE '2026-09-30') RETURNING id INTO v_sched;
    PERFORM set_config('chronoledger.r107c_schedule', v_sched::text, true);

    -- Helper rows: every template gets exactly one PLANNED row created before the cutoff unless the case says otherwise.
    -- m1: MONTHLY_DAY GOOGLE_PLAY auto, due 09-30 (month boundary, C-4) -> confirmed, next cycle 2026-10 (C-6).
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C m1', 'MONTHLY_DAY', 30, 10000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount,
                                payment_method, point_platform, deduct_from_asset, created_at)
    VALUES (v_c, v_tpl, '2026-09', 'R107C m1', '정기 구독', 'PLANNED', DATE '2026-09-30', 10000, 10000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_m1_tpl', v_tpl::text, true);
    PERFORM set_config('chronoledger.r107c_m1', v_exp::text, true);
    -- i1: INTERVAL_30 GALAXY_STORE auto, due 09-29 (window start) -> confirmed, next 10-29 (C-6).
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C i1', 'INTERVAL_30', 30, 5000, 'GALAXY_STORE', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount,
                                payment_method, point_platform, deduct_from_asset, created_at)
    VALUES (v_c, v_tpl, 'R107C i1', '정기 구독', 'PLANNED', DATE '2026-09-29', 5000, 5000, 'GALAXY_STORE', 'GALAXY_STORE', true, v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_i1_tpl', v_tpl::text, true);
    PERFORM set_config('chronoledger.r107c_i1', v_exp::text, true);
    -- v1: VERSION_PASS GOOGLE_PLAY auto for the schedule above, ended 09-30 -> confirmed on the end date (R159), no extra row (C-6).
    INSERT INTO public.subscription_templates(user_id, game_id, title, category, cycle_type, default_price, payment_method, auto_confirm)
    VALUES (v_c, v_game, 'R107C v1', '게임', 'VERSION_PASS', 3000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, game_id, schedule_id, title, category, status, start_date, end_date, target_date,
                                original_price, final_amount, payment_method, point_platform, deduct_from_asset, created_at)
    VALUES (v_c, v_tpl, v_game, v_sched, 'R107C v1', '게임', 'PLANNED', DATE '2026-08-20', DATE '2026-09-30', DATE '2026-08-20',
            3000, 3000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_v1_tpl', v_tpl::text, true);
    PERFORM set_config('chronoledger.r107c_v1', v_exp::text, true);
    -- v2 (R159): the version started on 09-30 and is still running -> not confirmed on its start date.
    INSERT INTO public.subscription_templates(user_id, game_id, title, category, cycle_type, default_price, payment_method, auto_confirm)
    VALUES (v_c, v_game, 'R159 running pass', '게임', 'VERSION_PASS', 3000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, game_id, title, category, status, start_date, end_date, target_date,
                                original_price, final_amount, payment_method, point_platform, deduct_from_asset, created_at)
    VALUES (v_c, v_tpl, v_game, 'R159 running pass', '게임', 'PLANNED', DATE '2026-09-30', DATE '2026-10-20', DATE '2026-09-30',
            3000, 3000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, v_cut);
    -- Not confirmed (C-2): WALLET, option off, blocked, outside the window, created on p_today, forced failure (C-8).
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_c, 'R107C wallet', 'MONTHLY_DAY', 1, 1000, 'WALLET') RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount, payment_method, created_at)
    VALUES (v_c, v_tpl, '2026-10', 'R107C wallet', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'WALLET', v_cut);
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_c, 'R107C off', 'MONTHLY_DAY', 1, 1000, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_c, v_tpl, '2026-10', 'R107C off', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', v_cut);
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C blocked', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, auto_confirm_blocked, created_at)
    VALUES (v_c, v_tpl, 'R107C blocked', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, v_cut);
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C old', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_c, v_tpl, 'R107C old', '정기 구독', 'PLANNED', DATE '2026-09-28', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', v_cut);
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C sameday', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_c, v_tpl, 'R107C sameday', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', TIMESTAMPTZ '2026-10-01 00:00:00+09');
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C fail', 'MONTHLY_DAY', 30, 2000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_c, v_tpl, '2026-09', 'R107C fail', '정기 구독', 'PLANNED', DATE '2026-09-30', 2000, 2000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_fail', v_exp::text, true);
    -- C-3 manual comparison row: same price/store as m1, option off, paid by user C through process_expense_payment below.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_c, 'R107C manual', 'MONTHLY_DAY', 30, 10000, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount,
                                payment_method, point_platform, deduct_from_asset, created_at)
    VALUES (v_c, v_tpl, '2026-09', 'R107C manual', '정기 구독', 'PLANNED', DATE '2026-09-30', 10000, 10000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_manual', v_exp::text, true);

    -- IDOR (C-10): user B's eligible row and pending-deletion user D's row stay PLANNED.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_b, 'R107C other user', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_b, v_tpl, 'R107C other user', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_other', v_exp::text, true);
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_d, 'R107C pending', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_d, v_tpl, 'R107C pending', '정기 구독', 'PLANNED', DATE '2026-10-01', 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', v_cut)
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_pending', v_exp::text, true);
    INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status) VALUES (v_d, repeat('c', 64), 'PENDING');
END $$;

-- C-8: force one row to fail inside the payment (trigger dropped by the final ROLLBACK).
CREATE FUNCTION public.r107c_test_fail_one() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.id = current_setting('chronoledger.r107c_fail')::uuid AND NEW.status = 'CONFIRMED' THEN
        RAISE EXCEPTION 'R107C forced failure';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER r107c_test_fail_one BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.r107c_test_fail_one();

DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_d UUID := current_setting('chronoledger.r107c_user_d')::uuid;
    v_n INTEGER;
BEGIN
    v_n := public.auto_confirm_due_expenses(v_c, DATE '2026-10-01');
    IF v_n <> 3 THEN
        RAISE EXCEPTION 'FAIL: R107C expected 3 auto confirmed rows, got %', v_n;
    END IF;
    IF public.auto_confirm_due_expenses(v_d, DATE '2026-10-01') <> 0
       OR (SELECT status FROM public.expenses WHERE id = current_setting('chronoledger.r107c_pending')::uuid) <> 'PLANNED' THEN
        RAISE EXCEPTION 'FAIL: R107C confirmed a pending-deletion user row';
    END IF;
    -- Idempotent: a second run (cron retry) confirms nothing new.
    IF public.auto_confirm_due_expenses(v_c, DATE '2026-10-01') <> 0 THEN
        RAISE EXCEPTION 'FAIL: R107C second run confirmed again';
    END IF;
END $$;
DROP TRIGGER r107c_test_fail_one ON public.expenses;
DROP FUNCTION public.r107c_test_fail_one();

-- C-3 manual comparison: user C pays the twin row through the public wrapper (C-1).
SELECT set_config('request.jwt.claim.sub', :'r107c_user_c', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r107c_user_c', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    PERFORM public.process_expense_payment(
        current_setting('chronoledger.r107c_manual')::uuid, 10000, 0, 0, 0, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, DATE '2026-09-30'
    );
    BEGIN
        PERFORM public.process_expense_payment(
            current_setting('chronoledger.r107c_other')::uuid, 1000, 0, 0, 0, 'GOOGLE_PLAY', 'GOOGLE_PLAY', true, DATE '2026-09-30'
        );
        RAISE EXCEPTION 'FAIL: R107C wrapper paid another user expense';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '결제할 수 있는 본인 소유의 예정 지출이 아닙니다.' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public._process_expense_payment_core(
            auth.uid(), current_setting('chronoledger.r107c_manual')::uuid, 1, 0, 0, 0, NULL, 'WALLET', true, DATE '2026-09-30', NULL, NULL
        );
        RAISE EXCEPTION 'FAIL: R107C authenticated executed the payment core';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.auto_confirm_due_expenses(auth.uid(), DATE '2026-10-01');
        RAISE EXCEPTION 'FAIL: R107C authenticated executed auto_confirm_due_expenses';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT set_config('request.jwt.claim.sub', '', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.auto_confirm_due_expenses(gen_random_uuid(), DATE '2026-10-01');
        RAISE EXCEPTION 'FAIL: R107C anon executed auto_confirm_due_expenses';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_auto public.expenses%ROWTYPE;
    v_manual public.expenses%ROWTYPE;
    v_row public.expenses%ROWTYPE;
    v_asset BIGINT;
    v_n INTEGER;
BEGIN
    SELECT * INTO v_auto FROM public.expenses WHERE id = current_setting('chronoledger.r107c_m1')::uuid;
    SELECT * INTO v_manual FROM public.expenses WHERE id = current_setting('chronoledger.r107c_manual')::uuid;
    -- C-3/C-4: confirmed on the planned date (09-30 stays in September), snapshot price, store earn rate, asset deduction.
    IF v_auto.status <> 'CONFIRMED' OR v_auto.target_date <> DATE '2026-09-30' OR v_auto.auto_confirmed_at IS NULL
       OR v_auto.final_amount <> 10000 OR v_auto.earned_points <> 10 OR v_auto.used_points <> 0
       OR v_auto.payment_method <> 'WALLET' OR v_auto.point_platform <> 'GOOGLE_PLAY' OR NOT v_auto.deduct_from_asset THEN
        RAISE EXCEPTION 'FAIL: R107C auto confirmed values (status %, date %, final %, earned %)',
            v_auto.status, v_auto.target_date, v_auto.final_amount, v_auto.earned_points;
    END IF;
    IF (v_auto.final_amount, v_auto.earned_points, v_auto.payment_method, v_auto.point_platform, v_auto.deduct_from_asset, v_auto.target_date,
        v_auto.discount_amount, v_auto.point_discount_amount, v_auto.used_points)
       IS DISTINCT FROM
       (v_manual.final_amount, v_manual.earned_points, v_manual.payment_method, v_manual.point_platform, v_manual.deduct_from_asset, v_manual.target_date,
        v_manual.discount_amount, v_manual.point_discount_amount, v_manual.used_points)
       OR v_manual.auto_confirmed_at IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R107C auto confirm differs from the manual payment of the same input';
    END IF;
    IF (SELECT count(*) FROM public.store_point_transactions WHERE expense_id = v_auto.id AND transaction_type = 'EARN' AND amount = 10) <> 1
       OR (SELECT count(*) FROM public.store_point_transactions WHERE expense_id = v_manual.id AND transaction_type = 'EARN' AND amount = 10) <> 1
       OR EXISTS (SELECT 1 FROM public.store_point_transactions WHERE expense_id = v_auto.id AND transaction_type <> 'EARN') THEN
        RAISE EXCEPTION 'FAIL: R107C ledger rows of the auto confirmed payment';
    END IF;
    -- Assets: 100000 - m1 10000 - i1 5000 - v1 3000 - manual 10000 = 72000.
    SELECT total_asset INTO v_asset FROM public.user_finances WHERE user_id = v_c;
    IF v_asset <> 72000 THEN
        RAISE EXCEPTION 'FAIL: R107C total_asset % (expected 72000)', v_asset;
    END IF;
    IF (SELECT current_balance FROM public.store_wallets WHERE user_id = v_c AND platform = 'GOOGLE_PLAY') <> 20 + 3 THEN
        RAISE EXCEPTION 'FAIL: R107C GOOGLE_PLAY wallet balance';
    END IF;

    -- C-6: next cycles.
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = current_setting('chronoledger.r107c_m1_tpl')::uuid
                   AND status = 'PLANNED' AND billing_cycle = '2026-10' AND target_date = DATE '2026-10-30') THEN
        RAISE EXCEPTION 'FAIL: R107C MONTHLY_DAY next cycle missing';
    END IF;
    SELECT * INTO v_row FROM public.expenses WHERE id = current_setting('chronoledger.r107c_i1')::uuid;
    IF v_row.status <> 'CONFIRMED' OR v_row.earned_points <> 5 OR v_row.point_platform <> 'GALAXY_STORE'
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = current_setting('chronoledger.r107c_i1_tpl')::uuid
                      AND status = 'PLANNED' AND target_date = DATE '2026-10-29' AND NOT auto_confirm_blocked) THEN
        RAISE EXCEPTION 'FAIL: R107C INTERVAL_30 confirm or next cycle';
    END IF;
    IF (SELECT status FROM public.expenses WHERE id = current_setting('chronoledger.r107c_v1')::uuid) <> 'CONFIRMED'
       OR (SELECT count(*) FROM public.expenses WHERE template_id = current_setting('chronoledger.r107c_v1_tpl')::uuid) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R107C VERSION_PASS confirm created extra rows';
    END IF;
    IF (SELECT target_date FROM public.expenses WHERE id = current_setting('chronoledger.r107c_v1')::uuid) <> DATE '2026-09-30'
       OR (SELECT status FROM public.expenses WHERE user_id = v_c AND title = 'R159 running pass') <> 'PLANNED' THEN
        RAISE EXCEPTION 'FAIL: R159 version pass was not auto confirmed on the version end date';
    END IF;

    -- C-2/C-8: excluded rows and the failed row stay PLANNED; other users are untouched (C-10).
    SELECT count(*) INTO v_n FROM public.expenses
    WHERE user_id = v_c AND title IN ('R107C wallet', 'R107C off', 'R107C blocked', 'R107C old', 'R107C sameday', 'R107C fail')
      AND status = 'PLANNED' AND auto_confirmed_at IS NULL;
    IF v_n <> 6 THEN
        RAISE EXCEPTION 'FAIL: R107C excluded or failed rows changed (% of 6 still PLANNED)', v_n;
    END IF;
    IF (SELECT status FROM public.expenses WHERE id = current_setting('chronoledger.r107c_other')::uuid) <> 'PLANNED' THEN
        RAISE EXCEPTION 'FAIL: R107C touched another user row';
    END IF;
END $$;
\echo PASS: R107C-01 auto confirm matrix, snapshot/earn/asset equal to manual payment, month boundary, next cycles, failure isolation, privileges

-- R107C-02) User C refunds the auto confirmed INTERVAL_30 payment: assets and points restored, PLANNED rolled back and blocked
-- in the same transaction (C-7, D12). The legacy client rollback call does nothing afterwards. Restore marks rows blocked (D11).
DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_tpl UUID;
    v_old UUID;
    v_new UUID;
    v_inactive UUID;
    v_exp UUID;
BEGIN
    -- Non-latest refund: two CONFIRMED rows (09-01, 09-15) and PLANNED 10-15. Refunding the older one keeps the PLANNED date.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method)
    VALUES (v_c, 'R107C latest', 'INTERVAL_30', 30, 0, 'GOOGLE_PLAY') RETURNING id INTO v_tpl;
    PERFORM set_config('chronoledger.r107c_latest_tpl', v_tpl::text, true);
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, payment_method, deduct_from_asset)
    VALUES (v_c, v_tpl, 'R107C latest old', '정기 구독', 'CONFIRMED', DATE '2026-09-01', 'WALLET', false) RETURNING id INTO v_old;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, payment_method, deduct_from_asset)
    VALUES (v_c, v_tpl, 'R107C latest new', '정기 구독', 'CONFIRMED', DATE '2026-09-15', 'WALLET', false) RETURNING id INTO v_new;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, payment_method)
    VALUES (v_c, v_tpl, 'R107C latest planned', '정기 구독', 'PLANNED', DATE '2026-10-15', 'WALLET');
    PERFORM set_config('chronoledger.r107c_latest_old', v_old::text, true);
    PERFORM set_config('chronoledger.r107c_latest_new', v_new::text, true);
    -- Inactive template (R107A-REV-002): refund works and no rollback is attempted.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, is_active)
    VALUES (v_c, 'R107C inactive', 'INTERVAL_30', 30, 0, 'GOOGLE_PLAY', false) RETURNING id INTO v_inactive;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, payment_method, deduct_from_asset)
    VALUES (v_c, v_inactive, 'R107C inactive paid', '정기 구독', 'CONFIRMED', DATE '2026-09-10', 'WALLET', false) RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_inactive_paid', v_exp::text, true);
    -- Restore cases: MONTHLY planned cancel (restorable, blocked) and INTERVAL planned cancel while another PLANNED exists (23505).
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, cancellation_kind, target_date, payment_method)
    VALUES (v_c, current_setting('chronoledger.r107c_m1_tpl')::uuid, '2026-11', 'R107C restore monthly', '정기 구독', 'CANCELLED', 'PLANNED_CANCEL', DATE '2026-11-30', 'GOOGLE_PLAY')
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_restore_monthly', v_exp::text, true);
    INSERT INTO public.expenses(user_id, template_id, title, category, status, cancellation_kind, target_date, payment_method)
    VALUES (v_c, current_setting('chronoledger.r107c_i1_tpl')::uuid, 'R107C restore interval', '정기 구독', 'CANCELLED', 'PLANNED_CANCEL', DATE '2026-11-28', 'GALAXY_STORE')
    RETURNING id INTO v_exp;
    PERFORM set_config('chronoledger.r107c_restore_interval', v_exp::text, true);
END $$;

SELECT set_config('request.jwt.claim.sub', :'r107c_user_c', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r107c_user_c', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    PERFORM public.refund_expense_payment(current_setting('chronoledger.r107c_i1')::uuid);
    -- Older client still calls the rollback RPC after a refund: it must not roll back a second time.
    IF public.rollback_interval_subscription(current_setting('chronoledger.r107c_i1')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R107C legacy rollback ran after an atomic refund rollback';
    END IF;
    PERFORM public.refund_expense_payment(current_setting('chronoledger.r107c_latest_old')::uuid);
    PERFORM public.refund_expense_payment(current_setting('chronoledger.r107c_inactive_paid')::uuid);
    PERFORM public.restore_cancelled_expense(current_setting('chronoledger.r107c_restore_monthly')::uuid);
    BEGIN
        PERFORM public.restore_cancelled_expense(current_setting('chronoledger.r107c_restore_interval')::uuid);
        RAISE EXCEPTION 'FAIL: R107C restored a second INTERVAL_30 PLANNED row';
    EXCEPTION WHEN unique_violation THEN
        IF SQLERRM <> '같은 구독의 예정 지출이 이미 있어 복구할 수 없습니다.' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_planned public.expenses%ROWTYPE;
BEGIN
    IF (SELECT status || '/' || cancellation_kind FROM public.expenses WHERE id = current_setting('chronoledger.r107c_i1')::uuid) <> 'CANCELLED/PAYMENT_REFUND'
       OR (SELECT total_asset FROM public.user_finances WHERE user_id = v_c) <> 72000 + 5000 THEN
        RAISE EXCEPTION 'FAIL: R107C refund of the auto confirmed payment did not restore assets';
    END IF;
    SELECT * INTO v_planned FROM public.expenses
    WHERE template_id = current_setting('chronoledger.r107c_i1_tpl')::uuid AND status = 'PLANNED';
    IF v_planned.target_date <> DATE '2026-09-29' OR NOT v_planned.auto_confirm_blocked THEN
        RAISE EXCEPTION 'FAIL: R107C refund rollback date % / blocked %', v_planned.target_date, v_planned.auto_confirm_blocked;
    END IF;
    -- The rolled-back row is inside the window and old enough, yet the next cron run must not pay it again.
    UPDATE public.expenses SET created_at = TIMESTAMPTZ '2026-09-01 09:00:00+09' WHERE id = v_planned.id;
    PERFORM public.auto_confirm_due_expenses(v_c, DATE '2026-10-01');
    IF (SELECT status FROM public.expenses WHERE id = v_planned.id) <> 'PLANNED' THEN
        RAISE EXCEPTION 'FAIL: R107C cron re-confirmed a rolled-back PLANNED row';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE template_id = current_setting('chronoledger.r107c_latest_tpl')::uuid
                   AND status = 'PLANNED' AND target_date = DATE '2026-10-15' AND NOT auto_confirm_blocked) THEN
        RAISE EXCEPTION 'FAIL: R107C refunding a non-latest payment rolled the PLANNED row back';
    END IF;
    IF (SELECT status FROM public.expenses WHERE id = current_setting('chronoledger.r107c_inactive_paid')::uuid) <> 'CANCELLED' THEN
        RAISE EXCEPTION 'FAIL: R107C inactive template refund';
    END IF;
    IF (SELECT status || '/' || auto_confirm_blocked::text FROM public.expenses WHERE id = current_setting('chronoledger.r107c_restore_monthly')::uuid) <> 'PLANNED/true'
       OR (SELECT status FROM public.expenses WHERE id = current_setting('chronoledger.r107c_restore_interval')::uuid) <> 'CANCELLED' THEN
        RAISE EXCEPTION 'FAIL: R107C restore blocking or unique mapping';
    END IF;
END $$;
\echo PASS: R107C-02 refund restores assets and atomically rolls back INTERVAL_30 (blocked, latest only, inactive skipped), legacy rollback no-op, restore blocked/23505

-- R107C-03) Daily notifications (C-8, C-9): one EXPENSE_AUTO_CONFIRMED summary per user and day without amounts or titles,
-- none when expense_due_today=false, and a failed row due today still counts in EXPENSE_DUE_TODAY.
DO $$
DECLARE
    v_c UUID := current_setting('chronoledger.r107c_user_c')::uuid;
    v_e UUID := current_setting('chronoledger.r107c_user_e')::uuid;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_tpl UUID;
    v_exp UUID;
    v_notif public.notifications%ROWTYPE;
    v_expected INTEGER;
BEGIN
    -- A due-today row of user C whose payment fails stays PLANNED: the asset deduction needs the user_finances row removed here.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
    VALUES (v_c, 'R107C due today', 'INTERVAL_30', 30, 700, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
    VALUES (v_c, v_tpl, 'R107C due today', '정기 구독', 'PLANNED', v_today, 700, 700, 'GOOGLE_PLAY', 'GOOGLE_PLAY', NOW() - INTERVAL '3 days')
    RETURNING id INTO v_exp;
    DELETE FROM public.user_finances WHERE user_id = v_c;
    IF public.auto_confirm_due_expenses(v_c, v_today) <> 0 OR (SELECT status FROM public.expenses WHERE id = v_exp) <> 'PLANNED' THEN
        RAISE EXCEPTION 'FAIL: R107C failing due-today row was confirmed';
    END IF;

    -- User E: an auto confirmed row today but the summary setting is off.
    INSERT INTO public.notification_settings(user_id, expense_due_today) VALUES (v_e, false)
    ON CONFLICT (user_id) DO UPDATE SET expense_due_today = false;
    INSERT INTO public.expenses(user_id, title, category, status, target_date, payment_method, deduct_from_asset, auto_confirmed_at)
    VALUES (v_e, 'R107C E secret title', '정기 구독', 'CONFIRMED', v_today - 1, 'WALLET', false, NOW());

    PERFORM public.enqueue_daily_notifications();
    PERFORM public.enqueue_daily_notifications();

    SELECT count(*) INTO v_expected FROM public.expenses
    WHERE user_id = v_c AND auto_confirmed_at IS NOT NULL AND (auto_confirmed_at AT TIME ZONE 'Asia/Seoul')::date = v_today;
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_c AND kind = 'EXPENSE_AUTO_CONFIRMED') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R107C EXPENSE_AUTO_CONFIRMED is not one row per user and day';
    END IF;
    SELECT * INTO v_notif FROM public.notifications WHERE user_id = v_c AND kind = 'EXPENSE_AUTO_CONFIRMED';
    IF v_notif.title <> '오늘 자동 확정된 결제 ' || v_expected::text || '건'
       OR v_notif.body <> '자동 확정된 결제를 지출 관리에서 확인하세요. 잘못된 항목은 환불할 수 있습니다.'
       OR v_notif.link_path <> '/dashboard/expenses' OR v_notif.source_id <> v_c OR v_notif.scheduled_for <> v_today
       OR v_notif.title LIKE '%R107C%' OR v_notif.body LIKE '%10000%' OR v_notif.body LIKE '%R107C%' THEN
        RAISE EXCEPTION 'FAIL: R107C EXPENSE_AUTO_CONFIRMED content (%: %)', v_notif.title, v_notif.body;
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_e AND kind = 'EXPENSE_AUTO_CONFIRMED') THEN
        RAISE EXCEPTION 'FAIL: R107C summary created although expense_due_today=false';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_c AND kind = 'EXPENSE_DUE_TODAY' AND scheduled_for = v_today) THEN
        RAISE EXCEPTION 'FAIL: R107C failed due-today row is missing from EXPENSE_DUE_TODAY';
    END IF;

    -- The daily batch runs generation then auto confirm without raising (failing rows only warn).
    PERFORM public.run_daily_subscription_automation();
END $$;
\echo PASS: R107C-03 EXPENSE_AUTO_CONFIRMED summary once per user/day without amounts, setting off, failed row in DUE_TODAY, daily batch

-- R107C-REV-002) auto_confirmed_at only on non-PLANNED rows. The R107C-01..03 paths above (auto confirm, refund rollback,
-- restore) already ran with the constraint in place; here a fixture insert and the owner's direct update are rejected.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.expenses'::regclass AND conname = 'chk_expense_auto_confirmed_status' AND convalidated
    ) THEN
        RAISE EXCEPTION 'FAIL: R107C-REV-002 chk_expense_auto_confirmed_status missing or not validated';
    END IF;
    BEGIN
        INSERT INTO public.expenses(user_id, title, category, status, target_date, auto_confirmed_at)
        VALUES (current_setting('chronoledger.r107c_user_c')::uuid, 'R107C planned spoof', '기타', 'PLANNED', DATE '2026-10-01', NOW());
        RAISE EXCEPTION 'FAIL: R107C-REV-002 PLANNED row accepted auto_confirmed_at';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%chk_expense_auto_confirmed_status%' THEN RAISE; END IF;
    END;
END $$;
SELECT set_config('request.jwt.claim.sub', :'r107c_user_c', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r107c_user_c', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_exp UUID;
BEGIN
    SELECT id INTO v_exp FROM public.expenses WHERE title = 'R107C due today' AND status = 'PLANNED';
    IF v_exp IS NULL THEN
        RAISE EXCEPTION 'FAIL: R107C-REV-002 fixture PLANNED row missing';
    END IF;
    BEGIN
        UPDATE public.expenses SET auto_confirmed_at = NOW() WHERE id = v_exp;
        RAISE EXCEPTION 'FAIL: R107C-REV-002 owner stamped auto_confirmed_at on a PLANNED row';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%chk_expense_auto_confirmed_status%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R107C-REV-002 auto_confirmed_at rejected on PLANNED rows (fixture insert, owner update)

-- ============================================================================
-- R158) MONTHLY_DAY billing cycle: settling a moved cycle, never going back before a paid one, billing day change.
-- ============================================================================
SELECT gen_random_uuid() AS r158_user \gset
SELECT set_config('chronoledger.r158_user', :'r158_user', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
VALUES (:'r158_user'::uuid, 'authenticated', 'authenticated', 'codex-sqltest-' || replace(:'r158_user', '-', '') || '@example.invalid',
        '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

-- R158-01) Fixture role: settled cycle month and the next generated date, with fixed dates.
DO $$
DECLARE
    v_user UUID := current_setting('chronoledger.r158_user')::uuid;
    v_tpl UUID;
    v_exp UUID;
    v_cycle TEXT;
    v_next DATE;
    c RECORD;
BEGIN
    FOR c IN
        SELECT * FROM (VALUES
            -- name, billing day, stored cycle, planned date, new status, settle day, other paid cycle, expected cycle, expected next date
            ('moved earlier, paid ahead',        25, '2027-01', DATE '2026-12-25', 'CONFIRMED', DATE '2026-12-22', NULL,      '2026-12', DATE '2027-01-25'),
            ('moved earlier, cancelled',         25, '2027-01', DATE '2026-12-25', 'CANCELLED', DATE '2026-12-22', NULL,      '2026-12', DATE '2027-01-25'),
            ('moved later, paid ahead',           5, '2026-12', DATE '2027-01-05', 'CONFIRMED', DATE '2027-01-03', NULL,      '2027-01', DATE '2027-02-05'),
            ('moved near the billing date',       5, '2026-12', DATE '2027-01-12', 'CONFIRMED', DATE '2027-01-04', NULL,      '2027-01', DATE '2027-02-05'),
            ('8 days off keeps its month',        5, '2026-12', DATE '2027-01-13', 'CONFIRMED', DATE '2027-01-13', NULL,      '2026-12', DATE '2027-02-05'),
            ('not moved, paid a month ahead',     5, '2027-01', DATE '2027-01-05', 'CONFIRMED', DATE '2026-12-08', NULL,      '2027-01', DATE '2027-02-05'),
            ('moved far ahead, same billing day', 5, '2027-01', DATE '2026-12-18', 'CONFIRMED', DATE '2026-12-18', NULL,      '2027-01', DATE '2027-02-05'),
            ('delayed inside its month',          5, '2027-01', DATE '2027-01-31', 'CONFIRMED', DATE '2027-01-31', NULL,      '2027-01', DATE '2027-02-05'),
            ('month end clamp',                  31, '2027-01', DATE '2027-02-01', 'CONFIRMED', DATE '2027-02-01', NULL,      '2027-01', DATE '2027-02-28'),
            ('target month already paid',        25, '2027-01', DATE '2026-12-25', 'CONFIRMED', DATE '2026-12-22', '2026-12', '2027-01', DATE '2027-02-25'),
            ('old date left, paid ahead',        25, '2027-01', DATE '2027-01-05', 'CONFIRMED', DATE '2026-12-22', NULL,      '2027-01', DATE '2027-02-25')
        ) AS t(name, billing_day, cycle, planned, status, settle_day, other_cycle, expected_cycle, expected_next)
    LOOP
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
        VALUES (v_user, 'R158 ' || c.name, 'MONTHLY_DAY', c.billing_day, 1000, 'WALLET') RETURNING id INTO v_tpl;
        IF c.other_cycle IS NOT NULL THEN
            INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date)
            VALUES (v_user, v_tpl, c.other_cycle, 'R158 other', '정기 구독', 'CONFIRMED', DATE '2026-12-05');
        END IF;
        INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date)
        VALUES (v_user, v_tpl, c.cycle, 'R158 cycle', '정기 구독', 'PLANNED', c.planned) RETURNING id INTO v_exp;
        UPDATE public.expenses
        SET status = c.status, cancellation_kind = CASE WHEN c.status = 'CANCELLED' THEN 'PLANNED_CANCEL' END,
            target_date = CASE WHEN c.status = 'CONFIRMED' THEN c.settle_day ELSE target_date END
        WHERE id = v_exp RETURNING billing_cycle INTO v_cycle;
        PERFORM public.generate_subscription_expenses_core(v_user, c.settle_day);
        SELECT target_date INTO STRICT v_next FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED';
        IF v_cycle <> c.expected_cycle OR v_next <> c.expected_next THEN
            RAISE EXCEPTION 'FAIL: R158 % -> cycle % (expected %), next % (expected %)', c.name, v_cycle, c.expected_cycle, v_next, c.expected_next;
        END IF;
        UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;
    END LOOP;

    -- Billing day change on a fixed day, then the cycle generated after the planned one is paid on its date.
    FOR c IN
        SELECT * FROM (VALUES
            -- name, today, old day, new day, cycle, planned date, expected date, expected cycle, expected next date
            ('new day passed this month',   DATE '2027-01-03',  5,  2, '2027-01', DATE '2027-01-05', DATE '2027-01-05', '2027-01', DATE '2027-02-02'),
            ('new day is today',            DATE '2027-01-02',  5,  2, '2027-01', DATE '2027-01-05', DATE '2027-01-02', '2027-01', DATE '2027-02-02'),
            ('due today, new day passed',   DATE '2027-01-05',  5,  2, '2027-01', DATE '2027-01-05', DATE '2027-01-05', '2027-01', DATE '2027-02-02'),
            ('new day later this month',    DATE '2027-01-03',  5, 25, '2027-01', DATE '2027-01-05', DATE '2027-01-25', '2027-01', DATE '2027-02-25'),
            ('late day to a passed day',    DATE '2026-12-20', 25,  5, '2026-12', DATE '2026-12-25', DATE '2026-12-25', '2026-12', DATE '2027-01-05'),
            ('next month cycle, earlier',   DATE '2026-12-20',  5,  2, '2027-01', DATE '2027-01-05', DATE '2027-01-02', '2027-01', DATE '2027-02-02'),
            ('next month cycle, this month', DATE '2026-12-20', 5, 25, '2027-01', DATE '2027-01-05', DATE '2026-12-25', '2026-12', DATE '2027-01-25'),
            ('month end clamp',             DATE '2027-02-10', 15, 31, '2027-02', DATE '2027-02-15', DATE '2027-02-28', '2027-02', DATE '2027-03-31')
        ) AS t(name, today, old_day, new_day, cycle, planned, expected, expected_cycle, expected_next)
    LOOP
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
        VALUES (v_user, 'R158 fixed ' || c.name, 'MONTHLY_DAY', c.new_day, 1000, 'WALLET') RETURNING id INTO v_tpl;
        INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date)
        VALUES (v_user, v_tpl, c.cycle, 'R158 cycle', '정기 구독', 'PLANNED', c.planned) RETURNING id INTO v_exp;
        PERFORM public._move_planned_cycle(v_tpl, c.old_day, c.new_day, c.today);
        SELECT target_date, billing_cycle INTO v_next, v_cycle FROM public.expenses WHERE id = v_exp;
        IF v_next <> c.expected OR v_cycle <> c.expected_cycle THEN
            RAISE EXCEPTION 'FAIL: R158 billing day change, %: % / %, expected % / %', c.name, v_next, v_cycle, c.expected, c.expected_cycle;
        END IF;
        UPDATE public.expenses SET status = 'CONFIRMED' WHERE id = v_exp;
        PERFORM public.generate_subscription_expenses_core(v_user, c.expected);
        SELECT target_date INTO STRICT v_next FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED';
        IF v_next <> c.expected_next THEN
            RAISE EXCEPTION 'FAIL: R158 billing day change, %: next %, expected %', c.name, v_next, c.expected_next;
        END IF;
        UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;
    END LOOP;

    IF has_function_privilege('authenticated', 'public._move_planned_cycle(uuid,integer,integer,date)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public._next_monthly_billing_date(uuid,integer,date,uuid)', 'EXECUTE')
       OR has_function_privilege('anon', 'public._next_monthly_billing_date(uuid,integer,date,uuid)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public._monthly_billing_date(date,integer)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R158 internal helpers are executable by API roles';
    END IF;
END $$;
\echo PASS: R158 a moved cycle settles in its billing month and a paid or cancelled cycle does not come back

-- R158-02) Owner changes the billing day. Dates are relative to today (KST) and use days 1-28 only, so nothing is clamped.
SELECT set_config('request.jwt.claim.sub', :'r158_user', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r158_user', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_old DATE;   -- upcoming date on the old billing day
    v_new DATE;   -- later upcoming date on the new billing day
    v_past DATE;  -- latest passed date
    v_tpl UUID;
    v_exp UUID;
    v_row public.expenses%ROWTYPE;
    c RECORD;
BEGIN
    SELECT min(d)::date INTO v_old FROM generate_series(v_today + 3, v_today + 9, INTERVAL '1 day') AS d WHERE EXTRACT(DAY FROM d) <= 28;
    SELECT min(d)::date INTO v_new FROM generate_series(v_old + 3, v_old + 9, INTERVAL '1 day') AS d WHERE EXTRACT(DAY FROM d) <= 28;
    SELECT max(d)::date INTO v_past FROM generate_series(v_today - 7, v_today - 1, INTERVAL '1 day') AS d WHERE EXTRACT(DAY FROM d) <= 28;

    FOR c IN
        SELECT * FROM (VALUES
            -- name, old day, new day, planned date, has period, expected date
            -- Late in the month v_new falls in the next month, so the new day has passed in the cycle's month: kept.
            ('follows',            v_old,  v_new,  v_old,     false,
                CASE WHEN to_char(v_new, 'YYYY-MM') = to_char(v_old, 'YYYY-MM') THEN v_new ELSE v_old END),
            ('follows with period', v_old, v_new,  v_old,     true,
                CASE WHEN to_char(v_new, 'YYYY-MM') = to_char(v_old, 'YYYY-MM') THEN v_new ELSE v_old END),
            -- The new day has passed in the cycle's month: kept. Around a month change it is still ahead in that month: moved.
            ('passed day',         v_old,  v_past, v_old,     true,
                CASE WHEN to_char(v_old, 'YYYY-MM') = to_char(v_past, 'YYYY-MM') THEN v_old ELSE (v_past + INTERVAL '1 month')::date END),
            ('user-chosen date',   v_old,  v_new,  v_old + 1, true,  v_old + 1),
            ('overdue',            v_past, v_new,  v_past,    true,  v_past),
            ('same day',           v_old,  v_old,  v_old,     true,  v_old)
        ) AS t(name, old_day, new_day, planned, has_period, expected)
    LOOP
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
        VALUES (v_user, 'R158 day ' || c.name, 'MONTHLY_DAY', EXTRACT(DAY FROM c.old_day), 1000, 'WALLET') RETURNING id INTO v_tpl;
        INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, start_date, end_date, memo)
        VALUES (v_user, v_tpl, to_char(c.old_day, 'YYYY-MM'), 'R158 day', '정기 구독', 'PLANNED', c.planned,
                CASE WHEN c.has_period THEN c.planned END, CASE WHEN c.has_period THEN c.planned END, 'keep')
        RETURNING id INTO v_exp;
        UPDATE public.subscription_templates SET billing_day = EXTRACT(DAY FROM c.new_day), title = title || '!' WHERE id = v_tpl;
        SELECT * INTO v_row FROM public.expenses WHERE id = v_exp;
        IF v_row.target_date <> c.expected OR v_row.memo <> 'keep'
           OR v_row.start_date IS DISTINCT FROM (CASE WHEN c.has_period THEN c.expected END)
           OR v_row.end_date IS DISTINCT FROM (CASE WHEN c.has_period THEN c.expected END)
           OR v_row.billing_cycle <> to_char(CASE WHEN c.planned = c.expected OR c.name = 'user-chosen date' THEN c.old_day ELSE c.expected END, 'YYYY-MM') THEN
            RAISE EXCEPTION 'FAIL: R158 billing day change (%): % / % ~ % / %, expected %',
                c.name, v_row.target_date, v_row.start_date, v_row.end_date, v_row.billing_cycle, c.expected;
        END IF;
        UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;
    END LOOP;

    -- A cycle with a multi-day period is user-made and stays, even when it ends on the old billing date.
    INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
    VALUES (v_user, 'R158 day period', 'MONTHLY_DAY', EXTRACT(DAY FROM v_old), 1000, 'WALLET') RETURNING id INTO v_tpl;
    INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, start_date, end_date)
    VALUES (v_user, v_tpl, to_char(v_old, 'YYYY-MM'), 'R158 day period', '정기 구독', 'PLANNED', v_old, v_old - 3, v_old) RETURNING id INTO v_exp;
    UPDATE public.subscription_templates SET billing_day = EXTRACT(DAY FROM v_new) WHERE id = v_tpl;
    SELECT * INTO v_row FROM public.expenses WHERE id = v_exp;
    IF (v_row.start_date, v_row.end_date, v_row.target_date) IS DISTINCT FROM (v_old - 3, v_old, v_old) THEN
        RAISE EXCEPTION 'FAIL: R158 billing day change overwrote a multi-day period';
    END IF;
    UPDATE public.subscription_templates SET is_active = false WHERE id = v_tpl;

    -- Same bug through the app path: the user pulls next month's cycle to v_old and pays or cancels it before that date.
    FOR c IN SELECT * FROM (VALUES ('pay'), ('cancel')) AS t(action) LOOP
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, billing_day, default_price, payment_method)
        VALUES (v_user, 'R158 app ' || c.action, 'MONTHLY_DAY', EXTRACT(DAY FROM v_old), 1000, 'WALLET') RETURNING id INTO v_tpl;
        INSERT INTO public.expenses(user_id, template_id, billing_cycle, title, category, status, target_date, original_price, final_amount)
        VALUES (v_user, v_tpl, to_char(v_old + INTERVAL '1 month', 'YYYY-MM'), 'R158 app', '정기 구독', 'PLANNED', v_old, 1000, 1000)
        RETURNING id INTO v_exp;
        IF c.action = 'pay' THEN
            PERFORM public.process_expense_payment(v_exp, 1000, 0, 0, 0, NULL, 'WALLET', false, v_today);
        ELSE
            PERFORM public.cancel_planned_expense(v_exp);
        END IF;
        PERFORM public.ensure_subscription_expenses();
        IF (SELECT array_agg(target_date) FROM public.expenses WHERE template_id = v_tpl AND status = 'PLANNED')
           IS DISTINCT FROM ARRAY[(v_old + INTERVAL '1 month')::date] THEN
            RAISE EXCEPTION 'FAIL: R158 cycle came back or was skipped after an early %', c.action;
        END IF;
    END LOOP;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
\echo PASS: R158 billing day change moves only the untouched upcoming cycle, early pay and cancel keep one next cycle

-- PRIV-01) public.users: own-row SELECT only, signup nickname from metadata (never the email prefix), nickname CHECK.
DO $$
DECLARE
    v_named UUID := gen_random_uuid();
    v_plain UUID := gen_random_uuid();
    v_nick TEXT;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'Users read own profile' AND cmd = 'SELECT'
    ) OR EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'Anyone can view user profiles'
    ) THEN
        RAISE EXCEPTION 'FAIL: PRIV-01 users SELECT policy is not own-row only';
    END IF;

    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_named, 'authenticated', 'authenticated', 'priv01-named-' || replace(v_named::text, '-', '') || '@example.invalid', '',
         '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nickname', '  ' || repeat('n', 25) || '  ')),
        (v_plain, 'authenticated', 'authenticated', 'priv01-plain-' || replace(v_plain::text, '-', '') || '@example.invalid', '',
         '{"provider":"google","providers":["google"]}'::jsonb, '{}'::jsonb);

    SELECT nickname INTO v_nick FROM public.users WHERE id = v_named;
    IF v_nick IS DISTINCT FROM repeat('n', 20) THEN
        RAISE EXCEPTION 'FAIL: PRIV-01 signup nickname should be trimmed metadata capped at 20 chars, got %', v_nick;
    END IF;
    SELECT nickname INTO v_nick FROM public.users WHERE id = v_plain;
    IF v_nick IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: PRIV-01 signup without metadata nickname should store NULL, got %', v_nick;
    END IF;

    BEGIN
        UPDATE public.users SET nickname = repeat('x', 65) WHERE id = v_named;
        RAISE EXCEPTION 'FAIL: PRIV-01 65-char nickname accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%chk_users_nickname_length%' THEN RAISE; END IF;
    END;
    BEGIN
        UPDATE public.users SET nickname = '   ' WHERE id = v_named;
        RAISE EXCEPTION 'FAIL: PRIV-01 blank nickname accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%chk_users_nickname_length%' THEN RAISE; END IF;
    END;
END $$;

SELECT set_config('request.jwt.claim.sub', :'other_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE v_count INTEGER;
BEGIN
    SELECT count(*) INTO v_count FROM public.users;
    IF v_count <> 1 OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid()) THEN
        RAISE EXCEPTION 'FAIL: PRIV-01 user B should see only own users row, saw % rows', v_count;
    END IF;
    IF EXISTS (SELECT 1 FROM public.users WHERE id = current_setting('chronoledger.test_user_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: PRIV-01 user B can read user A profile';
    END IF;
END $$;
RESET ROLE;
\echo PASS: PRIV-01 users profiles are own-row only, signup nickname never derives from email, nickname CHECK enforced

-- ============================================================================
-- R114: game monthly budgets and monthly report (spec docs/r113-r116-data-budget-public-spec.md §4, 114-2/114-3).
-- Fresh users G1..G4, G6 keep the cases independent. Fixed dates (2026-10-15 / 2026-11-01) drive the date-taking helpers.
-- ============================================================================
SELECT gen_random_uuid() AS r114_g1 \gset
SELECT gen_random_uuid() AS r114_g2 \gset
SELECT gen_random_uuid() AS r114_g3 \gset
SELECT gen_random_uuid() AS r114_g4 \gset
SELECT gen_random_uuid() AS r114_g6 \gset
SELECT set_config('chronoledger.r114_g1', :'r114_g1', true);
SELECT set_config('chronoledger.r114_g2', :'r114_g2', true);
SELECT set_config('chronoledger.r114_g3', :'r114_g3', true);
SELECT set_config('chronoledger.r114_g4', :'r114_g4', true);
SELECT set_config('chronoledger.r114_g6', :'r114_g6', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
SELECT u.id, 'authenticated', 'authenticated', 'codex-sqltest-' || replace(u.id::text, '-', '') || '@example.invalid',
       '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
FROM (VALUES (:'r114_g1'::uuid), (:'r114_g2'::uuid), (:'r114_g3'::uuid), (:'r114_g4'::uuid), (:'r114_g6'::uuid)) AS u(id);

-- R114-01) Schema, privileges and the 114-1 boundary cases on the server side (114-2).
DO $$
DECLARE
    v_g1 UUID := current_setting('chronoledger.r114_g1')::uuid;
    v_g2 UUID := current_setting('chronoledger.r114_g2')::uuid;
    v_g4 UUID := current_setting('chronoledger.r114_g4')::uuid;
    v_game UUID;
    v_n INTEGER;
    v_body TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_games' AND column_name = 'monthly_budget')
       OR (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notification_settings'
           AND column_name IN ('game_budget_alert', 'monthly_report') AND column_default = 'true' AND is_nullable = 'NO') <> 2 THEN
        RAISE EXCEPTION 'FAIL: R114 columns missing';
    END IF;
    IF has_function_privilege('authenticated', 'public.enqueue_game_budget_notifications(date)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.enqueue_game_budget_notifications(date)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.enqueue_monthly_report_notifications(date)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.enqueue_monthly_report_notifications(date)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.enqueue_game_budget_notifications(date)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.enqueue_monthly_report_notifications(date)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R114 helper privileges';
    END IF;

    INSERT INTO public.games(name, default_icon_url) VALUES ('R114 game ' || v_g1::text, '/assets/games/r114.webp') RETURNING id INTO v_game;
    PERFORM set_config('chronoledger.r114_game', v_game::text, true);
    BEGIN
        INSERT INTO public.user_games(user_id, game_id, monthly_budget) VALUES (v_g1, v_game, 0);
        RAISE EXCEPTION 'FAIL: R114 monthly_budget 0 accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO public.user_games(user_id, game_id, monthly_budget) VALUES (v_g1, v_game, 10000), (v_g2, v_game, 1000), (v_g4, v_game, 1000);
    INSERT INTO public.notification_settings(user_id, game_budget_alert, monthly_report) VALUES (v_g2, false, false)
    ON CONFLICT (user_id) DO UPDATE SET game_budget_alert = false, monthly_report = false;

    -- G1: CONFIRMED 5000 + '정기 구독' 1000 = 6000. PLANNED/취소/환불/game_id 없는 행은 집계 제외함.
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, point_discount_amount, used_points, point_platform, final_amount)
    VALUES (v_g1, v_game, 'R114 confirmed', '게임', 'CONFIRMED', DATE '2026-10-05', 6000, 1000, 1000, 'GOOGLE_PLAY', 5000);
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, start_date, end_date, original_price, final_amount)
    VALUES (v_g1, v_game, 'R114 planned oct', '게임', 'PLANNED', DATE '2026-09-28', DATE '2026-09-28', DATE '2026-10-02', 2000, 2000),
           (v_g1, v_game, 'R114 planned nov', '게임', 'PLANNED', DATE '2026-10-30', DATE '2026-10-30', DATE '2026-11-02', 1000, 1000);
    INSERT INTO public.expenses(user_id, game_id, title, category, status, cancellation_kind, target_date, original_price, final_amount)
    VALUES (v_g1, v_game, 'R114 cancelled', '게임', 'CANCELLED', 'PLANNED_CANCEL', DATE '2026-10-10', 4000, 4000),
           (v_g1, v_game, 'R114 refunded', '게임', 'CANCELLED', 'PAYMENT_REFUND', DATE '2026-10-11', 4000, 4000);
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g1, v_game, 'R114 game subscription', '정기 구독', 'CONFIRMED', DATE '2026-10-12', 1000, 1000);
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g1, 'R114 no game', '게임', 'CONFIRMED', DATE '2026-10-12', 9000, 9000);
    -- G2 is over budget but has the alert toggle off; G4 is already over 100%.
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g2, v_game, 'R114 g2', '게임', 'CONFIRMED', DATE '2026-10-05', 5000, 5000),
           (v_g4, v_game, 'R114 g4', '게임', 'CONFIRMED', DATE '2026-10-05', 5000, 5000);

    PERFORM public.enqueue_game_budget_notifications(DATE '2026-10-15');
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g1 AND kind LIKE 'GAME_BUDGET_%') THEN
        RAISE EXCEPTION 'FAIL: R120 alert created below 100%% confirmed spend';
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g2 AND kind LIKE 'GAME_BUDGET_%') THEN
        RAISE EXCEPTION 'FAIL: R114 alert created although game_budget_alert=false';
    END IF;
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_g4 AND kind = 'GAME_BUDGET_100') <> 1
       OR EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g4 AND kind = 'GAME_BUDGET_80') THEN
        RAISE EXCEPTION 'FAIL: R114 a user past 100%% must get only GAME_BUDGET_100';
    END IF;
    -- Same-day re-run adds nothing. 85% confirmed spend remains silent; only 100% emits a notice.
    v_n := public.enqueue_game_budget_notifications(DATE '2026-10-15');
    IF v_n <> 0 THEN
        RAISE EXCEPTION 'FAIL: R114 re-run created % alerts', v_n;
    END IF;
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g1, v_game, 'R120 confirmed 85 percent', '게임', 'CONFIRMED', DATE '2026-10-13', 2500, 2500);
    PERFORM public.enqueue_game_budget_notifications(DATE '2026-10-16');
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g1 AND kind LIKE 'GAME_BUDGET_%') THEN
        RAISE EXCEPTION 'FAIL: R120 85%% confirmed spend generated a notice';
    END IF;
    -- G1 reaches 100% later in the month: GAME_BUDGET_100 once.
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g1, v_game, 'R114 confirmed 2', '게임', 'CONFIRMED', DATE '2026-10-14', 1500, 1500);
    PERFORM public.enqueue_game_budget_notifications(DATE '2026-10-20');
    PERFORM public.enqueue_game_budget_notifications(DATE '2026-10-21');
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_g1 AND kind = 'GAME_BUDGET_100') <> 1
       OR EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g1 AND kind = 'GAME_BUDGET_80') THEN
        RAISE EXCEPTION 'FAIL: R114 100%% alert not created exactly once';
    END IF;
    SELECT body INTO v_body FROM public.notifications WHERE user_id = v_g1 AND kind = 'GAME_BUDGET_100';
    IF v_body NOT LIKE 'R114 game %' OR v_body LIKE '%10000%' OR v_body LIKE '%10,000%' OR v_body LIKE '%8000%' THEN
        RAISE EXCEPTION 'FAIL: R114 alert body must name the game without amounts (%)', v_body;
    END IF;

    -- The daily batch calls both helpers with the real KST date without raising.
    PERFORM public.enqueue_daily_notifications();
END $$;
\echo PASS: R120 game budget confirmed-only 100 percent alert once per month, planned exclusion, toggle off, re-run idempotent, privileges

-- R114-02) Monthly report on the 1st (114-3).
DO $$
DECLARE
    v_g1 UUID := current_setting('chronoledger.r114_g1')::uuid;
    v_g2 UUID := current_setting('chronoledger.r114_g2')::uuid;
    v_g3 UUID := current_setting('chronoledger.r114_g3')::uuid;
    v_g4 UUID := current_setting('chronoledger.r114_g4')::uuid;
    v_g6 UUID := current_setting('chronoledger.r114_g6')::uuid;
    v_game UUID := current_setting('chronoledger.r114_game')::uuid;
    v_n INTEGER;
BEGIN
    INSERT INTO public.user_games(user_id, game_id, monthly_budget) VALUES (v_g3, v_game, 5000);
    INSERT INTO public.expenses(user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g3, NULL, 'R114 g3 sep', '식비', 'CONFIRMED', DATE '2026-09-10', 10000, 10000),
           (v_g3, v_game, 'R114 g3 oct', '게임', 'CONFIRMED', DATE '2026-10-10', 12000, 12000),
           (v_g4, NULL, 'R114 g4 sep', '식비', 'CONFIRMED', DATE '2026-09-10', 10000, 10000);
    -- G6 has only a PLANNED October row: no report.
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_g6, 'R114 g6 planned', '기타', 'PLANNED', DATE '2026-10-10', 3000, 3000);

    IF public.enqueue_monthly_report_notifications(DATE '2026-11-02') <> 0 THEN
        RAISE EXCEPTION 'FAIL: R114 monthly report created on a day other than the 1st';
    END IF;
    PERFORM public.enqueue_monthly_report_notifications(DATE '2026-11-01');

    -- G1: October confirmed 5000 + 1000 + 2500 + 1500 + 9000 (no game) = 19000, no September record, game usage equals 10000.
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g1 AND kind = 'MONTHLY_REPORT'
                   AND source_id = v_g1 AND scheduled_for = DATE '2026-10-01' AND title = '10월 지출 리포트'
                    AND body = '10월 확정 지출 19,000원(전월 기록 없음) · 예산 초과 게임 0개' AND link_path = '/dashboard/expenses') THEN
        RAISE EXCEPTION 'FAIL: R114 G1 report (%)', (SELECT body FROM public.notifications WHERE user_id = v_g1 AND kind = 'MONTHLY_REPORT');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g3 AND kind = 'MONTHLY_REPORT'
                   AND body = '10월 확정 지출 12,000원(전월 대비 +20%) · 예산 초과 게임 1개') THEN
        RAISE EXCEPTION 'FAIL: R114 G3 report (%)', (SELECT body FROM public.notifications WHERE user_id = v_g3 AND kind = 'MONTHLY_REPORT');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_g4 AND kind = 'MONTHLY_REPORT'
                   AND body = '10월 확정 지출 5,000원(전월 대비 -50%) · 예산 초과 게임 1개') THEN
        RAISE EXCEPTION 'FAIL: R114 G4 report (%)', (SELECT body FROM public.notifications WHERE user_id = v_g4 AND kind = 'MONTHLY_REPORT');
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id IN (v_g2, v_g6) AND kind = 'MONTHLY_REPORT') THEN
        RAISE EXCEPTION 'FAIL: R114 report for monthly_report=false or a user without confirmed spending';
    END IF;
    v_n := public.enqueue_monthly_report_notifications(DATE '2026-11-01');
    IF v_n <> 0 THEN
        RAISE EXCEPTION 'FAIL: R114 monthly report re-run created % rows', v_n;
    END IF;
END $$;
\echo PASS: R114-02 monthly report on the 1st only, totals/percent/over-budget count, no previous record, toggle off, idempotent

-- ============================================================================
-- R115: CSV import of confirmed expenses (spec docs/r113-r116-data-budget-public-spec.md §5, 115-1~115-4).
-- Fresh users I1 (importer) and I2 (other user). Imported rows must never touch total_asset, wallets or the point ledger.
-- ============================================================================
SELECT gen_random_uuid() AS r115_i1 \gset
SELECT gen_random_uuid() AS r115_i2 \gset
SELECT set_config('chronoledger.r115_i1', :'r115_i1', true);
SELECT set_config('chronoledger.r115_i2', :'r115_i2', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
SELECT u.id, 'authenticated', 'authenticated', 'r115-sqltest-' || replace(u.id::text, '-', '') || '@example.invalid',
       '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
FROM (VALUES (:'r115_i1'::uuid), (:'r115_i2'::uuid)) AS u(id);

-- R115-00) Fixture: schema, privileges, I1 balances and a catalog game.
DO $$
DECLARE
    v_i1 UUID := current_setting('chronoledger.r115_i1')::uuid;
    v_game UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'expenses'
                   AND column_name = 'import_batch_id' AND data_type = 'uuid' AND is_nullable = 'YES')
       OR NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'expenses'
                      AND indexname = 'idx_expenses_user_import_batch' AND indexdef LIKE '%WHERE (import_batch_id IS NOT NULL)%') THEN
        RAISE EXCEPTION 'FAIL: R115 import_batch_id column or partial index missing';
    END IF;
    IF has_function_privilege('anon', 'public.import_confirmed_expenses(jsonb)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.delete_import_batch(uuid)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.import_confirmed_expenses(jsonb)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.delete_import_batch(uuid)', 'EXECUTE')
       OR NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.import_confirmed_expenses(jsonb)'::regprocedure)
       OR NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.delete_import_batch(uuid)'::regprocedure) THEN
        RAISE EXCEPTION 'FAIL: R115 RPC privileges or SECURITY DEFINER';
    END IF;

    UPDATE public.user_finances SET total_asset = 50000 WHERE user_id = v_i1;
    UPDATE public.store_wallets SET current_balance = 300 WHERE user_id = v_i1 AND platform = 'GOOGLE_PLAY';
    INSERT INTO public.store_wallets(user_id, platform, current_balance, earn_rate) VALUES (v_i1, 'NAVER_PAY', 7000, 0)
    ON CONFLICT (user_id, platform) DO UPDATE SET current_balance = 7000;
    INSERT INTO public.games(name, default_icon_url) VALUES ('R115 game ' || v_i1::text, '/assets/games/r115.webp') RETURNING id INTO v_game;
    PERFORM set_config('chronoledger.r115_game', v_game::text, true);
END $$;

-- R115-01) I1 imports three rows: stored with the I1 values, ledger unchanged (115-1). One row is refunded (115-2).
SELECT set_config('request.jwt.claim.sub', :'r115_i1', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r115_i1', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_result JSONB;
    v_refund UUID;
BEGIN
    v_result := public.import_confirmed_expenses(jsonb_build_array(
        jsonb_build_object('target_date', '2026-10-01', 'title', 'R115 imported game', 'category', '게임', 'amount', 12000,
                           'game_id', current_setting('chronoledger.r115_game'), 'memo', '메모' || chr(10) || '[가져오기] 결제수단: 네이버페이'),
        jsonb_build_object('target_date', '2026-10-02', 'title', '  R115 imported food  ', 'category', '식비', 'amount', 3000),
        jsonb_build_object('target_date', '2000-01-01', 'title', 'R115 imported oldest', 'category', '기타', 'amount', 1, 'game_id', NULL, 'memo', '')
    ));
    IF (v_result->>'inserted')::int <> 3 OR v_result->>'batch_id' IS NULL THEN
        RAISE EXCEPTION 'FAIL: R115 import result %', v_result;
    END IF;
    PERFORM set_config('chronoledger.r115_batch', v_result->>'batch_id', true);

    SELECT id INTO v_refund FROM public.expenses WHERE import_batch_id = (v_result->>'batch_id')::uuid AND title = 'R115 imported food';
    IF v_refund IS NULL THEN
        RAISE EXCEPTION 'FAIL: R115 title should be trimmed';
    END IF;
    PERFORM public.refund_expense_payment(v_refund);
    PERFORM set_config('chronoledger.r115_refunded', v_refund::text, true);
END $$;
RESET ROLE;

DO $$
DECLARE
    v_i1 UUID := current_setting('chronoledger.r115_i1')::uuid;
    v_batch UUID := current_setting('chronoledger.r115_batch')::uuid;
BEGIN
    IF (SELECT count(*) FROM public.expenses WHERE user_id = v_i1 AND import_batch_id = v_batch) <> 3
       OR EXISTS (
           SELECT 1 FROM public.expenses
           WHERE user_id = v_i1 AND import_batch_id = v_batch
             AND NOT (payment_method = 'WALLET' AND deduct_from_asset = false AND original_price = final_amount
                      AND discount_amount = 0 AND point_discount_amount = 0 AND used_points = 0 AND earned_points = 0
                      AND point_platform IS NULL AND template_id IS NULL AND schedule_id IS NULL AND pickup_schedule_id IS NULL
                      AND start_date IS NULL AND end_date IS NULL)
       ) THEN
        RAISE EXCEPTION 'FAIL: R115 imported rows must carry the I1 values (115-1)';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE user_id = v_i1 AND import_batch_id = v_batch AND title = 'R115 imported game'
                   AND status = 'CONFIRMED' AND category = '게임' AND target_date = DATE '2026-10-01' AND final_amount = 12000
                   AND game_id = current_setting('chronoledger.r115_game')::uuid AND memo LIKE '메모%[가져오기] 결제수단: 네이버페이')
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE user_id = v_i1 AND import_batch_id = v_batch AND title = 'R115 imported oldest'
                      AND status = 'CONFIRMED' AND game_id IS NULL AND memo IS NULL AND final_amount = 1) THEN
        RAISE EXCEPTION 'FAIL: R115 imported values (date/amount/game/memo)';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id = current_setting('chronoledger.r115_refunded')::uuid
                   AND status = 'CANCELLED' AND cancellation_kind = 'PAYMENT_REFUND') THEN
        RAISE EXCEPTION 'FAIL: R115 refunded import should be CANCELLED/PAYMENT_REFUND (115-2)';
    END IF;
    IF (SELECT total_asset FROM public.user_finances WHERE user_id = v_i1) <> 50000
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = v_i1 AND platform = 'GOOGLE_PLAY') <> 300
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = v_i1 AND platform = 'NAVER_PAY') <> 7000
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = v_i1 AND platform = 'GALAXY_STORE') <> 0
       OR EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = v_i1) THEN
        RAISE EXCEPTION 'FAIL: R115 import or refund changed total_asset, wallets or the point ledger (115-1/115-2)';
    END IF;
END $$;
\echo PASS: R115-01 imported rows are CONFIRMED WALLET without asset/points, import and refund leave asset/wallets/ledger unchanged

-- R115-02) Validation rejects the whole call; 1,000 rows succeed and 1,001 fail (115-3).
SELECT set_config('request.jwt.claim.sub', :'r115_i1', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r115_i1', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_ok JSONB := jsonb_build_object('target_date', '2026-10-03', 'title', 'R115 valid', 'category', '게임', 'amount', 500);
    v_tomorrow TEXT := to_char((NOW() AT TIME ZONE 'Asia/Seoul')::date + 1, 'YYYY-MM-DD');
    v_case RECORD;
    v_before BIGINT;
    v_result JSONB;
BEGIN
    SELECT count(*) INTO v_before FROM public.expenses WHERE user_id = auth.uid();
    FOR v_case IN
        SELECT * FROM (VALUES
            (jsonb_build_array(v_ok, v_ok || jsonb_build_object('target_date', v_tomorrow)), '2번째 행: 날짜는'),
            (jsonb_build_array(v_ok, v_ok || jsonb_build_object('target_date', '1999-12-31')), '2번째 행: 날짜는'),
            (jsonb_build_array(v_ok || jsonb_build_object('target_date', '2026-02-30')), '1번째 행: 날짜 형식'),
            (jsonb_build_array(v_ok || jsonb_build_object('target_date', '2026/10/03')), '1번째 행: 날짜 형식'),
            (jsonb_build_array(v_ok, v_ok, v_ok || jsonb_build_object('amount', 0)), '3번째 행: 금액'),
            (jsonb_build_array(v_ok || jsonb_build_object('amount', 1.5)), '1번째 행: 금액'),
            (jsonb_build_array(v_ok || jsonb_build_object('amount', '500')), '1번째 행: 금액'),
            (jsonb_build_array(v_ok || jsonb_build_object('amount', 10000000001)), '1번째 행: 금액'),
            (jsonb_build_array(v_ok || jsonb_build_object('amount', -500)), '1번째 행: 금액'),
            (jsonb_build_array(v_ok || jsonb_build_object('title', '   ')), '1번째 행: 항목명'),
            (jsonb_build_array(v_ok || jsonb_build_object('title', repeat('가', 151))), '1번째 행: 항목명'),
            (jsonb_build_array(v_ok || jsonb_build_object('category', '쇼핑')), '1번째 행: 분류'),
            (jsonb_build_array(v_ok || jsonb_build_object('game_id', gen_random_uuid())), '1번째 행: 존재하지 않는 게임'),
            (jsonb_build_array(v_ok || jsonb_build_object('game_id', 'not-a-uuid')), '1번째 행: 존재하지 않는 게임'),
            (jsonb_build_array(v_ok || jsonb_build_object('memo', repeat('m', 501))), '1번째 행: 메모'),
            (jsonb_build_array(v_ok, '"text"'::jsonb), '2번째 행: 형식'),
            ('[]'::jsonb, '1행부터 1,000행까지'),
            ((SELECT jsonb_agg(v_ok) FROM generate_series(1, 1001)), '1행부터 1,000행까지'),
            (v_ok, '행 목록 형식')
        ) AS t(rows, expected)
    LOOP
        BEGIN
            PERFORM public.import_confirmed_expenses(v_case.rows);
            RAISE EXCEPTION 'FAIL: R115 invalid import accepted (expected %)', v_case.expected;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM LIKE 'FAIL:%' OR position(v_case.expected IN SQLERRM) = 0 THEN
                RAISE EXCEPTION 'FAIL: R115 expected "%" but got "%"', v_case.expected, SQLERRM;
            END IF;
        END;
    END LOOP;
    IF (SELECT count(*) FROM public.expenses WHERE user_id = auth.uid()) <> v_before THEN
        RAISE EXCEPTION 'FAIL: R115 a rejected import left rows behind (115-3)';
    END IF;

    SELECT public.import_confirmed_expenses((SELECT jsonb_agg(v_ok) FROM generate_series(1, 1000))) INTO v_result;
    IF (v_result->>'inserted')::int <> 1000 THEN
        RAISE EXCEPTION 'FAIL: R115 1,000-row import result %', v_result;
    END IF;
    IF public.delete_import_batch((v_result->>'batch_id')::uuid) <> 1000 THEN
        RAISE EXCEPTION 'FAIL: R115 1,000-row batch undo count';
    END IF;
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.import_confirmed_expenses('[]'::jsonb);
        RAISE EXCEPTION 'FAIL: anon executed import_confirmed_expenses';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    BEGIN
        PERFORM public.delete_import_batch(gen_random_uuid());
        RAISE EXCEPTION 'FAIL: anon executed delete_import_batch';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
END $$;
RESET ROLE;
\echo PASS: R115-02 one invalid row rejects the whole import with its row number, 1,000 rows accepted, 1,001 rejected, anon denied

-- R115-03) delete_import_batch only deletes the caller's untouched I1 rows (115-4).
DO $$
BEGIN
    -- Rows in the same batch that no longer carry the I1 values must survive the undo (R115-REV-001):
    -- asset deducted, and price edited so original_price <> final_amount (chk_expense_math needs a discount for that).
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, final_amount, payment_method, deduct_from_asset, import_batch_id)
    VALUES (current_setting('chronoledger.r115_i1')::uuid, 'R115 not importable shape', '기타', 'CONFIRMED', DATE '2026-10-04', 100, 100, 'WALLET', true,
            current_setting('chronoledger.r115_batch')::uuid);
    INSERT INTO public.expenses(user_id, title, category, status, target_date, original_price, discount_amount, final_amount, payment_method, deduct_from_asset, import_batch_id)
    VALUES (current_setting('chronoledger.r115_i1')::uuid, 'R115 edited price', '기타', 'CONFIRMED', DATE '2026-10-04', 500, 200, 300, 'WALLET', false,
            current_setting('chronoledger.r115_batch')::uuid);
END $$;

SELECT set_config('request.jwt.claim.sub', :'r115_i2', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r115_i2', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF public.delete_import_batch(current_setting('chronoledger.r115_batch')::uuid) <> 0 OR public.delete_import_batch(NULL) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R115 another user deleted rows from I1 batch (115-4)';
    END IF;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', :'r115_i1', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r115_i1', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_n INTEGER;
BEGIN
    IF (SELECT count(*) FROM public.expenses WHERE import_batch_id = current_setting('chronoledger.r115_batch')::uuid) <> 5 THEN
        RAISE EXCEPTION 'FAIL: R115 I2 undo changed I1 rows';
    END IF;
    v_n := public.delete_import_batch(current_setting('chronoledger.r115_batch')::uuid);
    IF v_n <> 3 THEN
        RAISE EXCEPTION 'FAIL: R115 own undo should delete 3 rows (incl. refunded), got %', v_n;
    END IF;
    IF (SELECT count(*) FROM public.expenses WHERE import_batch_id = current_setting('chronoledger.r115_batch')::uuid) <> 2
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE title = 'R115 not importable shape')
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE title = 'R115 edited price') THEN
        RAISE EXCEPTION 'FAIL: R115 undo must keep rows without the I1 values';
    END IF;
END $$;
RESET ROLE;

-- Pending account deletion blocks both RPCs.
INSERT INTO public.account_deletion_requests(user_id, status_token_hash)
VALUES (:'r115_i2'::uuid, repeat('f', 64));
SELECT set_config('request.jwt.claim.sub', :'r115_i2', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r115_i2', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.import_confirmed_expenses(jsonb_build_array(jsonb_build_object('target_date', '2026-10-03', 'title', 'x', 'category', '기타', 'amount', 1)));
        RAISE EXCEPTION 'FAIL: R115 import allowed while account deletion is pending';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE '계정 삭제가 진행 중%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.delete_import_batch(gen_random_uuid());
        RAISE EXCEPTION 'FAIL: R115 undo allowed while account deletion is pending';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE '계정 삭제가 진행 중%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R115-03 undo deletes only untouched rows of the caller (refunded included), edited or asset rows kept, other user 0 rows, pending deletion blocks both RPCs

-- ============================================================================
-- R117: up to three classification axes (validator limit 2 -> 3). A fresh user and game keep the case independent.
-- ============================================================================
SELECT gen_random_uuid() AS r117_user \gset
SELECT set_config('chronoledger.r117_user', :'r117_user', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
VALUES (:'r117_user'::uuid, 'authenticated', 'authenticated', 'r117-sqltest-' || replace(:'r117_user', '-', '') || '@example.invalid',
        '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

-- R117-01) Three axes accepted, four rejected; an existing two-axis schema stays valid; third-axis icons and requests work.
DO $$
DECLARE
    v_game UUID;
    v_request UUID;
    v_three JSONB := '{"rarities":["5성","4성"],"axes":[
        {"key":"class1","label":"속성","options":["불","물"]},
        {"key":"class2","label":"무기","options":["검","활"]},
        {"key":"class3","label":"역할","options":["딜러","힐러"]}]}'::jsonb;
BEGIN
    IF NOT public.is_valid_classification_schema(v_three)
       OR public.is_valid_classification_schema(jsonb_set(v_three, '{axes,3}', '{"key":"class4","label":"진영","options":["A"]}'::jsonb, true))
       OR NOT public.is_valid_classification_schema('{"rarities":["5성"],"axes":[{"key":"a","label":"a","options":["1"]},{"key":"b","label":"b","options":["1"]}]}'::jsonb)
       OR public.is_valid_classification_schema(jsonb_set(v_three, '{axes,2,key}', '"class1"'::jsonb)) THEN
        RAISE EXCEPTION 'FAIL: R117 validator should accept 0-3 axes with unique keys and reject 4';
    END IF;

    INSERT INTO public.games(name, default_icon_url, classification_schema)
    VALUES ('R117 game ' || current_setting('chronoledger.r117_user'), '/assets/games/r117.webp', v_three)
    RETURNING id INTO v_game;
    PERFORM set_config('chronoledger.r117_game', v_game::text, true);

    BEGIN
        UPDATE public.games
        SET classification_schema = jsonb_set(v_three, '{axes,3}', '{"key":"class4","label":"진영","options":["A"]}'::jsonb, true)
        WHERE id = v_game;
        RAISE EXCEPTION 'FAIL: R117 four-axis schema accepted by games_classification_schema_check';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%games_classification_schema_check%' THEN RAISE; END IF;
    END;

    -- Third-axis option icon is accepted; an option missing from the schema is rejected by the trigger.
    INSERT INTO public.game_classification_icons(game_id, axis_key, option_value, icon_data_url)
    VALUES (v_game, 'class3', '힐러', 'data:image/webp;base64,UklGRg==');
    BEGIN
        INSERT INTO public.game_classification_icons(game_id, axis_key, option_value, icon_data_url)
        VALUES (v_game, 'class3', '탱커', 'data:image/webp;base64,UklGRg==');
        RAISE EXCEPTION 'FAIL: R117 icon for a missing third-axis option accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM NOT LIKE '%classification option not found%' THEN RAISE; END IF;
    END;

    INSERT INTO public.character_requests(user_id, game_id, name, rarity, attributes)
    VALUES (current_setting('chronoledger.r117_user')::uuid, v_game, 'R117 healer', '5성',
            '{"class1":"물","class2":"활","class3":"힐러"}'::jsonb)
    RETURNING id INTO v_request;
    PERFORM set_config('chronoledger.r117_ok_request', v_request::text, true);
    INSERT INTO public.character_requests(user_id, game_id, name, rarity, attributes)
    VALUES (current_setting('chronoledger.r117_user')::uuid, v_game, 'R117 bad role', '5성',
            '{"class1":"물","class3":"탱커"}'::jsonb)
    RETURNING id INTO v_request;
    PERFORM set_config('chronoledger.r117_bad_request', v_request::text, true);
END $$;

SELECT set_config('request.jwt.claim.sub', :'r117_user', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r117_user', 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    PERFORM public.approve_character_request(current_setting('chronoledger.r117_ok_request')::uuid);
    BEGIN
        PERFORM public.approve_character_request(current_setting('chronoledger.r117_bad_request')::uuid);
        RAISE EXCEPTION 'FAIL: R117 request with an unknown third-axis value approved';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE '게임 분류 스키마에 없는 분류 값입니다: class3%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.r117_game')::uuid;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.game_characters WHERE game_id = v_game AND name = 'R117 healer'
                   AND attributes = '{"class1":"물","class2":"활","class3":"힐러"}'::jsonb) THEN
        RAISE EXCEPTION 'FAIL: R117 approved character should keep all three attributes';
    END IF;
    -- Dropping the third axis removes only its icons (R64 cleanup trigger).
    UPDATE public.games SET classification_schema = classification_schema #- '{axes,2}' WHERE id = v_game;
    IF EXISTS (SELECT 1 FROM public.game_classification_icons WHERE game_id = v_game AND axis_key = 'class3') THEN
        RAISE EXCEPTION 'FAIL: R117 removed third-axis icons were not cleaned';
    END IF;
END $$;
\echo PASS: R117-01 three axes accepted and four rejected, third-axis icons/approval validated, two-axis schemas unchanged

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.cancel_planned_expense(
            current_setting('chronoledger.planned_cancel_id')::uuid
        );
        RAISE EXCEPTION 'FAIL: anon executed authenticated-only RPC';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
END;
$$;
RESET ROLE;

-- R119A-01) Galaxy Store attendance is opt-in, validated, daily-idempotent, and mobile-only for push claims.
DO $$
DECLARE
    v_user_mobile UUID := gen_random_uuid();
    v_user_pc UUID := gen_random_uuid();
    v_user_off UUID := gen_random_uuid();
    v_user_no_settings UUID := gen_random_uuid();
    v_user_pending UUID := gen_random_uuid();
    v_user_android_label UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_mobile_notification UUID;
    v_pc_notification UUID;
    v_label_notification UUID;
    v_general_notification UUID;
    v_claimed_ids UUID[];
    v_bad_url TEXT;
    v_bad_urls TEXT[] := ARRAY[
        'http://samsung.com/attendance',
        'javascript:alert(1)',
        'https://samsung.com/path with space',
        'https://samsung.com.evil.kr/attendance',
        'https://evil@samsung.com/attendance',
        'https://samsung.com:443/attendance',
        repeat('a', 501)
    ];
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_user_mobile, 'authenticated', 'authenticated', 'r119a-mobile-' || replace(v_user_mobile::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_user_pc, 'authenticated', 'authenticated', 'r119a-pc-' || replace(v_user_pc::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_user_off, 'authenticated', 'authenticated', 'r119a-off-' || replace(v_user_off::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_user_no_settings, 'authenticated', 'authenticated', 'r119a-none-' || replace(v_user_no_settings::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_user_pending, 'authenticated', 'authenticated', 'r119a-pending-' || replace(v_user_pending::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_user_android_label, 'authenticated', 'authenticated', 'r119a-label-' || replace(v_user_android_label::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

    INSERT INTO public.notification_settings(user_id, galaxy_store_attendance, push_enabled)
    VALUES
        (v_user_mobile, true, true),
        (v_user_pc, true, true),
        (v_user_off, false, true),
        (v_user_pending, true, true),
        (v_user_android_label, true, true);
    INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status)
    VALUES (v_user_pending, repeat('9', 64), 'PENDING');

    -- NULL and supported Samsung HTTPS domains are accepted.
    UPDATE public.notification_settings SET galaxy_store_attendance_url = NULL WHERE user_id = v_user_mobile;
    UPDATE public.notification_settings SET galaxy_store_attendance_url = 'https://galaxystore.samsung.com/attendance' WHERE user_id = v_user_mobile;
    UPDATE public.notification_settings SET galaxy_store_attendance_url = 'https://gmp.samsungapps.com/checkin' WHERE user_id = v_user_mobile;
    UPDATE public.notification_settings SET galaxy_store_attendance_url = 'https://www.samsung.com/galaxy' WHERE user_id = v_user_mobile;
    FOREACH v_bad_url IN ARRAY v_bad_urls LOOP
        BEGIN
            UPDATE public.notification_settings SET galaxy_store_attendance_url = v_bad_url WHERE user_id = v_user_mobile;
            RAISE EXCEPTION 'FAIL: R119A invalid Galaxy Store URL accepted: %', v_bad_url;
        EXCEPTION WHEN check_violation THEN
            IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
        END;
    END LOOP;

    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth, platform, user_agent_label)
    VALUES
        (v_user_mobile, 'https://push.example.test/r119a/mobile-pc', repeat('P', 65), repeat('A', 22), 'web', 'Chrome · Windows'),
        (v_user_mobile, 'https://push.example.test/r119a/mobile-android', repeat('P', 65), repeat('A', 22), 'android_pwa', 'Chrome · Android'),
        (v_user_pc, 'https://push.example.test/r119a/pc-only', repeat('P', 65), repeat('A', 22), 'web', 'Chrome · Windows'),
        (v_user_android_label, 'https://push.example.test/r119a/android-label', repeat('P', 65), repeat('A', 22), 'web', 'Samsung Internet · Android');

    IF EXISTS (
        SELECT 1 FROM public.notification_settings
        WHERE user_id = v_user_off AND galaxy_store_attendance IS DISTINCT FROM false
    ) THEN
        RAISE EXCEPTION 'FAIL: R119A Galaxy attendance setting did not default OFF';
    END IF;

    PERFORM public.enqueue_daily_notifications();
    SELECT id INTO v_mobile_notification FROM public.notifications
    WHERE user_id = v_user_mobile AND kind = 'GALAXY_STORE_ATTENDANCE' AND scheduled_for = v_today;
    SELECT id INTO v_pc_notification FROM public.notifications
    WHERE user_id = v_user_pc AND kind = 'GALAXY_STORE_ATTENDANCE' AND scheduled_for = v_today;
    SELECT id INTO v_label_notification FROM public.notifications
    WHERE user_id = v_user_android_label AND kind = 'GALAXY_STORE_ATTENDANCE' AND scheduled_for = v_today;

    IF v_mobile_notification IS NULL OR v_pc_notification IS NULL OR v_label_notification IS NULL
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_off AND kind = 'GALAXY_STORE_ATTENDANCE') <> 0
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_no_settings AND kind = 'GALAXY_STORE_ATTENDANCE') <> 0
       OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user_pending AND kind = 'GALAXY_STORE_ATTENDANCE') <> 0 THEN
        RAISE EXCEPTION 'FAIL: R119A generated attendance notice for disabled, missing-settings, or pending-deletion users';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications
        WHERE id = v_mobile_notification AND title = '갤럭시 스토어 출석체크 알림'
          AND body = '오늘의 갤럭시 스토어 출석체크를 진행하세요.'
          AND link_path = '/dashboard/open-galaxy-store' AND source_id = v_user_mobile AND scheduled_for = v_today
    ) THEN
        RAISE EXCEPTION 'FAIL: R119A notification payload/source/date mismatch';
    END IF;

    PERFORM public.enqueue_daily_notifications();
    IF (SELECT count(*) FROM public.notifications WHERE user_id IN (v_user_mobile, v_user_pc, v_user_android_label)
        AND kind = 'GALAXY_STORE_ATTENDANCE' AND scheduled_for = v_today) <> 3 THEN
        RAISE EXCEPTION 'FAIL: R119A same-day daily run duplicated Galaxy attendance notifications';
    END IF;

    -- A PC-only subscriber is skipped; a normal kind remains claimable on that same PC subscription.
    INSERT INTO public.notifications(user_id, kind, title, body, link_path)
    VALUES (v_user_pc, 'EXPENSE_D1', 'R119A ordinary notification', 'body', '/dashboard/expenses')
    RETURNING id INTO v_general_notification;
    SELECT array_agg(c.notification_id) INTO v_claimed_ids
    FROM public.claim_pending_push_notifications(200) c;

    IF (SELECT push_status FROM public.notifications WHERE id = v_pc_notification) <> 'SKIPPED'
       OR v_mobile_notification <> ALL(coalesce(v_claimed_ids, ARRAY[]::UUID[]))
       OR v_label_notification <> ALL(coalesce(v_claimed_ids, ARRAY[]::UUID[]))
       OR v_general_notification <> ALL(coalesce(v_claimed_ids, ARRAY[]::UUID[]))
       OR (SELECT push_status FROM public.notifications WHERE id = v_mobile_notification) <> 'PENDING'
       OR (SELECT push_attempts FROM public.notifications WHERE id = v_mobile_notification) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R119A mobile-only claim filter or ordinary PC push behavior mismatch';
    END IF;

    DELETE FROM public.notifications WHERE user_id IN (v_user_mobile, v_user_pc, v_user_off, v_user_no_settings, v_user_pending, v_user_android_label);
    DELETE FROM public.push_subscriptions WHERE user_id IN (v_user_mobile, v_user_pc, v_user_off, v_user_no_settings, v_user_pending, v_user_android_label);
    DELETE FROM public.notification_settings WHERE user_id IN (v_user_mobile, v_user_pc, v_user_off, v_user_no_settings, v_user_pending, v_user_android_label);
    DELETE FROM public.account_deletion_requests WHERE user_id = v_user_pending;
    DELETE FROM auth.users WHERE id IN (v_user_mobile, v_user_pc, v_user_off, v_user_no_settings, v_user_pending, v_user_android_label);
END $$;
\echo PASS: R119A opt-in daily alert, Samsung URL validation, idempotence, mobile-only claim and ordinary PC delivery


DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_user_yesterday UUID := gen_random_uuid();
    v_game UUID := gen_random_uuid();
    v_game_planned_only UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_month_start DATE := date_trunc('month', (NOW() AT TIME ZONE 'Asia/Seoul')::date)::date;
    v_next_month DATE := (date_trunc('month', (NOW() AT TIME ZONE 'Asia/Seoul')::date) + INTERVAL '1 month')::date;
    v_inserted INTEGER;
    v_alert_count INTEGER;
    v_week_start TIMESTAMPTZ := date_trunc('week', NOW() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul';
    v_day_start TIMESTAMPTZ := ((NOW() AT TIME ZONE 'Asia/Seoul')::date::timestamp AT TIME ZONE 'Asia/Seoul');
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_user, 'authenticated', 'authenticated', 'r120-' || replace(v_user::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'),
        (v_user_yesterday, 'authenticated', 'authenticated', 'r120-yesterday-' || replace(v_user_yesterday::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}');

    INSERT INTO public.notification_settings(user_id, galaxy_store_attendance)
    VALUES (v_user, true);
    UPDATE public.notification_settings
    SET galaxy_store_attendance = true,
        galaxy_store_attendance_url = 'https://samsung.com/r120'
    WHERE user_id = v_user;
    UPDATE public.notification_settings
    SET galaxy_store_url_updated_at = v_week_start - INTERVAL '1 second'
    WHERE user_id = v_user;
    IF NOT EXISTS (
        SELECT 1 FROM public.notification_settings
        WHERE user_id = v_user AND galaxy_store_url_updated_at < v_week_start
    ) THEN RAISE EXCEPTION 'FAIL: R120 stale Galaxy URL fixture was not set'; END IF;

    -- R120-REV-001: the daily guard (late weekly cron) clears a URL saved before this KST week and keeps the toggle.
    PERFORM public.enqueue_daily_notifications();
    IF NOT EXISTS (
        SELECT 1 FROM public.notification_settings
        WHERE user_id = v_user AND galaxy_store_attendance_url IS NULL
          AND galaxy_store_url_updated_at IS NULL AND galaxy_store_attendance = true
    ) THEN RAISE EXCEPTION 'FAIL: R120 daily guard kept a last-week URL or changed the toggle'; END IF;

    -- Weekly reset clears the URL and timestamp while preserving the opt-in toggle.
    UPDATE public.notification_settings SET galaxy_store_attendance_url = 'https://samsung.com/r120' WHERE user_id = v_user;
    PERFORM public.reset_weekly_galaxy_store_attendance_urls();
    IF EXISTS (
        SELECT 1 FROM public.notification_settings
        WHERE user_id = v_user
          AND (galaxy_store_attendance_url IS NOT NULL OR galaxy_store_url_updated_at IS NOT NULL OR galaxy_store_attendance IS DISTINCT FROM true)
    ) THEN RAISE EXCEPTION 'FAIL: R120 weekly reset changed wrong Galaxy Store fields'; END IF;
    UPDATE public.notification_settings SET galaxy_store_attendance_url = 'https://samsung.com/r120-new' WHERE user_id = v_user;
    PERFORM public.enqueue_daily_notifications();
    IF NOT EXISTS (
        SELECT 1 FROM public.notification_settings
        WHERE user_id = v_user AND galaxy_store_attendance_url = 'https://samsung.com/r120-new'
          AND galaxy_store_url_updated_at >= v_week_start AND galaxy_store_attendance = true
    ) THEN RAISE EXCEPTION 'FAIL: R120 daily guard cleared a current-week URL'; END IF;
    IF NOT EXISTS (
        SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-galaxy-url-weekly-reset' AND schedule = '0 15 * * 0'
    ) THEN RAISE EXCEPTION 'FAIL: R120 weekly reset cron schedule missing'; END IF;

    INSERT INTO public.games (id, name, default_icon_url) VALUES
        (v_game, 'R120 budget ' || replace(v_game::text, '-', ''), '/assets/games/game.webp'),
        (v_game_planned_only, 'R120 planned ' || replace(v_game_planned_only::text, '-', ''), '/assets/games/game.webp');
    INSERT INTO public.user_games (user_id, game_id, monthly_budget) VALUES
        (v_user, v_game, 1000), (v_user, v_game_planned_only, 1000);
    INSERT INTO public.expenses (user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES
        (v_user, v_game, 'R120 planned over budget', '게임', 'PLANNED', v_today, 2000, 2000),
        (v_user, v_game, 'R120 confirmed below budget', '게임', 'CONFIRMED', v_today, 900, 900),
        (v_user, v_game_planned_only, 'R120 planned only', '게임', 'PLANNED', v_today, 2000, 2000);
    v_inserted := public.enqueue_game_budget_notifications(v_today);
    IF v_inserted <> 0 OR EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user AND kind IN ('GAME_BUDGET_80','GAME_BUDGET_100')) THEN
        RAISE EXCEPTION 'FAIL: R120 planned expenses or confirmed <100%% generated a game budget notice';
    END IF;

    INSERT INTO public.expenses (user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_user, v_game, 'R120 confirmed reaches budget', '게임', 'CONFIRMED', v_today, 100, 100);
    v_inserted := public.enqueue_game_budget_notifications(v_today);
    IF v_inserted <> 1 OR (SELECT count(*) FROM public.notifications WHERE user_id = v_user AND kind = 'GAME_BUDGET_100' AND source_id = v_game AND scheduled_for = v_month_start) <> 1
       OR EXISTS (SELECT 1 FROM public.notifications WHERE user_id = v_user AND kind = 'GAME_BUDGET_80') THEN
        RAISE EXCEPTION 'FAIL: R120 100 percent confirmed spend did not create exactly one GAME_BUDGET_100';
    END IF;
    IF public.enqueue_game_budget_notifications(v_today) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R120 game budget notice was not idempotent';
    END IF;

    -- Over-budget game count in the monthly report is CONFIRMED-only as well.
    INSERT INTO public.expenses (user_id, game_id, title, category, status, target_date, original_price, final_amount)
    VALUES (v_user, v_game, 'R120 confirmed above budget', '게임', 'CONFIRMED', v_today, 1, 1);
    v_inserted := public.enqueue_monthly_report_notifications(v_next_month);
    SELECT count(*) INTO v_alert_count FROM public.notifications
    WHERE user_id = v_user AND kind = 'MONTHLY_REPORT' AND body LIKE '%예산 초과 게임 1개';
    IF v_alert_count <> 1 THEN
        RAISE EXCEPTION 'FAIL: R120 monthly report over-budget game count did not use confirmed-only spend';
    END IF;

    -- Seed two same-day rows in answered/closed states as the admin, then confirm the user reaches the third slot.
    PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role','admin'))::text, true);
    INSERT INTO public.feedback_requests(user_id, category, title, content, request_status)
    VALUES (v_user, '기타', 'R120 answered fixture', 'seed', 'ANSWERED'),
           (v_user, '기타', 'R120 closed fixture', 'seed', 'CLOSED');
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user::text, 'role', 'authenticated', 'app_metadata', '{}'::jsonb)::text, true);
    INSERT INTO public.feedback_requests(user_id, category, title, content)
    VALUES (v_user, '기타', 'R120 third', 'third');
    BEGIN
        INSERT INTO public.feedback_requests(user_id, category, title, content)
        VALUES (v_user, '기타', 'R120 fourth', 'fourth');
        RAISE EXCEPTION 'FAIL: R120 fourth same-day feedback request was accepted';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
        IF SQLERRM <> '하루 최대 3건까지만 건의를 등록할 수 있습니다.' THEN RAISE; END IF;
    END;

    -- Admin fixture inserts prior-day rows; an ordinary user's forged created_at is replaced with server time.
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_yesterday::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role','admin'))::text, true);
    INSERT INTO public.feedback_requests(user_id, category, title, content, created_at)
    VALUES (v_user_yesterday, '기타', 'R120 yesterday 1', 'y', v_day_start - INTERVAL '1 second'),
           (v_user_yesterday, '기타', 'R120 yesterday 2', 'y', v_day_start - INTERVAL '1 second'),
           (v_user_yesterday, '기타', 'R120 yesterday 3', 'y', v_day_start - INTERVAL '1 second');
    PERFORM set_config('request.jwt.claim.sub', v_user_yesterday::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_yesterday::text, 'role', 'authenticated', 'app_metadata', '{}'::jsonb)::text, true);
    INSERT INTO public.feedback_requests(user_id, category, title, content, created_at)
    VALUES (v_user_yesterday, '기타', 'R120 current KST day', 'current day', v_day_start - INTERVAL '1 second');
    IF NOT EXISTS (SELECT 1 FROM public.feedback_requests WHERE user_id = v_user_yesterday AND title = 'R120 current KST day' AND created_at >= v_day_start) THEN
        RAISE EXCEPTION 'FAIL: R120 client-supplied created_at bypassed the daily limit timestamp';
    END IF;

    -- Admin is exempt; catalog request tables remain outside this trigger.
    PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user::text, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role','admin'))::text, true);
    INSERT INTO public.feedback_requests(user_id, category, title, content)
    VALUES (v_user, '기타', 'R120 admin exemption', 'admin');
    IF EXISTS (
        SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
        WHERE NOT t.tgisinternal AND t.tgname='trg_enforce_daily_feedback_limit'
          AND c.relname IN ('game_requests','schedule_requests','character_requests')
    ) THEN RAISE EXCEPTION 'FAIL: R120 feedback limit unexpectedly covers catalog requests'; END IF;
END $$;
\echo PASS: R120 weekly Galaxy reset and guard, confirmed-only game budget alerts, monthly report consistency, and daily feedback limit/admin exemption

-- ============================================================================
-- R122: private GIF support for personal user-icons only.
-- ============================================================================

-- R122-01) Fixture role: bucket, policy set and path constraints.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM storage.buckets
        WHERE id = 'user-icons' AND public = false AND file_size_limit = 2097152
          AND allowed_mime_types = ARRAY['image/webp', 'image/gif']
    ) THEN
        RAISE EXCEPTION 'FAIL: R122 user-icons bucket settings are wrong';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM storage.buckets
        WHERE id = 'game-assets' AND public = true AND file_size_limit = 102400
          AND allowed_mime_types = ARRAY['image/webp']
    ) THEN
        RAISE EXCEPTION 'FAIL: R122 changed public game-assets bucket settings';
    END IF;
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname IN ('Users read own icons', 'Users upload own icons', 'Users update own icons', 'Users delete own icons')) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R122 user-icons policies missing';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.user_characters'::regclass
          AND conname = 'user_characters_custom_icon_path_check'
          AND position('.gif' IN pg_get_constraintdef(oid)) > 0
    ) THEN
        RAISE EXCEPTION 'FAIL: R122 user_characters GIF path constraint missing';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.user_games'::regclass
          AND conname = 'chk_user_games_custom_icon_path'
          AND position('.gif' IN pg_get_constraintdef(oid)) > 0
    ) THEN
        RAISE EXCEPTION 'FAIL: R122 user_games GIF path constraint missing';
    END IF;
END $$;

-- R122-02) Authenticated user B: GIF/WebP canonical uploads accepted; unsafe paths rejected.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated')::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user TEXT := current_setting('chronoledger.other_user_id');
    v_other TEXT := current_setting('chronoledger.test_user_id');
    v_game TEXT := current_setting('chronoledger.r13_game_id');
    v_character TEXT := current_setting('chronoledger.r13_character_1_id');
    v_path TEXT;
    v_rows INT;
BEGIN
    INSERT INTO storage.objects(bucket_id, name)
    VALUES ('user-icons', v_user || '/profile.gif'),
           ('user-icons', v_user || '/' || v_game || '.gif'),
           ('user-icons', v_user || '/characters/' || v_character || '.gif');
    UPDATE storage.objects SET metadata = '{"r122":true}'::jsonb
    WHERE bucket_id = 'user-icons' AND name = v_user || '/profile.gif';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R122 own GIF object could not be updated'; END IF;

    FOREACH v_path IN ARRAY ARRAY[
        v_user || '/profile.svg',
        v_user || '/' || v_game || '.html',
        v_user || '/not-a-uuid.gif',
        v_user || '/characters/not-a-uuid.gif',
        v_user || '/../profile.gif',
        v_user || '/characters/../' || v_character || '.gif',
        v_other || '/profile.gif'
    ] LOOP
        BEGIN
            INSERT INTO storage.objects(bucket_id, name) VALUES ('user-icons', v_path);
            RAISE EXCEPTION 'FAIL: R122 unsafe icon path accepted: %', v_path;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END LOOP;

    BEGIN
        UPDATE storage.objects SET name = v_user || '/../profile.gif'
        WHERE bucket_id = 'user-icons' AND name = v_user || '/profile.gif';
        RAISE EXCEPTION 'FAIL: R122 unsafe icon rename accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    INSERT INTO public.user_characters(user_id, game_id, character_id, custom_icon_path)
    VALUES (v_user::uuid, v_game::uuid, v_character::uuid, v_user || '/characters/' || v_character || '.gif')
    ON CONFLICT (user_id, character_id) DO UPDATE SET custom_icon_path = EXCLUDED.custom_icon_path;
    UPDATE public.user_characters
    SET custom_icon_path = v_user || '/characters/' || v_character || '.webp'
    WHERE user_id = v_user::uuid AND character_id = v_character::uuid;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R122 user_characters WebP compatibility failed'; END IF;
    BEGIN
        UPDATE public.user_characters
        SET custom_icon_path = v_user || '/characters/' || v_character || '.svg'
        WHERE user_id = v_user::uuid AND character_id = v_character::uuid;
        RAISE EXCEPTION 'FAIL: R122 user_characters accepted invalid icon extension';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        UPDATE public.user_characters
        SET custom_icon_path = v_other || '/characters/' || v_character || '.gif'
        WHERE user_id = v_user::uuid AND character_id = v_character::uuid;
        RAISE EXCEPTION 'FAIL: R122 user_characters accepted another user path';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    INSERT INTO public.user_games(user_id, game_id, custom_icon_path)
    VALUES (v_user::uuid, v_game::uuid, v_user || '/' || v_game || '.gif')
    ON CONFLICT (user_id, game_id) DO UPDATE SET custom_icon_path = EXCLUDED.custom_icon_path;
    UPDATE public.user_games
    SET custom_icon_path = v_user || '/' || v_game || '.webp'
    WHERE user_id = v_user::uuid AND game_id = v_game::uuid;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'FAIL: R122 user_games WebP compatibility failed'; END IF;
    BEGIN
        UPDATE public.user_games
        SET custom_icon_path = v_user || '/' || v_game || '.svg'
        WHERE user_id = v_user::uuid AND game_id = v_game::uuid;
        RAISE EXCEPTION 'FAIL: R122 user_games accepted invalid icon extension';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        UPDATE public.user_games
        SET custom_icon_path = v_other || '/' || v_game || '.gif'
        WHERE user_id = v_user::uuid AND game_id = v_game::uuid;
        RAISE EXCEPTION 'FAIL: R122 user_games accepted another user path';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R122 user-icons GIF/WebP bucket settings, canonical storage RLS paths, traversal rejection and personal icon CHECK constraints

-- R129: persist and validate each user's subscribed game order.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_other UUID := gen_random_uuid();
    v_pending UUID := gen_random_uuid();
    v_g1 UUID := gen_random_uuid();
    v_g2 UUID := gen_random_uuid();
    v_g3 UUID := gen_random_uuid();
    v_g4 UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_user, 'authenticated', 'authenticated', 'r129-' || replace(v_user::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_other, 'authenticated', 'authenticated', 'r129-' || replace(v_other::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_pending, 'authenticated', 'authenticated', 'r129-' || replace(v_pending::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

    INSERT INTO public.games (id, name, default_icon_url) VALUES
        (v_g1, 'R129 ' || replace(v_g1::text, '-', ''), '/assets/games/r129.webp'),
        (v_g2, 'R129 ' || replace(v_g2::text, '-', ''), '/assets/games/r129.webp'),
        (v_g3, 'R129 ' || replace(v_g3::text, '-', ''), '/assets/games/r129.webp'),
        (v_g4, 'R129 ' || replace(v_g4::text, '-', ''), '/assets/games/r129.webp');
    INSERT INTO public.user_games(user_id, game_id, sort_order, updated_at) VALUES
        (v_user, v_g1, NULL, '2000-01-01 00:00:00+00'),
        (v_user, v_g2, NULL, '2000-01-01 00:00:00+00'),
        (v_user, v_g3, NULL, '2000-01-01 00:00:00+00'),
        (v_other, v_g4, 7, '2000-01-01 00:00:00+00'),
        (v_pending, v_g1, NULL, '2000-01-01 00:00:00+00');

    PERFORM set_config('chronoledger.r129_user', v_user::text, true);
    PERFORM set_config('chronoledger.r129_other', v_other::text, true);
    PERFORM set_config('chronoledger.r129_pending', v_pending::text, true);
    PERFORM set_config('chronoledger.r129_g1', v_g1::text, true);
    PERFORM set_config('chronoledger.r129_g2', v_g2::text, true);
    PERFORM set_config('chronoledger.r129_g3', v_g3::text, true);
    PERFORM set_config('chronoledger.r129_g4', v_g4::text, true);
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.user_games'::regclass
          AND conname = 'chk_user_games_sort_order' AND convalidated
    ) OR NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public' AND tablename = 'user_games'
          AND indexname = 'idx_user_games_user_sort_order'
    ) THEN
        RAISE EXCEPTION 'FAIL: R129 sort_order constraint or index missing';
    END IF;
    IF (SELECT prosecdef FROM pg_proc WHERE oid = 'public.reorder_user_games(uuid[])'::regprocedure)
       OR has_function_privilege('anon', 'public.reorder_user_games(uuid[])', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.reorder_user_games(uuid[])', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R129 RPC SECURITY INVOKER or grants are wrong';
    END IF;
    BEGIN
        UPDATE public.user_games SET sort_order = 0
        WHERE user_id = current_setting('chronoledger.r129_user')::uuid
          AND game_id = current_setting('chronoledger.r129_g1')::uuid;
        RAISE EXCEPTION 'FAIL: R129 sort_order accepted zero';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        UPDATE public.user_games SET sort_order = -1
        WHERE user_id = current_setting('chronoledger.r129_user')::uuid
          AND game_id = current_setting('chronoledger.r129_g1')::uuid;
        RAISE EXCEPTION 'FAIL: R129 sort_order accepted a negative value';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r129_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r129_user'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT public.reorder_user_games(ARRAY[
    current_setting('chronoledger.r129_g3')::uuid,
    current_setting('chronoledger.r129_g1')::uuid,
    current_setting('chronoledger.r129_g2')::uuid
]);

DO $$
BEGIN
    IF (SELECT array_agg(sort_order ORDER BY sort_order) FROM public.user_games WHERE user_id = current_setting('chronoledger.r129_user')::uuid) IS DISTINCT FROM ARRAY[1,2,3]
       OR (SELECT sort_order FROM public.user_games WHERE user_id = current_setting('chronoledger.r129_user')::uuid AND game_id = current_setting('chronoledger.r129_g3')::uuid) <> 1
       OR (SELECT updated_at FROM public.user_games WHERE user_id = current_setting('chronoledger.r129_user')::uuid AND game_id = current_setting('chronoledger.r129_g1')::uuid) <> transaction_timestamp() THEN
        RAISE EXCEPTION 'FAIL: R129 valid ordering or updated_at did not persist';
    END IF;

    BEGIN
        PERFORM public.reorder_user_games(NULL::uuid[]);
        RAISE EXCEPTION 'FAIL: R129 accepted a NULL array';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[current_setting('chronoledger.r129_g1')::uuid, NULL]::uuid[]);
        RAISE EXCEPTION 'FAIL: R129 accepted a NULL array item';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[current_setting('chronoledger.r129_g1')::uuid, current_setting('chronoledger.r129_g1')::uuid, current_setting('chronoledger.r129_g2')::uuid]);
        RAISE EXCEPTION 'FAIL: R129 accepted duplicate IDs';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[current_setting('chronoledger.r129_g1')::uuid, current_setting('chronoledger.r129_g2')::uuid]);
        RAISE EXCEPTION 'FAIL: R129 accepted an incomplete subscribed game set';
    EXCEPTION WHEN SQLSTATE '40001' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[current_setting('chronoledger.r129_g1')::uuid, current_setting('chronoledger.r129_g2')::uuid, current_setting('chronoledger.r129_g3')::uuid, current_setting('chronoledger.r129_g4')::uuid]);
        RAISE EXCEPTION 'FAIL: R129 accepted a game owned by another user';
    EXCEPTION WHEN SQLSTATE '40001' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    IF (SELECT array_agg(sort_order ORDER BY sort_order) FROM public.user_games WHERE user_id = current_setting('chronoledger.r129_user')::uuid) IS DISTINCT FROM ARRAY[1,2,3] THEN
        RAISE EXCEPTION 'FAIL: R129 invalid reorder input changed existing order';
    END IF;
END $$;
RESET ROLE;

DO $$
DECLARE
    v_count INTEGER;
BEGIN
    SELECT count(*) INTO v_count FROM public.user_games
    WHERE user_id = current_setting('chronoledger.r129_other')::uuid AND sort_order = 7;
    IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: R129 changed sort order for a different user'; END IF;
END $$;

DELETE FROM public.user_games WHERE user_id = current_setting('chronoledger.r129_other')::uuid;
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r129_other'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r129_other'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT public.reorder_user_games(ARRAY[]::uuid[]);
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[]::uuid[]);
        RAISE EXCEPTION 'FAIL: R129 allowed an unauthenticated call';
    EXCEPTION WHEN SQLSTATE '42501' THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r129_pending'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r129_pending'), 'role', 'authenticated')::text, true);
INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status)
VALUES (current_setting('chronoledger.r129_pending')::uuid, repeat('9', 64), 'PENDING');
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[current_setting('chronoledger.r129_g1')::uuid]);
        RAISE EXCEPTION 'FAIL: R129 allowed reordering during pending account deletion';
    EXCEPTION WHEN SQLSTATE '40001' OR insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.reorder_user_games(ARRAY[]::uuid[]);
        RAISE EXCEPTION 'FAIL: R129 exposed RPC execution to anon';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R129 sort_order validation, atomic own-user ordering, empty arrays, access controls and pending-deletion isolation

-- R131: atomically add a positive wallet balance and keep total_asset unchanged.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_other UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_user, 'authenticated', 'authenticated', 'r131-' || replace(v_user::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_other, 'authenticated', 'authenticated', 'r131-' || replace(v_other::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

    DELETE FROM public.store_wallets WHERE user_id = v_user AND platform = 'GOOGLE_PLAY';
    UPDATE public.user_finances SET total_asset = 100000 WHERE user_id = v_user;

    PERFORM set_config('chronoledger.r131_user', v_user::text, true);
    PERFORM set_config('chronoledger.r131_other', v_other::text, true);
END $$;

DO $$
BEGIN
    IF (SELECT count(*) FROM pg_constraint
        WHERE conrelid = 'public.store_point_transactions'::regclass
          AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%transaction_type%') <> 1
       OR NOT EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = 'public.store_point_transactions'::regclass
             AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%MANUAL_ADD%'
       ) THEN
        RAISE EXCEPTION 'FAIL: R131 transaction_type constraint missing MANUAL_ADD';
    END IF;
    IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.add_wallet_balance(character varying,bigint,text)'::regprocedure)
       OR has_function_privilege('anon', 'public.add_wallet_balance(character varying,bigint,text)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.add_wallet_balance(character varying,bigint,text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R131 add_wallet_balance SECURITY DEFINER or grants are wrong';
    END IF;
    IF position('account_deletion_is_pending' IN pg_get_functiondef('public.adjust_wallet_balance(character varying,bigint,text)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R131 adjust_wallet_balance pending-deletion guard missing';
    END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r131_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r131_user'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_result BIGINT;
BEGIN
    v_result := public.add_wallet_balance('GOOGLE_PLAY', 15, '주간 리워드');
    IF v_result <> 15 THEN RAISE EXCEPTION 'FAIL: R131 first Google Play addition returned %', v_result; END IF;
    v_result := public.add_wallet_balance('GOOGLE_PLAY', 35, '   ');
    IF v_result <> 50 THEN RAISE EXCEPTION 'FAIL: R131 Google Play addition did not accumulate'; END IF;
    v_result := public.add_wallet_balance('GALAXY_STORE', 20, NULL);
    IF v_result <> 20 THEN RAISE EXCEPTION 'FAIL: R131 Galaxy Store addition failed'; END IF;
    v_result := public.add_wallet_balance('NAVER_PAY', 3000, NULL);
    IF v_result <> 3000 THEN RAISE EXCEPTION 'FAIL: R131 Naver Pay addition failed'; END IF;

    IF NOT EXISTS (SELECT 1 FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                   AND platform = 'GOOGLE_PLAY' AND current_balance = 50 AND user_tier = 'BRONZE' AND earn_rate = 0.10)
       OR NOT EXISTS (SELECT 1 FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'GALAXY_STORE' AND current_balance = 20 AND user_tier = 'GENERAL' AND earn_rate = 0.10)
       OR NOT EXISTS (SELECT 1 FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'NAVER_PAY' AND current_balance = 3000 AND user_tier IS NULL AND earn_rate = 0) THEN
        RAISE EXCEPTION 'FAIL: R131 wallet balances or default settings are wrong';
    END IF;
    IF (SELECT total_asset FROM public.user_finances WHERE user_id = current_setting('chronoledger.r131_user')::uuid) <> 100000 THEN
        RAISE EXCEPTION 'FAIL: R131 wallet additions changed total_asset';
    END IF;
    IF (SELECT count(*) FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid
        AND transaction_type = 'MANUAL_ADD') <> 4
       OR NOT EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'GOOGLE_PLAY' AND transaction_type = 'MANUAL_ADD' AND amount = 15 AND balance_after = 15 AND memo = '주간 리워드')
       OR NOT EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'GOOGLE_PLAY' AND transaction_type = 'MANUAL_ADD' AND amount = 35 AND balance_after = 50 AND memo = '수동 포인트 추가')
       OR NOT EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'GALAXY_STORE' AND transaction_type = 'MANUAL_ADD' AND amount = 20 AND memo = '수동 포인트 추가')
       OR NOT EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid
                      AND platform = 'NAVER_PAY' AND transaction_type = 'MANUAL_ADD' AND amount = 3000 AND memo = '수동 잔액 추가') THEN
        RAISE EXCEPTION 'FAIL: R131 MANUAL_ADD ledger values or memo defaults are wrong';
    END IF;
END $$;

DO $$
DECLARE
    v_before_balance BIGINT;
    v_before_ledger INTEGER;
BEGIN
    SELECT current_balance INTO v_before_balance FROM public.store_wallets
    WHERE user_id = current_setting('chronoledger.r131_user')::uuid AND platform = 'GOOGLE_PLAY';
    SELECT count(*) INTO v_before_ledger FROM public.store_point_transactions
    WHERE user_id = current_setting('chronoledger.r131_user')::uuid;

    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', 0, NULL);
        RAISE EXCEPTION 'FAIL: R131 accepted zero amount';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', -10, NULL);
        RAISE EXCEPTION 'FAIL: R131 accepted negative amount';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', NULL, NULL);
        RAISE EXCEPTION 'FAIL: R131 accepted NULL amount';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.add_wallet_balance('INVALID', 1, NULL);
        RAISE EXCEPTION 'FAIL: R131 accepted invalid platform';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    IF (SELECT current_balance FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_user')::uuid AND platform = 'GOOGLE_PLAY') <> v_before_balance
       OR (SELECT count(*) FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid) <> v_before_ledger THEN
        RAISE EXCEPTION 'FAIL: R131 invalid input changed wallet or ledger';
    END IF;
END $$;
RESET ROLE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_other')::uuid
               AND platform = 'GOOGLE_PLAY' AND current_balance <> 0)
       OR EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_other')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R131 changed a different account wallet or ledger';
    END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', 1, NULL);
        RAISE EXCEPTION 'FAIL: R131 allowed unauthenticated add';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r131_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r131_user'), 'role', 'authenticated')::text, true);
INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status)
VALUES (
    current_setting('chronoledger.r131_user')::uuid,
    repeat(md5(current_setting('chronoledger.r131_user')), 2),
    'PENDING'
);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', 1, NULL);
        RAISE EXCEPTION 'FAIL: R131 allowed add during pending account deletion';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.adjust_wallet_balance('GOOGLE_PLAY', 999, 'R131 pending check');
        RAISE EXCEPTION 'FAIL: R131 allowed adjust during pending account deletion';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

DO $$
BEGIN
    IF (SELECT current_balance FROM public.store_wallets WHERE user_id = current_setting('chronoledger.r131_user')::uuid AND platform = 'GOOGLE_PLAY') <> 50
       OR (SELECT count(*) FROM public.store_point_transactions WHERE user_id = current_setting('chronoledger.r131_user')::uuid) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R131 pending-deletion call mutated wallet or ledger';
    END IF;
END $$;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.add_wallet_balance('GOOGLE_PLAY', 1, NULL);
        RAISE EXCEPTION 'FAIL: R131 exposed add_wallet_balance to anon';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R131 MANUAL_ADD atomic wallet additions, validation, total_asset isolation, ACL and pending-deletion guards

-- R172: a Naver Pay recharge lowers total_asset below zero instead of failing, like a WALLET payment.
SAVEPOINT r172_negative_total_asset;
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user, 'authenticated', 'authenticated', 'r172-' || replace(v_user::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    UPDATE public.user_finances SET total_asset = 5000 WHERE user_id = v_user;
    INSERT INTO public.store_wallets(user_id, platform, current_balance, earn_rate) VALUES (v_user, 'NAVER_PAY', 3000, 0);
    INSERT INTO public.expenses (user_id, title, category, target_date, original_price, final_amount)
    SELECT v_user, t.title, '기타', (now() AT TIME ZONE 'Asia/Seoul')::date, t.price, t.price
    FROM (VALUES ('R172 recharge', 15000), ('R172 balance', 8000), ('R172 wallet', 1000), ('R172 no finance row', 30000)) AS t(title, price);
    PERFORM set_config('chronoledger.r172_user', v_user::text, true);
END $$;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r172_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r172_user'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_today DATE := (now() AT TIME ZONE 'Asia/Seoul')::date;
    v_step RECORD;
    v_id UUID;
    v_asset BIGINT;
    v_balance BIGINT;
BEGIN
    FOR v_step IN
        SELECT * FROM (VALUES
            -- 15,000 with 3,000 left: shortage 12,000, recharge 20,000.
            (1, 'pay',    'R172 recharge', 15000, 'NAVER_PAY', -15000, 8000),
            (2, 'pay',    'R172 balance',   8000, 'NAVER_PAY', -15000, 0),
            (3, 'refund', 'R172 recharge', 15000, 'NAVER_PAY', -15000, 15000),
            (4, 'pay',    'R172 wallet',    1000, 'WALLET',    -16000, 15000)
        ) AS s(step, action, title, price, method, asset, balance)
        ORDER BY s.step
    LOOP
        SELECT id INTO v_id FROM public.expenses WHERE user_id = v_user AND title = v_step.title;
        IF v_step.action = 'pay' THEN
            PERFORM public.process_expense_payment(v_id, v_step.price, 0, 0, 0, NULL, v_step.method, true, v_today);
        ELSE
            PERFORM public.refund_expense_payment(v_id);
        END IF;
        SELECT total_asset INTO v_asset FROM public.user_finances WHERE user_id = v_user;
        SELECT current_balance INTO v_balance FROM public.store_wallets WHERE user_id = v_user AND platform = 'NAVER_PAY';
        IF (v_asset, v_balance) IS DISTINCT FROM (v_step.asset::bigint, v_step.balance::bigint) THEN
            RAISE EXCEPTION 'FAIL: R172 step %: asset % (expected %), Naver Pay % (expected %)',
                v_step.step, v_asset, v_step.asset, v_balance, v_step.balance;
        END IF;
    END LOOP;

    IF (SELECT array_agg(format('%s %s %s', transaction_type, amount, balance_after) ORDER BY transaction_type, amount)
        FROM public.store_point_transactions WHERE user_id = v_user)
       IS DISTINCT FROM ARRAY['RECHARGE 20000 23000', 'REFUND 15000 15000', 'USE -15000 8000', 'USE -8000 0'] THEN
        RAISE EXCEPTION 'FAIL: R172 Naver Pay ledger rows are wrong';
    END IF;
END $$;
RESET ROLE;

DELETE FROM public.user_finances WHERE user_id = current_setting('chronoledger.r172_user')::uuid;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_id UUID;
BEGIN
    SELECT id INTO v_id FROM public.expenses WHERE user_id = auth.uid() AND title = 'R172 no finance row';
    BEGIN
        PERFORM public.process_expense_payment(v_id, 30000, 0, 0, 0, NULL, 'NAVER_PAY', false, (now() AT TIME ZONE 'Asia/Seoul')::date);
        RAISE EXCEPTION 'FAIL: R172 recharged Naver Pay without a user_finances row';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '사용자 자산 설정이 없습니다.' THEN RAISE; END IF;
    END;
    IF (SELECT status FROM public.expenses WHERE id = v_id) <> 'PLANNED'
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = auth.uid() AND platform = 'NAVER_PAY') <> 15000
       OR EXISTS (SELECT 1 FROM public.store_point_transactions WHERE expense_id = v_id) THEN
        RAISE EXCEPTION 'FAIL: R172 rejected recharge left partial changes';
    END IF;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT r172_negative_total_asset;
\echo PASS: R172 Naver Pay recharge and WALLET payments both lower total_asset below zero with a consistent ledger

-- R160: p_custom_earned_points above the final amount is rejected and leaves no partial change.
SAVEPOINT r160_earned_points_cap;
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user, 'authenticated', 'authenticated', 'r160-' || replace(v_user::text, '-', '') || '@example.invalid', '',
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    UPDATE public.user_finances SET total_asset = 100000 WHERE user_id = v_user;
    UPDATE public.store_wallets SET current_balance = 500 WHERE user_id = v_user AND platform = 'GOOGLE_PLAY';
    UPDATE public.store_wallets SET user_tier = NULL, earn_rate = 100 WHERE user_id = v_user AND platform = 'GALAXY_STORE';
    INSERT INTO public.expenses (user_id, title, category, target_date, original_price, final_amount)
    SELECT v_user, t.title, '기타', (now() AT TIME ZONE 'Asia/Seoul')::date, 10000, 10000
    FROM (VALUES ('R160 cap'), ('R160 auto'), ('R160 free'), ('R160 no store')) AS t(title);
    PERFORM set_config('chronoledger.r160_user', v_user::text, true);
END $$;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r160_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r160_user'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_today DATE := (now() AT TIME ZONE 'Asia/Seoul')::date;
    v_method TEXT;
    v_id UUID;
BEGIN
    -- 10,000 - 1,000 discount - 100 points = 8,900 final.
    SELECT id INTO v_id FROM public.expenses WHERE user_id = v_user AND title = 'R160 cap';
    FOREACH v_method IN ARRAY ARRAY['WALLET', 'NAVER_PAY'] LOOP
        BEGIN
            PERFORM public.process_expense_payment(v_id, 10000, 1000, 100, 100, 'GOOGLE_PLAY', v_method, true, v_today, 8901);
            RAISE EXCEPTION 'FAIL: R160 accepted earned points above the final amount (%)', v_method;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> '적립 포인트는 실결제액을 넘을 수 없습니다.' THEN RAISE; END IF;
        END;
    END LOOP;
    IF (SELECT status FROM public.expenses WHERE id = v_id) <> 'PLANNED'
       OR (SELECT total_asset FROM public.user_finances WHERE user_id = v_user) <> 100000
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = v_user AND platform = 'GOOGLE_PLAY') <> 500
       OR EXISTS (SELECT 1 FROM public.store_wallets WHERE user_id = v_user AND platform = 'NAVER_PAY' AND current_balance <> 0)
       OR EXISTS (SELECT 1 FROM public.store_point_transactions WHERE user_id = v_user) THEN
        RAISE EXCEPTION 'FAIL: R160 rejected payment left partial changes';
    END IF;

    PERFORM public.process_expense_payment(v_id, 10000, 1000, 100, 100, 'GOOGLE_PLAY', 'WALLET', true, v_today, 8900);
    IF (SELECT earned_points FROM public.expenses WHERE id = v_id) <> 8900
       OR (SELECT current_balance FROM public.store_wallets WHERE user_id = v_user AND platform = 'GOOGLE_PLAY') <> 9300 THEN
        RAISE EXCEPTION 'FAIL: R160 rejected or changed earned points equal to the final amount';
    END IF;
    PERFORM public.refund_expense_payment(v_id);
    IF (SELECT current_balance FROM public.store_wallets WHERE user_id = v_user AND platform = 'GOOGLE_PLAY') <> 500 THEN
        RAISE EXCEPTION 'FAIL: R160 refund did not take back the earned points';
    END IF;

    SELECT id INTO v_id FROM public.expenses WHERE user_id = v_user AND title = 'R160 auto';
    PERFORM public.process_expense_payment(v_id, 10000, 0, 0, 0, 'GALAXY_STORE', 'WALLET', true, v_today);
    IF (SELECT earned_points FROM public.expenses WHERE id = v_id) <> 10000 THEN
        RAISE EXCEPTION 'FAIL: R160 changed the automatic earn at a 100%% rate';
    END IF;

    -- Payments that never earn ignore the value as before.
    SELECT id INTO v_id FROM public.expenses WHERE user_id = v_user AND title = 'R160 free';
    PERFORM public.process_expense_payment(v_id, 10000, 10000, 0, 0, 'GOOGLE_PLAY', 'WALLET', true, v_today, 500);
    SELECT id INTO v_id FROM public.expenses WHERE user_id = v_user AND title = 'R160 no store';
    PERFORM public.process_expense_payment(v_id, 10000, 0, 0, 0, NULL, 'WALLET', true, v_today, 99999);
    IF (SELECT count(*) FROM public.expenses WHERE user_id = v_user AND title IN ('R160 free', 'R160 no store')
        AND status = 'CONFIRMED' AND earned_points = 0) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R160 blocked or credited a payment that does not earn';
    END IF;
END $$;
RESET ROLE;
ROLLBACK TO SAVEPOINT r160_earned_points_cap;
\echo PASS: R160 earned points above the final amount are rejected without partial changes, equal and automatic values still work

-- R134: deterministic account classification, activity, KST ranges and Zero-PII response.
SELECT gen_random_uuid() AS r134_admin_meta_id \gset
SELECT gen_random_uuid() AS r134_admin_profile_id \gset
SELECT gen_random_uuid() AS r134_bot_meta_id \gset
SELECT gen_random_uuid() AS r134_bot_expense_id \gset
SELECT gen_random_uuid() AS r134_bot_memo_id \gset
SELECT gen_random_uuid() AS r134_pending_id \gset
SELECT gen_random_uuid() AS r134_user_id \gset
SELECT gen_random_uuid() AS r134_cron_user_id \gset
SELECT set_config('chronoledger.r134_reference_at', TIMESTAMPTZ '2026-12-06 15:05:00+00'::text, true);
SELECT set_config('chronoledger.r134_user_id', :'r134_user_id', true);
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object(
    'sub', current_setting('chronoledger.test_user_id'),
    'role', 'authenticated',
    'app_metadata', jsonb_build_object('role', 'admin')
)::text, true);
SELECT set_config(
    'chronoledger.r134_before',
    (public.get_admin_user_stats(current_setting('chronoledger.r134_reference_at')::timestamptz) -> 'summary')::text,
    true
);

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
    (:'r134_admin_meta_id'::uuid, 'authenticated', 'authenticated', 'r134-admin-meta@example.invalid', '', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{"nickname":"R134 private admin"}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_admin_profile_id'::uuid, 'authenticated', 'authenticated', 'r134-admin-profile@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"nickname":"R134 private profile admin"}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_bot_meta_id'::uuid, 'authenticated', 'authenticated', 'r134-bot-meta@example.invalid', '', '{"provider":"email","providers":["email"],"is_simulation_bot":true}'::jsonb, '{}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_bot_expense_id'::uuid, 'authenticated', 'authenticated', 'r134-bot-expense@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_bot_memo_id'::uuid, 'authenticated', 'authenticated', 'r134-bot-memo@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_pending_id'::uuid, 'authenticated', 'authenticated', 'r134-pending@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_user_id'::uuid, 'authenticated', 'authenticated', 'r134-user@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{"nickname":"R134 private nickname"}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 hour', current_setting('chronoledger.r134_reference_at')::timestamptz),
    (:'r134_cron_user_id'::uuid, 'authenticated', 'authenticated', 'r134-cron@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '60 days', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '5 minutes');

UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb WHERE id = :'r134_admin_profile_id'::uuid;
INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status)
VALUES (:'r134_pending_id'::uuid, repeat(md5(:'r134_pending_id'), 2), 'PENDING');
INSERT INTO public.expenses(user_id, title, category, target_date, original_price, final_amount, memo)
VALUES (:'r134_bot_expense_id'::uuid, '[SIM-BOT] payment-check', '기타', (current_setting('chronoledger.r134_reference_at')::timestamptz AT TIME ZONE 'Asia/Seoul')::date, 0, 0, '[SIM-BOT] roundtrip');
INSERT INTO public.personal_memos(user_id, memo_date, content, created_at)
VALUES (:'r134_bot_memo_id'::uuid, (current_setting('chronoledger.r134_reference_at')::timestamptz AT TIME ZONE 'Asia/Seoul')::date, '[SIM-BOT] marker', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes');
UPDATE public.user_finances SET total_asset = 987654321 WHERE user_id = :'r134_user_id'::uuid;
INSERT INTO public.personal_memos(user_id, memo_date, content, created_at)
VALUES (:'r134_user_id'::uuid, (current_setting('chronoledger.r134_reference_at')::timestamptz AT TIME ZONE 'Asia/Seoul')::date, 'private activity marker', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes');
INSERT INTO public.games(name, default_icon_url, created_by)
VALUES ('R134 Zero-PII test game', '/assets/games/r134.webp', current_setting('chronoledger.test_user_id')::uuid)
RETURNING id AS r134_game_id \gset
SELECT set_config('chronoledger.r134_game_id', :'r134_game_id', true);
INSERT INTO public.user_games(user_id, game_id, created_at, updated_at)
VALUES (:'r134_user_id'::uuid, :'r134_game_id'::uuid, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes');
INSERT INTO public.game_characters(game_id, name, default_icon_url, created_by)
VALUES (:'r134_game_id'::uuid, 'R134 test character', NULL, current_setting('chronoledger.test_user_id')::uuid)
RETURNING id AS r134_character_id \gset
INSERT INTO public.user_characters(user_id, game_id, character_id, is_owned, created_at, updated_at)
VALUES (:'r134_user_id'::uuid, :'r134_game_id'::uuid, :'r134_character_id'::uuid, true, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '30 minutes');
INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, created_at)
VALUES (:'r134_cron_user_id'::uuid, 'R134 cron-only template', 'INTERVAL_30', 30, 1000, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '60 days')
RETURNING id AS r134_template_id \gset
INSERT INTO public.expenses(user_id, template_id, title, category, target_date, original_price, final_amount, created_at)
VALUES (:'r134_cron_user_id'::uuid, :'r134_template_id'::uuid, 'R134 cron-generated expense', '정기 구독', (current_setting('chronoledger.r134_reference_at')::timestamptz AT TIME ZONE 'Asia/Seoul')::date, 1000, 1000, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '5 minutes');
INSERT INTO public.notification_settings(user_id, updated_at)
VALUES (:'r134_cron_user_id'::uuid, current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '5 minutes');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :'r134_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r134_user_id', 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text, true);
DO $$
BEGIN
    BEGIN
        PERFORM public.get_admin_user_stats(current_setting('chronoledger.r134_reference_at')::timestamptz);
        RAISE EXCEPTION 'FAIL: R134 allowed a regular user to read admin stats';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.get_admin_user_stats(current_setting('chronoledger.r134_reference_at')::timestamptz);
        RAISE EXCEPTION 'FAIL: R134 exposed admin stats to anon';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object(
    'sub', current_setting('chronoledger.test_user_id'),
    'role', 'authenticated',
    'app_metadata', jsonb_build_object('role', 'admin')
)::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_before JSONB := current_setting('chronoledger.r134_before')::jsonb;
    v_result JSONB := public.get_admin_user_stats(current_setting('chronoledger.r134_reference_at')::timestamptz);
    v_summary JSONB;
    v_game JSONB;
    v_text TEXT;
BEGIN
    v_summary := v_result -> 'summary';
    IF (v_summary ->> 'total_users')::INTEGER <> (v_before ->> 'total_users')::INTEGER + 2
       OR (v_summary ->> 'new_users_today')::INTEGER <> (v_before ->> 'new_users_today')::INTEGER
       OR (v_summary ->> 'new_users_7d')::INTEGER <> (v_before ->> 'new_users_7d')::INTEGER + 1
       OR (v_summary ->> 'new_users_30d')::INTEGER <> (v_before ->> 'new_users_30d')::INTEGER + 1
       OR (v_summary ->> 'dau')::INTEGER <> (v_before ->> 'dau')::INTEGER
       OR (v_summary ->> 'wau')::INTEGER <> (v_before ->> 'wau')::INTEGER + 1
       OR (v_summary ->> 'mau')::INTEGER <> (v_before ->> 'mau')::INTEGER + 1
       OR (v_summary ->> 'excluded_admins')::INTEGER <> (v_before ->> 'excluded_admins')::INTEGER + 2
       OR (v_summary ->> 'excluded_bots')::INTEGER <> (v_before ->> 'excluded_bots')::INTEGER + 3
       OR (v_summary ->> 'pending_deletions')::INTEGER <> (v_before ->> 'pending_deletions')::INTEGER + 1 THEN
        RAISE EXCEPTION 'FAIL: R134 account classification or KST summary counts are incorrect: %', v_summary;
    END IF;
    IF jsonb_array_length(v_result -> 'daily_signups_30d') <> 30
       OR (SELECT sum((item ->> 'count')::INTEGER) FROM jsonb_array_elements(v_result -> 'daily_signups_30d') item) <> (v_summary ->> 'new_users_30d')::INTEGER THEN
        RAISE EXCEPTION 'FAIL: R134 30-day signup series length or total is incorrect';
    END IF;
    SELECT item INTO v_game FROM jsonb_array_elements(v_result -> 'games_ranking') item
    WHERE item ->> 'game_id' = current_setting('chronoledger.r134_game_id');
    IF v_game IS NULL OR (v_game ->> 'subscriber_count')::INTEGER <> 1 OR (v_game ->> 'character_user_count')::INTEGER <> 1 THEN
        RAISE EXCEPTION 'FAIL: R134 game subscription/owned-character counts are incorrect: %', v_game;
    END IF;
    v_text := v_result::text;
    IF position(current_setting('chronoledger.r134_user_id') IN v_text) > 0
       OR position('r134-user@example.invalid' IN v_text) > 0
       OR position('R134 private nickname' IN v_text) > 0
       OR position('987654321' IN v_text) > 0
       OR v_result ? 'email' OR v_result ? 'nickname' OR v_result ? 'total_asset' THEN
        RAISE EXCEPTION 'FAIL: R134 response contains private identity or financial data';
    END IF;
    IF NOT (SELECT prosecdef AND provolatile = 's' AND proconfig @> ARRAY['search_path=public']
            FROM pg_proc WHERE oid = 'public.get_admin_user_stats(timestamptz)'::regprocedure)
       OR has_function_privilege('anon', 'public.get_admin_user_stats(timestamptz)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.get_admin_user_stats(timestamptz)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R134 function security properties or grants are incorrect';
    END IF;
END $$;
RESET ROLE;

-- R134-REV-001: an admin deleting a catalog character cleans presets without counting as the owner's activity.
INSERT INTO public.game_characters(game_id, name, created_by)
VALUES (:'r134_game_id'::uuid, 'R134 deleted character', current_setting('chronoledger.test_user_id')::uuid)
RETURNING id AS r134_deleted_character_id \gset
INSERT INTO public.user_character_presets(user_id, game_id, title, character_ids, created_at, updated_at)
VALUES (:'r134_cron_user_id'::uuid, :'r134_game_id'::uuid, 'R134 dormant preset', ARRAY[:'r134_deleted_character_id', :'r134_character_id']::uuid[], NOW() - INTERVAL '60 days', NOW() - INTERVAL '60 days')
RETURNING id AS r134_preset_id \gset
SELECT set_config('chronoledger.r134_preset_id', :'r134_preset_id', true);
SELECT set_config('chronoledger.r134_character_id', :'r134_character_id', true);
SELECT set_config('chronoledger.r134_mau_before', public.get_admin_user_stats() -> 'summary' ->> 'mau', true);
DELETE FROM public.game_characters WHERE id = :'r134_deleted_character_id'::uuid;
DO $$
DECLARE
    v_preset public.user_character_presets%ROWTYPE;
BEGIN
    SELECT * INTO v_preset FROM public.user_character_presets WHERE id = current_setting('chronoledger.r134_preset_id')::uuid;
    IF v_preset.character_ids <> ARRAY[current_setting('chronoledger.r134_character_id')::uuid] THEN
        RAISE EXCEPTION 'FAIL: R134 deleted character was not removed from the preset';
    END IF;
    IF v_preset.updated_at <> NOW() - INTERVAL '60 days'
       OR public.get_admin_user_stats() -> 'summary' ->> 'mau' <> current_setting('chronoledger.r134_mau_before') THEN
        RAISE EXCEPTION 'FAIL: R134 admin character deletion counted as user activity';
    END IF;
END $$;
DELETE FROM public.user_character_presets WHERE id = :'r134_preset_id'::uuid;
\echo PASS: R134 admin-only Zero-PII stats, exclusions, KST activity and signup series, game ranking

-- R135: platform recording is RPC-only; direct table access stays closed.
DO $$
DECLARE
    v_result JSONB;
BEGIN
    IF has_table_privilege('anon', 'public.user_client_platforms', 'SELECT')
       OR has_table_privilege('authenticated', 'public.user_client_platforms', 'SELECT')
       OR has_table_privilege('authenticated', 'public.user_client_platforms', 'INSERT')
       OR has_table_privilege('authenticated', 'public.user_client_platforms', 'UPDATE')
       OR has_table_privilege('authenticated', 'public.user_client_platforms', 'DELETE')
       OR has_function_privilege('anon', 'public.record_user_client_platform(character varying,text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R135 direct table or anon RPC access was granted';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_user_client_platforms' AND NOT tgisinternal)
       OR position('public.user_client_platforms' IN pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R135 deletion trigger/purge link is missing';
    END IF;
END $$;

-- Seed relative to the fixed R134 reference time so the admin summary below does not depend on the run date.
INSERT INTO public.user_client_platforms(user_id, client_platform, first_seen_at, last_seen_at)
VALUES (current_setting('chronoledger.r134_user_id')::uuid, 'desktop', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '10 days', current_setting('chronoledger.r134_reference_at')::timestamptz - INTERVAL '1 day');
SELECT set_config('chronoledger.r135_first_seen', (SELECT first_seen_at::text FROM public.user_client_platforms WHERE user_id = current_setting('chronoledger.r134_user_id')::uuid AND client_platform = 'desktop'), true);

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r134_user_id'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r134_user_id'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    PERFORM public.record_user_client_platform('desktop');
    PERFORM pg_sleep(0.002);
    PERFORM public.record_user_client_platform('desktop');
    BEGIN
        PERFORM public.record_user_client_platform('tablet');
        RAISE EXCEPTION 'FAIL: R135 accepted unknown platform';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    PERFORM public.record_user_client_platform('mobile_pwa');
END $$;
RESET ROLE;
DO $$
DECLARE
    v_result JSONB;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.user_client_platforms WHERE user_id = current_setting('chronoledger.r134_user_id')::uuid AND client_platform = 'desktop') THEN
        RAISE EXCEPTION 'FAIL: R135 authenticated RPC did not record platform';
    END IF;
    IF (SELECT first_seen_at FROM public.user_client_platforms WHERE user_id = current_setting('chronoledger.r134_user_id')::uuid AND client_platform = 'desktop') <> current_setting('chronoledger.r135_first_seen')::timestamptz
       OR (SELECT last_seen_at FROM public.user_client_platforms WHERE user_id = current_setting('chronoledger.r134_user_id')::uuid AND client_platform = 'desktop') < NOW() - INTERVAL '1 minute' THEN
        RAISE EXCEPTION 'FAIL: R135 upsert did not preserve first-seen or refresh last-seen';
    END IF;
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r134_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
    SELECT public.get_admin_user_stats(current_setting('chronoledger.r134_reference_at')::timestamptz) INTO v_result;
    IF jsonb_array_length(v_result->'client_platforms') <> 3
       OR (v_result->'summary'->>'tracked_platform_users')::INTEGER < 1
       OR (SELECT count(*) FROM jsonb_array_elements(v_result->'client_platforms')) <> 3 THEN
        RAISE EXCEPTION 'FAIL: R135 platform summary shape or tracked count is wrong';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'client_platforms') p WHERE p->>'platform' = 'desktop' AND (p->>'total_users')::INTEGER >= 1 AND (p->>'active_users_30d')::INTEGER >= 1) THEN
        RAISE EXCEPTION 'FAIL: R135 platform activity was not counted';
    END IF;
END $$;
\echo PASS: R135 platform RPC, direct access denial, upsert and admin summary

SELECT set_config('request.jwt.claim.sub', :'r134_pending_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'r134_pending_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.record_user_client_platform('web');
        RAISE EXCEPTION 'FAIL: R135 allowed a pending-deletion user to record a platform';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R135 pending-deletion RPC denial

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.record_user_client_platform('web');
        RAISE EXCEPTION 'FAIL: R135 anon executed platform RPC';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R135 anonymous RPC denial

-- R137: confirmed-expense metadata can reassign game/pickup links without touching payment data.
DO $$
BEGIN
    IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'update_confirmed_expense_metadata') <> 1
       OR (SELECT pronargs FROM pg_proc WHERE oid = 'public.update_confirmed_expense_metadata(uuid,character varying,character varying,text,date,uuid,uuid,boolean)'::regprocedure) <> 8 THEN
        RAISE EXCEPTION 'FAIL: R137 expected exactly one 8-argument metadata RPC';
    END IF;
    IF has_function_privilege('anon', 'public.update_confirmed_expense_metadata(uuid,character varying,character varying,text,date,uuid,uuid,boolean)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.update_confirmed_expense_metadata(uuid,character varying,character varying,text,date,uuid,uuid,boolean)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R137 RPC grants are incorrect';
    END IF;
END $$;

INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'R137 version','VERSION',CURRENT_DATE - 30,CURRENT_DATE + 30)
RETURNING id AS r137_version_id \gset
INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'R137 pickup','PICKUP',CURRENT_DATE - 10,CURRENT_DATE + 10)
RETURNING id AS r137_pickup_id \gset
INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'other_game_id'::uuid,'R137 other-game pickup','PICKUP',CURRENT_DATE - 10,CURRENT_DATE + 10)
RETURNING id AS r137_other_pickup_id \gset
INSERT INTO public.game_schedules(game_id,title,schedule_type,start_date,end_date)
VALUES (:'test_game_id'::uuid,'R137 broadcast','BROADCAST',CURRENT_DATE - 10,CURRENT_DATE + 10)
RETURNING id AS r137_broadcast_id \gset

INSERT INTO public.expenses(user_id,title,category,status,target_date,original_price,discount_amount,point_discount_amount,used_points,earned_points,final_amount,point_platform,payment_method,deduct_from_asset)
VALUES (:'test_user_id'::uuid,'R137 unlinked confirmed','게임','CONFIRMED',CURRENT_DATE,20000,2000,1000,1000,17,17000,'GOOGLE_PLAY','GOOGLE_PLAY',false)
RETURNING id AS r137_target_id \gset
INSERT INTO public.expenses(user_id,game_id,schedule_id,pickup_schedule_id,title,category,status,target_date,original_price,final_amount)
VALUES (:'test_user_id'::uuid,:'test_game_id'::uuid,:'r137_version_id'::uuid,:'r137_pickup_id'::uuid,'R137 legacy linked','게임','CONFIRMED',CURRENT_DATE,10000,10000)
RETURNING id AS r137_legacy_id \gset
INSERT INTO public.expenses(user_id,game_id,schedule_id,pickup_schedule_id,title,category,status,target_date,original_price,final_amount)
VALUES (:'test_user_id'::uuid,:'test_game_id'::uuid,:'r137_version_id'::uuid,:'r137_pickup_id'::uuid,'R137 category cleanup','게임','CONFIRMED',CURRENT_DATE,10000,10000)
RETURNING id AS r137_cleanup_id \gset
INSERT INTO public.expenses(user_id,game_id,schedule_id,pickup_schedule_id,title,category,status,target_date,original_price,final_amount)
VALUES (:'test_user_id'::uuid,:'test_game_id'::uuid,:'r137_version_id'::uuid,:'r137_pickup_id'::uuid,'R137 legacy category cleanup','게임','CONFIRMED',CURRENT_DATE,10000,10000)
RETURNING id AS r137_legacy_cleanup_id \gset
INSERT INTO public.subscription_templates(user_id,game_id,title,category,cycle_type,billing_day,default_price)
VALUES (:'test_user_id'::uuid,:'test_game_id'::uuid,'R137 fixed game template','게임','VERSION_PASS',NULL,10000)
RETURNING id AS r137_template_id \gset
INSERT INTO public.expenses(user_id,game_id,template_id,title,category,status,target_date,original_price,final_amount)
VALUES (:'test_user_id'::uuid,:'test_game_id'::uuid,:'r137_template_id'::uuid,'R137 template confirmed','게임','CONFIRMED',CURRENT_DATE,10000,10000)
RETURNING id AS r137_template_expense_id \gset

SELECT set_config('chronoledger.r137_version_id', :'r137_version_id', true);
SELECT set_config('chronoledger.r137_pickup_id', :'r137_pickup_id', true);
SELECT set_config('chronoledger.r137_other_pickup_id', :'r137_other_pickup_id', true);
SELECT set_config('chronoledger.r137_broadcast_id', :'r137_broadcast_id', true);
SELECT set_config('chronoledger.r137_target_id', :'r137_target_id', true);
SELECT set_config('chronoledger.r137_legacy_id', :'r137_legacy_id', true);
SELECT set_config('chronoledger.r137_cleanup_id', :'r137_cleanup_id', true);
SELECT set_config('chronoledger.r137_legacy_cleanup_id', :'r137_legacy_cleanup_id', true);
SELECT set_config('chronoledger.r137_template_expense_id', :'r137_template_expense_id', true);
SELECT set_config('chronoledger.r137_test_game_id', :'test_game_id', true);
SELECT set_config('chronoledger.r137_other_game_id', :'other_game_id', true);
SELECT set_config('chronoledger.r137_before', (
    SELECT jsonb_build_object(
        'original_price', e.original_price, 'discount_amount', e.discount_amount,
        'point_discount_amount', e.point_discount_amount, 'used_points', e.used_points,
        'earned_points', e.earned_points, 'final_amount', e.final_amount,
        'payment_method', e.payment_method, 'point_platform', e.point_platform,
        'deduct_from_asset', e.deduct_from_asset,
        'asset', f.total_asset,
        'wallet', (SELECT current_balance FROM public.store_wallets WHERE user_id=e.user_id AND platform='GOOGLE_PLAY'),
        'ledger_count', (SELECT count(*) FROM public.store_point_transactions WHERE user_id=e.user_id)
    )::text
    FROM public.expenses e JOIN public.user_finances f ON f.user_id=e.user_id
    WHERE e.id=:'r137_target_id'::uuid
), true);

SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
-- The legacy 5-argument call remains valid and preserves every link.
SELECT public.update_confirmed_expense_metadata(:'r137_legacy_id'::uuid,'R137 legacy updated','게임',NULL,CURRENT_DATE);
-- Connect an unlinked historical row; matching VERSION is attached automatically.
SELECT public.update_confirmed_expense_metadata(:'r137_target_id'::uuid,'R137 linked','게임',NULL,CURRENT_DATE,:'test_game_id'::uuid,:'r137_pickup_id'::uuid,true);
DO $$
DECLARE v_before JSONB := current_setting('chronoledger.r137_before')::jsonb; v_after JSONB;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_legacy_id')::uuid AND game_id=current_setting('chronoledger.test_game_id')::uuid AND schedule_id=current_setting('chronoledger.r137_version_id')::uuid AND pickup_schedule_id=current_setting('chronoledger.r137_pickup_id')::uuid AND title='R137 legacy updated') THEN
        RAISE EXCEPTION 'FAIL: R137 legacy call did not preserve links';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.expenses e WHERE e.id=current_setting('chronoledger.r137_target_id')::uuid AND e.game_id=current_setting('chronoledger.test_game_id')::uuid AND e.pickup_schedule_id=current_setting('chronoledger.r137_pickup_id')::uuid AND e.schedule_id=(SELECT gs.id FROM public.game_schedules gs WHERE gs.game_id=e.game_id AND gs.schedule_type='VERSION' AND gs.start_date <= e.target_date AND e.target_date <= gs.end_date ORDER BY gs.start_date DESC, gs.id ASC LIMIT 1)) THEN
        RAISE EXCEPTION 'FAIL: R137 game, matching version or pickup link was not saved';
    END IF;
    SELECT jsonb_build_object(
        'original_price', e.original_price, 'discount_amount', e.discount_amount,
        'point_discount_amount', e.point_discount_amount, 'used_points', e.used_points,
        'earned_points', e.earned_points, 'final_amount', e.final_amount,
        'payment_method', e.payment_method, 'point_platform', e.point_platform,
        'deduct_from_asset', e.deduct_from_asset,
        'asset', f.total_asset,
        'wallet', (SELECT current_balance FROM public.store_wallets WHERE user_id=e.user_id AND platform='GOOGLE_PLAY'),
        'ledger_count', (SELECT count(*) FROM public.store_point_transactions WHERE user_id=e.user_id)
    ) INTO v_after FROM public.expenses e JOIN public.user_finances f ON f.user_id=e.user_id WHERE e.id=current_setting('chronoledger.r137_target_id')::uuid;
    IF v_after IS DISTINCT FROM v_before THEN RAISE EXCEPTION 'FAIL: R137 changed financial fields or ledger state'; END IF;
END $$;
SELECT public.update_confirmed_expense_metadata(:'r137_target_id'::uuid,'R137 pickup cleared','게임',NULL,CURRENT_DATE,:'test_game_id'::uuid,NULL,true);
SELECT public.update_confirmed_expense_metadata(:'r137_target_id'::uuid,'R137 all links cleared','게임',NULL,CURRENT_DATE,NULL,NULL,true);
SELECT public.update_confirmed_expense_metadata(:'r137_cleanup_id'::uuid,'R137 category changed','식비',NULL,CURRENT_DATE,NULL,NULL,true);
SELECT public.update_confirmed_expense_metadata(:'r137_legacy_cleanup_id'::uuid,'R137 legacy category changed','식비',NULL,CURRENT_DATE);
-- Template rows may link a pickup within the fixed game; a non-game category preserves game/version and clears pickup.
SELECT public.update_confirmed_expense_metadata(:'r137_template_expense_id'::uuid,'R137 template pickup','게임',NULL,CURRENT_DATE,:'test_game_id'::uuid,:'r137_pickup_id'::uuid,true);
-- A same-game pickup link remains editable on template rows, and schedule_id stays fixed.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_template_expense_id')::uuid AND game_id=current_setting('chronoledger.test_game_id')::uuid AND schedule_id IS NULL AND pickup_schedule_id=current_setting('chronoledger.r137_pickup_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R137 template pickup edit should preserve game and schedule links';
    END IF;
END $$;
SELECT public.update_confirmed_expense_metadata(:'r137_template_expense_id'::uuid,'R137 template non-game','정기 구독',NULL,CURRENT_DATE,:'test_game_id'::uuid,NULL,true);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_target_id')::uuid AND game_id IS NULL AND schedule_id IS NULL AND pickup_schedule_id IS NULL)
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_cleanup_id')::uuid AND category='식비' AND game_id IS NULL AND schedule_id IS NULL AND pickup_schedule_id IS NULL)
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_legacy_cleanup_id')::uuid AND category='식비' AND game_id IS NULL AND schedule_id IS NULL AND pickup_schedule_id IS NULL)
       OR NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_template_expense_id')::uuid AND category='정기 구독' AND game_id=current_setting('chronoledger.test_game_id')::uuid AND schedule_id IS NULL AND pickup_schedule_id IS NULL) THEN
        RAISE EXCEPTION 'FAIL: R137 link clearing, legacy non-game cleanup, or template non-game behavior failed';
    END IF;
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(current_setting('chronoledger.r137_target_id')::uuid,'R137 invalid pickup','게임',NULL,CURRENT_DATE,current_setting('chronoledger.test_game_id')::uuid,current_setting('chronoledger.r137_other_pickup_id')::uuid,true);
        RAISE EXCEPTION 'FAIL: R137 accepted a pickup from another game';
    EXCEPTION WHEN check_violation THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(current_setting('chronoledger.r137_target_id')::uuid,'R137 non-pickup schedule','게임',NULL,CURRENT_DATE,current_setting('chronoledger.test_game_id')::uuid,current_setting('chronoledger.r137_broadcast_id')::uuid,true);
        RAISE EXCEPTION 'FAIL: R137 accepted a non-PICKUP schedule';
    EXCEPTION WHEN check_violation THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(current_setting('chronoledger.r137_target_id')::uuid,'R137 pickup without game','게임',NULL,CURRENT_DATE,NULL,current_setting('chronoledger.r137_pickup_id')::uuid,true);
        RAISE EXCEPTION 'FAIL: R137 accepted a pickup without a game';
    EXCEPTION WHEN check_violation THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(current_setting('chronoledger.r137_target_id')::uuid,'R137 non-game with link','식비',NULL,CURRENT_DATE,current_setting('chronoledger.test_game_id')::uuid,NULL,true);
        RAISE EXCEPTION 'FAIL: R137 accepted game links for a non-game category';
    EXCEPTION WHEN check_violation THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(current_setting('chronoledger.r137_template_expense_id')::uuid,'R137 template game change','게임',NULL,CURRENT_DATE,current_setting('chronoledger.other_game_id')::uuid,NULL,true);
        RAISE EXCEPTION 'FAIL: R137 allowed a template game change';
    EXCEPTION WHEN check_violation THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
-- Simulate a template game change after confirmation; metadata-only legacy/new calls must not fire UPDATE OF link validation.
UPDATE public.subscription_templates SET game_id=:'other_game_id'::uuid WHERE id=:'r137_template_id'::uuid;
SET LOCAL ROLE authenticated;
SELECT public.update_confirmed_expense_metadata(:'r137_template_expense_id'::uuid,'R137 stale template legacy edit','정기 구독',NULL,CURRENT_DATE);
SELECT public.update_confirmed_expense_metadata(:'r137_template_expense_id'::uuid,'R137 stale template new edit','정기 구독',NULL,CURRENT_DATE,:'test_game_id'::uuid,NULL,true);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id=current_setting('chronoledger.r137_template_expense_id')::uuid AND title='R137 stale template new edit' AND game_id=current_setting('chronoledger.test_game_id')::uuid AND schedule_id IS NULL AND pickup_schedule_id IS NULL) THEN
        RAISE EXCEPTION 'FAIL: R137 metadata-only edits should work after template game changes';
    END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.update_confirmed_expense_metadata(gen_random_uuid(),'R137 anon','게임',NULL,CURRENT_DATE,NULL,NULL,true);
        RAISE EXCEPTION 'FAIL: R137 anon executed the RPC';
    EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
\echo PASS: R137 single-signature RPC, legacy compatibility, link validation, cleanup, template pickup/category behavior, stale-template metadata compatibility, ledger invariance and grants

-- R139: anonymous KST guest visits, abuse guards, login cleanup, retention and admin ratios.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_admin UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_user, 'authenticated', 'authenticated', 'r139-user-' || replace(v_user::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_admin, 'authenticated', 'authenticated', 'r139-admin-' || replace(v_admin::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{}'::jsonb);
    PERFORM set_config('chronoledger.r139_user', v_user::text, true);
    PERFORM set_config('chronoledger.r139_admin', v_admin::text, true);
    PERFORM set_config('chronoledger.r139_token', gen_random_uuid()::text, true);
    PERFORM set_config('chronoledger.r139_reference_at', (((NOW() AT TIME ZONE 'Asia/Seoul')::date::timestamp + TIME '12:00') AT TIME ZONE 'Asia/Seoul')::text, true);
END $$;

DO $$
BEGIN
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.guest_client_visits'::regclass)
       OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.guest_visit_daily_rate_limits'::regclass)
       OR has_table_privilege('anon', 'public.guest_client_visits', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('authenticated', 'public.guest_client_visits', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('service_role', 'public.guest_client_visits', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('anon', 'public.guest_visit_daily_rate_limits', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('authenticated', 'public.guest_visit_daily_rate_limits', 'SELECT,INSERT,UPDATE,DELETE') THEN
        RAISE EXCEPTION 'FAIL: R139 guest tables are directly accessible or RLS is disabled';
    END IF;
    IF (SELECT count(*) FROM pg_proc WHERE oid IN (
        'public.record_user_client_platform(character varying,text)'::regprocedure
    ) AND pronargs = 2 AND pronargdefaults = 1) <> 1
       OR to_regprocedure('public.record_user_client_platform(character varying)') IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R139 expected one defaulted two-argument platform RPC';
    END IF;
    IF NOT (SELECT prosecdef AND proconfig @> ARRAY['search_path=public'] FROM pg_proc WHERE oid = 'public.record_guest_client_visit(text,character varying)'::regprocedure)
       OR EXISTS (SELECT 1 FROM pg_proc p, LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
                  WHERE p.oid = 'public.record_guest_client_visit(text,character varying)'::regprocedure
                    AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE')
       OR NOT has_function_privilege('anon', 'public.record_guest_client_visit(text,character varying)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.record_guest_client_visit(text,character varying)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.purge_expired_guest_visits(integer)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.purge_expired_guest_visits(integer)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.purge_expired_guest_visits(integer)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R139 guest RPC security properties or grants are incorrect';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-guest-visits-cleanup' AND schedule = '15 19 * * *'
                   AND command = 'SELECT public.purge_expired_guest_visits(90);') THEN
        RAISE EXCEPTION 'FAIL: R139 daily guest cleanup cron job missing or incorrect';
    END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SELECT set_config('request.headers', '{"user-agent":"Mozilla/5.0","cf-connecting-ip":"198.51.100.139"}', true);
SET LOCAL ROLE anon;
DO $$
DECLARE
    v_token UUID := current_setting('chronoledger.r139_token')::uuid;
    v_new_token UUID;
    v_index INTEGER;
BEGIN
    IF NOT public.record_guest_client_visit(v_token::text, 'web')
       OR NOT public.record_guest_client_visit(v_token::text, 'desktop') THEN
        RAISE EXCEPTION 'FAIL: R139 did not record valid guest platforms';
    END IF;
    FOR v_index IN 1..18 LOOP
        v_new_token := gen_random_uuid();
        IF NOT public.record_guest_client_visit(v_new_token::text, 'web') THEN
            RAISE EXCEPTION 'FAIL: R139 rejected an IP before the 20-device daily limit';
        END IF;
    END LOOP;
    IF public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 accepted the 21st new device from one IP';
    END IF;
    IF NOT public.record_guest_client_visit(v_token::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 rate-limited a returning device';
    END IF;
    BEGIN
        PERFORM public.record_guest_client_visit('not-a-v4-uuid', 'web');
        RAISE EXCEPTION 'FAIL: R139 accepted malformed visitor token';
    EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
    END;
    BEGIN
        PERFORM public.record_guest_client_visit(gen_random_uuid()::text, 'unknown');
        RAISE EXCEPTION 'FAIL: R139 accepted invalid platform';
    EXCEPTION WHEN SQLSTATE '23514' THEN NULL;
    END;
END $$;
RESET ROLE;
DO $$
BEGIN
    IF (SELECT count(*) FROM public.guest_client_visits) <> 20
       OR (SELECT new_visit_count FROM public.guest_visit_daily_rate_limits
           WHERE kst_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date) <> 20
       OR NOT EXISTS (SELECT 1 FROM public.guest_client_visits WHERE visitor_hash = encode(sha256(convert_to('chronoledger-guest-v1:' || current_setting('chronoledger.r139_token'), 'UTF8')), 'hex') AND client_platform = 'desktop') THEN
        RAISE EXCEPTION 'FAIL: R139 guest dedupe, hash storage or IP rate bucket is incorrect';
    END IF;
END $$;

SELECT set_config('request.headers', '{"user-agent":"Googlebot/2.1","cf-connecting-ip":"198.51.100.140"}', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    IF public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 accepted a bot user-agent';
    END IF;
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r139_user'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r139_user'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_token TEXT := current_setting('chronoledger.r139_token');
BEGIN
    IF public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 counted an authenticated session as guest';
    END IF;
    PERFORM public.record_user_client_platform('web');
    PERFORM public.record_user_client_platform('desktop', v_token);
END $$;
RESET ROLE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.guest_client_visits
               WHERE visitor_hash = encode(sha256(convert_to('chronoledger-guest-v1:' || current_setting('chronoledger.r139_token'), 'UTF8')), 'hex'))
       OR (SELECT count(*) FROM public.user_client_platforms WHERE user_id = current_setting('chronoledger.r139_user')::uuid) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R139 login transition did not erase the anonymous token records or preserve platform upserts';
    END IF;
END $$;

DELETE FROM public.guest_client_visits;
INSERT INTO public.guest_client_visits(visitor_hash, client_platform, first_seen_at, last_seen_at)
SELECT encode(sha256(convert_to('r139-global-' || visit_no::text, 'UTF8')), 'hex'), 'web', NOW(), NOW()
FROM generate_series(1, 5000) AS visit_no;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SELECT set_config('request.headers', '{"user-agent":"Mozilla/5.0","cf-connecting-ip":"198.51.100.141"}', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    IF public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 global daily circuit breaker accepted visit 5001';
    END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
    IF (SELECT count(*) FROM public.guest_client_visits WHERE (first_seen_at AT TIME ZONE 'Asia/Seoul')::date = (NOW() AT TIME ZONE 'Asia/Seoul')::date) <> 5000
       OR EXISTS (SELECT 1 FROM public.guest_visit_daily_rate_limits
                  WHERE kst_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date
                    AND ip_day_hash = encode(sha256(convert_to((NOW() AT TIME ZONE 'Asia/Seoul')::date::text || ':guest-rl:198.51.100.141', 'UTF8')), 'hex')) THEN
        RAISE EXCEPTION 'FAIL: R139 global circuit breaker mutated guest rows or IP rate bucket';
    END IF;
END $$;
-- R139-REV-002: the cap covers [KST midnight, next KST midnight): yesterday's last moment and tomorrow are not counted.
DO $$
DECLARE
    v_day_start TIMESTAMPTZ := (NOW() AT TIME ZONE 'Asia/Seoul')::date::timestamp AT TIME ZONE 'Asia/Seoul';
BEGIN
    UPDATE public.guest_client_visits SET first_seen_at = v_day_start;
    UPDATE public.guest_client_visits SET first_seen_at = v_day_start - INTERVAL '1 microsecond'
    WHERE visitor_hash = encode(sha256(convert_to('r139-global-1', 'UTF8')), 'hex');
    UPDATE public.guest_client_visits SET first_seen_at = v_day_start + INTERVAL '1 day', last_seen_at = v_day_start + INTERVAL '1 day'
    WHERE visitor_hash = encode(sha256(convert_to('r139-global-2', 'UTF8')), 'hex');
    IF to_regclass('public.idx_guest_client_visits_first_seen_at') IS NULL THEN
        RAISE EXCEPTION 'FAIL: R139 first_seen_at index for the daily cap is missing';
    END IF;
END $$;
SET LOCAL ROLE anon;
DO $$
BEGIN
    IF NOT public.record_guest_client_visit(gen_random_uuid()::text, 'web')
       OR NOT public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 daily cap counted visits outside the KST day';
    END IF;
    IF public.record_guest_client_visit(gen_random_uuid()::text, 'web') THEN
        RAISE EXCEPTION 'FAIL: R139 daily cap ignored visits at KST midnight';
    END IF;
END $$;
RESET ROLE;
DELETE FROM public.guest_client_visits;

SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r139_admin'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r139_admin'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
DELETE FROM public.guest_client_visits
WHERE visitor_hash NOT IN (repeat('a', 64), repeat('b', 64), repeat('c', 64));
INSERT INTO public.guest_client_visits(visitor_hash, client_platform, first_seen_at, last_seen_at)
VALUES
    (repeat('a', 64), 'web', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '30 days', current_setting('chronoledger.r139_reference_at')::timestamptz),
    (repeat('a', 64), 'desktop', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '2 days', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '2 days'),
    (repeat('b', 64), 'desktop', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '8 days', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '8 days'),
    (repeat('c', 64), 'mobile_pwa', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '91 days', current_setting('chronoledger.r139_reference_at')::timestamptz - interval '91 days');
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_result JSONB;
    v_guest JSONB;
BEGIN
    v_result := public.get_admin_user_stats(current_setting('chronoledger.r139_reference_at')::timestamptz);
    v_guest := v_result -> 'guest_stats';
    IF v_guest ->> 'dau' <> '1' OR v_guest ->> 'wau' <> '1' OR v_guest ->> 'mau' <> '2' OR v_guest ->> 'tracked_guests_90d' <> '2' THEN
        RAISE EXCEPTION 'FAIL: R139 guest distinct/KST window stats are incorrect: %', v_guest;
    END IF;
    IF jsonb_array_length(v_guest -> 'platforms_30d') <> 3
       OR v_guest #>> '{platforms_30d,0,platform}' <> 'web'
       OR v_guest #>> '{platforms_30d,0,active_guests_30d}' <> '1'
       OR v_guest #>> '{platforms_30d,0,total_guests_90d}' <> '1'
       OR v_guest #>> '{platforms_30d,1,active_guests_30d}' <> '2'
       OR v_guest #>> '{platforms_30d,1,total_guests_90d}' <> '2'
       OR v_guest #>> '{platforms_30d,2,active_guests_30d}' <> '0'
       OR v_guest #>> '{platforms_30d,2,total_guests_90d}' <> '0' THEN
        RAISE EXCEPTION 'FAIL: R139 per-platform summary or fixed ordering is incorrect: %', v_guest -> 'platforms_30d';
    END IF;
    IF NOT (v_result ? 'summary') OR NOT (v_result ? 'client_platforms') OR NOT (v_result ? 'games_ranking') THEN
        RAISE EXCEPTION 'FAIL: R139 changed existing admin stats response keys';
    END IF;
END $$;
RESET ROLE;

DELETE FROM public.guest_client_visits
WHERE visitor_hash IN (repeat('a', 64), repeat('b', 64), repeat('c', 64));
INSERT INTO public.guest_client_visits(visitor_hash, client_platform, first_seen_at, last_seen_at)
VALUES
    (repeat('d', 64), 'web', NOW() - interval '91 days', NOW() - interval '91 days'),
    (repeat('e', 64), 'web', NOW() - interval '89 days', NOW() - interval '89 days');
INSERT INTO public.guest_visit_daily_rate_limits(kst_date, ip_day_hash, new_visit_count)
VALUES
    ((NOW() AT TIME ZONE 'Asia/Seoul')::date - 1, repeat('1', 64), 1),
    ((NOW() AT TIME ZONE 'Asia/Seoul')::date, repeat('2', 64), 1);
DO $$
DECLARE
    v_deleted INTEGER;
BEGIN
    v_deleted := public.purge_expired_guest_visits(90);
    IF v_deleted <> 1
       OR EXISTS (SELECT 1 FROM public.guest_client_visits WHERE visitor_hash = repeat('d', 64))
       OR NOT EXISTS (SELECT 1 FROM public.guest_client_visits WHERE visitor_hash = repeat('e', 64))
       OR EXISTS (SELECT 1 FROM public.guest_visit_daily_rate_limits WHERE kst_date < (NOW() AT TIME ZONE 'Asia/Seoul')::date)
       OR NOT EXISTS (SELECT 1 FROM public.guest_visit_daily_rate_limits WHERE kst_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date) THEN
        RAISE EXCEPTION 'FAIL: R139 retention purge removed or retained the wrong rows';
    END IF;
    BEGIN
        PERFORM public.purge_expired_guest_visits(0);
        RAISE EXCEPTION 'FAIL: R139 purge accepted invalid retention';
    EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
    END;
END $$;
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.purge_expired_guest_visits(90);
        RAISE EXCEPTION 'FAIL: R139 anon executed guest purge';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.purge_expired_guest_visits(90);
        RAISE EXCEPTION 'FAIL: R139 authenticated executed guest purge';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R139 Zero-PII guest tracking, bot/auth/IP guards, login cleanup, 90-day purge, cron, admin stats and grants

-- R142: account deletion moves Storage cleanup to the Edge Function and keeps DB purge fail-closed.
DO $$
DECLARE
    v_purge TEXT := pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure);
    v_name TEXT;
BEGIN
    IF position('DELETE FROM storage.objects' IN upper(v_purge)) > 0 THEN
        RAISE EXCEPTION 'FAIL: R142 purge still deletes storage.objects directly';
    END IF;
    FOREACH v_name IN ARRAY ARRAY[
        'public.push_subscriptions', 'public.user_client_platforms', 'public.notification_settings',
        'public.notifications', 'public.feedback_requests', 'public.schedule_requests', 'public.game_requests',
        'public.store_point_transactions', 'public.user_expense_presets', 'public.expenses', 'public.incomes',
        'public.subscription_templates', 'public.personal_memos', 'public.user_favorite_schedules',
        'public.user_character_presets', 'public.user_characters', 'public.character_requests',
        'public.user_games', 'public.monthly_budgets', 'public.store_wallets', 'public.user_finances',
        'public.user_usage_daily'
    ] LOOP
        IF position('DELETE FROM ' || v_name IN v_purge) = 0 THEN
            RAISE EXCEPTION 'FAIL: R142 purge table list is missing %', v_name;
        END IF;
    END LOOP;
    IF NOT (SELECT prosecdef AND proconfig @> ARRAY['search_path=public, auth, storage']
            FROM pg_proc WHERE oid = 'public.purge_expired_account_deletion_requests(integer)'::regprocedure) THEN
        RAISE EXCEPTION 'FAIL: R142 purge definer/search_path changed';
    END IF;
    IF has_table_privilege('anon','public.account_deletion_webhook_config','SELECT')
       OR has_table_privilege('authenticated','public.account_deletion_webhook_config','SELECT')
       OR has_table_privilege('service_role','public.account_deletion_webhook_config','SELECT')
       OR has_table_privilege('anon','public.account_deletion_webhook_config','INSERT')
       OR has_table_privilege('authenticated','public.account_deletion_webhook_config','INSERT')
       OR has_table_privilege('service_role','public.account_deletion_webhook_config','INSERT')
       OR has_table_privilege('anon','public.account_deletion_webhook_config','UPDATE')
       OR has_table_privilege('authenticated','public.account_deletion_webhook_config','UPDATE')
       OR has_table_privilege('service_role','public.account_deletion_webhook_config','UPDATE')
       OR has_table_privilege('anon','public.account_deletion_webhook_config','DELETE')
       OR has_table_privilege('authenticated','public.account_deletion_webhook_config','DELETE')
       OR has_table_privilege('service_role','public.account_deletion_webhook_config','DELETE')
       OR has_function_privilege('anon','public.set_account_deletion_webhook_config(text,text)','EXECUTE')
       OR has_function_privilege('authenticated','public.set_account_deletion_webhook_config(text,text)','EXECUTE')
       OR has_function_privilege('service_role','public.set_account_deletion_webhook_config(text,text)','EXECUTE')
       OR has_function_privilege('anon','public.invoke_account_deletion_webhook()','EXECUTE')
       OR has_function_privilege('service_role','public.invoke_account_deletion_webhook()','EXECUTE')
       OR has_function_privilege('authenticated','public.invoke_account_deletion_webhook()','EXECUTE')
       OR has_function_privilege('anon','public.dispatch_due_account_deletions()','EXECUTE')
       OR has_function_privilege('authenticated','public.dispatch_due_account_deletions()','EXECUTE')
       OR has_function_privilege('anon','public.claim_account_deletion_requests(integer)','EXECUTE')
       OR has_function_privilege('authenticated','public.claim_account_deletion_requests(integer)','EXECUTE')
       OR has_function_privilege('anon','public.mark_account_deletion_storage_completed(uuid)','EXECUTE')
       OR has_function_privilege('authenticated','public.mark_account_deletion_storage_completed(uuid)','EXECUTE')
       OR has_function_privilege('anon','public.fail_account_deletion_request(uuid,character varying,boolean)','EXECUTE')
       OR has_function_privilege('authenticated','public.fail_account_deletion_request(uuid,character varying,boolean)','EXECUTE')
       OR has_function_privilege('anon','public.purge_expired_account_deletion_requests(integer)','EXECUTE')
       OR has_function_privilege('authenticated','public.purge_expired_account_deletion_requests(integer)','EXECUTE')
       OR NOT has_function_privilege('service_role','public.dispatch_due_account_deletions()','EXECUTE')
       OR NOT has_function_privilege('service_role','public.claim_account_deletion_requests(integer)','EXECUTE')
       OR NOT has_function_privilege('service_role','public.mark_account_deletion_storage_completed(uuid)','EXECUTE')
       OR NOT has_function_privilege('service_role','public.fail_account_deletion_request(uuid,character varying,boolean)','EXECUTE')
       OR NOT has_function_privilege('service_role','public.purge_expired_account_deletion_requests(integer)','EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R142 webhook config or worker RPC privilege boundary changed';
    END IF;
    IF position('storage_completed_at IS NOT NULL' IN v_purge) = 0
       OR position('FOR UPDATE SKIP LOCKED' IN v_purge) = 0
       OR position('EXCEPTION WHEN OTHERS' IN v_purge) = 0 THEN
        RAISE EXCEPTION 'FAIL: R142 purge lacks storage proof, claim locking, or per-row savepoint';
    END IF;
END $$;

DO $$
BEGIN
    BEGIN
        PERFORM public.set_account_deletion_webhook_config('http://example.invalid/hook', repeat('x', 32));
        RAISE EXCEPTION 'FAIL: R142 accepted an insecure webhook URL';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_account_deletion_webhook_config('https://example.invalid/hook', repeat('x', 31));
        RAISE EXCEPTION 'FAIL: R142 accepted a short webhook secret';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
SELECT public.set_account_deletion_webhook_config('https://example.invalid/purge-account-deletions', repeat('x', 32));
SELECT public.set_account_deletion_webhook_config('https://example.invalid/purge-account-deletions', NULL);
DO $$
BEGIN
    IF (SELECT count(*) FROM public.account_deletion_webhook_config) <> 1
       OR (SELECT secret FROM public.account_deletion_webhook_config WHERE id = true) IS NOT NULL
       OR NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname='chronoledger-account-purge' AND schedule='*/5 * * * *' AND command='SELECT public.dispatch_due_account_deletions();') THEN
        RAISE EXCEPTION 'FAIL: R142 webhook singleton or cron command is not configured';
    END IF;
END $$;

SELECT set_config('chronoledger.r142_file_user_id', current_setting('chronoledger.test_user_id'), true);
SELECT gen_random_uuid() AS r142_clean_user_id \gset
SELECT set_config('chronoledger.r142_clean_user_id', :'r142_clean_user_id', true);
INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
VALUES (current_setting('chronoledger.r142_clean_user_id')::uuid, 'authenticated', 'authenticated',
        'codex-r142-clean-' || replace(current_setting('chronoledger.r142_clean_user_id'), '-', '') || '@example.invalid',
        '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
-- Isolate the rows below from pending-deletion fixtures exercised by earlier tests.
UPDATE public.account_deletion_requests
SET locked_until = NOW() + INTERVAL '1 hour'
WHERE status NOT IN ('COMPLETED', 'MANUAL_REVIEW');
INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status, attempt_count, retry_after, locked_until)
VALUES (current_setting('chronoledger.r142_file_user_id')::uuid, repeat('a',64), 'STORAGE_CLEANUP', 0, NOW(), NULL)
ON CONFLICT (user_id) DO UPDATE SET status='STORAGE_CLEANUP', attempt_count=0, retry_after=NOW(), locked_until=NULL, storage_completed_at=NULL, last_error_code=NULL;
INSERT INTO storage.objects(bucket_id, name, owner, owner_id, metadata)
VALUES ('user-icons', current_setting('chronoledger.r142_file_user_id') || '/profile.webp', current_setting('chronoledger.r142_file_user_id')::uuid, current_setting('chronoledger.r142_file_user_id'), '{"mimetype":"image/webp","size":1}'::jsonb);

SET LOCAL ROLE service_role;
DO $$
DECLARE
    v_result BOOLEAN;
BEGIN
    BEGIN
        PERFORM public.mark_account_deletion_storage_completed((SELECT id FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid));
        RAISE EXCEPTION 'FAIL: R142 marked storage complete with an object still present';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'STORAGE_NOT_EMPTY' THEN RAISE; END IF;
    END;
    UPDATE public.account_deletion_requests
    SET status='DATA_CLEANUP', storage_completed_at=NOW(), retry_after=NOW(), locked_until=NULL
    WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid;
    IF public.purge_expired_account_deletion_requests(10) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R142 purged a user with a remaining Storage object';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND status='PENDING' AND storage_completed_at IS NULL AND last_error_code='STORAGE_NOT_EMPTY') THEN
        RAISE EXCEPTION 'FAIL: R142 Storage mismatch was not reset and backed off';
    END IF;

    UPDATE public.account_deletion_requests SET retry_after=NOW(), locked_until=NULL
    WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid;
    PERFORM public.claim_account_deletion_requests(1);
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND status='STORAGE_CLEANUP' AND attempt_count=2 AND locked_until > NOW()) THEN
        RAISE EXCEPTION 'FAIL: R142 claim did not persist attempt and lease';
    END IF;
    IF public.fail_account_deletion_request((SELECT id FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid), 'bad key!', true) <> 'PENDING' THEN
        RAISE EXCEPTION 'FAIL: R142 failure did not return to pending';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND attempt_count=2 AND last_error_code='BAD_KEY_' AND retry_after BETWEEN NOW()+INTERVAL '1 minute' AND NOW()+INTERVAL '2 minutes' AND locked_until IS NULL) THEN
        RAISE EXCEPTION 'FAIL: R142 error sanitization or exponential backoff failed';
    END IF;

    UPDATE public.account_deletion_requests SET attempt_count=9, retry_after=NOW(), locked_until=NULL
    WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid;
    PERFORM public.claim_account_deletion_requests(1);
    IF public.fail_account_deletion_request((SELECT id FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid), 'last failure') <> 'MANUAL_REVIEW' THEN
        RAISE EXCEPTION 'FAIL: R142 tenth failure did not enter MANUAL_REVIEW';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND attempt_count=10 AND status='MANUAL_REVIEW' AND locked_until IS NULL AND public.account_deletion_is_pending(user_id)) THEN
        RAISE EXCEPTION 'FAIL: R142 MANUAL_REVIEW limit or pending-data block failed';
    END IF;

    UPDATE public.account_deletion_requests SET attempt_count=10, locked_until=NULL, retry_after=NOW(), status='DATA_CLEANUP'
    WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid;
    IF public.dispatch_due_account_deletions() <> 0 THEN
        RAISE EXCEPTION 'FAIL: R142 dispatched a request at the attempt limit';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND status='MANUAL_REVIEW' AND last_error_code='LAST_FAILURE') THEN
        RAISE EXCEPTION 'FAIL: R142 dispatch did not close exhausted request';
    END IF;
END $$;
RESET ROLE;

SELECT set_config('chronoledger.r142_prior_hash', (SELECT status_token_hash FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid), true);
SELECT email AS r142_user_email FROM auth.users WHERE id=current_setting('chronoledger.r142_file_user_id')::uuid \gset
UPDATE public.account_deletion_requests
SET status='MANUAL_REVIEW', attempt_count=10, retry_after=NOW()+INTERVAL '1 hour', locked_until=NOW()+INTERVAL '5 minutes'
WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid;
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r142_file_user_id'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r142_file_user_id'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT set_config('chronoledger.r142_new_token', public.request_account_deletion(:'r142_user_email'), true);
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_file_user_id')::uuid AND status='MANUAL_REVIEW' AND attempt_count=10 AND retry_after > NOW()+INTERVAL '50 minutes' AND locked_until > NOW() AND status_token_hash <> current_setting('chronoledger.r142_prior_hash'))
       OR current_setting('chronoledger.r142_new_token') = '' THEN
        RAISE EXCEPTION 'FAIL: R142 duplicate request reset workflow state or failed to refresh token';
    END IF;
END $$;

INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status, attempt_count, retry_after, locked_until)
VALUES (current_setting('chronoledger.r142_clean_user_id')::uuid, repeat('b',64), 'PENDING', 0, NOW(), NULL)
ON CONFLICT (user_id) DO UPDATE SET status='PENDING', attempt_count=0, retry_after=NOW(), locked_until=NULL, storage_completed_at=NULL, last_error_code=NULL;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
DECLARE
    v_request_id UUID;
BEGIN
    PERFORM public.claim_account_deletion_requests(1);
    SELECT id INTO v_request_id FROM public.account_deletion_requests WHERE user_id=current_setting('chronoledger.r142_clean_user_id')::uuid;
    IF NOT public.mark_account_deletion_storage_completed(v_request_id) THEN
        RAISE EXCEPTION 'FAIL: R142 clean storage verification returned false';
    END IF;
    IF public.purge_expired_account_deletion_requests(10) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R142 clean account did not purge';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.account_deletion_requests WHERE id=v_request_id AND status='COMPLETED' AND user_id IS NULL AND storage_completed_at IS NOT NULL AND data_completed_at IS NOT NULL AND locked_until IS NULL) THEN
        RAISE EXCEPTION 'FAIL: R142 clean Storage path did not atomically complete account purge';
    END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users WHERE id=current_setting('chronoledger.r142_clean_user_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R142 clean Storage path left auth.users behind';
    END IF;
END $$;
\echo PASS: R142 Storage API-only deletion, privilege boundary, webhook validation, cron dispatch, verified empty storage, atomic purge, retries and duplicate request guard


-- R146: usage analytics tables are RPC-only; allowlist, matrix, caps, opt-out, retention and admin aggregation.
DO $$
DECLARE
    v_u1 UUID := gen_random_uuid();
    v_u2 UUID := gen_random_uuid();
    v_u3 UUID := gen_random_uuid();
    v_opt UUID := gen_random_uuid();
    v_admin UUID := gen_random_uuid();
    v_bot UUID := gen_random_uuid();
    v_pending UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    VALUES
        (v_u1, 'authenticated', 'authenticated', 'r146-u1-' || replace(v_u1::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_u2, 'authenticated', 'authenticated', 'r146-u2-' || replace(v_u2::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_u3, 'authenticated', 'authenticated', 'r146-u3-' || replace(v_u3::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_opt, 'authenticated', 'authenticated', 'r146-opt-' || replace(v_opt::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_admin, 'authenticated', 'authenticated', 'r146-admin-' || replace(v_admin::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{}'::jsonb),
        (v_bot, 'authenticated', 'authenticated', 'r146-bot-' || replace(v_bot::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"],"is_simulation_bot":"true"}'::jsonb, '{}'::jsonb),
        (v_pending, 'authenticated', 'authenticated', 'r146-pending-' || replace(v_pending::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);
    PERFORM set_config('chronoledger.r146_u1', v_u1::text, true);
    PERFORM set_config('chronoledger.r146_u2', v_u2::text, true);
    PERFORM set_config('chronoledger.r146_u3', v_u3::text, true);
    PERFORM set_config('chronoledger.r146_opt', v_opt::text, true);
    PERFORM set_config('chronoledger.r146_admin', v_admin::text, true);
    PERFORM set_config('chronoledger.r146_bot', v_bot::text, true);
    PERFORM set_config('chronoledger.r146_pending', v_pending::text, true);
    PERFORM set_config('chronoledger.r146_today', ((NOW() AT TIME ZONE 'Asia/Seoul')::date)::text, true);

    -- Test-only allowlist keys keep the key-level assertions independent of production seed data.
    INSERT INTO public.usage_event_keys (target_key, label, is_active) VALUES
        ('screen:r146t', 'R146 테스트 화면', true),
        ('screen:r146t_cap', 'R146 테스트 상한 화면', true),
        ('tab:r146t.one', 'R146 테스트 탭 1', true),
        ('tab:r146t.two', 'R146 테스트 탭 2', true),
        ('btn:r146t.alpha', 'R146 테스트 버튼 A', true),
        ('btn:r146t.beta', 'R146 테스트 버튼 B', true),
        ('btn:r146t.cap', 'R146 테스트 상한 버튼', true),
        ('btn:r146t.unused', 'R146 테스트 미사용 버튼', true),
        ('btn:r146t.inactive', 'R146 테스트 비활성 버튼', false);
END $$;

-- 146-1 / 146-5 / 146-6: privileges, RLS, guards, purge link and cron.
DO $$
DECLARE
    v_role TEXT;
    v_table TEXT;
    v_priv TEXT;
BEGIN
    FOREACH v_table IN ARRAY ARRAY['public.usage_event_keys', 'public.user_usage_daily'] LOOP
        IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = v_table::regclass) THEN
            RAISE EXCEPTION 'FAIL: R146 RLS disabled on %', v_table;
        END IF;
        FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
            FOREACH v_priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
                IF has_table_privilege(v_role, v_table, v_priv) THEN
                    RAISE EXCEPTION 'FAIL: R146 % has direct % on %', v_role, v_priv, v_table;
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;
    IF has_function_privilege('anon', 'public.record_usage_events(character varying,jsonb)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.record_usage_events(character varying,jsonb)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.set_usage_analytics_opt_out(boolean)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.set_usage_analytics_opt_out(boolean)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.get_admin_usage_stats(integer,timestamp with time zone)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.get_admin_usage_stats(integer,timestamp with time zone)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.purge_expired_usage(integer)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.purge_expired_usage(integer)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.purge_expired_usage(integer)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R146 RPC grants are incorrect';
    END IF;
    IF EXISTS (
        SELECT 1 FROM pg_proc
        WHERE oid IN ('public.record_usage_events(character varying,jsonb)'::regprocedure,
                      'public.set_usage_analytics_opt_out(boolean)'::regprocedure,
                      'public.purge_expired_usage(integer)'::regprocedure,
                      'public.get_admin_usage_stats(integer,timestamp with time zone)'::regprocedure)
          AND NOT (prosecdef AND proconfig @> ARRAY['search_path=public'])
    ) THEN
        RAISE EXCEPTION 'FAIL: R146 RPCs must be SECURITY DEFINER with search_path=public';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_usage_daily'
                   AND policyname = 'Block account deletion users from user_usage_daily' AND permissive = 'RESTRICTIVE')
       OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'block_pending_account_deletion_user_usage_daily'
                      AND tgrelid = 'public.user_usage_daily'::regclass AND NOT tgisinternal)
       OR position('DELETE FROM public.user_usage_daily' IN pg_get_functiondef('public.purge_expired_account_deletion_requests(integer)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R146 pending-deletion policy, trigger or account purge link is missing';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-usage-purge' AND schedule = '30 19 * * *'
                   AND command = 'SELECT public.purge_expired_usage(90);') THEN
        RAISE EXCEPTION 'FAIL: R146 daily usage purge cron job missing or incorrect';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_users_usage_opt_out_direct_change'
                   AND tgrelid = 'public.users'::regclass AND NOT tgisinternal) THEN
        RAISE EXCEPTION 'FAIL: R146 opt-out direct-change guard trigger is missing';
    END IF;
    IF position('FOR SHARE' IN upper(pg_get_functiondef('public.record_usage_events(character varying,jsonb)'::regprocedure))) = 0 THEN
        RAISE EXCEPTION 'FAIL: R146 record_usage_events must read the opt-out flag under FOR SHARE (opt-out race)';
    END IF;
    IF (SELECT count(*) FROM public.usage_event_keys WHERE target_key LIKE 'screen:%' AND target_key NOT LIKE 'screen:r146t%') < 5
       OR NOT EXISTS (SELECT 1 FROM public.usage_event_keys WHERE target_key = 'btn:expense.confirm_payment' AND is_active) THEN
        RAISE EXCEPTION 'FAIL: R146 phase-1 allowlist seed is missing';
    END IF;
END $$;

-- 146-2 / 146-3: user 1 writes through the RPC only; invalid elements are skipped, valid ones aggregate per KST day.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_u1'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_u1'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_batch JSONB := '[
        {"t":"screen_view","k":"screen:r146t","c":2,"d":0},
        {"t":"tab_view","k":"tab:r146t.one","c":1},
        {"t":"ui_click","k":"btn:r146t.alpha","c":3,"d":0},
        {"t":"screen_dwell","k":"screen:r146t","c":1,"d":5000},
        {"t":"ui_click","k":"btn:r146t.nope","c":1,"d":0},
        {"t":"ui_click","k":"BTN:R146T.ALPHA","c":1,"d":0},
        {"t":"ui_click","k":"btn:r146t.inactive","c":1,"d":0},
        {"t":"tab_view","k":"btn:r146t.alpha","c":1,"d":0},
        {"t":"screen_dwell","k":"tab:r146t.one","c":1,"d":5000},
        {"t":"ui_click","k":"btn:r146t.alpha","c":1,"d":5},
        {"t":"screen_view","k":"screen:r146t","c":1.5,"d":0},
        {"t":"screen_view","k":"screen:r146t","c":"3","d":0},
        {"t":"ui_click","k":"btn:r146t.beta","c":0,"d":0},
        {"t":"screen_dwell","k":"screen:r146t","c":1,"d":999},
        {"t":"screen_dwell","k":"screen:r146t","c":0,"d":5000},
        {"t":"page_view","k":"screen:r146t","c":1,"d":0},
        {"t":"ui_click","k":7,"c":1,"d":0},
        123,
        "btn:r146t.alpha",
        null
    ]'::jsonb;
    v_big JSONB;
    v_saved INTEGER;
BEGIN
    v_saved := public.record_usage_events('web', v_batch);
    IF v_saved <> 4 THEN
        RAISE EXCEPTION 'FAIL: R146 expected 4 valid elements saved, got %', v_saved;
    END IF;
    IF public.record_usage_events(' WEB ', v_batch) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R146 second same-day batch was not accepted';
    END IF;
    IF public.record_usage_events('web', '[]'::jsonb) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R146 empty batch should save 0';
    END IF;

    -- Per-element clamp (c<=200, d<=30 min) and daily caps (count 1,000, duration 24 h).
    SELECT jsonb_agg(e) INTO v_big FROM (
        SELECT jsonb_build_object('t', 'ui_click', 'k', 'btn:r146t.cap', 'c', 5000, 'd', 0) AS e FROM generate_series(1, 6)
        UNION ALL
        SELECT jsonb_build_object('t', 'screen_dwell', 'k', 'screen:r146t_cap', 'c', 1, 'd', 99999999) FROM generate_series(1, 50)
    ) s;
    IF public.record_usage_events('web', v_big) <> 56 THEN
        RAISE EXCEPTION 'FAIL: R146 cap batch did not save all 56 elements';
    END IF;

    SELECT jsonb_agg(jsonb_build_object('t', 'ui_click', 'k', 'btn:r146t.alpha', 'c', 1)) INTO v_big FROM generate_series(1, 101);
    BEGIN
        PERFORM public.record_usage_events('web', v_big);
        RAISE EXCEPTION 'FAIL: R146 accepted a 101-element batch';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_usage_events('web', '{"t":"ui_click"}'::jsonb);
        RAISE EXCEPTION 'FAIL: R146 accepted a non-array payload';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_usage_events('web', NULL);
        RAISE EXCEPTION 'FAIL: R146 accepted a NULL payload';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.record_usage_events('tablet', '[]'::jsonb);
        RAISE EXCEPTION 'FAIL: R146 accepted unknown platform';
    EXCEPTION WHEN check_violation THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM 1 FROM public.user_usage_daily;
        RAISE EXCEPTION 'FAIL: R146 authenticated read user_usage_daily directly';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        INSERT INTO public.user_usage_daily(user_id, kst_date, event_type, target_key, client_platform, event_count)
        VALUES (auth.uid(), CURRENT_DATE, 'ui_click', 'btn:r146t.alpha', 'web', 1);
        RAISE EXCEPTION 'FAIL: R146 authenticated inserted user_usage_daily directly';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM 1 FROM public.usage_event_keys;
        RAISE EXCEPTION 'FAIL: R146 authenticated read usage_event_keys directly';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.purge_expired_usage(90);
        RAISE EXCEPTION 'FAIL: R146 authenticated executed purge_expired_usage';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.get_admin_usage_stats(30, NOW());
        RAISE EXCEPTION 'FAIL: R146 regular user read admin usage stats';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
DO $$
DECLARE
    v_u1 UUID := current_setting('chronoledger.r146_u1')::uuid;
    v_today DATE := current_setting('chronoledger.r146_today')::date;
BEGIN
    IF (SELECT count(*) FROM public.user_usage_daily WHERE user_id = v_u1 AND target_key LIKE '%r146t%') <> 6
       OR EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND (kst_date <> v_today OR client_platform <> 'web')) THEN
        RAISE EXCEPTION 'FAIL: R146 expected 6 web rows on KST today for user 1';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND event_type = 'screen_view' AND target_key = 'screen:r146t' AND event_count = 4 AND duration_ms = 0)
       OR NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND event_type = 'tab_view' AND target_key = 'tab:r146t.one' AND event_count = 2)
       OR NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND event_type = 'ui_click' AND target_key = 'btn:r146t.alpha' AND event_count = 6)
       OR NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND event_type = 'screen_dwell' AND target_key = 'screen:r146t' AND event_count = 2 AND duration_ms = 10000) THEN
        RAISE EXCEPTION 'FAIL: R146 same-day upsert did not aggregate into one row per key';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND target_key = 'btn:r146t.cap' AND event_count = 1000)
       OR NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND target_key = 'screen:r146t_cap' AND event_count = 50 AND duration_ms = 86400000) THEN
        RAISE EXCEPTION 'FAIL: R146 per-element clamp or daily caps are wrong';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u1 AND target_key IN ('btn:r146t.beta', 'btn:r146t.inactive', 'tab:r146t.two')) THEN
        RAISE EXCEPTION 'FAIL: R146 stored a ghost zero, inactive or invalid row';
    END IF;
END $$;
\echo PASS: R146 RPC-only writes, allowlist/matrix/type validation, ghost-row skip, same-day KST upsert and caps

-- 146-3: admins (JWT or profile) and simulation bots store nothing and get 0.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_admin'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_admin'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF public.record_usage_events('web', '[{"t":"ui_click","k":"btn:r146t.unused","c":1}]'::jsonb) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R146 admin call returned non-zero';
    END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_bot'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_bot'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF public.record_usage_events('web', '[{"t":"ui_click","k":"btn:r146t.unused","c":1}]'::jsonb) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R146 simulation bot call returned non-zero';
    END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id IN (current_setting('chronoledger.r146_admin')::uuid, current_setting('chronoledger.r146_bot')::uuid)) THEN
        RAISE EXCEPTION 'FAIL: R146 stored rows for admin or simulation bot';
    END IF;
END $$;
\echo PASS: R146 admin and simulation-bot writes are no-ops

-- 146-4: opt-out deletes existing rows (D9-A), later writes are no-ops, direct column update is blocked.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_opt'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_opt'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_opt UUID := current_setting('chronoledger.r146_opt')::uuid;
BEGIN
    IF public.record_usage_events('mobile_pwa', '[{"t":"screen_view","k":"screen:r146t","c":1},{"t":"ui_click","k":"btn:r146t.alpha","c":1}]'::jsonb) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R146 opt-in user could not record';
    END IF;
    BEGIN
        UPDATE public.users SET usage_analytics_opt_out = true WHERE id = v_opt;
        RAISE EXCEPTION 'FAIL: R146 direct opt-out column update was allowed';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    UPDATE public.users SET show_unofficial_schedules = true WHERE id = v_opt;
    BEGIN
        PERFORM public.set_usage_analytics_opt_out(NULL);
        RAISE EXCEPTION 'FAIL: R146 accepted NULL opt-out';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    IF public.set_usage_analytics_opt_out(true) IS NOT TRUE THEN
        RAISE EXCEPTION 'FAIL: R146 opt-out RPC did not return true';
    END IF;
    IF NOT (SELECT usage_analytics_opt_out FROM public.users WHERE id = v_opt) THEN
        RAISE EXCEPTION 'FAIL: R146 user cannot read own opt-out flag';
    END IF;
    IF public.record_usage_events('mobile_pwa', '[{"t":"screen_view","k":"screen:r146t","c":1}]'::jsonb) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R146 opted-out user write was not a no-op';
    END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = current_setting('chronoledger.r146_opt')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R146 opt-out did not delete existing rows immediately';
    END IF;
    IF NOT (SELECT show_unofficial_schedules FROM public.users WHERE id = current_setting('chronoledger.r146_opt')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R146 guard trigger blocked an unrelated profile update';
    END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF public.set_usage_analytics_opt_out(false) IS NOT FALSE
       OR public.record_usage_events('mobile_pwa', '[{"t":"screen_view","k":"screen:r146t","c":1}]'::jsonb) <> 1 THEN
        RAISE EXCEPTION 'FAIL: R146 opting back in did not resume collection';
    END IF;
END $$;
RESET ROLE;
\echo PASS: R146 opt-out RPC, immediate deletion, no-op writes, direct-update guard and opt-in resume

-- 146-1 / 146-4: pending-deletion users and anon are rejected.
INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status, attempt_count, retry_after)
VALUES (current_setting('chronoledger.r146_pending')::uuid, encode(sha256(convert_to('r146-pending:' || gen_random_uuid()::text, 'UTF8')), 'hex'), 'PENDING', 0, NOW() + INTERVAL '1 day');
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_pending'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_pending'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM public.record_usage_events('web', '[{"t":"screen_view","k":"screen:r146t","c":1}]'::jsonb);
        RAISE EXCEPTION 'FAIL: R146 pending-deletion user recorded usage';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_usage_analytics_opt_out(true);
        RAISE EXCEPTION 'FAIL: R146 pending-deletion user changed opt-out';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{}', true);
SET LOCAL ROLE anon;
DO $$
BEGIN
    BEGIN
        PERFORM public.record_usage_events('web', '[]'::jsonb);
        RAISE EXCEPTION 'FAIL: R146 anon executed record_usage_events';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.get_admin_usage_stats(30, NOW());
        RAISE EXCEPTION 'FAIL: R146 anon executed get_admin_usage_stats';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
\echo PASS: R146 pending-deletion and anonymous callers rejected

-- Fixture rows for retention and admin aggregation (fixture role, no JWT user).
DO $$
DECLARE
    v_today DATE := current_setting('chronoledger.r146_today')::date;
    v_u2 UUID := current_setting('chronoledger.r146_u2')::uuid;
    v_u3 UUID := current_setting('chronoledger.r146_u3')::uuid;
BEGIN
    INSERT INTO public.user_usage_daily(user_id, kst_date, event_type, target_key, client_platform, event_count, duration_ms) VALUES
        (v_u2, v_today,     'screen_view',  'screen:r146t',   'desktop', 1, 0),
        (v_u2, v_today - 1, 'screen_view',  'screen:r146t',   'web',     2, 0),
        (v_u2, v_today,     'screen_dwell', 'screen:r146t',   'desktop', 1, 3000),
        (v_u2, v_today,     'screen_dwell', 'screen:r146t',   'web',     1, 1000),
        (v_u2, v_today - 1, 'screen_dwell', 'screen:r146t',   'web',     1, 2000),
        (v_u2, v_today,     'ui_click',     'btn:r146t.beta', 'desktop', 1, 0),
        (v_u3, v_today,     'ui_click',     'btn:r146t.beta', 'web',     1, 0),
        (v_u3, v_today - 7, 'screen_view',  'screen:r146t',   'web',     10, 0),
        (v_u2, v_today - 89, 'ui_click',    'btn:r146t.alpha', 'web',    1, 0),
        (v_u2, v_today - 90, 'ui_click',    'btn:r146t.alpha', 'web',    1, 0),
        (v_u2, v_today - 200, 'ui_click',   'btn:r146t.alpha', 'web',    1, 0);
    -- Excluded accounts: admin, simulation bot, pending deletion.
    INSERT INTO public.user_usage_daily(user_id, kst_date, event_type, target_key, client_platform, event_count, duration_ms)
    SELECT u, v_today, t, k, 'web', 100, 0
    FROM unnest(ARRAY[current_setting('chronoledger.r146_admin')::uuid, current_setting('chronoledger.r146_bot')::uuid, current_setting('chronoledger.r146_pending')::uuid]) u
    CROSS JOIN (VALUES ('screen_view', 'screen:r146t'), ('ui_click', 'btn:r146t.unused'), ('tab_view', 'tab:r146t.two')) AS x(t, k);
END $$;

-- 146-5: retention purge keeps exactly the last 90 KST days and is idempotent.
SET LOCAL ROLE service_role;
DO $$
BEGIN
    IF public.purge_expired_usage(90) < 2 THEN
        RAISE EXCEPTION 'FAIL: R146 retention purge deleted fewer than the 2 expired fixture rows';
    END IF;
    IF public.purge_expired_usage(90) <> 0 THEN
        RAISE EXCEPTION 'FAIL: R146 retention purge is not idempotent';
    END IF;
    BEGIN
        PERFORM public.purge_expired_usage(0);
        RAISE EXCEPTION 'FAIL: R146 retention purge accepted 0 days';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
DO $$
DECLARE
    v_today DATE := current_setting('chronoledger.r146_today')::date;
    v_u2 UUID := current_setting('chronoledger.r146_u2')::uuid;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u2 AND kst_date = v_today - 89)
       OR EXISTS (SELECT 1 FROM public.user_usage_daily WHERE user_id = v_u2 AND kst_date <= v_today - 90) THEN
        RAISE EXCEPTION 'FAIL: R146 retention boundary is wrong (keep today-89, delete today-90 and older)';
    END IF;
END $$;
\echo PASS: R146 90-day KST retention purge, idempotence and service_role-only access

-- 146-7: admin aggregation, exclusions, distinct users, KST period boundaries and ordering.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.r146_admin'), true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.r146_admin'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_today DATE := current_setting('chronoledger.r146_today')::date;
    v_ref TIMESTAMPTZ := ((current_setting('chronoledger.r146_today')::date::timestamp + TIME '00:00:30') AT TIME ZONE 'Asia/Seoul');
    v_r JSONB;
    v_screen JSONB;
    v_tab JSONB;
    v_beta_pos INTEGER;
    v_alpha_pos INTEGER;
    v_alpha JSONB;
BEGIN
    BEGIN
        PERFORM public.get_admin_usage_stats(14, v_ref);
        RAISE EXCEPTION 'FAIL: R146 accepted p_days=14';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    v_r := public.get_admin_usage_stats(30, v_ref);
    IF (v_r->>'period_days')::INTEGER <> 30 OR v_r->>'kst_today' <> to_char(v_today, 'YYYY-MM-DD')
       OR v_r->>'period_start' <> to_char(v_today - 29, 'YYYY-MM-DD') THEN
        RAISE EXCEPTION 'FAIL: R146 period metadata is wrong: %', v_r;
    END IF;
    SELECT s INTO v_screen FROM jsonb_array_elements(v_r->'screens') s WHERE s->>'key' = 'screen:r146t';
    -- views: u1 4 + opt-in user 1 + u2 3 + u3 10 = 18; users u1, opt, u2, u3 = 4; dwell u1 10000 + u2 6000 over 3 user-days.
    IF (v_screen->>'views')::BIGINT <> 18 OR (v_screen->>'unique_users')::INTEGER <> 4
       OR (v_screen->>'total_dwell_ms')::BIGINT <> 16000 OR (v_screen->>'avg_dwell_ms_per_user_day')::BIGINT <> 5333
       OR v_screen->>'label' <> 'R146 테스트 화면' THEN
        RAISE EXCEPTION 'FAIL: R146 screen aggregation is wrong: %', v_screen;
    END IF;
    SELECT t INTO v_tab FROM jsonb_array_elements(v_r->'tabs') t WHERE t->>'key' = 'tab:r146t.one';
    IF (v_tab->>'views')::BIGINT <> 2 OR (v_tab->>'unique_users')::INTEGER <> 1 THEN
        RAISE EXCEPTION 'FAIL: R146 tab aggregation is wrong: %', v_tab;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'tabs') t WHERE t->>'key' = 'tab:r146t.two' AND (t->>'views')::INTEGER = 0) THEN
        RAISE EXCEPTION 'FAIL: R146 excluded accounts leaked into tabs or zero tab missing';
    END IF;
    SELECT ord INTO v_beta_pos FROM jsonb_array_elements(v_r->'buttons') WITH ORDINALITY b(v, ord) WHERE v->>'key' = 'btn:r146t.beta';
    SELECT ord, v INTO v_alpha_pos, v_alpha FROM jsonb_array_elements(v_r->'buttons') WITH ORDINALITY b(v, ord) WHERE v->>'key' = 'btn:r146t.alpha';
    -- beta: 2 users / 2 clicks; alpha: u1 6 + opt-in user 1 (opted out, deleted) + u2 today-89 outside 30 days -> 1 user / 6 clicks.
    IF v_beta_pos IS NULL OR v_alpha_pos IS NULL OR v_beta_pos > v_alpha_pos
       OR (v_alpha->>'clicks')::BIGINT <> 6 OR (v_alpha->>'unique_users')::INTEGER <> 1 THEN
        RAISE EXCEPTION 'FAIL: R146 buttons must rank by unique users first: %', v_r->'buttons';
    END IF;
    IF jsonb_array_length(v_r->'buttons') > 20
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'buttons') b WHERE (b->>'clicks')::BIGINT = 0) THEN
        RAISE EXCEPTION 'FAIL: R146 buttons list exceeds top 20 or contains zero rows';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'unused_buttons') b WHERE b->>'key' = 'btn:r146t.unused')
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'unused_buttons') b WHERE b->>'key' = 'btn:r146t.inactive') THEN
        RAISE EXCEPTION 'FAIL: R146 unused_buttons must list active zero-click keys only (excluded accounts must not count)';
    END IF;
    IF jsonb_array_length(v_r->'by_platform') <> 3
       OR (SELECT string_agg(p->>'platform', ',' ORDER BY ord) FROM jsonb_array_elements(v_r->'by_platform') WITH ORDINALITY x(p, ord)) <> 'web,desktop,mobile_pwa'
       OR (SELECT (p->>'views')::BIGINT FROM jsonb_array_elements(v_r->'by_platform') p WHERE p->>'platform' = 'desktop') < 1
       OR (SELECT (p->>'views')::BIGINT FROM jsonb_array_elements(v_r->'by_platform') p WHERE p->>'platform' = 'mobile_pwa') < 1 THEN
        RAISE EXCEPTION 'FAIL: R146 by_platform shape or screen_view counts are wrong: %', v_r->'by_platform';
    END IF;
    IF (v_r->>'active_tracked_users')::INTEGER < 4 THEN
        RAISE EXCEPTION 'FAIL: R146 active_tracked_users is too small';
    END IF;
    IF position(current_setting('chronoledger.r146_u1') IN v_r::text) > 0
       OR position('example.invalid' IN v_r::text) > 0 THEN
        RAISE EXCEPTION 'FAIL: R146 admin response exposes user identity';
    END IF;

    -- 7-day window: u3's today-7 row drops out.
    v_r := public.get_admin_usage_stats(7, v_ref);
    SELECT s INTO v_screen FROM jsonb_array_elements(v_r->'screens') s WHERE s->>'key' = 'screen:r146t';
    IF (v_screen->>'views')::BIGINT <> 8 OR (v_screen->>'unique_users')::INTEGER <> 3 THEN
        RAISE EXCEPTION 'FAIL: R146 7-day window boundary is wrong: %', v_screen;
    END IF;
    -- One second before KST midnight: today's rows drop out, today-7 comes back in.
    v_r := public.get_admin_usage_stats(7, v_ref - INTERVAL '31 seconds');
    SELECT s INTO v_screen FROM jsonb_array_elements(v_r->'screens') s WHERE s->>'key' = 'screen:r146t';
    IF v_r->>'kst_today' <> to_char(v_today - 1, 'YYYY-MM-DD')
       OR (v_screen->>'views')::BIGINT <> 12 OR (v_screen->>'unique_users')::INTEGER <> 2
       OR (v_screen->>'total_dwell_ms')::BIGINT <> 2000 THEN
        RAISE EXCEPTION 'FAIL: R146 KST day boundary is wrong: %', v_screen;
    END IF;
END $$;
RESET ROLE;
\echo PASS: R146 admin usage stats exclusions, distinct users, dwell average, KST windows, ranking and unused keys

-- R179: daily distinct active members in get_admin_user_stats, reusing the R146 fixture rows.
-- Remaining fixture users: u1 (today), opt-in user (today), u2 (today, today-1), u3 (today, today-7); admin/bot/pending rows exist today.
DO $$
BEGIN
    DELETE FROM public.user_usage_daily
    WHERE kst_date < current_setting('chronoledger.r146_today')::date - 7
       OR user_id NOT IN (SELECT id FROM auth.users WHERE email LIKE 'r146-%@example.invalid');
    -- Supabase leaves auth.users.created_at NULL on direct inserts, and the stats skip accounts without it.
    UPDATE auth.users SET created_at = NOW() - INTERVAL '10 days' WHERE email LIKE 'r146-%@example.invalid';
END $$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_today DATE := current_setting('chronoledger.r146_today')::date;
    v_ref TIMESTAMPTZ := ((current_setting('chronoledger.r146_today')::date::timestamp + TIME '23:59:59') AT TIME ZONE 'Asia/Seoul');
    v_r JSONB := public.get_admin_user_stats(v_ref);
    v_days JSONB := v_r -> 'daily_active_users_30d';
BEGIN
    IF jsonb_array_length(v_days) IS DISTINCT FROM 30
       OR v_days #>> '{0,date}' IS DISTINCT FROM to_char(v_today - 29, 'YYYY-MM-DD')
       OR v_days #>> '{29,date}' IS DISTINCT FROM to_char(v_today, 'YYYY-MM-DD')
       OR (SELECT array_agg(d ->> 'date' ORDER BY ord) <> array_agg(d ->> 'date' ORDER BY d ->> 'date')
           FROM jsonb_array_elements(v_days) WITH ORDINALITY x(d, ord)) THEN
        RAISE EXCEPTION 'FAIL: R179 series must be 30 ascending KST days: %', v_days;
    END IF;
    IF v_days #>> '{29,count}' IS DISTINCT FROM '4' OR v_days #>> '{28,count}' IS DISTINCT FROM '1' OR v_days #>> '{22,count}' IS DISTINCT FROM '1' THEN
        RAISE EXCEPTION 'FAIL: R179 distinct daily members or account exclusions are wrong: %', v_days;
    END IF;
    IF v_days #>> '{27,count}' IS DISTINCT FROM '0' THEN
        RAISE EXCEPTION 'FAIL: R179 a day without visits after collection started must be 0: %', v_days;
    END IF;
    IF jsonb_typeof(v_days #> '{21,count}') IS DISTINCT FROM 'null' OR jsonb_typeof(v_days #> '{0,count}') IS DISTINCT FROM 'null' THEN
        RAISE EXCEPTION 'FAIL: R179 days before the first kept record must be null: %', v_days;
    END IF;
    IF NOT (v_r ?& ARRAY['generated_at', 'kst_today', 'summary', 'daily_signups_30d', 'games_ranking', 'client_platforms', 'guest_stats']) THEN
        RAISE EXCEPTION 'FAIL: R179 dropped an existing admin stats key';
    END IF;

    -- One second after KST midnight the window moves by a day; today-7 is now at index 21.
    v_days := public.get_admin_user_stats(v_ref + INTERVAL '2 seconds') -> 'daily_active_users_30d';
    IF v_days #>> '{29,date}' IS DISTINCT FROM to_char(v_today + 1, 'YYYY-MM-DD') OR v_days #>> '{29,count}' IS DISTINCT FROM '0'
       OR v_days #>> '{28,count}' IS DISTINCT FROM '4' OR v_days #>> '{21,count}' IS DISTINCT FROM '1' THEN
        RAISE EXCEPTION 'FAIL: R179 KST day boundary is wrong: %', v_days;
    END IF;

    -- A reference time before every record: 30 null days instead of an empty array.
    v_days := public.get_admin_user_stats(v_ref - INTERVAL '60 days') -> 'daily_active_users_30d';
    IF jsonb_array_length(v_days) IS DISTINCT FROM 30
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_days) d WHERE jsonb_typeof(d -> 'count') <> 'null') THEN
        RAISE EXCEPTION 'FAIL: R179 without records every day must be null: %', v_days;
    END IF;
END $$;
RESET ROLE;
\echo PASS: R179 daily distinct active members, exclusions, KST boundary and null days before collection

-- R151 admin request/feedback submission notifications: daily bundle per admin, exclusions, no re-push, failure isolation.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_admin UUID := gen_random_uuid();
    v_admin_profile UUID := gen_random_uuid();
    v_admin_pending UUID := gen_random_uuid();
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_day_start TIMESTAMPTZ := (NOW() AT TIME ZONE 'Asia/Seoul')::date::timestamp AT TIME ZONE 'Asia/Seoul';
    v_key UUID := '00000000-0000-0000-0000-000000000151'::uuid;
    v_id UUID;
    v_id2 UUID;
    v_row public.notifications%ROWTYPE;
    v_submitted INTEGER;
    v_count INTEGER;
    v_game UUID;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data) VALUES
        (v_user, 'authenticated', 'authenticated', 'r151-user-' || replace(v_user::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_admin, 'authenticated', 'authenticated', 'r151-admin-' || replace(v_admin::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{}'::jsonb),
        (v_admin_profile, 'authenticated', 'authenticated', 'r151-adminp-' || replace(v_admin_profile::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
        (v_admin_pending, 'authenticated', 'authenticated', 'r151-admind-' || replace(v_admin_pending::text, '-', '') || '@example.invalid', '', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{}'::jsonb);
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb WHERE id = v_admin_profile;
    INSERT INTO public.account_deletion_requests(user_id, status_token_hash, status) VALUES (v_admin_pending, repeat('5', 64), 'PENDING');
    PERFORM set_config('chronoledger.r151_user', v_user::text, true);
    PERFORM set_config('chronoledger.r151_admin', v_admin::text, true);
    PERFORM set_config('chronoledger.r151_admin_profile', v_admin_profile::text, true);
    PERFORM set_config('chronoledger.r151_admin_pending', v_admin_pending::text, true);

    IF has_function_privilege('authenticated', 'public.notify_admins_of_request_submission()', 'EXECUTE')
       OR has_function_privilege('anon', 'public.notify_admins_of_request_submission()', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R151 notify function must not be callable by API roles';
    END IF;
    IF (SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_notify_admins_request_submitted' AND NOT tgisinternal) <> 4 THEN
        RAISE EXCEPTION 'FAIL: R151 submission trigger must exist on all four request tables';
    END IF;
    IF (SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_pin_request_created_at' AND NOT tgisinternal) <> 3
       OR has_function_privilege('authenticated', 'public.pin_request_created_at()', 'EXECUTE')
       OR has_function_privilege('anon', 'public.pin_request_created_at()', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R151 created_at pin trigger must exist on schedule/character/game requests and stay API-uncallable';
    END IF;

    -- 1) A normal user's feedback creates one bundled row per eligible admin.
    PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.feedback_requests(user_id, category, title, content) VALUES (v_user, '기타', 'R151 secret title', 'R151 secret content');
    RESET ROLE;

    -- R151 N2: the shown number is today's (KST) submissions in any status, not the PENDING total.
    SELECT (SELECT count(*) FROM public.schedule_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day')
         + (SELECT count(*) FROM public.character_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day')
         + (SELECT count(*) FROM public.game_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day')
         + (SELECT count(*) FROM public.feedback_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day') INTO v_submitted;
    FOR v_id IN SELECT unnest(ARRAY[v_admin, v_admin_profile]) LOOP
        SELECT * INTO v_row FROM public.notifications WHERE user_id = v_id AND kind = 'ADMIN_REQUEST_SUBMITTED';
        GET DIAGNOSTICS v_count = ROW_COUNT;
        IF v_count <> 1 OR v_row.scheduled_for <> v_today OR v_row.source_id <> v_key
           OR v_row.link_path <> '/admin/requests' OR v_row.read_at IS NOT NULL
           OR v_row.title <> '오늘 요청·건의 ' || v_submitted || '건 접수됨'
           OR left(v_row.body, 7) <> '오늘 접수: ' OR position('건의 ' IN v_row.body) = 0 THEN
            RAISE EXCEPTION 'FAIL: R151 first submission row is wrong for admin %: % / %', v_id, v_row.title, v_row.body;
        END IF;
        IF position('R151 secret' IN v_row.title || v_row.body) > 0 OR position('example.invalid' IN v_row.title || v_row.body) > 0 THEN
            RAISE EXCEPTION 'FAIL: R151 notification exposes request content or submitter';
        END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id IN (v_user, v_admin_pending)) THEN
        RAISE EXCEPTION 'FAIL: R151 submitter or deletion-pending admin received a notification';
    END IF;

    -- 2) A second submission the same day refreshes the same row, re-marks it unread and does not reset push status.
    SELECT id INTO v_id FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    UPDATE public.notifications SET read_at = NOW(), push_status = 'SENT', created_at = NOW() - INTERVAL '1 hour'
    WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id IN (v_admin, v_admin_profile);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo) VALUES (v_user, 'R151 game request', NULL);
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF (SELECT count(*) FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED') <> 1
       OR v_row.id <> v_id OR v_row.read_at IS NOT NULL OR v_row.push_status <> 'SENT'
       OR v_row.created_at < NOW() - INTERVAL '1 minute'
       OR v_row.title <> '오늘 요청·건의 ' || (v_submitted + 1) || '건 접수됨'
       OR position('게임 ' IN v_row.body) = 0 THEN
        RAISE EXCEPTION 'FAIL: R151 same-day submission did not refresh the bundled row: % / % / %', v_row.title, v_row.read_at, v_row.push_status;
    END IF;

    -- 2b) R151 N2: processing does not shrink the number, and submissions from before KST midnight are not counted.
    UPDATE public.game_requests SET request_status = 'REJECTED' WHERE user_id = v_user AND name = 'R151 game request';
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo) VALUES (v_user, 'R151 after processing', NULL);
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF v_row.title <> '오늘 요청·건의 ' || (v_submitted + 2) || '건 접수됨' THEN
        RAISE EXCEPTION 'FAIL: R151 rejected request must still count as received today: %', v_row.title;
    END IF;
    UPDATE public.feedback_requests SET created_at = v_day_start - INTERVAL '1 second' WHERE user_id = v_user AND title = 'R151 secret title';
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo) VALUES (v_user, 'R151 after midnight check', NULL);
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF v_row.title <> '오늘 요청·건의 ' || (v_submitted + 2) || '건 접수됨' THEN
        RAISE EXCEPTION 'FAIL: R151 submission from before KST midnight must not be counted today: %', v_row.title;
    END IF;
    -- A non-admin cannot backdate created_at to hide the submission from the notice (PR #50 review P3).
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo, created_at) VALUES (v_user, 'R151 backdated', NULL, '2000-01-01T00:00:00Z');
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF (SELECT created_at FROM public.game_requests WHERE user_id = v_user AND name = 'R151 backdated') < v_day_start
       OR v_row.title <> '오늘 요청·건의 ' || (v_submitted + 3) || '건 접수됨' THEN
        RAISE EXCEPTION 'FAIL: R151 backdated non-admin submission must be pinned to NOW() and counted: %', v_row.title;
    END IF;
    -- Upper bound: a row at the next KST midnight is not counted today.
    UPDATE public.game_requests SET created_at = v_day_start + INTERVAL '1 day' WHERE user_id = v_user AND name = 'R151 backdated';
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo) VALUES (v_user, 'R151 upper bound check', NULL);
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF v_row.title <> '오늘 요청·건의 ' || (v_submitted + 3) || '건 접수됨' THEN
        RAISE EXCEPTION 'FAIL: R151 submission at the next KST midnight must not be counted today: %', v_row.title;
    END IF;

    -- 2c) R151 N3: real schedule and character requests refresh the same row with their own counts.
    INSERT INTO public.games(name, default_icon_url) VALUES ('R151 game', '/assets/games/r151.webp') RETURNING id INTO v_game;
    SET LOCAL ROLE authenticated;
    INSERT INTO public.schedule_requests(user_id, game_id, schedule_type, title, start_date, end_date)
    VALUES (v_user, v_game, 'PICKUP', 'R151 secret schedule', v_today, v_today + 7);
    INSERT INTO public.character_requests(user_id, game_id, name) VALUES (v_user, v_game, 'R151 secret character');
    RESET ROLE;
    SELECT * INTO v_row FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED';
    IF v_row.id <> v_id OR v_row.title <> '오늘 요청·건의 ' || (v_submitted + 5) || '건 접수됨'
       OR position('일정 ' || (SELECT count(*) FROM public.schedule_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day')
                   || ' · 캐릭터 ' || (SELECT count(*) FROM public.character_requests WHERE created_at >= v_day_start AND created_at < v_day_start + INTERVAL '1 day')
                   || ' · 게임 ' IN v_row.body) = 0
       OR position('R151 secret' IN v_row.title || v_row.body) > 0 THEN
        RAISE EXCEPTION 'FAIL: R151 schedule/character submission did not refresh the bundled row: % / %', v_row.title, v_row.body;
    END IF;

    -- 3) An admin's own submission does not notify that admin (other admins still refresh).
    UPDATE public.notifications SET read_at = NOW() WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id IN (v_admin, v_admin_profile);
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.game_requests(user_id, name, memo) VALUES (v_admin, 'R151 admin own request', NULL);
    RESET ROLE;
    IF (SELECT read_at FROM public.notifications WHERE user_id = v_admin AND kind = 'ADMIN_REQUEST_SUBMITTED') IS NULL THEN
        RAISE EXCEPTION 'FAIL: R151 admin was notified about their own submission';
    END IF;
    IF (SELECT read_at FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED') IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R151 other admins were not notified about an admin submission';
    END IF;

    -- 4) A non-PENDING insert (admin-managed row) does not fire the trigger.
    UPDATE public.notifications SET read_at = NOW() WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id = v_admin_profile;
    INSERT INTO public.game_requests(user_id, name, memo, request_status) VALUES (v_user, 'R151 already rejected', NULL, 'REJECTED');
    IF (SELECT read_at FROM public.notifications WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED') IS NULL THEN
        RAISE EXCEPTION 'FAIL: R151 non-PENDING insert must not notify admins';
    END IF;

    -- 4b) R151 N3: the first submission of the next KST day adds a new unread row and leaves the previous day's row as is.
    UPDATE public.notifications SET scheduled_for = v_today - 1, title = 'R151 previous day', push_status = 'SENT'
    WHERE id = v_id;
    INSERT INTO public.feedback_requests(user_id, category, title, content) VALUES (v_user, '기타', 'R151 next day', 'R151 next day');
    SELECT * INTO v_row FROM public.notifications
    WHERE user_id = v_admin_profile AND kind = 'ADMIN_REQUEST_SUBMITTED' AND scheduled_for = v_today;
    IF NOT FOUND OR v_row.id = v_id OR v_row.read_at IS NOT NULL OR v_row.push_status <> 'PENDING'
       OR NOT EXISTS (SELECT 1 FROM public.notifications WHERE id = v_id AND scheduled_for = v_today - 1
                      AND title = 'R151 previous day' AND read_at IS NOT NULL AND push_status = 'SENT') THEN
        RAISE EXCEPTION 'FAIL: R151 next KST day must add a new row and keep the previous one: % / % / %', v_row.scheduled_for, v_row.read_at, v_row.push_status;
    END IF;
    PERFORM set_config('request.jwt.claim.sub', current_setting('chronoledger.test_user_id'), true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('chronoledger.test_user_id'), 'role', 'authenticated')::text, true);
END $$;
RESET ROLE;

-- 5) A notification failure never blocks the submission (kind temporarily disallowed inside this rollback-only transaction).
ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN ('REQUEST_APPROVED')) NOT VALID;
DELETE FROM public.notifications WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id = current_setting('chronoledger.r151_admin_profile')::uuid;
INSERT INTO public.game_requests(user_id, name, memo) VALUES (current_setting('chronoledger.r151_user')::uuid, 'R151 isolation request', NULL);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.game_requests WHERE name = 'R151 isolation request' AND request_status = 'PENDING') THEN
        RAISE EXCEPTION 'FAIL: R151 submission was rolled back by a notification failure';
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE kind = 'ADMIN_REQUEST_SUBMITTED' AND user_id = current_setting('chronoledger.r151_admin_profile')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R151 failed notification insert left a row';
    END IF;
END $$;
ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK (
    kind IN ('FAVORITE_START', 'FAVORITE_END_D1', 'EXPENSE_D1', 'EXPENSE_DUE_TODAY', 'EXPENSE_AUTO_CONFIRMED', 'GAME_BUDGET_80', 'GAME_BUDGET_100', 'MONTHLY_REPORT', 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'FEEDBACK_ANSWERED', 'GALAXY_STORE_ATTENDANCE', 'ADMIN_REQUEST_SUBMITTED')
);
\echo PASS: R151 admin submission notifications bundle per admin per day, skip self/pending admins, keep push status and never block submissions

-- R155-01: is_recurring_content column/CHECK, RLS unchanged, approve_schedule_request p_is_recurring_content rules
-- (spec docs/r155-recurring-content-flag-spec.md §9.1 S1~S18; S1 re-run is checked by applying the migration twice).
DO $$
BEGIN
    -- S1: boolean NOT NULL DEFAULT false and exactly one CONTENTS-only CHECK.
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'game_schedules' AND column_name = 'is_recurring_content'
          AND data_type = 'boolean' AND is_nullable = 'NO' AND column_default = 'false'
    ) THEN
        RAISE EXCEPTION 'FAIL: R155 game_schedules.is_recurring_content must be boolean NOT NULL DEFAULT false';
    END IF;
    IF (SELECT count(*) FROM pg_constraint
        WHERE conrelid = 'public.game_schedules'::regclass AND conname = 'chk_game_schedules_recurring_content_type'
          AND pg_get_constraintdef(oid) LIKE '%is_recurring_content = false%CONTENTS%') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R155 chk_game_schedules_recurring_content_type missing or wrong';
    END IF;
    -- S2: rows written by earlier blocks (and existing rows on an upgraded DB) are unflagged.
    IF EXISTS (SELECT 1 FROM public.game_schedules WHERE is_recurring_content) THEN
        RAISE EXCEPTION 'FAIL: R155 existing schedules must default to is_recurring_content = false';
    END IF;
    -- S8: single overload with the new trailing default.
    IF (SELECT array_agg(oid::regprocedure::text) FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace AND proname = 'approve_schedule_request')
       <> ARRAY['approve_schedule_request(uuid,jsonb,boolean)']
       OR position('p_is_recurring_content boolean DEFAULT NULL' IN
                   pg_get_function_arguments('public.approve_schedule_request(uuid, jsonb, boolean)'::regprocedure)) = 0 THEN
        RAISE EXCEPTION 'FAIL: R155 approve_schedule_request must be the single (uuid, jsonb, boolean DEFAULT NULL) overload';
    END IF;
    IF has_function_privilege('anon', 'public.approve_schedule_request(uuid, jsonb, boolean)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.approve_schedule_request(uuid, jsonb, boolean)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R155 approve_schedule_request grants are wrong';
    END IF;
END $$;

-- S3~S5, S17: admin direct writes (RLS admin policy).
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_id UUID;
    v_type TEXT;
    v_constraint TEXT;
BEGIN
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_recurring_content)
    VALUES (v_game, 'R155 tower', 'CONTENTS', DATE '2030-01-07', DATE '2030-02-03', true)
    RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_flagged_id', v_id::text, true);
    INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_recurring_content)
    VALUES (v_game, 'R155 matrix', 'CONTENTS', DATE '2030-01-07', DATE '2030-02-03', true)
    RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_flagged_type_change_id', v_id::text, true);

    FOREACH v_type IN ARRAY ARRAY['PICKUP', 'BROADCAST', 'OTHER', 'VERSION'] LOOP
        BEGIN
            INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_recurring_content)
            VALUES (v_game, 'R155 bad ' || v_type, v_type, DATE '2030-01-07', DATE '2030-01-08', true);
            RAISE EXCEPTION 'FAIL: R155 % with is_recurring_content = true was accepted', v_type;
        EXCEPTION WHEN check_violation THEN
            GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
            IF v_constraint <> 'chk_game_schedules_recurring_content_type' THEN RAISE; END IF;
        END;
    END LOOP;

    BEGIN
        UPDATE public.game_schedules SET schedule_type = 'PICKUP' WHERE id = v_id;
        RAISE EXCEPTION 'FAIL: R155 flagged CONTENTS changed to PICKUP while keeping the flag';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint <> 'chk_game_schedules_recurring_content_type' THEN RAISE; END IF;
    END;
    UPDATE public.game_schedules SET schedule_type = 'PICKUP', is_recurring_content = false WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'FAIL: R155 clearing the flag with the type change must succeed'; END IF;
END $$;
RESET ROLE;

-- S17: a flag-only UPDATE leaves the linked PLANNED expense dates unchanged (fixture expense, user A).
INSERT INTO public.expenses(user_id, game_id, schedule_id, title, category, target_date, start_date, end_date)
VALUES (:'test_user_id'::uuid, :'test_game_id'::uuid, current_setting('chronoledger.r155_flagged_id')::uuid,
        'R155 planned expense', '게임', DATE '2030-02-03', DATE '2030-01-07', DATE '2030-02-03')
RETURNING id AS r155_expense_id \gset
SELECT set_config('chronoledger.r155_expense_id', :'r155_expense_id', true);
SET LOCAL ROLE authenticated;
UPDATE public.game_schedules SET is_recurring_content = false, updated_at = NOW() WHERE id = current_setting('chronoledger.r155_flagged_id')::uuid;
UPDATE public.game_schedules SET is_recurring_content = true, updated_at = NOW() WHERE id = current_setting('chronoledger.r155_flagged_id')::uuid;
RESET ROLE;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.expenses WHERE id = current_setting('chronoledger.r155_expense_id')::uuid
                   AND status = 'PLANNED' AND start_date = DATE '2030-01-07' AND end_date = DATE '2030-02-03'
                   AND target_date = DATE '2030-02-03') THEN
        RAISE EXCEPTION 'FAIL: R155 flag-only schedule update changed the planned expense';
    END IF;
END $$;

-- S6: a regular user cannot change the flag (0 rows through RLS). S16: nor call the approval RPC.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'user'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_user UUID := auth.uid();
    v_game UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_flagged UUID := current_setting('chronoledger.r155_flagged_id')::uuid;
    v_matrix UUID;
    v_rows INTEGER;
    v_id UUID;
BEGIN
    UPDATE public.game_schedules SET is_recurring_content = false WHERE id = v_flagged;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 0 THEN RAISE EXCEPTION 'FAIL: R155 regular user updated is_recurring_content'; END IF;

    -- Requests for S9~S15 (submitted by user B).
    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date)
    VALUES (v_user, v_game, 'R155 new default', 'CONTENTS', DATE '2030-03-01', DATE '2030-03-28') RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_req_new_default', v_id::text, true);
    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date)
    VALUES (v_user, v_game, 'R155 new flagged', 'CONTENTS', DATE '2030-03-01', DATE '2030-03-28') RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_req_new_flagged', v_id::text, true);
    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date)
    VALUES (v_user, v_game, 'R155 new pickup', 'PICKUP', DATE '2030-03-01', DATE '2030-03-28') RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_req_new_pickup', v_id::text, true);
    INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date)
    VALUES (v_user, v_game, 'R155 new legacy', 'CONTENTS', DATE '2030-03-01', DATE '2030-03-28') RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_req_new_legacy', v_id::text, true);
    INSERT INTO public.schedule_requests(user_id, game_id, target_schedule_id, title, schedule_type, start_date, end_date)
    VALUES (v_user, v_game, v_flagged, 'R155 tower', 'CONTENTS', DATE '2030-01-08', DATE '2030-02-04') RETURNING id INTO v_id;
    PERFORM set_config('chronoledger.r155_req_edit_keep', v_id::text, true);

    BEGIN
        PERFORM public.approve_schedule_request(v_id, NULL, true);
        RAISE EXCEPTION 'FAIL: R155 regular user approved a schedule request';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> '관리자 권한이 필요합니다.' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;

-- Fixture: two more flagged CONTENTS targets for the type-change and explicit-false edit requests.
INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_recurring_content)
VALUES (:'test_game_id'::uuid, 'R155 to pickup', 'CONTENTS', DATE '2030-01-07', DATE '2030-02-03', true)
RETURNING id AS r155_to_pickup_id \gset
INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, is_recurring_content)
VALUES (:'test_game_id'::uuid, 'R155 to false', 'CONTENTS', DATE '2030-01-07', DATE '2030-02-03', true)
RETURNING id AS r155_to_false_id \gset
INSERT INTO public.schedule_requests(user_id, game_id, target_schedule_id, title, schedule_type, start_date, end_date)
VALUES (:'other_user_id'::uuid, :'test_game_id'::uuid, :'r155_to_pickup_id'::uuid, 'R155 to pickup', 'PICKUP', DATE '2030-01-07', DATE '2030-02-03')
RETURNING id AS r155_req_edit_pickup \gset
INSERT INTO public.schedule_requests(user_id, game_id, target_schedule_id, title, schedule_type, start_date, end_date)
VALUES (:'other_user_id'::uuid, :'test_game_id'::uuid, :'r155_to_false_id'::uuid, 'R155 to false', 'CONTENTS', DATE '2030-01-07', DATE '2030-02-03')
RETURNING id AS r155_req_edit_false \gset
SELECT set_config('chronoledger.r155_to_pickup_id', :'r155_to_pickup_id', true);
SELECT set_config('chronoledger.r155_to_false_id', :'r155_to_false_id', true);
SELECT set_config('chronoledger.r155_req_edit_pickup', :'r155_req_edit_pickup', true);
SELECT set_config('chronoledger.r155_req_edit_false', :'r155_req_edit_false', true);

-- S9~S15, S18: admin approvals.
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game UUID := current_setting('chronoledger.test_game_id')::uuid;
    v_flag BOOLEAN;
    v_type TEXT;
    v_status TEXT;
    v_constraint TEXT;
BEGIN
    -- S9: new request, no argument -> false.
    PERFORM public.approve_schedule_request(current_setting('chronoledger.r155_req_new_default')::uuid);
    SELECT is_recurring_content INTO v_flag FROM public.game_schedules WHERE game_id = v_game AND title = 'R155 new default';
    IF v_flag IS DISTINCT FROM false THEN RAISE EXCEPTION 'FAIL: R155 S9 new request without argument must be false (%)', v_flag; END IF;

    -- S10: new CONTENTS request, named true -> true.
    PERFORM public.approve_schedule_request(p_request_id => current_setting('chronoledger.r155_req_new_flagged')::uuid, p_is_recurring_content => true);
    SELECT is_recurring_content INTO v_flag FROM public.game_schedules WHERE game_id = v_game AND title = 'R155 new flagged';
    IF v_flag IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: R155 S10 new request with true must be true (%)', v_flag; END IF;

    -- S11: new PICKUP request with true -> CHECK rejects, nothing inserted, request stays PENDING.
    BEGIN
        PERFORM public.approve_schedule_request(p_request_id => current_setting('chronoledger.r155_req_new_pickup')::uuid, p_is_recurring_content => true);
        RAISE EXCEPTION 'FAIL: R155 S11 PICKUP request approved with is_recurring_content = true';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint <> 'chk_game_schedules_recurring_content_type' THEN RAISE; END IF;
    END;
    SELECT request_status INTO v_status FROM public.schedule_requests WHERE id = current_setting('chronoledger.r155_req_new_pickup')::uuid;
    IF v_status <> 'PENDING' OR EXISTS (SELECT 1 FROM public.game_schedules WHERE game_id = v_game AND title = 'R155 new pickup') THEN
        RAISE EXCEPTION 'FAIL: R155 S11 failed approval must leave the request PENDING and insert nothing (%)', v_status;
    END IF;

    -- S12: edit request keeping CONTENTS, no argument -> target flag kept, dates updated.
    PERFORM public.approve_schedule_request(current_setting('chronoledger.r155_req_edit_keep')::uuid, NULL);
    IF NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE id = current_setting('chronoledger.r155_flagged_id')::uuid
                   AND is_recurring_content AND start_date = DATE '2030-01-08' AND end_date = DATE '2030-02-04') THEN
        RAISE EXCEPTION 'FAIL: R155 S12 edit request without argument must keep the flag';
    END IF;

    -- S13: edit request changing the type to PICKUP, no argument -> false and approval succeeds.
    PERFORM public.approve_schedule_request(current_setting('chronoledger.r155_req_edit_pickup')::uuid);
    SELECT is_recurring_content, schedule_type INTO v_flag, v_type FROM public.game_schedules WHERE id = current_setting('chronoledger.r155_to_pickup_id')::uuid;
    IF v_flag IS DISTINCT FROM false OR v_type <> 'PICKUP' THEN
        RAISE EXCEPTION 'FAIL: R155 S13 type change to PICKUP must clear the flag (%, %)', v_flag, v_type;
    END IF;

    -- S14: edit request with explicit false -> false.
    PERFORM public.approve_schedule_request(current_setting('chronoledger.r155_req_edit_false')::uuid, NULL, false);
    SELECT is_recurring_content INTO v_flag FROM public.game_schedules WHERE id = current_setting('chronoledger.r155_to_false_id')::uuid;
    IF v_flag IS DISTINCT FROM false THEN RAISE EXCEPTION 'FAIL: R155 S14 explicit false must clear the flag'; END IF;

    -- S15: 1-argument legacy call still works.
    PERFORM public.approve_schedule_request(current_setting('chronoledger.r155_req_new_legacy')::uuid);
    IF NOT EXISTS (SELECT 1 FROM public.game_schedules WHERE game_id = v_game AND title = 'R155 new legacy' AND NOT is_recurring_content) THEN
        RAISE EXCEPTION 'FAIL: R155 S15 1-argument approval must still work';
    END IF;

    -- S18: one R84 approval notification per approved request (S11 rolled back, none for it).
    IF (SELECT count(*) FROM public.notifications
        WHERE kind = 'REQUEST_APPROVED' AND source_id IN (
            current_setting('chronoledger.r155_req_new_default')::uuid, current_setting('chronoledger.r155_req_new_flagged')::uuid,
            current_setting('chronoledger.r155_req_edit_keep')::uuid, current_setting('chronoledger.r155_req_edit_pickup')::uuid,
            current_setting('chronoledger.r155_req_edit_false')::uuid, current_setting('chronoledger.r155_req_new_legacy')::uuid)) <> 6
       OR EXISTS (SELECT 1 FROM public.notifications WHERE source_id = current_setting('chronoledger.r155_req_new_pickup')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R155 S18 approval notifications must be one per approved request';
    END IF;
END $$;
RESET ROLE;

-- S7: anon reads the column on official rows only (RLS unchanged).
UPDATE public.game_schedules SET is_official = false WHERE id = :'r155_to_false_id'::uuid;
SET LOCAL ROLE anon;
DO $$
BEGIN
    IF (SELECT is_recurring_content FROM public.game_schedules WHERE id = current_setting('chronoledger.r155_flagged_id')::uuid) IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'FAIL: R155 anon must read is_recurring_content on official schedules';
    END IF;
    IF EXISTS (SELECT 1 FROM public.game_schedules WHERE id = current_setting('chronoledger.r155_to_false_id')::uuid) THEN
        RAISE EXCEPTION 'FAIL: R155 anon must not see unofficial schedules';
    END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
\echo PASS: R155 recurring content flag CHECK, RLS, single approve overload and p_is_recurring_content rules

-- ============================================================================
-- R176-01: games.character_source_url column, CHECK, RLS & trigger isolation
-- ============================================================================

-- S1: column metadata, validated CHECK constraint and unchanged games RLS policies.
DO $$
DECLARE
    v_data_type TEXT;
    v_is_nullable TEXT;
    v_convalidated BOOLEAN;
    v_policies TEXT[];
BEGIN
    SELECT data_type, is_nullable
    INTO v_data_type, v_is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'games'
      AND column_name = 'character_source_url';

    IF v_data_type IS DISTINCT FROM 'text' OR v_is_nullable IS DISTINCT FROM 'YES' THEN
        RAISE EXCEPTION 'FAIL: R176 S1 unexpected games.character_source_url column (type=%, nullable=%)', v_data_type, v_is_nullable;
    END IF;

    SELECT convalidated
    INTO v_convalidated
    FROM pg_constraint
    WHERE conrelid = 'public.games'::regclass
      AND conname = 'chk_games_character_source_url';

    IF v_convalidated IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'FAIL: R176 S1 chk_games_character_source_url missing or unvalidated (%)', v_convalidated;
    END IF;

    SELECT array_agg(policyname || ':' || cmd ORDER BY policyname)
    INTO v_policies
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'games';

    IF v_policies IS DISTINCT FROM ARRAY['Allow admin manage games:ALL', 'Allow public read approved games:SELECT'] THEN
        RAISE EXCEPTION 'FAIL: R176 S1 games RLS policies changed (%)', v_policies;
    END IF;
END $$;

-- Fixture game + classification icon for S2~S6.
INSERT INTO public.games (name, default_icon_url, status, classification_schema)
VALUES (
    'R176 Source Link Game ' || replace(:'test_user_id', '-', ''),
    '/assets/games/r176-game.webp',
    'APPROVED',
    jsonb_build_object(
        'character_label', '캐릭터',
        'rarities', jsonb_build_array('5성'),
        'axes', jsonb_build_array(
            jsonb_build_object('key', 'element', 'label', '속성', 'options', jsonb_build_array('불', '물'))
        )
    )
)
RETURNING id AS r176_game_id \gset
SELECT set_config('chronoledger.r176_game_id', :'r176_game_id', true);

INSERT INTO public.game_classification_icons (game_id, axis_key, option_value, icon_data_url)
VALUES (
    :'r176_game_id'::uuid,
    'element',
    '불',
    'data:image/webp;base64,' || repeat('R', 32)
);

-- S2, S3, S6: admin updates valid/NULL URLs, invalid URLs fail with 23514, and classification icon survives.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', current_setting('chronoledger.other_user_id'),
        'role', 'authenticated',
        'app_metadata', jsonb_build_object('role', 'admin')
    )::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r176_game_id')::uuid;
    v_max_valid_url TEXT := 'https://wiki.example.com/' || repeat('a', 2048 - char_length('https://wiki.example.com/'));
    v_too_long_url TEXT := v_max_valid_url || 'x';
    v_bad_urls TEXT[] := ARRAY[
        '',
        'http://wiki.example/a',
        'javascript:alert(1)',
        'data:text/html,hi',
        'https://',
        'https:///path',
        'https://?query=1',
        'https://#frag',
        'https://a b.example',
        'https://a' || chr(9) || 'b.example',
        'https://a' || chr(10) || 'b.example',
        v_too_long_url
    ];
    v_bad TEXT;
    v_constraint TEXT;
    v_stored TEXT;
    v_icon_count INT;
BEGIN
    IF char_length(v_max_valid_url) <> 2048 OR char_length(v_too_long_url) <> 2049 THEN
        RAISE EXCEPTION 'FAIL: R176 test boundary URL lengths mismatch (%, %)', char_length(v_max_valid_url), char_length(v_too_long_url);
    END IF;

    -- S2: valid https URL, exact 2,048-char boundary, and NULL clear all succeed.
    UPDATE public.games
    SET character_source_url = 'https://wiki.example.com/characters?tab=1#top'
    WHERE id = v_game_id;
    SELECT character_source_url INTO v_stored FROM public.games WHERE id = v_game_id;
    IF v_stored IS DISTINCT FROM 'https://wiki.example.com/characters?tab=1#top' THEN
        RAISE EXCEPTION 'FAIL: R176 S2 valid https URL was not stored (%)', v_stored;
    END IF;

    UPDATE public.games
    SET character_source_url = v_max_valid_url
    WHERE id = v_game_id;
    SELECT character_source_url INTO v_stored FROM public.games WHERE id = v_game_id;
    IF v_stored IS DISTINCT FROM v_max_valid_url THEN
        RAISE EXCEPTION 'FAIL: R176 S2 2,048-char https URL was not stored';
    END IF;

    UPDATE public.games
    SET character_source_url = NULL
    WHERE id = v_game_id;
    SELECT character_source_url INTO v_stored FROM public.games WHERE id = v_game_id;
    IF v_stored IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R176 S2 NULL clear failed (%)', v_stored;
    END IF;

    -- S3: all invalid URLs are rejected with 23514 chk_games_character_source_url.
    FOREACH v_bad IN ARRAY v_bad_urls LOOP
        BEGIN
            UPDATE public.games
            SET character_source_url = v_bad
            WHERE id = v_game_id;
            RAISE EXCEPTION 'FAIL: R176 S3 invalid URL unexpectedly accepted (len=%)', char_length(v_bad);
        EXCEPTION WHEN check_violation THEN
            GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
            IF v_constraint IS DISTINCT FROM 'chk_games_character_source_url' THEN
                RAISE EXCEPTION 'FAIL: R176 S3 unexpected constraint %', v_constraint;
            END IF;
        END;
    END LOOP;

    -- Set a valid URL for S4~S6 checks.
    UPDATE public.games
    SET character_source_url = 'https://wiki.example.com/roster'
    WHERE id = v_game_id;

    -- S6: updating only character_source_url must not fire trg_cleanup_game_classification_icons.
    SELECT count(*) INTO v_icon_count
    FROM public.game_classification_icons
    WHERE game_id = v_game_id AND axis_key = 'element' AND option_value = '불';
    IF v_icon_count <> 1 THEN
        RAISE EXCEPTION 'FAIL: R176 S6 classification icon was removed after character_source_url update (count=%)', v_icon_count;
    END IF;
END $$;
RESET ROLE;

-- S4 & S5 (authenticated user B): non-admin UPDATE affects 0 rows; SELECT returns approved game URL.
SELECT set_config('request.jwt.claim.sub', current_setting('chronoledger.other_user_id'), true);
SELECT set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', current_setting('chronoledger.other_user_id'), 'role', 'authenticated')::text,
    true
);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r176_game_id')::uuid;
    v_updated INT;
    v_url TEXT;
BEGIN
    UPDATE public.games
    SET character_source_url = 'https://attacker.example/override'
    WHERE id = v_game_id;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated <> 0 THEN
        RAISE EXCEPTION 'FAIL: R176 S4 non-admin updated % rows on public.games', v_updated;
    END IF;

    SELECT character_source_url INTO v_url
    FROM public.games
    WHERE id = v_game_id;
    IF v_url IS DISTINCT FROM 'https://wiki.example.com/roster' THEN
        RAISE EXCEPTION 'FAIL: R176 S5 authenticated user read unexpected character_source_url (%)', v_url;
    END IF;
END $$;
RESET ROLE;

-- S5 (anon): anon reads approved game character_source_url without error.
SET LOCAL ROLE anon;
DO $$
DECLARE
    v_game_id UUID := current_setting('chronoledger.r176_game_id')::uuid;
    v_url TEXT;
BEGIN
    SELECT character_source_url INTO v_url
    FROM public.games
    WHERE id = v_game_id;
    IF v_url IS DISTINCT FROM 'https://wiki.example.com/roster' THEN
        RAISE EXCEPTION 'FAIL: R176 S5 anon read unexpected character_source_url (%)', v_url;
    END IF;
END $$;
RESET ROLE;

-- Restore fixture JWT context.
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
\echo PASS: R176 games.character_source_url CHECK, admin-only write RLS, anon/user read and classification icon trigger isolation

-- R164: anonymous error log, swallowed job failures, daily Discord alert and admin report.
SET LOCAL ROLE anon;
DO $$
BEGIN
    -- Masking and allow-lists are enforced in the database, whatever the caller sends.
    PERFORM public.record_client_error(
        'TypeError',
        '메모 실패 user@example.com https://x.example/a?b=1 6f1c2b7e-1111-4222-8333-123456789abc 15,000 error #418 (reading ''map'') eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abc',
        '/games/:id', 'app/games/page-1a2b.js:1:234', 'web', '1.2.3'
    );
    PERFORM public.record_client_error(
        'TypeError',
        '메모 실패 user@example.com https://x.example/a?b=1 6f1c2b7e-1111-4222-8333-123456789abc 15,000 error #418 (reading ''map'') eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9abc',
        '/games/:id', 'app/games/page-1a2b.js:1:234', 'web', '1.2.3'
    );
    PERFORM public.record_client_error('이름 <b>', NULL, '/dashboard?month=2026-01', 'https://evil.example/x', 'toaster', 'v1');

    BEGIN
        PERFORM 1 FROM public.error_logs;
        RAISE EXCEPTION 'FAIL: R164 anon read error_logs';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.error_logs(kst_date, source, fingerprint, origin, error_name) VALUES (CURRENT_DATE, 'client', repeat('a', 64), 'x', 'x');
        RAISE EXCEPTION 'FAIL: R164 anon wrote error_logs';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.get_admin_error_report(7);
        RAISE EXCEPTION 'FAIL: R164 anon executed get_admin_error_report';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;

DO $$
DECLARE
    v_row public.error_logs%ROWTYPE;
    v_fn TEXT;
BEGIN
    SELECT * INTO v_row FROM public.error_logs WHERE source = 'client' AND origin = '/games/:id';
    IF v_row.event_count <> 2
       OR v_row.message <> '<text> <text> <email> <url> <id> # error #418 (reading ''map'') <token>'
       OR v_row.location <> 'app/games/page-1a2b.js:1:234' OR v_row.client_platform <> 'web' OR v_row.app_version <> '1.2.3' THEN
        RAISE EXCEPTION 'FAIL: R164 masked client row mismatch (%)', v_row;
    END IF;
    SELECT * INTO v_row FROM public.error_logs WHERE source = 'client' AND origin = 'other';
    IF v_row.error_name <> 'Error' OR v_row.message <> '' OR v_row.location IS NOT NULL
       OR v_row.client_platform IS NOT NULL OR v_row.app_version IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R164 invalid fields were not dropped (%)', v_row;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'error_logs' AND column_name ~ '(user|email|ip|agent|device)'
    ) THEN
        RAISE EXCEPTION 'FAIL: R164 error_logs has an identifying column';
    END IF;

    -- Execution grants: browser reports are anon only, everything internal is closed to API roles.
    IF has_function_privilege('authenticated', 'public.record_client_error(text,text,text,text,text,text)', 'EXECUTE')
       OR NOT has_function_privilege('anon', 'public.record_client_error(text,text,text,text,text,text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R164 record_client_error grants';
    END IF;
    FOREACH v_fn IN ARRAY ARRAY[
        'public._upsert_error_log(text,text,text,text,text,text,text)', 'public._record_job_error(text,text,text,text)',
        'public._send_error_webhook(text)', 'public.set_error_webhook_config(text)', 'public.run_daily_error_check(timestamptz)'
    ] LOOP
        IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
            RAISE EXCEPTION 'FAIL: R164 % is executable by an API role', v_fn;
        END IF;
    END LOOP;
    IF has_table_privilege('authenticated', 'public.error_logs', 'SELECT') OR has_table_privilege('service_role', 'public.error_logs', 'SELECT')
       OR has_table_privilege('service_role', 'public.error_webhook_config', 'SELECT') THEN
        RAISE EXCEPTION 'FAIL: R164 direct table grants remain';
    END IF;
END $$;

-- Daily cap per source: client junk never blocks a job record.
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    FOR i IN 1..210 LOOP
        PERFORM public.record_client_error('E' || i, 'x', '/auth');
    END LOOP;
    SELECT count(*) INTO v_count FROM public.error_logs WHERE source = 'client';
    IF v_count <> 200 THEN
        RAISE EXCEPTION 'FAIL: R164 client cap expected 200, got %', v_count;
    END IF;
    PERFORM public._record_job_error('chronoledger-test', '단계', 'P0001', '처리 실패 12345');
    IF NOT EXISTS (SELECT 1 FROM public.error_logs WHERE source = 'job' AND origin = 'chronoledger-test'
                   AND error_name = 'SQLSTATE P0001' AND message = '단계: 처리 실패 #') THEN
        RAISE EXCEPTION 'FAIL: R164 job record missing after client cap';
    END IF;
    DELETE FROM public.error_logs;
END $$;

-- A swallowed failure inside the daily subscription job is recorded and the job still succeeds.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
BEGIN
    INSERT INTO auth.users(id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
    VALUES (v_user, 'authenticated', 'authenticated', 'r164-' || v_user || '@example.invalid', '', NOW(), NOW(), '{}'::jsonb, '{}'::jsonb);
    INSERT INTO public.subscription_templates(user_id, title, default_price, payment_method, cycle_type, billing_day, is_active, auto_confirm)
    VALUES (v_user, 'R164', 1000, 'GOOGLE_PLAY', 'MONTHLY_DAY', 1, true, true);
    PERFORM set_config('chronoledger.r164_user', v_user::text, true);
END $$;
CREATE FUNCTION pg_temp.r164_fail() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.user_id = current_setting('chronoledger.r164_user')::uuid THEN
        RAISE EXCEPTION 'forced failure for 98765';
    END IF;
    RETURN NEW;
END $$;
DELETE FROM public.expenses WHERE user_id = current_setting('chronoledger.r164_user')::uuid;
CREATE TRIGGER r164_fail BEFORE INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION pg_temp.r164_fail();
SELECT public.run_daily_subscription_automation();
DROP TRIGGER r164_fail ON public.expenses;
DO $$
BEGIN
    IF (SELECT sum(event_count) FROM public.error_logs WHERE source = 'job' AND origin = 'chronoledger-subscription-daily'
        AND error_name = 'SQLSTATE P0001' AND message LIKE '구독 회차 생성: forced failure for #') IS DISTINCT FROM 1 THEN
        RAISE EXCEPTION 'FAIL: R164 swallowed job failure not recorded (%)', (SELECT jsonb_agg(to_jsonb(e)) FROM public.error_logs e);
    END IF;
END $$;

-- A failed auto confirm stays PLANNED and never stops the next user, even when the error itself cannot be recorded.
DELETE FROM public.error_logs;
DO $$
DECLARE
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
    v_user UUID;
    v_tpl UUID;
BEGIN
    FOR i IN 1..2 LOOP
        v_user := gen_random_uuid();
        INSERT INTO auth.users(id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
        VALUES (v_user, 'authenticated', 'authenticated', 'r164-' || v_user || '@example.invalid', '', NOW(), NOW(), '{}'::jsonb, '{}'::jsonb);
        UPDATE public.user_finances SET total_asset = 100000 WHERE user_id = v_user;
        INSERT INTO public.subscription_templates(user_id, title, cycle_type, interval_days, default_price, payment_method, auto_confirm)
        VALUES (v_user, 'R164 auto', 'INTERVAL_30', 30, 1000, 'GOOGLE_PLAY', true) RETURNING id INTO v_tpl;
        DELETE FROM public.expenses WHERE template_id = v_tpl;
        INSERT INTO public.expenses(user_id, template_id, title, category, status, target_date, original_price, final_amount, payment_method, point_platform, created_at)
        VALUES (v_user, v_tpl, 'R164 auto', '정기 구독', 'PLANNED', v_today, 1000, 1000, 'GOOGLE_PLAY', 'GOOGLE_PLAY', NOW() - INTERVAL '3 days');
        PERFORM set_config(CASE i WHEN 1 THEN 'chronoledger.r164_fail_user' ELSE 'chronoledger.r164_ok_user' END, v_user::text, true);
    END LOOP;
END $$;
CREATE FUNCTION pg_temp.r164_fail_confirm() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status = 'CONFIRMED' AND NEW.user_id = current_setting('chronoledger.r164_fail_user')::uuid THEN
        RAISE EXCEPTION 'forced confirm failure for 98765';
    END IF;
    RETURN NEW;
END $$;
CREATE FUNCTION pg_temp.r164_fail_log() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'forced log failure';
END $$;
CREATE TRIGGER r164_fail_confirm BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION pg_temp.r164_fail_confirm();
CREATE TRIGGER r164_fail_log BEFORE INSERT ON public.error_logs FOR EACH ROW EXECUTE FUNCTION pg_temp.r164_fail_log();
SELECT public.run_daily_subscription_automation();
DROP TRIGGER r164_fail_log ON public.error_logs;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.error_logs)
       OR (SELECT count(*) FROM public.expenses WHERE user_id = current_setting('chronoledger.r164_ok_user')::uuid AND status = 'CONFIRMED') <> 1
       OR EXISTS (SELECT 1 FROM public.expenses WHERE user_id = current_setting('chronoledger.r164_fail_user')::uuid AND status <> 'PLANNED') THEN
        RAISE EXCEPTION 'FAIL: R164 unrecorded failure changed the auto confirm result';
    END IF;
END $$;
SELECT public.run_daily_subscription_automation();
DROP TRIGGER r164_fail_confirm ON public.expenses;
DO $$
BEGIN
    IF (SELECT sum(event_count) FROM public.error_logs WHERE source = 'job' AND origin = 'chronoledger-subscription-daily'
        AND error_name = 'SQLSTATE P0001' AND message = '자동 확정: forced confirm failure for #') IS DISTINCT FROM 1
       OR EXISTS (SELECT 1 FROM public.expenses WHERE user_id = current_setting('chronoledger.r164_fail_user')::uuid AND status <> 'PLANNED') THEN
        RAISE EXCEPTION 'FAIL: R164 swallowed auto confirm failure not recorded (%)', (SELECT jsonb_agg(to_jsonb(e)) FROM public.error_logs e);
    END IF;
END $$;

-- Alert: Discord URLs only, silent without errors or webhook, yesterday/24h windows, 90-day purge.
DO $$
DECLARE
    v_now TIMESTAMPTZ := '2031-03-10 00:20:30+00';
    v_bad TEXT;
    v_jobid BIGINT;
BEGIN
    DELETE FROM public.error_logs;
    DELETE FROM public.error_webhook_config;
    FOREACH v_bad IN ARRAY ARRAY[
        'http://discord.com/api/webhooks/1/abc', 'https://discord.com.evil.example/api/webhooks/1/abc',
        'https://evil.example/?https://discord.com/api/webhooks/1/abc', 'https://discord.com/api/webhooks/1/abc?wait=1'
    ] LOOP
        BEGIN
            PERFORM public.set_error_webhook_config(v_bad);
            RAISE EXCEPTION 'FAIL: R164 webhook URL accepted: %', v_bad;
        EXCEPTION WHEN check_violation THEN NULL;
        END;
    END LOOP;

    INSERT INTO public.error_logs(kst_date, source, fingerprint, origin, error_name, event_count, first_seen_at, last_seen_at) VALUES
        ('2031-03-09', 'client', repeat('a', 64), '/auth', 'TypeError', 3, v_now, v_now),
        ('2030-12-11', 'client', repeat('b', 64), '/auth', 'TypeError', 1, v_now, v_now),
        ('2030-12-10', 'client', repeat('c', 64), '/auth', 'TypeError', 1, v_now, v_now);
    IF public.run_daily_error_check(v_now) THEN
        RAISE EXCEPTION 'FAIL: R164 alert sent without a webhook';
    END IF;
    IF (SELECT min(kst_date) FROM public.error_logs) <> '2030-12-11'::date THEN
        RAISE EXCEPTION 'FAIL: R164 90-day purge boundary';
    END IF;

    -- Without pg_net (a new local database) registration fails with a clear error. A stand-in then covers the rest, rolled back at the end.
    IF to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
        BEGIN
            PERFORM public.set_error_webhook_config('https://discord.com/api/webhooks/123/abc');
            RAISE EXCEPTION 'FAIL: R164 webhook registered without pg_net';
        EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;
        END;
        CREATE SCHEMA IF NOT EXISTS net;
        CREATE FUNCTION net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer)
            RETURNS bigint LANGUAGE sql AS 'SELECT 1::bigint';
    END IF;
    PERFORM public.set_error_webhook_config(' https://discord.com/api/webhooks/123/abc-DEF_1 ');
    IF (SELECT last_sent_at FROM public.error_webhook_config) IS NULL THEN
        RAISE EXCEPTION 'FAIL: R164 registration did not send the test message';
    END IF;
    IF NOT public.run_daily_error_check(v_now) THEN
        RAISE EXCEPTION 'FAIL: R164 yesterday screen errors did not alert';
    END IF;
    IF public.run_daily_error_check(v_now + INTERVAL '1 day') THEN
        RAISE EXCEPTION 'FAIL: R164 alert repeated for an older day';
    END IF;

    -- Swallowed job failures count once: inside the window only.
    DELETE FROM public.error_logs;
    INSERT INTO public.error_logs(kst_date, source, fingerprint, origin, error_name, first_seen_at, last_seen_at)
    VALUES ('2031-03-10', 'job', repeat('d', 64), 'chronoledger-subscription-daily', 'SQLSTATE P0001', '2031-03-09 23:50+00', '2031-03-09 23:50+00');
    IF NOT public.run_daily_error_check(v_now) OR public.run_daily_error_check(v_now + INTERVAL '1 day') THEN
        RAISE EXCEPTION 'FAIL: R164 swallowed job failure window';
    END IF;

    -- Whole-job failures, including a run that never started (no start_time).
    DELETE FROM public.error_logs;
    SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'chronoledger-push-retry';
    INSERT INTO cron.job_run_details(jobid, runid, database, username, command, status, return_message, start_time, end_time) VALUES
        (v_jobid, 9000000000001, current_database(), current_user, 'x', 'succeeded', '', '2031-03-09 00:19+00', '2031-03-09 00:19+00'),
        (v_jobid, 9000000000002, current_database(), current_user, 'x', 'failed', 'job startup timeout', NULL, NULL),
        (v_jobid, 9000000000003, current_database(), current_user, 'x', 'failed', E'ERROR:  boom 777\nDETAIL:  Failing row contains (secret memo)', '2031-03-09 12:00+00', '2031-03-09 12:00+00'),
        (v_jobid, 9000000000004, current_database(), current_user, 'x', 'succeeded', '', '2031-03-10 00:19+00', '2031-03-10 00:19+00');
    IF NOT public.run_daily_error_check(v_now) OR public.run_daily_error_check(v_now + INTERVAL '1 day') THEN
        RAISE EXCEPTION 'FAIL: R164 failed cron runs window';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'chronoledger-error-check' AND schedule = '20 0 * * *') THEN
        RAISE EXCEPTION 'FAIL: R164 cron schedule missing';
    END IF;

    PERFORM public.set_error_webhook_config(NULL);
    IF EXISTS (SELECT 1 FROM public.error_webhook_config) THEN
        RAISE EXCEPTION 'FAIL: R164 webhook not removed';
    END IF;
    INSERT INTO public.error_logs(kst_date, source, fingerprint, origin, error_name, message, app_version, event_count, first_seen_at, last_seen_at) VALUES
        ('2031-03-09', 'client', repeat('e', 64), '/auth', 'TypeError', 'm', '1.0.0', 2, v_now, v_now),
        ('2031-03-10', 'client', repeat('f', 64), '/auth', 'TypeError', 'm', '1.0.1', 1, v_now, v_now),
        ('2031-03-01', 'client', repeat('0', 64), '/auth', 'RangeError', 'old', NULL, 1, v_now, v_now);
END $$;

-- Admin report: admins only, grouped rows, first line of the job error only.
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    PERFORM public.get_admin_error_report(7);
    RAISE EXCEPTION 'FAIL: R164 non-admin read the error report';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'other_user_id', 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    v_report JSONB := public.get_admin_error_report(7, '2031-03-10 01:00+00');
    v_job JSONB;
BEGIN
    IF jsonb_array_length(v_report -> 'errors') <> 1 OR (v_report ->> 'client_event_total')::int <> 3
       OR v_report #>> '{errors,0,events}' <> '3' OR v_report #> '{errors,0,versions}' <> '["1.0.0", "1.0.1"]'::jsonb
       OR (v_report ->> 'webhook_configured')::boolean THEN
        RAISE EXCEPTION 'FAIL: R164 report errors (%)', v_report;
    END IF;
    SELECT j INTO v_job FROM jsonb_array_elements(v_report -> 'jobs') j WHERE j ->> 'name' = 'chronoledger-push-retry';
    IF (v_job ->> 'failed_runs')::int <> 2 OR v_job ->> 'last_error' <> 'ERROR:  boom #'
       OR (v_job ->> 'last_run_at')::timestamptz <> '2031-03-10 00:19+00'::timestamptz THEN
        RAISE EXCEPTION 'FAIL: R164 report job (%)', v_job;
    END IF;
    BEGIN
        PERFORM public.get_admin_error_report(8);
        RAISE EXCEPTION 'FAIL: R164 invalid period accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
\echo PASS: R164 anonymous masked error log, caps, swallowed job failures, Discord alert windows, purge, grants and admin report

-- R171: PENDING game/schedule/character requests are capped per user and kind (5/20/20); admins are exempt.
DO $$
DECLARE
    v_user UUID := gen_random_uuid();
    v_other UUID := gen_random_uuid();
    v_game UUID;
    v_case RECORD;
    v_insert TEXT;
    v_count INTEGER;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claims', '', true);
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data)
    SELECT u, 'authenticated', 'authenticated', 'r171-' || replace(u::text, '-', '') || '@example.invalid', '', '{}'::jsonb, '{}'::jsonb
    FROM unnest(ARRAY[v_user, v_other]) u;
    INSERT INTO public.games(name, default_icon_url, status)
    VALUES ('R171 game ' || v_user, '/assets/games/r171.webp', 'APPROVED') RETURNING id INTO v_game;

    IF has_function_privilege('authenticated', 'public.enforce_pending_request_limit()', 'EXECUTE') THEN
        RAISE EXCEPTION 'FAIL: R171 trigger function is callable';
    END IF;

    FOR v_case IN SELECT * FROM (VALUES
        ('game_requests', 5, '게임', 'INSERT INTO public.game_requests(user_id, name) SELECT $1, ''r171 '' || g FROM generate_series(1, $3) g WHERE $2 IS NOT NULL'),
        ('schedule_requests', 20, '일정', 'INSERT INTO public.schedule_requests(user_id, game_id, title, schedule_type, start_date, end_date) SELECT $1, $2, ''r171 '' || g, ''VERSION'', ''2031-01-01'', ''2031-01-02'' FROM generate_series(1, $3) g'),
        ('character_requests', 20, '캐릭터', 'INSERT INTO public.character_requests(user_id, game_id, name) SELECT $1, $2, ''r171 '' || g FROM generate_series(1, $3) g')
    ) AS t(tbl, cap, label, ins) LOOP
        v_insert := v_case.ins;
        PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);

        -- One statement over the cap fails as a whole; exactly the cap passes; the next one fails.
        SET LOCAL ROLE authenticated;
        BEGIN
            EXECUTE v_insert USING v_user, v_game, v_case.cap + 1;
            RAISE EXCEPTION 'FAIL: R171 % bulk insert passed the cap', v_case.tbl;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> format('검토 대기 중인 %s 요청은 최대 %s건까지 등록할 수 있습니다. 검토가 끝나면 다시 제출해 주세요.', v_case.label, v_case.cap) THEN RAISE; END IF;
        END;
        EXECUTE v_insert USING v_user, v_game, v_case.cap;
        BEGIN
            EXECUTE v_insert USING v_user, v_game, 1;
            RAISE EXCEPTION 'FAIL: R171 % accepted cap + 1', v_case.tbl;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM NOT LIKE '검토 대기 중인 %' THEN RAISE; END IF;
        END;
        -- Someone else's id fails on RLS, not on that user's count.
        PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_other, 'role', 'authenticated')::text, true);
        BEGIN
            EXECUTE v_insert USING v_user, v_game, 1;
            RAISE EXCEPTION 'FAIL: R171 % inserted for another user', v_case.tbl;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
        -- Another user is unaffected.
        PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_other, 'role', 'authenticated')::text, true);
        EXECUTE v_insert USING v_other, v_game, 1;
        RESET ROLE;

        -- A processed request frees exactly one slot.
        EXECUTE format('UPDATE public.%1$I SET request_status = ''REJECTED'' WHERE id = (SELECT id FROM public.%1$I WHERE user_id = $1 LIMIT 1)', v_case.tbl) USING v_user;
        PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
        SET LOCAL ROLE authenticated;
        EXECUTE v_insert USING v_user, v_game, 1;
        BEGIN
            EXECUTE v_insert USING v_user, v_game, 1;
            RAISE EXCEPTION 'FAIL: R171 % freed more than one slot', v_case.tbl;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM NOT LIKE '검토 대기 중인 %' THEN RAISE; END IF;
        END;
        -- Admins are exempt.
        PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated', 'app_metadata', jsonb_build_object('role', 'admin'))::text, true);
        EXECUTE v_insert USING v_user, v_game, 1;
        RESET ROLE;
        EXECUTE format('SELECT count(*) FROM public.%I WHERE user_id = $1 AND request_status = ''PENDING''', v_case.tbl) INTO v_count USING v_user;
        IF v_count <> v_case.cap + 1 THEN
            RAISE EXCEPTION 'FAIL: R171 % pending count %', v_case.tbl, v_count;
        END IF;
    END LOOP;
END $$;
SELECT set_config('request.jwt.claim.sub', :'test_user_id', true);
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'test_user_id', 'role', 'authenticated')::text, true);
\echo PASS: R171 pending game/schedule/character requests are capped per user and kind, freed on review, admins exempt

-- R169: history of applied SQL files. API roles have no access; the privileged role adds one row per run.
DO $$
DECLARE
    v_role TEXT;
BEGIN
    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
        IF has_table_privilege(v_role, 'public.schema_migration_log', 'SELECT, INSERT, UPDATE, DELETE') THEN
            RAISE EXCEPTION 'FAIL: R169 % can access schema_migration_log', v_role;
        END IF;
    END LOOP;
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.schema_migration_log'::regclass) THEN
        RAISE EXCEPTION 'FAIL: R169 schema_migration_log RLS is off';
    END IF;
    INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R169_TEST'), ('MIGRATION_R169_TEST');
    IF (SELECT count(*) FROM public.schema_migration_log
        WHERE name = 'MIGRATION_R169_TEST' AND applied_at IS NOT NULL AND NOT is_backfilled) <> 2 THEN
        RAISE EXCEPTION 'FAIL: R169 a re-run must add its own row';
    END IF;
    BEGIN
        INSERT INTO public.schema_migration_log (name) VALUES ('MIGRATION_R169_TEST.sql');
        RAISE EXCEPTION 'FAIL: R169 name with an extension accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.schema_migration_log (name, applied_at) VALUES ('MIGRATION_R169_TEST', NULL);
        RAISE EXCEPTION 'FAIL: R169 a new run without applied_at accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;
\echo PASS: R169 schema_migration_log grants, RLS, re-run rows and name check

-- R180: definitions removed by MIGRATION_R180 stay removed. Pausing a template is covered by the FR-052 block above.
DO $$
BEGIN
    IF (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname = 'process_expense_payment') <> 1 THEN
        RAISE EXCEPTION 'FAIL: R180 process_expense_payment must have one signature';
    END IF;
    IF to_regproc('public.cancel_planned_expenses_on_template_deactivation') IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: R180 the legacy subscription pause trigger function is back';
    END IF;
END $$;
\echo PASS: R180 no legacy payment overload or subscription pause trigger

ROLLBACK;
\echo PASS: all smoke-test fixtures and mutations rolled back
