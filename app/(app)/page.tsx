import Link from "next/link";
import { FileUpIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NetTrendChart } from "@/components/charts/net-trend-chart";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar } from "@/components/app/filter-bar";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { SourceBadge } from "@/components/app/source-badge";
import { Delta } from "@/components/common/status-text";
import { parseFilters } from "@/lib/analytics/filters";
import {
  applyFilters,
  percentile,
  previousComparable,
  RECENT_WINDOW,
  strengths,
  subjectResult,
  trendSeries,
  typeOverview,
  type ExamWithSubjects,
} from "@/lib/analytics/series";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { subjectName, subjectsFor, topLevelSubjects, type ExamType } from "@/lib/domain/subjects";
import { track } from "@/lib/telemetry";

const SLOT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const { supabase, profile } = await requireProfile();
  const filters = parseFilters(await searchParams);
  const all = await loadExamsWithSubjects(supabase, profile.id);
  track("analytics_dashboard_viewed", { exams: all.length });

  if (all.length === 0) {
    return (
      <>
        <PageHeader title="Genel Bakış" description="TYT ve AYT performansının özeti." />
        <EmptyState
          icon={FileUpIcon}
          title="Henüz sınav kaydetmedin"
          description="İlk Edesis PDF'ini yükleyerek performans geçmişini oluşturmaya başlayabilirsin."
          action={
            <Link href="/import" className={buttonVariants()}>
              Yeni Sınav Ekle
            </Link>
          }
        />
      </>
    );
  }

  const exams = applyFilters(all, filters);
  const types: ExamType[] = filters.type ? [filters.type] : (["TYT", "AYT"] as const).filter((t) => exams.some((e) => e.exam_type === t));

  const [{ data: goal }, { data: recs }] = await Promise.all([
    supabase
      .from("target_goals")
      .select("university_name, program_name, target_rank, score_type")
      .eq("student_profile_id", profile.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("study_recommendations")
      .select("id, subject_code, reason, priority, topics(name)")
      .eq("student_profile_id", profile.id)
      .eq("status", "pending")
      .order("priority", { ascending: false })
      .limit(5),
  ]);

  const overviews = types.map((t) => typeOverview(exams, t));
  const latestOverall = [...exams].sort((a, b) => b.exam_date.localeCompare(a.exam_date))[0] ?? null;
  const latestRanked = overviews.map((o) => o.latestRanked).filter(Boolean).sort((a, b) => b!.exam_date.localeCompare(a!.exam_date))[0] ?? null;
  const recentlyAdded = [...all].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  return (
    <>
      <PageHeader
        title="Genel Bakış"
        description="TYT ve AYT ayrı değerlendirilir; iki sınav türünün netleri birleştirilmez."
        actions={
          <Link href="/import" className={buttonVariants()}>
            <PlusIcon aria-hidden /> Yeni sonuç
          </Link>
        }
      />
      <FilterBar action="/" filters={filters} />

      {exams.length === 0 ? (
        <p className="text-sm text-muted-foreground">Seçilen filtrelere uyan sınav yok.</p>
      ) : (
        <div className="space-y-6">
          {/* KPI kartları */}
          <section aria-label="Özet göstergeler" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Kayıtlı deneme" value={exams.length} sub={types.map((t) => `${t}: ${exams.filter((e) => e.exam_type === t).length}`).join(" · ")} />
            {overviews.map((o) => (
              <StatCard
                key={`last-${o.type}`}
                label={`Son ${o.type} neti`}
                value={formatNet(o.latest?.total_net)}
                sub={o.latest ? formatDate(o.latest.exam_date) : "—"}
                footer={
                  o.previous ? (
                    <span className="flex flex-wrap items-center gap-1">
                      <Delta value={o.deltaFromPrevious} /> <span className="text-muted-foreground">önceki {o.type}&apos;ye göre</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Karşılaştırılacak önceki sınav yok</span>
                  )
                }
              />
            ))}
            {overviews.map((o) => (
              <StatCard
                key={`best-${o.type}`}
                label={`En yüksek ${o.type} / son ${RECENT_WINDOW} ort.`}
                value={
                  <>
                    {formatNet(o.best?.total_net)}
                    <span className="text-base font-normal text-muted-foreground"> / {formatNet(o.recentAverage)}</span>
                  </>
                }
                sub={o.best ? `Rekor: ${o.best.exam_name}` : undefined}
                footer={<span className="text-muted-foreground">Tipik performans ortalamadır, rekor değil.</span>}
              />
            ))}
            <StatCard
              label="Son genel sıralama"
              value={formatInt(latestRanked?.rank_general)}
              sub={
                latestRanked
                  ? `${formatInt(latestRanked.participants_general)} katılımcı · ilk %${formatNet(percentile(latestRanked.rank_general, latestRanked.participants_general))}`
                  : "Sıralama verisi yok"
              }
            />
            <StatCard
              label="Hedef sıralama"
              value={goal?.target_rank ? formatInt(goal.target_rank) : "—"}
              sub={goal ? `${goal.university_name} · ${goal.program_name}` : <Link href="/goals" className="underline">Hedef ekle</Link>}
            />
          </section>

          {/* Trend grafikleri */}
          {types.map((t) => {
            const data = trendSeries(exams, t);
            if (data.length === 0) return null;
            const tops = topLevelSubjects(t);
            return (
              <section key={t} aria-label={`${t} performansı`} className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>{t} toplam net</CardTitle>
                    <CardDescription>Noktaya tıklayarak sınav ayrıntısını açabilirsiniz.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NetTrendChart
                      data={data}
                      series={[{ key: "total", label: `${t} toplam net`, color: SLOT_COLORS[0] }]}
                      caption={`${t} toplam net eğilimi`}
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>{t} test netleri</CardTitle>
                    <CardDescription>Testlerin soru sayıları farklıdır; eğilimi kendi içinde yorumlayın.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NetTrendChart
                      data={data}
                      series={tops.map((s, j) => ({ key: s.code, label: s.name, color: SLOT_COLORS[j] }))}
                      caption={`${t} test bazında net eğilimi`}
                    />
                  </CardContent>
                </Card>
              </section>
            );
          })}

          {/* Analiz ve eylemler */}
          <section className="grid gap-6 lg:grid-cols-3">
            {latestOverall ? <LatestExamCard exam={latestOverall} all={exams} /> : null}
            <Card>
              <CardHeader>
                <CardTitle>Güçlü ve zayıf alanlar</CardTitle>
                <CardDescription>Son {RECENT_WINDOW} sınavda net / soru oranına göre.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {types.map((t) => {
                  const s = strengths(exams, t);
                  if (!s.strong.length) return null;
                  return (
                    <div key={t} className="space-y-2">
                      <p className="font-medium">{t}</p>
                      <p>
                        <span className="text-muted-foreground">Güçlü: </span>
                        {s.strong.map((x) => `${x.name} (%${Math.round(x.ratio)})`).join(", ")}
                      </p>
                      <p>
                        <span className="text-muted-foreground">Çalışma gerektiren: </span>
                        {s.weak.map((x) => `${x.name} (%${Math.round(x.ratio)})`).join(", ")}
                      </p>
                    </div>
                  );
                })}
                <Link href="/subjects" className="text-sm underline-offset-4 hover:underline">Ders analizine git →</Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Öncelikli tekrar listesi</CardTitle>
                <CardDescription>Soru bazlı konu sonuçlarından.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                {recs && recs.length > 0 ? (
                  <ol className="space-y-2">
                    {(recs as unknown as { id: string; subject_code: string; reason: string; topics: { name: string } | null }[]).map((r) => (
                      <li key={r.id}>
                        <p className="font-medium">
                          {r.topics?.name ?? "Konu"} <span className="font-normal text-muted-foreground">· {subjectName(r.subject_code)}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">{r.reason}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground">Henüz öneri yok. Öneriler için konu bazlı sonuç içeren en az birkaç sınav gerekir.</p>
                )}
                <Link href="/topics" className="mt-3 inline-block underline-offset-4 hover:underline">Tüm konular →</Link>
              </CardContent>
            </Card>
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Son eklenen sınavlar</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y text-sm">
                {recentlyAdded.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link href={`/exams/${e.id}`} className="font-medium underline-offset-4 hover:underline">
                      {e.exam_name}
                    </Link>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      {e.exam_type} · {formatDate(e.exam_date)} · {formatNet(e.total_net)} net <SourceBadge kind={e.source_kind} />
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

function LatestExamCard({ exam, all }: { exam: ExamWithSubjects; all: ExamWithSubjects[] }) {
  const prev = previousComparable(all, exam);
  const tops = subjectsFor(exam.exam_type).filter((s) => s.parent === null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Son sınav özeti</CardTitle>
        <CardDescription>
          <Link href={`/exams/${exam.id}`} className="underline-offset-4 hover:underline">
            {exam.exam_name}
          </Link>{" "}
          · {exam.exam_type} · {formatDate(exam.exam_date)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <caption className="sr-only">Son sınavın test netleri ve önceki sınava göre değişim</caption>
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="pb-1 font-medium">Test</th>
              <th scope="col" className="pb-1 text-right font-medium">Net</th>
              <th scope="col" className="pb-1 text-right font-medium">Değişim</th>
            </tr>
          </thead>
          <tbody>
            {tops.map((s) => {
              const cur = subjectResult(exam, s.code)?.net ?? null;
              const before = prev ? (subjectResult(prev, s.code)?.net ?? null) : null;
              return (
                <tr key={s.code} className="border-t">
                  <th scope="row" className="py-1 text-left font-normal">{s.name}</th>
                  <td className="py-1 text-right tabular-nums">{formatNet(cur)}</td>
                  <td className="py-1 text-right">
                    <Delta value={cur != null && before != null ? cur - before : null} />
                  </td>
                </tr>
              );
            })}
            <tr className="border-t font-semibold">
              <th scope="row" className="py-1 text-left">Toplam</th>
              <td className="py-1 text-right tabular-nums">{formatNet(exam.total_net)}</td>
              <td className="py-1 text-right">
                <Delta value={prev && exam.total_net != null && prev.total_net != null ? exam.total_net - prev.total_net : null} />
              </td>
            </tr>
          </tbody>
        </table>
        {!prev ? <p className="mt-2 text-xs text-muted-foreground">Karşılaştırılabilir önceki sınav yok.</p> : null}
      </CardContent>
    </Card>
  );
}
