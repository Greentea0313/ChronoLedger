# R143 데스크톱 실행 파일명 `GachaNote.exe` 변경·자동 실행 경로 이전 명세서 (`r143-desktop-exe-rename`)

> 작성: Claude Opus (`High`), Chief Architect(Step 1), 2026-12-07. 구현은 Step 2 Maker, 리뷰는 명세 작성자와 다른 모델(Step 3)이 맡음(`collaboration.md` §2.1 5항).
> 근거 조사: 설치본 `0.6.7` 레지스트리·버전 리소스 조사(handoff 예약·보류·안건 표 `R143` 행), 잠금 버전 소스 확인 — `@tauri-apps/cli` 2.12.1 NSIS 템플릿, `tauri-utils` 2.10.1(`mainBinaryName`), `tauri-plugin-autostart` 2.7.0·`auto-launch` 0.6.1(Windows), `tauri-plugin-updater` 2.14.1, `tauri-plugin-single-instance` 2.5.3.
> 관련 파일: [`src-tauri/tauri.conf.json`](../../../src-tauri/tauri.conf.json), [`src-tauri/Cargo.toml`](../../../src-tauri/Cargo.toml), [`src-tauri/src/lib.rs`](../../../src-tauri/src/lib.rs), [`src/components/settings/desktop-autostart-card.tsx`](../../../src/components/settings/desktop-autostart-card.tsx), [`docs/desktop-release.md`](../../desktop-release.md).

---

## 0. 문제와 범위

| 항목 | 내용 |
| :--- | :--- |
| **현상** | 작업 관리자 `시작 앱` 탭에 자동 실행 항목이 이름 `app`·게시자 빈칸으로 보임(사용자 확인, 2026-12-07). |
| **조사 결과** | `Run` 값 이름·`FileDescription`·`ProductName`·`MuiCache` 이름은 이미 `GachaNote`임. `app`으로 남은 것은 실행 파일명 `app.exe`(Cargo 패키지명 `app`)뿐임. |
| **목표** | 실행 파일명을 `GachaNote.exe`로 바꾸고, 기존 사용자의 자동 실행 등록이 업데이트 뒤에도 끊기지 않게 함. |
| **범위 밖** | 게시자 빈칸(코드 서명 인증서가 있어야 채워짐), Cargo 패키지·라이브러리 이름(`app`·`app_lib`) 변경, 웹/PWA. |
| **DB 변경** | 없음(🐳 불필요). |
| **릴리스 영향** | 있음(`src-tauri/**`) → `main` 병합 시 `🚀 배포 필요(웹·데스크톱)` 고지. |

---

## 1. 조사로 확인한 사실

