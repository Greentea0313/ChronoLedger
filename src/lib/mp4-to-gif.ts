import { encodeFramesToGifLimit, type CompositedFrame } from "@/lib/gif-compressor"

export const MAX_MP4_INPUT_SIZE = 15 * 1024 * 1024 // 15MB
export const MAX_MP4_DURATION_SEC = 15
const TARGET_FPS = 10
const MAX_MP4_FRAMES = 60
const CAPTURE_MAX_DIM = 256

function loadVideoMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const onLoaded = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error("올바른 MP4 동영상 파일이 아닙니다."))
    }
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded)
      video.removeEventListener("error", onError)
    }
    video.addEventListener("loadedmetadata", onLoaded)
    video.addEventListener("error", onError)
  })
}

function seekVideoTo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  if (Math.abs(video.currentTime - timeSec) < 0.001 && video.readyState >= 2) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error("MP4 프레임 추출 중 오류가 발생했습니다."))
    }
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked)
      video.removeEventListener("error", onError)
    }
    video.addEventListener("seeked", onSeeked)
    video.addEventListener("error", onError)
    video.currentTime = timeSec
  })
}

/**
 * 로컬 MP4 파일 또는 fetch된 MP4 Blob을 10fps 이하·최대 60프레임으로 캡처해
 * maxBytes(2 MiB) 이하의 애니메이션 GIF Blob으로 변환합니다.
 */
export async function convertMp4ToGif(file: File, maxBytes: number): Promise<Blob> {
  if (file.size > MAX_MP4_INPUT_SIZE) {
    throw new Error("MP4 파일은 15MB 이하만 업로드 가능합니다.")
  }

  const video = document.createElement("video")
  video.muted = true
  video.playsInline = true
  video.preload = "auto"

  const objectUrl = URL.createObjectURL(file)
  try {
    const metadataPromise = loadVideoMetadata(video)
    video.src = objectUrl
    await metadataPromise

    const vw = video.videoWidth
    const vh = video.videoHeight
    const duration = video.duration
    if (vw <= 0 || vh <= 0 || !Number.isFinite(duration) || duration <= 0) {
      throw new Error("올바른 MP4 동영상 파일이 아닙니다.")
    }
    if (duration > MAX_MP4_DURATION_SEC) {
      throw new Error("15초 이하의 MP4 동영상만 GIF로 변환할 수 있습니다.")
    }

    const scale = Math.min(1, CAPTURE_MAX_DIM / Math.max(vw, vh))
    const capW = Math.max(1, Math.round(vw * scale))
    const capH = Math.max(1, Math.round(vh * scale))

    const canvas = document.createElement("canvas")
    canvas.width = capW
    canvas.height = capH
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) {
      throw new Error("MP4 변환을 위한 캔버스 컨텍스트를 생성할 수 없습니다.")
    }

    const stepSec = Math.max(1 / TARGET_FPS, duration / MAX_MP4_FRAMES)
    const delayMs = Math.max(20, Math.round(stepSec * 1000))
    const frames: CompositedFrame[] = []

    for (let t = 0; t < duration && frames.length < MAX_MP4_FRAMES; t += stepSec) {
      await seekVideoTo(video, Math.min(t, Math.max(0, duration - 0.01)))
      ctx.clearRect(0, 0, capW, capH)
      ctx.drawImage(video, 0, 0, capW, capH)
      const data = ctx.getImageData(0, 0, capW, capH).data
      frames.push({ rgba: new Uint8ClampedArray(data), delayMs })
    }

    if (frames.length === 0) {
      throw new Error("MP4에서 프레임을 추출하지 못했습니다.")
    }

    return encodeFramesToGifLimit(frames, capW, capH, maxBytes)
  } finally {
    URL.revokeObjectURL(objectUrl)
    video.removeAttribute("src")
    video.load()
  }
}
