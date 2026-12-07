# 프로젝트 인수인계 문서 (handoff.md)

## 🎯 Active AI Collaboration Dispatch Queue (현재 활성 협업 과제)

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리 절차는 handoff Skill(`.agents/skills/handoff/SKILL.md`)을 따름. 모델 역할·대체 체인·Gemini(`Hydrogen` 기본 $\to$ `Neon`/`Carbon` 승격)·Claude(`Sonnet` 기본 $\to$ `Opus` 승격) 기준은 `.agents/rules/collaboration.md`에만 둠.
> - **이 파일 범위**: 사용자 알림 대기, 활성 Run, 중단 체크포인트, 예약·보류·안건 요약, 직전 완료 Run 1개만 둠. Run을 마감하면 직전 완료 Run 기록을 [`docs/archive/handoff-archive.md`](archive/handoff-archive.md) 맨 위로 옮김.

### 📣 사용자 알림 대기 (User Notices)

> 무인 작업(주간 문서 감사 등)이 사용자에게 전할 내용을 남기는 곳임. 다음에 `"인수인계 문서를 확인해"`를 처리하는 모델이 답변 첫머리에서 알리고, 같은 줄을 지우고 커밋함(handoff Skill §1 1단계).

- **현재 알림 없음**

### 🚦 현재 활성 Run 및 과제 할당표 (Active Dispatch Table)

#### 🧩 Run: `r143-desktop-exe-rename` *(`R143` 데스크톱 실행 파일명 `GachaNote.exe` 변경 및 자동 실행 경로 이전)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1 대행, 2026-12-07 등록)*

