# R149 알파·베타 채널 분리 명세

- 상태: 설계 결정(2026-12-14 사용자 승인 「main=베타 채널」), Carbon 교차 검증 조건부 승인(PR #34 `#issuecomment-7685994084`, P2 3건·P3 3건·P4 2건 반영), 1차 구현 PR #36 병합. 2026-12-14 사용자 결정 「혼합안」으로 D8 추가(운영 주소 관리자 베타 플래그), Carbon 교차 검증 반영 D9 추가(토글·게이트·누락 방지)
- 결정 모델: Claude Opus (High), 직접 요청
- 이 문서만으로 구현 규격이 완결됨. 사용자 검토용 비교표는 저장소 밖 설계안 문서(참고용)에 있음

## 1. 목표

- 알파: 일반 유저용 운영 버전
- 베타: 관리자 계정만 쓰는 선행 버전
- 진행 중 기능(R148 투어 등)을 베타에서 먼저 확인한 뒤 알파로 내보냄
- 관리자는 운영 주소 하나로 들어가도 베타 기능을 봄(D8, 베타 주소 PIN 부담 제거)

## 2. 결정

- **D1 채널 = Cloudflare Pages 환경**
  - 알파: Production branch `release` → `https://gacha-note.pages.dev` (R132 그대로)
  - 베타: Preview branch `main` → `https://main.gacha-note.pages.dev`
  - 다른 브랜치·PR Preview도 베타 채널로 빌드됨. Google 로그인은 `main.gacha-note.pages.dev`만 지원하고, 그 밖의 Preview는 이메일 로그인으로 확인함(Redirect URL 와일드카드는 허용하지 않음)
- **D2 빌드 변수 `NEXT_PUBLIC_APP_CHANNEL`**
  - Production 탭 `alpha`, Preview 탭 `beta`. 미설정·그 밖의 값이면 `alpha`(안전 기본값) → CI·데스크톱 태그 빌드는 항상 알파
  - 판정은 `src/lib/app-channel.ts`의 `isBetaChannel()` 하나로만 함
- **D3 접근 통제 2중**
  - 엣지: Cloudflare Pages Preview 배포에 Cloudflare Access 정책(관리자 이메일만 허용)
  - 앱: 베타 채널에서 아래 가드(§4 G1~G4) 적용, 상단 `BETA` 배지
  - 보안 경계는 기존 RLS·`SECURITY DEFINER` RPC 그대로임. 앱 가드는 UX 통제이며, 관리자 전용 신규 권한은 반드시 DB(`app_metadata.role`)에서 판정함
- **D4 단일 Supabase 유지**
  - 베타용 마이그레이션은 운영 DB에 먼저 적용하고 알파 코드와 호환되는 추가형(테이블·컬럼·RPC 추가)만 허용
  - 삭제·이름 변경·시그니처 변경은 알파 배포 뒤 별도 단계(expand → release → contract)
- **D5 데스크톱은 알파 단일 채널 유지**. 베타 데스크톱은 별도 앱 ID·업데이트 endpoint가 필요해 보류
- **D6 베타 전용 기능 노출**: 기능을 `useBetaFeatures()`(D8)로 감싸 `main`에 병합함. 알파 빌드의 일반 유저에겐 숨겨짐. 졸업 시 분기 제거 커밋 후 `release.bat`
  - `isBetaChannel()`은 베타 주소 자체의 동작(가드·SW·게스트·푸시)에만 씀. 기능 노출 판정에는 쓰지 않음
- **D8 운영 주소 관리자 베타 플래그**(2026-12-14 사용자 결정 「혼합안」)
  - 판정: `useBetaFeatures()` = `isBetaChannel()`이면 `true`, 아니면 `isLoading === false`·`user` 있음·`isProfileLoading === false`·`role === 'admin'`·D9 토글 켜짐일 때만 `true`
  - 관리자 판정은 `users.role`(현행 `useAuth().role`) 그대로 씀. 프로필 조회 전에는 `false` → 일반 유저에게 베타가 잠깐 보이는 일 없음
  - UX 통제임. 관리자 전용 DB 쓰기를 동반하는 베타 기능은 클라이언트 플래그와 무관하게 RLS·`SECURITY DEFINER` RPC에서 현행 기준(`app_metadata.role` OR `users.role`)으로 다시 검증함. 클라이언트 판정을 `app_metadata.role` 단독으로 바꾸지 않음(Carbon: `users.role`→JWT 동기화 트리거가 없어 `/admin`과 불일치 위험). 베타 코드는 운영 번들에 실려 나감(리뷰 P4-1)
  - 베타 기능은 플래그가 꺼져 있을 때 조회·부수 효과가 없도록 컴포넌트 경계에서 감쌈
  - 베타 주소(D1)는 유지: 운영 배포 전 `main` 상태를 확인할 때만 씀(PIN은 이때만)
  - 「베타 기능 보기」 토글은 D9로 추가함(Carbon 교차 검증 반영)
- **D9 관리자 「베타 기능 미리보기」 토글과 누락 방지 장치**(2026-12-14 Carbon 교차 검증 반영)
  - 토글: DB 변경 없이 기기별 localStorage 키 `chronoledger:admin-beta-preview:v1` 하나. 운영 빌드(웹·데스크톱)에서 프로필 조회가 끝난 관리자에게만 설정 화면(개인 탭)에 노출. 기본값 꺼짐(opt-in). 베타 빌드는 토글 없이 항상 켜짐
  - 목적: 관리자가 운영 주소에서 일반 유저 화면을 대조하고, 베타 기능 장애 시 재배포 없이 즉시 끄는 스위치(kill switch)
  - 표시: 베타 빌드는 상단 `BETA`, 운영 빌드에서 토글이 켜진 관리자는 상단 `BETA 미리보기`
  - 단일 게이트: 베타 기능은 `<BetaFeatureGate>`(`src/components/beta/beta-feature-gate.tsx`)로만 감쌈. 게이트가 꺼져 있으면 자식을 마운트하지 않고, 자식 예외는 내장 ErrorBoundary가 잡아 `null`을 그리고 `console.error`로 남김(주변 알파 화면 유지). 컴포넌트에서 `role === 'admin'`을 직접 비교해 베타 노출을 정하지 않음(졸업 시 `git grep BetaFeatureGate`로 전수 제거)
  - 훅·번들 격리: 베타 전용 훅·`useEffect`·전역 리스너는 게이트 안쪽 자식 컴포넌트에만 둠. 큰 베타 기능(R148 투어 등)은 `next/dynamic(..., { ssr: false })`로 분리해 게이트가 꺼진 사용자는 청크를 불러오지 않게 함
  - 새 라우트: 정적 export는 `src/app/**/page.tsx`를 운영에도 생성하므로, 베타 전용 페이지는 본문을 `<BetaFeatureGate fallback={<리다이렉트 />}>`로 감싸고 `sitemap.ts`에서 뺌
  - 테스트 의무(베타 기능 PR마다 3건): ① 운영 빌드 + 비관리자·게스트 → 베타 DOM·전역 리스너 0건 ② 운영 빌드 + 관리자 + 토글 꺼짐 → 베타 DOM 0건 ③ 베타 빌드 또는 운영 빌드 + 관리자 + 토글 켜짐 → 정상 렌더, 자식 예외 시 주변 화면 유지
- **D7 베타는 서비스 워커를 등록하지 않음**(Carbon P3-1). Access 리다이렉트와 `sw.js`·`manifest.json` 갱신 충돌을 피하고, 베타는 선행 검증용이라 오프라인 캐시가 필요 없음. 이미 등록된 SW가 있으면 해지함

## 3. 부수 영향

- localStorage·캐시: origin이 달라 알파와 충돌 없음. 베타는 SW 미등록(D7)이라 오프라인 읽기 캐시 없음
- 푸시 알림: 베타에서 기기 웹 푸시 구독/해지 섹션만 숨김(§4 G5). 알림 종류 토글(`notification_settings`)은 유지
- 사용 통계(R146): 클라이언트(`usage-tracker.ts`)·서버(마이그레이션) 양쪽 admin 제외 로직이 있어 베타 오염 없음
- 실데이터: 베타도 운영 DB를 씀. 관리자 본인 데이터만 영향받음

## 4. 구현 범위 (별도 PR)

- `src/lib/app-channel.ts`(신규)와 테스트
- **G0 프로필 로딩 상태**(Carbon P2-1): `AuthContext`에 `isProfileLoading` 추가
  - `user`가 있으면 `fetchProfile` 완료 전까지 `true`, 행 없음·오류도 `false`로 끝냄(무한 로딩 금지)
  - `role` 판정은 `users.role`만 씀. `user.app_metadata.role` 보조 판정은 하지 않음(현행 클라이언트 판정과 일치)
- **G1 대시보드 가드** `src/app/dashboard/layout.tsx`(베타 한정)
  - `!user`면 자식 렌더·`syncGuestClientPlatform()` 전에 `/auth`로 이동
  - `isLoading || isProfileLoading` 동안 자식 대신 로딩 표시. `syncUserClientPlatform`·`startUsageTracking`도 이 상태가 끝난 뒤, 관리자일 때만 실행
  - `role !== 'admin'`이면 퇴출: `stopUsageTracking()`(버퍼 폐기) → `supabase.auth.signOut()` → 안내 문구와 함께 `/auth`. 일반 `handleLogout`(flush·푸시 해지)은 쓰지 않음
- **G2 관리자 화면 가드** `src/app/admin/layout.tsx`(Carbon P3-3): G0 상태를 함께 기다리고, 베타 비관리자는 G1과 같은 퇴출 경로를 바로 탐(`/dashboard` 경유 없음). 알파 동작은 `isProfileLoading` 대기만 추가
- **G3 게스트·가입 진입 차단**(Carbon P2-2, 베타 한정)
  - `src/app/page.tsx` 「게스트로 둘러보기」 링크 숨김
  - `src/app/auth/page.tsx` 「게스트로 일정 둘러보기」·「회원가입」 버튼 숨김
  - `src/app/auth/signup/page.tsx` 진입 시 `/auth`로 이동
- **G4 배지** `src/components/layout/topbar.tsx`에 `BETA` 표시
- **G5 푸시 구독 섹션** `src/components/settings/notification-settings-card.tsx`: 기기 웹 푸시 구독/해지 섹션만 「베타에서는 사용하지 않음」 한 줄로 대체
- **G6 SW 미등록** `src/components/pwa/service-worker-register.tsx`: 베타면 등록하지 않고 기존 등록을 해지함(D7)
- 문서: `docs/desktop-release.md` §2.3(신설), `docs/architecture.md`, `docs/known-pitfalls.md`

## 5. 사용자 설정 (클라우드 불가, 1회)

1. Cloudflare Pages → Settings → Environment variables: Production `NEXT_PUBLIC_APP_CHANNEL=alpha`, Preview `beta`
2. Cloudflare Pages → Settings → General → Access policy 켜고 관리자 이메일만 허용
3. Supabase Authentication → URL Configuration → Redirect URLs에 `https://main.gacha-note.pages.dev/**` 추가(D1에 따라 그 밖의 Preview는 넣지 않음)

## 6. 수용 기준

- 알파 빌드(`NEXT_PUBLIC_APP_CHANNEL` 미설정·`alpha`)에서 베타 전용 기능·배지가 보이지 않고 게스트·가입·SW 동작이 현행과 같음
- 베타 빌드에서
  - 미로그인 `/dashboard/**` 진입 → 자식 렌더·게스트 플랫폼 기록 없이 `/auth`
  - 비관리자 로그인 → 플랫폼 기록·사용 통계 시작 없이 퇴출, `/admin/**`도 같음
  - 관리자는 로그인·새로고침 직후(`role` 조회 중)에도 퇴출되지 않음
  - 랜딩·인증 화면에 게스트·가입 버튼 없음, `/auth/signup` 진입 시 `/auth`
  - `BETA` 배지 표시, 푸시 구독 섹션만 대체, SW 미등록
- 위 항목 Vitest로 확인, tsc·lint 통과
- 더미 변수 빌드를 `NEXT_PUBLIC_APP_CHANNEL` 미설정과 `beta` 두 번 실행해 정적 export·`postbuild` CSP 주입(`scripts/inject-csp.mjs`) 모두 통과(Carbon P4-2)

## 7. 실행 순서와 R148 연계

1. 사용자 §5 설정(환경 변수·Cloudflare Access·Redirect URL)
2. R149 구현 PR 병합(Opus 범위: 브라우저 라이프사이클·비동기 경합, 다른 모델 리뷰 필요)
3. D8·D9 구현 PR: `src/lib/use-beta-features.ts`(훅·토글 저장소), `<BetaFeatureGate>`, 설정 화면 토글 카드, 상단 배지(`BETA`/`BETA 미리보기`)와 테스트
4. R148 투어를 `<BetaFeatureGate>`와 `next/dynamic`으로 감싸 병합 → 배포 후 운영 주소에서 관리자만 15단계 확인 → 분기 제거 후 알파 배포

### 7.1 D8·D9 수용 기준

- 운영 빌드에서 관리자(프로필 조회 완료)이고 토글이 켜졌을 때만 `useBetaFeatures() === true`. 토글 꺼짐·비관리자·게스트·조회 중은 `false`
- 베타 빌드에서는 항상 `true`
- 토글 카드는 운영 빌드의 로드된 관리자에게만 보이고, 바꾸면 새로고침 없이 배지·게이트에 바로 반영됨
- 운영 빌드 관리자 + 토글 켜짐이면 `BETA 미리보기`, 베타 빌드면 `BETA`, 그 밖엔 배지 없음
- `<BetaFeatureGate>`가 D9 테스트 3건을 만족함
