import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth-adapter", () => ({ isDesktopRuntime: () => false }))

import {
  CHARACTER_SOURCE_URL_ERROR,
  CHARACTER_SOURCE_URL_MAX_LENGTH,
  getSafeHttpsUrl,
  isMissingCharacterSourceUrlColumnError,
  normalizeHttpsSourceUrl,
} from "./external-url"

describe("normalizeHttpsSourceUrl", () => {
  it("trims whitespace and converts empty values to null", () => {
    expect(normalizeHttpsSourceUrl("")).toEqual({ value: null, error: null })
    expect(normalizeHttpsSourceUrl("   ")).toEqual({ value: null, error: null })
    expect(normalizeHttpsSourceUrl("  https://wiki.example.com/chars?a=1  ")).toEqual({
      value: "https://wiki.example.com/chars?a=1",
      error: null,
    })
  })

  it("accepts URLs up to 2,048 characters and rejects 2,049 characters", () => {
    const base = "https://wiki.example.com/"
    const maxValid = base + "a".repeat(CHARACTER_SOURCE_URL_MAX_LENGTH - base.length)
    expect(normalizeHttpsSourceUrl(maxValid)).toEqual({ value: maxValid, error: null })

    const tooLong = maxValid + "a"
    expect(normalizeHttpsSourceUrl(tooLong)).toEqual({ value: null, error: CHARACTER_SOURCE_URL_ERROR })
  })

  it("rejects non-https schemes, missing hosts, and internal whitespace", () => {
    const invalidCases = [
      "http://wiki.example.com/chars",
      "javascript:alert(1)",
      "data:text/plain,hello",
      "https://",
      "https:///path",
      "https://wiki.example.com/a b",
      "not-a-url",
    ]
    for (const raw of invalidCases) {
      expect(normalizeHttpsSourceUrl(raw)).toEqual({ value: null, error: CHARACTER_SOURCE_URL_ERROR })
    }
  })
})

describe("getSafeHttpsUrl", () => {
  it("returns normalized URL for valid https values and null otherwise", () => {
    expect(getSafeHttpsUrl(null)).toBeNull()
    expect(getSafeHttpsUrl(undefined)).toBeNull()
    expect(getSafeHttpsUrl("http://insecure.example")).toBeNull()
    expect(getSafeHttpsUrl(" https://namu.wiki/w/test ")).toBe("https://namu.wiki/w/test")
  })
})

describe("isMissingCharacterSourceUrlColumnError", () => {
  it("matches PostgreSQL 42703 and PostgREST PGRST204 mentioning character_source_url", () => {
    expect(isMissingCharacterSourceUrlColumnError({ code: "42703", message: 'column "character_source_url" does not exist' })).toBe(true)
    expect(isMissingCharacterSourceUrlColumnError({ code: "PGRST204", message: "Could not find the 'character_source_url' column" })).toBe(true)
    expect(isMissingCharacterSourceUrlColumnError({ code: "42703", message: 'column "daily_reset_time" does not exist' })).toBe(false)
    expect(isMissingCharacterSourceUrlColumnError(null)).toBe(false)
  })
})
