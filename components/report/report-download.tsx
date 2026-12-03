"use client";

import { useState } from "react";
import { FileDownIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PERIODS = [
  { days: 30, label: "Son 30 gün" },
  { days: 90, label: "Son 3 ay" },
  { days: 365, label: "Son 1 yıl" },
] as const;

/** Veli raporu: dönem seçilir, PDF sunucuda üretilip indirilir. */
export function ReportDownload() {
  const [days, setDays] = useState<number>(30);
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Rapor dönemi" className="inline-flex w-full rounded-lg border bg-muted/50 p-0.5 sm:w-auto">
        {PERIODS.map((p) => (
          <button
            key={p.days}
            type="button"
            role="radio"
            aria-checked={days === p.days}
            onClick={() => setDays(p.days)}
            className={cn(
              "h-11 flex-1 rounded-md px-3 text-sm whitespace-nowrap text-muted-foreground md:h-9",
              days === p.days && "bg-background font-medium text-foreground shadow-sm",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div>
        <a href={`/api/reports?days=${days}`} className={buttonVariants({ variant: "outline" })}>
          <FileDownIcon aria-hidden /> PDF raporu indir
        </a>
      </div>
    </div>
  );
}
