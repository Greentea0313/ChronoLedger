import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { BrandLogo } from "./brand-logo"

describe("BrandLogo", () => {
  it("is announced once as an image named 가챠노트", () => {
    render(<BrandLogo />)
    expect(screen.getByRole("img", { name: "가챠노트" })).toBeTruthy()
  })

  it("keeps the accessible name 가챠노트 for the heading and link that wrap it (R126-REV-001)", () => {
    render(
      <>
        <h2>
          <BrandLogo />
        </h2>
        <a href="/dashboard">
          <BrandLogo />
        </a>
      </>,
    )
    expect(screen.getByRole("heading", { name: "가챠노트" })).toBeTruthy()
    expect(screen.getByRole("link", { name: "가챠노트" })).toBeTruthy()
  })

  it("clips the inner-outline strokes to the glyph shape with a unique id per instance", () => {
    const { container } = render(
      <>
        <BrandLogo />
        <BrandLogo />
      </>,
    )
    const clipIds = Array.from(container.querySelectorAll("clipPath")).map((node) => node.id)
    expect(clipIds).toHaveLength(2)
    expect(new Set(clipIds).size).toBe(2)
    clipIds.forEach((id) => expect(id).toMatch(/^brand-logo-[a-zA-Z0-9_-]+$/))

    const clipped = Array.from(container.querySelectorAll("g[clip-path]"))
    expect(clipped.map((node) => node.getAttribute("clip-path"))).toEqual(clipIds.map((id) => `url(#${id})`))
    const strokes = clipped[0].querySelectorAll("text")
    expect(strokes[0].getAttribute("stroke")).toBe("#ffffff")
    expect(strokes[0].getAttribute("stroke-width")).toBe("9")
    expect(strokes[1].getAttribute("stroke-width")).toBe("5")
  })
})
