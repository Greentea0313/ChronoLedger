# R130 웹·OS 기본 CSS/UI 요소 가챠노트 커스텀 디자인 통일 개편 명세서

- **작성일**: 2026-12-02
- **작성자**: `Gemini 4 Carbon (High)` (`Chief Architect`)
- **상태**: 명세 확정 (`SPEC_NEEDED` 해소 → `R130-A` 병행 Run 등록 대기)
- **요구사항 ID**: `R130` (`R130-A` 비충돌 병행 Run + `R130-B` `R129` 병합 후 마감 Run)
- **권장 Run ID**:
  - 1차 병행 Run: `r130a-custom-ui-foundation-and-modals` (`R129`와 수정 파일 교집합 **0건**)
  - 2차 후속 Run: `r130b-games-expenses-ui-unification` (`R129` 및 `R130-A` 모두 `main` 병합 완료 후 착수)
- **DB 변경 여부**: 없음 (`sql/**`, RLS, RPC 변경 0건 — Docker 로컬 DB 게이트 불필요)
- **외부 패키지 추가 여부**: 없음 (기존 `package.json` 의존성만 사용, 런타임 패키지 추가 0건)
- **데스크톱 릴리스 영향**: 있음 (`src/**` UI 컴포넌트·스타일 변경 포함 — 각 Run `main` 병합 시 `🖥️ 데스크톱 릴리스 필요` 고지 대상)

---

## 0. 배경 및 전수 실측 현황

- **배경**:
  - `src/app/globals.css`에는 이미 다크/라이트 시맨틱 CSS 변수와 `color-scheme: dark / light`가 선언되어 있으나, 실제 폼·모달·페이지 곳곳에서 브라우저·OS 기본 위젯이 그대로 노출되어 가챠노트(ChronoLedger) 디자인 시스템과 이질감이 발생함.
- **`src/` 비테스트 코드 전수 실측 결과**:
  1. **네이티브 `<select>` 총 `42건` (10개 파일)** — `@/components/ui/select` 실제 import `0건`:
     - `src/app/admin/page.tsx` (`11건`), `src/components/game/request-submission-modal.tsx` (`12건`), `src/components/expense/expense-modal.tsx` (`6건`), `src/components/subscription/subscription-modal.tsx` (`3건`), `src/components/wallet/store-wallet-widget.tsx` (`3건`), `src/components/expense/expense-import-modal.tsx` (`2건`), `src/app/dashboard/expenses/page.tsx` (`2건`), `src/components/expense/expense-detail-modal.tsx` (`1건`), `src/components/finance/income-modal.tsx` (`1건`), `src/components/calendar/hero-sidebar.tsx` (`1건`).
  2. **네이티브 `<input>` 특수 타입 총 `37건`**:
     - `type="checkbox"` (`19건`): `admin/page.tsx` (`6`), `request-submission-modal.tsx` (`4`), `expense-modal.tsx` (`4`), `expense-import-modal.tsx` (`1`), `calendar-game-filter.tsx` (`1`), `hero-sidebar.tsx` (`1`), `character-roster.tsx` (`1`), `expenses/page.tsx` (`1`).
     - `type="date"` (`8건`): `admin/page.tsx` (`3`), `request-submission-modal.tsx` (`2`), `expense-modal.tsx` (`1`), `expense-detail-modal.tsx` (`1`), `income-modal.tsx` (`1`).
     - `type="time"` (`5건`): `admin/page.tsx` (`3`), `request-submission-modal.tsx` (`2`).
     - `type="range"` (`2건`): `calendar-bg-customizer.tsx` (`2` — 커스텀 thumb 스타일 미정의로 기본 핸들 노출).
     - `type="file"` (`3건`): `calendar-bg-customizer.tsx` (`1` — 이미 `hidden` + 커스텀 버튼 적용됨), `expense-import-modal.tsx` (`1` — 기본 파일 입력 노출), `image-source-dialog.tsx` (`1` — 기본 파일 입력 노출).
  3. **브라우저 기본 `alert()` / `confirm()` 총 `8건` (4개 파일)**:
     - `games/page.tsx` (`5건`: `confirm` 1·`alert` 4), `expenses/page.tsx` (`1건`: `alert` 1), `hero-sidebar.tsx` (`1건`: `alert` 1), `preset-board.tsx` (`1건`: `confirm` 1).
  4. **비시맨틱 원시 Tailwind 색상 클래스**:
     - 교체 대상: `income-modal.tsx:253` 및 `expenses/page.tsx:1158` 수익 버튼(`bg-emerald-600`), `store-wallet-adjust-history-modal.tsx:42-52` 상태 배지(`emerald`/`blue`/`green` 및 `dark:` 분기).
