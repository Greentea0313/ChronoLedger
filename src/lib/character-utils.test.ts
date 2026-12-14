import { describe, expect, it } from "vitest"
import {
  EMPTY_CHARACTER_FILTERS,
  filterCharacters,
  isCharacterSupported,
  isCharacterTemplateActive,
  buildCharacterSections,
  sortCharactersByClassification,
  moveFavoriteCharacter,
  assignAxisKey,
  splitCommaList,
  validateClassificationTemplate,
  normalizeClassificationSchema,
  normalizeMaxBreakthrough,
  normalizeMaxPresetSlots,
  splitCharacterRosterSections,
  getRarityBulkTargets,
  type CharacterFilters,
  type ClassificationSchema,
  type GameCharacter,
} from "./character-utils"

const schema: ClassificationSchema = {
  rarities: ["5★", "4★"],
  axes: [
    { key: "element", label: "속성", options: ["화염", "얼음"] },
    { key: "role", label: "직업", options: ["딜러", "서포터"] },
  ],
}

function makeCharacter(id: string, name: string, rarity: string | null, attributes: Record<string, string> = {}): GameCharacter {
  return { id, game_id: "game-1", name, rarity, attributes, default_icon_url: null }
}

const characters = [
  makeCharacter("c1", "아케론", "5★", { element: "얼음", role: "딜러" }),
  makeCharacter("c2", "칼리", "4★", { element: "화염", role: "서포터" }),
  makeCharacter("c3", "옛날캐릭터", "3★", { element: "바람", role: "딜러" }),
  makeCharacter("c4", "미분류", null, {}),
]
const owned = new Set(["c1", "c3"])
const isOwned = (id: string) => owned.has(id)

function run(filters: Partial<CharacterFilters>): string[] {
  return filterCharacters(characters, { ...EMPTY_CHARACTER_FILTERS, ...filters }, schema, isOwned).map((c) => c.id)
}

describe("normalizeClassificationSchema", () => {
  it("returns an empty schema for malformed values", () => {
    expect(normalizeClassificationSchema(null)).toEqual({ character_label: "캐릭터", rarities: [], axes: [] })
    expect(normalizeClassificationSchema([])).toEqual({ character_label: "캐릭터", rarities: [], axes: [] })
    expect(normalizeClassificationSchema("x")).toEqual({ character_label: "캐릭터", rarities: [], axes: [] })
  })

  it("keeps valid parts and drops invalid axes and options", () => {
    expect(
      normalizeClassificationSchema({
        rarities: ["5★", 4, null],
        axes: [{ key: "e", label: "속성", options: ["a", 1] }, { key: 1 }, "bad"],
      }),
    ).toEqual({ character_label: "캐릭터", rarities: ["5★"], axes: [{ key: "e", label: "속성", options: ["a"] }] })
  })
})

describe("normalizeMaxPresetSlots", () => {
  it("defaults to 4 for missing or out-of-range values", () => {
    expect(normalizeMaxPresetSlots(undefined)).toBe(4)
    expect(normalizeMaxPresetSlots(null)).toBe(4)
    expect(normalizeMaxPresetSlots(0)).toBe(4)
    expect(normalizeMaxPresetSlots(13)).toBe(4)
    expect(normalizeMaxPresetSlots(6)).toBe(6)
  })
})

