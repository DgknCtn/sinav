import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, InfoIcon, TrendingUpIcon } from "lucide-react";
import type { Insight } from "@/lib/analytics/insights";
import { cn } from "@/lib/utils";

const TONE = {
  positive: { Icon: TrendingUpIcon, cls: "bg-success-soft text-success", label: "Olumlu" },
  warning: { Icon: AlertTriangleIcon, cls: "bg-warning-soft text-warning", label: "Dikkat" },
  info: { Icon: InfoIcon, cls: "bg-info-soft text-info", label: "Bilgi" },
} as const;

/** Kurala dayalı içgörüler; ton simge + metinle de verilir, yalnızca renge dayanmaz. */
export function InsightList({ insights }: { insights: Insight[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {insights.map((i) => {
        const t = TONE[i.tone];
        const body = (
          <>
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", t.cls)}>
              <t.Icon className="size-4.5" aria-hidden />
              <span className="sr-only">{t.label}:</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{i.title}</span>
              <span className="mt-0.5 block text-sm text-pretty text-muted-foreground">{i.detail}</span>
            </span>
            {i.href ? <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
          </>
        );
        return (
          <li key={i.id}>
            {i.href ? (
              <Link href={i.href} className="flex h-full gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
                {body}
              </Link>
            ) : (
              <div className="flex h-full gap-3 rounded-xl border bg-card p-4">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
