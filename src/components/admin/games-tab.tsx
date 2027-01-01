"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TabsContent } from "@/components/ui/tabs"
import { GameIcon } from "@/components/ui/game-icon"
import { Plus, Pencil, Trash2, Loader2, ChevronLeft, ChevronRight, Gamepad2, Search } from "lucide-react"
import { getPaginationRange } from "@/lib/pagination"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { GameForm } from "@/components/admin/use-game-form"
import type { GameList } from "@/components/admin/use-game-list"

interface GamesTabProps {
  catalog: AdminCatalog
  gameForm: GameForm
  gameList: GameList
}

export function GamesTab({ catalog, gameForm, gameList }: GamesTabProps) {
  const { schedules, isLoadingGames } = catalog
  const { handleOpenAddGame, handleOpenEditGame } = gameForm
  const {
    gamesSearchQuery,
    setGamesSearchQuery,
    currentGamePage,
    setCurrentGamePage,
    setDeletingGame,
    resavingGameIds,
    isMigratingAssets,
    assetMigrationProgress,
    filteredGames,
    totalGamePages,
    paginatedGames,
    needsGameIconMigration,
    migrateSingleGameIcon,
    handleBulkMigrateGameAssets,
    pendingAssetMigrationCount,
  } = gameList

  return (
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
  )
}