describe("filterCharacters", () => {
  it("combines filters on all three axes (R117)", () => {
    const threeAxis: ClassificationSchema = {
      character_label: "캐릭터",
      rarities: [],
      axes: [
        { key: "class1", label: "속성", options: ["불", "물"] },
        { key: "class2", label: "무기", options: ["검", "활"] },
        { key: "class3", label: "역할", options: ["딜러", "힐러"] },
      ],
    }
    const make = (id: string, attributes: Record<string, string>): GameCharacter => ({
      id, game_id: "g", name: id, default_icon_url: null, rarity: null, attributes,
    })
    const characters = [
      make("a", { class1: "물", class2: "활", class3: "힐러" }),
      make("b", { class1: "물", class2: "활", class3: "딜러" }),
      make("c", { class1: "불", class2: "검", class3: "힐러" }),
      make("d", { class1: "물", class2: "활" }),
    ]
    const ids = (axes: Record<string, string>) =>
      filterCharacters(characters, { ...EMPTY_CHARACTER_FILTERS, axes }, threeAxis, () => false).map((c) => c.id)
    expect(ids({ class3: "힐러" })).toEqual(["a", "c"])
    expect(ids({ class1: "물", class2: "활", class3: "힐러" })).toEqual(["a"])
  })

  it("filters by ownership", () => {
    expect(run({ ownership: "owned" })).toEqual(["c1", "c3"])
    expect(run({ ownership: "unowned" })).toEqual(["c2", "c4"])
  })

  it("filters by rarity", () => {
    expect(run({ rarity: "5★" })).toEqual(["c1"])
  })

  it("filters by classification axis", () => {
    expect(run({ axes: { element: "화염" } })).toEqual(["c2"])
  })

  it("combines filters and searches by name", () => {
    expect(run({ ownership: "owned", axes: { role: "딜러" } })).toEqual(["c1", "c3"])
    expect(run({ query: "  칼리 " })).toEqual(["c2"])
    expect(run({ query: "없는이름" })).toEqual([])
  })
})

describe("breakthrough and favorites", () => {
  it("normalizes max_breakthrough to 0..12 and defaults to 6", () => {
    expect(normalizeMaxBreakthrough(0)).toBe(0)
    expect(normalizeMaxBreakthrough(12)).toBe(12)
    expect(normalizeMaxBreakthrough(13)).toBe(6)
    expect(normalizeMaxBreakthrough(-1)).toBe(6)
    expect(normalizeMaxBreakthrough(2.5)).toBe(6)
    expect(normalizeMaxBreakthrough(undefined)).toBe(6)
  })

  it("splits roster entries into exclusive sections and preserves favorite order", () => {
    const entries = [
      { ...makeCharacter("a", "다", null), isOwned: true, isFavorite: true, favoriteSortOrder: 2 },
      { ...makeCharacter("b", "가", null), isOwned: true, isFavorite: false, favoriteSortOrder: null },
      { ...makeCharacter("c", "나", null), isOwned: false, isFavorite: true, favoriteSortOrder: 1 },
      { ...makeCharacter("d", "라", null), isOwned: true, isFavorite: true, favoriteSortOrder: 1 },
    ]
    const sections = splitCharacterRosterSections(entries)

    expect(sections.favorites.map((entry) => entry.id)).toEqual(["d", "a"])
    expect(sections.owned.map((entry) => entry.id)).toEqual(["b"])
    expect(sections.unowned.map((entry) => entry.id)).toEqual(["c"])
    expect(new Set(Object.values(sections).flat().map((entry) => entry.id)).size).toBe(4)
  })

  it("moves favorite order without mutating the input", () => {
    const ids = ["a", "b", "c"]
    expect(moveFavoriteCharacter(ids, 2, 0)).toEqual(["c", "a", "b"])
    expect(moveFavoriteCharacter(ids, -1, 0)).toEqual(ids)
    expect(ids).toEqual(["a", "b", "c"])
  })
})


describe("R52 character template helpers", () => {
  it("normalizes the character label and caps visible axes at three (R117)", () => {
    expect(normalizeClassificationSchema({ character_label: "  요원 ", rarities: [], axes: [] }).character_label).toBe("요원")
    expect(normalizeClassificationSchema({ character_label: "  ", rarities: [], axes: [] }).character_label).toBe("캐릭터")
    const extra = [{ key: "third", label: "third", options: ["x"] }, { key: "fourth", label: "fourth", options: ["y"] }]
    expect(normalizeClassificationSchema({ rarities: [], axes: [schema.axes[0], schema.axes[1], ...extra] }).axes).toHaveLength(3)
  })

  it("treats a game with rarities or existing characters as template-active", () => {
    expect(isCharacterTemplateActive({ classification_schema: { rarities: ["5★"], axes: [] } }, 0)).toBe(true)
    expect(isCharacterTemplateActive({ classification_schema: { rarities: [], axes: [] } }, 2)).toBe(true)
    expect(isCharacterTemplateActive({ classification_schema: { rarities: [], axes: [] } }, 0)).toBe(false)
    expect(isCharacterTemplateActive(null, 1)).toBe(true)
  })

  it("supports games with at least one character", () => {
    expect(isCharacterSupported(1)).toBe(true)
    expect(isCharacterSupported(0)).toBe(false)
  })
})

