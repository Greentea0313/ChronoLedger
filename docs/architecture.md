# 시스템 아키텍처 및 책임 구조 (architecture.md)

아키텍처 결정의 기준은 [revisions_and_decisions.md](spec/revisions_and_decisions.md)다. 이 문서는 런타임 구성요소와 각 계층의 책임을 정한다.

화면 흐름, 데이터 계약, RPC 경계, 보안 및 검증 설계는 [detailed-design.md](detailed-design.md)를 참조한다. 이 문서는 승인 기준을 구체화하며 미승인 구현 선택은 미결정으로 남긴다.

## 1. 구성

- UI 스타일 계층(Phase 8): `globals.css`의 RGB 채널 CSS 변수(dark 기본, `[data-theme="light"]`)가 `tailwind.config.ts`의 시맨틱 색(`bg-surface`, `text-content`, `bg-primary` 등)에 매핑된다. 레거시 gray/blue 등 유틸리티는 같은 토큰으로 재매핑된다. 중단점은 md=900, lg=1280.

```text
Next.js App Router
├── 모바일: PWA (SRS 제품 범위; 앱 버전/첫 릴리스 미결정)
└── 데스크톱: Windows Tauri v2 정적 export (자동 업데이트: GitHub Releases `latest.json`, R110)
        │ Supabase SDK / 인증 세션
        ▼
Supabase
├── Auth: 이메일 및 Google OAuth
├── PostgreSQL: RLS 격리, 원자적 RPC, 일정 동기화 트리거
├── Storage: 소유자 전용 비공개 커스텀 아이콘(`user-icons`) + 관리자 쓰기 전용 공개 카탈로그 아이콘(`game-assets`, R109)
└── pg_cron, Edge Functions & 원자적 RPC:
    ├── dispatch_due_account_deletions + purge-account-deletions(Edge Function): 탈퇴 요청 직후 pg_net 즉시 호출 + 5분 주기 pg_cron으로 Storage API(`user-icons`) 삭제·검증 후 개인 데이터·`auth.users` 영구 삭제 (R142)
    ├── purge_expired_notifications: 매일 00:15 UTC 30일 경과 알림 자동 정리 (R84)
    ├── purge_expired_guest_visits: 매일 19:15 UTC 게스트 방문 90일 보관·일시 IP 제한 버킷 정리 (R139)
    ├── run_daily_subscription_automation: 매일 23:50 UTC(KST 08:50) 정기 지출 회차 서버 생성(R107-A) 및 스토어 자동 확정 템플릿 결제 확정(R107-C)
    ├── enqueue_daily_notifications: 매일 00:00 UTC(KST 09:00) 일일 알림 적재 (R39·R107-B·R107-C)
    └── request_account_deletion, get_account_deletion_status: SECURITY DEFINER RPC
```

## 2. 데이터 및 권한 경계

