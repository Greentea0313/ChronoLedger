# R138 주차별 리스트 「이어지는 일정」 구역 분리 명세

> 작성: Claude Opus (`High`), Chief Architect Fallback 1(Gemini 4 Carbon 대체), 2026-12-07. `📐 SPEC_NEEDED`(`R138` 주차별 일정 목록 「시작일이 해당 주차가 아닌 일정」 분류) 산출물임. `src/**`는 수정하지 않음. Run 등록·격리 워크트리 생성·모델 최종 배정은 Orchestrator가 이 문서를 근거로 수행함.
> 관련 문서: [`docs/handoff.md`](../../handoff.md) 「`R138` 요구사항 접수 기록」, [`src/components/calendar/weekly-schedule-list.tsx`](../../../src/components/calendar/weekly-schedule-list.tsx), [`docs/spec/SRS.md`](../../spec/SRS.md) `FR-023`.

## 0. 범위와 목표

| ID | 내용 | DB / 제품 번들 변경 |
| :--- | :--- | :--- |
| `R138` | 대시보드 `주차별 리스트`의 각 주차 패널에서 시작일이 그 주보다 앞선 일정(이하 **이어지는 일정**)을 이번 주에 시작하는 일정과 섞지 않고, 그 아래 **「이어지는 일정 N건」 접이식 구역(기본 접힘)**으로 분리함 | DB 변경 없음. `weekly-schedule-list.tsx` UI만 변경. 배포 필요(웹·데스크톱) |

## 1. 사용자 확정 결정 (2026-12-07 질문 카드)

| # | 질문 | 확정 결정 |
| :-: | :--- | :--- |
| U1 | 분류 방식 | **별도 구역으로 분리**: 각 주차 안에서 이번 주 시작 일정과 나누어 「이어지는 일정 N건」 접이식 구역에 모음 (기각: 칩·흐림으로 표시만 구분, 기본 숨김+토글) |
| U2 | 구역 위치·기본 상태 | **이번 주 시작 일정 아래, 기본 접힘** (기각: 아래·기본 펼침, 위·기본 펼침) |
| U3 | 적용 범위 | **모든 유형 필터**: 이어지는 일정이 나오는 모든 필터(`전체`·`버전`·`픽업`(`전체`·`진행 중`)·`콘텐츠` 등)에 같은 분류를 씀. 픽업 `신규`·`복각`은 지금처럼 이어지는 일정을 제외함 (기각: 유형 `전체`만) |
| U4 | 이어지는 일정 행의 칩 | **「진행 중」 칩 유지** (`data-testid="ongoing-chip"`, 문구·스타일 현행 그대로) (기각: `MM/DD 시작`으로 변경, 칩 제거) |

## 2. 설계 결정 (`W1` ~ `W9`)

