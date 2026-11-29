import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Yükle", "Doğrula", "Kaydet"] as const;

/** İçe aktarma akışında bulunulan adım (1: yükleme, 2: doğrulama). */
export function ImportSteps({ current, manual = false }: { current: 1 | 2; manual?: boolean }) {
  const labels = manual ? (["Tür seç", "Gir", "Kaydet"] as const) : STEPS;
  return (
    <ol className="mb-6 flex items-center gap-2 text-sm" aria-label="İçe aktarma adımları">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "text-muted-foreground",
              )}
            >
              {done ? <CheckIcon className="size-4" aria-hidden /> : n}
            </span>
            <span className={cn(active ? "font-medium" : "text-muted-foreground")}>
              {label}
              {done ? <span className="sr-only"> (tamamlandı)</span> : null}
            </span>
            {n < labels.length ? <span aria-hidden className="h-px w-6 bg-border sm:w-10" /> : null}
          </li>
        );
      })}
    </ol>
  );
}
