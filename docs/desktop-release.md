# 배포·데스크톱 릴리스 절차 (desktop-release.md)

운영 웹(`release` 브랜치)과 Windows Tauri 앱의 서명 릴리스·자동 업데이트 운영 절차임. 웹 배포 거름망 결정은 [`r132-web-release-branch-spec.md`](archive/specs/r132-web-release-branch-spec.md) 참조. 결정 근거는 [`r110-desktop-auto-update-spec.md`](archive/specs/r110-desktop-auto-update-spec.md) 참조.

## 1. 구성 요약

- 업데이트 endpoint: `https://github.com/Greentea0313/ChronoLedger/releases/latest/download/latest.json` (공개 저장소 전제).
- 서명 공개 키: `src-tauri/tauri.conf.json` `plugins.updater.pubkey`. 개인 키·암호는 저장소에 두지 않음.
- GitHub Secrets 5개(**Settings → Secrets and variables → Actions → Repository secrets**, Codespaces secrets는 Actions에서 읽히지 않음): `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- 번들은 NSIS 단일. GitHub Release는 데스크톱 전용으로만 사용함(다른 Release를 만들면 `latest`가 바뀜).

### 1.1 배포가 필요한 변경 (판정 기준)

- `main` push는 Cloudflare Pages **Preview**(`main.<Pages 프로젝트>.pages.dev`)만 만듦. 운영 웹은 Production branch인 `release`가 갱신될 때 배포됨(R132).
- 설치본은 웹 빌드 결과(`frontendDist: ../out`)를 그대로 담으므로, 운영 웹과 데스크톱 모두 릴리스(§2)를 해야 사용자에게 변경이 보임.

- **배포 필요**: 빌드 결과나 Rust 앱을 바꾸는 변경
  - `src/**`(테스트 파일 `*.test.*`만 바뀐 경우 제외), `public/**`, `src-tauri/**`
  - `next.config.mjs`, `tailwind.config.ts`, `postcss.config.*`, `scripts/inject-csp.mjs`
  - `package.json`·`package-lock.json`의 런타임 의존성 변경
- **배포 불필요**: `docs/**`, `artifacts/**`, `.agents/**`·`.claude/**`·`AGENTS.md`·`CLAUDE.md`, `sql/**`(운영 DB 적용만 필요), `supabase/functions/**`(Edge Function 재배포만 필요), `scripts/ops/**`·`scripts/collaboration/**`, `.github/workflows/**`, 테스트 파일만 바뀐 경우
- **아직 릴리스하지 않은 변경 확인**: 마지막 데스크톱 태그 이후 위 경로가 바뀌었는지 봄.

  ```powershell
  git diff --name-only (git describe --tags --abbrev=0 --match "desktop-v*") HEAD -- src public src-tauri next.config.mjs tailwind.config.ts scripts/inject-csp.mjs package.json package-lock.json
  ```

- **알림 규칙**: 배포가 필요한 변경을 커밋한 작업자는 최종 보고에 `🚀 배포 필요(웹·데스크톱)`와 이유(바뀐 영역)만 적음. 버전·절차는 적지 않음 — 사용자가 루트의 `release.bat`(`scripts/release-desktop.ps1`)으로 웹·데스크톱을 함께 배포함. 여러 커밋이 쌓여도 배포는 한 번이면 됨. SQL·Edge Function만 바뀐 단계는 기존처럼 운영 적용·재배포만 안내함.

### 1.2 버전 올림 기준 (R177, 2026-12-31 결정 · 2027-01-02 좁힘)

`release.bat`에 넣을 번호는 이번 배포로 **일반 이용자에게 새 화면이 생기는지**로 정함. `0.9.0` 다음 배포부터 적용함. 상세·헷갈리는 경우: [`r177-release-notes-and-versioning-spec.md`](r177-release-notes-and-versioning-spec.md) §3.

- **가운데 자리**(0.9.3 → 0.10.0): 하나라도 해당하면 올리고 끝자리는 0으로 되돌림
  - 주 메뉴(홈·소비·게임·캐릭터)에 새 화면이 생기거나 그 화면 맨 위에 새 탭이 생김
  - 이용자가 꼭 해야 할 일이 있음(재설치·다시 로그인·동의나 확인이 필요한 개인정보 안내 변경)
- **끝자리**(0.9.0 → 0.9.1): 나머지 전부. 새 버튼·창·설정, 달라진 점, 오류 수정, 관리자 화면이나 내부 구조만 바뀜
- **첫 자리**: 사용자가 직접 선언할 때만 올림
- 베타 기능은 졸업하는 배포에서 셈. 여러 변경을 함께 배포하면 가장 높은 자리 하나만 올림
- `release.bat`이 `src/lib/release-notes.json`의 이번에 나갈 항목으로 번호를 제안함(`"newScreen": true`인 `new` 또는 `notice`가 있으면 가운데 자리, 아니면 끝자리). 엔터면 제안대로, 직접 입력도 가능
- 새 소식 점은 번호와 별개임. 끝자리 배포도 `new`·`changed`가 있으면 켜짐

## 2. 새 버전 릴리스 (웹·데스크톱 함께)

1. 운영 DB 마이그레이션·확인 쿼리가 있으면 먼저 적용하고, Edge Function 변경이 있으면 재배포함.
2. 루트 `release.bat`을 실행함. 먼저 베타 기능 전체 목록(준비 여부 표시)을 보여주고 이번에 알파로 포함할 기능을 매번 확인받음(§2.3, 베타 기능이 없으면 질문 없음). 이어서 이번에 나갈 새 소식과 제안 번호(§1.2)를 보여 주고 번호를 확인받음. 번호 확인 전에는 파일을 바꾸지 않음. 아래 2~5단계를 스크립트가 순서대로 처리함(`release.bat -DryRun`으로 미리 확인, `release.bat X.Y.Z`로 번호 질문 생략). 나간 새 소식을 `releases`로 옮기고 `package.json`·`package-lock.json`·`src-tauri/Cargo.toml`·`Cargo.lock` 버전을 올려 커밋함(`tauri.conf.json`은 `package.json`을 참조).
3. `main`을 push함(Preview 빌드).
4. `git push origin main:release`로 `release`를 fast-forward함(운영 웹 배포). 거부되면 태그를 만들지 않고 멈춤(R132-B).
5. 그 커밋에 태그 `desktop-vX.Y.Z`를 붙여 push함. 태그·`package.json`·`Cargo.toml` 버전이 다르면 워크플로가 빌드 전에 실패함.
   - 태그 생성·push가 실패하거나 Ctrl+C로 끊기면 이번 실행이 만든 로컬 태그를 지워 같은 버전으로 재시도할 수 있게 함. push 실패 후에도 원격에 태그가 남았으면 삭제 여부를 y/N(기본 N)으로 묻고, 비대화형이면 삭제 명령만 안내함. `main`·`release` push와 이전 태그·커밋은 되돌리지 않음(force 금지). 원격 태그를 지워도 이미 시작된 Actions 빌드는 취소되지 않음.
6. Actions 성공 후 Release에 새 소식 본문(`scripts/release-notes.mjs body`)과 NSIS 설치본·`.sig`·`latest.json`이 있는지, Cloudflare Pages Production 배포가 `release` 커밋으로 끝났는지 확인함.

### 2.1 `release` 브랜치 규칙 (R132)

- `release`는 `main`의 fast-forward로만 갱신함. `release`에 직접 커밋하거나 `--force`로 push하지 않음. 급한 수정도 `main`에 먼저 커밋한 뒤 보냄.
- 데스크톱 릴리스 없이 웹만 내보낼 때는 `git push origin main:release`만 실행함.
- CI는 `main`·PR에서만 돌고 `release`에는 추가하지 않음(이미 `main`에서 통과한 커밋만 올라감).

### 2.2 Preview 환경 (R132)

- Cloudflare Pages Settings → Environment variables의 **Preview** 탭에도 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY`·`NEXT_PUBLIC_VAPID_PUBLIC_KEY`·`NEXT_PUBLIC_SITE_URL`(운영 주소 그대로)을 넣음. 공개 게임 페이지가 빌드 중 Supabase를 조회하므로 Supabase 값이 없으면 Preview 빌드가 실패함.
- Preview도 운영 Supabase를 씀. Preview에서 로그인하면 실제 데이터가 바뀜.
- Preview에서 Google 로그인을 쓰려면 Supabase Authentication → URL Configuration → Redirect URLs에 `https://main.<Pages 프로젝트>.pages.dev/**`를 추가함. 없으면 로그인 후 운영 주소로 돌아감.

### 2.3 알파·베타 채널 (R149)

- 운영(`release`) = 알파, Preview(`main`·PR 브랜치) = 관리자 전용 베타. 명세: [`r149-alpha-beta-channel-spec.md`](r149-alpha-beta-channel-spec.md).
- Environment variables에 `NEXT_PUBLIC_APP_CHANNEL`을 둠: **Production** 탭 `alpha`, **Preview** 탭 `beta`. 미설정·그 밖의 값은 알파로 빌드됨(CI·데스크톱 태그 빌드 포함).
- Settings → General → Access policy로 Preview 배포 전체를 Cloudflare Access(관리자 이메일만 허용)로 막음. 운영 주소는 영향 없음.
- 베타는 서비스 워커를 등록하지 않고(기존 등록 해지), 게스트·회원가입·기기 웹 푸시 등록을 숨김. 비관리자는 로그인 직후 로그아웃되어 `/auth?betaDenied=1`로 이동함.
- Google 로그인은 `main.<Pages 프로젝트>.pages.dev`만 지원함(위 Redirect URL). 다른 PR Preview는 이메일 로그인으로 확인함.
- 베타 전용 기능은 `useBetaFeatures()`(`src/lib/use-beta-features.ts`)로 감싸 `main`에 병합하고, 졸업은 아래 레지스트리 값으로 함(분기 코드는 나중에 정리). 베타 기능은 `<BetaFeatureGate>`로만 감쌈. 베타 빌드에서는 항상 켜지고, 운영 빌드(웹·데스크톱)에서는 관리자가 설정 → 개인 탭 「베타 기능 미리보기」를 켠 기기에서만 켜짐(기본 꺼짐, 상단 `BETA 미리보기`, R149 D8·D9). 운영 주소에서 보려면 `release.bat` 배포가 필요하고, 배포 전 확인은 베타 주소에서 함. 베타용 SQL은 알파와 호환되는 추가형만 운영 DB에 먼저 적용함.
- **졸업(R149 D10)**: 베타 기능은 `src/lib/beta-features.json`에 등록하고 `<BetaFeatureGate feature="<ID>">`로 감쌈. 기능 PR은 `ready: false`로 넣고, 알파로 내보낼 준비가 되면 `ready: true`로 바꿈. `ready`는 기본 선택값만 정함(준비됨·이전 배포에서 보류하지 않은 기능만 기본 포함, `ready: false`는 기본 제외). `release.bat`이 베타 기능 전체를 준비 여부와 함께 보여주고 번호로 포함·제외를 바꾸게 한 뒤 `y` 확인하면 선택한 기능(`ready` 무관)의 `status`를 `alpha`로 바꿔 tsc·lint·Vitest 통과 후 커밋한 뒤 배포를 이어 감. 되돌릴 때는 `beta`로 바꿔 다시 배포함. 기능이 SQL에 의존하면(`sql` 항목) 운영 DB 적용을 먼저 확인함.

### 2.4 첫 설정 (사용자, 1회)

1. `git push origin main:release`로 `release` 브랜치를 만듦.
2. Cloudflare Pages → Settings → Builds & deployments → Branch control에서 Production branch를 `release`로 바꿈.
3. Preview 환경 변수(§2.2)를 확인함.
4. `main`에 push해 Preview URL이 생기고 운영 주소는 그대로인지 확인함. 2단계 전까지는 `main` push가 운영에 배포됨.

## 3. 첫 설치 (0.1.0 → 0.2.0 전환)

- 0.1.0 설치본에는 updater가 없어 자동 갱신되지 않음. 기존 설치본을 제거한 뒤 0.2.0 NSIS 설치본을 한 번 수동 설치함(MSI와 NSIS 혼용 금지).
- SmartScreen 경고(코드 서명 인증서 미도입)가 뜨면 "추가 정보 → 실행"을 선택함.

## 4. 업데이트 동작 확인

- 버전을 올린 새 릴리스(예: 0.2.1)를 배포하고 0.2.0 앱을 재시작함 → 상단 배너 → `[지금 업데이트]` → 자동 재시작 후 새 버전 확인(Windows "앱 및 기능"의 버전).
- 오프라인으로 시작해도 배너·오류 없이 사용 가능해야 함.

## 5. 서명 키 관리

- 개인 키 파일과 암호를 저장소 밖 1곳 이상(비밀번호 관리자 등)에 백업함.
- **분실**: 기존 설치본은 새 업데이트를 검증하지 못함. 새 키로 만든 설치본을 사용자가 한 번 수동 설치해야 함.
- **유출 의심**: Secrets를 즉시 삭제하고, 옛 키로 서명한 "새 공개 키를 담은" 마지막 릴리스를 낸 뒤 새 키로 전환함. 옛 키가 이미 악용됐다면 수동 재설치함.

## 6. 아이콘 교체

- 1024px 정사각 PNG로 `npx tauri icon <원본.png>`을 실행해 `src-tauri/icons/`를 재생성함. Windows 전용이므로 `android/`·`ios/`·`64x64.png`는 지움. 둥근 모서리는 원본 알파로 표현함.
- 새 아이콘은 새 버전 릴리스로 배포함(기존 설치본은 자동 업데이트). 바로가기·작업표시줄에 이전 아이콘이 남으면 탐색기를 재시작함.

## 7. 주의

- 저장소를 비공개로 바꾸면 endpoint URL이 404가 되므로 별도 호스팅으로 옮기는 후속 작업이 필요함.
- 서명 포함 빌드와 `0.2.0` → `0.2.1` 자동 업데이트 동작은 2026-11-26 실기기에서 확인됨.
