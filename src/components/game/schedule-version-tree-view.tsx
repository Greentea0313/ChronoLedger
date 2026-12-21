"use client"

import { useMemo, useState, type ReactNode } from "react"
import { Calendar, Star } from "lucide-react"
import { getPeriodProgress } from "@/lib/calendar-utils"
import { formatSchedulePeriod, getScheduleEndLabel, getScheduleStatus, type ScheduleClock } from "@/lib/schedule-time"
import { buildScheduleTree, groupByPeriod, type ScheduleGroup, type TitleGroup, type TreeSchedule, type VersionNode } from "@/lib/schedule-version-tree"
import { FavoriteScheduleActions } from "@/components/calendar/favorite-schedule-actions"
import { ScheduleTypeBadge } from "@/components/calendar/schedule-type-badge"
import { getPickupAvatars, PickupAvatars } from "@/components/calendar/pickup-avatars"
import { LinkifiedText, hasLink } from "@/components/ui/linkified-text"

/**
 * R153 beta: 일정 보기 version tree. Loaded through next/dynamic inside `BetaFeatureGate`, so the chunk and
 * its rules never reach users without the beta switch. Rules live in `@/lib/schedule-version-tree`.
 */

export interface TreeViewSchedule extends TreeSchedule {
  memo: string | null
  is_official?: boolean
  pickup_character_ids?: string[] | null
}

export interface ScheduleVersionTreeViewProps {
  /** All schedules of the game (before the 관심 일정만 filter): the tree is built first, then filtered. */
  schedules: TreeViewSchedule[]
  today: string
  onlyFavorites: boolean
  pickupCharacters: Record<string, { name: string; iconUrl: string | null }>
  favoriteScheduleIds?: ReadonlySet<string>
  /** Omit for guests. */
  onToggleFavorite?: (scheduleId: string) => void
  /** null for guests or when the game has no expense data. */
  getVersionExpense: (version: TreeViewSchedule) => { confirmed: number; planned: number } | null
  getPickupExpense: (pickup: TreeViewSchedule) => { confirmed: number; planned: number } | null
  /** Renders the unchanged 지난 일정 기록 for the ended schedules (given by id so the caller keeps its own row type). */
  renderPast: (pastIds: ReadonlySet<string>) => ReactNode
}

function SlashLines({ text }: { text: string }) {
  if (!text.includes("/")) return <>{text}</>
  return (
    <>
      {text
        .split("/")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part, idx) => (
          <span key={idx} className="block">
            {part}
          </span>
        ))}
    </>
  )
}

function Memo({ memo }: { memo: string | null }) {
  if (!memo) return null
  return <p className="mt-1 whitespace-pre-wrap text-xs text-content-muted">{hasLink(memo) ? <LinkifiedText text={memo} /> : <SlashLines text={memo} />}</p>
}

