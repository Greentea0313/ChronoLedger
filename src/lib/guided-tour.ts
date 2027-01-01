// R148: 화면 이동형 단계 투어의 단계 정의와 완료 상태(localStorage) 저장.

export type GuidedTourRoute = "/dashboard" | "/dashboard/games" | "/dashboard/expenses" | "/dashboard/settings"

export interface GuidedTourStep {
  id: string
  route: GuidedTourRoute
  /** `data-tour` 값. null이면 화면 가운데 카드로 표시함. */
  anchor: string | null
  title: string
  body: string
  /** true면 로그인 사용자에게만 표시함. */
  signedInOnly?: boolean
}

export const GUIDED_TOUR_STEPS: readonly GuidedTourStep[] = [
  {
    id: "welcome",
    route: "/dashboard",
    anchor: null,
    title: "가챠노트 시작하기",
    body: "게임 업데이트·픽업 일정과 과금 계획을 함께 관리하는 방법을 홈·게임·소비·설정 화면 순서로 안내합니다. 언제든 건너뛸 수 있습니다.",
  },
  {
    id: "nav",
    route: "/dashboard",
    anchor: "nav",
    title: "주요 메뉴",
    body: "홈(캘린더)·소비·게임·캐릭터 화면으로 이동합니다. 설정은 오른쪽 위 프로필 메뉴에 있습니다.",
  },
  {
    id: "summary",
    route: "/dashboard",
    anchor: "summary",
    title: "오늘·이번 주 요약",
    body: "오늘 시작·마감 일정, 이번 주 관심 일정, 이번 주 예정 지출, 이번 달 예산 잔여를 한눈에 봅니다. 카드를 누르면 해당 목록으로 이동합니다.",
  },
  {
    id: "view-controls",
    route: "/dashboard",
    anchor: "view-controls",
    title: "보기 방식·관심 일정",
    body: "캘린더형과 주차별 리스트를 전환합니다(단축키 V). 일정에 ★ 관심 등록 후 「관심 일정만」으로 필요한 일정만 볼 수 있습니다.",
  },
  {
    id: "calendar",
    route: "/dashboard",
    anchor: "calendar",
    title: "일정 캘린더",
    body: "배너로 버전·픽업 일정을 확인합니다. 날짜를 누르면 그날의 일정·지출·메모가 넓은 화면은 오른쪽, 좁은 화면은 아래 시트에 열립니다. 관심 일정에서 바로 예정 지출을 연결할 수 있습니다.",
  },
  {
    id: "sidebar",
    route: "/dashboard",
    anchor: "sidebar",
    title: "날짜 상세",
    body: "선택한 날짜의 일정·지출·메모와 자산·예산 현황을 보여줍니다. 여기서 예정 지출을 등록하면 결제일에 확정하거나 취소할 수 있습니다.",
  },
  {
    id: "quick-start",
    route: "/dashboard",
    anchor: "quick-start",
    title: "단축키·다시 보기",
    body: "이 버튼에서 데스크톱 단축키 안내를 보고 튜토리얼을 다시 시작할 수 있습니다.",
  },
  {
    id: "games-actions",
    route: "/dashboard/games",
    anchor: "games-actions",
    title: "게임 구독",
    body: "「구독 추가」로 플레이 중인 게임을 구독하면 그 게임의 일정만 캘린더에 표시됩니다. 일반 계정은 목록에 없는 게임·일정을 「추가 요청」으로 요청할 수 있습니다.",
    signedInOnly: true,
  },
  {
    id: "games-list",
    route: "/dashboard/games",
    anchor: "games-list",
    title: "내 구독 게임",
    body: "구독 중인 게임의 진행·예정 일정과 과금 요약을 확인하고 커스텀 아이콘을 등록합니다.",
    signedInOnly: true,
  },
  {
    id: "expenses-actions",
    route: "/dashboard/expenses",
    anchor: "expenses-actions",
    title: "지출·수익 기록",
    body: "지출·수익을 직접 추가하거나 CSV로 가져옵니다. 예정 지출은 결제일에 확정하면 예산과 스토어 포인트에 반영됩니다.",
    signedInOnly: true,
  },
  {
    id: "expenses-budget",
    route: "/dashboard/expenses",
    anchor: "expenses-budget",
    title: "월 예산",
    body: "이번 달과 지난달의 예산 대비 지출을 비교합니다. 80%에 이르면 주의, 100%를 넘으면 초과로 표시됩니다.",
    signedInOnly: true,
  },
  {
    id: "expenses-tabs",
    route: "/dashboard/expenses",
    anchor: "expenses-tabs",
    title: "지출 내역·정기 구독",
    body: "지출 내역에서 결제 확정·환불을 하고, 정기 구독 탭에서 매달 반복되는 결제를 관리합니다.",
    signedInOnly: true,
  },
  {
    id: "settings-finance",
    route: "/dashboard/settings",
    anchor: "settings-finance",
    title: "재무 설정",
    body: "총자산과 월 예산을 설정합니다. 캘린더 요약과 소비 화면의 예산 진행률이 이 값을 기준으로 합니다.",
    signedInOnly: true,
  },
  {
    id: "settings-wallet",
    route: "/dashboard/settings",
    anchor: "settings-wallet",
    title: "스토어 지갑",
    body: "Google Play·Galaxy Store 포인트 잔액과 적립률을 관리합니다. 결제 확정 시 포인트 적립·사용이 여기에 반영됩니다.",
    signedInOnly: true,
  },
  {
    id: "settings-tour",
    route: "/dashboard/settings",
    anchor: "settings-tour",
    title: "튜토리얼 다시 보기",
    body: "안내를 다시 보고 싶으면 언제든 이 카드에서 다시 시작합니다.",
    signedInOnly: true,
  },
]

