import { describe, expect, it } from "vitest"
import {
  buildPickupSpendBreakdown,
  getCandidatePickupSchedules,
  stripLegacyPickupTags,
  UNASSIGNED_PICKUP_LABEL,
  type PickupScheduleLike,
  type PickupSpendExpense,
} from "./pickup-expense-utils"

const version = { start_date: "2026-10-01", end_date: "2026-11-15" }

const pickups: PickupScheduleLike[] = [
  { id: "late", game_id: "g1", title: "후반 픽업", schedule_type: "PICKUP", start_date: "2026-10-22", end_date: "2026-11-15" },
  { id: "early", game_id: "g1", title: "전반 픽업", schedule_type: "PICKUP", start_date: "2026-10-01", end_date: "2026-10-22" },
  { id: "next-version", game_id: "g1", title: "다음 버전 픽업", schedule_type: "PICKUP", start_date: "2026-11-16", end_date: "2026-12-05" },
  { id: "prev-version", game_id: "g1", title: "이전 버전 픽업", schedule_type: "PICKUP", start_date: "2026-09-01", end_date: "2026-09-30" },
  { id: "other-game", game_id: "g2", title: "다른 게임 픽업", schedule_type: "PICKUP", start_date: "2026-10-01", end_date: "2026-11-15" },
  { id: "version-row", game_id: "g1", title: "버전 5.0", schedule_type: "VERSION", start_date: "2026-10-01", end_date: "2026-11-15" },
]

describe("getCandidatePickupSchedules (136-1)", () => {
  it("keeps only same-game pickups overlapping the matching version and sorts ongoing ones first", () => {
    const result = getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "2026-10-25", matchingVersion: version })
    expect(result.map((p) => p.id)).toEqual(["late", "early"])
  })

  it("hides pickups that ended before today, except those running on the payment date (past purchases)", () => {
    // 오늘 2026-11-01: 전반 픽업(~10-22)은 종료됨. 결제일이 오늘이면 숨기고, 결제일이 픽업 기간(10-05)이면 유지한다.
    const options = { gameId: "g1", matchingVersion: version, today: "2026-11-01" }
    expect(getCandidatePickupSchedules(pickups, { ...options, paymentDate: "2026-11-01" }).map((p) => p.id)).toEqual(["late"])
    expect(getCandidatePickupSchedules(pickups, { ...options, paymentDate: "2026-10-05" }).map((p) => p.id)).toEqual(["early", "late"])
    // today를 주지 않으면 기존 규칙 그대로(종료 여부로 거르지 않음)
    expect(
      getCandidatePickupSchedules(pickups, { gameId: "g1", matchingVersion: version, paymentDate: "2026-11-01" }).map((p) => p.id),
    ).toEqual(["late", "early"])
  })

  it("orders by start date when both are ongoing on a shared boundary day", () => {
    const result = getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "2026-10-22", matchingVersion: version })
    expect(result.map((p) => p.id)).toEqual(["early", "late"])
  })

  it("allows linking a later pickup of the same version in advance, but never another version's pickup", () => {
    const result = getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "2026-10-03", matchingVersion: version })
    expect(result.map((p) => p.id)).toEqual(["early", "late"])
    expect(result.some((p) => p.id === "next-version" || p.id === "prev-version")).toBe(false)
  })

  it("without a matching version only returns pickups running on the payment date", () => {
    expect(
      getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "2026-11-20", matchingVersion: null }).map((p) => p.id),
    ).toEqual(["next-version"])
    expect(getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "2027-01-01", matchingVersion: null })).toEqual([])
  })

  it("returns nothing without a game or payment date", () => {
    expect(getCandidatePickupSchedules(pickups, { gameId: "", paymentDate: "2026-10-05", matchingVersion: version })).toEqual([])
    expect(getCandidatePickupSchedules(pickups, { gameId: "g1", paymentDate: "", matchingVersion: version })).toEqual([])
  })

  it("breaks full ties by Korean title", () => {
    const tied: PickupScheduleLike[] = [
      { id: "b", game_id: "g1", title: "나 픽업", start_date: "2026-10-01", end_date: "2026-10-10" },
      { id: "a", game_id: "g1", title: "가 픽업", start_date: "2026-10-01", end_date: "2026-10-10" },
    ]
    expect(
      getCandidatePickupSchedules(tied, { gameId: "g1", paymentDate: "2026-10-05", matchingVersion: null }).map((p) => p.id),
    ).toEqual(["a", "b"])
  })
})

