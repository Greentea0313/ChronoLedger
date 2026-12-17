"use client"

import type { MouseEvent, ReactNode } from "react"
import { isDesktopRuntime } from "@/lib/auth-adapter"

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi
const TRAILING_PUNCTUATION = /[.,;:!?)\]}>」』。、]+$/

export type TextPart = { type: "text"; value: string } | { type: "link"; value: string }

/** 텍스트에서 http(s) 주소만 링크 조각으로 분리함. 끝의 문장부호는 링크에서 제외함. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of Array.from(text.matchAll(URL_PATTERN))) {
    const start = match.index ?? 0
    let url = match[0]
    const trimmed = url.replace(TRAILING_PUNCTUATION, "")
    url = trimmed
    if (!isSafeHttpUrl(url)) continue
    if (start > last) parts.push({ type: "text", value: text.slice(last, start) })
    parts.push({ type: "link", value: url })
    last = start + url.length
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) })
  return parts
}

export function hasLink(text: string): boolean {
  return splitLinks(text).some((part) => part.type === "link")
}

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

async function handleClick(event: MouseEvent<HTMLAnchorElement>, url: string) {
  // 카드 클릭 이벤트로 전파되지 않도록 차단함.
  event.stopPropagation()
  if (!isDesktopRuntime()) return
  // Tauri 웹뷰는 앱 안에서 이동하므로 외부 브라우저로 열도록 기본 동작을 막음.
  event.preventDefault()
  try {
    const { open } = await import("@tauri-apps/plugin-shell")
    await open(url)
  } catch {
    // 열기 실패 시 무시함(주소는 텍스트로 계속 보임).
  }
}

/** 메모 등 저장값은 그대로 두고 표시 단계에서만 http(s) 주소를 하이퍼링크로 렌더링함. */
export function LinkifiedText({ text }: { text: string }): ReactNode {
  // 데스크톱에서는 target=_blank를 쓰지 않음: tauri-plugin-shell 초기화 스크립트가 _blank 앵커를 자동으로 열어 직접 open 호출과 겹쳐 2회 열림.
  const desktop = isDesktopRuntime()
  return (
    <>
      {splitLinks(text).map((part, idx) =>
        part.type === "link" ? (
          <a
            key={idx}
            href={part.value}
            target={desktop ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={(event) => void handleClick(event, part.value)}
            className="break-all text-primary underline underline-offset-2 hover:opacity-80"
          >
            {part.value}
          </a>
        ) : (
          <span key={idx}>{part.value}</span>
        ),
      )}
    </>
  )
}
