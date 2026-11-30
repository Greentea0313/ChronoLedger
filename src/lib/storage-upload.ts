import { supabase } from "@/lib/supabase/client"

const userIconCache = new Map<string, string | null>()

// Object names per user-icons folder, so icons that do not exist are never downloaded.
// Storage answers a missing object with HTTP 400, which the browser logs once per game without a custom icon.
// null = listing unavailable (error, or the folder may hold more than one page): fall back to downloading.
// Values are each object's updated_at ("" when unknown), so a slot holding both .gif and .webp shows the newer one.
const FOLDER_LIST_LIMIT = 1000
const folderNamesCache = new Map<string, Promise<Map<string, string> | null>>()

/**
 * 캐시된 유저 아이콘 메모리 해제 및 초기화
 */
export function clearUserIconCache(): void {
  userIconCache.forEach((url) => {
    if (url && typeof window !== "undefined") {
      URL.revokeObjectURL(url)
    }
  })
  userIconCache.clear()
  folderNamesCache.clear()
}

function splitObjectPath(filePath: string): { folder: string; name: string } {
  const slash = filePath.lastIndexOf("/")
  return { folder: filePath.slice(0, slash), name: filePath.slice(slash + 1) }
}

function listFolderNames(folder: string): Promise<Map<string, string> | null> {
  let pending = folderNamesCache.get(folder)
  if (!pending) {
    pending = (async () => {
      try {
        const { data, error } = await supabase.storage.from('user-icons').list(folder, { limit: FOLDER_LIST_LIMIT })
        if (error || !data || data.length >= FOLDER_LIST_LIMIT) return null
        return new Map(data.map((entry) => [entry.name, entry.updated_at ?? ""]))
      } catch {
        return null
      }
    })()
    folderNamesCache.set(folder, pending)
  }
  return pending
}

async function updateFolderNames(filePath: string, exists: boolean): Promise<void> {
  const { folder, name } = splitObjectPath(filePath)
  const names = await folderNamesCache.get(folder)
  if (!names) return
  if (exists) names.set(name, new Date().toISOString())
  else names.delete(name)
}

export type PersonalIconExt = "webp" | "gif"

function resolveIconFormat(blob: Blob): { ext: PersonalIconExt; contentType: "image/webp" | "image/gif" } {
  if (blob.type.toLowerCase() === "image/gif") {
    return { ext: "gif", contentType: "image/gif" }
  }
  return { ext: "webp", contentType: "image/webp" }
}

export function getUserIconPath(userId: string, gameId: string, ext: PersonalIconExt = "webp"): string {
  return `${userId}/${gameId}.${ext}`
}

/**
 * Uploads a pre-converted blob (WebP or animated GIF) to the private user-icons bucket (upsert),
 * removes any opposite-extension object for the same slot, and refreshes the object URL cache.
 * Returns the uploaded object path (`{basePath}.{ext}`).
 */
async function uploadIconSlot(basePath: string, cacheKey: string, imageBlob: Blob): Promise<string> {
  const { ext, contentType } = resolveIconFormat(imageBlob)
  const filePath = `${basePath}.${ext}`
  const oppositeExt: PersonalIconExt = ext === "gif" ? "webp" : "gif"
  const oppositePath = `${basePath}.${oppositeExt}`

  const { error } = await supabase.storage
    .from('user-icons')
    .upload(filePath, imageBlob, {
      contentType,
      upsert: true, // 소유자가 아이콘을 교체할 수 있도록 덮어쓰기 허용
    })

  if (error) {
    throw new Error(`이미지 업로드에 실패했습니다: ${error.message}`)
  }

  // R122: ensure folder listing reflects the newly uploaded file and clean up any opposite-extension object.
  const { folder, name: uploadedName } = splitObjectPath(filePath)
  const { name: oppositeName } = splitObjectPath(oppositePath)
  const names = await listFolderNames(folder)
  if (names) {
    names.set(uploadedName, new Date().toISOString())
  }
  if (names?.has(oppositeName)) {
    try {
      const { error: removeError } = await supabase.storage.from('user-icons').remove([oppositePath])
      if (!removeError) {
        names.delete(oppositeName)
      }
    } catch {
      // Ignore opposite-extension cleanup errors.
    }
  }

  // 캐시 갱신
  const oldUrl = userIconCache.get(cacheKey)
  if (oldUrl && typeof window !== "undefined") {
    URL.revokeObjectURL(oldUrl)
  }
  if (typeof window !== "undefined") {
    userIconCache.set(cacheKey, URL.createObjectURL(imageBlob))
  }

  return filePath
}

