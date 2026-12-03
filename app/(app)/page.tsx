import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2Icon, FileUpIcon, LineChartIcon, ListChecksIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LazyNetTrendChart } from "@/components/charts/lazy";
import { SourceBadge } from "@/components/app/source-badge";
import { InsightList } from "@/components/dashboard/insight-list";
import { FamilySummary } from "@/components/dashboard/family-summary";
import { parseRange, RangeSelector, type Range } from "@/components/dashboard/range-selector";
import { goalProgress } from "@/lib/analytics/goals";
import { computeInsights, summarySentence } from "@/lib/analytics/insights";
import { momentum, type Momentum } from "@/lib/analytics/momentum";
import { byDateAsc, RECENT_WINDOW, trendSeries, typeOverview, type ExamWithSubjects } from "@/lib/analytics/series";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import type { GoalRow } from "@/lib/data/types";
import { formatDate, formatNet } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE, subjectName } from "@/lib/domain/subjects";
import { addDays, daysBetween, resolveYksDate, weekStart } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";
import { listWeekTasks } from "@/lib/plan/service";
import { listSubjectTargets } from "@/lib/targets/service";
import { track } from "@/lib/telemetry";
import { listRecommendations } from "@/lib/topics/service";
import { AddToPlanButton } from "@/components/plan/add-to-plan-button";
import { examAverage } from "@/lib/analytics/average";
import { listPlannedExams } from "@/lib/calendar/service";
import { listStudyLogs } from "@/lib/study/service";
import { weekStudy } from "@/lib/analytics/study-log";
import { longDate } from "@/components/plan/exam-calendar";
import { PendingBanner } from "@/components/import/pending-imports";

export const metadata: Metadata = { title: "Özet" };

