"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { isDesktopRuntime } from "@/lib/auth-adapter"
import { getSafeHttpsUrl, handleExternalLinkClick } from "@/lib/external-url"
import { TabsContent } from "@/components/ui/tabs"
import { GameIcon } from "@/components/ui/game-icon"
import { DefaultAvatar } from "@/components/character/default-avatar"
import { ClassificationOptionIcon } from "@/components/character/classification-option-icon"
import { CustomSelect } from "@/components/ui/custom-select"
import { Plus, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react"
import { getPaginationRange } from "@/lib/pagination"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { CharacterForm } from "@/components/admin/use-character-form"
import type { CharacterList } from "@/components/admin/use-character-list"
import type { GameForm } from "@/components/admin/use-game-form"
import type { ClassificationIcons } from "@/components/admin/use-classification-icons"

interface CharactersTabProps {
  catalog: AdminCatalog
  characterForm: CharacterForm
  characterList: CharacterList
  gameForm: GameForm
  optionIcons: ClassificationIcons
}

export function CharactersTab({ catalog, characterForm, characterList, gameForm, optionIcons }: CharactersTabProps) {
  const { games, getGameSchema } = catalog
  const { handleOpenAddCharacter, handleOpenEditCharacter } = characterForm
  const {
    setCharacterGameFilter,
    characterSearchQuery,
    setCharacterSearchQuery,
    setCharacterRarityFilter,
    setCurrentCharacterPage,
    setDeletingCharacter,
    characterKindFilter,
    setCharacterKindFilter,
    activeCharacterGameId,
    activeRarityFilter,
    filteredCharacters,
    selectedCharacterGame,
    selectedSchema,
    isSelectedTemplateActive,
    selectedCharacterLabel,
    totalCharacters,
    totalCharacterPages,
    safeCharacterPage,
    characterStartIndex,
    characterEndIndex,
    paginatedCharacters,
    handleOpenPickupOnlyDialog,
  } = characterList
  const { setDeletingTemplateGame, setTemplateDeleteError, handleOpenTemplate } = gameForm
  const { tableIcons } = optionIcons

  return (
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
  )
}
