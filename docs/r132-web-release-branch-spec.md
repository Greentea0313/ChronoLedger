# R132 웹 배포 거름망(Cloudflare Pages `release` 브랜치) 명세

> 작성: Claude Opus (`High`), Chief Architect Fallback 1, 2026-12-05. `📐 SPEC_NEEDED`(`R132` 웹 배포 거름망) 산출물임. 결정·규칙·인수 기준만 담으며 `src/**`·`scripts/**`·`.github/**`는 수정하지 않음. 스크립트 변경은 §4 후속 Run(`R132-B`)에서 함.
> 요구사항 접수 기록은 [`docs/handoff.md`](handoff.md) 「`R132` 요구사항 접수 기록」, 기존 절차는 [`docs/desktop-release.md`](desktop-release.md)임.

## 0. 배경

- 지금은 `main` push가 곧바로 Cloudflare Pages 운영 웹에 배포됨. 웹 홍보를 시작해 운영 반영 시점을 통제할 필요가 생김.
- 데스크톱 설치본은 태그 `desktop-vX.Y.Z` push로만 나가므로 이미 통제됨. 웹만 `main`과 묶여 있음.

## 1. 사용자 확정 결정

| # | 결정 | 근거 |
| :-: | :--- | :--- |
| U1 | Cloudflare Pages **Production branch를 `release`로 바꿈**(자동 배포 유지). `main` push는 Preview 빌드만 만듦 | 접수 시 사용자 합의. 자동 배포 끄기·GitHub Actions 승인 게이트는 채택하지 않음 |
| U2 | **운영 배포는 `release.bat`가 웹·데스크톱을 함께 처리함**: `main` push → `git push origin main:release`(fast-forward) → 태그 push 순서(2026-12-05 질문 카드) | 웹과 데스크톱이 같은 커밋·같은 시점에 나가게 함 |
| U3 | 작업 모델의 최종 보고 고지는 **`🚀 배포 필요(웹·데스크톱)` 하나로 합침**(2026-12-05 질문 카드). 바뀐 영역만 적고 버전·절차는 적지 않음 | 웹에 반영되는 변경(`src/**`·`public/**` 등)은 거의 항상 설치본에도 들어감 |

## 2. 설계 결정 (Chief Architect)

| ID | 결정 | 근거·기각한 대안 |
| :-- | :--- | :--- |
| D1 | **문구 전면 교체**: `main` push = Preview(검증용), `release` 갱신 = 운영 웹 배포, `desktop-v*` 태그 = 데스크톱 배포. `CLAUDE.md`·`AGENTS.md`·`docs/desktop-release.md`·`docs/architecture.md`·문서 마감/handoff 스킬의 "`main` push는 웹에 배포" 문구를 이 기준으로 바꿈 | 이후 모델이 "push했으니 운영에 나감"으로 잘못 보고하는 것을 막음 |
| D2 | **배포 순서 규칙**: ① 운영 DB 마이그레이션·확인 쿼리(있을 때) ② `send-notifications` 등 Edge Function 재배포(있을 때) ③ `release.bat`(= `main` push → `main:release` → 태그). DB가 앞서야 새 화면이 새 열·RPC를 찾음 | 기존 §2 "DB 먼저" 원칙을 웹에도 적용 |
| D3 | **`release`는 `main`의 fast-forward로만 갱신함**. `release`에 직접 커밋·`--force` push 금지. 급한 수정도 `main`에 먼저 커밋한 뒤 `release`로 보냄. 데스크톱 릴리스 없이 웹만 내보낼 때는 `git push origin main:release`를 직접 실행함 | 두 브랜치가 갈라지면 어느 코드가 운영인지 알 수 없게 됨 |
| D4 | **고지 판정 기준**: `docs/desktop-release.md` §1.1의 "릴리스 필요" 경로(`src/**` 테스트만 제외, `public/**`, `src-tauri/**`, 빌드 설정, 런타임 의존성)를 그대로 쓰고 문구만 `🚀 배포 필요(웹·데스크톱)`로 바꿈. `docs/**`·`sql/**`·`supabase/functions/**`·`scripts/ops/**`·워크플로·테스트만 바뀐 단계는 고지하지 않음(SQL·Edge Function은 기존처럼 운영 적용 안내) | U3 |
| D5 | **CI 트리거에 `release`를 추가하지 않음**. `release`는 `main`에서 CI를 이미 통과한 커밋으로만 fast-forward되므로 같은 검사를 반복할 이유가 없음 | 접수 기록 ④ 판단. 빌드 실패 위험은 Cloudflare Production 빌드가 다시 막아 줌 |
| D6 | **Preview 환경 변수**: Cloudflare Pages는 Production·Preview 변수를 따로 가짐. Preview에도 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY`·`NEXT_PUBLIC_VAPID_PUBLIC_KEY`·`NEXT_PUBLIC_SITE_URL`(운영 주소 그대로)을 넣어야 함. `R116` 공개 게임 페이지가 빌드 중 Supabase를 조회하므로 Preview에 Supabase 값이 없으면 빌드가 실패함. `SITE_URL`을 운영 주소로 두면 Preview 페이지의 canonical이 운영을 가리켜 검색 중복이 생기지 않음 | 접수 기록 ⑤ |
| D7 | **Preview는 운영 DB를 씀**(별도 DB 없음). Preview에서 로그인해 시험하면 실제 데이터가 바뀜. Google 로그인을 Preview에서 쓰려면 Supabase Auth Redirect URLs에 `https://main.<Pages 프로젝트>.pages.dev/**`를 추가해야 하고, 추가하지 않으면 로그인 후 운영 주소로 돌아감 | 단일 Supabase 프로젝트 운영 구조 유지 |