| ID | 결정 | 근거·기각한 대안 |
| :--- | :--- | :--- |
| W1 | **이어지는 일정 정의**: 주차 `week`에 표시 대상인 일정(현행 필터·종료 숨김·기간 겹침 조건을 모두 통과한 일정) 가운데 `schedule.start_date < week.weekStart`인 일정. 현행 `carried` 판정과 같음. 주 안에서 시작해 다음 주로 넘어가는 일정은 그 주에서는 일반 행이고, 다음 주에서 이어지는 일정이 됨 | 기존 판정 재사용으로 범위 최소화. 월 첫 주(주 시작일이 지난달)도 같은 기준으로 동작함 |
| W2 | **표시 대상 집합은 불변**: `matchesFilters`·`hasScheduleEnded`·픽업 `신규`/`복각`의 시작일 한정(`isPickupStartOnly`) 규칙은 바꾸지 않음. 같은 일정 집합을 두 목록으로 **나누기만** 함 | U3. 필터 결과 수가 바뀌지 않아 기존 필터 테스트가 그대로 유효함 |
| W3 | **이번 주 시작 목록**(`data-testid="schedule-timeline"`): 이어지는 일정을 뺀 나머지. 날짜 열·`TODAY` 배지·같은 날짜 첫 행에만 날짜 표시·정렬(`start_date` → `end_date` → 제목 `ko`)은 현행 유지. 이 목록의 행에는 `ongoing-chip`이 없음 | 이어지는 일정이 빠지므로 주 첫날 행에 섞이던 문제가 사라짐 |
| W4 | **이어지는 일정 구역 배치·구조**: 주차 패널 안에서 이번 주 시작 목록 **바로 아래**, 지출 구역(`expense-section`) **위**에 둠. `<section data-testid="carried-section" aria-label="이어지는 일정">` 안에 헤더 버튼(`data-testid="carried-section-header"`, 문구 `이어지는 일정 {N}건`, `ChevronDown` 회전, `aria-expanded`, `aria-controls="week-panel-{weekStart}|carried"`)과 펼쳤을 때만 렌더하는 목록 `<ul id="week-panel-{weekStart}|carried" data-testid="carried-timeline">`을 둠. 헤더 버튼 스타일은 지출 구역 헤더(`expense-section-header`)와 같은 클래스를 씀. 이어지는 일정이 0건이면 구역 자체를 렌더하지 않음 | U1·U2. 지출 구역과 같은 접이식 패턴이라 새 컴포넌트·의존성 불필요 |
| W5 | **기본 접힘·열림 상태**: 열림 상태 키 `{weekStart}|carried`를 기존 `openOverrides`에 저장하고 기본값은 **모든 주차에서 `false`**(이번 주도 접힘). 화면 로컬 상태이며 저장하지 않음(현행 주차·지출 구역과 같음) | U2. 지출 구역은 이번 주 기본 펼침이지만 이 구역은 사용자 결정대로 항상 접힘으로 시작 |
| W6 | **구역 안 행 표시**: 기존 타임라인 행과 같은 카드(아바타·제목·유형 배지·`진행 중` 칩·게임명·기간 `formatSchedulePeriod`·`D-n` 배지·관심 일정 버튼·확정 지출 흐림 `data-expense-confirmed`/`opacity-55`)를 그대로 씀. **날짜 열(68px)과 `TODAY` 배지는 두지 않음** — 구역 제목이 맥락을 주고 기간에 원래 시작일이 이미 보임. 행 클릭은 현행대로 `onSelectDate(week.weekStart)`, `aria-pressed`도 `selectedDate === week.weekStart` 기준 유지 | U4. 주 첫날 날짜를 다시 찍으면 이번 주 시작 목록의 같은 날짜와 중복돼 혼동됨. 클릭 동작은 이번 Run 범위 밖이라 현행 유지 |
| W7 | **구역 안 정렬**: `end_date` 오름차순(곧 끝나는 순) → 제목 `localeCompare(…, "ko")` | 현행 `carried` 묶음 안의 정렬과 같음 |
| W8 | **빈 상태**: 이번 주 시작 일정·이어지는 일정·지출이 모두 0건일 때만 기존 `EmptyState`(문구 현행 유지). 이번 주 시작 일정이 0건이고 이어지는 일정만 있으면 별도 안내 없이 접힌 구역만 보임 | 현행 빈 상태 조건의 `rows`를 두 목록 합계로 바꾸는 최소 변경 |
| W9 | **불변 항목**: 주차 헤더·`이번 주` 강조·주차 접기, 주간 소계(`week-subtotal`)와 지출 구역, 유형·픽업 필터 UI와 기본값(`픽업`·`신규`), 대시보드 제어 필터 props, `D-n`·즐겨찾기·확정 지출 흐림 판정, 달력·선택일 상세(`hero-sidebar`) | 지출 합계는 지출 날짜 기준이라 일정 분류와 무관함 |

## 3. 변경 파일 범위

