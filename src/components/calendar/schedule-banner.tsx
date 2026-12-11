interface ScheduleBannerProps {
  type: "VERSION" | "PICKUP" | "CONTENTS" | "BROADCAST" | "OTHER"
}

export function ScheduleBanner({ type }: ScheduleBannerProps) {
  const palette =
    type === "VERSION"
      ? "border-success/50 bg-success/15 text-success"
      : type === "PICKUP"
        ? "border-primary/50 bg-primary/15 text-primary"
        : type === "BROADCAST"
          ? "border-[#FF4A42]/50 bg-[#FF4A42]/15 text-[#FF4A42]"
          : type === "OTHER"
            ? "border-schedule-other/50 bg-schedule-other/15 text-schedule-other"
            : "border-purple-500/40 bg-purple-500/15 text-purple-700 dark:text-purple-300"

  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded border px-1 py-[1px] text-[8px] md:text-[9px] font-semibold leading-tight ${palette}`}
    >
      {type}
    </span>
  )
}
