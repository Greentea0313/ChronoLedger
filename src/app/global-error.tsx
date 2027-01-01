"use client"

import "./globals.css"
import { ErrorScreen, type ErrorScreenProps } from "@/components/error/error-screen"

/** Replaces the root layout when the layout itself fails, so it brings its own document and styles. */
export default function GlobalError(props: ErrorScreenProps) {
  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning>
      <head>
        <title>가챠노트</title>
      </head>
      <body className="min-h-screen bg-app text-content">
        <main>
          <ErrorScreen {...props} />
        </main>
      </body>
    </html>
  )
}
