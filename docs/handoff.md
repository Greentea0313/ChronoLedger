# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run(모델 Step이 남은 Run만), 중단 체크포인트, 예약·보류·안건 요약(사용자 확인만 남은 Run 행 포함), 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **2026-12-29 주간 문서 감사**: 완료 기록 이관함(`progress` 124건·`changelog` 22절·`to-do` 13건·명세 3건·SQL 4건). 급한 것: `R155` 확인 쿼리 결과·`역경의 탑` 화면 확인(운영 SQL 적용·백필은 2026-12-29 사용자 확인, 독립 리뷰는 PR 58에서 승인), `R176` 운영 SQL 적용 확인, `R127` 봇 2026-12-31 종료 예정(연장 여부). 상세 [`doc-audit-report.md`](doc-audit-report.md). **push 필요**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

- **현재 활성 Run 없음** *(모델 Step이 남은 Run 없음. 사용자 확인 대기는 아래 예약·보류·안건 표 참고)*

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 미등록 안건은 사용자가 지목하면 Orchestrator가 Run으로 등록함. 이미 등록됐으나 사용자 Step만 남은 Run(예: `R141`)도 이 표에 한 줄로 두며, 사용자 확인 결과를 받으면 해당 R 항목에 기록하고 마감함(`collaboration.md` §5.2, 결정 2026-12-14 D5).

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R107` | **`R107-A·B·C` 운영 적용·자동 확정 동작 확인·§9 미결 6건 기본값 승인 완료(사용자, 2026-12-20)** | 정기·반복 지출 자동화. 남은 것: `R107-A-CLEANUP`(`subscription-sync.ts` 폴백 제거, 사용자 지목 시) | [`docs/r107-recurring-expense-automation-spec.md`](archive/specs/r107-recurring-expense-automation-spec.md), `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/archive/r109-icon-storage-migration-spec.md`](archive/specs/r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R176` | **사용자 확인 대기** (Run `r176-admin-character-source-link`, Step 1~3 완료, `main` 병합 `fcaf5d4`, 2026-12-24) | 관리자 게임별 캐릭터 이미지 출처 바로가기 링크·`캐릭터 관리` 툴바 고정 폭. **남은 사용자 작업(이 순서)**: ① 운영 Supabase SQL Editor에서 `sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql` 실행 후 `sql/README.md` B절 `R176` 확인 쿼리 3건 ② `release.bat` 배포 ③ `/admin`에서 게임 정보 수정에 링크 저장 → `캐릭터 관리` `이미지 출처` 버튼으로 열림 확인(웹·데스크톱). 결과를 알려 주면 `docs/to-do.md` `R176`에 기록하고 명세를 `docs/archive/specs/`로 옮겨 마감함. P4 `R176-REV-001~003` 비차단 | [`docs/r176-admin-character-source-link-spec.md`](r176-admin-character-source-link-spec.md) §6, `docs/to-do.md` `R176` |
| `R150` | **사용자 확인 대기** (Run `r150-rarity-bulk-ownership`, Step 1~2 완료, `main` 병합 `86e729f`, 2026-12-14) | 캐릭터 관리 로스터 희귀도별 보유 일괄 체크·해제. **남은 사용자 확인**: `release.bat` 배포 → `/dashboard/characters`에서 희귀도별 일괄 보유·일괄 해제(즐겨찾기 동시 해제 확인 다이얼로그 포함) 동작 확인. 결과를 알려 주면 `docs/to-do.md` `R150`에 기록하고 명세를 `docs/archive/specs/`로 옮겨 마감함. P4 `R150-REV-001·002` 비차단 | [`docs/r150-rarity-bulk-ownership-spec.md`](r150-rarity-bulk-ownership-spec.md), `docs/to-do.md` `R150` |
| `R144` | `📝 AGENDA` | 페르소나(배역) 기반 UX 시뮬레이션 봇. 기존 `Usage Simulation Bot`(`usage-simulation.yml`, 일 1회·API·HTTP 점검, `2026-12-31` 종료)과 별도 워크플로로, Playwright로 Preview·로컬 테스트 환경을 열고 Claude가 페르소나 관점에서 과업을 수행해 막힌 지점·혼동 문구·심각도를 구조화 출력함. 경계: 운영 계정·데이터 사용 금지, `schedule`·`workflow_dispatch`만 허용(포크 PR Secrets 차단), Anthropic API 키 Secret·실행 횟수·토큰 상한, 로그 위생. 설계·보안 경계 결정이 필요해 착수 시 `📐 SPEC_NEEDED`(Carbon/Opus)부터 시작함. **관리자(사용자)가 직접 지목할 때만 착수**, 자동 착수·재개 추천 금지(2026-12-08 사용자 결정) | `docs/to-do.md` `R144`, `docs/archive/specs/r127-usage-simulation-bot-spec.md` |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |

