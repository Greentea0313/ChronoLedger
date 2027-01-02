# 설계 점검 두 방식 교차 검증 요청 (Carbon)

- **상태**: Carbon 검증 대기(2027-01-02, 준비: `Claude Opus (High)`, 직접 요청). 규칙·스킬·코드 변경 없음
- **검증 모델**: `Gemini 4 Carbon (High — 도구에서 High 선택)`, 사용자가 로컬 Antigravity에서 실행
- **기록 방식**: 이 문서를 올린 PR의 코멘트 2개. 파일을 바꾸지 않는 검토라 `docs/handoff.md` 큐에 등록하지 않음(`collaboration.md` §5.1, 결정 2026-12-14 D5-1)
- **주의**: 이 문서와 PR 본문에는 지난 시험에서 나온 지적을 적지 않음. Carbon이 먼저 답을 내고 나서 비교하기 위함임. 지난 결과는 3단계에서만 엶

## 1. 검증 대상

| 방식 | 내용 | 지금까지 쓴 곳 |
| :--- | :--- | :--- |
| **M1 구현 전 빈틈 질문** | 명세를 쓰기 전에 점검 항목을 코드와 대조함. 코드로 답이 나오는 것은 근거와 함께 명세에 적고, 남은 것만 추천 답을 붙여 사용자에게 물음 | `R183`, `R184` 설계 |
| **M2 명세·구현 대조** | 요구사항에 번호를 붙이고, 구현 리뷰 때 번호마다 충족·누락·일부 구현·잘못 구현을 근거와 함께 판정함. 명세에 없는 동작(요청 밖)과 「넣지 않는 것」도 확인함 | `R183` 구현 리뷰 |

**M1 점검 항목**: 날짜 기준, 지출 상태, 기존 데이터, 예산, 알림·통계, 정기 구독, 이미 있는 기능과 함수, 조회 실패, 공개 범위, 모바일 폭.

### 확인할 주장

| ID | 주장 |
| :--- | :--- |
| `C1` | M1은 평소 설계 검토에서 놓칠 빈틈을 구현 전에 찾음 |
| `C2` | M1은 사용자 질문을 꼭 필요한 것만 남김 |
| `C3` | M2는 일반 리뷰가 놓칠 지적을 찾음 |
| `C4` | M2는 일반 리뷰를 대신하지 못하고 보조로만 쓸 수 있음 |
| `C5` | 새 기능과 돈·날짜 규칙 변경에는 드는 사용량만큼 값을 하고, 작은 수정에는 과함 |

### 지난 시험의 한계 (이것도 검증 대상)

- `L1` M2 비교는 리뷰어 1명이 PR 1건에서 1회 한 것임
- `L2` 같은 리뷰어가 대조표와 일반 리뷰를 이어서 해, 먼저 한 쪽이 나중 결과에 영향을 줬을 수 있음
- `L3` M1은 방식을 쓰지 않은 설계와 비교한 적이 없음. 찾은 빈틈이 방식 덕분인지 알 수 없음
- `L4` 설계·구현·리뷰·평가를 모두 Opus가 했고, 이 문서도 Opus가 씀. 질문과 기준이 한쪽으로 기울었을 수 있음
- `L5` 이번 검증도 과제 2건뿐임. 결과가 좋아도 「시범 적용」보다 강한 결론은 낼 수 없음

## 2. 진행 순서

### 0단계: 준비

```bash
git fetch origin
git worktree add --detach .worktrees/design-check 3d311343
```

1·2단계는 `.worktrees/design-check`의 파일만 읽음. 이 시점에는 지난 결과가 들어 있지 않음.

**블라인드 기록을 올리기 전까지 열지 않을 것**: PR #106과 PR #107의 본문·코멘트·변경분, `3d311343` 이후 커밋, `main`의 현재 `docs/r183-annual-report-spec.md`·`docs/r184-pickup-spend-review-spec.md`·`docs/progress.md`. 이미 봤다면 무엇을 봤는지 기록에 적음.

### 1단계: M1 블라인드 시험

2단계에서 읽을 `docs/r183-annual-report-spec.md`는 이 단계를 마친 뒤 엶.

**과제(사용자 의견)**: 「지출 전망」(`R181`)에서 지출에 픽업을 연결하는 일이 번거로움. 인게임 재화에 따라 과금액이 달라 예상액을 적을 수 없고, 픽업이 열려 실제로 쓴 뒤에야 얼마 썼는지 알 수 있음.

**정해진 방향**: 「미리 예상액 적기」를 「쓴 뒤 돌아보기」로 바꿈. ① 지출을 저장할 때 진행 중인 픽업을 한 번에 고름 ② 「미정」 대신 픽업별 실제 쓴 금액과 같은 게임의 지난 픽업 지출을 보여 줌.

1. `A-1` 평소 방식: 점검 항목 표를 쓰지 않고, 설계 전에 확인할 빈틈과 사용자에게 물을 것을 적음
2. `A-2` M1 적용: §1 점검 항목을 차례로 코드와 대조해, `A-1`에 없던 것만 추가로 적음