- **`R129`와의 파일 교집합 분석**:
  - 활성 Run `r129-user-game-sort-order`가 수정하는 `src/` 파일 중 본 과제와 겹치는 파일은 **`src/app/dashboard/games/page.tsx`** 와 **`src/app/dashboard/expenses/page.tsx`** **단 2개뿐**임.

---

## 1. 확정된 제품·설계 결정 (`U1`~`U4`)

### `U1` — `R129` 비충돌 2단계 분할 전략 (`R130-A` 병행 → `R130-B` 후속)
- **`R130-A` (`r130a-custom-ui-foundation-and-modals`)**: `R129`와 파일이 전혀 겹치지 않는 공용 UI 프리미티브(`src/components/ui/*`, `src/app/globals.css`) 및 14개 비충돌 화면·모달·위젯을 별도 격리 워크트리에서 즉시 병행 진행함.
- **`R130-B` (`r130b-games-expenses-ui-unification`)**: `R129` Step 3와 `R130-A` Step 4가 모두 `main`에 병합된 직후, 겹침 대상이었던 `games/page.tsx`·`expenses/page.tsx` 2개 화면을 전환하고 저장소 전체 잔존 네이티브 위젯 0건을 검증해 마감함.

### `U2` — 네이티브 `<select>` 42건: 열림 목록까지 커스텀 팝오버 드롭다운으로 전면 교체
- 닫힌 상자뿐 아니라 클릭 시 펼쳐지는 OS 기본 `<option>` 시스템 메뉴까지 완전히 제거하고, 가챠노트 테마 팝오버 리스트박스(`bg-surface border-line shadow-modal rounded-lg`, 선택 체크 아이콘, 키보드 탐색, 빈 문자열 `value=""` 지원)로 42건 전부를 통일함.

### `U3` — `date`·`time` 커스텀 팝오버 피커 및 `checkbox`·`range`·`file`·`alert/confirm` 전면 커스텀화
- `date`(`8건`)·`time`(`5건`): OS 기본 달력/시계 스핀 팝업을 쓰지 않고 직접 타이핑 입력(`YYYY-MM-DD`, `HH:MM`)과 가챠노트 커스텀 달력·시각 선택 팝오버를 병행하는 `DatePicker`·`TimePicker`로 전면 교체함.
- `checkbox`(`19건`), `range`(`2건`), 노출된 `file`(`2건`), 브라우저 `alert()`/`confirm()`(`8건`) 모두 가챠노트 커스텀 UI 컴포넌트로 교체함.

### `U4` — 원시 색상 정리 및 브랜드·도메인 예외 보존
- **보존 대상**:
  - `src/app/auth/page.tsx`의 Google 공식 로그인 버튼(`bg-white font-bold text-slate-900 hover:bg-slate-200`) — 공식 브랜드 가이드라인 준수.
  - 도메인 의미 구분 배지: 캐릭터 즐겨찾기 금색 별(`amber-300`/`amber-400`), 지출 통계 1~3위 금·은·동 메달 배지(`expenses/page.tsx:1629-1633`), 캘린더 `CONTENTS` 일정 카테고리 구분 보라색 배지(`desktop-calendar.tsx`, `schedule-banner.tsx`, `schedule-type-badge.tsx`).
- **교체 대상**:
  - 일반 동작 버튼(`income-modal.tsx:253`, `expenses/page.tsx:1158`의 `bg-emerald-600`) 및 지갑 조정 이력 상태 배지(`store-wallet-adjust-history-modal.tsx:42-52`의 `emerald`/`blue`/`green` 원시 클래스·`dark:` 분기)는 시맨틱 디자인 토큰(`bg-success`, `text-success`, `bg-info`, `text-info` 등)으로 통일함.
