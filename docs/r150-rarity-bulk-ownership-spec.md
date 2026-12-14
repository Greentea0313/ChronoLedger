# R150 희귀도별 보유 캐릭터 일괄 체크·해제 명세

- **상태**: 설계 확정(2026-12-14, `Claude Opus (Medium)` — Chief Architect Fallback 1, `📐 SPEC_NEEDED` 대체 수행). 구현 Run 등록 대기.
- **요청 출처**: `docs/handoff.md` `요구사항 접수 기록`(2026-12-14, `Gemini 4 Hydrogen (Medium)`).
- **범위**: 캐릭터 관리 화면(`/dashboard/characters`) 보유 로스터 UI와 기존 `user_characters` 쓰기 경로만. **SQL·RLS·RPC·트리거 변경 없음(🐳 불필요)**.

## 1. 사용자 결정 (2026-12-14 질문 카드)

| ID | 질문 | 결정 |
| :--- | :--- | :--- |
| D1 | 대상 범위·UI 형태 | 로스터 툴바에 **희귀도별 버튼을 나란히 둠**(예: 「5성 모두 보유」「4성 모두 보유」). 검색·보유·희귀도·속성 **필터와 무관하게** 그 희귀도의 게임 내 전체 캐릭터가 대상임 |
| D2 | 일괄 해제 | **체크·해제 모두 지원**. 해제 시 즐겨찾기 해제 인원 수를 보여 주는 확인 다이얼로그 필수 |
| D3 | 실행 전 확인 | 체크·해제 **모두 항상 확인 다이얼로그**에 대상 희귀도와 바뀌는 인원 수를 보여 준 뒤 실행 |

## 2. 코드 확인으로 닫은 질문 (사용자 결정 불필요)

- **픽업 전용(`is_pickup_only`)**: 로스터 조회가 이미 제외함(`page.tsx` `.eq("is_pickup_only", false)`·후처리 필터), DB 트리거 `validate_user_character_game`도 등록을 거부함 → 대상에 들어올 수 없음.
- **게스트 모드**: `/dashboard/characters`는 비로그인 시 로그인 안내만 보임 → 별도 숨김 처리 불필요.
- **희귀도 묶음 헤더**: 로스터 구역은 즐겨찾기·보유·미보유 3개뿐이고 희귀도 헤더가 없음 → D1대로 툴바 배치.
- **DB 저장 방식**: 별도 RPC 불필요. 기존 RLS 정책 `Manage own user characters`(`FOR ALL`, `auth.uid() = user_id`)와 트리거로 충분함(§4).

## 3. UI 동작

### 3.1 버튼 표시

- 위치: `CharacterRoster`의 필터 바 아래 툴바 줄(아바타 크기 토글과 같은 줄 또는 바로 위 줄). 좁은 화면에서는 줄바꿈 허용(희귀도 최대 10개, `TEMPLATE_RARITY_MAX_COUNT`).
- 버튼 목록: `schema.rarities` 순서대로, **그 희귀도 캐릭터가 1명 이상인 희귀도만** 표시. `schema.rarities`가 비었거나 캐릭터의 `rarity`가 `null`·스키마 밖 값이면 그 캐릭터는 어떤 버튼 대상도 아님.
- 버튼 문구(희귀도별 상태로 결정, 한 버튼이 토글처럼 동작):
  - 그 희귀도에 미보유가 1명 이상 → `「<희귀도> 모두 보유」` (일괄 체크).
  - 그 희귀도 전원이 보유 → `「<희귀도> 모두 해제」` (일괄 해제).
- 비활성(`disabled`): 로딩 중, 즐겨찾기 순서 저장 중(`isReordering`), 일괄 작업 진행 중, 개별 저장 진행 중(`busyIds` 하나라도 참).
- 로딩 중이거나 캐릭터가 0명이면 툴바 버튼 줄을 그리지 않음.

### 3.2 확인 다이얼로그 (기존 `src/components/ui/confirm-dialog.tsx` 재사용)

- 일괄 체크: 제목 `「<희귀도> 캐릭터 일괄 보유」`, 본문 `미보유 <N>명을 보유로 표시함` 취지의 문구. 확인 버튼 `보유로 표시`.
- 일괄 해제: 제목 `「<희귀도> 캐릭터 일괄 해제」`, 본문 `보유 <N>명을 미보유로 바꿈`과, 즐겨찾기가 1명 이상이면 `즐겨찾기 <F>명도 함께 해제됨`을 반드시 표시. 확인 버튼 `모두 해제`(`variant="danger"`).
- `N`·`F`는 다이얼로그를 열 때가 아니라 **확인을 누르는 순간의 최신 상태로 다시 계산**해 저장함(열어 둔 사이 개별 토글로 바뀐 경우 대비). 다시 계산한 `N`이 0이면 저장 없이 닫음.
- 취소·바깥 클릭·Esc → 아무것도 저장하지 않음.

### 3.3 결과 알림