- 클라이언트는 Supabase SDK를 통해 데이터 조회와 허용된 사용자 요청을 수행한다. 비밀 키를 포함하지 않는다.
- `public.users`(역할·닉네임)는 본인 행만 조회한다. 가입 닉네임은 메타데이터 `nickname`(최대 20자) 또는 `NULL`이며 이메일에서 만들지 않는다(`MIGRATION_USERS_PROFILE_PRIVACY.sql`).
- PostgreSQL RLS는 개인 데이터 소유권을 강제한다. 관리자 권한은 JWT `app_metadata.role=admin`을 기준으로 하며 값은 Supabase 관리 콘솔/서버에서만 부여한다. DB는 `public.is_admin()` 하나로만 판정하고, `public.users.role`은 `auth.users` 트리거가 맞추는 화면 표시용 사본이라 직접 바꿀 수 없다(R170). 게임·일정·캐릭터 요청은 사용자별 검토 대기 5·20·20건까지만 받는다(R171).
- 공용 `games` 카탈로그와 `game_schedules`는 인증 사용자가 읽는다. 직접 변경은 관리자만 가능하다. 사용자 제안은 `game_requests`·`schedule_requests`·`character_requests`·`feedback_requests`(기타 건의, 본인 조회·`PENDING` 등록만 허용)에 저장하고 관리자 승인·반려·답변 RPC(`answer_feedback_request` 등)로 반영한다.
- `public.notifications`는 본인 `SELECT`만 허용하며 직접 쓰기를 원천 차단함. 알림 행은 관리자 승인·반려·건의 답변 RPC 내부에서 같은 트랜잭션으로 생성하고, 읽음 처리는 `mark_notifications_read` `SECURITY DEFINER` RPC만 허용함(R84).
- 자산·포인트 원장·지갑 설정·확정 지출은 전용 `SECURITY DEFINER` RPC 경로에서 검증 및 원자적으로 변경한다. 함수 실행 권한은 `authenticated`로 제한한다.
- 게스트 접속 집계(R139)는 원문 토큰·IP·User-Agent 없이 도메인 분리 SHA-256 해시만 저장한다. `guest_client_visits`·`guest_visit_daily_rate_limits`는 RLS·권한 회수로 직접 접근을 막고 `record_guest_client_visit` 및 `purge_expired_guest_visits` RPC만 사용한다. 로그인 시 `record_user_client_platform`이 전달된 게스트 토큰의 해시 행을 지우며 사용자 ID와 연결하지 않는다.
- 확정 지출의 메타데이터·게임·픽업 연결 사후 수정은 `update_confirmed_expense_metadata` 단일 8인자 `SECURITY DEFINER` RPC로 처리함(R137). 기존 5인자 호출은 게임·픽업·버전 연결을 보존하고 새 모달 경로는 대상 소유·확정 상태·게임과 `PICKUP` 일정 일치·탈퇴 대기를 검증함. 금액·포인트·자산 원장은 수정하지 않음.
- `VERSION`/`PICKUP` 일정의 날짜 변경 트리거는 관련 예정 지출만 동기화한다. 확정 회계 기록은 수정하지 않는다.

## 3. 클라이언트 모듈 책임