- **비범위 (Non-Goals)**:
  - 비즈니스 계산 로직(`payment-calculations.ts`, `budget-calculations.ts`, `subscription-sync.ts`), Supabase 쿼리/RPC 페이로드, 폼 검증 규칙 변경 없음.

---

## 2. 공용 UI 프리미티브 아키텍처 및 상호작용 규격 (`R130-A` Step 1)

### 2.1 Radix `Dialog` 내부 포털 팝오버 상호작용 규격 (필수 함정 방어)
거의 모든 대상 모달(`admin/page.tsx`, `expense-modal.tsx`, `request-submission-modal.tsx`, `subscription-modal.tsx`, `income-modal.tsx` 등)이 `@radix-ui/react-dialog`(`src/components/ui/dialog.tsx`) 위에서 동작하며 `DialogContent`에 `overflow-y-auto overflow-x-hidden`과 `transform`이 걸려 있음. 모달 내부에서 열리는 `CustomSelect`, `DatePicker`, `TimePicker` 팝오버가 잘리거나 모달을 오작동으로 닫지 않도록 다음 아키텍처를 반드시 준수함:

1. **전용 플로팅 포털 속성 (`data-gachanote-floating-portal="true"`)**:
   - 모든 커스텀 팝오버(`CustomSelect`, `DatePicker`, `TimePicker`)는 `createPortal(..., document.body)`로 렌더링하되 루트 요소에 `data-gachanote-floating-portal="true"` 속성과 `pointer-events-auto fixed z-[80]` 클래스를 부여함(`Dialog`가 `body`에 거는 `pointer-events: none` 및 `z-50` 오버레이를 확실히 상회함).
2. **`DialogContent` 외부 상호작용 가드 (`src/components/ui/dialog.tsx`)**:
   - `DialogContent`의 `onPointerDownOutside`, `onInteractOutside`, `onFocusOutside` 기본 래퍼에서 이벤트의 원본 타깃(`event.target` 또는 `event.detail?.originalEvent?.target`)이 `Element`이고 `.closest("[data-gachanote-floating-portal]")`에 해당하면 `event.preventDefault()`를 호출해 모달이 닫히거나 포커스 트랩이 팝오버 포커스를 빼앗지 않도록 보장함(호출자가 넘긴 사용자 정의 핸들러도 체이닝 유지).
3. **`Escape` 키 계층 분리**:
   - 팝오버가 열려 있는 동안 `Escape` 키 입력 시 캡처 단계(또는 `onEscapeKeyDown` 가드)에서 `event.preventDefault()` 및 `event.stopPropagation()`을 수행하여 **모달 전체는 열린 채 팝오버만 닫히고 트리거 요소로 포커스가 복귀**되도록 구현함.
4. **뷰포트 경계 자동 배치 및 스크롤·리사이즈 추적**:
   - 트리거의 `getBoundingClientRect()`를 기준으로 기본 하단(`bottom-start`)에 배치하되, 하단 여유 공간이 부족하면 상단(`top-start`)으로 자동 반전(flip)하고 좌우 뷰포트 밖(`8px` 여백)으로 넘치지 않도록 클램프함.
   - 열려 있는 동안 `window` 리사이즈 및 상위 스크롤(`scroll` 캡처 이벤트) 시 위치를 재계산하거나 외부 스크롤 시 깔끔하게 닫히도록 처리함(팝오버 내부 리스트 스크롤은 닫히지 않아야 함).

### 2.2 공용 컴포넌트별 상세 규격 (`src/components/ui/`)