async function downloadExactPath(filePath: string, cacheKey: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('user-icons')
    .download(filePath)

  if (error) {
    // 커스텀 아이콘이 없어서 404가 뜨는 경우는 에러가 아니라 기본 아이콘을 보여주면 됨
    if (error.message.includes('not found') || error.message.includes('Object not found') || error.name === 'StorageApiError') {
      userIconCache.set(cacheKey, null)
      return null
    }
    throw new Error(`이미지 다운로드에 실패했습니다: ${error.message}`)
  }

  // Blob 데이터를 브라우저 <img> 태그의 src로 쓸 수 있도록 임시 URL 생성 및 캐싱
  const objectUrl = URL.createObjectURL(data)
  userIconCache.set(cacheKey, objectUrl)
  return objectUrl
}

/**
 * Downloads an object from the private user-icons bucket and returns a temporary Object URL.
 * When `preferredPath` is given (e.g. DB `custom_icon_path`), it is checked first; otherwise the folder
 * listing picks the newer of `{basePath}.gif`/`{basePath}.webp` when both exist, else whichever exists.
 */
async function downloadIconSlot(basePath: string, cacheKey: string, preferredPath?: string | null): Promise<string | null> {
  if (userIconCache.has(cacheKey)) {
    return userIconCache.get(cacheKey) ?? null
  }

  if (!supabase.storage) {
    return null
  }

  const gifPath = `${basePath}.gif`
  const webpPath = `${basePath}.webp`
  const { folder, name: gifName } = splitObjectPath(gifPath)
  const { name: webpName } = splitObjectPath(webpPath)
  const validPreferred = preferredPath === gifPath || preferredPath === webpPath ? preferredPath : null

  const names = await listFolderNames(folder)
  if (names) {
    if (validPreferred) {
      const preferredName = splitObjectPath(validPreferred).name
      const fallbackPath = validPreferred === gifPath ? webpPath : gifPath
      const fallbackName = splitObjectPath(fallbackPath).name
      if (names.has(preferredName)) {
        return downloadExactPath(validPreferred, cacheKey)
      }
      if (names.has(fallbackName)) {
        return downloadExactPath(fallbackPath, cacheKey)
      }
      userIconCache.set(cacheKey, null)
      return null
    }
    if (names.has(gifName) && names.has(webpName)) {
      // R122-REV-001: a failed opposite-extension cleanup leaves both objects; show the newer upload.
      const newerPath = (names.get(webpName) ?? "") > (names.get(gifName) ?? "") ? webpPath : gifPath
      return downloadExactPath(newerPath, cacheKey)
    }
    if (names.has(gifName)) {
      return downloadExactPath(gifPath, cacheKey)
    }
    if (names.has(webpName)) {
      return downloadExactPath(webpPath, cacheKey)
    }
    userIconCache.set(cacheKey, null)
    return null
  }

  return downloadExactPath(validPreferred ?? webpPath, cacheKey)
}

/**
 * Removes existing `.gif`/`.webp` objects for a slot from the private user-icons bucket and clears its cache entry.
 */
async function deleteIconSlot(basePath: string, cacheKey: string): Promise<void> {
  const webpPath = `${basePath}.webp`
  const gifPath = `${basePath}.gif`
  const { folder, name: webpName } = splitObjectPath(webpPath)
  const { name: gifName } = splitObjectPath(gifPath)
  const names = await listFolderNames(folder)

  const targets = names
    ? [
        ...(names.has(webpName) ? [webpPath] : []),
        ...(names.has(gifName) ? [gifPath] : []),
      ]
    : [webpPath, gifPath]

  if (targets.length > 0) {
    const { error } = await supabase.storage
      .from('user-icons')
      .remove(targets)

    if (error) {
      throw new Error(`이미지 삭제에 실패했습니다: ${error.message}`)
    }

    for (const removedPath of targets) {
      await updateFolderNames(removedPath, false)
    }
  }

  // 캐시 삭제 및 Object URL 정리
  const oldUrl = userIconCache.get(cacheKey)
  if (oldUrl && typeof window !== "undefined") {
    URL.revokeObjectURL(oldUrl)
  }
  userIconCache.delete(cacheKey)
}