export function ScheduleVersionTreeView({
  schedules,
  today,
  onlyFavorites,
  pickupCharacters,
  favoriteScheduleIds,
  onToggleFavorite,
  getVersionExpense,
  getPickupExpense,
  renderPast,
}: ScheduleVersionTreeViewProps) {
  // Same as the legacy tree: the clock is read once per data change, not on every render.
  const clock = useMemo<ScheduleClock>(() => ({ now: new Date(), today }), [schedules, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const filterByFavorites = onlyFavorites && favoriteScheduleIds !== undefined
  const tree = useMemo(
    () => buildScheduleTree(schedules, { clock, favoriteIds: favoriteScheduleIds, onlyFavorites: filterByFavorites }),
    [schedules, clock, favoriteScheduleIds, filterByFavorites],
  )
  // D4: only the versions the user toggled are stored; the rest follow the default (running = open).
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})

  const isFavorite = (id: string) => favoriteScheduleIds?.has(id) === true

  const renderItem = (schedule: TreeViewSchedule) => {
    const avatars = getPickupAvatars(schedule, pickupCharacters)
    const pickupExpense = schedule.schedule_type === "PICKUP" ? getPickupExpense(schedule) : null
    return (
      <li key={schedule.id} className="space-y-1.5 py-2">
        <div className="flex items-start gap-2">
          <PickupAvatars avatars={avatars} size={44} />
          <span className={`min-w-0 flex-1 break-words text-[13px] font-semibold text-content ${avatars.length > 0 ? "self-center" : ""}`}>
            <SlashLines text={schedule.title} />
          </span>
          {schedule.is_official === false && (
            <span className="shrink-0 rounded bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">[비공식]</span>
          )}
          <ScheduleTypeBadge type={schedule.schedule_type} isRerun={schedule.is_rerun === true} size="sm" />
          <FavoriteScheduleActions
            scheduleId={schedule.id}
            title={schedule.title}
            favoriteScheduleIds={favoriteScheduleIds}
            onToggleFavorite={onToggleFavorite}
            className="shrink-0"
          />
        </div>
        {pickupExpense && (
          <p data-testid="pickup-expense-summary" className="text-xs font-medium text-content-secondary">
            {`픽업 과금: 확정 ${pickupExpense.confirmed.toLocaleString()}원 · 예정 ${pickupExpense.planned.toLocaleString()}원`}
          </p>
        )}
        <Memo memo={schedule.memo} />
      </li>
    )
  }

  const renderGroups = (groups: ScheduleGroup<TreeViewSchedule>[], scope: string, listLabel?: string, listId?: string, hidden = false) => (
    <ul id={listId} aria-label={listLabel} hidden={hidden} className="space-y-4">
      {groups.map((group, index) => {
        const labelId = `grp-${scope}-${index}`
        const ongoing = getScheduleStatus(group.period, clock) === "ongoing"
        return (
          <li key={group.key}>
            <p id={labelId} className="flex flex-wrap items-center gap-1.5 text-xs text-content-secondary">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formatSchedulePeriod(group.period, { style: "full" })}</span>
              {ongoing && (
                <span data-testid="dday-badge" className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-bold text-content">
                  {getScheduleEndLabel(group.period, clock)}
                </span>
              )}
            </p>
            <ul aria-labelledby={labelId} className="mt-1">
              {group.items.map(renderItem)}
            </ul>
          </li>
        )
      })}
    </ul>
  )

  const renderVersion = (node: VersionNode<TreeViewSchedule>) => {
    const { version } = node
    const ongoing = getScheduleStatus(version, clock) === "ongoing"
    const hasChildren = node.groups.length > 0
    // D4 + R153 review P3-1: a version that holds a running schedule opens too, so ON AIR items never hide in a folded version.
    const hasRunningChild = node.groups.some((group) => getScheduleStatus(group.period, clock) === "ongoing")
    const expanded = hasChildren && (overrides[version.id] ?? (ongoing || hasRunningChild || (filterByFavorites && node.favoriteCount > 0)))
    const expense = getVersionExpense(version)
    const treeId = `tree-${version.id}`
    const favoriteGroups = groupByPeriod(node.groups.flatMap((group) => group.items.filter((item) => isFavorite(item.id))))
    const hiddenCount = node.childCount - node.favoriteCount
    const childText = filterByFavorites
      ? `하위 ${node.childCount}개 중 관심 ${node.favoriteCount}개`
      : `하위 ${node.childCount}개${!expanded && node.favoriteCount > 0 ? ` · 관심 ${node.favoriteCount}개` : ""}`
    return (
      <li key={version.id} className="space-y-2">
        <div className="space-y-2 rounded-lg border border-line bg-surface-2 p-4">
          <div className="flex items-start gap-2">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={treeId}
              aria-disabled={!hasChildren}
              onClick={() => {
                if (hasChildren) setOverrides((prev) => ({ ...prev, [version.id]: !expanded }))
              }}
              className={`flex min-h-11 min-w-0 flex-1 gap-2 text-left ${hasChildren ? "" : "cursor-default"}`}
            >
              <span aria-hidden="true" className={`mt-0.5 inline-block w-3 shrink-0 text-xs text-content-secondary transition-transform duration-fast ${expanded ? "rotate-90" : ""} ${hasChildren ? "" : "opacity-30"}`}>
                ▸
              </span>
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="break-words text-sm font-bold text-content">{version.title}</span>
                  {version.is_official === false && <span className="shrink-0 rounded bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">[비공식]</span>}
                  <ScheduleTypeBadge type="VERSION" size="sm" />
                  {node.isMonthly && (
                    <span className="shrink-0 rounded border border-info/30 bg-info/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-info">월 단위</span>
                  )}
                  <span data-testid={ongoing ? "dday-badge" : undefined} className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-bold text-content">
                    {ongoing ? getScheduleEndLabel(version, clock) : "예정"}
                  </span>
                </span>
                <span className="block text-xs text-content-secondary">{formatSchedulePeriod(version, { style: "full" })}</span>
                <span className="block text-xs font-medium text-content-secondary">
                  {expense && (
                    <>
                      <span data-testid="version-expense-summary">{`확정 ${expense.confirmed.toLocaleString()}원 · 예정 ${expense.planned.toLocaleString()}원`}</span>
                      {" · "}
                    </>
                  )}
                  {childText}
                </span>
              </span>
            </button>
            <FavoriteScheduleActions
              scheduleId={version.id}
              title={version.title}
              favoriteScheduleIds={favoriteScheduleIds}
              onToggleFavorite={onToggleFavorite}
              className="shrink-0"
            />
          </div>
          {ongoing && version.start_date < version.end_date && (
            <div
              role="progressbar"
              aria-label="일정 진행률"
              aria-valuenow={getPeriodProgress(today, version.start_date, version.end_date)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-surface"
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${getPeriodProgress(today, version.start_date, version.end_date)}%` }} />
            </div>
          )}
          {/* A version that cannot unfold always shows its memo (notice links live there). */}
          {(expanded || !hasChildren) && <Memo memo={version.memo} />}
        </div>
        <div className="ml-4 border-l border-line/60 pl-4 pt-1">
          {expanded ? (
            renderGroups(node.groups, version.id, `${version.title} 하위 일정`, treeId)
          ) : (
            <>
              {/* Collapsed: the controlled list stays in the DOM (empty) and favourites preview beside it. */}
              <ul id={treeId} hidden />
              {favoriteGroups.length > 0 && (
                <div role="group" aria-label={`${version.title} 관심 일정`} className="space-y-1">
                  {!filterByFavorites && hiddenCount > 0 && (
                    <p className="text-xs text-content-muted">{`접힘 · 관심 일정만 보임 (나머지 ${hiddenCount}개)`}</p>
                  )}
                  {renderGroups(favoriteGroups, `${version.id}-fav`)}
                </div>
              )}
            </>
          )}
        </div>
      </li>
    )
  }

  /** Same-titled schedules as one row: title once, one period line each, one row-level star (spec §12.4). */
  const renderTitleRow = (row: TitleGroup<TreeViewSchedule>) => {
    const allFavorite = row.items.every((item) => isFavorite(item.id))
    const mixed = !allFavorite && row.items.some((item) => isFavorite(item.id))
    const first = row.items[0]
    return (
      <li key={row.title} className="space-y-2 py-2">
        <div className="flex items-start gap-2">
          <span className="min-w-0 flex-1 break-words text-[13px] font-semibold text-content">
            <SlashLines text={row.title} />
          </span>
          <ScheduleTypeBadge type={first.schedule_type} isRerun={first.is_rerun === true} size="sm" />
          <FavoriteScheduleActions
            scheduleId={first.id}
            title={row.title}
            favoriteScheduleIds={allFavorite ? new Set([first.id]) : new Set<string>()}
            onToggleFavorite={
              onToggleFavorite &&
              (() => row.items.filter((item) => isFavorite(item.id) === allFavorite).forEach((item) => onToggleFavorite(item.id)))
            }
            className="shrink-0"
          />
        </div>
        <ul className="space-y-1.5">
          {row.items.map((item) => {
            const ongoing = getScheduleStatus(item, clock) === "ongoing"
            return (
              <li key={item.id}>
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-content-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatSchedulePeriod(item, { style: "full" })}</span>
                  {mixed && isFavorite(item.id) && <Star className="h-3 w-3 shrink-0 fill-current text-warning" aria-label="관심 일정" />}
                  {item.is_official === false && (
                    <span className="shrink-0 rounded bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">[비공식]</span>
                  )}
                  {ongoing && (
                    <span data-testid="dday-badge" className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-bold text-content">
                      {getScheduleEndLabel(item, clock)}
                    </span>
                  )}
                </p>
                <Memo memo={item.memo} />
              </li>
            )
          })}
        </ul>
      </li>
    )
  }

  const flatSection = (label: string, title: string, groups: ScheduleGroup<TreeViewSchedule>[], scope: string, accent: boolean) =>
    groups.length > 0 && (
      <section aria-label={label}>
        <h3 className={`mb-3 text-sm font-bold ${accent ? "text-primary" : "text-content"}`}>{title}</h3>
        {renderGroups(groups, scope)}
      </section>
    )

  return (
    <div className="space-y-6">
      {tree.hasVersions ? (
        <>
          {tree.ongoingVersions.length > 0 && (
            <section aria-label="진행 중인 일정">
              <h3 className="mb-3 text-sm font-bold text-primary">진행 중인 일정 · ON AIR</h3>
              <ul className="space-y-4">{tree.ongoingVersions.map(renderVersion)}</ul>
            </section>
          )}
          {tree.upcomingVersions.length > 0 && (
            <section aria-label="다음 예정 일정">
              <h3 className="mb-3 text-sm font-bold text-content">다음 예정 일정</h3>
              <ul className="space-y-4">{tree.upcomingVersions.map(renderVersion)}</ul>
            </section>
          )}
          {flatSection("이벤트", "이벤트", tree.events, "events", false)}
          {tree.recurring.length > 0 && (
            <section aria-label="상시·주기 콘텐츠">
              <h3 className="mb-3 text-sm font-bold text-content">상시·주기 콘텐츠</h3>
              <ul className="space-y-2">{tree.recurring.map(renderTitleRow)}</ul>
            </section>
          )}
          {flatSection("버전 밖 일정", "버전 밖 일정", tree.outside, "outside", false)}
        </>
      ) : (
        <>
          {flatSection("진행 중인 일정", "진행 중인 일정 · ON AIR", tree.flat.ongoing, "flat-ongoing", true)}
          {flatSection("다음 예정 일정", "다음 예정 일정", tree.flat.upcoming, "flat-upcoming", false)}
        </>
      )}
      {tree.past.length > 0 && renderPast(new Set(tree.past.map((schedule) => schedule.id)))}
    </div>
  )
}
