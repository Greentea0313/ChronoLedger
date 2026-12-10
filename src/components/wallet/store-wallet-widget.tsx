"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CustomSelect } from "@/components/ui/custom-select"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { useOnlineStatus } from "@/lib/use-online-status"
import { OFFLINE_WRITE_MESSAGE, isOffline } from "@/lib/offline-guard"
import {
  GOOGLE_TIER_RATES,
  GALAXY_TIER_RATES,
  GALAXY_TIER_LABELS,
  type GoogleTier,
  type GalaxyTier,
  type PointPlatform,
} from "@/lib/payment-calculations"
import { StoreWalletAdjustHistoryModal } from "@/components/wallet/store-wallet-adjust-history-modal"

interface WalletRow {
  platform: PointPlatform
  current_balance: number
  earn_rate: number
  user_tier: string | null
}

interface StoreWalletWidgetProps {
  onChanged?: () => void
}

type WalletEditMode = "add" | "adjust"

const GOOGLE_TIERS = Object.keys(GOOGLE_TIER_RATES) as GoogleTier[]
const GALAXY_TIERS = Object.keys(GALAXY_TIER_RATES) as GalaxyTier[]

const PLATFORM_META: Record<PointPlatform, { label: string; unit: string }> = {
  GOOGLE_PLAY: { label: "Google Play", unit: "P" },
  GALAXY_STORE: { label: "Galaxy Store", unit: "P" },
  NAVER_PAY: { label: "네이버페이", unit: "원" },
}

const MIGRATION_REQUIRED_MESSAGE =
  "잔액 추가 기능 DB 마이그레이션이 아직 적용되지 않았습니다. 목표 잔액 맞추기 탭을 이용해 주세요."

function isGoogleTier(value: string | null): value is GoogleTier {
  return value !== null && value in GOOGLE_TIER_RATES
}

function isGalaxyTier(value: string | null): value is GalaxyTier {
  return value !== null && value in GALAXY_TIER_RATES
}

function isAddWalletRpcMissingError(error: {
  code?: string | null
  message?: string | null
  details?: string | null
  hint?: string | null
}): boolean {
  if (error.code === "PGRST202" || error.code === "42883") return true
  const combined = [error.message, error.details, error.hint]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ")
    .toLowerCase()
  return combined.includes("add_wallet_balance")
}

