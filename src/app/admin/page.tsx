"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { getKstToday } from "@/lib/dashboard-date"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { isDesktopRuntime } from "@/lib/auth-adapter"
import {
  CHARACTER_SOURCE_URL_MAX_LENGTH,
  getSafeHttpsUrl,
  handleExternalLinkClick,
  isMissingCharacterSourceUrlColumnError,
  normalizeHttpsSourceUrl,
} from "@/lib/external-url"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { GameIcon } from "@/components/ui/game-icon"
import { DefaultAvatar } from "@/components/character/default-avatar"
import { ScheduleTitleBadges } from "@/components/calendar/hero-sidebar"
import { assertIconDataUrlSize } from "@/lib/image-resizer"
import { isLocalStaticGameAssetUrl, needsGameAssetMigration, uploadGameAssetFromSource } from "@/lib/game-asset-storage"
import { ImageSourceDialog } from "@/components/ui/image-source-dialog"
import { convertIconSourceToDataUrlWithUpscale, isDesktopAiUpscaleAvailable, isLowResolutionFile } from "@/lib/image-upscaler"
import { isOffline, OFFLINE_WRITE_MESSAGE } from "@/lib/offline-guard"
import { classificationIconKey, createClassificationIconDataUrl, loadClassificationIcons } from "@/lib/classification-icons"
import { ClassificationOptionIcon } from "@/components/character/classification-option-icon"
import {
  DuplicatePickupNameError,
  ICON_MIGRATION_PENDING_MESSAGE,
  isIconRequiredByUnappliedMigration,
  registerPickupOnlyCharacter,
} from "@/lib/pickup-character-registration"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import {
  RECURRING_CONTENT_CONSTRAINT,
  RECURRING_CONTENT_MIGRATION_MESSAGE,
  RECURRING_CONTENT_SUGGESTED_HINT,
  RECURRING_CONTENT_TYPE_MESSAGE,
  fetchRecurringContentKeys,
  isMissingRecurringContentColumnError,
  recurringContentKey,
} from "@/lib/recurring-content"
import { CustomSelect } from "@/components/ui/custom-select"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import {
  SCHEDULE_TIME_PENDING_MESSAGE,
  composeScheduleAt,
  getKstTime,
  getResetEndMoment,
  isMissingScheduleTimeColumnError,
  normalizeTimeInput,
  stripScheduleTimeFields,
} from "@/lib/schedule-time"
import {
  DEFAULT_MAX_BREAKTHROUGH,
  assignAxisKey,
  isCharacterTemplateActive,
  normalizeClassificationSchema,
  normalizeMaxBreakthrough,
  OTHER_FILTER_LABEL,
  sortCharactersByClassification,
  splitCommaList,
  validateClassificationTemplate,
  TEMPLATE_AXIS_MAX_COUNT,
  type ClassificationAxis,
  type ClassificationSchema,
} from "@/lib/character-utils"
import {
  Plus,
  Pencil,
  Trash2,
  Copy,
  Calendar,
  Filter,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Search,
  History,
  BadgeCheck,
  ExternalLink,
} from "lucide-react"

const SCHEDULES_PER_PAGE = 10
const GAMES_PER_PAGE = 10
const PAST_SCHEDULES_PER_PAGE = 8
const CHARACTER_PAGE_SIZE = 20

function getPaginationRange(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total]
  }
  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total]
  }
  return [1, "...", current - 1, current, current + 1, "...", total]
}

interface GameOption {
  id: string
  name: string
  default_icon_url?: string | null
  created_at?: string | null
  max_preset_slots: number
  max_breakthrough: number
  classification_schema: ClassificationSchema
  /** R85 server reset time (KST, `HH:mm`); null/absent when unset or the migration is not applied. */
  daily_reset_time?: string | null
  /** R176 character image source link (`https://`); null/absent when unset or not migrated yet. */
  character_source_url?: string | null
}

const DEFAULT_MAX_PRESET_SLOTS = 4
const MAX_PICKUP_CHARACTERS = 8
const DEFAULT_CHARACTER_LABEL = "캐릭터"

const CLASSIFICATION_OPTION_CHANGED_MESSAGE = "선택지가 변경되었습니다. 창을 다시 열어 주세요."

const getCharacterLabel = (schema: ClassificationSchema | undefined) => schema?.character_label || DEFAULT_CHARACTER_LABEL

type GameFormAxis = { rowId: string; key: string; label: string; options: string }

// Stable React key for axis rows so editing `key` does not remount (and blur) the input.
let axisRowSequence = 0
const nextAxisRowId = () => `axis-row-${++axisRowSequence}`

function normalizeGameRow(row: {
  id: string
  name: string
  default_icon_url?: string | null
  created_at?: string | null
  max_preset_slots?: number | null
  max_breakthrough?: number | null
  classification_schema?: unknown
  daily_reset_time?: string | null
  character_source_url?: string | null
}): GameOption {
  return {
    id: row.id,
    name: row.name,
    default_icon_url: row.default_icon_url ?? null,
    created_at: row.created_at ?? null,
    max_preset_slots:
      typeof row.max_preset_slots === "number" && row.max_preset_slots >= 1
        ? row.max_preset_slots
        : DEFAULT_MAX_PRESET_SLOTS,
    max_breakthrough: normalizeMaxBreakthrough(row.max_breakthrough),
    classification_schema: normalizeClassificationSchema(row.classification_schema),
    daily_reset_time: normalizeTimeInput(row.daily_reset_time),
    character_source_url: getSafeHttpsUrl(row.character_source_url),
  }
}

interface CharacterItem {
  id: string
  game_id: string
  name: string
  rarity: string | null
  attributes: Record<string, string>
  default_icon_url: string | null
  /** Characters registered only to show on pickup schedules (no roster/preset use); false when the column is not migrated yet. */
  is_pickup_only: boolean
}

interface ScheduleItem {
  id: string
  game_id: string
  schedule_type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
  title: string
  start_date: string
  end_date: string
  /** R85 optional KST times; absent on a database without the migration. */
  start_at?: string | null
  end_at?: string | null
  start_at_estimated?: boolean | null
  end_at_estimated?: boolean | null
  memo: string | null
  is_official?: boolean
  is_rerun?: boolean
  /** R155 admin flag; absent on a database without the migration. */
  is_recurring_content?: boolean | null
  pickup_character_ids?: string[] | null
  games?: { id?: string; name?: string; default_icon_url?: string | null } | null
}

/** R155: small 「주기」 marker next to the type badge of a flagged CONTENTS schedule. */
function RecurringContentBadge() {
  return (
    <span className="shrink-0 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded bg-info/15 text-info border border-info/30">
      주기
    </span>
  )
}

