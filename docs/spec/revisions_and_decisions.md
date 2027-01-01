# 통합 기획 및 아키텍처 명세서 (revisions_and_decisions.md)

본 문서는 데스크톱(Tauri v2) 및 모바일(PWA) 크로스 플랫폼 가계부 & 게임 스케줄 통합 관리 애플리케이션의 기획 및 아키텍처 명세서입니다[cite: 5, 9]. 내장 SQL에 대한 정적 검토에서 확인된 결함을 반영했으며, 아래 SQL은 실제 PostgreSQL/Supabase 실행 검증을 거치지 않았습니다. 사용자 결정은 문서 말미에 정리합니다.

본 문서는 제품 비전과 기획 결정을 기록한다. 상세 요구사항은 `md/SRS.md`, 기능/UI 요약은 `md/SPEC.md`, 실행 가능한 DB 초안은 `md/SCHEMA.sql`을 각각 기준으로 삼는다. 문서 간 충돌이 있으면 최신 날짜의 결정 보완과 SRS를 우선하며, 아래 복사된 과거 SQL은 참고용이다.

## R172 총자산보다 큰 결제 허용 기준 통일 결정 (2027-01-02)

- 배경: 총자산은 카드 결제·마이너스 통장 때문에 음수를 허용함(SRS FR-004, 아래 2.1절). 실제로는 내 지갑 결제·자동 확정·설정 입력·수익 삭제만 음수를 허용하고, 네이버페이 자동 충전만 총자산이 모자라면 거부했음(`R112` `F2`).
- D1(사용자 확정 2027-01-02, 「모두 허용」): 모든 결제 방식에서 총자산이 모자라도 결제를 막지 않음. 네이버페이 자동 충전도 총자산을 음수로 내려가며 차감함. 총자산 기본값이 0원이라 막으면 총자산을 입력하지 않은 사용자가 결제를 기록할 수 없음.
- D2: 네이버페이 충전으로 총자산이 음수가 되면 지출 창의 결제 미리보기에 결제 후 총자산을 표시함. 결제 버튼은 막지 않음.
- 유지: 스토어 포인트와 네이버페이 잔액은 음수가 될 수 없음. 10,000원 단위 올림 충전, 환불 시 네이버페이 잔액으로 복원하는 규칙, 원장 기록도 그대로임.
- 총자산 행이 없는 사용자는 내 지갑 결제와 같이 `사용자 자산 설정이 없습니다.`로 거부함.

## R162 비밀번호 재설정 결정 (2026-12-31)

- **배경**: 이메일 가입·로그인은 있으나 비밀번호를 잊으면 되찾을 길이 없음. 앱은 웹·PWA·데스크톱(Tauri)·베타 네 곳에서 열리고 인증 흐름은 PKCE임
- **방식(메일 인증번호, 사용자 확정 2026-12-31)**: 로그인 화면의 「비밀번호를 잊으셨나요?」 → `/auth/reset-password`에서 ① 이메일 입력·인증번호 요청 ② 메일로 받은 숫자와 새 비밀번호 입력 ③ 완료 후 새 비밀번호로 로그인. 보던 화면을 떠나지 않으므로 콜백 주소·딥링크(`gachanote://`)·Redirect URL 설정을 쓰지 않음
- **서버 호출**: `resetPasswordForEmail(email)` → `verifyOtp({ email, token, type: "recovery" })` → `updateUser({ password })` → `signOut({ scope: "local" })`. SQL·RLS·RPC·Edge Function 변경 없음
- **복구 세션 분리**: 인증번호를 확인하면 Supabase가 로그인 세션을 만듦. 이 세션은 저장하지 않는 전용 클라이언트(`createRecoveryClient()`, `persistSession: false`, `autoRefreshToken: false`, 별도 `storageKey`)에만 두고 비밀번호 변경 뒤 끊음. 앱 로그인 상태(`AuthProvider`)·대시보드 이동·베타 관리자 확인에 영향이 없고, 중간에 그만둬도 로그인된 상태가 남지 않음. 전용 클라이언트는 `src/lib/supabase/client.ts`에서만 만듦(단일 클라이언트 규칙의 유일한 예외)
- **다른 기기 로그아웃**: 비밀번호가 바뀌면 Supabase Auth가 그 계정의 다른 세션을 모두 끊음. 이미 발급된 접근 토큰은 만료(기본 1시간)까지 유효할 수 있음
- **가입 여부 비노출**: 가입되지 않은 이메일도 서버가 성공으로 응답함. 화면은 항상 「가입된 이메일이면 인증번호를 보냈습니다」로 안내함. 발송 간격(기본 1분) 제한은 가입된 이메일에만 걸리므로 같은 안내로 합침. Auth API를 직접 부르면 여전히 구분되며, 이는 Supabase 쪽 한계임
- **Google로만 가입한 계정**: 같은 절차로 비밀번호를 정하면 Google 로그인은 그대로 두고 이메일 로그인도 쓸 수 있게 됨. 첫 화면에 Google 가입자는 재설정 없이 Google로 로그인하면 된다고 안내함
- **다시 이어 하기**: 메일을 보러 간 사이 PWA가 종료돼도 「이미 인증번호를 받았어요」로 요청 없이 2단계로 들어갈 수 있음. 인증번호는 한 번만 쓸 수 있으므로, 확인된 뒤 새 비밀번호만 거절되면(너무 약함·이전과 같음) 번호를 다시 묻지 않고 비밀번호만 다시 받음
- **공개 범위**: 로그아웃 상태 화면이라 관리자 로그인을 전제로 하는 `BetaFeatureGate`를 쓸 수 없음. `main` 병합 시 베타 주소, `release.bat` 배포 시 전체에 공개함. 로그인한 사용자가 열면 가입 화면과 같이 `/dashboard`로 보냄
- **선행 조건(사용자, Supabase 대시보드)**: 배포 전에 아래가 끝나야 함. 안 되면 일반 이용자에게 인증번호가 가지 않음
  1. **사용자 지정 SMTP 연결**: 기본 메일 서비스는 Supabase 조직 팀원 주소로만, 시간당 2통까지 보냄. 2026-06-03 이후 만든 무료 프로젝트(이 프로젝트는 2026-10-02)는 SMTP 연결 전에는 메일 문구도 바꿀 수 없음
  2. **Reset password 메일 문구**: 링크(`{{ .ConfirmationURL }}`)를 빼고 인증번호(`{{ .Token }}`)를 넣음
- **기각**:
  - 메일 링크 + PKCE `code` 교환: 요청한 브라우저에만 검증값이 있어 다른 기기·메일 앱 내장 브라우저·설치형 PWA·데스크톱에서 연 링크가 실패함
  - 메일 링크 + `token_hash`: 다른 기기에서도 되지만 데스크톱·PWA에서 브라우저로 화면이 갈라지고, 베타·운영 주소별 Redirect URL 관리가 필요함. 메일 문구 변경이 필요한 점은 인증번호와 같음
  - 데스크톱 딥링크 복귀: 메일을 휴대폰에서 열면 동작하지 않음
  - 재설정 후 자동 로그인: 공용 PC에서 재설정만 하고 떠나도 로그인이 남음
- **범위 밖**: 로그인한 상태의 비밀번호 변경(설정 화면), 최소 비밀번호 길이 상향(가입과 같은 6자 유지, `R50` 안건)

## R158·R159 매월 구독 청구 회차·버전 패스 자동 확정일 결정 (2026-12-31)

- **배경(`R158`)**: 매월 구독 회차는 달 표시(`billing_cycle`)로 중복을 막는데, 이 표시는 생성될 때 정해진 뒤 바뀌지 않음. 청구일을 바꿔도 남은 예정은 옛 날짜에 있고, 직접 다른 달로 옮겨 확정하면 표시가 옛 달로 남아 방금 결제한 날짜 무렵에 같은 예정이 다시 생김(예: 1월 5일 예정, 청구일 25일로 변경, 12월 25일로 옮겨 22일에 확정 → 12월 25일 예정이 또 생기고 1월 25일은 건너뜀). 예정 취소도 같은 문제가 있음
- **배경(`R159`)**: 자동 생성된 버전 패스 회차는 `target_date`가 버전 시작일이고, 자동 확정만 이 값을 결제일로 씀. 화면·예산·알림은 종료일을 결제일로 봄(`R156`)
- **청구일 변경(`R158`, 사용자 확정 2027-01-01, 「함께 옮김」)**: 청구일을 바꾸면 아직 오지 않은 예정 회차도 새 청구일 기준 가장 가까운 다음 회차로 옮기고 달 표시를 함께 맞춤. 다만 새 청구일이 그 회차의 달에서 이미 지났으면 그 달 예정은 옛 날짜 그대로 두고 다음 달부터 새 청구일을 적용함(사용자 확정 2027-01-01. 예: 1월 3일에 5일→2일로 바꾸면 1월 5일 예정 유지, 다음은 2월 2일). 직접 옮긴 날짜(이전 청구일과 다른 날짜)와 이미 지난 예정은 그대로 둠. `R157`의 「맞춰 둔 날짜만 따라감」 규칙과 같음
- **확정·취소 시 달 표시(`R158`)**: 예정일을 다른 달로 옮긴 회차를 확정하거나 취소할 때, 옮긴 예정일이 현재 청구일과 7일 이내면 그 청구일의 달로 표시를 바꿈. 그 달에 이미 다른 회차가 있거나 7일보다 멀면 원래 표시를 유지함. 판단에는 실제 결제일이 아니라 예정일을 씀(예정일을 옮기지 않은 조기 결제는 원래 회차의 결제임)
- **되돌아가지 않음(`R158`)**: 새 회차는 이미 확정된 가장 늦은 달보다 앞선 달로 만들지 않음
- **자동 확정일(`R159`)**: 버전 패스는 종료일(기간이 없으면 예정일)에 자동 확정하고 결제일도 그 날짜로 기록함. 보정 창 2일·당일 생성 제외·금액·적립 규칙(`R107` D8·D9)과 다른 주기의 기준일(`target_date`)은 바꾸지 않음
- **유지**: 금액·포인트·결제 RPC 시그니처·RLS·테이블 구조·앱 화면은 바꾸지 않음. 이미 시작일로 확정된 버전 패스와 이미 중복 생성된 예정은 고치지 않음
- **한계**: 청구일을 바꾸지 않고 예정일을 다음 달 청구일 7일 이내까지 미루면 확정·취소 모두 그 달 회차로 보므로 다음 예정은 그다음 달이 됨. 새 청구일이 이미 지나 옛 날짜로 남긴 예정은 직접 옮긴 날짜와 구분되지 않아, 같은 달에 청구일을 또 바꿔도 움직이지 않음. 월말에서 월초로 바꾸면 결제가 붙을 수 있음(예: 12월 28일에 31일→1일로 바꾸면 12월 31일 예정이 남고 다음은 1월 1일). 청구일 변경으로 날짜가 옮겨져도 편집 창에서 저장된 버전 연결(`schedule_id`)은 그대로임. 버전 종료일이 2일 보정 창보다 과거로 앞당겨지면 버전 패스는 자동 확정되지 않고 지난 예정으로 남음. 적용 전에 청구일을 바꿔 옛 날짜로 남은 예정은 자동으로 옮기지 않으며, 옮기지 않고 미리 확정하면 중복은 생기지 않지만 한 달을 건너뛸 수 있음
- **기각**: 청구일을 바꿔도 예정 날짜를 유지하는 안(사용자 미선택, 매번 직접 옮겨야 함), 이미 지난 날로 바꿀 때 그 달 예정을 다음 달로 넘기는 안(사용자 미선택, 그 달 결제를 확정할 예정이 사라짐), 가장 가까운 청구일로 거리 제한 없이 맞추는 안(청구일 변경 없이 2주 넘게 앞당긴 결제에서 원래 예정이 다시 생김), 결제일로 달 표시를 정하는 안(정상 조기 결제가 앞 달로 바뀜), 자동 생성 회차의 `target_date`를 종료일로 바꾸는 안(기존 행 백필과 `R157` 동기화 규칙 재검토 필요, 결제일 판정은 이미 종료일 우선)

## R179 유저 통계 일별 접속 추이·선 그래프 결정 (2026-12-31)

- **요청**: 유저 통계(`/admin/stats`)에 최근 30일 일별 접속량을 추가하고, 신규 가입 추이와 함께 선 그래프로 표시함
- **접속량의 뜻**: 그날(KST) 한 번 이상 접속한 로그인 유저 수(중복 제외). 원천은 날짜별 기록이 남는 `user_usage_daily`(`R146`)이며, 그날 행이 하나라도 있으면 접속으로 셈. 관리자·시뮬레이션 봇·탈퇴 처리 계정은 기존 통계와 같은 기준으로 제외함
- **전달 방식**: `get_admin_user_stats` 응답에 `daily_active_users_30d`(30개, 날짜 오름차순, `{date, count}`) 키만 추가함. 시그니처·권한·기존 키·테이블·수집 방식은 바꾸지 않음
- **기록 없는 날**: 남아 있는 첫 기록일보다 앞선 날은 `0`이 아니라 `null`로 돌려주고 그래프에서도 선을 잇지 않음. 수집 시작 전을 접속 0명으로 잘못 읽지 않게 하기 위함임
- **적용 순서**: DB와 앱 중 무엇을 먼저 적용해도 됨. DB 미적용이면 접속 추이 자리에만 안내 문구를 보이고 나머지 통계는 그대로 동작함
- **한계**: 사용 통계 수집을 끈 유저와 게스트는 빠짐. 게스트·접속 수단 테이블은 처음·마지막 접속 시각만 남겨 지난 날짜별 인원을 되살릴 수 없음. 로그인·직접 활동까지 합치는 「오늘 활성 (DAU)」과 오늘 값이 다를 수 있어 화면에 기준을 적음. 지난 날짜의 값도 나중에 줄 수 있음(유저가 수집을 끄면 기존 기록이 지워지고, 탈퇴 신청·관리자 승격 계정은 지난 날짜에서도 빠짐). 수집 기능(`R146`) 이전 버전 앱을 계속 쓰는 유저도 기록이 없어 빠짐
- **기각**: 마지막 활동 시각(DAU 원천)으로 과거를 채우는 안(다시 접속하면 지난 날짜에서 사라져 과거가 실제보다 적게 나옴), 접속 전용 테이블 신설(같은 기록이 이미 있고 과거 자료가 없음), 화면 조회 횟수 합계(한 사람의 반복 이동에 크게 흔들림)

## R157 버전 일정 변경 시 직접 정한 결제 예정일 유지 결정 (2026-12-31)

- **배경**: 관리자가 `VERSION` 일정 날짜를 바꾸면 `sync_version_expenses_trigger()`가 연결된 `PLANNED` 지출을 모두 버전 기간으로 덮어씀. 예정일을 하루로 정한 지출은 `target_date`가 새 시작일, `end_date`가 새 종료일이 되어 정한 날짜가 사라지고, 결제일·예산 달(`end_date` 기준, `R156`)도 버전 종료일로 넘어감.
- **날짜 규칙(사용자 확정 2026-12-31, 「시작·종료일이면 따라감」)**:
  - 하루짜리 예정(시작일 = 종료일 또는 기간 없음): 예정일이 이전 버전 시작일이면 새 시작일, 이전 종료일이면 새 종료일로 옮김. 그 밖의 날짜는 직접 정한 것으로 보고 그대로 둠
  - 버전 기간과 같은 기간을 가진 예정(버전 패스·자동 생성 회차·버전 기간 패키지): 현행처럼 새 기간을 따름. 결제일은 종료일 기준(`R156`)이라 새 종료일이 됨
  - 버전 패스(자동 생성 회차 또는 픽업 연결 없이 예정일 = 기간 종료일)는 취소 후 복구 등으로 기간이 어긋나 있어도 다음 변경 때 새 기간으로 맞춤
  - 패스가 아니면서 버전과 다른 여러 날 기간을 가진 예정(예: 픽업 기간): 그대로 둠
  - 하루짜리로 등록된 버전: 자동 생성 회차만 새 기간을 따르고, 나머지 하루짜리 예정은 새 시작일의 하루짜리로 옮김
- **새 기간 밖으로 남는 날짜**: 버전이 연기돼 직접 정한 날짜가 새 시작일보다 앞서도 날짜와 버전 연결을 유지함. 임의로 옮기면 사용자가 정한 날짜가 다시 사라지기 때문임
- **유지**: `VERSION` 외 종류의 동기화, `CONFIRMED`·`CANCELLED` 보존, 금액·포인트·결제 RPC, 자동 확정 기준(`R159`)은 바꾸지 않음
- **한계**: 이미 덮어써진 날짜는 원래 값이 저장돼 있지 않아 복구하지 않음. 그런 행은 버전 기간과 같은 기간을 가지므로 앞으로도 새 기간을 따름. 예정일이 우연히 버전 시작일·종료일과 같으면 맞춘 것으로 보고 옮김. 취소 후 복구한 패스는 복구 시점이 아니라 다음 버전 변경 때 맞춰짐. 버전이 하루짜리이거나 하루로 줄었다가 다시 늘어난 경우, 직접 등록한 패스는 하루짜리 예정과 구분되지 않아 새 시작일의 하루짜리로 남고, 매월 구독 회차가 연결돼 있으면 버전 기간으로 늘어남. 새 기간 밖에 남은 예정을 편집 창에서 저장하면 날짜를 안 바꿔도 버전 연결이 끊김(앱 후속 `R178`)
- **기각**: 하루짜리 예정일을 항상 그대로 두는 안(사용자 미선택, 버전 연기 때마다 직접 고쳐야 함), 버전이 움직인 일수만큼 예정일도 옮기는 안(직접 정한 날짜가 바뀜), 「직접 정함」 표시 열을 추가하는 안(기존 행을 구분할 수 없고 앱 변경·백필 필요)

## R177 앱 안 새 소식·버전 올림 기준 결정 (2026-12-31, Carbon 조건부 승인·반영)

