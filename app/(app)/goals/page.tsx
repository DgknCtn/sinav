import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, ArchiveIcon, MinusIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ConfirmAction } from "@/components/common/confirm-action";
import { GoalForm } from "@/components/goals/goal-form";
import { PercentileSparkline } from "@/components/goals/percentile-sparkline";
import { SubjectTargetForm } from "@/components/goals/subject-target-form";
import { goalProgress } from "@/lib/analytics/goals";
import { computeInsights } from "@/lib/analytics/insights";
import { byDateAsc, subjectResult } from "@/lib/analytics/series";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import type { GoalRow } from "@/lib/data/types";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { SUBJECT_BY_CODE, subjectName, subjectsFor } from "@/lib/domain/subjects";
import { createGoalAction, deleteGoalAction, setGoalActiveAction, updateGoalAction } from "@/lib/goals/actions";
import { listGoals } from "@/lib/goals/service";
import { todayInIstanbul } from "@/lib/parser/validate";
import { deleteSubjectTargetAction } from "@/lib/targets/actions";
import { listSubjectTargets } from "@/lib/targets/service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Hedefler" };

const TREND = {
  improving: { label: "Yüzdelik dilim iyileşiyor", Icon: ArrowUpIcon, cls: "text-success" },
  declining: { label: "Yüzdelik dilim geriliyor", Icon: ArrowDownIcon, cls: "text-destructive" },
  flat: { label: "Belirgin değişim yok", Icon: MinusIcon, cls: "text-muted-foreground" },
} as const;

