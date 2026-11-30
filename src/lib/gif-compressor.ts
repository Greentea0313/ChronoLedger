import { decompressFrames, parseGIF, type ParsedFrame } from "gifuct-js"
import { applyPalette, GIFEncoder, quantize } from "gifenc"

interface CompressionStep {
  maxDim: number
  maxColors: number
  frameStep: number
}

const COMPRESSION_LADDER: CompressionStep[] = [
  { maxDim: 256, maxColors: 128, frameStep: 1 },
  { maxDim: 256, maxColors: 64, frameStep: 1 },
  { maxDim: 192, maxColors: 64, frameStep: 2 },
  { maxDim: 144, maxColors: 32, frameStep: 2 },
  { maxDim: 128, maxColors: 32, frameStep: 3 },
]

export interface CompositedFrame {
  rgba: Uint8ClampedArray
  delayMs: number
}

function getCanvas2d(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) {
    throw new Error("GIF 압축을 위한 캔버스 컨텍스트를 생성할 수 없습니다.")
  }
  return { canvas, ctx }
}

function compositeGifFrames(frames: ParsedFrame[], width: number, height: number): CompositedFrame[] {
  const { ctx: compCtx } = getCanvas2d(width, height)
  const { canvas: patchCanvas, ctx: patchCtx } = getCanvas2d(width, height)
  const composited: CompositedFrame[] = []
  let previousImageData: ImageData | null = null

  for (const frame of frames) {
    const { left, top, width: fw, height: fh } = frame.dims
    if (frame.disposalType === 3) {
      previousImageData = compCtx.getImageData(0, 0, width, height)
    }

    if (fw > 0 && fh > 0 && frame.patch.length >= fw * fh * 4) {
      patchCanvas.width = fw
      patchCanvas.height = fh
      const patchData = new ImageData(new Uint8ClampedArray(frame.patch), fw, fh)
      patchCtx.putImageData(patchData, 0, 0)
      compCtx.drawImage(patchCanvas, left, top)
    }

    const fullFrame = compCtx.getImageData(0, 0, width, height)
    composited.push({
      rgba: fullFrame.data,
      delayMs: Math.max(20, frame.delay || 100),
    })

    if (frame.disposalType === 2) {
      compCtx.clearRect(left, top, fw, fh)
    } else if (frame.disposalType === 3 && previousImageData) {
      compCtx.putImageData(previousImageData, 0, 0)
      previousImageData = null
    }
  }

  return composited
}

function sampleFrames(frames: CompositedFrame[], frameStep: number): CompositedFrame[] {
  if (frameStep <= 1 || frames.length <= 1) return frames
  const sampled: CompositedFrame[] = []
  for (let i = 0; i < frames.length; i += frameStep) {
    let delaySum = 0
    for (let j = i; j < Math.min(i + frameStep, frames.length); j += 1) {
      delaySum += frames[j].delayMs
    }
    sampled.push({ rgba: frames[i].rgba, delayMs: delaySum })
  }
  return sampled
}

function encodeScaledGif(
  frames: CompositedFrame[],
  srcWidth: number,
  srcHeight: number,
  step: CompressionStep,
): Uint8Array {
  const scale = Math.min(1, step.maxDim / Math.max(srcWidth, srcHeight))
  const outW = Math.max(1, Math.round(srcWidth * scale))
  const outH = Math.max(1, Math.round(srcHeight * scale))

  const { canvas: srcCanvas, ctx: srcCtx } = getCanvas2d(srcWidth, srcHeight)
  const { ctx: outCtx } = getCanvas2d(outW, outH)
  const gif = GIFEncoder()

  const sampled = sampleFrames(frames, step.frameStep)
  for (let i = 0; i < sampled.length; i += 1) {
    const frame = sampled[i]
    srcCtx.putImageData(new ImageData(new Uint8ClampedArray(frame.rgba), srcWidth, srcHeight), 0, 0)
    outCtx.clearRect(0, 0, outW, outH)
    outCtx.drawImage(srcCanvas, 0, 0, outW, outH)
    const scaledRgba = outCtx.getImageData(0, 0, outW, outH).data

    const palette = quantize(scaledRgba, step.maxColors, { format: "rgba4444", oneBitAlpha: true })
    const index = applyPalette(scaledRgba, palette, "rgba4444")
    const transparentIndex = palette.findIndex((c) => c.length === 4 && c[3] === 0)

    gif.writeFrame(index, outW, outH, {
      palette,
      delay: frame.delayMs,
      repeat: i === 0 ? 0 : undefined,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      dispose: 2,
    })
  }

  gif.finish()
  return gif.bytes()
}

/**
 * 2 MiB를 초과하는 GIF 파일을 디코딩한 뒤 해상도·팔레트·프레임 간격을 단계적으로 줄여
 * maxBytes 이하의 애니메이션 GIF Blob으로 압축합니다.
 */
export async function compressGifToLimit(file: File, maxBytes: number): Promise<Blob> {
  const buffer = await file.arrayBuffer()
  const parsed = parseGIF(buffer)
  const frames = decompressFrames(parsed, true)
  const srcWidth = parsed.lsd?.width ?? 0
  const srcHeight = parsed.lsd?.height ?? 0

  if (frames.length === 0 || srcWidth <= 0 || srcHeight <= 0) {
    throw new Error("올바른 GIF 이미지 파일이 아닙니다.")
  }

  const composited = compositeGifFrames(frames, srcWidth, srcHeight)
  return encodeFramesToGifLimit(composited, srcWidth, srcHeight, maxBytes)
}

/**
 * 이미 추출된 RGBA 프레임 배열을 해상도·팔레트·프레임 간격을 단계적으로 줄여
 * maxBytes 이하의 애니메이션 GIF Blob으로 인코딩합니다.
 */
export function encodeFramesToGifLimit(
  frames: CompositedFrame[],
  srcWidth: number,
  srcHeight: number,
  maxBytes: number,
): Blob {
  for (const step of COMPRESSION_LADDER) {
    const bytes = encodeScaledGif(frames, srcWidth, srcHeight, step)
    if (bytes.byteLength <= maxBytes) {
      return new Blob([new Uint8Array(bytes)], { type: "image/gif" })
    }
  }

  throw new Error("GIF 자동 압축 후에도 2MB를 초과해 업로드할 수 없습니다.")
}
