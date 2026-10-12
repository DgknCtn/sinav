import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { GoalForm } from "@/components/goals/goal-form";
import { goalProgress } from "@/lib/analytics/goals";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import type { GoalRow } from "@/lib/data/types";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { createGoalAction, deleteGoalAction, setGoalActiveAction, updateGoalAction } from "@/lib/goals/actions";
import { listGoals } from "@/lib/goals/service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Hedefler" };

const TREND = {
  improving: { label: "Yüzdelik dilim iyileşiyor", Icon: ArrowUpIcon, cls: "text-emerald-700 dark:text-emerald-400" },
  declining: { label: "Yüzdelik dilim geriliyor", Icon: ArrowDownIcon, cls: "text-red-700 dark:text-red-400" },
  flat: { label: "Belirgin değişim yok", Icon: MinusIcon, cls: "text-muted-foreground" },
} as const;

export default async function GoalsPage() {
  const { supabase, profile } = await requireProfile();
  const ctx = { supabase, profileId: profile.id };
  const [goals, exams] = await Promise.all([
    listGoals(ctx) as Promise<GoalRow[]>,
    loadExamsWithSubjects(supabase, profile.id),
  ]);
  const active = goals.filter((g) => g.is_active);
  const archived = goals.filter((g) => !g.is_active);

  return (
    <>
      <PageHeader
        title="Hedefler"
        description="Hedef değiştirildiğinde geçmiş sınav kayıtları değişmez. Deneme netlerinden kesin yerleştirme sonucu çıkarılmaz."
      />
      <div className="space-y-6">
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
                  {g.score_type ?? "Puan türü seçilmedi"} · {g.exam_year ?? "yıl belirtilmedi"} · oluşturuldu{" "}
                  {formatDate(g.created_at.slice(0, 10))}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Metric label="Hedef sıralama" value={formatInt(g.target_rank)} />
                  <Metric
                    label="Son deneme sıralaması"
                    value={p.latest ? formatInt(p.latest.rank) : "—"}
                    sub={
                      p.latest
                        ? `${formatInt(p.latest.participants)} katılımcı · ilk %${formatNet(p.latest.percentile)}`
                        : "Sıralama verisi yok"
                    }
                  />
                  <Metric
                    label={p.latest?.osymYear ? `ÖSYM eşdeğeri (${p.latest.osymYear})` : "ÖSYM eşdeğeri"}
                    value={p.latest?.osymRank != null ? formatInt(p.latest.osymRank) : "—"}
                    sub="Yayının tahmini"
                  />
                  <Metric
                    label="Hedefe mesafe"
                    value={p.distance == null ? "—" : p.distance <= 0 ? "Hedef aralığında" : `${formatInt(p.distance)} sıra`}
                    sub={p.distance != null && p.distance > 0 ? "iyileşme gerekiyor" : undefined}
                  />
                </div>
                {t ? (
                  <p className={cn("flex flex-wrap items-center gap-1.5 text-sm", t.cls)}>
                    <t.Icon className="size-4" aria-hidden /> {t.label}
                    <span className="text-muted-foreground">
                      (son {p.recentPercentiles.length} sıralı deneme:{" "}
                      {p.recentPercentiles.map((r) => "%" + formatNet(r.value)).join(" → ")})
                    </span>
                  </p>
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
                <div className="flex flex-wrap gap-2">
                  <details className="w-full rounded-lg border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Düzenle</summary>
                    <div className="mt-3">
                      <GoalForm action={updateGoalAction.bind(null, g.id)} defaults={g} submitLabel="Kaydet" idPrefix={`g-${g.id}`} />
                    </div>
                  </details>
                  <form action={setGoalActiveAction.bind(null, g.id, false)}>
                    <Button type="submit" variant="outline" size="sm">
                      Arşivle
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
            <CardDescription>
              Hedef tanımlamak zorunlu değildir. Birden fazla bölümü aktif hedef olarak takip edebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoalForm action={createGoalAction} submitLabel="Hedefi ekle" idPrefix="new" />
          </CardContent>
        </Card>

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
                      <form action={deleteGoalAction.bind(null, g.id)}>
                        <Button type="submit" variant="ghost" size="sm">
                          Sil
                        </Button>
                      </form>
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

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
