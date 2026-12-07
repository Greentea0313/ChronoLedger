# R125 앱 이름 변경 명세: ChronoLedger → 가챠노트(GachaNote)

> 작성: Claude Opus (High), 2026-12-01, 사용자 직접 요청. 결정·범위·인수 기준만 담으며 구현은 별도 커밋으로 하고 다른 모델이 리뷰함(`.agents/rules/collaboration.md` §2.1-5).

## 0. 사용자 결정 (2026-12-01 질문 카드)

| 항목 | 결정 |
| :--- | :--- |
| 새 이름 | **가챠노트** (영문 **GachaNote**, 주소·식별자용 소문자 **`gachanote`**) |
| 변경 범위 | 보이는 이름·웹 주소에 더해 **앱 내부 식별자까지 전부 변경**(데스크톱 앱 ID, 로그인 딥링크, 브라우저 저장 키 등) |
| 웹 주소 | 새 Cloudflare Pages 프로젝트 `gacha-note`로 **`https://gacha-note.pages.dev`** *(원안 `gachanote.pages.dev`는 선점돼 2026-12-01 변경)* |
| 근거 | 현재 사용자는 본인뿐이고 검색 노출도 없어, 기존 데이터·설치본 초기화 비용을 감수할 수 있음 |

## 1. 바꾸지 않는 것 (의도된 예외)

- **개발용 코드명 `ChronoLedger`**: 저장소 폴더·GitHub 저장소(`Greentea0313/ChronoLedger`)·스킬 이름(`chronoledger-*`)·협업 스크립트·`docs/` 과거 기록·`artifacts/`·`sql/archive/`. 사용자에게 보이지 않고, 바꾸면 규칙·스킬·자동화 전체를 고쳐야 함.
- **데스크톱 업데이트 주소**: `https://github.com/Greentea0313/ChronoLedger/releases/...` 그대로임(저장소 이름 유지).
- **DB `pg_cron` 작업 이름**(`chronoledger-*`): 운영 DB 마이그레이션이 필요한데 사용자에게 보이지 않아 이득이 없음.
- **아이콘 디자인**: 현재 "C" 모양 아이콘은 이번 범위 밖임. 새 이름에 맞는 아이콘은 사용자가 원하면 후속 과제로 함.

## 2. 이름 규칙

| 용도 | 값 |
| :--- | :--- |
| 화면 표시(웹 제목, 로그인 화면, 상단바, PWA 이름, 데스크톱 창 제목·트레이·알림 제목) | `가챠노트` |
| 공개 페이지·OG 제목 접미사 | `… \| 가챠노트` |
| 데스크톱 `productName`(설치 파일·실행 파일 이름) | `GachaNote` (한글 파일 이름이 NSIS·업데이트 `latest.json` URL에서 문제를 일으키지 않도록 영문) |
| 데스크톱 `identifier` | `com.gachanote.app` |
| 로그인 딥링크 스킴 | `gachanote://auth/callback` |
| Tauri 이벤트 | `gachanote://poll-notifications` |
| 브라우저 저장 키 접두사 | `gachanote:`(기존 `chronoledger:`), `gachanote.accountDeletionStatusToken`, `gachanoteMobileDrawer` |
| IndexedDB | `gachanote_calendar_bg` |
| 서비스 워커 캐시 | `gachanote-shell-v10`, `gachanote-data-v1`, `gachanote-game-assets-v1` |
| 내보내기 파일·형식 | `gachanote-backup-YYYYMMDD.json`(`format: "gachanote-backup"`), `gachanote-expenses-…csv`, `gachanote-incomes-…csv` |
| 릴리스 이름 | `GachaNote Desktop v__VERSION__` |

- 이전 저장 키를 새 키로 옮기는 코드는 만들지 않음(사용자 1명, 설정 초기화를 감수함). 캘린더 배경·게임 순서·온보딩 닫음·트레이 설정이 한 번 초기화됨.

## 3. 변경 대상 (2026-12-01 조사)

- **앱 코드** `src/**`(테스트 제외 약 30곳): `app/layout.tsx`(제목·`appleWebApp` 이름), `app/auth/page.tsx`·`auth/callback/page.tsx`·`auth/signup/page.tsx`, `app/games/page.tsx`·`games/[gameId]/page.tsx`·`public-game-schedules.tsx`, `app/dashboard/page.tsx`, `components/layout/topbar.tsx`, `components/calendar/mobile-drawer.tsx`, `components/character/character-roster.tsx`, `components/expense/expense-import-modal.tsx`, `components/settings/notification-settings-card.tsx`, `lib/account-deletion.ts`, `lib/auth-adapter.ts`, `lib/calendar-bg-storage.ts`, `lib/export-format.ts`, `lib/game-order-storage.ts`, `lib/tauri-notifications.ts`, `lib/web-push-crypto.ts`, 관련 `*.test.*`.
- **정적 자산**: `public/manifest.json`(이름·설명), `public/sw.js`(주석·캐시 이름·알림 기본 제목).
- **데스크톱**: `src-tauri/tauri.conf.json`(`productName`·`identifier`·창 `title`·딥링크 스킴), `src-tauri/src/lib.rs`(트레이 메뉴·툴팁·이벤트 이름).
- **서버**: `supabase/functions/send-notifications/index.ts`(알림 기본 제목) → **Edge Function 재배포 필요**.
- **빌드·CI**: `scripts/check-public-pages.mjs`(제목 검사 정규식), `.github/workflows/desktop-release.yml`(릴리스 이름).
- **사용자 문서**: `README.md` 제품 소개 부분. 운영 문서에는 "제품명 가챠노트, 개발 코드명 ChronoLedger"를 한 번 기록함.

