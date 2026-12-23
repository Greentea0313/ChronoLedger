# R176 관리자 게임별 캐릭터 이미지 출처 바로가기 및 툴바 크기 고정 명세

- **상태**: 명세 확정 (2026-12-24, `Gemini 4 Carbon (High)` — Chief Architect, `SPEC_NEEDED` Step 1 산출물)
- **범위**: `public.games.character_source_url` 컬럼·CHECK 제약 신설, 관리자 `게임 정보 수정`·`새 게임 등록` 모달 입력 및 미적용 DB 폴백, 관리자 `캐릭터 관리` 탭 상단 툴바 컨트롤 크기 고정·`+ 캐릭터 추가` 문구 통일·`이미지 출처` 바로가기 버튼, 캐릭터 추가·수정 모달 내 보조 출처 링크. **금액·원장·포인트·RLS 정책 변경 없음**

---

## 1. 배경 및 조사 결과

1. **운영 불편**: 관리자가 `/admin`에서 신규·픽업 캐릭터 아이콘을 등록할 때마다 외부 위키·공식 자료실을 별도 북마크에서 찾아 열어야 함.
2. **툴바 레이아웃 흔들림**: 현재 `src/app/admin/page.tsx` L2195–L2258의 `캐릭터 관리` 상단 툴바는 `게임`·`희귀도`·`구분` `CustomSelect` 3종이 모두 `w-auto`이고, 우측 추가 버튼도 게임별 `character_label`(최대 20자, `캐릭터`·`공명자`·`오퍼레이터` 등)에 따라 폭이 달라져 게임을 전환할 때마다 좌우 컨트롤 크기와 위치가 변동됨.
3. **기존 코드베이스 선례**:
   - **스키마·권한**: `public.games`(`sql/SCHEMA.sql` L338–L349, L4453–L4463)는 `Allow public read approved games`(`status = 'APPROVED'`) 정책과 `GRANT SELECT ON public.games TO anon`으로 승인 게임 행 읽기를 허용하며, 쓰기는 관리자(`app_metadata.role = 'admin'` 또는 `public.users.role = 'admin'`) 전용임. R85 `daily_reset_time`도 동일한 테이블 단위 RLS를 따름.
   - **미적용 DB 폴백**: `fetchGames`(`src/app/admin/page.tsx` L402–L425)와 `handleSaveGame`(L1278–L1365)에 컬럼 누락(`42703` / `PGRST204`) 시 해당 컬럼만 제외하고 재조회·재저장한 뒤 안내 문구를 덧붙이는 패턴이 확립되어 있음.
   - **외부 링크 열기 함정**: Tauri 데스크톱(`isDesktopRuntime() === true`)에서는 `tauri-plugin-shell` 초기화 스크립트가 `target="_blank"` 앵커 클릭을 자동 가로채므로, `@tauri-apps/plugin-shell` `open()` 직접 호출과 `target="_blank"`를 함께 쓰면 브라우저 창이 2회 중복 열림(`src/components/ui/linkified-text.tsx` L40–L68). `src-tauri/capabilities/default.json`에는 `"shell:allow-open"`이 이미 등록되어 있어 `src-tauri/**` 수정은 불필요함.

---

## 2. 사용자 확정 제품 결정 (`D1`~`D3`) 및 기각 후보