1. **`CustomSelect` (`src/components/ui/custom-select.tsx`, 필요 시 `select.tsx` 재수출)**:
   - **드롭인 API**: 기존 `<select>` 교체 시 비즈니스 코드 변경을 최소화하도록 `id`, `value`, `defaultValue`, `onChange`(`ChangeEvent`-호환 `{ target: { value } }` 콜백) 및 `onValueChange`, `disabled`, `required`, `aria-label`, `aria-labelledby`, `className`, `size`(`"default"` `h-10` | `"sm"` `h-8`), `children`(`<option>` 및 `<optgroup>` JSX 파싱 지원) 또는 `options` 배열 prop을 지원함.
   - **빈 값(`value=""`) 완벽 지원**: `@radix-ui/react-select`의 빈 문자열 금지 크래시가 없도록 자체 경량 리스트박스(`role="combobox"` 버튼 트리거 + 포털 `role="listbox"` / `role="option"`)로 구현함.
   - **키보드 및 접근성**: 닫힌 상태에서 `Enter`/`Space`/`ArrowDown`/`ArrowUp`으로 열기, 열린 상태에서 `ArrowDown`/`ArrowUp`/`Home`/`End`로 활성 옵션 이동(비활성 옵션 건너뜀), `Enter`로 선택 확정, `Escape` 및 외부 클릭으로 닫기 지원. 선택된 항목 좌측 또는 우측에 `Check` 아이콘 표시 및 트리거 우측에 회전 애니메이션이 있는 `ChevronDown` 아이콘 표시.
   - **기존 테스트 호환 브리지**:
     - 트리거 `<button type="button" role="combobox">`에 현재 `value` 속성을 반영하고 내부 `ref`에 네이티브 `change` 이벤트 리스너 브리지를 연결하여, 기존 수백 개 Vitest의 `fireEvent.change(getByLabelText(...), { target: { value: "..." } })` 및 `toHaveValue(...)`가 회귀 없이 동작하도록 보장함(실제 브라우저에서는 `<button>`이 자체 `change` 이벤트를 발생시키지 않으므로 OS 메뉴는 절대 열리지 않음).
     - 닫힌 상태에서 `<option>` DOM을 직접 조회하던 기존 테스트 2건(`admin/page.test.tsx:2191`, `subscription-modal.test.tsx:104`)은 트리거 클릭 후 `role="option"` 검증으로 갱신함.

2. **`DatePicker` (`src/components/ui/date-picker.tsx`)**:
   - **구성**: 가챠노트 토큰이 적용된 `<input type="text" inputMode="numeric" placeholder="YYYY-MM-DD" autoComplete="off" />` + 우측 내부 `Calendar` 아이콘 버튼(`aria-label` 분리, `disabled` 연동). `type="date"`를 사용하지 않으므로 브라우저 기본 달력 팝업이 원천 차단됨.
   - **직접 입력 및 테스트 호환**:
     - 사용자가 `YYYY-MM-DD`를 직접 타이핑·붙여넣기하거나 기존 테스트가 `fireEvent.change(input, { target: { value: "2026-12-02" } })` / `""`를 호출하면 즉시 유효성(윤년·월별 말일 포함 실제 달력 날짜)을 검사해 상위 `onChange`에 전달함. 타이핑 중간 문자열은 로컬 드래프트로 유지하고 `blur` 시 불완전한 문자열이면 직전 `value`로 복원함.
   - **커스텀 달력 팝오버 (`data-gachanote-floating-portal`)**:
     - 입력 칸 클릭 또는 달력 아이콘 클릭 시 열림.
     - 상단 이전/다음 달 이동 버튼 및 `YYYY년 M월` 헤더, `일~토` 요일 행, 6주 고정 또는 월별 날짜 그리드 렌더링.
     - `min` / `max` (`YYYY-MM-DD`) 범위 밖 날짜는 `disabled` 및 흐린 스타일로 선택 차단(`expense-modal.tsx`의 `min={getKstToday()}` 등 그대로 지원).
     - 하단에 `오늘`(KST 기준 오늘 날짜가 `min`~`max` 범위 안일 때 활성) 및 `!required`일 때 `지우기`(`""`) 보조 버튼 제공.

3. **`TimePicker` (`src/components/ui/time-picker.tsx`)**:
   - **구성**: `<input type="text" inputMode="numeric" placeholder="HH:MM" autoComplete="off" />` + 우측 `Clock` 아이콘 버튼. `type="time"`을 쓰지 않으므로 OS 기본 시계 팝업이 원천 차단됨.
   - **직접 입력 및 테스트 호환**: 유효한 `HH:MM`(`00:00`~`23:59`) 또는 빈 문자열(`""`) 입력 시 즉시 상위 `onChange` 호출(`admin/page.tsx`의 시각 삭제 시 `startEstimated = false` 해제 로직과 100% 호환).
   - **커스텀 시각 팝오버 (`data-gachanote-floating-portal`)**:
     - 시(`00`~`23`) 열과 분(`00`~`59`, 현재 선택 분 자동 스크롤·강조 + 자주 쓰는 `00`/`30` 빠른 접근성 보장) 2열 스크롤 리스트(`bg-surface border-line shadow-modal`) 및 하단 `지우기`(`""`)·`확인` 버튼 제공.

