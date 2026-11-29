import { cn } from "@/lib/utils";

/** app/icon.svg ile aynı işaret; tema renginden bağımsız marka rengi korunur. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("shrink-0", className)}>
      <rect width="64" height="64" rx="14" fill="#4747c9" />
      <path d="M14 44 L26 33 L35 38 L50 21" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="21" r="5" fill="#ffd166" />
    </svg>
  );
}