| # | 대상 | 확인 내용 | 설계에 주는 의미 |
| :-: | :--- | :--- | :--- |
| `F1` | `tauri.conf.json` `mainBinaryName` | `tauri build`가 cargo 산출물 이름을 이 값으로 바꾸고 번들에도 그 이름을 씀(확장자 없이 적음). | Cargo 이름을 건드리지 않고 exe명만 바꿀 수 있음. `cargo test`·`app_lib` 영향 없음. |
| `F2` | NSIS 설치 프로그램(업데이트 포함) | 설치 때 `Uninstall\GachaNote`의 `MainBinaryName` 값(현재 `app.exe`)을 읽어 새 이름과 다르면 `$INSTDIR\app.exe`를 지우고 새 이름을 저장함. 시작 메뉴 바로 가기가 옛 exe를 가리키면 새 exe로 고침. 딥링크(`gachanote://`)·`DisplayIcon` 레지스트리는 매번 새 경로로 씀. | 옛 exe 삭제·바로 가기·프로토콜 이전은 설치 프로그램이 이미 처리함. 별도 NSIS 훅 불필요. |
| `F3` | NSIS `CheckIfAppIsRunning` | 실행 중 확인은 **새 이름**(`GachaNote.exe`)만 봄. | 옛 `app.exe`가 실행 중이면 설치 프로그램이 닫지 못함(§4 한계 `L1`). |
| `F4` | 업데이터(Windows) | 설치 프로그램을 `/UPDATE` 패시브로 띄운 직후 앱이 `exit(0)`으로 종료되고, 설치 뒤 새 exe를 원래 인자(`--autostart` 포함)로 다시 실행함. | 앱 안 업데이트 경로에서는 옛 exe가 잠기지 않아 삭제됨. 재실행되는 새 exe가 §3의 경로 복구를 바로 수행함. |
| `F5` | 자동 실행 등록(`auto-launch` 0.6.1) | `HKCU\...\Run`에 값 이름 `GachaNote`(제품명), 데이터 `"<exe 경로>" --autostart`로 씀. `is_enabled()`는 **값이 있는지**와 `StartupApproved\Run` 상태만 보고 경로는 보지 않음. `enable()`은 HKLM을 먼저 시도하고(권한 없으면 HKCU) `StartupApproved`를 "사용"으로 덮어씀. | 이름 변경 뒤에도 값 이름은 같아 중복 항목은 생기지 않지만, 데이터는 지워진 `app.exe`를 가리킴 → 부팅 자동 실행이 조용히 끊기고 설정 토글은 계속 "켜짐"으로 보임. `enable()` 재호출로 고치면 작업 관리자에서 사용자가 끈 상태를 덮어쓰거나 관리자 권한 실행 시 HKLM 중복이 생길 수 있음. |
| `F6` | 단일 실행·저장 위치 | 단일 실행 뮤텍스·창 클래스는 `identifier`(`com.gachanote.app`) 기반이고, WebView2 데이터·`desktop-prefs.json`도 `identifier` 폴더에 있음. | exe명이 바뀌어도 로그인 세션·설정·단일 실행은 유지됨. |
| `F7` | 런타임 딥링크 등록 | 앱이 시작할 때마다 `register_all()`로 `gachanote://` 명령을 현재 exe로 다시 씀. | 별도 이전 작업 불필요. |

---

## 2. 결정 (`D1`~`D5`)

| # | 결정 | 이유 |
| :-: | :--- | :--- |
| `D1` | `tauri.conf.json` 최상위에 `"mainBinaryName": "GachaNote"`를 추가함. `Cargo.toml` `[package] name`·`[lib] name`·`productName`·`identifier`는 바꾸지 않음. | `F1`·`F6`. Cargo 이름을 바꾸면 lock·테스트·라이브러리 경로까지 흔들림. `[[bin]] name`은 tauri CLI 바이너리 탐색과 어긋날 위험이 있어 쓰지 않음. |
| `D2` | 옛 `app.exe` 삭제·바로 가기·프로토콜 이전은 Tauri 기본 NSIS 설치 프로그램에 맡기고 `installerHooks`는 추가하지 않음. | `F2`. 훅에서 `CheckIfAppIsRunning`을 한 섹션에 두 번 넣으면 레이블 충돌 위험이 있고, 이득은 `L1` 한 번뿐인 경우에 그침. |
| `D3` | **자동 실행 경로 복구**: Windows 릴리스 빌드에서 앱 시작 시 한 번, `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`의 값(이름 = `app.package_info().name`, 즉 `GachaNote`)을 읽음. ① 값이 없으면 아무것도 안 함(사용자가 끈 상태 보존) ② 값의 실행 파일 경로가 현재 exe(`std::env::current_exe()`)와 같으면(대소문자 무시) 아무것도 안 함 ③ 다르거나 경로를 읽을 수 없으면 **같은 값의 데이터만** `"<현재 exe>" --autostart`로 덮어씀. | `F5`. 플러그인 `enable()`을 쓰지 않아 `StartupApproved`(작업 관리자에서 끈 상태)·HKLM을 건드리지 않고, 경로가 맞으면 쓰기 자체를 하지 않음. 값 이름이 같아 중복 항목이 생기지 않음. 설치 폴더가 바뀐 경우도 함께 복구됨. |
| `D4` | `D3`은 `#[cfg(all(windows, not(debug_assertions)))]`에서만 실행함. 실패는 `log::warn!`만 남기고 앱 시작을 막지 않음. | `npm run tauri dev`(디버그 `app.exe`)가 설치본의 자동 실행 등록을 개발용 exe로 바꿔 버리는 것을 막음. |
| `D5` | 설정 카드(`desktop-autostart-card.tsx`)·권한(`capabilities/default.json`)·`--autostart` 처리·트레이·알림 폴링은 바꾸지 않음. | `is_enabled()` 의미가 그대로이고 `D3`이 경로만 맞춤. |