- 성공: 기존 `notice` 영역에 성공 문구(예: `5성 12명을 보유로 표시함`). 실패: `저장하지 못했습니다: <message>` 기존 형식 재사용, 로컬 상태 변경 없음.
- 오프라인(`isOffline()`): 저장하지 않고 `OFFLINE_WRITE_MESSAGE` 표시(`NFR-006`, 큐잉 금지). 다이얼로그 확인 시점에 검사함.

## 4. 저장 방식

- 쓰기는 `page.tsx`에 새 핸들러(예: `handleBulkSetOwned(rarity, owned)`)로 둠. 대상 계산은 순수 함수로 `src/lib/character-utils.ts`에 둠(예: `getRarityBulkTargets(characters, states, rarity)` → `{ toOwn: string[]; toUnown: string[]; favoriteCount: number }`).
- **일괄 체크**: 대상 = 그 희귀도 중 `is_owned`가 거짓이거나 행이 없는 캐릭터. **일괄 해제**: 대상 = 그 희귀도 중 `is_owned`가 참인 캐릭터.
- 요청 = `supabase.from("user_characters").upsert(rows, { onConflict: "user_id,character_id" })` **1회**. 각 행은 정확히 `{ user_id, game_id, character_id, is_owned }` 4개 키만 담음.
  - 이유: 지정한 컬럼만 갱신되므로 기존 행의 `breakthrough_level`·`custom_icon_path`·`memo`·`is_favorite`(체크 시) 값이 보존되고, 새 행은 DB 기본값(돌파 0, 즐겨찾기 아님)으로 생성됨. 한 문장 처리라 전부 성공 또는 전부 실패(원자성).
  - 해제 시 즐겨찾기·`favorite_sort_order` 정리는 기존 트리거가 수행함(개별 토글과 동일). 클라이언트는 `is_favorite`를 따로 보내지 않음.
- 성공 후 로컬 반영: 대상 행을 `is_owned` 새 값으로 갱신하고, 해제 대상은 `is_favorite=false`·`favorite_sort_order=null`로 트리거를 따라 맞춤. 새 행은 `breakthrough_level 0`·`custom_icon_path null`·즐겨찾기 아님으로 추가. 다른 컬럼은 기존 값 유지.
- 동시성 가드: 진행 중에는 대상 캐릭터 전원을 `busy`로 표시하고 `reorderingRef.current`가 참이면 시작하지 않음(기존 `saveUserCharacter` 가드와 같은 규칙). 별도 비동기 경합 설계는 필요 없음.
- 일괄 해제 후 즐겨찾기 순번 공백은 개별 해제와 같게 둠(순서 재부여 안 함).

## 5. 인수 기준 (Step별)

### Step A — Maker (UI·쓰기 구현, `src/**`만)

- 허용 파일: `src/lib/character-utils.ts`(+테스트), `src/components/character/character-roster.tsx`(+필요 시 새 하위 컴포넌트 파일), `src/app/dashboard/characters/page.tsx`, `src/app/dashboard/characters/page.test.tsx`, 관련 신규 테스트 파일. `sql/**` 수정 금지.
- AC-1: 희귀도별 버튼이 §3.1 규칙(표시 조건·순서·문구 토글·비활성 조건)대로 나타남. 필터를 바꿔도 버튼 문구·대상 인원이 바뀌지 않음.
- AC-2: 체크·해제 모두 §3.2 확인 다이얼로그를 거침. 해제 다이얼로그는 즐겨찾기 인원이 있을 때 그 수를 표시함. 취소 시 `upsert` 호출 0회.
- AC-3: 확인 시 `user_characters.upsert`를 정확히 1회, 대상 캐릭터만, 행마다 `{ user_id, game_id, character_id, is_owned }` 4개 키로 호출함(`onConflict: "user_id,character_id"`). 다른 희귀도·픽업 전용·`rarity` 없는 캐릭터는 포함되지 않음.
- AC-4: 성공 시 로컬 상태가 §4대로 바뀌고(해제 대상 즐겨찾기 해제 포함, 돌파·커스텀 아이콘 유지) 성공 알림이 보임. 실패 시 로컬 상태 불변·오류 알림.
- AC-5: 오프라인이면 `upsert` 호출 없이 `OFFLINE_WRITE_MESSAGE` 표시. 즐겨찾기 순서 저장 중·개별 저장 중에는 버튼 비활성.
- AC-6: 순수 함수 단위 테스트(대상 계산: 미보유+행 없음, 전원 보유, 즐겨찾기 수, `rarity` 없음·스키마 밖 값 제외)와 페이지 테스트(체크·해제·취소·오프라인·실패) 추가. `tsc --noEmit`·`lint`·관련 Vitest 통과.

### Step B — Reviewer (정적 리뷰, Base ↔ Target)

- AC-1~AC-6 대조, 특히 upsert 페이로드 키가 4개뿐인지(기존 값 덮어쓰기 없음)와 확인 시점 재계산·오프라인 가드를 확인. `review.json`·`test.json` 스키마 검증 통과.

## 6. 범위 밖

- 프리셋 캐릭터 선택기(`preset-character-picker.tsx`)에는 넣지 않음.
- 돌파 단계·즐겨찾기 일괄 변경, 실행 취소(Undo), 속성 축별 일괄 체크는 하지 않음.