describe("splitCommaList", () => {
  it("trims items, drops blanks and keeps duplicates for validation", () => {
    expect(splitCommaList(" 5★ , ,4★,,5★ ")).toEqual(["5★", "4★", "5★"])
    expect(splitCommaList("")).toEqual([])
  })
})

describe("assignAxisKey", () => {
  it("hands out class1 then class2 and reuses a freed key instead of repeating one", () => {
    expect(assignAxisKey([])).toBe("class1")
    expect(assignAxisKey(["class1"])).toBe("class2")
    // class1 was deleted while class2 stayed: the next new axis must not collide with class2.
    expect(assignAxisKey(["class2"])).toBe("class1")
    expect(assignAxisKey(["element"])).toBe("class1")
  })

  it("keeps generating unique keys when both defaults are taken", () => {
    expect(assignAxisKey(["class1", "class2"])).toBe("class3")
    expect(assignAxisKey(["class1", "class2", "class3"])).toBe("class4")
  })
})

describe("validateClassificationTemplate", () => {
  const axis = (overrides: Partial<{ key: string; label: string; options: string[] }> = {}) => ({
    key: "class1",
    label: "속성",
    options: ["불", "물"],
    ...overrides,
  })
  const valid = { characterLabel: "공명자", rarities: ["5성", "4성"], axes: [axis(), axis({ key: "class2", label: "무기", options: ["검"] })] }

  it("accepts a valid template and an empty one when ranks are not required", () => {
    expect(validateClassificationTemplate(valid, { requireRarities: true })).toBeNull()
    expect(validateClassificationTemplate({ characterLabel: "", rarities: [], axes: [] })).toBeNull()
  })

  it("requires at least one rank only in the template flow", () => {
    const noRanks = { ...valid, rarities: [] }
    expect(validateClassificationTemplate(noRanks, { requireRarities: true })).toBe("등급 목록을 1개 이상 입력해 주세요.")
    expect(validateClassificationTemplate(noRanks)).toBeNull()
  })

  it("enforces label, rank count/length and rank duplicates", () => {
    expect(validateClassificationTemplate({ ...valid, characterLabel: "가".repeat(21) })).toContain("20자 이내")
    expect(validateClassificationTemplate({ ...valid, rarities: Array.from({ length: 11 }, (_, i) => `R${i}`) })).toContain("최대 10개")
    expect(validateClassificationTemplate({ ...valid, rarities: ["가".repeat(21)] })).toContain("각 20자 이내")
    expect(validateClassificationTemplate({ ...valid, rarities: ["5성", "4성", "5성"] })).toBe("등급 '5성'이(가) 중복되었습니다.")
    expect(validateClassificationTemplate({ ...valid, rarities: Array.from({ length: 10 }, (_, i) => `R${i}`) })).toBeNull()
  })

  it("limits axes to three with a 1~30 character name (R117)", () => {
    expect(validateClassificationTemplate({ ...valid, axes: [axis(), axis({ key: "class2" }), axis({ key: "class3" })] })).toBeNull()
    expect(
      validateClassificationTemplate({ ...valid, axes: [axis(), axis({ key: "class2" }), axis({ key: "class3" }), axis({ key: "class4" })] }),
    ).toBe("분류 기준은 최대 3개까지 설정할 수 있습니다.")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ label: " " })] })).toBe("분류 기준 1의 이름을 1~30자로 입력해 주세요.")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ label: "가".repeat(31) })] })).toContain("1~30자")
  })

  it("validates option count (1~20), length (<=30) and duplicates per axis", () => {
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ options: [] })] })).toBe("분류 기준 1(속성)의 선택지를 1개 이상 입력해 주세요.")
    const twentyOne = Array.from({ length: 21 }, (_, i) => `옵션${i}`)
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ options: twentyOne })] })).toContain("최대 20개")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ options: twentyOne.slice(0, 20) })] })).toBeNull()
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ options: ["가".repeat(31)] })] })).toContain("각 30자 이내")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ options: ["불", "물", "불"] })] })).toBe("분류 기준 1(속성)의 선택지 '불'이(가) 중복되었습니다.")
    expect(validateClassificationTemplate({ ...valid, axes: [axis(), axis({ key: "class2", label: "무기", options: ["검", "검"] })] })).toContain("분류 기준 2(무기)")
  })

  it("rejects invalid or duplicated internal axis keys with guidance to recreate the axis", () => {
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ key: "Bad Key" })] })).toContain("내부 키가 올바르지 않거나 중복")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ key: "x".repeat(25) })] })).toContain("내부 키")
    expect(validateClassificationTemplate({ ...valid, axes: [axis(), axis({ label: "무기" })] })).toContain("분류 기준 2")
    expect(validateClassificationTemplate({ ...valid, axes: [axis({ key: "element" })] })).toBeNull()
  })
})

