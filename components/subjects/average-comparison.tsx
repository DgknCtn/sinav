import { LazyDeltaBarChart, LazyNetTrendChart } from "@/components/charts/lazy";
import { averageSentence, type AverageComparison } from "@/lib/analytics/average";
import { formatNet } from "@/lib/domain/numbers";
import { cn } from "@/lib/utils";

/** Deneme ortalamasına göre: tek cümle, son deneme, net ↔ ortalama eğilimi ve ders ders fark. */
export function AverageComparisonView({ data, type }: { data: AverageComparison; type: string }) {
  const groups = data.subjects.filter((s) => s.parent === null);
  return (
    <div className="space-y-5">
      <p className="text-[0.9375rem] leading-relaxed text-pretty">{averageSentence(data)}</p>

      <dl className="grid grid-cols-3 gap-3">
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Son deneme netin</dt>
          <dd className="font-mono text-xl font-bold tabular-nums">{formatNet(data.latest.net)}</dd>
        </div>
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Deneme ortalaması</dt>
          <dd className="font-mono text-xl font-bold tabular-nums">{formatNet(data.latest.avg)}</dd>
        </div>
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Fark</dt>
          <dd className={cn("font-mono text-xl font-bold tabular-nums", data.latest.diff >= 0 ? "text-success" : "text-destructive")}>
            {data.latest.diff >= 0 ? "▲" : "▼"} {formatNet(Math.abs(data.latest.diff))}
            <span className="sr-only">{data.latest.diff >= 0 ? " net üstünde" : " net altında"}</span>
          </dd>
        </div>
      </dl>

      {data.points.length >= 2 ? (
        <LazyNetTrendChart
          caption={`${type} toplam neti ve deneme ortalaması`}
          series={[
            { key: "net", label: "Senin netin", color: "var(--chart-ink)" },
            { key: "avg", label: "Deneme ortalaması", color: "var(--chart-neutral)" },
          ]}
          data={data.points.map((p) => ({ examId: p.examId, date: p.date, name: p.name, partial: false, net: p.net, avg: p.avg }))}
        />
      ) : null}

      {groups.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Derslere göre (son {data.window} deneme ortalaması)</h3>
          <LazyDeltaBarChart
            caption={`${type} derslerinde deneme ortalamasına göre net farkı`}
            data={groups.map((s) => ({ name: chartName(s.name, s.shortName), delta: s.meanDiff }))}
          />
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Deneme ortalaması, karnedeki &quot;ORT&quot; sütunudur: o denemeye girenlerin ortalaması. Karnede kurum mu genel mi olduğu
        belirtilmez. Özet kayıtlarda ortalama bulunmadığından hesaba katılmaz.
      </p>
    </div>
  );
}

/** Grafik ekseni için kısa ad: "Sosyal Bilimler" → "Sosyal", çok uzun AYT test adları → kısa kod. */
function chartName(name: string, shortName: string) {
  const trimmed = name.replace(/ Bilimleri?$/, "");
  return trimmed.length > 12 ? shortName : trimmed;
}
