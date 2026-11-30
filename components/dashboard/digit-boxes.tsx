import { formatNet } from "@/lib/domain/numbers";
import { cn } from "@/lib/utils";

/** Net, optik formun numara kutuları gibi rakam rakam yazılır; virgül kutunun dışında kalır. */
export function DigitBoxes({ value, size = "lg", label }: { value: number | null; size?: "lg" | "sm"; label: string }) {
  const text = formatNet(value);
  if (value == null) return <span className="font-mono text-3xl font-bold">—</span>;
  return (
    <span role="img" aria-label={`${text} ${label}`} className="inline-flex items-end gap-1">
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span
            key={i}
            aria-hidden
            className={cn(
              "flex items-center justify-center rounded-[5px] border-[1.5px] border-form bg-card font-mono font-bold tabular-nums",
              size === "lg" ? "h-[3.25rem] w-10 text-[2rem]" : "h-9 w-7 text-xl",
            )}
          >
            {ch}
          </span>
        ) : (
          <span key={i} aria-hidden className={cn("font-bold", size === "lg" ? "pb-1 text-2xl" : "text-lg")}>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}