describe("buildCharacterSections", () => {
  const char = (id: string, name: string) => ({ id, game_id: "g", name, rarity: null, attributes: {}, default_icon_url: null })
  const state = (overrides: Partial<{ is_owned: boolean; is_favorite: boolean; favorite_sort_order: number | null }>) => ({
    is_owned: true,
    is_favorite: false,
    favorite_sort_order: null,
    breakthrough_level: 0,
    custom_icon_path: null,
    ...overrides,
  })

  it("splits into favorites (by saved order), owned and unowned (by name) without overlap", () => {
    const characters = [char("a", "다"), char("b", "나"), char("c", "가"), char("d", "라"), char("e", "마")]
    const sections = buildCharacterSections(characters, {
      a: state({ is_favorite: true, favorite_sort_order: 2 }),
      b: state({ is_favorite: true, favorite_sort_order: 1 }),
      c: state({}),
      d: state({ is_owned: false }),
    })
    expect(sections.favorites.map((c) => c.id)).toEqual(["b", "a"])
    expect(sections.owned.map((c) => c.id)).toEqual(["c"])
    expect(sections.unowned.map((c) => c.id)).toEqual(["d", "e"])
  })

  it("treats an unowned favorite as unowned and puts favorites without an order last by name", () => {
    const characters = [char("a", "다"), char("b", "나"), char("c", "가")]
    const sections = buildCharacterSections(characters, {
      a: state({ is_owned: false, is_favorite: true, favorite_sort_order: 1 }),
      b: state({ is_favorite: true }),
      c: state({ is_favorite: true, favorite_sort_order: 5 }),
    })
    expect(sections.favorites.map((c) => c.id)).toEqual(["c", "b"])
    expect(sections.unowned.map((c) => c.id)).toEqual(["a"])
  })
})

describe("sortCharactersByClassification (R83)", () => {
  const ids = (list: GameCharacter[]) => list.map((c) => c.id)

  it("orders by the first axis option order, then name (ko), then id", () => {
    const list = [
      makeCharacter("a", "다", null, { element: "얼음" }),
      makeCharacter("b", "나", null, { element: "화염" }),
      makeCharacter("c", "가", null, { element: "얼음" }),
      makeCharacter("d", "라", null, { element: "화염" }),
    ]
    expect(ids(sortCharactersByClassification(list, schema))).toEqual(["b", "d", "c", "a"])
  })

  it("uses id as the last tie-breaker for identical names", () => {
    const list = [makeCharacter("z", "같음", null, { element: "화염" }), makeCharacter("y", "같음", null, { element: "화염" })]
    expect(ids(sortCharactersByClassification(list, schema))).toEqual(["y", "z"])
  })

  it("puts a missing or unregistered first-axis value last, still sorted by name", () => {
    const list = [
      makeCharacter("a", "라", null, {}),
      makeCharacter("b", "나", null, { element: "바람" }),
      makeCharacter("c", "다", null, { element: "얼음" }),
      makeCharacter("d", "가", null, { element: "" }),
    ]
    expect(ids(sortCharactersByClassification(list, schema))).toEqual(["c", "d", "b", "a"])
  })

  it("sorts by name only for a game without axes or without a schema", () => {
    const list = [makeCharacter("a", "다", null, { element: "화염" }), makeCharacter("b", "가", null, { element: "얼음" })]
    expect(ids(sortCharactersByClassification(list, { rarities: [], axes: [] }))).toEqual(["b", "a"])
    expect(ids(sortCharactersByClassification(list))).toEqual(["b", "a"])
    expect(ids(sortCharactersByClassification(list, null))).toEqual(["b", "a"])
  })

  it("ignores rarity and does not mutate the input", () => {
    const list = [makeCharacter("a", "가", "4★", { element: "화염" }), makeCharacter("b", "나", "5★", { element: "화염" })]
    const copy = [...list]
    expect(ids(sortCharactersByClassification(list, schema))).toEqual(["a", "b"])
    expect(list).toEqual(copy)
  })
})