- `src/app/`: 인증(`/auth`), 대시보드 홈·캘린더(`/dashboard`), 소비(`/dashboard/expenses`), 게임 관리(`/dashboard/games`), 보유 캐릭터·조합 프리셋(`/dashboard/characters`), 설정(`/dashboard/settings`), 관리자(`/admin`, `/admin/requests`) 화면의 라우팅과 페이지 조립.
- `src/app/dashboard/settings/page.tsx`: 개인/알림 탭과 `?tab=notifications` 주소 동기화를 담당함. `DesktopResolutionCard`는 Tauri 런타임에서만 표시되고 시작 해상도 명령을 호출함(R121).
- `src/components/calendar/weekly-schedule-list.tsx`: 주차별 지출 날짜·확정 모달 진입과 연결 지출이 모두 확정된 일정 표시를 담당함(R121).
- `src-tauri/src/lib.rs`: 데스크톱 전용 `desktop-prefs.json` 저장과 허용된 `720p`/`900p` 창 크기의 시작·즉시 적용 명령을 담당함(R121). `tauri.conf.json` `mainBinaryName`으로 실행 파일명을 `GachaNote.exe`로 유지하며, Windows 릴리스 시작 시 `HKCU\...\Run`의 자동 실행 경로를 현재 exe 경로로 복구함(R143).
- `src/app/page.tsx`는 단일 로그인 경로 `/auth`로 이동한다. `src/app/dashboard/layout.tsx`는 세션 로딩과 사용자 존재 여부를 확인해 보호 화면 렌더링을 제어한다. 데이터 권한은 Supabase RLS가 강제한다.
- `src/lib/budget-calculations.ts`: 월별 예산 귀속(PLANNED=종료일 월, CONFIRMED=결제월)·만료 예정 탐지·`calculateGameBudgetUsage` 게임별 월 예산 합산(R114). 게임 관리 화면은 월 예산을 설정하고 지출 화면은 선택 월의 게임별 예산 사용률을 표시함. `sql/`의 일일 알림 생성 경로는 80%·100% 예산 알림과 월간 리포트 알림을 큐에 넣음. `src/components/expense/overdue-planned-modal.tsx`: 만료 항목 결제/예정 취소. `src/lib/use-online-status.ts`, `src/components/ui/offline-banner.tsx`: 오프라인 감지·배너·쓰기 잠금. `public/manifest.json`: PWA 매니페스트. `public/sw.js`, `src/components/pwa/service-worker-register.tsx`: 앱 셸 + 로그인 사용자별 Supabase 읽기 캐시 Service Worker와 등록/로그아웃 캐시 삭제. `src/lib/offline-guard.ts`: 쓰기 핸들러 오프라인 가드.
- `src/components/wallet/store-wallet-widget.tsx`: 스토어 지갑 설정/수동 보정 위젯(설정 페이지). `src/components/expense/expense-modal.tsx`, `expense-detail-modal.tsx`: 결제(`process_expense_payment` → 내부 `_process_expense_payment_core`)와 환불(`refund_expense_payment`, `INTERVAL_30` 다음 회차 롤백 원자 포함, R107-C) 모달. `src/lib/payment-calculations.ts`: 실결제액·적립 추정·검증·RPC 오류 매핑.
- `src/components/calendar/`: 반응형 월간 캘린더, 일정 배너, 메모 도트, 선택 날짜 상세 및 예산 화면. 타일에는 금액을 그리지 않는다.
- `src/components/calendar/desktop-calendar.tsx`: 6주 월간 그리드와 타일 렌더링(배너/아이콘/메모 도트 전용, 금액 미표시).
- `src/components/calendar/hero-sidebar.tsx`, `mobile-drawer.tsx`: 선택일 상세, 예산 진행률, 포인트 요약을 데스크톱/모바일 각각의 레이아웃으로 표시한다.
- `src/components/admin/`: `/admin` 화면의 영역별 훅(`use-*.ts`: 공용 목록·일정·캐릭터·게임·분류 아이콘)과 탭·창 컴포넌트(R167). 훅은 `src/app/admin/page.tsx`가 모두 호출하고 결과를 화면 컴포넌트에 넘김. 탭·창을 닫아도 입력과 필터가 남아야 하므로 상태를 화면 컴포넌트로 내리지 않음.
- `src/components/expense/use-*.ts`, `*-card.tsx`, `*-list.tsx`, `subscriptions-tab.tsx`: `/dashboard/expenses` 화면의 훅(공용 데이터·통계·내역·수익·구독·지출 창 열기)과 화면 컴포넌트(R167). 구성 방식은 `src/components/admin/`과 같음. 지출 창의 결제 계산·저장은 `expense-modal.tsx`에 있음.
- `src/lib/expense-search.ts`: 불러온 지출을 조건(항목명·게임·카테고리·결제수단·날짜 범위)으로 거르고 확정·예정 실결제액을 나눠 더하는 순수 함수(R182). 날짜는 `getBudgetDate` 기준. 화면은 `expense-search-panel.tsx`이며 조건 상태는 베타 게이트 안쪽에만 있음.
- `src/lib/pickup-forecast.ts`, `src/components/expense/pickup-forecast-tab.tsx`, `use-pickup-wishlist.ts`: 소비 화면 「픽업 지출」 탭(R184, 베타 `pickup-forecast`). 게임을 고르면 픽업 캐릭터별로 쓴 금액을 막대 차트(`pickup-spend-chart.tsx`, R186: 날짜순 3개월·1년, 금액순 1년)로 보이고 아래에 지금 픽업과 연결하지 않은 지출을 둠. 캐릭터 이름과 이미지는 `use-pickup-characters.ts`가 고른 게임만 읽음. 금액은 `buildPickupSpendBreakdown`으로 세어 「픽업별 과금 분석」과 같음. 지출 창의 한 번에 고르기 버튼은 `pickup-quick-select.tsx`이며 같은 게이트 안에서 기존 선택 값만 바꿈. 이 탭이 보이는 이용자에게는 첫 탭의 `pickup-spend-card.tsx`를 숨김(R186-16).
- `src/lib/annual-report.ts`, `src/components/expense/annual-report-entry.tsx`, `annual-report-dialog.tsx`: 소비 화면 「연간 결산」 창(R183, 베타 `annual-report`). 이미 불러온 지출에서 「게임」 분류만 계산하고 저장하지 않음. 확정은 결제일, 취소한 예정은 종료일의 연도로 셈(취소 지출에 `getBudgetDate`를 쓰면 해가 바뀜).
- `src/components/expense/`: 예정 지출 입력, 결제/환불 RPC 호출, 예산 요약·만료 예정 지출 및 CSV 가져오기 모달 흐름. `src/lib/csv.ts`는 RFC 4180 CSV 파싱·UTF-8/EUC-KR 디코딩, `src/lib/expense-import.ts`는 가져오기 행 해석·중복 의심·검증 페이로드 구성을 담당함(R115). `import_confirmed_expenses`·`delete_import_batch`는 가져오기 값과 배치 취소 권한을 서버에서 검증함.
- `src/components/game/`: 공용 카탈로그 선택 및 게임 요청, 일정·캐릭터 추가/수정 제안, 기타 건의(`feedback_requests`) 제출 및 내 요청 현황 조회, 개인 아이콘 업로드/표시.
- `src/components/layout/notification-bell.tsx`: 로그인 사용자 상단바 앱 내 알림함(최근 30건·미읽음 배지·KST 시각·`mark_notifications_read` RPC·상대 경로 이동, R84).
- `src/lib/schedule-preferences.ts`: `users.show_unofficial_schedules` 설정 조회·저장 및 마이그레이션 미적용 상태 처리. 공식 여부는 `game_schedules.is_official`/`schedule_requests.is_official`로 관리하며, 사용자 설정에 따라 일정 화면에서 비공식 일정을 필터링한다.
- `src/app/admin/requests/`: 관리자 전용 게임/일정/캐릭터 요청 승인·반려 및 기타 건의 대기열 답변/종료(`answer_feedback_request`) 화면. DB 변경은 승인된 RPC 경로를 사용한다.
- `src/lib/`: 단일 Supabase client(웹·Tauri 모두 PKCE, callback URL 자동 감지 비활성화), `password-reset.ts`(메일 인증번호 확인·비밀번호 변경. 세션을 저장하지 않는 `createRecoveryClient()`만 사용해 앱 로그인과 분리, R162), `auth-adapter.ts`(데스크톱 판정·OAuth 시작/콜백 `code` 교환 공용 계약, 외부 인증 URL origin 검증), `tauri-auth.ts`(`getCurrent` 1회 + `onOpenUrl` 딥링크 처리), `game-asset-storage.ts`(공용 게임·캐릭터 기본 아이콘 SHA-256 해시 경로 `game-assets` 업로드·기이전 URL 단락 반환, R109), 인증 상태, KST 날짜 범위·예산 계산, 이미지 변환, 캐시 및 오프라인 쓰기 차단.
- `src/lib/pickup-expense-utils.ts`: 지출 모달의 버전·기간별 픽업 후보 계산, 구 `[PICKUPS:...]` 메모 태그 정리, 확정 지출을 픽업 또는 일반 과금 버킷에 1회 귀속하는 순수 계산을 담당함(R136).
- `src/lib/pickup-character-registration.ts`: 픽업 전용 캐릭터(`is_pickup_only = true`) 등록 공용 함수 `registerPickupOnlyCharacter`. 관리자 일정 폼의 `[+ 새 픽업 캐릭터]`와 캐릭터 탭(템플릿 없는 게임)의 `[+ 캐릭터 추가]`가 함께 사용함(R66). 프리셋 탭(R76, R62 작업 공간·편집 창 대체): `src/components/character/preset-board.tsx`(`@dnd-kit` `DndContext`, 900px 이상 캐릭터 사이드바 + 전체 프리셋 카드 그리드, 900px 미만은 `preset-character-picker.tsx` 하단 선택 창), `preset-board-card.tsx`(카드·슬롯 정렬, 제목·메모 인라인 편집). `src/lib/preset-board.ts`: 드래그 id·드롭 판정·저장 페이로드 순수 함수. `src/lib/use-preset-board.ts`: 단일 FIFO 쓰기 큐 즉시 저장(낙관적 갱신, 실패 시 재조회, `update_character_preset_slots`·`reorder_character_presets` RPC, 미적용 폴백). `src/lib/use-board-sensors.ts`: 마우스 6px·터치 200ms·키보드 센서(입력란·`data-no-dnd` 제외), 프리셋 보드·즐겨찾기 정렬 공용. `src/lib/use-media-query.ts`: `matchMedia` 기반 `useMediaQuery`(미지원·SSR은 false). `character-roster.tsx`와 프리셋 보드 사이드바·선택 창은 `buildCharacterSections`로 즐겨찾기/보유/미보유 3구역을 표시하고, 즐겨찾기 순서는 dnd-kit 카드 전체 드래그로 바꾸고 `reorder_favorite_characters` RPC로 저장함(컬럼·RPC 미적용 DB에서는 이름순 폴백, R63).
- `src/lib/calendar-utils.ts`: 캘린더 그리드와 말일 보정 날짜 계산. `src/lib/subscription-sync.ts`: 정기 구독 회차 생성·연장·환불 롤백 서버 RPC(`ensure_subscription_expenses`·`advance_interval_subscription`·`rollback_interval_subscription`) 호출(R107-A). 실패는 비차단 경고만 남기며 브라우저가 회차를 직접 쓰지 않음(R107-A-CLEANUP).
- `src/components/ui/`: 공통 Button, Card, Input, Dialog, Select, Progress, Drawer UI 컴포넌트. Progress는 Radix UI, Drawer는 Vaul 기반이며 alias는 `components.json`에 정의한다.
- Web/PWA 앱의 `public/fonts/a2z/`: 자체 호스팅하는 A2Z WOFF2 9개 굵기 및 SIL OFL 1.1 고지.
- `src/types/`: 배포한 PostgreSQL 스키마에 맞춰 생성한 TypeScript 타입.
- `(구) netlify/functions/`: Netlify 배포 방식 폐기에 따라 저장소에서 제거됨(`netlify.toml`, `@netlify/functions` 의존성 포함). 계정 삭제는 `request_account_deletion` 직후 `pg_net` 웹훅과 5분 주기 `pg_cron`(`dispatch_due_account_deletions`)이 Supabase Edge Function(`purge-account-deletions`)을 호출해 Storage API로 `user-icons` 비공개 객체를 삭제·검증한 뒤, `purge_expired_account_deletion_requests`가 빈 스토리지를 교차 확인하고 개인 데이터 및 `auth.users`를 원자적으로 영구 삭제하는 파이프라인으로 처리함(최대 10회 지수 백오프 후 `MANUAL_REVIEW` 전환, R142).
- `md/`: 통합 기획 원본, 기능 명세, DB 스키마, 프로젝트 에이전트 지침, 멀티 에이전트 협업 제안과 검토.
- `docs/`: 진행 현황, 아키텍처, 인수인계, 구현 체크리스트, 변경 이력, 주의사항.
- `docs/ai-collaboration-usage.md`, `docs/ChronoLedger_collaboration_guide.md`: 기존 수동 절차와 초보자를 위한 최소 개입 협업 흐름 및 사용자 개입 안내.
- `.github/copilot-instructions.md`, `.github/agents/`, `.agents/rules/`, `.agents/skills/`: VS Code 및 다중 AI 에이전트(Gemini 4 Argon, GPT Codex, Claude Sonnet / Opus, GitHub Copilot, Gemini 3.8 Flash) 지침과 ChronoLedger Orchestrator/Maker/Reviewer 스킬 프로필. 루트 `docs/handoff.md` 최상단의 `Active AI Collaboration Dispatch Queue`를 단일 진실 공급원(Blackboard)으로 삼아, 사용자가 `"인수인계 문서를 확인해"`를 입력하면 각 모델이 할당된 역할(`▶ READY`) 또는 토큰 소진 비상 인계(`⚠️ HANDOVER_NEEDED` 및 `git diff` 자동 스캔 복구) 과제를 즉시 수행하고 다음 단계로 배턴을 넘긴다.
- `.agents/skills/`(Skill 원본)와 `.claude/skills/`(Claude Code용 사본): 역할별 절차(handoff·orchestrator·maker·reviewer·sql-migration·docs-closeout)를 필요할 때만 읽도록 나눈 Skill임. 원본만 수정하고 `scripts/collaboration/Sync-Skills.ps1`로 사본을 맞춤(`-Check`로 차이 검사). 다른 도구 경로는 지원 확인 후 `$Targets`에 추가함.
- `docs/archive/*-archive.md`: `docs/handoff.md`·`progress.md`·`changelog.md`·`to-do.md`에서 옮긴 끝난 Run·오래된 기록 보관 파일. 평소에는 읽지 않음.
- `md/ChronoLedger_UI_Design_Sheet.md`, `docs/design-v1-ko.html`, `docs/design-preview-ko.html`: SRS에 근거한 UI 설계 참조 및 정적 목업. 반응형 시안은 자체 호스팅 폰트 자산을 `docs/assets/fonts/a2z/`에서 가져온다. 실제 제품 UI 구현은 별도다.
- `docs/Netlify_Web_Architecture_Proposal.md`: 이전 Netlify 플랫폼 제약 검토 문서. Netlify 배포 방식 폐기 및 Cloudflare Pages 단일 호스팅 확정으로 폐기됨.
- `artifacts/`: run manifest, 반복별 정적 리뷰/테스트 JSON, 민감정보를 제거한 종료 보고서 및 JSON Schema.
- `scripts/collaboration/`: 깨끗한 저장소 상태를 확인하고 실행 전용 Git worktree를 만드는 스크립트, collaboration artifact JSON Schema 검증기 및 승인된 단일 run/SHA의 Gemini Reviewer 초안을 만드는 제한 PoC.
- `scripts/generate_dummy_expenses.py`: 홍보·시연용 9~11월 더미 지출 CSV(R113 자체 형식, R115 가져오기 호환)를 고정 시드로 생성함(R123). 개인 데이터를 쓰지 않으며 결과는 테스트 계정 `CSV 가져오기`로만 삽입함.
- `.worktrees/`: run별 격리 작업 트리 위치이며 Git에서 제외한다. Orchestrator가 먼저 `New-CollaborationRun.ps1`로 `.worktrees/<run_id>`를 생성한 뒤 루트 `docs/handoff.md` 큐에 대상 경로를 기록하며, 자동 강제 초기화는 사용하지 않는다.

