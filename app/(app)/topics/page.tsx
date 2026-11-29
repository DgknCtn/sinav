import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ClockIcon, ListChecksIcon, RotateCcwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { parseFilters } from "@/lib/analytics/filters";
import { RECOMMENDATION_RULE_VERSION, THRESHOLD, WINDOW_EXAMS } from "@/lib/analytics/recommendations";
import { topicTable, type TopicCell } from "@/lib/analytics/topics";
import { requireProfile } from "@/lib/auth/session";
import { formatDate, formatNet } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE, subjectName, subjectsFor } from "@/lib/domain/subjects";
import { track } from "@/lib/telemetry";
import {
  changeRecommendationPriorityAction,
  mergeTopicsAction,
  setRecommendationStatusAction,
} from "@/lib/topics/actions";
import { listRecommendations, loadTopicFacts, loadTopics } from "@/lib/topics/service";

export const metadata: Metadata = { title: "Konular" };

const TYPE_LABEL = { review: "Konu tekrarı", practice: "Soru pratiği", analysis: "Analiz" } as const;

/** Doğruluk oranı için tek tonlu (mavi) sıralı ölçek; metin her zaman koyu mürekkep. */
function cellStyle(c: TopicCell | undefined) {
  if (!c) return undefined;
  const steps = ["#cde2fb", "#b7d3f6", "#9ec5f4", "#86b6ef", "#6da7ec"];
  const ratio = c.correct / c.questions;
  return { background: steps[Math.min(steps.length - 1, Math.floor(ratio * steps.length))], color: "#0b0b0b" };
}

