"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { GameIcon } from "@/components/ui/game-icon"
import { RECURRING_CONTENT_SUGGESTED_HINT } from "@/lib/recurring-content"
import { CustomSelect } from "@/components/ui/custom-select"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import { Loader2, AlertCircle } from "lucide-react"
import { MAX_PICKUP_CHARACTERS } from "@/components/admin/admin-shared"
import type { AdminCatalog } from "@/components/admin/use-admin-catalog"
import type { IconUpscale } from "@/components/admin/use-icon-upscale"
import type { NewPickupCharacter } from "@/components/admin/use-new-pickup-character"
import type { ScheduleForm } from "@/components/admin/use-schedule-form"

interface ScheduleFormDialogProps {
  catalog: AdminCatalog
  upscale: IconUpscale
  newPickup: NewPickupCharacter
  scheduleForm: ScheduleForm
}

export function ScheduleFormDialog({ catalog, upscale, newPickup, scheduleForm }: ScheduleFormDialogProps) {
  const { games } = catalog
  const { isProcessingIcon } = upscale
  const {
    isNewPickupOpen,
    setIsNewPickupOpen,
    newPickupName,
    setNewPickupName,
    newPickupImageSource,
    setNewPickupImageSource,
    setIsPickupImageDialogOpen,
    newPickupError,
    setNewPickupError,
    isSavingNewPickup,
  } = newPickup
  const {
    isModalOpen,
    editingScheduleId,
    isDuplicating,
    gameId,
    setGameId,
    scheduleType,
    setScheduleType,
    isRerun,
    setIsRerun,
    setIsRecurringContent,
    setIsRecurringTouched,
    pickupCharacterIds,
    pickupSearch,
    setPickupSearch,
    setIsTitleAutoFilled,
    isOfficial,
    setIsOfficial,
    isSingleDate,
    setIsSingleDate,
    title,
    setTitle,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    startEstimated,
    setStartEstimated,
    endEstimated,
    setEndEstimated,
    memo,
    setMemo,
    isSubmitting,
    formError,
    resetPickupState,
    handleCloseScheduleModal,
    isRecurringSuggested,
    recurringChecked,
    handleSubmit,
    pickupGameCharacters,
    pickupLabel,
    visiblePickupCharacters,
    togglePickupCharacter,
    handleRegisterNewPickupCharacter,
    scheduleResetTime,
    resetFill,
    handleFillResetEnd,
  } = scheduleForm

  return (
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
  )
}
