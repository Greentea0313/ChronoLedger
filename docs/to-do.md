# 구현 체크리스트 (to-do.md)

현재 작업 우선순위와 완료 상태의 단일 기준 문서다. Gemini 진행 기록(구 to-do_Gemini 이력, 정리됨)은 별도 작성 이력으로 보존하며, 이 체크리스트와 상태가 다르면 이 문서 및 검증 가능한 구현/테스트 증거를 우선한다.

## 구현 우선순위: Web/PWA 먼저

### R41~R44 게스트 일정 열람 및 UI 밀도 개편

- 과제 제출 조건은 적용하지 않는다. 개인 프로젝트로서 승인된 SRS/SPEC/SCHEMA를 기준으로 진행하며, SQLite·별도 Node.js 웹서버·게시판 요구사항을 추가하지 않는다.
- 현재 구현 목표는 웹사이트 기능을 우선 완성하는 것이다. Android PWA 실기기 인증 검증은 사용자의 요청으로 후순위에 보류하지만 제품 범위에서 제외하지 않는다.
- Windows Tauri 지원 결정은 SRS대로 유지하되, 외부 OAuth/딥링크 및 Windows 패키징은 Web/PWA MVP 승인 뒤 진행한다. 기존 Tauri 뼈대와 작업은 보존하며, 웹 기능을 Tauri 전용 API에 직접 결합하지 않는다.
- 웹 MVP 종료 조건: 이메일/Google 브라우저 인증 및 callback, 인증된 핵심 화면, 가계부·캘린더·설정 주요 흐름, RLS 연동과 재현 가능한 기능 검증을 완료하고 필수 수용 기준을 확인한다. Android PWA 실기기 설치/인증 검증은 별도 후속 검증으로 둔다.
- 데스크톱 OAuth 구현은 별도 adapter 경계로 미룬다. 웹 callback 구현은 지금 완성하며, 이후 Tauri custom scheme callback이 같은 세션 경계에 연결되도록 설계한다.

## 상세 설계 문서

- [ ] SRS 수용 기준별 세부 테스트 케이스와 성능 측정 환경·목표를 릴리스 검증 자료로 구체화한다. 기준 기기는 중급 Android 실기기로 정했다.

## Gemini 진행 문서 대조 기록 (2026-10-03)

당시 검토 대상: `to-do_Gemini.md` (구 이력, 정리됨). 아래는 2026-10-03 당시 Gemini 진행 보고와 구현 상태를 대조한 기록이다. 현재 우선순위와 완료 상태는 이 문서 상단의 공용 체크리스트를 따른다.

- **환경 골격 확인:** 작업 트리에 Next.js 정적 export, Tailwind/shadcn UI, Supabase 브라우저 클라이언트, Vitest 샘플, Tauri v2 설정, 로그인 화면과 dashboard 코드가 있다. Tauri CLI/Rust 의존성은 v2 계열이고 앱 식별자는 `com.chronoledger.app`이다. Gemini가 기록한 `npx tauri dev` 성공은 보고된 결과이며 이 리뷰에서 재실행하지 않았다.
- **Phase 1 run은 미종료:** `artifacts/phase1-setup/run.json`은 `target_sha: null`, `status: in_progress`이고 `iteration-01/review.json`/`test.json`이 없다. Maker의 Phase 1 커밋 `ccfbca5` 이후 Tauri 플러그인·인증 변경이 미커밋 상태로 남아 있다. 생성된 `.next`/`out` 폴더는 변경 이후 동일 SHA의 검증 결과를 대신하지 않는다.
- **Phase 2 구현 범위:** Dashboard 예정 지출 query의 KST 월 경계·다음 달 제외·실제 0원/오류 분기를 단위 테스트로 확인했다. 예정 지출 월 귀속은 `end_date` 우선, 없으면 `target_date`다. 실제 Supabase 프로젝트 설정은 환경 파일의 비밀값이 아닌 키 존재 여부만 확인하고, 콘솔 상태는 사용자 확인 및 OAuth 왕복으로 검증했다. 원격 월별 query 통합은 미실행이다.
  - **Gemini 분업(미착수):** 대시보드 변경을 커밋한 뒤 동일 Target SHA로 읽기 전용 코드·요구사항 리뷰를 별도 run에서 요청한다. 구현과 로컬 검증은 현재 작업 세션에서 진행하며, Gemini 자동 연동은 미설정이다.
- **OAuth 상태:** callback의 PKCE code 교환, provider 오류/취소, code 누락, 세션 교환 실패 처리를 구현하고 5개 단위 테스트를 통과했다. Google provider와 `http://localhost:3000/auth/callback` 등록 후 실제 브라우저 로그인·세션 저장·dashboard 복귀를 확인했다. Android PWA 실기기 검증과 Phase 1 run의 동일-SHA 검토/검증 산출물은 남아 있다.
- **인증 경계:** `/`는 단일 로그인 경로 `/auth`로 이동하고 dashboard layout이 인증 로딩 및 사용자 존재를 확인해 비인증 화면 렌더링을 막는다. 브라우저에서 로그인 후 dashboard 복귀와 로그아웃 뒤 직접 dashboard 접근 차단을 확인했다. 최종 데이터 권한은 Supabase RLS가 강제한다.
- **무반응 원인은 미확정:** 버튼에 코드 핸들러는 연결되어 있으나 실행 확인은 별도다. “권한 부족”이나 “Hydration 오류”는 아직 원인으로 입증되지 않은 가설이므로 웹뷰/콘솔 오류로 재현해야 한다.
- **기획 게이트 최신 상태:** 사용자가 기록한 테스트 프로젝트의 `md/TESTS.sql` PASS/rollback 및 SRS 승인에 따라 Phase 0.6은 완료 상태다. 이는 DB smoke 검증이지 Tauri OAuth 실행 검증은 아니다.
- **Gemini Phase 4 정리 필요:** 데이터베이스 스키마를 새로 설계/생성한다는 문구는 승인된 `md/SCHEMA.sql` 및 smoke 검증과 중복될 수 있다. 기존 기준 스키마를 재사용하는 마이그레이션과 상세 테스트 설계로 구체화한다.

### 다음 조치

4. [보류] **[실환경 인증 · Android PWA]** 사용자가 Android 실기기 검증을 미루기로 했다. 웹 MVP 우선 진행 기간에는 실행하지 않으며, PWA origin과 Redirect URL이 준비된 뒤 재개한다.

---

### 문서 정리

- [ ] Docker 기반 테스트 샌드박스를 사용할 수 있는 환경에서 격리·네트워크·환경변수 제한을 검증
  - 현황: 이 PC에는 `docker` 명령이 없다. 모든 run의 `test.json`은 `sandbox: unavailable`로 기록했고, 격리 검증은 Docker 준비 전까지 보류한다.

### Phase 8 & 9. UI/UX 폴리싱 및 추가 피드백 구현

- [ ] 내비게이션 셸 재구성([PROPOSED]) 및 정확한 상태 배경 토큰 여부 결정

---

## 향후 / 진행 로드맵 (Active & Planned Roadmap)


### 사용자 추가 검토 확정 과제 (2026-11-09 완료 · Run `r13-4-breakthrough-guest-and-schedule-tree` 병합 `ce4bed2`)

