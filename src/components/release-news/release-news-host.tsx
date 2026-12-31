"use client"

import { useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { isBetaChannel } from "@/lib/app-channel"
import { getAppVersion } from "@/lib/app-version"
import { useAuth } from "@/lib/auth-context"
import { setReleaseNewsOpen, setReleaseNewsSeen, useReleaseNewsOpen, useReleaseNewsSeen } from "@/lib/release-news-store"
import { getNewsState, RELEASE_NOTES, type ReleaseNoteItem, type ReleaseNoteKind } from "@/lib/release-notes"

const KIND_LABELS: Record<ReleaseNoteKind, string> = {
  new: "새 기능",
  changed: "달라진 점",
  notice: "꼭 확인",
  fixed: "개선·수정",
}

const MAX_RELEASES = 10

function ReleaseSection({ title, date, items }: { title: string; date?: string; items: ReleaseNoteItem[] }) {
  return (
    <section className="space-y-2 border-t border-line pt-3">
      <h3 className="flex flex-wrap items-baseline gap-2 font-semibold">
        {title}
        {date && <span className="text-xs font-normal text-content-secondary">{date}</span>}
      </h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.title} className="text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-content-secondary">
                {KIND_LABELS[item.kind]}
              </span>
              <span className="font-medium">{item.title}</span>
            </p>
            {item.body && <p className="mt-1 text-content-secondary">{item.body}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * R177: owns the unseen-news state and the release list dialog. Mounted once by the top bar inside the
 * beta gate, which reports the dot back through `onNewsChange`.
 */
export function ReleaseNewsHost({ onNewsChange }: { onNewsChange: (hasNews: boolean) => void }) {
  const { user, isLoading } = useAuth()
  const userId = user?.id
  const currentVersion = getAppVersion()
  const open = useReleaseNewsOpen()
  const seen = useReleaseNewsSeen(userId)
  const { hasNews, markSeen } = getNewsState({ seen, currentVersion, createdAt: user?.created_at })

  useEffect(() => {
    if (!isLoading && userId && markSeen) setReleaseNewsSeen(userId, currentVersion)
  }, [isLoading, userId, markSeen, currentVersion])

  useEffect(() => {
    if (open && userId) setReleaseNewsSeen(userId, currentVersion)
  }, [open, userId, currentVersion])

  useEffect(() => {
    onNewsChange(hasNews)
    return () => onNewsChange(false)
  }, [hasNews, onNewsChange])

  useEffect(() => () => setReleaseNewsOpen(false), [])

  return (
    <Dialog open={open} onOpenChange={setReleaseNewsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>새 소식</DialogTitle>
          <DialogDescription>업데이트로 달라진 점을 모았습니다.</DialogDescription>
        </DialogHeader>
        {/* 베타 빌드 전용: 배포 전에 문구를 확인함. 운영 빌드의 관리자 베타 미리보기에는 표시하지 않음. */}
        {isBetaChannel() && RELEASE_NOTES.unreleased.length > 0 && (
          <ReleaseSection title="다음 업데이트 예정" items={RELEASE_NOTES.unreleased} />
        )}
        {RELEASE_NOTES.releases.slice(0, MAX_RELEASES).map((release) => (
          <ReleaseSection key={release.version} title={release.version} date={release.date} items={release.items} />
        ))}
        <p className="border-t border-line pt-3 text-xs text-content-secondary">현재 버전 {currentVersion}</p>
      </DialogContent>
    </Dialog>
  )
}