describe("buildCharacterSections with a schema (R83)", () => {
  const chars = [
    makeCharacter("a", "가", null, { element: "얼음" }),
    makeCharacter("b", "나", null, { element: "화염" }),
    makeCharacter("c", "다", null, { element: "얼음" }),
    makeCharacter("d", "라", null, { element: "화염" }),
  ]
  const st = (o: Partial<{ is_owned: boolean; is_favorite: boolean; favorite_sort_order: number | null }>) => ({
    is_owned: true,
    is_favorite: false,
    favorite_sort_order: null,
    breakthrough_level: 0,
    custom_icon_path: null,
    ...o,
  })

  it("sorts owned and unowned by classification but keeps favorites in their saved order", () => {
    const sections = buildCharacterSections(
      chars,
      { a: st({ is_favorite: true, favorite_sort_order: 2 }), c: st({ is_favorite: true, favorite_sort_order: 1 }), b: st({}), d: st({ is_owned: false }) },
      schema,
    )
    expect(sections.favorites.map((c) => c.id)).toEqual(["c", "a"])
    expect(sections.owned.map((c) => c.id)).toEqual(["b"])
    expect(sections.unowned.map((c) => c.id)).toEqual(["d"])
  })

  it("orders the unowned section by the first axis then name", () => {
    const sections = buildCharacterSections(chars, {}, schema)
    expect(sections.unowned.map((c) => c.id)).toEqual(["b", "d", "a", "c"])
  })
})

describe("getRarityBulkTargets", () => {
  const st = (o: Partial<{ is_owned: boolean; is_favorite: boolean }>) => ({
    is_owned: false,
    is_favorite: false,
    favorite_sort_order: null,
    breakthrough_level: 0,
    custom_icon_path: null,
    ...o,
  })

  it("collects unowned and missing-state characters into toOwn and excludes other/null rarities", () => {
    const roster = [
      makeCharacter("s1", "가", "5★"),
      makeCharacter("s2", "나", "5★"),
      makeCharacter("s3", "다", "5★"),
      makeCharacter("f1", "라", "4★"),
      makeCharacter("x1", "마", "3★"),
      makeCharacter("n1", "바", null),
    ]
    const states = {
      s1: st({ is_owned: true, is_favorite: true }),
      s2: st({ is_owned: false }),
      // s3 has no state row
      f1: st({ is_owned: false }),
    }
    expect(getRarityBulkTargets(roster, states, "5★")).toEqual({
      toOwn: ["s2", "s3"],
      toUnown: ["s1"],
      favoriteCount: 1,
    })
  })

  it("counts all owned and favorite characters when everyone in the rarity is owned", () => {
    const roster = [
      makeCharacter("s1", "가", "5★"),
      makeCharacter("s2", "나", "5★"),
      makeCharacter("s3", "다", "5★"),
    ]
    const states = {
      s1: st({ is_owned: true, is_favorite: true }),
      s2: st({ is_owned: true, is_favorite: false }),
      s3: st({ is_owned: true, is_favorite: true }),
    }
    expect(getRarityBulkTargets(roster, states, "5★")).toEqual({
      toOwn: [],
      toUnown: ["s1", "s2", "s3"],
      favoriteCount: 2,
    })
  })

  it("returns empty targets for empty rarity or unmatched rarity", () => {
    expect(getRarityBulkTargets(characters, {}, "")).toEqual({ toOwn: [], toUnown: [], favoriteCount: 0 })
    expect(getRarityBulkTargets(characters, {}, "SSR")).toEqual({ toOwn: [], toUnown: [], favoriteCount: 0 })
  })
})
