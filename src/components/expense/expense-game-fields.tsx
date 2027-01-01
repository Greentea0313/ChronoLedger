"use client"

import type { Dispatch, SetStateAction, ReactNode } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { CustomSelect } from "@/components/ui/custom-select"
import { type GameOption, type ScheduleOption, labelClassName } from "@/components/expense/expense-modal-shared"

interface ExpenseGameFieldsProps {
  games: GameOption[]
  gameId: string
  setGameId: Dispatch<SetStateAction<string>>
  isVersionPass: boolean
  setIsVersionPass: Dispatch<SetStateAction<boolean>>
  setPickupScheduleId: Dispatch<SetStateAction<string>>
  keptScheduleId: string | null
  matchingVersion: ScheduleOption | null
  pickupField: ReactNode
}

/** 게임 지출의 게임·버전 일정·버전 패스·픽업 선택. */
export function ExpenseGameFields({
  games,
  gameId,
  setGameId,
  isVersionPass,
  setIsVersionPass,
  setPickupScheduleId,
  keptScheduleId,
  matchingVersion,
  pickupField,
}: ExpenseGameFieldsProps) {
  return (
    <>
      <div>
        <label htmlFor="expense-game" className={labelClassName}>게임</label>
        <CustomSelect
          id="expense-game"
          value={gameId}
          onChange={(event) => {
            setGameId(event.target.value)
            setPickupScheduleId("")
          }}
        >
          <option value="">게임 선택 안 함</option>
          {games.map((game) => (
            <option key={game.id} value={game.id}>{game.name}</option>
          ))}
        </CustomSelect>
      </div>
      {gameId && (
        <>
          <div>
            <label htmlFor="expense-schedule" className={labelClassName}>연결된 버전 일정</label>
            <CustomSelect
              id="expense-schedule"
              className="opacity-60 cursor-not-allowed"
              value={matchingVersion?.id ?? keptScheduleId ?? ""}
              disabled
            >
              <option value={matchingVersion?.id ?? keptScheduleId ?? ""}>
                {matchingVersion?.title ?? (keptScheduleId ? "기존에 연결된 버전 일정" : "해당 날짜에 진행 중인 버전 일정이 없습니다")}
              </option>
            </CustomSelect>
          </div>

          {matchingVersion && (
            <div className="pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-content">
                <Checkbox
                  id="expense-version-pass-toggle"
                  checked={isVersionPass}
                  onChange={(e) => {
                    setIsVersionPass(e.target.checked)
                  }}
                />
                <span className="font-medium text-primary">
                  버전 패스형 (버전 종료일까지 결제 유예)
                </span>
              </label>
              {isVersionPass && (
                <p className="text-[11px] text-primary mt-1 pl-5">
                  ※ 유효 기간: {matchingVersion.start_date} ~ {matchingVersion.end_date} (버전 종료일 전까지 결제 유예 가능)
                </p>
              )}
            </div>
          )}

          {pickupField}
        </>
      )}
    </>
  )
}
