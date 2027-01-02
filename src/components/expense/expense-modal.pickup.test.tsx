import "@testing-library/jest-dom/vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { from, rpc, useAuth, state } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  useAuth: vi.fn(),
  state: { tables: {} as Record<string, unknown[]>, failing: new Set<string>(), writes: [] as unknown[][], broken: false },
}))

vi.mock("@/lib/auth-context", () => ({ useAuth }))
vi.mock("@/lib/supabase/client", () => ({ supabase: { from, rpc } }))
vi.mock("@/lib/dashboard-date", () => ({ getKstToday: () => "2027-01-02" }))
vi.mock("@/lib/error-reporter", () => ({ reportClientError: vi.fn() }))
// R149 D9: pinned as not graduated so a release does not change the beta-vs-production assertions.
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: () => false }))
vi.mock("@/components/expense/pickup-quick-select", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./pickup-quick-select")>()
  return {
    PickupQuickSelect: (props: ComponentProps<typeof actual.PickupQuickSelect>) => {
      if (state.broken) throw new Error("boom")
      return <actual.PickupQuickSelect {...props} />
    },
  }
})

import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"
import { ExpenseModal } from "./expense-modal"

function createQuery(table: string) {
  let isInsert = false
  const query: Record<string, unknown> = {}
  for (const name of ["select", "eq", "in", "order", "single"]) query[name] = () => query
  for (const name of ["insert", "update"]) {
    query[name] = (values: unknown) => {
      isInsert = name === "insert"
      state.writes.push([name, values])
      return query
    }
  }
  query.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve(
      state.failing.has(table)
        ? { data: null, error: { message: "down" } }
        : { data: isInsert ? { id: "e1" } : (state.tables[table] ?? []), error: null },
    ).then(resolve)
  return query
}

const schedule = (id: string, title: string, type: string, start_date: string, end_date: string) => ({
  id, game_id: "g1", title, schedule_type: type, start_date, end_date, is_official: true,
})
const version = schedule("v1", "버전 1.0", "VERSION", "2026-12-20", "2027-01-31")
const first = schedule("p1", "전반 픽업", "PICKUP", "2026-12-20", "2027-01-10")
const second = schedule("p2", "동시 픽업", "PICKUP", "2026-12-20", "2027-01-10")
const upcoming = schedule("p3", "후반 픽업", "PICKUP", "2027-01-11", "2027-01-31")

const planned = {
  id: "plan1",
  title: "예정 과금",
  original_price: 10_000,
  payment_method: "WALLET",
  category: "게임",
  game_id: "g1",
  target_date: "2027-01-02",
  end_date: null,
  pickup_schedule_id: null as string | null,
}

const quickGroup = () => screen.findByRole("group", { name: "진행 중인 픽업" })
const pickupSelect = () => screen.queryByLabelText("연결된 픽업 일정") as HTMLButtonElement | null

async function openNewExpense() {
  const onCompleted = vi.fn()
  render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} />)
  const game = screen.getByLabelText("게임")
  fireEvent.click(game)
  await screen.findByRole("option", { name: "원신" })
  fireEvent.click(game)
  fireEvent.change(game, { target: { value: "g1" } })
  fireEvent.change(screen.getByLabelText("항목명"), { target: { value: "결정" } })
  fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
  return onCompleted
}

async function savePlan(onCompleted: ReturnType<typeof vi.fn>) {
  fireEvent.click(screen.getByRole("button", { name: "예정 지출로 등록" }))
  await waitFor(() => expect(onCompleted).toHaveBeenCalled())
  return state.writes.find(([name]) => name === "insert")?.[1]
}