## 3. 사용자 수행 단계 (Cloudflare·Supabase 계정 설정, 모델이 대신하지 않음)

1. `main`에서 `release` 브랜치를 만들어 push함: `git push origin main:release`
2. Cloudflare Pages → 프로젝트 → **Settings → Builds & deployments → Branch control**에서 **Production branch를 `release`로 변경**함. Preview 배포는 "All non-Production branches"(또는 `main`만 포함)로 둠.
3. Pages → **Settings → Environment variables**의 **Preview** 탭에 D6의 4개 변수가 있는지 확인하고, 없으면 Production 값과 같게 넣음.
4. (Preview에서 로그인 시험을 할 때만) Supabase → Authentication → URL Configuration → Redirect URLs에 `https://main.<Pages 프로젝트>.pages.dev/**` 추가.
5. 이후 `main`에 push해 Preview URL(`main.<Pages 프로젝트>.pages.dev`)이 생기고 운영 주소는 그대로인지 확인함.

- 1~2단계를 마치기 전까지는 `main` push가 지금처럼 운영에 배포됨.
- `R132-B`(§4) 병합 전까지는 `release.bat` 실행 후 `git push origin main:release`를 직접 한 번 더 실행해야 운영 웹이 갱신됨.

## 4. 후속 Run `R132-B` — `release.bat` 배포 흐름 (Orchestrator가 등록)

- **허용 파일**: `scripts/release-desktop.ps1`(`release.bat`는 수정 불필요), 루트 운영 문서.
- **수용 기준**:
  1. `git push origin main` 성공 뒤 `git push origin main:release`를 실행함. fast-forward가 거부되면(분기·원격 앞섬) 태그를 만들지 않고 원인 안내와 함께 실패로 끝냄. `--force` 사용 금지.
  2. 순서는 `main` push → `main:release` push → 태그 생성·push. `release` push가 실패하면 데스크톱 태그도 나가지 않음.
  3. `-DryRun`이 세 push를 모두 "would push"로 안내하고 아무것도 push하지 않음.
  4. 완료 메시지에 운영 웹(`release`)과 데스크톱 태그가 모두 나갔음을 표시함.
  5. 기존 동작(버전 형식 검사, 깨끗한 작업 트리·`main` 확인, 버전 파일 4개 갱신·커밋) 불변.
  6. 검증: `-DryRun` 출력 확인, PowerShell 구문 확인(`[System.Management.Automation.Language.Parser]::ParseFile`), 변경 diff 리뷰. 실제 push 시험은 하지 않음.
- **모델 권고**: Maker Gemini 4 Hydrogen (`Medium`) *(Fallback 1: Claude Sonnet `Medium`)* — 금액·DB와 무관한 배포 스크립트임. Reviewer Claude Opus (`High`) *(Fallback 1: GPT Codex)* — 배포 경로 안전성 확인.

## 5. 인수 기준 (`R132` 규칙·문서, 이 단계)

| # | 기준 |
| :-: | :--- |
| 132-1 | `CLAUDE.md`·`AGENTS.md`·`docs/desktop-release.md`·`docs/architecture.md`·`chronoledger-docs-closeout`·`handoff` 스킬에 "`main` push = 운영 웹 배포" 문구가 남지 않고 D1 기준으로 바뀜 |
| 132-2 | 고지 문구가 `🚀 배포 필요(웹·데스크톱)`로 통일되고 판정 기준(D4)이 `docs/desktop-release.md` §1.1에 있음 |
| 132-3 | `docs/desktop-release.md`에 배포 순서(D2)·`release` fast-forward 규칙(D3)·Preview 변수(D6)·Preview 로그인(D7)·사용자 설정 단계(§3)가 있음 |
| 132-4 | `docs/known-pitfalls.md`에 Preview 빌드 실패(변수 누락)·Preview 로그인 리디렉션·`release` 미갱신으로 운영 미반영 3가지 함정이 있음 |
| 132-5 | 스킬 원본(`.agents/skills`)과 사본(`.claude/skills`)이 일치함(`Sync-Skills.ps1 -Check`) |
