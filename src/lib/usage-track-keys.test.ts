import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { getUsageScreenKey } from "./usage-screens"

// R146 (146-10): 소스의 data-track·trackTab 키가 모두 정적 문자열이고 서버 허용 목록 시드(49개)와 1:1로 맞는지 검사함.
function listSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return listSources(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

const sources = listSources("src").map((file) => ({ file, text: readFileSync(file, "utf8") }))
const migration = readFileSync("sql/migrations/MIGRATION_R146_USAGE_ANALYTICS.sql", "utf8")
const seeded = new Set(Array.from(migration.matchAll(/\('((?:screen|tab|btn):[a-z0-9_.]+)',\s*'/g)).map((m) => m[1]))

describe("사용 통계 키 ↔ 서버 허용 목록 (146-10)", () => {
  it("허용 목록 시드는 49개다", () => {
    expect(seeded.size).toBe(49)
  })

  it("data-track 값은 모두 정적 문자열이고 허용 목록에 있다", () => {
    const used = new Set<string>()
    sources.forEach(({ file, text }) => {
      expect(text.match(/data-track=\{/g) ?? [], `${file}: data-track에 표현식 금지`).toHaveLength(0)
      Array.from(text.matchAll(/data-track="([^"]*)"/g)).forEach((m) => {
        expect(seeded.has(m[1]), `${file}: ${m[1]}`).toBe(true)
        used.add(m[1])
      })
    })
    const buttons = Array.from(seeded).filter((key) => key.startsWith("btn:"))
    expect(buttons.filter((key) => !used.has(key))).toEqual([])
  })

  it("trackTab 키 접두사와 화면 별칭이 허용 목록의 tab·screen 키와 정확히 일치한다", () => {
    const tabs = new Set<string>()
    const text = sources.map((s) => s.text).join("\n")
    // 템플릿 문자열로 만드는 탭 키는 허용된 값 집합으로 전개해 확인함.
    const expandable: Record<string, string[]> = {
      "tab:expenses.${activeTab}": ["expenses", "subscriptions"],
      "tab:characters.${activeTab}": ["roster", "presets"],
      "tab:settings.${activeTab}": ["personal", "notifications"],
      "tab:calendar.sidebar_${nextTab.toLowerCase()}": ["sidebar_schedule", "sidebar_expense", "sidebar_memo"],
    }
    Object.entries(expandable).forEach(([template, values]) => {
      expect(text.includes(`trackTab(\`${template}\`)`), template).toBe(true)
      const prefix = template.slice(0, template.indexOf("${"))
      values.forEach((value) => tabs.add(prefix.replace(/sidebar_$/, "") + value.replace(/^sidebar_/, "sidebar_")))
    })
    const seededTabs = Array.from(seeded).filter((key) => key.startsWith("tab:")).sort()
    expect(Array.from(tabs).sort()).toEqual(seededTabs)

    const screens = ["/dashboard", "/dashboard/expenses", "/dashboard/games", "/dashboard/characters", "/dashboard/settings"].map((p) => getUsageScreenKey(p))
    expect(screens.slice().sort()).toEqual(Array.from(seeded).filter((key) => key.startsWith("screen:")).sort())
  })
})