describe("지출 창 픽업 한 번에 고르기 (R184)", () => {
  beforeEach(() => {
    window.localStorage.clear()
    from.mockImplementation(createQuery)
    rpc.mockReset().mockResolvedValue({ data: null, error: null })
    useAuth.mockReturnValue({ user: { id: "u1" }, role: "admin", isLoading: false, isProfileLoading: false })
    state.failing.clear()
    state.writes = []
    state.broken = false
    state.tables = {
      games: [{ id: "g1", name: "원신" }],
      user_games: [{ game_id: "g1" }],
      user_finances: [{ total_asset: 100_000 }],
      game_schedules: [version, first, second, upcoming],
    }
  })

  afterEach(() => vi.unstubAllEnvs())

  it("R149 ①: 운영 빌드 일반 이용자는 베타 설정이 저장돼 있어도 지금 선택 칸만 보임", async () => {
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    useAuth.mockReturnValue({ user: { id: "u1" }, role: "user", isLoading: false, isProfileLoading: false })
    await openNewExpense()
    await waitFor(() => expect(pickupSelect()).toBeEnabled())
    expect(screen.queryByRole("group", { name: "진행 중인 픽업" })).toBeNull()
  })

  it("R149 ②: 운영 빌드 관리자도 미리보기를 끄면 지금 선택 칸만 보임", async () => {
    await openNewExpense()
    await waitFor(() => expect(pickupSelect()).toBeEnabled())
    expect(screen.queryByRole("group", { name: "진행 중인 픽업" })).toBeNull()
  })

  describe("베타 빌드", () => {
    beforeEach(() => vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta"))

    it("진행 중인 픽업이 하나여도 미리 고르지 않고, 그대로 저장하면 픽업 없이 저장됨", async () => {
      state.tables.game_schedules = [version, first]
      const onCompleted = await openNewExpense()
      const buttons = within(await quickGroup()).getAllByRole("button")
      expect(buttons.map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([
        ["일반 과금", "true"],
        ["전반 픽업~1/10", "false"],
      ])
      expect(pickupSelect()).toBeNull()
      expect(await savePlan(onCompleted)).toMatchObject({ game_id: "g1", pickup_schedule_id: null })
    })

    it("여럿이면 모두 보이고 누른 하나만 연결됨", async () => {
      const onCompleted = await openNewExpense()
      const group = within(await quickGroup())
      fireEvent.click(group.getByRole("button", { name: /전반 픽업/ }))
      fireEvent.click(group.getByRole("button", { name: /동시 픽업/ }))
      expect(group.getByRole("button", { name: /전반 픽업/ })).toHaveAttribute("aria-pressed", "false")
      expect(await savePlan(onCompleted)).toMatchObject({ pickup_schedule_id: "p2" })
    })

    it("시작 전 픽업은 「다른 픽업」을 눌러 선택 칸에서 고름", async () => {
      const onCompleted = await openNewExpense()
      const group = within(await quickGroup())
      expect(group.queryByRole("button", { name: /후반 픽업/ })).toBeNull()
      fireEvent.click(group.getByRole("button", { name: "다른 픽업" }))
      fireEvent.change(pickupSelect()!, { target: { value: "p3" } })
      expect(group.getByRole("button", { name: "일반 과금" })).toHaveAttribute("aria-pressed", "false")
      expect(await savePlan(onCompleted)).toMatchObject({ pickup_schedule_id: "p3" })
    })

    it("날짜를 바꿔 고른 픽업이 후보에서 빠지면 일반 과금으로 돌아감", async () => {
      state.tables.game_schedules = [
        version,
        first,
        schedule("v2", "버전 2.0", "VERSION", "2027-02-01", "2027-03-10"),
        schedule("p4", "다음 버전 픽업", "PICKUP", "2027-02-01", "2027-02-20"),
      ]
      await openNewExpense()
      fireEvent.click(within(await quickGroup()).getByRole("button", { name: /전반 픽업/ }))
      fireEvent.change(screen.getByLabelText("결제일 / 예정일"), { target: { value: "2027-02-05" } })
      await waitFor(() => expect(screen.getByRole("button", { name: /다음 버전 픽업/ })).toBeInTheDocument())
      await waitFor(() => expect(screen.getByRole("button", { name: "일반 과금" })).toHaveAttribute("aria-pressed", "true"))
      expect(screen.queryByRole("button", { name: /전반 픽업/ })).toBeNull()
    })

    it("진행 중인 픽업이 없으면 지금 선택 칸만 보임", async () => {
      state.tables.game_schedules = [version, upcoming]
      await openNewExpense()
      await waitFor(() => expect(pickupSelect()).toBeEnabled())
      expect(screen.queryByRole("group", { name: "진행 중인 픽업" })).toBeNull()
    })

    it("시작 전 픽업이 연결된 예정 지출을 수정하면 선택 칸이 펼쳐져 그 픽업을 보임", async () => {
      render(<ExpenseModal open onOpenChange={vi.fn()} editingExpense={{ ...planned, pickup_schedule_id: "p3" }} />)
      const group = within(await quickGroup())
      expect(pickupSelect()?.textContent).toContain("후반 픽업")
      expect(group.queryByRole("button", { name: "다른 픽업" })).toBeNull()
      expect(group.getByRole("button", { name: "일반 과금" })).toHaveAttribute("aria-pressed", "false")
    })

    it("예정 지출을 결제할 때도 고를 수 있고, 결제 전에 연결을 저장함", async () => {
      const onCompleted = vi.fn()
      render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} plannedExpense={planned} />)
      fireEvent.click(within(await quickGroup()).getByRole("button", { name: /전반 픽업/ }))
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(state.writes).toEqual([["update", { pickup_schedule_id: "p1" }]])
    })

    describe("픽업에서 가져온 기간", () => {
      const prefill = {
        game_id: "g1",
        title: "전반 픽업",
        target_date: "2027-01-02",
        start_date: "2026-12-20",
        end_date: "2027-01-10",
        pickup_schedule_id: "p1",
      }

      it.each([
        ["그대로 두면 유지함", [], { pickup_schedule_id: "p1", start_date: "2026-12-20", end_date: "2027-01-10" }],
        ["다른 픽업을 누르면 버림", [/동시 픽업/], { pickup_schedule_id: "p2", start_date: "2027-01-02", end_date: "2027-01-02" }],
        ["일반 과금을 누르면 버림", ["일반 과금"], { pickup_schedule_id: null, start_date: "2027-01-02", end_date: "2027-01-02" }],
        ["처음 픽업으로 돌아오면 되살림", ["일반 과금", /전반 픽업/], { pickup_schedule_id: "p1", end_date: "2027-01-10" }],
      ])("%s", async (_name, taps, expected) => {
        const onCompleted = vi.fn()
        render(<ExpenseModal open onOpenChange={vi.fn()} onCompleted={onCompleted} prefill={prefill} />)
        const group = within(await quickGroup())
        taps.forEach((name) => fireEvent.click(group.getByRole("button", { name })))
        fireEvent.change(screen.getByLabelText("정가 (원)"), { target: { value: "10000" } })
        expect(await savePlan(onCompleted)).toMatchObject(expected)
      })

      it("저장된 예정 지출을 수정할 때도 픽업을 바꾸면 버리고, 픽업과 다른 기간은 유지함", async () => {
        const save = async (endDate: string) => {
          state.writes = []
          const onCompleted = vi.fn()
          const { unmount } = render(
            <ExpenseModal
              open
              onOpenChange={vi.fn()}
              onCompleted={onCompleted}
              editingExpense={{ ...planned, pickup_schedule_id: "p1", start_date: "2026-12-20", end_date: endDate }}
            />,
          )
          fireEvent.click(within(await quickGroup()).getByRole("button", { name: /동시 픽업/ }))
          fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))
          await waitFor(() => expect(onCompleted).toHaveBeenCalled())
          unmount()
          return (state.writes[0][1] as { end_date: string }).end_date
        }
        expect(await save("2027-01-10")).toBe("2027-01-02")
        expect(await save("2027-01-31")).toBe("2027-01-31")
      })
    })

    it("R149 ③: 버튼이 오류를 내면 지금 선택 칸으로 바꿔 저장을 막지 않음", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
      state.broken = true
      const onCompleted = await openNewExpense()
      await waitFor(() => expect(pickupSelect()).toBeEnabled())
      fireEvent.change(pickupSelect()!, { target: { value: "p1" } })
      expect(await savePlan(onCompleted)).toMatchObject({ pickup_schedule_id: "p1" })
      errorSpy.mockRestore()
    })
  })

  describe("구독 회차 (R184-04)", () => {
    beforeEach(() => vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta"))

    it("버전 패스 회차는 결제할 때 픽업을 고를 수 없고, 전에 연결된 픽업은 결제하면서 비움", async () => {
      state.tables.subscription_templates = [{ cycle_type: "VERSION_PASS" }]
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          plannedExpense={{ ...planned, template_id: "t1", pickup_schedule_id: "p1" }}
        />,
      )
      expect(await screen.findByText("버전 패스는 픽업 일정에 연결하지 않습니다.")).toBeInTheDocument()
      expect(pickupSelect()).toBeDisabled()
      expect(screen.queryByRole("group", { name: "진행 중인 픽업" })).toBeNull()
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(state.writes).toEqual([["update", { pickup_schedule_id: null }]])
    })

    it("버전 패스 회차는 수정할 때도 연결을 비우고, 버전 기간은 그대로 둠", async () => {
      state.tables.subscription_templates = [{ cycle_type: "VERSION_PASS" }]
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          editingExpense={{
            ...planned,
            template_id: "t1",
            schedule_id: "v1",
            pickup_schedule_id: "p1",
            target_date: "2026-12-20",
            start_date: "2026-12-20",
            end_date: "2027-01-31",
          }}
        />,
      )
      expect(await screen.findByText("버전 패스는 픽업 일정에 연결하지 않습니다.")).toBeInTheDocument()
      fireEvent.click(screen.getByRole("button", { name: "예정 지출 수정 완료" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(state.writes[0][1]).toMatchObject({ pickup_schedule_id: null, start_date: "2026-12-20", end_date: "2027-01-31" })
    })

    it("매월 구독 회차는 지금처럼 고를 수 있음", async () => {
      state.tables.subscription_templates = [{ cycle_type: "MONTHLY_DAY" }]
      render(<ExpenseModal open onOpenChange={vi.fn()} plannedExpense={{ ...planned, template_id: "t1" }} />)
      expect(within(await quickGroup()).getByRole("button", { name: /전반 픽업/ })).toBeEnabled()
    })

    it("구독 종류를 확인하지 못하면 고를 수 없고, 저장된 연결을 그대로 둠", async () => {
      state.failing.add("subscription_templates")
      const onCompleted = vi.fn()
      render(
        <ExpenseModal
          open
          onOpenChange={vi.fn()}
          onCompleted={onCompleted}
          plannedExpense={{ ...planned, template_id: "t1", pickup_schedule_id: "p1" }}
        />,
      )
      expect(await screen.findByText("구독 종류를 확인하지 못해 픽업을 바꿀 수 없습니다.")).toBeInTheDocument()
      expect(pickupSelect()).toBeDisabled()
      fireEvent.click(screen.getByRole("button", { name: "결제 확정" }))
      await waitFor(() => expect(onCompleted).toHaveBeenCalled())
      expect(state.writes).toEqual([])
    })
  })
})
