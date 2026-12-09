# Claude 프로젝트(클라우드 스레드) 도입에 따른 협업 지침 수정안 검토 명세서

- **작성**: Claude Opus `High` (직접 요청, 역할 확인: 범위 안 — 규칙 변경 **제안 문서만** 작성, `.agents/**`·`CLAUDE.md`·`AGENTS.md`·스킬 파일 미수정), 2026-12-09
- **상태**: `조건부 승인` (Gemini 4 Carbon `High`, 2026-12-09, 반려 0건) — 판정·필수 수정 6건은 §8에 반영함. 규칙·스킬 수정은 이 문서와 별도 커밋으로 진행함(§7 수용 기준).
- **마감**: 규칙·스킬 반영 완료(PR #2). 독립 리뷰(별도 Opus 스레드, PR 코멘트 `7541507143`) 지적 6건 반영 후 `docs/archive/`로 이동함(§7.2-7).
- **기준 커밋**: `main` `189b8ed` (라인 번호는 이 커밋 기준)

---

## 1. 배경

- 2026-12-09 classic 프로젝트가 **Claude 프로젝트**로 전환됨. 작업 단위가 "스레드"가 되고, 프로젝트 채팅의 코디네이터(Claude)가 스레드를 만들고 모델(Sonnet/Opus)을 골라 배정함.
- 각 스레드는 **클라우드 컨테이너**에서 실행됨. 저장소를 새로 클론하고, `claude/*` 작업 브랜치에 push한 뒤 PR로 올리는 방식임. 사용자 PC의 `.worktrees/`·`.env.local`·Docker Desktop·PowerShell에는 직접 접근하지 않음.
- 현행 규칙은 "사용자가 도구에서 모델을 바꾸고 `인수인계 문서를 확인해`를 입력"하는 로컬 단일 세션 전제로 쓰여 있음. 그래서 아래 마찰이 생김:
  - 직접 요청인데도 큐에 등록해야 하는지 혼동됨(스레드와 큐 이중 관리).
  - Sonnet이 Opus 조건을 만나면 `⚠️ HANDOVER_NEEDED`로 큐에 적고 "도구에서 모델 전환"을 안내하는데, 프로젝트에서는 코디네이터가 새 스레드를 배정하는 쪽이 자연스러움.
  - 독립 리뷰를 언제 붙이는지가 흩어져 있고, PR 기준 리뷰 경로가 없음.
  - 클라우드 스레드가 할 수 없는 로컬 작업이 규칙에 구분되어 있지 않음.
  - 프로젝트 지침(claude.ai 프로젝트 설정)에 `CLAUDE.md` 전문이 그대로 들어가, 저장소의 `CLAUDE.md`와 이중으로 로드됨.

## 2. 현행 규정 요약 (근거 파일·라인)

| # | 주제 | 현행 규정 | 근거 |
| :---: | :--- | :--- | :--- |
| C1 | 큐 등록 대상 | 다단계·교차 모델 작업은 `docs/handoff.md` 큐에 `▶ READY`로 등록하고 사용자에게 모델 전환을 안내함 | `.agents/rules/collaboration.md:92-93` |
| C2 | 직접 요청 | 직접 요청은 역할 확인(`역할 확인: … — 범위 안|밖`) 후 처리. **큐 등록 의무 없음**, `docs/progress.md`에 모델·레벨·판정만 기록 | `collaboration.md:62-77`, `CLAUDE.md:9`, `chronoledger-docs-closeout/SKILL.md:15` |
| C3 | 독립 리뷰 의무 | 직접 요청에서 필수인 경우는 2가지뿐: ① 범위 밖을 사용자 지시로 강행(§2.1-4) ② 설계 결정+구현을 한 요청에서 처리(§2.1-5). Run에서는 Reviewer Step이 리뷰를 맡음 | `collaboration.md:75-76`, `CLAUDE.md:9` |
| C4 | Sonnet→Opus 승격 | Sonnet이 Opus 조건(돈·원장·포인트·RLS/SQL/RPC, 브라우저 라이프사이클·비동기 동시성, 3+모듈 재구성·설계 결정, Run 통합 리뷰)을 만나면 `⚠️ HANDOVER_NEEDED`로 Opus에 인계 | `collaboration.md:47`, `CLAUDE.md:16`, `chronoledger-maker/SKILL.md:10` |
| C5 | 인계 절차 | `⚠️ HANDOVER_NEEDED` 행·`📌 중단 체크포인트` 기록 후 "도구에서 모델 전환 + `인수인계 문서를 확인해`" 안내 | `handoff/SKILL.md:38-46` |
| C6 | 명세 에스컬레이션 | Sonnet은 범위 밖 요구사항을 스스로 확정하지 않고 `📐 SPEC_NEEDED` 행을 큐에 기록 | `collaboration.md:49-60`, `CLAUDE.md:8` |
| C7 | push·병합 | Maker는 사용자 요청 없이 push하지 않음. Reviewer가 로컬에서 `main`에 병합함 | `chronoledger-maker/SKILL.md:17`, `chronoledger-reviewer/SKILL.md:20`, `chronoledger-orchestrator/SKILL.md:22` |
| C8 | Run 생성 | `New-CollaborationRun.ps1`(PowerShell)로 `.worktrees/<run_id>` 생성 | `chronoledger-orchestrator/SKILL.md:16` |
| C9 | 로컬 DB 검증 | Docker CLI가 있는데 엔진이 응답하지 않으면 멈추고 사용자에게 Docker Desktop 실행을 요청함. CLI가 없으면 `⚠️ LOCAL_DB_DEFERRED` | `chronoledger-sql-migration/SKILL.md:37-39`, `handoff/SKILL.md:31-36` |
| C10 | 스킬 동기화 | `.agents/skills/` 수정 후 `powershell -File scripts/collaboration/Sync-Skills.ps1` 실행 | `CLAUDE.md:20` |
| C11 | 배포 고지 | `main`에 배포 대상 변경을 커밋한 작업자가 `🚀 배포 필요(웹·데스크톱)` 고지 | `CLAUDE.md:10`, `docs/desktop-release.md` §1.1, `chronoledger-docs-closeout/SKILL.md:39` |
| C12 | 프로젝트 지침 | claude.ai 프로젝트 설정의 지침 = `CLAUDE.md` 전문(약 12.9KB)과 동일 | 프로젝트 설정(저장소 밖), `CLAUDE.md` |

### 2.1 클라우드 컨테이너에서 확인한 사실 (2026-12-09, 이 스레드)

- `docker` CLI는 있으나 데몬 소켓이 없음(`docker version` → Server 연결 실패). 현행 C9 규칙대로면 "엔진 정지 → 사용자에게 Docker Desktop 실행 요청"으로 **오판**함.
- `pwsh`/`powershell` 없음 → `New-CollaborationRun.ps1`, `Sync-Skills.ps1`, `release.bat` 실행 불가.
- `.env.local` 없음. `cargo`는 있음(Linux에서 `cargo check` 가능 여부는 미확인 — WebKitGTK 등 시스템 의존성 필요할 수 있음).
- `.claude/skills/`와 `.agents/skills/`는 현재 동일함(`diff -r` 결과 차이 없음).
- 스레드에서 Supabase MCP 도구(`execute_sql`, `apply_migration`, `deploy_edge_function` 등)가 호출 가능한 상태로 노출됨.

## 3. 제안 변경 (현행 → 변경안 대조표)

### P1. 큐와 스레드 이중 관리 정리

| 항목 | 현행 | 변경안 |
| :--- | :--- | :--- |
| 직접 요청 | 큐 등록 의무 없음(C2)이나 명문화가 약해 스레드마다 큐 등록 여부가 흔들림 | "Claude 프로젝트 스레드의 직접 요청은 **큐에 등록하지 않음**. 스레드가 진행 기록이고, 완료 시 `docs/progress.md` 한 줄만 남김"을 §2.1에 명시 |
| 큐 사용 범위 | 다단계·교차 모델 작업(C1) | **다중 모델 Run**(Gemini·Codex·Copilot 등 Claude 프로젝트 밖 모델이 한 Step이라도 맡는 Run)만 `docs/handoff.md` 큐 사용. Claude 스레드끼리만 이어지는 작업은 스레드·PR로 관리 |
| 큐와 스레드 연결 | 없음 | 다중 모델 Run의 Step을 클라우드 스레드가 맡으면 그 행의 비고에 스레드 제목·PR 링크를 적음(큐가 기준, 스레드는 실행 수단) |
| `📐 SPEC_NEEDED` | 큐 행으로 기록(C6) | 직접 요청 스레드에서는 큐 대신 **코디네이터에 알리고 Opus 스레드 배정**(P3와 동일 경로). 큐 기록은 다중 모델 Run 안에서 발생한 경우만 |

### P2. 리뷰 단계 — PR 기준 독립 리뷰 스레드 배정 규칙

| 항목 | 현행 | 변경안 |
| :--- | :--- | :--- |
| 리뷰 필수 조건 | §2.1-4(범위 밖 강행), §2.1-5(설계+구현 동시)만 필수(C3) | 조건은 그대로 유지하고, 프로젝트 경로를 추가: "이 두 조건 중 하나에 해당하는 스레드는 PR을 연 뒤 코디네이터에 알리고, 코디네이터가 **별도 Opus 리뷰 스레드**를 배정함" |
| 리뷰 대상 | Base↔Target SHA(`review.json`) | 직접 요청: **PR diff**(PR의 base·head SHA를 기록). 다중 모델 Run: 기존 Base↔Target·`review.json` 유지 |
| 리뷰 결과 형식 | `review.json`·`test.json` | 직접 요청 리뷰: PR 리뷰 코멘트 + 리뷰 스레드 답변에 P1~P4 결과 요약(아티팩트 생략). Run 리뷰: 기존 아티팩트 유지 |
| 리뷰어 독립성 | "다른 모델"(§2.1-5) | 같은 Opus라도 **다른 스레드(새 컨텍스트)**면 독립 리뷰로 인정할지 검토자 판정 필요(§6 Q2) |
| 선택 리뷰 | 규정 없음 | 필수 조건이 아니어도 Opus 조건 ①(돈·원장·포인트·RLS/SQL/RPC) 변경 PR은 리뷰 스레드 배정을 **권장**으로 둘지 검토자 판정(§6 Q3) |

### P3. 모델 전환 — `HANDOVER_NEEDED` 대신 코디네이터 재배정

| 항목 | 현행 | 변경안 |
| :--- | :--- | :--- |
| Sonnet이 Opus 조건 발견 | `⚠️ HANDOVER_NEEDED` 큐 기록 + "도구에서 Opus 선택" 안내(C4·C5) | 클라우드 스레드에서는 ① 작업을 브랜치에 커밋·push ② 스레드에 범위 밖 사유를 한 줄로 알림 ③ **코디네이터에 Opus 스레드 재배정 요청**(이어받을 브랜치·남은 작업·결정 사항 포함). 큐에 기록하지 않음 |
| `⚠️ HANDOVER_NEEDED` 용도 | 승격 + 토큰/컨텍스트 소진 | 로컬 도구(Antigravity·Claude Code CLI)와 다중 모델 Run 안에서만 사용. 클라우드 스레드는 컨텍스트가 자동 요약되므로 소진 인계 불필요 |
| 시작 시 모델 선택 | 역할 확인 후 범위 밖이면 전환 안내(C2) | 코디네이터가 스레드 생성 시 §2 Opus 조건으로 모델을 먼저 고름(프로젝트 메모리의 라우팅 기록과 동일). 스레드의 역할 확인 첫 줄은 그대로 유지 |
| 남은 Sonnet 범위 | 범위 안 부분은 마치고 남긴 부분 명시(§2.1-3) | 동일. 단 범위 안 부분이 범위 밖 부분에 의존하면 손대지 않고 함께 넘김 |

### P4. 로컬 전용 작업 목록화

클라우드 스레드가 하지 않는(할 수 없는) 작업을 규칙에 명시하고, 각 작업의 처리 경로를 정함.

| 작업 | 클라우드 불가 이유 | 처리 경로(변경안) |
| :--- | :--- | :--- |
| `release.bat` 배포(`main` push·`release` fast-forward·`desktop-v*` 태그) | PowerShell 없음, `main`·`release` 직접 push 금지(클라우드 브랜치 정책) | 사용자 수행. 스레드는 `🚀 배포 필요(웹·데스크톱)` 고지만 함 |
| `.env.local` 사용(실 Supabase 접속 dev 서버) | 파일 없음, 비밀값을 컨테이너에 두지 않음 | `next build`는 더미 공개 변수로만 검증. 실데이터 확인은 사용자 PC |
| 로컬 Supabase(🐳) 마이그레이션 2회·`TESTS.sql` | Docker 데몬 없음 | 클라우드는 "Docker 없음"으로 간주해 `⚠️ LOCAL_DB_DEFERRED` 기록. 병합 게이트(C9·reviewer L15)는 유지 → 사용자 PC 또는 Remote Control 세션에서 수행 |
| Tauri 빌드·실행(`npm run tauri dev`, NSIS 설치본, 자동 실행·레지스트리 확인) | Windows 전용 동작 | 사용자 PC. `cargo check`·`cargo test`의 Linux 가능 여부는 검토 시 확인(§6 Q5) |
| `New-CollaborationRun.ps1`·`Sync-Skills.ps1` | PowerShell 없음 | Run 생성은 로컬 Orchestrator가 수행. 스킬 동기화는 클라우드에서 `cp -r` 후 `diff -r .agents/skills .claude/skills`로 대체 확인 허용(§6 Q6) |
| 운영 DB 적용·Edge Function 배포·시크릿 | 운영 환경 변경(되돌리기 어려움) | 사용자 수행. 스레드에 노출된 Supabase MCP의 쓰기 도구(`execute_sql`·`apply_migration`·`deploy_edge_function`·시크릿 생성)는 **사용 금지**를 명시 |
| Gemini PoC 외부 리뷰(대화형 `y` 확인) | 대화형 터미널 없음 | 사용자 PowerShell에서만 |
| `.worktrees/` 기반 Run Step 수행 | 사용자 PC의 워크트리에 접근 불가 | 원격 `collab/<run_id>` 브랜치가 push된 경우에만 클라우드가 이어받음. 아니면 로컬 |

- **보조 경로**: 사용자 PC에서 꼭 돌려야 하는 검증은 스레드가 Remote Control 세션(사용자 승인 필요)으로 요청할 수 있음 — 규칙에 "선택 경로"로만 적고 의무화하지 않음.

### P5. 프로젝트 지침 길이 축소

| 항목 | 현행 | 변경안 |
| :--- | :--- | :--- |
| claude.ai 프로젝트 지침 | `CLAUDE.md` 전문 복사(C12). 저장소 클론 시 `CLAUDE.md`가 다시 로드돼 이중 소비 | 20줄 안팎의 "클라우드 스레드 전용 핵심"만 남김(아래 초안). 나머지는 "저장소 `CLAUDE.md`·`.agents/rules/*`를 따름"으로 참조 |
| `CLAUDE.md` | 108줄, Always-on·역할·스킬·문서·명령·아키텍처 | 이번 범위에서는 유지. 클라우드 전용 문단 1개(P1~P4 요지, 5줄 이내) 추가만 제안 |

- **프로젝트 지침 초안** (검토 전 원안, 확정본은 §8.3):

  ```text
  # ChronoLedger — Claude 프로젝트 스레드 지침
  - 기준: 저장소 CLAUDE.md와 .agents/rules/*.md. 이 지침과 다르면 저장소 규칙을 따름.
  - 답과 문서는 한국어 개조식(~함, ~임). ~습니다·~입니다 금지.
  - 직접 요청 스레드: 첫 줄 "역할 확인: <모델 (레벨)> — 범위 안|밖 (<근거>)". 큐(docs/handoff.md) 등록 없음, 끝나면 docs/progress.md 한 줄.
  - Opus 조건(돈·원장·포인트·RLS/SQL/RPC, 비동기 동시성·브라우저 라이프사이클, 3+모듈 재구성·설계 결정, Run 통합 리뷰): 코디네이터가 Opus 스레드로 배정. Sonnet 스레드가 도중에 만나면 push 후 코디네이터에 재배정 요청.
  - 독립 리뷰 필수(범위 밖 강행, 설계+구현 동시): PR 후 코디네이터가 별도 Opus 리뷰 스레드 배정.
  - 다중 모델 Run(Gemini·Codex·Copilot 참여)만 docs/handoff.md 큐 사용.
  - 클라우드에서 하지 않음: release.bat 배포, 운영 DB·Edge Function 적용, Supabase MCP 쓰기 도구, 로컬 Supabase(→ LOCAL_DB_DEFERRED), Tauri 실기기 확인.
  - main 반영 배포 대상 변경은 "🚀 배포 필요(웹·데스크톱)"와 바뀐 영역만 고지.
  ```

## 4. 영향 범위 (검토 통과 시 수정될 파일)

| 파일 | 변경 내용 | 관련 제안 |
| :--- | :--- | :--- |
| `.agents/rules/collaboration.md` | §1 Opus 승격 문단(L47)에 프로젝트 경로 추가, §2(L57·L60) `SPEC_NEEDED` 적용 범위 한정, §2.1(L62-77)에 큐 비등록·리뷰 스레드 배정 명시, §3(L92-93) 큐 범위를 다중 모델 Run으로 한정, 신규 §5 "Claude 프로젝트 클라우드 스레드"(로컬 전용 목록) | P1~P4 |
| `.agents/skills/handoff/SKILL.md` | §3(L38-46) 클라우드 스레드는 코디네이터 재배정 사용 문구 1줄 | P3 |
| `.agents/skills/chronoledger-maker/SKILL.md` | L10 승격 경로, L17 push 규칙(클라우드는 작업 브랜치 push 기본) | P3, P4 |
| `.agents/skills/chronoledger-reviewer/SKILL.md` | 직접 요청 PR 리뷰 형식(아티팩트 생략) 1항목 추가, L20 `main` 병합은 로컬 Run 한정 | P2 |
| `.agents/skills/chronoledger-sql-migration/SKILL.md` | §4(L37-39) "데몬 소켓 없음(클라우드) = Docker 없음" 판정 추가, 운영 DB MCP 쓰기 금지 | P4 |
| `.agents/skills/chronoledger-orchestrator/SKILL.md` | L16 `New-CollaborationRun.ps1`은 로컬 전용 명시 | P4 |
| `.agents/skills/chronoledger-docs-closeout/SKILL.md` | L15 progress 기록에 스레드 경로 표기, L39 배포 고지 시점(PR 병합 후) | P1, P4 |
| `.claude/skills/**` | 위 스킬 사본 동기화 | 전부 |
| `CLAUDE.md` | L9·L16 문구 조정, L20 동기화 대체 확인, 클라우드 문단 추가 | P1~P5 |
| `AGENTS.md` | L10-11 직접 요청·에스컬레이션 문구를 `collaboration.md`와 맞춤(Claude 외 모델은 기존 경로 유지) | P1 |
| `docs/collaboration-guide.md` | 사람용 개요에 프로젝트·스레드 절 추가 | 전부 |
| claude.ai 프로젝트 설정(저장소 밖) | §3 P5 초안으로 교체 — **사용자가 직접 수정** | P5 |
| `/channel_private/` 프로젝트 메모리 | 모델 라우팅 기록을 "기준은 `collaboration.md`"를 가리키는 한 줄로 축소 | P3 |

- 배포 불필요(`docs/desktop-release.md` §1.1: `.agents/**`·`CLAUDE.md`·`AGENTS.md`·`docs/**`).

## 5. 충돌·위험

| # | 내용 | 영향 | 완화안 |
| :---: | :--- | :--- | :--- |
| R1 | Claude 외 모델(Gemini·Codex·Copilot)은 코디네이터가 없음 | 규칙이 두 갈래가 되어 혼동 | 변경안을 "Claude 프로젝트 스레드" 조건부 문단으로 한정. 기존 큐·`HANDOVER_NEEDED` 경로는 그대로 둠 |
| R2 | 직접 요청을 큐에 안 올리면 로컬 모델이 진행 중 작업을 모름 | 같은 파일을 로컬·클라우드가 동시에 수정 | `docs/progress.md` 기록 + PR 목록으로 확인. 다중 모델 Run과 겹치는 파일이면 큐 등록(§6 Q1) |
| R3 | PR 기준 리뷰는 `review.json`을 남기지 않음 | 감사 이력이 PR에만 남음 | 직접 요청은 기존에도 아티팩트 의무 없었음. PR 링크를 `progress.md`에 기록 |
| R4 | 같은 Opus의 다른 스레드 리뷰가 "독립"인지 | §2.1-5 "다른 모델" 문언과 충돌 | 검토자 판정(Q2). 불인정 시 Run 리뷰처럼 Gemini Carbon·Codex로 라우팅 |
| R5 | Docker CLI만 있는 환경의 오판(§2.1) | 클라우드 스레드가 불필요하게 멈춤 | P4: 소켓 없음 = Docker 없음 판정 추가 |
| R6 | Supabase MCP 쓰기 도구 노출 | 운영 DB를 스레드가 직접 변경할 위험(되돌리기 어려움) | 명시 금지 + 읽기 도구(`list_tables` 등)만 허용할지 Q4 |
| R7 | 배포 고지 시점 | 클라우드는 `main`에 직접 커밋하지 않으므로 C11 문언("main에 커밋한 작업자")이 맞지 않음 | "PR이 `main`에 병합될 변경이 배포 대상이면 PR 보고에 고지"로 바꿈 |
| R8 | 규칙 문서 증가 | 지침 길이 축소(P5) 목표와 상충 | 신규 §5는 15줄 이내, 기존 문단은 문구 치환 위주 |
| R9 | 프로젝트 지침 축소 후 저장소 밖 작업(클론 전)에서 규칙 누락 | 첫 응답에서 역할 확인·개조식 누락 | P5 초안에 언어·역할 확인 핵심을 남김 |

## 6. 검토자 판정 질문

- **Q1**: 직접 요청 스레드가 활성 다중 모델 Run의 허용 파일과 겹칠 때 큐 등록을 요구할지
- **Q2**: 같은 모델(Opus)의 별도 스레드 리뷰를 §2.1-5의 "다른 모델 리뷰"로 인정할지
- **Q3**: 필수 조건 밖의 돈·원장·RLS/SQL PR에 리뷰 스레드를 "권장"으로 둘지, "필수"로 올릴지
- **Q4**: Supabase MCP 읽기 도구(`list_tables`·`get_advisors`·`query_logs`) 사용을 허용할지
- **Q5**: 클라우드에서 `cargo check`·`cargo test`를 검증 항목으로 쓸지(가능 여부 확인 포함)
- **Q6**: 클라우드에서 `Sync-Skills.ps1` 대신 `cp`+`diff -r` 동기화를 허용할지
- **Q7**: P5 프로젝트 지침 초안의 범위가 적절한지(빠진 핵심, 불필요한 줄)

## 7. 검토 체크리스트와 수용 기준

### 7.1 체크리스트 (검토자가 항목별 `통과 / 수정 필요 / 반려` 판정)

- [ ] §2 현행 규정 요약의 라인 근거가 `189b8ed` 기준 실제 문구와 맞음
- [ ] P1: 직접 요청 큐 비등록이 §2.1 현행(큐 의무 없음)과 모순 없이 명문화됨
- [ ] P1: 큐 사용 범위 "다중 모델 Run"의 정의가 판정 가능함(Claude 외 모델 1 Step 이상)
- [ ] P2: 리뷰 필수 조건이 현행 2가지에서 늘거나 줄지 않음(권장 항목은 별도 표기)
- [ ] P2: PR 리뷰 결과의 기록 위치(PR 코멘트·스레드·`progress.md`)가 하나로 정해짐
- [ ] P3: Sonnet 스레드의 중단 절차(커밋·push·코디네이터 요청)가 작업 손실 없이 이어받기 가능함
- [ ] P3: 로컬 도구의 `⚠️ HANDOVER_NEEDED` 경로가 그대로 남음(R1)
- [ ] P4: 로컬 전용 목록이 빠짐없음(배포·`.env.local`·로컬 DB·Tauri·PowerShell 스크립트·운영 DB·Gemini PoC·워크트리)
- [ ] P4: 로컬 DB 병합 게이트가 약해지지 않음(`LOCAL_DB_DEFERRED`여도 `sql/` 변경은 로컬 통과 전 병합 금지)
- [ ] P4: Supabase MCP 쓰기 도구 금지가 명시됨
- [ ] P5: 프로젝트 지침 초안이 언어 규칙·역할 확인·Opus 조건·로컬 전용 금지를 포함하고 20줄 안팎임
- [ ] §4 영향 범위에 빠진 파일이 없음(`git grep -n "HANDOVER_NEEDED\|SPEC_NEEDED\|인수인계 문서를 확인해" -- .agents CLAUDE.md AGENTS.md docs/collaboration-guide.md`로 대조)
- [ ] §5 위험별 완화안이 실제 규칙 문구로 옮길 수 있는 수준임

### 7.2 수용 기준 (규칙 수정 커밋이 만족해야 할 조건)

1. 검토자가 §6 Q1~Q7에 답하고, §7.1 전 항목이 `통과`이거나 `수정 필요` 지적이 반영됨.
2. 규칙 수정은 이 명세서와 **별도 커밋**으로 하며, 수정 후 다른 모델(또는 Q2 판정에 따른 별도 스레드)이 diff를 리뷰함(§2.1-5).
3. `.agents/skills/`와 `.claude/skills/`가 동일함(`diff -r` 또는 `Sync-Skills.ps1 -Check` 결과 기록).
4. Claude 외 모델의 기존 경로(큐·`HANDOVER_NEEDED`·`SPEC_NEEDED`·`인수인계 문서를 확인해`) 문구가 의미 변경 없이 남음.
5. 신규·변경 문서는 한국어 개조식(사용자 문서) 또는 기존 영문 규격(`.agents/**` 영문 본문)을 따름.
6. 프로젝트 지침(claude.ai 설정) 교체는 사용자가 직접 하며, 교체 여부를 `docs/progress.md`에 기록함.
7. 규칙 수정 완료 후 이 문서는 `docs/archive/`로 이동하고, `docs/progress.md` 등 이 문서를 가리키는 상대 링크도 함께 갱신함.

## 8. 검토 결과 (Gemini 4 Carbon `High`, 2026-12-09)

- **종합 판정**: 조건부 승인, 반려 0건. 아래 Q1~Q7 판정과 필수 수정 6건을 반영해 규칙·스킬을 수정함.

### 8.1 Q1~Q7 판정

| 질문 | 판정 | 규칙 반영 내용 |
| :---: | :--- | :--- |
| Q1 | 등록이 아니라 **착수 차단** | 원격 `docs/handoff.md` 활성 Run의 허용 파일과 겹치면 클라우드 직접 요청 스레드는 수정하지 않고 중단·보고함. 예외: 원격 `collab/<run_id>` 브랜치가 push된 그 Run의 Step을 수행할 때. 로컬 활성 Run·미push 커밋이 있는 파일과 겹치는 스레드는 로컬 `main` push가 먼저임 |
| Q2 | **제한적 인정** | §2.1-4·§2.1-5 일반 직접 요청은 구현 스레드 대화를 공유하지 않고 PR diff·명세만 받는 별도 신규 Opus `High` 리뷰 스레드를 독립 리뷰로 인정함(같은 스레드 셀프 리뷰 불인정). 다중 모델 Run 통합 리뷰와 금전/원장 수식·인증/탈퇴/RLS의 설계+구현 동시 변경은 교차 모델(Gemini 4 Carbon / GPT Codex) 리뷰 유지·권장 |
| Q3 | **필수로 격상** | 돈·원장·포인트 수식, `sql/**`·RLS·`SECURITY DEFINER` RPC 변경 PR은 별도 Opus 리뷰 스레드(또는 로컬 DB 게이트 리뷰) 필수. 단순 표시 문구 수정은 제외 |
| Q4 | **메타데이터 읽기만 허용** | `list_tables`·`get_advisors`·로그 조회 등만 허용. `apply_migration`·`deploy_edge_function`·시크릿/브랜치 변경 도구 전면 금지. `execute_sql`은 사용자가 명시한 진단 요청일 때 PII 제외 단일 읽기 `SELECT`만, DDL/DML 절대 금지 |
| Q5 | 조건부 | `src-tauri/**` 미변경 PR은 생략. 변경 PR은 클라우드에서 `cargo check`·`cargo test`를 시도하고 Linux 시스템 헤더 부족으로 실패하면 `skipped` 기록. `#[cfg(windows)]`·`windows-registry` 검증을 위해 병합·배포 전 사용자 Windows PC 통과 필수 |
| Q6 | **허용(명령 고정)** | `rm -rf .claude/skills && mkdir -p .claude/skills && cp -R .agents/skills/. .claude/skills/ && diff -qr .agents/skills .claude/skills` (출력 0줄 확인). `cp -r` 중첩 폴더(`.claude/skills/skills`) 방지 |
| Q7 | 적절 | 11줄 보완안으로 확정(§8.3) |

### 8.2 필수 수정 6건과 반영 위치

| # | 수정 내용 | 반영 위치 |
| :---: | :--- | :--- |
| 1 | 병렬 클라우드 PR 간 `docs/progress.md`·`changelog.md` 상단 충돌은 나중에 병합되는 PR이 base를 병합해 해결함. 로컬 미push `main`은 클라우드에서 보이지 않음 | `collaboration.md` §5, `chronoledger-docs-closeout` §1 |
| 2 | PR 리뷰 상세 결과의 단일 정본은 GitHub PR 코멘트. `docs/progress.md`에는 `(PR #N, 리뷰: ...)`만 병기 | `collaboration.md` §5, `chronoledger-reviewer`, `chronoledger-docs-closeout` §1 |
| 3 | Sonnet 중단·push 후 재배정 요청에 인계 4요소(완료·남은 작업·결정/가정·검증 상태) 필수 | `collaboration.md` §1·§5, `chronoledger-maker`, `handoff` §3 |
| 4 | 클라우드 `next build`는 더미 공개 변수와 `PUBLIC_CATALOG_ALLOW_EMPTY=1`(클라우드·CI 한정, 운영·릴리스 빌드 금지) | `collaboration.md` §5 |
| 5 | Docker 판정은 환경 기준 분기: 클라우드 Linux 컨테이너(Docker Desktop 미설치) = Docker 없음(`LOCAL_DB_DEFERRED`), 로컬 데스크톱 PC에서 Server 미응답 = 즉시 중단 후 Docker Desktop 실행 요청. `sql/**` 변경 클라우드 PR은 로컬 2경로·`TESTS.sql` 통과 전 `main` 병합 금지 | `chronoledger-sql-migration` §4, `handoff` §2, `collaboration.md` §5 |
| 6 | 주간 문서 감사는 로컬 우선, 클라우드 실행 시 미push 유실 방지를 위해 PR 제출. 이 문서를 `docs/archive/`로 옮길 때 `docs/progress.md`의 상대 링크도 함께 갱신 | `chronoledger-weekly-doc-audit`, §7.2-7 |

### 8.3 확정 P5 프로젝트 지침 (11줄, 저장소 밖 — 사용자가 프로젝트 설정에 직접 붙여 넣음)

```text
# ChronoLedger — Claude 프로젝트 스레드 지침
- 기준: 저장소 CLAUDE.md와 .agents/rules/*.md. 이 지침과 다르면 저장소 규칙을 따름.
- 답·문서·도구 산출 문구는 한국어 개조식(~함, ~임). ~습니다·~입니다 금지.
- 직접 요청 스레드: 첫 줄 "역할 확인: <모델 (레벨)> — 범위 안|밖 (<근거>)". 큐(docs/handoff.md) 비등록(활성 Run 허용 파일과 겹치면 중단·보고), 완료 시 docs/progress.md 한 줄(PR 번호 병기).
- Opus 조건(돈·원장·포인트·RLS/SQL/RPC, 비동기 동시성·브라우저 라이프사이클, 3+모듈 재구성·설계 결정, 통합 리뷰): 코디네이터가 Opus 스레드로 배정. Sonnet이 도중 발견 시 브랜치 커밋·push 후 인계 요약(완료·남은 작업·가정·검증)과 함께 코디네이터에 Opus 재배정 요청.
- 설계 결정+구현 동시 요청은 설계 결정 커밋과 구현 커밋을 분리함(§2.1-5).
- PR 독립 리뷰 필수: ① 범위 밖 강행 ② 설계+구현 동시 ③ 돈·원장·포인트 수식 및 sql/·RLS·RPC 변경 PR은 코디네이터가 새 컨텍스트의 별도 Opus 리뷰 스레드를 배정하고 GitHub PR 코멘트에 결과를 남김.
- 다중 모델 Run(Gemini·Codex·Copilot 1 Step 이상 참여)만 docs/handoff.md 큐 사용.
- 클라우드 검증: tsc --noEmit, npm run lint, npx vitest run, 더미 공개 변수 + PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build(클라우드·CI 한정).
- 클라우드 금지: release.bat 배포, 운영 DB·Edge Function 적용, Supabase MCP 상태 변경(apply_migration·deploy_edge_function·쓰기 execute_sql 전면 금지), 로컬 Supabase(→ LOCAL_DB_DEFERRED 표기, 로컬 통과 전 main 병합 금지), Windows Tauri 실기기/cfg(windows) 최종 검증.
- main 반영 배포 대상 변경은 PR 보고에 "🚀 배포 필요(웹·데스크톱)"와 바뀐 영역만 고지.
```
