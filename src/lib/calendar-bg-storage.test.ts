import { describe, expect, it, vi } from "vitest"
import {
  calculateScaledDimensions,
  clampBgOpacity,
  clampTileOpacity,
  clearCalendarBgRecord,
  compressCalendarBgImage,
  DEFAULT_CALENDAR_BG_SETTINGS,
  getBlurFilterCss,
  loadCalendarBgRecord,
  saveCalendarBgRecord,
} from "./calendar-bg-storage"

describe("calendar-bg-storage", () => {
  it("clampBgOpacity는 배경 투명도 값을 10% ~ 90% 범위로 강제 클램핑한다", () => {
    expect(clampBgOpacity(5)).toBe(10)
    expect(clampBgOpacity(0)).toBe(10)
    expect(clampBgOpacity(25)).toBe(25)
    expect(clampBgOpacity(60)).toBe(60)
    expect(clampBgOpacity(85)).toBe(85)
    expect(clampBgOpacity(90)).toBe(90)
    expect(clampBgOpacity(100)).toBe(90)
    expect(clampBgOpacity(Number.NaN)).toBe(DEFAULT_CALENDAR_BG_SETTINGS.opacity)
  })

  it("clampTileOpacity는 날짜 타일 투명도 값을 0% ~ 90% 범위로 강제 클램핑한다", () => {
    expect(clampTileOpacity(-10)).toBe(0)
    expect(clampTileOpacity(0)).toBe(0)
    expect(clampTileOpacity(15)).toBe(15)
    expect(clampTileOpacity(50)).toBe(50)
    expect(clampTileOpacity(90)).toBe(90)
    expect(clampTileOpacity(100)).toBe(90)
    expect(clampTileOpacity(undefined)).toBe(DEFAULT_CALENDAR_BG_SETTINGS.tileOpacity)
    expect(clampTileOpacity(Number.NaN)).toBe(DEFAULT_CALENDAR_BG_SETTINGS.tileOpacity)
  })

  it("getBlurFilterCss는 블러 단계별 CSS 필터 문자열을 반환한다", () => {
    expect(getBlurFilterCss("OFF")).toBe("none")
    expect(getBlurFilterCss("LOW")).toBe("blur(4px)")
    expect(getBlurFilterCss("MEDIUM")).toBe("blur(8px)")
  })

  it("calculateScaledDimensions는 원본 비율을 유지하면서 가로형은 1920x1080, 세로형은 1080x1920 이하로 축소한다", () => {
    // 4K 해상도(3840x2160) -> 1920x1080
    expect(calculateScaledDimensions(3840, 2160)).toEqual({ width: 1920, height: 1080 })
    // 소형 해상도(1280x720) -> 확대하지 않고 원본 유지
    expect(calculateScaledDimensions(1280, 720)).toEqual({ width: 1280, height: 720 })
    // 세로형 FHD(1080x1920) -> 축소 없이 원본 유지
    expect(calculateScaledDimensions(1080, 1920)).toEqual({ width: 1080, height: 1920 })
    // 세로형 스마트폰 스크린샷(1440x3200) -> 1080x1920 상자에 맞춰 축소
    expect(calculateScaledDimensions(1440, 3200)).toEqual({ width: 864, height: 1920 })
    // 정사각형(3000x3000) -> 짧은 변 1080 기준
    expect(calculateScaledDimensions(3000, 3000)).toEqual({ width: 1080, height: 1080 })
  })

  it("saveCalendarBgRecord, loadCalendarBgRecord, clearCalendarBgRecord가 사용자별 배경 설정(투명도, 타일 투명도, 블러) 및 Blob을 영구 보존하고 초기화한다", async () => {
    const sampleBlob = new Blob(["fake-webp-data"], { type: "image/webp" })

    await saveCalendarBgRecord("user-bg-1", {
      blob: sampleBlob,
      opacity: 98, // 90% 상한으로 클램핑되어야 함
      tileOpacity: 35,
      blur: "MEDIUM",
    })

    const loaded = await loadCalendarBgRecord("user-bg-1")
    expect(loaded.blob).toBe(sampleBlob)
    expect(loaded.opacity).toBe(90)
    expect(loaded.tileOpacity).toBe(35)
    expect(loaded.blur).toBe("MEDIUM")

    // 다른 사용자는 기본 상태를 반환해야 함
    const otherUser = await loadCalendarBgRecord("user-bg-2")
    expect(otherUser.blob).toBeNull()
    expect(otherUser.opacity).toBe(40)
    expect(otherUser.tileOpacity).toBe(15)
    expect(otherUser.blur).toBe("OFF")

    // 초기화 후 기본값 복귀 확인
    const cleared = await clearCalendarBgRecord("user-bg-1")
    expect(cleared.blob).toBeNull()
    expect(cleared.opacity).toBe(40)
    expect(cleared.tileOpacity).toBe(15)
    expect(cleared.blur).toBe("OFF")

    const afterClear = await loadCalendarBgRecord("user-bg-1")
    expect(afterClear.blob).toBeNull()
  })

  it("compressCalendarBgImage는 50MB 초과 파일이나 지원하지 않는 형식을 거부한다", async () => {
    const hugeFile = new File([new ArrayBuffer(51 * 1024 * 1024)], "huge.png", { type: "image/png" })
    await expect(compressCalendarBgImage(hugeFile)).rejects.toThrow("50MB 이하")

    const invalidTypeFile = new File(["<svg></svg>"], "vector.svg", { type: "image/svg+xml" })
    await expect(compressCalendarBgImage(invalidTypeFile)).rejects.toThrow("PNG, JPG, JPEG, WebP, GIF")

    const spoofedGif = new File(["<html>not gif</html>"], "anim.gif", { type: "image/gif" })
    await expect(compressCalendarBgImage(spoofedGif)).rejects.toThrow("올바른 GIF 이미지 파일이 아닙니다.")

    vi.restoreAllMocks()
  })

  it("compressCalendarBgImage는 유효 GIF 원본 바이트를 캔버스 재인코딩 없이 보존하고 IndexedDB 저장·복원을 지원한다 (R122)", async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:bg-gif")
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
    vi.stubGlobal(
      "Image",
      class {
        width = 1280
        height = 720
        naturalWidth = 1280
        naturalHeight = 720
        onload: (() => void) | null = null
        onerror: (() => void) | null = null
        set src(_v: string) {
          this.onload?.()
        }
      },
    )

    try {
      const gifBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x3b])
      const gifFile = new File([gifBytes], "bg.gif", { type: "image/gif" })
      const preserved = await compressCalendarBgImage(gifFile)

      expect(preserved.type).toBe("image/gif")
      expect(Array.from(new Uint8Array(await preserved.arrayBuffer()))).toEqual(Array.from(gifBytes))
      expect(getContextSpy).not.toHaveBeenCalled()

      await saveCalendarBgRecord("user-gif-bg", {
        blob: preserved,
        opacity: 40,
        tileOpacity: 15,
        blur: "OFF",
      })
      const loaded = await loadCalendarBgRecord("user-gif-bg")
      expect(loaded.blob?.type).toBe("image/gif")
      await clearCalendarBgRecord("user-gif-bg")
    } finally {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  })
})