export default async function GoalsPage() {
  const { supabase, profile } = await requireProfile();
  const ctx = { supabase, profileId: profile.id };
  const [goals, exams, targets] = await Promise.all([
    listGoals(ctx) as Promise<GoalRow[]>,
    loadExamsWithSubjects(supabase, profile.id),
    listSubjectTargets(ctx),
  ]);
  const active = goals.filter((g) => g.is_active);
  const archived = goals.filter((g) => !g.is_active);
  const today = todayInIstanbul();
  const insights = (["TYT", "AYT"] as const).flatMap((t) =>
    computeInsights(exams, t, { today, targets: targets.filter((x) => SUBJECT_BY_CODE.get(x.subject_code)?.examType === t) }),
  );
  const subjectOptions = (["TYT", "AYT"] as const).flatMap((t) =>
    subjectsFor(t).map((s) => ({
      value: s.code,
      label: `${t} · ${s.name}${s.parent ? ` (${subjectName(s.parent)})` : ""}`,
      max: s.questionCount,
    })),
  );

  return (
    <>
      <PageHeader
        title="Hedefler"
        description="Üniversite hedefini ve ders bazlı net hedeflerini takip et. Deneme sonuçlarından kesin yerleştirme sonucu çıkarılmaz."
      />
      <div className="space-y-8">
        <section aria-labelledby="uni-goals" className="space-y-4">
          <h2 id="uni-goals" className="type-section-title text-lg">
            Üniversite hedefleri
          </h2>
          {active.map((g) => {
            const p = goalProgress(g, exams);
            const t = p.trend ? TREND[p.trend] : null;
            return (
              <Card key={g.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {g.university_name} · {g.program_name}
                    <Badge variant="secondary">Aktif</Badge>
                  </CardTitle>
                  <CardDescription>
                    {g.score_type ?? "Puan türü seçilmedi"} · {g.exam_year ?? "yıl belirtilmedi"} · oluşturuldu {formatDate(g.created_at.slice(0, 10))}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard label="Hedef sıralama" value={formatInt(g.target_rank)} />
                    <StatCard
                      label="Son deneme sıralaması"
                      value={p.latest ? formatInt(p.latest.rank) : "—"}
                      sub={p.latest ? `${formatInt(p.latest.participants)} katılımcı · ilk %${formatNet(p.latest.percentile)}` : "Sıralama verisi yok"}
                    />
                    <StatCard
                      label={p.latest?.osymYear ? `ÖSYM eşdeğeri (${p.latest.osymYear})` : "ÖSYM eşdeğeri"}
                      value={p.latest?.osymRank != null ? formatInt(p.latest.osymRank) : "—"}
                      sub={p.latest?.osymFrom ? `${p.latest.osymFrom.examName} denemesinden` : "Yayının tahmini"}
                    />
                    <StatCard
                      label="Hedefe mesafe"
                      value={p.distance == null ? "—" : p.distance <= 0 ? "Hedefte" : `${formatInt(p.distance)}`}
                      sub={p.distance != null && p.distance > 0 ? "sıra iyileşme gerekiyor" : p.distance != null ? "tahmini sıralama hedefin içinde" : undefined}
                    />
                  </div>
                  {t ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                      <p className={cn("flex flex-wrap items-center gap-1.5 text-sm", t.cls)}>
                        <t.Icon className="size-4" aria-hidden /> {t.label}
                        <span className="text-muted-foreground">
                          (son {p.recentPercentiles.length} sıralı deneme: {p.recentPercentiles.map((r) => "%" + formatNet(r.value)).join(" → ")})
                        </span>
                      </p>
                      <PercentileSparkline points={p.recentPercentiles} label="Son sıralı denemelerde yüzdelik dilim eğilimi" />
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {p.latest ? (
                      <>
                        Veri tarihi:{" "}
                        <Link href={`/exams/${p.latest.examId}`} className="underline">
                          {p.latest.examName}
                        </Link>
                        , {formatDate(p.latest.date)}.{" "}
                      </>
                    ) : null}
                    {p.note}
                  </p>
                  <details className="group rounded-xl border">
                    <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">Hedefi düzenle</summary>
                    <div className="border-t p-3">
                      <GoalForm action={updateGoalAction.bind(null, g.id)} defaults={g} submitLabel="Kaydet" idPrefix={`g-${g.id}`} />
                    </div>
                  </details>
                  <div className="flex justify-end">
                    <form action={setGoalActiveAction.bind(null, g.id, false)}>
                      <Button type="submit" variant="outline" size="sm">
                        <ArchiveIcon aria-hidden /> Arşivle
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Card>
            <CardHeader>
              <CardTitle>{active.length ? "Yeni hedef ekle" : "Hedef belirle"}</CardTitle>
              <CardDescription>Hedef tanımlamak zorunlu değildir. Birden fazla bölümü aktif hedef olarak takip edebilirsiniz.</CardDescription>
            </CardHeader>
            <CardContent>
              <GoalForm action={createGoalAction} submitLabel="Hedefi ekle" idPrefix="new" />
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="subject-targets" className="space-y-4">
          <div>
            <h2 id="subject-targets" className="type-section-title text-lg">
              Ders net hedefleri
            </h2>
            <p className="text-sm text-muted-foreground">Örn. “Mart sonuna kadar TYT Matematik 30 net”. İlerleme son denemedeki nete göre hesaplanır.</p>
          </div>
          <Card>
            <CardContent className="space-y-5">
              {targets.length === 0 ? (
                <p className="text-sm text-muted-foreground">Henüz ders hedefi yok.</p>
              ) : (
                <ul className="divide-y">
                  {targets.map((t) => {
                    const def = SUBJECT_BY_CODE.get(t.subject_code)!;
                    const series = exams
                      .filter((e) => e.exam_type === def.examType)
                      .sort(byDateAsc)
                      .map((e) => subjectResult(e, t.subject_code)?.net)
                      .filter((v): v is number => v != null);
                    const current = series.at(-1) ?? null;
                    const pct = current == null ? 0 : Math.max(0, Math.min(100, Math.round((current / t.target_net) * 100)));
                    const pace = insights.find((i) => i.id === `target-${t.subject_code}`);
                    return (
                      <li key={t.id} className="space-y-2 py-3 first:pt-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium">
                              {def.examType} · {def.name}
                              {def.parent ? <span className="font-normal text-muted-foreground"> ({subjectName(def.parent)})</span> : null}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Hedef {formatNet(t.target_net)} net{t.due_date ? ` · ${formatDate(t.due_date)}` : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <p className="text-right">
                              <span className="text-lg font-semibold tabular-nums">{formatNet(current)}</span>
                              <span className="text-xs text-muted-foreground"> / {formatNet(t.target_net)}</span>
                            </p>
                            <ConfirmAction
                              trigger={
                                <>
                                  <Trash2Icon aria-hidden />
                                  <span className="sr-only">{def.name} hedefini sil</span>
                                </>
                              }
                              title={`${def.name} hedefi silinsin mi?`}
                              description="Yalnızca hedef silinir; sınav sonuçların etkilenmez."
                              action={deleteSubjectTargetAction.bind(null, t.id)}
                            />
                          </div>
                        </div>
                        <div
                          className="h-2 overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-label={`${def.name} hedef ilerlemesi`}
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className={cn("h-full rounded-full", pct >= 100 ? "bg-success" : "bg-primary")} style={{ width: `${pct}%` }} />
                        </div>
                        {pace ? <p className={cn("text-xs", pace.tone === "warning" ? "text-warning" : "text-muted-foreground")}>{pace.detail}</p> : null}
                        {current == null ? <p className="text-xs text-muted-foreground">Bu ders için henüz net verisi yok.</p> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="border-t pt-4">
                <SubjectTargetForm subjects={subjectOptions} />
              </div>
            </CardContent>
          </Card>
        </section>

        {archived.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Arşivlenmiş hedefler</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y text-sm">
                {archived.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      {g.university_name} · {g.program_name}{" "}
                      <span className="text-muted-foreground">
                        ({g.score_type ?? "—"}, hedef {formatInt(g.target_rank)})
                      </span>
                    </span>
                    <span className="flex gap-2">
                      <form action={setGoalActiveAction.bind(null, g.id, true)}>
                        <Button type="submit" variant="outline" size="sm">
                          Etkinleştir
                        </Button>
                      </form>
                      <ConfirmAction
                        trigger="Sil"
                        title="Arşivlenmiş hedef silinsin mi?"
                        description={`${g.university_name} · ${g.program_name} kalıcı olarak silinir.`}
                        action={deleteGoalAction.bind(null, g.id)}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