| ID | 결정 항목 | 확정안 (2026-12-24 사용자 질문 카드) | 기각 후보 및 기각 사유 |
| :--- | :--- | :--- | :--- |
| **D1** | 출처 링크 미등록 게임 선택 시 툴바 버튼 처리 | **비활성(`disabled`) 버튼으로 동일 고정 폭 자리를 유지**하고 마우스 호버·보조기기 안내 툴팁 표시 | ① *미등록 시 버튼 숨김*: 게임 전환 시 우측 버튼 영역 폭이 변함. ② *미등록 시 클릭으로 게임 정보 수정 모달 열기*: 같은 위치 버튼의 역할이 외부 이동과 모달 열기로 바뀌어 예측성이 떨어짐 |
| **D2** | `캐릭터 관리` 툴바 컨트롤 크기 고정 및 추가 버튼 문구 | 좌측 드롭다운 3종(`게임`·`희귀도`·`구분`)에 고정 폭(`truncate`)을 부여하고, 우측 추가 버튼은 모든 게임에서 **`+ 캐릭터 추가`로 문구·고정 폭 통일**(모달 제목·내부 필드 라벨의 게임별 명칭은 현행 유지) | ① *게임별 명칭(`+ 오퍼레이터 추가` 등) 유지 + 단순 고정 폭 가운데 정렬*: `character_label` 상한이 20자라 긴 명칭에서 버튼 밖으로 넘치거나 `"추가"` 동사가 잘림. ② *현행 `w-auto` 유지*: 게임 이름 길이에 따라 툴바 전체가 흔들림 |
| **D3** | 저장 개수 및 노출 위치 범위 | **게임당 대표 링크 1개**(`public.games.character_source_url TEXT NULL`) 저장 + **`캐릭터 관리` 상단 툴바 우측** 및 **캐릭터 추가·수정 모달(픽업 전용 추가 모달 포함) 내부 아이콘 영역**에 보조 바로가기 링크 함께 표시 | ① *툴바에만 배치*: 모달을 먼저 연 상태에서 출처를 열려면 모달을 닫거나 뒤 배경을 확인해야 함. ② *다중 링크(`JSONB` 배열, 최대 3개)*: 드롭다운 선택 단계가 늘어 1클릭 즉시 열기 장점이 줄고 입력·검증 복잡도가 불필요하게 증가함 |

---

## 3. DB 스키마·제약·RLS 설계

### 3.1 컬럼 및 CHECK 제약 (`sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql`, 재실행 안전)

```sql
BEGIN;

ALTER TABLE public.games
    ADD COLUMN IF NOT EXISTS character_source_url TEXT;

ALTER TABLE public.games
    DROP CONSTRAINT IF EXISTS chk_games_character_source_url;
ALTER TABLE public.games
    ADD CONSTRAINT chk_games_character_source_url
    CHECK (
        character_source_url IS NULL
        OR (
            char_length(character_source_url) <= 2048
            AND character_source_url ~ '^https://[^/\s?#][^\s]*$'
        )
    );

COMMIT;
```

- **허용 조건**: `NULL`(미등록) 또는 `https://`로 시작하고 호스트 첫 글자가 존재(`[^/\s?#]`)하며 공백 문자가 없는 2,048자 이하 문자열만 허용함.
- **차단 대상**: 빈 문자열(`''`), `http://`, `javascript:`, `data:`, 호스트 없는 `'https://'`/`'https:///path'`, 공백 포함 문자열, 2,049자 이상 문자열은 모두 `23514`(`check_violation`)로 거부함.
- **RLS·권한·CSP**:
  - 기존 `public.games` 정책(`Allow public read approved games` 및 `Allow admin manage games`)을 그대로 유지함. 저장 대상이 공개 위키·공식 자료실 URL이므로 열 단위 `REVOKE`를 추가하지 않으며, 공개 카탈로그(`src/lib/public-catalog.ts`)나 일반 대시보드 쿼리는 명시적 컬럼 목록을 조회하므로 응답 크기 변화도 없음.
  - 앱 내부 `<img>`·`fetch` 로드가 아닌 외부 브라우저/새 탭 내비게이션이므로 CSP(`img-src`, `connect-src`) 및 `src-tauri/**` 변경 없음.

### 3.2 함께 동기화할 SQL·타입 파일 (`chronoledger-sql-migration` §1)

1. `sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql`: 위 멱등 마이그레이션
2. `sql/SCHEMA.sql`: `CREATE TABLE public.games`에 `character_source_url TEXT` 및 `CONSTRAINT chk_games_character_source_url` 반영
3. `sql/README.md` B절: 실행 안내 및 확인 쿼리(컬럼 존재·`chk_games_character_source_url` 정의·`games` RLS 정책 불변 확인) 1행 추가
4. `sql/tests/TESTS.sql`: 헤더 목차 1줄 + `R176` rollback-only 스모크 블록 추가(§7.1 `S1`~`S6`)
5. `src/types/database.types.ts`: `public.games`의 `Row`·`Insert`·`Update`에 `character_source_url: string | null` (`Insert`·`Update`는 선택 `?: string | null`) 반영

