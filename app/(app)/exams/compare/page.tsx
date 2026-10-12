import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, InfoIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { DeltaBarChart } from "@/components/charts/delta-bar-chart";
import { PageHeader } from "@/components/app/page-header";
import { Delta } from "@/components/common/status-text";
import { byDateAsc, compareExams } from "@/lib/analytics/series";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { track } from "@/lib/telemetry";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sınav karşılaştırma" };

export default async function ComparePage({ searchParams }: PageProps<"/exams/compare">) {
  const sp = await searchParams;
  const picks = (Array.isArray(sp.pick) ? sp.pick : sp.pick ? [sp.pick] : []).slice(0, 3);
  const { supabase, profile } = await requireProfile();
  const all = await loadExamsWithSubjects(supabase, profile.id);
  const sorted = [...all].sort((a, b) => b.exam_date.localeCompare(a.exam_date));

  const chosen = picks.map((id) => all.find((e) => e.id === id)).filter((e): e is NonNullable<typeof e> => Boolean(e));
  const [x, y] = chosen;
  const pair = x && y ? (byDateAsc(x, y) <= 0 ? [x, y] : [y, x]) : null;
  const result = pair ? compareExams(pair[0], pair[1]) : null;
  if (result?.comparable) track("exam_comparison_created", { type: pair![0].exam_type });

  return (
    <>
      <PageHeader title="Sınav karşılaştırma" description="Yalnızca aynı türdeki sınavlar doğrudan karşılaştırılabilir." />

      <form method="get" className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        {[0, 1].map((i) => (
          <div key={i} className="min-w-64 flex-1 space-y-1">
            <label htmlFor={`pick-${i}`} className="text-xs text-muted-foreground">
              {i === 0 ? "Birinci sınav" : "İkinci sınav"}
            </label>
            <NativeSelect id={`pick-${i}`} name="pick" defaultValue={chosen[i]?.id ?? ""}>
              <option value="">Seçin</option>
              {sorted.map((e) => (
                <option key={e.id} value={e.id}>
                  {formatDate(e.exam_date)} · {e.exam_type} · {e.exam_name}
                </option>
              ))}
            </NativeSelect>
          </div>
        ))}
        <Button type="submit">Karşılaştır</Button>
      </form>

      {picks.length !== 2 && picks.length > 0 ? (
        <p role="alert" className="mb-4 text-sm text-destructive">Karşılaştırma için tam olarak iki sınav seçin.</p>
      ) : null}

      {!result ? (
        <p className="text-sm text-muted-foreground">
          Karşılaştırmak istediğiniz iki sınavı seçin veya <Link href="/exams" className="underline">sınav listesinden</Link> işaretleyin.
        </p>
      ) : !result.comparable ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Bu sınavlar karşılaştırılamaz</AlertTitle>
          <AlertDescription>{result.reason}</AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-6">
          <section className="grid gap-3 md:grid-cols-3">
            {pair!.map((e, i) => (
              <Card key={e.id} size="sm">
                <CardContent className="space-y-1">
                  <p className="text-xs text-muted-foreground">{i === 0 ? "Önceki" : "Sonraki"}</p>
                  <Link href={`/exams/${e.id}`} className="font-medium underline-offset-4 hover:underline">{e.exam_name}</Link>
                  <p className="text-xs text-muted-foreground">{formatDate(e.exam_date)} · {e.exam_type}</p>
                  <p className="text-2xl font-semibold tabular-nums">{formatNet(e.total_net)} <span className="text-sm font-normal text-muted-foreground">net</span></p>
                </CardContent>
              </Card>
            ))}
            <Card size="sm">
              <CardContent className="space-y-1">
                <p className="text-xs text-muted-foreground">Toplam net farkı</p>
                <p className="text-2xl font-semibold"><Delta value={result.totalDelta} /></p>
                <p className="text-xs text-muted-foreground">
                  Genel sıralama: {formatInt(result.rank.a)} → {formatInt(result.rank.b)}
                  {result.rank.aPct != null && result.rank.bPct != null ? ` (ilk %${formatNet(result.rank.aPct)} → %${formatNet(result.rank.bPct)})` : ""}
                </p>
              </CardContent>
            </Card>
          </section>

          {result.notes.length > 0 && (
            <Alert>
              <InfoIcon />
              <AlertTitle>Yorumlarken dikkat</AlertTitle>
              <AlertDescription>
                <ul className="list-disc space-y-1 pl-4">
                  {result.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Ders netleri</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">İki sınavın ders netleri ve farkları</caption>
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th scope="col" className="py-2 font-medium">Ders</th>
                      <th scope="col" className="py-2 text-right font-medium">{formatDate(pair![0].exam_date)}</th>
                      <th scope="col" className="py-2 text-right font-medium">{formatDate(pair![1].exam_date)}</th>
                      <th scope="col" className="py-2 text-right font-medium">Fark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r) => (
                      <tr key={r.code} className={cn("border-b last:border-0", r.isGroup && "bg-muted/40 font-medium")}>
                        <th scope="row" className={cn("py-1.5 text-left", r.isGroup ? "font-semibold" : "pl-4 font-normal")}>{r.name}</th>
                        <td className="py-1.5 text-right tabular-nums">{formatNet(r.a)}</td>
                        <td className="py-1.5 text-right tabular-nums">{formatNet(r.b)}</td>
                        <td className="py-1.5 text-right"><Delta value={r.delta} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Test bazında değişim</CardTitle>
                <CardDescription>Mavi artış, turuncu düşüş; değerler çubukların yanında yazılıdır.</CardDescription>
              </CardHeader>
              <CardContent>
                <DeltaBarChart
                  caption="Test bazında net farkı"
                  data={result.rows.filter((r) => r.isGroup && r.delta != null).map((r) => ({ name: r.name, delta: r.delta! }))}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
