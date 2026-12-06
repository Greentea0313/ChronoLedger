"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CustomSelect } from "@/components/ui/custom-select"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { useOnlineStatus } from "@/lib/use-online-status"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import { mapPaymentError } from "@/lib/payment-calculations"
import { insertTabOnKeyDown } from "@/lib/textarea-tab"
import {
  getCandidatePickupSchedules,
  stripLegacyPickupTags,
  type PickupScheduleLike,
} from "@/lib/pickup-expense-utils"

interface GameOption {
  id: string
  name: string
}

interface GameScheduleRow extends PickupScheduleLike {
  schedule_type: string
}

const MISSING_R137_RPC_MESSAGE = "DB 업데이트(R137) 적용 후 게임·픽업 연결을 수정할 수 있습니다."

function isMissingR137SignatureError(error: { code?: string | null; message?: string | null }): boolean {
  if (error.code === "42883" || error.code === "PGRST202") return true
  const msg = (error.message ?? "").toLowerCase()
  return (
    msg.includes("update_confirmed_expense_metadata") &&
    (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find"))
  )
}

export interface ExpenseDetail {
  id: string
  title: string
  category?: string
  status: "PLANNED" | "CONFIRMED" | "CANCELLED"
  target_date: string
  original_price?: number
  discount_amount?: number
  point_discount_amount?: number
  used_points?: number
  earned_points?: number
  final_amount: number
  payment_method?: string
  point_platform?: string | null
  deduct_from_asset?: boolean
  game_id?: string | null
  pickup_schedule_id?: string | null
  gameName?: string | null
  /** R136: title of the linked PICKUP schedule, when known. */
  pickupTitle?: string | null
  memo?: string | null
  template_id?: string | null
  auto_confirmed_at?: string | null
}

interface ExpenseDetailModalProps {
  expense: ExpenseDetail | null
  onOpenChange: (open: boolean) => void
  onRefunded?: () => void
  onUpdated?: () => void
}

const CATEGORIES = ["게임", "정기 구독", "식비", "교통", "생활", "기타"] as const
const STATUS_LABELS = { PLANNED: "예정", CONFIRMED: "결제 완료", CANCELLED: "취소됨" }
const METHOD_LABELS: Record<string, string> = {
  WALLET: "내 지갑",
  NAVER_PAY: "네이버페이",
  GOOGLE_PLAY: "내 지갑 (구 Google Play)",
  GALAXY_STORE: "내 지갑 (구 Galaxy Store)",
}
const PLATFORM_LABELS: Record<string, string> = {
  GOOGLE_PLAY: "Google Play",
  GALAXY_STORE: "Galaxy Store",
}

function won(value: number | undefined): string {
  return `${(value ?? 0).toLocaleString()} 원`
}

export function ExpenseDetailModal({ expense, onOpenChange, onRefunded, onUpdated }: ExpenseDetailModalProps) {
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const [isConfirming, setIsConfirming] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState("")
  const [editCategory, setEditCategory] = useState("기타")
  const [editDate, setEditDate] = useState("")
  const [editMemo, setEditMemo] = useState("")
  const [editGameId, setEditGameId] = useState("")
  const [editPickupId, setEditPickupId] = useState("")
  const [gameOptions, setGameOptions] = useState<GameOption[]>([])
  const [gameSchedules, setGameSchedules] = useState<GameScheduleRow[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isTemplateLinked = Boolean(expense?.template_id)

  useEffect(() => {
    if (expense) {
      setEditTitle(expense.title || "")
      setEditCategory(expense.category || "기타")
      setEditDate(expense.target_date || "")
      setEditMemo(stripLegacyPickupTags(expense.memo) ?? "")
      setEditGameId(expense.game_id ?? "")
      setEditPickupId(expense.pickup_schedule_id ?? "")
      setGameSchedules([])
      setIsEditing(false)
      setIsConfirming(false)
      setError(null)
    }
  }, [expense])

  useEffect(() => {
    if (!isEditing || editCategory !== "게임" || typeof supabase.from !== "function") return
    let active = true

    const loadGames = async () => {
      const merged = new Map<string, string>()
      if (user?.id) {
        const { data } = await supabase
          .from("user_games")
          .select("game_id, games(id, name)")
          .eq("user_id", user.id)
        for (const row of (data ?? []) as Array<{ game_id: string; games?: { id: string; name: string } | null }>) {
          if (row.games?.id && row.games.name) {
            merged.set(row.games.id, row.games.name)
          }
        }
      }

      if (expense?.game_id && !merged.has(expense.game_id)) {
        if (expense.gameName) {
          merged.set(expense.game_id, expense.gameName)
        } else {
          const { data: fallbackGame } = await supabase
            .from("games")
            .select("id, name")
            .eq("id", expense.game_id)
            .maybeSingle()
          if (fallbackGame?.id && fallbackGame.name) {
            merged.set(fallbackGame.id, fallbackGame.name)
          }
        }
      }

      if (!active) return
      const sorted = Array.from(merged.entries())
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "ko"))
      setGameOptions(sorted)
    }

    void loadGames()
    return () => {
      active = false
    }
  }, [isEditing, editCategory, user?.id, expense?.game_id, expense?.gameName])

  useEffect(() => {
    if (!isEditing || editCategory !== "게임" || !editGameId || typeof supabase.from !== "function") {
      setGameSchedules([])
      return
    }
    let active = true

    const loadSchedules = async () => {
      const { data } = await supabase
        .from("game_schedules")
        .select("id, game_id, title, schedule_type, start_date, end_date")
        .eq("game_id", editGameId)
        .in("schedule_type", ["VERSION", "PICKUP"])
      if (!active) return
      setGameSchedules((data ?? []) as GameScheduleRow[])
    }

    void loadSchedules()
    return () => {
      active = false
    }
  }, [isEditing, editCategory, editGameId])

  const matchingVersion = useMemo(() => {
    if (!editGameId || !editDate) return null
    const versions = gameSchedules
      .filter((s) => s.game_id === editGameId && s.schedule_type === "VERSION" && s.start_date <= editDate && editDate <= s.end_date)
      .sort((a, b) => (a.start_date > b.start_date ? -1 : a.start_date < b.start_date ? 1 : a.id.localeCompare(b.id)))
    return versions[0] ?? null
  }, [gameSchedules, editGameId, editDate])

  // R137 U2: omit `today` so ended pickups in the payment date's version remain selectable,
  // while excluding pickups that had already ended before the payment date itself.
  const candidatePickups = useMemo(
    () =>
      getCandidatePickupSchedules(gameSchedules, {
        gameId: editGameId,
        paymentDate: editDate,
        matchingVersion,
      }).filter((p) => !editDate || p.end_date >= editDate),
    [gameSchedules, editGameId, editDate, matchingVersion],
  )

  const pickupOptions = useMemo(() => {
    if (!expense?.pickup_schedule_id || !editPickupId) return candidatePickups
    if (editPickupId !== expense.pickup_schedule_id) return candidatePickups
    if (candidatePickups.some((p) => p.id === editPickupId)) return candidatePickups
    const isInitialUnchanged =
      editGameId === (expense.game_id ?? "") && editDate === (expense.target_date || "")
    if (!isInitialUnchanged) return candidatePickups
    return [
      ...candidatePickups,
      {
        id: expense.pickup_schedule_id,
        game_id: editGameId,
        title: expense.pickupTitle || "연결된 픽업",
        schedule_type: "PICKUP",
        start_date: editDate,
        end_date: editDate,
      },
    ]
  }, [candidatePickups, editPickupId, editGameId, editDate, expense])

  useEffect(() => {
    if (!isEditing || !editPickupId || !expense) return
    const isDateChanged = editDate !== (expense.target_date || "")
    const isGameChanged = editGameId !== (expense.game_id ?? "")
    if (!isDateChanged && !isGameChanged) return
    if (gameSchedules.length === 0) return
    if (!candidatePickups.some((p) => p.id === editPickupId)) {
      setEditPickupId("")
    }
  }, [isEditing, editPickupId, editDate, editGameId, gameSchedules, candidatePickups, expense])

  const close = (open: boolean) => {
    if (!open) {
      setIsConfirming(false)
      setIsEditing(false)
      setError(null)
    }
    onOpenChange(open)
  }

  const startEdit = () => {
    if (!expense) return
    setEditTitle(expense.title || "")
    setEditCategory(expense.category || "기타")
    setEditDate(expense.target_date || "")
    setEditMemo(stripLegacyPickupTags(expense.memo) ?? "")
    setEditGameId(expense.game_id ?? "")
    setEditPickupId(expense.pickup_schedule_id ?? "")
    setIsEditing(true)
    setIsConfirming(false)
    setError(null)
  }

  const saveEdit = async () => {
    if (!expense) return
    if (isOffline()) {
      setError(OFFLINE_WRITE_MESSAGE)
      return
    }
    const trimmedTitle = editTitle.trim()
    if (!trimmedTitle) {
      setError("항목명을 입력해 주세요.")
      return
    }
    setIsSaving(true)
    setError(null)

    const trimmedMemo = stripLegacyPickupTags(editMemo.trim())
    const isGameCategory = editCategory === "게임"
    const origGameId = expense.game_id ?? null
    const origPickupId = expense.pickup_schedule_id ?? null
    const isTemplateLinked = Boolean(expense.template_id)
    const nextGameId = isTemplateLinked ? origGameId : (isGameCategory ? (editGameId || null) : null)
    const nextPickupId = isGameCategory && nextGameId ? (editPickupId || null) : null
    const linksChanged = nextGameId !== origGameId || nextPickupId !== origPickupId

    const baseParams = {
      p_expense_id: expense.id,
      p_title: trimmedTitle,
      p_category: editCategory,
      p_memo: trimmedMemo,
      p_target_date: editDate || null,
    }

    let { error: rpcError } = await supabase.rpc("update_confirmed_expense_metadata", {
      ...baseParams,
      p_game_id: nextGameId,
      p_pickup_schedule_id: nextPickupId,
      p_update_links: true,
    })

    if (rpcError && isMissingR137SignatureError(rpcError)) {
      if (linksChanged) {
        setIsSaving(false)
        setError(MISSING_R137_RPC_MESSAGE)
        return
      }
      const fallbackResult = await supabase.rpc("update_confirmed_expense_metadata", baseParams)
      rpcError = fallbackResult.error
    }

    setIsSaving(false)
    if (rpcError) {
      setError(mapPaymentError(rpcError.message, "지출 정보를 수정하지 못했습니다. 잠시 후 다시 시도해 주세요."))
      return
    }

    expense.title = trimmedTitle
    expense.category = editCategory
    expense.memo = trimmedMemo
    if (editDate) expense.target_date = editDate
    expense.game_id = nextGameId
    expense.pickup_schedule_id = nextPickupId
    expense.gameName = nextGameId
      ? (gameOptions.find((g) => g.id === nextGameId)?.name ?? expense.gameName ?? null)
      : null
    expense.pickupTitle = nextPickupId
      ? (pickupOptions.find((p) => p.id === nextPickupId)?.title ?? expense.pickupTitle ?? null)
      : null
    setIsEditing(false)
    onUpdated?.()
  }

  const refund = async () => {
    if (!expense) return
    if (isOffline()) {
      setError(OFFLINE_WRITE_MESSAGE)
      return
    }
    setIsSubmitting(true)
    setError(null)
    const { error: rpcError } = await supabase.rpc("refund_expense_payment", { p_expense_id: expense.id })
    setIsSubmitting(false)
    if (rpcError) {
      setIsConfirming(false)
      setError(mapPaymentError(rpcError.message, "결제를 취소하지 못했습니다. 잠시 후 다시 시도해 주세요."))
      return
    }

    onRefunded?.()
    close(false)
  }

  return (
    <Dialog open={expense !== null} onOpenChange={close}>
      <DialogContent className="border-line bg-surface text-content p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
        {expense && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 flex-wrap">
                <span>{expense.title}</span>
                {expense.auto_confirmed_at && (
                  <span
                    data-testid="auto-confirmed-badge"
                    className="inline-block rounded px-2 py-0.5 text-[11px] font-medium bg-primary/15 text-primary"
                  >
                    자동 확정
                  </span>
                )}
              </DialogTitle>
              <DialogDescription>{`${STATUS_LABELS[expense.status]} · ${expense.target_date}`}</DialogDescription>
            </DialogHeader>

            {isEditing ? (
              <div className="space-y-4 rounded-md border border-line bg-surface-2 p-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-primary">지출 정보 수정</p>
                  <p className="text-[11px] text-content-secondary">
                    회계 무결성을 위해 결제 금액과 결제수단은 변경할 수 없습니다. 금액 변경은 결제 취소 후 재등록해 주세요.
                  </p>
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-expense-title" className="block text-xs text-content-secondary">항목명</label>
                  <Input
                    id="edit-expense-title"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="bg-surface-2 text-content border-line"
                    placeholder="지출 항목명"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-expense-category" className="block text-xs text-content-secondary">카테고리</label>
                  <CustomSelect
                    id="edit-expense-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </CustomSelect>
                </div>
                {editCategory === "게임" && (
                  <>
                    <div className="space-y-1">
                      <label htmlFor="edit-expense-game" className="block text-xs text-content-secondary">게임</label>
                      <CustomSelect
                        id="edit-expense-game"
                        value={editGameId}
                        disabled={isTemplateLinked}
                        onChange={(e) => {
                          setEditGameId(e.target.value)
                          setEditPickupId("")
                        }}
                      >
                        <option value="">게임 선택 안 함</option>
                        {gameOptions.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </CustomSelect>
                      {isTemplateLinked && (
                        <p className="text-[11px] text-content-secondary">
                          정기 구독으로 생성된 지출은 소속 게임을 변경할 수 없습니다.
                        </p>
                      )}
                    </div>
                    {editGameId && (
                      <div className="space-y-1">
                        <label htmlFor="edit-expense-pickup" className="block text-xs text-content-secondary">
                          연결된 픽업 일정
                        </label>
                        <CustomSelect
                          id="edit-expense-pickup"
                          value={editPickupId}
                          onChange={(e) => setEditPickupId(e.target.value)}
                        >
                          <option value="">선택 안 함 (일반 과금/패키지)</option>
                          {pickupOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {`${p.title} (${p.start_date} ~ ${p.end_date})`}
                            </option>
                          ))}
                        </CustomSelect>
                      </div>
                    )}
                  </>
                )}
                <div className="space-y-1">
                  <label htmlFor="edit-expense-date" className="block text-xs text-content-secondary">결제일</label>
                  <DatePicker
                    id="edit-expense-date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    inputClassName="bg-surface-2 text-content border-line"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-expense-memo" className="block text-xs text-content-secondary">메모</label>
                  <textarea
                    id="edit-expense-memo"
                    value={editMemo}
                    onChange={(e) => setEditMemo(e.target.value)}
                    onKeyDown={(e) => insertTabOnKeyDown(e, setEditMemo)}
                    rows={3}
                    className="w-full rounded-md border border-line-control bg-surface-2 p-2.5 text-sm text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    placeholder="메모 입력"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" size="sm" disabled={isSaving} onClick={() => setIsEditing(false)}>
                    취소
                  </Button>
                  <Button type="button" size="sm" disabled={isSaving || !isOnline} onClick={() => void saveEdit()}>
                    {isSaving ? "저장 중..." : "저장"}
                  </Button>
                </div>
              </div>
            ) : (
              <dl className="grid grid-cols-2 gap-1 text-sm">
                {expense.gameName && (<><dt className="text-content-secondary">게임</dt><dd>{expense.gameName}</dd></>)}
                {expense.pickupTitle && (<><dt className="text-content-secondary">연결된 픽업</dt><dd>{expense.pickupTitle}</dd></>)}
                {expense.category && (<><dt className="text-content-secondary">카테고리</dt><dd>{expense.category}</dd></>)}
                {expense.original_price !== undefined && (<><dt className="text-content-secondary">정가</dt><dd>{won(expense.original_price)}</dd></>)}
                {expense.discount_amount !== undefined && (<><dt className="text-content-secondary">할인</dt><dd>{won(expense.discount_amount)}</dd></>)}
                {expense.used_points !== undefined && (<><dt className="text-content-secondary">사용 포인트</dt><dd>{`${expense.used_points.toLocaleString()} P`}</dd></>)}
                {expense.earned_points !== undefined && (<><dt className="text-content-secondary">적립 포인트</dt><dd>{`${expense.earned_points.toLocaleString()} P`}</dd></>)}
                {expense.point_platform && PLATFORM_LABELS[expense.point_platform] && (<><dt className="text-content-secondary">결제 플랫폼</dt><dd>{PLATFORM_LABELS[expense.point_platform]}</dd></>)}
                {expense.payment_method && (<><dt className="text-content-secondary">결제수단</dt><dd>{METHOD_LABELS[expense.payment_method] ?? expense.payment_method}</dd></>)}
                <dt className="text-content-secondary">실결제액</dt>
                <dd>{won(expense.final_amount)}</dd>
                {(() => {
                  const displayMemo = stripLegacyPickupTags(expense.memo)
                  if (!displayMemo) return null
                  return (
                    <>
                      <dt className="text-content-secondary">메모</dt>
                      <dd className="col-span-2 text-xs text-content bg-surface-2 border border-line p-2 rounded mt-1 whitespace-pre-wrap">
                        {displayMemo}
                      </dd>
                    </>
                  )
                })()}
              </dl>
            )}

            {error && <p role="alert" className="text-sm text-danger">{error}</p>}

            {expense.status === "CONFIRMED" && !isEditing && !isConfirming && (
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <Button type="button" variant="outline" size="sm" onClick={startEdit}>
                  정보 수정
                </Button>
                <Button type="button" variant="destructive" size="sm" onClick={() => setIsConfirming(true)}>
                  결제 취소
                </Button>
              </div>
            )}
            {expense.status === "CONFIRMED" && isConfirming && (
              <div className="space-y-2 rounded-md border border-danger/50 p-3 text-sm">
                <p>
                  {expense.payment_method === "NAVER_PAY"
                    ? "결제 금액을 네이버페이 머니 잔액으로 전액 환불합니다. 계속할까요?"
                    : "사용 포인트와 총 자산을 복원하고 적립 포인트를 회수합니다. 계속할까요?"}
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="destructive" disabled={isSubmitting || !isOnline} onClick={() => void refund()}>
                    {isSubmitting ? "처리 중..." : "취소 확정"}
                  </Button>
                  <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => setIsConfirming(false)}>돌아가기</Button>
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