## 4. 단계와 인수 기준

### Step 1 (Maker) — 코드·설정 이름 변경

| # | 기준 |
| :--- | :--- |
| 125-1 | §1 예외를 뺀 `src/**`·`public/**`·`src-tauri/**`·`supabase/functions/**`·`scripts/check-public-pages.mjs`·`desktop-release.yml`에 `ChronoLedger`·`chronoledger`·`ChroLog` 문자열이 남지 않음(`git grep -i` 결과로 확인, 테스트 포함) |
| 125-2 | §2 표의 값과 정확히 같음(딥링크 `gachanote://auth/callback`, `identifier` `com.gachanote.app`, `productName` `GachaNote`, 캐시 이름 등) |
| 125-3 | `auth-adapter.ts`의 딥링크 처리와 Rust 쪽 이벤트 이름이 서로 일치하고, 관련 테스트가 새 값으로 통과함 |
| 125-4 | `tsc`·lint·전체 Vitest·`npm run build`·`check-public-pages`(실제 anon 환경) 통과, `cargo check` 통과 |
| 125-5 | DB·RLS·RPC·결제 로직 변경 없음 |

### Step 2 (Reviewer) — 독립 리뷰·병합

- 125-1~125-5 재확인, 딥링크·업데이트 설정 누락 점검, `main` 병합.

### Step 3 (사용자, 병합 후) — 외부 설정과 전환

1. **Cloudflare Pages**: 새 프로젝트 `gacha-note` 생성(`gachanote`는 다른 사용자가 선점해 `gachanote-p8e`가 배정되므로 2026-12-01 `gacha-note`로 다시 만듦)(같은 GitHub 저장소·`main`, 빌드 명령 `npm run build`, 출력 `out`). 환경 변수 복사: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, 그리고 `NEXT_PUBLIC_SITE_URL=https://gacha-note.pages.dev`. 이름이 이미 쓰여 다른 주소가 배정되면 그 주소를 쓰고 알려 줄 것.
2. **Supabase Auth**: Site URL을 `https://gacha-note.pages.dev`로, Redirect URLs에 `https://gacha-note.pages.dev/auth/callback`과 `gachanote://auth/callback` 추가(이전 주소는 전환 확인 뒤 삭제).
3. **Edge Function**: `send-notifications` 재배포.
4. **푸시 알림 정리**: 옛 주소(`chronoledger.pages.dev`)에서 먼저 푸시 알림을 끄거나, 전환 뒤 `push_subscriptions`의 옛 구독을 지움. 그대로 두면 옛 주소 서비스 워커로 알림이 가서 옛 사이트가 열림.
5. **전환 확인**: 새 주소에서 로그인(이메일·Google), PWA 설치, 푸시 알림 켜기·수신, 공개 페이지(`/games`) 확인.
6. **데스크톱**: 옛 앱 제거 → 새 버전 태그로 릴리스 → 새 설치본 설치 → Google 로그인 복귀(딥링크)·트레이·알림 확인. `identifier`가 바뀌어 옛 설치본은 자동 업데이트로 넘어오지 않음.
7. **Search Console**: `https://gacha-note.pages.dev` 속성 추가(같은 Google 계정이면 기존 확인 파일 `public/google54fb4e9ae6e3d010.html`로 확인 가능) → `sitemap.xml` 제출.
8. **옛 프로젝트 정리**: 전환이 끝나면 Cloudflare의 옛 `chronoledger` Pages 프로젝트를 삭제하거나 배포를 멈춤(같은 저장소를 계속 빌드하므로).

## 5. 모델 배정 권고 (Run 등록 시)

| Step | 역할 | 권고 모델 |
| :--- | :--- | :--- |
| 1 | Maker | Claude Sonnet (`Medium`) *(Fallback: GitHub Copilot)* — 기계적 이름 변경. Rust·딥링크 부분은 기준 125-3으로 검증 |
| 2 | Reviewer | Claude Opus (`High`) 또는 GPT Codex — Maker와 다른 모델 |
| 3 | 사용자 | §4 Step 3 |

## 6. 위험과 완화

| 위험 | 완화 |
| :--- | :--- |
| 딥링크 스킴 불일치로 데스크톱 Google 로그인 복귀 실패 | 125-3 테스트, Supabase Redirect URLs에 새 스킴 등록(Step 3-2), 실기기 확인(Step 3-6) |
| 옛 주소 푸시 구독이 남아 알림이 옛 사이트로 감 | Step 3-4 |
| 새 Pages 프로젝트 이름 선점 | 다른 이름이 배정되면 `NEXT_PUBLIC_SITE_URL`과 Supabase 설정을 그 주소로 맞춤 |
| 옛 Pages 프로젝트가 계속 빌드됨 | Step 3-8 |