---

## 4. 클라이언트 검증·외부 링크 열기·미적용 DB 폴백 설계

### 4.1 URL 입력 정규화 및 검증 (순수 함수 분리 권장)

- 입력값 앞뒤 공백을 제거(`trim()`)한 뒤 빈 문자열이면 `null`로 변환함.
- 비어 있지 않으면 ① `length <= 2048`, ② `!/\s/.test(trimmed)`, ③ `new URL(trimmed)` 파싱 성공 및 `parsed.protocol === "https:" && parsed.hostname.length > 0`을 모두 만족해야 유효함.
- 위반 시 DB 요청 전에 폼 오류(`setGameFormError`)로 `"캐릭터 이미지 출처 링크는 공백 없는 https:// 주소(최대 2,048자)만 입력할 수 있습니다."`를 표시함.

### 4.2 웹·데스크톱(Tauri) 외부 링크 열기 규격

- `src/components/ui/linkified-text.tsx` L40–L68과 동일한 이중 열림 방지 규칙을 따름:
  - 렌더 전 위 §4.1 검증을 통과한 `https://` URL만 활성 링크로 취급함(비정상 문자열이 들어오면 미등록과 동일하게 비활성 처리).
  - **웹(`!isDesktopRuntime()`)**: `<a href={url} target="_blank" rel="noopener noreferrer">`로 새 탭에서 엶.
  - **데스크톱(`isDesktopRuntime()`)**: `target` 속성을 두지 않고(`undefined`), `onClick`에서 `event.preventDefault()` 및 `event.stopPropagation()` 후 `const { open } = await import("@tauri-apps/plugin-shell"); await open(url)`로 OS 기본 브라우저를 1회만 엶(`target="_blank"` 병용 금지).

### 4.3 미적용 DB 2단계 폴백 (`42703` / `PGRST204`)

- 판별 조건 `isMissingCharacterSourceUrlColumnError(error)`: `(error?.code === "42703" || error?.code === "PGRST204") && (error.message ?? "").includes("character_source_url")`.
- **`fetchGames` 조회 폴백**:
  1. 1차: `select("${gameColumns}, daily_reset_time, character_source_url")`
  2. `isMissingCharacterSourceUrlColumnError` 발생 시 2차: `select("${gameColumns}, daily_reset_time")` (이미 적용된 R85 `daily_reset_time` 유실 방지)
  3. `isMissingScheduleTimeColumnError` 발생 시 3차: `select(gameColumns)`
- **`handleSaveGame` 저장 폴백**:
  - `isTemplateSave`(캐릭터 템플릿 생성·수정) 경로는 `character_source_url`을 payload에 포함하지 않음.
  - `게임 정보 수정`에서는 `sourceUrl !== null || Boolean(editingGame.character_source_url)`일 때만, `새 게임 등록`에서는 `sourceUrl !== null`일 때만 `{ character_source_url: sourceUrl }`을 payload에 포함함(미적용 DB에서 링크 없이 게임 이름·아이콘만 저장할 때 1차 요청부터 성공).
  - `character_source_url`이 포함된 요청에서 `isMissingCharacterSourceUrlColumnError`가 반환되면 해당 키만 제거해 재저장하고, 성공 안내 문구에 `" DB 업데이트(R176) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함."`을 덧붙임(`resetTimeDropped`와 동시 발생 시 두 안내를 자연스럽게 병기).

---

## 5. 관리자 UI 상세 규격 (`src/app/admin/page.tsx`)

### 5.1 `게임 정보 수정` 및 `새 게임 등록` 모달 (`!isTemplateFlow` 영역)

