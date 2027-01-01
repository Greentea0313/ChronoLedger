"use client"

import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { SCHEDULES_PER_PAGE, PAST_SCHEDULES_PER_PAGE, type ScheduleItem } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"

/** 일정 목록과 지난 일정 창의 필터·페이지, 일정 삭제와 공식 전환. */
export function useScheduleList(catalog: AdminCatalog) {
  const { schedules, pastSchedules, setMessage, fetchSchedules, fetchPastSchedules } = catalog

  const [selectedGameFilter, setSelectedGameFilter] = useState<string>("")
  const [currentSchedulePage, setCurrentSchedulePage] = useState(1)

  const filteredSchedules = useMemo(() => {
    return schedules.filter((schedule) => {
      if (!selectedGameFilter) return true
      return schedule.game_id === selectedGameFilter
    })
  }, [schedules, selectedGameFilter])

  const totalSchedulePages = Math.max(1, Math.ceil(filteredSchedules.length / SCHEDULES_PER_PAGE))

  useEffect(() => {
    if (currentSchedulePage > totalSchedulePages) {
      setCurrentSchedulePage(totalSchedulePages)
    }
  }, [currentSchedulePage, totalSchedulePages])

  // 삭제 확인 모달
  const [deletingSchedule, setDeletingSchedule] = useState<ScheduleItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [publishingSchedule, setPublishingSchedule] = useState<ScheduleItem | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)

  // 지난 일정 모달 상태
  const [isPastModalOpen, setIsPastModalOpen] = useState(false)

  const [pastGameFilter, setPastGameFilter] = useState<string>("")
  const [pastSearchQuery, setPastSearchQuery] = useState("")
  const [currentPastPage, setCurrentPastPage] = useState(1)
  const [returnToPastModal, setReturnToPastModal] = useState(false)

  const filteredPastSchedules = useMemo(() => {
    return pastSchedules.filter((schedule) => {
      if (pastGameFilter && schedule.game_id !== pastGameFilter) return false
      if (pastSearchQuery.trim()) {
        const query = pastSearchQuery.trim().toLowerCase()
        const titleMatch = schedule.title.toLowerCase().includes(query)
        const memoMatch = schedule.memo?.toLowerCase().includes(query) ?? false
        if (!titleMatch && !memoMatch) return false
      }
      return true
    })
  }, [pastSchedules, pastGameFilter, pastSearchQuery])

  const totalPastPages = Math.max(1, Math.ceil(filteredPastSchedules.length / PAST_SCHEDULES_PER_PAGE))

  useEffect(() => {
    if (currentPastPage > totalPastPages) {
      setCurrentPastPage(totalPastPages)
    }
  }, [currentPastPage, totalPastPages])

  const paginatedPastSchedules = useMemo(() => {
    const start = (currentPastPage - 1) * PAST_SCHEDULES_PER_PAGE
    return filteredPastSchedules.slice(start, start + PAST_SCHEDULES_PER_PAGE)
  }, [filteredPastSchedules, currentPastPage])

  const handleOpenPastSchedules = () => {
    setIsPastModalOpen(true)
    setCurrentPastPage(1)
    void fetchPastSchedules()
  }

  const handleDeleteFromPast = (schedule: ScheduleItem) => {
    setReturnToPastModal(true)
    setIsPastModalOpen(false)
    setDeletingSchedule(schedule)
  }

  const handleCancelDelete = () => {
    setDeletingSchedule(null)
    if (returnToPastModal) {
      setIsPastModalOpen(true)
      setReturnToPastModal(false)
    }
  }

  // Unofficial -> official is one-way: the same game_schedules row becomes visible to every user, including guests.
  const handlePublishSchedule = async () => {
    if (!publishingSchedule) return
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    setIsPublishing(true)
    const { error } = await supabase
      .from("game_schedules")
      .update({ is_official: true, updated_at: new Date().toISOString() })
      .eq("id", publishingSchedule.id)
    setIsPublishing(false)
    if (error) {
      setMessage({ type: "error", text: "공식 전환에 실패했습니다: " + error.message })
      return
    }
    setMessage({ type: "success", text: "일정이 공식으로 전환되었습니다." })
    setPublishingSchedule(null)
    void fetchSchedules()
  }

  const handleDelete = async () => {
    if (!deletingSchedule) return
    setIsDeleting(true)

    const { error } = await supabase
      .from("game_schedules")
      .delete()
      .eq("id", deletingSchedule.id)

    setIsDeleting(false)

    if (error) {
      setMessage({ type: "error", text: "일정 삭제에 실패했습니다: " + error.message })
    } else {
      setMessage({ type: "success", text: "일정이 삭제되었습니다." })
      setDeletingSchedule(null)
      void fetchSchedules()
      void fetchPastSchedules()
      if (returnToPastModal) {
        setIsPastModalOpen(true)
        setReturnToPastModal(false)
      }
    }
  }

  const paginatedSchedules = filteredSchedules.slice(
    (currentSchedulePage - 1) * SCHEDULES_PER_PAGE,
    currentSchedulePage * SCHEDULES_PER_PAGE,
  )

  return {
    selectedGameFilter,
    setSelectedGameFilter,
    currentSchedulePage,
    setCurrentSchedulePage,
    filteredSchedules,
    totalSchedulePages,
    deletingSchedule,
    setDeletingSchedule,
    isDeleting,
    publishingSchedule,
    setPublishingSchedule,
    isPublishing,
    isPastModalOpen,
    setIsPastModalOpen,
    pastGameFilter,
    setPastGameFilter,
    pastSearchQuery,
    setPastSearchQuery,
    currentPastPage,
    setCurrentPastPage,
    returnToPastModal,
    setReturnToPastModal,
    filteredPastSchedules,
    totalPastPages,
    paginatedPastSchedules,
    handleOpenPastSchedules,
    handleDeleteFromPast,
    handleCancelDelete,
    handlePublishSchedule,
    handleDelete,
    paginatedSchedules,
  }
}

export type ScheduleList = ReturnType<typeof useScheduleList>