/**
 * 변환이 완료된 Blob 이미지(WebP 또는 GIF)를 Supabase user-icons 버킷에 업로드합니다.
 * 기존 이미지가 있을 경우 덮어쓰고 반대 확장자 객체가 있으면 정리합니다.
 */
export function uploadUserIcon(userId: string, gameId: string, imageBlob: Blob): Promise<string> {
  return uploadIconSlot(`${userId}/${gameId}`, `${userId}/${gameId}`, imageBlob)
}

/**
 * 비공개 user-icons 버킷에서 로그인한 사용자의 커스텀 아이콘을 Blob 형태로 다운로드한 후,
 * 브라우저에서 렌더링할 수 있는 임시 Object URL로 반환합니다.
 */
export function downloadUserIcon(userId: string, gameId: string, customIconPath?: string | null): Promise<string | null> {
  return downloadIconSlot(`${userId}/${gameId}`, `${userId}/${gameId}`, customIconPath)
}

/**
 * 게임 구독을 해지하거나 커스텀 아이콘을 초기화할 때 Storage 객체(.webp/.gif)를 삭제합니다.
 */
export function deleteUserIcon(userId: string, gameId: string): Promise<void> {
  return deleteIconSlot(`${userId}/${gameId}`, `${userId}/${gameId}`)
}

/**
 * R13/R122: private user-icons object path of a user's custom character icon.
 * Must match the `user_characters.custom_icon_path` CHECK constraint.
 */
export function getCustomCharacterIconPath(userId: string, characterId: string, ext: PersonalIconExt = "webp"): string {
  return `${userId}/characters/${characterId}.${ext}`
}

// Character icons are cached by `{userId}/characters/{characterId}`,
// which can never equal a game icon cache key (`{userId}/{gameId}`).
export function uploadCustomCharacterIcon(userId: string, characterId: string, imageBlob: Blob): Promise<string> {
  const basePath = `${userId}/characters/${characterId}`
  return uploadIconSlot(basePath, basePath, imageBlob)
}

export function getCustomCharacterIconUrl(userId: string, characterId: string, customIconPath?: string | null): Promise<string | null> {
  const basePath = `${userId}/characters/${characterId}`
  return downloadIconSlot(basePath, basePath, customIconPath)
}

export function deleteCustomCharacterIcon(userId: string, characterId: string): Promise<void> {
  const basePath = `${userId}/characters/${characterId}`
  return deleteIconSlot(basePath, basePath)
}

// 프로필 사진은 게임 아이콘과 같은 비공개 버킷의 사용자 폴더에 `profile.webp` 또는 `profile.gif`로 저장한다.
// 계정 삭제 워커가 사용자 폴더 전체를 정리하므로 별도 정리 로직이 필요 없다.
const PROFILE_AVATAR_ID = 'profile'
export const PROFILE_AVATAR_CHANGED_EVENT = 'cl-profile-avatar-changed'

function notifyProfileAvatarChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROFILE_AVATAR_CHANGED_EVENT))
}

export async function uploadProfileAvatar(userId: string, imageBlob: Blob): Promise<string> {
  const path = await uploadUserIcon(userId, PROFILE_AVATAR_ID, imageBlob)
  notifyProfileAvatarChanged()
  return path
}

export function downloadProfileAvatar(userId: string): Promise<string | null> {
  return downloadUserIcon(userId, PROFILE_AVATAR_ID)
}

export async function deleteProfileAvatar(userId: string): Promise<void> {
  await deleteUserIcon(userId, PROFILE_AVATAR_ID)
  notifyProfileAvatarChanged()
}
