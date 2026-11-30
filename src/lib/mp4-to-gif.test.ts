import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { decompressFrames, parseGIF } from "gifuct-js"
import { convertMp4ToGif, MAX_MP4_INPUT_SIZE } from "@/lib/mp4-to-gif"

describe("convertMp4ToGif", () => {
  let mockDuration = 0.4
  let mockVideoWidth = 320
  let mockVideoHeight = 320
  let mockVideoShouldFail = false

  beforeEach(() => {
    mockDuration = 0.4
    mockVideoWidth = 320
    mockVideoHeight = 320
    mockVideoShouldFail = false

    if (typeof globalThis.ImageData === "undefined") {
      class MockImageData {
        data: Uint8ClampedArray
        width: number
        height: number
        constructor(data: Uint8ClampedArray, width: number, height: number) {
          this.data = data
          this.width = width
          this.height = height
        }
      }
      vi.stubGlobal("ImageData", MockImageData)
    }

    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mp4-test")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})

    const origCreateElement = document.createElement.bind(document)
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName !== "video") {
        return origCreateElement(tagName)
      }
      const listeners = new Map<string, Set<() => void>>()
      const video = {
        muted: false,
        playsInline: false,
        preload: "",
        get videoWidth() {
          return mockVideoWidth
        },
        get videoHeight() {
          return mockVideoHeight
        },
        get duration() {
          return mockDuration
        },
        addEventListener: (type: string, fn: () => void) => {
          if (!listeners.has(type)) listeners.set(type, new Set())
          listeners.get(type)?.add(fn)
        },
        removeEventListener: (type: string, fn: () => void) => {
          listeners.get(type)?.delete(fn)
        },
        removeAttribute: () => {},
        load: () => {},
        set src(_v: string) {
          queueMicrotask(() => {
            const eventName = mockVideoShouldFail ? "error" : "loadedmetadata"
            listeners.get(eventName)?.forEach((fn) => fn())
          })
        },
        set currentTime(_t: number) {
          queueMicrotask(() => {
            listeners.get("seeked")?.forEach((fn) => fn())
          })
        },
      }
      return video as unknown as HTMLVideoElement
    })

    const buffers = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>()
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
      const getBuf = () => {
        const expected = this.width * this.height * 4
        let buf = buffers.get(this)
        if (!buf || buf.length !== expected) {
          buf = new Uint8ClampedArray(expected)
          buffers.set(this, buf)
        }
        return buf
      }
      return {
        clearRect: () => {
          getBuf().fill(0)
        },
        drawImage: () => {
          const dst = getBuf()
          for (let i = 0; i < dst.length; i += 4) {
            dst[i] = 120
            dst[i + 1] = 160
            dst[i + 2] = 240
            dst[i + 3] = 255
          }
        },
        getImageData: (_sx: number, _sy: number, sw: number, sh: number) => {
          return new ImageData(new Uint8ClampedArray(getBuf()), sw, sh)
        },
        putImageData: (img: ImageData) => {
          getBuf().set(img.data.subarray(0, getBuf().length))
        },
      } as unknown as CanvasRenderingContext2D
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("captures MP4 frames and encodes a valid animated GIF under maxBytes", async () => {
    const mp4 = new File([new Uint8Array([0, 0, 0, 24])], "sample.mp4", { type: "video/mp4" })
    const gifBlob = await convertMp4ToGif(mp4, 2 * 1024 * 1024)

    expect(gifBlob.type).toBe("image/gif")
    expect(gifBlob.size).toBeLessThanOrEqual(2 * 1024 * 1024)

    const parsed = parseGIF(await gifBlob.arrayBuffer())
    const frames = decompressFrames(parsed, true)
    expect(frames.length).toBeGreaterThanOrEqual(2)
  })

  it("rejects MP4 files exceeding 15MB or 15 seconds", async () => {
    const tooLarge = new File([new Uint8Array(MAX_MP4_INPUT_SIZE + 1)], "huge.mp4", { type: "video/mp4" })
    await expect(convertMp4ToGif(tooLarge, 2 * 1024 * 1024)).rejects.toThrow("MP4 파일은 15MB 이하만 업로드 가능합니다.")

    mockDuration = 16
    const tooLong = new File([new Uint8Array([0, 0, 0, 24])], "long.mp4", { type: "video/mp4" })
    await expect(convertMp4ToGif(tooLong, 2 * 1024 * 1024)).rejects.toThrow("15초 이하의 MP4 동영상만 GIF로 변환할 수 있습니다.")
  })
})
