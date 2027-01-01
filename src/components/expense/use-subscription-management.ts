"use client"

import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase/client"
import { addDays, ensureMonthlySubscriptionExpenses } from "@/lib/subscription-sync"
import { getKstToday } from "@/lib/dashboard-date"
import { SUBSCRIPTIONS_PER_PAGE, type SubscriptionTemplateRow } from "@/components/expense/expenses-page-shared"
import type { ExpensesData } from "@/components/expense/use-expenses-data"

/** 정기 구독 탭의 정렬·필터·페이지, 구독 추가·수정·삭제와 남은 날짜 수정. */
export function useSubscriptionManagement(data: ExpensesData) {
  const { user } = useAuth()
  const { expenses, templates, setTemplates, loadExpenses } = data

  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [deletingTemplate, setDeletingTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false)
  const [alertMessage, setAlertMessage] = useState<string | null>(null)
  const [editingIntervalTemplate, setEditingIntervalTemplate] = useState<SubscriptionTemplateRow | null>(null)
  const [intervalRemainingDays, setIntervalRemainingDays] = useState("30")
  const [isSavingIntervalDays, setIsSavingIntervalDays] = useState(false)

  // 정기 구독 탭 정렬: [게임] (게임명 가나다순) > [정기 구독] (고정 결제 (결제일 오름차순) > 누적 충전형)
  const sortedTemplates = useMemo(() => {
    return [...templates].sort((a, b) => {
      const isGameA = a.category === "게임" || Boolean(a.game_id)
      const isGameB = b.category === "게임" || Boolean(b.game_id)

      // 1. [게임]이 [정기 구독]보다 우선
      if (isGameA && !isGameB) return -1
      if (!isGameA && isGameB) return 1

      // 1-1. [게임] 그룹 내 정렬
      if (isGameA && isGameB) {
        const gameNameA = a.games?.name || ""
        const gameNameB = b.games?.name || ""
        const gameCompare = gameNameA.localeCompare(gameNameB, "ko")
        if (gameCompare !== 0) return gameCompare

        // 동일 게임 내: 고정 결제 (결제일 오름차순) > 누적 충전형 > 버전 패스 순
        const getCycleRank = (cycle?: string) => {
          if (cycle === "MONTHLY_DAY") return 1
          if (cycle === "INTERVAL_30") return 2
          return 3
        }
        const rankDiff = getCycleRank(a.cycle_type) - getCycleRank(b.cycle_type)
        if (rankDiff !== 0) return rankDiff

        if (a.cycle_type === "MONTHLY_DAY") {
          const dayDiff = (a.billing_day || 0) - (b.billing_day || 0)
          if (dayDiff !== 0) return dayDiff
        }

        return a.title.localeCompare(b.title, "ko")
      }

      // 1-2. [정기 구독] 그룹 내 정렬: 고정 결제 (결제일 오름차순) > 누적 충전형 순서
      const getSubRank = (cycle?: string) => {
        if (cycle === "MONTHLY_DAY") return 1
        if (cycle === "INTERVAL_30") return 2
        return 3
      }
      const rankDiff = getSubRank(a.cycle_type) - getSubRank(b.cycle_type)
      if (rankDiff !== 0) return rankDiff

      if (a.cycle_type === "MONTHLY_DAY") {
        const dayDiff = (a.billing_day || 0) - (b.billing_day || 0)
        if (dayDiff !== 0) return dayDiff
      }

      return a.title.localeCompare(b.title, "ko")
    })
  }, [templates])

  const [subscriptionFilter, setSubscriptionFilter] = useState<"ALL" | "GAME" | "OTHER">("ALL")

  const filteredTemplates = useMemo(() => {
    if (subscriptionFilter === "GAME") {
      return sortedTemplates.filter((t) => t.category === "게임" || Boolean(t.game_id))
    }
    if (subscriptionFilter === "OTHER") {
      return sortedTemplates.filter((t) => t.category !== "게임" && !t.game_id)
    }
    return sortedTemplates
  }, [sortedTemplates, subscriptionFilter])

  const [currentSubscriptionPage, setCurrentSubscriptionPage] = useState(1)
  const totalSubscriptionPages = Math.max(1, Math.ceil(filteredTemplates.length / SUBSCRIPTIONS_PER_PAGE))

  useEffect(() => {
    setCurrentSubscriptionPage(1)
  }, [subscriptionFilter])

  useEffect(() => {
    if (currentSubscriptionPage > totalSubscriptionPages) {
      setCurrentSubscriptionPage(totalSubscriptionPages)
    }
  }, [currentSubscriptionPage, totalSubscriptionPages])

  const paginatedTemplates = useMemo(() => {
    const start = (currentSubscriptionPage - 1) * SUBSCRIPTIONS_PER_PAGE
    return filteredTemplates.slice(start, start + SUBSCRIPTIONS_PER_PAGE)
  }, [filteredTemplates, currentSubscriptionPage])

  // 현재 활성(is_active) 정기 구독 템플릿 총액 (주기별 소계 포함)
  const activeTemplateSummary = useMemo(() => {
    const labels: Record<string, string> = { MONTHLY_DAY: "매월 고정", INTERVAL_30: "누적 충전형", VERSION_PASS: "버전 패스형" }
    const groups = new Map<string, { label: string; amount: number; count: number }>()
    let total = 0
    let count = 0
    for (const tpl of templates) {
      if (!tpl.is_active) continue
      total += tpl.default_price
      count += 1
      const cycle = tpl.cycle_type ?? "MONTHLY_DAY"
      const g = groups.get(cycle) ?? { label: labels[cycle] ?? cycle, amount: 0, count: 0 }
      g.amount += tpl.default_price
      g.count += 1
      groups.set(cycle, g)
    }
    return { total, count, byCycle: Array.from(groups.values()) }
  }, [templates])

  const handleOpenIntervalEdit = (template: SubscriptionTemplateRow) => {
    setEditingIntervalTemplate(template)
    const today = getKstToday()
    const plannedExp = expenses.find((e) => e.template_id === template.id && e.status === "PLANNED")
    if (plannedExp) {
      const todayMs = new Date(today + "T00:00:00+09:00").getTime()
      const targetMs = new Date(plannedExp.target_date + "T00:00:00+09:00").getTime()
      const diffDays = Math.max(0, Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24)))
      setIntervalRemainingDays(String(diffDays))
    } else {
      setIntervalRemainingDays(String(template.interval_days || 30))
    }
  }

  const handleSaveIntervalDays = async () => {
    if (!user || !editingIntervalTemplate) return
    const days = parseInt(intervalRemainingDays, 10)
    if (isNaN(days) || days < 0) return

    setIsSavingIntervalDays(true)
    const today = getKstToday()
    const newTargetDate = addDays(today, days)

    const plannedExp = expenses.find(
      (e) => e.template_id === editingIntervalTemplate.id && e.status === "PLANNED",
    )

    if (plannedExp) {
      await supabase
        .from("expenses")
        // The edit modal stores a one-day period; a stale end_date would keep the old budget and due date (getBudgetDate).
        .update({ target_date: newTargetDate, start_date: null, end_date: null })
        .eq("id", plannedExp.id)
    } else {
      await supabase.from("expenses").insert({
        user_id: user.id,
        template_id: editingIntervalTemplate.id,
        game_id: editingIntervalTemplate.game_id,
        title: editingIntervalTemplate.title,
        category: editingIntervalTemplate.category,
        status: "PLANNED" as const,
        target_date: newTargetDate,
        original_price: editingIntervalTemplate.default_price,
        discount_amount: 0,
        point_discount_amount: 0,
        used_points: 0,
        earned_points: 0,
        final_amount: editingIntervalTemplate.default_price,
        payment_method: editingIntervalTemplate.payment_method,
        point_platform:
          editingIntervalTemplate.payment_method === "WALLET"
            ? null
            : editingIntervalTemplate.payment_method,
        deduct_from_asset: true,
      })
    }

    setIsSavingIntervalDays(false)
    setEditingIntervalTemplate(null)
    void loadExpenses()
  }

  const handleAddSubscription = () => {
    setEditingTemplate(null)
    setIsSubscriptionModalOpen(true)
  }

  const handleOpenEditTemplate = (template: SubscriptionTemplateRow) => {
    setEditingTemplate(template)
    setIsSubscriptionModalOpen(true)
  }

  const handleOpenDeleteTemplate = (template: SubscriptionTemplateRow) => {
    setDeletingTemplate(template)
  }

  const handleConfirmDeleteTemplate = async () => {
    if (!user || !deletingTemplate) return
    setIsDeletingTemplate(true)
    try {
      const { error: rpcError } = await supabase.rpc("delete_subscription_template", {
        p_template_id: deletingTemplate.id,
      })

      // 템플릿 삭제는 예정 회차 정리와 함께 원자적으로 처리되는 RPC로만 수행한다 (직접 DELETE는 RLS로 거부됨)
      if (rpcError) throw rpcError

      setTemplates((prev) => prev.filter((t) => t.id !== deletingTemplate.id))
      setDeletingTemplate(null)
      void loadExpenses()
    } catch (err: unknown) {
      console.error("구독 템플릿 삭제 오류:", err)
      setAlertMessage(err instanceof Error ? err.message : "구독 템플릿을 삭제하지 못했습니다.")
    } finally {
      setIsDeletingTemplate(false)
    }
  }

  const handleToggleTemplateActive = async (template: SubscriptionTemplateRow) => {
    if (!user) return
    const newActive = !template.is_active
    const { error } = await supabase
      .from("subscription_templates")
      .update({ is_active: newActive })
      .eq("id", template.id)

    if (!error) {
      setTemplates((prev) =>
        prev.map((t) => (t.id === template.id ? { ...t, is_active: newActive } : t)),
      )
      if (newActive) {
        await ensureMonthlySubscriptionExpenses().catch(() => {})
      }
      void loadExpenses()
    }
  }

  return {
    isSubscriptionModalOpen,
    setIsSubscriptionModalOpen,
    editingTemplate,
    setEditingTemplate,
    deletingTemplate,
    setDeletingTemplate,
    isDeletingTemplate,
    alertMessage,
    setAlertMessage,
    editingIntervalTemplate,
    setEditingIntervalTemplate,
    intervalRemainingDays,
    setIntervalRemainingDays,
    isSavingIntervalDays,
    sortedTemplates,
    subscriptionFilter,
    setSubscriptionFilter,
    filteredTemplates,
    currentSubscriptionPage,
    setCurrentSubscriptionPage,
    totalSubscriptionPages,
    paginatedTemplates,
    activeTemplateSummary,
    handleOpenIntervalEdit,
    handleSaveIntervalDays,
    handleAddSubscription,
    handleOpenEditTemplate,
    handleOpenDeleteTemplate,
    handleConfirmDeleteTemplate,
    handleToggleTemplateActive,
  }
}

export type SubscriptionManagement = ReturnType<typeof useSubscriptionManagement>
