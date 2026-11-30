import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, InfoIcon } from "lucide-react";
import type { Insight } from "@/lib/analytics/insights";
import { cn } from "@/lib/utils";

const TONE = {
  positive: { Icon: ArrowUpIcon, cls: "text-success", label: "Olumlu" },
  warning: { Icon: ArrowDownIcon, cls: "text-destructive", label: "Dikkat" },
  info: { Icon: InfoIcon, cls: "text-info", label: "Bilgi" },
} as const;

/** Kurala dayalı içgörüler tek bir listede; ton simge ve gizli etiketle de verilir. */
export function InsightList({ insights }: { insights: Insight[] }) {
  return (
    <ul className="divide-y rounded-[10px] border bg-card">
      {insights.map((i) => {
        const t = TONE[i.tone];
        const body = (
          <>
            <t.Icon className={cn("mt-0.5 size-5 shrink-0", t.cls)} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="sr-only">{t.label}: </span>
              <span className="block font-semibold">{i.title}</span>
              <span className="mt-0.5 block text-sm text-pretty text-muted-foreground">{i.detail}</span>
            </span>
            {i.href ? <ChevronRightIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden /> : null}
          </>
        );
        return (
          <li key={i.id}>
            {i.href ? (
              <Link href={i.href} className="flex gap-3 px-4 py-3.5 hover:bg-muted/50">
                {body}
              </Link>
            ) : (
              <div className="flex gap-3 px-4 py-3.5">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
