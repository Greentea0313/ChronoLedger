"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ChevronLeft, ChevronRight, History, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import type { PointPlatform } from "@/lib/payment-calculations"

export type AdjustPlatformFilter = "ALL" | PointPlatform

export interface StoreWalletAdjustRecord {
  id: string
  platform: PointPlatform
  transaction_type: string
  amount: number
  balance_after: number
  memo: string | null
  created_at: string
}

interface StoreWalletAdjustHistoryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPlatform?: AdjustPlatformFilter
}

const ITEMS_PER_PAGE = 5

const PLATFORM_LABELS: Record<PointPlatform, { label: string; unit: string; badgeClass: string }> = {
  GOOGLE_PLAY: {
    label: "Google Play",
    unit: "P",
    badgeClass: "bg-success/10 text-success border-success/20",
  },
  GALAXY_STORE: {
    label: "Galaxy Store",
    unit: "P",
    badgeClass: "bg-info/10 text-info border-info/20",
  },
  NAVER_PAY: {
    label: "네이버페이",
    unit: "원",
    badgeClass: "bg-success/10 text-success border-success/20",
  },
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    const hours = String(d.getHours()).padStart(2, "0")
    const minutes = String(d.getMinutes()).padStart(2, "0")
    return `${year}-${month}-${day} ${hours}:${minutes}`
  } catch {
    return isoString
  }
}

function getPaginationRange(current: number, total: number): (number | "...")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  if (current <= 3) {
    return [1, 2, 3, 4, "...", total]
  }
  if (current >= total - 2) {
    return [1, "...", total - 3, total - 2, total - 1, total]
  }
  return [1, "...", current - 1, current, current + 1, "...", total]
}

