const MAX_INPUT_SIZE = 5 * 1024 * 1024;
export const MAX_GIF_INPUT_SIZE = 2 * 1024 * 1024;
export const MAX_GIF_DIMENSION = 4096;
const IMAGE_FETCH_TIMEOUT_MS = 10_000;
const IMAGE_PROXY_BASE_URL = "https://wsrv.nl/";
const DEFAULT_OUTPUT_SIZE = 256;

export interface PreparedPersonalImage {
  blob: Blob;
  contentType: "image/webp" | "image/gif";
  ext: "webp" | "gif";
}

const GIF87A_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61] as const;
const GIF89A_MAGIC = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] as const;

export function hasGifMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 6) return false;
  const is87a = GIF87A_MAGIC.every((byte, idx) => bytes[idx] === byte);
  const is89a = GIF89A_MAGIC.every((byte, idx) => bytes[idx] === byte);
  return is87a || is89a;
}

async function readHeadBytes(blob: Blob, length: number): Promise<Uint8Array> {
  const slice = blob.slice(0, length);
  if (typeof slice.arrayBuffer === "function") {
    return new Uint8Array(await slice.arrayBuffer());
  }
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error("파일 헤더를 읽지 못했습니다."));
    };
    reader.onerror = () => reject(new Error("파일 헤더를 읽지 못했습니다."));
    reader.readAsArrayBuffer(slice);
  });
  return new Uint8Array(buffer);
}

/**
 * 파일의 MIME 타입이 image/gif이거나 첫 6바이트가 GIF87a/GIF89a 시그니처인지 판별합니다.
 */
export async function isGifFile(file: File): Promise<boolean> {
  if (file.type.toLowerCase() === "image/gif") return true;
  try {
    const head = await readHeadBytes(file, 6);
    return hasGifMagicBytes(head);
  } catch {
    return false;
  }
}

/**
 * 파일의 MIME 타입이 video/mp4이거나 확장자가 .mp4인지 판별합니다.
 */
export function isMp4File(file: File): boolean {
  if (file.type.toLowerCase() === "video/mp4") return true;
  return file.name.toLowerCase().endsWith(".mp4");
}

/**
 * 개인 이미지용 GIF 파일을 검증하고(GIF87a/GIF89a 시그니처, 디코딩 가능, 4096px 이하),
 * 2MB 이하이면 원본 바이트를 보존한 image/gif Blob을 반환하고,
 * 2MB 초과이면 동적 로딩된 압축기로 2MB 이하 애니메이션 GIF로 압축합니다.
 */
export async function validateGifFile(file: File): Promise<Blob> {
  let head: Uint8Array;
  try {
    head = await readHeadBytes(file, 6);
  } catch {
    throw new Error("올바른 GIF 이미지 파일이 아닙니다.");
  }
  if (!hasGifMagicBytes(head)) {
    throw new Error("올바른 GIF 이미지 파일이 아닙니다.");
  }

  let image: HTMLImageElement;
  try {
    image = await createImage(file);
  } catch {
    throw new Error("올바른 GIF 이미지 파일이 아닙니다.");
  }

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width <= 0 || height <= 0) {
    throw new Error("올바른 GIF 이미지 파일이 아닙니다.");
  }
  if (width > MAX_GIF_DIMENSION || height > MAX_GIF_DIMENSION) {
    throw new Error("GIF 해상도는 가로·세로 4096px 이하만 지원합니다.");
  }

  if (file.size <= MAX_GIF_INPUT_SIZE) {
    return file.slice(0, file.size, "image/gif");
  }

  const { compressGifToLimit } = await import("@/lib/gif-compressor");
  return compressGifToLimit(file, MAX_GIF_INPUT_SIZE);
}

/**
 * 개인 이미지 업로드용 헬퍼(R122):
 * - GIF(최대 2MB, 4096px 이하)는 캔버스 재인코딩 없이 원본 바이트와 모든 애니메이션 프레임을 보존합니다.
 * - PNG/JPG/JPEG/WebP는 기존 resizeImageToWebP(256x256 WebP, 100KB 이하)로 변환합니다.
 */
