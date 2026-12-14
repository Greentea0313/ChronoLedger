# R149 알파·베타 채널 분리 명세

- 상태: 설계 결정(2026-12-14 사용자 승인 「main=베타 채널」), 구현 전 Carbon 교차 검증 대기
- 결정 모델: Opus (High), 직접 요청
- 검토용 문서: [알파·베타 버전 분리 설계안](https://claude.ai/artifact/QsU5CrAVd77EvZyAg5hQqp)

## 1. 목표

- 알파: 일반 유저용 운영 버전
- 베타: 관리자 계정만 쓰는 선행 버전
- 진행 중 기능(R148 투어 등)을 베타에서 먼저 확인한 뒤 알파로 내보냄

## 2. 결정

- **D1 채널 = Cloudflare Pages 환경**
  - 알파: Production branch `release` → `https://gacha-note.pages.dev` (R132 그대로)
  - 베타: Preview branch `main` → `https://main.gacha-note.pages.dev`
  - 다른 브랜치·PR Preview도 베타 채널로 빌드됨
- **D2 빌드 변수 `NEXT_PUBLIC_APP_CHANNEL`**
  - Production 탭 `alpha`, Preview 탭 `beta`. 미설정이면 `alpha`로 간주(안전 기본값)
  - 판정은 `src/lib/app-channel.ts`의 `isBetaChannel()` 하나로만 함
- **D3 접근 통제 2중**
  - 엣지: Cloudflare Pages Preview 배포에 Cloudflare Access 정책(관리자 이메일만 허용)
  - 앱: 베타 채널에서 로그인 후 `role !== 'admin'`이면 안내 후 로그아웃, 게스트 진입 숨김, 상단 `BETA` 배지
  - 보안 경계는 기존 RLS·`SECURITY DEFINER` RPC 그대로임. 앱 가드는 UX 통제이며, 관리자 전용 신규 권한은 반드시 DB(`app_metadata.role`)에서 판정함
- **D4 단일 Supabase 유지**
  - 베타용 마이그레이션은 운영 DB에 먼저 적용하고 알파 코드와 호환되는 추가형(테이블·컬럼·RPC 추가)만 허용
  - 삭제·이름 변경·시그니처 변경은 알파 배포 뒤 별도 단계(expand → release → contract)
- **D5 데스크톱은 알파 단일 채널 유지**. 베타 데스크톱은 별도 앱 ID·업데이트 endpoint가 필요해 보류
- **D6 베타 전용 기능 노출**: 기능을 `isBetaChannel()`로 감싸 `main`에 병합함. 알파 빌드에선 숨겨짐. 졸업 시 분기 제거 커밋 후 `release.bat`

## 3. 부수 영향

- PWA·서비스 워커·오프라인 캐시·localStorage: origin이 달라 충돌 없음
- 푸시 알림: 베타 origin 구독이 따로 생겨 중복 알림 가능 → 베타에서 푸시 구독 UI 숨김
- 사용 통계(R146): admin 제외 로직이 있어 베타 오염 없음
- 실데이터: 베타도 운영 DB를 씀. 관리자 본인 데이터만 영향받음

## 4. 구현 범위 (Carbon 검증 후 별도 PR)

- `src/lib/app-channel.ts`(신규)와 테스트
- `src/app/dashboard/layout.tsx` 베타 관리자 가드, 인증 화면 게스트 버튼 숨김, `src/components/layout/topbar.tsx` 배지, 푸시 구독 UI 숨김
- 문서: `docs/desktop-release.md` §2.2, `docs/architecture.md`, `docs/known-pitfalls.md`

## 5. 사용자 설정 (클라우드 불가, 1회)

1. Cloudflare Pages → Settings → Environment variables: Production `NEXT_PUBLIC_APP_CHANNEL=alpha`, Preview `beta`
2. Cloudflare Pages → Settings → General → Access policy 켜고 관리자 이메일만 허용
3. Supabase Authentication → URL Configuration → Redirect URLs에 `https://main.gacha-note.pages.dev/**` 추가

## 6. 수용 기준

- 알파 빌드(`NEXT_PUBLIC_APP_CHANNEL` 미설정·`alpha`)에서 베타 전용 기능·배지가 보이지 않음
- 베타 빌드에서 비관리자 로그인 시 대시보드 진입 불가·로그아웃됨, 게스트 진입 없음
- 베타 빌드에서 관리자는 정상 사용, `BETA` 배지 표시
- 위 3가지 Vitest로 확인, tsc·lint·더미 변수 빌드 통과

## 7. R148 연계

- R148 투어 자동 시작·재시작 버튼을 `isBetaChannel()`로 감싸 병합 → 베타에서 15단계 확인 → 분기 제거 후 알파 배포
- 순서: R149 구현 PR 병합 → R148 PR 수정·병합
