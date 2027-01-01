"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { useOnlineStatus } from "@/lib/use-online-status"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import { insertTabOnKeyDown } from "@/lib/textarea-tab"
import { assertIconDataUrlSize } from "@/lib/image-resizer"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import {
  SCHEDULE_TIME_PENDING_MESSAGE,
  composeScheduleAt,
  formatSchedulePeriod,
  getKstTime,
  isMissingScheduleTimeColumnError,
  stripScheduleTimeFields,
} from "@/lib/schedule-time"
import { convertIconSourceToDataUrlWithUpscale, isDesktopAiUpscaleAvailable, isLowResolutionFile } from "@/lib/image-upscaler"
import { isCharacterTemplateActive, normalizeClassificationSchema, OTHER_FILTER_LABEL, type ClassificationSchema } from "@/lib/character-utils"
import { getKstToday } from "@/lib/dashboard-date"
import { validateGameRequest, validateScheduleRequest } from "./request-validation"

import { CustomSelect } from "@/components/ui/custom-select"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
type Game = { id: string; name: string; classification_schema?: ClassificationSchema }

const MAX_PICKUP_CHARACTERS = 8
type Character = { id: string; game_id: string; name: string; rarity: string | null; attributes: Record<string, string>; is_pickup_only: boolean }
/** A new character the user proposes inside a pickup schedule request; the admin registers it as pickup-only on approval. */
type PickupProposal = { name: string; iconUrl: string | null }
type Schedule = {
  id: string
  game_id: string
  title: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  is_rerun?: boolean
  is_official?: boolean
  pickup_character_ids?: string[] | null
  start_date: string
  end_date: string
  /** R85 optional KST times; absent on a database without the migration. */
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  memo: string | null
}
type GameRequest = {
  id: string
  name: string
  memo: string | null
  request_status: "PENDING" | "APPROVED" | "REJECTED"
  admin_memo: string | null
}
type ScheduleRequest = {
  id: string
  game_id: string
  target_schedule_id: string | null
  title: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  is_rerun?: boolean
  is_official: boolean
  start_date: string
  end_date: string
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  memo: string | null
  request_status: "PENDING" | "APPROVED" | "REJECTED"
  admin_memo: string | null
}
type FeedbackCategory = "기능 제안" | "오류 신고" | "기타"
type FeedbackRequest = {
  id: string
  category: FeedbackCategory
  title: string
  content: string
  request_status: "PENDING" | "ANSWERED" | "CLOSED"
  admin_answer: string | null
  created_at?: string | null
}
type RequestKind = "game" | "schedule" | "character" | "feedback"
type RequestMode = "ADD" | "EDIT"

const statusLabels = { PENDING: "검토 대기", APPROVED: "승인", REJECTED: "반려" }
const feedbackStatusLabels = { PENDING: "검토 대기", ANSWERED: "답변 완료", CLOSED: "종료" }
const FEEDBACK_CATEGORIES: FeedbackCategory[] = ["기능 제안", "오류 신고", "기타"]
const FEEDBACK_TITLE_MAX = 100
const FEEDBACK_CONTENT_MAX = 2000
const DAILY_FEEDBACK_LIMIT = 3

