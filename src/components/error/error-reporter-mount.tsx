"use client"

import { useEffect } from "react"
import { detectClientPlatform, isAutomatedClientEnvironment } from "@/lib/client-platform"
import { listenForClientErrors } from "@/lib/error-reporter"

/** R164: listens for errors no boundary catches, on every route. */
export function ErrorReporterMount() {
  useEffect(
    () => listenForClientErrors({ platform: detectClientPlatform(), isAutomated: isAutomatedClientEnvironment() }),
    [],
  )
  return null
}