- `서버 초기화 시각 (KST, 선택)` 입력 블록 아래에 `캐릭터 이미지 출처 링크 (선택)` 입력 블록을 추가함:
  - `<label htmlFor="game-form-character-source-url">캐릭터 이미지 출처 링크 (선택)</label>`
  - `<Input id="game-form-character-source-url" type="url" maxLength={2048} placeholder="https://..." />`
  - 도움말: `"캐릭터 관리 탭과 캐릭터 등록 모달에서 바로 열 외부 위키·자료실 주소(https://)임. 비우면 해제됨."`
- `openEditGameModal`에서 `game.character_source_url ?? ""`로 초기화하고, `openAddGameModal`에서 `""`로 초기화함.

### 5.2 `캐릭터 관리` 탭 상단 툴바 크기 고정 및 `이미지 출처` 버튼 (`D1`·`D2`)

- **좌측 필터 컨트롤 고정 폭 (`sm:` 이상에서 게임·옵션 이름 길이와 무관하게 폭 고정)**:
  1. `캐릭터 게임 필터` (`CustomSelect`): `h-9 w-full sm:w-48 shrink-0` (내장 `truncate`로 긴 게임명 말줄임, 팝오버 목록에서는 전체 이름 표시)
  2. `캐릭터 희귀도 필터` (`CustomSelect`): `h-9 w-full sm:w-32 shrink-0`
  3. `캐릭터 구분 필터` (`CustomSelect`): `h-9 w-full sm:w-32 shrink-0`
  4. `캐릭터 이름 검색` (`Input`): 현행 `h-9 w-full bg-surface-2 sm:w-44` 유지
- **우측 액션 버튼 그룹 (`flex shrink-0 items-center gap-2 sm:ml-auto`)**:
  - `selectedCharacterGame`이 존재할 때 항상 아래 2개 버튼을 고정 높이(`h-9`)·고정 폭으로 나란히 렌더함:
  1. **`이미지 출처` 바로가기 (`w-28 shrink-0 justify-center whitespace-nowrap`)**:
     - 유효한 `selectedCharacterGame.character_source_url`이 있을 때: outline 버튼 스타일의 외부 링크(`<a>`, `ExternalLink` 아이콘 + `"이미지 출처"`, `aria-label="이미지 출처 열기"`, `title={`${selectedCharacterGame.name} 이미지 출처 열기`}`). §4.2 열기 규격 적용.
     - 미등록(`null`)일 때 (`D1`): 동일 크기(`h-9 w-28`)의 `<Button type="button" variant="outline" disabled>`(`ExternalLink` 아이콘 + `"이미지 출처"`). 비활성 `<button>`에서도 마우스 호버 툴팁이 표시되도록 바깥 `<span className="inline-flex" title="게임 정보 수정에서 캐릭터 이미지 출처 링크를 등록하면 열 수 있음">`으로 감싸고 `aria-label="이미지 출처 (미등록)"`을 부여함.
  2. **`+ 캐릭터 추가` 버튼 (`w-32 shrink-0 justify-center whitespace-nowrap`)**:
     - 템플릿 활성 여부·`character_label` 값과 관계없이 툴바 버튼 라벨을 항상 **`캐릭터 추가`**(`<Plus className="mr-1 h-4 w-4 shrink-0" />캐릭터 추가`)로 통일함 (`D2`).
     - 클릭 동작은 현행대로 `isSelectedTemplateActive ? handleOpenAddCharacter(selectedCharacterGame.id) : handleOpenPickupOnlyDialog`를 호출함.
     - 모달 제목(`"{게임명} {character_label} 추가|수정"`, `"{게임명} 픽업 전용 캐릭터 추가"`)과 모달 내부 라벨은 게임별 `character_label`을 그대로 유지함.

### 5.3 캐릭터 추가·수정 모달 내부 보조 바로가기 링크 (`D3`)

- **정식 캐릭터 추가·수정 모달 (`isCharacterModalOpen`, 아이콘 선택 영역)**:
  - 모달 내 현재 선택된 `formGame`(`characterFormGameId` 기준)에 유효한 `character_source_url`이 있을 때만 `[이미지 선택]` / `[이미지 변경]` 버튼 행에 보조 외부 링크(`이미지 출처 열기` + `ExternalLink` 아이콘, §4.2 규격)를 함께 표시함.
  - 모달 안에서 `대상 게임`을 변경하면 변경된 게임의 `character_source_url` 유무·주소에 맞춰 즉시 갱신되며, 미등록 게임에서는 모달 내 보조 링크를 숨김.
