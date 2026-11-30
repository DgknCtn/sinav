import { cn } from "@/lib/utils";

/** app/icon.svg ile aynı işaret: optik formun cevap yuvarlakları, biri işaretlenmiş. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("shrink-0", className)}>
      <rect width="64" height="64" rx="12" fill="#23252b" />
      <circle cx="16" cy="32" r="7" fill="none" stroke="#fbfbf9" strokeWidth="3" />
      <circle cx="32" cy="32" r="7" fill="#d9436a" />
      <circle cx="48" cy="32" r="7" fill="none" stroke="#fbfbf9" strokeWidth="3" />
    </svg>
  );
}
