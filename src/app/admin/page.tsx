"use client"

import { useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAdminCatalog } from "@/components/admin/use-admin-catalog"
import { useIconUpscale } from "@/components/admin/use-icon-upscale"
import { useScheduleList } from "@/components/admin/use-schedule-list"
import { useNewPickupCharacter } from "@/components/admin/use-new-pickup-character"
import { useScheduleForm } from "@/components/admin/use-schedule-form"
import { useCharacterForm } from "@/components/admin/use-character-form"
import { useCharacterList } from "@/components/admin/use-character-list"
import { useGameForm } from "@/components/admin/use-game-form"
import { useGameList } from "@/components/admin/use-game-list"
import { useClassificationIcons } from "@/components/admin/use-classification-icons"
import { SchedulesTab } from "@/components/admin/schedules-tab"
import { GamesTab } from "@/components/admin/games-tab"
import { CharactersTab } from "@/components/admin/characters-tab"
import { PastSchedulesDialog } from "@/components/admin/past-schedules-dialog"
import { ScheduleFormDialog } from "@/components/admin/schedule-form-dialog"
import { ScheduleConfirmDialogs } from "@/components/admin/schedule-confirm-dialogs"
import { GameFormDialog } from "@/components/admin/game-form-dialog"
import { IconSourceDialogs } from "@/components/admin/icon-source-dialogs"
import { GameDeleteDialog } from "@/components/admin/game-delete-dialog"
import { PickupOnlyCharacterDialog } from "@/components/admin/pickup-only-character-dialog"
import { CharacterConfirmDialogs } from "@/components/admin/character-confirm-dialogs"
import { CharacterFormDialog } from "@/components/admin/character-form-dialog"

export default function AdminPage() {
  const { user, role, isLoading: authLoading } = useAuth()
  const catalog = useAdminCatalog()
  const upscale = useIconUpscale()
  const scheduleList = useScheduleList(catalog)
  const newPickup = useNewPickupCharacter(upscale)
  const scheduleForm = useScheduleForm(catalog, upscale, scheduleList, newPickup)
  const characterForm = useCharacterForm(catalog, upscale)
  const characterList = useCharacterList(catalog, upscale, newPickup)
  const gameForm = useGameForm(catalog, upscale, characterForm)
  const gameList = useGameList(catalog)
  const optionIcons = useClassificationIcons(catalog, characterList, gameForm)
  const { games, schedules, characters, message, setMessage } = catalog

  const [adminTab, setAdminTab] = useState<"schedules" | "games" | "characters">("schedules")

  if (authLoading) return <div className="p-6">불러오는 중...</div>
  if (!user || role !== "admin") {
    return <div role="alert" className="p-6 text-danger">접근 권한이 없습니다. 관리자만 이용 가능합니다.</div>
  }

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

        <SchedulesTab catalog={catalog} scheduleList={scheduleList} scheduleForm={scheduleForm} />

        <GamesTab catalog={catalog} gameForm={gameForm} gameList={gameList} />

        <CharactersTab
          catalog={catalog}
          characterForm={characterForm}
          characterList={characterList}
          gameForm={gameForm}
          optionIcons={optionIcons}
        />
      </Tabs>

      {/* 지난 일정 모아보기 모달 다이얼로그 */}
      <PastSchedulesDialog catalog={catalog} scheduleList={scheduleList} scheduleForm={scheduleForm} />

      {/* 일정 등록 및 수정 모달 다이얼로그 */}
      <ScheduleFormDialog catalog={catalog} upscale={upscale} newPickup={newPickup} scheduleForm={scheduleForm} />

      {/* 삭제 확인 모달 다이얼로그 */}
      <ScheduleConfirmDialogs scheduleList={scheduleList} />

      {/* 게임 등록 및 수정 모달 다이얼로그 */}
      <GameFormDialog upscale={upscale} gameForm={gameForm} optionIcons={optionIcons} />

      <IconSourceDialogs
        upscale={upscale}
        newPickup={newPickup}
        characterForm={characterForm}
        gameForm={gameForm}
        optionIcons={optionIcons}
      />

      {/* 게임 삭제 확인 모달 다이얼로그 */}
      <GameDeleteDialog gameList={gameList} />
      <PickupOnlyCharacterDialog upscale={upscale} newPickup={newPickup} characterList={characterList} />
      <CharacterConfirmDialogs characterList={characterList} gameForm={gameForm} />
      <CharacterFormDialog
        catalog={catalog}
        upscale={upscale}
        characterForm={characterForm}
        characterList={characterList}
        gameForm={gameForm}
      />
    </div>
  )
}