4. **`Checkbox` (`src/components/ui/checkbox.tsx`)**:
   - 실제 `<input type="checkbox" className="peer sr-only" />`를 유지한 채 시각적 박스(`h-4 w-4 rounded-[4px] border border-line-control bg-surface-2 peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring`)와 `Check` 아이콘(`text-primary-foreground`)을 렌더링함.
   - 기존 `id` + `<label htmlFor>`, 래핑 `<label>`, `checked`, `disabled`, `onChange`, 키보드 `Space`, `getByRole("checkbox")` / `fireEvent.click`이 100% 동일하게 동작함.

5. **`Slider` (`src/components/ui/slider.tsx` + `src/app/globals.css`)**:
   - `globals.css`에 `.gachanote-slider`의 `::-webkit-slider-thumb`, `::-moz-range-thumb`, `::-webkit-slider-runnable-track`, `::-moz-range-track` 커스텀 규칙(원형 `16px` `rgb(var(--primary))` 핸들, `2px solid rgb(var(--surface))` 테두리, 포커스 링)을 정의하고 진행률 배경 그라디언트를 적용한 `<Slider>` 래퍼를 제공함.

6. **`FileUploadField` (`src/components/ui/file-upload-field.tsx`)**:
   - 숨김 `<input type="file" className="sr-only" />`(`aria-label`, `accept`, `disabled`, `onChange` 그대로 전달해 기존 파일 업로드 테스트 호환) + 가챠노트 `<Button type="button" variant="outline">` 업로드 트리거 + 선택 파일명/안내 텍스트 표시 컴포넌트.

7. **`ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`)**:
   - 공용 `Dialog` 기반의 확인(`mode="confirm"`, 취소+확인 2버튼) 및 단일 알림(`mode="alert"`, 확인 1버튼) 모달 컴포넌트(`variant: "default" | "danger"`, 줄바꿈 메시지 `whitespace-pre-line` 지원).

---

## 3. 단계별 적용 대상 매핑 (`R130-A` vs `R130-B`)

### 3.1 `R130-A` (`r130a-custom-ui-foundation-and-modals` — `R129`와 파일 충돌 0건, 병행 착수)

- **Step 1 — 공용 UI 프리미티브 & 스타일 기반 (`Gemini 4 Neon High`)**:
  - 허용 파일: `src/app/globals.css`, `src/components/ui/dialog.tsx`, `src/components/ui/custom-select.tsx`, `src/components/ui/date-picker.tsx`, `src/components/ui/time-picker.tsx`, `src/components/ui/checkbox.tsx`, `src/components/ui/slider.tsx`, `src/components/ui/file-upload-field.tsx`, `src/components/ui/confirm-dialog.tsx` 및 각 `src/components/ui/*.test.tsx`.