## 4. Storage 및 캐시

- `user-icons`는 비공개 버킷이다. 키는 게임 커스텀 아이콘 `{user_id}/{game_id}.webp`, 캐릭터 커스텀 아이콘 `{user_id}/characters/{character_id}.webp`이며 Storage RLS는 인증된 소유자 경로만 허용한다.
- 업로드 전 원본(최대 5 MiB)을 256×256 WebP로 변환한다. 결과가 100 KiB를 넘으면 업로드를 거부하고 안내한다.
- 앱은 `user-icons` 객체를 소유자 세션으로 가져와 표시하며 공개 URL은 만들지 않는다.
- `game-assets`는 공용 게임·캐릭터 기본 아이콘 전용 공개 읽기 버킷임(R109, 100 KiB 상한, `image/webp`). 키는 `games/{sha256}.webp`·`characters/{game_id}/{sha256}.webp`이며 Storage RLS로 `anon`·`authenticated` 읽기와 관리자 전용 쓰기만 허용함(`getPublicUrl` 호출이 허용되는 유일한 버킷임). `public/sw.js`는 동일 Supabase 출처의 `game-assets` 공개 경로를 `chronoledger-game-assets-v1` 캐시에 Cache-First(상한 500개 FIFO)로 보관해 오프라인 표시를 지원함.
- 계정 삭제 요청에서는 소유자의 Storage 아이콘 객체를 정리한 뒤 Auth 계정 삭제를 완료해야 한다. 사용자 테이블의 cascade 삭제만으로 Storage 객체가 제거된다고 가정하지 않는다.
- 오프라인 캐시는 유효 세션에서 읽기 전용이다. 만료 예정 지출 모달은 오프라인에서 닫을 수 있고, 온라인 복귀 때 미해결 항목을 재조회해 다시 처리를 요구한다. 세션 만료 시 개인 데이터 캐시를 표시하지 않는다.

