import "@testing-library/jest-dom/vitest"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { expect, it, vi } from "vitest"

const chunk = vi.hoisted(() => ({ isReachable: false, requests: 0 }))

vi.mock("@/components/expense/annual-report-dialog", () => {
  chunk.requests += 1
  if (!chunk.isReachable) throw new Error("ChunkLoadError")
  return { AnnualReportDialog: () => <div role="dialog" /> }
})

import type { ExpensesData } from "@/components/expense/use-expenses-data"
import { AnnualReportEntry } from "./annual-report-entry"

it("창 코드를 받지 못하면 버튼을 남긴 채 알리고, 다시 누르면 열림 (R183)", async () => {
  render(<AnnualReportEntry data={{} as ExpensesData} />)
  const button = screen.getByRole("button", { name: "연간 결산" })
  // Let the fetch-ahead fail first: the mock registry does not settle two overlapping failing imports.
  await waitFor(() => expect(chunk.requests).toBe(1))
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

  fireEvent.click(button)
  expect(await screen.findByRole("alert")).toHaveTextContent("연간 결산을 불러오지 못했습니다.")
  expect(button).toBeInTheDocument()
  expect(screen.queryByRole("dialog")).toBeNull()

  chunk.isReachable = true
  fireEvent.click(button)
  expect(await screen.findByRole("dialog")).toBeInTheDocument()
  expect(screen.queryByRole("alert")).toBeNull()
})
