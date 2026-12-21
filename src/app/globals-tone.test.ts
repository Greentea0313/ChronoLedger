import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const css = readFileSync(join(__dirname, "globals.css"), "utf8")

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

  it("베타가 꺼진 화면은 지금 렌더 색과 같음: 칸=배경, 픽업 글자=primary, 특별방송=#FF4A42", () => {
    for (const theme of [dark, light]) {
      expect(theme.tile).toBe(theme.bg)
      expect(theme["schedule-pickup"]).toBe(theme.primary)
      expect(theme["schedule-broadcast"]).toBe("255 74 66")
    }
    expect(dark.bg).toBe("15 17 21")
    expect(light.surface).toBe("255 255 255")
  })

  it("베타(data-tone=v2) 값은 명세 §3.2와 같음", () => {
    expect(tokens('html[data-tone="v2"][data-theme="dark"]')).toEqual({
      bg: "21 26 40",
      surface: "31 37 55",
      "surface-2": "39 46 69",
      border: "46 54 80",
      tile: "31 37 55",
      primary: "155 168 255",
      "primary-hover": "175 186 255",
      "schedule-pickup": "155 168 255",
      "schedule-broadcast": "255 122 115",
    })
    expect(tokens('html[data-tone="v2"][data-theme="light"]')).toEqual({
      bg: "239 241 246",
      surface: "245 246 250",
      "surface-2": "241 243 248",
      border: "218 223 233",
      tile: "248 249 252",
      primary: "70 86 190",
      "primary-hover": "56 71 170",
      "schedule-pickup": "70 86 190",
    })
  })

  it("로그인 화면처럼 data-theme을 고정한 하위 영역에도 베타 값이 같은 규칙으로 적용됨", () => {
    for (const theme of ["dark", "light"]) {
      expect(css).toContain(`html[data-tone="v2"][data-theme="${theme}"],\nhtml[data-tone="v2"] [data-theme="${theme}"] {`)
    }
  })
})