- **수정**: `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx`.
- **문서 동기화(Maker)**: `docs/spec/ChronoLedger_UI_Design_Sheet.md` 주차별 리스트 항목(있으면)·`docs/spec/SPEC.md` 해당 줄(있으면)에 「이어지는 일정 구역(기본 접힘)」 1줄 반영, 루트 운영 문서(`docs/handoff.md`·`docs/progress.md`·`docs/changelog.md`).
- **금지**: `sql/**`, `src/app/dashboard/page.tsx`(props 계약 불변), `src/lib/**`, `public/**`.
- 행 렌더 중복을 줄이려면 같은 파일 안에서 행 렌더 함수를 하나로 묶어도 되나(날짜 열 표시 여부만 인자), 새 파일·새 공용 컴포넌트는 만들지 않음.

## 4. 인수 기준 (`R138`)

| ID | 기준 | 확인 방법 |
| :--- | :--- | :--- |
| 138-1 | 유형 `전체`에서 이전 주에 시작해 이번 주까지 이어지는 일정은 `schedule-timeline`에 나오지 않고 `carried-section` 안에만 나옴 | Vitest (기존 `marks schedules carried over…` 테스트를 새 구조로 개정) |
| 138-2 | `carried-section-header` 문구가 `이어지는 일정 {N}건`이고 `N`은 그 주의 이어지는 일정 수와 같음. 이번 주를 포함한 모든 주차에서 처음에는 `aria-expanded="false"`이고 목록이 렌더되지 않음 | Vitest |
| 138-3 | 헤더를 누르면 `aria-expanded="true"`가 되고 `carried-timeline`이 보이며, 각 행에 `ongoing-chip`(`진행 중`)이 있고 `timeline-date`·`today-badge`는 없음. 다시 누르면 접힘 | Vitest |
| 138-4 | 구역 안 행 순서는 `end_date` 오름차순, 같으면 제목 순 | Vitest |
| 138-5 | 이어지는 일정이 없는 주에는 `carried-section`이 없고, 이번 주 시작 행에는 `ongoing-chip`이 없음 | Vitest |
| 138-6 | 유형 `버전`·`픽업`(`전체`·`진행 중`) 등 다른 필터에서도 같은 분리가 적용되고, 픽업 `신규`·`복각`에서는 `carried-section`이 나타나지 않음 | Vitest |
| 138-7 | 이어지는 일정만 있는 주는 `EmptyState` 없이 접힌 구역만 보이고, 셋 다 0건이면 기존 `EmptyState`가 보임. 주간 소계·지출 구역·필터 결과 수는 변경 전과 같음 | Vitest |
| 138-8 | 구역 행의 관심 일정 버튼·확정 지출 흐림·`D-n` 배지·행 클릭(`onSelectDate(weekStart)`)이 기존과 같이 동작함 | Vitest |
| 138-9 | `npx tsc --noEmit`·`npm run lint`·`npx vitest run` 전체·`npm run build` 통과 | 명령 실행 |
| 138-10 | 390/900/1280px·라이트/다크에서 구역 헤더가 지출 구역 헤더와 같은 모양이고 가로 넘침이 없음 | 실화면(가능하면 Maker, 최소 사용자 Step) |

## 5. Run 구성 권고 및 배포 순서

`.agents/rules/collaboration.md` §1 기준: 단일 컴포넌트 UI 변경, 돈·원장·RLS·SQL·비동기 경합 없음 → Gemini 기본·Claude 기본 레벨로 충분함.

| Step | 역할 | 권장 모델 (Fallback) | 내용 |
| :--- | :--- | :--- | :--- |
| 1 | Maker | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GPT Codex)* | §2 `W1`~`W9` 구현, §4 `138-1`~`138-9` Vitest·명령 검증, §3 문서 동기화 |
| 2 | Reviewer | **Claude Sonnet (`Medium`)** *(Fallback 1: GPT Codex)* — Step 1 Maker와 다른 모델 | Base↔Target 정적 리뷰(`review.json`)·`tsc`·lint·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 |
| 3 | 사용자 | — | `release.bat` 배포 후 실화면 확인(`138-10`) |

- 🐳 Docker 불필요. 운영 DB 적용 단계 없음.