export function getTourSteps(isSignedIn: boolean): GuidedTourStep[] {
  return GUIDED_TOUR_STEPS.filter((step) => isSignedIn || !step.signedInOnly)
}

export function getGuidedTourStorageKey(userId: string): string {
  return `chronoledger:tour-completed:v1:${userId}`
}

const AUTO_START_ACCOUNT_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** 자동 시작 대상은 가입 7일 이내 계정뿐임. 가입 시각을 알 수 없으면 대상이 아님. */
export function isTourAutoStartAccount(createdAt: string | undefined, now: number = Date.now()): boolean {
  const createdAtMs = Date.parse(createdAt ?? "")
  return now - createdAtMs <= AUTO_START_ACCOUNT_AGE_MS
}

/** 완료 여부. 저장소를 읽을 수 없으면 null(자동 시작하지 않음). */
export function readGuidedTourCompleted(userId: string): boolean | null {
  try {
    return window.localStorage.getItem(getGuidedTourStorageKey(userId)) === "1"
  } catch {
    return null
  }
}

export function markGuidedTourCompleted(userId: string): void {
  try {
    window.localStorage.setItem(getGuidedTourStorageKey(userId), "1")
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export type TourAnchorState = "visible" | "hidden" | "missing"

/** 요소가 없으면 missing(로딩 대기), 크기가 0이면 hidden(CSS로 숨김, 즉시 건너뜀). */
export function getTourAnchorState(element: HTMLElement | null): TourAnchorState {
  if (!element) return "missing"
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 ? "visible" : "hidden"
}

/** 투어 밖에 열린 대화상자(Radix Dialog·Vaul Drawer 등)가 있는지. 있으면 투어는 숨기고 대기함. */
export function hasOtherOpenDialog(tourRoot: HTMLElement | null): boolean {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')).some(
    (element) => !tourRoot?.contains(element) && element.getAttribute("data-state") !== "closed",
  )
}

export function findTourAnchor(anchor: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`)
}