- **Step 2 — 일반 모달·위젯·캘린더·캐릭터 적용 (`Gemini 4 Hydrogen Medium`)**:
  - `src/components/expense/expense-modal.tsx`: `<select>` 6건 → `CustomSelect`, `checkbox` 4건 → `Checkbox`, `date` 1건 → `DatePicker`.
  - `src/components/expense/expense-detail-modal.tsx`: `<select>` 1건 → `CustomSelect`, `date` 1건 → `DatePicker`.
  - `src/components/expense/expense-import-modal.tsx`: `<select>` 2건 → `CustomSelect`, `checkbox` 1건 → `Checkbox`, `file` 1건 → `FileUploadField`.
  - `src/components/finance/income-modal.tsx`: `<select>` 1건 → `CustomSelect`, `date` 1건 → `DatePicker`, 저장 버튼 `bg-emerald-600 hover:bg-emerald-500` → `bg-success hover:bg-success/90 text-primary-foreground`.
  - `src/components/subscription/subscription-modal.tsx` (+ `subscription-modal.test.tsx:104` 옵션 검증 갱신): `<select>` 3건 → `CustomSelect`.
  - `src/components/wallet/store-wallet-widget.tsx`: `<select>` 3건 → `CustomSelect`.
  - `src/components/wallet/store-wallet-adjust-history-modal.tsx`: 원시 `emerald`/`blue`/`green` 배지 클래스를 시맨틱 `success`/`info` 토큰 클래스로 교체.
  - `src/components/calendar/calendar-bg-customizer.tsx`: `range` 2건 → `Slider` (`file` 1건은 기존 숨김 input + 커스텀 버튼 유지).
  - `src/components/calendar/calendar-game-filter.tsx`: `checkbox` 1건 → `Checkbox`.
  - `src/components/calendar/hero-sidebar.tsx`: `<select>` 1건 → `CustomSelect`, `checkbox` 1건 → `Checkbox`, `alert()` 1건(262행 메모 저장 실패) → 인라인 오류 메시지 또는 `ConfirmDialog(mode="alert")`.
  - `src/components/character/character-roster.tsx`: `checkbox` 1건 → `Checkbox` (즐겨찾기 별 `amber-400`은 `U4`에 따라 유지).
  - `src/components/character/preset-board.tsx` (+ 관련 테스트): `confirm()` 1건(236행 프리셋 삭제) → `ConfirmDialog`.
  - `src/components/ui/image-source-dialog.tsx` (+ 관련 테스트): `file` 1건(203행) → `FileUploadField`.
- **Step 3 — 대형 폼 화면 적용 (`Claude Sonnet Medium`)**:
  - `src/app/admin/page.tsx` (+ `admin/page.test.tsx:2191` 등 관련 테스트): `<select>` 11건 → `CustomSelect`, `checkbox` 6건 → `Checkbox`, `date` 3건 → `DatePicker`, `time` 3건 → `TimePicker`.
  - `src/components/game/request-submission-modal.tsx` (+ 관련 테스트): `<select>` 12건 → `CustomSelect`, `checkbox` 4건 → `Checkbox`, `date` 2건 → `DatePicker`, `time` 2건 → `TimePicker`.
- **Step 4 — 통합 리뷰 및 `main` 병합 (`Claude Opus High`)**:
  - `R130-A` 전체 정적 리뷰(`review.json`) + 테스트·빌드(`test.json`) + `R129` 대상 파일(`games/page.tsx`, `expenses/page.tsx`, `dashboard/page.tsx`, `characters/page.tsx`, `game-onboarding-modal.tsx`, `game-order-storage.ts`) 수정 **0건** 확인 후 `main` 병합.

### 3.2 `R130-B` (`r130b-games-expenses-ui-unification` — `R129` 및 `R130-A` `main` 병합 후 착수)

- **Step 1 — `games`·`expenses` 전환 및 저장소 전수 위젯 가드 테스트 추가 (`Gemini 4 Hydrogen Medium`)**:
  - `src/app/dashboard/games/page.tsx` (+ `games/page.test.tsx`):
    - `confirm()` 1건(구독 해제 확인) → `ConfirmDialog(variant="danger")`.
    - `alert()` 4건(아이콘 변경 완료, 구독 해제 실패, `memo` 미적용 안내, 메모 저장 실패) → 인앱 상태 배너 또는 `ConfirmDialog(mode="alert")`로 교체.
  - `src/app/dashboard/expenses/page.tsx` (+ `expenses/page.test.tsx`):
    - `<select>` 2건(`renderMonthSelect` 등) → `CustomSelect(size="sm")`.
    - `checkbox` 1건(1746행) → `Checkbox`.
    - `alert()` 1건(1019행 구독 템플릿 삭제 실패) → `ConfirmDialog(mode="alert")` 또는 인라인 오류 배너.
    - 수익 추가 버튼(1158행 `bg-emerald-600 hover:bg-emerald-500`) → `bg-success hover:bg-success/90 text-primary-foreground` (1629~1633행 1~3위 금·은·동 메달 배지는 `U4`에 따라 유지).
  - **정적 회귀 가드 테스트 신설 (`src/components/ui/custom-ui-audit.test.ts`)**:
    - `src/components/ui/` 내부 구현체를 제외한 `src/**/*.{ts,tsx}` 비테스트 파일에 생 `<select>`, 시각 노출 `<input type="date|time|checkbox|range">`, 비숨김 `<input type="file">`, `window.alert`/`alert(`, `window.confirm`/`confirm(`이 **0건**임을 단언하는 자동 회귀 테스트를 추가해 향후 네이티브 UI 재유입을 영구 차단함.
