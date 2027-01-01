import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// Windows checkouts use CRLF line endings; selectors below contain "\n".
const css = readFileSync(join(__dirname, "globals.css"), "utf8").replace(/\r\n/g, "\n")

/** Custom properties declared in the first rule whose selector list starts with `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector)
  expect(start).toBeGreaterThanOrEqual(0)
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start))
  return Object.fromEntries(Array.from(body.matchAll(/--([\w-]+):\s*([^;]+);/g), (m) => [m[1], m[2].trim()]))
}

describe("R154 기본 톤 토큰", () => {
  const dark = tokens(":root,\n[data-theme=\"dark\"]")
  const light = tokens("[data-theme=\"light\"] {")

  it("베타가 꺼진 화면은 지금 렌더 색과 같음: 칸=배경, 픽업 글자=primary, 특별방송=#FF4A42, 필터 칩=기존 토큰", () => {
    for (const theme of [dark, light]) {
      expect(theme.tile).toBe(theme.bg)
      expect(theme["schedule-pickup"]).toBe(theme.primary)
      expect(theme["schedule-broadcast"]).toBe("255 74 66")
      expect(theme["schedule-broadcast-dot"]).toBe("255 74 66")
    }
    expect(tokens(":root,\n[data-theme] {")).toEqual({
      "chip-bg": "var(--surface-2)",
      "chip-text": "var(--text-secondary)",
      "chip-border": "var(--control-border)",
      "chip-active-bg": "var(--primary)",
      "chip-active-text": "var(--on-primary)",
      "chip-active-border": "var(--primary)",
    })
    expect(dark.bg).toBe("15 17 21")
    expect(light.surface).toBe("255 255 255")
  })

  it("베타(data-tone=v2) 값은 명세 §3.2와 같음", () => {
    expect(tokens('html[data-tone="v2"][data-theme="dark"]')).toEqual({
      bg: "27 29 33",
      surface: "33 35 40",
      "surface-2": "42 45 51",
      border: "52 55 62",
      tile: "35 37 42",
      primary: "155 168 255",
      "primary-hover": "175 186 255",
      "schedule-pickup": "155 168 255",
      "schedule-broadcast": "255 145 138",
      "schedule-broadcast-dot": "255 122 115",
      danger: "255 140 143",
      "schedule-other": "255 140 102",
      "chip-bg": "39 41 47",
      "chip-text": "179 187 200",
      "chip-border": "62 65 73",
      "chip-active-bg": "43 53 102",
      "chip-active-text": "212 217 255",
      "chip-active-border": "74 86 160",
    })
    expect(tokens('html[data-tone="v2"][data-theme="light"]')).toEqual({
      bg: "239 241 246",
      surface: "245 246 250",
      "surface-2": "241 243 248",
      border: "210 215 226",
      tile: "248 249 252",
      primary: "70 86 190",
      "primary-hover": "56 71 170",
      "schedule-pickup": "70 86 190",
      "schedule-broadcast": "180 28 24",
      "schedule-other": "165 52 20",
      success: "6 102 68",
      warning: "112 72 0",
      "chip-bg": "212 217 227",
      "chip-text": "52 59 75",
      "chip-border": "180 188 203",
      "chip-active-bg": "223 227 251",
      "chip-active-text": "47 59 166",
      "chip-active-border": "185 193 242",
      "chip-icon-backdrop": "75 83 104",
    })
  })

  it("필터 칩 선택 표시(체크·굵게)는 베타에서만 보임", () => {
    expect(css).toMatch(/\.chip-selected-check \{\n  display: none;\n\}/)
    expect(css).toContain('html[data-tone="v2"] .chip-selected-check {\n  display: inline-block;')
    expect(css).toContain('html[data-tone="v2"] .filter-chip[aria-pressed="true"] {\n  font-weight: 600;')
  })

  it("라이트 베타에서만 필터 아이콘에 어두운 원형 바탕을 깔아 흰 아이콘이 보이게 함", () => {
    const rule = 'html[data-tone="v2"][data-theme="light"] .chip-option-icon,\nhtml[data-tone="v2"] [data-theme="light"] .chip-option-icon {'
    expect(css).toContain(rule)
    expect(css.slice(css.indexOf(rule))).toMatch(/^[^}]*background-color: rgb\(var\(--chip-icon-backdrop\)\);/)
    expect(css.match(/\.chip-option-icon/g)).toHaveLength(2)
  })

  it("로그인 화면처럼 data-theme을 고정한 하위 영역에도 베타 값이 같은 규칙으로 적용됨", () => {
    for (const theme of ["dark", "light"]) {
      expect(css).toContain(`html[data-tone="v2"][data-theme="${theme}"],\nhtml[data-tone="v2"] [data-theme="${theme}"] {`)
    }
  })
})