## 5. 배포 및 미검증 사항

- SRS는 Android PWA와 Windows Tauri v2, 단일 Next.js 코드베이스 및 Tauri 정적 export 방향을 정한다. Android PWA 실기기 검증은 웹사이트 우선 요청에 따라 보류됐으나 제품 범위는 유지한다. 앱 릴리스 버전은 `0.2.0`(첫 자동 업데이트 릴리스)이며 원천은 `package.json`이다.
- 데스크톱 자동 업데이트(R110): `tauri-plugin-updater`·`process`, 서명 공개 키는 `tauri.conf.json`, 개인 키는 GitHub Secrets에만 둔다. 태그 `desktop-vX.Y.Z` push가 `.github/workflows/desktop-release.yml`로 빌드·서명·Release 업로드를 실행하고, 앱은 `src/lib/desktop-updater.ts`(동적 import 래퍼)와 루트 레이아웃의 `desktop-update-banner.tsx`로 시작 시 1회 확인한다. 절차는 [desktop-release.md](desktop-release.md)를 따른다.
- 웹 호스팅 플랫폼은 **Cloudflare Pages**로 최종 확정되었으며, 이전 Netlify 배포 방식은 완전히 폐기되었다. Next.js 단일 정적 export(`output: 'export'` -> `out/`) 산출물을 Cloudflare Pages에 배포하며(트래픽 무제한, 월 500회 빌드, Production branch `release` — `main` push는 Preview만 만들고 운영은 `release.bat`가 `release`를 fast-forward할 때 배포, R132; 운영=알파·Preview=관리자 전용 베타, 빌드 변수 `NEXT_PUBLIC_APP_CHANNEL`과 `src/lib/app-channel.ts`로 구분, R149), 불변 캐시/보안 헤더(`public/_headers`: HSTS·Permissions-Policy·`frame-ancestors 'none'` 포함) 및 SPA 라우팅(`public/_redirects`)을 통해 호스팅된다.
- CSP: `npm run build`의 `postbuild`(`scripts/inject-csp.mjs`)가 `out/**/*.html`마다 인라인 스크립트 SHA-256 해시 기반 CSP `<meta>`를 넣는다. 같은 `out/`이 웹과 Tauri에 쓰이므로 `tauri.conf.json` `security.csp`는 `null`로 둔다.
- CI: `.github/workflows/ci.yml`이 PR·`main` push마다 `tsc`·lint·Vitest·`npm run build`를 실행한다(Supabase 값은 자리표시자). `release`는 `main`에서 통과한 커밋으로만 fast-forward되므로 CI 대상에 넣지 않는다.
- UI 설계는 [UI Design Sheet](spec/ChronoLedger_UI_Design_Sheet.md)를 따른다. 이는 SRS가 정한 동작을 보존하며, `[PROPOSED]`로 표시된 시각/배치 선택은 구현 전에 확정한다. [한국어 HTML 목업](design-previews/design-v1-ko.html)은 단일 대시보드의 정적 시각 참고 자료다.
- DDL/RPC/RLS는 [SCHEMA.sql](../sql/SCHEMA.sql)(신규 설치용 통합 마스터)에 둔다. `sql/`은 `migrations/`(기존 DB 동기화, 재실행 안전), `seed/`, `tests/`, `checks/`(운영 DB와 저장소의 차이 점검, 조회 전용), `archive/`(실행 금지)로 나뉘며 실행 순서와 반영 확인 쿼리는 [sql/README.md](../sql/README.md)를 따른다. 적용 이력은 DB의 `schema_migration_log`에 실행 1회당 1행씩 남는다(R169). 사용자는 전용 테스트 프로젝트에서 rollback-only smoke suite의 최종 PASS 및 fixture 롤백을 확인했다. 이는 전체 SRS 수용 기준 또는 Production 배포 검증을 뜻하지 않는다.
- Excalidraw 다이어그램 자산(VS Code Excalidraw 확장 또는 [excalidraw.com](https://excalidraw.com)에서 열람 가능):
  - 데이터베이스 통합 ERD(20개 테이블, `SECURITY DEFINER` RPC 쓰기 경계, 트리거 및 Storage 연동): [chronoledger-erd.excalidraw](diagrams/chronoledger-erd.excalidraw)
  - 비개발자·자연어 기반 서비스 기능 상호작용 & 목적 지도(6대 영역, 3대 순환 루프): [chronoledger-functional-map.excalidraw](diagrams/chronoledger-functional-map.excalidraw)
- 오류 기록(`R164`): `src/lib/error-reporter.ts`가 가린 화면 오류를 로그인 토큰 없이 `record_client_error`로 보내고, `chronoledger-error-check`(`pg_cron`, 매일 09:20 KST)가 90일 정리와 디스코드 알림 1건을 맡음. 관리자 화면은 `/admin/errors`.
- 계정 삭제 처리는 `request_account_deletion` 직후 `pg_net` 웹훅 + 5분 주기 `pg_cron`(`dispatch_due_account_deletions`)이 Edge Function(`purge-account-deletions`)을 호출해 Storage API로 `user-icons` 비공개 객체를 먼저 삭제·검증한 뒤, `purge_expired_account_deletion_requests`가 빈 스토리지를 교차 확인하고 개인 데이터 및 `auth.users`를 원자적으로 영구 삭제함(최대 10회 지수 백오프 후 `MANUAL_REVIEW` 전환, R142).
