import type { Metadata } from "next";
import Link from "next/link";
import { ListChecksIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar } from "@/components/app/filter-bar";
import { RecommendationItem, RestoreButton, type RecommendationView } from "@/components/topics/recommendation-item";
import { TopicPerformance } from "@/components/topics/topic-performance";
import { TopicHeatmap } from "@/components/topics/topic-heatmap";
import { PageHeader } from "@/components/app/page-header";
import { parseFilters } from "@/lib/analytics/filters";
import { RECOMMENDATION_RULE_VERSION, THRESHOLD, WINDOW_EXAMS } from "@/lib/analytics/recommendations";
import { topicTable } from "@/lib/analytics/topics";
import { requireProfile } from "@/lib/auth/session";
import { formatNet } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE, subjectName, subjectsFor } from "@/lib/domain/subjects";
import { track } from "@/lib/telemetry";
import { mergeTopicsAction } from "@/lib/topics/actions";
import { listRecommendations, loadTopicFacts, loadTopics } from "@/lib/topics/service";
import { plannedRecommendationIds } from "@/lib/plan/service";
import { weekStart } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";

export const metadata: Metadata = { title: "Konular" };

export default async function TopicsPage({ searchParams }: PageProps<"/analiz/konular">) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const subject = typeof sp.subject === "string" && SUBJECT_BY_CODE.has(sp.subject) ? sp.subject : null;
  const { supabase, profile } = await requireProfile();
  const ctx = { supabase, profileId: profile.id };
  const [facts, topics, recs, planned] = await Promise.all([
    loadTopicFacts(ctx),
    loadTopics(ctx),
    listRecommendations(ctx),
    plannedRecommendationIds(ctx, weekStart(todayInIstanbul())),
  ]);
  track("recommendation_viewed", { count: recs.length });

  if (facts.length === 0) {
    return (
      <>
        <PageHeader title="Konular" titleHidden />
        <EmptyState
          icon={ListChecksIcon}
          title="Henüz konu bazlı sonuç yok"
          description="Konu analizi, sınav raporundaki soru bazlı sonuçlardan oluşturulur. Konu bazlı sonuç içermeyen raporlarda ders performansını Ders Analizi sayfasından takip edebilirsiniz."
          action={<Link href="/import" className={buttonVariants()}>Yeni Sınav Ekle</Link>}
        />
      </>
    );
  }

  const type = filters.type ?? (facts.some((f) => f.exam_type === "TYT") ? "TYT" : "AYT");
  let scoped = facts.filter((f) => f.exam_type === type && (!subject || f.subject_code === subject));
  if (filters.last) {
    const keep = new Set(
      [...new Map(scoped.map((f) => [f.exam_id, f.exam_date])).entries()]
        .sort((a, b) => b[1].localeCompare(a[1]))
        .slice(0, filters.last)
        .map(([id]) => id),
    );
    scoped = scoped.filter((f) => keep.has(f.exam_id));
  }
  const names = new Map(topics.map((t) => [t.id, { name: t.name, subject_code: t.subject_code }]));
  const table = topicTable(scoped, names);
  const shownExams = table.exams.slice(-6);

  // Öneriler de sayfadaki tür ve ders filtresine uyar
  const inScope = recs.filter(
    (r) => SUBJECT_BY_CODE.get(r.subject_code)?.examType === type && (!subject || r.subject_code === subject),
  );
  const pending = inScope.filter((r) => r.status === "pending");
  const postponed = inScope.filter((r) => r.status === "postponed");
  const completed = inScope.filter((r) => r.status === "completed");
  const TOP = 5;

  const subjectOptions = subjectsFor(type)
    .filter((s) => facts.some((f) => f.subject_code === s.code))
    .map((s) => ({ value: s.code, label: `${s.name}${s.parent ? ` (${subjectName(s.parent)})` : ""}` }));
  const view = (r: (typeof recs)[number]): RecommendationView => ({
    id: r.id,
    topic: r.topics?.name ?? "Konu",
    subject: subjectName(r.subject_code),
    type: r.recommendation_type,
    reason: r.reason,
    priority: Number(r.effective_priority),
    status: r.status,
    inPlan: planned.has(r.id),
  });

  return (
    <>
      <PageHeader title="Konular" titleHidden description="En çok kaçırılan konular ve konu konu doğruluk." />
      <FilterBar
        action="/analiz/konular"
        filters={{ ...filters, type, subject }}
        allowAllTypes={false}
        subjectOptions={subjectOptions}
        dates={false}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Öncelikli tekrar listesi</CardTitle>
            <CardDescription>
              Son {WINDOW_EXAMS} denemede en çok yanlış ve boş bırakılan konular önce gelir.{" "}
              <details className="inline">
                <summary className="inline cursor-pointer underline-offset-4 hover:underline">Kural nasıl çalışır?</summary>
                <span className="mt-2 block">
                  {RECOMMENDATION_RULE_VERSION}: TYT ve AYT için ayrı ayrı son {WINDOW_EXAMS} denemede en az 2 sorusu olan konular
                  için skor = yanlış oranı + 0,7 × boş oranı (+0,2 son denemede kaçırıldıysa); skor ≥ {formatNet(THRESHOLD)} ise
                  önerilir. Tamamladığınız bir konu sonraki denemede yine kaçırılırsa listeye geri döner.
                </span>
              </details>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bekleyen öneri yok. Yeni denemeler ekledikçe liste güncellenir.</p>
            ) : (
              <>
                <ol className="-my-4 divide-y">
                  {pending.slice(0, TOP).map((r, i) => (
                    <RecommendationItem key={r.id} rec={view(r)} rank={i + 1} />
                  ))}
                </ol>
                {pending.length > TOP ? (
                  <details className="group rounded-xl border">
                    <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
                      <span className="group-open:hidden">Diğer {pending.length - TOP} öneriyi göster</span>
                      <span className="hidden group-open:inline">Diğer önerileri gizle</span>
                    </summary>
                    <ol start={TOP + 1} className="divide-y border-t px-3">
                      {pending.slice(TOP).map((r, i) => (
                        <RecommendationItem key={r.id} rec={view(r)} rank={TOP + i + 1} />
                      ))}
                    </ol>
                  </details>
                ) : null}
              </>
            )}
            {(
              [
                ["Ertelenenler", postponed],
                ["Tamamlananlar", completed],
              ] as const
            ).map(([label, list]) =>
              list.length ? (
                <details key={label} className="rounded-xl border px-3 py-2 text-sm">
                  <summary className="flex min-h-9 cursor-pointer items-center font-medium">
                    {label} ({list.length})
                  </summary>
                  <ul className="mt-1 divide-y">
                    {list.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span>
                          {r.topics?.name ?? "Konu"} <span className="text-muted-foreground">· {subjectName(r.subject_code)}</span>
                        </span>
                        <RestoreButton id={r.id} topic={r.topics?.name ?? "Konu"} />
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null,
            )}
          </CardContent>
        </Card>

        {table.rows.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Konu haritası</CardTitle>
              <CardDescription>
                Her kare bir konu; yüzde, o konudaki soruların ne kadarının yanlış ya da boş bırakıldığını gösterir. Koyu pembe
                kareler önce çalışılmalı.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TopicHeatmap rows={table.rows} subjectOrder={subjectsFor(type).map((s) => s.code)} />
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Konu performansı</CardTitle>
            <CardDescription>
              En düşük doğruluktan yükseğe. Kareler son {shownExams.length} denemede konunun ne kadar kaçırıldığını gösterir; koyu
              pembe daha çok kaçırılan demektir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {table.rows.length ? (
              <TopicPerformance rows={table.rows} exams={shownExams} />
            ) : (
              <p className="text-sm text-muted-foreground">Seçilen filtrelere uyan konu sonucu yok.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Konuları birleştir</CardTitle>
            <CardDescription>
              Raporlarda kısaltılmış ya da farklı yazılmış aynı konuyu tek konu altında toplayın. Soru sonuçları hedef konuya taşınır.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={mergeTopicsAction} className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1 space-y-1">
                <label htmlFor="m-source" className="text-xs text-muted-foreground">Birleştirilecek konu</label>
                <NativeSelect id="m-source" name="source" required defaultValue="">
                  <option value="" disabled>Seçin</option>
                  {topics.map((t) => <option key={t.id} value={t.id}>{subjectName(t.subject_code)} · {t.name}</option>)}
                </NativeSelect>
              </div>
              <div className="min-w-56 flex-1 space-y-1">
                <label htmlFor="m-target" className="text-xs text-muted-foreground">Hedef konu (aynı ders)</label>
                <NativeSelect id="m-target" name="target" required defaultValue="">
                  <option value="" disabled>Seçin</option>
                  {topics.map((t) => <option key={t.id} value={t.id}>{subjectName(t.subject_code)} · {t.name}</option>)}
                </NativeSelect>
              </div>
              <Button type="submit" variant="outline">Birleştir</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