function toKstDateKey(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

/** `feedback_requests` not migrated yet (R84): behave as an empty list instead of failing the history tab. */
function isMissingFeedbackTable(error: { code?: string } | null | undefined): boolean {
  const code = error?.code ?? ""
  return code === "42P01" || code === "PGRST205"
}

export function RequestSubmissionModal({
  triggerText = "+ 추가 요청",
  className,
  initialKind,
}: {
  triggerText?: ReactNode
  className?: string
  initialKind?: RequestKind
} = {}) {
  const { user, role } = useAuth()
  const isAdmin = role === "admin"
  const isOnline = useOnlineStatus()
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("submit")
  const [requestKind, setRequestKind] = useState<RequestKind>("game")
  const [requestMode, setRequestMode] = useState<RequestMode>("ADD")
  const [games, setGames] = useState<Game[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [gameRequests, setGameRequests] = useState<GameRequest[]>([])
  const [scheduleRequests, setScheduleRequests] = useState<ScheduleRequest[]>([])
  const [feedbackRequests, setFeedbackRequests] = useState<FeedbackRequest[]>([])
  const [feedbackCategory, setFeedbackCategory] = useState<FeedbackCategory>("기능 제안")
  const [feedbackTitle, setFeedbackTitle] = useState("")
  const [feedbackContent, setFeedbackContent] = useState("")
  const todayFeedbackCount = useMemo(() => {
    const today = getKstToday()
    return feedbackRequests.filter((item) => toKstDateKey(item.created_at) === today).length
  }, [feedbackRequests])
  const remainingFeedbackCount = Math.max(0, DAILY_FEEDBACK_LIMIT - todayFeedbackCount)
  const isFeedbackLimitReached = !isAdmin && requestKind === "feedback" && remainingFeedbackCount === 0
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [gameId, setGameId] = useState("")
  const [targetScheduleId, setTargetScheduleId] = useState("")
  const [title, setTitle] = useState("")
  const [scheduleType, setScheduleType] = useState<"VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER">("VERSION")
  const [isRerun, setIsRerun] = useState(false)
  const [isOfficial, setIsOfficial] = useState(true)
  const [pickupCharacterIds, setPickupCharacterIds] = useState<string[]>([])
  const [pickupProposals, setPickupProposals] = useState<PickupProposal[]>([])
  const [isProposalOpen, setIsProposalOpen] = useState(false)
  const [proposalName, setProposalName] = useState("")
  const [proposalImageSource, setProposalImageSource] = useState("")
  // R81: both image inputs of this modal (proposal image, character icon) use the shared image dialog.
  const [isProposalImageDialogOpen, setIsProposalImageDialogOpen] = useState(false)
  const [proposalError, setProposalError] = useState<string | null>(null)
  const [pickupSearch, setPickupSearch] = useState("")
  const [isTitleAutoFilled, setIsTitleAutoFilled] = useState(false)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  // R85 optional KST times (`HH:mm`, empty = date only) and estimate flags.
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [startEstimated, setStartEstimated] = useState(false)
  const [endEstimated, setEndEstimated] = useState(false)
  const [scheduleMemo, setScheduleMemo] = useState("")
  const [characterRequestMode, setCharacterRequestMode] = useState<"ADD" | "UPDATE">("ADD")
  const [targetCharacterId, setTargetCharacterId] = useState("")
  const [characterName, setCharacterName] = useState("")
  const [characterRarity, setCharacterRarity] = useState("")
  const [characterAttributes, setCharacterAttributes] = useState<Record<string, string>>({})
  const [characterIconUrl, setCharacterIconUrl] = useState("")
  const [isCharacterIconDialogOpen, setIsCharacterIconDialogOpen] = useState(false)
  const [characterMemo, setCharacterMemo] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isAiUpscaleVisible, setIsAiUpscaleVisible] = useState(false)
  const [useAiUpscale, setUseAiUpscale] = useState(true)
  const [isProcessingIcon, setIsProcessingIcon] = useState(false)
  // The AI toggle is offered only after a selected/pasted image is detected below 256px (R60-REV-006).
  const [isAiUpscaleCandidate, setIsAiUpscaleCandidate] = useState(false)
  const [aiUpscaleFallbackNotice, setAiUpscaleFallbackNotice] = useState(false)
  const noteIconCandidate = (file: File | null | undefined) => {
    setAiUpscaleFallbackNotice(false)
    if (!file) {
      setIsAiUpscaleCandidate(false)
      return
    }
    void isLowResolutionFile(file).then(setIsAiUpscaleCandidate)
  }
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    setIsAiUpscaleVisible(isDesktopAiUpscaleAvailable())
  }, [])

  const schedulesForGame = useMemo(() => schedules.filter((item) => item.game_id === gameId), [gameId, schedules])
  const gameNames = useMemo(() => new Map(games.map((game) => [game.id, game.name])), [games])
  // Character requests are only allowed for games whose admin template is active (NR-09).
  const characterGames = useMemo(
    () => games.filter((game) => isCharacterTemplateActive(game, characters.filter((character) => character.game_id === game.id && !character.is_pickup_only).length)),
    [characters, games],
  )
  const characterGame = games.find((game) => game.id === gameId)
  const characterSchema = characterGame?.classification_schema
  const characterLabel = characterSchema?.character_label || "캐릭터"
  // Pickup characters (A1 U-06): every catalog character of the game (regular + pickup-only) plus new proposals.
  const pickupGameCharacters = useMemo(() => characters.filter((character) => character.game_id === gameId), [characters, gameId])
  const pickupLabel = characterLabel
  const pickupTotal = pickupCharacterIds.length + pickupProposals.length
  const visiblePickupCharacters = pickupGameCharacters.filter((character) =>
    !pickupSearch.trim() || character.name.toLowerCase().includes(pickupSearch.trim().toLowerCase()),
  )
  const resetPickupState = (ids: string[] = []) => {
    setPickupCharacterIds(ids)
    setPickupProposals([])
    setPickupSearch("")
    setIsTitleAutoFilled(false)
    setIsProposalOpen(false)
    setProposalName("")
    setProposalImageSource("")
    setProposalError(null)
  }
  // Auto-complete the title while it is empty or still the previous auto-generated one; manual edits stop it.
  const applyAutoTitle = (ids: string[], proposals: PickupProposal[]) => {
    const names = [
      ...ids.map((id) => characters.find((character) => character.id === id)?.name).filter((value): value is string => !!value),
      ...proposals.map((proposal) => proposal.name),
    ]
    const autoTitle = names.length > 0 ? names.join(" / ") : ""
    if (!title.trim() || isTitleAutoFilled) {
      setTitle(autoTitle)
      setIsTitleAutoFilled(autoTitle !== "")
    }
  }
  const togglePickupCharacter = (characterId: string) => {
    const selected = pickupCharacterIds.includes(characterId)
    if (!selected && pickupTotal >= MAX_PICKUP_CHARACTERS) return
    const next = selected ? pickupCharacterIds.filter((id) => id !== characterId) : [...pickupCharacterIds, characterId]
    setPickupCharacterIds(next)
    applyAutoTitle(next, pickupProposals)
  }
  const removeProposal = (name: string) => {
    const next = pickupProposals.filter((proposal) => proposal.name !== name)
    setPickupProposals(next)
    applyAutoTitle(pickupCharacterIds, next)
  }
  const handleAddProposal = async () => {
    if (isProcessingIcon) return
    const trimmed = proposalName.trim()
    if (!trimmed || trimmed.length > 100) {
      setProposalError("캐릭터 이름을 1~100자로 입력해 주세요.")
      return
    }
    if (pickupTotal >= MAX_PICKUP_CHARACTERS) {
      setProposalError(`선택한 캐릭터와 제안 캐릭터는 합쳐서 최대 ${MAX_PICKUP_CHARACTERS}명까지 가능합니다.`)
      return
    }
    if (pickupProposals.some((proposal) => proposal.name === trimmed)) {
      setProposalError("이미 제안한 이름입니다.")
      return
    }
    if (pickupGameCharacters.some((character) => character.name === trimmed)) {
      setProposalError("이미 등록된 캐릭터입니다. 목록에서 선택해 주세요.")
      return
    }
    setProposalError(null)
    let iconUrl: string | null = null
    const source = proposalImageSource.trim()
    if (source) {
      try {
        // 256x256 WebP like other character icons; an oversized pasted WebP skips the resize, so check the length too.
        iconUrl = assertIconDataUrlSize(await convertIconSourceToDataUrlWithUpscale(source, useAiUpscale))
      } catch (error: unknown) {
        setProposalError(error instanceof Error ? error.message : "이미지를 변환하지 못했습니다.")
        return
      }
    }
    const next = [...pickupProposals, { name: trimmed, iconUrl }]
    setPickupProposals(next)
    applyAutoTitle(pickupCharacterIds, next)
    setIsProposalOpen(false)
    setProposalName("")
    setProposalImageSource("")
  }
  // UPDATE requests overwrite the whole character, so prefill current values (only those still valid in the game schema).
  const handleTargetCharacterChange = (characterId: string) => {
    setTargetCharacterId(characterId)
    setSubmitError(null)
    const target = characters.find((character) => character.id === characterId)
    if (!target) return
    const schema = games.find((game) => game.id === target.game_id)?.classification_schema
    setCharacterName(target.name)
    setCharacterRarity(target.rarity && (schema?.rarities ?? []).includes(target.rarity) ? target.rarity : "")
    setCharacterAttributes(Object.fromEntries(
      Object.entries(target.attributes).filter(([key, value]) => (
        (schema?.axes ?? []).some((axis) => axis.key === key && axis.options.includes(value))
      )),
    ))
  }
  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true)
    setCatalogError(null)
    setGames([])
    setSchedules([])
    try {
      const characterColumns = "id, game_id, name, rarity, attributes"
      const [gamesResult, schedulesResult, firstCharactersResult] = await Promise.all([
        supabase.from("games").select("id, name, classification_schema").order("name"),
        supabase.from("game_schedules").select("*").order("start_date"),
        supabase.from("game_characters").select(`${characterColumns}, is_pickup_only`).order("name"),
      ])
      // Not migrated yet (D-08): every character is a regular roster character.
      const charactersResult = firstCharactersResult.error && (firstCharactersResult.error.code === "42703" || firstCharactersResult.error.code === "PGRST204")
        ? await supabase.from("game_characters").select(characterColumns).order("name")
        : firstCharactersResult
      if (gamesResult.error) setCatalogError("게임 카탈로그를 불러오지 못했습니다.")
      else setGames((gamesResult.data ?? []).map((game) => ({
        id: game.id,
        name: game.name,
        classification_schema: normalizeClassificationSchema(game.classification_schema),
      })))
      setCharacters((charactersResult.data ?? []).map((character) => ({
        id: character.id,
        game_id: character.game_id,
        name: character.name,
        rarity: character.rarity ?? null,
        is_pickup_only: (character as { is_pickup_only?: boolean }).is_pickup_only === true,
        attributes: (character.attributes && typeof character.attributes === "object" && !Array.isArray(character.attributes))
          ? Object.fromEntries(Object.entries(character.attributes).filter(([, value]) => typeof value === "string")) as Record<string, string>
          : {},
      })))
      if (schedulesResult.error) setCatalogError("일정 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")
      else setSchedules(schedulesResult.data ?? [])
    } catch {
      setCatalogError("게임 및 일정 정보를 불러오지 못했습니다. 연결 상태를 확인해 주세요.")
    } finally {
      setCatalogLoading(false)
    }
  }, [])

  const loadRequests = useCallback(async () => {
    setGameRequests([])
    setScheduleRequests([])
    setFeedbackRequests([])
    setHistoryError(null)
    if (!user) {
      setHistoryLoading(false)
      setHistoryError("요청 내역을 보려면 로그인해 주세요.")
      return
    }
    setHistoryLoading(true)
    try {
      const [gamesResult, schedulesResult, feedbackResult] = await Promise.all([
        supabase.from("game_requests").select("id, name, memo, request_status, admin_memo")
          .eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("schedule_requests").select("*")
          .eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("feedback_requests").select("id, category, title, content, request_status, admin_answer, created_at")
          .eq("user_id", user.id).order("created_at", { ascending: false }),
      ])
      if (feedbackResult.error) {
        if (!isMissingFeedbackTable(feedbackResult.error)) setHistoryError("내 건의를 불러오지 못했습니다.")
      } else {
        setFeedbackRequests((feedbackResult.data ?? []) as FeedbackRequest[])
      }
      if (gamesResult.error) setHistoryError("내 게임 요청을 불러오지 못했습니다.")
      else setGameRequests(gamesResult.data ?? [])
      if (schedulesResult.error) setHistoryError("내 일정 요청을 불러오지 못했습니다.")
      else setScheduleRequests(schedulesResult.data ?? [])
    } catch {
      setHistoryError("요청 내역을 불러오지 못했습니다. 연결 상태를 확인해 주세요.")
    } finally {
      setHistoryLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!isOpen) return
    setActiveTab("submit")
    if (initialKind) setRequestKind(initialKind)
    setSubmitError(null)
    setSuccessMessage(null)
    void loadCatalog()
    void loadRequests()
  }, [isOpen, initialKind, loadCatalog, loadRequests])

  useEffect(() => {
    if (requestKind !== "schedule" || requestMode !== "EDIT" || !targetScheduleId) return
    const schedule = schedulesForGame.find((item) => item.id === targetScheduleId)
    if (!schedule) return
    setTitle(schedule.title)
    setScheduleType(schedule.schedule_type)
    setIsRerun(schedule.is_rerun === true)
    setIsOfficial(schedule.is_official ?? true)
    setStartDate(schedule.start_date)
    setEndDate(schedule.end_date)
    setStartTime(getKstTime(schedule.start_at))
    setEndTime(getKstTime(schedule.end_at))
    setStartEstimated(!!schedule.start_at && schedule.start_at_estimated === true)
    setEndEstimated(!!schedule.end_at && schedule.end_at_estimated === true)
    setScheduleMemo(schedule.memo ?? "")
    resetPickupState(schedule.pickup_character_ids ?? [])
  }, [requestKind, requestMode, schedulesForGame, targetScheduleId])

  const resetTimeFields = () => {
    setStartTime("")
    setEndTime("")
    setStartEstimated(false)
    setEndEstimated(false)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isProcessingIcon) return
    setSubmitError(null)
    setSuccessMessage(null)
    if (!user) {
      setSubmitError("요청을 제출하려면 로그인해 주세요.")
      return
    }
    if (isOffline()) {
      setSubmitError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const validationError = requestKind === "game"
      ? validateGameRequest(name)
      : requestKind === "feedback"
        ? (isFeedbackLimitReached ? `오늘 등록 가능한 건의 횟수(${DAILY_FEEDBACK_LIMIT}건)를 모두 사용했습니다.`
          : !feedbackTitle.trim() || feedbackTitle.trim().length > FEEDBACK_TITLE_MAX ? `건의 제목을 1~${FEEDBACK_TITLE_MAX}자로 입력해 주세요.`
          : !feedbackContent.trim() || feedbackContent.trim().length > FEEDBACK_CONTENT_MAX ? `건의 내용을 1~${FEEDBACK_CONTENT_MAX.toLocaleString()}자로 입력해 주세요.`
          : null)
      : requestKind === "schedule"
        ? validateScheduleRequest({ requestMode, gameId, targetScheduleId, title, scheduleType, isRerun, startDate, endDate })
        : (!gameId ? "게임을 선택해 주세요."
          : characterRequestMode === "UPDATE" && !targetCharacterId ? "수정할 캐릭터를 선택해 주세요."
          : !characterName.trim() || characterName.trim().length > 100 ? `${characterLabel} 이름을 1~100자로 입력해 주세요.`
          : characterMemo.length > 500 ? "메모는 500자 이내로 입력해 주세요."
          : null)
    // R85: times are optional; a start/end pair must be in order.
    const startAt = requestKind === "schedule" ? composeScheduleAt(startDate, startTime) : null
    const endAt = requestKind === "schedule" ? composeScheduleAt(endDate, endTime) : null
    const timeOrderError = startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime() ? "종료 시각은 시작 시각보다 늦어야 합니다." : null
    if (validationError || timeOrderError) {
      setSubmitError(validationError ?? timeOrderError)
      return
    }

    setIsSubmitting(true)
    setIsProcessingIcon(true)
    const originalSchedule = requestMode === "EDIT"
      ? schedulesForGame.find((item) => item.id === targetScheduleId)
      : undefined
    // Pickup request payload (NR-11, D-08): write only what exists; on an edit clear only what the original had.
    const isPickup = scheduleType === "PICKUP"
    const nextPickupIds = requestKind === "schedule" && isPickup ? pickupCharacterIds : []
    const nextProposals = requestKind === "schedule" && isPickup ? pickupProposals : []
    const originalPickupIds = originalSchedule?.pickup_character_ids ?? []
    const pickupPayload: { pickup_character_ids?: string[]; pickup_new_characters?: Array<{ name: string; icon_url: string | null }> } =
      requestKind !== "schedule" ? {} : {
        ...(nextPickupIds.length > 0 ? { pickup_character_ids: nextPickupIds } : requestMode === "EDIT" && originalPickupIds.length > 0 ? { pickup_character_ids: [] } : {}),
        ...(nextProposals.length > 0 ? { pickup_new_characters: nextProposals.map((proposal) => ({ name: proposal.name, icon_url: proposal.iconUrl })) } : {}),
      }
    let characterIconDataUrl: string | null = null
    if (requestKind === "character" && characterIconUrl) {
      try {
        characterIconDataUrl = assertIconDataUrlSize(await convertIconSourceToDataUrlWithUpscale(characterIconUrl, useAiUpscale))
      } catch (error: unknown) {
        setSubmitError(error instanceof Error ? error.message : "아이콘 이미지를 변환하지 못했습니다.")
        setIsSubmitting(false)
        setIsProcessingIcon(false)
        return
      }
    }
    // Time columns are sent only when used (or when an edited schedule had times that may now be cleared), so a database
    // without the R85 migration keeps working for date-only requests.
    const hasTimePayload = !!startAt || !!endAt || !!originalSchedule?.start_at || !!originalSchedule?.end_at
    let timesDropped = false
    try {
      const insertScheduleRequest = (payload: object) => supabase.from("schedule_requests").insert(payload as never)
      const result = requestKind === "game"
        ? await supabase.from("game_requests").insert({ user_id: user.id, name: name.trim(), memo: null })
        : requestKind === "feedback"
        ? await supabase.from("feedback_requests").insert({
            user_id: user.id,
            category: feedbackCategory,
            title: feedbackTitle.trim(),
            content: feedbackContent.trim(),
          })
        : requestKind === "schedule"
        ? await (async () => {
            const schedulePayload = {
              user_id: user.id,
              game_id: gameId,
              target_schedule_id: requestMode === "EDIT" ? targetScheduleId : null,
              title: title.trim(),
              schedule_type: scheduleType,
              ...(isRerun ? { is_rerun: true } : originalSchedule?.is_rerun === true ? { is_rerun: false } : {}),
              ...pickupPayload,
              is_official: isOfficial,
              start_date: startDate,
              end_date: endDate,
              ...(hasTimePayload
                ? { start_at: startAt, end_at: endAt, start_at_estimated: !!startAt && startEstimated, end_at_estimated: !!endAt && endEstimated }
                : {}),
              memo: scheduleMemo.trim() || null,
            }
            const first = await insertScheduleRequest(schedulePayload)
            if (first.error && hasTimePayload && isMissingScheduleTimeColumnError(first.error)) {
              timesDropped = true
              return insertScheduleRequest(stripScheduleTimeFields(schedulePayload))
            }
            return first
          })()
        : await supabase.from("character_requests").insert({
            user_id: user.id,
            game_id: gameId,
            target_character_id: characterRequestMode === "UPDATE" ? targetCharacterId : null,
            name: characterName.trim(),
            rarity: characterRarity || null,
            attributes: Object.fromEntries(Object.entries(characterAttributes).filter(([, value]) => value.trim())),
            default_icon_url: characterIconDataUrl,
            memo: characterMemo.trim() || null,
          })
      if (result.error) {
        if (requestKind === "feedback") {
          const isDailyLimitError = result.error.code === "23514" || (result.error.message ?? "").includes("하루 최대 3건")
          if (isDailyLimitError) void loadRequests()
          setSubmitError(isMissingFeedbackTable(result.error)
            ? "R84 마이그레이션이 적용되지 않았습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."
            : isDailyLimitError
              ? `오늘 등록 가능한 건의 횟수(${DAILY_FEEDBACK_LIMIT}건)를 모두 사용했습니다.`
              : "건의를 저장하지 못했습니다. 입력값과 로그인 상태를 확인한 뒤 다시 시도해 주세요.")
          return
        }
        // R171: the DB caps PENDING requests per user and kind; its message already names the kind and the limit.
        if (result.error.code === "P0001" && (result.error.message ?? "").startsWith("검토 대기 중인")) {
          setSubmitError(result.error.message)
          return
        }
        const migrationError = result.error.code === "42703" || result.error.code === "PGRST204" || result.error.code === "23514"
        const pickupViolation = Object.keys(pickupPayload).length > 0 && (migrationError || (result.error.message ?? "").includes("픽업 캐릭터"))
        setSubmitError(pickupViolation
          ? "R52 마이그레이션이 적용되지 않았거나 픽업 캐릭터 조건(같은 게임의 캐릭터·최대 8명·픽업 일정 전용)을 위반했습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."
          : migrationError
            ? "R33 마이그레이션이 적용되지 않았거나 복각 조건이 올바르지 않습니다. 관리자에게 DB 마이그레이션 적용을 요청해 주세요."
            : "요청을 저장하지 못했습니다. 입력값과 로그인 상태를 확인한 뒤 다시 시도해 주세요.")
        return
      }
      setSuccessMessage(timesDropped ? `요청을 제출했습니다. 관리자 검토 후 처리됩니다. ${SCHEDULE_TIME_PENDING_MESSAGE}` : "요청을 제출했습니다. 관리자 검토 후 처리됩니다.")
      if (requestKind === "game") {
        setName("")
      } else if (requestKind === "feedback") {
        setFeedbackCategory("기능 제안")
        setFeedbackTitle("")
        setFeedbackContent("")
      } else if (requestKind === "schedule") {
        setTargetScheduleId("")
        setTitle("")
        setStartDate("")
        setEndDate("")
        resetTimeFields()
        setScheduleMemo("")
        setIsOfficial(true)
        setIsRerun(false)
        resetPickupState()
        setRequestMode("ADD")
      } else {
        setTargetCharacterId("")
        setCharacterName("")
        setCharacterRarity("")
        setCharacterAttributes({})
        setCharacterIconUrl("")
            setCharacterMemo("")
        setCharacterRequestMode("ADD")
      }
      await loadRequests()
    } catch {
      setSubmitError("요청을 저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.")
    } finally {
      setIsSubmitting(false)
      setIsProcessingIcon(false)
    }
  }

  // R81: the AI upscale option lives in the shared image dialog (offered only for detected low-resolution images).
  const aiUpscaleControl =
    (isAiUpscaleVisible && isAiUpscaleCandidate) || aiUpscaleFallbackNotice ? (
      <div className="space-y-1">
        {isAiUpscaleVisible && isAiUpscaleCandidate && (
          <label className="flex items-center gap-2 text-xs text-content-secondary">
            <Checkbox checked={useAiUpscale} onChange={(event) => setUseAiUpscale(event.target.checked)} />
            AI 고화질 업스케일 (PC 전용)
          </label>
        )}
        {aiUpscaleFallbackNotice && (
          <p role="status" className="text-[11px] text-warning">
            AI 업스케일에 실패해 일반 변환으로 적용됨.
          </p>
        )}
      </div>
    ) : null

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" data-track="btn:game.request" className={className ?? "border-line text-content hover:bg-surface-2"}>
          {triggerText}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-line bg-surface text-content sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>추가 요청</DialogTitle>
          <DialogDescription className="text-sm text-content-secondary">
            게임이나 일정의 추가·수정을 요청하고 이전 요청 상태를 확인합니다.
          </DialogDescription>
        </DialogHeader>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 bg-surface-2 border border-line">
            <TabsTrigger value="submit" className="data-[state=active]:bg-surface data-[state=active]:text-content">요청 등록</TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-surface data-[state=active]:text-content">내 요청</TabsTrigger>
          </TabsList>
          <TabsContent value="submit" className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="request-kind" className="text-sm font-medium text-content">요청 종류</label>
                <CustomSelect id="request-kind" value={requestKind} onChange={(event) => {
                  setRequestKind(event.target.value as RequestKind)
                  setSubmitError(null)
                  setSuccessMessage(null)
                }}>
                  <option value="game">게임 요청</option>
                  <option value="schedule">일정 요청</option>
                  <option value="character">캐릭터 요청</option>
                  <option value="feedback">기타 건의</option>
                </CustomSelect>
              </div>
              {requestKind === "game" ? (
                <div className="space-y-2">
                  <label htmlFor="game-name" className="text-sm font-medium text-content">게임 제목</label>
                  <Input
                    id="game-name"
                    placeholder="추가 요청할 게임 제목을 입력해 주세요"
                    value={name}
                    maxLength={100}
                    onChange={(event) => setName(event.target.value)}
                    className="border-line-control bg-surface-2 text-content"
                  />
                  <p className="text-xs text-content-secondary">
                    관리자가 확인 후 공용 게임 카탈로그에 등록합니다.
                  </p>
                </div>
              ) : requestKind === "feedback" ? (
                <>
                  {!isAdmin && (
                    <div
                      data-testid="feedback-daily-limit-banner"
                      className="rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-content-secondary"
                    >
                      <p>{`오늘 남은 건의 횟수: ${remainingFeedbackCount} / ${DAILY_FEEDBACK_LIMIT}건 · 매일 00:00 KST 초기화`}</p>
                      {remainingFeedbackCount === 0 && (
                        <p className="mt-1 font-medium text-danger">{`오늘 등록 가능한 건의 횟수(${DAILY_FEEDBACK_LIMIT}건)를 모두 사용했습니다.`}</p>
                      )}
                    </div>
                  )}
                  <div className="space-y-2">
                    <label htmlFor="feedback-category" className="text-sm font-medium text-content">건의 분류</label>
                    <CustomSelect id="feedback-category" value={feedbackCategory} onChange={(event) => setFeedbackCategory(event.target.value as FeedbackCategory)}>
                      {FEEDBACK_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                    </CustomSelect>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="feedback-title" className="text-sm font-medium text-content">건의 제목</label>
                    <Input
                      id="feedback-title"
                      placeholder="건의 제목을 입력해 주세요"
                      value={feedbackTitle}
                      maxLength={FEEDBACK_TITLE_MAX}
                      onChange={(event) => setFeedbackTitle(event.target.value)}
                      className="border-line-control bg-surface-2 text-content"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="feedback-content" className="text-sm font-medium text-content">건의 내용</label>
                    <Textarea
                      id="feedback-content"
                      placeholder="건의하거나 신고할 내용을 자세히 적어 주세요."
                      value={feedbackContent}
                      maxLength={FEEDBACK_CONTENT_MAX}
                      onChange={(event) => setFeedbackContent(event.target.value)}
                      onKeyDown={(event) => insertTabOnKeyDown(event, setFeedbackContent)}
                      className="min-h-[140px] border-line-control bg-surface-2 text-content"
                    />
                    <p className="text-right text-xs text-content-muted">{`${feedbackContent.length} / ${FEEDBACK_CONTENT_MAX.toLocaleString()}자`}</p>
                  </div>
                  <p className="text-xs text-content-secondary">관리자가 확인한 뒤 답변하면 알림함과 내 요청 내역에서 확인할 수 있습니다.</p>
                </>
              ) : requestKind === "character" ? (
                <>
                  <div className="space-y-2">
                    <label htmlFor="character-request-mode" className="text-sm font-medium text-content">요청 유형</label>
                    <CustomSelect id="character-request-mode" value={characterRequestMode} onChange={(event) => setCharacterRequestMode(event.target.value as "ADD" | "UPDATE")}>
                      <option value="ADD">신규 캐릭터 추가</option>
                      <option value="UPDATE">기존 캐릭터 수정</option>
                    </CustomSelect>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="character-game" className="text-sm font-medium text-content">대상 게임</label>
                    <CustomSelect id="character-game" value={gameId} onChange={(event) => { setGameId(event.target.value); setTargetCharacterId(""); setCharacterRarity(""); setCharacterAttributes({}) }}>
                      <option value="">게임을 선택하세요</option>
                      {characterGames.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
                    </CustomSelect>
                    {!catalogLoading && games.length > 0 && characterGames.length === 0 && (
                      <p className="text-xs text-content-secondary">관리자가 캐릭터 템플릿을 만든 게임이 아직 없어 캐릭터 요청을 할 수 없습니다.</p>
                    )}
                  </div>
                  {characterRequestMode === "UPDATE" && (
                    <div className="space-y-2">
                      <label htmlFor="target-character" className="text-sm font-medium text-content">{`수정할 ${characterLabel}`}</label>
                      <CustomSelect id="target-character" value={targetCharacterId} onChange={(event) => handleTargetCharacterChange(event.target.value)}>
                        <option value="">{`${characterLabel}를 선택하세요`}</option>
                        {characters.filter((character) => character.game_id === gameId && !character.is_pickup_only).map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
                      </CustomSelect>
                    </div>
                  )}
                  <div className="space-y-2">
                    <label htmlFor="character-name" className="text-sm font-medium text-content">{`${characterLabel} 이름 *`}</label>
                    <Input id="character-name" value={characterName} maxLength={100} onChange={(event) => setCharacterName(event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="character-rarity" className="text-sm font-medium text-content">등급</label>
                    <CustomSelect id="character-rarity" value={characterRarity} onChange={(event) => setCharacterRarity(event.target.value)}>
                      <option value="">{(characterSchema?.rarities.length ?? 0) >= 1 ? OTHER_FILTER_LABEL : "선택하지 않음"}</option>
                      {(characterSchema?.rarities ?? []).map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                    </CustomSelect>
                  </div>
                  {(characterSchema?.axes ?? []).map((axis) => (
                    <div className="space-y-2" key={axis.key}>
                      <label htmlFor={`character-axis-${axis.key}`} className="text-sm font-medium text-content">{axis.label}</label>
                      <CustomSelect id={`character-axis-${axis.key}`} value={characterAttributes[axis.key] ?? ""} onChange={(event) => { const { value } = event.target; setCharacterAttributes((current) => ({ ...current, [axis.key]: value })) }}>
                        <option value="">{OTHER_FILTER_LABEL}</option>
                        {axis.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </CustomSelect>
                    </div>
                  ))}
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-content">아이콘 (선택)</p>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsCharacterIconDialogOpen(true)}>
                        {characterIconUrl ? "이미지 변경" : "이미지 선택"}
                      </Button>
                      {characterIconUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={characterIconUrl} alt="캐릭터 아이콘 미리보기" width={40} height={40} className="h-10 w-10 rounded border border-line object-cover" />
                      )}
                      {characterIconUrl && (
                        <Button type="button" variant="destructive" onClick={() => setCharacterIconUrl("")}>이미지 제거</Button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="character-memo" className="text-sm font-medium text-content">메모 (선택)</label>
                    <Textarea id="character-memo" maxLength={500} value={characterMemo} onChange={(event) => setCharacterMemo(event.target.value)} onKeyDown={(event) => insertTabOnKeyDown(event, setCharacterMemo)} />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label htmlFor="request-mode" className="text-sm font-medium text-content">요청 유형</label>
                    <CustomSelect id="request-mode" value={requestMode} onChange={(event) => {
                      const mode = event.target.value as RequestMode
                      setRequestMode(mode)
                      setTargetScheduleId("")
                      if (mode === "ADD") {
                        setTitle("")
                        setStartDate("")
                        setEndDate("")
                        resetTimeFields()
                        setScheduleMemo("")
                        setIsOfficial(true)
                      }
                      setSubmitError(null)
                    }}>
                      <option value="ADD">일정 추가</option>
                      <option value="EDIT">기존 일정 수정 제안</option>
                    </CustomSelect>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="schedule-official" className="text-sm font-medium text-content">일정 분류</label>
                    <CustomSelect
                      id="schedule-official"
                      value={isOfficial ? "official" : "unofficial"}
                      onChange={(event) => setIsOfficial(event.target.value === "official")}
                    >
                      <option value="official">공식</option>
                      <option value="unofficial">비공식 (테스트 서버·유출 등)</option>
                    </CustomSelect>
                  </div>
                  {catalogLoading && <p role="status" className="text-sm text-content-secondary">게임 및 일정을 불러오는 중입니다.</p>}
                  {catalogError && <p role="alert" className="text-sm text-danger">{catalogError}</p>}
                  <div className="space-y-2">
                    <label htmlFor="schedule-game" className="text-sm font-medium text-content">게임 선택</label>
                    <CustomSelect id="schedule-game" value={gameId} onChange={(event) => {
                      setGameId(event.target.value)
                      setTargetScheduleId("")
                      resetPickupState()
                      setTitle("")
                      setStartDate("")
                      setEndDate("")
                      resetTimeFields()
                      setScheduleMemo("")
                      setSubmitError(null)
                    }}>
                      <option value="">게임을 선택하세요</option>
                      {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
                    </CustomSelect>
                  </div>
                  {requestMode === "EDIT" && (
                    <div className="space-y-2">
                      <label htmlFor="target-schedule" className="text-sm font-medium text-content">수정할 일정</label>
                      <CustomSelect id="target-schedule" value={targetScheduleId} onChange={(event) => setTargetScheduleId(event.target.value)}>
                        <option value="">기존 일정을 선택하세요</option>
                        {schedulesForGame.map((schedule) => (
                          <option key={schedule.id} value={schedule.id}>
                            {schedule.title} ({schedule.start_date} ~ {schedule.end_date})
                          </option>
                        ))}
                      </CustomSelect>
                      {gameId && schedulesForGame.length === 0 && <p className="text-sm text-content-secondary">선택한 게임에 수정 가능한 일정이 없습니다.</p>}
                    </div>
                  )}
                  <div className="space-y-2">
                    <label htmlFor="schedule-title" className="text-sm font-medium text-content">일정 제목</label>
                    <Input
                      id="schedule-title"
                      placeholder="예: 2.1 버전 업데이트, 신규 캐릭터 픽업"
                      value={title}
                      maxLength={150}
                      onChange={(event) => {
                        setTitle(event.target.value)
                        setIsTitleAutoFilled(false)
                      }}
                      className="border-line-control bg-surface-2 text-content"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="schedule-type" className="text-sm font-medium text-content">일정 종류</label>
                    <CustomSelect id="schedule-type" value={scheduleType} onChange={(event) => {
                      const nextType = event.target.value as "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
                      setScheduleType(nextType)
                      if (nextType !== "PICKUP") {
                        setIsRerun(false)
                        resetPickupState()
                      }
                    }}>
                      <option value="VERSION">VERSION (버전)</option>
                      <option value="PICKUP">PICKUP (픽업)</option>
                      <option value="CONTENTS">CONTENTS (콘텐츠)</option>
                      <option value="BROADCAST">BROADCAST (특별방송)</option>
                      <option value="OTHER">OTHER (기타: 콜라보·외부 행사)</option>
                    </CustomSelect>
                  </div>
                  {scheduleType === "PICKUP" && (
                    <label className="flex items-center gap-2 text-sm text-content">
                      <Checkbox checked={isRerun} onChange={(event) => setIsRerun(event.target.checked)} />
                      복각 일정
                    </label>
                  )}
                  {scheduleType === "PICKUP" && gameId && (
                    <section aria-label={`픽업 ${pickupLabel} 선택`} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-content">{`픽업 ${pickupLabel} 선택 (단일 또는 복수)`}</p>
                        <span className="text-xs text-content-secondary">{`${pickupTotal} / ${MAX_PICKUP_CHARACTERS}`}</span>
                      </div>
                      {pickupGameCharacters.length > 0 && (
                        <Input
                          aria-label="픽업 캐릭터 검색"
                          value={pickupSearch}
                          onChange={(event) => setPickupSearch(event.target.value)}
                          placeholder={`${pickupLabel} 이름 검색`}
                          className="h-8 border-line-control bg-surface-2 text-content"
                        />
                      )}
                      <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto" data-testid="pickup-character-picker">
                        {visiblePickupCharacters.map((character) => {
                          const selected = pickupCharacterIds.includes(character.id)
                          return (
                            <button
                              key={character.id}
                              type="button"
                              aria-pressed={selected}
                              disabled={!selected && pickupTotal >= MAX_PICKUP_CHARACTERS}
                              onClick={() => togglePickupCharacter(character.id)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50 ${
                                selected ? "border-primary bg-primary/15 text-primary" : "border-line bg-surface-2 text-content-secondary hover:text-content"
                              }`}
                            >
                              {character.name}
                              {character.is_pickup_only && <span className="rounded bg-warning/15 px-1 text-[10px] text-warning">픽업 전용</span>}
                            </button>
                          )
                        })}
                        {pickupGameCharacters.length === 0 && (
                          <p className="text-xs text-content-secondary">등록된 캐릭터가 없습니다. 아래에서 새 캐릭터를 제안해 주세요.</p>
                        )}
                      </div>
                      {pickupProposals.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5" data-testid="pickup-proposals">
                          {pickupProposals.map((proposal) => (
                            <li key={proposal.name} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 py-0.5 pl-2 pr-1 text-xs text-primary">
                              <span>{proposal.name}</span>
                              <span className="rounded bg-primary/20 px-1 text-[10px]">신규 제안</span>
                              <button type="button" aria-label={`${proposal.name} 제안 취소`} className="px-1 hover:text-danger" onClick={() => removeProposal(proposal.name)}>×</button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {pickupTotal >= MAX_PICKUP_CHARACTERS && (
                        <p className="text-xs text-warning">{`선택한 캐릭터와 제안 캐릭터는 합쳐서 최대 ${MAX_PICKUP_CHARACTERS}명까지 가능합니다.`}</p>
                      )}
                      {!isProposalOpen ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => setIsProposalOpen(true)}>
                          + 새 캐릭터 제안
                        </Button>
                      ) : (
                        <div className="space-y-2 rounded-lg border border-line bg-surface-2 p-3" data-testid="pickup-proposal-form">
                          <label htmlFor="proposal-name" className="block text-xs font-medium text-content">제안할 캐릭터 이름 *</label>
                          <Input id="proposal-name" maxLength={100} value={proposalName} onChange={(event) => setProposalName(event.target.value)} />
                          <p className="block text-xs font-medium text-content">이미지 (선택)</p>
                          <div className="flex items-center gap-2">
                            <Button type="button" size="sm" variant="outline" onClick={() => setIsProposalImageDialogOpen(true)}>
                              {proposalImageSource ? "이미지 변경" : "이미지 선택"}
                            </Button>
                            {proposalImageSource && (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={proposalImageSource} alt="제안 캐릭터 이미지 미리보기" width={40} height={40} className="h-10 w-10 rounded border border-line object-cover" />
                                <Button type="button" size="sm" variant="ghost" onClick={() => setProposalImageSource("")}>제거</Button>
                              </>
                            )}
                          </div>
                          <p className="text-[11px] text-content-secondary">이미지는 256×256 WebP로 변환되며 약 150KB를 넘으면 사용할 수 없습니다. 이미지가 없어도 제안할 수 있으며, 관리자가 승인 후 교체할 수 있습니다.</p>
                          {proposalError && <p role="alert" className="text-xs text-danger">{proposalError}</p>}
                          <div className="flex justify-end gap-2">
                            <Button type="button" size="sm" variant="ghost" onClick={() => { setIsProposalOpen(false); setProposalError(null) }}>취소</Button>
                            <Button type="button" size="sm" disabled={isProcessingIcon} onClick={() => void handleAddProposal()}>제안 추가</Button>
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="schedule-start-date" className="text-sm font-medium text-content">시작일</label>
                      <DatePicker
                        id="schedule-start-date"
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        inputClassName="border-line-control bg-surface-2 text-content"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="schedule-end-date" className="text-sm font-medium text-content">종료일</label>
                      <DatePicker
                        id="schedule-end-date"
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        inputClassName="border-line-control bg-surface-2 text-content"
                      />
                    </div>
                  </div>
                  <div className="space-y-2" data-testid="request-time-fields">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="schedule-start-time" className="text-sm font-medium text-content">시작 시각 (선택)</label>
                        <TimePicker
                          id="schedule-start-time"
                          value={startTime}
                          onChange={(event) => {
                            setStartTime(event.target.value)
                            if (!event.target.value) setStartEstimated(false)
                          }}
                          inputClassName="border-line-control bg-surface-2 text-content"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-content-secondary">
                          <Checkbox checked={startEstimated} disabled={!startTime} onChange={(event) => setStartEstimated(event.target.checked)} />
                          시작 시각 예상
                        </label>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="schedule-end-time" className="text-sm font-medium text-content">종료 시각 (선택)</label>
                        <TimePicker
                          id="schedule-end-time"
                          value={endTime}
                          onChange={(event) => {
                            setEndTime(event.target.value)
                            if (!event.target.value) setEndEstimated(false)
                          }}
                          inputClassName="border-line-control bg-surface-2 text-content"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-content-secondary">
                          <Checkbox checked={endEstimated} disabled={!endTime} onChange={(event) => setEndEstimated(event.target.checked)} />
                          종료 시각 예상
                        </label>
                      </div>
                    </div>
                    <p className="text-[11px] text-content-secondary">모든 시각은 한국 시간(KST)임. 비우면 날짜만 요청됨.</p>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="schedule-memo" className="text-sm font-medium text-content">일정 내용 및 메모 (선택)</label>
                    <Textarea
                      id="schedule-memo"
                      placeholder="일정에 관한 추가 설명이나 출처를 적어주세요."
                      value={scheduleMemo}
                      onChange={(event) => setScheduleMemo(event.target.value)}
                      onKeyDown={(event) => insertTabOnKeyDown(event, setScheduleMemo)}
                      className="border-line-control bg-surface-2 text-content"
                    />
                  </div>
                </>
              )}
              {submitError && <p role="alert" className="text-sm text-danger">{submitError}</p>}
              {successMessage && <p role="status" className="text-sm text-success">{successMessage}</p>}
              <Button type="submit" disabled={isSubmitting || isProcessingIcon || !user || !isOnline || isFeedbackLimitReached} className="w-full bg-primary hover:bg-primary-hover text-primary-foreground">
                {isSubmitting ? "제출 중..." : "요청 제출"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="history" className="space-y-4">
            {historyLoading && <p role="status" className="text-sm text-content-secondary">내 요청을 불러오는 중입니다.</p>}
            {historyError && <p role="alert" className="text-sm text-danger">{historyError}</p>}
            {!historyLoading && !historyError && gameRequests.length === 0 && scheduleRequests.length === 0 && feedbackRequests.length === 0 && (
              <p className="text-center text-sm text-content-secondary py-6">제출한 요청이 없습니다.</p>
            )}
            {gameRequests.map((request) => (
              <section key={request.id} className="space-y-1 rounded-md border border-line bg-surface-2 p-3">
                <div className="flex justify-between gap-3">
                  <h3 className="font-medium text-content">게임: {request.name}</h3>
                  <span className="text-sm text-content-secondary">{statusLabels[request.request_status]}</span>
                </div>
                {request.admin_memo && <p className="text-sm text-content-muted">관리자 메모: {request.admin_memo}</p>}
              </section>
            ))}
            {scheduleRequests.map((request) => (
              <section key={request.id} className="space-y-1 rounded-md border border-line bg-surface-2 p-3">
                <div className="flex justify-between gap-3">
                  <h3 className="font-medium text-content">일정 {request.target_schedule_id ? "수정" : "추가"}: {request.title}</h3>
                  <span className="text-sm text-content-secondary">{statusLabels[request.request_status]}</span>
                </div>
                <p className="text-sm text-content-secondary">
                  {gameNames.get(request.game_id) ?? "게임"} · {request.schedule_type} · {formatSchedulePeriod(request, { style: "full" })}
                  {request.is_official === false ? " · [비공식]" : ""}
                </p>
                {request.memo && <p className="text-sm text-content-muted">{request.memo}</p>}
                {request.admin_memo && <p className="text-sm text-content-muted">관리자 메모: {request.admin_memo}</p>}
              </section>
            ))}
            {feedbackRequests.map((request) => (
              <section key={request.id} data-testid="feedback-history-item" className="space-y-1 rounded-md border border-line bg-surface-2 p-3">
                <div className="flex justify-between gap-3">
                  <h3 className="font-medium text-content">{`건의 · ${request.category}: ${request.title}`}</h3>
                  <span className="shrink-0 text-sm text-content-secondary">{feedbackStatusLabels[request.request_status]}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-content-secondary">{request.content}</p>
                {request.admin_answer && (
                  <p className="whitespace-pre-wrap rounded bg-surface-3 p-2 text-sm text-content-muted">{`관리자 답변: ${request.admin_answer}`}</p>
                )}
              </section>
            ))}
          </TabsContent>
        </Tabs>
      </DialogContent>
      <ImageSourceDialog<string>
        open={isProposalImageDialogOpen}
        onOpenChange={(open) => {
          setIsProposalImageDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="제안 캐릭터 이미지 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 요청을 보낼 때 함께 전달됨."
        convert={async (file) => {
          noteIconCandidate(file)
          return assertIconDataUrlSize(
            await convertIconSourceToDataUrlWithUpscale(file, useAiUpscale, {
              onFallback: () => setAiUpscaleFallbackNotice(true),
            }),
          )
        }}
        convertKey={useAiUpscale}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={async (dataUrl) => {
          setProposalImageSource(dataUrl)
          setProposalError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={isCharacterIconDialogOpen}
        onOpenChange={(open) => {
          setIsCharacterIconDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="캐릭터 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 요청을 보낼 때 함께 전달됨."
        convert={async (file) => {
          noteIconCandidate(file)
          return assertIconDataUrlSize(
            await convertIconSourceToDataUrlWithUpscale(file, useAiUpscale, {
              onFallback: () => setAiUpscaleFallbackNotice(true),
            }),
          )
        }}
        convertKey={useAiUpscale}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={async (dataUrl) => {
          setCharacterIconUrl(dataUrl)
          setSubmitError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
    </Dialog>
  )
}