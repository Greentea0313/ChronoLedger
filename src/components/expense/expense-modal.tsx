"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { CustomSelect } from "@/components/ui/custom-select"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth-context"
import { getKstToday } from "@/lib/dashboard-date"
import { supabase } from "@/lib/supabase/client"
import { useOnlineStatus } from "@/lib/use-online-status"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import {
  calculateFinalAmount,
  calculateStoreEventEarn,
  mapPaymentError,
  mergeEventMemo,
  validateEarnedPoints,
  validatePayment,
  type PaymentMethod,
  type PointPlatform,
  type StoreEventConfig,
} from "@/lib/payment-calculations"
import { calculateNaverPayPayment } from "@/lib/naver-pay-calculations"
import { createNextIntervalSubscriptionExpense } from "@/lib/subscription-sync"
import { getCandidatePickupSchedules, stripLegacyPickupTags } from "@/lib/pickup-expense-utils"
import { useExpensePresets, type ExpensePreset } from "@/components/expense/use-expense-presets"
import {
  type GameOption,
  type ScheduleOption,
  type PaymentPlatform,
  CATEGORIES,
  PLATFORM_LABELS,
  labelClassName,
  inputClassName,
  toAmount,
} from "@/components/expense/expense-modal-shared"
import { ExpensePresetSection } from "@/components/expense/expense-preset-section"
import { ExpenseGameFields } from "@/components/expense/expense-game-fields"
import { ExpenseAmountFields } from "@/components/expense/expense-amount-fields"
import { ExpenseStoreEventSection } from "@/components/expense/expense-store-event-section"
import { ExpenseNaverPayPreview } from "@/components/expense/expense-naver-pay-preview"
import { PickupQuickSelect } from "@/components/expense/pickup-quick-select"
import { BetaFeatureGate } from "@/components/beta/beta-feature-gate"

export interface PlannedExpenseInput {
  id: string
  title: string
  original_price: number
  payment_method?: string
  pickup_schedule_id?: string | null
  category?: string
  game_id?: string | null
  target_date?: string
  start_date?: string | null
  end_date?: string | null
  template_id?: string | null
  point_platform?: string | null
  memo?: string | null
}

export interface PlannedExpenseEditInput {
  id: string
  title: string
  original_price: number
  category?: string
  target_date?: string
  start_date?: string | null
  end_date?: string | null
  payment_method?: string
  game_id?: string | null
  /** Stored VERSION link: kept as is while the date and game are unchanged (R178), otherwise preferred over date matching inside its period. */
  schedule_id?: string | null
  pickup_schedule_id?: string | null
  template_id?: string | null
  memo?: string | null
  point_platform?: string | null
}

/** 저장된 결제수단(구버전 스토어 값 포함)과 point_platform으로 모달의 스토어 플랫폼을 복원한다. */
function resolveStorePlatform(
  method: string | null | undefined,
  pointPlatform: string | null | undefined,
): "GOOGLE_PLAY" | "GALAXY_STORE" {
  if (method === "GALAXY_STORE" || method === "GOOGLE_PLAY") return method
  if (pointPlatform === "GALAXY_STORE" || pointPlatform === "GOOGLE_PLAY") return pointPlatform
  return "GOOGLE_PLAY"
}

/** R35: values for a new planned expense started from a favourite schedule (category is always 게임). */
export interface ExpensePrefill {
  game_id: string
  title: string
  /** Becomes the payment/target date (the schedule's start date). */
  target_date: string
  /** Schedule period kept as start/end date of the new planned expense while the date is unchanged. */
  start_date: string
  end_date: string
  /** Set only for VERSION schedules: preferred over date matching while the date stays inside its period. */
  schedule_id?: string
  /** R136: PICKUP schedule restored as the linked pickup (never chosen automatically). */
  pickup_schedule_id?: string
}

/** Multi-day period of a non-pass planned expense, kept on save while the payment date is unchanged. */
interface KeptPeriod {
  /** Pickup linked when the period was restored; see `keptPeriod`. */
  pickup_schedule_id: string | null
  target_date: string
  start_date: string
  end_date: string
}

interface ExpenseModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted?: () => void
  plannedExpense?: PlannedExpenseInput | null
  editingExpense?: PlannedExpenseEditInput | null
  initialDate?: string
  prefill?: ExpensePrefill | null
}

function isMissingIsOfficialColumn(error: unknown): boolean {
  const value = error as { code?: string; message?: string; details?: string } | null
  const code = value?.code ?? ""
  const message = `${value?.message ?? ""} ${value?.details ?? ""}`.toLowerCase()
  return code === "42703" || code === "PGRST204" || (
    message.includes("is_official") &&
    (message.includes("column") || message.includes("schema cache") || message.includes("field"))
  )
}

interface WalletInfo {
  platform: PointPlatform
  current_balance: number
  earn_rate: number
}
const METHOD_LABELS: Record<PaymentMethod, string> = {
  WALLET: "내 지갑",
  NAVER_PAY: "네이버페이",
}
const AVAILABLE_PAYMENT_METHODS: PaymentMethod[] = ["WALLET", "NAVER_PAY"]