export function StoreWalletAdjustHistoryModal({
  open,
  onOpenChange,
  initialPlatform = "ALL",
}: StoreWalletAdjustHistoryModalProps) {
  const { user } = useAuth()
  const [filterPlatform, setFilterPlatform] = useState<AdjustPlatformFilter>(initialPlatform)
  const [records, setRecords] = useState<StoreWalletAdjustRecord[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  const loadHistory = useCallback(async () => {
    if (!user) return
    setIsLoading(true)
    setError(null)

    try {
      let query = supabase
        .from("store_point_transactions")
        .select("id, platform, transaction_type, amount, balance_after, memo, created_at")
        .eq("user_id", user.id)
        .in("transaction_type", ["MANUAL_ADJUST", "MANUAL_ADD"])

      if (filterPlatform !== "ALL") {
        query = query.eq("platform", filterPlatform)
      }

      const { data, error: fetchError } = await query.order("created_at", { ascending: false })

      if (fetchError) {
        setError("수동 내역을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")
      } else {
        setRecords((data as StoreWalletAdjustRecord[]) ?? [])
      }
    } catch {
      setError("수동 내역을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsLoading(false)
    }
  }, [user, filterPlatform])

  useEffect(() => {
    if (open) {
      setCurrentPage(1)
      void loadHistory()
    }
  }, [open, loadHistory])

  useEffect(() => {
    if (open) {
      setFilterPlatform(initialPlatform)
      setCurrentPage(1)
    }
  }, [open, initialPlatform])

  const handleFilterChange = (platform: AdjustPlatformFilter) => {
    setFilterPlatform(platform)
    setCurrentPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(records.length / ITEMS_PER_PAGE))

  // 현재 페이지가 전체 페이지보다 커질 경우 보정
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return records.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [records, currentPage])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-2xl overflow-x-hidden bg-surface border-line text-content">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-7 min-w-0">
            <div className="p-2 rounded-lg bg-surface-2 text-primary shrink-0">
              <History className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold text-content">
                포인트/페이 수동 내역
              </DialogTitle>
              <DialogDescription className="text-xs text-content-secondary mt-0.5 break-words">
                지갑에서 직접 추가하거나 목표 잔액으로 보정한 내역을 확인합니다. (5개 단위 페이지)
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* 필터 및 새로고침 바 */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-line">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {(
              [
                { id: "ALL", label: "전체" },
                { id: "GOOGLE_PLAY", label: "Google Play" },
                { id: "GALAXY_STORE", label: "Galaxy Store" },
                { id: "NAVER_PAY", label: "네이버페이" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleFilterChange(item.id)}
                className={`px-2.5 py-1 text-xs rounded-full border transition-colors whitespace-nowrap ${
                  filterPlatform === item.id
                    ? "bg-primary text-primary-foreground border-primary font-medium"
                    : "border-line-control bg-surface-2 text-content-secondary hover:text-content hover:bg-surface"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void loadHistory()}
            disabled={isLoading}
            className="self-end sm:self-auto text-xs h-7 px-2 text-content-secondary hover:text-content"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            새로고침
          </Button>
        </div>

        {/* 내역 리스트 영역 (5개 고정 슬롯 느낌으로 스크롤 최소화) */}
        <div className="min-h-[260px] space-y-2 pr-1 min-w-0">
          {isLoading && records.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-content-secondary">
              불러오는 중...
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-48 text-sm text-danger gap-2">
              <p>{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadHistory()}
                className="text-xs"
              >
                다시 시도
              </Button>
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-sm text-content-secondary text-center px-4">
              <History className="h-8 w-8 mb-2 opacity-30 text-content-secondary" />
              <p className="font-medium text-content">수동 추가·보정 내역이 없습니다.</p>
              <p className="text-xs text-content-secondary mt-1">
                지갑에서 포인트·잔액을 직접 추가하거나 수동 보정하면 이곳에 기록됩니다.
              </p>
            </div>
          ) : (
            <div className="space-y-2 min-w-0">
              {paginatedRecords.map((record) => {
                const meta = PLATFORM_LABELS[record.platform] ?? {
                  label: record.platform,
                  unit: "P",
                  badgeClass: "bg-surface-2 text-content-secondary border-line",
                }
                const isManualAdd = record.transaction_type === "MANUAL_ADD"
                const defaultMemo = isManualAdd
                  ? meta.unit === "원"
                    ? "수동 잔액 추가"
                    : "수동 포인트 추가"
                  : "수동 잔액 보정"
                const isPositive = record.amount > 0
                const isNegative = record.amount < 0
                const amountFormatted = isPositive
                  ? `+${record.amount.toLocaleString()} ${meta.unit}`
                  : `${record.amount.toLocaleString()} ${meta.unit}`

                return (
                  <div
                    key={record.id}
                    className="p-3 rounded-lg border border-line bg-surface-2/60 hover:bg-surface-2 transition-colors text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            isManualAdd
                              ? "bg-primary/10 text-primary border-primary/25"
                              : "bg-surface-2 text-content-secondary border-line-control"
                          }`}
                        >
                          {isManualAdd ? "추가" : "보정"}
                        </span>
                        <span className="text-content-secondary text-[11px]">
                          {formatDate(record.created_at)}
                        </span>
                      </div>
                      <div className="text-content text-xs font-normal break-words">
                        <span className="text-content-secondary mr-1">사유:</span>
                        {record.memo || defaultMemo}
                      </div>
                    </div>

                    <div className="text-left sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-line/60 shrink-0">
                      <div
                        className={`text-sm font-bold ${
                          isPositive
                            ? "text-success"
                            : isNegative
                            ? "text-danger"
                            : "text-content"
                        }`}
                      >
                        {amountFormatted}
                      </div>
                      <div className="text-[11px] text-content-secondary">
                        {isManualAdd ? "추가 후" : "보정 후"} {record.balance_after.toLocaleString()} {meta.unit}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* 5개 기준 페이지네이션 바 */}
        {records.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-3 border-t border-line text-xs text-content-secondary">
            <div data-testid="adjust-pagination-info">
              총 <span className="font-semibold text-content">{records.length}</span>건 중{" "}
              <span className="font-semibold text-content">
                {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{" "}
                {Math.min(currentPage * ITEMS_PER_PAGE, records.length)}
              </span>
              건 (페이지 <span className="font-semibold text-content">{currentPage}</span> / {totalPages})
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  aria-label="이전 페이지"
                  className="h-7 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline ml-1">이전</span>
                </Button>

                <div className="flex items-center gap-1">
                  {getPaginationRange(currentPage, totalPages).map((p, idx) =>
                    p === "..." ? (
                      <span key={`ellipsis-${idx}`} className="px-1 py-0.5 text-content-muted select-none">
                        ...
                      </span>
                    ) : (
                      <button
                        key={`page-${p}`}
                        type="button"
                        onClick={() => setCurrentPage(p)}
                        className={`h-7 min-w-[28px] px-1.5 rounded text-xs font-medium transition-colors ${
                          currentPage === p
                            ? "bg-primary text-primary-foreground font-semibold"
                            : "border border-line-control bg-surface text-content hover:bg-surface-2"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  aria-label="다음 페이지"
                  className="h-7 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <span className="hidden sm:inline mr-1">다음</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="pt-2 border-t border-line">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto text-xs border-line-control text-content hover:bg-surface-2"
          >
            닫기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