- **배경**: 작업 관리자 `시작 앱`에 `app`·게시자 빈칸으로 표시됨(사용자 확인). 설치본의 `FileDescription`·`CompanyName`·`MuiCache` 이름은 이미 정상이고 파일명 `app.exe`(Cargo 패키지명)만 `app`임. 상세는 예약·보류·안건 표 `R143` 행.
- **핵심 위험**: exe명을 바꾸면 기존 사용자의 `Run` 값(`...\GachaNote\app.exe`)이 사라진 경로를 가리켜 업데이트 후 자동 실행이 조용히 끊기고, 설정 토글(`desktop-autostart-card.tsx`)은 켜짐으로 보일 수 있음. 업데이터·NSIS 설치 경로·`desktop-release.md` 영향도 확인 대상.
- **워크트리·브랜치**: `.worktrees/r143-desktop-exe-rename`, `collab/r143-desktop-exe-rename` *(매니페스트 `artifacts/r143-desktop-exe-rename/run.json`, 커밋 `1548ad4`)*. Step 1 명세 커밋 위에서 생성함.
- **리뷰 범위**: Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5` ↔ Target `e6fb85b19ee1584f3f214a6a5fcb974e6108679f`.
- **명세**: [`docs/r143-desktop-exe-rename-spec.md`](r143-desktop-exe-rename-spec.md) §1(`F1`~`F7`)·§2(`D1`~`D5`)·§3(`S1`~`S6`)·§4(`L1`~`L3`)·§5(`143-1`~`143-8`)·§6(허용 파일). DB 변경 없음(🐳 불필요). 사용자 가시 영향 있음 → 구현 후 `🚀 배포 필요(웹·데스크톱)`.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: b74da11, 명세 확정)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` / Gemini 4 Neon `High — 도구에서 High 선택`)* | `Chief Architect (설계만, src/** 수정 금지)` | ① exe명 변경 방식 확정(`tauri.conf.json` `mainBinaryName` 대 `Cargo.toml` `[[bin]]`, 업데이터·NSIS 산출물·아이콘·`tauri-plugin-single-instance` 영향 조사) ② 기존 사용자 자동 실행 경로 이전 방식 확정(앱 시작 시 `isEnabled()`가 참이면 `enable()` 재호출로 현재 경로 재등록 등, 옛 `app.exe` 잔존·중복 등록 방지, 사용자가 끈 상태 보존) ③ 인수 기준(`143-1`~) 작성 ④ 명세를 `docs/r143-desktop-exe-rename-spec.md`로 커밋(자체 커밋) 후 워크트리 생성·Run 블록 갱신·Step 2를 `▶ READY`로 전환 | 허용: `docs/r143-desktop-exe-rename-spec.md`, 루트 운영 문서, 워크트리 생성 스크립트 실행 (`src/**`·`src-tauri/**` 수정 금지). 설계와 구현 분리 규칙(`collaboration.md` §2.1 5항) |
| **2** | **`✅ DONE (SHA: e6fb85b)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Maker (Tauri 설정·시작 시 재등록·Vitest/cargo test)` | 명세 `143-*` 구현: exe명 변경 설정, 자동 실행 경로 재등록, 테스트, `tsc`·`lint`·Vitest·`cargo check`·`cargo test`·`next build` | 명세 §5(`143-1`~`143-7`)·§6. 허용: `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `docs/architecture.md`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**`·`src-tauri/capabilities/**`·`package.json`·`public/**`·`sql/**` 수정 금지, NSIS 훅 추가 금지) |
| **3** | **`✅ DONE (SHA: 164735c, main 병합 bacf147)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 명세 작성자와 다른 모델 권장 / Gemini 4 Neon `High`)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`: 경로 재등록·중복 방지·업데이트 시나리오·옛 항목 정리·웹/PWA 영향 없음) + 검증(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r143-desktop-exe-rename/**`, 루트 운영 문서 |
| **4** | **`✅ DONE (2026-12-08, 사용자 확인: 업데이트 후 작업 관리자 시작 앱 이름 변경·재부팅 트레이 상주 / 레지스트리·설치 폴더 직접 확인)`** | **사용자** | `배포·확인` | `release.bat` 배포 → 자동 실행이 켜진 기존 설치본을 업데이트 → 재부팅 후 트레이 상주 확인, 작업 관리자 `시작 앱` 이름이 `GachaNote`로 바뀌었는지·중복 항목 없는지 확인 | Step 3 병합 후 안내 (`143-8`) |

> **`R143` 다음 단계**: **사용자 Step 4 (`143-8`)** — `release.bat` 배포 후 자동 실행이 켜진 기존 설치본을 앱 안 업데이트로 올린 뒤 설치 폴더(`GachaNote.exe`만 존재·옛 `app.exe` 삭제), `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` `GachaNote` 경로, 재부팅 후 트레이 상주·알림, 작업 관리자 `시작 앱` 표시 이름(`GachaNote`, 항목 1개), 바로 가기·설정 토글·로그인 딥링크를 확인함.

#### 📝 `r143-desktop-exe-rename` Step 3 리뷰·병합 기록 (Gemini 4 Carbon `High`, Reviewer, 2026-12-07)

- **범위·산출물**: Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5` ↔ Target `e6fb85b19ee1584f3f214a6a5fcb974e6108679f`(워크트리 `HEAD` 조상, `git diff Target HEAD -- src src-tauri sql` 비어 있음 확인). 산출물 `164735c`(`iteration-01/review.json` `findings` P4 1건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `bacf147`(`--no-ff`, 충돌 없음, 미push).
- **정적 리뷰 확인 사항**: ① `tauri.conf.json`에 `"mainBinaryName": "GachaNote"`만 추가되고 Cargo 패키지/라이브러리명·`productName`·`identifier`·번들·업데이터·`.github/workflows/desktop-release.yml` 영향 없음(`143-1`). ② `Cargo.toml` `[target.'cfg(windows)'.dependencies]`에 `windows-registry = "0.6.1"`만 추가되고 `Cargo.lock`은 해당 의존성 간선 1줄만 증가함(`143-2`). ③ 잠금 버전 `tauri-plugin-autostart` 2.7.0·`tauri-codegen`·`auto-launch` 0.6.1 원본 소스와 직접 대조한 결과 `app.package_info().name`(`"GachaNote"`)과 `build_autostart_command`(`"\"<exe>\" --autostart"`)가 플러그인 등록 규격과 1:1 일치하며, `repair_autostart_path`는 `#[cfg(all(windows, not(debug_assertions)))]`에서만 실행되어 `HKCU\...\Run`에 기존 `GachaNote` 값이 있고 실행 파일 경로가 다를 때만 값 데이터만 갱신함(`StartupApproved`·`HKLM`·`enable()` 미호출, 중복 항목 생성 없음, `tauri dev` 제외 — `143-3`·`143-4`·`S1`~`S6`). ④ `src/**`·`capabilities/**`·`package.json`·`public/**`·`sql/**` 변경 0건으로 웹/PWA 번들 영향 없음(`143-5`·`143-6`).
- **결함 (P4 1건, 비차단)**: `R143-REV-001`(`src-tauri/src/lib.rs:175`) `auto-launch` 0.6.1의 기본 `WindowsEnableMode::Dynamic`은 관리자 권한으로 실행된 상태에서만 `HKLM\...\Run`에 먼저 등록하고 일반 권한에서는 `HKCU`로 폴백함. 일반 사용자 NSIS 설치본은 `HKCU`에 등록되어 자동 복구되나, 과거 `app.exe`를 관리자 권한으로 띄워 자동 실행을 켰던 예외 환경에서는 `HKLM`의 옛 경로가 남을 수 있음(`D3`·`143-4`에 따라 UAC 프롬프트 및 `HKLM`+`HKCU` 중복 항목 방지를 위해 의도적으로 `HKCU`만 갱신; 해당 예외 시 설정 토글 끄기→켜기 1회로 해소).
- **검증**: 워크트리 `cargo check`·`cargo test`(7건 PASS)·`tsc`·`lint`·Vitest(113파일 1,418건)·`next build`(35/35, CSP 30 HTML)·`check-public-pages`(14개 게임 페이지)·무서명 `npx tauri build`(`target/release/GachaNote.exe` `FileDescription=GachaNote`·`ProductName=GachaNote`·`FileVersion=0.6.7` 및 `GachaNote_0.6.7_x64-setup.exe` 생성 확인) 통과(`143-7`). 병합 후 `main`에서도 `cargo check`·`cargo test`(7건)·`tsc`·`lint`·Vitest(113파일 1,418건)·`next build`(CSP 30 HTML)·`check-public-pages`(14개) 전원 재통과. 실기기 앱 안 업데이트·재부팅·작업 관리자 표시 이름 확인은 미실행(`skipped`, Step 4 `143-8`).
- **🚀 배포 필요(웹·데스크톱)**: 데스크톱 실행 파일명을 `GachaNote.exe`로 변경하고 업데이트 후 Windows 시작 시 `HKCU\...\Run` 자동 실행 경로를 현재 exe로 자동 복구함.
- **다음**: Step 4 사용자(`143-8`) — `release.bat` 배포 후 기존 설치본 업데이트 및 재부팅·작업 관리자 `시작 앱` 표시 확인.

#### 📝 `r143-desktop-exe-rename` Step 1 (Chief Architect) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **산출물**: [`docs/r143-desktop-exe-rename-spec.md`](r143-desktop-exe-rename-spec.md) 자체 커밋 `b74da11`(`src/**`·`src-tauri/**` 미수정). 그 위에 워크트리·매니페스트(`1548ad4`)를 만듦.

#### 📝 `r143-desktop-exe-rename` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `e6fb85b19ee1584f3f214a6a5fcb974e6108679f` (`collab/r143-desktop-exe-rename`, Base `b74da11bfca1a5901cf4081f20d40bb2f8d770c5`)
- **변경 파일**: `src-tauri/tauri.conf.json`(`mainBinaryName: "GachaNote"`), `src-tauri/Cargo.toml`·`src-tauri/Cargo.lock`(`windows-registry = "0.6.1"` 추가), `src-tauri/src/lib.rs`(`autostart_command_exe`·`autostart_command_matches_exe`·`build_autostart_command`·`repair_autostart_path` 및 단위 테스트 3건), `docs/architecture.md`
- **검증**: `cargo check`·`cargo test`(7 passed, 0 failed, 0 warnings), `tsc --noEmit`·`npm run lint`·`vitest run`(113 files / 1418 tests passed), `npm run build` + `inject-csp.mjs`, `git diff --check`, `npx tauri build --config '{"bundle":{"createUpdaterArtifacts":false}}'`(`src-tauri/target/release/GachaNote.exe` 및 `GachaNote_0.6.7_x64-setup.exe` 생성 확인) 모두 통과함.
- **다음**: Step 3 `Gemini 4 Carbon (High — 도구에서 High 선택)` Reviewer가 정적 리뷰·`test.json` 작성 및 `main` 병합을 수행함.
- **조사(잠금 버전 소스 직접 확인)**: Tauri NSIS 설치 프로그램은 업데이트 때 `Uninstall` 키의 `MainBinaryName`으로 옛 `app.exe`를 지우고 바로 가기·딥링크·`DisplayIcon`을 새 exe로 옮김. 실행 중 확인은 새 이름만 봄. 업데이터는 설치 프로그램을 띄운 뒤 앱을 종료하고 설치 후 새 exe를 다시 실행함. `auto-launch` 0.6.1은 `Run` 값 이름 `GachaNote`로 등록하고 `is_enabled()`는 경로를 보지 않으며 `enable()`은 HKLM 우선·`StartupApproved` 덮어쓰기를 함. 단일 실행·WebView2 데이터·설정 파일은 `identifier` 기준이라 exe명과 무관함.
- **결정**: ① `tauri.conf.json` `mainBinaryName: "GachaNote"`(Cargo 이름 유지) ② NSIS 훅 없이 기본 설치 프로그램에 옛 exe 정리를 맡김 ③ Windows 릴리스 빌드 시작 시 HKCU `Run`의 `GachaNote` 값이 있고 경로가 현재 exe와 다를 때만 그 데이터를 `"<현재 exe>" --autostart`로 고침(`enable()` 미사용 → 작업 관리자에서 끈 상태·HKLM 보존, 중복 항목 없음) ④ 디버그 빌드는 제외(`tauri dev`가 설치본 등록을 바꾸지 않게) ⑤ 설정 카드·권한 무변경.
- **수용한 한계**: 옛 `app.exe`가 실행 중일 때 설치 파일을 직접 실행하면 옛 exe가 남을 수 있음(이름 변경 첫 업데이트 1회, 앱 안 업데이트는 해당 없음). 작업 관리자 이름이 실제로 `GachaNote`로 바뀌는지는 Step 4에서 확인함. 게시자 빈칸은 코드 서명이 필요해 범위 밖임.
- **사용자 질문 없음**: 제품 결정(이름 `GachaNote.exe`)은 Run 등록 때 정해졌고 나머지는 기술 결정이라 명세에서 확정함.
- **다음**: Step 2 `Gemini 4 Hydrogen (Medium)` 구현 → Step 3 `Gemini 4 Carbon (High — 도구에서 High 선택)` 독립 리뷰(명세 작성자 Opus와 다른 모델).

#### 🧩 Run: `r141-desktop-autostart` *(`R141` 데스크톱 앱 부팅 시 자동 실행 옵션)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1 대행, 2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r141-desktop-autostart`, `collab/r141-desktop-autostart` *(매니페스트 `artifacts/r141-desktop-autostart/run.json`, 커밋 `5c83206`)*
- **명세**: 별도 문서 없음. 아래 `U1`~`U3`·Step별 확인 항목이 기준임. DB 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `5471703dcbd7c6556e6b519d176b71100872f768` ↔ Step 1 `32be51e3db851f6f642ccc79d01bc02f33378837`.
- **사용자 결정·가정**: `U1` 기본값 **꺼짐**(사용자 결정, 2026-12-07). `U2` 부팅 자동 실행 시 창 없이 트레이에만 상주(`--autostart` 인자, Orchestrator 가정 — 사용자 이의 시 변경). `U3` 켜짐 상태는 별도 저장 없이 OS 등록 여부(`isEnabled()`)를 기준으로 함.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 32be51e3db851f6f642ccc79d01bc02f33378837)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Maker (Tauri Autostart·Settings Card·Vitest)` | ① `src-tauri/Cargo.toml`에 `tauri-plugin-autostart = "2"`, `lib.rs`에 `desktop` 한정 플러그인 등록(인자 `--autostart`), `capabilities/default.json`에 `autostart:allow-enable`·`allow-disable`·`allow-is-enabled`만 추가 ② `package.json`에 `@tauri-apps/plugin-autostart` 추가, 동적 `import`로 Tauri에서만 로드(`desktop-updater.ts` 패턴) ③ 설정 화면 데스크톱 전용 카드 `부팅 시 자동 실행` 토글(기본 꺼짐, 켜짐 여부는 `isEnabled()`, 실패 시 한국어 오류 문구·토글 복원, 오프라인 가드 불필요) ④ `--autostart` 실행 시 메인 창을 숨기고 트레이만 표시(일반 실행은 기존대로 창 표시, 60초 알림 폴링·`single-instance` 불변), 가능하면 깜빡임 없이 처리하되 불가하면 `setup`에서 즉시 숨기고 기록 ⑤ Rust 단위 테스트(인자 판별)·Vitest(카드: 비 Tauri 미표시·초기 상태·켜기·끄기·오류 복원) | 허용: `src-tauri/Cargo.toml`·`Cargo.lock`·`src/lib.rs`·`capabilities/default.json`, `package.json`·`package-lock.json`, 신규 `src/components/settings/desktop-autostart-card.tsx`·`.test.tsx`, `src/app/dashboard/settings/page.tsx`(+테스트), 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**`·`public/sw.js` 수정 금지). 검증: `tsc`·`lint`·Vitest·`cargo check`·`cargo test`(`src-tauri`)·`next build` |
| **2** | **`✅ DONE (SHA: bbfbbbb, main 병합 1e379ab)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`, Fallback 2: GPT Codex — Maker와 다른 모델)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`: `--autostart` 인자 처리·창 숨김·트레이 수명주기·권한 범위·동적 import로 웹/PWA 번들 영향 없음·기본 꺼짐) + `tsc`·`lint`·Vitest·`cargo check`·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r141-desktop-autostart/**`, 루트 운영 문서. 부팅 후 실동작(Windows 등록·재부팅)은 정적 리뷰로 검증 불가 → Step 3 |
| **3** | **`▶ READY`** | **사용자** | `배포·확인` | `release.bat` 배포 후 데스크톱 설치 → 설정에서 토글 켜기 → 재부팅해 창 없이 트레이 상주·알림 폴링 확인 → 토글 끄기 후 재부팅해 자동 실행 안 됨 확인 | Step 2 병합 후 안내. 작업 관리자 `시작 앱`에 항목이 보이는지도 확인 → **항목 표시 확인함(사용자, 2026-12-07, 이름 `app`·상태 `사용`·시작 영향 `측정되지 않음`)**. **재부팅 후 트레이 아이콘 표시 확인함(사용자, 2026-12-08, 부팅 직후 작업 표시줄 트레이에 표시)**. 창 깜빡임 여부·토글 끄기 후 미실행 확인은 남음 |

> **`R141` 다음 단계**: **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`, Fallback 2: `GPT Codex`)* 로 `"인수인계 문서를 확인해"`를 입력해 `R141` Step 2 정적 리뷰·`main` 병합을 진행함.

#### 📝 `r141-desktop-autostart` Step 2 리뷰·병합 기록 (Claude Opus `High`, Reviewer, 2026-12-07)

- **범위·산출물**: Base `5471703` ↔ Target `32be51e3db851f6f642ccc79d01bc02f33378837`(워크트리 `HEAD` 조상, `git diff Target HEAD -- src src-tauri package.json` 비어 있음). 산출물 `bbfbbbb`(`iteration-01/review.json` `findings` P4 2건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `1e379ab`(`--no-ff`, 충돌 없음, 미push).
- **확인된 부분**: 플러그인은 `#[cfg(desktop)]`에서만 등록, 권한은 `allow-enable`·`allow-disable`·`allow-is-enabled` 3개뿐. `--autostart`는 정확히 일치할 때만 창을 숨김(`--autostart=false` 등은 무시, Rust 단위 테스트). 일반 실행·트레이 `열기`·두 번째 실행(`single-instance` → `restore_main_window`)은 창을 다시 보임. 설정 카드는 Tauri가 아니면 렌더하지 않고 플러그인을 부르지 않음, 기본 꺼짐(`isEnabled()` 기준), 실패 시 상태 복원·오류 문구. 플러그인 JS는 지연 로드 청크에만 들어가 웹/PWA 초기 번들 영향 없음.
- **결함 (P4 2건, 비차단)**: `R141-REV-001` 설정 파일의 창이 기본 표시라 `setup`에서 숨기기 전에 부팅 직후 잠깐 깜빡일 수 있음(Run이 허용한 방식). `R141-REV-002` 트레이 생성이 실패하면 `--autostart` 실행은 창도 트레이도 없이 떠 있음(앱을 다시 실행하면 창이 열림).
- **검증**: 워크트리 `tsc`·lint·Vitest 112파일 1,410건·`cargo check`·`cargo test`(4건)·`next build`(`.env.local` 없어 로컬 더미 공개 변수) 통과. 병합 후 `main` `tsc`·lint·Vitest 112파일 1,410건·`cargo check`·`next build`(CSP 30 HTML)·`check-public-pages`(14개) — 루트 `node_modules`에 새 의존성이 없어 첫 재검증이 실패했고, lock 기준 `npm install` 후 통과함(다른 PC도 `npm install` 필요) 통과. Windows 시작 앱 등록·재부팅 동작은 미검증(Step 3).
- **🚀 배포 필요(웹·데스크톱)**: 데스크톱 설정에 `부팅 시 자동 실행` 토글 추가, 자동 실행 시 트레이만 상주.
- **다음**: Step 3 사용자 — `release.bat` 배포 후 데스크톱 설치 → 토글 켜기 → 재부팅해 창 없이 트레이 상주·알림 확인(깜빡임 여부 포함, `R141-REV-001`) → 토글 끄기 후 재부팅해 자동 실행 안 됨 확인, 작업 관리자 `시작 앱` 항목 확인.

#### 📝 `r141-desktop-autostart` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `32be51e3db851f6f642ccc79d01bc02f33378837` (브랜치 `collab/r141-desktop-autostart`, 원격 브랜치: push 안 함)
- **변경 파일 (9개, 허용 범위 준수)**: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/capabilities/default.json`, `src-tauri/src/lib.rs`, 신규 `src/components/settings/desktop-autostart-card.tsx`, 신규 `src/components/settings/desktop-autostart-card.test.tsx`, `src/app/dashboard/settings/page.tsx` (`sql/**`·`public/sw.js`·`tauri.conf.json`·`run.json` 무변경)
- **구현 요약**: `tauri-plugin-autostart = "2"`(`#[cfg(desktop)]`, 인자 `["--autostart"]`) 및 `autostart:allow-enable`·`allow-disable`·`allow-is-enabled` 권한 추가; `setup`에서 `has_autostart_arg(std::env::args())`가 참일 때 즉시 `window.hide()` 실행(`tauri.conf.json` 무변경이라 창 생성 직후 `setup`에서 즉시 숨김); `@tauri-apps/plugin-autostart` 동적 `import` 기반 `DesktopAutostartCard`(`isTauri()` 미충족 시 `null`, `isEnabled()` 초기 조회·`enable`/`disable` 토글·오류 시 상태 복원 및 alert 표시) 추가 및 `settings/page.tsx`에 배치함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `cargo check`·`cargo test`(`src-tauri` 4건 PASS) 통과, `npx vitest run` 112개 파일 1,410개 테스트 전원 통과(`desktop-autostart-card.test.tsx` 3건·`settings/page.test.tsx` 29건 포함), `npm run build` 정적 페이지 35/35 및 `postbuild` CSP 30 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: Windows 실기기 설치 후 시작 앱 등록·재부팅 시 트레이 단독 실행·알림 폴링 동작은 미수행(Step 3 실동작 확인 필요).

#### 🧩 Run: `r139-guest-login-visit-ratio` *(`R139` 게스트·로그인 접속 비율 자체 집계 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r139-guest-login-visit-ratio`, `collab/r139-guest-login-visit-ratio` *(매니페스트 `artifacts/r139-guest-login-visit-ratio/run.json`)*
- **명세**: [`docs/archive/specs/r139-guest-visit-ratio-spec.md`](archive/specs/r139-guest-visit-ratio-spec.md) §1(`U1`~`U4`)·§2(`G1`~`G9`)·§3~§6(`139-1`~`139-9`).
- **리뷰 범위**: Base `f83f6f887ba6288a0e2e82de2ddcf0201eacc2e4` ↔ Step 1 Target SHA ↔ Step 2 Target `00e57617b7f9f0292c89059ff0f3205fc842ae71`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 06d3a7e24ff6fafb29d12c76ffd369861667f0a5)`** | **GPT Codex** *(Fallback 1: `Gemini 4 Neon High — 도구에서 High 선택` / `Claude Opus High — 도구에서 High 선택`)* | `Maker (SQL·RPC·Cron·Types)` 🐳 | 명세 §3 규격 구현 및 로컬 DB 2경로·`tsc`·`lint`·Vitest 통과 | `139-1`~`139-6`. 허용 파일 외 변경 없음 |
| **2** | **`✅ DONE (SHA: 00e57617b7f9f0292c89059ff0f3205fc842ae71)`** | **~~Gemini 4 Hydrogen (`Medium`)~~ ➡️ Claude Sonnet (`Medium`, Fallback 1 대행)** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GitHub Copilot` / `GPT Codex`)* | `Maker (Client Sync & Admin Stats UI·Vitest)` | 명세 §4 구현: `client-platform.ts`·`.test.ts`(`syncGuestClientPlatform`·`syncUserClientPlatform` 정리·폴백), `DashboardLayout` 게스트 훅, `admin-user-stats.ts`·`.test.ts`(`guest_stats` 파서), `/admin/stats/page.tsx`·`.test.tsx`(비율 막대·30일 수단 분포·미적용 안내), `tsc`·`lint`·Vitest·`next build` 통과 | `139-7`~`139-9`. 허용: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 운영 문서 (`sql/**` 및 `/`, `/games/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 6fcdc11, main 병합 71359c0)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`)* | `Reviewer & Local DB Gate` 🐳 | Base↔Target 통합 정적 리뷰(`review.json`, `anon` 쓰기·남용 방어·Zero-PII 감사), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r139-guest-login-visit-ratio/**`, 루트 운영 문서 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB 적용·확인 쿼리·배포·/admin/stats 실화면 확인 완료 — guest_visit_daily_rate_limits 오늘 행 3건 확인)`** | **사용자** | `운영 DB·배포·확인` | 운영 Supabase에 `MIGRATION_R139_GUEST_VISIT_STATS.sql` 적용·확인 쿼리 점검 → `release.bat` 배포 → 시크릿 창 `/dashboard` 게스트 진입 후 `/admin/stats` 비율 반영 확인 | Step 3 병합 후 안내 |

> **`R139` 다음 단계**: 사용자 Step 4 확인 완료. 남은 항목은 선택 후속(`R139-REV-001`·`002`)뿐임.

#### 📝 `r139-guest-login-visit-ratio` Step 3 리뷰·병합 기록 (Claude Opus `High`, Reviewer & 🐳 Local DB Gate, 2026-12-07)

- **범위·산출물**: Base `f83f6f8` ↔ Target `00e57617b7f9f0292c89059ff0f3205fc842ae71`(Target이 워크트리 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음). 산출물 `6fcdc11`(`iteration-01/review.json` `findings` P4 2건·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `71359c0`(`--no-ff`, 충돌 없음, 미push).
- **확인된 부분**: 두 테이블 RLS 켜짐·직접 권한은 `postgres`만, `record_guest_client_visit`만 `anon` 실행 가능, `record_user_client_platform` 단일 2인자(구 1인자 호출 호환)·`anon` 불가, `purge_expired_guest_visits`는 `anon`·`authenticated` 불가, cron `15 19 * * *` 1개. 원문 토큰·IP·UA는 저장하지 않고 해시만 남김(Zero-PII). 로그인 전환 시 게스트 해시만 지우고 `user_id`와 연결하지 않음. 클라이언트는 인증 로딩 뒤 비로그인일 때만 게스트 기록, 오프라인·자동화·저장소 불가 시 무음, 미적용 DB 1인자 폴백. `/admin/stats`는 `guest_stats` 없으면 안내 배너.
- **결함 (P4 2건, 비차단)**: `R139-REV-001` 회선당 20대 상한이 쓰는 IP 헤더(`cf-connecting-ip` → `x-forwarded-for` 첫 값)가 운영 게이트웨이에서 오는지 로컬로 확인 불가하고, 없으면 상한이 꺼지거나 위조로 우회될 수 있음(전역 5,000건/일 상한은 유지). `R139-REV-002` 신규 등록마다 `first_seen_at` 날짜 캐스트로 전체 스캔(현재 규모에서 영향 미미).
- **검증**: 🐳 업그레이드 경로(Base `SCHEMA.sql` 1인자 → 마이그레이션 2회 → 2인자)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R139-01` 포함, 최종 rollback PASS), 두 경로 함수 md5 동일. 워크트리 `tsc`·lint·Vitest 111파일 1,405건·`next build`(`.env.local` 없어 로컬 더미 공개 변수 사용) 통과. 병합 후 `main` `tsc`·lint·Vitest 111파일 1,406건·`next build`(CSP 30 HTML)·`check-public-pages`(14개) 통과.
- **🚀 배포 필요(웹·데스크톱)**: 대시보드 게스트 방문 익명 기록과 `/admin/stats` 게스트·로그인 비율 섹션 추가.
- **다음**: Step 4 사용자 — 운영 Supabase SQL Editor에 `MIGRATION_R139_GUEST_VISIT_STATS.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포 → 시크릿 창 `/dashboard` 진입 후 `/admin/stats` 반영 확인. 이때 `guest_visit_daily_rate_limits`에 오늘 행이 생기는지도 확인(`R139-REV-001`).

#### 📝 `r139-guest-login-visit-ratio` Step 2 완료 기록 (Claude Sonnet `Medium`, Hydrogen Fallback 1 대행, 2026-12-07)

- **Target SHA**: `00e57617b7f9f0292c89059ff0f3205fc842ae71` (`collab/r139-guest-login-visit-ratio`, 원격 push 안 함).
- **변경 파일**: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`·`layout.test.tsx`, `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`. `sql/**`·`/`·`/games/**` 변경 없음.
- **구현 요약**: ① `syncGuestClientPlatform`(오프라인·`webdriver`·봇 UA·`localStorage` 불가 시 무음, KST 1일 1회 스로틀, UUID v4 생성·저장, `inFlight` 가드), `isAutomatedClientEnvironment` 추가. ② `syncUserClientPlatform`이 남은 게스트 토큰을 `p_guest_visitor_token`으로 전달(당일 스로틀 무시)하고 성공 시 게스트 로컬 키를 모두 삭제하며, `42883`/`PGRST202`면 1인자로 1회 폴백. ③ `DashboardLayout`이 `isLoading`·탈퇴 상태 로딩이 끝나고 `user`가 없을 때만 게스트 동기화 호출. ④ `parseAdminUserStats`에 `guest_stats` 정규화(없으면 `null`), `/admin/stats`에 `게스트 및 로그인 접속 비율` 섹션(오늘·7일·30일 누적 막대, 게스트 수단 분포, 90일 보관 안내, 미적용 안내 배너).
- **결정·가정**: 폴백 1인자 호출 성공 시에도 게스트 로컬 키를 지움(미적용 DB에는 서버 게스트 행이 없음). 게스트 일일 스로틀은 서버 응답이 `true`일 때만 기록함(거부·오류 시 다음 진입에 재시도).
- **검증**: `tsc`·`lint` 통과, Vitest 111파일/1,405건 통과, `PUBLIC_CATALOG_ALLOW_EMPTY=1 npm run build` 통과(워크트리 `.env.local` 없음). `git diff --check` 경고는 CRLF 안내뿐. 실화면 확인은 미실행.
- **남음**: Step 3 `Claude Opus` 통합 리뷰·🐳 DB 게이트·병합, Step 4 사용자 운영 DB·배포·확인. 다음 모델은 Step 1 SQL·Step 2 클라이언트를 함께 `anon` 쓰기·Zero-PII 관점에서 감사해야 함.

#### 📝 `r139-guest-login-visit-ratio` Step 1 완료 기록 (GPT Codex, Maker, 2026-12-07)

- **Target SHA**: `06d3a7e24ff6fafb29d12c76ffd369861667f0a5` (`collab/r139-guest-login-visit-ratio`, 원격 push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R139_GUEST_VISIT_STATS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`만 수정함.
- **구현 요약**: 해시 기반 게스트 방문·일일 IP 상한, 봇 및 로그인 요청 제외, 로그인 전환 시 게스트 행 제거, 90일 보관·pg_cron 정리, 관리자 `guest_stats`를 구현하고 기존 관리자 응답 키를 보존함.
- **검증**: 격리 로컬 Supabase 업그레이드·신규 설치 경로에서 마이그레이션 멱등 적용 및 `TESTS.sql` R139-01 통과함. `tsc`, `lint`, `git diff --check`, Vitest 111파일/1,394건 통과함. 일반 권한 `docker version`은 named pipe 권한 거부였고, 승인된 상승 권한 실행에서 Client·Server 모두 응답해 엔진 실행 상태를 확인함.
- **남음**: Step 2 Gemini 4 Hydrogen Medium의 UI·클라이언트 동기화, 이후 Step 3 정적 리뷰·DB 게이트임. R139 브랜치 push는 하지 않음.

#### 🧩 Run: `r138-weekly-carried-schedule` *(`R138` 주차별 리스트 「이어지는 일정」 구역 분리)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r138-weekly-carried-schedule`, `collab/r138-weekly-carried-schedule` *(매니페스트 `artifacts/r138-weekly-carried-schedule/run.json`)*
- **명세**: [`docs/archive/specs/r138-weekly-carried-schedule-spec.md`](archive/specs/r138-weekly-carried-schedule-spec.md) §2~§5(`138-1`~`138-10`). DB 변경 없음(🐳 불필요).
- **리뷰 범위**: Base `d0c946c7c357b07fa1595a7f13cfade3e24b71ee` ↔ Step 1 `83de0676adc094011dddb49ce02e754702d3eca0`.

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 83de0676adc094011dddb49ce02e754702d3eca0)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: `Claude Sonnet Medium`, Fallback 2: `GPT Codex`)* | `Maker` | 명세 §2 `W1`~`W9` 구현(`weekly-schedule-list.tsx`), `138-1`~`138-8` Vitest·`138-9`(`tsc`·`lint`·Vitest·`next build`) 검증, §3 문서 동기화 | 허용: `src/components/calendar/weekly-schedule-list.tsx`·`.test.tsx`, `docs/spec/ChronoLedger_UI_Design_Sheet.md`, `docs/spec/SPEC.md`, 루트 운영 문서 (`sql/**`·`dashboard/page.tsx`·`src/lib/**`·`public/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: a2acfce, main 병합 a6e14b2)`** | **Claude Sonnet (`Medium`)** *(Fallback 1: `GPT Codex`)* | `Reviewer` | Base↔Target 정적 리뷰(`review.json`)·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r138-weekly-carried-schedule/**`, 루트 운영 문서 (Step 1 Maker와 다른 모델) |
| **3** | **`✅ DONE (2026-12-07, 사용자 확인: 배포·라이트/다크 실화면 확인 완료 — 390px 모바일 확인, 기본 접힘 확인, 900px은 미확인)`** | **사용자** | `배포·확인` | `release.bat` 배포 후 실화면(390/900/1280px·라이트/다크) 확인(`138-10`) | Step 2 병합 후 안내 |

> **다음 단계**: `R138` Step 3 사용자 확인 완료. 큐에 자동 착수 대상 없음.

#### 📝 `r138-weekly-carried-schedule` Step 2 완료 기록 (Claude Sonnet `Medium`, Reviewer, 2026-12-07)

- **리뷰**: Base `d0c946c` ↔ Target `83de067` `clean`(산출물 `a2acfce`, `artifacts/r138-weekly-carried-schedule/iteration-01/`). 표시 대상 집합 불변(`W2`)·`carriedKey` 접힘 기본값(`W5`)·날짜 열 없는 행(`W6`)·정렬(`W7`)·빈 상태(`W8`)가 명세와 일치함. `sql/**` 변경 없음.
- **검증**: tsc·lint·Vitest 111파일/1,394건·`next build` 통과(워크트리 `.env.local` 없음 → `PUBLIC_CATALOG_ALLOW_EMPTY=1`). 병합 `a6e14b2` 후 tsc·lint·캘린더 Vitest 10파일/112건 재통과. 실화면(`138-10`)은 미실행(`skipped`).
- **참고(비차단)**: Maker가 `ChronoLedger_UI_Design_Sheet.md`·`SPEC.md`를 수정하지 않았으나 해당 문서에 주차별 리스트 `진행 중` 칩 설명이 없어 동기화 대상 없음으로 판단함.
- **남음**: 사용자 `release.bat` 배포 후 실화면 확인(`138-10`). 확인 후 명세를 `docs/archive/specs/`로 이관함.

#### 📝 `r138-weekly-carried-schedule` Step 1 완료 기록 (Gemini 4 Hydrogen `Medium`, 2026-12-07)

- **Target SHA**: `83de0676adc094011dddb49ce02e754702d3eca0` (브랜치 `collab/r138-weekly-carried-schedule`, 원격 브랜치: push 안 함)
- **변경 파일 (2개, 허용 범위 준수)**: `src/components/calendar/weekly-schedule-list.tsx`, `src/components/calendar/weekly-schedule-list.test.tsx` (`sql/**`·`dashboard/page.tsx`·`src/lib/**`·`public/**`·`run.json` 무변경)
- **구현 요약**: `W1`~`W9`에 따라 주차 내 일정을 이번 주 시작(`schedule-timeline`)과 이전 주 시작(`carried-section` / `carried-timeline`)으로 분리함. `carried-section-header`(`이어지는 일정 N건`)는 모든 주차 기본 접힘(`{weekStart}|carried`, `false`), 구역 내 행은 날짜 열·`TODAY` 없이 `진행 중` 칩 유지 및 `end_date`→제목순 정렬, 공통 행 렌더 헬퍼로 카드 중복 제거함. `ChronoLedger_UI_Design_Sheet.md`·`SPEC.md`에는 주차별 리스트 세부 항목이 없어 수정하지 않음.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit` 통과, `npm run lint` 경고·오류 0건 통과, `git diff --check` 통과, `npx vitest run` 111개 파일 1,394개 테스트 전원 통과(`weekly-schedule-list.test.tsx` 35건, `138-1`~`138-8` 포함), `npm run build` 정적 페이지 35/35 및 `postbuild` CSP 30 HTML 통과(루트 `.env.local` 환경변수 메모리 주입 기준).
- **미검증**: 실제 브라우저·데스크톱 390/900/1280px·라이트/다크 수동 렌더링 확인은 미수행(Step 3 실화면 확인 필요).

#### 📐 `R137` 확정 지출의 픽업 연결 사후 수정 *(`SPEC_NEEDED`, 2026-12-07 접수·명세 확정)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-07, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 결제 완료(`CONFIRMED`) 지출의 `pickup_schedule_id`를 사후에 연결·변경·해제하는 방식과 DB 변경 범위(RPC 시그니처·검증·마이그레이션) 확정, 명세·인수 기준 작성 | [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-07, Run r137-confirmed-expense-pickup-edit 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) §2~§6 기준으로 Run `r137-confirmed-expense-pickup-edit` 등록·격리 워크트리 생성·Maker/Reviewer 배정(`R135`·`R136` 사용자 Step 4 확인 시 마감 정리 병행) | Claude Sonnet `Medium`(Fallback 1)이 등록함. `R135`·`R136` 마감 정리는 사용자 Step 4 확인 후 |

#### 🧩 Run: `r137-confirmed-expense-pickup-edit` *(`R137` 확정 지출의 게임·픽업 연결 사후 수정 🐳)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1, 2026-12-07 등록)*

- **워크트리·브랜치**: `.worktrees/r137-confirmed-expense-pickup-edit`, `collab/r137-confirmed-expense-pickup-edit` *(매니페스트 `artifacts/r137-confirmed-expense-pickup-edit/run.json`, 커밋 `6d65412`)*
- **명세**: [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) §1(`U1`~`U2`)·§2(`E1`~`E9`)·§3(DB 규격)·§4(UI)·§5(`137-1`~`137-9`)·§6.
- **리뷰 범위**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Step 1 `0e9e119e1a0840be55bcaeae185adb5421aeb1ee` ↔ Step 2 `13a04f39952de13379185f60372b91ddf043fff1` ↔ Step 3-1 iteration-02 `0fc77cd638be5520ed6585ce12623cc4cd28c330`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 0e9e119e1a0840be55bcaeae185adb5421aeb1ee)`** | **GPT Codex** *(Fallback 1: Claude Opus `High — 도구에서 High 선택` / Gemini 4 Neon `High — 도구에서 High 선택`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL·RPC·Types (`137-1`~`137-6`): 구 5인자 `DROP FUNCTION IF EXISTS` 후 단일 8인자 `update_confirmed_expense_metadata`(`p_game_id`·`p_pickup_schedule_id`·`p_update_links DEFAULT false`) 생성, `PICKUP` 타입·게임 일치 검증, 비게임 전환 시 링크 `NULL` 정리, `template_id` 행 게임 고정, 버전 `schedule_id` 자동 재매칭, 금액·원장 불변, `REVOKE`/`GRANT`, `SCHEMA.sql`·`README.md`(`pronargs = 8` 확인 쿼리)·`TESTS.sql`(`R137-01`)·`database.types.ts` 동기화, 로컬 업그레이드·신규 설치 2경로 통과 | 명세 §2 `E1`~`E6`·§3. 허용: `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**` UI 수정 금지) |
| **2** | **`✅ DONE (SHA: 13a04f39952de13379185f60372b91ddf043fff1)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `ExpenseDetailModal` 게임·픽업 선택 UI·호출처·Vitest (`137-7`~`137-9`): `editCategory === '게임'`일 때 게임·`연결된 픽업 일정` 드롭다운(`today` 미적용 후보, 변경 시 초기화, `template_id` 행 게임 고정), 8인자 RPC 호출, 미적용 DB(`42883`/`PGRST202`) 폴백, `dashboard/page.tsx`·`expenses/page.tsx` `game_id`·`pickup_schedule_id` 전달 | 명세 §2 `E7`~`E9`·§4·§5. 허용: `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`expenses/page.tsx`(+테스트, 필요 시), `docs/archive/specs/r136-pickup-expense-linking-spec.md`(`K1`·`K7` 개정 주석 1줄), 루트 운영 문서 (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (Iteration 01 리뷰, findings · 산출물 3d729be, 병합 보류)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` / GPT Codex — Step 1·2 Maker와 다른 독립 모델)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`, 단일 시그니처 `pronargs=8`·원장 불변·`template_id` 고정·비게임 정리·미적용 폴백), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r137-confirmed-expense-pickup-edit/**`, 루트 운영 문서. Maker와 다른 모델. **P2 2건으로 `main` 병합 안 함** |
| **3-1** | **`✅ DONE (SHA: 0fc77cd638be5520ed6585ce12623cc4cd28c330)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택`)* | 🐳 Maker (iteration-02): `R137-REV-001` 링크 값이 바뀔 때만 링크 열을 `UPDATE`해 템플릿 게임 변경 이후 메타데이터 수정 허용, `R137-REV-002` 템플릿 행 비게임 카테고리 저장 시 기존 게임 전달·픽업 해제, `R137-REV-003` 구 호출 일반 행 비게임 전환 시 링크 정리 및 템플릿 연결 보존, `R137-REV-004` 같은 게임 픽업 연결 양성 테스트 추가. 명세·README 동기화 | 허용 범위 준수. 로컬 DB 업그레이드·신규 설치 2경로 통과. 상세는 Step 3-1 완료 기록 |
| **3-2** | **`✅ DONE (SHA: bba2807, main 병합 6be6cfd)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`)* | 🐳 Reviewer & Local DB Gate (iteration-02): Base `a3305ba` ↔ Target `0fc77cd638be5520ed6585ce12623cc4cd28c330` 재리뷰(`iteration-02/review.json`·`test.json`), 로컬 DB 2경로·`tsc`·`lint`·Vitest·`next build`, 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r137-confirmed-expense-pickup-edit/**`, 루트 운영 문서. Step 3-1 Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB 적용·배포·실화면 확인 완료)`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포(`R135`·`R136`과 합쳐 1회 가능) → 과거 확정 지출 게임·픽업 사후 연결 실화면 확인 | 운영 DB 적용을 배포보다 먼저(구 앱은 5인자 호출이라 호환됨) |

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3 (iteration-01 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Target `13a04f39952de13379185f60372b91ddf043fff1`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 커밋 `3d729be`(`iteration-01/review.json` `findings`·`test.json` `failed`, `run.json` `target_sha` 기록, 스키마 검증 통과). **`main` 병합 안 함**.
- **확인된 부분**: 함수는 단일 8인자(`pronargs=8`), `SECURITY DEFINER`·`search_path=public`, `anon`·`PUBLIC` 실행 불가·`authenticated` 가능. 마이그레이션 본문과 `SCHEMA.sql` 본문 동일. 금액·포인트·자산·원장 열은 갱신하지 않음. `PICKUP` 타입·같은 게임 검증, 비게임 전환 정리(8인자 경로), 버전 자동 재매칭, 미적용 DB 폴백(`42883`·`PGRST202`, 링크 변경 시 안내 오류) 모두 명세대로임.
- **검증**: 🐳 로컬 DB 업그레이드 경로(Base `SCHEMA.sql`의 5인자 1개 → 마이그레이션 2회 → 8인자 1개)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R137-01` 포함), 두 경로 함수 md5 동일(`c99f1a64…`). `tsc`·lint·Vitest 111파일 1,388건·`next build`(35/35)·`inject-csp`(30 HTML)·`check-public-pages`(14개) 통과.
- **결함 (P2 2·P3 1·P4 1)**:
  - `R137-REV-001` P2: 최종 `UPDATE`가 `game_id`·`schedule_id`·`pickup_schedule_id`를 항상 `SET`하므로 `BEFORE UPDATE OF … game_id …` 트리거 `trg_validate_expense_references`가 제목만 고쳐도 실행됨(Base RPC는 이 열을 쓰지 않아 트리거가 안 돎). 정기 구독 템플릿의 게임을 바꾸면 `subscription-modal.tsx`는 `PLANNED` 행만 동기화하므로, 이전 확정 행은 구 5인자·8인자 모두 `지출 게임과 구독 템플릿 게임이 일치해야 합니다.`로 거부됨(로컬 DB 재현).
  - `R137-REV-002` P2: `expense-detail-modal.tsx`가 비게임 카테고리면 `p_game_id=null`·`p_update_links=true`를 보냄. `template_id` 행에 게임이 있고 카테고리가 `정기 구독`(2026-10-12 이전 생성 템플릿이나 Base RPC로 카테고리를 바꾼 행)이면 RPC가 `정기 구독으로 생성된 지출의 소속 게임은 변경할 수 없습니다.`(`23514`)로 거부해 제목·메모·날짜 수정이 막힘(로컬 DB 재현). 명세 `E3`(게임 고정)과 `E8` ③(비게임이면 `null` 전달)이 템플릿 행에서 충돌함.
  - `R137-REV-003` P3: 명세 `E2` ①은 구 호출(`p_update_links=false`)이라도 일반 행을 비게임으로 바꾸면 링크를 정리한다고 하나, 구현·`README`는 항상 보존함.
  - `R137-REV-004` P4: `TESTS.sql`에 템플릿 행의 같은 게임 픽업 연결(`E3` ②) 양성 사례가 없음.
- **재현 SQL (rollback-only)**: 사용자·게임 A/B·템플릿(게임 A) 생성 → 확정 행 ① 게임 A·카테고리 `정기 구독` ② 게임 A·카테고리 `게임` → 템플릿 게임을 B로 변경 → `authenticated`로 ①에 8인자(`p_game_id` NULL, `true`) 호출, ②에 5인자 제목 수정 호출 시 각각 거부됨.
- **다음**: Step 3-1 `GPT Codex`(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택`) iteration-02 수정 → Step 3-2 `Claude Opus (High — 도구에서 High 선택)` 재리뷰·병합 → Step 4 사용자.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3-2 (iteration-02 Reviewer) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `a3305baacf6b58617555786d1cfa27edb997f5be` ↔ Target `0fc77cd638be5520ed6585ce12623cc4cd28c330`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql` 비어 있음 확인). 산출물 `bba2807`(`iteration-02/review.json` `findings` P4 1건·`test.json` `passed`, `run.json` `target_sha` 갱신, 스키마 검증 통과). `main` 병합 `6be6cfd`(`--no-ff`, 충돌 없음, 미push).
- **iteration-01 결함 해소**: `R137-REV-001` 링크 값이 바뀔 때만 링크 열을 `SET`함 → 템플릿 게임 변경 뒤 구 5인자·8인자 제목 수정 성공(재현 SQL 재실행). `R137-REV-002` 템플릿 행은 UI가 저장된 `game_id`를 보냄 → 비게임 카테고리 템플릿 행 수정 성공(재현 SQL·Vitest). `R137-REV-003` 구 호출도 일반 행 비게임 전환 시 링크 정리(명세 `E2` 개정·`TESTS.sql`). `R137-REV-004` 템플릿 같은 게임 픽업 연결 양성 테스트 추가.
- **남은 P4**: `R137-REV-005` 픽업이 있는 템플릿 행이 확정 후 템플릿 게임 변경을 겪었으면, 링크를 바꾸는 수정(예: 비게임 전환으로 픽업 해제)은 여전히 참조 검증 트리거에 막힘. 메타데이터만 고치는 수정은 됨. 이번 Run에서 조치 안 함.
- **검증**: 🐳 로컬 DB 업그레이드 경로(5인자 1개 → 마이그레이션 2회 → 8인자 1개)·신규 경로 모두 `TESTS.sql` 2회 PASS(`R137-01` 포함), 두 경로 함수 md5 동일(`37df277e…`). 워크트리 `tsc`·lint·Vitest 111파일 1,389건·`next build`·`inject-csp`·`check-public-pages`(14개) 통과. 병합 후 `main` `tsc`·lint·Vitest 111파일 1,389건 통과(`src`·`sql`은 Target과 동일).
- **다음**: Step 4 사용자 — 운영 Supabase SQL Editor에 `MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql` 적용·`sql/README.md` 확인 쿼리(`1, 8` / `false, true`) 점검 → `release.bat` 배포(`R135`·`R136`과 합쳐 1회 가능) → 과거 확정 지출 게임·픽업 사후 연결 실화면 확인.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 3-1 완료 기록 (GPT Codex, Maker iteration-02, 2026-12-07)

- **Target SHA**: `0fc77cd638be5520ed6585ce12623cc4cd28c330` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 push 안 함).
- **수정**: `R137-REV-001`은 연결 값 변경 시에만 링크 열을 `UPDATE`해 템플릿 게임 변경 뒤 확정 행의 메타데이터 수정이 참조 트리거에 막히지 않게 함. `R137-REV-002`는 템플릿 행의 비게임 카테고리 수정에서도 기존 게임을 보내고 픽업 연결만 해제하게 함. `R137-REV-003`은 명세 E2에 맞춰 일반 행의 구 호출 비게임 전환 시 게임·버전·픽업을 정리하고 템플릿 행은 보존함. `R137-REV-004` 같은 게임 픽업 연결 양성 테스트 추가함.
- **변경 파일 (7개)**: `docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`, `sql/README.md`, `sql/SCHEMA.sql`, `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `sql/tests/TESTS.sql`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`임.
- **검증**: `npx tsc --noEmit`, `npm run lint`, Vitest 111파일·1,389건, `git diff --check` 통과함. 업그레이드·신규 설치 로컬 DB 각각 마이그레이션 2회·전체 `TESTS.sql` rollback-only 2회 통과함. `SCHEMA.sql`과 마이그레이션 RPC 본문 일치 확인함.
- **남음**: 독립 Step 3-2 `Claude Opus (High — 도구에서 High 선택)` 재리뷰·로컬 DB 2경로 게이트·통합 빌드 후 통과 시 병합임.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-07)

- **Target SHA**: `13a04f39952de13379185f60372b91ddf043fff1` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`, `src/app/dashboard/expenses/page.tsx`, `docs/archive/specs/r136-pickup-expense-linking-spec.md` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `ExpenseDetail`에 `game_id`·`pickup_schedule_id`를 추가하고, `editCategory === '게임'`일 때 `user_games`+기존 게임 선택과 `getCandidatePickupSchedules` 기반(`today` 미적용, 종료 픽업 포함) `연결된 픽업 일정` 드롭다운을 구현함. 게임·후보 밖 날짜 변경 시 픽업 초기화, `template_id` 행 게임 비활성 고정, 8인자 `update_confirmed_expense_metadata` 호출 및 `42883`/`PGRST202` 미적용 DB 폴백(링크 변경 시 안내 오류 / 기존 4필드 수정 시 5인자 폴백), 읽기 뷰 즉시 갱신을 반영함. `dashboard/page.tsx`(`onUpdated` 추가)와 `expenses/page.tsx`(`game_id`·`pickup_schedule_id` 전달), `r136` 명세 `K1`·`K7` 개정 주석을 함께 반영함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit`·`npm run lint`·`npx vitest run`(111파일 1,388건, `expense-detail-modal.test.tsx` 16건 포함)·`npm run build`(정적 35/35·CSP 30 HTML)·`node scripts/check-public-pages.mjs`(14개 게임 페이지 OK)·`git diff --check` 통과함.
- **미검증·남은 작업**: 실화면(390/900/1280·라이트/다크·과거 픽업 사후 연결) 확인 및 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합.

#### 📝 `r137-confirmed-expense-pickup-edit` Step 1 완료 기록 (GPT Codex Maker, 2026-12-07)

- **Target SHA**: `0e9e119e1a0840be55bcaeae185adb5421aeb1ee` (브랜치 `collab/r137-confirmed-expense-pickup-edit`, 원격 push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R137_CONFIRMED_EXPENSE_PICKUP_EDIT.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`임.
- **구현**: 구 5인자 함수를 제거하고 기본값 인자가 있는 단일 8인자 `update_confirmed_expense_metadata`로 교체함. `p_update_links=false`인 구 호출은 기존 연결을 보존함. 새 경로는 `PICKUP` 일정·게임 일치, 버전 자동 재매칭, 게임 연결 해제·비게임 전환 정리, 정기 구독 행의 게임 고정, 소유·확정 상태·탈퇴 대기·호출 권한을 검증함. 금액·포인트·자산·원장 필드는 갱신하지 않음.
- **검증**: Docker named pipe 권한은 일반 세션에서 거부되어 승인된 관리자 실행에서 엔진·파이프 접근을 확인함. 로컬 업그레이드 경로(기존 5인자 → 마이그레이션 2회) 및 신규 설치 경로(`SCHEMA.sql` → 마이그레이션 2회)에서 함수 1개·`pronargs=8` 확인, 전체 `TESTS.sql` rollback-only 통과함. `npx tsc --noEmit`, `npm run lint`, Vitest 111파일·1,385건, `git diff --check` 통과함. `next build`는 Step 3 게이트로 미실행임.
- **다음 단계**: Step 2 `Gemini 4 Hydrogen (Medium)`이 상세 모달·호출처를 구현함. `template_id` 지출의 게임 고정과 비게임 카테고리 수정 시에는 `p_update_links=false` 보존 경로와 명세 §2 `E3`·§4 계약을 함께 검토할 것. 운영 DB 적용은 Step 4 사용자 단계임.

#### 📝 요구사항 접수 기록 (`2026-12-07` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: 확정 지출의 `지출 정보 수정` 화면은 항목명·카테고리·결제일·메모만 고칠 수 있어, 과거 결제 기록을 해당 픽업에 연결할 수 없음. 사후 연결을 가능하게 하고자 함(사용자 화면 캡처 제공).
2. **이관 사유**: ① 확정 지출 수정은 `update_confirmed_expense_metadata(UUID, VARCHAR, VARCHAR, TEXT, DATE)` `SECURITY DEFINER` RPC로만 가능하고 직접 `UPDATE` RLS는 `PLANNED`만 허용(`sql/SCHEMA.sql` `Update own planned expenses`)하므로 RPC·마이그레이션 변경이 필요함 ② `R136` 명세 `K1`·`K7`의 "SQL RPC 무변경, 확정 지출 수정은 기존 4필드만" 결정을 뒤집는 열린 설계 결정임(`.agents/rules/collaboration.md` §2·§2.1 `Claude Sonnet` 범위 밖: SQL/RPC·원장 인접).
3. **Chief Architect가 확정할 것**: ① RPC에 `p_pickup_schedule_id` 인자를 더할지(오버로드·기존 5인자 시그니처 하위 호환, 미적용 DB 폴백) 별도 RPC를 둘지 ② 연결 검증 규칙(같은 게임·`PICKUP` 타입, 게임 변경 시 처리, 해제 허용) ③ 모달에 보일 후보 범위(종료된 픽업 포함 여부 — 현재 `U5`는 결제일이 기간 안이면 허용) ④ 금액·예산 귀속·환불 원장 불변 확인 ⑤ 예정 지출 수정 경로와의 일관성.
4. **관련 파일·문서**: [`sql/SCHEMA.sql`](../sql/SCHEMA.sql) `update_confirmed_expense_metadata`, [`src/components/expense/expense-detail-modal.tsx`](../src/components/expense/expense-detail-modal.tsx), [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) `K1`·`K7`·`U5`, [`sql/README.md`](../sql/README.md).

#### 📝 `R137` Chief Architect 명세 확정 기록 (`2026-12-07`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r137-confirmed-expense-pickup-edit-spec.md`](archive/specs/r137-confirmed-expense-pickup-edit-spec.md) (`src/**`·`sql/**` 미수정, `r136` 명세 교차 주석 1줄 추가).
- **확정 결정(U1~U2)**: ① 확정 지출 사후 수정에서 **소속 게임(`game_id` 지정·변경·해제)과 픽업 배너(`pickup_schedule_id` 선택·변경·해제) 모두 허용**하되 `template_id` 정기 구독 행은 템플릿 게임을 고정함 ② 사후 수정 모달에서는 `today` 필터 없이 **결제일이 속한 같은 버전(`VERSION`) 기간과 겹치는 모든 픽업(이미 종료된 과거 전·후반 픽업 포함)**을 후보로 노출함.
- **핵심 아키텍처(E1~E9)**: 구 5인자 `DROP FUNCTION IF EXISTS` 후 단일 8인자 `update_confirmed_expense_metadata(..., p_game_id, p_pickup_schedule_id, p_update_links DEFAULT false)`로 교체해 `42725` 오버로드 모호성을 원천 방지하고 기존 5인자 호출을 100% 하위 호환함. `PICKUP` 타입·게임 일치 검증, 비게임 카테고리 전환 시 링크 `NULL` 정리, 버전 `schedule_id` 자동 재매칭, 금액·포인트·총자산 원장 불변, 미적용 DB 폴백을 포함함.
- **권장 Run 구성**: `r137-confirmed-expense-pickup-edit` — Step 1 SQL·RPC·Types Maker(`GPT Codex`, 🐳) → Step 2 `ExpenseDetailModal`·호출처 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

#### 📐 `R136` 지출↔픽업 배너 연결 부활 및 픽업별 과금 분석 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 부활 여부·연결 모델(지출당 픽업 1개 선택 / 복수 동시 연결 / 균등 분배)·총액 1회 합산 규칙·예산 귀속(PLANNED 종료월·CONFIRMED 결제월) 정합·레거시 행 처리·영향 화면 범위를 확정하고 명세 작성 | [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-06, Run r136-pickup-expense-linking 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) §2~§4 기준으로 Run `r136-pickup-expense-linking` 등록·격리 워크트리 생성·Maker/Reviewer 배정(DB 변경 없음, 사용자 `R135` Step 4 확인 시 `R135` 마감 정리 병행) | Claude Sonnet `Medium`(Fallback 1)이 등록함. `R135` 마감 정리는 사용자 Step 4 확인 후 |

#### 🧩 Run: `r136-pickup-expense-linking` *(`R136` 지출↔픽업 배너 연결 부활 및 픽업별 과금 분석)* · **Orchestrator**: Claude Sonnet `Medium` *(Hydrogen Fallback 1, 2026-12-06 등록)*

- **워크트리·브랜치**: `.worktrees/r136-pickup-expense-linking`, `collab/r136-pickup-expense-linking` *(매니페스트 `artifacts/r136-pickup-expense-linking/run.json`, 커밋 `36bd18a`)*
- **명세**: [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) §1(`U1`~`U4`)·§2(`K1`~`K11`)·§3(`136-1`~`136-10`)·§4.
- **리뷰 범위**: Base `d4db1868f2d8adc00529670f289c7bdfa6541c1e` ↔ Step 1 `a16380d2d1b631801433315cb2d3393ed5971f30` ↔ Step 2 `fa36e965bc047e8436082cfcee36a7095c06995d`.
- **DB 변경**: 없음(🐳 불필요). `sql/**` 수정 금지, `process_expense_payment` 등 RPC 불변.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: a16380d2d1b631801433315cb2d3393ed5971f30)`** | ~~Gemini 4 Neon (`High`)~~ ➡️ **Claude Opus (`High` — 도구에서 High 선택)** *(사용자 지시로 Fallback 1 대체 수행, 2026-12-06)* | `R136-A` 순수 유틸·지출 모달·상세·대시보드 (`136-1`~`136-6`): `pickup-expense-utils`(`getCandidatePickupSchedules`·`stripLegacyPickupTags`·`buildPickupSpendBreakdown`), `ExpenseModal` 픽업 선택(기본 `""`·버전 패스 `null`·게임/날짜 변경 초기화·`PLANNED`→`PAY` 직전 `update` 순서), `ExpenseDetailModal` 연결 픽업 표시, 주차별 타임라인 미시작 픽업 조기 흐림 보정 | 명세 §2 `K1`~`K8`·§3. 허용: 신규 `src/lib/pickup-expense-utils.ts`·`.test.ts`, `src/components/expense/expense-modal.tsx`·`.test.tsx`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: fa36e965bc047e8436082cfcee36a7095c06995d)`** | ~~Gemini 4 Hydrogen (`Medium`)~~ ➡️ **Claude Sonnet (`Medium`)** *(Fallback 1 대체 수행, 2026-12-07)* | `R136-B` 게임 상세·지출 관리 픽업 분석 UI (`136-7`~`136-10`): `/dashboard/games` 픽업 카드 `픽업 과금: 확정 X원 · 예정 Y원`, `/dashboard/expenses` 목록 픽업 배지·기존 `게임별 과금 분석` 유지·`픽업별 과금 분석(일반 과금 분리)` 카드 | 명세 §2 `K9`~`K11`·§3. 허용: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `docs/competitive-analysis-pickupgg.md`(`R36` 부활 주석 1줄), 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 88c01d9447ab2dcc19134995da0e36e3647ff614)`** | ~~Claude Opus (`High`)~~ ➡️ **GPT Codex** *(Step 1을 Claude Opus가 구현해 독립 리뷰어로 교체. Fallback: Gemini 4 Carbon `High — 도구에서 High 선택`)* | Reviewer & Closeout: Base↔Target 통합 정적 리뷰(`review.json`, 1x 합산 항등식·`PLANNED`→`PAY` RLS 순서·버전 패스/날짜 변경 초기화·레거시 메모 보존·`sql/` 무변경), `tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r136-pickup-expense-linking/**`, 루트 운영 문서. Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 배포·실화면 확인 완료)`** | **사용자** | DB 마이그레이션 불필요 → `release.bat` 배포 후 지출 모달 픽업 연결·게임 상세 픽업 과금 요약·지출 관리 `픽업별 과금 분석` 실화면 확인 | `R135` Step 4와 배포를 합칠 수 있음(사용자 판단) |

#### 📝 `r136-pickup-expense-linking` Step 1 완료 기록 (Claude Opus `High`, Maker — Gemini 4 Neon 대체 수행, 2026-12-06)

- **Target SHA**: `a16380d2d1b631801433315cb2d3393ed5971f30` (브랜치 `collab/r136-pickup-expense-linking`, 원격 브랜치: push 안 함)
- **담당 변경**: 사용자 지시("Opus가 대체 수행")로 Fallback 1인 Claude Opus가 수행함. Maker와 리뷰어를 분리하기 위해 Step 3 리뷰어를 GPT Codex로 바꿈.
- **변경 파일 (8개, 허용 범위 준수)**: 신규 `src/lib/pickup-expense-utils.ts`·`.test.ts`, `src/components/expense/expense-modal.tsx`·`.test.tsx`, `src/components/expense/expense-detail-modal.tsx`·`.test.tsx`, `src/app/dashboard/page.tsx`·`.test.tsx` (`sql/**`·`run.json` 무변경)
- **구현 요약**:
  - `getCandidatePickupSchedules`(K2): 같은 게임 `PICKUP` 중 매칭 버전과 기간이 겹치는 것만, 버전이 없으면 결제일 진행 중인 것만 후보로 둠. 결제일 진행 중 → 시작일 → 종료일 → 제목 순으로 정렬함.
  - `stripLegacyPickupTags`(K5): 메모에서 `[PICKUPS:...]`만 지움. 태그가 없으면 원문 그대로 반환함.
  - `buildPickupSpendBreakdown`(K6): 게임·기간별 확정 지출을 픽업 버킷 또는 `일반 과금 (픽업 미지정)` 한 곳에만 넣어 합계가 항상 총액과 같음. Step 2가 사용함.
  - `ExpenseModal`(K3·K4): `연결된 픽업 일정` 선택 추가. 기본값 `선택 안 함`, 자동 선택 없음, 버전 패스면 비활성·`null` 저장. 수정·결제·`prefill` 진입 시 저장값을 복원함. 게임 변경 시 초기화, 날짜 변경으로 후보 밖이 되면 초기화함. 날짜·게임을 건드리지 않은 진입 상태에서는 후보 밖 저장값도 선택지에 유지함. `PLAN`·`EDIT_PLAN`·즉시 `PAY` 저장값 반영, 예정 지출 결제 확정 시 바뀐 픽업을 `process_expense_payment` 호출 직전에 `PLANNED` 행에 먼저 `update`함. 메모 저장 시 구 태그 제거함.
  - `ExpenseDetailModal`(K7): `게임` 행 아래 `연결된 픽업` 행 표시, 메타데이터 저장 시 구 태그 제거함(`pickup_schedule_id`는 수정하지 않음).
  - 대시보드(K7·K8): 상세 모달에 실제 게임명·픽업명 전달, 시작 전 일정은 확정 지출만 연결돼도 흐림 처리하지 않음.
- **명세 밖 판단(리뷰 대상)**:
  - 결제 실패 후 같은 모달에서 재시도할 때(이미 만든 `PLANNED` 행 재사용) 픽업을 바꾸면 그 행에도 결제 직전 `update`를 적용함(K4를 재시도 경로까지 확장).
  - 게임 정보 없이 열린 예정 지출(픽업 선택이 보이지 않음)은 저장된 픽업을 건드리지 않음.
  - 대시보드의 기한 지난 예정 지출 조회에 `category, game_id, pickup_schedule_id` 열을 추가해 결제 모달에서 저장 픽업을 복원함.
  - K8의 시작 전 흐림 제외는 픽업뿐 아니라 연결된 모든 일정에 적용함.
- **검증 결과 (워크트리 기준)**: `tsc --noEmit`·`next lint`·Vitest(111파일 1,378건, 신규 유틸 12건·모달 R136 9건·상세 모달 3건·대시보드 1건 포함)·`git diff --check` 통과, `git diff d4db186 -- sql` 빈 출력. `next build`는 실행하지 않음(Step 3 게이트).
- **미검증·남은 작업**: 실화면(390/900/1280, 라이트·다크 모달 드롭다운) 확인 안 함. Step 2(`Gemini 4 Hydrogen Medium`)가 게임 상세·지출 관리 픽업 분석 UI를 구현함.

#### 📝 `r136-pickup-expense-linking` Step 2 완료 기록 (Claude Sonnet `Medium`, Maker — Gemini 4 Hydrogen 대체 수행, 2026-12-07)

- **Target SHA**: `fa36e965bc047e8436082cfcee36a7095c06995d` (브랜치 `collab/r136-pickup-expense-linking`, 원격 브랜치: push 안 함)
- **변경 파일 (5개, 허용 범위 준수)**: `src/app/dashboard/games/page.tsx`·`.test.tsx`, `src/app/dashboard/expenses/page.tsx`·`.test.tsx`, `docs/competitive-analysis-pickupgg.md`(`R36` 부활 주석 1줄). `sql/**`·`run.json` 무변경(`git diff d4db186 -- sql` 빈 출력).
- **구현 요약**:
  - `/dashboard/games`(K9): 지출 조회 열에 `pickup_schedule_id` 추가. `PICKUP` 카드에 연결된 확정·예정 지출이 1건 이상일 때만 `픽업 과금: 확정 X원 · 예정 Y원`(`data-testid="pickup-expense-summary"`) 표시, 취소 건 제외. `VERSION` 요약은 불변.
  - `/dashboard/expenses`(K7·K10·K11): 지출에 등장한 게임의 `PICKUP` 일정을 최소 열로 조회(실패해도 화면 유지). 예정·확정 지출 목록(표·모바일 카드)에 픽업 배지, 상세 모달에 `pickupTitle` 전달. 기존 `게임별 과금 분석` 유지, `픽업별 과금 분석` 카드 추가(게임·기간 선택, 기본 확정 과금 1위 게임·`전체 기간`, `buildPickupSpendBreakdown` 결과의 픽업 배너별 금액·건수·비중 막대 + `일반 과금 (픽업 미지정)` 슬레이트 막대).
- **명세 밖 판단(리뷰 대상)**:
  - 새 카드 합계 문구를 `픽업 과금 합계 N 원`으로 둠(기존 `총 N 원`과 겹쳐 기존 테스트가 중복 매치됨).
  - 기존 테스트의 "`game_schedules` 조회 없음" 단언을 R136 부활에 맞춰 "조회함"으로 바꿈.
  - 삭제·미로드 일정에 연결된 지출은 `일반 과금`으로 묶음(명세 `K6`).
- **검증 결과 (워크트리 기준)**: `tsc --noEmit`·`npm run lint`·Vitest(111파일 1,384건, 신규 games 2건·expenses 4건 포함)·`git diff --check` 통과함. `next build`는 실행하지 않음(Step 3 게이트).
- **미검증·남은 작업**: 실화면(390/900/1280, 라이트·다크 카드 레이아웃) 확인 안 함. Step 3 `GPT Codex` 독립 리뷰·`main` 병합이 남음.

#### 📝 `r136-pickup-expense-linking` Step 3 완료 기록 (GPT Codex Reviewer & Closeout, 2026-12-07)

- **리뷰 범위**: Base `d4db1868f2d8adc00529670f289c7bdfa6541c1e` ↔ Target `fa36e965bc047e8436082cfcee36a7095c06995d`; 구현 변경을 `main`에 `7d6a720e9375d6c57d4c24beb12ea3b937d0c5a3`로 병합함. 리뷰·테스트 아티팩트 커밋 `88c01d9447ab2dcc19134995da0e36e3647ff614`임.
- **리뷰 결과**: 차단 결함 없음. P4 `R136-REV-001`: `/dashboard/expenses`의 분석 카드 빈 상태가 금액 합계가 0이면 건수가 있는 0원 확정 지출도 숨김. 후속 선택 수정으로 등록함.
- **검증**: `tsc --noEmit`, `npm run lint`, Vitest 111파일·1,384건, `npm run build` 및 `git diff --check` 통과함. `next build`에서 `NEXT_PUBLIC_SITE_URL` 미설정 경고가 있었고 sitemap canonical 생략됨. 화면 크기·라이트/다크 실화면 점검은 미실행임. 리뷰·테스트 JSON 스키마 검증 통과함.
- **배포**: 🚀 배포 필요(웹·데스크톱) — 지출 모달·상세·대시보드, `/dashboard/games`, `/dashboard/expenses` UI 변경임.
- **다음 단계**: Step 4 사용자 확인임. DB 변경 없음. `release.bat` 배포 후 픽업 연결·게임 상세 과금 요약·지출 관리 픽업 분석 화면을 확인해야 함. `R135` Step 4 배포와 합칠 수 있음.

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Claude Sonnet `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: Phase 12.21(R11, `e9a7017`)에서 제거한 지출↔픽업 배너(`pickup_schedule_id`) 연결을 되살리고자 함. 제거 사유는 동일 기간 복수 픽업 연결 문제로 잠정 제한한 것이라는 사용자 설명(2026-12-05 홍보글 검수 세션)이 유일한 근거이며, 부활 방식은 논의된 적 없음.
2. **이관 사유**: ① 지출 금액·총액 합산 규칙·예산 귀속에 걸린 열린 제품 결정 ② 과금 분석·`R36` 게임 상세·일정 타임라인 지출 완료 표시 등 3개 이상 모듈에 걸친 구조 영향(`.agents/rules/collaboration.md` §2·§2.1 `Claude Sonnet` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 부활 여부와 목적(픽업별 과금 분석 복원 vs 일정 연결 편의) ② 복수 배너 연결 모델과 총액 1회(1x) 합산·자산 차감 정합 ③ 예산 귀속 규칙과의 관계 ④ 기존 `pickup_schedule_id` 행·`[PICKUPS:...]` 태그 처리 ⑤ `SCHEMA.sql`의 기존 컬럼·인덱스·게임 일치 트리거 재사용 여부(스키마 변경 필요 여부) ⑥ `R36` 설계 보정 되돌림 여부.
4. **관련 파일·문서**: [`sql/SCHEMA.sql`](../sql/SCHEMA.sql) `expenses.pickup_schedule_id`·`idx_expenses_pickup_schedule_id`·게임 일치 트리거, [`src/components/expense/expense-modal.tsx`](../src/components/expense/expense-modal.tsx), [`docs/competitive-analysis-pickupgg.md`](competitive-analysis-pickupgg.md) R36, [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) `121-5`, `docs/archive/handoff-archive.md` Phase 12.21·Phase 11.4 기록.

#### 📝 `R136` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r136-pickup-expense-linking-spec.md`](archive/specs/r136-pickup-expense-linking-spec.md) (`src/**`·`sql/**` 미수정, DB 마이그레이션 없음·🐳 불필요).
- **확정 결정(U1~U4)**: ① 지출 1건당 픽업 최대 1개 명시적 선택(기본값 `'선택 안 함'` = 일반 과금, 기존 `expenses.pickup_schedule_id` 재사용, 중복 합산 0원·1x 합산 보장) ② 3개 화면 반영(지출 모달·상세·목록 및 주차별 타임라인 연동, `/dashboard/games` 픽업 카드별 확정·예정 요약, `/dashboard/expenses`에 기존 `게임별 과금 분석`을 유지하고 `픽업별 과금 분석(일반 과금 분리)` 추가; 일정 카드 별표 옆 버튼 미추가는 `8c7a9b1` 유지) ③ 후보 범위는 결제일이 속한 같은 버전(`matchingVersion`) 기간 내 픽업까지만 허용(타 버전·먼 미래 차단, 당일 진행 중 픽업 상단 우선 정렬)하고 미시작 미래 픽업의 주차별 타임라인 조기 흐림은 시작일 이후로 보정함 ④ 예산 귀속·결제/환불 RPC 불변, 기존 `pickup_schedule_id` 보존, 레거시 `[PICKUPS:...]` 태그는 신규 미생성·편집 시 정화 제거함.
- **권장 Run 구성**: `r136-pickup-expense-linking` — Step 1 순수 유틸·모달·상세·대시보드 Maker(`Gemini 4 Neon High`) → Step 2 게임 상세·지출 관리 픽업 분석 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`) → Step 4 사용자 `release.bat` 배포·실화면 확인.

#### 🧩 Run: `r135-user-client-platform-stats` *(`R135` 유저 통계 접속 수단별(웹·데스크톱·모바일 PWA) 집계 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-06 등록)*

- **워크트리·브랜치**: `.worktrees/r135-user-client-platform-stats`, `collab/r135-user-client-platform-stats` *(매니페스트 `artifacts/r135-user-client-platform-stats/run.json`)*
- **명세**: [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) §1(`U1`~`U3`)·§2(`P1`~`P9`)·§3(DB·RPC)·§4(UI)·§5(`135-1`~`135-9`)·§6.
- **리뷰 범위**: Base `57227591deec99eccd740e3a828c21a8042bb1a4` ↔ Step 1 `c527d96c92315360f4d761260cfec594176a16e4` ↔ Step 2 `71063962d6072699413c63de8002d399e1f0e13f`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: c527d96c92315360f4d761260cfec594176a16e4)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`, Fallback 2: Gemini 4 Hydrogen `Medium`)* | 🐳 SQL·RPC·Types (`135-1`~`135-6`): `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`(`user_client_platforms` 복합 PK 테이블·직접 접근 차단·탈퇴 차단/정리 4박자·`push_subscriptions` `created_at` 백필, `record_user_client_platform` `SECURITY DEFINER`, `get_admin_user_stats` `client_platforms`·`tracked_platform_users` 확장 및 `R134-REV-002` 보완), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R135-01`)·`database.types.ts` 동기화, 로컬 업그레이드(마이그레이션 2회)·신규 설치 `TESTS.sql` 2경로 통과 | 명세 §2·§3. 허용: `sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`src/**` UI 수정 금지) |
| **2** | **`✅ DONE (SHA: 71063962d6072699413c63de8002d399e1f0e13f)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | 플랫폼 기록·관리자 UI·Vitest (`135-7`~`135-9`): `src/lib/client-platform.ts`·`.test.ts`(`detectClientPlatform`, `syncUserClientPlatform` KST 1일 1회 스로틀), `src/app/dashboard/layout.tsx`(+테스트) 연동, `src/lib/admin-user-stats.ts`·`.test.ts`(`client_platforms` 파싱·`R134` 구버전 하위 호환), `src/app/admin/stats/page.tsx`·`.test.tsx`(접속 수단별 이용 분포 3카드·미적용 안내) 작성, `tsc`·`lint`·Vitest·`next build`(CSP 포함) 통과 | 명세 §4. 허용: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`(+테스트), `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**` 수정 금지) |
| **3** | **`✅ DONE (SHA: 75e0d1027ef2d015bc7c2d56b1cdc2872a9e8dad, main 병합 1635998)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택`, Fallback 2: GPT Codex — Maker와 다른 모델)* | 🐳 Reviewer & Local DB Gate: Base↔Target 통합 정적 리뷰(`review.json`, 직접 접근 차단·탈퇴 정리 4박자·백필 오염 방지·Zero-PII·구버전 하위 호환 중점), 🐳 로컬 DB 2경로 재검증·`tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r135-user-client-platform-stats/**`, 루트 운영 문서. Maker와 다른 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: 운영 DB·README 확인 쿼리·`/admin/stats` 접속 수단 분포 확인 완료)`** | **사용자** | 운영 Supabase SQL Editor에 `MIGRATION_R135_USER_CLIENT_PLATFORMS.sql` 적용·`sql/README.md` 확인 쿼리 점검 → `release.bat` 배포(웹·데스크톱 동시 배포) → 대시보드 진입 및 `/admin/stats` 접속 수단 분포 실화면 확인 | `main` 병합 `1635998` 반영 후 진행(미push) |

#### 📝 `r135-user-client-platform-stats` Step 3 리뷰·병합 기록 (Claude Opus `High`, Reviewer & Local DB Gate, 2026-12-06)

- **산출물**: `75e0d10`(`iteration-01/review.json` `clean` 0건·`test.json` `passed`, `run.json` `target_sha` 기록), `main` 병합 `1635998`(`--no-ff`, 미push).
- **정적 리뷰**: 직접 접근 차단(테이블 권한 전부 회수·RLS·RPC 전용 쓰기), 탈퇴 정리 4박자(정책·트리거·공통 루프·purge `DELETE`), 백필 오염 방지(`push_subscriptions.created_at`만 사용·탈퇴대기 제외·`LEAST`/`GREATEST` 멱등), Zero-PII(수단 코드·시각만 저장), `R134` 구버전 응답 하위 호환(`client_platforms` `null` → 안내 문구) 확인함. 마이그레이션과 `SCHEMA.sql`의 함수 3개(`record_user_client_platform`·`get_admin_user_stats`·purge) 본문 일치함. `R134-REV-002` 해소 확인함.
- **🐳 로컬 DB**: 업그레이드(Base `SCHEMA.sql`)·신규 설치 2경로 각각 마이그레이션 2회 오류 0건, `TESTS.sql` 2회 모두 PASS 73개(`R135` 3블록 포함)·최종 롤백 PASS. 두 경로 함수 md5·권한 동일(`anon` 실행 불가, `authenticated` 실행 가능, 테이블 `SELECT` 불가, 정책·트리거 각 1개).
- **정적 검사**: 워크트리·`main` 병합 후 모두 `tsc`·`lint`·Vitest(110파일 1,354건) 통과. 워크트리 `next build`(35페이지)·`inject-csp`(30 HTML)·`check-public-pages`(14개 게임 페이지) 통과.
- **미검증**: 실화면(웹·데스크톱·모바일 PWA 기록, `/admin/stats` 390/900/1280)은 사용자 Step 4.

#### 📝 `r135-user-client-platform-stats` Step 2 완료 기록 (Gemini 4 Hydrogen `Medium`, Maker, 2026-12-06)

- **Target SHA**: `71063962d6072699413c63de8002d399e1f0e13f` (브랜치 `collab/r135-user-client-platform-stats`, 원격 브랜치: push 안 함)
- **변경 파일 (8개, 허용 범위 준수)**: `src/lib/client-platform.ts`·`.test.ts`, `src/app/dashboard/layout.tsx`·`.test.tsx`, `src/lib/admin-user-stats.ts`·`.test.ts`, `src/app/admin/stats/page.tsx`·`.test.tsx` (`sql/**`·`run.json` 무변경)
- **구현 요약**: `detectClientPlatform`(`desktop`/`mobile_pwa`/`web` 3분류, `isTauriRuntime`·`detectPushPlatform` 재사용) 및 KST 1일 1회 스로틀·동시 중복 가드·무음 격리 `syncUserClientPlatform`을 구현해 `DashboardLayout` 활성 로그인 유저 진입 시 연동함. `admin-user-stats.ts`에 `client_platforms`·`tracked_platform_users` 파싱 및 `R134` 구버전 응답(`null`) 하위 호환을 추가하고, `/admin/stats`에 접속 수단별 이용 분포 3카드(누적·비율·30일 활성·수단 확인/미접속 요약)·`R135` 안내·대시보드 접속 설명을 추가함.
- **검증 결과 (워크트리 기준)**: `npx tsc --noEmit`·`npm run lint`·`npx vitest run`(110파일 1,354건, 신규 `client-platform.test.ts` 3건·`dashboard/layout.test.tsx` 2건·갱신 테스트 포함)·`npm run build`(정적 35/35·CSP 30 HTML)·`node scripts/check-public-pages.mjs`(14개 게임 페이지 OK)·`git diff --check` 통과함.
- **미검증·남은 작업**: 실화면(웹·데스크톱·모바일 PWA 및 `/admin/stats` 390/900/1280) 시각 확인 및 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 로컬 DB 2경로 재검증·`main` 병합.

#### 📝 `r135-user-client-platform-stats` Step 1 완료 기록

- **Target SHA**: `c527d96c92315360f4d761260cfec594176a16e4` (`collab/r135-user-client-platform-stats`, 원격 브랜치: push 안 함).
- **변경 파일**: `sql/migrations/MIGRATION_R135_USER_CLIENT_PLATFORMS.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **결정·구현**: 3분류 코드만 복합 PK로 저장하고 클라이언트 직접 권한을 모두 회수함. 인증/탈퇴대기 RPC 가드, 공통 탈퇴 정책·트리거 루프와 purge 연결, `push_subscriptions.created_at` 전용 초기 백필(탈퇴대기 제외·멱등), 관리자 플랫폼 누적·30일 활성·DAU/WAU/MAU 반영을 적용함. `R134-REV-002` 비불리언 `is_simulation_bot` 형 변환 오류도 안전 문자열 비교로 보완함.
- **검증**: R134 업그레이드 경로와 신규 설치 경로 각각에서 마이그레이션 2회 및 전체 `TESTS.sql` 통과함. 업그레이드 백필에서 `web` 1행·`mobile_pwa` 통합 1행, 탈퇴대기 계정 제외 확인함. `npx tsc --noEmit`, `npm run lint`, `npx vitest run`(108파일·1,347테스트), `git diff --check` 통과함.
- **남음**: Step 2 `Gemini 4 Hydrogen (Medium)`이 클라이언트 분류·KST 1일 스로틀·대시보드 기록·관리자 UI를 구현함. 이후 Step 3 `Claude Opus (High)` 독립 리뷰와 DB 2경로 재검증·병합이 필요함. Maker 커밋은 push하지 않음.

#### 📐 `R135` 유저 통계 접속 수단별(웹·데스크톱 앱·모바일 PWA) 집계 추가 *(`SPEC_NEEDED`, 2026-12-06 접수·명세 확정·Run 등록 완료)*

| 순서 | 상태 | 담당 모델 (Level) (대체 Fallback 체인) | 역할 | 수행 과제 | 산출물 / 완료 기록 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (2026-12-06, 명세 확정)`** | **Gemini 4 Carbon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High` — 도구에서 High 선택 / Gemini 4 Neon `High` — 도구에서 High 선택)* | `Chief Architect (설계만, src/** 수정 금지)` | 질문 카드 등으로 접속 수단 판별·경량 기록 테이블/RPC·집계 기준(중복 허용 vs 주 수단 1개, 기간 범위)·Zero-PII·`get_admin_user_stats` 확장 및 `/admin/stats` UI 규격 확정 | [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) 확정 |
| **2** | **`✅ DONE (2026-12-06, Run r135-user-client-platform-stats 등록)`** | **Gemini 4 Hydrogen (`Medium`)** *(Fallback 1: Claude Sonnet `Medium`, Fallback 2: GitHub Copilot / GPT Codex)* | `Orchestrator` | [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) §2~§6 기준으로 Run `r135-user-client-platform-stats` 등록·격리 워크트리 생성·Maker/Reviewer 배정(운영 배포·확인 완료된 `R134`는 직전 완료 Run으로 내리고 기존 `r133`은 `handoff-archive.md`로 이관) | `r135-user-client-platform-stats` 등록 및 `R134` 마감 완료 |

#### 📝 요구사항 접수 기록 (`2026-12-06` 접수, Gemini 4 Hydrogen `Medium`, 역할 확인: 범위 밖)

1. **이해한 요청**: `/admin/stats` 유저 통계에 접속 수단별(웹, 데스크톱 앱, 안드로이드 PWA 등) 유저 분포 통계를 추가로 보고자 함.
2. **이관 사유**: ① 현재 DB(`push_subscriptions`만 웹 푸시 동의 유저의 `web`/`ios_pwa`/`android_pwa`를 보유하고 데스크톱·미동의 웹/PWA 유저 기록 없음)에 접속 수단 추적 테이블·RPC가 없어 신규 DB 스키마·RLS·`SECURITY DEFINER` RPC 설계가 필요함 ② 한 사용자가 여러 수단을 쓸 때의 집계 기준 등 열린 제품 결정이 포함됨(`.agents/rules/collaboration.md` §2·§2.1 `Gemini 4 Hydrogen` 범위 밖).
3. **Chief Architect가 확정할 것**: ① 추적 대상 수단 범위(`web`, `desktop`, `android_pwa`, `ios_pwa` 포함 여부) 및 클라이언트 판별·기록 주기(예: 대시보드 진입 시 1일 1회 `upsert`) ② 집계 기준(수단별 중복 허용 이용자 수 vs 최근 접속 주 수단 1개, 전체 누적 vs 최근 30일 활성 기준) ③ 신규 경량 테이블·RLS·기록 RPC 및 `get_admin_user_stats` 확장 규격(관리자·`[SIM-BOT]`·탈퇴 대기 제외, Zero-PII 유지) ④ `/admin/stats` UI 카드 배치 및 미적용 DB 호환 처리.
4. **관련 파일·문서**: [`docs/r134-admin-user-stats-spec.md`](archive/specs/r134-admin-user-stats-spec.md), [`sql/SCHEMA.sql`](../sql/SCHEMA.sql), [`src/app/admin/stats/page.tsx`](../src/app/admin/stats/page.tsx).

#### 📝 `R135` Chief Architect 명세 확정 기록 (`2026-12-06`, Gemini 4 Carbon `High`)

- **산출물**: 신규 [`docs/archive/specs/r135-user-client-platform-stats-spec.md`](archive/specs/r135-user-client-platform-stats-spec.md) (`src/**`·`sql/**` 미수정).
- **확정 결정(U1~U3)**: ① 접속 수단 **3분류(`web` 웹 브라우저 · `desktop` Windows 데스크톱 앱 · `mobile_pwa` Android·iOS 모바일 PWA 통합)** ② **수단별 중복 허용 집계** + 각 수단의 전체 누적 이용자 수와 최근 30일 활성 이용자 수를 함께 표시(`summary.tracked_platform_users` 및 미접속 차이 병기) ③ 배포 이후 대시보드 진입 시 KST 1일 1회 경량 기록 + 기존 `push_subscriptions`(`created_at` 한정, 워커 `last_success_at` 오염 제외) 초기 백필 + DAU·WAU·MAU 활성 판정(`activity_events`) 연동.
- **핵심 아키텍처(P1~P9)**: 복합 PK 테이블 `public.user_client_platforms`(직접 접근 전면 회수, 탈퇴 대기 차단 정책·트리거 및 `purge_expired_account_deletion_requests` 정리 4박자 반영, Zero-PII), 쓰기 RPC `record_user_client_platform(p_platform)`, `get_admin_user_stats` 확장(`client_platforms` 3원소 배열·`tracked_platform_users` 및 `R134-REV-002` 비불리언 메타데이터 안전 문자열 비교 보완), `R134` 구버전 응답 하위 호환(`client_platforms: null`).
- **권장 Run 구성**: `r135-user-client-platform-stats` — Step 1 SQL·RPC·Types Maker(`GPT Codex`, 🐳) → Step 2 클라이언트 플랫폼 기록·관리자 UI Maker(`Gemini 4 Hydrogen Medium`) → Step 3 독립 Reviewer(`Claude Opus High`, 🐳) → Step 4 사용자 운영 DB 적용·`release.bat` 배포·실화면 확인.

### 📌 중단 체크포인트 (Handover Checkpoint)

- **현재 기록된 중단 체크포인트 없음** *(작업 도중 `⚠️ HANDOVER_NEEDED` 발생 시 이 영역에 완료 내역·남은 작업·가정·검증 상태를 기록함)*

### 🗓️ 예약·보류·안건 요약 (자동 실행 대상 아님)

> 아래 항목은 `"인수인계 문서를 확인해"`로 자동 착수하지 않음. 사용자가 지목하면 Orchestrator가 Run으로 등록함.

| ID | 상태 | 요지 | 상세 위치 |
| :--- | :--- | :--- | :--- |
| `R123` | **CSV 생성 완료 · 삽입은 사용자 수행** (2026-12-01) | 홍보용 9~11월 더미 지출 CSV 123건을 사용자 예시 CSV(R113 자체 형식)로 다운로드 폴더의 `gachanote-expenses-20261201.csv`에 덮어써 생성함(확정 행만, 새 ID, 개인 메모 없음, 파서 검증 통과). 남음: 테스트 계정 지출 페이지 `[CSV 가져오기]`로 삽입(실행 취소는 `가져오기 취소` 1클릭) | [`docs/r120-r122-ux-alerts-and-gif-spec.md`](archive/specs/r120-r122-ux-alerts-and-gif-spec.md) §5 |
| `R107` | `R107-A·B` 운영 적용 완료 · **`R107-C` `main` 병합 (`9268bf0`)·운영 DB 적용 완료** | 정기·반복 지출 자동화: `R107-A`·`R107-B` 운영 적용 완료 → `R107-C` 자동 확정·원자 환불 롤백 `main` 병합 완료, 운영 `MIGRATION_R107C_AUTO_CONFIRM.sql` 적용·확인 쿼리 검증 완료(2026-11-26), 앱 배포·구독 모달 동작 1회 확인은 사용자 수행. 후속: `R107C-REV-001·002`(P4), `R107-A-CLEANUP`(1주 관찰 후) | [`docs/r107-recurring-expense-automation-spec.md`](r107-recurring-expense-automation-spec.md) §6, `docs/to-do.md` `R107` |
| `R109` | **운영 적용·일괄 이전 완료** | 아이콘 Storage 이전(공용 `game-assets` 버킷). 운영 적용·배포·일괄 이전 검증 완료(2026-11-25). `R109-REV-001·002`는 `p4-followups-r108-r109`(`main` 병합 `c52705c`)에서 완료, `R109-REV-003`(P4 선택)·`R109-CLEANUP`은 사용자 지목 시 | [`docs/archive/r109-icon-storage-migration-spec.md`](archive/specs/r109-icon-storage-migration-spec.md) §4, `docs/to-do.md` R109 |
| `R111` | **`main` 커밋 · 운영 DB 적용·확인 쿼리 완료 · `⚠️ LOCAL_DB_DEFERRED`** | 보안 상위 3건(S1 `users` 노출 축소 마이그레이션, S2 CSP·HSTS, S3 CI) `main` 작업 트리 구현. 운영 DB `MIGRATION_USERS_PROFILE_PRIVACY.sql` 적용·README 확인 쿼리 확인(사용자, 2026-11-26). 로컬 DB 통과 전 `main` 커밋은 사용자 지시에 따른 예외임. 남음: 🐳 로컬 `TESTS.sql`(`PRIV-01`) 실행, 배포, 데스크톱 CSP 확인. 나머지 항목은 `R112` 후보 | `docs/to-do.md` `R111`·`R112`, [`docs/security-and-competitiveness-review.md`](security-and-competitiveness-review.md) |
| `R143` | **`main` 병합 (`bacf147`) · 사용자 Step 4 대기** | 데스크톱 실행 파일명을 `app.exe` → `GachaNote.exe`(`tauri.conf.json` `mainBinaryName`)로 변경하고 Windows 릴리스 시작 시 `HKCU\...\Run`의 `GachaNote` 자동 실행 경로를 현재 exe로 조건부 복구함(Step 1 Opus 명세 `b74da11` → Step 2 Hydrogen 구현 `e6fb85b` → Step 3 Carbon 리뷰·병합 `bacf147`, P4 1건 비차단 `R143-REV-001`). 남음: 사용자 `release.bat` 배포 후 앱 안 업데이트·재부팅·작업 관리자 `시작 앱` 이름 `GachaNote` 확인(`143-8`) | [`docs/r143-desktop-exe-rename-spec.md`](r143-desktop-exe-rename-spec.md), `docs/to-do.md` `R143` |
| `R50` | `📝 AGENDA` | 인증 보안 설정 점검(읽기 전용). 사용자 요청 시에만 착수 | 보관 문서 「병행 검토 안건: 인증 보안 설정 점검」 절 |
| `R90` | `⏸️ 잠정 보류` | 일정 후보 수집. **사용자가 직접 호출할 때만 재개, 재개 추천 금지** | `docs/dcinside-schedule-crawling-review.md` §6, 보관 문서 「보류 Run 기록」 절 |
| `R104` | `⏸️ 보류` | 단기 픽업 재화·과금 계산기 (2026-11-24 사용자 결정으로 보류, 직접 호출 시에만 재검토) | `docs/to-do.md` `R104` |
| `R40`·`R75`·`R99`·후속 | 후속 · 우선 낮음 | `R40`(다중 파티)·`R75`(①·④ 완료 `35d43b6`, `R75-REV-001`은 `p4-followups-r107c-r109-r75`에서 완료, `R75-REV-002`는 비승인 게임 상태 도입 시까지 보류)·`R99`(건의 첨부 🐳) (`R101-REV-001`·`R106-REV-001·002`는 `T1`~`T4` Run, `R108-REV-001`은 `p4-followups-r108-r109` Run에서 완료) | `docs/to-do.md` 해당 항목 |

### 🗂️ 직전 완료 Run 기록: `r142-account-deletion-storage` *(`R142` 계정 탈퇴 스토리지·DB 정리 파이프라인 🐳)* · **Orchestrator**: Gemini 4 Hydrogen `Medium` *(2026-12-07 등록·마감)*

- **워크트리·브랜치**: `.worktrees/r142-account-deletion-storage`, `collab/r142-account-deletion-storage` *(매니페스트 `artifacts/r142-account-deletion-storage/run.json`)*
- **명세**: [`docs/r142-account-deletion-storage-spec.md`](archive/specs/r142-account-deletion-storage-spec.md) §2(`D1`~`D10`)·§3(DB·RPC·Cron)·§4(Edge Function·문구·아키텍처)·§5(`142-1`~`142-10`)·§6.
- **리뷰 범위**: Base `445582844ef8649fc4641ccdd778bad78f62df45` ↔ Step 1 `97ed7d45e76a61c57bc256b5d4f8c21536cb0362` ↔ Step 2 `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10`.
- **DB 변경**: 있음(`sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`, `SCHEMA.sql`, `README.md`, `TESTS.sql`, `database.types.ts`). 🐳 **Docker Desktop 필요**(Step 1·3).
- **설계 경위(요약)**: 운영 `chronoledger-account-purge`가 `storage.objects` 직접 삭제 차단(`protect_delete()`)으로 계속 실패해 탈퇴 요청 1건이 `PENDING`에 정체됨(Claude Sonnet 접수, 사용자 `A-2` 선택). Gemini 4 Carbon `High`가 명세 확정(`U0`~`U3`, `D1`~`D10`: Edge Function Storage API 삭제 + `pg_net` 즉시 호출·5분 `pg_cron` 이중 트리거, 1~30분 백오프 10회 후 `MANUAL_REVIEW`)하고 Gemini 4 Hydrogen이 Run 등록함. 상세는 명세 문서 참조.

| Step | 상태 | 담당 모델 | 작업 | 비고 |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **`✅ DONE (SHA: 97ed7d45e76a61c57bc256b5d4f8c21536cb0362)`** | **GPT Codex** *(Fallback 1: Gemini 4 Neon `High — 도구에서 High 선택` / Claude Opus `High — 도구에서 High 선택`)* | 🐳 SQL·RPC·Cron·Types (`142-1`~`142-7`): `MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`(`account_deletion_webhook_config`, `set_account_deletion_webhook_config`·`invoke_account_deletion_webhook`·`dispatch_due_account_deletions`, `claim`·`mark_storage_completed`·`fail` RPC, `purge_expired_account_deletion_requests` 1인자·21테이블·savepoint 유지 + `DELETE FROM storage.objects` 제거, `request_account_deletion` 재호출 방어, `pg_cron` 교체), `SCHEMA.sql`·`README.md`·`TESTS.sql`(`R142-01`~`04`)·`database.types.ts` 동기화, 로컬 2경로 통과 | 명세 §3·§5. 허용: `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`(신규), `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`, 루트 `docs/handoff.md`·`docs/progress.md` (`supabase/**`·`src/lib/**` 수정 금지) |
| **2** | **`✅ DONE (SHA: 44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10)`** | **Gemini 4 Neon (`High` — 도구에서 High 선택)** *(Fallback 1: Claude Opus `High — 도구에서 High 선택` / GPT Codex)* | Edge Function·Client Copy·Vitest·Docs (`142-8`, `142-10`): 무의존성 `supabase/functions/purge-account-deletions/index.ts`(상수 시간 `x-webhook-secret`, BFS Storage API `user-icons` 삭제·재조회 검증, `claim`→`mark_storage`→`purge` 루프, Zero-PII 로깅), Vitest 단위 테스트, `src/lib/account-deletion.ts`·`.test.ts`(`MANUAL_REVIEW` 문구 정정), `docs/architecture.md` 갱신, `tsc`·`lint`·Vitest·`next build` 통과 | 명세 §4·§5. 허용: `supabase/functions/purge-account-deletions/index.ts`(신규), `supabase/functions/purge-account-deletions/index.test.ts` 또는 `src/lib/purge-account-deletions.test.ts`(신규), `src/lib/account-deletion.ts`·`.test.ts`, `docs/architecture.md`, 루트 `docs/handoff.md`·`docs/progress.md` (`sql/**`·`CLAUDE.md` 수정 금지) |
| **3** | **`✅ DONE (SHA: 14b2f44, main 병합 a13ed9e)`** | **Claude Opus (`High` — 도구에서 High 선택)** *(Fallback 1: Gemini 4 Carbon `High — 도구에서 High 선택` — Step 1·2 Maker와 다른 독립 모델)* | 🐳 Reviewer & Local DB + Storage API Gate (`142-9`~`142-10`): 통합 정적 리뷰(`review.json`, 권한 경계·스토리지 재귀/오류·백오프·원자성), 🐳 로컬 Supabase 2경로 + 실제 Storage API 파일 업로드·삭제·`auth.users` 영구 삭제 왕복 검증, `tsc`·`lint`·Vitest·`next build`(`test.json`), 통과 시 `main` 병합·`CLAUDE.md` 80행 동기화·문서 마감·`🚀 배포 필요(웹·데스크톱)` 고지 | 허용: `artifacts/r142-account-deletion-storage/**`, `CLAUDE.md`, 루트 운영 문서. Maker와 다른 독립 모델 |
| **4** | **`✅ DONE (2026-12-07, 사용자 확인: Edge Function 배포·운영 DB·웹훅 등록·정체 요청 COMPLETED·release.bat 배포 완료)`** | **사용자** | 명세 §6.2 5단계 무장애 적용: ① Edge Function 시크릿·배포 선행 ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 및 정체 1건(`2026-12-07 05:54 UTC`) `COMPLETED` 확인 ⑤ `release.bat` 배포 | `R142` 마감 |

#### 📝 `r142-account-deletion-storage` Step 4 (사용자 운영 적용) 완료 기록 (2026-12-07, Claude Opus `High` 기록)

- **운영 적용**: 명세 §6.2 순서대로 ① Edge Function `purge-account-deletions` 시크릿·배포(`--no-verify-jwt`) ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 ⑤ `release.bat` 배포(데스크톱 0.6.7, `35226bb`) 모두 완료함.
- **확인**: 정체 요청 `7d48c242`(2026-12-07 05:54 UTC 접수)가 1회 시도로 `COMPLETED`, 사용자·스토리지·데이터 정리 완료, 오류 코드 없음(사용자 조회 화면 확인).
- **남은 것**: 없음. `R142` 마감.

#### 📝 `r142-account-deletion-storage` Step 3 (Reviewer & 🐳 Local DB + Storage API Gate) 완료 기록 (Claude Opus `High`, 2026-12-07)

- **범위·산출물**: Base `445582844ef8649fc4641ccdd778bad78f62df45` ↔ Target `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10`(Target이 `HEAD` 조상, `git diff Target HEAD -- src sql supabase` 비어 있음 확인). 산출물 `14b2f44`(`iteration-01/review.json` `clean`·`test.json` `passed`, `run.json` `target_sha` 기록, 스키마 검증 통과). `main` 병합 `a13ed9e`(`--no-ff`, 충돌 없음, 미push).
- **정적 리뷰 (`clean`)**: SQL 어디에도 `DELETE FROM storage.objects` 없음. 21개 테이블 삭제 목록·1인자 시그니처 유지, 행별 savepoint, 클레임 별도 트랜잭션(`attempt_count`·5분 임대 커밋), 지수 백오프(1→30분)·10회 `MANUAL_REVIEW`, 중복 요청 시 상태 보존, 웹훅 설정 테이블·설정/호출 함수의 `anon`·`authenticated`·`service_role` 차단, 워커 RPC는 `service_role` 전용 모두 명세 §3대로임. Edge Function은 무의존성·상수 시간 시크릿 비교·UUID 선검증·`{user_id}/` 접두사 강제·BFS 페이지네이션·재조회 0건 확인·Zero-PII 로그로 명세 §4.1과 일치하고, 기존 `send-notifications`와 같은 `SUPABASE_SERVICE_ROLE_KEY`·`--no-verify-jwt` 구조임.
- **검증**: 🐳 업그레이드(Base `SCHEMA.sql` → 마이그레이션 2회)·신규(`SCHEMA.sql`) 두 경로 모두 `TESTS.sql` 2회 PASS(`R142` 블록 포함), 탈퇴 관련 함수 10개의 md5·실행 권한이 두 경로에서 동일, 크론 `chronoledger-account-purge`(`*/5`, `dispatch_due_account_deletions()`) 1개. **실제 로컬 Storage API 왕복**: 관리자 API로 사용자 2명 생성, 대상 `profile.webp`·`characters/<cid>.webp`와 다른 사용자 `profile.webp` 업로드 → 틀린 시크릿 `401` → 핸들러 실행 `200 {claimed:1, storageCleaned:1, completed:1, failed:0}` → 대상 객체 2→0, `auth.users`·`public.users` 삭제, 요청 `COMPLETED`(user_id NULL·타임스탬프·임대 해제), 다른 사용자 객체·계정은 그대로임. 워크트리 `tsc`·lint·Vitest 113파일 1,418건·`next build`(35/35)·`inject-csp`(30 HTML)·`check-public-pages`(14개) 통과. 병합 후 `main` `tsc`·lint·Vitest 113파일 1,418건(루트 `node_modules`에 R141 의존성이 빠져 있어 lock 기준 `npm install` 후) 통과.
- **미검증**: 탈퇴 요청 직후 `pg_net` → 배포된 Edge Function 즉시 호출 경로는 로컬에서 Edge 런타임을 띄우지 않아 확인 못 함. 사용자 Step 4 운영 확인 대상임.
- **참고**: 워크트리에 자체 `node_modules`가 있어 루트 바이너리로 돌리면 React가 두 벌 로드돼 Vitest·build가 실패함(`known-pitfalls` 기존 항목). 워크트리 바이너리로 재실행해 통과함.
- **다음**: Step 4 사용자 — 명세 §6.2 순서(① Edge Function 시크릿·배포 ② 운영 DB 마이그레이션·확인 쿼리 ③ `set_account_deletion_webhook_config` 등록 ④ `dispatch_due_account_deletions()` 실행 후 정체 1건 `COMPLETED` 확인 ⑤ `release.bat`).

#### 📝 `r142-account-deletion-storage` Step 2 완료 기록 (Gemini 4 Neon `High`, Maker, 2026-12-07)

- **Target SHA**: `44ebcd5ab3b2bcbf53d5e285aa861e31fb53fc10` (`collab/r142-account-deletion-storage`, 원격 push 안 함).
- **변경 파일 (5개, 허용 범위 준수)**: 신규 `supabase/functions/purge-account-deletions/index.ts`, 신규 `src/lib/purge-account-deletions.test.ts`, `src/lib/account-deletion.ts`, `src/lib/account-deletion.test.ts`, `docs/architecture.md` (`sql/**`·`CLAUDE.md`·`run.json` 미수정).
- **구현 요약**:
  - 외부 의존성 0개 순수 `fetch` 기반 `purge-account-deletions` Edge Function 작성(`405`·`503`·상수 시간 `x-webhook-secret` `401` 검증, UUID 선검증 및 `${userId}/` 접두사·경로 탈출 차단, `user-icons` 루트 및 `characters/` 등 하위 폴더 BFS 페이지네이션 스캔·100개 청크 삭제·재조회 0건 검증, `claim_account_deletion_requests` → `mark_account_deletion_storage_completed` → `purge_expired_account_deletion_requests` 루프 및 실패 시 `fail_account_deletion_request` 백오프 기록, `request_id`·`code`만 남기는 Zero-PII 로깅).
  - `src/lib/account-deletion.ts`의 `MANUAL_REVIEW` 문구를 명세 §4.2(`"정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다. 개인 데이터 접근은 계속 차단됩니다."`)로 정정하고 `src/lib/account-deletion.test.ts`에 전체 상태 문구 단위 테스트 추가함.
  - `src/lib/purge-account-deletions.test.ts`(7건)로 인증/설정 거절, 빈 클레임, 루트+`characters/`+100건 초과 페이지네이션·재조회 검증, 비정상 `user_id`·경로 탈출 차단, Storage 오류·잔존 파일(`STORAGE_NOT_EMPTY`)·Zero-PII 로그, 기완료 행 Storage 생략 및 `DB_PURGE_RPC_FAILED` 백오프 기록 검증함.
  - `docs/architecture.md`의 아키텍처 다이어그램·구 Netlify Functions 설명·계정 삭제 절을 R142 파이프라인으로 동기화함.
- **검증 결과 (워크트리 기준)**: `git diff --check` 통과, `npx.cmd tsc --noEmit` 통과, `npm.cmd run lint` 경고·오류 0건 통과, `npx.cmd vitest run` 113개 파일·1,418개 테스트 전원 통과(`purge-account-deletions.test.ts` 7건·`account-deletion.test.ts` 5건 포함), 루트 `.env.local` 공개 키 메모리 주입 기준 `npm.cmd run build`(정적 페이지 35/35, `postbuild` CSP 30 HTML) 및 `node scripts/check-public-pages.mjs`(14개 게임 페이지 통과, `NEXT_PUBLIC_SITE_URL` 미설정으로 sitemap/canonical 점검 스킵) 통과함.
- **미검증**: 실제 Deno 런타임·로컬 Supabase Storage API 파일 업로드·삭제·`auth.users` 영구 삭제 왕복 검증은 Step 3 🐳 게이트에서 수행함.
- **다음**: Step 3 **`Claude Opus (High — 도구에서 High 선택)`** *(Fallback 1: `Gemini 4 Carbon High — 도구에서 High 선택`, 🐳 Docker Desktop 필요)* 통합 정적 리뷰·로컬 DB + Storage API 왕복 게이트·`main` 병합·`CLAUDE.md` 80행 동기화·문서 마감임.

#### 📝 `r142-account-deletion-storage` Step 1 완료 기록 (GPT Codex, Maker, 2026-12-07)

- **Target SHA**: `97ed7d45e76a61c57bc256b5d4f8c21536cb0362` (`collab/r142-account-deletion-storage`, 원격 push 안 함).
- **변경 파일 (5개)**: `sql/migrations/MIGRATION_R142_ACCOUNT_DELETION_STORAGE.sql`, `sql/SCHEMA.sql`, `sql/README.md`, `sql/tests/TESTS.sql`, `src/types/database.types.ts`.
- **구현**: Storage 객체 직접 삭제를 제거하고 Edge Function 파이프라인용 웹훅 설정·dispatch·claim·완료 확인·재시도 RPC 및 타입을 반영함. 탈퇴 purge의 21개 테이블·행별 savepoint와 시그니처를 유지하고 cron을 dispatch RPC로 전환함.
- **검증**: 업그레이드 경로(기준 SCHEMA → R142 migration 2회)와 신규 설치 경로(R142 SCHEMA)에서 전체 `TESTS.sql`을 각각 2회 통과함. 8개 함수 정의의 migration/SCHEMA 해시 일치, `tsc --noEmit`, `npm run lint`, Vitest 112파일·1,410건, `git diff --check` 통과함.
- **Docker·파이프 확인**: 기본 권한에서 Docker named pipe 접근이 거부됐으나 승인된 읽기 전용 호출에서 Engine 실행을 확인함. 기존 `chronoledger-local`은 기준 스키마가 오래되어 전용 임시 Supabase로 2경로를 검증하고 해당 임시 스택만 중지함. 빠져 있던 `@tauri-apps/plugin-autostart@2.7.0`은 worktree `node_modules`에만 복원했으며 package 파일은 바꾸지 않음.
- **다음**: Step 2 `Gemini 4 Neon (High — 도구에서 High 선택)`이 Edge Function·클라이언트 문구·Vitest·`architecture.md`를 구현함. 이후 Step 3 `Claude Opus (High — 도구에서 High 선택)` 통합 리뷰·🐳 게이트임.
