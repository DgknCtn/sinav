import Link from "next/link";
import { cn } from "@/lib/utils";

export const RANGES = [
  { value: "5", label: "Son 5" },
  { value: "3a", label: "3 ay" },
  { value: "tum", label: "Tümü" },
] as const;
export type Range = (typeof RANGES)[number]["value"];

export function parseRange(v: string | string[] | undefined): Range {
  const s = Array.isArray(v) ? v[0] : v;
  return RANGES.some((r) => r.value === s) ? (s as Range) : "tum";
}

/** Grafikler için zaman aralığı: yatay kaydırma yerine aralık seçilir (URL'de saklanır). */
export function RangeSelector({ value, basePath }: { value: Range; basePath: string }) {
  return (
    <nav aria-label="Zaman aralığı" className="inline-flex rounded-lg border bg-card p-0.5">
      {RANGES.map((r) => (
        <Link
          key={r.value}
          href={r.value === "tum" ? basePath : `${basePath}?aralik=${r.value}`}
          scroll={false}
          aria-current={value === r.value ? "true" : undefined}
          className={cn(
            "inline-flex h-11 min-w-16 items-center justify-center rounded-md px-3 text-sm md:h-8",
            value === r.value ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {r.label}
        </Link>
      ))}
    </nav>
  );
}