- **Step 2 — 리뷰 및 `R130` 최종 마감 (`Claude Sonnet Medium`)**:
  - `R130-B` 정적 리뷰(`review.json`)·검증(`test.json`)·`main` 병합·운영 문서 마감 및 `🖥️ 데스크톱 릴리스 필요` 고지.

---

## 4. 인수 기준 (`Acceptance Criteria`)

### `R130-A` 인수 기준 (`130A-1` ~ `130A-7`)
- **`130A-1` (`R129` 비충돌 격리)**: `R130-A` 브랜치 diff에 `R129` 허용 소스 파일(`game-order-storage*.ts`, `game-onboarding-modal*.tsx`, `dashboard/games/page*.tsx`, `dashboard/page*.tsx`, `dashboard/characters/page*.tsx`, `dashboard/expenses/page*.tsx`) 및 `sql/**`, `package.json` 변경이 **0건**임.
- **`130A-2` (모달 내 포털 팝오버 무결성)**: `DialogContent` 내부에서 열린 `CustomSelect`, `DatePicker`, `TimePicker` 옵션을 마우스 클릭·포커스 이동해도 모달이 닫히지 않으며, 팝오버가 열린 상태에서 `Escape` 입력 시 팝오버만 닫히고 모달은 유지됨을 단위 테스트로 검증함.
- **`130A-3` (`CustomSelect` 동작·접근성·빈 값)**: 40건(`42건` 중 `expenses/page.tsx` 2건 제외)의 `<select>`가 `CustomSelect`로 교체되어 OS 기본 `<option>` 메뉴가 노출되지 않으며, 빈 문자열(`value=""`) 선택·키보드 방향키/Enter/Escape 조작·비활성 항목 처리가 정상 동작함.
- **`130A-4` (`DatePicker`·`TimePicker` 하이브리드 동작)**: `date` 8건·`time` 5건 전부가 `type="date"`/`type="time"` 없는 커스텀 피커로 교체되어 OS 기본 달력/시계 팝업이 뜨지 않으며, 팝오버 클릭 선택과 `YYYY-MM-DD`/`HH:MM` 직접 타이핑(`min`/`max` 범위 검증 및 빈 문자열 초기화 포함)이 모두 정상 동작함.
- **`130A-5` (`Checkbox`·`Slider`·`FileUploadField`·`ConfirmDialog`)**: 비충돌 파일의 `checkbox` 18건, `range` 2건, 노출 `file` 2건, `alert`/`confirm` 2건(`hero-sidebar`, `preset-board`)이 모두 가챠노트 커스텀 UI로 교체됨.
- **`130A-6` (시맨틱 색상 및 예외 준수)**: `income-modal.tsx` 버튼 및 `store-wallet-adjust-history-modal.tsx` 배지가 시맨틱 토큰으로 교체되고, `auth/page.tsx` Google 공식 로그인 버튼 흰 배경과 도메인 구분 배지(즐겨찾기 금색 별·일정 유형 색)는 보존됨.
- **`130A-7` (전체 테스트·빌드 통과)**: 신규 공용 UI 단위 테스트 및 기존 전체 Vitest, `npx tsc --noEmit`, `npm run lint`, `npm run build`(`check-public-pages`·CSP 주입 포함) 전 항목 통과.