### 2.1 `D3` 세부 규칙

- **레지스트리 접근**: `auto-launch`가 이미 쓰는 `windows-registry` 0.6.1을 `Cargo.toml`의 `[target.'cfg(windows)'.dependencies]`에 직접 의존성으로 추가함(잠금 버전 그대로, 새 크레이트 다운로드 없음). 키는 `CURRENT_USER.open(...)`으로 읽고, 덮어쓸 때만 쓰기 권한으로 엶. 키가 없으면 새로 만들지 않음.
- **명령줄 파싱(순수 함수, 단위 테스트 대상)**:
  - `autostart_command_exe(command: &str) -> Option<&str>`: 앞뒤 공백을 무시함. `"`로 시작하면 다음 `"`까지를 경로로, 아니면 첫 공백 전까지를 경로로 돌려줌. 빈 문자열이나 닫는 따옴표가 없으면 `None`.
  - `autostart_command_matches_exe(command: &str, exe_path: &str) -> bool`: 위 결과가 `exe_path`와 ASCII 대소문자 무시로 같을 때만 `true`. `None`이면 `false`.
  - `build_autostart_command(exe_path: &str) -> String`: `"\"{exe_path}\" {AUTOSTART_ARG}"`. `auto-launch`의 `build_command_line` 결과와 같은 형식임(경로에 `"`가 있으면 만들지 않고 복구를 건너뜀).
- **호출 위치**: `setup`의 `#[cfg(desktop)]` 블록 안, 트레이 생성 전에 `repair_autostart_path(app.handle())`를 한 번 호출함. 별도 스레드나 재시도는 두지 않음.

---

## 3. 시나리오별 기대 동작

| # | 상황 | 기대 결과 |
| :-: | :--- | :--- |
| `S1` | 자동 실행 켬 + 앱 안 업데이트(패시브) | 설치 프로그램이 `app.exe` 삭제 → 새 `GachaNote.exe`가 다시 실행되며 `D3`으로 `Run` 값을 새 경로로 고침 → 다음 부팅부터 트레이 상주. 시작 앱 항목은 1개. |
| `S2` | 자동 실행 끔 + 업데이트 | `Run` 값이 없어 `D3`은 아무것도 안 함. 토글은 "꺼짐" 유지. |
| `S3` | 작업 관리자에서 자동 실행을 "사용 안 함"으로 둔 상태 + 업데이트 | `Run` 값은 있으므로 경로만 고치고 `StartupApproved`는 그대로 둠 → 여전히 "사용 안 함". 나중에 다시 켜도 새 경로로 실행됨. |
| `S4` | 새로 설치한 사용자 | `Run` 값 없음 → 아무것도 안 함. 토글로 켜면 플러그인이 `GachaNote.exe` 경로로 등록함. |
| `S5` | 개발 실행(`tauri dev`) | `D4`로 복구 코드가 컴파일되지 않음. |
| `S6` | 삭제(제거 프로그램) | 기존 NSIS 동작 그대로 `Run`의 `GachaNote` 값을 지움(업데이트 모드 제외). |

---

## 4. 알려진 한계 (수용)

- `L1`: 옛 `app.exe`가 트레이에서 실행 중일 때 사용자가 **설치 파일을 직접 내려받아** 실행하면, 설치 프로그램이 옛 exe를 닫지 못해(`F3`) 잠긴 `app.exe`가 남을 수 있음. 이때 새 exe를 실행해도 단일 실행 규칙 때문에 옛 창이 앞으로 올 뿐이어서, 트레이에서 종료하고 다시 실행해야 새 버전·`D3` 복구가 적용됨. 이름을 바꾸는 첫 업데이트 한 번에만 해당하고, 앱 안 업데이트(`S1`)에서는 생기지 않음. 남은 `app.exe`는 아무 곳에서도 참조되지 않음.
- `L2`: 작업 관리자 `시작 앱` 이름이 exe명을 따른다는 것은 관찰에서 나온 추정임. Step 4에서 `GachaNote`로 바뀌는지 확인하고, 그대로 `app`이면 별도 후속으로 원인을 다시 조사함.
- `L3`: 게시자 빈칸은 코드 서명 없이는 해결되지 않음(범위 밖).

