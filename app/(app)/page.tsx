import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2Icon, FileUpIcon, LineChartIcon, ListChecksIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NetTrendChart } from "@/components/charts/net-trend-chart";
import { FilterBar } from "@/components/app/filter-bar";
import { StatCard } from "@/components/app/stat-card";
import { SourceBadge } from "@/components/app/source-badge";
import { Delta } from "@/components/common/status-text";
import { DashboardHero } from "@/components/dashboard/hero";
import { InsightList } from "@/components/dashboard/insight-list";
import { parseFilters } from "@/lib/analytics/filters";
import { computeInsights } from "@/lib/analytics/insights";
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
import { SUBJECT_BY_CODE, subjectName, subjectsFor, topLevelSubjects, type ExamType } from "@/lib/domain/subjects";
import { daysBetween, resolveYksDate, weekStart } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";
import { listWeekTasks } from "@/lib/plan/service";
import { listSubjectTargets } from "@/lib/targets/service";
import { track } from "@/lib/telemetry";
import { listRecommendations } from "@/lib/topics/service";

export const metadata: Metadata = { title: "Genel Bakış" };

const SLOT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const { supabase, profile } = await requireProfile();
  const filters = parseFilters(sp);
  const ctx = { supabase, profileId: profile.id };
  const today = todayInIstanbul();
  const [all, recs, targets, tasks, { data: goal }] = await Promise.all([
    loadExamsWithSubjects(supabase, profile.id),
    listRecommendations(ctx),
    listSubjectTargets(ctx),
    listWeekTasks(ctx, weekStart(today)),
    supabase
      .from("target_goals")
      .select("university_name, program_name, target_rank, score_type")
      .eq("student_profile_id", profile.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  track("analytics_dashboard_viewed", { exams: all.length });

  const yksDate = resolveYksDate(profile, today);
  const yks = { date: yksDate.date, estimated: yksDate.estimated, days: daysBetween(today, yksDate.date) };

  if (all.length === 0) {
    return <Welcome name={profile.display_name} yks={yks} />;
  }

  const exams = applyFilters(all, filters);
  const types: ExamType[] = filters.type ? [filters.type] : (["TYT", "AYT"] as const).filter((t) => exams.some((e) => e.exam_type === t));
  const overviews = types.map((t) => typeOverview(exams, t));
  const latestOverall = [...all].sort((a, b) => b.exam_date.localeCompare(a.exam_date) || b.created_at.localeCompare(a.created_at))[0];
  const latestPrev = previousComparable(all, latestOverall);
  const pending = recs.filter((r) => r.status === "pending");
  const top = pending[0];
  const insights = types
    .flatMap((t) => computeInsights(all, t, { today, targets: targets.filter((x) => SUBJECT_BY_CODE.get(x.subject_code)?.examType === t) }))
    .slice(0, 4);
  const recentlyAdded = [...all].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Genel Bakış</h1>
      <DashboardHero
        name={profile.display_name}
        yks={yks}
        latest={{
          id: latestOverall.id,
          name: latestOverall.exam_name,
          type: latestOverall.exam_type,
          date: latestOverall.exam_date,
          net: latestOverall.total_net,
          delta: latestPrev && latestOverall.total_net != null && latestPrev.total_net != null ? latestOverall.total_net - latestPrev.total_net : null,
        }}
        focus={top ? { topic: top.topics?.name ?? "Konu", subject: subjectName(top.subject_code), reason: top.reason } : null}
        plan={{ done: tasks.filter((t) => t.status === "done").length, total: tasks.length }}
      />

      {sp.welcome ? (
        <p role="status" className="rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm">
          Profilin hazır. Grafikler ve öneriler, eklediğin her denemeyle güncellenir.
        </p>
      ) : null}

      <FilterBar action="/" filters={filters} />

      {exams.length === 0 ? (
        <p className="text-sm text-muted-foreground">Seçilen filtrelere uyan sınav yok.</p>
      ) : (
        <>
          {overviews.map((o) => (
            <section key={o.type} aria-label={`${o.type} göstergeleri`} className="space-y-3">
              <h2 className="type-section-title">{o.type}</h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Son net"
                  value={formatNet(o.latest?.total_net)}
                  sub={o.latest ? formatDate(o.latest.exam_date) : "—"}
                  footer={o.previous ? <Delta value={o.deltaFromPrevious} /> : <span className="text-muted-foreground">İlk deneme</span>}
                />
                <StatCard label={`Son ${RECENT_WINDOW} ortalaması`} value={formatNet(o.recentAverage)} sub="Tipik performansın" />
                <StatCard label="En yüksek" value={formatNet(o.best?.total_net)} sub={o.best ? o.best.exam_name : undefined} />
                <StatCard
                  label="Son genel sıralama"
                  value={formatInt(o.latestRanked?.rank_general)}
                  sub={
                    o.latestRanked
                      ? `ilk %${formatNet(percentile(o.latestRanked.rank_general, o.latestRanked.participants_general))}`
                      : "Sıralama verisi yok"
                  }
                />
              </div>
            </section>
          ))}

          {insights.length ? (
            <section aria-labelledby="insights-title" className="space-y-3">
              <h2 id="insights-title" className="type-section-title">
                Öne çıkanlar
              </h2>
              <InsightList insights={insights} />
            </section>
          ) : null}

          {types.map((t) => {
            const data = trendSeries(exams, t);
            if (data.length === 0) return null;
            const tops = topLevelSubjects(t);
            return (
              <section key={t} aria-label={`${t} eğilimi`} className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>{t} toplam net</CardTitle>
                    <CardDescription>Bir sınavı açmak için noktaya tıklayın.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NetTrendChart data={data} series={[{ key: "total", label: `${t} toplam net`, color: SLOT_COLORS[0] }]} caption={`${t} toplam net eğilimi`} />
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
                      // Renk teste bağlıdır (sıra değil); hiç girilmemiş testler lejantta yer almaz
                      series={tops
                        .map((s, j) => ({ key: s.code, label: s.name, color: SLOT_COLORS[j] }))
                        .filter((s) => data.some((d) => d[s.key] != null))}
                      caption={`${t} test bazında net eğilimi`}
                    />
                  </CardContent>
                </Card>
              </section>
            );
          })}

          <section className="grid gap-6 lg:grid-cols-2">
            <LatestExamCard exam={latestOverall} all={all} />
            <Card>
              <CardHeader>
                <CardTitle>Güçlü ve gelişmeli dersler</CardTitle>
                <CardDescription>Son {RECENT_WINDOW} denemede net / soru oranı.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 text-sm">
                {types.map((t) => {
                  const s = strengths(exams, t);
                  if (!s.strong.length) return null;
                  return (
                    <div key={t} className="space-y-3">
                      <p className="font-medium">{t}</p>
                      <RatioList title="Güçlü" items={s.strong} tone="success" />
                      <RatioList title="Gelişmeli" items={s.weak} tone="warning" />
                    </div>
                  );
                })}
                <Link href="/subjects" className="inline-block text-sm underline-offset-4 hover:underline">
                  Ders analizine git →
                </Link>
              </CardContent>
            </Card>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Öncelikli konular</CardTitle>
                <CardDescription>{pending.length ? `${pending.length} bekleyen öneri` : "Bekleyen öneri yok"}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                {pending.length ? (
                  <ol className="space-y-3">
                    {pending.slice(0, 5).map((r, i) => (
                      <li key={r.id} className="flex gap-3">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block font-medium">
                            {r.topics?.name ?? "Konu"} <span className="font-normal text-muted-foreground">· {subjectName(r.subject_code)}</span>
                          </span>
                          <span className="block text-xs text-muted-foreground">{r.reason}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground">Öneriler için konu bazlı sonuç içeren en az birkaç deneme gerekir.</p>
                )}
                <Link href="/topics" className="mt-4 inline-block underline-offset-4 hover:underline">
                  Tüm konular →
                </Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Son eklenen sınavlar</CardTitle>
                {goal ? (
                  <CardDescription>
                    Hedef: {goal.university_name} · {goal.program_name}
                    {goal.target_rank ? ` (${formatInt(goal.target_rank)}. sıra)` : ""} ·{" "}
                    <Link href="/goals" className="underline underline-offset-4">
                      hedefler
                    </Link>
                  </CardDescription>
                ) : (
                  <CardDescription>
                    <Link href="/goals" className="underline underline-offset-4">
                      Hedef ekle
                    </Link>
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {recentlyAdded.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-2.5">
                      <Link href={`/exams/${e.id}`} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
                        {e.exam_name}
                      </Link>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        {formatDate(e.exam_date)} · {formatNet(e.total_net)} <SourceBadge kind={e.source_kind} />
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function RatioList({ title, items, tone }: { title: string; items: { code: string; name: string; ratio: number }[]; tone: "success" | "warning" }) {
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted-foreground">{title}</p>
      <ul className="space-y-1.5">
        {items.map((x) => (
          <li key={x.code} className="grid grid-cols-[7rem_minmax(0,1fr)_2.75rem] items-center gap-2">
            <span className="truncate">{x.name}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className={tone === "success" ? "block h-full rounded-full bg-success" : "block h-full rounded-full bg-warning"} style={{ width: `${Math.max(0, Math.min(100, x.ratio))}%` }} />
            </span>
            <span className="text-right text-xs tabular-nums">%{Math.round(x.ratio)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Welcome({ name, yks }: { name: string; yks: { days: number; date: string; estimated: boolean } }) {
  const steps = [
    { Icon: FileUpIcon, title: "Deneme sonucunu yükle", text: "Edesis PDF'ini yükle ya da sonuçları elle gir." },
    { Icon: CheckCircle2Icon, title: "Değerleri doğrula", text: "Çıkarılan netleri kontrol et; hiçbir şey onayın olmadan kaydedilmez." },
    { Icon: LineChartIcon, title: "Gelişimini takip et", text: "Grafikler, zayıf konular ve haftalık plan otomatik oluşur." },
  ];
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Genel Bakış</h1>
      <section className="rounded-2xl border bg-card p-6 md:p-8">
        <p className="text-sm text-muted-foreground">Hoş geldin {name.split(" ")[0]}</p>
        <h2 className="type-page-title mt-1 max-w-xl text-balance">İlk denemeni ekleyerek başla</h2>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          YKS&apos;ye {yks.days} gün var{yks.estimated ? " (tahmini)" : ""}. Her deneme, hangi konulara odaklanman gerektiğini daha net gösterir.
        </p>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(({ Icon, title, text }, i) => (
            <li key={title} className="flex gap-3 rounded-xl bg-muted/50 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-medium">
                  {i + 1}. {title}
                </span>
                <span className="block text-xs text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/import" className={buttonVariants({ size: "lg" })}>
            <FileUpIcon aria-hidden /> İlk denemeyi ekle
          </Link>
          <Link href="/goals" className={buttonVariants({ size: "lg", variant: "outline" })}>
            <ListChecksIcon aria-hidden /> Önce hedef belirle
          </Link>
        </div>
      </section>
    </div>
  );
}

function LatestExamCard({ exam, all }: { exam: ExamWithSubjects; all: ExamWithSubjects[] }) {
  const prev = previousComparable(all, exam);
  // Girilmemiş testler (ör. SAY öğrencisinin sözel testleri) gösterilmez
  const tops = subjectsFor(exam.exam_type).filter((s) => s.parent === null && subjectResult(exam, s.code)?.net != null);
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
