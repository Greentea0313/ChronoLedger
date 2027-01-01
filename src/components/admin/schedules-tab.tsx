"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { TabsContent } from "@/components/ui/tabs"
import { ScheduleTitleBadges } from "@/components/calendar/hero-sidebar"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import { CustomSelect } from "@/components/ui/custom-select"
import {
  Plus,
  Pencil,
  Trash2,
  Copy,
  Calendar,
  Filter,
  Loader2,
  ChevronLeft,
  ChevronRight,
  History,
  BadgeCheck,
} from "lucide-react"
import { getPaginationRange } from "@/lib/pagination"
import { RecurringContentBadge } from "@/components/admin/recurring-content-badge"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { ScheduleList } from "@/components/admin/use-schedule-list"
import type { ScheduleForm } from "@/components/admin/use-schedule-form"

interface SchedulesTabProps {
  catalog: AdminCatalog
  scheduleList: ScheduleList
  scheduleForm: ScheduleForm
}

export function SchedulesTab({ catalog, scheduleList, scheduleForm }: SchedulesTabProps) {
  const { games, schedules, isLoadingSchedules } = catalog
  const {
    selectedGameFilter,
    setSelectedGameFilter,
    currentSchedulePage,
    setCurrentSchedulePage,
    filteredSchedules,
    totalSchedulePages,
    setDeletingSchedule,
    setPublishingSchedule,
    handleOpenPastSchedules,
    paginatedSchedules,
  } = scheduleList
  const { openAddModal, openDuplicateModal, openEditModal } = scheduleForm

  return (
    <TabsContent value="schedules" className="space-y-6">
      {/* 헤더 컨트롤 바 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-4 rounded-xl border border-line">
        <div className="flex items-center gap-3">
          <Filter className="h-4 w-4 text-content-secondary" />
          <span className="whitespace-nowrap text-sm font-medium">게임 필터:</span>
          <CustomSelect
            className="h-9 w-auto"
            value={selectedGameFilter}
            onChange={(e) => {
              setSelectedGameFilter(e.target.value)
              setCurrentSchedulePage(1)
            }}
            aria-label="게임 필터 선택"
          >
            <option value="">전체 게임 ({schedules.length})</option>
            {games.map((g) => {
              const count = schedules.filter((s) => s.game_id === g.id).length
              return (
                <option key={g.id} value={g.id}>
                  {g.name} ({count})
                </option>
              )
            })}
          </CustomSelect>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenPastSchedules}
            className="flex items-center gap-1.5"
            aria-label="지난 일정 모아보기"
          >
            <History className="h-4 w-4" />
            지난 일정
          </Button>
          <Button onClick={openAddModal} className="flex items-center gap-1.5">
            <Plus className="h-4 w-4" />
            새 일정 등록
          </Button>
        </div>
      </div>

      {/* 일정 목록 카드 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            <CardTitle className="text-base font-semibold">등록된 일정</CardTitle>
          </div>
          <span className="text-xs text-content-secondary">
            {filteredSchedules.length}개의 일정
          </span>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoadingSchedules ? (
            <div className="flex items-center justify-center py-12 text-content-secondary">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              일정 목록을 불러오는 중...
            </div>
          ) : filteredSchedules.length === 0 ? (
            <div className="text-center py-12 text-content-secondary">
              {selectedGameFilter ? "선택한 게임에 등록된 일정이 없습니다." : "등록된 일정이 없습니다. 새 일정을 추가해주세요."}
            </div>
          ) : (
            <>
              <div className="divide-y divide-line">
                {paginatedSchedules.map((schedule) => {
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
                        <div className="absolute left-0 top-0 bottom-0 w-28 overflow-hidden z-0 pointer-events-none">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={iconUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-left select-none"
                            style={{
                              maskImage: "linear-gradient(to right, black 25%, transparent 100%)",
                              WebkitMaskImage: "linear-gradient(to right, black 25%, transparent 100%)",
                              opacity: 0.35,
                            }}
                          />
                        </div>
                      )}
                      <div className="space-y-1 min-w-0 z-10">
                        <div className="flex items-center gap-2 flex-wrap">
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
                        <div className="flex items-center gap-2 text-xs text-content-secondary">
                          <span>
                            {isSingleDateItem ? `${schedule.start_date} (단일)` : `${schedule.start_date} ~ ${schedule.end_date}`}
                          </span>
                          {schedule.memo && (
                            <span className="truncate max-w-xs text-content-muted">· {schedule.memo}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 self-end sm:self-center sm:shrink-0 max-w-full">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDuplicateModal(schedule)}
                          className="h-8 px-2.5 text-xs flex items-center gap-1"
                          aria-label={`일정 복사: ${schedule.title}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          복사
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(schedule)}
                          className="h-8 px-2.5 text-xs flex items-center gap-1"
                          aria-label={`일정 수정: ${schedule.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          수정
                        </Button>
                        {schedule.is_official === false && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPublishingSchedule(schedule)}
                            className="h-8 px-2.5 text-xs flex items-center gap-1"
                            aria-label={`공식 전환: ${schedule.title}`}
                          >
                            <BadgeCheck className="h-3.5 w-3.5" />
                            공식 전환
                          </Button>
                        )}
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeletingSchedule(schedule)}
                          className="h-8 px-2.5 text-xs flex items-center gap-1"
                          aria-label={`일정 삭제: ${schedule.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          삭제
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {totalSchedulePages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line mt-2">
                  <p className="text-xs text-content-secondary">
                    전체 {filteredSchedules.length}개 일정 중{" "}
                    <span className="font-semibold text-content">
                      {currentSchedulePage} / {totalSchedulePages}
                    </span>{" "}
                    페이지
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentSchedulePage((p) => Math.max(1, p - 1))}
                      disabled={currentSchedulePage === 1}
                      aria-label="이전 페이지"
                      className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span className="ml-1">이전</span>
                    </Button>

                    <div className="flex flex-wrap items-center justify-center gap-1">
                      {getPaginationRange(currentSchedulePage, totalSchedulePages).map((p, idx) =>
                        p === "..." ? (
                          <span key={`schedule-ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                            ...
                          </span>
                        ) : (
                          <Button
                            key={`schedule-page-${p}`}
                            size="sm"
                            variant={p === currentSchedulePage ? "default" : "outline"}
                            onClick={() => setCurrentSchedulePage(p as number)}
                            aria-label={`${p} 페이지로 이동`}
                            aria-current={p === currentSchedulePage ? "page" : undefined}
                            className={`h-7 w-7 sm:h-8 sm:w-8 p-0 text-xs ${
                              p === currentSchedulePage
                                ? "bg-primary text-primary-foreground font-semibold hover:bg-primary-hover"
                                : "bg-surface border-line-control text-content hover:bg-surface-2"
                            }`}
                          >
                            {p}
                          </Button>
                        ),
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCurrentSchedulePage((p) => Math.min(totalSchedulePages, p + 1))}
                      disabled={currentSchedulePage === totalSchedulePages}
                      aria-label="다음 페이지"
                      className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                    >
                      <span className="mr-1">다음</span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  )
}