- [ ] R50. [보안 검토 안건 · `📝 AGENDA` (`auth-security-settings-review`, 사용자 별도 요청 시에만 `▶ READY` 전환)] 인증 보안 설정 점검: 클라이언트 인증 흐름·키 관리·RLS/`SECURITY DEFINER` 권한 경계 읽기 전용 점검, Supabase 대시보드 Auth 설정 체크리스트(사용자 확인용) 작성, 문자열 컬럼 암호화 미도입 권장 근거 기록 → `docs/auth-security-review.md` (담당: Claude Opus, Fallback: Gemini 4 Argon / GitHub Copilot, 코드 수정은 별도 R 항목으로 분리)

### 보안·경쟁력 검토 후속 (2026-11-26 등록 · Claude Opus · [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md))

- [x] R111. [2026-11-26 `main` 직접 커밋(사용자 지시, 로컬 DB 통과 전 병합 예외) · 운영 DB 적용·확인 쿼리 완료(사용자) · 🐳 로컬 `TESTS.sql`·데스크톱 CSP·빌드 명령 확인 완료(사용자, 2026-12-20)] 보안 상위 3건: ① S1 `MIGRATION_USERS_PROFILE_PRIVACY.sql`(`users` 본인 행 SELECT, 가입 닉네임 이메일 미사용, 닉네임 64자 CHECK) ② S2 빌드 후 인라인 스크립트 해시 기반 CSP 메타 주입(`scripts/inject-csp.mjs`)·HSTS·Permissions-Policy ③ S3 CI 워크플로(`.github/workflows/ci.yml`)
  - [x] 🐳 로컬 Supabase에서 마이그레이션 2회 멱등·`TESTS.sql` `PRIV-01` 포함 전체 PASS 확인(사용자, 2026-12-20)
  - [x] 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26)
  - [x] 데스크톱(Tauri) 설치본에서 CSP 적용 후 로그인·알림·업데이트 배너 동작 확인(사용자, 2026-12-20)
  - [x] Cloudflare Pages 빌드 명령이 `npm run build`인지 확인(`next build` 직접 실행 시 CSP 미주입)(사용자, 2026-12-20)
- [ ] R112. [후보 · 사용자 지목 시] 보안·경쟁력 검토 나머지 항목(S4~S7, F1~F5, A1~A4, C1~C10) — 우선순위는 문서 §5
- [x] R113. [Run `r113-data-export` 완료·`main` 병합 `7f2e4d9`(2026-11-26, Iteration 02 리뷰 `clean`) · 사용자 웹·Windows 설치본 저장 확인 완료(113-7) · 후속: CSV 날짜순 정렬 `e0e3f84`] 데이터 내보내기·백업(JSON 전체, 지출·수익 CSV, 복원 제외) — 명세 [`docs/r113-r116-data-budget-public-spec.md`](archive/specs/r113-r116-data-budget-public-spec.md) §3
  - [x] 사용자 확인: 웹과 Windows 설치본에서 파일 저장 1회씩 확인(113-7)
- [x] R114. [**운영 DB 적용·확인 쿼리·실기기 예산 목록 확인 완료(사용자, 2026-11-26)** · Run `r114-game-budgets` 병합 `b161592`(2026-11-26, Iteration 02 리뷰 clean, 🐳 격리 DB 업그레이드·신규 경로 PASS, Vitest 1,122개 통과)] 게임별 월 예산(경고·알림만)·월간 과금 리포트 — 같은 명세 §4
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 예산 UI·알림·월간 리포트 확인
- [x] R115. [**운영 DB 적용·확인 쿼리·배포·실제 가져오기·취소 확인 완료(사용자, 2026-11-27)** · Run `r115-csv-import` 병합 `35f4461`(2026-11-26, Iteration 02 리뷰 clean, 🐳 격리 DB 업그레이드·신규 경로 PASS, Vitest 1,146개 통과)] CSV 결제 내역 가져오기(확정 기록, 자산·포인트 미반영) — 같은 명세 §5
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 실제 CSV 1개 가져오기·취소 확인
- [x] R117. [**운영 적용·배포·화면 확인 완료(사용자 확인, 2026-11-27)** · Step 1·2 완료 · `main` 병합 `065fe4a` · 🐳 격리 DB 두 경로 PASS] 게임별 캐릭터 분류 축 최대 2개 → 3개 확대(`R116`보다 먼저).
  - [x] 사용자 확인: 운영 DB migration·README 확인 쿼리 적용, 배포, 게임 하나의 세 번째 축 설정 및 390/900/1280 화면·필터 확인
- [x] R119. [**완료(2026-11-30)** · Run `r119-galaxy-attendance-and-tauri-tray` Step 1~7 완료 · `main` 병합 `f53605b`·A10-R1 후속 병합 `e7b63a8` · `desktop-v0.4.0` · 🐳] 갤럭시 스토어 출석체크 모바일 전용 일일 알림(KST 09:00, 기본 `OFF`, 주간 링크 개인 설정 및 `/dashboard/open-galaxy-store` 브리지) + Tauri 데스크톱 시스템 트레이 상주(창 닫기 숨김·백그라운드 60초 폴링) 및 OS 알림 ON/OFF·테스트 발송 — [`docs/r119-galaxy-attendance-and-tauri-tray-spec.md`](archive/specs/r119-galaxy-attendance-and-tauri-tray-spec.md)
  - [x] 운영 DB 마이그레이션·README 확인 쿼리, `send-notifications` 재배포, `main` push, `desktop-v0.4.0` 릴리스 완료(사용자 알림, 2026-11-30)
  - [x] 사용자 확인: 설치된 PWA에서 `[출석체크 열기]`로 앱 내 출석체크 진입, Windows 트레이·토스트(`119B-7`) 확인 완료(사용자, 2026-11-30)
  - [x] 저장한 주간 링크 자동 이동이 공유 페이지의 앱 전환을 막던 문제를 A10-R1 버튼 탭 방식으로 수정·병합(`e7b63a8`, 2026-11-30)
  - [ ] 후속(P4, 선택): `R119-REV-001` 트레이 생성 실패 시 닫기 숨김 해제, `R119-REV-002` 비모바일 알림함 조회에서 출석체크 제외, `R119-REV-003` 데스크톱 권한 배지 `차단됨` 표시
- [x] R120. [Run `r120-alerts-feedback-limit-and-sw` 완료 · `main` 병합 `0ab7a50` · Step 4 운영 DB·배포·모바일 실기기 확인 완료(사용자, 2026-11-30) · 🐳] 매주 일요일 24:00(= 월요일 00:00 KST) 갤럭시 스토어 주간 링크 초기화(`reset_weekly_galaxy_store_attendance_urls`), 게임 월 예산 알림 `CONFIRMED` 100% 단일화(`GAME_BUDGET_80` 폐지), 기타 건의(`feedback_requests`) KST 1일 최대 3건 제한(트리거·모달 잔여 횟수, 관리자 무제한), 모바일 푸시 `notificationclick` 포커스 선행 및 `openWindow` 폴백 수정 — [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) §2
  - [ ] `R120-REV-001` (P3) `TESTS.sql`에 일일 보조 가드의 지난주 링크 정리 단언 추가
  - [ ] `R120-REV-002`·`003`·`004` (P4) `notification_settings` Insert `user_id` 필수 복원, 월간 리포트 주석 확정 기준으로 수정, 건의 모달 일일 제한 판정을 메시지 기준으로 좁힘
