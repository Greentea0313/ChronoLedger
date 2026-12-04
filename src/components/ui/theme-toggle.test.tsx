import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { THEME_STORAGE_KEY, ThemeToggle } from "./theme-toggle"

describe("ThemeToggle", () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it("renders emoji always and hides text label on mobile (< sm)", () => {
    render(<ThemeToggle />)
    const button = screen.getByRole("button", { name: "다크 테마" })
    const label = screen.getByText("다크 테마")

    expect(button.textContent).toContain("🌙")
    expect(label.className).toContain("hidden")
    expect(label.className).toContain("sm:inline")

    fireEvent.click(button)
    expect(screen.getByRole("button", { name: "라이트 테마" }).textContent).toContain("☀️")
    expect(screen.getByText("라이트 테마").className).toContain("hidden")
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light")
  })
})