export async function preparePersonalImageBlob(
  source: File | string,
  outputSize: number = DEFAULT_OUTPUT_SIZE,
): Promise<PreparedPersonalImage> {
  const file = typeof source === "string" ? await fetchImageFile(source, outputSize, { allowMp4: true }) : source;
  if (await isGifFile(file)) {
    const blob = await validateGifFile(file);
    return { blob, contentType: "image/gif", ext: "gif" };
  }
  if (isMp4File(file)) {
    const { convertMp4ToGif } = await import("@/lib/mp4-to-gif");
    const blob = await convertMp4ToGif(file, MAX_GIF_INPUT_SIZE);
    return { blob, contentType: "image/gif", ext: "gif" };
  }
  const blob = await resizeImageToWebP(file, outputSize);
  return { blob, contentType: "image/webp", ext: "webp" };
}

/**
 * 5MB 이하의 PNG/JPG/JPEG/WebP 이미지를 입력받아
 * 1:1 중앙 크롭 후 outputSize(기본 256) 정방형 해상도의 WebP(100KB 이하)로 변환합니다.
 */
export async function resizeImageToWebP(file: File, outputSize: number = DEFAULT_OUTPUT_SIZE): Promise<Blob> {
  // 1. 초기 용량(5MB 이하) 및 확장자 검사
  if (file.size > MAX_INPUT_SIZE) {
    throw new Error("원본 이미지는 5MB 이하만 업로드 가능합니다.");
  }

  const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    throw new Error("PNG, JPG, JPEG, WebP 형식의 이미지만 지원합니다.");
  }

  // 2. 이미지를 메모리에 로드
  const image = await createImage(file);

  // 3. 1:1 중앙 크롭 좌표 및 사이즈 계산
  const size = Math.min(image.width, image.height);
  const startX = (image.width - size) / 2;
  const startY = (image.height - size) / 2;

  // 4. Canvas 설정 (outputSize x outputSize)
  const canvas = document.createElement("canvas");
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas를 지원하지 않는 브라우저입니다.");
  }

  // 중앙 크롭 후 outputSize로 캔버스에 렌더링
  ctx.drawImage(image, startX, startY, size, size, 0, 0, outputSize, outputSize);

  // 5. WebP 변환 (품질 0.8~0.9 수준으로 압축)
  const blob = await new Promise<Blob | null>((resolve) => {
    // Safari 폴백: 브라우저가 WebP를 지원하지 않으면 기본 형식으로 떨어질 수 있으나,
    // 최신 Safari(14+)는 image/webp 변환을 정상 지원합니다.
    canvas.toBlob((b) => resolve(b), "image/webp", 0.85);
  });

  if (!blob) {
    throw new Error("WebP 이미지 변환에 실패했습니다.");
  }

  // 6. 최종 출력 용량 검사 (102,400 bytes 이하)
  const MAX_OUTPUT_SIZE = 100 * 1024;
  if (blob.size > MAX_OUTPUT_SIZE) {
    throw new Error(`변환된 이미지 용량이 100KB를 초과합니다. (현재: ${Math.round(blob.size / 1024)}KB)`);
  }

  return blob;
}

/**
 * File 또는 URL을 정방형 WebP Data URL로 변환합니다. 이미 WebP Data URL이면 그대로 반환하므로
 * 기본 크기(256)가 아닌 outputSize를 쓰는 호출자는 자신이 만든 Data URL만 다시 넘겨야 합니다.
 */
export async function convertIconSourceToDataUrl(source: File | string, outputSize: number = DEFAULT_OUTPUT_SIZE): Promise<string> {
  if (typeof source === "string" && source.startsWith("data:image/webp;base64,")) {
    return source;
  }

  const file = typeof source === "string" ? await fetchImageFile(source, outputSize) : source;
  const blob = await resizeImageToWebP(file, outputSize);
  return readBlobAsDataUrl(blob);
}

/** Same cap as the game_characters.default_icon_url CHECK (150,000 characters). */
export const MAX_ICON_DATA_URL_LENGTH = 150_000;

/**
 * Pasted/URL-supplied WebP data URLs skip the resize (see convertIconSourceToDataUrl), so an oversized one would only
 * fail later at the database CHECK with a generic message. Fails early with an image-size specific hint (R52-REV-004).
 */
export function assertIconDataUrlSize(dataUrl: string): string {
  if (dataUrl.length > MAX_ICON_DATA_URL_LENGTH) {
    throw new Error(
      `이미지 용량이 너무 큽니다(약 ${Math.round(dataUrl.length / 1024)}KB, 최대 약 ${Math.round(MAX_ICON_DATA_URL_LENGTH / 1024)}KB). 더 작은 이미지를 사용하거나 파일 업로드로 다시 시도해 주세요.`,
    );
  }
  return dataUrl;
}

