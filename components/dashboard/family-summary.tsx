import Link from "next/link";
import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, CalendarDaysIcon, FileDownIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DIRECTION_LABEL, type Momentum } from "@/lib/analytics/momentum";
import { formatMinutes } from "@/lib/analytics/study-log";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { genitive } from "@/lib/domain/text";
import { cn } from "@/lib/utils";
import { DigitBoxes } from "./digit-boxes";
import { MomentumBubbles } from "./momentum-bubbles";

export type FamilySummaryProps = {
  name: string;
  yks: { days: number; date: string; estimated: boolean };
  momenta: Momentum[];
  sentence: string | null;
  goal: { label: string; distance: number | null; reached: boolean } | null;
  plan: { done: number; total: number; studyMinutes?: number };
  /** Sınav kimliği → deneme ortalaması (karnedeki ORT toplamı); yoksa null */
  averages?: Record<string, number | null>;
  /** Takvimdeki sıradaki deneme */
  nextExam?: { name: string; type: string; dateLabel: string; days: number } | null;
};

const DIRECTION_STYLE = {
  up: { Icon: ArrowUpIcon, cls: "text-success" },
  flat: { Icon: ArrowRightIcon, cls: "text-muted-foreground" },
  down: { Icon: ArrowDownIcon, cls: "text-destructive" },
} as const;

/**
 * Özetin ilk ekranı: teknik olmayan bir veli de 10 saniyede "durum nasıl?" sorusunun
 * cevabını görür. Jargon yok; "net" ilk kullanıldığı yerde açıklanır.
 */
