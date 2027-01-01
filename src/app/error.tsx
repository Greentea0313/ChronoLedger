"use client"

import { ErrorScreen, type ErrorScreenProps } from "@/components/error/error-screen"

export default function RootError(props: ErrorScreenProps) {
  return (
    <main className="min-h-screen bg-app text-content">
      <ErrorScreen {...props} />
    </main>
  )
}