export function getClipboardImageFile(clipboardData: DataTransfer): File | null {
  const clipboardFile = Array.from(clipboardData.files).find((file) =>
    file.type.toLowerCase().startsWith("image/"),
  );
  if (clipboardFile) return clipboardFile;

  for (const item of Array.from(clipboardData.items)) {
    if (item.kind !== "file" || !item.type.toLowerCase().startsWith("image/")) continue;
    const file = item.getAsFile();
    if (file) return file;
  }

  return null;
}

export async function fetchImageFile(
  url: string,
  outputSize: number = DEFAULT_OUTPUT_SIZE,
  options?: { allowMp4?: boolean },
): Promise<File> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("게임 기본 아이콘 URL은 올바른 http 또는 https 주소여야 합니다.");
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("게임 기본 아이콘 URL은 http 또는 https 주소여야 합니다.");
  }

  const allowMp4 = options?.allowMp4 ?? false;
  const isMp4Url = parsedUrl.pathname.toLowerCase().endsWith(".mp4");

  try {
    const blob = await fetchImageBlob(parsedUrl.toString(), allowMp4, isMp4Url);
    const filename = blob.type === "video/mp4" ? "video.mp4" : "game-icon";
    return new File([blob], filename, { type: blob.type });
  } catch {
    if (allowMp4 && isMp4Url) {
      throw new Error(
        "MP4 URL을 가져오지 못했습니다. CORS 제한이 없는 .mp4 주소이거나 파일 업로드를 이용해 주세요.",
      );
    }

    const isGifUrl = parsedUrl.pathname.toLowerCase().endsWith(".gif");
    const proxyUrl = new URL(IMAGE_PROXY_BASE_URL);
    proxyUrl.searchParams.set("url", parsedUrl.toString());
    proxyUrl.searchParams.set("w", String(outputSize));
    proxyUrl.searchParams.set("h", String(outputSize));
    proxyUrl.searchParams.set("fit", "cover");
    if (isGifUrl) {
      proxyUrl.searchParams.set("output", "gif");
      proxyUrl.searchParams.set("n", "-1");
    } else {
      proxyUrl.searchParams.set("output", "webp");
    }

    try {
      const blob = await fetchImageBlob(proxyUrl.toString(), false);
      return new File([blob], "game-icon", { type: blob.type });
    } catch {
      throw new Error(
        "이미지 URL을 가져오지 못했습니다. 이미지 복사 후 붙여넣기 또는 파일 업로드를 이용해 주세요.",
      );
    }
  }
}

async function fetchImageBlob(url: string, allowMp4 = false, isMp4Url = false): Promise<Blob> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) {
      throw new Error(`Image request failed with HTTP ${response.status}.`);
    }

    const rawContentType = response.headers.get("content-type")?.trim().toLowerCase() ?? "";
    const contentType = rawContentType.split(";")[0].trim();
    const isValidImage = contentType.startsWith("image/");
    const isValidMp4 =
      allowMp4 &&
      (contentType === "video/mp4" ||
        (isMp4Url && (contentType === "" || contentType === "application/octet-stream" || contentType === "binary/octet-stream")));
    if (!isValidImage && !isValidMp4) {
      throw new Error("Image response has an invalid content type.");
    }

    const maxLimit = isValidMp4 ? 15 * 1024 * 1024 : MAX_INPUT_SIZE;
    const blob = await response.blob();
    if (blob.size > maxLimit) {
      throw new Error("Response exceeds input size limit.");
    }

    return new Blob([blob], { type: isValidMp4 ? "video/mp4" : contentType });
  } finally {
    clearTimeout(timeoutId);
  }
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("WebP 이미지 Data URL 생성에 실패했습니다."));
    };
    reader.onerror = () => reject(new Error("WebP 이미지 Data URL 생성에 실패했습니다."));
    reader.readAsDataURL(blob);
  });
}

// 헬퍼 함수: File 객체를 HTMLImageElement로 변환
function createImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지를 읽을 수 없습니다. 파일이 손상되었을 수 있습니다."));
    };

    img.src = url;
  });
}