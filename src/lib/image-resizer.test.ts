import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  assertIconDataUrlSize,
  convertIconSourceToDataUrl,
  fetchImageFile,
  getClipboardImageFile,
  MAX_GIF_INPUT_SIZE,
  MAX_ICON_DATA_URL_LENGTH,
  preparePersonalImageBlob,
  resizeImageToWebP,
} from "@/lib/image-resizer";

function imageResponse(contentType = "image/png") {
  return new Response(new Blob(["image"], { type: contentType }), {
    status: 200,
    headers: { "content-type": contentType },
  });
}

describe("convertIconSourceToDataUrl", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "Image",
      class {
        width = 256;
        height = 256;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        set src(_value: string) {
          this.onload?.();
        }
      },
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      callback(new Blob(["webp"], { type: "image/webp" }));
    });
    vi.stubGlobal(
      "FileReader",
      class {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        readAsDataURL(blob: Blob) {
          void blob;
          this.result = "data:image/webp;base64,encoded";
          this.onload?.();
        }
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("uses the direct image response without calling the proxy", async () => {
    const fetchMock = vi.fn().mockResolvedValue(imageResponse());
    vi.stubGlobal("fetch", fetchMock);

    await expect(convertIconSourceToDataUrl("https://example.test/icon.png")).resolves.toBe(
      "data:image/webp;base64,encoded",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/icon.png", {
      signal: expect.any(AbortSignal),
      referrerPolicy: "no-referrer",
    });
  });

  it("uses the encoded proxy URL after a direct request failure", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockResolvedValueOnce(imageResponse("image/webp"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(convertIconSourceToDataUrl("https://i.namu.wiki/a b.png")).resolves.toBe(
      "data:image/webp;base64,encoded",
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const proxyUrl = new URL(fetchMock.mock.calls[1][0]);
    expect(proxyUrl.origin).toBe("https://wsrv.nl");
    expect(proxyUrl.searchParams.get("url")).toBe("https://i.namu.wiki/a%20b.png");
    expect(proxyUrl.searchParams.get("w")).toBe("256");
    expect(proxyUrl.searchParams.get("h")).toBe("256");
    expect(proxyUrl.searchParams.get("fit")).toBe("cover");
    expect(proxyUrl.searchParams.get("output")).toBe("webp");
  });

  it("asks the proxy for the requested output size", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockResolvedValueOnce(imageResponse("image/webp"));
    vi.stubGlobal("fetch", fetchMock);

    await convertIconSourceToDataUrl("https://example.test/pickup.png", 96);

    const proxyUrl = new URL(fetchMock.mock.calls[1][0]);
    expect(proxyUrl.searchParams.get("w")).toBe("96");
    expect(proxyUrl.searchParams.get("h")).toBe("96");
  });

  it("renders the canvas at 256x256 by default and at the requested size when given", async () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const canvases: HTMLCanvasElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const element = createElement(tag);
      if (tag === "canvas") canvases.push(element as HTMLCanvasElement);
      return element;
    });
    const file = new File(["x"], "icon.png", { type: "image/png" });

    await resizeImageToWebP(file);
    await resizeImageToWebP(file, 96);

    expect([canvases[0].width, canvases[0].height]).toEqual([256, 256]);
    expect([canvases[1].width, canvases[1].height]).toEqual([96, 96]);
    expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 256, 256, 0, 0, 96, 96);
  });

  it("rejects a non-image proxy response with paste/upload guidance", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fetchMock.mockResolvedValueOnce(
      new Response("not an image", {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(convertIconSourceToDataUrl("https://example.test/icon.png")).rejects.toThrow(
      "이미지 복사 후 붙여넣기 또는 파일 업로드",
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("times out direct and proxy requests", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const conversion = convertIconSourceToDataUrl("https://example.test/icon.png");
    const rejection = expect(conversion).rejects.toThrow("이미지 복사 후 붙여넣기 또는 파일 업로드");
    await vi.runAllTimersAsync();
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("getClipboardImageFile", () => {
  it("finds image files in DataTransfer.items when files is empty", () => {
    const imageFile = new File(["image"], "clipboard.png", { type: "image/png" });
    const clipboardData = {
      files: [],
      items: [{ kind: "file", type: "image/png", getAsFile: () => imageFile }],
    } as unknown as DataTransfer;

    expect(getClipboardImageFile(clipboardData)).toBe(imageFile);
  });
});

describe("assertIconDataUrlSize", () => {
  it("returns data URLs up to the 150,000 character cap unchanged", () => {
    const atLimit = "d".repeat(MAX_ICON_DATA_URL_LENGTH);
    expect(assertIconDataUrlSize(atLimit)).toBe(atLimit);
    expect(assertIconDataUrlSize("data:image/webp;base64,small")).toBe("data:image/webp;base64,small");
  });

  it("rejects an oversized data URL with an image-size hint instead of a database error", () => {
    expect(() => assertIconDataUrlSize("d".repeat(MAX_ICON_DATA_URL_LENGTH + 1))).toThrow("이미지 용량이 너무 큽니다");
    expect(() => assertIconDataUrlSize("d".repeat(MAX_ICON_DATA_URL_LENGTH + 1))).toThrow("더 작은 이미지");
  });

  it("is exposed so a pasted WebP data URL that skips the resize can still be size-checked", async () => {
    const huge = `data:image/webp;base64,${"A".repeat(MAX_ICON_DATA_URL_LENGTH)}`;
    const converted = await convertIconSourceToDataUrl(huge);
    expect(converted).toBe(huge);
    expect(() => assertIconDataUrlSize(converted)).toThrow("이미지 용량이 너무 큽니다");
  });
});

function makeGifBytes(header: "GIF89a" | "GIF87a" = "GIF89a", extraPayload = [0x01, 0x00, 0x01, 0x00, 0x3b]): Uint8Array<ArrayBuffer> {
  return new Uint8Array([...Array.from(header).map((ch) => ch.charCodeAt(0)), ...extraPayload]);
}

describe("preparePersonalImageBlob & GIF handling (R122)", () => {
  let mockImageWidth = 256;
  let mockImageHeight = 256;
  let mockImageShouldFail = false;

  beforeEach(() => {
    mockImageWidth = 256;
    mockImageHeight = 256;
    mockImageShouldFail = false;

    vi.stubGlobal(
      "Image",
      class {
        width = mockImageWidth;
        height = mockImageHeight;
        naturalWidth = mockImageWidth;
        naturalHeight = mockImageHeight;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        set src(_value: string) {
          if (mockImageShouldFail) {
            this.onerror?.();
          } else {
            this.onload?.();
          }
        }
      },
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:gif-test");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      callback(new Blob(["webp"], { type: "image/webp" }));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("preserves valid GIF89a and GIF87a original bytes without canvas re-encoding", async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
    const toBlobSpy = vi.spyOn(HTMLCanvasElement.prototype, "toBlob");

    for (const header of ["GIF89a", "GIF87a"] as const) {
      const rawBytes = makeGifBytes(header, [0x02, 0x03, 0x04, 0x05, 0x3b]);
      const file = new File([rawBytes], "anim.gif", { type: "image/gif" });
      const result = await preparePersonalImageBlob(file);

      expect(result.ext).toBe("gif");
      expect(result.contentType).toBe("image/gif");
      expect(result.blob.type).toBe("image/gif");
      expect(Array.from(new Uint8Array(await result.blob.arrayBuffer()))).toEqual(Array.from(rawBytes));
    }

    expect(getContextSpy).not.toHaveBeenCalled();
    expect(toBlobSpy).not.toHaveBeenCalled();
  });

  it("compresses GIF files larger than 2MB via dynamic gif-compressor and rejects if still above limit", async () => {
    const oversized = new Uint8Array(MAX_GIF_INPUT_SIZE + 1);
    oversized.set(makeGifBytes("GIF89a"), 0);
    const file = new File([oversized], "huge.gif", { type: "image/gif" });

    const compressSpy = vi.spyOn(await import("@/lib/gif-compressor"), "compressGifToLimit");
    const compressedBytes = makeGifBytes("GIF89a", [0, 1, 2]);
    compressSpy.mockResolvedValueOnce(new Blob([compressedBytes], { type: "image/gif" }));

    const result = await preparePersonalImageBlob(file);
    expect(compressSpy).toHaveBeenCalledWith(file, MAX_GIF_INPUT_SIZE);
    expect(result.ext).toBe("gif");
    expect(result.contentType).toBe("image/gif");
    expect(result.blob.size).toBeLessThanOrEqual(MAX_GIF_INPUT_SIZE);

    compressSpy.mockRejectedValueOnce(new Error("GIF 자동 압축 후에도 2MB를 초과해 업로드할 수 없습니다."));
    await expect(preparePersonalImageBlob(file)).rejects.toThrow("GIF 자동 압축 후에도 2MB를 초과해 업로드할 수 없습니다.");
    compressSpy.mockRestore();
  });

  it("rejects spoofed files whose bytes do not match GIF magic signature", async () => {
    const fakeGif = new File(["<html><body>not a gif</body></html>"], "fake.gif", { type: "image/gif" });
    await expect(preparePersonalImageBlob(fakeGif)).rejects.toThrow("올바른 GIF 이미지 파일이 아닙니다.");
  });

  it("rejects corrupt GIF files that fail Image decoding", async () => {
    mockImageShouldFail = true;
    const corrupt = new File([makeGifBytes("GIF89a")], "corrupt.gif", { type: "image/gif" });
    await expect(preparePersonalImageBlob(corrupt)).rejects.toThrow("올바른 GIF 이미지 파일이 아닙니다.");
  });

  it("rejects GIF files exceeding 4096px in width or height", async () => {
    mockImageWidth = 4097;
    mockImageHeight = 512;
    const tooWide = new File([makeGifBytes("GIF89a")], "wide.gif", { type: "image/gif" });
    await expect(preparePersonalImageBlob(tooWide)).rejects.toThrow("GIF 해상도는 가로·세로 4096px 이하만 지원합니다.");

    mockImageWidth = 512;
    mockImageHeight = 4097;
    const tooTall = new File([makeGifBytes("GIF89a")], "tall.gif", { type: "image/gif" });
    await expect(preparePersonalImageBlob(tooTall)).rejects.toThrow("GIF 해상도는 가로·세로 4096px 이하만 지원합니다.");
  });

  it("keeps PNG/WebP inputs converted to static WebP via resizeImageToWebP and keeps resizeImageToWebP rejecting GIF", async () => {
    const png = new File(["png"], "icon.png", { type: "image/png" });
    const prepared = await preparePersonalImageBlob(png);
    expect(prepared.ext).toBe("webp");
    expect(prepared.contentType).toBe("image/webp");

    const gif = new File([makeGifBytes("GIF89a")], "anim.gif", { type: "image/gif" });
    await expect(resizeImageToWebP(gif)).rejects.toThrow("PNG, JPG, JPEG, WebP 형식의 이미지만 지원합니다.");
  });

  it("converts local MP4 files and direct MP4 URLs to GIF via mp4-to-gif in preparePersonalImageBlob", async () => {
    const mp4Spy = vi.spyOn(await import("@/lib/mp4-to-gif"), "convertMp4ToGif");
    const fakeGif = new Blob([makeGifBytes("GIF89a")], { type: "image/gif" });
    mp4Spy.mockResolvedValue(fakeGif);

    const localMp4 = new File([new Uint8Array([0, 0, 0, 1])], "clip.mp4", { type: "video/mp4" });
    const localResult = await preparePersonalImageBlob(localMp4);
    expect(mp4Spy).toHaveBeenCalledWith(localMp4, MAX_GIF_INPUT_SIZE);
    expect(localResult.ext).toBe("gif");
    expect(localResult.contentType).toBe("image/gif");

    const localFetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(new Blob(["mp4data"], { type: "video/mp4" }), {
        status: 200,
        headers: { "content-type": "video/mp4" },
      }),
    );
    const urlResult = await preparePersonalImageBlob("https://cdn.example.com/clip.mp4");
    expect(urlResult.ext).toBe("gif");
    expect(urlResult.contentType).toBe("image/gif");

    localFetchSpy.mockResolvedValueOnce(
      new Response(new Blob(["mp4data"], { type: "application/octet-stream" }), {
        status: 200,
        headers: { "content-type": "application/octet-stream" },
      }),
    );
    const octetResult = await preparePersonalImageBlob("https://cdn.example.com/clip.mp4?expires=123&key=abc");
    expect(octetResult.ext).toBe("gif");
    expect(octetResult.contentType).toBe("image/gif");

    localFetchSpy.mockRestore();
    mp4Spy.mockRestore();
  });

  it("uses output=gif and n=-1 on wsrv.nl fallback for .gif URLs and keeps output=webp for static URLs", async () => {
    const gifBytes = makeGifBytes("GIF89a");
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("CORS failed"))
      .mockResolvedValueOnce(
        new Response(gifBytes, { status: 200, headers: { "content-type": "image/gif" } }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const fetched = await fetchImageFile("https://cdn.example.test/anim.GIF", 256);
    expect(fetched.type).toBe("image/gif");

    const proxyUrl = new URL(fetchMock.mock.calls[1][0]);
    expect(proxyUrl.origin).toBe("https://wsrv.nl");
    expect(proxyUrl.searchParams.get("output")).toBe("gif");
    expect(proxyUrl.searchParams.get("n")).toBe("-1");
  });
});
