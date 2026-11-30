import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DesktopResolutionCard } from "./desktop-resolution-card"

const { invoke, isTauri } = vi.hoisted(() => ({
  invoke: vi.fn(),
  isTauri: vi.fn(),
}))

vi.mock("@tauri-apps/api/core", () => ({
  invoke,
  isTauri,
}))

describe("DesktopResolutionCard (R121-B)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isTauri.mockReturnValue(false)
    invoke.mockResolvedValue("900p")
  })

  it("renders nothing and never invokes Tauri commands on web/PWA runtimes", () => {
    isTauri.mockReturnValue(false)
    const { container } = render(<DesktopResolutionCard />)

    expect(container.firstChild).toBeNull()
    expect(invoke).not.toHaveBeenCalled()
  })

  it("loads the saved resolution in Tauri desktop and applies 720p on click", async () => {
    isTauri.mockReturnValue(true)
    invoke.mockResolvedValueOnce("900p").mockResolvedValueOnce("720p")

    render(<DesktopResolutionCard />)

    expect(await screen.findByText("시작 기본 해상도")).toBeTruthy()
    const radio720 = screen.getByRole("radio", { name: /720p \(1280×720\)/ })
    const radio900 = screen.getByRole("radio", { name: /900p \(1600×900\)/ })

    await waitFor(() => expect((radio720 as HTMLButtonElement).disabled).toBe(false))
    expect(invoke).toHaveBeenCalledWith("get_startup_resolution")
    expect(radio900.getAttribute("aria-checked")).toBe("true")
    expect(radio720.getAttribute("aria-checked")).toBe("false")

    fireEvent.click(radio720)

    await waitFor(() => expect(invoke).toHaveBeenCalledWith("set_startup_resolution", { resolution: "720p" }))
    expect(radio720.getAttribute("aria-checked")).toBe("true")
    expect(radio900.getAttribute("aria-checked")).toBe("false")
    expect(screen.getByRole("status").textContent).toContain("720p (1280×720)")
  })

  it("reflects 720p when saved and falls back to 900p on unknown values or errors", async () => {
    isTauri.mockReturnValue(true)
    invoke.mockResolvedValueOnce("720p")

    const { unmount } = render(<DesktopResolutionCard />)
    const radio720 = await screen.findByRole("radio", { name: /720p \(1280×720\)/ })
    await waitFor(() => expect(radio720.getAttribute("aria-checked")).toBe("true"))
    unmount()

    invoke.mockResolvedValueOnce("1080p")
    const { unmount: unmountUnknown } = render(<DesktopResolutionCard />)
    const radio900 = await screen.findByRole("radio", { name: /900p \(1600×900\)/ })
    await waitFor(() => expect((radio900 as HTMLButtonElement).disabled).toBe(false))
    expect(radio900.getAttribute("aria-checked")).toBe("true")
    unmountUnknown()

    invoke.mockRejectedValueOnce(new Error("read failed"))
    render(<DesktopResolutionCard />)
    const fallback900 = await screen.findByRole("radio", { name: /900p \(1600×900\)/ })
    await waitFor(() => expect((fallback900 as HTMLButtonElement).disabled).toBe(false))
    expect(fallback900.getAttribute("aria-checked")).toBe("true")
  })

  it("shows an alert and keeps previous selection when set_startup_resolution fails", async () => {
    isTauri.mockReturnValue(true)
    invoke.mockResolvedValueOnce("900p").mockRejectedValueOnce(new Error("write failed"))

    render(<DesktopResolutionCard />)
    const radio720 = await screen.findByRole("radio", { name: /720p \(1280×720\)/ })
    const radio900 = screen.getByRole("radio", { name: /900p \(1600×900\)/ })
    await waitFor(() => expect((radio720 as HTMLButtonElement).disabled).toBe(false))

    fireEvent.click(radio720)

    expect(await screen.findByRole("alert")).toBeTruthy()
    expect(radio900.getAttribute("aria-checked")).toBe("true")
    expect(radio720.getAttribute("aria-checked")).toBe("false")
  })
})