### `R130-B` 인수 기준 (`130B-1` ~ `130B-4`)
- **`130B-1` (`games`·`expenses` 잔여 전환 완료)**: `games/page.tsx`의 `alert`/`confirm` 5건과 `expenses/page.tsx`의 `<select>` 2건·`checkbox` 1건·`alert` 1건·수익 버튼 원시 색상이 공용 커스텀 UI 및 시맨틱 토큰으로 전환됨(`expenses/page.tsx` 1~3위 메달 배지는 유지).
- **`130B-2` (`R129` 정렬 기능 무회귀)**: `R129`에서 병합된 구독 게임 정렬 순서 표시·이동·폴백 동작과 단위 테스트가 회귀 없이 그대로 통과함.
- **`130B-3` (전역 네이티브 위젯 0건 회귀 가드)**: `custom-ui-audit.test.ts`가 `src/components/ui/` 외부의 비테스트 소스 전체에서 생 `<select>`, 시각 노출 `checkbox`/`date`/`time`/`range`/`file`, 브라우저 `alert()`/`confirm()` **0건**을 검증하고 통과함.
- **`130B-4` (전체 테스트·빌드 통과)**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build` 전 항목 통과.

---

## 5. 권장 Run 단계 및 모델 배정 요약

### 5.1 1차 병행 Run: `r130a-custom-ui-foundation-and-modals` (즉시 등록 가능)

| Step | 역할 | 담당 모델 (Level) 및 대체 체인 | 수행 범위 | 검증 게이트 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | `Maker (UI Primitives)` | **`Gemini 4 Neon (`High` — 도구에서 High 선택)`** *(Fallback 1: `Claude Opus High`, Fallback 2: `Claude Sonnet Medium`)* | `globals.css`, `dialog.tsx` 포털 가드, `custom-select.tsx`, `date-picker.tsx`, `time-picker.tsx`, `checkbox.tsx`, `slider.tsx`, `file-upload-field.tsx`, `confirm-dialog.tsx` + 공용 UI 단위 테스트 | `tsc`, `lint`, 신규/기존 Vitest 통과 |
| **2** | `Maker (Modals & Widgets)` | **`Gemini 4 Hydrogen (`Medium`)`** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GitHub Copilot`)* | §3.1 Step 2의 13개 모달·위젯·캘린더·캐릭터 컴포넌트 및 관련 테스트 전환 | `tsc`, `lint`, Vitest 통과 |
| **3** | `Maker (Admin & Request Forms)` | **`Claude Sonnet (`Medium`)`** *(Fallback 1: `Gemini 4 Hydrogen Medium`, Fallback 2: `GitHub Copilot`)* | `admin/page.tsx` 및 `request-submission-modal.tsx`(+ 관련 테스트) 40건 컨트롤 일괄 전환 | `tsc`, `lint`, Vitest, `next build` 통과 |
| **4** | `Reviewer & Gatekeeper` | **`Claude Opus (`High` — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon High`)* | `R130-A` 전체 정적 리뷰(`review.json`), `R129` 비충돌 확인, 전체 테스트·빌드(`test.json`), `main` 병합·문서 마감·`🖥️ 데스크톱 릴리스 필요` 고지 | 아티팩트 스키마 검증 + 차단 결함 0건 + 빌드 통과 |

### 5.2 2차 후속 Run: `r130b-games-expenses-ui-unification` (`R129`·`R130-A` 병합 후 등록)

| Step | 역할 | 담당 모델 (Level) 및 대체 체인 | 수행 범위 | 검증 게이트 |
| :---: | :---: | :--- | :--- | :--- |
| **1** | `Maker (Games·Expenses & Audit Test)` | **`Gemini 4 Hydrogen (`Medium`)`** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GitHub Copilot`)* | `games/page.tsx`·`expenses/page.tsx` 잔여 전환 + `custom-ui-audit.test.ts` 네이티브 위젯 0건 회귀 테스트 추가 | `tsc`, `lint`, Vitest, `next build` 통과 |
| **2** | `Reviewer & Closeout` | **`Claude Sonnet (`Medium`)`** *(Fallback 1: `Gemini 4 Hydrogen Medium`)* | `R130-B` 정적 리뷰(`review.json`), 테스트·빌드(`test.json`), `main` 병합, `R130` 최종 문서 마감 및 `🖥️ 데스크톱 릴리스 필요` 고지 | 아티팩트 스키마 검증 + 차단 결함 0건 + 빌드 통과 |
