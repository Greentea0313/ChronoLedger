"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScheduleTitleBadges } from "@/components/calendar/hero-sidebar"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import { CustomSelect } from "@/components/ui/custom-select"
import { Pencil, Trash2, Filter, Loader2, ChevronLeft, ChevronRight, Search, History } from "lucide-react"
import { RecurringContentBadge } from "@/components/admin/recurring-content-badge"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { ScheduleList } from "@/components/admin/use-schedule-list"
import type { ScheduleForm } from "@/components/admin/use-schedule-form"

interface PastSchedulesDialogProps {
  catalog: AdminCatalog
  scheduleList: ScheduleList
  scheduleForm: ScheduleForm
}

export function PastSchedulesDialog({ catalog, scheduleList, scheduleForm }: PastSchedulesDialogProps) {
  const { games, pastSchedules, isLoadingPastSchedules } = catalog
  const {
    isPastModalOpen,
    setIsPastModalOpen,
    pastGameFilter,
    setPastGameFilter,
    pastSearchQuery,
    setPastSearchQuery,
    currentPastPage,
    setCurrentPastPage,
    filteredPastSchedules,
    totalPastPages,
    paginatedPastSchedules,
    handleDeleteFromPast,
  } = scheduleList
  const { handleEditFromPast } = scheduleForm

  return (
    <Dialog open={isPastModalOpen} onOpenChange={setIsPastModalOpen}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <DialogTitle>지난 일정 모아보기</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-content-secondary">
            종료일이 지난 이전 공식 일정을 확인하고 수정하거나 삭제할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        {/* 지난 일정 필터 컨트롤 바 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-content-secondary shrink-0" />
            <CustomSelect
              size="sm" className="w-auto"
              value={pastGameFilter}
              onChange={(e) => {
                setPastGameFilter(e.target.value)
                setCurrentPastPage(1)
              }}
              aria-label="지난 일정 게임 필터 선택"
            >
              <option value="">전체 게임 ({pastSchedules.length})</option>
              {games.map((g) => {
                const count = pastSchedules.filter((s) => s.game_id === g.id).length
                return (
                  <option key={g.id} value={g.id}>
                    {g.name} ({count})
                  </option>
                )
              })}
            </CustomSelect>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-content-muted" />
            <Input
              type="text"
              placeholder="일정 제목 또는 메모 검색..."
              value={pastSearchQuery}
              onChange={(e) => {
                setPastSearchQuery(e.target.value)
                setCurrentPastPage(1)
              }}
              className="pl-8 h-8 text-xs bg-surface-2 border-line text-content"
              aria-label="지난 일정 검색"
            />
          </div>
        </div>

        {/* 지난 일정 목록 컨테이너 */}
        <div className="flex-1 overflow-y-auto min-h-[220px] max-h-[400px] divide-y divide-line pr-1 my-2">
          {isLoadingPastSchedules ? (
            <div className="flex items-center justify-center py-16 text-content-secondary">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              지난 일정 목록을 불러오는 중...
            </div>
          ) : filteredPastSchedules.length === 0 ? (
            <div className="text-center py-16 text-content-secondary text-sm">
              {pastSearchQuery || pastGameFilter
                ? "검색 조건과 일치하는 지난 일정이 없습니다."
                : "기록된 지난 일정이 없습니다."}
            </div>
          ) : (
            paginatedPastSchedules.map((schedule) => {
              const matchedGame = games.find((g) => g.id === schedule.game_id)
              const gameName = schedule.games?.name || matchedGame?.name || "게임"
              const iconUrl = schedule.games?.default_icon_url || matchedGame?.default_icon_url
              const isSingleDateItem = schedule.start_date === schedule.end_date

              return (
                <div
                  key={schedule.id}
                  className="relative overflow-hidden py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-2/40 px-3 rounded-lg transition-colors border border-transparent hover:border-line"
                >
                  {iconUrl && (
                    <div className="absolute left-0 top-0 bottom-0 w-24 overflow-hidden z-0 pointer-events-none opacity-20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={iconUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-left select-none"
                      />
                    </div>
                  )}
                  <div className="space-y-1 min-w-0 z-10 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="shrink-0 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded bg-surface-2 border border-line text-content">
                        {gameName}
                      </span>
                      <ScheduleTypeBadge type={schedule.schedule_type} isRerun={schedule.is_rerun === true} size="md" />
                      {schedule.schedule_type === "CONTENTS" && schedule.is_recurring_content === true && <RecurringContentBadge />}
                      {schedule.is_official === false && (
                        <span className="shrink-0 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded bg-warning/15 text-warning border border-warning/30">
                          비공식
                        </span>
                      )}
                      <div className="font-medium text-sm text-content flex items-center gap-1.5 flex-wrap">
                        <ScheduleTitleBadges title={schedule.title} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-content-secondary flex-wrap">
                      <span className="text-content-muted">
                        {isSingleDateItem ? `${schedule.start_date} (종료)` : `${schedule.start_date} ~ ${schedule.end_date}`}
                      </span>
                      {schedule.memo && (
                        <span className="truncate max-w-xs text-content-muted">· {schedule.memo}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0 z-10">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditFromPast(schedule)}
                      className="h-7 px-2 text-xs flex items-center gap-1"
                      aria-label={`지난 일정 수정: ${schedule.title}`}
                    >
                      <Pencil className="h-3 w-3" />
                      수정
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteFromPast(schedule)}
                      className="h-7 px-2 text-xs flex items-center gap-1"
                      aria-label={`지난 일정 삭제: ${schedule.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                      삭제
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* 지난 일정 하단 페이지네이션 및 닫기 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-line mt-auto">
          <span className="text-xs text-content-secondary">
            전체 {filteredPastSchedules.length}개의 지난 일정
            {totalPastPages > 1 && ` (${currentPastPage} / ${totalPastPages} 페이지)`}
          </span>

          <div className="flex items-center gap-2">
            {totalPastPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPastPage((p) => Math.max(1, p - 1))}
                  disabled={currentPastPage === 1}
                  aria-label="지난 일정 이전 페이지"
                  className="h-7 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPastPage((p) => Math.min(totalPastPages, p + 1))}
                  disabled={currentPastPage === totalPastPages}
                  aria-label="지난 일정 다음 페이지"
                  className="h-7 px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPastModalOpen(false)}
              className="h-7 px-3 text-xs"
            >
              닫기
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
