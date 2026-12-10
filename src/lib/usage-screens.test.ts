import { describe, expect, it } from "vitest"
import { getUsageScreenKey } from "./usage-screens"

describe("getUsageScreenKey (R146)", () => {
  it("고정 경로를 화면 키 별칭으로 바꾼다", () => {
    expect(getUsageScreenKey("/dashboard")).toBe("screen:calendar")
    expect(getUsageScreenKey("/dashboard/expenses")).toBe("screen:expenses")
    expect(getUsageScreenKey("/dashboard/games")).toBe("screen:games")
    expect(getUsageScreenKey("/dashboard/characters")).toBe("screen:characters")
    expect(getUsageScreenKey("/dashboard/settings")).toBe("screen:settings")
  })

  it("끝 슬래시는 무시하고 표에 없는 경로·동적 세그먼트는 null이다", () => {
    expect(getUsageScreenKey("/dashboard/expenses/")).toBe("screen:expenses")
    expect(getUsageScreenKey("/dashboard/open-galaxy-store")).toBeNull()
    expect(getUsageScreenKey("/dashboard/games/abc123")).toBeNull()
    expect(getUsageScreenKey("/admin")).toBeNull()
    expect(getUsageScreenKey(null)).toBeNull()
  })
})
