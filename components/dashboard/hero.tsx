import Link from "next/link";
import { ArrowRightIcon, BookOpenCheckIcon, CalendarClockIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Delta } from "@/components/common/status-text";
import { formatDate, formatNet } from "@/lib/domain/numbers";

export type HeroProps = {
  name: string;
  latest: { id: string; name: string; type: string; date: string; net: number | null; delta: number | null } | null;
  yks: { days: number; date: string; estimated: boolean } | null;
  focus: { topic: string; subject: string; reason: string } | null;
  plan: { done: number; total: number };
};

/** Genel bakışın ilk ekranı: son durum, geri sayım ve bugünkü odak. */
export function DashboardHero({ name, latest, yks, focus, plan }: HeroProps) {
  const pct = plan.total ? Math.round((plan.done / plan.total) * 100) : 0;
  return (
    <section aria-label="Özet" className="overflow-hidden rounded-2xl border bg-card">
      <div className="grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4 p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Merhaba {name.split(" ")[0]}</p>
              {latest ? (
                <>
                  <p className="mt-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Son deneme · {latest.type}</p>
                  <Link href={`/exams/${latest.id}`} className="font-medium underline-offset-4 hover:underline">
                    {latest.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{formatDate(latest.date)}</p>
                </>
              ) : null}
            </div>
            {yks ? (
              <div className="rounded-xl bg-accent px-3 py-2 text-accent-foreground">
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  <CalendarClockIcon className="size-3.5" aria-hidden /> YKS&apos;ye
                </p>
                <p className="text-2xl leading-7 font-semibold tabular-nums">{yks.days > 0 ? yks.days : 0} gün</p>
                <p className="text-[0.6875rem] opacity-80">
                  {formatDate(yks.date)}
                  {yks.estimated ? (
                    <>
                      {" · "}
                      <Link href="/settings" className="underline underline-offset-2">
                        tahmini
                      </Link>
                    </>
                  ) : null}
                </p>
              </div>
            ) : null}
          </div>
          {latest ? (
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <p className="text-5xl leading-none font-semibold tracking-tight tabular-nums">{formatNet(latest.net)}</p>
              <p className="pb-1 text-sm text-muted-foreground">net</p>
              {latest.delta != null ? (
                <p className="pb-1 text-sm">
                  <Delta value={latest.delta} /> <span className="text-muted-foreground">öncekine göre</span>
                </p>
              ) : null}
            </div>
          ) : null}
          <Link href="/import" className={buttonVariants({ className: "w-full sm:w-auto" })}>
            <PlusIcon aria-hidden /> Yeni sonuç ekle
          </Link>
        </div>

        <div className="space-y-4 border-t bg-muted/40 p-5 md:border-t-0 md:border-l md:p-6">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <BookOpenCheckIcon className="size-3.5" aria-hidden /> Bugün odaklan
            </p>
            {focus ? (
              <>
                <p className="mt-1.5 text-lg font-semibold">
                  {focus.topic} <span className="text-sm font-normal text-muted-foreground">· {focus.subject}</span>
                </p>
                <p className="text-sm text-pretty text-muted-foreground">{focus.reason}</p>
              </>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">
                Konu bazlı sonuç içeren denemeler ekledikçe en çok kaçırdığın konular burada görünecek.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Bu haftanın planı</span>
              <span className="text-muted-foreground tabular-nums">
                {plan.total ? `${plan.done}/${plan.total}` : "Plan yok"}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-background" role="progressbar" aria-label="Haftalık plan ilerlemesi" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <Link href="/plan" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
            {plan.total ? "Plana git" : "Haftayı planla"} <ArrowRightIcon aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