describe("stripLegacyPickupTags (136-4)", () => {
  it("removes only legacy pickup tags and keeps the user memo and event tags", () => {
    expect(stripLegacyPickupTags("[구글 부스트: 3배] 사용자 메모 [PICKUPS:p1,p2]")).toBe("[구글 부스트: 3배] 사용자 메모")
    expect(stripLegacyPickupTags("[PICKUPS:p1] 첫 줄\n둘째 줄")).toBe("첫 줄\n둘째 줄")
    expect(stripLegacyPickupTags("앞 [PICKUPS:p1] 뒤")).toBe("앞 뒤")
  })

  it("returns null when only the legacy tag was stored", () => {
    expect(stripLegacyPickupTags("[PICKUPS:p1,p2]")).toBeNull()
    expect(stripLegacyPickupTags("  [PICKUPS:p1]  [PICKUPS:p2] ")).toBeNull()
  })

  it("returns memos without the tag unchanged", () => {
    expect(stripLegacyPickupTags("  들여쓰기  유지\n\n\n문단")).toBe("  들여쓰기  유지\n\n\n문단")
    expect(stripLegacyPickupTags(null)).toBeNull()
    expect(stripLegacyPickupTags("")).toBeNull()
  })
})

describe("buildPickupSpendBreakdown (136-5)", () => {
  const schedules: PickupScheduleLike[] = [
    { id: "p1", game_id: "g1", title: "전반 픽업", start_date: "2026-10-01", end_date: "2026-10-22" },
    { id: "p2", game_id: "g1", title: "후반 픽업", start_date: "2026-10-22", end_date: "2026-11-15" },
    { id: "p-other", game_id: "g2", title: "다른 게임 픽업", start_date: "2026-10-01", end_date: "2026-10-22" },
  ]
  const expense = (overrides: Partial<PickupSpendExpense>): PickupSpendExpense => ({
    status: "CONFIRMED",
    category: "게임",
    game_id: "g1",
    pickup_schedule_id: null,
    final_amount: 0,
    target_date: "2026-10-10",
    ...overrides,
  })
  const expenses: PickupSpendExpense[] = [
    expense({ pickup_schedule_id: "p1", final_amount: 119000 }),
    expense({ pickup_schedule_id: "p1", final_amount: 33000, target_date: "2026-10-20" }),
    expense({ pickup_schedule_id: "p2", final_amount: 65000, target_date: "2026-11-01" }),
    expense({ pickup_schedule_id: null, final_amount: 5900 }),
    expense({ pickup_schedule_id: "deleted", final_amount: 1100 }),
    expense({ pickup_schedule_id: "p-other", final_amount: 777 }),
    expense({ status: "PLANNED", pickup_schedule_id: "p1", final_amount: 99000 }),
    expense({ status: "CANCELLED", pickup_schedule_id: "p2", final_amount: 50000 }),
    expense({ category: "식비", final_amount: 9000 }),
    expense({ game_id: "g2", pickup_schedule_id: "p-other", final_amount: 12000 }),
  ]

  it("puts every confirmed 게임 expense in exactly one bucket so the buckets sum to the total", () => {
    const result = buildPickupSpendBreakdown(expenses, schedules, { gameId: "g1" })
    expect(result.total).toBe(119000 + 33000 + 65000 + 5900 + 1100 + 777)
    expect(result.pickups).toEqual([
      { scheduleId: "p1", title: "전반 픽업", amount: 152000, count: 2, share: (152000 / result.total) * 100 },
      { scheduleId: "p2", title: "후반 픽업", amount: 65000, count: 1, share: (65000 / result.total) * 100 },
    ])
    expect(result.unassigned).toMatchObject({ scheduleId: null, title: UNASSIGNED_PICKUP_LABEL, amount: 5900 + 1100 + 777, count: 3 })
    const bucketSum = result.pickups.reduce((sum, bucket) => sum + bucket.amount, 0) + result.unassigned.amount
    expect(bucketSum).toBe(result.total)
  })

  it("filters by payment date range inclusively", () => {
    const result = buildPickupSpendBreakdown(expenses, schedules, { gameId: "g1", from: "2026-10-20", to: "2026-10-31" })
    expect(result.total).toBe(33000)
    expect(result.pickups).toEqual([{ scheduleId: "p1", title: "전반 픽업", amount: 33000, count: 1, share: 100 }])
    expect(result.unassigned).toMatchObject({ amount: 0, count: 0, share: 0 })
  })

  it("returns an empty breakdown when the game has no confirmed spending", () => {
    const result = buildPickupSpendBreakdown(expenses, schedules, { gameId: "g9" })
    expect(result).toEqual({
      total: 0,
      pickups: [],
      unassigned: { scheduleId: null, title: UNASSIGNED_PICKUP_LABEL, amount: 0, count: 0, share: 0 },
    })
  })
})