- [ ] R126. [`main` 직접 수정 `6819472`(결정 `ea166e3`) · 독립 리뷰 완료(Claude Sonnet, 차단 0건) · 사용자 로고 확인 대기] 가챠노트 로고 안쪽 외곽선 A안(인라인 하이라이트) — SVG 로고 컴포넌트 `BrandLogo`로 상단바·로그인·로그인 콜백 화면 교체
  - [x] 독립 리뷰: Claude Sonnet (`Medium`) — 차단 0건, P4 `R126-REV-001`(접근성 이름 테스트)은 테스트 보강으로 반영됨(2026-12-01)
  - [ ] 사용자 확인: 배포 후 상단바·로그인 화면 로고 표시(다크·라이트)
- [x] R123. [CSV 생성 완료(2026-12-01, 123건·R115 파서 검증 통과) · 테스트 계정 `[CSV 가져오기]` 삽입 확인 완료(사용자, 2026-12-20)] 홍보용 테스트 계정 삽입을 위한 9~11월 더미 지출 CSV 생성 — 같은 명세 §5
- [x] R127. [Run `r127-usage-simulation-bot` 완료 · `main` 병합 `817f2e7` · 수동 실행 #1 녹색(사용자, 2026-12-01) · 열린 후속 2건 · DB 변경 없음] GitHub Actions 예약(일 1회)·수동 실행 경량 Node 실사용 시뮬레이션 테스트 봇(전용 계정 로그인, 알림 OFF 격리, 30일 자동 skip 종료, 대시보드·지출 조회 및 메모·관심일정 생성·즉시 물리 삭제 왕복, RPC 금지, Discord/Slack 웹훅 실패 알림) — [`docs/r127-usage-simulation-bot-spec.md`](archive/specs/r127-usage-simulation-bot-spec.md)
  - [x] 사용자 확인: 봇 전용 계정·Secrets 등록, 수동 실행 #1 녹색(모든 단계 ok, 메모 삭제 재조회로 `[SIM-BOT]` 잔여 없음 확인)(`127-8`, 2026-12-01)
  - [x] `R127-REV-001` (P3) 실패 알림 단계 조건을 `if: failure()`로 단순화 — `main` 직접 수정(2026-12-01), 회귀 테스트 2건
  - [ ] 사용자 확인: 웹훅 등록 후 강제 실패 1회로 Discord·Slack 알림 도착 확인
  - [x] `R127-REV-002` (P4) 실패 로그 출력에 `sanitizeReason` 적용 — `R128`에서 해소(`main` 병합 `75750fa`, 2026-12-01)
- [x] R116. [Run `r116-public-game-pages` 완료 · `main` 병합 `7be4ae1` · 배포 확인·sitemap 제출(사용자, 2026-12-01) · 열린 후속 2건] 공개 게임별 일정 페이지·`robots.txt`·sitemap(빌드 생성, 배포 때만 갱신) — [`docs/r113-r116-data-budget-public-spec.md`](archive/specs/r113-r116-data-budget-public-spec.md) §6
  - [x] 사용자 확인: `NEXT_PUBLIC_SITE_URL` 설정·배포 후 게임 페이지 HTML·canonical·`robots.txt`·`sitemap.xml` 확인(2026-12-01)
  - [x] 사용자 확인: Google Search Console 소유 확인·`sitemap.xml` 제출(2026-12-01)
  - [ ] 사용자 확인: Search Console sitemap 상태가 "성공"으로 바뀌었는지 — 2026-12-20 재제출함, 발견된 페이지는 18(공개 페이지가 늘어 15 아님)로 표시, 성공 상태 확인 대기
  - [ ] `R116-REV-001` (P4) `NEXT_PUBLIC_SITE_URL`이 없을 때 상대 경로 OG 이미지가 `localhost`로 출력되지 않게 생략
- [ ] R133. [Run `r133-public-landing-page` 완료 · `main` 병합 `3dd1aee` · 운영 배포 `439a0b0`(데스크톱 0.5.9) · 사용자 확인 2026-12-05 · 색인 요청만 대기] 공개 랜딩 페이지 `/` — 메인 주소 Search Console 「robots.txt에 의해 차단됨」 해결, 로그인 사용자·데스크톱은 대시보드로 바로 이동 — [`docs/r133-landing-page-spec.md`](r133-landing-page-spec.md)
  - [x] 사용자 확인: 배포 후 `/` 랜딩·로그인 시 `/dashboard` 이동·데스크톱 앱 바로 대시보드·실제 URL 테스트 정상(2026-12-05)
  - [ ] Search Console `/` 색인 생성 요청(하루 할당량 소진으로 대기) 후 「robots.txt에 의해 차단됨」 유효성 검사 통과 확인(`133-8`) — 2026-12-20 확인: 색인 안 된 4개는 favicon·manifest·`/auth`·`/dashboard`로 의도된 비색인이라 정상으로 보임, 닫을지 사용자 확인 대기
- [x] R134. [Run `r134-admin-user-stats` 완료 · `main` 병합 `b908839`(2026-12-06, 리뷰 P4 2건 비차단) · 운영 DB·배포·실화면 확인 완료 · 🐳] 관리자 센터 유저 통계 전용 페이지(`/admin/stats`): 순수 일반 유저(관리자·`[SIM-BOT]`·탈퇴대기 제외) 가입·유지 현황, 실사용 활성도(DAU·WAU·MAU), 최근 30일 일별 가입 추이 차트, 게임별 인기 순위 익명 집계(`get_admin_user_stats`) — [`docs/r134-admin-user-stats-spec.md`](archive/specs/r134-admin-user-stats-spec.md)
  - [x] 사용자 확인: 운영 DB `MIGRATION_R134_ADMIN_USER_STATS.sql` 적용·README 확인 쿼리 → `release.bat` 배포 → `/admin/stats` 지표·차트·순위·새로고침 실화면 확인
  - [ ] 후속(P4, 선택): `R134-REV-001` 관리자 캐릭터 삭제 트리거가 프리셋 `updated_at`을 갱신해 활성 집계에 섞임
  - [x] `R134-REV-002` `is_simulation_bot` 텍스트 비교로 형 변환 오류 방지 — `R135`에서 해소(`main` 병합 `1635998`, 2026-12-06)
- [x] R146. [명세 [PR #11](https://github.com/Greentea0313/ChronoLedger/pull/11) Opus·Carbon 검토 완료(2026-12-10, `#issuecomment-7580716948`) · `D9-A`·`D6-B` 확정 · 구현 PR #15~#19 `main` 병합·배포·운영 DB 적용·문의처 확정(2026-12-13 사용자 확인) · Step 5 사후 통합·보안 재리뷰 승인(Claude Opus `High`, 2026-12-13, P1·P2 없음) · 🐳] 사용자 행동(화면·탭·버튼·화면 체류 시간) 일별 집계 수집(`usage_event_keys`·`user_usage_daily` 90일 보존, opt-out 토글·고지) 및 `/admin/stats` 표시 — [`docs/r146-usage-analytics-spec.md`](r146-usage-analytics-spec.md)
  - [x] 명세 초안(`Claude Opus High`) · [x] 독립·교차 명세 검토(`Claude Opus High` · `Gemini 4 Carbon High`) · [x] `CREV-001`~`008` 명세 반영
  - [x] 사용자 결정: `D9-A`(끌 때 기존 기록 즉시 삭제)·`D6-B`(공개 `/privacy` 1차 신설) · [x] PR #11 병합 → 구현·사후 재리뷰 승인
- [x] R147. [설계 확정 D1-A·D2-A · 구현 [PR #20](https://github.com/Greentea0313/ChronoLedger/pull/20) · 독립 Opus 리뷰 완료(2026-12-10, PR #20 코멘트) · 🐳 로컬 DB 통과 · `main` 병합 `3caa0f3`·배포·운영 DB 적용 완료(2026-12-13 사용자 확인)] 일정 종류 「기타(`OTHER`)」 추가(콜라보·외부 행사 등 인게임 외 일정) — [`docs/r147-schedule-other-category-spec.md`](r147-schedule-other-category-spec.md)
- [ ] R148. [설계 확정 D1-B·D2-A·D3-A·베타 기능(R149 `BetaFeatureGate`) · 구현 [PR #37](https://github.com/Greentea0313/ChronoLedger/pull/37) · 독립 Opus 리뷰 P2·P3 반영 · 구조 변경 재리뷰·Carbon 교차 검증 대기] 화면 이동형 단계 투어 튜토리얼(홈→게임→소비→설정) — [`docs/r148-guided-tour-spec.md`](r148-guided-tour-spec.md)
- [ ] R150. [`main` 병합 `86e729f`(2026-12-14) · SQL 변경 없음 · `🚀 배포 필요(웹·데스크톱)`] 캐릭터 관리 로스터 희귀도별 보유 일괄 체크·해제(툴바 희귀도 버튼, 확인 다이얼로그, `user_characters` 다건 upsert 1회) — [`docs/r150-rarity-bulk-ownership-spec.md`](r150-rarity-bulk-ownership-spec.md)
  - [ ] 사용자 확인: 배포 후 `/dashboard/characters`에서 희귀도별 일괄 보유·일괄 해제(즐겨찾기 동시 해제 다이얼로그 포함) 동작 확인
  - [ ] `R150-REV-001`(P4, 선택): 희귀도 버튼 비활성 조건 테스트 추가
- [x] R151. [설계 확정 D1-A·D2-B · 구현 [PR #43](https://github.com/Greentea0313/ChronoLedger/pull/43) · 독립 Opus 리뷰 APPROVE(`#issuecomment-7873489655`) · 🐳 로컬 DB 통과(`#issuecomment-7874047587`) · `main` 병합·운영 DB 적용·확인 쿼리 완료(2026-12-20 사용자 확인)] 요청·건의 제출 시 관리자 알림(관리자별 KST 하루 1건 묶음, 토글 없음) — [`docs/r151-admin-request-notification-spec.md`](archive/specs/r151-admin-request-notification-spec.md)
  - [x] 후속 `N2`: [구현 [PR #50](https://github.com/Greentea0313/ChronoLedger/pull/50) · 독립 Opus 리뷰 APPROVE(`#issuecomment-7887533924`, P3·P4 반영) · 🐳 로컬 DB 통과(`#issuecomment-7887758988`) · `main` 병합·운영 DB 적용·확인 쿼리 완료(2026-12-20 사용자 확인)] 사용자 결정(2026-12-20)대로 「대기 N건」 → `오늘 요청·건의 N건 접수됨`(KST 오늘 접수 건수, 처리 시 갱신 없음) — `MIGRATION_R151B_ADMIN_REQUEST_NOTIFICATION_COUNT.sql`
  - [ ] 후속(비차단, 선택): 리뷰 `N3` 일정·캐릭터 실제 삽입·다음 KST 일자 새 행 단언 보강
- [x] R152. [설계 확정(2026-12-20 사용자 승인) · 구현 [PR #47](https://github.com/Greentea0313/ChronoLedger/pull/47) · 독립 Opus 리뷰 APPROVE(`#issuecomment-7881270723`, P4-1 반영) · 🐳 로컬 DB 통과(`#issuecomment-7882839991`) · `main` 병합·운영 DB 적용 완료(2026-12-20 사용자 확인)] 단일 일정(시작일 = 종료일) 관심 일정 종료 1일 전 알림 제외, `R145-XREV-001~003` 함께 처리 — [`docs/spec/revisions_and_decisions.md`](spec/revisions_and_decisions.md) R152
  - [ ] 사용자: `release.bat` 배포(웹·데스크톱) 후 알림함 종료 일정 팝업·설정 설명 확인
- [ ] R154. [설계 확정(2026-12-21 사용자 결정 D1~D4) · 구현 [PR #56](https://github.com/Greentea0313/ChronoLedger/pull/56) · 베타 `default-tone-v2`(`ready: false`) · 독립 Opus 리뷰 조건부 승인(`#issuecomment-7914059471`)·P2-1·P3-1·P3-2 반영·2차 조건부 승인(`#issuecomment-7914363246`)·P2-2 기록 · SQL 변경 없음] 다크·라이트 기본 톤 조정(다크 밝힘·라이트 순백 완화, 캘린더 칸 `--tile` 토큰) — [`docs/r154-default-tone-spec.md`](r154-default-tone-spec.md)
  - [ ] 후속 `R154-F1`(선택): 라이트 BROADCAST·VERSION·OTHER 캘린더 배지 대비 4.5:1 미달(기존 문제) 종류색 조정
  - [ ] 후속 `R154-F2`(**베타 졸업 차단**): 조정된 강조색(`--primary`) 베타 화면 사용자 확인. 되돌리면 캘린더 밖 `primary/10`·`/15` 칩 25곳 글자 토큰 분리 후에만 `ready: true`(명세 §4.5). 선택된 날짜 칸 안 배지 대비(다크 VERSION 새 미달, 명세 §4.2) 해결 방향도 이때 정해 반영. 베타 캐릭터 필터 칩 선택 상태의 색 외 단서(체크·굵게, 명세 §10.3) 유지·화면 확인(필수). 개정 3: 아이콘 있는 게임 8개 필터 줄 라이트 베타 실화면 확인(불투명 정사각형 아이콘 원형 잘림·14px 축소·어두운 글리프), 선택 안 된 칩이 선택 칩보다 짙은 역전 사용자 확인(아니면 선택 칩 진하게)(명세 §9·§11)
  - [ ] 베타 주소 실데이터로 라이트·다크 카드·사이드바 경계 확인(리뷰 P3-3)
  - [ ] 개정 2(명세 §10): 다크 중성 회색 톤(D5)·캐릭터 필터 칩(D6), 베타 안에서만 — [PR #59](https://github.com/Greentea0313/ChronoLedger/pull/59)
  - [ ] 개정 3(명세 §11): 라이트 선택 안 된 칩·`--border` 회색 짙게(D7), 흰 분류 아이콘 어두운 원형 바탕(D8), 베타 안에서만 — PR #60
  - [ ] 후속 `R154-F3`(선택): 다른 화면 「채운 강조색 토글」을 캐릭터 필터 칩 모양으로 통일할지 결정
- [ ] R155. [명세 [PR #57](https://github.com/Greentea0313/ChronoLedger/pull/57) · 사용자 결정 U1~U4(2026-12-21) · Carbon 조건부 승인(`#issuecomment-7914574759`)·`CREV-001~006` 반영 · 구현 PR [PR #58](https://github.com/Greentea0313/ChronoLedger/pull/58) · 독립 Opus 리뷰 대기 · 🐳 로컬 Supabase 게이트 통과(2026-12-21, `LOCAL_DB_DEFERRED` 해소)] 일정 「주기 콘텐츠」 지정 필드(`is_recurring_content`, 지정 시 항상 「상시·주기 콘텐츠」, 미지정 걸침 콘텐츠는 「버전 밖 일정」) — [`docs/r155-recurring-content-flag-spec.md`](r155-recurring-content-flag-spec.md)
  - [ ] 🐳 로컬 Supabase: 업그레이드(마이그레이션 2회)·신규 설치 두 경로 `TESTS.sql` 통과
  - [ ] 사용자: 운영 SQL Editor에서 `MIGRATION_R155_RECURRING_CONTENT_FLAG.sql` 적용 → `sql/README.md` B절 확인 쿼리
  - [ ] 사용자: 백필 후보(명세 §8.2 Q1·Q2) 검토 → 고른 id만 §8.3 틀로 지정 → Q3 부분 지정 점검 (**구현 PR 병합 전**)
  - [ ] 구현 PR `main` 병합(베타) → 베타 주소에서 명조 `역경의 탑` 화면 확인 → `release.bat`
- [x] R156. [설계·구현 [PR #64](https://github.com/Greentea0313/ChronoLedger/pull/64) · 독립 Opus 리뷰 승인(`#issuecomment-7933780826`·`#issuecomment-7934788285`) · `main` 병합됨(2026-12-22) · 🐳 로컬 DB 통과(2026-12-22) · 운영 DB 적용·배포 완료(`desktop-v0.7.10`, 2026-12-22 사용자 확인)] 결제 예정 알림 기준일을 종료일로 통일, 처리된 결제 예정 알림 숨김 — [`docs/spec/revisions_and_decisions.md`](spec/revisions_and_decisions.md) R156
  - [x] 사용자: 운영 `MIGRATION_R156_PAYMENT_NOTICE_DUE_DATE.sql` 적용·확인 쿼리 → 바로 `release.bat` 배포(이 순서)
- [ ] R153. [명세 [PR #53](https://github.com/Greentea0313/ChronoLedger/pull/53) · 사용자 결정 D1~D4(2026-12-21) · Carbon 조건부 승인(`#issuecomment-7908316465`)·`CREV-001~007` 반영 · 구현 PR 올림(베타 `schedule-version-tree`, `ready: false`) · 독립 Opus 리뷰 대기 · SQL 변경 없음] 게임 페이지 「일정 보기」 버전 트리(버전 줄 위·하위 일정 세로선 묶음·같은 기간 날짜 1회·상시·주기 콘텐츠 구역) — [`docs/r153-schedule-version-tree-spec.md`](r153-schedule-version-tree-spec.md)
- [ ] R149. [설계 결정 「main=베타 채널」(2026-12-14 사용자 승인) · Carbon 교차 검증 조건부 승인·반영 · 명세 [PR #34](https://github.com/Greentea0313/ChronoLedger/pull/34) · 구현 PR 진행 중 · 사용자 1회 설정(Pages 변수·Cloudflare Access·Redirect URL) 대기] 알파(일반 유저)·베타(관리자 전용) 채널 분리 — [`docs/r149-alpha-beta-channel-spec.md`](r149-alpha-beta-channel-spec.md)
- [ ] R144. [📝 AGENDA (2026-12-08 등록, 사용자 지목 시에만 착수 · 자동 착수·재개 추천 금지)] 페르소나 기반 UX 시뮬레이션 봇(Playwright + Claude, Preview·테스트 환경 한정, 기존 `Usage Simulation Bot`과 별도) — 착수 시 `📐 SPEC_NEEDED`부터. 기준: `docs/handoff.md` 예약·보류·안건 표 `R144`
- [x] R141. [Run `r141-desktop-autostart` Step 1~2 완료 · `main` 병합 `1e379ab`(2026-12-07, P4 2건 비차단) · 사용자 Step 3 확인 완료(2026-12-20)] Windows 데스크톱 앱 부팅 시 자동 실행 옵션(`tauri-plugin-autostart`, 기본 꺼짐, 설정 카드 토글, 자동 실행 시 `--autostart`로 트레이만 상주) — 기준은 `docs/handoff.md` 예약·보류·안건 표 `R141` 행(Run 기록은 `docs/archive/handoff-archive.md`)
  - [x] Step 1 (`Gemini 4 Hydrogen` Maker) · [x] Step 2 (`Claude Opus` 리뷰·병합)
  - [x] 사용자 확인 1부(2026-12-07): 토글을 켜면 작업 관리자 `시작 앱`에 항목이 표시됨(이름 `app`, 상태 `사용`)
  - [x] 사용자 확인 2부 ①(2026-12-08): 재부팅 후 부팅 직후 트레이에 아이콘 표시됨
  - [x] 사용자 확인 2부 ②(2026-12-20): 창 깜빡임 여부·알림 폴링 확인 → 토글 끄고 재부팅해 자동 실행 안 됨 확인
- [x] R143. [Run `r143-desktop-exe-rename` Step 1~3 완료 · `main` 병합 `bacf147`(2026-12-07, P4 1건 비차단) · 사용자 Step 4 확인 완료(2026-12-08) · `R141` 후속] 데스크톱 실행 파일명 `GachaNote.exe` 변경(`tauri.conf.json` `mainBinaryName`) 및 업데이트 후 Windows 릴리스 시작 시 `HKCU\...\Run` 자동 실행 경로 자동 복구(`repair_autostart_path`, 작업 관리자 비활성 상태 보존) — [`docs/archive/specs/r143-desktop-exe-rename-spec.md`](archive/specs/r143-desktop-exe-rename-spec.md)
  - [x] Step 1 (`Claude Opus High` 명세 `b74da11`) · [x] Step 2 (`Gemini 4 Hydrogen Medium` 구현 `e6fb85b`) · [x] Step 3 (`Gemini 4 Carbon High` 리뷰 `164735c`·`main` 병합 `bacf147`)
  - [x] 사용자 확인(`143-8`, 2026-12-08, 앱 안 업데이트 후 설치 폴더 `GachaNote.exe` 단독 존재·`Run` 경로 `GachaNote.exe` 갱신(레지스트리 직접 확인)·재부팅 트레이 상주·작업 관리자 `시작 앱` 이름 변경 확인함) — 원 항목: `release.bat` 배포 → 자동 실행이 켜진 기존 설치본 앱 안 업데이트 → 설치 폴더 `GachaNote.exe` 단독 존재·`HKCU\...\Run` 경로 갱신·재부팅 트레이 상주·작업 관리자 `시작 앱` 이름 `GachaNote`(항목 1개)·바로 가기·설정 토글·로그인 딥링크 확인
  - [ ] 후속(P4, 선택): `R143-REV-001` 관리자 권한 실행 상태에서 자동 실행을 켠 경우 `auto-launch` `Dynamic` 모드가 `HKLM\...\Run`에 등록해 비승격 `HKCU` 복구 대상에서 제외됨(토글 끄기→켜기로 해소)
- [x] R139. [Run `r139-guest-login-visit-ratio` Step 1~3 완료 · `main` 병합 `71359c0`(2026-12-07, P4 2건 비차단) · 사용자 Step 4 확인 완료(2026-12-07) · 🐳] 외부 도구 없는 `/dashboard` 게스트·로그인 접속 비율 자체 집계(`guest_client_visits` `SHA-256` 해시·Zero-PII, `record_guest_client_visit` 봇 차단·회선당 일 20대 상한, 로그인 전환 시 무연결 해시 삭제, `90일` 보관 `pg_cron` 자동 정리, `/admin/stats` 오늘·7일·30일 비율 막대 및 게스트 수단 분포) — [`docs/archive/specs/r139-guest-visit-ratio-spec.md`](archive/specs/r139-guest-visit-ratio-spec.md)
  - [x] Step 1 (`GPT Codex` Maker 🐳): `MIGRATION_R139_GUEST_VISIT_STATS.sql`·`SCHEMA.sql`·`README.md`·`TESTS.sql`(`R139-01`)·`database.types.ts` 구현 및 로컬 Supabase 2경로 PASS
  - [x] Step 2 (`Claude Sonnet Medium` 대행 Maker): `client-platform.ts`·`dashboard/layout.tsx` 게스트 동기화·로그인 전환 정리 및 `admin-user-stats.ts`·`/admin/stats` UI·Vitest 구현
  - [x] Step 3 (`Claude Opus High` Reviewer 🐳): 통합 정적 리뷰(`review.json`), 로컬 DB 게이트·전체 빌드 검증(`test.json`), `main` 병합
  - [x] 사용자 확인: 운영 DB 마이그레이션·README 확인 쿼리·배포·`/admin/stats` 게스트·로그인 비율 실화면 확인 완료(2026-12-07)
  - [x] `R139-REV-001` 운영 `guest_visit_daily_rate_limits` 오늘 행 3건(서로 다른 해시) 확인으로 IP 헤더 수신 확인(2026-12-07)
  - [ ] 후속(P4, 선택): `R139-REV-002` 신규 등록마다 `first_seen_at` 날짜 캐스트 전체 스캔 개선

### 경쟁 서비스(픽업지지) 비교 기반 개선 후보 (2026-11-09 등록 · Gemini 4 Argon 리뷰 확정)

> 근거: [`docs/competitive-analysis-pickupgg.md`](competitive-analysis-pickupgg.md). 실행 순서: 현재 진행 중인 R13 UI Run(`r13-phase13-2-and-13-3-ui`)을 1순위로 완수·병합한 직후, **차기 Run 1(`R32 + R34`)** → **차기 Run 2(`R33`)** 순으로 착수함.

- [x] R75. [Run `r75-r64-tests-readme` 완료·`main` 병합 `35d43b6`(2026-11-26, 리뷰 P4 2건 비차단, 🐳 로컬 `TESTS.sql` 54개 2회 PASS) · 후속 · 우선 낮음 · ②·③ 완료(2026-11-19) / ①·④ 남음(Docker 필요)] ① `sql/tests/TESTS.sql` R64 블록에 명세 §7 누락 시나리오 추가(일반 사용자 쓰기 거부, `users.role` 관리자·JWT 없음 쓰기 거부, 비승인 게임 조회 차단·관리자 조회, 잘못된 `axis_key`·빈 옵션·없는 축, 축 삭제·순서 변경 유지·게임 삭제 CASCADE, `updated_at` 갱신, 메시지 단위 검증) 후 임시 DB에서 실행 ② [x] 관리자 아이콘 삭제를 `.delete().select()`로 바꿔 0행이면 실패 표시 ③ [x] 템플릿 저장 후 아이콘 재조회를 취소 가능한 effect(`iconRefreshTick`)로 통합 ④ `sql/README.md`에 아이콘 수정은 upsert 사용 안내 1줄 (DB 스키마 변경 없음, 담당: GPT Codex(①·④))
  - [ ] R75-REV-001·002. [① 완료·Run `p4-followups-r107c-r109-r75` `main` 병합 `ac752b6`(2026-11-26) · ② 보류(비승인 게임 상태 도입 시) · P4 · 선택 후속 · 리뷰 `artifacts/r75-r64-tests-readme/iteration-01/review.json`] ① `sql/tests/TESTS.sql` R64 블록의 잘못된 `axis_key`·빈 옵션 음성 케이스를 트리거 메시지와 CHECK 이름 중 한쪽으로 고정해 개별 방어선 회귀를 잡도록 보완, ② 비승인 게임 0행 조회는 현재 `games_status_check`로 도달 불가이므로 비승인 상태가 도입될 때 동작 기반 테스트로 교체(DB 변경 없음).
- [ ] R90. [⏸️ 잠정 보류 (2026-11-16 사용자 지시, 사용자가 직접 호출할 때만 재개) · `r90-dcinside-crawling-opus-review` 검증 완료] 디시인사이드 게임별 갤러리 공식 탭(`gall.dcinside.com/.../board/lists/?id=...&search_head=...`) 기반 일정 후보 반자동 수집(`schedule_candidates`) 및 관리자 후보 검토 UI 구현:
  - [x] Gemini 4 Argon 1차 기술·약관 실측 검토서 [`docs/dcinside-schedule-crawling-review.md`](dcinside-schedule-crawling-review.md) 작성 완료 (2026-11-16, HTTP 200 SSR `tr.ub-content` 파싱 확인, `robots.txt` `Allow: /` 및 2026-10-07 약관 제11조·제16조 대조, 작성자 식별정보/본문 미수집 완화 설계)
  - [x] Claude Opus 2차 검증 완료 (2026-11-16, §6 작성: 디시인사이드 자동 수집 제외 권장, 경로 A 바로가기+링크 붙여넣기 대안, 구조화 값 저장, R90 Step 1~4 수용 기준 확정안)
  - [ ] (보류) 경로 A/B·R90 범위 결정 (§6.7) — 사용자 호출 시에만 진행
  - [x] 네이버 이용약관 원문(`policy.naver.com/rules/service.html`)의 자동 수집 금지 문구 확인 (2026-11-12 사용자 제공 본문: 사전 허락 없는 자동 수단 게시물 수집 금지, 예외 없음)
- [ ] R99. [후속 · 우선 낮음 · DB/Storage/RLS 변경 → Opus 승격 조건 ①] 기타 건의(`feedback_requests`, 특히 오류 신고) 스크린샷 이미지 첨부 기능: 전용 비공개 Storage 버킷 + Signed URL 열람 + 장수/크기 제한 + 종료·탈퇴 시 자동 정리 설계 및 구현
- [ ] R104. [⏸️ 보류 (2026-11-24 사용자 결정, 직접 호출 시에만 재검토)] 단기(1~2개월) 픽업 재화·과금 계산기(게임별 천장 시스템 차이 검토 안건)
- [ ] R107. [명세 완료 2026-11-25(Claude Opus) · Run 등록 대기 · SQL/금전 변경 → Opus 승격 조건 ①] 정기·반복 지출 자동화 — 명세 [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md), 운영 SQL 적용 순서 §6:
  - [x] R107-A. [Run `r107a-server-subscription-generation` 완료·`main` 병합 `7aa2984`(2026-11-25, iteration-01 P4 2건 비차단, 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 48개·2세션 동시성 PASS, Vitest 1,026개 통과) · **운영 DB 적용·확인 쿼리 검증 완료(사용자, 2026-11-25)** · **남음: 앱 배포(`main` push) 및 1주 관찰 후 `R107-A-CLEANUP`**] 서버 측 정기 지출 생성 통일(`pg_cron` `chronoledger-subscription-daily`, `INTERVAL_30` 부분 유니크 인덱스, SQL 단일 구현 + 클라이언트 RPC 전환·폴백) — Run `r107a-server-subscription-generation` (인수 기준 `A-1`~`A-9`)
  - [x] R107A-REV-001·002. [Run `r107c-auto-confirm` 완료·`main` 병합 `9268bf0`(2026-11-26) · P4 · 선택 후속 · 리뷰 `artifacts/r107a-server-subscription-generation/iteration-01/review.json`] ① `R107-B`·`R107-C`에서 `advance_interval_subscription.Args.p_original_target_date`의 `| null` 보존, ② `R107-C`에서 `refund_expense_payment`에 롤백 통합 시 비활성 템플릿(`is_active = false`) 생략 명시 및 검증 완료.
  - [ ] R107-A-CLEANUP. `R107-A` 운영 적용·1주 관찰 후 `subscription-sync.ts` 폴백 TS 제거 (사용자 지목 시)
  - [x] R107-B. [Run `r107b-due-today-notification` 완료·`main` 병합 `a84c6de`(2026-11-25, iteration-01 리뷰 발견 0건, 🐳 로컬 2경로 2회 멱등·`TESTS.sql` 49개 PASS, Vitest 1,037개 통과) · **운영 DB 적용·확인 쿼리 검증 완료(사용자, 2026-11-25), 앱 배포(`main` push)만 남음**] "오늘 결제 예정 N건" 알림(`EXPENSE_DUE_TODAY`, `notification_settings.expense_due_today`)
  - [x] R107-C. [Run `r107c-auto-confirm` 완료·`main` 병합 `9268bf0`(2026-11-26, iteration-01 P4 2건 비차단, 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 54개·`C-5` 2세션 병렬 3종 PASS, Vitest 78파일/1,074개·`next build` 통과) · **운영 DB `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(사용자, 2026-11-26) · 남음(사용자): `main` push 배포·구독 모달 `자동 확정` 동작 1회 확인**] 템플릿별 자동 확정(`auto_confirm`, 스토어 결제수단 한정, `process_expense_payment` core 추출, 환불 롤백 원자화, `EXPENSE_AUTO_CONFIRMED` 요약 알림, 구독 모달 토글·자동 확정 배지) — Run `r107c-auto-confirm` (인수 기준 `C-1`~`C-12`)
  - [x] R107C-REV-001·002. [Run `p4-followups-r107c-r109-r75` 완료·`main` 병합 `ac752b6`(2026-11-26) · ② 운영 DB 적용·검증 완료(사용자, 2026-11-26) · P4 · 선택 후속 · 리뷰 `artifacts/r107c-auto-confirm/iteration-01/review.json`] ① `src/components/subscription/subscription-modal.tsx` 수정 저장 시 미결제 `PLANNED` 지출 동기화 `update`에 `payment_method`·`point_platform` 포함 보완, ② `expenses.auto_confirmed_at` 상태 불변식 `CHECK (auto_confirmed_at IS NULL OR status <> 'PLANNED')` 선택 보강(자산·원장 영향 없음).
  - [x] R107 미결 질문 6건 사용자 확인 (명세 §9) — 현행 기본값 그대로 승인(사용자, 2026-12-20), 자동 확정 동작 확인 완료
- [x] R109. [Run `r109-icon-storage-migration` 구현·리뷰 완료·`main` 병합 `7f54ef1`(2026-11-25, iteration-01 P4 2건 비차단, 🐳 로컬 2경로 각 2회 멱등·`TESTS.sql` 51개 PASS, Vitest 78파일/1,067개·`next build` 통과) · **남음(사용자): 운영 DB `MIGRATION_R109_GAME_ASSETS_STORAGE.sql` 적용 → `main` push 배포 → `/admin` `[아이콘 Storage 일괄 이전]` 실행**] 공용 게임·캐릭터 기본 아이콘을 공개 읽기 Storage 버킷 `game-assets`(SHA-256 해시 경로·1년 캐시·관리자 전용 쓰기 RLS, 비공개 `user-icons` 유지)로 이전하고 관리자 등록·승인(`approve_schedule_request` `p_pickup_icon_overrides` 포함)·`/admin` 1클릭 일괄 이전 버튼 및 `public/sw.js` Cache-First 이미지 캐시(상한 500개)를 도입함 — 확정 명세 [`docs/r109-icon-storage-migration-spec.md`](archive/specs/r109-icon-storage-migration-spec.md) (Step 1 Claude Opus `High` DB/RLS 🐳 → Step 2 Gemini 4 Neon `High` 업로드·관리자·SW → Step 3 Gemini 4 Carbon `High` 리뷰·병합 🐳 → Step 4 Gemini 4 Hydrogen 마감):
  - [x] R109-REV-001·002. [Run `p4-followups-r108-r109` 완료·`main` 병합 `c52705c`(2026-11-25) · P4 · 선택 후속 · 리뷰 `artifacts/r109-icon-storage-migration/iteration-01/review.json`] ① `src/app/admin/page.tsx` `handleBulkMigrateGameAssets`의 `game_characters` 조회가 전체 카탈로그 1,000명 초과 전에 `.range()` 페이지네이션 또는 미이전 서버 필터를 쓰도록 보완, ② `pendingAssetMigrationCount` 배지 숫자가 선택 게임 외 미이전 캐릭터도 반영하도록 선택 보완(동작 영향 없음).
  - [x] R109-REV-003. [Run `p4-followups-r107c-r109-r75` 완료·`main` 병합 `ac752b6`(2026-11-26) · P4 · 선택 후속 · 리뷰 `artifacts/p4-followups-r108-r109/iteration-01/review.json` `P4F-REV-001`] `src/app/admin/page.tsx` 캐릭터 저장·삭제 핸들러에서 `fetchCharacters()`와 함께 `fetchPendingCharacterAssetCount()`도 호출해 `[아이콘 Storage 일괄 이전 (N)]` 배지 숫자가 새로고침 없이 맞도록 보완(배지 표시만 영향, DB 변경 없음, 담당: Claude Sonnet)
  - [ ] R109-CLEANUP. `R109` 운영 배포·일괄 이전 완료 및 관찰 후 `games`·`game_characters`에서 `data:image/...` 허용 제거 여부 결정 및 정리 (사용자 지목 시)
- [ ] R40. [우선 낮음] R13 후속: 엔드 콘텐츠별 다중 파티 편성(콘텐츠별 팀 수 제한·캐릭터 중복 금지) 확장 검토 (R13 Phase 13.3 완료 후, 담당: Claude Opus 설계 → GPT Codex / Claude Sonnet)

### 추가·개선·보완 후보 (2026-12-23 등록 · Claude Sonnet 점검 · 사용자 지시로 반영)

> 후보 목록임. 사용자가 지목한 항목만 착수함(자동 착수 금지). `R112`(보안·경쟁력 검토 나머지)와 겹치는 항목은 괄호에 원 ID를 적음. 「기록 기준」은 등록 시 코드 재확인을 하지 않은 항목임.

#### 보완 (결함·빈틈) — 우선 권고 `R157`

- [ ] R157. 버전 일정 날짜 변경 시 연결된 `PLANNED` 지출의 직접 정한 날짜까지 덮어씀(`sync_version_expenses_trigger`, 코드 확인) — 날짜 규칙 사용자 결정 필요, SQL 변경 → Opus. 수정 초안: 프로젝트 공유 파일 `r157/version-date-sync.patch`(파일 안 번호 `R156`은 `R157`로 고쳐야 함)
- [ ] R158. 매월 구독의 청구일 변경 후 예정일을 옮겨 미리 확정하면 `billing_cycle` 월이 어긋나 원래 날짜에 `PLANNED`가 다시 생김(기록 기준, 금전 → Opus)
- [ ] R159. 자동 확정을 켠 버전 패스가 종료일이 아닌 버전 시작일(`target_date`)에 결제됨(기록 기준, 금전 → Opus)
- [ ] R160. 직접 입력 적립 포인트(`p_custom_earned_points`)에 상한 없음(`R112` `F1`, 코드 확인, SQL·금전 → Opus)
- [x] R161. [수정 완료(2026-12-24, `Gemini 4 Hydrogen Medium`) · `🚀 배포 필요(웹·데스크톱)` · 실기기 1회 업스케일 확인 대기] 데스크톱 AI 업스케일러가 런타임 로드 실패 시 조용히 일반 변환으로 넘어감(`R112` `F5`) → `image-upscaler.ts` `wasmPaths`를 `{ wasm: "/ort/ort-wasm-simd-threaded.wasm" }`로 지정해 미복사 `.mjs` import 차단 해소
- [ ] R172. 총자산 음수 허용 불일치(`R112` `F2` — `NAVER_PAY` 충전은 총자산 부족 시 거부하나 `WALLET`+자산 차감은 음수 통과, 의도 여부 명세 확인·RPC 일치, SQL·금전 → Opus)
- [ ] R173. 공용 아이콘 외부 호스트 제한 및 CSP `img-src` 축소(`R112` `S6` — `default_icon_url`의 임의 `https://` 허용을 `game-assets` 공개 URL 접두사로 제한, `R109-CLEANUP`과 연계)
- [x] R174. [완료(2026-12-24, `Gemini 4 Hydrogen Medium`) — `R150` `[ ]` 정정·`handoff.md` 미push 문구 제거·`progress.md` 순서 이탈 14건 정리·보관 머리말 갱신·`R146`/`R147` 리뷰 상태 정리·병합 완료 워크트리 2개/로컬 브랜치 4개/원격 브랜치 35개 삭제 완료] 2026-12-20 주간 문서 감사 미결 경고·정리 후보 해소([`doc-audit-report.md`](doc-audit-report.md))

#### 추가 (새 기능)

- [ ] R176. [`main` 병합 `fcaf5d4`(2026-12-24) · 🐳 로컬 DB 통과 · 운영 DB 적용 대기 · `🚀 배포 필요(웹·데스크톱)`] 관리자 게임별 캐릭터 이미지 출처 바로가기 링크(`games.character_source_url`, 게임 등록·수정 입력, `캐릭터 관리` 툴바 컨트롤 고정 폭·`+ 캐릭터 추가` 문구 통일·비활성 고정 `이미지 출처` 버튼, 캐릭터 추가·수정 모달 보조 링크) — [`docs/r176-admin-character-source-link-spec.md`](r176-admin-character-source-link-spec.md)
  - [ ] 사용자: 운영 `MIGRATION_R176_CHARACTER_SOURCE_URL.sql` 적용·확인 쿼리 → `release.bat` 배포 → `/admin` 동작 확인
  - [ ] `R176-REV-001`(P4, 선택): 출처 링크 검증을 아이콘 업로드 앞으로 이동
  - [ ] `R176-REV-002`(P4, 선택): 링크 해제·새 게임 등록·픽업 전용 모달 링크 테스트 추가
  - [ ] `R176-REV-003`(P4, 선택): `admin/page.tsx` 주석 오타 `출처리스트` 정정
- [ ] R162. 비밀번호 재설정(이메일 가입·로그인은 있으나 재설정 경로 없음)
- [ ] R163. 관심 일정·예정 지출의 외부 캘린더 구독(ICS) (`R112` `C3`)
- [ ] R164. 클라이언트 오류 수집 + 오류·404 안내 화면(`R112` `A3`)
- [ ] R165. JSON 백업 복원(`R113`은 내보내기만, 복원 제외였음)
- [ ] R166. 월 과금 리포트·캐릭터 프리셋 이미지 공유 카드(`R112` `C4`)

#### 개선 (구조·운영)

- [ ] R167. 거대 파일 분리(`admin/page.tsx` 3,542줄, `expenses/page.tsx` 2,876줄, `expense-modal.tsx` 1,523줄 — 2026-12-23 기준, `R112` `A2`)
- [x] R168. [완료(2026-12-24, `Gemini 4 Hydrogen Medium`) — `.nvmrc` `24`, `ci.yml` 주석, `package.json` `engines.node >=24` 통일] Node 버전 통일(`.nvmrc` 20은 지원 종료, CI는 24, 테스트 도구는 22.22 이상 필요)
- [ ] R169. 운영 DB 마이그레이션 적용 이력 추적(`R112` `A1`)
- [ ] R170. 관리자 판정 근거(JWT `app_metadata`·`users.role`) 단일화 — 설계 결정 필요(`R112` `S4`)
- [ ] R171. 게임·일정·캐릭터 요청 제출 상한(상한은 기타 건의에만 있음, `R112` `S5`)
- [x] R175. [해소 확인(2026-12-24, `Gemini 4 Hydrogen Medium`) — Node v24.22.2에서 `npx vitest run` **134파일 1,662건 전원 통과**(기존 실패 5건은 클라우드 Node 22 환경 차이였음)] 기존 Vitest 기준선 실패 5건 해소(`image-resizer`·`classification-icons`)

#### 확인 필요 (사용자)

- [ ] 실사용 시뮬레이션 봇(`R127`) **2026-12-31 종료 예정**(`docs/handoff.md` `R144` 행 기준) — 연장 여부 결정
- [ ] `schedule-version-tree`(`R153`)·`default-tone-v2`(`R154`)는 2026-12-22 알파 졸업(`10b668f`)됐으나 `R154` 졸업 차단 조건(`R154-F2`, 강조색 확인 등)이 미완으로 남음 — 확인 여부를 알려 주면 상태 정리

---

## 후속 단계: Windows Tauri 데스크톱 통합 (`t1-t4-desktop-and-followups` 명세 확정 2026-11-25 — [`docs/t1-t4-desktop-and-followups-spec.md`](archive/specs/t1-t4-desktop-and-followups-spec.md))

- 완료 게이트: Web/PWA MVP 조건이 통과되고, 동일 기능의 데스크톱 인증/핵심 흐름 테스트가 통과한 뒤 Windows 앱 배포를 승인한다.

> 열린 항목이 없는 완료 구간과 완료된 `R` 항목은 [`docs/archive/to-do-archive.md`](archive/to-do-archive.md)로 옮김.
