import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  accountDeletionStatusMessage,
  fetchAccountDeletionStatus,
  requestAccountDeletion,
} from "./account-deletion"

const { getSession, rpc } = vi.hoisted(() => ({
  getSession: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: { getSession },
    rpc,
  },
}))

describe("account deletion client", () => {
  beforeEach(() => {
    getSession.mockReset().mockResolvedValue({
      data: { session: { access_token: "user-access-token" } },
      error: null,
    })
    rpc.mockReset()
  })

  it("calls request_account_deletion RPC with confirmation email and returns status token", async () => {
    rpc.mockResolvedValueOnce({
      data: "opaque-status-token",
      error: null,
    })

    await expect(requestAccountDeletion("user@example.com")).resolves.toBe("opaque-status-token")
    expect(rpc).toHaveBeenCalledWith("request_account_deletion", {
      p_confirmation_email: "user@example.com",
    })
  })

  it("rejects an invalid confirmation email and preserves explicit RPC errors", async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "CONFIRMATION_REQUIRED" },
    })
    await expect(requestAccountDeletion("wrong@example.com"))
      .rejects.toThrow("CONFIRMATION_REQUIRED")

    rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "SOME_UNEXPECTED_ERROR" },
    })
    await expect(requestAccountDeletion("user@example.com"))
      .rejects.toThrow("ACCOUNT_DELETION_REQUEST_FAILED")
  })

  it("reads an opaque status token via get_account_deletion_status RPC without exposing details", async () => {
    rpc.mockResolvedValueOnce({
      data: { status: "DATA_CLEANUP", updatedAt: "2026-10-13T00:00:00Z" },
      error: null,
    })
    await expect(fetchAccountDeletionStatus("opaque-token")).resolves.toBe("DATA_CLEANUP")
    expect(rpc).toHaveBeenCalledWith("get_account_deletion_status", {
      p_status_token: "opaque-token",
    })
  })

  it("returns null when status token is not found or empty", async () => {
    await expect(fetchAccountDeletionStatus("")).resolves.toBeNull()

    rpc.mockResolvedValueOnce({
      data: null,
      error: null,
    })
    await expect(fetchAccountDeletionStatus("not-found-token")).resolves.toBeNull()
  })

  it("maps account deletion statuses to user-facing messages including updated R142 MANUAL_REVIEW copy", () => {
    expect(accountDeletionStatusMessage("PENDING")).toBe("요청을 접수했습니다. 정리 작업을 기다리고 있습니다.")
    expect(accountDeletionStatusMessage("STORAGE_CLEANUP")).toBe("비공개 게임 아이콘을 정리하고 있습니다.")
    expect(accountDeletionStatusMessage("DATA_CLEANUP")).toBe("개인 데이터를 정리하고 있습니다.")
    expect(accountDeletionStatusMessage("EMAIL_PENDING")).toBe("정리 완료 안내 메일을 보내고 있습니다.")
    expect(accountDeletionStatusMessage("AUTH_DELETE_PENDING")).toBe("인증 계정 삭제를 마무리하고 있습니다.")
    expect(accountDeletionStatusMessage("MANUAL_REVIEW")).toBe(
      "정리 작업 재시도 한도를 초과해 운영자 확인이 필요합니다. 개인 데이터 접근은 계속 차단됩니다.",
    )
    expect(accountDeletionStatusMessage("COMPLETED")).toBe("계정 삭제가 완료되었습니다.")
  })
})