- **상세 명세**: [`docs/r177-release-notes-and-versioning-spec.md`](../r177-release-notes-and-versioning-spec.md) §3·§9·§10
- **사용자 결정(U1)**: 버전 번호는 일반 이용자에게 달라지는 정도로 정함. 새 기능·달라진 점·꼭 알 일이 있으면 가운데 자리, 오류 수정·작은 개선·관리자 전용 변경은 끝자리, 첫 자리는 사용자가 선언할 때만 올림
- **사용자 결정(U2)**: 새 소식은 프로필 메뉴의 점으로만 알리고, 목록을 열면 점이 사라짐
- **기각**: 늘 끝자리만 올리는 현행 방식, 날짜 번호, 화면 위 배너, 팝업
- **Carbon 교차 검증(2026-12-31)**: `U1-A`·`U2-C`·`P1`~`P5`·1~3단계 분리 승인(기각 후보 중 우월 대안 없음). `R177-CREV-001`~`007`(`stamp` 멱등·형식 검사, `releasedAt` 당일 가입자 보호·Vitest 버전 폴백, 상단바↔설정 `useSyncExternalStore` 동기화, §9 클라우드 PR·로컬 Run·직접 커밋 통합 규칙 확정, 졸업 단계 Vitest 자기 충돌 방지, Actions UTF-8 출력·Node 24 정렬)을 명세 §8~§10에 반영함

## R176 관리자 게임별 캐릭터 이미지 출처 바로가기 및 툴바 폭 고정 결정 (2026-12-24)

- **상세 명세**: [`docs/r176-admin-character-source-link-spec.md`](../archive/specs/r176-admin-character-source-link-spec.md)
- **사용자 결정 (`D1`~`D3`)**:
  - `D1`: 출처 링크가 미등록인 게임을 선택해도 `캐릭터 관리` 상단 툴바의 `이미지 출처` 버튼은 동일 고정 폭의 비활성(`disabled`) 상태로 자리를 유지하고 안내 툴팁을 표시함
  - `D2`: 게임 전환 시 툴바 컨트롤 크기가 흔들리지 않도록 좌측 드롭다운 3종(`게임`·`희귀도`·`구분`)을 고정 폭(`truncate`)으로 통일하고, 우측 추가 버튼은 긴 `character_label`(최대 20자)에서도 넘침·잘림이 없도록 모든 게임에서 `+ 캐릭터 추가`로 문구·폭을 고정함(모달 제목·내부 라벨의 게임별 명칭은 현행 유지)
  - `D3`: 게임당 대표 링크 1개(`public.games.character_source_url TEXT NULL`, 공백 없는 `https://`·최대 2,048자 CHECK)를 저장하며, `캐릭터 관리` 툴바뿐 아니라 캐릭터 추가·수정 모달(픽업 전용 추가 모달 포함) 아이콘 영역에도 보조 바로가기 링크를 함께 표시함
- **아키텍처·폴백**: 기존 `public.games` RLS(승인 게임 읽기, 관리자 전용 쓰기) 유지, 미적용 DB(`42703`/`PGRST204`)에서 `daily_reset_time`을 보존하는 2단계 조회·저장 폴백 적용, Tauri 데스크톱에서는 `target="_blank"` 없이 `@tauri-apps/plugin-shell` `open()`만 호출해 이중 열림 방지

## R156 결제 예정 알림 기준일을 종료일로 통일 결정 (2026-12-22)

- **배경**: 지출 목록·주간 예정·기한 지난 예정·월 예산은 기간이 있는 `PLANNED` 지출의 결제일을 `end_date`로 보는데(`getBudgetDate()`), 결제 예정 알림(`EXPENSE_D1`·`EXPENSE_DUE_TODAY`)만 `target_date`로 셈. 버전 패스 회차와 버전에 연결된 패키지는 `target_date`가 버전 시작일이라, 새 버전이 시작하는 날 화면에 없는 「오늘 결제 예정」이 뜨고 정작 종료일에는 알림이 없었음(사용자 신고: 종료일 2027-02-04인 예정 8건이 2026-12-22 알림에 셈).
- **결정**: 두 알림의 결제일을 `COALESCE(end_date, target_date)`로 바꿔 화면·예산과 같은 규칙을 씀. 알림 팝업 목록과 아래 「처리된 결제 예정 알림 숨김」의 판정도 같은 규칙을 씀. 기간이 없는 지출은 `end_date`가 없거나 `target_date`와 같아 결과가 바뀌지 않음.
- **유지**: `target_date` 값, 결제·예산·자동 확정 계산, 알림 문구·설정은 바꾸지 않음. 이미 만들어진 시작일 기준 알림은 지우지 않으며 새 앱에서는 숨김 규칙으로 보이지 않음.
- **알려진 한계**: 자동 확정을 켠 버전 패스는 지금처럼 `target_date`(버전 시작일)에 결제되므로, 그 전날 오던 「내일 결제 예정」 알림은 오지 않게 됨(결제 당일 「자동 확정된 결제」 알림은 유지). 자동 확정이 실패해 `PLANNED`로 남으면 시작일에도 알림이 없고 종료 전날·당일에야 알림이 옴(지출 목록·예산에는 종료일 예정으로 계속 보임). 자동 확정 날짜 변경은 금전 동작이라 이 결정에 넣지 않음.
- **기각**: 버전 패스 회차의 `target_date`를 종료일로 바꾸는 안. 자동 확정 결제일·일정 이동 트리거까지 바뀌어 영향이 큼.
- **운영 순서**: SQL 적용 → 바로 `release.bat`. 새 앱을 받기 전에는 종료일 알림을 눌러도 팝업 목록에 기간 지출이 빠져 보임. 앱을 먼저 배포하면 SQL 적용 전까지 기간 지출의 결제 예정 알림이 숨겨지기만 하고 종료일 알림은 생기지 않음.

## 처리된 결제 예정 알림 숨김 결정 (2026-12-22)

- **배경**: 결제 예정 알림(`EXPENSE_D1`·`EXPENSE_DUE_TODAY`)은 KST 09:00에 `PLANNED`만 세어 만들지만, 그 뒤 지출을 확정해도 이미 만들어진 알림이 알림함·안읽음 배지에 남음. 전날 만든 「내일 결제 예정」은 다음 날 데스크톱 앱을 열 때 OS 알림으로도 뜰 수 있음.
- **결정**: 알림을 불러올 때 알림 대상일(`scheduled_for`)이 결제일인(R156 기준) `PLANNED` 지출이 하나도 없으면 그 결제 예정 알림을 알림함·배지·데스크톱 OS 알림에서 숨김. 확정·취소·삭제·날짜 이동 모두 같은 기준임.
- **유지**: 예정이 하나라도 남으면 그대로 보이고 팝업(R118-B)은 현행처럼 예정·결제 완료를 함께 보임. 지출 조회가 실패하면 숨기지 않음. 알림 행은 지우지 않으므로 취소 복구·새 등록·날짜 이동으로 그 날짜 예정이 다시 생기면 다시 보임(데스크톱 OS 알림은 다시 띄우지 않음).
- **범위 밖**: 이미 기기에 도착한 웹 푸시 회수, 알림 제목의 건수 재계산. DB 트리거로 알림 행을 지우는 안은 금전 경로(`expenses`)에 부작용이 붙고 운영 SQL 적용이 필요해 고르지 않음.

## R155 주기 콘텐츠 지정 필드 결정 (2026-12-21, Carbon 조건부 승인·반영)

