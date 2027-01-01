"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { DuplicatePickupNameError, registerPickupOnlyCharacter } from "@/lib/pickup-character-registration"
import {
  RECURRING_CONTENT_CONSTRAINT,
  RECURRING_CONTENT_MIGRATION_MESSAGE,
  RECURRING_CONTENT_TYPE_MESSAGE,
  isMissingRecurringContentColumnError,
  recurringContentKey,
} from "@/lib/recurring-content"
import {
  SCHEDULE_TIME_PENDING_MESSAGE,
  composeScheduleAt,
  getKstTime,
  getResetEndMoment,
  isMissingScheduleTimeColumnError,
  stripScheduleTimeFields,
} from "@/lib/schedule-time"
import { MAX_PICKUP_CHARACTERS, getCharacterLabel, type ScheduleItem } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { ScheduleList } from "@/components/admin/use-schedule-list"
import type { NewPickupCharacter } from "@/components/admin/use-new-pickup-character"

/** 일정 등록·수정·복사 폼의 입력값과 저장. */
export function useScheduleForm(
  catalog: AdminCatalog,
  upscale: IconUpscale,
  scheduleList: ScheduleList,
  newPickup: NewPickupCharacter,
) {
  const {
    games,
    characters,
    setCharacters,
    recurringKeys,
    setMessage,
    fetchSchedules,
    fetchPastSchedules,
    refreshRecurringKeys,
  } = catalog
  const { useAiUpscale, isProcessingIcon, setIsProcessingIcon } = upscale
  const { selectedGameFilter, setIsPastModalOpen, returnToPastModal, setReturnToPastModal } = scheduleList
  const {
    setIsNewPickupOpen,
    newPickupName,
    setNewPickupName,
    newPickupImageSource,
    setNewPickupImageSource,
    setNewPickupError,
    setIsSavingNewPickup,
  } = newPickup

  // 모달 상태 (추가 및 수정 공용)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [gameId, setGameId] = useState("")
  const [scheduleType, setScheduleType] = useState<"VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER">("VERSION")
  const [isRerun, setIsRerun] = useState(false)
  // R155: 주기 콘텐츠 flag. Untouched new forms may be pre-checked from same-titled flagged rounds (recurringKeys).
  const [isRecurringContent, setIsRecurringContent] = useState(false)
  const [isRecurringTouched, setIsRecurringTouched] = useState(false)
  const [originalIsRecurringContent, setOriginalIsRecurringContent] = useState<boolean | null>(null)
  const [pickupCharacterIds, setPickupCharacterIds] = useState<string[]>([])
  const [pickupSearch, setPickupSearch] = useState("")
  const [originalPickupIds, setOriginalPickupIds] = useState<string[]>([])
  const [isTitleAutoFilled, setIsTitleAutoFilled] = useState(false)
  const [originalIsRerun, setOriginalIsRerun] = useState<boolean | null>(null)
  const [isOfficial, setIsOfficial] = useState(true)
  const [isSingleDate, setIsSingleDate] = useState(false)
  const [title, setTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  // R85 optional KST times (`HH:mm`, empty = date only) and estimate flags.
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [startEstimated, setStartEstimated] = useState(false)
  const [endEstimated, setEndEstimated] = useState(false)
  const [originalHadTimes, setOriginalHadTimes] = useState(false)
  const [memo, setMemo] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const resetPickupState = (ids: string[] = []) => {
    setPickupCharacterIds(ids)
    setPickupSearch("")
    setIsTitleAutoFilled(false)
    setIsNewPickupOpen(false)
    setNewPickupName("")
    setNewPickupImageSource("")
    setNewPickupError(null)
  }

  const openAddModal = () => {
    setEditingScheduleId(null)
    setIsDuplicating(false)
    setOriginalIsRerun(null)
    setOriginalPickupIds([])
    resetPickupState()
    setGameId(selectedGameFilter || "")
    setScheduleType("VERSION")
    setIsRerun(false)
    setIsRecurringContent(false)
    setIsRecurringTouched(false)
    setOriginalIsRecurringContent(null)
    setIsOfficial(true)
    setIsSingleDate(false)
    setTitle("")
    setStartDate("")
    setEndDate("")
    resetTimeFields()
    setMemo("")
    setFormError(null)
    setIsModalOpen(true)
  }

  const resetTimeFields = () => {
    setStartTime("")
    setEndTime("")
    setStartEstimated(false)
    setEndEstimated(false)
    setOriginalHadTimes(false)
  }

  const loadTimeFields = (schedule: ScheduleItem) => {
    setStartTime(getKstTime(schedule.start_at))
    setEndTime(getKstTime(schedule.end_at))
    setStartEstimated(!!schedule.start_at && schedule.start_at_estimated === true)
    setEndEstimated(!!schedule.end_at && schedule.end_at_estimated === true)
    setOriginalHadTimes(!!schedule.start_at || !!schedule.end_at)
  }

  // 기존 일정 값을 그대로 채운 상태로 '새 일정' 모달을 연다 (저장 시 insert)
  const openDuplicateModal = (schedule: ScheduleItem) => {
    setEditingScheduleId(null)
    setIsDuplicating(true)
    setOriginalIsRerun(null)
    setOriginalPickupIds([])
    resetPickupState(schedule.pickup_character_ids ?? [])
    setGameId(schedule.game_id)
    setScheduleType(schedule.schedule_type)
    setIsRerun(schedule.is_rerun === true)
    // R155-CREV-002: a copy inherits the source flag as is; the suggestion never overrides it (inserted as a new row).
    setIsRecurringContent(schedule.is_recurring_content === true)
    setIsRecurringTouched(true)
    setOriginalIsRecurringContent(null)
    setIsOfficial(schedule.is_official ?? true)
    setIsSingleDate(schedule.start_date === schedule.end_date)
    setTitle(schedule.title)
    setStartDate(schedule.start_date)
    setEndDate(schedule.end_date)
    loadTimeFields(schedule)
    setMemo(schedule.memo || "")
    setFormError(null)
    setIsModalOpen(true)
  }

  const openEditModal = (schedule: ScheduleItem) => {
    setEditingScheduleId(schedule.id)
    setIsDuplicating(false)
    setOriginalIsRerun(schedule.is_rerun === true)
    setOriginalPickupIds(schedule.pickup_character_ids ?? [])
    resetPickupState(schedule.pickup_character_ids ?? [])
    setGameId(schedule.game_id)
    setScheduleType(schedule.schedule_type)
    setIsRerun(schedule.is_rerun === true)
    setIsRecurringContent(schedule.is_recurring_content === true)
    setIsRecurringTouched(true)
    setOriginalIsRecurringContent(schedule.is_recurring_content === true)
    setIsOfficial(schedule.is_official ?? true)
    setIsSingleDate(schedule.start_date === schedule.end_date)
    setTitle(schedule.title)
    setStartDate(schedule.start_date)
    setEndDate(schedule.end_date)
    loadTimeFields(schedule)
    setMemo(schedule.memo || "")
    setFormError(null)
    setIsModalOpen(true)
  }

  const handleEditFromPast = (schedule: ScheduleItem) => {
    setReturnToPastModal(true)
    setIsPastModalOpen(false)
    openEditModal(schedule)
  }

  const handleCloseScheduleModal = () => {
    setIsModalOpen(false)
    if (returnToPastModal) {
      setIsPastModalOpen(true)
      setReturnToPastModal(false)
    }
  }

  // R155 §4.2: an untouched new (non-copy) CONTENTS form is pre-checked when the same game already has a flagged round with
  // this title. The admin can uncheck it; a manual choice is never overwritten when the title changes afterwards.
  const isRecurringSuggested =
    !editingScheduleId &&
    !isRecurringTouched &&
    scheduleType === "CONTENTS" &&
    !!gameId &&
    title.trim() !== "" &&
    recurringKeys.has(recurringContentKey(gameId, title))
  const recurringChecked = scheduleType === "CONTENTS" && (isRecurringTouched ? isRecurringContent : isRecurringContent || isRecurringSuggested)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const finalEndDate = isSingleDate ? startDate : endDate
    if (!gameId || !title.trim() || !startDate || !finalEndDate) {
      setFormError("필수 항목(게임, 타이틀, 날짜)을 모두 입력해주세요.")
      return
    }

    if (startDate > finalEndDate) {
      setFormError("종료일은 시작일보다 이전일 수 없습니다.")
      return
    }

    // R85: times are optional; a start/end time pair on the same day must be in order.
    const startAt = composeScheduleAt(startDate, startTime)
    const endAt = composeScheduleAt(finalEndDate, endTime)
    if (startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime()) {
      setFormError("종료 시각은 시작 시각보다 늦어야 합니다.")
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    // Pickup characters are catalog ids only (A1 D-03); write them when present and clear only what the original had (NR-11).
    const nextPickupIds = scheduleType === "PICKUP" ? pickupCharacterIds : []
    const pickupPayload: { pickup_character_ids?: string[] } =
      nextPickupIds.length > 0
        ? { pickup_character_ids: nextPickupIds }
        : editingScheduleId && originalPickupIds.length > 0
          ? { pickup_character_ids: [] as string[] }
          : {}
    const schedulePayload = {
      game_id: gameId,
      schedule_type: scheduleType,
      is_official: isOfficial,
      title: title.trim(),
      start_date: startDate,
      end_date: finalEndDate,
      memo: memo.trim() || null,
      // Time columns are sent only when used (or when an edited schedule had times that may now be cleared), so a database
      // without the R85 migration keeps working for date-only schedules.
      ...(startAt || endAt || originalHadTimes
        ? { start_at: startAt, end_at: endAt, start_at_estimated: !!startAt && startEstimated, end_at_estimated: !!endAt && endEstimated }
        : {}),
      ...(isRerun ? { is_rerun: true } : editingScheduleId && originalIsRerun ? { is_rerun: false } : {}),
      // R155: same pattern as is_rerun so a database without the column keeps working for unflagged schedules.
      ...(recurringChecked
        ? { is_recurring_content: true }
        : editingScheduleId && originalIsRecurringContent
          ? { is_recurring_content: false }
          : {}),
      ...pickupPayload,
    }

    const describeWriteError = (error: { code?: string; message?: string }, fallback: string) => {
      // R155 checks come first (spec §4.2, R155-CREV-005): the R33/R52 texts below also match 42703/23514.
      const hasRecurringField = "is_recurring_content" in schedulePayload
      if (hasRecurringField && isMissingRecurringContentColumnError(error)) return RECURRING_CONTENT_MIGRATION_MESSAGE
      if (error.code === "23514" && (hasRecurringField || (error.message ?? "").includes(RECURRING_CONTENT_CONSTRAINT))) {
        return RECURRING_CONTENT_TYPE_MESSAGE
      }
      const migrationError = error.code === "42703" || error.code === "PGRST204" || error.code === "23514"
      if (Object.keys(pickupPayload).length > 0 && (migrationError || (error.message ?? "").includes("픽업 캐릭터"))) {
        return "R52 마이그레이션이 적용되지 않았거나 픽업 캐릭터 조건(같은 게임의 캐릭터·최대 8명·픽업 일정 전용)을 위반했습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."
      }
      return migrationError
        ? "R33 마이그레이션이 적용되지 않았거나 복각 조건이 올바르지 않습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."
        : fallback + error.message
    }

    // R85: a database without the time columns rejects the write (42703/PGRST204); save again without the times and say so.
    let timesDropped = false
    const writeSchedule = async (payload: object) =>
      editingScheduleId
        ? await supabase.from("game_schedules").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editingScheduleId)
        : await supabase.from("game_schedules").insert(payload as typeof schedulePayload)
    const saveWithFallback = async () => {
      const first = await writeSchedule(schedulePayload)
      if (first.error && isMissingScheduleTimeColumnError(first.error) && "start_at" in schedulePayload) {
        timesDropped = true
        return writeSchedule(stripScheduleTimeFields(schedulePayload))
      }
      return first
    }

    if (editingScheduleId) {
      // 기존 일정 수정
      const { error } = await saveWithFallback()

      setIsSubmitting(false)

      if (error) {
        setFormError(describeWriteError(error, "일정 수정에 실패했습니다: "))
      } else {
        setMessage({ type: "success", text: timesDropped ? `일정이 수정되었습니다. ${SCHEDULE_TIME_PENDING_MESSAGE}` : "일정이 성공적으로 수정되었습니다." })
        setIsModalOpen(false)
        void fetchSchedules()
        void refreshRecurringKeys()
        void fetchPastSchedules()
        if (returnToPastModal) {
          setIsPastModalOpen(true)
          setReturnToPastModal(false)
        }
      }
    } else {
      // 새 일정 등록
      const { error } = await saveWithFallback()

      setIsSubmitting(false)

      if (error) {
        setFormError(describeWriteError(error, "일정 추가에 실패했습니다: "))
      } else {
        setMessage({ type: "success", text: timesDropped ? `일정이 추가되었습니다. ${SCHEDULE_TIME_PENDING_MESSAGE}` : "일정이 성공적으로 추가되었습니다." })
        setIsModalOpen(false)
        void fetchSchedules()
        void refreshRecurringKeys()
        void fetchPastSchedules()
        if (returnToPastModal) {
          setIsPastModalOpen(true)
          setReturnToPastModal(false)
        }
      }
    }
  }

  // Pickup avatar source of the schedule form: characters of the chosen game (mode A) or direct image (mode B).
  const pickupGameCharacters = characters.filter((character) => character.game_id === gameId)
  const pickupLabel = getCharacterLabel(games.find((game) => game.id === gameId)?.classification_schema)
  const visiblePickupCharacters = pickupGameCharacters.filter((character) =>
    !pickupSearch.trim() || character.name.toLowerCase().includes(pickupSearch.trim().toLowerCase()),
  )

  const togglePickupCharacter = (characterId: string, knownName?: string) => {
    const next = pickupCharacterIds.includes(characterId)
      ? pickupCharacterIds.filter((id) => id !== characterId)
      : pickupCharacterIds.length >= MAX_PICKUP_CHARACTERS ? pickupCharacterIds : [...pickupCharacterIds, characterId]
    setPickupCharacterIds(next)
    // Auto-complete the title while it is empty or still the previous auto-generated one; manual edits stop it.
    const names = next
      .map((id) => (id === characterId && knownName ? knownName : characters.find((character) => character.id === id)?.name))
      .filter((name): name is string => !!name)
    const autoTitle = names.length > 0 ? names.join(" / ") : ""
    if (!title.trim() || isTitleAutoFilled) {
      setTitle(autoTitle)
      setIsTitleAutoFilled(autoTitle !== "")
    }
  }

  // Registers a pickup-only character for the schedule's game right away and adds it to the selection (U-04).
  const handleRegisterNewPickupCharacter = async () => {
    if (isProcessingIcon) return
    const name = newPickupName.trim()
    if (!gameId) {
      setNewPickupError("먼저 게임을 선택해 주세요.")
      return
    }
    if (!name || name.length > 100) {
      setNewPickupError("캐릭터 이름을 1~100자로 입력해 주세요.")
      return
    }
    if (pickupCharacterIds.length >= MAX_PICKUP_CHARACTERS) {
      setNewPickupError(`픽업 캐릭터는 최대 ${MAX_PICKUP_CHARACTERS}명까지 선택할 수 있습니다.`)
      return
    }
    setIsSavingNewPickup(true)
    setNewPickupError(null)
    setIsProcessingIcon(true)
    try {
      const created = await registerPickupOnlyCharacter({
        gameId,
        name,
        imageSource: newPickupImageSource,
        existingCharacters: characters,
        useAiUpscale,
      })
      setCharacters((prev) => [...prev, created])
      togglePickupCharacter(created.id, created.name)
      setIsNewPickupOpen(false)
      setNewPickupName("")
      setNewPickupImageSource("")
      } catch (error: unknown) {
      if (error instanceof DuplicatePickupNameError) {
        setNewPickupError(`${error.message} 목록에서 선택해 주세요.`)
      } else {
        setNewPickupError(error instanceof Error ? error.message : "픽업 캐릭터를 등록하지 못했습니다.")
      }
    } finally {
      setIsSavingNewPickup(false)
      setIsProcessingIcon(false)
    }
  }

  // R85: reset-time shortcut of the schedule form (only for games with a server reset time).
  const scheduleResetTime = games.find((game) => game.id === gameId)?.daily_reset_time ?? ""
  const resetFill = scheduleResetTime && endDate ? getResetEndMoment(endDate, scheduleResetTime) : null
  const handleFillResetEnd = () => {
    if (!resetFill) return
    setEndDate(resetFill.date)
    setEndTime(resetFill.time)
  }

  return {
    isModalOpen,
    editingScheduleId,
    isDuplicating,
    gameId,
    setGameId,
    scheduleType,
    setScheduleType,
    isRerun,
    setIsRerun,
    setIsRecurringContent,
    setIsRecurringTouched,
    pickupCharacterIds,
    pickupSearch,
    setPickupSearch,
    setIsTitleAutoFilled,
    isOfficial,
    setIsOfficial,
    isSingleDate,
    setIsSingleDate,
    title,
    setTitle,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    startEstimated,
    setStartEstimated,
    endEstimated,
    setEndEstimated,
    memo,
    setMemo,
    isSubmitting,
    formError,
    resetPickupState,
    openAddModal,
    openDuplicateModal,
    openEditModal,
    handleEditFromPast,
    handleCloseScheduleModal,
    isRecurringSuggested,
    recurringChecked,
    handleSubmit,
    pickupGameCharacters,
    pickupLabel,
    visiblePickupCharacters,
    togglePickupCharacter,
    handleRegisterNewPickupCharacter,
    scheduleResetTime,
    resetFill,
    handleFillResetEnd,
  }
}

export type ScheduleForm = ReturnType<typeof useScheduleForm>
