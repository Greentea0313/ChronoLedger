import { describe, expect, it, vi, beforeEach, afterEach } from "vitest"
import { decompressFrames, parseGIF } from "gifuct-js"
import { applyPalette, GIFEncoder, quantize } from "gifenc"
import { compressGifToLimit } from "@/lib/gif-compressor"

function buildTestAnimatedGif(width: number, height: number, frameCount: number): Uint8Array {
  const gif = GIFEncoder()
  for (let f = 0; f < frameCount; f += 1) {
    const rgba = new Uint8ClampedArray(width * height * 4)
    for (let i = 0; i < width * height; i += 1) {
      rgba[i * 4] = (f * 60 + (i % width)) % 255
      rgba[i * 4 + 1] = (f * 90 + Math.floor(i / width)) % 255
      rgba[i * 4 + 2] = 180
      rgba[i * 4 + 3] = 255
    }
    const palette = quantize(rgba, 64, { format: "rgba4444", oneBitAlpha: true })
    const index = applyPalette(rgba, palette, "rgba4444")
    gif.writeFrame(index, width, height, { palette, delay: 80, repeat: f === 0 ? 0 : undefined })
  }
  gif.finish()
  return gif.bytes()
}

describe("compressGifToLimit", () => {
  beforeEach(() => {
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
        putImageData: (img: ImageData, dx: number, dy: number) => {
          const dst = getBuf()
          const dw = this.width
          for (let y = 0; y < img.height; y += 1) {
            for (let x = 0; x < img.width; x += 1) {
              const si = (y * img.width + x) * 4
              const di = ((dy + y) * dw + (dx + x)) * 4
              if (di >= 0 && di + 3 < dst.length) {
                dst[di] = img.data[si]
                dst[di + 1] = img.data[si + 1]
                dst[di + 2] = img.data[si + 2]
                dst[di + 3] = img.data[si + 3]
              }
            }
          }
        },
        getImageData: (sx: number, sy: number, sw: number, sh: number) => {
          const src = getBuf()
          const out = new Uint8ClampedArray(sw * sh * 4)
          for (let y = 0; y < sh; y += 1) {
            for (let x = 0; x < sw; x += 1) {
              const si = ((sy + y) * this.width + (sx + x)) * 4
              const di = (y * sw + x) * 4
              out[di] = src[si]
              out[di + 1] = src[si + 1]
              out[di + 2] = src[si + 2]
              out[di + 3] = src[si + 3]
            }
          }
          return new ImageData(out, sw, sh)
        },
        drawImage: (source: HTMLCanvasElement, dx: number, dy: number, dw = source.width, dh = source.height) => {
          const srcBuf = buffers.get(source) ?? new Uint8ClampedArray(source.width * source.height * 4)
          const dstBuf = getBuf()
          for (let y = 0; y < dh; y += 1) {
            const sy = Math.min(source.height - 1, Math.floor((y / dh) * source.height))
            for (let x = 0; x < dw; x += 1) {
              const sx = Math.min(source.width - 1, Math.floor((x / dw) * source.width))
              const si = (sy * source.width + sx) * 4
              const di = ((dy + y) * this.width + (dx + x)) * 4
              if (srcBuf[si + 3] > 0 && di >= 0 && di + 3 < dstBuf.length) {
                dstBuf[di] = srcBuf[si]
                dstBuf[di + 1] = srcBuf[si + 1]
                dstBuf[di + 2] = srcBuf[si + 2]
                dstBuf[di + 3] = srcBuf[si + 3]
              }
            }
          }
        },
      } as unknown as CanvasRenderingContext2D
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("compresses an animated GIF below maxBytes and preserves valid GIF frames", async () => {
    const raw = buildTestAnimatedGif(320, 320, 4)
    const file = new File([new Uint8Array(raw)], "large.gif", { type: "image/gif" })
    const targetLimit = Math.max(200, Math.floor(raw.byteLength * 0.85))

    const compressed = await compressGifToLimit(file, targetLimit)
    expect(compressed.type).toBe("image/gif")
    expect(compressed.size).toBeLessThanOrEqual(targetLimit)

    const parsed = parseGIF(await compressed.arrayBuffer())
    const frames = decompressFrames(parsed, true)
    expect(frames.length).toBeGreaterThanOrEqual(2)
  })

  it("throws when even the most aggressive compression step exceeds maxBytes", async () => {
    const raw = buildTestAnimatedGif(64, 64, 2)
    const file = new File([new Uint8Array(raw)], "tiny-limit.gif", { type: "image/gif" })

    await expect(compressGifToLimit(file, 10)).rejects.toThrow("GIF 자동 압축 후에도 2MB를 초과해 업로드할 수 없습니다.")
  })
})