export function FamilySummary({ name, yks, momenta, sentence, goal, plan, averages = {}, nextExam = null }: FamilySummaryProps) {
  const first = name.split(" ")[0];
  return (
    <section aria-labelledby="ozet-baslik" className="space-y-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{genitive(first)} gidişatı</p>
          <h1 id="ozet-baslik" className="type-page-title">
            Özet
          </h1>
        </div>
        <div className="flex flex-col items-end rounded-md border-[1.5px] border-form px-3 py-1.5">
          <span className="font-mono text-2xl leading-none font-bold text-form-strong tabular-nums">{Math.max(0, yks.days)}</span>
          <span className="text-xs text-muted-foreground">
            gün kaldı YKS&apos;ye
            {yks.estimated ? (
              <>
                {" "}
                (
                <Link href="/settings" className="underline underline-offset-2">
                  tahmini
                </Link>
                )
              </>
            ) : null}
          </span>
        </div>
      </header>

      {/* Gidişat: her sınav türü için büyük, renk ve okla kodlu durum */}
      <div className="space-y-3 rounded-[10px] border-[1.5px] border-form-soft bg-card p-4">
        {momenta.map((m) => {
          const d = DIRECTION_STYLE[m.direction];
          return (
            <div key={m.type} className="space-y-2">
              <p className={cn("flex items-center gap-2 text-lg font-bold", d.cls)}>
                <d.Icon className="size-5" aria-hidden />
                <span className="text-foreground">{m.type} netleri</span> {DIRECTION_LABEL[m.direction]}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <MomentumBubbles steps={m.steps} />
                {m.steps.length ? (
                  <span className="text-xs text-muted-foreground">dolu yuvarlak: bir önceki denemeden iyi</span>
                ) : (
                  <span className="text-xs text-muted-foreground">Gidişat için ikinci deneme gerekiyor.</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Son deneme kartları: telefonda yana kaydırılır, geniş ekranda yan yana.
          `relative`: içteki mutlak konumlu ekran okuyucu metinleri kaydırma kutusundan taşıp sayfayı genişletmesin */}
      <div
        aria-label="Son denemeler"
        className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0"
      >
        {momenta.map((m, i) => (
          <article
            key={m.type}
            className={cn(
              "w-[86%] shrink-0 snap-start space-y-3 rounded-[10px] border-[1.5px] bg-card p-4 md:w-auto",
              i === 0 ? "border-foreground" : "border-border",
            )}
          >
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-bold">
                {m.type}, {formatDate(m.latest.exam_date)}
              </span>
              <Link href={`/exams/${m.latest.id}`} className="truncate text-muted-foreground underline-offset-4 hover:underline">
                {m.latest.exam_name}
              </Link>
            </div>
            <div className="flex items-end gap-2">
              <DigitBoxes value={m.latest.total_net} label="net" />
              <span className="pb-1.5 text-sm text-muted-foreground">net</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Net: doğru sayısından, her 4 yanlış için 1 doğru düşülerek bulunur.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {m.netChange != null ? (
                <span className={cn("font-bold", m.netChange > 0 ? "text-success" : m.netChange < 0 ? "text-destructive" : "text-muted-foreground")}>
                  {m.netChange > 0 ? "▲" : m.netChange < 0 ? "▼" : "="} {formatNet(Math.abs(m.netChange))} net
                  <span className="sr-only"> önceki denemeye göre</span>
                </span>
              ) : (
                <span className="text-muted-foreground">İlk deneme</span>
              )}
              {m.latest.rank_general != null ? (
                <span>
                  Sıralama {formatInt(m.latest.rank_general)}
                  {m.rankChange != null && m.rankChange !== 0 ? (
                    <span className={cn("ml-1 font-bold", m.rankChange > 0 ? "text-success" : "text-destructive")}>
                      {m.rankChange > 0 ? "▲" : "▼"} {formatInt(Math.abs(m.rankChange))}
                      <span className="sr-only">{m.rankChange > 0 ? " sıra yukarı" : " sıra aşağı"}</span>
                    </span>
                  ) : null}
                </span>
              ) : null}
            </div>
            {averages[m.latest.id] != null ? (
              <AverageLine net={m.latest.total_net} avg={averages[m.latest.id]!} />
            ) : null}
          </article>
        ))}
      </div>

      {sentence ? <p className="text-[0.9375rem] leading-relaxed text-pretty">{sentence}</p> : null}

      {nextExam ? (
        <Link href="/plan" className="flex items-center gap-3 rounded-[10px] border bg-card px-4 py-3 text-sm">
          <CalendarDaysIcon className="size-5 shrink-0 text-form-strong" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">Sıradaki deneme</span>
            <span className="block truncate font-medium">
              {nextExam.type} · {nextExam.name}
            </span>
            <span className="block text-xs text-muted-foreground">{nextExam.dateLabel}</span>
          </span>
          <span className="shrink-0 font-bold text-form-strong">
            {nextExam.days === 0 ? "Bugün" : nextExam.days === 1 ? "Yarın" : `${nextExam.days} gün`}
          </span>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/analiz/hedefler" className="space-y-0.5 border-t-[1.5px] border-form pt-2">
          <span className="block text-xs text-muted-foreground">{goal ? goal.label : "Hedef"}</span>
          <span className="block font-bold">
            {!goal
              ? "Hedef ekle"
              : goal.reached
                ? "Hedef aralığında"
                : goal.distance != null
                  ? `${formatInt(goal.distance)} sıra kaldı`
                  : "Mesafe hesaplanamadı"}
          </span>
        </Link>
        <Link href="/plan" className="space-y-0.5 border-t-[1.5px] border-form pt-2">
          <span className="block text-xs text-muted-foreground">Bu haftanın planı</span>
          <span className="block font-bold">
            {plan.total ? `${plan.total} görevden ${plan.done} tanesi bitti` : "Haftayı planla"}
          </span>
          {plan.studyMinutes ? <span className="block text-xs text-muted-foreground">{formatMinutes(plan.studyMinutes)} çalışıldı</span> : null}
        </Link>
      </div>

      <a href="/api/reports?days=30" className={buttonVariants({ size: "lg", className: "w-full" })}>
        <FileDownIcon aria-hidden /> Veli raporunu indir
      </a>
    </section>
  );
}


/** "Deneme ortalaması 53,31 · 16,69 net üstünde" */
function AverageLine({ net, avg }: { net: number | null; avg: number }) {
  if (net == null) return null;
  const diff = net - avg;
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">Deneme ortalaması {formatNet(avg)}</span>
      {" · "}
      <span className={cn("font-bold", diff >= 0 ? "text-success" : "text-destructive")}>
        {formatNet(Math.abs(diff))} net {diff >= 0 ? "üstünde" : "altında"}
      </span>
    </p>
  );
}
