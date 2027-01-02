"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { Button } from "@/components/ui/button"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

const loadDialog = () => import("@/components/expense/annual-report-dialog")
const AnnualReportDialog = dynamic(() => loadDialog().then((mod) => mod.AnnualReportDialog), { ssr: false })

/**
 * R183 beta: opens the yearly report. The chunk is fetched ahead so the first opening also works offline, and the dialog
 * is only rendered once the chunk is there: a failed fetch inside the beta gate would hide this button.
 */
export function AnnualReportEntry({ data }: { data: ExpensesData }) {
  const [isOpen, setIsOpen] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    loadDialog().catch(() => undefined)
  }, [])

  const handleOpen = async () => {
    setHasFailed(false)
    try {
      await loadDialog()
      setIsOpen(true)
    } catch {
      setHasFailed(true)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      {hasFailed && (
        <p role="alert" className="text-xs text-danger">
          연간 결산을 불러오지 못했습니다. 연결을 확인한 뒤 다시 눌러 주세요.
        </p>
      )}
      <Button variant="outline" onClick={() => void handleOpen()} className="h-10 font-medium">
        연간 결산
      </Button>
      {isOpen && <AnnualReportDialog data={data} onClose={() => setIsOpen(false)} />}
    </div>
  )
}