### 🗂️ 직전 완료 Run 기록: `r176-admin-character-source-link` *(`R176` 관리자 게임별 캐릭터 이미지 출처 바로가기 링크 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-24 등록, 모델 Step 마감)*

- **워크트리·브랜치**: `.worktrees/r176-admin-character-source-link`, `collab/r176-admin-character-source-link` *(매니페스트 `artifacts/r176-admin-character-source-link/run.json`, 커밋 `25a6a2e`)*.
- **리뷰 범위**: Base `60b0012405effe90c644cfffba1d6a7a068be151` ↔ Step 1 `877ea8c42ff880d1e0d729634d8b02f66609f189` ↔ Target `000750d090cbd3cf83335372f8d86c4431d6702e`.
- **명세**: [`docs/r176-admin-character-source-link-spec.md`](r176-admin-character-source-link-spec.md) §2(`D1`~`D3`)·§3(SQL)·§4~§5(UI·폴백·툴바)·§6(운영 적용)·§7~§8(검증·배정). DB 변경 있음(🐳 로컬 Docker Desktop 게이트 필요). 사용자 가시 영향 있음 → 병합 후 `🚀 배포 필요(웹·데스크톱)`.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 877ea8c42ff880d1e0d729634d8b02f66609f189)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: `GPT Codex` / `Claude Opus (High — 도구에서 High 선택)`)* | `Maker (SQL·Schema·Types)` 🐳 | 명세 §3.1~§3.2·§7.1(`S1`~`S6`) 구현: `MIGRATION_R176_CHARACTER_SOURCE_URL.sql`, `SCHEMA.sql`, `sql/README.md`, `TESTS.sql`(`R176` 블록), `src/types/database.types.ts` 동기화, `tsc --noEmit` 및 🐳 로컬 Supabase 신규 `SCHEMA.sql` + 마이그레이션 2회 + `TESTS.sql` 전체 PASS | 허용: `sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/app/**`·`src/components/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: 000750d090cbd3cf83335372f8d86c4431d6702e)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: `Claude Sonnet (Medium)`, Fallback 2: `GitHub Copilot`)* | `Maker (Admin UI·툴바 고정·외부 링크·Vitest)` | 명세 §4~§5·§7.2 구현: `games.character_source_url` 입력/저장/2단계 폴백, `캐릭터 관리` 드롭다운 3종 고정 폭 + 우측 `이미지 출처`(미등록 `disabled`·툴팁) + `캐릭터 추가` 문구/폭 통일, 모달 내 보조 링크, `tsc`·`lint`·`vitest`·더미 env `next build` 통과 | 허용: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`, (필요 시 소형 URL/외부 링크 헬퍼 `src/lib/**` 1파일+테스트), 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: a7bc76863f37c3d6c24c7dda7399d75de9239d38)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: `Gemini 4 Carbon (High — 도구에서 High 선택)`, Fallback 2: `GPT Codex`)* | `Reviewer` 🐳 | Base↔Target 전체 diff(`sql/**` + `src/**`) 정적 리뷰(`review.json`) + 검증(`test.json`, 🐳 로컬 DB 게이트 통과 확인), P1~P3 무결 확인 후 `main` `--no-ff` 병합·재검증·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r176-admin-character-source-link/**`, 루트 운영 문서 |
| **4** | **`⏳ WAITING`** | **사용자** | `운영 DB·배포·확인` | 운영 Supabase SQL Editor `MIGRATION_R176_CHARACTER_SOURCE_URL.sql` 적용·확인 쿼리 → `release.bat` 배포 → `/admin` 동작 확인 | Step 3 병합 후 안내 |

#### 📝 `r176-admin-character-source-link` Step 3 완료 기록 (Claude Opus `High`, Reviewer, 2026-12-24)

- **병합**: `collab/r176-admin-character-source-link` → `main` `fcaf5d4`(`--no-ff`, 원격 push 안 함). 산출물 `artifacts/r176-admin-character-source-link/iteration-01/review.json`·`test.json` 스키마 검증 통과(`a7bc768`).
- **정적 리뷰**: `findings` — P1~P3 없음, P4 3건(모두 선택 후속, 비차단). 명세 §3~§5·§7과 대조해 CHECK 제약·RLS 불변·2단계 폴백(`daily_reset_time` 보존)·템플릿 저장 시 링크 미포함·데스크톱 이중 열림 방지·툴바 고정 폭을 확인함.
  - `R176-REV-001`: 게임 저장 시 링크 검증이 아이콘 업로드 뒤에 실행됨(`admin/page.tsx` L1292·L1304). DB 요청 전 차단은 지켜지나, 잘못된 링크로 저장한 뒤 등록을 취소하면 참조 없는 아이콘이 `game-assets`에 남을 수 있음.
  - `R176-REV-002`: 명세 §7.2 중 링크 비우기(`null`)·새 게임 등록의 링크 저장과 재저장·픽업 전용 모달 링크 표시 테스트가 빠짐. 리뷰에서 임시 테스트 5건으로 동작은 정상 확인함(실행 후 삭제).
  - `R176-REV-003`: 주석 오타 `출처리스트`(L1316).
- **검증(Target 워크트리)**: `tsc`·lint·`git diff --check`·Vitest 135파일 1,671건·더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`(CSP 18 HTML) 통과.
- **🐳 로컬 DB 게이트 통과**: 전용 임시 스택(기존 `chronoledger-local` 무접촉, 검증 후 삭제). ① 업그레이드: Base `SCHEMA.sql` → 마이그레이션 2회 → README 확인 쿼리 3건 일치 → `TESTS.sql` 2회 각 89 PASS ② 신규 설치: 새 `SCHEMA.sql` → `TESTS.sql` 89 PASS → 마이그레이션 2회 → `TESTS.sql` 89 PASS, 두 경로 제약 정의 일치 ③ 마이그레이션 없는 Base에서는 `TESTS.sql`이 `R176 S1`에서 예상대로 실패함.
- **병합 후 `main` 재검증**: `tsc`·lint·Vitest 135파일 1,671건 통과. 문서 외 파일은 검증한 워크트리와 동일함.
- **`🚀 배포 필요(웹·데스크톱)`**: 관리자 화면(`/admin`) 캐릭터 이미지 출처 링크·툴바 변경, 게임 아이콘 등록 모달 AI 업스케일 토글(`5261035`, `desktop-v0.7.11` 이후 미배포분).
- **남은 작업**: Step 4(사용자) → 예약·안건 표 `R176` 행으로 이관함.

#### 📝 `r176-admin-character-source-link` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-24)

- **Target SHA**: `000750d090cbd3cf83335372f8d86c4431d6702e` (`collab/r176-admin-character-source-link`, 원격 브랜치: push 안 함).
- **변경 파일 (4개, 허용 범위 준수)**: 신규 `src/lib/external-url.ts`·`src/lib/external-url.test.ts`(+5건), `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx`(+3건, 기존 툴바 `"공명자 추가"` 5곳 `"캐릭터 추가"`로 갱신) (`sql/**`·`run.json` 미수정).
- **구현 요약**: `normalizeHttpsSourceUrl`·`getSafeHttpsUrl`·`handleExternalLinkClick`·`isMissingCharacterSourceUrlColumnError` 순수/링크 헬퍼, `admin/page.tsx` `fetchGames` 2단계 폴백(`daily_reset_time` 보존)·`handleSaveGame` 폴백 재저장(템플릿 저장 시 미덮어쓰기)·게임 모달 URL 입력·`캐릭터 관리` 툴바 드롭다운 3종 고정 폭(`sm:w-48`/`w-32`) + `이미지 출처`(`w-28`, 미등록 `disabled`·툴팁) + `캐릭터 추가`(`w-32`) 통일·캐릭터/픽업 모달 보조 링크 구현.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건, `npx vitest run` **135개 파일 1,671개 테스트 전원 통과**, `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build`(정적 23/23·CSP 18 HTML) 통과, `git diff --check` 통과.
- **남은 작업**: Step 3 🐳 **`Claude Opus (High — 도구에서 High 선택)`** Reviewer의 통합 정적 리뷰(`review.json`·`test.json`)·`main` 병합·문서 마감.

#### 📝 `r176-admin-character-source-link` Step 1 완료 기록 (Gemini 4 Neon `High`, Maker, 2026-12-24)

- **Target SHA**: `877ea8c42ff880d1e0d729634d8b02f66609f189` (`collab/r176-admin-character-source-link`, 원격 브랜치: push 안 함).
- **변경 파일 (5개, 허용 범위 준수)**: 신규 `sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts` (`src/app/**`·`src/components/**`·`run.json` 미수정).
- **구현 요약**: `public.games.character_source_url TEXT NULL`과 `chk_games_character_source_url`(NULL 또는 공백 없는 `https://` 2,048자 이하)을 멱등 마이그레이션과 `SCHEMA.sql`에 동기화하고, `sql/README.md` B절 확인 쿼리, `TESTS.sql` `R176-01`(`S1`~`S6`: 메타데이터·RLS 정책 불변·유효/2,048자/NULL 저장·무효 12종 `23514` 거부·일반 사용자 수정 0행·anon/일반 조회·분류 아이콘 정리 트리거 미발동), `database.types.ts` `games` `Row`/`Insert`/`Update`를 반영함.
- **검증 결과 (워크트리 기준)**:
  - `git diff --check`, `npx.cmd tsc --noEmit`, `npm.cmd run lint`(경고·오류 0건), `npx.cmd vitest run`(134개 파일·1,663개 테스트 전원 통과).
  - 🐳 전용 임시 로컬 Supabase(`supabase@2.120.0`, Docker 29.9.2, 기존 `chronoledger-local` 무접촉·검증 후 중지·정리): ① **업그레이드 경로**(Base `60b0012` `SCHEMA.sql` → `MIGRATION_R176_CHARACTER_SOURCE_URL.sql` 2회 재실행 → README 확인 쿼리 3건 기대값 일치 → `TESTS.sql` 2회 실행 각 89개 `PASS:` + 최종 `ROLLBACK`) ② **신규 설치 경로**(`db reset` → 신규 `SCHEMA.sql` → `TESTS.sql` 2회 실행 각 89개 `PASS:` → 마이그레이션 1회 재실행 멱등 확인). 두 경로 `chk_games_character_source_url` 정의·`convalidated=true` 완전 일치 확인함.
- **남은 작업**: Step 2 **`Gemini 4 Hydrogen (Medium)`** *(Fallback 1: `Claude Sonnet (Medium)`, Fallback 2: `GitHub Copilot`)* 의 관리자 UI·툴바 고정·외부 링크·Vitest 구현 → Step 3 🐳 **`Claude Opus (High — 도구에서 High 선택)`** 통합 정적 리뷰·로컬 DB 게이트·병합.
