import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";
import { formatSigned } from "@/lib/domain/numbers";
import { cn } from "@/lib/utils";

/**
 * Değişim göstergesi. Renk tek başına anlam taşımaz: simge + metin birlikte verilir.
 * `higherIsBetter=false` sıralama gibi küçük değerin iyi olduğu alanlar içindir.
 */
export function Delta({
  value,
  digits = 2,
  higherIsBetter = true,
  className,
  suffix,
}: {
  value: number | null | undefined;
  digits?: number;
  higherIsBetter?: boolean;
  className?: string;
  suffix?: string;
}) {
  if (value == null) return <span className={cn("text-muted-foreground", className)}>—</span>;
  const good = higherIsBetter ? value > 0 : value < 0;
  const bad = higherIsBetter ? value < 0 : value > 0;
  const Icon = value === 0 ? MinusIcon : value > 0 ? ArrowUpIcon : ArrowDownIcon;
  const label = value === 0 ? "değişim yok" : good ? "iyileşme" : "düşüş";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 tabular-nums",
        good && "text-emerald-700 dark:text-emerald-400",
        bad && "text-red-700 dark:text-red-400",
        value === 0 && "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span>
        {formatSigned(value, digits)}
        {suffix}
      </span>
      <span className="sr-only">({label})</span>
    </span>
  );
}

export function NotInPdf({ children = "Bu PDF'de bulunmuyor" }: { children?: React.ReactNode }) {
  return <span className="text-xs italic text-muted-foreground">{children}</span>;
}
