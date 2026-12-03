import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from "lucide-react";
import { LazyNetTrendChart } from "@/components/charts/lazy";
import { BrandMark } from "@/components/app/brand-mark";
import { DigitBoxes } from "@/components/dashboard/digit-boxes";
import { MomentumBubbles } from "@/components/dashboard/momentum-bubbles";
import { DIRECTION_LABEL, momentum, type Momentum } from "@/lib/analytics/momentum";
import { byDateAsc, type ExamWithSubjects } from "@/lib/analytics/series";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { subjectName, type ExamType } from "@/lib/domain/subjects";
import { genitive } from "@/lib/domain/text";
import { daysBetween, resolveYksDate } from "@/lib/domain/yks-calendar";
import type { SharedReportData } from "@/lib/share/report";
import { cn } from "@/lib/utils";

const DIRECTION = {
  up: { Icon: ArrowUpIcon, cls: "text-success" },
  flat: { Icon: ArrowRightIcon, cls: "text-muted-foreground" },
  down: { Icon: ArrowDownIcon, cls: "text-destructive" },
} as const;

/** Paylaşılan salt okunur rapor: uygulama içi bağlantı yok, yalnızca özet ve eğilim. */
export function SharedReport({ data, today }: { data: SharedReportData; today: string }) {
  const title = data.firstName ? `${genitive(data.firstName)} gidişatı` : "Öğrencinin gidişatı";
  const yks = resolveYksDate({ yks_date: data.yksDate, exam_year: data.examYear }, today);
  const yksDays = Math.max(0, daysBetween(today, yks.date));
  const momenta = (["TYT", "AYT"] as const).map((t) => momentum(data.exams, t)).filter((m): m is Momentum => m != null);
  const recent = [...data.exams].sort(byDateAsc).reverse().slice(0, 20);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 pt-6 pb-16">
      <header className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BrandMark className="size-7" />
          <span className="font-semibold text-foreground">Sınav Takip</span>
          <span aria-hidden>·</span>
          <span>salt okunur paylaşım</span>
        </div>
        <div className="flex items-start justify-between gap-4">
          <h1 className="type-page-title">{title}</h1>
          <div className="flex flex-col items-end rounded-md border-[1.5px] border-form px-3 py-1.5">
            <span className="font-mono text-2xl leading-none font-bold text-form-strong tabular-nums">{yksDays}</span>
            <span className="text-xs text-muted-foreground">gün kaldı YKS&apos;ye{yks.estimated ? " (tahmini)" : ""}</span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Bu sayfa yalnızca bağlantıya sahip kişilerce görülebilir ve {formatDate(data.expiresAt.slice(0, 10))} tarihinde kendiliğinden
          kapanır.
        </p>
      </header>

      {momenta.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Henüz kayıtlı deneme sonucu yok.</p>
      ) : (
        <section aria-labelledby="durum" className="space-y-3">
          <h2 id="durum" className="type-section-title text-lg">
            Son durum
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {momenta.map((m) => {
              const d = DIRECTION[m.direction];
              return (
                <article key={m.type} className="space-y-3 rounded-[10px] border-[1.5px] border-form-soft bg-card p-4">
                  <p className={cn("flex items-center gap-2 text-lg font-bold", d.cls)}>
                    <d.Icon className="size-5" aria-hidden />
                    <span className="text-foreground">{m.type} netleri</span> {DIRECTION_LABEL[m.direction]}
                  </p>
                  <MomentumBubbles steps={m.steps} />
                  <div className="flex items-end gap-2">
                    <DigitBoxes value={m.latest.total_net} label="net" />
                    <span className="pb-1.5 text-sm text-muted-foreground">net</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {m.latest.exam_name}, {formatDate(m.latest.exam_date)}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {m.netChange != null ? (
                      <span className={cn("font-bold", m.netChange > 0 ? "text-success" : m.netChange < 0 ? "text-destructive" : "text-muted-foreground")}>
                        {m.netChange > 0 ? "▲" : m.netChange < 0 ? "▼" : "="} {formatNet(Math.abs(m.netChange))} net
                        <span className="sr-only"> önceki denemeye göre</span>
                      </span>
                    ) : null}
                    {m.latest.rank_general != null ? <span>Sıralama {formatInt(m.latest.rank_general)}</span> : null}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Net: doğru sayısından, her 4 yanlış için 1 doğru düşülerek bulunur. Dolu yuvarlak: bir önceki denemeden iyi.
          </p>
        </section>
      )}

      {momenta.map((m) => {
        const list = data.exams.filter((e) => e.exam_type === m.type && e.total_net != null).sort(byDateAsc);
        return list.length >= 2 ? (
          <section key={m.type} aria-labelledby={`trend-${m.type}`} className="space-y-3">
            <h2 id={`trend-${m.type}`} className="type-section-title text-lg">
              {m.type} net eğilimi
            </h2>
            <LazyNetTrendChart
              linkable={false}
              caption={`${m.type} toplam net eğilimi`}
              series={[{ key: "net", label: `${m.type} neti`, color: "var(--chart-ink)" }]}
              data={list.map((e) => ({ examId: e.id, date: e.exam_date, name: e.exam_name, partial: false, net: e.total_net }))}
            />
          </section>
        ) : null;
      })}

      {momenta.map((m) => {
        const groups = data.exams.find((e) => e.id === m.latest.id)?.subjects.filter((s) => s.is_group_total) ?? [];
        return groups.length ? (
          <section key={`s-${m.type}`} aria-labelledby={`ders-${m.type}`} className="space-y-3">
            <h2 id={`ders-${m.type}`} className="type-section-title text-lg">
              Son {m.type} denemesinde dersler
            </h2>
            <SubjectTable type={m.type} rows={groups} />
          </section>
        ) : null;
      })}

      {data.focus.length ? (
        <section aria-labelledby="odak" className="space-y-3">
          <h2 id="odak" className="type-section-title text-lg">
            Öncelikli çalışılacak konular
          </h2>
          <ol className="divide-y rounded-[10px] border bg-card">
            {data.focus.map((f, i) => (
              <li key={i} className="flex gap-3 px-4 py-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-form font-mono text-sm font-bold">
                  {i + 1}
                </span>
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-medium">
                    {f.topic ?? "Konu"} <span className="font-normal text-muted-foreground">· {subjectName(f.subject_code)}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground">{f.reason}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {recent.length ? (
        <section aria-labelledby="denemeler" className="space-y-3">
          <h2 id="denemeler" className="type-section-title text-lg">
            Denemeler
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Son denemeler, en yeniden eskiye</caption>
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2 pr-2 font-medium">Tarih</th>
                  <th scope="col" className="py-2 pr-2 font-medium">Deneme</th>
                  <th scope="col" className="py-2 text-right font-medium">Net</th>
                  <th scope="col" className="hidden py-2 text-right font-medium sm:table-cell">Sıralama</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((e) => (
                  <tr key={e.id} className="border-b last:border-0">
                    <td className="py-1.5 pr-2 whitespace-nowrap tabular-nums">{formatDate(e.exam_date)}</td>
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                      <span className="mr-1 text-xs font-semibold text-muted-foreground">{e.exam_type}</span>
                      {e.exam_name}
                    </th>
                    <td className="py-1.5 text-right font-medium tabular-nums">{formatNet(e.total_net)}</td>
                    <td className="hidden py-1.5 text-right tabular-nums sm:table-cell">{formatInt(e.rank_general)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  );
}

function SubjectTable({ type, rows }: { type: ExamType; rows: ExamWithSubjects["subjects"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm md:max-w-lg">
        <caption className="sr-only">Son {type} denemesinde ders netleri</caption>
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 font-medium">Ders</th>
            <th scope="col" className="py-2 text-right font-medium">D / Y / B</th>
            <th scope="col" className="py-2 text-right font-medium">Net</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.subject_code} className="border-b last:border-0">
              <th scope="row" className="py-1.5 text-left font-normal">{subjectName(s.subject_code)}</th>
              <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                {s.correct_count ?? "—"} / {s.incorrect_count ?? "—"} / {s.blank_count ?? "—"}
              </td>
              <td className="py-1.5 text-right font-medium tabular-nums">{formatNet(s.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