/** Grafik aralığı: son N deneme ya da son 3 ay (tür bazında). */
function inRange(exams: ExamWithSubjects[], range: Range, today: string) {
  if (range === "tum") return exams;
  if (range === "3a") return exams.filter((e) => e.exam_date >= addDays(today, -92));
  const keep = new Set<string>();
  for (const t of ["TYT", "AYT"] as const) {
    exams.filter((e) => e.exam_type === t).sort(byDateAsc).slice(-5).forEach((e) => keep.add(e.id));
  }
  return exams.filter((e) => keep.has(e.id));
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const { supabase, profile } = await requireProfile();
  const ctx = { supabase, profileId: profile.id };
  const today = todayInIstanbul();
  const range = parseRange(sp.aralik);
  const [all, recs, targets, tasks, { data: goals }, calendar, studyLogs] = await Promise.all([
    loadExamsWithSubjects(supabase, profile.id),
    listRecommendations(ctx),
    listSubjectTargets(ctx),
    listWeekTasks(ctx, weekStart(today)),
    supabase
      .from("target_goals")
      .select("*")
      .eq("student_profile_id", profile.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1),
    listPlannedExams(ctx, today),
    listStudyLogs(ctx, weekStart(today)),
  ]);
  const next = calendar.find((p) => !p.exam_id);
  const nextExam = next
    ? { name: next.name, type: next.exam_type, dateLabel: longDate(next.exam_date), days: daysBetween(today, next.exam_date) }
    : null;
  track("analytics_dashboard_viewed", { exams: all.length });

  const yksDate = resolveYksDate(profile, today);
  const yks = { date: yksDate.date, estimated: yksDate.estimated, days: daysBetween(today, yksDate.date) };

  if (all.length === 0) {
    return (
      <>
        <Suspense fallback={null}>
          <PendingBanner />
        </Suspense>
        <Welcome name={profile.display_name} yks={yks} />
      </>
    );
  }

  // Aile görünümünde önce TYT (herkesin girdiği sınav), sonra AYT
  const momenta = (["TYT", "AYT"] as const).map((t) => momentum(all, t)).filter((m): m is Momentum => m != null);
  const insights = (["TYT", "AYT"] as const).flatMap((t) =>
    computeInsights(all, t, { today, targets: targets.filter((x) => SUBJECT_BY_CODE.get(x.subject_code)?.examType === t) }),
  );
  const goal = ((goals ?? []) as GoalRow[])[0];
  const progress = goal ? goalProgress(goal, all) : null;
  const pending = recs.filter((r) => r.status === "pending");
  const planned = new Set(tasks.map((t) => t.recommendation_id).filter(Boolean));
  const charted = inRange(all, range, today);
  const recentlyAdded = [...all].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3);

  return (
    <div className="space-y-8">
      {sp.welcome ? (
        <p role="status" className="rounded-lg border border-success/30 bg-success-soft px-4 py-3 text-sm">
          Profil hazır. Eklediğin her denemeyle bu sayfa güncellenir.
        </p>
      ) : null}
      <Suspense fallback={null}>
        <PendingBanner />
      </Suspense>

      <FamilySummary
        averages={Object.fromEntries(all.map((e) => [e.id, examAverage(e)]))}
        nextExam={nextExam}
        name={profile.display_name}
        yks={yks}
        momenta={momenta}
        sentence={summarySentence(insights)}
        goal={
          goal
            ? {
                label: `Hedef: ${goal.university_name}`,
                distance: progress?.distance != null && progress.distance > 0 ? progress.distance : null,
                reached: progress?.distance != null && progress.distance <= 0,
              }
            : null
        }
        plan={{ done: tasks.filter((t) => t.status === "done").length, total: tasks.length, studyMinutes: weekStudy(studyLogs, weekStart(today)).minutes }}
      />

      <section aria-labelledby="egilim" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="egilim" className="type-section-title text-lg">
            Net eğilimi
          </h2>
          <RangeSelector value={range} basePath="/" />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {momenta.map(({ type }) => {
            const data = trendSeries(charted, type);
            const o = typeOverview(all, type);
            if (data.length === 0) return null;
            return (
              <figure key={type} className="space-y-3 rounded-[10px] border bg-card p-4">
                <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold">{type}</span>
                  <span className="text-xs text-muted-foreground">
                    En yüksek {formatNet(o.best?.total_net)} · son {RECENT_WINDOW} ortalaması {formatNet(o.recentAverage)}
                  </span>
                </figcaption>
                <LazyNetTrendChart
                  data={data}
                  series={[{ key: "total", label: `${type} toplam net`, color: "var(--chart-ink)" }]}
                  caption={`${type} toplam net eğilimi`}
                />
              </figure>
            );
          })}
        </div>
        <Link href="/analiz/dersler" className="inline-block text-sm underline-offset-4 hover:underline">
          Ders ders eğilimler
        </Link>
      </section>

      {insights.length ? (
        <section aria-labelledby="one-cikanlar" className="space-y-3">
          <h2 id="one-cikanlar" className="type-section-title text-lg">
            Öne çıkanlar
          </h2>
          <InsightList insights={insights.slice(0, 4)} />
        </section>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="oncelikli" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="oncelikli" className="type-section-title text-lg">
              Bu hafta çalışılacaklar
            </h2>
            <Link href="/analiz/konular" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              Tüm konular
            </Link>
          </div>
          {pending.length ? (
            <ol className="divide-y rounded-[10px] border bg-card">
              {pending.slice(0, 3).map((r, i) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-form font-mono text-sm font-bold tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{r.topics?.name ?? "Konu"}</span>
                    <span className="block text-xs text-muted-foreground">{subjectName(r.subject_code)}</span>
                  </span>
                  <AddToPlanButton id={r.id} topic={r.topics?.name ?? "Konu"} inPlan={planned.has(r.id)} />
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Konu bazlı sonuç içeren denemeler eklendikçe burada çalışılacak konular çıkar.</p>
          )}
        </section>

        <section aria-labelledby="son-eklenen" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="son-eklenen" className="type-section-title text-lg">
              Son eklenenler
            </h2>
            <Link href="/exams" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              Tüm sınavlar
            </Link>
          </div>
          <ul className="divide-y rounded-[10px] border bg-card">
            {recentlyAdded.map((e) => (
              <li key={e.id}>
                <Link href={`/exams/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{e.exam_name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {e.exam_type}, {formatDate(e.exam_date)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-mono font-bold tabular-nums">{formatNet(e.total_net)}</span>
                    {e.source_kind === "history_table" ? <SourceBadge kind={e.source_kind} /> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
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
          <Link href="/analiz/hedefler" className={buttonVariants({ size: "lg", variant: "outline" })}>
            <ListChecksIcon aria-hidden /> Önce hedef belirle
          </Link>
        </div>
      </section>
    </div>
  );
}

