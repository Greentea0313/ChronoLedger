import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DesktopAutostartCard } from "./desktop-autostart-card"

const { isTauri, isEnabled, enable, disable } = vi.hoisted(() => ({
  isTauri: vi.fn(),
  isEnabled: vi.fn(),
  enable: vi.fn(),
  disable: vi.fn(),
}))

vi.mock("@tauri-apps/api/core", () => ({
  isTauri,
}))

vi.mock("@tauri-apps/plugin-autostart", () => ({
  isEnabled,
  enable,
  disable,
}))

describe("DesktopAutostartCard (R141)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isTauri.mockReturnValue(false)
    isEnabled.mockResolvedValue(false)
    enable.mockResolvedValue(undefined)
    disable.mockResolvedValue(undefined)
  })

  it("renders nothing and never calls autostart plugin on web/PWA runtimes", () => {
    isTauri.mockReturnValue(false)
    const { container } = render(<DesktopAutostartCard />)

    expect(container.firstChild).toBeNull()
    expect(isEnabled).not.toHaveBeenCalled()
    expect(enable).not.toHaveBeenCalled()
    expect(disable).not.toHaveBeenCalled()
  })

  it("loads initial autostart state (default off) and enables/disables on toggle", async () => {
    isTauri.mockReturnValue(true)
    isEnabled.mockResolvedValueOnce(false)

    render(<DesktopAutostartCard />)

    const toggle = (await screen.findByRole("switch", { name: "부팅 시 자동 실행" })) as HTMLButtonElement
    await waitFor(() => expect(toggle.disabled).toBe(false))
    expect(isEnabled).toHaveBeenCalledTimes(1)
    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(toggle.textContent).toContain("꺼짐")

    fireEvent.click(toggle)
    await waitFor(() => expect(enable).toHaveBeenCalledTimes(1))
    expect(toggle.getAttribute("aria-checked")).toBe("true")
    expect(toggle.textContent).toContain("켜짐")
    expect(screen.getByRole("status").textContent).toContain("켰습니다")

    fireEvent.click(toggle)
    await waitFor(() => expect(disable).toHaveBeenCalledTimes(1))
    expect(toggle.getAttribute("aria-checked")).toBe("false")
    expect(toggle.textContent).toContain("꺼짐")
    expect(screen.getByRole("status").textContent).toContain("껐습니다")
  })

  it("reverts toggle and shows an alert when enable or disable fails", async () => {
    isTauri.mockReturnValue(true)
    isEnabled.mockResolvedValueOnce(true)
    disable.mockRejectedValueOnce(new Error("registry access denied"))

    render(<DesktopAutostartCard />)

    const toggle = (await screen.findByRole("switch", { name: "부팅 시 자동 실행" })) as HTMLButtonElement
    await waitFor(() => expect(toggle.disabled).toBe(false))
    expect(toggle.getAttribute("aria-checked")).toBe("true")

    fireEvent.click(toggle)

    expect(await screen.findByRole("alert")).toBeTruthy()
    expect(toggle.getAttribute("aria-checked")).toBe("true")
    expect(toggle.textContent).toContain("켜짐")
  })
})
