import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { getPublicCatalog } = vi.hoisted(() => ({ getPublicCatalog: vi.fn() }))
vi.mock("@/lib/public-catalog", async () => ({
  ...(await vi.importActual<typeof import("@/lib/public-catalog")>("@/lib/public-catalog")),
  getPublicCatalog,
}))

import robots from "./robots"
import sitemap from "./sitemap"

describe("sitemap·robots (P7·P8, 116-5)", () => {
  beforeEach(() => {
    getPublicCatalog.mockReset().mockResolvedValue({
      games: [
        { id: "g1", name: "게임A", default_icon_url: null },
        { id: "g2", name: "게임B", default_icon_url: null },
      ],
      schedulesByGame: new Map([["g1", [{ id: "s1", updated_at: "2026-11-01T00:00:00Z" }]]]),
      characterNames: new Map(),
    })
  })

  afterEach(() => vi.unstubAllEnvs())

  it("사이트 주소가 있으면 목록·게임 페이지를 담고 lastModified는 일정 최신 시각이다", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gachanote.example")
    const entries = await sitemap()
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://gachanote.example/",
      "https://gachanote.example/games",
      "https://gachanote.example/privacy",
      "https://gachanote.example/games/g1",
      "https://gachanote.example/games/g2",
    ])
    expect(entries[3].lastModified).toBe("2026-11-01T00:00:00Z")
    expect(entries[4].lastModified).toBeUndefined()
  })

  it("사이트 주소가 없으면 항목을 만들지 않고 경고만 남긴다", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    expect(await sitemap()).toEqual([])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("NEXT_PUBLIC_SITE_URL"))
    expect(getPublicCatalog).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it("robots는 /games만 허용하고 앱 화면을 막으며 사이트 주소가 있을 때만 sitemap 줄을 둔다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gachanote.example")
    const withSite = robots()
    expect(withSite.rules).toEqual({ userAgent: "*", allow: ["/games"], disallow: ["/dashboard", "/admin", "/auth"] })
    expect(withSite.sitemap).toBe("https://gachanote.example/sitemap.xml")

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "")
    expect(robots().sitemap).toBeUndefined()
  })
})