export default async function TopicsPage({ searchParams }: PageProps<"/topics">) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const subject = typeof sp.subject === "string" && SUBJECT_BY_CODE.has(sp.subject) ? sp.subject : null;
  const { supabase, profile } = await requireProfile();
  const ctx = { supabase, profileId: profile.id };
  const [facts, topics, recs] = await Promise.all([loadTopicFacts(ctx), loadTopics(ctx), listRecommendations(ctx)]);
  track("recommendation_viewed", { count: recs.length });

  if (facts.length === 0) {
    return (
      <>
        <PageHeader title="Konular" />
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

  const pending = recs.filter((r) => r.status === "pending");
  const postponed = recs.filter((r) => r.status === "postponed");
  const completed = recs.filter((r) => r.status === "completed");

  return (
    <>
      <PageHeader
        title="Konular"
        description="Soru bazlı sonuçlardan konu performansı ve öncelikli tekrar listesi."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Öncelikli tekrar listesi</CardTitle>
            <CardDescription>
              Kural ({RECOMMENDATION_RULE_VERSION}): TYT ve AYT için ayrı ayrı son {WINDOW_EXAMS} denemede en az 2 sorusu olan konular için skor = yanlış oranı + 0,7 ×
              boş oranı (+0,2 en son denemede kaçırıldıysa); skor ≥ {formatNet(THRESHOLD)} ise önerilir.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pending.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bekleyen öneri yok.</p>
            ) : (
              <ol className="divide-y">
                {pending.map((r) => (
                  <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {r.topics?.name ?? "Konu"}{" "}
                        <span className="text-sm font-normal text-muted-foreground">· {subjectName(r.subject_code)}</span>{" "}
                        <Badge variant="outline">{TYPE_LABEL[r.recommendation_type]}</Badge>
                      </p>
                      <p className="text-sm text-muted-foreground">{r.reason}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <form action={changeRecommendationPriorityAction.bind(null, r.id, Number(r.effective_priority) + 0.25)}>
                        <Button type="submit" size="icon-sm" variant="ghost" aria-label="Önceliği artır"><ArrowUpIcon /></Button>
                      </form>
                      <form action={changeRecommendationPriorityAction.bind(null, r.id, Number(r.effective_priority) - 0.25)}>
                        <Button type="submit" size="icon-sm" variant="ghost" aria-label="Önceliği azalt"><ArrowDownIcon /></Button>
                      </form>
                      <form action={setRecommendationStatusAction.bind(null, r.id, "postponed")}>
                        <Button type="submit" size="sm" variant="outline"><ClockIcon aria-hidden /> Ertele</Button>
                      </form>
                      <form action={setRecommendationStatusAction.bind(null, r.id, "completed")}>
                        <Button type="submit" size="sm"><CheckIcon aria-hidden /> Tamamlandı</Button>
                      </form>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {[["Ertelenenler", postponed], ["Tamamlananlar", completed]].map(([label, list]) =>
              (list as typeof recs).length ? (
                <details key={label as string} className="rounded-lg border px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-medium">
                    {label as string} ({(list as typeof recs).length})
                  </summary>
                  <ul className="mt-2 divide-y">
                    {(list as typeof recs).map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                        <span>
                          {r.topics?.name ?? "Konu"} <span className="text-muted-foreground">· {subjectName(r.subject_code)}</span>
                        </span>
                        <form action={setRecommendationStatusAction.bind(null, r.id, "pending")}>
                          <Button type="submit" size="sm" variant="ghost"><RotateCcwIcon aria-hidden /> Geri al</Button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null,
            )}
          </CardContent>
        </Card>

        <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3" aria-label="Filtreler">
          <div className="space-y-1">
            <label htmlFor="t-type" className="text-xs text-muted-foreground">Sınav türü</label>
            <NativeSelect id="t-type" name="type" defaultValue={type} className="w-24">
              <option value="TYT">TYT</option>
              <option value="AYT">AYT</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <label htmlFor="t-subject" className="text-xs text-muted-foreground">Ders</label>
            <NativeSelect id="t-subject" name="subject" defaultValue={subject ?? ""} className="w-48">
              <option value="">Tüm dersler</option>
              {subjectsFor(type)
                .filter((s) => facts.some((f) => f.subject_code === s.code))
                .map((s) => (
                  <option key={s.code} value={s.code}>{s.name}{s.parent ? ` (${subjectName(s.parent)})` : ""}</option>
                ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <label htmlFor="t-last" className="text-xs text-muted-foreground">Dönem</label>
            <NativeSelect id="t-last" name="last" defaultValue={filters.last ? String(filters.last) : ""} className="w-36">
              <option value="">Tüm sınavlar</option>
              <option value="3">Son 3 sınav</option>
              <option value="5">Son 5 sınav</option>
            </NativeSelect>
          </div>
          <Button type="submit" size="sm">Uygula</Button>
        </form>

        <Card>
          <CardHeader>
            <CardTitle>Konu performansı</CardTitle>
            <CardDescription>
              En düşük doğruluktan yükseğe. Hücrelerde o sınavdaki doğru/soru sayısı yazar; koyu mavi daha yüksek doğruluk demektir.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <caption className="sr-only">Konu bazlı doğru, yanlış, boş ve sınavlara göre dağılım</caption>
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">Konu</th>
                  <th scope="col" className="py-2 font-medium">Ders</th>
                  <th scope="col" className="py-2 text-right font-medium">Soru</th>
                  <th scope="col" className="py-2 text-right font-medium">D / Y / B</th>
                  <th scope="col" className="py-2 text-right font-medium">Doğruluk</th>
                  {shownExams.map((e) => (
                    <th key={e.id} scope="col" className="px-1 py-2 text-center font-medium" title={e.name}>
                      {formatDate(e.date).slice(0, 5)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.topic_id} className="border-b last:border-0">
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal">{r.name}</th>
                    <td className="py-1.5 pr-2 text-muted-foreground">{subjectName(r.subject_code)}</td>
                    <td className="py-1.5 text-right tabular-nums">{r.questions}</td>
                    <td className="py-1.5 text-right tabular-nums">{r.correct} / {r.wrong} / {r.blank}</td>
                    <td className="py-1.5 text-right font-medium tabular-nums">%{Math.round(r.accuracy)}</td>
                    {shownExams.map((e) => {
                      const c = r.byExam[e.id];
                      return (
                        <td key={e.id} className="px-1 py-1">
                          {c ? (
                            <span
                              className="block rounded px-1 py-0.5 text-center text-xs tabular-nums"
                              style={cellStyle(c)}
                              title={`${e.name}: ${c.correct} doğru, ${c.wrong} yanlış, ${c.blank} boş`}
                            >
                              {c.correct}/{c.questions}
                            </span>
                          ) : (
                            <span className="block text-center text-xs text-muted-foreground" aria-label="Bu sınavda soru yok">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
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
