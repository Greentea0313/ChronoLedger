import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "페이지를 찾을 수 없습니다 | 가챠노트" }

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-app px-4 text-center text-content">
      <p className="text-4xl font-bold text-primary">404</p>
      <h1 className="text-xl font-bold">페이지를 찾을 수 없습니다</h1>
      <p className="text-sm leading-relaxed text-content-secondary">주소가 바뀌었거나 없는 페이지입니다.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/dashboard">캘린더로 가기</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/games">게임 일정 보기</Link>
        </Button>
      </div>
    </main>
  )
}