- 상세 명세: [`docs/r155-recurring-content-flag-spec.md`](../archive/specs/r155-recurring-content-flag-spec.md). R153 일정 보기에서 같은 주기 콘텐츠(명조 `역경의 탑`)가 기간에 따라 버전 하위와 「상시·주기 콘텐츠」로 갈리던 문제 해결
- 사용자 결정: U1 관리자가 일정마다 「주기 콘텐츠」 지정(`game_schedules.is_recurring_content`, `CONTENTS` 전용) / U2 지정 콘텐츠는 기간과 관계없이 「상시·주기 콘텐츠」 한 곳, 같은 이름 한 행 / U3 기존 데이터는 이름 2회+ 반복 후보만 제안, 자동 확정 없음 / U4 지정 안 된 콘텐츠가 어느 버전에도 완전히 들어가지 않으면 「버전 밖 일정」
- 기각: 이름 반복 자동 판별, 현행 유지, 게임별 이름 목록 테이블, `content_kind` 열거형, `schedule_requests` 컬럼 추가(명세 §10)
- Opus 설계: `approve_schedule_request`에 `p_is_recurring_content BOOLEAN DEFAULT NULL`(단일 오버로드, 수정 요청 `NULL`은 대상 값 유지·종류 변경 시 `false`), 관리자 폼 같은 제목 지정 이력 미리 체크, 승인 화면은 체크했을 때만 새 인자 전송
- Carbon 교차 검증(PR #57 `#issuecomment-7914574759`): C1~C5 승인, 더 나은 후보 없음. `R155-CREV-001~006` 명세 §12 반영
- 운영 순서: SQL 적용 → 확인 쿼리 → 백필(관리자 선택) → 구현 PR 병합(베타) → `release.bat`

## R154 다크·라이트 기본 톤 조정 결정 (2026-12-21)

- 상세 명세: [`docs/r154-default-tone-spec.md`](../r154-default-tone-spec.md)
- 사용자 결정: D1 다크는 밝히고 라이트는 조금 어둡게 / D2 다크 첫 시안(배경 `#151a28`, 칸·카드 `#1f2537`, 테두리 `#2e3650`) / D3 라이트 수정안(배경 `#eff1f6`, 칸 `#f8f9fc`, 카드 `#f5f6fa`, 테두리 `#dadfe9`) / D4 R149 베타 기능 `default-tone-v2`로 먼저 공개
- 개정 2(2026-12-21 사용자 확정): D5 다크를 중성 회색 계열(배경 `#1b1d21`, 카드 `#212328`, 칸 `#23252a`, 테두리 `#34373e`)로, D6 캐릭터 필터 칩을 연한 파랑 선택·회색 비선택 칩 토큰으로 바꿈(베타 안). 명세 §10
- 개정 3(2026-12-21 사용자 요청): D7 라이트 선택 안 된 칩(바탕 `#d4d9e3`·테두리 `#b4bccb`·글자 `#343b4b`)과 라이트 `--border`(`#d2d7e2`)를 짙게 함(베타 안). D8 흰 분류 아이콘(필터 칩)에 어두운 원형 바탕 `#4b5368`(흰 아이콘 대비 1.42→7.67). 명세 §11
- Opus 설계: 캘린더 날짜 칸 전용 `--tile` 토큰, 다크 배지 대비 회귀 방지용 `--schedule-pickup`·`--schedule-broadcast` 토큰, 베타 값은 `html[data-tone="v2"]`에서만 적용
- 구현은 별도 커밋, 독립 Opus 리뷰

## R153 일정 보기 버전 트리 결정 (2026-12-21, Carbon 조건부 승인·반영)

- 상세 명세: [`docs/r153-schedule-version-tree-spec.md`](../r153-schedule-version-tree-spec.md). 2026-12-02 안 A로 없앤 버전별 계층 보기를 중복 없는 트리로 되살림
- 사용자 결정: D1 콘텐츠는 버전 기간에 완전히 들어가면 하위, 아니면 「상시·주기 콘텐츠」 / D2 「n월」 버전은 같은 트리에 「월 단위」 라벨 / D3 시작·종료 시각까지 같은 일정만 날짜 줄 1회 / D4 진행 중 버전만 기본 펼침
- Opus 제안(검증 대상): 부모 필드 없이 기간 판정, 픽업·방송·기타는 시작점 기준, 하루짜리 버전 부모 제외, 접힌 버전의 관심 일정 고정 노출, R149 베타 기능으로 먼저 배포
- Carbon 교차 검증(PR #53 `#issuecomment-7908316465`): Q1~Q5 승인, 기각 후보 중 더 나은 안 없음. 지적 `R153-CREV-001~007`(베타 경계 `fallback`·날짜 상한 `≤`·필터 빈 상태·정렬 전순서 키·`aria-controls`·연도 월형 제목·카드 배치)을 명세 §11에 반영
- 구현은 별도 PR(독립 Opus 리뷰)

## R152 단일 일정 종료 알림 제외 결정 (2026-12-20)

- 배경: 단일 일정(시작일 = 종료일)은 대개 영구 개방(시작일만 표시)·짧은 공식 방송이라 「내일 종료」 알림이 필요 없음(사용자 제기, 2026-12-20)
- **결정**: `FAVORITE_END_D1`(관심 일정 종료 1일 전) 생성 조건에 `start_date < end_date`를 추가해 단일 일정을 제외함. `FAVORITE_START`(시작 당일)는 단일 일정도 그대로 받음. 알림함 일정 팝업의 종료 목록도 같은 기준으로 단일 일정을 뺌
- 허용한 부작용: 같은 날 시작·종료 시각이 있는 일정도 제외됨(시작 알림이 있어 허용). 설정 토글·알림 종류 변경 없음
- 함께 처리: `R145` 비차단 지적 `R145-XREV-001`(TESTS 대칭 단언)·`002`(대표 제목 정렬을 표시 식과 일치)·`003`(일정 팝업 조회 전 상태 초기화)

## R151 후속 N2 관리자 접수 알림 건수 의미 변경 결정 (2026-12-20)

- 배경: `R151` 묶음 알림의 「대기 N건」은 접수 시점 `PENDING` 합계라, 관리자가 승인·반려·답변한 뒤에도 그날 행에 낡은 대기 건수가 남음(독립 리뷰 N2)
- **사용자 결정(2026-12-20)**: 문구를 「N건 접수됨」처럼 접수 건수 의미로 바꿈. 처리(승인·반려·답변) 때 알림 행을 다시 갱신하지는 않음
- **확정 설계**: 표시 건수를 「KST 오늘 접수된 요청·건의 수」로 바꿈 — 4개 요청 테이블에서 `created_at`이 KST 오늘(자정~다음 자정)인 행을 상태와 무관하게 셈. 처리해도 줄지 않으므로 처리 후 숫자가 어긋나 보이지 않음
  - 제목: `오늘 요청·건의 N건 접수됨`
  - 본문 예: `오늘 접수: 일정 2 · 캐릭터 1 · 건의 1. 요청 관리에서 확인하세요.`(0건 종류 생략, 순서 일정·캐릭터·게임·건의 유지)
  - 묶음 키·푸시 1회·안읽음 복귀·제출자 본인·삭제 대기 관리자 제외·내용 미노출·실패 격리는 `R151` 그대로
- 허용한 부작용: ① 어제 이전에 접수돼 아직 대기 중인 건은 숫자에 들어가지 않음(대기 현황은 요청 관리 화면에서 확인) ② 관리자 본인 제출도 다른 관리자 행의 합계엔 들어감(오늘 전체 접수 사실이라 허용) ③ 관리자가 요청 행을 삭제하면 다음 제출 때 숫자가 줄어듦 ④ 동시 제출 시 상대 미커밋 1건이 빠질 수 있는 기존 동시성 한계 유지
- **PR #50 리뷰 P3 반영(사용자 결정 2026-12-20)**: 일정·캐릭터·게임 요청도 건의(`enforce_daily_feedback_request_limit`)와 같이 비관리자 INSERT의 `created_at`을 `BEFORE INSERT` 트리거로 `NOW()`에 고정함. 이유: 오늘 접수 기준으로 세면 제출자가 과거 `created_at`을 넣어 관리자 알림을 숨길 수 있음(기존 `PENDING` 합계는 새 행이 늘 포함됐음). 관리자 판정은 건의와 같음(JWT `app_metadata.role = admin` 또는 `users.role = admin`), 관리자가 직접 넣는 행은 손대지 않음
- 함께 하지 않음: `R151` 리뷰 N3(일정·캐릭터 삽입·다음 KST 날짜 단언 보강)는 별도 처리

## R151 관리자 요청·건의 접수 알림 결정 (2026-12-19)

- 배경: 사용자의 일정·캐릭터·게임 요청과 건의 제출 시 관리자에게 가는 알림이 없음(처리 결과 알림은 요청자 방향만 있음). 상세: [`docs/r151-admin-request-notification-spec.md`](../archive/specs/r151-admin-request-notification-spec.md)
- **D1-A. 관리자별 KST 하루 1건 묶음**: 첫 제출 때 알림 생성·푸시, 같은 날 이후 제출은 같은 행의 대기 건수 갱신·안읽음 복귀만 함(재푸시 없음). 이유: 제출이 몰려도 푸시 폭주가 없고 본문이 현재 대기 건수를 보여 줌
- **D2-B. 수신 토글 없음**: 관리자는 항상 받음. 설정 화면·`notification_settings` 변경 없음. 웹 푸시는 기존 `push_enabled`·기기 구독 조건을 따름
- 공통: 제출자 본인·계정 삭제 대기 관리자 제외, 요청 제목·건의 내용·제출자 정보는 알림에 넣지 않음, 알림 실패는 제출을 막지 않음

## Claude 프로젝트 스레드의 다중 모델 Run 큐 운영 결정 (2026-12-14)

- 배경: 프로젝트 스레드 도입 후 큐 운영에 틈 4곳이 확인됨(프로젝트 스레드 「다중 Run 큐 점검」, 2026-12-14). ① 사용자 확인만 남은 `r141-desktop-autostart`가 활성 영역을 차지해 넓은 허용 파일(`src-tauri/**`·설정 페이지·`package.json`)로 §5.2 시작 블록 검사의 거짓 양성을 만듦 ② `R146` Step 5 통합 리뷰가 Step 1~4 병합·운영 적용·배포 뒤 사후 등록됨(선행 Step 순서를 강제하는 곳 없음) ③ Step PR들이 같은 큐 표 행을 각자 고쳐 병합 충돌이 남(`25088c9`, `83f09f1`) ④ 클라우드 Run 등록 절차가 없어 `R146`은 임시로 「클라우드 등록, `run.json` 없음」 처리, 실행 스레드가 전부 Claude인데도 다중 모델 Run으로 등록됨.
- **D1. 다중 모델 Run 정의**(클라우드 프로젝트 스레드에서 시작하는 과업 기준. 로컬 도구에서 시작하는 다단계 과업은 `collaboration.md` §3.2대로 큐 등록 유지 — Carbon P3-2): 등록 시점에 Claude가 아닌 모델(Gemini 계열·GPT Codex·GitHub Copilot)이 1순위 담당이고 사용자가 로컬 도구로 실제 실행할 Step이 1개 이상일 때만 다중 모델 Run임. 사용자 Step은 모델 Step으로 세지 않음. 등록 시점에 그 모델을 쓸 수 없다고 이미 알면(쿼터 소진, 사용자가 이번 Run 기간에 그 로컬 도구를 실행할 수 없다고 밝힘 등. 프로젝트 스레드에서 실행할 수 없다는 사실 자체는 이유가 아님 — PR 33 리뷰 P2-1) 처음부터 Claude를 담당으로 적고 다중 모델 Run으로 세지 않음. 다중 모델 Run이 아니면 큐에 등록하지 않고 직접 요청 PR 체인(Step마다 스레드·PR 1개, 순서는 코디네이터가 관리, `progress.md` 한 줄씩)으로 처리함. 등록 뒤 Claude Fallback이 대행해도 이미 등록된 Run은 그대로 둠.
  - 이유: 큐는 프로젝트 스레드가 깨울 수 없는 로컬 모델에게 일을 넘기는 수단임. Claude만 실행하는 작업까지 큐에 올리면 표 갱신·충돌 비용만 생김.
- **D2. 클라우드 Run 등록**: 프로젝트 스레드가 등록하는 Run은 `run.json`·워크트리·`New-CollaborationRun.ps1` 없이 `docs/handoff.md` 큐 블록만 씀. 등록은 문서만 바꾸는 별도 선행 PR로 하며, 그 PR이 `main`에 병합된 뒤에만 Step 작업을 시작함. 블록에는 「클라우드 등록」과 Base(등록 PR 분기 기준 `main` SHA. 등록 PR은 문서만 바꾸므로 코드·SQL 트리는 병합 후와 같음 — Carbon P3-4)를 적음. 블록 머리말에 「로컬 도구는 `collaboration.md` §5.1 적용(워크트리·`run.json` 없음, 브랜치 push와 PR·코멘트 인계, `docs/handoff.md` 미수정)」을 반드시 적어 큐만 읽는 로컬 도구도 §5.1로 분기하게 함(Carbon P2-3). 로컬 모델 Step은 Step PR 브랜치를 `git fetch origin <브랜치>`로 받아 읽음.
  - **D2-1. Step 리뷰 Base**(2026-12-14 PR 35 Carbon 교차 검증 P3-1): 클라우드 등록 Run에서 단일 Step PR의 병합 전 리뷰 Base는 그 Step PR의 분기점(`git merge-base origin/main <Target>`)임. Maker가 큐 갱신 PR 비고에 `Base(merge-base) ↔ Target`으로 적음. Run 블록의 등록 Base는 Run 전체 누적·통합 리뷰 기준으로만 씀. 이유: Step은 최신 `origin/main`에서 분기하므로 등록 Base부터 비교하면 그사이 병합된 다른 PR·선행 Step 변경이 섞임.
- **D3. 선행 Step 게이트**: 후속 Step의 PR은 표에서 앞선 Step이 모두 `✅ DONE`일 때만 병합함. 예외는 이 Step 비고에 병렬 병합 허용 대상으로 이름을 적은 미완료 Step뿐이며, 그 밖의 앞선 Step은 모두 `✅ DONE`이어야 함(Carbon P3-3). 병합 전 리뷰로 등록된 Reviewer Step이 있으면 그 대상 Maker Step의 PR도 리뷰 Step이 `✅ DONE`이 되기 전에 병합하지 않음. 조건이 안 맞는데 병합 요청을 받으면 병합을 보류하고 사용자에게 선행 Step 상태를 알림. 사용자가 순서 예외를 확인하면 병합하고, 그 확인을 해당 Step 비고에 적음. PR을 여는 것과 작업 병행은 막지 않음.
  - **PR 없는 Step의 `✅ DONE`**(PR 33 리뷰 P2-3): 리뷰 Step(결과가 PR 코멘트)·사용자 Step은 결과가 나오면(코멘트 게시·사용자 확인) 그 Step을 수행한 쪽이 큐 갱신 PR(D4)에 `✅ DONE (코멘트 또는 확인 근거)`로 기록함. 게이트는 `main`의 `handoff.md`, 열린 큐 갱신 PR, 또는 결과 코멘트 링크 중 하나로 `✅ DONE`이 확인되면 통과로 봄. 큐 갱신 PR 병합을 기다리지 않아도 됨.
- **D4. Step 상태 갱신 위치**: Step PR은 `docs/handoff.md` 큐 표를 고치지 않음(`progress.md`·`changelog.md` 한 줄은 지금처럼 Step PR에 넣고 충돌은 §5.10 방식). 큐 표의 상태·비고 갱신은 Step PR 병합 뒤 별도 문서 PR 한 곳에서만 함. 큐 갱신 PR은 쌓아 두지 않는 단명 문서 PR로, 사용자 확인을 받아 바로 병합함(미병합 동안 원격 `main`의 큐가 옛 상태로 남아 시작 블록 판정을 흐리기 때문). 이미 열린 큐 갱신 PR이 있으면 그 PR을 연 스레드가 커밋을 더하거나, 다른 스레드 브랜치에 push할 수 없으면 그 PR을 먼저 병합한 뒤 새 갱신 PR을 엶(Carbon P3-1). 그래도 충돌하면 §5.10처럼 base를 병합하고 양쪽 내용을 남김(rebase·force-push 금지).
  - **병합 전 리뷰 인계 예외**(Carbon P2-2): 뒤에 병합 전 Reviewer Step(또는 미병합 브랜치를 읽는 로컬 Step)이 있는 Maker Step은 PR을 연 직후 큐 갱신 PR로 행 비고에 브랜치·PR 링크·Target SHA를 적고 상태를 `🔄 IN_PROGRESS (리뷰 대기)`로, 그 Reviewer 행을 `▶ READY`로 바꿈. Maker 행은 리뷰가 끝나고 PR이 병합된 뒤 `✅ DONE`으로 바꿈.
- **D4-1. 클라우드 등록 Run의 로컬 모델 Step**(PR 33 리뷰 P2-4): 로컬 도구(Gemini·Codex·Copilot)가 클라우드 등록 Run의 Step을 맡으면 결과를 `claude/*` 또는 `collab/<run_id>` 브랜치로 push하고 PR(리뷰 Step은 PR 코멘트)로 넘김. `main`에 직접 병합·push하지 않고 큐 행도 고치지 않음. 마일스톤은 PR 본문·코멘트에 남김. 큐 상태는 D4대로 큐 갱신 PR에서만 바꿈. handoff 스킬 §1 마일스톤 커밋 절차는 이 경우 위 방식으로 대신함(스킬 문구 동기화는 남는 일).
- **D4-2. 시작 블록 예외 확장**(PR 33 리뷰 P2-2, Carbon P2-1): 클라우드 등록 Run에는 `collab/<run_id>` 브랜치가 없으므로, 큐 행이나 코디네이터 지시문이 이 스레드를 그 Run의 특정 Step 담당으로 배정한 경우 이 스레드 자신의 `claude/*` 브랜치(또는 인계받은 `claude/*` 브랜치)에서 그 Step 행이 허용한 파일만 수정할 수 있음. 새 Step 착수에는 행 비고에 브랜치명이 없어도 됨. 같은 Run의 다른 Step 허용 파일은 예외가 아님.
- **D5. 시작 블록과 활성 영역**: 활성 영역에는 모델이 실행할 Step이 남은 Run만 둠. 남은 Step이 모두 사용자 Step(배포·실기기 확인 등)이면 Run 블록을 「예약·보류·안건 요약」 표 한 줄(사용자 안내 포함)로 내리고 상세 기록은 `docs/archive/handoff-archive.md`로 옮김. 그 Run의 허용 파일은 시작 블록 검사 대상이 아님. 활성 Run이 하나도 없으면 §5.2 시작 블록 검사는 통과로 봄. `R141`에 바로 적용함. 이 구성은 로컬·클라우드가 함께 쓰므로 `docs/handoff.md` 머리말(이 파일 범위·예약 표 안내)에도 「사용자 확인 대기 Run 행」을 적음(PR 33 리뷰 P3-2).
- **D5-1. PR 체인 도중 비 Claude Step**(PR 33 리뷰 P3-1): 큐 없이 진행하던 Claude 전용 PR 체인에 나중에 비 Claude 모델 Step(교차 모델 리뷰 등)이 생기면, 그 Step이 결과를 PR 코멘트로만 남기는 리뷰이면 등록 없이 처리하고 체인 PR 비고·`progress.md`에 적음. 파일을 바꾸는 Step이면 그 Step만 D2 방식으로 1행 Run 등록함.
- **D5-2. PR 체인의 순서·겹침 확인**(PR 33 리뷰 P3-3): Claude 전용 체인은 시작 블록에 보이지 않음. 체인 Step 스레드는 착수 전 열린 PR 목록(`gh api repos/{owner}/{repo}/pulls?state=open`, `gh`가 없으면 `curl -fsSL https://api.github.com/repos/{owner}/{repo}/pulls?state=open` — Carbon P4-1)과 `docs/progress.md` 최근 줄로 앞 Step의 병합 여부와 파일 겹침을 확인하고, 겹치면 중단·보고함.
- **D6. 코디네이터 안내**: 「스레드 생성 전 활성 Run과 선행 Step 상태를 읽어 지시문에 담음」은 코디네이터 동작이라 저장소 규칙이 아닌 프로젝트 지침 범위임. 저장소에는 넣지 않고 프로젝트 지침 수정안으로만 사용자에게 제안함.
- `R141` 병합 SHA `1e379ab`는 원격 `main`에 있음을 확인함(`git fetch --unshallow` 후 `merge-base --is-ancestor` 참, 커밋 `1e379abb2fcd81b29a7ee34e2446235a59674d30`). 점검에서 「원격에 없음」으로 본 것은 클라우드 얕은 복제(shallow clone)에서 옛 커밋을 못 찾은 오판이라 정정하지 않음.
- `collaboration.md` §5 머리말의 「로컬 도구는 §1–§4 그대로」에 예외(클라우드 등록 Run의 로컬 Step, 사용자 Step만 남은 Run 내림)를 적어 §5.1과의 모순을 없앰(Carbon P2-3).
- 남는 일: `chronoledger-orchestrator`(클라우드 등록·closeout의 D5 내림)·handoff §1·`chronoledger-maker`·`chronoledger-reviewer`(D4-1 로컬 Step 인계)·`chronoledger-weekly-doc-audit`(사용자 Step만 남은 Run 예시) 스킬은 로컬 전제를 유지함. 그동안은 D2의 블록 머리말 안내로 로컬 도구를 §5.1로 보냄. → 2026-12-14 사용자 지시로 `chronoledger-docs-closeout` 포함 여섯 스킬에 동기화함(설계 변경 없음, PR #35). 프로젝트 지침의 다중 모델 Run 문구(「Gemini·Codex·Copilot 1 Step 이상 참여」)는 D1보다 넓어 D6 지침 수정안에 함께 넣음.

## 주간 감사의 SQL 마이그레이션 보관 이관 직접 수행 결정 (2026-12-13)

- 배경: 운영 적용 후 7일 지난 `sql/migrations/*.sql`을 `sql/archive/`로 옮기는 담당이 없어 후보가 누적됨(2026-11-30 1차 이관 25건 이후 갱신 없음, 2026-12-13 감사 보고서 7번 이월 후보 17건). 주간 감사는 `sql/**` 수정 금지라 보고만 했고, `chronoledger-sql-migration` §1-6은 작성자에게만 이동을 맡겼으며, `chronoledger-docs-closeout`은 SQL을 다루지 않음.
- 사용자 결정: 주간 감사(`chronoledger-weekly-doc-audit`)가 보관 후보를 직접 `sql/archive/`로 이관함.
- **D1. 운영 적용일 근거 = `sql/README.md` 표 B 행의 표지 하나**: 행의 「내용」 칸 맨 앞 `✅ 운영 적용 YYYY-MM-DD` 표지만 이관 근거로 씀. 날짜는 사용자가 운영 DB 적용을 확인한 날(적용일을 모르면 확인을 기록한 날)이며, 그 확인을 기록하는 세션이 같은 커밋에서 표지를 붙임(`chronoledger-docs-closeout` §1, `chronoledger-sql-migration` §1-6). 감사는 `handoff.md`·`to-do.md`·`progress.md` 서술에서 적용일을 추론해 옮기지 않음. 표지 없는 행은 문서에 적용 근거가 보여도 「표지 추가 후보」(근거 위치 병기)로 보고만 함.
  - 이유: 무인 실행이 서술형 기록(「운영 DB 적용 완료(사용자 확인)」 등 표현이 제각각)을 해석해 파일을 옮기면 오판 시 되돌리기 전까지 잘못된 실행 안내가 남음. 한 곳·한 형식이면 `grep`으로 검증 가능함.
- **D2. `sql/**` 수정 금지의 예외 범위**: 감사가 `sql/**`에서 할 수 있는 일은 ① `git mv sql/migrations/<파일> sql/archive/<파일>`(내용 변경 없음, rename 유사도 100%) ② 그 파일의 `sql/README.md` 표 B 행을 글자 그대로 잘라 `sql/archive/README.md` 이관 구역에 붙이기(새 구역의 제목·머리글·구분선 3줄 추가, 또는 같은 날 기존 구역의 건수 갱신 포함) 둘뿐임. `SCHEMA.sql`·`tests/**`·`seed/**`·마이그레이션 본문·README의 다른 문장·남는 행은 건드리지 않음.
- **D3. 제외 가드(하나라도 걸리면 옮기지 않고 보고)**:
  - 표지 날짜가 감사일(KST) 기준 7일 미만임.
  - 행 또는 해당 R 항목(`docs/to-do.md` 줄·`docs/handoff.md` 행)에 `LOCAL_DB_DEFERRED`가 있음, 또는 그 R의 Run이 `docs/handoff.md`에 활성 상태로 남음. R 번호는 파일 이름(`MIGRATION_R<번호>[문자]_…`)에서만 찾고, 파일 이름에 R 번호가 없으면 제외함. 대조는 대소문자를 무시하고 `_REV…` 접미를 떼며 번호 뒤 문자 앞 하이픈을 허용함(`R107C` = `R107-C` = `r107c-…` Run ID). `docs/to-do.md`·`docs/archive/to-do-archive.md` 어디에서도 그 R 항목 줄을 못 찾으면 제외함(fail-closed).
  - 옮기는 행을 뺀 `sql/README.md` 전체(표 B에 남는 행, §A·§C·§D 등 다른 절 포함)가 이 파일 이름을 언급함. R 번호로 쓴 선행 조건(`R107A 적용 후 실행함`)은 운영 적용 완료가 전제라 언급으로 보지 않음. 재실행 순서 안내가 실행 금지 폴더를 가리키게 되는 것을 막음. 함께 옮기는 행끼리의 언급은 허용하며, 남는 행이 없어질 때까지 반복 판정함.
  - 파일 이름이 `src/**`·`scripts/**`·`.github/**`·`supabase/**`·`sql/tests/**`·`sql/seed/**`에서 참조됨(예: 테스트가 마이그레이션 파일을 직접 읽음). 주석만의 참조도 제외하되 보고서에 「코드 주석 참조」로 구분함.
  - 파일 자체·`sql/README.md`·`sql/archive/README.md`에 미커밋 변경이 있음.
- **D4. 대체(stale) 사유는 자동 이관 대상 아님**: 「구버전으로 대체됨」 판정은 어떤 함수·제약을 어느 파일이 완전히 덮는지 판단이 필요해 무인 이관에서 제외함. 대체 이관은 지금처럼 대체를 만든 변경의 작성자가 같은 변경에서 처리함(`chronoledger-sql-migration` §1-6). 감사는 표지 없이 대체로 보이는 파일을 「확인 필요」로 보고만 함.
- 이관 형식: `sql/archive/README.md`에 `## 운영 적용 완료 후 이관된 마이그레이션 (YYYY-MM-DD 주간 감사 이관, N건)` 구역을 기존 이관 구역 바로 위(최신 우선)에 만들고 같은 머리글 행 아래에 표 B 순서대로 붙임. 같은 날 구역이 이미 있으면 그 표 끝에 이어 붙이고 건수만 고침. 붙인 행마다 `|` 개수(열 수+1)를 확인함(`docs/known-pitfalls.md` #41). `docs/**/*.md`·`.agents/**`·`CLAUDE.md`의 옛 경로 마크다운 링크만 새 경로로 고치고, 백틱 경로·`artifacts/**` 같은 이력 서술은 그대로 둠.
- **D5. 감사 이관 PR의 리뷰·DB 게이트**: `sql/**` 변경이 D2 범위(rename 100% `git mv`와 README 행 이동)뿐인 감사 PR은 SQL 본문이 그대로라 독립 Opus 리뷰(`collaboration.md` §5.4)와 로컬 DB 게이트(`LOCAL_DB_DEFERRED`)를 면제하고, 사용자 확인 후 병합함. D2 밖 `sql/**` 변경이 하나라도 섞이면 면제하지 않음.
- 기존 이월 후보의 실제 이관은 이 결정 PR에 넣지 않음. 표지 일괄 추가(사용자 운영 적용 확인 필요)와 첫 이관은 별도 제안으로 진행함.

## 캐릭터 등급·분류 미입력 기본값 `미분류` 결정 (2026-12-08)

- 사용자 결정: 캐릭터의 등급·분류 값을 채우지 않으면 오류 없이 저장하고 `미분류`로 표시함. 입력 폼(관리자 캐릭터 폼·캐릭터 건의 폼)의 기본 선택지는 `미분류`이며 `*` 필수 표시와 필수 검증을 없앰.
- 저장 방식은 기존과 같음(`rarity` NULL, 미선택 분류 축은 `attributes`에서 생략, DB 변경 없음). 로스터·프리셋 필터의 미매핑 묶음 칩(`기타`)은 사용자 요청(2026-12-08)으로 `미분류`로 바꾸지 않고 **삭제**함. 필터는 정의된 등급·분류 값과 `전체`만 제공하며 `미분류` 캐릭터는 `전체`에서만 보임.
- 기존 `R52` `NR-09`의 등급 필수 규칙은 이 결정으로 대체됨. 요청 의도는 처음 `기타`였으나 사용자가 `미분류`로 정정함.

## 프로젝트 목적 결정 (2026-10-06)

- 사용자는 ChronoLedger를 과제 제출물이 아닌 개인 프로젝트로 진행하기로 결정했다. 과제 조건(SQLite, Node.js 웹서버, 게시판)은 제품 요구사항에 추가하지 않는다.
- 기존 승인 기준은 변경하지 않는다. DB는 Supabase PostgreSQL을 사용하고, 앱은 이메일/Google 회원 기능과 일반 사용자/관리자 역할을 포함한다. 기존 SRS의 Next.js 정적 export 및 Android PWA/Windows Tauri v2 범위도 유지한다.
- 이 결정만으로 Netlify 채택, Web/Desktop 빌드 분리 또는 별도의 상시 실행 Node.js 서버를 채택하지 않는다. 해당 항목은 이미 기록된 별도 결정 상태를 따른다.

## 웹 개발 우선순위 및 Netlify 검토 (2026-10-07)

- 사용자는 Android PWA 실기기 검증을 미루고 웹사이트 개발을 우선하기로 했다. 모바일 범위나 SRS 요구사항을 취소한 것이 아니며, 실기기 인증 검증만 후순위다.
- 사용자는 Netlify를 웹 배포 후보로 고려한다. 기존 제안서 재검토 결과 Netlify는 타당한 우선 후보지만 최종 채택 전 Deploy Preview 검증을 한다.
- 초기 검증 권고는 현재 승인된 Next.js 정적 export를 Netlify에서 제공하는 최소 경로다. Netlify의 Next.js 서버 기능 지원만으로 Web/Tauri 이중 빌드를 확정하지 않는다. 정적 export가 구체 요구를 충족하지 못한다는 검증 증거가 생길 때 빌드 분리와 SRS 변경을 다시 결정한다.
- 권한 있는 계정 정리 등 서버 작업에는 Netlify Functions를 검토할 수 있으나, 내구성 있는 작업 저장·멱등성·재시도·모니터링은 별도 설계 조건이다. 이 기록은 아직 Netlify 배포 플랫폼이나 서버 기능 채택을 확정하지 않는다.

## 계정 삭제 서버 경계 구현 선택 (2026-10-08)

- 사용자는 계정 삭제 작업에 한해 Netlify Functions를 서버 경계로 채택하고, Supabase에 저장하는 내구성 queue와 예약 worker 재시도를 승인했다. 이 결정은 Netlify 전체 웹 호스팅 채택이나 Next.js 정적 export 변경, Web/Desktop 빌드 분리를 뜻하지 않는다.
- 이메일 전달은 Resend API와 삭제 작업별 안정적인 idempotency key를 사용한다. 별도 이메일 주소 사본은 저장하지 않는다.
- Resend의 idempotency 보장 기간(24시간)을 넘어 발송 결과가 불명확하면 중복 발송을 피하기 위해 자동 재발송하지 않고 `MANUAL_REVIEW` 상태로 전환한다. 이때 개인 데이터 접근은 계속 차단하며 운영자 확인이 필요하다. exactly-once 이메일 전송을 보장한다고 주장하지 않는다.
- 실제 Supabase migration/RLS/Storage, Netlify 예약 실행, Resend 계정·발신 도메인 및 비밀 환경 변수는 배포 전후로 별도 검증해야 한다. 비밀값은 저장소에 두지 않는다.

---

## 1. 프로젝트 비전 및 시스템 아키텍처 원칙

### 1.1 프로젝트 목표

- **통합 관리**: 게임 버전/픽업 스케줄과 가계부(확정 지출, 예정 지출, 정기 구독, 스토어 포인트 지갑)를 유기적으로 결합.
- **단일 코드베이스**: Next.js 14+ App Router 기반의 단일 프론트엔드로 데스크톱 로컬 애플리케이션(Tauri v2 / `.exe`)과 모바일 웹 앱(PWA) 동시 서빙[cite: 5, 9].
- **극단적 단순성 (Simplicity First)**: 복잡한 인게임 상품 카탈로그나 불필요한 시각 요소(서버 점검, 달력 타일 내 금액 난립 등)를 철저히 배제하고 본질적인 과금 통제와 가시성에 집중[cite: 1].
- **철저한 회계 무결성**: 클라이언트 분할 쓰기를 폐기하고 단일 PostgreSQL RPC 트랜잭션과 엄격한 DB CHECK 제약조건을 통해 데이터 정합성 보장[cite: 12, 13, 14].

### 1.2 시스템 아키텍처 구성도

```text
┌────────────────────────────────────────────────────────┐
│            프론트엔드 클라이언트 (Next.js 14+)           │
│   - Desktop: Tauri v2 (.exe, output: 'export' 정적 빌드) │
│   - Mobile : Web PWA (반응형 뷰, 바텀 시트)              │
└───────────────────────────┬────────────────────────────┘
                            │ (Supabase 클라이언트 SDK 전용 호출)
                            ▼
┌────────────────────────────────────────────────────────┐
│             BaaS 인프라 (Supabase Cloud)               │
│  ├─ Auth     : 이메일/비밀번호 + Google OAuth (Deep Link)│
│  ├─ Storage  : 256x256 WebP 아이콘 버킷                │
│  ├─ Database : PostgreSQL 15+ (12개 핵심 테이블)       │
│  ├─ RPC/Trg  : 원자적 결제/환불 RPC, 버전 동기화 트리거 │
│  └─ RLS      : JWT app_metadata 기반 관리자/유저 격리   │
└────────────────────────────────────────────────────────┘
```

---

## 2. 핵심 비즈니스 로직 및 회계 엔진 명세

### 2.1 자산 및 월별 예산 관리

- **총 보유 자산 (`user_finances.total_asset`)**:
- 메인 대시보드 우측 히어로 사이드바 상단에 현재 내 통장/현금 총 잔고를 표시.
- 신용카드 결제 및 마이너스 통장 잔고를 허용하기 위해 음수 잔고(`CHECK (total_asset >= 0)` 제거)를 수용[cite: 15].
- 사용자는 `total_asset`을 직접 갱신할 수 없다. 초기 설정과 잔액 정정은 전용 RPC로 수행하고, 결제·환불 RPC가 회계 변동을 반영한다.
- **과거 내역 소급 입력 안전장치**: 지출 등록 팝업에 `[현재 자산에서 차감]` 체크박스(`deduct_from_asset`)를 제공[cite: 12].
- 신규 당일 결제: 결제일 기본값은 KST 오늘이며 차감 체크 기본 상태로, 결제 완료 시 `total_asset`에서 실결제액 차감.
- 과거 내역 소급 입력: 사용자가 결제일을 과거로 바꾸면 차감 체크 기본 해제 $\to$ 통장 잔고는 보존하고 해당 결제일의 월 지출 통계에만 반영하여 이중 차감 방지[cite: 12]. 사용자가 날짜를 입력하되 KST 오늘 이후 날짜는 RPC에서 거부한다.
- **월별 예산 (`monthly_budgets`)**:
- 사용자별 연/월 단위 독립 예산 레코드 관리[cite: 9, 10].
- 특정 월의 양수 예산 레코드가 없을 경우(행이 없거나 금액이 0원인 경우) `user_finances.default_budget`을 폴백(기본값)으로 적용한다. 적용 예산도 0원이면 예산 미설정으로 보고 비율 경고와 초과 확인을 생략한다.
- **소비 상한선 경고 공식**:
  $$\text{당월 총 예상 소비액} = \sum(\text{당월 확정 지출}) + \sum(\text{당월 남은 예정 지출})$$
- 월 귀속은 공통으로 `CONFIRMED`는 `target_date` 월, `PLANNED`는 `COALESCE(end_date, target_date)` 월을 사용하고 `CANCELLED`는 제외한다. SQL, 화면 집계, 예산 경고가 같은 규칙을 사용한다.
- 총 예상액이 당월 예산의 80% 도달 시 주의 배너, 100% 초과 시 위험 알림을 제공한다. 예상액을 증가시켜 100%를 초과하게 하는 등록·수정·복구·결제 변경은 저장/확정 전에 최종 확인을 요구한다.
- 적용 예산이 0원이면 미설정으로 보고 비율 경고 및 초과 확인을 생략한다.

### 2.2 스토어 포인트 지갑 및 감사 원장 체계

- **지원 포인트 지갑**: 실제 포인트 잔액이 있는 `GOOGLE_PLAY`, `GALAXY_STORE`를 각각 별도 지갑과 거래 원장으로 관리한다[cite: 9, 10].
- **결제 수단 분리**: `payment_method`는 `WALLET`, `GOOGLE_PLAY`, `GALAXY_STORE`만 허용한다. `WALLET`은 사용자가 관리하는 보유 자산에서 결제하는 방식이며, 스토어 결제는 해당 스토어를 적립 플랫폼으로 사용한다.
- `WALLET` 결제와 Google Play 또는 Galaxy Store 포인트 사용은 한 지출에서 함께 허용한다. 실제 포인트 출처는 `point_platform`에 별도로 기록한다.
- **원장 분리 및 무결성 격리**:
- `store_point_transactions` 및 `store_wallets`의 직접 쓰기 RLS를 차단하고 `SELECT`만 허용[cite: 13, 14].
- 모든 결제, 취소, 수동 보정은 오직 전담 DB RPC 함수를 통해서만 단일 트랜잭션으로 실행[cite: 12, 14, 15].
- **포인트 입력 및 단위 분리 규격**:
- 포인트 수량(P)과 포인트 할인 금액(원)을 완전히 분리하여 수식 제약조건을 강제[cite: 15, 16].
- 결제 등록 모달에서 **[할인 금액(원)]**, **[포인트 할인액(원)]**, **[소모 포인트(P)]**를 분리 입력[cite: 15].
- **Google Play**: 한국 등급별 적립률은 브론즈 0.10%, 실버 0.11%, 골드 0.13%, 플래티넘 0.16%, 다이아몬드 0.20%로 적용한다. 이는 공식 안내의 ₩1,000당 1, 1.10, 1.30, 1.60, 2P에 대응한다. 기본 등급은 브론즈다. [Google Play 한국 등급 및 적립률](https://support.google.com/googleplay/answer/9080348?co=GENIE.CountryCode%3DKR&hl=ko)
- 제휴 게임 특수 쿠폰(예: 250P로 5,000원권 교환)은 포인트 할인액과 소모 포인트를 분리 입력해 수용한다.
- **Galaxy Store**: 1P = 1원(KRW) 1:1 차감. 계정 탭에서 본인의 적립률(%) 상시 수동 편집 가능.
- **정밀 회계 공식**:
  $$\text{실결제액(final\_amount)} = \text{정가} - \text{일반할인액} - \text{포인트할인액} \quad (\text{단, } \text{final\_amount} \ge 0) \text{[cite: 15]}$$
  $$\text{적립포인트(earned\_points)} = \operatorname{round}(\text{실결제액} \times (\text{earn\_rate} / 100))$$
- 적립률은 결제 시 잠근 지갑 설정에서 읽고, 클라이언트가 확정 금액이나 적립 포인트를 결정하지 않는다. 포인트 스토어(`point_platform`)와 실제 결제 수단(`payment_method`)은 별도 값이다. Google Play/Galaxy Store 결제는 해당 스토어를 적립 플랫폼으로 사용하고, 카드 등으로 결제하면서 포인트를 함께 쓴 경우에는 사용 포인트의 플랫폼을 별도로 지정한다.
- **결제 취소/환불 원칙 (어뷰징 차단)**:
- 결제 취소 시 사용 포인트 반환과 적립 포인트 회수를 순서대로 처리하고 각 원장 행에 해당 시점 잔액을 기록한다. 적립 포인트 회수 후 잔액이 음수가 되면 전체 환불을 롤백한다[cite: 15].

### 2.3 정기 구독 및 지연 생성 (Lazy Generation)

- **관리 대상**: 월정액 상품 및 정기 결제 서비스 (`subscription_templates`)[cite: 11].
- **지연 생성 메커니즘**:
- 유료 크론 스케줄러를 배제하고, 사용자가 당월 캘린더에 접속하는 순간 클라이언트가 미생성 `is_active = true` 템플릿 항목을 감지하여 당월 `PLANNED` 지출로 자동 생성(`INSERT`)[cite: 10, 11]. 재생성은 명시적 사용자 액션으로만 수행한다.
- **중복 생성 및 좀비 레코드 원천 차단**:
- `expenses` 테이블에 `billing_cycle VARCHAR(7)`(예: `'2026-10'`) 컬럼을 도입하고 `UNIQUE(template_id, billing_cycle)` 인덱스를 적용하여 일자 변경 시의 중복 재생성을 원천 차단[cite: 15, 16].
- 특정 달의 구독 지출 취소 시 행을 `DELETE`하지 않고 `status = 'CANCELLED'`로 갱신하여 무한 재생성 루프를 차단[cite: 12, 13, 15].
- **말일 결제일 보정 공식**:
  $$\text{target\_date} = \min(\text{billing\_day}, \text{LastDayOfMonth}(\text{year}, \text{month})) \text{[cite: 11]}$$

### 2.4 게임 카탈로그 및 일정 관리 (승인 요청 시스템)

- **공용 게임 카탈로그 (`games`)**: 관리자만 정식 등록/수정/삭제 가능(`app_metadata.role = 'admin'`)[cite: 8, 11].
- 게임 추가 제안은 별도 `game_requests` 행으로 접수하고 관리자 승인 시 `games`에 등록한다. `games.status`는 정식 카탈로그 상태를 나타내며 요청 대기 상태는 `game_requests.request_status`에 둔다.
- **관리자 일정 승인 시스템 (`schedule_requests`)**:
- 공용 게임 일정은 관리자가 등록한 데이터가 해당 게임을 구독한 모든 유저의 캘린더에 공유 노출됨[cite: 9, 13].
- 일반 유저는 추가 및 수정(`target_schedule_id` 지정) 요청 폼을 제출하며, 관리자가 전용 승인/반려 RPC로 처리[cite: 16].
- **일정 분류 (`schedule_type`)의 극단적 단순화**:
- 가계부 과금 계획과 무관한 서버 점검(`MAINTENANCE`) 및 잡다한 일반 이벤트(`EVENT`)를 완전히 제거[cite: 7].
- 오직 **`VERSION` (버전 업데이트 기간)**과 **`PICKUP` (캐릭터 픽업 기간)** 2종만 지원.
- 요청에는 메모를 저장한다. 승인·반려 RPC는 관리자 권한, `PENDING` 상태, 요청 게임과 대상 일정의 게임 일치를 확인하고 일정 반영 및 상태 전환을 원자적으로 수행한다.
- **게임 추가 요청 (`game_requests`)**:
- 승인 시 게임을 공용 카탈로그에만 추가한다. 요청자를 `user_games`에 자동 등록하지 않으며, 기본 아이콘은 관리자가 승인 시 지정한다.
- 커스텀 아이콘은 업로더 개인용이다. `user_games.custom_icon_path`에는 공개 URL이 아니라 비공개 버킷 내 객체 경로를 저장하고, 인증된 소유자만 읽고 교체한다. PNG/JPG/JPEG/WebP 원본은 최대 5 MiB까지 받고, 클라이언트에서 256×256 WebP로 변환한다. 변환 결과가 100 KiB를 넘으면 업로드를 거부하고 용량 초과 안내를 표시한다.

### 2.5 게임 지출 및 일정 연동 모델

- **계층형 지출 등록 플로우**:
- `[카테고리: 게임]` $\to$ `[내 게임 목록 선택]` $\to$ `[전체 버전 / 픽업 기간 필터 / 기타]`를 통해 일정을 선택하고 예산을 바인딩. 전반/후반은 별도 DB `phase` 값 없이 날짜 범위 기반 화면 필터로 제공한다.
- **게임 지출 세부 품목 단순화**:
- 패스 및 월정액을 제외한 일반 게임 과금(트럭, 패키지 등)은 복잡한 인게임 상품 카탈로그를 두지 않고, 화면과 통계에는 오직 **`[게임명] + [지출 금액]`**만 표기[cite: 1].
- 구체적으로 어떤 상품을 샀는지는 강제 선택창 없이 사용자가 자유롭게 입력하는 **`[메모(memo)]`** 필드로만 확인[cite: 1].
- **일정 바인딩 지출의 개별 상품 분리 및 잔여액 자동 차감**:
- 특정 일정(`schedule_id`) 아래에 여러 건의 예정 지출(예: 트럭 119,000원, 패키지 33,000원)을 개별 레코드로 등록[cite: 8].
- 트럭 결제 시 해당 건만 `CONFIRMED`로 전환되며, 남은 예정액 합계는 33,000원으로 자동 갱신[cite: 7].
- **두 달에 걸치는 일정의 예산 이월/차감 연동**:
- 픽업 일정이 10월 25일 ~ 11월 12일인 경우, 미결제 상태인 `PLANNED` 상품들은 종료일이 속한 **11월 예산**에 예정액으로 집계[cite: 14].
- 10월 28일에 실제 결제(`CONFIRMED`)하면 결제일이 10월 28일로 확정되어 **10월 실제 지출**로 반영되며, 11월 예정액 목록에서는 자동으로 제외되어 11월 예상 소비액이 즉시 차감됨[cite: 13, 14].
- **DB 트리거 기반 일정 동기화**:
- 관리자가 공용 `VERSION` 또는 `PICKUP` 일정 날짜를 변경하면 DB 트리거(`trg_sync_version_expenses`)가 연결된 `PLANNED` 지출의 `start_date`, `end_date`, `target_date`를 동기화한다(`VERSION`은 직접 정한 예정일을 유지함, `R157`). 비교는 NULL 안전하게 수행하며 `CONFIRMED` 지출은 보존한다.
- 이미 결제된 **`status = 'CONFIRMED'` 항목은 과거 회계 기록이므로 절대 일정을 자동으로 변경하지 않음**[cite: 9, 10, 11].

---

## 3. 화면 UI/UX 및 캘린더 인터랙션 규격

### 3.1 캘린더 타일 미니멀리즘 정책

- **타일 내부 금액/지출 표시 완전 배제**:
- 월간 달력 타일 칸 내부에는 난잡한 금액 숫자(`-119,000원` 등) 및 일반 지출 도트를 완전히 배제.
- 타일에는 오직 등록된 게임의 **[20x20px 정규화 아이콘]**과 기간을 나타내는 **[배너 바(Bar)]**만 노출.
- **개인 메모 힌트 도트**:
- 사용자가 개인 일정/메모를 등록한 경우(`personal_memos`), 해당 날짜 타일 우측 상단에 눈에 띄지 않는 작은 **미니멀 도트(Dot)** 1개만 표기.

### 3.2 우측 '히어로 사이드바 (Hero Sidebar)' 중심 인터페이스

우측 30% 영역은 소프트웨어 전체의 **핵심 비주얼 사령탑(Hero Section)**으로 기능.

- **상단**: 총 자산 잔고 스냅샷, 이번 달 설정 예산 대비 실시간 소비 진행률 게이지 바 (80% 주의 / 100% 위험 시각화).
- **중단**: 스토어 포인트 잔액 위젯 (Google Play / Galaxy Store 잔액 카드 및 등급별 적립률 표시).
- **하단**: 달력에서 선택한 날짜의 상세 지출 내역(게임명, 실결제액, 품목 메모), 미결제 예정액 목록, 작성된 개인 메모 전문 출력.

### 3.3 모바일 레이아웃 (PWA)

- **상단**: 스와이프 가능한 필터 칩 (`전체`, `버전 일정`, `픽업 배너`).
- **중앙**: 간소화된 캘린더 그리드 (배너 바 중심으로 렌더링).
- **하단 바텀 시트 (Drawer)**: 날짜 또는 배너 터치 시 위로 슬라이드업되며 상세 소비 내역 확인 및 빠른 결제 등록 버튼 제공[cite: 7].
- **오프라인**: 인증 세션이 유효한 동안 캐시된 데이터 조회만 허용한다. 지출 쓰기는 비활성화하며, 세션이 만료되면 캐시된 개인정보를 표시하지 않는다.

---

## 4. 데이터베이스 스키마 및 보안 명세 (`SCHEMA.sql`)

총 12개 핵심 테이블과 사용자 RPC 및 승인 RPC, 동기화 트리거, 제한적 RLS 정책으로 구성된 통합 DDL 초안입니다[cite: 15, 16]. 실제 DB 적용 전 별도 재현 검증이 필요합니다.

```sql
-- ==============================================================================
-- SCHEMA.sql (통합 초안: 12개 핵심 테이블, RPC, 트리거, RLS)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. 사용자 재정 상태 (총 자산 및 기본 예산, 음수 자산 허용)
CREATE TABLE public.user_finances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    total_asset BIGINT NOT NULL DEFAULT 0, -- 음수 잔고 허용
    default_budget BIGINT NOT NULL DEFAULT 0 CHECK (default_budget >= 0),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 월별 소비 예산
CREATE TABLE public.monthly_budgets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    year INT NOT NULL,
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    budget_amount BIGINT NOT NULL DEFAULT 0 CHECK (budget_amount >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, year, month)
);

-- 3. 공용 게임 마스터 카탈로그
CREATE TABLE public.games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    default_icon_url TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'APPROVED' CHECK (status = 'APPROVED'),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 게임 추가 요청 (승인된 게임만 games 카탈로그에 생성)
CREATE TABLE public.game_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    memo TEXT,
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    admin_memo TEXT,
    approved_game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. 유저별 구독 게임 및 커스텀 아이콘
CREATE TABLE public.user_games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    custom_icon_path TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, game_id)
);

-- 5. 게임 공용 일정 (버전 및 픽업 기간 한정)
CREATE TABLE public.game_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    schedule_type VARCHAR(30) NOT NULL CHECK (schedule_type IN ('VERSION', 'PICKUP')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    memo TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_schedule_dates CHECK (end_date >= start_date)
);

-- 6. 일반 유저 일정 추가/수정 건의 요청 테이블
CREATE TABLE public.schedule_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
    target_schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL, -- 수정 요청 시 대상 일정
    title VARCHAR(150) NOT NULL,
    schedule_type VARCHAR(30) NOT NULL CHECK (schedule_type IN ('VERSION', 'PICKUP')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    request_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (request_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    memo TEXT,
    admin_memo TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_req_dates CHECK (end_date >= start_date)
);

-- 7. 유저 개인 캘린더 메모 (타일 도트 힌트용)
CREATE TABLE public.personal_memos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    memo_date DATE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. 정기 구독 결제 템플릿
CREATE TABLE public.subscription_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT '정기 구독',
    billing_day SMALLINT NOT NULL CHECK (billing_day BETWEEN 1 AND 31),
    default_price BIGINT NOT NULL DEFAULT 0 CHECK (default_price >= 0),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'WALLET' CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. 스토어 포인트 지갑
CREATE TABLE public.store_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform VARCHAR(30) NOT NULL CHECK (platform IN ('GOOGLE_PLAY', 'GALAXY_STORE')),
    current_balance BIGINT NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
    earn_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.10 CHECK (earn_rate BETWEEN 0 AND 100),
    user_tier VARCHAR(30),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, platform),
    CONSTRAINT chk_wallet_platform_settings CHECK (
        (platform = 'GOOGLE_PLAY' AND user_tier IS NOT NULL
            AND user_tier IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND')
            AND earn_rate = CASE user_tier
                WHEN 'BRONZE' THEN 0.10 WHEN 'SILVER' THEN 0.11 WHEN 'GOLD' THEN 0.13
                WHEN 'PLATINUM' THEN 0.16 WHEN 'DIAMOND' THEN 0.20 END)
        OR (platform = 'GALAXY_STORE' AND user_tier IS NULL)
    )
);

-- 10. 가계부 지출 내역
CREATE TABLE public.expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    schedule_id UUID REFERENCES public.game_schedules(id) ON DELETE SET NULL,
    template_id UUID REFERENCES public.subscription_templates(id) ON DELETE SET NULL,
    billing_cycle VARCHAR(7), -- YYYY-MM 형식 정기 구독 식별자
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('게임', '정기 구독', '식비/카페', '교통/이동', '생활/쇼핑', '기타')),
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('CONFIRMED', 'PLANNED', 'CANCELLED')),
    target_date DATE NOT NULL,
    start_date DATE,
    end_date DATE,
    original_price BIGINT NOT NULL DEFAULT 0 CHECK (original_price >= 0),
    discount_amount BIGINT NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    point_discount_amount BIGINT NOT NULL DEFAULT 0 CHECK (point_discount_amount >= 0),
    used_points BIGINT NOT NULL DEFAULT 0 CHECK (used_points >= 0),
    earned_points BIGINT NOT NULL DEFAULT 0 CHECK (earned_points >= 0),
    final_amount BIGINT NOT NULL DEFAULT 0 CHECK (final_amount >= 0),
    point_platform VARCHAR(30) CHECK (point_platform IN ('GOOGLE_PLAY', 'GALAXY_STORE')),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'WALLET' CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE')),
    deduct_from_asset BOOLEAN NOT NULL DEFAULT true,
    memo TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_expense_period CHECK (
        (start_date IS NULL AND end_date IS NULL) OR 
        (start_date IS NOT NULL AND end_date IS NOT NULL AND end_date >= start_date)
    ),
    CONSTRAINT chk_expense_math CHECK (
        final_amount = original_price - discount_amount - point_discount_amount AND
        point_discount_amount <= (original_price - discount_amount)
    )
);
ALTER TABLE public.expenses ADD CONSTRAINT chk_expense_earned_points_platform
    CHECK (earned_points = 0 OR point_platform IS NOT NULL);

-- 멱등성 보장 인덱스: 동일 구독 템플릿의 같은 월 중복 생성 원천 차단
CREATE UNIQUE INDEX idx_expenses_template_billing_cycle 
    ON public.expenses(template_id, billing_cycle) 
    WHERE template_id IS NOT NULL AND billing_cycle IS NOT NULL;

ALTER TABLE public.expenses ADD CONSTRAINT chk_expenses_billing_cycle
    CHECK (billing_cycle IS NULL OR billing_cycle ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
ALTER TABLE public.expenses ADD CONSTRAINT chk_expenses_point_platform
    CHECK ((used_points = 0 AND point_discount_amount = 0)
        OR (used_points > 0 AND point_discount_amount > 0 AND point_platform IS NOT NULL));
ALTER TABLE public.subscription_templates ADD CONSTRAINT chk_subscription_payment_method
    CHECK (payment_method IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE'));
ALTER TABLE public.personal_memos ADD CONSTRAINT chk_personal_memo_content
    CHECK (length(btrim(content)) > 0);

-- 11. 스토어 포인트 거래 원장 (Ledger)
CREATE TABLE public.store_point_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform VARCHAR(30) NOT NULL CHECK (platform IN ('GOOGLE_PLAY', 'GALAXY_STORE')),
    expense_id UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
    transaction_type VARCHAR(20) NOT NULL CHECK (transaction_type IN ('USE', 'EARN', 'MANUAL_ADJUST', 'REFUND')),
    amount BIGINT NOT NULL,
    balance_after BIGINT NOT NULL CHECK (balance_after >= 0),
    memo TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스 보강
CREATE INDEX idx_expenses_user_target_date ON public.expenses(user_id, target_date);
CREATE INDEX idx_expenses_schedule_id ON public.expenses(schedule_id);
CREATE INDEX idx_game_schedules_dates ON public.game_schedules(start_date, end_date);
CREATE INDEX idx_personal_memos_user_date ON public.personal_memos(user_id, memo_date);
CREATE INDEX idx_store_point_transactions_user_platform ON public.store_point_transactions(user_id, platform);
CREATE INDEX idx_schedule_requests_status ON public.schedule_requests(request_status);
CREATE INDEX idx_game_requests_status ON public.game_requests(request_status);

-- ==============================================================================
-- 결제/환불, 지갑, 요청 승인 RPC 및 일정 동기화 트리거
-- ==============================================================================

-- 1. 결제 전담 RPC (IDOR 방어 및 expenses 상태 갱신 일원화)
CREATE OR REPLACE FUNCTION public.process_expense_payment(
    p_expense_id UUID,
    p_original_price BIGINT,
    p_discount_amount BIGINT,
    p_point_discount_amount BIGINT,
    p_used_points BIGINT,
    p_point_platform VARCHAR(30),
    p_payment_method VARCHAR(30),
    p_deduct_asset BOOLEAN,
    p_payment_date DATE
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expense public.expenses%ROWTYPE;
    v_final_amount BIGINT;
    v_earned_points BIGINT := 0;
    v_earn_rate NUMERIC(5, 2);
    v_wallet_balance BIGINT;
    v_new_balance BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    SELECT * INTO v_expense
    FROM public.expenses
    WHERE id = p_expense_id AND user_id = v_user_id
    FOR UPDATE;
    IF NOT FOUND OR v_expense.status <> 'PLANNED' THEN
        RAISE EXCEPTION '결제할 수 있는 본인 소유의 예정 지출이 아닙니다.';
    END IF;

    IF p_original_price IS NULL OR p_discount_amount IS NULL OR p_point_discount_amount IS NULL
       OR p_used_points IS NULL OR p_deduct_asset IS NULL OR p_payment_date IS NULL
       OR p_original_price < 0 OR p_discount_amount < 0 OR p_point_discount_amount < 0 OR p_used_points < 0
       OR p_discount_amount + p_point_discount_amount > p_original_price THEN
        RAISE EXCEPTION '결제 금액 입력이 올바르지 않습니다.';
    END IF;
    IF p_payment_method IS NULL OR p_payment_method NOT IN ('WALLET', 'GOOGLE_PLAY', 'GALAXY_STORE') THEN
        RAISE EXCEPTION '지원하지 않는 결제 수단입니다.';
    END IF;
    IF p_payment_method IN ('GOOGLE_PLAY', 'GALAXY_STORE') AND p_point_platform IS DISTINCT FROM p_payment_method THEN
        RAISE EXCEPTION '스토어 결제의 포인트 플랫폼은 결제 스토어와 같아야 합니다.';
    END IF;
    IF p_payment_date > (NOW() AT TIME ZONE 'Asia/Seoul')::date THEN
        RAISE EXCEPTION '미래 날짜로 결제할 수 없습니다.';
    END IF;
    IF p_used_points = 0 AND p_point_discount_amount <> 0 THEN
        RAISE EXCEPTION '포인트 사용 정보가 서로 일치하지 않습니다.';
    END IF;
    IF p_used_points > 0 AND (p_point_discount_amount = 0 OR p_point_platform IS NULL OR p_point_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE')) THEN
        RAISE EXCEPTION '포인트 플랫폼과 할인 금액을 확인해 주세요.';
    END IF;
    IF p_point_platform IS NOT NULL AND p_point_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE') THEN
        RAISE EXCEPTION '지원하지 않는 포인트 플랫폼입니다.';
    END IF;
    IF p_payment_method NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE') AND p_used_points = 0 AND p_point_platform IS NOT NULL THEN
        RAISE EXCEPTION '포인트를 사용하지 않는 결제에는 포인트 플랫폼을 지정할 수 없습니다.';
    END IF;

    v_final_amount := p_original_price - p_discount_amount - p_point_discount_amount;

    -- 사용 포인트 지갑을 잠그고 적립률도 서버에서 읽는다.
    IF p_point_platform IS NOT NULL THEN
        SELECT current_balance, earn_rate INTO v_wallet_balance, v_earn_rate
        FROM public.store_wallets
        WHERE user_id = v_user_id AND platform = p_point_platform
        FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION '포인트 지갑 설정이 없습니다.'; END IF;
    END IF;

    IF p_used_points > 0 THEN
        SELECT current_balance INTO v_wallet_balance 
        FROM public.store_wallets 
        WHERE user_id = v_user_id AND platform = p_point_platform FOR UPDATE;

        IF v_wallet_balance IS NULL OR v_wallet_balance < p_used_points THEN
            RAISE EXCEPTION '포인트 잔액이 부족합니다.';
        END IF;

        v_new_balance := v_wallet_balance - p_used_points;
        UPDATE public.store_wallets 
        SET current_balance = v_new_balance, updated_at = NOW()
        WHERE user_id = v_user_id AND platform = p_point_platform;

        INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
        VALUES (v_user_id, p_point_platform, p_expense_id, 'USE', -p_used_points, v_new_balance, '결제 포인트 사용');
        
        v_wallet_balance := v_new_balance;
    END IF;

    IF p_point_platform IS NOT NULL THEN
        v_earned_points := ROUND(v_final_amount * v_earn_rate / 100);
    END IF;
    IF v_earned_points > 0 THEN
        v_new_balance := coalesce(v_wallet_balance, 0) + v_earned_points;
        
        UPDATE public.store_wallets
        SET current_balance = v_new_balance, updated_at = NOW()
        WHERE user_id = v_user_id AND platform = p_point_platform;

        INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
        VALUES (v_user_id, p_point_platform, p_expense_id, 'EARN', v_earned_points, v_new_balance, '결제 적립 포인트');
    END IF;

    -- 총 자산 차감 처리
    IF p_deduct_asset THEN
        UPDATE public.user_finances
        SET total_asset = total_asset - v_final_amount, updated_at = NOW()
        WHERE user_id = v_user_id;
        IF NOT FOUND THEN RAISE EXCEPTION '사용자 자산 설정이 없습니다.'; END IF;
    END IF;

    -- expenses 상태 CONFIRMED 원자적 갱신
    UPDATE public.expenses
    SET status = 'CONFIRMED',
        original_price = p_original_price,
        discount_amount = p_discount_amount,
        point_discount_amount = p_point_discount_amount,
        used_points = p_used_points,
        payment_method = p_payment_method,
        deduct_from_asset = p_deduct_asset,
        target_date = p_payment_date,
        point_platform = p_point_platform,
        earned_points = v_earned_points,
        final_amount = v_final_amount
    WHERE id = p_expense_id AND user_id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. 결제 취소/환불 전담 RPC (포인트 회수 검증 및 자산 복원)
CREATE OR REPLACE FUNCTION public.refund_expense_payment(
    p_expense_id UUID
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_expense public.expenses%ROWTYPE;
    v_wallet_balance BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;

    SELECT * INTO v_expense FROM public.expenses 
    WHERE id = p_expense_id AND user_id = v_user_id FOR UPDATE;

    IF v_expense.id IS NULL OR v_expense.status <> 'CONFIRMED' THEN
        RAISE EXCEPTION '취소할 수 있는 확정 결제 내역이 아닙니다.';
    END IF;

    -- 포인트 롤백 (적립 포인트 기사용 시 취소 거부)
    IF (v_expense.used_points > 0 OR v_expense.earned_points > 0) AND v_expense.point_platform IS NOT NULL THEN
        SELECT current_balance INTO v_wallet_balance 
        FROM public.store_wallets 
        WHERE user_id = v_user_id AND platform = v_expense.point_platform FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION '환불 대상 포인트 지갑이 없습니다.';
        END IF;

        v_wallet_balance := coalesce(v_wallet_balance, 0);
        IF v_wallet_balance + v_expense.used_points - v_expense.earned_points < 0 THEN
            RAISE EXCEPTION '적립 포인트를 이미 사용하여 환불을 진행할 수 없습니다.';
        END IF;

        IF v_expense.used_points > 0 THEN
            v_wallet_balance := v_wallet_balance + v_expense.used_points;
            UPDATE public.store_wallets SET current_balance = v_wallet_balance, updated_at = NOW()
            WHERE user_id = v_user_id AND platform = v_expense.point_platform;
            INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
            VALUES (v_user_id, v_expense.point_platform, p_expense_id, 'REFUND', v_expense.used_points, v_wallet_balance, '결제 취소 포인트 반환');
        END IF;

        IF v_expense.earned_points > 0 THEN
            v_wallet_balance := v_wallet_balance - v_expense.earned_points;
            UPDATE public.store_wallets SET current_balance = v_wallet_balance, updated_at = NOW()
            WHERE user_id = v_user_id AND platform = v_expense.point_platform;
            INSERT INTO public.store_point_transactions(user_id, platform, expense_id, transaction_type, amount, balance_after, memo)
            VALUES (v_user_id, v_expense.point_platform, p_expense_id, 'REFUND', -v_expense.earned_points, v_wallet_balance, '결제 취소 적립 포인트 회수');
        END IF;
    END IF;

    -- 총 자산 복원 처리
    IF v_expense.deduct_from_asset THEN
        UPDATE public.user_finances
        SET total_asset = total_asset + v_expense.final_amount, updated_at = NOW()
        WHERE user_id = v_user_id;
        IF NOT FOUND THEN RAISE EXCEPTION '사용자 자산 설정이 없습니다.'; END IF;
    END IF;

    UPDATE public.expenses SET status = 'CANCELLED' WHERE id = p_expense_id AND user_id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. 지갑 설정 변경 RPC (등급 및 적립률)
CREATE OR REPLACE FUNCTION public.update_store_wallet_settings(
    p_platform VARCHAR(30),
    p_tier VARCHAR(30),
    p_earn_rate NUMERIC(5, 2)
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE') OR p_earn_rate IS NULL OR p_earn_rate < 0 THEN
        RAISE EXCEPTION '지갑 플랫폼 또는 적립률이 올바르지 않습니다.';
    END IF;
    IF p_platform = 'GOOGLE_PLAY' AND (
        p_tier NOT IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND') OR
        p_earn_rate IS DISTINCT FROM CASE p_tier
            WHEN 'BRONZE' THEN 0.10 WHEN 'SILVER' THEN 0.11 WHEN 'GOLD' THEN 0.13
            WHEN 'PLATINUM' THEN 0.16 WHEN 'DIAMOND' THEN 0.20 END
    ) THEN
        RAISE EXCEPTION 'Google Play 등급 또는 공식 적립률이 올바르지 않습니다.';
    END IF;
    IF p_platform = 'GALAXY_STORE' AND (p_tier IS NOT NULL OR p_earn_rate > 100) THEN
        RAISE EXCEPTION 'Galaxy Store 등급 또는 적립률이 올바르지 않습니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate, updated_at)
    VALUES (v_user_id, p_platform, p_tier, p_earn_rate, NOW())
    ON CONFLICT (user_id, platform) 
    DO UPDATE SET user_tier = p_tier, earn_rate = p_earn_rate, updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. 지갑 잔액 수동 보정 RPC
CREATE OR REPLACE FUNCTION public.adjust_wallet_balance(
    p_platform VARCHAR(30),
    p_target_balance BIGINT,
    p_memo TEXT
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_diff BIGINT;
    v_current BIGINT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION '인증되지 않은 사용자입니다.';
    END IF;
    IF p_platform IS NULL OR p_platform NOT IN ('GOOGLE_PLAY', 'GALAXY_STORE')
       OR p_target_balance IS NULL OR p_target_balance < 0 THEN
        RAISE EXCEPTION '플랫폼 또는 목표 잔액이 올바르지 않습니다.';
    END IF;

    INSERT INTO public.store_wallets(user_id, platform, user_tier, earn_rate)
    VALUES (v_user_id, p_platform,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' ELSE NULL END,
        0.10)
    ON CONFLICT (user_id, platform) DO NOTHING;
    SELECT current_balance INTO v_current
    FROM public.store_wallets 
    WHERE user_id = v_user_id AND platform = p_platform FOR UPDATE;

    v_diff := p_target_balance - v_current;

    INSERT INTO public.store_wallets(user_id, platform, current_balance, user_tier, earn_rate, updated_at)
    VALUES (v_user_id, p_platform, p_target_balance,
        CASE WHEN p_platform = 'GOOGLE_PLAY' THEN 'BRONZE' ELSE NULL END,
        0.10, NOW())
    ON CONFLICT (user_id, platform) 
    DO UPDATE SET current_balance = p_target_balance, updated_at = NOW();

    INSERT INTO public.store_point_transactions(user_id, platform, transaction_type, amount, balance_after, memo)
    VALUES (v_user_id, p_platform, 'MANUAL_ADJUST', v_diff, p_target_balance, coalesce(p_memo, '수동 잔액 보정'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 자산과 기본 예산 초기 설정/정정 RPC
CREATE OR REPLACE FUNCTION public.set_user_finance_settings(
    p_total_asset BIGINT,
    p_default_budget BIGINT
) RETURNS VOID AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION '인증되지 않은 사용자입니다.'; END IF;
    IF p_total_asset IS NULL OR p_default_budget IS NULL OR p_default_budget < 0 THEN
        RAISE EXCEPTION '자산 또는 기본 예산 입력이 올바르지 않습니다.';
    END IF;
    INSERT INTO public.user_finances(user_id, total_asset, default_budget, updated_at)
    VALUES (v_user_id, p_total_asset, p_default_budget, NOW())
    ON CONFLICT (user_id) DO UPDATE
    SET total_asset = EXCLUDED.total_asset,
        default_budget = EXCLUDED.default_budget,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. 버전/픽업 일정 날짜 변경에 따른 예정 지출 동기화 트리거 함수
CREATE OR REPLACE FUNCTION public.sync_version_expenses_trigger() 
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.schedule_type IN ('VERSION', 'PICKUP')
       AND (NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date) THEN
        UPDATE public.expenses
        SET start_date = NEW.start_date,
            end_date = NEW.end_date,
            target_date = NEW.end_date
        WHERE schedule_id = NEW.id AND status = 'PLANNED';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_sync_version_expenses
AFTER UPDATE ON public.game_schedules
FOR EACH ROW EXECUTE FUNCTION public.sync_version_expenses_trigger();

-- 관리자 전용 요청 승인/반려 RPC. 일정 반영과 요청 상태 전환은 한 트랜잭션으로 처리한다.
CREATE OR REPLACE FUNCTION public.approve_schedule_request(p_request_id UUID)
RETURNS VOID AS $$
DECLARE
    v_request public.schedule_requests%ROWTYPE;
BEGIN
    IF (auth.jwt() -> 'app_metadata' ->> 'role') IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;
    SELECT * INTO v_request FROM public.schedule_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '승인 대기 중인 일정 요청이 아닙니다.';
    END IF;
    IF v_request.target_schedule_id IS NULL THEN
        INSERT INTO public.game_schedules(game_id, title, schedule_type, start_date, end_date, memo)
        VALUES (v_request.game_id, v_request.title, v_request.schedule_type, v_request.start_date, v_request.end_date, v_request.memo);
    ELSE
        UPDATE public.game_schedules
        SET title = v_request.title, schedule_type = v_request.schedule_type,
            start_date = v_request.start_date, end_date = v_request.end_date, memo = v_request.memo,
            updated_at = NOW()
        WHERE id = v_request.target_schedule_id AND game_id = v_request.game_id;
        IF NOT FOUND THEN RAISE EXCEPTION '요청 대상 일정이 없거나 게임이 일치하지 않습니다.'; END IF;
    END IF;
    UPDATE public.schedule_requests SET request_status = 'APPROVED' WHERE id = p_request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.reject_schedule_request(p_request_id UUID, p_admin_memo TEXT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
    IF (auth.jwt() -> 'app_metadata' ->> 'role') IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;
    UPDATE public.schedule_requests SET request_status = 'REJECTED', admin_memo = p_admin_memo
    WHERE id = p_request_id AND request_status = 'PENDING';
    IF NOT FOUND THEN RAISE EXCEPTION '반려할 일정 요청이 아닙니다.'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.approve_game_request(p_request_id UUID, p_default_icon_url TEXT)
RETURNS UUID AS $$
DECLARE
    v_request public.game_requests%ROWTYPE;
    v_game_id UUID;
BEGIN
    IF (auth.jwt() -> 'app_metadata' ->> 'role') IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;
    SELECT * INTO v_request FROM public.game_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_request.request_status <> 'PENDING' THEN
        RAISE EXCEPTION '승인 대기 중인 게임 요청이 아닙니다.';
    END IF;
    IF p_default_icon_url IS NULL OR btrim(p_default_icon_url) = '' THEN
        RAISE EXCEPTION '게임 기본 아이콘이 필요합니다.';
    END IF;
    INSERT INTO public.games(name, default_icon_url, created_by)
    VALUES (v_request.name, p_default_icon_url, auth.uid())
    RETURNING id INTO v_game_id;
    UPDATE public.game_requests SET request_status = 'APPROVED', approved_game_id = v_game_id
    WHERE id = p_request_id;
    RETURN v_game_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.reject_game_request(p_request_id UUID, p_admin_memo TEXT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
    IF (auth.jwt() -> 'app_metadata' ->> 'role') IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION '관리자 권한이 필요합니다.';
    END IF;
    UPDATE public.game_requests SET request_status = 'REJECTED', admin_memo = p_admin_memo
    WHERE id = p_request_id AND request_status = 'PENDING';
    IF NOT FOUND THEN RAISE EXCEPTION '반려할 게임 요청이 아닙니다.'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================== 
-- RLS 격리 및 보안 정책
-- ==============================================================================

ALTER TABLE public.user_finances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_memos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_point_transactions ENABLE ROW LEVEL SECURITY;

-- games 정책
CREATE POLICY "Allow public read approved games" ON public.games FOR SELECT USING (status = 'APPROVED');
CREATE POLICY "Allow admin manage games" ON public.games FOR ALL TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Storage 버킷은 비공개로 생성한다. 설정: 최대 102,400 bytes, 허용 MIME `image/webp`.
-- 클라이언트는 PNG/JPG/JPEG/WebP 원본(최대 5 MiB)을 256x256 WebP(최대 100 KiB)로 변환해 업로드한다.
-- Storage 정책은 storage.objects에 별도 적용한다.
CREATE POLICY "Users read own icons" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users upload own icons" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users update own icons" ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text)
    WITH CHECK (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users delete own icons" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'user-icons' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users insert own game requests" ON public.game_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL AND approved_game_id IS NULL);
CREATE POLICY "Users read own game requests" ON public.game_requests FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
CREATE POLICY "Admin manage game requests" ON public.game_requests FOR ALL TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- game_schedules 정책 (공용 읽기, 관리자만 쓰기)
CREATE POLICY "Allow public read schedules" ON public.game_schedules FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow admin manage schedules" ON public.game_schedules FOR ALL TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- schedule_requests 정책 (유저는 본인 등록/조회만, 관리자는 전체 검토)
CREATE POLICY "Users insert own requests" ON public.schedule_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND request_status = 'PENDING' AND admin_memo IS NULL);
CREATE POLICY "Users read own requests" ON public.schedule_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admin manage requests" ON public.schedule_requests FOR ALL TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 개인 데이터 기본 격리 (auth.uid() = user_id)
CREATE POLICY "Read own finances" ON public.user_finances FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Manage own budgets" ON public.monthly_budgets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Manage own user_games" ON public.user_games FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Manage own memos" ON public.personal_memos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Manage own templates" ON public.subscription_templates FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Read own expenses" ON public.expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Insert own planned expenses" ON public.expenses FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id AND status = 'PLANNED' AND earned_points = 0 AND used_points = 0);
CREATE POLICY "Update own planned expenses" ON public.expenses FOR UPDATE TO authenticated
    USING (auth.uid() = user_id AND status = 'PLANNED')
    WITH CHECK (auth.uid() = user_id AND status = 'PLANNED' AND earned_points = 0 AND used_points = 0);
CREATE POLICY "Delete own planned expenses" ON public.expenses FOR DELETE TO authenticated
    USING (auth.uid() = user_id AND status = 'PLANNED');

-- 원장 및 지갑: 일반 유저는 직접 수정 불가, 오직 SELECT만 허용 (RPC를 통해서만 쓰기 허용)
CREATE POLICY "Read own wallets" ON public.store_wallets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Read own point transactions" ON public.store_point_transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- SECURITY DEFINER 함수는 기본 PUBLIC 실행 권한을 회수하고 필요한 인증 사용자에게만 허용한다.
REVOKE ALL ON FUNCTION public.process_expense_payment(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.refund_expense_payment(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_store_wallet_settings(VARCHAR, VARCHAR, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.adjust_wallet_balance(VARCHAR, BIGINT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_user_finance_settings(BIGINT, BIGINT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_schedule_request(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_schedule_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_game_request(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_game_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_expense_payment(UUID, BIGINT, BIGINT, BIGINT, BIGINT, VARCHAR, VARCHAR, BOOLEAN, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refund_expense_payment(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_store_wallet_settings(VARCHAR, VARCHAR, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_wallet_balance(VARCHAR, BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_finance_settings(BIGINT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_schedule_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_schedule_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_game_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_game_request(UUID, TEXT) TO authenticated;
```

---

## 5. 구현 체크리스트 (`to-do.md` 최신 개정판)

```markdown
# 구현 체크리스트 (to-do.md)

### Phase 1. 환경 세팅, 테스트 인프라 및 Tauri 스파이크
- [ ] 1.1 Next.js 14+ (App Router) 정적 export 프로젝트 초기화
  - 대상 파일: `package.json`, `next.config.mjs`, `src/app/layout.tsx`
  - 작업: `output: 'export'` 설정, `images.unoptimized: true` 설정, Tailwind 보일러플레이트 세팅
  - verify: `npm run build` 실행 시 에러 없이 `out/` 정적 디렉터리가 생성되는지 확인
- [ ] 1.2 Vitest 단위 테스트 환경 구성
  - 대상 파일: `vitest.config.ts`, `package.json`
  - 작업: `vitest`, `@testing-library/react` 설치 및 기본 단언문 테스트 등록
  - verify: `npm run test` 실행 시 테스트 환경이 100% 통과하는지 확인
- [ ] 1.3 Tauri v2 데스크톱 초기화 및 정적 빌드 스파이크
  - 대상 파일: `src-tauri/tauri.conf.json`
  - 작업: `npm run tauri init` 수행 후 정적 `out/` 디렉터리를 가리키도록 설정
  - verify: `npm run tauri dev` 실행 시 데스크톱 윈도우 창에 Next.js 화면이 정상 로딩되는지 확인
- [ ] 1.4 shadcn/ui 컴포넌트 라이브러리 세팅
  - 대상 파일: `components.json`, `src/components/ui/`
  - 작업: Button, Dialog, Card, Input, Select, Progress, Drawer(바텀시트) 설치
  - verify: 버튼 및 카드 컴포넌트가 화면에 깨짐 없이 렌더링되는지 확인
- [ ] 1.5 Supabase 클라이언트 SDK 싱글톤 구성
  - 대상 파일: `.env.local`, `src/lib/supabase/client.ts`
  - 작업: 서버 쿠키 세션을 배제하고 `@supabase/supabase-js` 싱글톤 브라우저 클라이언트 유틸 작성
  - verify: 브라우저 콘솔에서 Supabase 클라이언트 초기화 에러가 없는지 확인

---

### Phase 2. 데이터베이스 스키마, RPC 및 RLS 배포
- [ ] 2.1 12개 핵심 테이블 DDL 마이그레이션 적용
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: Supabase 대시보드 SQL 에디터에서 통합 DDL 스크립트 실행
  - verify: 12개 테이블 및 유니크 인덱스가 Table Editor에 에러 없이 생성되었는지 확인
- [ ] 2.2 결제/환불, 지갑, 요청 승인 RPC 및 일정 동기화 트리거 배포
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: `process_expense_payment`, `refund_expense_payment`, 지갑 설정/보정 RPC, 게임·일정 승인/반려 RPC, 트리거 등록
  - verify: 결제/환불 RPC의 금액·잔액·상태 검증과 게임/일정 승인 원자성 확인
- [ ] 2.3 RLS 보안 격리 및 원장 쓰기 봉쇄 검증
  - 대상 파일: `md/SCHEMA.sql`
  - 작업: 일반 사용자 역할/JWT로 자산, 확정 지출, 지갑, 원장 및 요청 승인 상태에 직접 쓰기를 시도
  - verify: RPC만 허용된 변경은 직접 쓰기에서 RLS/권한 오류로 차단되는지 확인
- [ ] 2.4 재현 가능한 DB/RPC/RLS 검증 케이스 준비
  - 대상 파일: `md/TESTS.sql`, `md/SCHEMA.sql`
  - 작업: 테스트 역할/JWT, 초기 데이터, 실행 순서, 각 케이스의 기대 성공/실패 결과를 문서화
  - verify: 결과를 재실행할 수 있고, 실행하지 않은 케이스는 PASS로 표시하지 않는지 확인
- [ ] 2.5 TypeScript Database 타입 자동 생성
  - 대상 파일: `src/types/database.types.ts`
  - 작업: `npx supabase gen types typescript` 실행
  - verify: `Database['public']['Tables']['personal_memos']['Row']` 타입이 정상 임포트되는지 확인

---

### Phase 3. 인증(Auth), 구글 로그인 및 딥링크
- [ ] 3.1 이메일 가입/로그인 및 구글 OAuth 연동
  - 대상 파일: `src/app/auth/page.tsx`, `src/lib/auth-context.tsx`
  - 작업: 이메일 폼 및 Google 로그인 버튼 연동
  - verify: 웹 환경에서 구글 로그인 성공 후 대시보드로 정상 이동하는지 확인
- [ ] 3.2 데스크톱(Tauri) Deep Link 콜백 핸들러 구성
  - 대상 파일: `src-tauri/tauri.conf.json`, `src/lib/tauri-auth.ts`
  - 작업: `tauri-plugin-deep-link` 연동 및 `myapp://auth/callback` 리스너 작성
  - verify: 외부 브라우저에서 인증 후 데스크톱 앱 창으로 세션 토큰이 전달되어 로그인되는지 확인

---

### Phase 4. 게임 마스터, 256x256 아이콘 및 요청 시스템
- [ ] 4.1 클라이언트 Canvas 256x256 WebP 리사이징 모듈
  - 대상 파일: `src/lib/image-resizer.ts`
  - 작업: PNG/JPG/JPEG/WebP 입력(원본 5 MiB 이하)을 1:1 중앙 크롭 후 Canvas로 256×256 WebP 변환 (Safari 폴백 포함)
  - verify: 각 허용 입력이 256×256 WebP로 변환되고, 100 KiB 초과 결과는 업로드가 거부되며 사용자에게 안내되는지 확인
- [ ] 4.2 Supabase Storage `user-icons` 버킷 업로드 연동
  - 대상 파일: `src/lib/storage-upload.ts`
  - 작업: 비공개 `user-icons` 버킷 안에 `{user_id}/{game_id}.webp` 고정 객체 경로를 사용하고 소유자만 인증 조회/교체/삭제하도록 설정. 로그인 세션으로 다운로드한 Blob을 앱에서 표시하고 업로드 후 다시 가져온다.
  - verify: 소유자 경로 정책이 타 사용자 읽기/쓰기 요청을 거부하고 `image/webp`, 102,400 bytes 이하 결과만 업로드하며 교체 후 새 이미지가 표시되는지 확인
- [ ] 4.3 공용 게임 카탈로그 구독 및 커스텀 아이콘 등록 UI
  - 대상 파일: `src/components/game/game-select-modal.tsx`
  - 작업: 공용 `games` 중 내 게임으로 `user_games`에 등록 및 커스텀 아이콘 교체 기능 구현
  - verify: 내 게임 목록에 추가된 게임이 커스텀 아이콘과 함께 표시되는지 확인
- [ ] 4.4 일반 유저 게임/일정 추가·수정 요청 모달 및 관리자 승인 UI
  - 대상 파일: `src/components/game/schedule-request-modal.tsx`, `src/app/admin/requests/page.tsx`
  - 작업: 게임 요청(`game_requests`)과 일정 요청(`schedule_requests`)을 분리하고 승인/반려 RPC 연동
  - verify: 승인 요청의 상태 변경과 카탈로그/일정 반영이 원자적으로 완료되는지 확인

---

### Phase 5. 미니멀 캘린더 코어, 개인 메모 및 Lazy Generation
- [ ] 5.1 날짜 연산 코어 및 말일 보정 함수 작성
  - 대상 파일: `src/lib/calendar-utils.ts`
  - 작업: 6주 캘린더 그리드 및 `getAdjustedBillingDate(year, month, billingDay)` 구현
  - verify: 31일 결제일이 2월 평년은 28일, 윤년은 29일, 4월은 30일로 산출되는지 Vitest로 검증
- [ ] 5.2 정기 구독 멱등성 보장 지연 생성 (Lazy Generation)
  - 대상 파일: `src/lib/subscription-sync.ts`
  - 작업: 당월 캘린더 로드 시 누락된 `is_active = true` 템플릿만 자동 INSERT (`billing_cycle` 기반 유니크 제약 연동); 취소 회차는 자동 재생성하지 않음
  - verify: 새로고침을 여러 번 하거나 동시 접속해도 `expenses`에 동일 월 구독 지출이 1건만 생성되는지 확인
- [ ] 5.3 미니멀 데스크톱 캘린더 (금액 완전 배제, 버전/픽업 배너 및 메모 도트)
  - 대상 파일: `src/components/calendar/desktop-calendar.tsx`, `src/components/calendar/schedule-banner.tsx`
  - 작업: 타일 내부 금액 텍스트 완전 제거, 게임 아이콘, 버전/픽업 배너 바, 개인 메모 힌트 도트 렌더링 구현
  - verify: 캘린더 타일 칸에 숫자가 뜨지 않고 배너 바와 아이콘, 메모 도트만 깔끔하게 표시되는지 확인
- [ ] 5.4 우측 히어로 사이드바 (Hero Area) 및 모바일 바텀 시트
  - 대상 파일: `src/components/calendar/hero-sidebar.tsx`, `src/components/calendar/mobile-drawer.tsx`
  - 작업: 총 자산 잔고, 월 예산 진행률 바, 스토어 포인트 카드, 선택일 상세 지출 내역 및 개인 메모 전문 렌더링
  - verify: 날짜 클릭 시 해당 일자의 지출 목록(게임명 + 금액)과 메모가 히어로 사이드바에 즉시 표시되는지 확인

---

### Phase 6. 가계부, 결제/환불 RPC 연동 및 포인트 지갑
- [ ] 6.1 스토어 포인트 지갑 위젯 및 계정 등급 설정
  - 대상 파일: `src/components/wallet/store-wallet-widget.tsx`, `src/app/settings/page.tsx`
  - 작업: `update_store_wallet_settings` RPC 연동(구글 등급별 적립률, 갤럭시 적립률 수정) 및 잔액 수동 보정 UI 구현
  - verify: 설정 변경 시 지갑 레코드가 정상 갱신되고 수동 보정 시 원장에 `MANUAL_ADJUST`가 기록되는지 확인
- [ ] 6.2 정밀 결제 모달 및 `process_expense_payment` 연동
  - 대상 파일: `src/components/expense/expense-modal.tsx`
  - 작업: 계층형 등록(카테고리 $\to$ 게임 $\to$ 버전/픽업 탭), `WALLET`/`GOOGLE_PLAY`/`GALAXY_STORE` 결제수단, 할인/포인트할인 분리 입력, 자산 차감 토글 및 RPC 호출
  - verify: 정가 119,000원, 쿠폰 5,000원(250P 소모) 입력 시 실결제액 114,000원 산출 및 잔액 차감 확인
- [ ] 6.3 결제 취소/환불 UI 및 `refund_expense_payment` 연동
  - 대상 파일: `src/components/expense/expense-detail-modal.tsx`
  - 작업: 지출 상세에서 [결제 취소] 클릭 시 환불 RPC 호출 (포인트 반환, 적립 회수, 자산 복원)
  - verify: 적립 포인트를 이미 써서 잔액이 부족한 경우 환불 거부 에러 메시지가 정상 노출되는지 확인

---

### Phase 7. 일정 동기화, 만료 처리 및 최종 빌드
- [ ] 7.1 게임 버전/픽업 패스 일정 안전 동기화 검증
  - 대상 파일: `md/SCHEMA.sql` (트리거 검증)
  - 작업: 관리자가 버전 또는 픽업 일정의 시작일·종료일을 변경했을 때 DB 트리거 동작 확인
  - verify: 연결된 `PLANNED` 지출의 시작일·종료일·예정일만 동기화되고 `CONFIRMED` 지출은 보존되는지 확인
- [ ] 7.2 두 달에 걸치는 픽업 일정의 예산 이월/차감 연동 및 만료 모달
  - 대상 파일: `src/components/expense/overdue-planned-modal.tsx`, `src/lib/budget-calculations.ts`
  - 작업: 미결제 항목은 종료일 속한 달의 예산으로 배정, 이전 달 결제 시 익월 예정액에서 자동 차감 및 만료 처리 구현
  - verify: 10/25~11/12 픽업 지출을 10월에 결제했을 때 11월 총 예상 소비액이 즉시 줄어드는지 확인
- [ ] 7.3 PWA 매니페스트 및 오프라인 방어 배너
  - 대상 파일: `public/manifest.json`, `src/components/ui/offline-banner.tsx`
  - 작업: PWA 홈 화면 추가 설정, 유효한 인증 세션의 캐시 조회만 허용하고 오프라인 시 지출 쓰기를 비활성화
  - verify: 세션 만료 시 캐시된 개인정보가 표시되지 않고 결제 등록 버튼이 잠기는지 확인
- [ ] 7.4 Tauri v2 데스크톱 최종 배포 빌드 검증
  - 대상 파일: `src-tauri/tauri.conf.json`
  - 작업: `npm run tauri build` 실행 및 Windows 독립 실행 파일(`.exe`) 추출
  - verify: 추출된 실행 파일을 단독 실행하여 로그인, 캘린더 배너, 결제 등록이 정상 동작하는지 확인
```

---

## 6. 개발 주의사항 및 엣지 케이스 (`known-pitfalls.md` 요약)

1. **Next.js 정적 Export와 Next/Image 충돌**:
   - Tauri 데스크톱 정적 배포(`output: 'export'`)에서는 Node.js 이미지 최적화 서버가 동작하지 않음. `next.config.mjs`에 반드시 `images: { unoptimized: true }`를 설정해야 함[cite: 9, 13].
2. **PostgreSQL RPC 파라미터 타입 일치**:
   - 자바스크립트의 큰 숫자(원화 금액)를 Supabase RPC로 넘길 때 부동소수점 오차가 발생하지 않도록 `Math.floor()`를 적용하고 `BIGINT` 타입 규격을 엄격히 유지할 것[cite: 3].
3. **적립 포인트 기사용 시 환불 불가 안내**:
   - 결제 취소 시 적립되었던 포인트가 이미 사용되어 지갑 잔액이 부족하면 DB 수준에서 환불이 차단되므로, 프론트엔드에서 적절한 예외 안내 팝업을 노출해야 함[cite: 15].
4. **캘린더 그리드 렌더링 성능 최적화**:
   - 월간 캘린더에서 버전/픽업 배너 바를 그릴 때 일자별로 중복 계산하지 않도록 `useMemo`를 활용해 월별 일정 배열을 1회만 평탄화(Flatten)하여 렌더링할 것.
5. **비공개 Storage 아이콘 조회**:
   - `user-icons`는 비공개 버킷이므로 `getPublicUrl`을 사용하지 않는다. 로그인된 소유자 세션으로 객체를 내려받아 표시하고, 새 업로드 후 다시 조회한다.

---

## 7. 검토 반영 상태와 구현 전 검증

검토 문서의 정적 분석 결과를 반영해 결제 RPC의 지출 잠금·상태 검증·서버 금액 계산, 포인트 플랫폼 분리, 환불 원장 잔액 순서, 예정 지출 직접 쓰기 제한, 자산 직접 변경 차단, RPC 권한 회수/부여, 요청 메모와 승인 RPC, 일정 동기화, 지갑 보정, 집계 규칙, 구독 멱등성 및 스키마 제약을 명세와 DDL 초안에 반영했다. 실제 SQL 실행과 회귀 검증은 아직 수행하지 않았다.

확정된 결정: 관리자 승인 후 공용 일정이 모든 사용자에게 노출된다. 일정 종류는 `VERSION`/`PICKUP`만 지원하며, 전반/후반 픽업은 기간 필터로 제공하고 DB `phase`는 두지 않는다. 캘린더 타일에는 금액을 표시하지 않는다. 픽업도 버전과 함께 예정 지출 날짜를 동기화한다. 게임 요청 승인 시 공용 카탈로그에만 등록하며 요청자를 자동 구독시키지 않고, 관리자가 기본 아이콘을 지정한다. 관리자 권한은 Supabase 관리 콘솔/서버에서 설정하는 `app_metadata.role=admin`을 사용한다. 자산 초기 설정과 정정은 전용 RPC를 사용한다. 포인트 지갑은 Google Play/Galaxy Store별로 분리하고, 결제수단은 `WALLET`/`GOOGLE_PLAY`/`GALAXY_STORE`만 허용한다. `WALLET` 결제와 Google/Galaxy 포인트의 복합 사용을 허용하고 `point_platform`에 포인트 출처를 기록한다. Google Play 한국 공식 등급 적립률과 반올림을 적용한다. 오프라인은 유효한 인증 세션에 한해 캐시 조회를 허용하고 지출 쓰기는 금지한다. 커스텀 아이콘은 업로더만 인증 조회·교체·삭제 가능한 비공개 Storage 경로를 사용하며, PNG/JPG/JPEG/WebP 원본(최대 5 MiB)을 256×256 WebP(최대 100 KiB)로 변환한다. 변환 결과가 100 KiB를 넘으면 업로드를 거부하고 안내하며, 이미지는 로그인 세션으로 가져와 표시한다.

구현 전 검증 작업: DB/RPC 검증 체크리스트의 테스트 역할/JWT·초기 데이터·실행 순서·기대 결과를 구체화한다. 이는 실제 테스트 환경과 실행 시점에 맞춰 정한다. SQL 실행 검증은 아직 수행하지 않았다.

## 2026-10-02 요구사항 결정 보완 및 우선순위

아래 내용은 본 문서의 이전 서술 중 상충하는 부분을 대체하는 최신 결정이다. 요구사항 상세는 [SRS.md](SRS.md), UI 요약은 [SPEC.md](SPEC.md), 현재 데이터베이스 구현 초안은 [SCHEMA.sql](../../sql/SCHEMA.sql)을 기준으로 한다. 본 파일에 복사되어 있는 과거 DDL은 참고용이며 최신 SQL 기준선은 `SCHEMA.sql`이다.

- 사용자가 선택한 오프라인 정책은 2번이다. 유효 세션의 캐시 읽기와 오프라인 모달 닫기를 허용하지만 오프라인 쓰기는 비활성화한다. 온라인 복귀 시 KST 오늘보다 목표일이 지난 모든 예정 지출을 조회해 처리한다.
- 예정 취소 항목을 복구해도 기존 목표일을 유지한다. 목표일이 과거이면 만료 처리 모달에 다시 포함한다. 또한 사용자는 환불 시 결제에 기록된 포인트 사용/예상 적립만 되돌리고 독립된 수동 보정 원장은 유지하는 정책을 선택했다.
- 사용자는 기존 자산 차감 토글도 유지하기로 결정했다. `deduct_from_asset=true`면 실결제액 차감 및 환불 시 복원, 오늘 결제 기본 켬, 과거 내역 기본 끔이며 사용자가 직접 바꿀 수 있다.
- 사용자는 본인 계정 삭제 시 개인 재무/지출/포인트/메모 및 비공개 아이콘을 함께 삭제하고 공용 게임/일정은 유지하기로 결정했다. 개별 지출 삭제 금지 정책은 계정이 유지되는 동안 적용한다.
- 사용자는 월별 예산 행이 없거나 월별 금액이 0원일 때 기본 예산으로 폴백하고, 최종 적용 예산도 0원이면 비율 경고와 초과 확인을 생략하기로 결정했다.
- 사용자는 월 예상 소비액을 증가시켜 100%를 넘기는 등록·수정·복구·결제 변경 전체에 저장/확정 전 최종 확인을 적용하기로 결정했다.
- 사용자는 구독 템플릿 비활성화 시 연결된 모든 미결제 예정 지출을 취소하고, 재활성화는 향후 생성만 재개하며 기존 취소 회차는 명시적으로 복구하도록 결정했다.
- 사용자는 구독 템플릿 물리 삭제를 금지하고 비활성화만 허용하기로 결정했다.
- 사용자는 `TEMPLATE_DEACTIVATION` 회차 복구는 소유 템플릿을 먼저 재활성화한 뒤 명시적으로 수행하도록 결정했다.
- 지원 플랫폼은 Windows용 Tauri v2 데스크톱 실행 파일과 Android용 PWA로 한정한다. iOS PWA는 현재 범위에서 제외한다. 구체적인 응답시간 목표는 설계 단계에서 기기·네트워크·테스트 데이터 규모를 확정한 뒤 정한다.
- 예정 취소(`PLANNED_CANCEL`)와 환불(`PAYMENT_REFUND`)은 별도 원인으로 남긴다. 예정 취소만 복구 가능하며, 사용자 지출은 물리 삭제하지 않는다.
- Google Play/Galaxy Store를 실제 결제수단으로 선택한 경우에만 선택한 스토어의 적립률로 앱 예상 포인트를 `floor(final_amount * earn_rate / 100)` 계산한다. WALLET 결제는 스토어 포인트 사용 여부와 무관하게 적립하지 않는다. Google 공식 정산 결과는 보장하지 않는다. 수동 잔액 보정은 독립 원장 기록으로 환불 시 자동 조정하지 않는다.
- 지출이 연결하는 일정은 게임 ID가 일치해야 한다. 템플릿 연결은 소유자 일치가 필수이며 양쪽 게임 ID가 설정된 경우에도 일치해야 한다.
- 만료 지출은 자동 취소하지 않는다. 온라인에서 해결 전까지 예정 소비액에 포함한다. 이동 대상은 같은 게임의 가장 가까운 미래 일정이며 예정일은 그 일정의 종료일이다.
- 실제 DDL에 없었던 `handle_new_user_setup()` 및 `auth.users` 가입 트리거를 `SCHEMA.sql`에 추가했다. 가입 시 재무 및 두 포인트 지갑을 기본값 0으로 멱등 생성하고, 월별 예산 행은 만들지 않으며 `default_budget`을 폴백한다.
- SRS는 요구사항 초안으로 작성되었으며 사용자 리뷰/승인과 DB 실행 검증 전까지 공식 승인 기준선이 아니다.

## 2026-10-29 결정 갱신 (구독 템플릿 삭제 경로, WALLET 결제 적립)

아래 내용은 2026-10-02 결정 중 해당 항목을 대체한다.

- 사용자는 구독 템플릿 삭제를 허용하되 `delete_subscription_template` RPC로만 수행하도록 결정했다(선택지 ③). 직접 DELETE를 허용하면 RLS로 삭제되지 않은 `PLANNED` 회차가 `template_id = NULL` 상태로 남으므로 `Delete own templates` 정책을 제거한다(`sql/migrations/MIGRATION_TEMPLATE_DELETE_RPC_ONLY.sql`). 앱의 직접 DELETE/비활성화 폴백도 제거한다.
- R2(커밋 `7307b99`, 구글 플레이 포인트 적립 누락 수정) 이후 결제 RPC는 포인트 플랫폼이 지정된 WALLET 결제에도 스토어 적립률로 적립한다. 이를 현행 규칙으로 확정하고 SRS FR-042와 `sql/tests/TESTS.sql` WAL-01을 이에 맞췄다.

## 2026-11-02 결정 갱신 (비공식 일정의 구독 지출 연결)

- 비공식 일정(`is_official = false`)은 사용자의 화면 표시 토글과 무관하게 `VERSION_PASS` 예정 지출 생성 및 지출 모달의 버전 일정 연결에서 제외한다. `is_official` 컬럼을 아직 적용하지 않은 DB는 모든 조회 일정을 공식으로 간주해 기존 동작을 유지한다.

## 2026-11-26 결정 갱신 (데이터 내보내기·게임별 예산·CSV 가져오기·공개 일정 페이지)

- 상세 명세: [`docs/r113-r116-data-budget-public-spec.md`](../archive/specs/r113-r116-data-budget-public-spec.md). 외부 캘린더 구독(C3)은 이번 범위에서 제외함.
- `R113` 내보내기: JSON 전체 백업 + 지출·수익 CSV를 기기에 저장함. JSON 백업 복원은 범위 밖임.
- `R114` 게임별 예산: 게임별 월 한도(매달 동일)는 경고·알림만 하고 등록을 막지 않음. 기존 월 전체 예산과 별개이며, 사용액은 기존 월 예산과 같은 귀속 규칙의 예정+확정 합산(`game_id` 기준, 분류 무관)임.
- `R115` CSV 가져오기: 가져온 행은 확정 기록으로 저장하되 총자산·포인트에 반영하지 않음(`WALLET`·`deduct_from_asset = false` 고정). 자체 내보내기 CSV는 자동 인식, 그 외 CSV는 열 지정으로 받음.
- `R116` 공개 페이지: 공식 일정·게임 카탈로그만 공개하고 개인 지출·설정은 공개하지 않음. 빌드 때 HTML을 만들고 배포 때만 갱신하며, 열람 시 최신 공식 일정을 다시 불러와 보완함. 표시 범위는 진행 중·예정·최근 3개월 종료 일정임.

## 2026-11-27 결정 갱신 (결제 예정 알림 요약·알림 팝업·월간 리포트 차트)

- 상세 명세: [`docs/r118-payment-notification-report-popup-spec.md`](../archive/specs/r118-payment-notification-report-popup-spec.md).
- `R118-A`: 전날 결제 예정 알림(`EXPENSE_D1`)을 지출 1건마다 1개에서 사용자·결제일당 `내일 결제 예정 N건` 1개로 바꿈. 당일 `오늘 결제 예정 N건` 요약은 유지해 결제일 하나당 알림은 2회임. 알림 본문에는 계속 금액·항목명을 넣지 않음.
- `R118-B`: 상단 알림함에서 결제 예정 알림을 누르면 화면 이동 없이 그 결제일의 예정·결제 완료 지출(항목명·금액·상태)을 읽기 전용 팝업으로 보임. 기기 푸시 알림 클릭은 기존처럼 지출 관리로 이동함.
- `R118-C`: 월간 리포트 알림 팝업에 카테고리별 확정 지출 막대(대상 달 vs 전달)를, 지출 페이지에 일별 누적 확정 지출 꺾은선(선택 달 vs 전달)을 추가함. 두 차트는 확정 지출만 셈(R114 게임 예산의 예정 포함 기준과 다름).

## 2026-12-01 결정 갱신 (예정 지출 할인 입력 범위)

- 예정 지출은 할인을 저장하지 않음. 예정 지출 등록·수정 시 쿠폰·할인·사용 포인트·최종 실결제액은 입력할 수 없고, 저장 금액은 정가(`discount_amount = 0`, `final_amount = original_price`)임. 할인·포인트는 결제 확정 때만 입력함(사용자 결정, 2026-12-01).
- 근거: 자동 확정(`R107-C` D8)은 정가로 결제하므로 예정 단계 할인은 확정 때 사라지고, 결제 화면의 포인트 입력은 할인(원) 칸을 포인트 할인액으로 해석해 미리 채운 할인과 충돌함. 예정 단계에서 할인을 받지 않으면 두 문제가 함께 없어짐.
- 새 지출 화면에서 할인·쿠폰·포인트를 입력한 채 `[예정 지출로 등록]`을 누르면 저장하지 않고 안내함. 예정 지출 수정 화면은 해당 칸을 비활성화함.

## 2026-12-01 결정 갱신 (개인 아이콘 Blob URL 소유권)

- 비공개 `user-icons` 이미지의 Blob URL은 `src/lib/storage-upload.ts`의 `userIconCache`가 소유함. 같은 URL을 여러 화면에 함께 돌려주므로 호출하는 화면(`topbar.tsx`, `profile-avatar-card.tsx` 등)은 받은 URL을 `URL.revokeObjectURL`로 해제하지 않음.
- 해제는 캐시만 함: 같은 슬롯을 다시 올릴 때(이전 URL), 삭제할 때, 로그아웃의 `clearUserIconCache()` 때임. 화면이 직접 `URL.createObjectURL`로 만든 URL은 그 화면이 계속 해제함.
- 근거: 관리자 화면 진입처럼 Topbar가 따로 다시 마운트될 때 화면이 공유 URL을 해제해, 이후 설정 화면의 아바타가 해제된 URL을 받아 깨짐(2026-12-01 Sonnet 원인 조사).

## 2026-12-01 결정 갱신 (제품 이름 변경)

- 제품 이름을 **가챠노트(GachaNote)**로 바꿈. 화면 이름·웹 주소(`https://gacha-note.pages.dev`)·앱 내부 식별자(데스크톱 `com.gachanote.app`, 딥링크 `gachanote://`, 저장 키 `gachanote:`)까지 변경함(사용자 결정, 현재 사용자 본인뿐·검색 노출 없음).
- 개발 코드명 `ChronoLedger`(저장소·스킬·문서 기록·`pg_cron` 작업 이름)는 유지함. 상세 범위·단계는 [`docs/r125-gachanote-rename-spec.md`](../archive/specs/r125-gachanote-rename-spec.md).

## 2026-12-01 결정 갱신 (가챠노트 로고 안쪽 외곽선)

- 상단바·로그인 화면의 로고(`가챠노트`, A2Z 굵기 900, `primary` 색)에 안쪽 외곽선 **A안(인라인 하이라이트)**을 적용함(사용자 선택). 시안 비교: [`docs/design-previews/gachanote-logo-inner-outline.html`](../design-previews/gachanote-logo-inner-outline.html), 바리에이션: [`gachanote-logo-inline-variations.html`](../design-previews/gachanote-logo-inline-variations.html).
- 규격(글자 크기 100 기준): 가장자리에서 2.5만큼 띄운 위치에 두께 2의 흰색(불투명도 0.9) 선. 선은 글자 모양으로 잘라 안쪽에만 그려 로고 크기·자간은 그대로임.
- 텍스트 로고를 SVG 로고 컴포넌트 하나로 바꿔 상단바·로그인·로그인 콜백 화면이 함께 씀. 문장 속 서비스 이름(공개 페이지 안내 문구 등)은 일반 텍스트로 둠.

## 2026-12-02 결정 갱신 (게임 일정 모달 버전별 일정 중복 제거 — 안 A)

- 게임 일정 모달([`src/app/dashboard/games/page.tsx`](../../src/app/dashboard/games/page.tsx))의 **버전별 일정** 아코디언 섹션을 제거함(사용자 선택: 안 A, 2026-12-02).
- 근거: `진행 중인 일정 · ON AIR`와 `다음 예정 일정`에 이미 모든 비과거 일정(`VERSION`·`PICKUP`·`CONTENTS`·`BROADCAST`)이 표시되며, 과거 `R83`에서도 동일 사유로 `기타 일정` 중복 섹션을 제거한 바 있음.
- 고유 기능 보존: `버전별 일정` 아코디언 헤더에만 있던 버전 기간별 지출 합계(`확정 X원 · 예정 Y원`, `data-testid="version-expense-summary"`)는 `ON AIR`·`다음 예정`·`지난 일정 기록` 등에 표시되는 `VERSION` 일정 카드 내부로 이관함(게스트 모드에서는 기존처럼 비노출).
- 알려진 UX 변화(리뷰 `RC-REV-003`, 2026-12-02): 종료된 버전의 지출 합계는 접혀 있는 `지난 일정 기록` 안의 `VERSION` 카드에서만 보이므로, 확인하려면 먼저 그 기록을 펼쳐야 함. 이전에는 모든 버전이 아코디언 헤더에 합계를 항상 보였음. 진행 중·예정 버전 카드의 합계는 그대로 바로 보임. 버전 카드 아래 하위 일정을 묶어 보여 주던 계층 보기는 안 A 선택으로 함께 사라졌음.

## 2026-12-05 결정 갱신 (웹 배포 거름망 — `release` 브랜치)

- 상세 명세: [`docs/r132-web-release-branch-spec.md`](../archive/specs/r132-web-release-branch-spec.md).
- Cloudflare Pages 운영(Production) 브랜치를 `release`로 바꿈. `main` push는 Preview만 만들고, 운영 웹은 `release`를 `main`의 fast-forward로 갱신할 때만 배포됨. `release`에는 직접 커밋하지 않음.
- 운영 배포는 `release.bat`가 웹·데스크톱을 함께 처리함(`main` push → `main:release` → 데스크톱 태그). 운영 DB 마이그레이션·Edge Function 재배포가 있으면 그보다 먼저 함.
- 작업 모델의 배포 고지는 `🚀 배포 필요(웹·데스크톱)` 하나로 합침. CI 트리거에 `release`는 추가하지 않음.

## 2026-12-05 결정 갱신 (공개 랜딩 페이지 `/`)

- 상세 명세: [`docs/r133-landing-page-spec.md`](../r133-landing-page-spec.md). 계기는 Search Console의 메인 주소 「robots.txt에 의해 차단됨」 표시임.
- 메인 주소 `/`를 로그인 화면으로 보내지 않고 공개 소개 페이지로 바꿈. 앱 이름·한 줄 소개·핵심 기능 4개·버튼 3개(게임 일정 둘러보기·게스트로 둘러보기·로그인)만 두고 스크린샷은 넣지 않음.
- 이미 로그인한 사용자와 데스크톱 앱은 랜딩을 보지 않고 바로 대시보드로 이동함. `robots.txt`의 `/auth` 차단은 유지함.

## 2026-12-10 결정 갱신 (관심 일정 알림 N건 묶음·일정 팝업)

- 상세 명세: [`docs/archive/specs/r145-schedule-notification-summary-spec.md`](../archive/specs/r145-schedule-notification-summary-spec.md). `R118` U3(일정 알림은 기존처럼 페이지 이동)를 이 항목으로 대체함(사용자 승인, 2026-12-10).
- `R145-A`: 관심 일정 시작 당일(`FAVORITE_START`)·종료 1일 전(`FAVORITE_END_D1`) 알림을 일정 1건마다 1개에서 사용자·일자·종류당 1개로 묶음. 제목은 1건이어도 `오늘 시작하는 관심 일정 N건`·`내일 종료되는 관심 일정 N건`. 본문은 1건이면 기존 문구, 2건 이상이면 `<대표 일정 제목> 외 (N-1)건이 …`(제목 오름차순 첫 일정). 메모는 계속 넣지 않음.
- `R145-B`: 상단 알림함에서 두 알림을 누르면 화면 이동 없이 그 날짜의 관심 일정(유형·게임·제목·기간) 팝업을 보이고 `캘린더에서 보기`로 해당 날짜 캘린더로 감. 기기 푸시 클릭은 기존처럼 캘린더로 이동함.

## 2026-12-10 결정 갱신 (사용 통계 수집 `NFR-006` 예외 — R146 CREV-006)

- 상세 명세: [`docs/r146-usage-analytics-spec.md`](../archive/specs/r146-usage-analytics-spec.md) §6·§6.1·§8.
- `NFR-006` 오프라인 쓰기 큐잉 금지는 사용자 도메인 데이터 변경과 영속 저장소 큐잉에 적용함. 손실 허용 사용 통계(R146)의 같은 유효 세션 한정 비영속 메모리 버퍼(로그아웃·세션 만료·계정 전환·탭 종료 시 폐기)는 예외로 허용함.
- 버퍼는 `localStorage`·IndexedDB·서비스 워커에 저장하지 않으며, 오프라인 동안 쌓인 분량은 같은 세션에서 다시 온라인이 되면 보냄. 전송 직전 현재 세션 사용자와 버퍼 소유자가 다르면 보내지 않고 폐기함.
- 수용 한계: 자정 경계·오프라인 복귀분은 서버 수신 시점 KST 일자로 귀속되고, 체류 시간은 구간당 30분 상한에 잘림. 숨김·종료 시 전송 실패분은 손실을 허용함.

## 2026-12-10 결정 갱신 (일정 종류 「기타(OTHER)」 추가 — R147)

- 콜라보·오프라인 행사 등 인게임 외 일정을 담는 5번째 일정 종류 `OTHER`(라벨 「기타」)를 추가함.
- 사용자 결정: D1-A 게임 필수 유지(`game_id NOT NULL` 그대로), D2-A 표시 전용(지출 모달 연결 후보에 넣지 않음). 날짜 동기화 트리거 목록에는 넣어 「모든 종류 동기화」 의미를 유지함.
- 표시: 시맨틱 `warning` 토큰 배지·점, 타일 배너 `OTHER`, 버전 카드 아래로 묶지 않음(`BROADCAST`와 같음). 기존 데이터 자동 이관 없음.
- 상세 명세: [`docs/r147-schedule-other-category-spec.md`](../archive/specs/r147-schedule-other-category-spec.md).

## 2026-12-14 결정 갱신 (알파·베타 채널 분리 — R149)

- 사용자 결정: 「main=베타 채널」. Cloudflare Pages Production(`release`)=알파, Preview(`main`)=관리자 전용 베타, 빌드 변수 `NEXT_PUBLIC_APP_CHANNEL`로 구분함.
- 접근 통제는 Cloudflare Access + 앱 내 관리자 가드, 보안 경계는 기존 RLS·RPC. 단일 Supabase 유지, 베타용 마이그레이션은 추가형만 운영 선적용. 데스크톱은 알파 단일 채널.
- 상세 명세: [`docs/r149-alpha-beta-channel-spec.md`](../r149-alpha-beta-channel-spec.md). Carbon 교차 검증(조건부 승인) 반영: 베타 서비스 워커 미등록, Google 로그인은 `main` Preview만, 프로필 로딩 완료 후 가드, 게스트·가입 경로 차단.

## 2026-12-14 결정 갱신 (운영 주소 관리자 베타 플래그 — R149 D8)

- 사용자 결정: 「혼합안」. 관리자는 운영 주소에서도 베타 기능을 봄(`useBetaFeatures()` = 베타 빌드이거나 프로필 조회가 끝난 `users.role = 'admin'`). 베타 주소는 운영 배포 전 확인용으로 유지함.
- 배경: 1차 설계(주소 분리)는 관리자가 매번 Cloudflare Access PIN을 받아야 해 사용자 요구(같은 주소)와 어긋남.
- 상세 명세: [`docs/r149-alpha-beta-channel-spec.md`](../r149-alpha-beta-channel-spec.md) D8·§7.1.

## 2026-12-14 결정 갱신 (관리자 베타 미리보기 토글·단일 게이트 — R149 D9)

- Carbon 교차 검증(PR #38) 반영: 관리자 판정은 `users.role` 유지(JWT 단독 전환 반대), 관리자 전용 DB 쓰기는 RLS·RPC에서 이중 검증.
- 운영 빌드 관리자용 기기별 localStorage 토글(기본 꺼짐), 켜지면 상단 `BETA 미리보기`. 베타 빌드는 항상 켜짐. 베타 주소·Cloudflare Access 유지.
- 베타 기능은 `<BetaFeatureGate>`(내장 ErrorBoundary)로만 감싸고, 큰 기능은 `next/dynamic` 분리, 베타 전용 새 페이지는 게이트+리다이렉트·sitemap 제외, 베타 기능 PR마다 테스트 3건 의무.
- 상세 명세: [`docs/r149-alpha-beta-channel-spec.md`](../r149-alpha-beta-channel-spec.md) D9·§7.1.

## 2026-12-14 결정 갱신 (희귀도별 보유 캐릭터 일괄 체크·해제 — R150)

- 사용자 결정(질문 카드): 로스터 툴바에 희귀도별 버튼을 나란히 둠(필터와 무관, 그 희귀도 전체 대상). 미보유가 있으면 「모두 보유」, 전원 보유면 「모두 해제」로 동작함. 체크·해제 모두 확인 다이얼로그(대상 희귀도·인원 수, 해제 시 즐겨찾기 해제 인원 수) 필수.
- 설계: 기존 `user_characters` 다건 `upsert` 1회(`user_id`·`game_id`·`character_id`·`is_owned` 4개 키만, 원자적). 즐겨찾기 정리는 기존 트리거가 수행함. SQL·RLS·RPC 변경 없음, 오프라인 쓰기 금지(`NFR-006`).
- 상세 명세: [`docs/r150-rarity-bulk-ownership-spec.md`](../r150-rarity-bulk-ownership-spec.md). 명세 작성: `Claude Opus` (Chief Architect Fallback 1, `📐 SPEC_NEEDED` 대체 수행).
