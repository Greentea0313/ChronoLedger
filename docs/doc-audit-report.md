# 주간 문서 감사 보고서 (2026-11-30)

## 개요

- **대상 기간**: 2026-11-23 ~ 2026-11-30 (최근 7일)
- **갱신 파일**: `docs/handoff.md`·`progress.md`·`changelog.md`·`to-do.md`, `docs/archive/*` 10건, `artifacts/r118-payment-notification-popup/**` (미커밋 변경 없음)
- **원격 동기화**: 로컬 `main`이 `origin/main` 대비 ahead 2 / behind 27임. 원격에 `R119`(갤럭시 출석 알림·Tauri 트레이) 관련 커밋이 있으며, 로컬 문서에는 아직 반영되지 않음. 이 감사는 로컬 `main` 기준으로 수행함(pull 하지 않음).

## 통과 항목

- **SHA 실재**: 문서에 인용된 주요 SHA 16건(`959c8c8`·`af624ea`·`df6af75`·`bbf5114`·`9268bf0`·`5e63007`·`2829bb7`·`a83503a`·`c52705c`·`35d43b6`·`7f2e4d9`·`b161592`·`35f4461`·`065fe4a`·`442fb69`·`ac752b6`) 모두 존재함.
- **문체**: `handoff.md`·`progress.md`·`changelog.md`·`to-do.md`에서 `~습니다`·`~입니다`·`~해요` 종결 위반 없음(백틱·따옴표 내부 제외).
- **위치 규칙**: `docs/` 내 `brain/` 등 외부 세션 경로 기록 없음.
- **handoff 범위**: 직전 완료 Run 1개(`R118`)만 유지함. 활성 Run(`R116`)·예약 요약 표 구성 정상.
- **SQL 동기화**: 최근 7일 `sql/` 변경 없음 → 해당 점검 생략.

## 경고·불일치 (보고만 함)

1. **깨진 상대 링크 2건 (`docs/progress.md`)**
   - 11행: `r118-payment-notification-report-popup-spec.md` → 실제 위치 `docs/archive/`임(커밋 `c9dc373`에서 이동).
   - 57행: `r110-desktop-auto-update-spec.md` → 실제 위치 `docs/archive/`임.
   - 조치 필요: 링크 경로를 `archive/…`로 수정(사용자 지시 시).
2. **`docs/to-do.md` R118 상태 불일치**: 73행 `R118`이 `[ ]`이며 문구에 `Step 4 사용자 대기`가 남아 있으나, `handoff.md`는 Step 4 사용자 확인 완료(2026-11-29)로 기록함. 75행 하위 항목 `[ ] 사용자 확인: 배포…`도 미갱신 상태임.
3. **`docs/to-do.md` 완료 표시 R 항목의 미체크 하위 항목**: `R113`(66행)·`R114`(68행)·`R115`(70행)·`R117`(72행)은 본문에 사용자 확인 완료로 적혀 있으나 하위 `[ ] 사용자 확인`이 남아 있음. 체크 갱신 여부 확인 필요.
4. **원격과 로컬 불일치**: `origin/main`이 27커밋 앞서 있음(`R119` 관련, `desktop-v0.4.0` 릴리스 포함). 사용자 확인 후 동기화 필요함.
5. **정리 후보 워크트리 (`git worktree list`)**: `r107a-server-subscription-generation`·`r110-desktop-auto-update`·`r113-data-export`·`t4-rust-build-and-lock` 4건은 모두 병합 완료 Run임(정리 후보). 병합된 `r118` 워크트리는 목록에 없음.

## 이관한 항목

- 없음. 이유: ① `handoff.md`에 초과 완료 Run 기록 없음, ② `progress.md`·`changelog.md` 최고(最古) 항목이 2026-11-16으로 약 2주 이내임, ③ `to-do.md`의 완료 `R` 항목은 모두 미완료 하위 항목(또는 `남음` 문구)을 가져 이관 불가임.

## 확인 필요 항목 (총 5건)

- 깨진 링크 2건, `R118` 상태 불일치 1건, 하위 체크 불일치(`R113`·`R114`·`R115`·`R117`) 1건, 원격 behind 27 동기화·워크트리 정리 1건.
