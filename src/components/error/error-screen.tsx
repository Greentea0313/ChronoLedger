"use client"

import { useEffect } from "react"
import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { reportClientError } from "@/lib/error-reporter"

export interface ErrorScreenProps {
  error: Error & { digest?: string }
  reset: () => void
}

/** R164: shared body of every error boundary. Reports the error and offers a way out. */
export function ErrorScreen({ error, reset }: ErrorScreenProps) {
  useEffect(() => {
    reportClientError(error)
  }, [error])

  return (
    <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      <TriangleAlert className="h-10 w-10 text-warning" aria-hidden="true" />
      <h1 className="text-xl font-bold text-content">
        화면을 표시하지 못했습니다
      </h1>
      <p className="break-keep text-sm leading-relaxed text-content-secondary">
        문제가 생겨 화면을 열지 못했습니다. 이미 저장한 기록은 그대로 있습니다.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset}>
          다시 시도
        </Button>
        <Button asChild variant="outline">
          {/* A full page load on purpose: it clears the broken state that client navigation would keep. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/dashboard">처음으로</a>
        </Button>
      </div>
    </div>
  )
}