- **템플릿 없는 게임의 `픽업 전용 캐릭터 추가` 모달 (`isPickupOnlyDialogOpen`, 이미지 선택 영역)**:
  - `selectedCharacterGame`에 유효한 `character_source_url`이 있을 때만 `[이미지 선택]` / `[이미지 변경]` 버튼 행에 동일한 보조 외부 링크(`이미지 출처 열기`)를 표시함.

---

## 6. 운영 적용 및 롤백 절차

1. **적용 순서**: 🐳 로컬 Supabase 신규 설치(`SCHEMA.sql`) + 업그레이드(마이그레이션 2회) 및 `TESTS.sql` 통과 → `main` 병합 → 운영 Supabase SQL Editor에서 `MIGRATION_R176_CHARACTER_SOURCE_URL.sql` 실행 및 확인 쿼리 검증 → `release.bat` 배포(`🚀 배포 필요(웹·데스크톱)`).
2. **순서 역전 안전성**: 앱이 먼저 실행되어도 §4.3 폴백으로 기존 게임 목록·수정·캐릭터 관리가 정상 동작하며, DB가 먼저 적용되어도 컬럼이 `NULL` 허용이므로 구버전 웹·데스크톱 앱 쓰기가 깨지지 않음.
3. **롤백**: 앱 되돌림 시 DB 컬럼은 무시되므로 무해함. 스키마까지 되돌릴 때는 `ALTER TABLE public.games DROP CONSTRAINT IF EXISTS chk_games_character_source_url, DROP COLUMN IF EXISTS character_source_url;` 실행(원장·지출 무관).

---

## 7. 테스트 인수 기준

### 7.1 SQL (`sql/tests/TESTS.sql` `R176` 블록)

| ID | 역할 | 검증 시나리오 | 기대 결과 |
| :--- | :--- | :--- | :--- |
| `S1` | fixture | 마이그레이션 2회 재실행 및 메타데이터 점검 | 오류 없음, `games.character_source_url` `text YES(nullable)`, `chk_games_character_source_url` 존재 |
| `S2` | admin | 유효한 `https://` URL 및 `NULL` `UPDATE` | 저장·해제 모두 성공 |
| `S3` | admin | `''`, `'http://wiki.example/a'`, `'javascript:alert(1)'`, `'https://'`, `'https://a b.example'`, 2,049자 URL `UPDATE` | 전부 `23514`(`check_violation`) 거부 |
| `S4` | B(일반 사용자) | `games.character_source_url` `UPDATE` 시도 | 0행 반영(관리자 전용 쓰기 RLS 유지) |
| `S5` | anon / B | 승인 게임 `SELECT id, character_source_url FROM public.games` | 오류 없이 조회 가능 |
| `S6` | admin | `character_source_url`만 `UPDATE` | `trg_cleanup_game_classification_icons`(`UPDATE OF classification_schema`) 미발동, 기존 분류 아이콘 유지 |

### 7.2 클라이언트 단위·화면 테스트 (`Vitest`)

- **URL 검증 순수 함수**: 앞뒤 공백 trim, 빈 값 → `null`, 유효 `https://` 통과, `http://`·`javascript:`·호스트 누락·내부 공백·2,049자 거부.
- **관리자 게임 모달 (`src/app/admin/page.test.tsx`)**:
  - `게임 정보 수정`·`새 게임 등록`에서 출처 링크 입력·수정·비워서(`null`) 해제 저장 검증, 잘못된 URL 입력 시 DB 호출 전 오류 문구 표시.
  - 캐릭터 템플릿 수정(`isTemplateFlow`) 저장 시 `character_source_url`이 덮어써지지 않음.
  - 미적용 DB(`42703` / `PGRST204` on `character_source_url`)에서 `fetchGames`가 `daily_reset_time`을 유지한 채 2차 조회로 복구되고, `handleSaveGame`이 `character_source_url`만 제외해 재저장 후 R176 미적용 안내 문구를 표시함.
