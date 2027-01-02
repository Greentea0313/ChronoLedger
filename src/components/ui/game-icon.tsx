"use client"

import { useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * ChronoLedger 웹 디자인(--primary 인디고~바이올렛 그라데이션)에 맞춘 기본 게임패드 아이콘.
 * 일반 HTML 컨테이너와 Recharts SVG 축 틱 양쪽에서 공용함.
 */
export function DefaultGamepadIcon({
  className,
  x,
  y,
  width,
  height,
}: {
  className?: string
  x?: number
  y?: number
  width?: number
  height?: number
}) {
  const gradId = useId()
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      x={x}
      y={y}
      width={width}
      height={height}
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="14" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--primary))" />
          <stop offset="100%" stopColor="#B47CFF" />
        </linearGradient>
      </defs>
      <path
        d="M14.5 14.5C19 14.5 21 16 24 16C27 16 29 14.5 33.5 14.5C39 14.5 42.5 20.5 43.2 28.5C43.8 34.5 40.5 38 37 36.8C34.5 36 32.5 33 29.5 31.8C26.5 30.8 21.5 30.8 18.5 31.8C15.5 33 13.5 36 11 36.8C7.5 38 4.2 34.5 4.8 28.5C5.5 20.5 9 14.5 14.5 14.5Z"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 20.5V26.5M11.5 23.5H17.5"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="33" cy="20.5" r="1.8" stroke={`url(#${gradId})`} strokeWidth="2.4" />
      <circle cx="33" cy="26.5" r="1.8" stroke={`url(#${gradId})`} strokeWidth="2.4" />
      <circle cx="30" cy="23.5" r="1.8" stroke={`url(#${gradId})`} strokeWidth="2.4" />
      <circle cx="36" cy="23.5" r="1.8" stroke={`url(#${gradId})`} strokeWidth="2.4" />
    </svg>
  )
}

export interface GameIconProps {
  src?: string | null
  alt?: string
  className?: string
  fallbackIcon?: React.ReactNode
  fallbackClassName?: string
  priority?: boolean
}

export function GameIcon({
  src,
  alt = "",
  className = "w-full h-full object-cover",
  fallbackIcon,
  fallbackClassName = "w-3/5 h-3/5",
  priority = false,
}: GameIconProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setIsLoaded(false)
    setHasError(false)
    setRetryCount(0)
  }, [src])

  const handleError = () => {
    if (retryCount === 0) setRetryCount(1)
    else setHasError(true)
  }

  // An icon in prerendered HTML can finish or fail before React attaches onLoad/onError, so its state is read here too.
  useEffect(() => {
    const img = imgRef.current
    if (!img?.complete || !img.currentSrc) return
    if (img.naturalWidth > 0) setIsLoaded(true)
    else setRetryCount(1)
  }, [src])

  if (!src || hasError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-2">
        {fallbackIcon ?? <DefaultGamepadIcon className={fallbackClassName} />}
      </div>
    )
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!isLoaded && (
        <div className="absolute inset-0 animate-pulse bg-surface-2" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        key={retryCount}
        src={src}
        alt={alt}
        className={cn(
          "transition-opacity duration-200",
          isLoaded ? "opacity-100" : "opacity-0",
          className,
        )}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={handleError}
      />
    </div>
  )
}
