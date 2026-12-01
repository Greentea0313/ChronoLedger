import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { upload, download, remove, preparePersonalImageBlob } = vi.hoisted(() => ({
  upload: vi.fn(),
  download: vi.fn(),
  remove: vi.fn(),
  preparePersonalImageBlob: vi.fn(),
}))

vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }))
vi.mock("@/lib/use-online-status", () => ({ useOnlineStatus: () => true }))
vi.mock("@/lib/image-resizer", () => ({ preparePersonalImageBlob }))
vi.mock("@/lib/storage-upload", () => ({
  uploadProfileAvatar: upload,
  downloadProfileAvatar: download,
  deleteProfileAvatar: remove,
}))

import { ProfileAvatarCard } from "./profile-avatar-card"

describe("ProfileAvatarCard", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    download.mockResolvedValue(null)
    URL.createObjectURL = vi.fn(() => "blob:preview")
    URL.revokeObjectURL = vi.fn()
  })

  it("prepares and uploads the chosen photo (WebP and animated GIF)", async () => {
    const blob = new Blob(["x"], { type: "image/webp" })
    preparePersonalImageBlob.mockResolvedValueOnce({ blob, contentType: "image/webp", ext: "webp" })
    upload.mockResolvedValue("user-1/profile.webp")
    render(<ProfileAvatarCard />)

    const file = new File(["x"], "me.png", { type: "image/png" })
    fireEvent.click(screen.getByRole("button", { name: "사진 선택" }))
    const input = (await screen.findByLabelText("이미지 파일")) as HTMLInputElement
    expect(input.accept).toContain("image/gif")
    fireEvent.change(input, { target: { files: [file] } })
    await screen.findByAltText("미리보기")
    expect(preparePersonalImageBlob).toHaveBeenCalledWith(file)
    fireEvent.click(screen.getByRole("button", { name: "등록" }))

    await waitFor(() => expect(upload).toHaveBeenCalledWith("user-1", blob))
    await waitFor(() => expect(screen.queryByTestId("image-source-dialog")).toBeNull())
    expect((await screen.findByRole("status")).textContent).toContain("변경했습니다")
    expect(screen.getByRole("button", { name: "직접 올린 사진 삭제" })).toBeTruthy()

    const gifBlob = new Blob(["GIF89a"], { type: "image/gif" })
    preparePersonalImageBlob.mockResolvedValueOnce({ blob: gifBlob, contentType: "image/gif", ext: "gif" })
    upload.mockResolvedValueOnce("user-1/profile.gif")
    fireEvent.click(screen.getByRole("button", { name: "사진 변경" }))
    const gifFile = new File(["GIF89a"], "anim.gif", { type: "image/gif" })
    fireEvent.change(await screen.findByLabelText("이미지 파일"), { target: { files: [gifFile] } })
    await screen.findByAltText("미리보기")
    fireEvent.click(screen.getByRole("button", { name: "등록" }))

    await waitFor(() => expect(upload).toHaveBeenCalledWith("user-1", gifBlob))
  })

  it("shows the resize error and does not upload", async () => {
    preparePersonalImageBlob.mockRejectedValue(new Error("원본 이미지는 5MB 이하만 업로드 가능합니다."))
    render(<ProfileAvatarCard />)

    fireEvent.click(screen.getByRole("button", { name: "사진 선택" }))
    fireEvent.change(await screen.findByLabelText("이미지 파일"), { target: { files: [new File(["x"], "big.png", { type: "image/png" })] } })

    expect((await within(screen.getByTestId("image-source-dialog")).findByRole("alert")).textContent).toContain("5MB")
    expect(upload).not.toHaveBeenCalled()
  })

  it("keeps the dialog open and shows the upload error when saving fails", async () => {
    preparePersonalImageBlob.mockResolvedValue({ blob: new Blob(["x"], { type: "image/webp" }), contentType: "image/webp", ext: "webp" })
    upload.mockRejectedValue(new Error("업로드 실패"))
    render(<ProfileAvatarCard />)

    fireEvent.click(screen.getByRole("button", { name: "사진 선택" }))
    fireEvent.change(await screen.findByLabelText("이미지 파일"), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } })
    await screen.findByAltText("미리보기")
    fireEvent.click(screen.getByRole("button", { name: "등록" }))

    expect((await within(screen.getByTestId("image-source-dialog")).findByRole("alert")).textContent).toBe("업로드 실패")
    expect(screen.getByTestId("image-source-dialog")).toBeTruthy()
  })

  it("does not revoke the shared cached avatar URL when it unmounts", async () => {
    download.mockResolvedValue("blob:shared-avatar")
    const { unmount } = render(<ProfileAvatarCard />)
    await screen.findByRole("button", { name: "직접 올린 사진 삭제" })
    unmount()

    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it("reuses the shared cached avatar URL after upload without creating or revoking an extra local URL (R124-REV-001)", async () => {
    const blob = new Blob(["x"], { type: "image/webp" })
    preparePersonalImageBlob.mockResolvedValueOnce({ blob, contentType: "image/webp", ext: "webp" })
    upload.mockResolvedValueOnce("user-1/profile.webp")
    download.mockResolvedValueOnce(null).mockResolvedValueOnce("blob:cached-after-upload")

    const createObjectUrlSpy = vi.fn(() => "blob:dialog-preview")
    URL.createObjectURL = createObjectUrlSpy

    const { unmount } = render(<ProfileAvatarCard />)
    fireEvent.click(screen.getByRole("button", { name: "사진 선택" }))
    fireEvent.change(await screen.findByLabelText("이미지 파일"), {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    })
    await screen.findByAltText("미리보기")
    createObjectUrlSpy.mockClear()
    vi.mocked(URL.revokeObjectURL).mockClear()

    fireEvent.click(screen.getByRole("button", { name: "등록" }))

    const img = await screen.findByAltText("현재 프로필 사진")
    expect(img.getAttribute("src")).toBe("blob:cached-after-upload")
    expect(createObjectUrlSpy).not.toHaveBeenCalled()

    unmount()
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith("blob:cached-after-upload")
  })

  it("revokes a locally created fallback preview URL when upload falls back and the card unmounts (R124-REV-001)", async () => {
    const blob = new Blob(["x"], { type: "image/webp" })
    preparePersonalImageBlob.mockResolvedValueOnce({ blob, contentType: "image/webp", ext: "webp" })
    upload.mockResolvedValueOnce("user-1/profile.webp")
    download.mockResolvedValue(null)

    let counter = 0
    URL.createObjectURL = vi.fn(() => `blob:local-${++counter}`)

    const { unmount } = render(<ProfileAvatarCard />)
    fireEvent.click(screen.getByRole("button", { name: "사진 선택" }))
    fireEvent.change(await screen.findByLabelText("이미지 파일"), {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    })
    await screen.findByAltText("미리보기")
    fireEvent.click(screen.getByRole("button", { name: "등록" }))

    const img = await screen.findByAltText("현재 프로필 사진")
    expect(img.getAttribute("src")).toBe("blob:local-2")

    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local-2")
  })

  it("removes an existing custom photo", async () => {
    download.mockResolvedValue("blob:existing")
    remove.mockResolvedValue(undefined)
    render(<ProfileAvatarCard />)

    fireEvent.click(await screen.findByRole("button", { name: "직접 올린 사진 삭제" }))

    await waitFor(() => expect(remove).toHaveBeenCalledWith("user-1"))
    await waitFor(() => expect(screen.queryByRole("button", { name: "직접 올린 사진 삭제" })).toBeNull())
  })
})
