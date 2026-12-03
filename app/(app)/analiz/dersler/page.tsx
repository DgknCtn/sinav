import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LazyNetTrendChart, LazyDybBarChart } from "@/components/charts/lazy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar } from "@/components/app/filter-bar";
import { PageHeader } from "@/components/app/page-header";
import { Delta } from "@/components/common/status-text";
import { parseFilters } from "@/lib/analytics/filters";
import { applyFilters, subjectStats } from "@/lib/analytics/series";
import { attemptBalance } from "@/lib/analytics/attempts";
import { averageComparison } from "@/lib/analytics/average";
import { AverageComparisonView } from "@/components/subjects/average-comparison";
import { AttemptBalanceView } from "@/components/subjects/attempt-balance";
import { requireProfile } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import { formatNet } from "@/lib/domain/numbers";
import { childrenOf, subjectName, type ExamType } from "@/lib/domain/subjects";

export const metadata: Metadata = { title: "Ders Analizi" };

export default async function SubjectsPage({ searchParams }: PageProps<"/analiz/dersler">) {
  const filters = parseFilters(await searchParams);
  const { supabase, profile } = await requireProfile();
  const all = await loadExamsWithSubjects(supabase, profile.id);

  if (all.length === 0) {
    return (
      <>
        <PageHeader title="Dersler" titleHidden />
        <EmptyState
          icon={BookOpenIcon}
          title="Henüz analiz edilecek sınav yok"
          description="Ders bazlı eğilimler ilk sınavlar kaydedildikten sonra burada görünür."
          action={<Link href="/import" className={buttonVariants()}>Yeni Sınav Ekle</Link>}
        />
      </>
    );
  }

  const type: ExamType = filters.type ?? (all.some((e) => e.exam_type === "TYT") ? "TYT" : "AYT");
  const exams = applyFilters(all, { ...filters, type });
  const stats = subjectStats(exams, type);
  const leaves = stats.filter((s) => childrenOf(s.code).length === 0);
  const balance = attemptBalance(exams, type);
  const average = averageComparison(exams, type);

  return (
    <>
      <PageHeader
        title="Dersler"
        titleHidden
        description="Her dersin net eğilimi ve doğru/yanlış/boş dağılımı. Konu düzeyi için Konular sekmesine bakın."
      />
      <FilterBar action="/analiz/dersler" filters={{ ...filters, type }} allowAllTypes={false} />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{type} ders özeti</CardTitle>
          <CardDescription>Seçilen dönemdeki {exams.length} sınava göre. Değişim, son iki sınav arasındadır.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y md:hidden" aria-label={`${type} ders özeti`}>
            {stats.map((s) => {
              const group = s.parent === null;
              return (
                <li key={s.code} className={cn("flex items-center justify-between gap-3 py-2.5", !group && "pl-4")}>
                  <div className="min-w-0">
                    <p className={cn("truncate", group ? "font-semibold" : "text-sm")}>{s.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      en yüksek {formatNet(s.best)} · ort. {formatNet(s.average)} · {s.questionCount} soru
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("tabular-nums", group ? "text-lg font-semibold" : "font-medium")}>{formatNet(s.latest)}</p>
                    <Delta className="text-xs" value={s.delta} />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="sr-only">Ders bazlı son, en yüksek ve ortalama net</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 font-medium">Ders</th>
                <th scope="col" className="py-2 text-right font-medium">Soru</th>
                <th scope="col" className="py-2 text-right font-medium">Son net</th>
                <th scope="col" className="py-2 text-right font-medium">En yüksek</th>
                <th scope="col" className="py-2 text-right font-medium">Ortalama</th>
                <th scope="col" className="py-2 text-right font-medium">Değişim</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => {
                const group = s.parent === null;
                return (
                  <tr key={s.code} className={group ? "border-b bg-muted/40 font-medium" : "border-b"}>
                    <th scope="row" className={group ? "py-1.5 text-left font-semibold" : "py-1.5 pl-4 text-left font-normal"}>{s.name}</th>
                    <td className="py-1.5 text-right tabular-nums text-muted-foreground">{s.questionCount}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatNet(s.latest)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatNet(s.best)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatNet(s.average)}</td>
                    <td className="py-1.5 text-right"><Delta value={s.delta} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </CardContent>
      </Card>

      {average ? (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Deneme ortalamasına göre</CardTitle>
            <CardDescription>Her denemede netin, o denemeye girenlerin ortalamasıyla karşılaştırılır.</CardDescription>
          </CardHeader>
          <CardContent>
            <AverageComparisonView data={average} type={type} />
          </CardContent>
        </Card>
      ) : null}

      {balance ? (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Boş ve yanlış dengesi</CardTitle>
            <CardDescription>Süre yönetimi ve tahmin alışkanlığı: boş bırakılan ve yanlış işaretlenen soruların payı.</CardDescription>
          </CardHeader>
          <CardContent>
            <AttemptBalanceView data={balance} />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {leaves.map((s) => (
          <Card key={s.code}>
            <CardHeader>
              <CardTitle>
                {s.name}
                {s.parent ? <span className="ml-1 text-xs font-normal text-muted-foreground">· {subjectName(s.parent)}</span> : null}
              </CardTitle>
              <CardDescription>
                Son {formatNet(s.latest)} · en yüksek {formatNet(s.best)} · ort. {formatNet(s.average)} / {s.questionCount} soru
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <LazyNetTrendChart
                height={150}
                caption={`${s.name} net eğilimi`}
                series={[{ key: "net", label: `${s.name} neti`, color: "var(--chart-1)" }]}
                data={s.points.filter((p) => p.net != null).map((p) => ({ examId: p.examId, date: p.date, name: p.name, partial: p.partial, net: p.net }))}
              />
              <LazyDybBarChart caption={`${s.name} doğru, yanlış, boş dağılımı`} data={s.points.map((p) => ({ date: p.date, name: p.name, correct: p.correct, incorrect: p.incorrect, blank: p.blank }))} />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