---

## 5. 인수 기준 (`143-1`~`143-8`)

| ID | Step | 기준 |
| :--- | :-: | :--- |
| `143-1` | 2 | `src-tauri/tauri.conf.json`에 `"mainBinaryName": "GachaNote"`만 추가됨. `productName`·`identifier`·`version`·번들·업데이터 설정은 그대로임. `Cargo.toml` `[package]`·`[lib]` 이름 그대로임. |
| `143-2` | 2 | `Cargo.toml`에 `[target.'cfg(windows)'.dependencies] windows-registry = "0.6.1"`만 추가됨. `Cargo.lock`은 `app` 패키지 의존성 목록에 `windows-registry` 한 줄만 늘고 새 패키지·버전 변경이 없음. |
| `143-3` | 2 | `src-tauri/src/lib.rs`에 §2.1의 순수 함수 3개가 있고, `cargo test` 단위 테스트가 다음을 확인함: 따옴표 경로+`--autostart` 파싱, 따옴표 없는 옛 형식 파싱, 공백 포함 경로, 닫는 따옴표 없음·빈 문자열 → `None`, 옛 `...\app.exe` 대 현재 `...\GachaNote.exe` 불일치, 대소문자만 다른 경로 일치, `build_autostart_command` 결과가 `"C:\...\GachaNote.exe" --autostart` 형식. |
| `143-4` | 2 | `repair_autostart_path`가 `#[cfg(all(windows, not(debug_assertions)))]`에서만 실제 동작하고(그 밖에는 빈 함수), §2 `D3` ①~③ 규칙대로만 HKCU `Run` 값 데이터를 씀. `StartupApproved`·HKLM·플러그인 `enable()`/`disable()`을 호출하지 않음. 오류는 `log::warn!`만 남김. |
| `143-5` | 2 | `src/**`·`src-tauri/capabilities/**`·`package.json`·`public/**`·`sql/**`는 바뀌지 않음. NSIS `installerHooks` 추가 없음. |
| `143-6` | 2 | `docs/architecture.md`의 `src-tauri/src/lib.rs` 항목(47행 부근)이나 데스크톱 자동 업데이트 항목(92행 부근)에 실행 파일명 `GachaNote.exe`와 시작 시 자동 실행 경로 복구를 한두 줄로 반영함. |
| `143-7` | 2·3 | `cargo check`·`cargo test`(`src-tauri`), `tsc`·`lint`·Vitest·`next build` 통과. 서명 키 없이 `npx tauri build --config "{\"bundle\":{\"createUpdaterArtifacts\":false}}"`로 NSIS 설치 파일을 만들고 `src-tauri/target/release/GachaNote.exe`가 생기는지 확인함(빌드 산출물은 커밋하지 않음). 이 PC에서 빌드가 불가하면 `skipped`로 기록하고 사유를 남김. |
| `143-8` | 4 | 사용자: `release.bat` 배포 → 자동 실행이 켜진 기존 설치본을 앱 안 업데이트로 올림 → 설치 폴더에 `GachaNote.exe`만 있고 `app.exe`가 없음 → `reg query HKCU\Software\Microsoft\Windows\CurrentVersion\Run /v GachaNote` 데이터가 `GachaNote.exe`를 가리킴 → 재부팅 후 트레이 상주·알림 확인 → 작업 관리자 `시작 앱` 이름(`L2`)·항목 1개 확인 → 시작 메뉴 바로 가기 실행·설정 토글 표시·로그아웃 후 브라우저 로그인 딥링크 복귀 정상. |

---

## 6. Step 2 허용 파일

- `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `docs/architecture.md`, 루트 `docs/handoff.md`·`docs/progress.md`.
- 그 밖의 파일은 수정 금지. 특히 `src/**`, `src-tauri/capabilities/**`, `package.json`(버전 포함), `sql/**`, `public/sw.js`.
