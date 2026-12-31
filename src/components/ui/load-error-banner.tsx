import { Button } from "@/components/ui/button"

interface LoadErrorBannerProps {
  message: string
  isRetrying: boolean
  onRetry: () => void
}

/** 조회 실패 안내. 다시 시도하는 동안은 버튼을 잠가 중복 요청을 막는다. */
export function LoadErrorBanner({ message, isRetrying, onRetry }: LoadErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{message}</p>
      <Button variant="outline" onClick={onRetry} disabled={isRetrying} className="h-10 shrink-0 text-content">
        {isRetrying ? "불러오는 중…" : "다시 시도"}
      </Button>
    </div>
  )
}