export function StoreWalletWidget({ onChanged }: StoreWalletWidgetProps) {
  const { user } = useAuth()
  const [wallets, setWallets] = useState<WalletRow[]>([])
  const isOnline = useOnlineStatus()
  const [isLoading, setIsLoading] = useState(true)
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [googleTier, setGoogleTier] = useState<GoogleTier>("BRONZE")
  const [galaxyTier, setGalaxyTier] = useState<GalaxyTier>("GENERAL")
  const [editMode, setEditMode] = useState<WalletEditMode>("add")
  const [adjustPlatform, setAdjustPlatform] = useState<PointPlatform>("GOOGLE_PLAY")
  const [addAmount, setAddAmount] = useState("")
  const [addMemo, setAddMemo] = useState("")
  const [targetBalance, setTargetBalance] = useState("")
  const [adjustMemo, setAdjustMemo] = useState("")
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    setIsLoading(true)
    const { data, error } = await supabase
      .from("store_wallets")
      .select("platform, current_balance, earn_rate, user_tier")
      .eq("user_id", user.id)
    if (error) {
      setMessage({ kind: "error", text: "지갑 정보를 불러오지 못했습니다." })
    } else {
      const rows = (data ?? []) as WalletRow[]
      setWallets(rows)
      const google = rows.find((row) => row.platform === "GOOGLE_PLAY")
      const galaxy = rows.find((row) => row.platform === "GALAXY_STORE")
      if (google && isGoogleTier(google.user_tier)) setGoogleTier(google.user_tier)
      if (galaxy) {
        if (isGalaxyTier(galaxy.user_tier)) {
          setGalaxyTier(galaxy.user_tier)
        } else if (galaxy.earn_rate >= 2.1) {
          setGalaxyTier("ROYAL_BLUE")
        } else if (galaxy.earn_rate >= 1.1) {
          setGalaxyTier("PRESTIGE")
        } else {
          setGalaxyTier("GENERAL")
        }
      }
    }
    setIsLoading(false)
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  const finish = async (text: string) => {
    setMessage({ kind: "ok", text })
    await load()
    onChanged?.()
  }

  const saveGoogle = async (event: FormEvent) => {
    event.preventDefault()
    if (isOffline()) return setMessage({ kind: "error", text: OFFLINE_WRITE_MESSAGE })
    setIsSaving(true)
    setMessage(null)
    const { error } = await supabase.rpc("update_store_wallet_settings", {
      p_platform: "GOOGLE_PLAY",
      p_tier: googleTier,
      p_earn_rate: GOOGLE_TIER_RATES[googleTier],
    })
    setIsSaving(false)
    if (error) return setMessage({ kind: "error", text: "Google Play 설정을 저장하지 못했습니다." })
    await finish("Google Play 등급을 저장했습니다.")
  }

  const saveGalaxy = async (event: FormEvent) => {
    event.preventDefault()
    if (isOffline()) return setMessage({ kind: "error", text: OFFLINE_WRITE_MESSAGE })
    setIsSaving(true)
    setMessage(null)
    let { error } = await supabase.rpc("update_store_wallet_settings", {
      p_platform: "GALAXY_STORE",
      p_tier: galaxyTier,
      p_earn_rate: GALAXY_TIER_RATES[galaxyTier],
    })
    // 구버전 DB RPC 호환: p_tier가 null이어야만 허용되던 구버전 스키마를 위해 p_tier: null로 폴백 시도
    if (error) {
      const fallback = await supabase.rpc("update_store_wallet_settings", {
        p_platform: "GALAXY_STORE",
        p_tier: null,
        p_earn_rate: GALAXY_TIER_RATES[galaxyTier],
      })
      if (!fallback.error) {
        error = null
      }
    }
    setIsSaving(false)
    if (error) return setMessage({ kind: "error", text: "Galaxy Store 설정을 저장하지 못했습니다." })
    await finish("Galaxy Store 등급을 저장했습니다.")
  }

  const balanceOf = (platform: PointPlatform) =>
    wallets.find((wallet) => wallet.platform === platform)?.current_balance ?? 0

  const selectedMeta = PLATFORM_META[adjustPlatform]
  const currentSelectedBalance = balanceOf(adjustPlatform)
  const trimmedAddAmount = addAmount.trim()
  const parsedAddAmount = trimmedAddAmount === "" ? Number.NaN : Number(trimmedAddAmount)
  const isValidAddAmount =
    trimmedAddAmount !== "" &&
    Number.isSafeInteger(parsedAddAmount) &&
    parsedAddAmount >= 1 &&
    Number.isSafeInteger(currentSelectedBalance + parsedAddAmount)

  const saveAddition = async (event: FormEvent) => {
    event.preventDefault()
    if (isOffline()) return setMessage({ kind: "error", text: OFFLINE_WRITE_MESSAGE })
    if (!isValidAddAmount) {
      return setMessage({ kind: "error", text: "추가할 포인트(또는 금액)는 1 이상의 정수로 입력해 주세요." })
    }
    setIsSaving(true)
    setMessage(null)
    const { error } = await supabase.rpc("add_wallet_balance", {
      p_platform: adjustPlatform,
      p_amount: parsedAddAmount,
      p_memo: addMemo.trim() || null,
    })
    setIsSaving(false)
    if (error) {
      if (isAddWalletRpcMissingError(error)) {
        return setMessage({ kind: "error", text: MIGRATION_REQUIRED_MESSAGE })
      }
      return setMessage({ kind: "error", text: "잔액을 추가하지 못했습니다." })
    }
    const addedAmount = parsedAddAmount
    const addedMeta = selectedMeta
    setAddAmount("")
    setAddMemo("")
    await finish(`${addedMeta.label}에 ${addedAmount.toLocaleString()} ${addedMeta.unit}을(를) 추가했습니다.`)
  }

  const saveAdjustment = async (event: FormEvent) => {
    event.preventDefault()
    if (isOffline()) return setMessage({ kind: "error", text: OFFLINE_WRITE_MESSAGE })
    const target = Number(targetBalance)
    if (targetBalance.trim() === "" || !Number.isSafeInteger(target) || target < 0) {
      return setMessage({ kind: "error", text: "목표 잔액은 0 이상의 정수로 입력해 주세요." })
    }
    setIsSaving(true)
    setMessage(null)
    const { error } = await supabase.rpc("adjust_wallet_balance", {
      p_platform: adjustPlatform,
      p_target_balance: target,
      p_memo: adjustMemo.trim() || "수동 잔액 보정",
    })
    setIsSaving(false)
    if (error) return setMessage({ kind: "error", text: "잔액을 보정하지 못했습니다." })
    setTargetBalance("")
    setAdjustMemo("")
    await finish("잔액을 보정했습니다.")
  }

  return (
    <Card className="border-line bg-surface text-content">
      <CardHeader>
        <CardTitle className="text-lg font-bold text-content">스토어 지갑 관리</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <p className="text-sm text-content-secondary">불러오는 중...</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3 p-3 rounded-md border border-line bg-surface-2 text-sm">
            <div>
              <span className="text-xs text-content-secondary block">Google Play 포인트 잔액</span>
              <span className="font-semibold text-content text-base">{balanceOf("GOOGLE_PLAY").toLocaleString()} P</span>
            </div>
            <div>
              <span className="text-xs text-content-secondary block">Galaxy Store 포인트 잔액</span>
              <span className="font-semibold text-content text-base">{balanceOf("GALAXY_STORE").toLocaleString()} P</span>
            </div>
            <div>
              <span className="text-xs text-content-secondary block">네이버페이 머니 잔액</span>
              <span className="font-semibold text-content text-base">{balanceOf("NAVER_PAY").toLocaleString()} 원</span>
            </div>
          </div>
        )}
        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={message.kind === "error" ? "text-sm text-danger" : "text-sm text-success"}
          >
            {message.text}
          </p>
        )}

        {/* Google Play 등급 설정 */}
        <form className="space-y-2" onSubmit={(event) => void saveGoogle(event)}>
          <label htmlFor="google-tier" className="block text-sm font-medium text-content">
            Google Play 등급
          </label>
          <div className="flex gap-2">
            <CustomSelect
              id="google-tier"
              value={googleTier}
              onChange={(event) => setGoogleTier(event.target.value as GoogleTier)}
            >
              {GOOGLE_TIERS.map((tier) => (
                <option key={tier} value={tier}>{`${tier} (${GOOGLE_TIER_RATES[tier].toFixed(2)}%)`}</option>
              ))}
            </CustomSelect>
            <Button type="submit" disabled={isSaving || !isOnline} className="shrink-0 bg-primary hover:bg-primary-hover text-primary-foreground">
              Google 등급 저장
            </Button>
          </div>
        </form>

        {/* Galaxy Store 등급 설정 (4개 공식 등급) */}
        <form className="space-y-2" onSubmit={(event) => void saveGalaxy(event)}>
          <label htmlFor="galaxy-tier" className="block text-sm font-medium text-content">
            Galaxy Store 등급
          </label>
          <div className="flex gap-2">
            <CustomSelect
              id="galaxy-tier"
              value={galaxyTier}
              onChange={(event) => setGalaxyTier(event.target.value as GalaxyTier)}
            >
              {GALAXY_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {`${GALAXY_TIER_LABELS[tier]} (${GALAXY_TIER_RATES[tier].toFixed(1)}%)`}
                </option>
              ))}
            </CustomSelect>
            <Button type="submit" disabled={isSaving || !isOnline} className="shrink-0 bg-primary hover:bg-primary-hover text-primary-foreground">
              Galaxy 등급 저장
            </Button>
          </div>
        </form>

        {/* 지갑 잔액 추가 · 보정 */}
        <form
          noValidate
          className="space-y-3 pt-4 border-t border-line"
          onSubmit={(event) => void (editMode === "add" ? saveAddition(event) : saveAdjustment(event))}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-content">지갑 잔액 추가 · 보정</h3>
            <Button
              data-track="btn:wallet.history"
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsHistoryModalOpen(true)}
              className="text-xs h-7 px-2.5 border-line-control text-content hover:bg-surface-2"
            >
              <History className="h-3.5 w-3.5 mr-1 text-content-secondary" />
              수동 내역 보기
            </Button>
          </div>

          <div
            role="tablist"
            aria-label="지갑 잔액 변경 방식"
            className="grid grid-cols-2 gap-1 rounded-md border border-line bg-surface-2 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={editMode === "add"}
              onClick={() => {
                setEditMode("add")
                setMessage(null)
              }}
              className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                editMode === "add"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-content-secondary hover:text-content"
              }`}
            >
              포인트/잔액 추가
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={editMode === "adjust"}
              onClick={() => {
                setEditMode("adjust")
                setMessage(null)
              }}
              className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                editMode === "adjust"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-content-secondary hover:text-content"
              }`}
            >
              목표 잔액 맞추기
            </button>
          </div>

          <p className="text-xs text-content-secondary">
            {editMode === "add"
              ? "주간 리워드·출석체크·이벤트 적립 등 새로 들어온 포인트나 잔액을 현재 잔액에 바로 더합니다. (현금 총자산은 변경되지 않습니다.)"
              : "실제 스토어 앱의 포인트 또는 네이버페이 잔액과 차이가 있을 때 목표 잔액과 사유를 입력하여 보정합니다."}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="adjust-platform" className="block text-xs text-content-secondary">지갑</label>
              <CustomSelect
                id="adjust-platform"
                value={adjustPlatform}
                onChange={(event) => setAdjustPlatform(event.target.value as PointPlatform)}
              >
                <option value="GOOGLE_PLAY">Google Play</option>
                <option value="GALAXY_STORE">Galaxy Store</option>
                <option value="NAVER_PAY">네이버페이</option>
              </CustomSelect>
            </div>
            {editMode === "add" ? (
              <div className="space-y-1">
                <label htmlFor="add-amount" className="block text-xs text-content-secondary">
                  {adjustPlatform === "NAVER_PAY" ? "추가할 금액 (원)" : "추가할 포인트 (P)"}
                </label>
                <Input
                  id="add-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  placeholder={adjustPlatform === "NAVER_PAY" ? "예: 1000" : "예: 15"}
                  value={addAmount}
                  onChange={(event) => setAddAmount(event.target.value)}
                  className="border-line-control bg-surface-2 text-content"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label htmlFor="adjust-target" className="block text-xs text-content-secondary">
                  {adjustPlatform === "NAVER_PAY" ? "목표 잔액 (원)" : "목표 잔액 (P)"}
                </label>
                <Input
                  id="adjust-target"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  placeholder={adjustPlatform === "NAVER_PAY" ? "예: 10000" : "예: 500"}
                  value={targetBalance}
                  onChange={(event) => setTargetBalance(event.target.value)}
                  className="border-line-control bg-surface-2 text-content"
                />
              </div>
            )}
          </div>

          {editMode === "add" && (
            <p data-testid="wallet-add-preview" className="text-xs text-content-secondary">
              {isValidAddAmount
                ? `현재 ${currentSelectedBalance.toLocaleString()} ${selectedMeta.unit} → 추가 후 ${(currentSelectedBalance + parsedAddAmount).toLocaleString()} ${selectedMeta.unit}`
                : `현재 잔액: ${currentSelectedBalance.toLocaleString()} ${selectedMeta.unit}`}
            </p>
          )}

          {editMode === "add" ? (
            <div className="space-y-1">
              <label htmlFor="add-memo" className="block text-xs text-content-secondary">메모 (선택)</label>
              <Input
                id="add-memo"
                placeholder={adjustPlatform === "NAVER_PAY" ? "예: 구매확정 적립, 이벤트 머니" : "예: 주간 리워드, 출석체크 적립"}
                value={addMemo}
                onChange={(event) => setAddMemo(event.target.value)}
                className="border-line-control bg-surface-2 text-content"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="adjust-memo" className="block text-xs text-content-secondary">메모 (선택)</label>
              <Input
                id="adjust-memo"
                placeholder="예: 공식 정산 오차 보정"
                value={adjustMemo}
                onChange={(event) => setAdjustMemo(event.target.value)}
                className="border-line-control bg-surface-2 text-content"
              />
            </div>
          )}

          {editMode === "add" ? (
            <Button
              data-track="btn:wallet.add_balance"
              type="submit"
              disabled={isSaving || !isOnline}
              className="bg-primary hover:bg-primary-hover text-primary-foreground"
            >
              {adjustPlatform === "NAVER_PAY" ? "잔액 추가" : "포인트 추가"}
            </Button>
          ) : (
            <Button type="submit" variant="outline" data-track="btn:wallet.adjust" disabled={isSaving || !isOnline} className="border-line-control text-content hover:bg-surface-2">
              잔액 보정
            </Button>
          )}
        </form>

        <StoreWalletAdjustHistoryModal
          open={isHistoryModalOpen}
          onOpenChange={setIsHistoryModalOpen}
          initialPlatform={adjustPlatform}
        />
      </CardContent>
    </Card>
  )
}