export function ExpenseModal({
  open,
  onOpenChange,
  onCompleted,
  plannedExpense = null,
  editingExpense = null,
  initialDate,
  prefill = null,
}: ExpenseModalProps) {
  const isOnline = useOnlineStatus()
  const { user } = useAuth()
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("게임")
  const [games, setGames] = useState<GameOption[]>([])
  const [gameId, setGameId] = useState("")
  const [schedules, setSchedules] = useState<ScheduleOption[]>([])
  const [isVersionPass, setIsVersionPass] = useState(false)
  const [wallets, setWallets] = useState<WalletInfo[]>([])
  const [title, setTitle] = useState("")
  const [originalPrice, setOriginalPrice] = useState("")
  const [discountAmount, setDiscountAmount] = useState("")
  const [couponPercent, setCouponPercent] = useState("")
  const [usedPoints, setUsedPoints] = useState("")
  const [paymentPlatform, setPaymentPlatform] = useState<PaymentPlatform>("GOOGLE_PLAY")
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("WALLET")
  const [totalAsset, setTotalAsset] = useState(0)
  const [finalAmountInput, setFinalAmountInput] = useState("")
  const [deductAsset, setDeductAsset] = useState(true)
  const [paymentDate, setPaymentDate] = useState("")
  const [isGoogleBoostEnabled, setIsGoogleBoostEnabled] = useState(false)
  const [googleBoostMultiplier, setGoogleBoostMultiplier] = useState("2")
  const [isGalaxyPaybackEnabled, setIsGalaxyPaybackEnabled] = useState(false)
  const [galaxyPaybackRate, setGalaxyPaybackRate] = useState("10")
  const [earnedPointsInput, setEarnedPointsInput] = useState("")
  const [isEarnedPointsManual, setIsEarnedPointsManual] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isEditMode = Boolean(editingExpense)
  const isPlannedPayment = Boolean(plannedExpense && !isEditMode)
  const pendingExpenseId = useRef<string | null>(null)
  const prevOpenRef = useRef(false)
  const prevPlannedExpenseIdRef = useRef<string | null>(null)
  const prevEditingExpenseIdRef = useRef<string | null>(null)
  const prevGameIdRef = useRef<string>("")
  const [storedPeriod, setStoredPeriod] = useState<KeptPeriod | null>(null)
  const [preferredScheduleId, setPreferredScheduleId] = useState<string | null>(null)
  // R136: one explicitly chosen PICKUP per expense ("" = 일반 과금). Restored on edit/pay, never auto-selected.
  const [pickupSchedules, setPickupSchedules] = useState<ScheduleOption[]>([])
  const [loadedPickupGameId, setLoadedPickupGameId] = useState("")
  const [pickupScheduleId, setPickupScheduleId] = useState("")
  const [isPickupDateTouched, setIsPickupDateTouched] = useState(false)
  const pendingPickupIdRef = useRef<string | null>(null)
  /** R184-04: cycle of the subscription that planned this row. `cycleType` is null when the lookup failed. */
  const [templateCycle, setTemplateCycle] = useState<{ templateId: string; cycleType: string | null } | null>(null)
  const titleRef = useRef(title)
  titleRef.current = title
  const [presetMessage, setPresetMessage] = useState<{ type: "error" | "success"; text: string } | null>(null)

  useEffect(() => {
    const plannedId = plannedExpense?.id ?? null
    const editingId = editingExpense?.id ?? null
    const isOpening = open && !prevOpenRef.current
    const isNewPlannedExpense = open && plannedId !== null && plannedId !== prevPlannedExpenseIdRef.current
    const isNewEditingExpense = open && editingId !== null && editingId !== prevEditingExpenseIdRef.current

    if (isOpening || isNewPlannedExpense || isNewEditingExpense) {
      pendingExpenseId.current = null
      setError(null)
      setPresetMessage(null)
      setDiscountAmount("")
      setCouponPercent("")
      setUsedPoints("")
      setIsGoogleBoostEnabled(false)
      setGoogleBoostMultiplier("2")
      setIsGalaxyPaybackEnabled(false)
      setGalaxyPaybackRate("10")
      setEarnedPointsInput("")
      setIsEarnedPointsManual(false)
      setDeductAsset(true)
      setIsPickupDateTouched(false)
      pendingPickupIdRef.current = null

      if (editingExpense) {
        setTitle(editingExpense.title ?? "")
        const origStr = String(editingExpense.original_price ?? 0)
        setOriginalPrice(origStr)
        setFinalAmountInput(origStr)
        setPaymentDate(editingExpense.target_date || initialDate || getKstToday())
        const cat = editingExpense.category as (typeof CATEGORIES)[number]
        setCategory(CATEGORIES.includes(cat) ? cat : "게임")
        setGameId(editingExpense.game_id ?? "")
        prevGameIdRef.current = editingExpense.game_id ?? ""
        // A version pass is stored as start..end with target_date = end_date. Other multi-day rows (e.g. from a
        // favourite schedule prefill, target_date = start_date) are not passes and keep their period if the date is unchanged.
        const hasPeriod = Boolean(
          editingExpense.start_date &&
          editingExpense.end_date &&
          editingExpense.start_date !== editingExpense.end_date
        )
        const isPass = hasPeriod && editingExpense.target_date === editingExpense.end_date
        setIsVersionPass(isPass)
        setStoredPeriod(
          hasPeriod && !isPass && editingExpense.target_date
            ? {
                pickup_schedule_id: editingExpense.pickup_schedule_id ?? null,
                target_date: editingExpense.target_date,
                start_date: editingExpense.start_date as string,
                end_date: editingExpense.end_date as string,
              }
            : null,
        )
        setPreferredScheduleId(editingExpense.schedule_id ?? null)
        setPickupScheduleId(editingExpense.pickup_schedule_id ?? "")

        const method = editingExpense.payment_method
        const restoredPlatform = resolveStorePlatform(method, editingExpense.point_platform)
        if (method === "NAVER_PAY") {
          setPaymentMethod("NAVER_PAY")
        } else {
          setPaymentMethod("WALLET")
        }
        if (restoredPlatform === "GALAXY_STORE") {
          setPaymentPlatform("GALAXY_STORE")
        } else if (method === "GOOGLE_PLAY") {
          setPaymentPlatform("GOOGLE_PLAY")
        } else {
          setPaymentPlatform("GOOGLE_PLAY")
        }
      } else {
        // 예정 지출 결제는 예정일(버전 패스 시작일 등)이 아닌 오늘(KST)을 기본 결제일로 사용함.
        setPaymentDate(plannedExpense ? getKstToday() : initialDate || getKstToday())
        setTitle(plannedExpense?.title ?? "")
        const origStr = plannedExpense ? String(plannedExpense.original_price) : ""
        setOriginalPrice(origStr)
        setFinalAmountInput(origStr)

        const method = plannedExpense?.payment_method
        const restoredPlatform = resolveStorePlatform(method, plannedExpense?.point_platform)
        if (method === "NAVER_PAY") {
          setPaymentMethod("NAVER_PAY")
        } else {
          setPaymentMethod("WALLET")
        }
        if (restoredPlatform === "GALAXY_STORE") {
          setPaymentPlatform("GALAXY_STORE")
        } else if (method === "GOOGLE_PLAY") {
          setPaymentPlatform("GOOGLE_PLAY")
        } else {
          setPaymentPlatform("GOOGLE_PLAY")
        }
        const plannedCat = plannedExpense?.category as (typeof CATEGORIES)[number] | undefined
        setCategory(plannedCat && CATEGORIES.includes(plannedCat) ? plannedCat : "게임")
        setGameId(plannedExpense?.game_id ?? "")
        prevGameIdRef.current = plannedExpense?.game_id ?? ""
        setSchedules([])
        setIsVersionPass(false)
        setStoredPeriod(null)
        setPreferredScheduleId(null)
        setPickupSchedules([])
        setLoadedPickupGameId("")
        setPickupScheduleId(plannedExpense?.pickup_schedule_id ?? "")

        // R35: start from a favourite schedule. A VERSION prefill carries its schedule_id so matchingVersion links
        // that exact schedule (even on a shared boundary day); every prefill keeps the schedule period while the date is unchanged.
        if (prefill && !plannedExpense) {
          setPaymentDate(prefill.target_date)
          setTitle(prefill.title)
          setCategory("게임")
          setGameId(prefill.game_id)
          prevGameIdRef.current = prefill.game_id
          setStoredPeriod({
            pickup_schedule_id: prefill.pickup_schedule_id ?? null,
            target_date: prefill.target_date,
            start_date: prefill.start_date,
            end_date: prefill.end_date,
          })
          setPreferredScheduleId(prefill.schedule_id ?? null)
          setPickupScheduleId(prefill.pickup_schedule_id ?? "")
        }
      }
    }
    prevOpenRef.current = open
    prevPlannedExpenseIdRef.current = plannedId
    prevEditingExpenseIdRef.current = editingId
  }, [open, plannedExpense, editingExpense, initialDate, prefill])

  const userId = user?.id

  useEffect(() => {
    if (!open || !userId) return
    let cancelled = false
    void (async () => {
      const [gameResult, walletResult, userGamesResult, financeResult] = await Promise.all([
        supabase.from("games").select("id, name").order("name"),
        supabase.from("store_wallets").select("platform, current_balance, earn_rate").eq("user_id", userId),
        supabase.from("user_games").select("game_id").eq("user_id", userId),
        supabase.from("user_finances").select("total_asset").eq("user_id", userId),
      ])
      if (cancelled) return
      const userGameIds = new Set((userGamesResult.data ?? []).map((ug: { game_id: string }) => ug.game_id))
      const filteredGames = (gameResult.data ?? []).filter((g: { id: string }) => userGameIds.has(g.id))

      setGames(filteredGames as GameOption[])
      setWallets((walletResult.data ?? []) as WalletInfo[])
      const financeRow = Array.isArray(financeResult.data) ? financeResult.data[0] : financeResult.data
      setTotalAsset((financeRow as { total_asset?: number } | undefined)?.total_asset ?? 0)
    })()
    return () => {
      cancelled = true
    }
  }, [open, userId])

  // R184-04: a planned row does not say it came from a version pass, so the subscription is asked. Such a row never links
  // a pickup, and a link saved before this check is dropped on save.
  const templateId = (editingExpense ?? plannedExpense)?.template_id ?? null
  useEffect(() => {
    if (!open || !userId || !templateId) return
    let cancelled = false
    void (async () => {
      const { data, error: templateError } = await supabase
        .from("subscription_templates")
        .select("cycle_type")
        .eq("id", templateId)
      if (cancelled) return
      const cycleType = templateError ? null : ((data ?? []) as Array<{ cycle_type?: string }>)[0]?.cycle_type ?? null
      setTemplateCycle({ templateId, cycleType })
      if (cycleType === "VERSION_PASS") setPickupScheduleId("")
    })()
    return () => {
      cancelled = true
    }
  }, [open, userId, templateId])

  const isNewRegistration = !plannedExpense && !editingExpense

  const {
    arePresetsAvailable,
    isSavingPreset,
    deletingPresetId,
    setSelectedPresetId,
    visiblePresets,
    selectedPreset,
    handleDeletePreset,
    handleSavePreset,
  } = useExpensePresets({
    open,
    userId,
    isNewRegistration,
    setPresetMessage,
    title,
    category,
    gameId,
    originalPrice,
    paymentMethod,
    paymentPlatform,
    deductAsset,
  })

  const applyPreset = (preset: ExpensePreset) => {
    setPresetMessage(null)
    setError(null)
    const price = String(preset.original_price)
    setTitle(preset.title)
    setCategory(preset.category)
    if (preset.category === "게임") {
      if (preset.game_id) setGameId(preset.game_id)
      setPaymentPlatform(preset.point_platform ?? "OTHER")
    } else {
      setGameId("")
      setSchedules([])
      setPaymentPlatform("OTHER")
    }
    setOriginalPrice(price)
    setFinalAmountInput(price)
    setDiscountAmount("")
    setCouponPercent("")
    setUsedPoints("")
    setEarnedPointsInput("")
    setIsEarnedPointsManual(false)
    setIsVersionPass(false)
    setStoredPeriod(null)
    setPreferredScheduleId(null)
    setPickupScheduleId("")
    setPaymentMethod(preset.payment_method)
    setDeductAsset(preset.deduct_from_asset)
  }

  useEffect(() => {
    if (!gameId) {
      setSchedules([])
      setPickupSchedules([])
      setLoadedPickupGameId("")
      prevGameIdRef.current = ""
      return
    }
    const isGameChanged = prevGameIdRef.current !== gameId
    let cancelled = false
    void (async () => {
      const { data: officialData, error: officialError } = await supabase
        .from("game_schedules")
        .select("id, game_id, title, schedule_type, start_date, end_date, is_official")
        .eq("game_id", gameId)
        .in("schedule_type", ["VERSION", "PICKUP"])
        .eq("is_official", true)
        .order("start_date")

      let schedules = (officialData ?? []) as ScheduleOption[]
      if (isMissingIsOfficialColumn(officialError)) {
        const legacyResult = await supabase
          .from("game_schedules")
          .select("id, game_id, title, schedule_type, start_date, end_date")
          .eq("game_id", gameId)
          .in("schedule_type", ["VERSION", "PICKUP"])
          .order("start_date")
        schedules = ((legacyResult.data ?? []) as Omit<ScheduleOption, "is_official">[]).map((schedule) => ({
          ...schedule,
          is_official: true,
        }))
      }
      if (!cancelled) {
        const versionSchedules = schedules.filter(
          (schedule) => schedule.schedule_type === "VERSION" && schedule.is_official !== false,
        )
        setSchedules(versionSchedules)
        setPickupSchedules(
          schedules.filter((schedule) => schedule.schedule_type === "PICKUP" && schedule.is_official !== false),
        )
        setLoadedPickupGameId(gameId)
        if (isGameChanged && !isEditMode && !isPlannedPayment && paymentDate) {
          const matched = [...versionSchedules].reverse().find(
            (s) => s.start_date <= paymentDate && paymentDate <= s.end_date
          )
          if (matched) {
            const game = games.find((item) => item.id === gameId)
            if (game && !titleRef.current.trim()) setTitle(`${game.name} ${matched.title}`)
          }
        }
        prevGameIdRef.current = gameId
      }
    })()
    return () => {
      cancelled = true
    }
  }, [gameId, paymentDate, games, isEditMode, isPlannedPayment])

  // R178: an edit that leaves the date and game alone keeps the stored link, even when the version has moved away from
  // the date. Dropping it would let the subscription generator plan the same version a second time.
  const keptScheduleId =
    editingExpense?.schedule_id && gameId === editingExpense.game_id && paymentDate === editingExpense.target_date
      ? editingExpense.schedule_id
      : null

  const matchingVersion = useMemo(() => {
    if (keptScheduleId) return schedules.find((s) => s.id === keptScheduleId) ?? null
    if (!paymentDate) return null
    const covers = (s: ScheduleOption) => s.start_date <= paymentDate && paymentDate <= s.end_date
    const preferred = preferredScheduleId
      ? schedules.find((s) => s.id === preferredScheduleId && covers(s))
      : undefined
    // 이전 버전 종료일 = 다음 버전 시작일인 경계일에는 start_date 오름차순 목록의 마지막(다음 버전)을 선택함.
    const lastCovering = [...schedules].reverse().find(covers)
    return preferred ?? lastCovering ?? null
  }, [paymentDate, schedules, preferredScheduleId, keptScheduleId])

  const candidatePickups = useMemo(
    () => getCandidatePickupSchedules(pickupSchedules, { gameId, paymentDate, matchingVersion, today: getKstToday() }),
    [pickupSchedules, gameId, paymentDate, matchingVersion],
  )

  // K3: once the user moves the date, a selection outside the new candidates is cleared. On entry (date untouched)
  // a restored link stays selectable even if the schedule moved, so it is not lost silently.
  useEffect(() => {
    if (!isPickupDateTouched || !pickupScheduleId || loadedPickupGameId !== gameId) return
    if (!candidatePickups.some((pickup) => pickup.id === pickupScheduleId)) setPickupScheduleId("")
  }, [isPickupDateTouched, pickupScheduleId, loadedPickupGameId, gameId, candidatePickups])

  // A period taken from a pickup goes away with that pickup; its end date would otherwise budget the plan in the wrong
  // month. A stored row may carry another period (e.g. its version's), so there the dates must match the pickup's.
  const periodPickupId = storedPeriod?.pickup_schedule_id
  const isPeriodOutdated =
    Boolean(periodPickupId) &&
    periodPickupId !== pickupScheduleId &&
    (!editingExpense ||
      pickupSchedules.some(
        (pickup) =>
          pickup.id === periodPickupId &&
          pickup.start_date === storedPeriod?.start_date &&
          pickup.end_date === storedPeriod?.end_date,
      ))
  const keptPeriod = isPeriodOutdated ? null : storedPeriod

  const updateCalculatedFinal = (orig: number, disc: number, pts: number) => {
    const effectiveDisc = disc > 0 ? disc : pts
    const calculated = Math.max(0, orig - effectiveDisc)
    setFinalAmountInput(String(calculated))
  }

  const handlePriceChange = (val: string) => {
    setOriginalPrice(val)
    const pct = Number(couponPercent)
    const priceNum = toAmount(val)
    let discNum = toAmount(discountAmount)
    if (!isNaN(pct) && pct > 0 && priceNum > 0) {
      discNum = Math.floor((priceNum * pct) / 100)
      setDiscountAmount(String(discNum))
    }
    updateCalculatedFinal(priceNum, discNum, toAmount(usedPoints))
  }

  const handleCouponChange = (val: string) => {
    setCouponPercent(val)
    const pct = Number(val)
    const priceNum = toAmount(originalPrice)
    let discNum = 0
    if (!isNaN(pct) && pct > 0 && priceNum > 0) {
      discNum = Math.floor((priceNum * pct) / 100)
      setDiscountAmount(String(discNum))
    } else if (val === "") {
      setDiscountAmount("")
    }
    updateCalculatedFinal(priceNum, discNum, toAmount(usedPoints))
  }

  const handleDiscountChange = (val: string) => {
    setDiscountAmount(val)
    setCouponPercent("")
    updateCalculatedFinal(toAmount(originalPrice), toAmount(val), toAmount(usedPoints))
  }

  const handleUsedPointsChange = (val: string) => {
    setUsedPoints(val)
    updateCalculatedFinal(toAmount(originalPrice), toAmount(discountAmount), toAmount(val))
  }

  const handleFinalAmountChange = (val: string) => {
    setFinalAmountInput(val)
    const targetFinal = toAmount(val)
    const orig = toAmount(originalPrice)
    if (orig >= targetFinal) {
      setDiscountAmount(String(orig - targetFinal))
      setCouponPercent("")
    } else {
      setOriginalPrice(String(targetFinal))
      setDiscountAmount("0")
      setCouponPercent("")
    }
  }

  const activePointPlatform =
    paymentPlatform === "GOOGLE_PLAY" || paymentPlatform === "GALAXY_STORE"
      ? paymentPlatform
      : null

  const input = useMemo(() => {
    const orig = toAmount(originalPrice)
    const uiDiscount = toAmount(discountAmount)
    const uPoints = toAmount(usedPoints)
    const effectiveDiscount = uiDiscount > 0 ? uiDiscount : uPoints

    if (uPoints > 0) {
      return {
        originalPrice: orig,
        discountAmount: 0,
        pointDiscountAmount: effectiveDiscount,
        usedPoints: uPoints,
        paymentMethod,
        paymentPlatform,
        pointPlatform: activePointPlatform,
        paymentDate,
      }
    }

    return {
      originalPrice: orig,
      discountAmount: uiDiscount,
      pointDiscountAmount: 0,
      usedPoints: 0,
      paymentMethod,
      paymentPlatform,
      // 포인트를 사용하지 않아도 스토어 결제라면 적립 대상 플랫폼을 RPC에 전달해야 적립이 누락되지 않는다.
      pointPlatform: activePointPlatform,
      paymentDate,
    }
  }, [discountAmount, originalPrice, paymentDate, paymentMethod, paymentPlatform, activePointPlatform, usedPoints])

  const finalAmount = calculateFinalAmount(input)
  const pointWallet = wallets.find((wallet) => wallet.platform === activePointPlatform)
  const earnWallet = wallets.find((wallet) => wallet.platform === paymentPlatform)
  const baseEarnRate = earnWallet?.earn_rate ?? 0

  const storeEventConfig = useMemo<StoreEventConfig>(() => ({
    isGoogleBoost: isGoogleBoostEnabled,
    googleMultiplier: Number(googleBoostMultiplier) || 1,
    isGalaxyPayback: isGalaxyPaybackEnabled,
    galaxyPaybackRate: Number(galaxyPaybackRate) || 0,
  }), [isGoogleBoostEnabled, googleBoostMultiplier, isGalaxyPaybackEnabled, galaxyPaybackRate])

  const storeEventResult = useMemo(() => {
    return calculateStoreEventEarn(finalAmount, baseEarnRate, paymentPlatform, storeEventConfig)
  }, [finalAmount, baseEarnRate, paymentPlatform, storeEventConfig])

  useEffect(() => {
    if (!isEarnedPointsManual) {
      setEarnedPointsInput(storeEventResult.earnedPoints > 0 ? String(storeEventResult.earnedPoints) : "")
    }
  }, [storeEventResult.earnedPoints, isEarnedPointsManual])

  const isGameCategory = category === "게임"

  const naverWallet = wallets.find((wallet) => wallet.platform === "NAVER_PAY")
  const naverBalance = naverWallet?.current_balance ?? 0

  const naverCalc = useMemo(() => {
    if (paymentMethod !== "NAVER_PAY" || finalAmount <= 0) return null
    try {
      const result = calculateNaverPayPayment({
        paymentAmount: finalAmount,
        naverPayBalance: naverBalance,
        totalAssetBalance: totalAsset,
      })
      return {
        shortage: result.shortageAmount,
        rechargeAmount: result.rechargeAmount,
        isRechargeNeeded: result.needsRecharge,
        finalBalance: result.finalNaverPayBalance,
        assetDeduction: result.rechargeAmount,
      }
    } catch {
      const shortage = Math.max(0, finalAmount - naverBalance)
      const rechargeAmount = shortage > 0 ? Math.ceil(shortage / 10000) * 10000 : 0
      return {
        shortage,
        rechargeAmount,
        isRechargeNeeded: shortage > 0,
        finalBalance: shortage > 0 ? naverBalance + rechargeAmount - finalAmount : naverBalance - finalAmount,
        assetDeduction: rechargeAmount,
      }
    }
  }, [paymentMethod, finalAmount, naverBalance, totalAsset])

  const payButtonLabel = useMemo(() => {
    if (isSubmitting) return "처리 중..."
    if (paymentMethod === "NAVER_PAY" && naverCalc?.isRechargeNeeded) return "충전 후 결제"
    return "결제 확정"
  }, [isSubmitting, paymentMethod, naverCalc])

  const isPayDisabled = isSubmitting || !isOnline

  const handleSubmit = async (
    event: FormEvent | React.MouseEvent,
    actionType: "PAY" | "PLAN" | "EDIT_PLAN" = isEditMode ? "EDIT_PLAN" : "PAY",
  ) => {
    event.preventDefault()
    if (!user) return
    if (isOffline()) return setError(OFFLINE_WRITE_MESSAGE)
    setError(null)

    if (actionType === "PAY") {
      const validation = validatePayment(input, getKstToday(), input.usedPoints > 0 ? (pointWallet?.current_balance ?? 0) : null)
      if (validation) return setError(validation)
      const earnedValidation = validateEarnedPoints(toAmount(earnedPointsInput), finalAmount, input.pointPlatform)
      if (earnedValidation) return setError(earnedValidation)
    }
    // Planned expenses are stored at list price; discounts and points are entered only when the payment is confirmed.
    if (actionType === "PLAN" && (toAmount(discountAmount) !== 0 || toAmount(usedPoints) !== 0 || couponPercent.trim() !== "")) {
      return setError("예정 지출에는 할인·쿠폰·포인트를 저장하지 않습니다. 할인은 결제 확정 때 입력해 주세요.")
    }
    if (!isPlannedPayment && !title.trim()) return setError("항목명을 입력해 주세요.")

    setIsSubmitting(true)
    const effectiveDeductAsset = paymentMethod === "NAVER_PAY" ? false : deductAsset
    try {
      const scheduleId = isGameCategory ? (keptScheduleId ?? matchingVersion?.id ?? null) : null
      // 예정 지출 수정·결제 시 사용자가 남긴 기존 메모를 보존하고 이벤트 태그만 병합 (R136: 구 [PICKUPS:...] 태그는 제거)
      const existingMemo = stripLegacyPickupTags(editingExpense?.memo ?? plannedExpense?.memo ?? null)
      const finalMemo = mergeEventMemo(existingMemo, storeEventResult.eventTag)
      // R136 K3: a version pass or a non-game expense never links a pickup.
      const effectivePickupId = isGameCategory && gameId && !isVersionPass ? (pickupScheduleId || null) : null

      let effectiveStartDate = input.paymentDate
      let effectiveEndDate = input.paymentDate
      let effectiveTargetDate = input.paymentDate

      if (isVersionPass && matchingVersion) {
        effectiveStartDate = matchingVersion.start_date
        effectiveEndDate = matchingVersion.end_date
        effectiveTargetDate = matchingVersion.end_date
      } else if (isVersionPass && keptScheduleId && editingExpense?.start_date && editingExpense.end_date) {
        // R178: the linked version is not loaded (yet), so keep the stored pass period instead of collapsing it to one day.
        effectiveStartDate = editingExpense.start_date
        effectiveEndDate = editingExpense.end_date
      } else if (keptPeriod && isGameCategory && input.paymentDate === keptPeriod.target_date) {
        // Keep the prefilled/stored non-pass period while the user has not moved the date.
        effectiveStartDate = keptPeriod.start_date
        effectiveEndDate = keptPeriod.end_date
      }

      if (actionType === "EDIT_PLAN") {
        if (!editingExpense) return

        const { error: updateError } = await supabase
          .from("expenses")
          .update({
            title: title.trim(),
            category,
            target_date: effectiveTargetDate,
            start_date: effectiveStartDate,
            end_date: effectiveEndDate,
            original_price: input.originalPrice,
            final_amount: input.originalPrice,
            payment_method: paymentMethod,
            point_platform: activePointPlatform,
            deduct_from_asset: effectiveDeductAsset,
            game_id: isGameCategory && gameId ? gameId : null,
            schedule_id: scheduleId,
            pickup_schedule_id: effectivePickupId,
            memo: finalMemo,
          })
          .eq("id", editingExpense.id)

        if (updateError) throw new Error("UPDATE_FAILED")
        onCompleted?.()
        onOpenChange(false)
        return
      }

      let expenseId = plannedExpense?.id ?? pendingExpenseId.current
      const isExistingRow = Boolean(expenseId)
      if (!expenseId) {
        const { data, error: insertError } = await supabase
          .from("expenses")
          .insert({
            user_id: user.id,
            game_id: isGameCategory && gameId ? gameId : null,
            schedule_id: scheduleId,
            pickup_schedule_id: effectivePickupId,
            title: title.trim(),
            category,
            status: "PLANNED",
            target_date: effectiveTargetDate,
            start_date: effectiveStartDate,
            end_date: effectiveEndDate,
            original_price: input.originalPrice,
            final_amount: input.originalPrice,
            payment_method: paymentMethod,
            point_platform: activePointPlatform,
            deduct_from_asset: effectiveDeductAsset,
            memo: finalMemo,
          })
          .select("id")
          .single()
        if (insertError || !data) throw new Error("INSERT_FAILED")
        expenseId = data.id as string
        pendingExpenseId.current = expenseId
        pendingPickupIdRef.current = effectivePickupId
      }

      if (actionType === "PAY") {
        // R136 K4: clients may update only PLANNED rows (RLS), so a changed pickup link is written before the
        // payment RPC confirms the row. A planned row opened without its game (no pickup field shown) is left as is.
        const storedPickupId = plannedExpense ? (plannedExpense.pickup_schedule_id ?? null) : pendingPickupIdRef.current
        const canSyncPickup = plannedExpense ? Boolean(gameId) : true
        if (isExistingRow && canSyncPickup && effectivePickupId !== storedPickupId) {
          const { error: pickupError } = await supabase
            .from("expenses")
            .update({ pickup_schedule_id: effectivePickupId })
            .eq("id", expenseId)
          if (pickupError) {
            setError("연결할 픽업을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")
            return
          }
          if (!plannedExpense) pendingPickupIdRef.current = effectivePickupId
        }

        const customEarnedPoints = toAmount(earnedPointsInput)
        const finalMemo = mergeEventMemo(existingMemo, storeEventResult.eventTag)

        const { error: rpcError } = await supabase.rpc("process_expense_payment", {
          p_expense_id: expenseId,
          p_original_price: input.originalPrice,
          p_discount_amount: input.discountAmount,
          p_point_discount_amount: input.pointDiscountAmount,
          p_used_points: input.usedPoints,
          p_point_platform: input.pointPlatform,
          p_payment_method: paymentMethod,
          p_deduct_asset: effectiveDeductAsset,
          p_payment_date: input.paymentDate,
          p_custom_earned_points: customEarnedPoints,
          p_memo: finalMemo,
        })
        if (rpcError) {
          setError(`${mapPaymentError(rpcError.message, "결제를 처리하지 못했습니다.")} 입력한 내용은 예정 지출로 저장되어 다시 시도할 수 있습니다.`)
          return
        }

        // 누적 충전형 구독 상품의 경우 결제 후 다음 회차 예정일 자동 연장 생성
        const targetTemplateId = plannedExpense?.template_id
        if (targetTemplateId && user?.id) {
          await createNextIntervalSubscriptionExpense({
            templateId: targetTemplateId,
            originalTargetDate: plannedExpense.target_date,
            paymentDate: input.paymentDate,
          }).catch((err) => {
            console.warn("누적 충전형 다음 회차 자동 생성 실패 (비차단):", err)
          })
        }
      }
      pendingExpenseId.current = null
      onCompleted?.()
      onOpenChange(false)
    } catch {
      setError(actionType === "EDIT_PLAN" ? "예정 지출을 수정하지 못했습니다. 잠시 후 다시 시도해 주세요." : "지출을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const keptPickup =
    pickupScheduleId && !candidatePickups.some((pickup) => pickup.id === pickupScheduleId)
      ? (pickupSchedules.find((pickup) => pickup.id === pickupScheduleId) ?? null)
      : null

  const loadedCycle = templateId && templateCycle?.templateId === templateId ? templateCycle : null
  const isPassPayment = isVersionPass || loadedCycle?.cycleType === "VERSION_PASS"
  const isPickupLocked = isPassPayment || Boolean(templateId && !loadedCycle?.cycleType)

  const pickupSelect = (
    <div>
      <label htmlFor="expense-pickup" className={labelClassName}>연결된 픽업 일정</label>
      <CustomSelect
        id="expense-pickup"
        value={isPassPayment ? "" : pickupScheduleId}
        disabled={isPickupLocked}
        className={isPickupLocked ? "opacity-60 cursor-not-allowed" : undefined}
        onChange={(event) => setPickupScheduleId(event.target.value)}
      >
        <option value="">선택 안 함 (일반 과금/패키지)</option>
        {candidatePickups.map((pickup) => (
          <option key={pickup.id} value={pickup.id}>{`${pickup.title} (${pickup.start_date} ~ ${pickup.end_date})`}</option>
        ))}
        {pickupScheduleId && !candidatePickups.some((pickup) => pickup.id === pickupScheduleId) && (
          <option value={pickupScheduleId}>
            {keptPickup ? `${keptPickup.title} (${keptPickup.start_date} ~ ${keptPickup.end_date})` : "기존에 연결된 픽업 일정"}
          </option>
        )}
      </CustomSelect>
      {isPassPayment && (
        <p className="mt-1 text-[11px] text-content-secondary">버전 패스는 픽업 일정에 연결하지 않습니다.</p>
      )}
      {!isPassPayment && loadedCycle && !loadedCycle.cycleType && (
        <p className="mt-1 text-[11px] text-content-secondary">구독 종류를 확인하지 못해 픽업을 바꿀 수 없습니다.</p>
      )}
    </div>
  )

  // R184: one-tap buttons for the pickups running on the payment date. They only change pickupScheduleId.
  const pickupField = isGameCategory && gameId ? (
    isPickupLocked ? (
      pickupSelect
    ) : (
      <BetaFeatureGate feature="pickup-forecast" fallback={pickupSelect}>
        <PickupQuickSelect
          key={gameId}
          candidates={candidatePickups}
          date={paymentDate}
          value={pickupScheduleId}
          onChange={setPickupScheduleId}
        >
          {pickupSelect}
        </PickupQuickSelect>
      </BetaFeatureGate>
    )
  ) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-line bg-surface text-content p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{isEditMode ? "예정 지출 수정" : isPlannedPayment ? "예정 지출 결제" : "지출 등록 및 결제"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "예정된 지출의 정보를 수정합니다." : "결제 금액과 포인트는 서버에서 다시 검증하여 한 번에 반영됩니다."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
          {isNewRegistration && arePresetsAvailable && userId && (
            <ExpensePresetSection
              isOnline={isOnline}
              presetMessage={presetMessage}
              isSavingPreset={isSavingPreset}
              deletingPresetId={deletingPresetId}
              setSelectedPresetId={setSelectedPresetId}
              visiblePresets={visiblePresets}
              selectedPreset={selectedPreset}
              handleDeletePreset={handleDeletePreset}
              handleSavePreset={handleSavePreset}
              applyPreset={applyPreset}
            />
          )}

          {!isPlannedPayment && (
            <>
              <div>
                <label htmlFor="expense-category" className={labelClassName}>카테고리</label>
                <CustomSelect
                  id="expense-category"
                  value={category}
                  onChange={(event) => {
                    const newCat = event.target.value as (typeof CATEGORIES)[number]
                    setCategory(newCat)
                    if (newCat !== "게임") {
                      setGameId("")
                      setPickupScheduleId("")
                      setSchedules([])
                      setPaymentPlatform("OTHER")
                      setUsedPoints("")
                      updateCalculatedFinal(toAmount(originalPrice), toAmount(discountAmount), 0)
                    } else {
                      setPaymentPlatform("GOOGLE_PLAY")
                    }
                  }}
                >
                  {CATEGORIES.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </CustomSelect>
              </div>

              {isGameCategory && (
                <ExpenseGameFields
                  games={games}
                  gameId={gameId}
                  setGameId={setGameId}
                  isVersionPass={isVersionPass}
                  setIsVersionPass={setIsVersionPass}
                  setPickupScheduleId={setPickupScheduleId}
                  keptScheduleId={keptScheduleId}
                  matchingVersion={matchingVersion}
                  pickupField={pickupField}
                />
              )}

              <div>
                <label htmlFor="expense-title" className={labelClassName}>항목명</label>
                <Input id="expense-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={150} className={inputClassName} />
              </div>
            </>
          )}

          {isPlannedPayment && <p className="text-sm font-semibold">{plannedExpense?.title}</p>}
          {isPlannedPayment && pickupField}

          <ExpenseAmountFields
            originalPrice={originalPrice}
            discountAmount={discountAmount}
            couponPercent={couponPercent}
            usedPoints={usedPoints}
            paymentPlatform={paymentPlatform}
            finalAmountInput={finalAmountInput}
            isEditMode={isEditMode}
            handlePriceChange={handlePriceChange}
            handleCouponChange={handleCouponChange}
            handleDiscountChange={handleDiscountChange}
            handleUsedPointsChange={handleUsedPointsChange}
            handleFinalAmountChange={handleFinalAmountChange}
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="expense-platform" className={labelClassName}>결제 플랫폼</label>
              <CustomSelect
                id="expense-platform"
                value={paymentPlatform}
                onChange={(event) => {
                  const nextPlatform = event.target.value as PaymentPlatform
                  setPaymentPlatform(nextPlatform)
                  if (nextPlatform === "OTHER") {
                    setUsedPoints("")
                    updateCalculatedFinal(toAmount(originalPrice), toAmount(discountAmount), 0)
                  }
                }}
              >
                {(Object.keys(PLATFORM_LABELS) as PaymentPlatform[]).map((p) => (
                  <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
                ))}
              </CustomSelect>
            </div>
            <div>
              <label htmlFor="expense-method" className={labelClassName}>결제수단</label>
              <CustomSelect
                id="expense-method"
                value={paymentMethod}
                onChange={(event) => {
                  const nextMethod = event.target.value as PaymentMethod
                  setPaymentMethod(nextMethod)
                }}
              >
                {AVAILABLE_PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>{METHOD_LABELS[method]}</option>
                ))}
              </CustomSelect>
            </div>
          </div>

          <div>
            <label htmlFor="expense-date" className={labelClassName}>
              {isPlannedPayment
                ? "결제일"
                : isVersionPass
                ? "결제 예정일 (마감일: 버전 종료일)"
                : isEditMode
                ? "지출 예정일"
                : "결제일 / 예정일"}
            </label>
            <DatePicker
              id="expense-date"
              value={paymentDate}
              min={isPlannedPayment ? getKstToday() : undefined}
              onChange={(event) => {
                setPaymentDate(event.target.value)
                setIsPickupDateTouched(true)
              }}
              inputClassName={inputClassName}
            />
          </div>

          {/* 스토어 포인트 적립 및 이벤트 부스트/페이백 설정 */}
          {paymentPlatform !== "OTHER" && (
            <ExpenseStoreEventSection
              paymentPlatform={paymentPlatform}
              isGoogleBoostEnabled={isGoogleBoostEnabled}
              setIsGoogleBoostEnabled={setIsGoogleBoostEnabled}
              googleBoostMultiplier={googleBoostMultiplier}
              setGoogleBoostMultiplier={setGoogleBoostMultiplier}
              isGalaxyPaybackEnabled={isGalaxyPaybackEnabled}
              setIsGalaxyPaybackEnabled={setIsGalaxyPaybackEnabled}
              galaxyPaybackRate={galaxyPaybackRate}
              setGalaxyPaybackRate={setGalaxyPaybackRate}
              earnedPointsInput={earnedPointsInput}
              setEarnedPointsInput={setEarnedPointsInput}
              isEarnedPointsManual={isEarnedPointsManual}
              setIsEarnedPointsManual={setIsEarnedPointsManual}
              baseEarnRate={baseEarnRate}
              storeEventResult={storeEventResult}
            />
          )}

          {input.usedPoints > 0 && (
            <div>
              <label htmlFor="expense-point-platform" className={labelClassName}>포인트 사용 지갑</label>
              <CustomSelect
                id="expense-point-platform"
                className="opacity-60 cursor-not-allowed"
                value={activePointPlatform ?? "GOOGLE_PLAY"}
                disabled
              >
                <option value="GOOGLE_PLAY">Google Play</option>
                <option value="GALAXY_STORE">Galaxy Store</option>
              </CustomSelect>
            </div>
          )}

          {paymentMethod === "NAVER_PAY" && (
            <ExpenseNaverPayPreview totalAsset={totalAsset} finalAmount={finalAmount} naverBalance={naverBalance} naverCalc={naverCalc} />
          )}

          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={paymentMethod === "NAVER_PAY" ? false : deductAsset}
              disabled={paymentMethod === "NAVER_PAY"}
              onChange={(event) => setDeductAsset(event.target.checked)}
            />
            <span>
              총 자산에서 차감
              {paymentMethod === "NAVER_PAY" && (
                <span className="text-xs text-content-secondary ml-1.5">(네이버페이는 부족 시 충전액만 차감)</span>
              )}
            </span>
          </label>

          <div className="rounded border border-line bg-surface-2 p-3 text-sm text-content" aria-live="polite">
            <p>{`실결제액: ${finalAmount.toLocaleString()} 원`}</p>
            {pointWallet && input.usedPoints > 0 && (
              <p className="text-xs text-content-secondary">{`포인트 잔액: ${pointWallet.current_balance.toLocaleString()} P`}</p>
            )}
            {paymentMethod === "NAVER_PAY" && (
              <p className="text-xs text-success">{`네이버페이 머니 잔액: ${naverBalance.toLocaleString()} 원`}</p>
            )}
            {paymentPlatform !== "OTHER" && toAmount(earnedPointsInput) > 0 && (
              <p className="text-xs text-primary font-medium">
                {`${PLATFORM_LABELS[paymentPlatform]} 예상 적립: ${toAmount(earnedPointsInput).toLocaleString()} P`}
                {storeEventResult.eventTag && ` ${storeEventResult.eventTag}`}
                {isEarnedPointsManual && " (수동 수정됨)"}
              </p>
            )}
          </div>

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}

          {isEditMode ? (
            <Button
              type="button"
              disabled={isSubmitting || !isOnline}
              className="w-full bg-primary hover:bg-primary-hover text-primary-foreground"
              onClick={(e) => void handleSubmit(e, "EDIT_PLAN")}
            >
              {isSubmitting ? "수정 중..." : "예정 지출 수정 완료"}
            </Button>
          ) : isPlannedPayment ? (
            <Button type="button" disabled={isPayDisabled} className="w-full" onClick={(e) => void handleSubmit(e, "PAY")}>
              {payButtonLabel}
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={isSubmitting || !isOnline} className="flex-1" onClick={(e) => void handleSubmit(e, "PLAN")}>
                예정 지출로 등록
              </Button>
              <Button type="button" disabled={isPayDisabled} className="flex-1" onClick={(e) => void handleSubmit(e, "PAY")}>
                {payButtonLabel}
              </Button>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