- **`캐릭터 관리` 툴바 및 모달 (`src/app/admin/page.test.tsx`)**:
  - 드롭다운 3종(`캐릭터 게임 필터`, `캐릭터 희귀도 필터`, `캐릭터 구분 필터`)과 우측 두 버튼(`이미지 출처`, `캐릭터 추가`)이 고정 폭 클래스를 가지며, `character_label`이 `"공명자"`·`"오퍼레이터"`인 게임에서도 툴바 추가 버튼 문구가 `"캐릭터 추가"`로 통일되고 모달 제목(`"원신 공명자 추가"` 등)은 게임별 명칭을 유지함(기존 툴바 `"공명자 추가"` 조회 테스트 5곳 함께 갱신).
  - 링크 미등록 게임에서 `이미지 출처` 버튼이 `disabled`이고 안내 `title` 툴팁 래퍼를 가짐; 등록된 게임에서 웹은 `target="_blank" rel="noopener noreferrer"`, 데스크톱(`isDesktopRuntime() === true`)은 `target` 없이 `@tauri-apps/plugin-shell` `open(url)`을 1회만 호출함.
  - 정식 캐릭터 추가·수정 모달(모달 내 `대상 게임` 전환 포함)과 `픽업 전용 캐릭터 추가` 모달에서 등록된 게임일 때만 `이미지 출처 열기` 보조 링크가 노출됨.

---

## 8. Run 구성 및 모델 배정 권고 (Orchestrator 등록 기준)

- **권장 Run ID**: `r176-admin-character-source-link` (격리 워크트리 `.worktrees/r176-admin-character-source-link`, 브랜치 `collab/r176-admin-character-source-link`)
- **Step 배정 (`.agents/rules/collaboration.md` §1)**:
  1. **Step 1 — Maker (SQL·Schema·Types 🐳)**: **`Gemini 4 Neon (High — 도구에서 High 선택)`** *(Fallback 1: `GPT Codex` / `Claude Opus (High — 도구에서 High 선택)`)*
     - 허용 파일: `sql/migrations/MIGRATION_R176_CHARACTER_SOURCE_URL.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`
     - 인수 기준 (`AC-1`~`AC-2`): §3.1~§3.2 및 §7.1 `S1`~`S6` 구현, `npx tsc --noEmit`, 🐳 로컬 Supabase 신규 `SCHEMA.sql` + 마이그레이션 2회 재실행 + `TESTS.sql` 전체 PASS
  2. **Step 2 — Maker (Admin UI·툴바 고정·외부 링크·Vitest)**: **`Gemini 4 Hydrogen (Medium)`** *(Fallback 1: `Claude Sonnet (Medium)`, Fallback 2: `GitHub Copilot`)*
     - 허용 파일: `src/app/admin/page.tsx`, `src/app/admin/page.test.tsx` (필요 시 소형 URL/외부 링크 헬퍼 `src/lib/**` 1파일 및 단위 테스트)
     - 인수 기준 (`AC-3`~`AC-6`): §4~§5 및 §7.2 구현, `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, 더미 env `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` 통과
  3. **Step 3 — Reviewer (통합 정적 리뷰·로컬 DB 게이트 확인·`main` 병합·문서 마감 🐳)**: **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon (High — 도구에서 High 선택)`, Fallback 2: `GPT Codex`)*
     - 인수 기준 (`AC-7`): Base ↔ Target 전체 diff(`sql/**` + `src/**`) 정적 리뷰(`review.json`)·검증(`test.json`, 🐳 로컬 DB 게이트 통과 확인), P1~P3 무결 확인 후 `main` `--no-ff` 병합·재검증·문서 마감 및 `🚀 배포 필요(웹·데스크톱)` 고지
  4. **Step 4 — 사용자**: 운영 Supabase SQL Editor 마이그레이션 적용·확인 쿼리 실행 → `release.bat` 배포 → `/admin` 동작 확인
