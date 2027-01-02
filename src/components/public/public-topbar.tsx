"use client"

import Link from "next/link"
import { BrandLogo } from "@/components/layout/brand-logo"
import { useAuth } from "@/lib/auth-context"

const LINK_CLASS = "inline-flex min-h-10 items-center px-2 text-content-secondary transition-colors hover:text-content"

/**
 * R185-01: header of the public schedule pages, so a visitor from search sees which service this is.
 * `showListLink` is for the game pages only: on the list itself the link would go nowhere.
 */
export function PublicTopbar({ showListLink = false }: { showListLink?: boolean }) {
  const { user } = useAuth()
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
        <Link href="/" className="inline-flex min-h-10 items-center text-xl">
          <BrandLogo />
        </Link>
        <nav aria-label="공개 페이지 메뉴" className="flex items-center gap-1 text-sm font-semibold">
          {showListLink && (
            <Link href="/games" className={LINK_CLASS}>
              다른 게임 일정
            </Link>
          )}
          <Link href={user ? "/dashboard" : "/auth"} className={LINK_CLASS}>
            {user ? "내 캘린더" : "로그인"}
          </Link>
        </nav>
      </div>
    </header>
  )
}
