import "@testing-library/jest-dom/vitest"
import { render, screen } from "@testing-library/react"
import { useEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }))
vi.mock("@/lib/auth-context", () => ({ useAuth }))
const { graduated } = vi.hoisted(() => ({ graduated: new Set<string>() }))
vi.mock("@/lib/beta-features", () => ({ isBetaFeatureGraduated: (id: string) => graduated.has(id) }))

import { ADMIN_BETA_PREVIEW_STORAGE_KEY } from "@/lib/use-beta-features"
import { BetaFeatureGate } from "./beta-feature-gate"

const listener = vi.fn()

function BetaFeature() {
  useEffect(() => {
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])
  return <div data-testid="beta-feature">beta</div>
}

function Broken(): JSX.Element {
  throw new Error("boom")
}

function Screen({ broken = false }: { broken?: boolean }) {
  return (
    <main>
      <p>alpha-body</p>
      <BetaFeatureGate feature="guided-tour">{broken ? <Broken /> : <BetaFeature />}</BetaFeatureGate>
    </main>
  )
}

const auth = (overrides: Record<string, unknown>) => ({
  user: { id: "u1" },
  role: "admin",
  isLoading: false,
  isProfileLoading: false,
  ...overrides,
})

describe("BetaFeatureGate (R149 D9 required cases)", () => {
  let addListener: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    useAuth.mockReset()
    listener.mockReset()
    graduated.clear()
    window.localStorage.clear()
    addListener = vi.spyOn(window, "addEventListener")
  })

  afterEach(() => {
    addListener.mockRestore()
    vi.unstubAllEnvs()
  })

  const betaListenerCount = () => addListener.mock.calls.filter((call: unknown[]) => call[1] === listener).length

  it("① production + regular user or guest: no beta DOM and no beta listener", () => {
    window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
    for (const overrides of [{ role: "user" }, { user: null, role: null }]) {
      useAuth.mockReturnValue(auth(overrides))
      const view = render(<Screen />)
      expect(screen.getByText("alpha-body")).toBeInTheDocument()
      expect(screen.queryByTestId("beta-feature")).toBeNull()
      view.unmount()
    }
    expect(betaListenerCount()).toBe(0)
  })

  it("② production + admin with the preview switch off: no beta DOM", () => {
    useAuth.mockReturnValue(auth({}))
    render(<Screen />)
    expect(screen.queryByTestId("beta-feature")).toBeNull()
    expect(betaListenerCount()).toBe(0)
  })

  it("③ beta build or production admin with the switch on: renders, and a throwing child keeps the alpha body", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      useAuth.mockReturnValue(auth({}))
      window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
      const admin = render(<Screen />)
      expect(screen.getByTestId("beta-feature")).toBeInTheDocument()
      expect(betaListenerCount()).toBe(1)
      admin.unmount()

      window.localStorage.clear()
      vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "beta")
      useAuth.mockReturnValue(auth({ role: "user" }))
      const beta = render(<Screen />)
      expect(screen.getByTestId("beta-feature")).toBeInTheDocument()
      beta.unmount()

      render(<Screen broken />)
      expect(screen.getByText("alpha-body")).toBeInTheDocument()
      expect(errorSpy).toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it("④ graduated (registry status alpha): renders for a production regular user and guest (R149 D10)", () => {
    graduated.add("guided-tour")
    for (const overrides of [{ role: "user" }, { user: null, role: null }]) {
      useAuth.mockReturnValue(auth(overrides))
      const view = render(<Screen />)
      expect(screen.getByTestId("beta-feature")).toBeInTheDocument()
      view.unmount()
    }
    expect(betaListenerCount()).toBe(2)
  })

  it("④ graduated: a throwing child still keeps the alpha body", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      graduated.add("guided-tour")
      useAuth.mockReturnValue(auth({ role: "user" }))
      render(<Screen broken />)
      expect(screen.getByText("alpha-body")).toBeInTheDocument()
      expect(errorSpy).toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it("renders the fallback while beta features are off", () => {
    useAuth.mockReturnValue(auth({ role: "user" }))
    render(<BetaFeatureGate feature="guided-tour" fallback={<p>redirecting</p>}><BetaFeature /></BetaFeatureGate>)
    expect(screen.getByText("redirecting")).toBeInTheDocument()
  })

  it("R153: a throwing child renders the given fallback instead of nothing (beta on)", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      useAuth.mockReturnValue(auth({}))
      window.localStorage.setItem(ADMIN_BETA_PREVIEW_STORAGE_KEY, "1")
      render(<BetaFeatureGate feature="guided-tour" fallback={<p>current-list</p>}><Broken /></BetaFeatureGate>)
      expect(screen.getByText("current-list")).toBeInTheDocument()
    } finally {
      errorSpy.mockRestore()
    }
  })
})