export default function AdminPage() {
  const { user, role, isLoading: authLoading } = useAuth()
  const [games, setGames] = useState<GameOption[]>([])
  const [schedules, setSchedules] = useState<ScheduleItem[]>([])
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false)
  const [isLoadingGames, setIsLoadingGames] = useState(false)
  const [selectedGameFilter, setSelectedGameFilter] = useState<string>("")
  const [currentSchedulePage, setCurrentSchedulePage] = useState(1)
  const [adminTab, setAdminTab] = useState<"schedules" | "games" | "characters">("schedules")
  const [characters, setCharacters] = useState<CharacterItem[]>([])
  const [pendingCharacterAssetCount, setPendingCharacterAssetCount] = useState<number | null>(null)
  const [characterGameFilter, setCharacterGameFilter] = useState("")
  const [characterSearchQuery, setCharacterSearchQuery] = useState("")
  const [characterRarityFilter, setCharacterRarityFilter] = useState("")
  const [currentCharacterPage, setCurrentCharacterPage] = useState(1)
  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState<CharacterItem | null>(null)
  const [characterFormGameId, setCharacterFormGameId] = useState("")
  const [characterFormName, setCharacterFormName] = useState("")
  const [characterFormRarity, setCharacterFormRarity] = useState("")
  const [characterFormAttributes, setCharacterFormAttributes] = useState<Record<string, string>>({})
  const [characterFormIconUrl, setCharacterFormIconUrl] = useState("")
  const [isCharacterIconDialogOpen, setIsCharacterIconDialogOpen] = useState(false)
  const [characterFormError, setCharacterFormError] = useState<string | null>(null)
  const [isSubmittingCharacter, setIsSubmittingCharacter] = useState(false)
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

  // 게임 관리 탭 상태
  const [gamesSearchQuery, setGamesSearchQuery] = useState("")
  const [currentGamePage, setCurrentGamePage] = useState(1)
  const [isGameModalOpen, setIsGameModalOpen] = useState(false)
  const [editingGame, setEditingGame] = useState<GameOption | null>(null)
  const [gameFormName, setGameFormName] = useState("")
  const [gameFormResetTime, setGameFormResetTime] = useState("")
  const [gameFormCharacterSourceUrl, setGameFormCharacterSourceUrl] = useState("")
  const [gameFormIconUrl, setGameFormIconUrl] = useState("")
  const [isGameIconDialogOpen, setIsGameIconDialogOpen] = useState(false)
  const [gameFormError, setGameFormError] = useState<string | null>(null)
  const [gameFormMaxPresetSlots, setGameFormMaxPresetSlots] = useState("4")
  const [gameFormMaxBreakthrough, setGameFormMaxBreakthrough] = useState("6")
  const [gameFormRarities, setGameFormRarities] = useState("")
  const [gameFormCharacterLabel, setGameFormCharacterLabel] = useState("")
  // Game whose "create template" flow is open: after saving, the first character form opens automatically.
  const [templateFlowGameId, setTemplateFlowGameId] = useState<string | null>(null)
  const [gameFormAxes, setGameFormAxes] = useState<GameFormAxis[]>([])
  const [acknowledgedRemovalWarning, setAcknowledgedRemovalWarning] = useState<string | null>(null)
  const [gameFormWarning, setGameFormWarning] = useState<string | null>(null)
  const [deletingCharacter, setDeletingCharacter] = useState<CharacterItem | null>(null)
  const [isDeletingCharacter, setIsDeletingCharacter] = useState(false)
  // R92: game whose character template is being deleted (confirm dialog), with its own busy/error state.
  const [deletingTemplateGame, setDeletingTemplateGame] = useState<GameOption | null>(null)
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false)
  const [templateDeleteError, setTemplateDeleteError] = useState<string | null>(null)
  // R64 classification option icons: `available` is false when the table is not migrated (feature hidden).
  const [classificationIcons, setClassificationIcons] = useState<{ gameId: string; available: boolean; icons: Map<string, string> } | null>(null)
  const [pendingIconKeys, setPendingIconKeys] = useState<string[]>([])
  const [iconError, setIconError] = useState<string | null>(null)
  // R77/R81: target option of the shared image dialog (64x64 WebP classification icon).
  const [iconDialog, setIconDialog] = useState<{ axisKey: string; axisLabel: string; option: string } | null>(null)
  const [iconRefreshTick, setIconRefreshTick] = useState(0)

  useEffect(() => {
    setIsAiUpscaleVisible(isDesktopAiUpscaleAvailable())
  }, [])
  const [isSubmittingGame, setIsSubmittingGame] = useState(false)
  const [deletingGame, setDeletingGame] = useState<GameOption | null>(null)
  const [isDeletingGame, setIsDeletingGame] = useState(false)
  const [resavingGameIds, setResavingGameIds] = useState<string[]>([])
  const [isMigratingAssets, setIsMigratingAssets] = useState(false)
  const [assetMigrationProgress, setAssetMigrationProgress] = useState<{ done: number; total: number } | null>(null)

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

  const filteredGames = useMemo(() => {
    const query = gamesSearchQuery.trim().toLowerCase()
    if (!query) return games
    return games.filter((g) => g.name.toLowerCase().includes(query))
  }, [games, gamesSearchQuery])

  const totalGamePages = Math.max(1, Math.ceil(filteredGames.length / GAMES_PER_PAGE))

  useEffect(() => {
    if (currentGamePage > totalGamePages) {
      setCurrentGamePage(totalGamePages)
    }
  }, [currentGamePage, totalGamePages])

  const paginatedGames = useMemo(() => {
    const start = (currentGamePage - 1) * GAMES_PER_PAGE
    return filteredGames.slice(start, start + GAMES_PER_PAGE)
  }, [filteredGames, currentGamePage])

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
  const [recurringKeys, setRecurringKeys] = useState<Set<string>>(() => new Set())
  const [pickupCharacterIds, setPickupCharacterIds] = useState<string[]>([])
  const [pickupSearch, setPickupSearch] = useState("")
  const [originalPickupIds, setOriginalPickupIds] = useState<string[]>([])
  // Inline "new pickup-only character" registration inside the schedule form (A1 U-04).
  const [isNewPickupOpen, setIsNewPickupOpen] = useState(false)
  const [newPickupName, setNewPickupName] = useState("")
  const [newPickupImageSource, setNewPickupImageSource] = useState("")
  // R81: one shared image dialog serves both new-pickup inputs (schedule form and pickup-only dialog).
  const [isPickupImageDialogOpen, setIsPickupImageDialogOpen] = useState(false)
  const [newPickupError, setNewPickupError] = useState<string | null>(null)
  const [isSavingNewPickup, setIsSavingNewPickup] = useState(false)
  const [characterKindFilter, setCharacterKindFilter] = useState<"" | "roster" | "pickup">("")
  // R66: pickup-only character dialog of the character tab (template-less games). Reuses the new-pickup form state above.
  const [isPickupOnlyDialogOpen, setIsPickupOnlyDialogOpen] = useState(false)
  const [characterFormPromote, setCharacterFormPromote] = useState(false)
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

  // 삭제 확인 모달
  const [deletingSchedule, setDeletingSchedule] = useState<ScheduleItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [publishingSchedule, setPublishingSchedule] = useState<ScheduleItem | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)

  // 지난 일정 모달 상태
  const [isPastModalOpen, setIsPastModalOpen] = useState(false)
  const [pastSchedules, setPastSchedules] = useState<ScheduleItem[]>([])
  const [isLoadingPastSchedules, setIsLoadingPastSchedules] = useState(false)
  const [pastGameFilter, setPastGameFilter] = useState<string>("")
  const [pastSearchQuery, setPastSearchQuery] = useState("")
  const [currentPastPage, setCurrentPastPage] = useState(1)
  const [returnToPastModal, setReturnToPastModal] = useState(false)

  // 전역 알림 메시지
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null)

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

  const fetchGames = useCallback(async () => {
    setIsLoadingGames(true)
    const gameColumns = "id, name, default_icon_url, created_at, max_preset_slots, max_breakthrough, classification_schema"
    const first = await supabase.from("games").select(`${gameColumns}, daily_reset_time, character_source_url`).order("name")
    let rows: Parameters<typeof normalizeGameRow>[0][] | null = first.data
    let error = first.error
    // R176 migration not applied yet: retry with daily_reset_time preserved first.
    if (error && isMissingCharacterSourceUrlColumnError(error)) {
      const retryWithReset = await supabase.from("games").select(`${gameColumns}, daily_reset_time`).order("name")
      rows = retryWithReset.data
      error = retryWithReset.error
    }
    // R85 migration not applied yet: read the games again without daily_reset_time.
    if (error && isMissingScheduleTimeColumnError(error)) {
      const retry = await supabase.from("games").select(gameColumns).order("name")
      rows = retry.data
      error = retry.error
    }
    if (error) {
      setMessage({ type: "error", text: "게임 목록을 불러오지 못했습니다: " + error.message })
    } else if (rows) {
      setGames(rows.map(normalizeGameRow))
    }
    setIsLoadingGames(false)
  }, [])

  const fetchCharacters = useCallback(async () => {
    const columns = "id, game_id, name, rarity, attributes, default_icon_url"
    let result = await supabase.from("game_characters").select(`${columns}, is_pickup_only`).order("name")
    // Not migrated yet (D-08): every character is a regular roster character.
    if (result.error && (result.error.code === "42703" || result.error.code === "PGRST204")) {
      result = (await supabase.from("game_characters").select(columns).order("name")) as typeof result
    }
    const { data, error } = result
    if (error) {
      setMessage({ type: "error", text: "캐릭터 목록을 불러오지 못했습니다: " + error.message })
    } else {
      setCharacters((data ?? []).map((item) => ({
        ...item,
        is_pickup_only: (item as { is_pickup_only?: boolean }).is_pickup_only === true,
        attributes: (item.attributes && typeof item.attributes === "object" && !Array.isArray(item.attributes))
          ? item.attributes as Record<string, string>
          : {},
      })))
    }
  }, [])

  const fetchSchedules = useCallback(async () => {
    setIsLoadingSchedules(true)
    const today = getKstToday()
    const { data, error } = await supabase
      .from("game_schedules")
      .select("*, games(id, name)")
      .gte("end_date", today)
      .order("start_date", { ascending: true })

    if (error) {
      setMessage({ type: "error", text: "일정 목록을 불러오지 못했습니다: " + error.message })
    } else if (data) {
      const activeSchedules = (data as unknown as ScheduleItem[])
        .filter((s) => s.end_date >= today)
        .sort((a, b) => {
          if (a.start_date !== b.start_date) return a.start_date.localeCompare(b.start_date)
          return a.end_date.localeCompare(b.end_date)
        })
      setSchedules(activeSchedules)
    }
    setIsLoadingSchedules(false)
  }, [])

  const fetchPastSchedules = useCallback(async () => {
    setIsLoadingPastSchedules(true)
    const today = getKstToday()
    const { data, error } = await supabase
      .from("game_schedules")
      .select("*, games(id, name, default_icon_url)")
      .lt("end_date", today)
      .order("end_date", { ascending: false })

    if (error) {
      setMessage({ type: "error", text: "지난 일정 목록을 불러오지 못했습니다: " + error.message })
    } else if (data) {
      setPastSchedules(data as unknown as ScheduleItem[])
    }
    setIsLoadingPastSchedules(false)
  }, [])

  const fetchPendingCharacterAssetCount = useCallback(async () => {
    try {
      const query = supabase.from("game_characters").select("id", { count: "exact", head: true })
      if (typeof (query as { not?: unknown }).not !== "function") return
      const res = await query
        .not("default_icon_url", "is", null)
        .not("default_icon_url", "like", "%/storage/v1/object/public/game-assets/%")
      if (!res.error && typeof res.count === "number") {
        setPendingCharacterAssetCount(res.count)
      }
    } catch {
      // Keep fallback count when query fails or test mock omits filter methods.
    }
  }, [])

  const refreshRecurringKeys = useCallback(async () => {
    setRecurringKeys(await fetchRecurringContentKeys())
  }, [])

  useEffect(() => {
    if (role === "admin") {
      void fetchGames()
      void fetchCharacters()
      void fetchPendingCharacterAssetCount()
      void fetchSchedules()
      void refreshRecurringKeys()
    }
  }, [fetchCharacters, fetchGames, fetchPendingCharacterAssetCount, fetchSchedules, refreshRecurringKeys, role])

  // R64: classification option icons of one game at a time: the open template editor's game, otherwise the character tab's game.
  // Hoisted above the early returns because the effect below must run unconditionally.
  const activeCharacterGameId = games.some((game) => game.id === characterGameFilter) ? characterGameFilter : (games[0]?.id ?? "")
  const iconTargetGameId = templateFlowGameId !== null && editingGame?.id === templateFlowGameId ? editingGame.id : activeCharacterGameId

  useEffect(() => {
    if (role !== "admin" || !iconTargetGameId) return
    let cancelled = false
    void loadClassificationIcons(iconTargetGameId).then((set) => {
      if (!cancelled) setClassificationIcons({ gameId: iconTargetGameId, ...set })
    })
    return () => {
      cancelled = true
    }
  }, [role, iconTargetGameId, iconRefreshTick])

  if (authLoading) return <div className="p-6">불러오는 중...</div>
  if (!user || role !== "admin") {
    return <div role="alert" className="p-6 text-danger">접근 권한이 없습니다. 관리자만 이용 가능합니다.</div>
  }

  const handleOpenPastSchedules = () => {
    setIsPastModalOpen(true)
    setCurrentPastPage(1)
    void fetchPastSchedules()
  }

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

  const handleDeleteFromPast = (schedule: ScheduleItem) => {
    setReturnToPastModal(true)
    setIsPastModalOpen(false)
    setDeletingSchedule(schedule)
  }

  const handleCloseScheduleModal = () => {
    setIsModalOpen(false)
    if (returnToPastModal) {
      setIsPastModalOpen(true)
      setReturnToPastModal(false)
    }
  }

  const handleCancelDelete = () => {
    setDeletingSchedule(null)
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

  const handleOpenAddGame = () => {
    setEditingGame(null)
    setGameFormName("")
    setGameFormResetTime("")
    setGameFormCharacterSourceUrl("")
    setGameFormIconUrl("")
    setGameFormError(null)
    setGameFormMaxPresetSlots("4")
    setGameFormMaxBreakthrough("6")
    setGameFormRarities("")
    setGameFormCharacterLabel("")
    setGameFormAxes([])
    setGameFormWarning(null)
    setAcknowledgedRemovalWarning(null)
    setIsGameModalOpen(true)
  }

  const handleOpenEditGame = (game: GameOption) => {
    setEditingGame(game)
    setGameFormName(game.name)
    setGameFormResetTime(game.daily_reset_time ?? "")
    setGameFormCharacterSourceUrl(game.character_source_url ?? "")
    setGameFormIconUrl(game.default_icon_url || "")
    setGameFormError(null)
    const schema = game.classification_schema ?? { rarities: [], axes: [] }
    setGameFormCharacterLabel(schema.character_label && schema.character_label !== DEFAULT_CHARACTER_LABEL ? schema.character_label : "")
    setGameFormMaxPresetSlots(String(game.max_preset_slots ?? 4))
    setGameFormMaxBreakthrough(String(game.max_breakthrough ?? 6))
    setGameFormRarities(schema.rarities.join(", "))
    setGameFormAxes(schema.axes.map((axis) => ({
      rowId: nextAxisRowId(),
      key: axis.key,
      label: axis.label,
      options: axis.options.join(", "),
    })))
    setGameFormWarning(null)
    setAcknowledgedRemovalWarning(null)
    setIconError(null)
    setIsGameModalOpen(true)
  }

  const getGameSchema = (gameId: string): ClassificationSchema =>
    games.find((game) => game.id === gameId)?.classification_schema ?? { rarities: [], axes: [] }

  // "Create template" / "edit template" both reuse the game form, which holds label, ranks, classes, slots and breakthrough.
  const handleOpenTemplate = (game: GameOption) => {
    handleOpenEditGame(game)
    setTemplateFlowGameId(game.id)
  }

  // R64: each option icon is saved immediately (upload = upsert, remove = delete); one write per option at a time.
  const runIconWrite = async (axisKey: string, option: string, failureText: string, write: (gameId: string) => Promise<string | null>): Promise<string | null> => {
    if (!editingGame) return "게임 정보를 찾을 수 없습니다."
    const targetGameId = editingGame.id
    const key = classificationIconKey(axisKey, option)
    if (pendingIconKeys.includes(key)) return "이미 저장 중입니다."
    if (isOffline()) {
      setIconError(OFFLINE_WRITE_MESSAGE)
      return OFFLINE_WRITE_MESSAGE
    }
    setIconError(null)
    setPendingIconKeys((prev) => [...prev, key])
    try {
      const errorText = await write(targetGameId)
      if (errorText) setIconError(errorText)
      return errorText
    } catch (error: unknown) {
      const text = error instanceof Error ? error.message : failureText
      setIconError(text)
      return text
    } finally {
      setPendingIconKeys((prev) => prev.filter((item) => item !== key))
    }
  }

  // R80: show why an icon write failed (RLS denial, code and message) instead of a bare generic sentence.
  const iconWriteErrorText = (failureText: string, error: { code?: string; message: string }) =>
    error.code === "42501"
      ? `${failureText} 관리자 권한이 확인되지 않았습니다. (42501)`
      : `${failureText} (${error.code ?? "오류"}: ${error.message})`

  const patchClassificationIcon = (targetGameId: string, axisKey: string, option: string, dataUrl: string | null) => {
    setClassificationIcons((prev) => {
      if (!prev || prev.gameId !== targetGameId) return prev
      const icons = new Map(prev.icons)
      if (dataUrl) icons.set(classificationIconKey(axisKey, option), dataUrl)
      else icons.delete(classificationIconKey(axisKey, option))
      return { ...prev, icons }
    })
  }

  const handleUploadClassificationIcon = (axisKey: string, option: string, dataUrl: string) => {
    return runIconWrite(axisKey, option, "분류 아이콘을 저장하지 못했습니다.", async (targetGameId) => {
      const { error } = await supabase
        .from("game_classification_icons")
        .upsert(
          { game_id: targetGameId, axis_key: axisKey, option_value: option, icon_data_url: dataUrl },
          { onConflict: "game_id,axis_key,option_value" },
        )
      if (error) return error.code === "23514" ? CLASSIFICATION_OPTION_CHANGED_MESSAGE : iconWriteErrorText("분류 아이콘을 저장하지 못했습니다.", error)
      patchClassificationIcon(targetGameId, axisKey, option, dataUrl)
      setMessage({ type: "success", text: `'${option}' 분류 아이콘을 저장했습니다.` })
      return null
    })
  }

  const openIconDialog = (axisKey: string, axisLabel: string, option: string) => {
    setIconError(null)
    setIconDialog({ axisKey, axisLabel, option })
  }

  const handleDeleteClassificationIcon = (axisKey: string, option: string) =>
    runIconWrite(axisKey, option, "분류 아이콘을 삭제하지 못했습니다.", async (targetGameId) => {
      const { data, error } = await supabase
        .from("game_classification_icons")
        .delete()
        .eq("game_id", targetGameId)
        .eq("axis_key", axisKey)
        .eq("option_value", option)
        .select("axis_key")
      if (error) return iconWriteErrorText("분류 아이콘을 삭제하지 못했습니다.", error)
      if (!data || data.length === 0) return "삭제할 분류 아이콘을 찾지 못했습니다."
      patchClassificationIcon(targetGameId, axisKey, option, null)
      setMessage({ type: "success", text: `'${option}' 분류 아이콘을 삭제했습니다.` })
      return null
    })

  const handleOpenAddCharacter = (targetGameId?: string) => {
    const firstGame = games[0]
    setEditingCharacter(null)
    setCharacterFormGameId(targetGameId ?? firstGame?.id ?? "")
    setCharacterFormName("")
    setCharacterFormRarity("")
    setCharacterFormAttributes({})
    setCharacterFormIconUrl("")
    setCharacterFormPromote(false)
    setCharacterFormError(null)
    setIsCharacterModalOpen(true)
  }

  const handleOpenEditCharacter = (character: CharacterItem) => {
    setEditingCharacter(character)
    setCharacterFormGameId(character.game_id)
    setCharacterFormName(character.name)
    setCharacterFormRarity(character.rarity ?? "")
    setCharacterFormAttributes(character.attributes)
    setCharacterFormIconUrl(character.default_icon_url ?? "")
    setCharacterFormPromote(false)
    setCharacterFormError(null)
    setIsCharacterModalOpen(true)
  }

  const handleSaveCharacter = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isProcessingIcon) return
    const name = characterFormName.trim()
    if (!characterFormGameId || !name || name.length > 100) {
      setCharacterFormError("대상 게임과 캐릭터 이름(1~100자)을 입력해 주세요.")
      return
    }
    // Editing a pickup-only character without promoting it changes only name and image (A1 U-05).
    const pickupOnlyEdit = editingCharacter?.is_pickup_only === true && !characterFormPromote
    // R88: the icon is optional for regular characters too (no icon -> default avatar).
    const hasIconSource = !!characterFormIconUrl.trim()
    // R98: a pickup-only character that had an icon and lost it sends an explicit null; one that never had an icon sends no icon key.
    const iconRemoved = !hasIconSource && !!editingCharacter?.default_icon_url
    if (isOffline()) {
      setCharacterFormError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const schema = getGameSchema(characterFormGameId)
    const characterLabel = getCharacterLabel(schema)
    if (!pickupOnlyEdit) {
      if (characterFormRarity && !schema.rarities.includes(characterFormRarity)) {
        setCharacterFormError("선택한 등급이 해당 게임 설정에 없습니다.")
        return
      }
      // 등급·분류는 비워 두면 미정(`미분류`)으로 저장·표시한다(2026-12-08 사용자 결정).
    }
    const attributes = Object.fromEntries(
      Object.entries(characterFormAttributes).filter(([, value]) => value.trim()),
    )
    setIsSubmittingCharacter(true)
    setCharacterFormError(null)
    setIsProcessingIcon(true)
    try {
      const iconUrl = hasIconSource
        ? await uploadGameAssetFromSource(
            { kind: "character", gameId: characterFormGameId },
            characterFormIconUrl.trim(),
            { useAiUpscale },
          )
        : null
      const payload: {
        game_id: string
        name: string
        rarity?: string | null
        attributes?: Record<string, string>
        default_icon_url?: string | null
        is_pickup_only?: boolean
      } = pickupOnlyEdit
        ? { game_id: characterFormGameId, name, ...(iconUrl ? { default_icon_url: iconUrl } : iconRemoved ? { default_icon_url: null } : {}) }
        : {
            game_id: characterFormGameId,
            name,
            rarity: characterFormRarity || null,
            attributes,
            default_icon_url: iconUrl,
            ...(editingCharacter?.is_pickup_only ? { is_pickup_only: false } : {}),
          }
      const result = editingCharacter
        ? await supabase.from("game_characters").update(payload).eq("id", editingCharacter.id)
        : await supabase.from("game_characters").insert(payload)
      if (result.error) throw result.error
      setIsCharacterModalOpen(false)
      setMessage({
        type: "success",
        text: editingCharacter?.is_pickup_only && characterFormPromote
          ? `픽업 전용 '${name}'을(를) 정식 ${characterLabel}(으)로 승격했습니다.`
          : `${characterLabel} '${name}'을(를) 저장했습니다.`,
      })
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
    } catch (error: unknown) {
      setCharacterFormError(
        isIconRequiredByUnappliedMigration(error)
          ? ICON_MIGRATION_PENDING_MESSAGE
          : error instanceof Error ? error.message : "캐릭터 저장에 실패했습니다.",
      )
    } finally {
      setIsSubmittingCharacter(false)
      setIsProcessingIcon(false)
    }
  }

  // Lists removed rarities/axis options that existing catalog characters still use (spec §7.3.4).
  const describeRemovedOptionUsage = (game: GameOption, nextRarities: string[], nextAxes: ClassificationAxis[]) => {
    const usage: string[] = []
    const gameCharacters = characters.filter((character) => character.game_id === game.id)
    game.classification_schema.rarities.forEach((rarity) => {
      if (nextRarities.includes(rarity)) return
      const count = gameCharacters.filter((character) => character.rarity === rarity).length
      if (count > 0) usage.push(`희귀도 '${rarity}' ${count}명`)
    })
    game.classification_schema.axes.forEach((axis) => {
      const nextAxis = nextAxes.find((item) => item.key === axis.key)
      axis.options.forEach((option) => {
        if (nextAxis?.options.includes(option)) return
        const count = gameCharacters.filter((character) => character.attributes[axis.key] === option).length
        if (count > 0) usage.push(`${axis.label} '${option}' ${count}명`)
      })
    })
    return usage
  }

  const handleDeleteCharacter = async () => {
    if (!deletingCharacter) return
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      setDeletingCharacter(null)
      return
    }
    setIsDeletingCharacter(true)
    const { error } = await supabase.from("game_characters").delete().eq("id", deletingCharacter.id)
    setIsDeletingCharacter(false)
    if (error) {
      setMessage({ type: "error", text: "캐릭터 삭제에 실패했습니다: " + error.message })
    } else {
      setMessage({ type: "success", text: `캐릭터 '${deletingCharacter.name}'을(를) 삭제했습니다.` })
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
    }
    setDeletingCharacter(null)
  }

  // R92: delete the regular roster (pickup-only characters stay), then reset the template to the empty default.
  // Two writes without a transaction: a failure after the first leaves an empty roster with the old template, and the
  // same action can simply be run again (the roster delete is then a no-op).
  const handleDeleteTemplate = async () => {
    const game = deletingTemplateGame
    if (!game || isDeletingTemplate) return
    if (isOffline()) {
      setTemplateDeleteError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsDeletingTemplate(true)
    setTemplateDeleteError(null)
    try {
      // Always issue the roster delete even when the client list shows 0, in case another session added characters.
      let deleted = await supabase.from("game_characters").delete().eq("game_id", game.id).eq("is_pickup_only", false)
      // Not migrated yet (D-08): every character is a regular roster character.
      if (deleted.error && (deleted.error.code === "42703" || deleted.error.code === "PGRST204")) {
        deleted = await supabase.from("game_characters").delete().eq("game_id", game.id)
      }
      if (deleted.error) {
        setTemplateDeleteError("정식 캐릭터 삭제에 실패했습니다: " + deleted.error.message)
        return
      }
      const { error } = await supabase
        .from("games")
        .update({ classification_schema: { rarities: [], axes: [] }, max_preset_slots: DEFAULT_MAX_PRESET_SLOTS, max_breakthrough: DEFAULT_MAX_BREAKTHROUGH })
        .eq("id", game.id)
      if (error) {
        setTemplateDeleteError("정식 캐릭터는 삭제했지만 템플릿 초기화에 실패했습니다. 다시 시도해 주세요: " + error.message)
        await fetchCharacters()
        return
      }
      setMessage({ type: "success", text: `'${game.name}' 캐릭터 템플릿을 삭제했습니다.` })
      setDeletingTemplateGame(null)
      await fetchCharacters()
      void fetchPendingCharacterAssetCount()
      void fetchGames()
      setIconRefreshTick((prev) => prev + 1)
    } catch (cause) {
      setTemplateDeleteError(cause instanceof Error ? cause.message : "템플릿 삭제 중 오류가 발생했습니다.")
    } finally {
      setIsDeletingTemplate(false)
    }
  }

  // games_classification_schema_check (23514): show a template-specific hint instead of the raw database message.
  const describeGameSaveError = (error: { code?: string; message?: string }, fallback: string) => {
    const message = error.message ?? ""
    const isTemplateCheck =
      message.includes("games_classification_schema_check") || (error.code === "23514" && !message.includes("constraint"))
    return isTemplateCheck
      ? "캐릭터 템플릿 형식이 올바르지 않습니다(등급·분류 기준 개수와 길이를 확인해 주세요)."
      : fallback + message
  }

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isProcessingIcon) return
    const trimmedName = gameFormName.trim()
    const trimmedIconUrl = gameFormIconUrl.trim()

    if (!trimmedName) {
      setGameFormError("게임 이름을 입력해주세요.")
      return
    }
    // The template flow edits only template columns of an existing game; its name and icon are left untouched
    // (seed games keep relative /assets/... icons that the URL check below would reject).
    const isTemplateSave = !!editingGame && templateFlowGameId === editingGame.id
    const isGameInfoEdit = !!editingGame && !isTemplateSave

    let maxPresetSlots = DEFAULT_MAX_PRESET_SLOTS
    let maxBreakthrough = DEFAULT_MAX_BREAKTHROUGH
    let characterLabel = ""
    let rarities: string[] = []
    let axes: ClassificationAxis[] = []
    let classificationSchema: ClassificationSchema = { rarities: [], axes: [] }

    if (!isGameInfoEdit) {
      maxPresetSlots = Number(gameFormMaxPresetSlots)
      if (!Number.isInteger(maxPresetSlots) || maxPresetSlots < 1 || maxPresetSlots > 12) {
        setGameFormError("프리셋 슬롯 수는 1~12 사이의 정수여야 합니다.")
        return
      }
      maxBreakthrough = Number(gameFormMaxBreakthrough)
      if (gameFormMaxBreakthrough.trim() === "" || !Number.isInteger(maxBreakthrough) || maxBreakthrough < 0 || maxBreakthrough > 12) {
        setGameFormError("최대 돌파 단계는 0~12 사이의 정수여야 합니다.")
        return
      }
      characterLabel = gameFormCharacterLabel.trim()
      rarities = splitCommaList(gameFormRarities)
      // Axis keys are managed automatically (kept for existing axes, class1/class2 for new ones); the user never types them.
      axes = gameFormAxes.map((axis) => ({
        key: axis.key,
        label: axis.label.trim(),
        options: splitCommaList(axis.options),
      }))
      // Same limits as the DB is_valid_classification_schema; the template flow additionally needs at least one rank.
      const templateError = validateClassificationTemplate(
        { characterLabel, rarities, axes },
        { requireRarities: isTemplateSave },
      )
      if (templateError) {
        setGameFormError(templateError)
        return
      }
      classificationSchema = { ...(characterLabel ? { character_label: characterLabel } : {}), rarities, axes }
      if (editingGame) {
        const removedUsage = describeRemovedOptionUsage(editingGame, rarities, axes)
        if (removedUsage.length > 0) {
          const warning = `제거되는 분류 값을 사용 중인 캐릭터가 있음: ${removedUsage.join(", ")}. 해당 캐릭터의 값은 그대로 남으며 로스터에서 '미분류'로 표시됨. 계속하려면 [수정 저장]을 다시 누름.`
          if (acknowledgedRemovalWarning !== warning) {
            setGameFormError(null)
            setGameFormWarning(warning)
            setAcknowledgedRemovalWarning(warning)
            return
          }
        }
      }
    }
    setGameFormWarning(null)
    if (!isTemplateSave && !trimmedIconUrl) {
      setGameFormError("게임 기본 아이콘 파일을 업로드하거나 URL을 입력해주세요.")
      return
    }
    if (
      !isTemplateSave &&
      !trimmedIconUrl.startsWith("data:image/webp;base64,") &&
      !isLocalStaticGameAssetUrl(trimmedIconUrl)
    ) {
      try {
        const parsed = new URL(trimmedIconUrl)
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setGameFormError("아이콘 URL은 http 또는 https 형식이어야 합니다.")
          return
        }
      } catch {
        setGameFormError("아이콘 URL이 올바른 주소 형식이 아닙니다.")
        return
      }
    }

    // R176-REV-001: check the link before the icon upload, so a rejected save leaves no unreferenced icon.
    let sourceUrl: string | null = null
    if (!isTemplateSave) {
      const sourceCheck = normalizeHttpsSourceUrl(gameFormCharacterSourceUrl)
      if (sourceCheck.error) {
        setGameFormError(sourceCheck.error)
        return
      }
      sourceUrl = sourceCheck.value
    }

    setIsSubmittingGame(true)
    setGameFormError(null)
    setIsProcessingIcon(true)
    let defaultIconUrl = ""
    if (!isTemplateSave) {
      try {
        defaultIconUrl = await uploadGameAssetFromSource({ kind: "game" }, trimmedIconUrl)
      } catch (error: unknown) {
        setIsSubmittingGame(false)
        setIsProcessingIcon(false)
        setGameFormError(error instanceof Error ? error.message : "아이콘 이미지를 업로드하지 못했습니다.")
        return
      }
    }

    const resetValue = normalizeTimeInput(gameFormResetTime)
    let resetTimeDropped = false
    let sourceUrlDropped = false
    if (editingGame) {
      // 게임 수정 (게임 정보 수정은 이름·아이콘·캐릭터 이미지 출처·초기화시각, 템플릿 흐름은 템플릿 컬럼만 갱신)
      const updatePayload = isTemplateSave
        ? {
            max_preset_slots: maxPresetSlots,
            max_breakthrough: maxBreakthrough,
            classification_schema: classificationSchema,
          }
        : {
            name: trimmedName,
            default_icon_url: defaultIconUrl,
            // R85: sent only when set (or when an existing value may be cleared) so an unmigrated database keeps working.
            ...(resetValue || editingGame.daily_reset_time ? { daily_reset_time: resetValue } : {}),
            ...(sourceUrl !== null || Boolean(editingGame.character_source_url) ? { character_source_url: sourceUrl } : {}),
          }
      let { error } = await supabase
        .from("games")
        .update(updatePayload)
        .eq("id", editingGame.id)
      let retryPayload = updatePayload
      if (error && isMissingCharacterSourceUrlColumnError(error) && "character_source_url" in retryPayload) {
        sourceUrlDropped = true
        const { character_source_url: _removedSourceUrl, ...withoutSourceUrl } = retryPayload
        void _removedSourceUrl
        retryPayload = withoutSourceUrl
        ;({ error } = await supabase.from("games").update(retryPayload).eq("id", editingGame.id))
      }
      if (error && isMissingScheduleTimeColumnError(error) && "daily_reset_time" in retryPayload) {
        resetTimeDropped = true
        const { daily_reset_time: _removedResetTime, ...withoutResetTime } = retryPayload
        void _removedResetTime
        retryPayload = withoutResetTime
        ;({ error } = await supabase.from("games").update(retryPayload).eq("id", editingGame.id))
      }

      setIsSubmittingGame(false)
      setIsProcessingIcon(false)

      if (error) {
        setGameFormError(describeGameSaveError(error, isTemplateSave ? "캐릭터 템플릿 저장에 실패했습니다: " : "게임 수정에 실패했습니다: "))
      } else {
        setMessage({
          type: "success",
          text: isTemplateSave
            ? `'${editingGame.name}' 캐릭터 템플릿이 저장되었습니다.`
            : `'${trimmedName}' 게임 정보가 수정되었습니다.${resetTimeDropped ? " DB 업데이트(R85) 적용 전이라 서버 초기화 시각은 저장하지 못함." : ""}${sourceUrlDropped ? " DB 업데이트(R176) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함." : ""}`,
        })
        setIsGameModalOpen(false)
        const continueWithFirstCharacter = templateFlowGameId === editingGame.id && rarities.length >= 1
        // The cleanup trigger may have deleted icons of removed/renamed options: reload this game's icons via effect.
        if (isTemplateSave) setIconRefreshTick((prev) => prev + 1)
        setTemplateFlowGameId(null)
        if (continueWithFirstCharacter) {
          // Reflect the new template locally so the first character form already uses it.
          setGames((prev) => prev.map((game) => (game.id === editingGame.id
            ? { ...game, max_preset_slots: maxPresetSlots, max_breakthrough: maxBreakthrough, classification_schema: normalizeClassificationSchema(classificationSchema) }
            : game)))
          handleOpenAddCharacter(editingGame.id)
        }
        void fetchGames()
      }
    } else {
      // 새 게임 등록
      const insertPayload = {
        name: trimmedName,
        default_icon_url: defaultIconUrl,
        max_preset_slots: maxPresetSlots,
        max_breakthrough: maxBreakthrough,
        classification_schema: classificationSchema,
        status: "APPROVED",
        created_by: user?.id ?? null,
        ...(resetValue ? { daily_reset_time: resetValue } : {}),
        ...(sourceUrl !== null ? { character_source_url: sourceUrl } : {}),
      }
      let { error } = await supabase.from("games").insert(insertPayload)
      let retryPayload = insertPayload
      if (error && sourceUrl !== null && isMissingCharacterSourceUrlColumnError(error)) {
        sourceUrlDropped = true
        const { character_source_url: _removedSourceUrl, ...withoutSourceUrl } = retryPayload
        void _removedSourceUrl
        retryPayload = withoutSourceUrl
        ;({ error } = await supabase.from("games").insert(retryPayload))
      }
      if (error && resetValue && isMissingScheduleTimeColumnError(error)) {
        resetTimeDropped = true
        const { daily_reset_time: _removedResetTime, ...withoutResetTime } = retryPayload
        void _removedResetTime
        retryPayload = withoutResetTime
        ;({ error } = await supabase.from("games").insert(retryPayload))
      }

      setIsSubmittingGame(false)

      if (error) {
        if (
          error.code === "23505" ||
          error.message?.includes("unique") ||
          error.message?.includes("games_name_key")
        ) {
          setGameFormError("이미 등록된 게임 이름입니다.")
        } else {
          setGameFormError(describeGameSaveError(error, "게임 등록에 실패했습니다: "))
        }
      } else {
        setMessage({
          type: "success",
          text: `'${trimmedName}' 게임이 성공적으로 등록되었습니다.${resetTimeDropped ? " DB 업데이트(R85) 적용 전이라 서버 초기화 시각은 저장하지 못함." : ""}${sourceUrlDropped ? " DB 업데이트(R176) 적용 전이라 캐릭터 이미지 출처 링크는 저장하지 못함." : ""}`,
        })
        setIsGameModalOpen(false)
        void fetchGames()
      }
    }
  }

  const needsGameIconMigration = (game: GameOption) => needsGameAssetMigration(game.default_icon_url)

  // R109: 단일 게임 아이콘을 공개 game-assets Storage 버킷으로 이전하고 DB 및 로컬 목록에 반영
  const migrateSingleGameIcon = async (game: GameOption) => {
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    if (!needsGameIconMigration(game) || !game.default_icon_url) return
    setResavingGameIds((prev) => [...prev, game.id])
    try {
      const publicUrl = await uploadGameAssetFromSource({ kind: "game" }, game.default_icon_url)
      const { error } = await supabase.from("games").update({ default_icon_url: publicUrl }).eq("id", game.id)
      if (error) throw error
      setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, default_icon_url: publicUrl } : g)))
      setMessage({ type: "success", text: `'${game.name}' 아이콘을 Storage로 이전했습니다.` })
    } catch {
      setMessage({
        type: "error",
        text: `아이콘 Storage 이전 실패: ${game.name}. 파일 업로드나 이미지 붙여넣기로 수정해 주세요.`,
      })
    } finally {
      setResavingGameIds((prev) => prev.filter((id) => id !== game.id))
    }
  }

  // R109: 전체 게임 + 전체 캐릭터의 미이전(Data URL/외부 URL) 아이콘을 공개 game-assets 버킷으로 멱등 일괄 이전
  const handleBulkMigrateGameAssets = async () => {
    if (isOffline()) {
      setMessage({ type: "error", text: OFFLINE_WRITE_MESSAGE })
      return
    }
    setIsMigratingAssets(true)
    setAssetMigrationProgress(null)
    try {
      const BULK_MIGRATION_PAGE_SIZE = 1000
      const gamesRes = await supabase.from("games").select("id, name, default_icon_url").order("name", { ascending: true })
      if (gamesRes.error) throw new Error(`게임 목록 조회 실패: ${gamesRes.error.message}`)

      const characterRows: Array<{ id: string; game_id: string; name: string; default_icon_url?: string | null }> = []
      for (let offset = 0; ; offset += BULK_MIGRATION_PAGE_SIZE) {
        const charactersRes = await supabase
          .from("game_characters")
          .select("id, game_id, name, default_icon_url")
          .order("name", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + BULK_MIGRATION_PAGE_SIZE - 1)
        if (charactersRes.error) throw new Error(`캐릭터 목록 조회 실패: ${charactersRes.error.message}`)
        const page = (charactersRes.data ?? []) as Array<{
          id: string
          game_id: string
          name: string
          default_icon_url?: string | null
        }>
        characterRows.push(...page)
        if (page.length < BULK_MIGRATION_PAGE_SIZE) break
      }

      const gameTargets = ((gamesRes.data ?? []) as Array<{ id: string; name: string; default_icon_url?: string | null }>).filter(
        (game) => needsGameAssetMigration(game.default_icon_url),
      )
      const characterTargets = characterRows.filter((character) => needsGameAssetMigration(character.default_icon_url))

      const total = gameTargets.length + characterTargets.length
      if (total === 0) {
        setMessage({ type: "success", text: "이전할 아이콘이 없습니다." })
        return
      }

      setAssetMigrationProgress({ done: 0, total })
      let done = 0
      let migratedGames = 0
      let migratedCharacters = 0
      const failedLabels: string[] = []

      for (const game of gameTargets) {
        try {
          const publicUrl = await uploadGameAssetFromSource({ kind: "game" }, game.default_icon_url as string)
          const { error } = await supabase.from("games").update({ default_icon_url: publicUrl }).eq("id", game.id)
          if (error) throw error
          migratedGames += 1
          setGames((prev) => prev.map((g) => (g.id === game.id ? { ...g, default_icon_url: publicUrl } : g)))
        } catch {
          failedLabels.push(`게임: ${game.name}`)
        }
        done += 1
        setAssetMigrationProgress({ done, total })
      }

      for (const character of characterTargets) {
        try {
          const publicUrl = await uploadGameAssetFromSource(
            { kind: "character", gameId: character.game_id },
            character.default_icon_url as string,
          )
          const { error } = await supabase
            .from("game_characters")
            .update({ default_icon_url: publicUrl })
            .eq("id", character.id)
          if (error) throw error
          migratedCharacters += 1
          setCharacters((prev) =>
            prev.map((c) => (c.id === character.id ? { ...c, default_icon_url: publicUrl } : c)),
          )
        } catch {
          failedLabels.push(`캐릭터: ${character.name}`)
        }
        done += 1
        setAssetMigrationProgress({ done, total })
      }

      if (migratedCharacters > 0) {
        setPendingCharacterAssetCount((prev) => (prev === null ? null : Math.max(0, prev - migratedCharacters)))
      }
      void fetchPendingCharacterAssetCount()

      if (failedLabels.length === 0) {
        setMessage({
          type: "success",
          text: `아이콘 Storage 이전 완료: 게임 ${migratedGames}건·캐릭터 ${migratedCharacters}건 이전됨.`,
        })
      } else {
        setMessage({
          type: "error",
          text: `아이콘 Storage 이전 완료: 게임 ${migratedGames}건·캐릭터 ${migratedCharacters}건 성공, 실패 ${failedLabels.length}건 (${failedLabels.join(", ")}). 실패 항목은 원본이 보존되었습니다.`,
        })
      }
    } catch (error: unknown) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "아이콘 Storage 일괄 이전에 실패했습니다.",
      })
    } finally {
      setIsMigratingAssets(false)
      setAssetMigrationProgress(null)
    }
  }

  const handleDeleteGame = async () => {
    if (!deletingGame) return
    setIsDeletingGame(true)

    const { error } = await supabase
      .from("games")
      .delete()
      .eq("id", deletingGame.id)

    setIsDeletingGame(false)

    if (error) {
      setMessage({ type: "error", text: "게임 삭제에 실패했습니다: " + error.message })
    } else {
      setMessage({ type: "success", text: `'${deletingGame.name}' 게임이 삭제되었습니다.` })
      setDeletingGame(null)
      void fetchGames()
      void fetchSchedules()
      void fetchPastSchedules()
    }
  }

  const fallbackPendingCharacterCount = characters.filter((character) =>
    needsGameAssetMigration(character.default_icon_url),
  ).length
  const pendingAssetMigrationCount =
    games.filter(needsGameIconMigration).length + (pendingCharacterAssetCount ?? fallbackPendingCharacterCount)
  // R65: the character tab always shows one game (no 모든 게임). Fall back to the first game while the list is still
  // loading or when the selected game was deleted; the rarity filter only offers the selected game's own ranks.
  const activeRarityFilter = getGameSchema(activeCharacterGameId).rarities.includes(characterRarityFilter) ? characterRarityFilter : ""
  const filteredCharacters = characters.filter((character) => {
    if (character.game_id !== activeCharacterGameId) return false
    if (activeRarityFilter && character.rarity !== activeRarityFilter) return false
    if (characterKindFilter === "roster" && character.is_pickup_only) return false
    if (characterKindFilter === "pickup" && !character.is_pickup_only) return false
    return !characterSearchQuery.trim() || character.name.toLowerCase().includes(characterSearchQuery.trim().toLowerCase())
  })

  const isTemplateFlow = templateFlowGameId !== null && editingGame?.id === templateFlowGameId
  const tableIcons = classificationIcons?.gameId === activeCharacterGameId ? classificationIcons.icons : undefined
  // The editor lists the SAVED template's options (not the unsaved form text); hidden when the table is not migrated.
  const editorIconSet = isTemplateFlow && editingGame && classificationIcons?.gameId === editingGame.id && classificationIcons.available ? classificationIcons : null
  const editorIconAxes = editorIconSet && editingGame ? editingGame.classification_schema.axes : []
  const rosterCountOf = (id: string) => characters.filter((character) => character.game_id === id && !character.is_pickup_only).length
  const isGameTemplateActive = (game: GameOption | undefined | null) => (game ? isCharacterTemplateActive(game, rosterCountOf(game.id)) : true)
  const selectedCharacterGame = games.find((game) => game.id === activeCharacterGameId) ?? null
  const selectedSchema = selectedCharacterGame?.classification_schema
  // Template/support checks count regular roster characters only; pickup-only ones do not activate a template (D-06).
  const selectedRosterCount = selectedCharacterGame
    ? characters.filter((character) => character.game_id === selectedCharacterGame.id && !character.is_pickup_only).length
    : 0
  const isSelectedTemplateActive = selectedCharacterGame ? isCharacterTemplateActive(selectedCharacterGame, selectedRosterCount) : false
  const selectedCharacterLabel = getCharacterLabel(selectedSchema)
  // R83: the admin table uses the same default order as the user screens (first classification axis, then name).
  const tableCharacters = sortCharactersByClassification(filteredCharacters, selectedSchema)
  const totalCharacters = tableCharacters.length
  const totalCharacterPages = Math.max(1, Math.ceil(totalCharacters / CHARACTER_PAGE_SIZE))
  const safeCharacterPage = Math.min(currentCharacterPage, totalCharacterPages)
  const characterStartIndex = (safeCharacterPage - 1) * CHARACTER_PAGE_SIZE
  const characterEndIndex = Math.min(characterStartIndex + CHARACTER_PAGE_SIZE, totalCharacters)
  const paginatedCharacters = tableCharacters.slice(characterStartIndex, characterEndIndex)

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

  const resetNewPickupForm = () => {
    setNewPickupName("")
    setNewPickupImageSource("")
    setNewPickupError(null)
    setIsAiUpscaleCandidate(false)
  }

  const handleOpenPickupOnlyDialog = () => {
    resetNewPickupForm()
    setIsPickupOnlyDialogOpen(true)
  }

  const handleClosePickupOnlyDialog = () => {
    if (isSavingNewPickup) return
    setIsPickupOnlyDialogOpen(false)
    resetNewPickupForm()
  }

  // Registers a pickup-only character for the game selected in the character tab (R66).
  const handleRegisterPickupOnlyCharacter = async () => {
    if (isProcessingIcon || !selectedCharacterGame) return
    setIsSavingNewPickup(true)
    setNewPickupError(null)
    setIsProcessingIcon(true)
    try {
      const created = await registerPickupOnlyCharacter({
        gameId: selectedCharacterGame.id,
        name: newPickupName,
        imageSource: newPickupImageSource,
        existingCharacters: characters,
        useAiUpscale,
      })
      setCharacters((prev) => [...prev, created])
      setMessage({ type: "success", text: `'${created.name}' 픽업 전용 캐릭터를 등록했습니다.` })
      setIsPickupOnlyDialogOpen(false)
      resetNewPickupForm()
    } catch (error: unknown) {
      setNewPickupError(error instanceof Error ? error.message : "픽업 캐릭터를 등록하지 못했습니다.")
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

  // R81: the AI upscale option lives in the shared image dialog (offered only for detected low-resolution images, R60-REV-006).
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

  const paginatedSchedules = filteredSchedules.slice(
    (currentSchedulePage - 1) * SCHEDULES_PER_PAGE,
    currentSchedulePage * SCHEDULES_PER_PAGE,
  )

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="status"
          className={`flex items-center justify-between p-4 rounded-lg text-sm ${
            message.type === "error" ? "bg-danger/20 text-danger border border-danger/30" : "bg-success/20 text-success border border-success/30"
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            className="text-xs underline ml-2 opacity-80 hover:opacity-100"
            onClick={() => setMessage(null)}
          >
            닫기
          </button>
        </div>
      )}

      <Tabs
        value={adminTab}
        onValueChange={(val) => setAdminTab(val as "schedules" | "games" | "characters")}
        className="w-full"
      >
        <TabsList className="mb-6 flex w-full justify-start overflow-x-auto bg-surface-2 md:grid md:grid-cols-3">
          <TabsTrigger
            value="schedules"
            onClick={() => setAdminTab("schedules")}
            className="shrink-0 whitespace-nowrap data-[state=active]:bg-surface data-[state=active]:text-content"
          >
            일정 관리 ({schedules.length})
          </TabsTrigger>
          <TabsTrigger
            value="games"
            onClick={() => setAdminTab("games")}
            className="shrink-0 whitespace-nowrap data-[state=active]:bg-surface data-[state=active]:text-content"
          >
            등록된 게임 목록 ({games.length})
          </TabsTrigger>
          <TabsTrigger
            value="characters"
            onClick={() => setAdminTab("characters")}
            className="shrink-0 whitespace-nowrap data-[state=active]:bg-surface data-[state=active]:text-content"
          >
            캐릭터 관리 ({characters.length})
          </TabsTrigger>
        </TabsList>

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

        <TabsContent value="games" className="space-y-6">
          {/* 게임 컨트롤 바 (검색 + 등록 버튼) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-4 rounded-xl border border-line">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-content-muted" />
              <Input
                type="text"
                placeholder="게임 이름으로 검색..."
                value={gamesSearchQuery}
                onChange={(e) => {
                  setGamesSearchQuery(e.target.value)
                  setCurrentGamePage(1)
                }}
                className="pl-9 h-9 text-xs bg-surface-2 border-line text-content"
                aria-label="게임 이름 검색"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                onClick={() => void handleBulkMigrateGameAssets()}
                disabled={isMigratingAssets || resavingGameIds.length > 0}
                className="flex items-center gap-1.5 h-9 border-line-control bg-surface text-content hover:bg-surface-2"
              >
                {isMigratingAssets && <Loader2 className="h-4 w-4 animate-spin" />}
                {isMigratingAssets
                  ? assetMigrationProgress
                    ? `이전 중... ${assetMigrationProgress.done} / ${assetMigrationProgress.total}`
                    : "이전 대상 조회 중..."
                  : pendingAssetMigrationCount > 0
                    ? `아이콘 Storage 일괄 이전 (${pendingAssetMigrationCount})`
                    : "아이콘 Storage 일괄 이전"}
              </Button>
              <Button onClick={handleOpenAddGame} className="flex items-center gap-1.5 h-9">
                <Plus className="h-4 w-4" />
                새 게임 등록
              </Button>
            </div>
          </div>

          {/* 등록된 게임 목록 카드 */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-semibold">등록된 전체 게임 목록</CardTitle>
              </div>
              <span className="text-xs text-content-secondary">
                {filteredGames.length}개의 게임
              </span>
            </CardHeader>
            <CardContent className="pt-4">
              {isLoadingGames ? (
                <div className="flex items-center justify-center py-12 text-content-secondary">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  게임 목록을 불러오는 중...
                </div>
              ) : filteredGames.length === 0 ? (
                <div className="text-center py-12 text-content-secondary">
                  {gamesSearchQuery ? "검색 결과와 일치하는 게임이 없습니다." : "등록된 게임이 없습니다. 새 게임을 등록해주세요."}
                </div>
              ) : (
                <>
                  <div className="divide-y divide-line">
                    {paginatedGames.map((game) => {
                      const scheduleCount = schedules.filter((s) => s.game_id === game.id).length
                      return (
                        <div
                          key={game.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-2/40 px-2 rounded-lg transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-lg overflow-hidden border border-line bg-surface-2 flex items-center justify-center shrink-0">
                              <GameIcon
                                src={game.default_icon_url}
                                alt=""
                                fallbackIcon={<span className="text-base">🎮</span>}
                              />
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold text-sm text-content truncate">{game.name}</h3>
                                <span className="text-[11px] px-2 py-0.5 rounded bg-surface-2 border border-line text-content-secondary">
                                  {scheduleCount}개 일정
                                </span>
                                {needsGameIconMigration(game) && (
                                  <span className="text-[11px] px-2 py-0.5 rounded bg-warning/20 border border-warning/30 text-warning">
                                    {game.default_icon_url?.startsWith("data:") ? "Data URL" : "외부 URL"}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-content-muted truncate max-w-md">
                                {game.default_icon_url || "기본 아이콘 미등록"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                            {needsGameIconMigration(game) && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => void migrateSingleGameIcon(game)}
                                disabled={isMigratingAssets || resavingGameIds.includes(game.id)}
                                className="h-8 px-2.5 text-xs flex items-center gap-1 border-line-control bg-surface text-content hover:bg-surface-2"
                                aria-label={`Storage 이전: ${game.name}`}
                              >
                                {resavingGameIds.includes(game.id) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                Storage 이전
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenEditGame(game)}
                              className="h-8 px-2.5 text-xs flex items-center gap-1 border-line-control bg-surface text-content hover:bg-surface-2"
                              aria-label={`게임 수정: ${game.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              수정
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setDeletingGame(game)}
                              className="h-8 px-2.5 text-xs flex items-center gap-1"
                              aria-label={`게임 삭제: ${game.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              삭제
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {totalGamePages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line mt-2">
                      <p className="text-xs text-content-secondary">
                        전체 {filteredGames.length}개 게임 중{" "}
                        <span className="font-semibold text-content">
                          {currentGamePage} / {totalGamePages}
                        </span>{" "}
                        페이지
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentGamePage((p) => Math.max(1, p - 1))}
                          disabled={currentGamePage === 1}
                          aria-label="이전 페이지"
                          className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          <span className="ml-1">이전</span>
                        </Button>

                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {getPaginationRange(currentGamePage, totalGamePages).map((p, idx) =>
                            p === "..." ? (
                              <span key={`game-ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                                ...
                              </span>
                            ) : (
                              <Button
                                key={`game-page-${p}`}
                                size="sm"
                                variant={p === currentGamePage ? "default" : "outline"}
                                onClick={() => setCurrentGamePage(p as number)}
                                aria-label={`${p} 페이지로 이동`}
                                aria-current={p === currentGamePage ? "page" : undefined}
                                className={`h-7 w-7 sm:h-8 sm:w-8 p-0 text-xs ${
                                  p === currentGamePage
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
                          onClick={() => setCurrentGamePage((p) => Math.min(totalGamePages, p + 1))}
                          disabled={currentGamePage === totalGamePages}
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

        <TabsContent value="characters" className="space-y-6">
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <CustomSelect
                className="h-9 w-full shrink-0 sm:w-48"
                value={activeCharacterGameId}
                onChange={(event) => {
                  setCharacterGameFilter(event.target.value)
                  setCharacterRarityFilter("")
                  setCurrentCharacterPage(1)
                }}
                aria-label="캐릭터 게임 필터"
              >
                {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
              </CustomSelect>
              <CustomSelect
                className="h-9 w-full shrink-0 sm:w-32"
                value={activeRarityFilter}
                onChange={(event) => {
                  setCharacterRarityFilter(event.target.value)
                  setCurrentCharacterPage(1)
                }}
                aria-label="캐릭터 희귀도 필터"
              >
                <option value="">모든 희귀도</option>
                {getGameSchema(activeCharacterGameId).rarities.map((rarity) => (
                  <option key={rarity} value={rarity}>{rarity}</option>
                ))}
              </CustomSelect>
              <CustomSelect
                className="h-9 w-full shrink-0 sm:w-32"
                value={characterKindFilter}
                onChange={(event) => {
                  setCharacterKindFilter(event.target.value as "" | "roster" | "pickup")
                  setCurrentCharacterPage(1)
                }}
                aria-label="캐릭터 구분 필터"
              >
                <option value="">전체 구분</option>
                <option value="roster">정식 캐릭터</option>
                <option value="pickup">픽업 전용</option>
              </CustomSelect>
              <Input
                value={characterSearchQuery}
                onChange={(event) => {
                  setCharacterSearchQuery(event.target.value)
                  setCurrentCharacterPage(1)
                }}
                placeholder="검색"
                aria-label="캐릭터 이름 검색"
                className="h-9 w-full bg-surface-2 sm:min-w-[11rem] sm:flex-1"
              />
            </div>
            {selectedCharacterGame && (() => {
              const sourceUrl = getSafeHttpsUrl(selectedCharacterGame.character_source_url)
              const desktop = isDesktopRuntime()
              return (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {sourceUrl ? (
                    <a
                      href={sourceUrl}
                      target={desktop ? undefined : "_blank"}
                      rel="noopener noreferrer"
                      onClick={(event) => void handleExternalLinkClick(event, sourceUrl)}
                      aria-label="이미지 출처 열기"
                      title={`${selectedCharacterGame.name} 이미지 출처 열기`}
                      className={cn(buttonVariants({ variant: "outline" }), "h-9 w-28 shrink-0 justify-center whitespace-nowrap")}
                    >
                      <ExternalLink className="mr-1 h-4 w-4 shrink-0" />이미지 출처
                    </a>
                  ) : (
                    <span
                      className="inline-flex"
                      title="게임 정보 수정에서 캐릭터 이미지 출처 링크를 등록하면 열 수 있음"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        disabled
                        aria-label="이미지 출처 (미등록)"
                        className="h-9 w-28 shrink-0 justify-center whitespace-nowrap"
                      >
                        <ExternalLink className="mr-1 h-4 w-4 shrink-0" />이미지 출처
                      </Button>
                    </span>
                  )}
                  <Button
                    type="button"
                    onClick={() => (isSelectedTemplateActive ? handleOpenAddCharacter(selectedCharacterGame.id) : handleOpenPickupOnlyDialog())}
                    className="h-9 shrink-0 whitespace-nowrap"
                  >
                    <Plus className="mr-1 h-4 w-4 shrink-0" />{isSelectedTemplateActive ? `${selectedCharacterLabel} 추가` : "캐릭터 추가"}
                  </Button>
                </div>
              )
            })()}
          </div>

          {!selectedCharacterGame ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="text-sm text-content-secondary">등록된 게임이 없습니다. 게임을 먼저 등록해 주세요.</p>
              </CardContent>
            </Card>
          ) : !isSelectedTemplateActive ? (
            <>
              <Card>
                <CardContent className="space-y-3 py-10 text-center">
                  <p className="text-sm text-content-secondary">{`${selectedCharacterGame.name}의 캐릭터 테이블이 아직 생성되지 않았습니다.`}</p>
                  <Button onClick={() => handleOpenTemplate(selectedCharacterGame)}>
                    <Plus className="mr-1 h-4 w-4" />캐릭터 템플릿 생성
                  </Button>
                </CardContent>
              </Card>
              {filteredCharacters.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">픽업 전용 캐릭터</CardTitle></CardHeader>
                  <CardContent className="space-y-2" data-testid="pickup-only-list">
                    {filteredCharacters.map((character) => (
                      <div key={character.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-line">
                            <GameIcon src={character.default_icon_url} alt="" fallbackIcon={<DefaultAvatar />} />
                          </div>
                          <p className="truncate font-semibold text-content">{character.name}</p>
                          <span className="shrink-0 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] text-warning">픽업 전용</span>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <Button size="sm" variant="outline" aria-label={`${character.name} 수정`} onClick={() => handleOpenEditCharacter(character)}>수정</Button>
                          <Button size="sm" variant="destructive" aria-label={`${character.name} 삭제`} onClick={() => setDeletingCharacter(character)}>삭제</Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between space-y-0">
                <CardTitle className="text-base">{`${selectedCharacterLabel} 카탈로그`}</CardTitle>
                {selectedCharacterGame && isSelectedTemplateActive && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleOpenTemplate(selectedCharacterGame)}>
                      템플릿 설정 수정
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-danger/40 text-danger hover:bg-danger/10"
                      onClick={() => {
                        setTemplateDeleteError(null)
                        setDeletingTemplateGame(selectedCharacterGame)
                      }}
                    >
                      템플릿 삭제
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {(selectedSchema?.rarities.length ?? 0) === 0 && (
                  <p role="status" className="rounded border border-warning/30 bg-warning/15 p-3 text-xs text-warning">
                    등급이 설정되지 않은 게임입니다. [템플릿 설정 수정]에서 등급·분류 기준을 등록하면 등급별로 정리됩니다.
                  </p>
                )}
                {filteredCharacters.length === 0 ? (
                  <p className="py-8 text-center text-sm text-content-secondary">조건에 맞는 캐릭터가 없습니다.</p>
                ) : selectedSchema ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm" data-testid="character-table">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-content-secondary">
                          <th className="py-2 pr-2">아이콘</th>
                          <th className="py-2 pr-2">{`${selectedCharacterLabel} 이름`}</th>
                          <th className="py-2 pr-2">등급</th>
                          {selectedSchema.axes.map((axis) => <th key={axis.key} className="py-2 pr-2">{axis.label}</th>)}
                          <th className="py-2 text-right">관리</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedCharacters.map((character) => (
                          <tr key={character.id} className="border-b border-line/60">
                            <td className="py-2 pr-2">
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-line">
                                <GameIcon src={character.default_icon_url} alt="" fallbackIcon={<DefaultAvatar />} />
                              </div>
                            </td>
                            <td className="py-2 pr-2 font-semibold text-content">
                              {character.name}
                              {character.is_pickup_only && <span className="ml-1.5 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-normal text-warning">픽업 전용</span>}
                            </td>
                            <td className="py-2 pr-2 text-content-secondary">{character.rarity ?? "-"}</td>
                            {selectedSchema.axes.map((axis) => (
                              <td key={axis.key} className="py-2 pr-2 text-content-secondary">
                                {character.attributes[axis.key] ? (
                                  <span className="inline-flex items-center gap-1">
                                    <ClassificationOptionIcon icons={tableIcons} axisKey={axis.key} option={character.attributes[axis.key]} />
                                    {character.attributes[axis.key]}
                                  </span>
                                ) : "-"}
                              </td>
                            ))}
                            <td className="py-2">
                              <div className="flex justify-end gap-2">
                                <Button size="sm" variant="outline" aria-label={`${character.name} 수정`} onClick={() => handleOpenEditCharacter(character)}>수정</Button>
                                <Button size="sm" variant="destructive" aria-label={`${character.name} 삭제`} onClick={() => setDeletingCharacter(character)}>삭제</Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {totalCharacters > 0 && selectedSchema && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-line mt-2">
                    <p className="text-xs text-content-secondary">
                      전체 {totalCharacters}개 {selectedCharacterLabel} 중{" "}
                      <span className="font-semibold text-content">
                        {characterStartIndex + 1}-{characterEndIndex}개
                      </span>{" "}
                      표시 ({safeCharacterPage} / {totalCharacterPages} 페이지)
                    </p>
                    {totalCharacterPages > 1 && (
                      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentCharacterPage((p) => Math.max(1, p - 1))}
                          disabled={safeCharacterPage === 1}
                          aria-label="이전 페이지"
                          className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          <span className="ml-1">이전</span>
                        </Button>

                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {getPaginationRange(safeCharacterPage, totalCharacterPages).map((p, idx) =>
                            p === "..." ? (
                              <span key={`character-ellipsis-${idx}`} className="px-1.5 py-1 text-content-muted select-none">
                                ...
                              </span>
                            ) : (
                              <Button
                                key={`character-page-${p}`}
                                size="sm"
                                variant={p === safeCharacterPage ? "default" : "outline"}
                                onClick={() => setCurrentCharacterPage(p as number)}
                                aria-label={`${p} 페이지로 이동`}
                                aria-current={p === safeCharacterPage ? "page" : undefined}
                                className={`h-7 w-7 sm:h-8 sm:w-8 p-0 text-xs ${
                                  p === safeCharacterPage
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
                          onClick={() => setCurrentCharacterPage((p) => Math.min(totalCharacterPages, p + 1))}
                          disabled={safeCharacterPage === totalCharacterPages}
                          aria-label="다음 페이지"
                          className="h-7 sm:h-8 px-1.5 sm:px-2 text-xs border-line-control hover:bg-surface-2 disabled:opacity-40"
                        >
                          <span className="mr-1">다음</span>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* 지난 일정 모아보기 모달 다이얼로그 */}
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

      {/* 일정 등록 및 수정 모달 다이얼로그 */}
      <Dialog open={isModalOpen} onOpenChange={(open) => !open && handleCloseScheduleModal()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingScheduleId ? "일정 수정" : isDuplicating ? "일정 복사" : "새 일정 등록"}
            </DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              {editingScheduleId
                ? "선택한 게임 일정을 수정합니다."
                : isDuplicating
                  ? "기존 일정을 복사해 새 게임 일정을 등록합니다."
                  : "새 게임 일정을 등록합니다."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div>
              <label htmlFor="schedule-game-select" className="block text-sm font-medium mb-1">게임 선택 *</label>
              <CustomSelect
                id="schedule-game-select"
                value={gameId}
                onChange={(e) => {
                  setGameId(e.target.value)
                  resetPickupState()
                }}
                required
              >
                <option value="">게임을 선택하세요</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </CustomSelect>
            </div>

            <div>
              <label htmlFor="schedule-type-select" className="block text-sm font-medium mb-1">일정 타입 *</label>
              <CustomSelect
                id="schedule-type-select"
                value={scheduleType}
                onChange={(e) => {
                  const nextType = e.target.value as "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
                  setScheduleType(nextType)
                  if (nextType !== "PICKUP") {
                    setIsRerun(false)
                    resetPickupState()
                  }
                  if (nextType !== "CONTENTS") setIsRecurringContent(false)
                }}
              >
                <option value="VERSION">버전 (VERSION)</option>
                <option value="PICKUP">픽업 (PICKUP)</option>
                <option value="CONTENTS">콘텐츠 (CONTENTS)</option>
                <option value="BROADCAST">특별방송 (BROADCAST)</option>
                <option value="OTHER">기타 (OTHER: 콜라보·외부 행사)</option>
              </CustomSelect>
            </div>
            {scheduleType === "PICKUP" && (
              <label className="flex items-center gap-2 text-sm text-content">
                <Checkbox checked={isRerun} onChange={(event) => setIsRerun(event.target.checked)} />
                복각 일정
              </label>
            )}
            {scheduleType === "CONTENTS" && (
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-sm text-content">
                  <Checkbox
                    checked={recurringChecked}
                    onChange={(event) => {
                      setIsRecurringContent(event.target.checked)
                      setIsRecurringTouched(true)
                    }}
                  />
                  주기 콘텐츠
                </label>
                <p className="text-xs text-content-secondary">기간과 관계없이 일정 보기의 「상시·주기 콘텐츠」에 모아 보여 줌</p>
                {isRecurringSuggested && <p className="text-xs text-info">{RECURRING_CONTENT_SUGGESTED_HINT}</p>}
              </div>
            )}
            {scheduleType === "PICKUP" && gameId && (
              <section aria-label={`픽업 ${pickupLabel} 선택`} className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{`픽업 ${pickupLabel} 선택 (단일 또는 복수)`}</p>
                  <span className="text-xs text-content-secondary">{`${pickupCharacterIds.length} / ${MAX_PICKUP_CHARACTERS}`}</span>
                </div>
                {pickupGameCharacters.length > 0 && (
                  <Input
                    aria-label="픽업 캐릭터 검색"
                    value={pickupSearch}
                    onChange={(event) => setPickupSearch(event.target.value)}
                    placeholder={`${pickupLabel} 이름 검색`}
                    className="h-8 bg-surface-2"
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
                        disabled={!selected && pickupCharacterIds.length >= MAX_PICKUP_CHARACTERS}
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
                    <p className="text-xs text-content-secondary">등록된 캐릭터가 없습니다. 아래에서 새 픽업 캐릭터를 등록해 주세요.</p>
                  )}
                </div>
                {!isNewPickupOpen ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => setIsNewPickupOpen(true)}>
                    + 새 픽업 캐릭터
                  </Button>
                ) : (
                  <div className="space-y-2 rounded-lg border border-line bg-surface-2 p-3" data-testid="new-pickup-character-form">
                    <label htmlFor="new-pickup-name" className="block text-xs font-medium">새 픽업 캐릭터 이름 *</label>
                    <Input id="new-pickup-name" maxLength={100} value={newPickupName} onChange={(event) => setNewPickupName(event.target.value)} />
                    <p className="block text-xs font-medium">이미지 (선택)</p>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="outline" disabled={isSavingNewPickup} onClick={() => setIsPickupImageDialogOpen(true)}>
                        {newPickupImageSource ? "이미지 변경" : "이미지 선택"}
                      </Button>
                      {newPickupImageSource && (
                        <>
                          <div className="h-12 w-12 overflow-hidden rounded-lg border border-line">
                            <GameIcon src={newPickupImageSource} alt="새 픽업 캐릭터 이미지 미리보기" />
                          </div>
                          <Button type="button" size="sm" variant="ghost" disabled={isSavingNewPickup} onClick={() => setNewPickupImageSource("")}>제거</Button>
                        </>
                      )}
                    </div>
                    {newPickupError && <p role="alert" className="text-xs text-danger">{newPickupError}</p>}
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" disabled={isSavingNewPickup} onClick={() => { setIsNewPickupOpen(false); setNewPickupError(null) }}>취소</Button>
                      <Button type="button" size="sm" disabled={isSavingNewPickup || isProcessingIcon} onClick={() => void handleRegisterNewPickupCharacter()}>
                        {isSavingNewPickup ? "등록 중..." : "등록"}
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            )}

            <div>
              <label htmlFor="schedule-official-select" className="block text-sm font-medium mb-1">일정 분류 *</label>
              <CustomSelect
                id="schedule-official-select"
                value={isOfficial ? "official" : "unofficial"}
                onChange={(event) => setIsOfficial(event.target.value === "official")}
              >
                <option value="official">공식</option>
                <option value="unofficial">비공식 (테스트 서버·유출 등)</option>
              </CustomSelect>
            </div>

            <div>
              <label htmlFor="schedule-title-input" className="block text-sm font-medium mb-1">타이틀 *</label>
              <Input
                id="schedule-title-input"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setIsTitleAutoFilled(false)
                }}
                placeholder="일정 제목을 입력하세요"
                required
              />
            </div>

            <div className="flex items-center gap-2 pt-1 pb-1">
              <Checkbox
                id="schedule-is-single-date"
                checked={isSingleDate}
                onChange={(e) => {
                  const checked = e.target.checked
                  setIsSingleDate(checked)
                  if (checked && startDate) {
                    setEndDate(startDate)
                  }
                }}
              />
              <label htmlFor="schedule-is-single-date" className="text-sm font-medium text-content cursor-pointer">
                단일 목표 일정 (하루만 진행)
              </label>
            </div>

            {isSingleDate ? (
              <div>
                <label htmlFor="schedule-start-date-input" className="block text-sm font-medium mb-1">목표일 *</label>
                <DatePicker
                  id="schedule-start-date-input"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setEndDate(e.target.value)
                  }}
                  required
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="schedule-start-date-input" className="block text-sm font-medium mb-1">시작일 *</label>
                  <DatePicker
                    id="schedule-start-date-input"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="schedule-end-date-input" className="block text-sm font-medium mb-1">종료일 *</label>
                  <DatePicker
                    id="schedule-end-date-input"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-2" data-testid="schedule-time-fields">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="schedule-start-time-input" className="block text-sm font-medium mb-1">시작 시각 (선택)</label>
                  <TimePicker
                    id="schedule-start-time-input"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value)
                      if (!e.target.value) setStartEstimated(false)
                    }}
                  />
                  <label className="mt-1 flex items-center gap-1.5 text-xs text-content-secondary">
                    <Checkbox checked={startEstimated} disabled={!startTime} onChange={(e) => setStartEstimated(e.target.checked)} />
                    시작 시각 예상
                  </label>
                </div>
                <div>
                  <label htmlFor="schedule-end-time-input" className="block text-sm font-medium mb-1">종료 시각 (선택)</label>
                  <TimePicker
                    id="schedule-end-time-input"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value)
                      if (!e.target.value) setEndEstimated(false)
                    }}
                  />
                  <label className="mt-1 flex items-center gap-1.5 text-xs text-content-secondary">
                    <Checkbox checked={endEstimated} disabled={!endTime} onChange={(e) => setEndEstimated(e.target.checked)} />
                    종료 시각 예상
                  </label>
                </div>
              </div>
              {!isSingleDate && scheduleResetTime && (
                <div className="space-y-1">
                  <Button type="button" size="sm" variant="outline" disabled={!endDate || !resetFill} onClick={handleFillResetEnd}>
                    초기화 시각으로 종료
                  </Button>
                  <p className="text-[11px] text-content-muted" data-testid="reset-end-hint">
                    {resetFill
                      ? `서버 초기화 ${scheduleResetTime} → 종료 ${resetFill.date} ${resetFill.time}${resetFill.date !== endDate ? " (초기화가 00:00이라 종료일이 하루 앞당겨짐)" : ""}`
                      : "종료일을 먼저 입력하면 채울 시각을 보여줌"}
                  </p>
                </div>
              )}
              <p className="text-[11px] text-content-muted">모든 시각은 한국 시간(KST)임. 비우면 날짜만 저장됨.</p>
            </div>

            <div>
              <label htmlFor="schedule-memo-input" className="block text-sm font-medium mb-1">메모 (선택)</label>
              <Input
                id="schedule-memo-input"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="추가 정보 및 참고 사항"
              />
            </div>

            {formError && (
              <div role="alert" className="p-3 rounded-lg text-sm bg-danger/20 text-danger border border-danger/30 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseScheduleModal}
                disabled={isSubmitting}
              >
                취소
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    저장 중...
                  </span>
                ) : editingScheduleId ? (
                  "수정 저장"
                ) : (
                  "일정 등록"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 삭제 확인 모달 다이얼로그 */}
      <Dialog open={deletingSchedule !== null} onOpenChange={(open) => !open && handleCancelDelete()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>일정 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              선택한 일정은 삭제 후 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-content-secondary">
              <strong className="text-content font-medium">&apos;{deletingSchedule?.title}&apos;</strong> 일정을 정말 삭제하시겠습니까?
            </p>
            <p className="text-xs text-danger">
              삭제된 일정은 복구할 수 없습니다.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancelDelete}
                disabled={isDeleting}
              >
                취소
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "삭제 중..." : "삭제"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={publishingSchedule !== null} onOpenChange={(open) => !open && !isPublishing && setPublishingSchedule(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>공식 전환 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              전환 후에는 모든 사용자와 게스트에게 공식 일정으로 표시됩니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-content-secondary">
              <strong className="text-content font-medium">&apos;{publishingSchedule?.title}&apos;</strong> 일정을 공식으로 전환하시겠습니까?
            </p>
            <p className="text-xs text-warning">
              비공식 일정 표시를 끈 사용자에게도 노출되며, 되돌리려면 일정 수정에서 직접 변경해야 합니다.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPublishingSchedule(null)} disabled={isPublishing}>
                취소
              </Button>
              <Button type="button" onClick={handlePublishSchedule} disabled={isPublishing}>
                {isPublishing ? "전환 중..." : "공식으로 전환"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 게임 등록 및 수정 모달 다이얼로그 */}
      <Dialog open={isGameModalOpen} onOpenChange={(open) => { setIsGameModalOpen(open); if (!open) setTemplateFlowGameId(null) }}>
        {/* No overflow override: the shared DialogContent scrolls vertically within the viewport height. */}
        <DialogContent className="max-w-md w-full">
          <DialogHeader>
            <DialogTitle>
              {isTemplateFlow && editingGame
                ? `${editingGame.name} 캐릭터 템플릿 ${editingGame.classification_schema.rarities.length >= 1 ? "수정" : "생성"}`
                : editingGame ? "게임 정보 수정" : "새 게임 등록"}
            </DialogTitle>
            <DialogDescription className="text-xs text-content-secondary">
              {isTemplateFlow
                ? `캐릭터 시스템 명칭·등급·분류 기준(최대 ${TEMPLATE_AXIS_MAX_COUNT}개)·최대 프리셋 슬롯·최대 돌파 단계를 설정함.`
                : editingGame
                ? "게임 명칭 및 기본 대표 아이콘 URL을 변경합니다."
                : "공식 마스터 카탈로그에 새로운 게임을 등록합니다."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGame} className="space-y-4 pt-2 w-full min-w-0">
            {/* The template flow targets an already registered game, so its name and icon are not edited here. */}
            {!isTemplateFlow && (
            <>
            <div className="w-full min-w-0">
              <label htmlFor="game-form-name" className="block text-sm font-medium mb-1">
                게임 이름 *
              </label>
              <Input
                id="game-form-name"
                type="text"
                value={gameFormName}
                onChange={(e) => setGameFormName(e.target.value)}
                placeholder="예: 원신, 붕괴: 스타레일"
                required
                className="bg-surface-2 border-line text-content truncate"
              />
            </div>

            <div className="w-full min-w-0">
              <p className="block text-sm font-medium mb-1">기본 아이콘</p>
              <Button type="button" variant="outline" onClick={() => setIsGameIconDialogOpen(true)}>
                {gameFormIconUrl.trim() ? "이미지 변경" : "이미지 선택"}
              </Button>
              <p className="text-[11px] text-content-muted mt-1">
                URL은 직접 가져오기를 우선 시도하고, 실패하면 wsrv.nl에 전달해 변환합니다. 이미지 복사 후 붙여넣기 또는 파일 업로드도 가능합니다.
              </p>
            </div>

            <div className="w-full min-w-0">
              <label htmlFor="game-form-reset-time" className="block text-sm font-medium mb-1">서버 초기화 시각 (KST, 선택)</label>
              <TimePicker
                id="game-form-reset-time"
                value={gameFormResetTime}
                onChange={(e) => setGameFormResetTime(e.target.value)}
              />
              <p className="text-[11px] text-content-muted mt-1">
                공지 시각이 서버 시간이면 한국 시간으로 바꿔 입력함. 일정 폼의 [초기화 시각으로 종료] 버튼에만 쓰임.
              </p>
            </div>

            <div className="w-full min-w-0">
              <label htmlFor="game-form-character-source-url" className="block text-sm font-medium mb-1">캐릭터 이미지 출처 링크 (선택)</label>
              <Input
                id="game-form-character-source-url"
                type="url"
                maxLength={CHARACTER_SOURCE_URL_MAX_LENGTH}
                value={gameFormCharacterSourceUrl}
                onChange={(e) => setGameFormCharacterSourceUrl(e.target.value)}
                placeholder="https://..."
              />
              <p className="text-[11px] text-content-muted mt-1">
                캐릭터 관리 탭과 캐릭터 등록 모달에서 바로 열 외부 위키·자료실 주소(https://)임. 비우면 해제됨.
              </p>
            </div>

            {/* 실시간 아이콘 미리보기 */}
            {gameFormIconUrl.trim() && (
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-line bg-surface-2 w-full min-w-0 overflow-hidden">
                <div className="h-10 w-10 rounded-lg overflow-hidden border border-line bg-surface flex items-center justify-center shrink-0">
                  <GameIcon
                    src={gameFormIconUrl.trim()}
                    alt=""
                    fallbackIcon={<span className="text-base">🎮</span>}
                  />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="text-xs font-semibold text-content truncate">
                    {gameFormName.trim() || "아이콘 미리보기"}
                  </p>
                  <p className="text-[11px] text-content-muted truncate">
                    {gameFormIconUrl.startsWith("data:image/webp;base64,")
                      ? "클립보드 이미지 (WebP)"
                      : gameFormIconUrl.trim()}
                  </p>
                </div>
              </div>
            )}
            </>
            )}

            {(isTemplateFlow || !editingGame) && (
            <>
            <div>
              <label htmlFor="game-form-character-label" className="block text-sm font-medium mb-1">캐릭터 시스템 명칭</label>
              <Input
                id="game-form-character-label"
                maxLength={20}
                value={gameFormCharacterLabel}
                onChange={(event) => setGameFormCharacterLabel(event.target.value)}
                placeholder="공명자, 오퍼레이터, 에이전트 (비우면 '캐릭터')"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="game-form-max-slots" className="block text-sm font-medium mb-1">최대 프리셋 슬롯</label>
                <Input id="game-form-max-slots" type="number" min={1} max={12} value={gameFormMaxPresetSlots} onChange={(event) => setGameFormMaxPresetSlots(event.target.value)} />
              </div>
              <div>
                <label htmlFor="game-form-max-breakthrough" className="block text-sm font-medium mb-1">최대 돌파 단계</label>
                <Input id="game-form-max-breakthrough" type="number" min={0} max={12} value={gameFormMaxBreakthrough} onChange={(event) => setGameFormMaxBreakthrough(event.target.value)} />
              </div>
              <div>
                <label htmlFor="game-form-rarities" className="block text-sm font-medium mb-1">{isTemplateFlow ? "등급 목록 (최고 등급부터) *" : "희귀도 목록"}</label>
                <Input id="game-form-rarities" value={gameFormRarities} onChange={(event) => setGameFormRarities(event.target.value)} placeholder="5★, 4★ (최고 등급부터)" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium">{`분류 기준 (최대 ${TEMPLATE_AXIS_MAX_COUNT}개)`}</label>
                <Button type="button" size="sm" variant="outline" onClick={() => setGameFormAxes((current) => current.length >= TEMPLATE_AXIS_MAX_COUNT ? current : [...current, { rowId: nextAxisRowId(), key: assignAxisKey(current.map((item) => item.key)), label: "", options: "" }])}>축 추가</Button>
              </div>
              {gameFormAxes.map((axis, index) => (
                <div key={axis.rowId} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                  <Input aria-label={`분류 축 ${index + 1} 이름`} placeholder="표시명" value={axis.label} onChange={(event) => setGameFormAxes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} />
                  <Input aria-label={`분류 축 ${index + 1} 옵션`} placeholder="옵션1, 옵션2" value={axis.options} onChange={(event) => setGameFormAxes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, options: event.target.value } : item))} />
                  <Button type="button" variant="ghost" onClick={() => setGameFormAxes((current) => current.filter((_, itemIndex) => itemIndex !== index))}>삭제</Button>
                </div>
              ))}
            </div>
            </>
            )}

            {editorIconSet && editorIconAxes.length >= 1 && (
              <section aria-label="분류 아이콘" className="space-y-2" data-testid="classification-icon-editor">
                <h3 className="text-sm font-medium">분류 아이콘</h3>
                <p className="text-[11px] text-content-muted">
                  분류 기준·선택지를 바꾼 경우 먼저 [수정 저장]한 뒤 아이콘을 등록함. 이름을 바꾸거나 지운 선택지의 아이콘은 자동으로 삭제됨.
                </p>
                {editorIconAxes.map((axis) => (
                  <div key={axis.key} className="space-y-1">
                    <p className="text-xs font-semibold text-content-secondary">{axis.label}</p>
                    <ul className="space-y-1">
                      {axis.options.map((option) => {
                        const key = classificationIconKey(axis.key, option)
                        const hasIcon = editorIconSet.icons.has(key)
                        const pending = pendingIconKeys.includes(key)
                        return (
                          <li key={key} className="flex items-center gap-2" data-testid="classification-icon-row">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line bg-surface-2">
                              <ClassificationOptionIcon icons={editorIconSet.icons} axisKey={axis.key} option={option} size={24} />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm text-content">{option}</span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={pending}
                              aria-label={`${axis.label} ${option} 아이콘 이미지 선택`}
                              onClick={() => openIconDialog(axis.key, axis.label, option)}
                            >
                              {pending ? "저장 중..." : "이미지 선택"}
                            </Button>
                            {hasIcon && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={pending}
                                aria-label={`${axis.label} ${option} 아이콘 삭제`}
                                onClick={() => void handleDeleteClassificationIcon(axis.key, option)}
                              >
                                삭제
                              </Button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
                {iconError && !iconDialog && (
                  <p role="alert" className="rounded border border-danger/30 bg-danger/20 p-2 text-xs text-danger">{iconError}</p>
                )}
              </section>
            )}

            {gameFormWarning && (
              <div role="alert" className="p-3 bg-warning/15 text-warning rounded text-sm border border-warning/30">
                {gameFormWarning}
              </div>
            )}

            {gameFormError && (
              <div role="alert" className="p-3 bg-danger/20 text-danger rounded text-sm border border-danger/30">
                {gameFormError}
              </div>
            )}

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsGameModalOpen(false)}
                disabled={isSubmittingGame}
                className="border-line-control text-content hover:bg-surface-2"
              >
                취소
              </Button>
              <Button type="submit" disabled={isSubmittingGame || isProcessingIcon}>
                {isSubmittingGame ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    저장 중...
                  </span>
                ) : editingGame ? (
                  "수정 저장"
                ) : (
                  "게임 등록"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 게임 삭제 확인 모달 다이얼로그 */}
      <ImageSourceDialog<string>
        open={isPickupImageDialogOpen}
        onOpenChange={(open) => {
          setIsPickupImageDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="픽업 캐릭터 이미지 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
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
          setNewPickupImageSource(dataUrl)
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
        title="캐릭터 기본 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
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
          setCharacterFormIconUrl(dataUrl)
          setCharacterFormError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={isGameIconDialogOpen}
        onOpenChange={(open) => {
          setIsGameIconDialogOpen(open)
          if (!open) {
            setIsAiUpscaleCandidate(false)
            setAiUpscaleFallbackNotice(false)
          }
        }}
        title="게임 기본 아이콘 등록"
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 256×256 WebP로 변환함. 저장할 때 반영됨."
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
          setGameFormIconUrl(dataUrl)
          setGameFormError(null)
          return null
        }}
        extra={aiUpscaleControl}
      />
      <ImageSourceDialog<string>
        open={iconDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIconDialog(null)
            setIconError(null)
          }
        }}
        title={iconDialog ? `${iconDialog.axisLabel} · ${iconDialog.option} 아이콘 등록` : "분류 아이콘 등록"}
        description="이미지 URL, 붙여넣기, 파일 중 하나로 등록하면 64×64 WebP로 변환해 저장합니다."
        fetchSize={64}
        convert={createClassificationIconDataUrl}
        previewSrc={(dataUrl) => dataUrl}
        onRegister={(dataUrl) => (iconDialog ? handleUploadClassificationIcon(iconDialog.axisKey, iconDialog.option, dataUrl) : Promise.resolve("분류 아이콘 대상을 찾을 수 없습니다."))}
      />

      <Dialog open={deletingGame !== null} onOpenChange={(open) => !open && setDeletingGame(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>게임 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              게임을 삭제하면 연결된 데이터도 함께 삭제되며 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-content-secondary">
              <strong className="text-content font-medium">&apos;{deletingGame?.name}&apos;</strong> 게임을 정말 삭제하시겠습니까?
            </p>
            <p className="text-xs text-danger leading-relaxed">
              게임이 삭제되면 연결된 공식 일정 및 사용자들의 게임 구독 정보가 함께 삭제됩니다. 삭제된 데이터는 복구할 수 없습니다.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingGame(null)}
                disabled={isDeletingGame}
                className="border-line-control text-content hover:bg-surface-2"
              >
                취소
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteGame}
                disabled={isDeletingGame}
              >
                {isDeletingGame ? "삭제 중..." : "삭제"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={isPickupOnlyDialogOpen} onOpenChange={(open) => { if (!open) handleClosePickupOnlyDialog() }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{`${selectedCharacterGame?.name ?? ""} 픽업 전용 캐릭터 추가`.trim()}</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              캐릭터 템플릿이 없는 게임에는 픽업 일정에 표시할 캐릭터 이름과 이미지(선택)만 등록할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2" data-testid="pickup-only-character-form">
            <label htmlFor="pickup-only-name" className="block text-sm font-medium">캐릭터 이름 *</label>
            <Input id="pickup-only-name" maxLength={100} value={newPickupName} onChange={(event) => setNewPickupName(event.target.value)} />
            <p className="block text-sm font-medium">이미지 (선택)</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" disabled={isSavingNewPickup} onClick={() => setIsPickupImageDialogOpen(true)}>
                {newPickupImageSource ? "이미지 변경" : "이미지 선택"}
              </Button>
              {(() => {
                const pickupSourceUrl = getSafeHttpsUrl(selectedCharacterGame?.character_source_url)
                if (!pickupSourceUrl) return null
                return (
                  <a
                    href={pickupSourceUrl}
                    target={isDesktopRuntime() ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    onClick={(event) => void handleExternalLinkClick(event, pickupSourceUrl)}
                    className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0 whitespace-nowrap text-primary")}
                  >
                    <ExternalLink className="mr-1 h-3.5 w-3.5 shrink-0" />이미지 출처 열기
                  </a>
                )
              })()}
              {newPickupImageSource && (
                <>
                  <div className="h-12 w-12 overflow-hidden rounded-lg border border-line">
                    <GameIcon src={newPickupImageSource} alt="픽업 전용 캐릭터 이미지 미리보기" />
                  </div>
                  <Button type="button" size="sm" variant="ghost" disabled={isSavingNewPickup} onClick={() => setNewPickupImageSource("")}>제거</Button>
                </>
              )}
            </div>
            {newPickupError && <p role="alert" className="text-xs text-danger">{newPickupError}</p>}
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" disabled={isSavingNewPickup} onClick={handleClosePickupOnlyDialog}>취소</Button>
            <Button type="button" disabled={isSavingNewPickup || isProcessingIcon} onClick={() => void handleRegisterPickupOnlyCharacter()}>
              {isSavingNewPickup ? "등록 중..." : "등록"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deletingTemplateGame !== null} onOpenChange={(open) => !open && !isDeletingTemplate && setDeletingTemplateGame(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>캐릭터 템플릿 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              템플릿(명칭·등급·분류 기준)을 비우고 기본 슬롯 4·돌파 6으로 되돌립니다. 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          {deletingTemplateGame && (() => {
            const rosterCount = rosterCountOf(deletingTemplateGame.id)
            return (
              <div className="space-y-2 text-sm text-content-secondary">
                <p>
                  <strong className="font-medium text-content">&apos;{deletingTemplateGame.name}&apos;</strong> 캐릭터 템플릿을 정말 삭제하시겠습니까?
                </p>
                {rosterCount > 0 ? (
                  <p role="alert" data-testid="template-delete-warning" className="rounded-md border border-danger/40 bg-danger/10 p-2 text-danger">
                    {`정식 캐릭터 ${rosterCount}명(사용자 보유 체크·프리셋 포함)도 함께 삭제되며, 등록된 픽업 일정과 대기 중 일정 요청에서도 해당 캐릭터가 빠집니다. 픽업 전용 캐릭터는 유지됩니다.`}
                  </p>
                ) : (
                  <p data-testid="template-delete-note">등록된 정식 캐릭터가 없어 템플릿 설정만 초기화됩니다. 픽업 전용 캐릭터는 유지됩니다.</p>
                )}
              </div>
            )
          })()}
          {templateDeleteError && <p role="alert" data-testid="template-delete-error" className="text-xs text-danger">{templateDeleteError}</p>}
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDeletingTemplateGame(null)} disabled={isDeletingTemplate}>취소</Button>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteTemplate()} disabled={isDeletingTemplate}>
              {isDeletingTemplate ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deletingCharacter !== null} onOpenChange={(open) => !open && !isDeletingCharacter && setDeletingCharacter(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>캐릭터 삭제 확인</DialogTitle>
            <DialogDescription className="text-sm text-content-secondary">
              캐릭터를 삭제하면 모든 사용자의 보유 정보와 프리셋 슬롯에서도 제거되며 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-content-secondary">
            <strong className="font-medium text-content">&apos;{deletingCharacter?.name}&apos;</strong> 캐릭터를 정말 삭제하시겠습니까?
          </p>
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDeletingCharacter(null)} disabled={isDeletingCharacter}>취소</Button>
            <Button type="button" variant="destructive" onClick={() => void handleDeleteCharacter()} disabled={isDeletingCharacter}>
              {isDeletingCharacter ? "삭제 중..." : "삭제"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={isCharacterModalOpen} onOpenChange={setIsCharacterModalOpen}>
        <DialogContent className="max-w-lg">
          {(() => {
            const formGame = games.find((game) => game.id === characterFormGameId)
            const formSchema = formGame?.classification_schema ?? { rarities: [], axes: [] }
            const formLabel = getCharacterLabel(formSchema)
            const isPickupOnlyEdit = editingCharacter?.is_pickup_only === true
            const canPromote = isPickupOnlyEdit && isCharacterTemplateActive(formGame, characters.filter((character) => character.game_id === formGame?.id && !character.is_pickup_only).length)
            const showClassification = !isPickupOnlyEdit || characterFormPromote
            // A game without a template cannot get regular characters yet; the template step comes first (R52 §3.2, R57).
            const isGated = !editingCharacter && !!formGame && !isGameTemplateActive(formGame)
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{`${formGame ? `${formGame.name} ` : ""}${formLabel} ${editingCharacter ? "수정" : "추가"}`}</DialogTitle>
                  <DialogDescription>{`게임별 ${formLabel}와 등급·분류 정보를 등록함.`}</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSaveCharacter} className="space-y-4">
                  <div>
                    <label htmlFor="character-form-game" className="mb-1 block text-sm font-medium">대상 게임</label>
                    <CustomSelect id="character-form-game" value={characterFormGameId} onChange={(event) => { setCharacterFormGameId(event.target.value); setCharacterFormRarity(""); setCharacterFormAttributes({}) }}>
                      <option value="">게임을 선택하세요</option>
                      {games.map((game) => <option key={game.id} value={game.id}>{!editingCharacter && !isGameTemplateActive(game) ? `${game.name} (템플릿 없음)` : game.name}</option>)}
                    </CustomSelect>
                  </div>
                  {isGated && formGame ? (
                    <div className="space-y-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning" data-testid="character-template-gate">
                      <p>{`${formGame.name}은(는) 캐릭터 템플릿이 아직 없습니다. 템플릿(명칭·등급·분류 기준)을 먼저 만들어야 합니다.`}</p>
                      <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setIsCharacterModalOpen(false)}>취소</Button>
                        <Button
                          type="button"
                          onClick={() => {
                            setIsCharacterModalOpen(false)
                            handleOpenTemplate(formGame)
                          }}
                        >
                          캐릭터 템플릿 생성
                        </Button>
                      </DialogFooter>
                    </div>
                  ) : (
                  <>
                  <div>
                    <label htmlFor="character-form-name" className="mb-1 block text-sm font-medium">{`${formLabel} 이름 *`}</label>
                    <Input id="character-form-name" maxLength={100} value={characterFormName} onChange={(event) => setCharacterFormName(event.target.value)} />
                  </div>
                  {isPickupOnlyEdit && (
                    <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                      <p>픽업 전용 캐릭터는 이름과 이미지만 수정할 수 있으며 보유 체크·프리셋에는 쓰이지 않음.</p>
                      {canPromote && (
                        <label className="flex items-center gap-2 text-sm text-content">
                          <Checkbox checked={characterFormPromote} onChange={(event) => setCharacterFormPromote(event.target.checked)} />
                          정식 캐릭터로 승격 (등급·분류 입력)
                        </label>
                      )}
                    </div>
                  )}
                  {showClassification && <div>
                    <label htmlFor="character-form-rarity" className="mb-1 block text-sm font-medium">등급</label>
                    <CustomSelect id="character-form-rarity" value={characterFormRarity} onChange={(event) => setCharacterFormRarity(event.target.value)}>
                      <option value="">{formSchema.rarities.length >= 1 ? OTHER_FILTER_LABEL : "등급 없음"}</option>
                      {formSchema.rarities.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
                    </CustomSelect>
                  </div>}
                  {showClassification && formSchema.axes.map((axis) => (
                    <div key={axis.key}>
                      <label htmlFor={`character-form-axis-${axis.key}`} className="mb-1 block text-sm font-medium">{axis.label}</label>
                      <CustomSelect id={`character-form-axis-${axis.key}`} value={characterFormAttributes[axis.key] ?? ""} onChange={(event) => setCharacterFormAttributes((current) => ({ ...current, [axis.key]: event.target.value }))}>
                        <option value="">{OTHER_FILTER_LABEL}</option>
                        {axis.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </CustomSelect>
                    </div>
                  ))}
                  <div>
                    <label htmlFor="character-form-icon-url" className="mb-1 block text-sm font-medium">{`${formLabel} 아이콘 (선택)`}</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsCharacterIconDialogOpen(true)}>
                        {characterFormIconUrl.trim() ? "이미지 변경" : "이미지 선택"}
                      </Button>
                      {(() => {
                        const formSourceUrl = getSafeHttpsUrl(formGame?.character_source_url)
                        if (!formSourceUrl) return null
                        return (
                          <a
                            href={formSourceUrl}
                            target={isDesktopRuntime() ? undefined : "_blank"}
                            rel="noopener noreferrer"
                            onClick={(event) => void handleExternalLinkClick(event, formSourceUrl)}
                            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0 whitespace-nowrap text-primary")}
                          >
                            <ExternalLink className="mr-1 h-3.5 w-3.5 shrink-0" />이미지 출처 열기
                          </a>
                        )
                      })()}
                      {characterFormIconUrl.trim() && (
                        <div className="h-12 w-12 overflow-hidden rounded-lg border border-line">
                          <GameIcon src={characterFormIconUrl.trim()} alt="캐릭터 기본 아이콘 미리보기" />
                        </div>
                      )}
                      {characterFormIconUrl.trim() && (
                        <Button type="button" variant="destructive" onClick={() => setCharacterFormIconUrl("")}>이미지 제거</Button>
                      )}
                    </div>
                  </div>
                  {characterFormError && <div role="alert" className="rounded border border-danger/30 bg-danger/20 p-3 text-sm text-danger">{characterFormError}</div>}
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsCharacterModalOpen(false)}>취소</Button>
                    <Button type="submit" disabled={isSubmittingCharacter || isProcessingIcon}>{isSubmittingCharacter ? "저장 중..." : "저장"}</Button>
                  </DialogFooter>
                  </>
                  )}
                </form>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