항목마다 근거(파일·줄), 설계가 어떻게 달라지는지, 코드로 답이 나오는지 사용자가 정할 일인지를 적음. 명세 전체는 쓰지 않음.

### 2단계: M2 블라인드 시험

**과제**: Base `9bd2b508` ↔ Target `3d311343`, 명세는 Target의 `docs/r183-annual-report-spec.md`.

지난 시험과 반대 순서로 함(`L2` 확인).

1. `B-1` 일반 리뷰: 명세와 변경분을 읽고 평소대로 지적을 적음. §6 대조표는 만들지 않음
2. `B-2` 대조표: `R183-01`~`14`를 명세 §6 기준으로 판정하고 §4도 확인함. `B-1`에 없던 지적만 따로 표시함

지적마다 `P1`~`P4`, 파일·줄, 근거, 영향을 적음. 테스트나 화면을 실행했는지, 코드만 읽었는지도 적음.

**블라인드 기록 게시**: 1·2단계 결과를 이 PR에 코멘트로 올림. 올린 뒤에는 고치지 않음.

### 3단계: 지난 결과와 비교

이제 아래를 엶.

- M1: `git show 8fb9d076:docs/r184-pickup-spend-review-spec.md`의 §1·§2
- M2: [PR #106 리뷰](https://github.com/Greentea0313/ChronoLedger/pull/106#issuecomment-8297578235)와 [반영 기록](https://github.com/Greentea0313/ChronoLedger/pull/106#issuecomment-8297653885), 수정 커밋 `d5c9c108`

항목을 「둘 다 찾음」「Carbon만」「Opus만」으로 나누고, 각각 코드로 확인해 유효·무효·판단 차이를 표시함. Opus가 적은 내용도 맞다고 전제하지 않음.

### 4단계: 판정

미리 정한 기준은 다음과 같음. 기준이 잘못됐다고 보면 바꾸지 말고 지적으로 적음.

| 판정 | M1 | M2 |
| :--- | :--- | :--- |
| 시범 적용 | `A-2`에서 설계를 바꿀 유효한 빈틈이 1건 이상 더 나오고, 추가 항목 중 무효가 유효보다 많지 않음 | `B-2`에서 유효한 지적이 1건 이상 더 나오고, 추가 지적 중 무효가 유효보다 많지 않음 |
| 보류 | 더 나온 유효한 항목이 없음 | 더 나온 유효한 지적이 없음 |
| 제외 | 더 나온 것이 대부분 무효이거나, 설계를 잘못된 쪽으로 이끎 | 잘못된 「충족」 판정이 실제 결함을 가림 |

최종 코멘트에 적을 것:

1. 방식별 판정과 `C1`~`C5`마다 맞음·틀림·알 수 없음
2. `L1`~`L5`가 결론을 얼마나 약하게 하는지, 빠뜨린 한계가 있는지
3. §3 반영안 중 하나와 적용 범위(어떤 작업부터 쓸지). 더 나은 안이 있으면 제시함
4. 지적 목록: `DCM-CREV-001`부터, `P1`~`P4`·위치·근거·영향·권고

## 3. 규칙 반영안 (검증 전에는 적용하지 않음)

| 안 | 내용 | 장점 | 단점 |
| :--- | :--- | :--- | :--- |
| `N0` | 반영하지 않음. 필요할 때 사용자가 요청함 | 규칙이 늘지 않음 | 빠뜨리기 쉬움 |
| `N1` (Opus 추천) | 기존 파일 두 곳에 한 문단씩 추가 | 새 스킬 없이 쓸 시점에 읽힘 | 모든 모델이 읽는 문서가 조금 길어짐 |
| `N2` | 새 스킬 1개로 만듦 | 설명을 자세히 담음 | 스킬이 7개에서 8개로 늘고 기존 리뷰·명세 절차와 나뉨 |

`N1` 문구 초안은 다음과 같음.

`.agents/rules/collaboration.md` §2 4번 끝에 추가:

> For a new feature or a money/date rule change, check the gaps against the code before writing the spec: date basis, expense states, existing data, budget, notifications, subscriptions, existing features and functions, load failures, visibility and mobile width. Record what the code answers in the spec with its evidence, and ask the user only what is left, each with a recommended answer. Skip this for typos and small UI edits.

`.agents/skills/chronoledger-reviewer/SKILL.md` 「PR review for a direct request」 항목 끝에 추가(`.claude/skills/` 동기화):

> When the spec numbers its requirements, also judge each one (met, missing, partial or wrong) with a file and line or a test name, list behaviour that is not in the spec, and check the spec's out-of-scope list. This adds to the general review and the screen check and never replaces them.

## 4. 검증 뒤 할 일

1. 사용자가 프로젝트 스레드에 「Carbon 검증 끝남」이라고 알림
2. Opus가 지적을 코드와 대조해 이 문서에 반영하고, 반영안을 사용자에게 물음
3. 사용자가 정한 안만 별도 PR로 규칙·스킬에 반영함
4. `git worktree remove .worktrees/design-check`로 임시 폴더를 지움
