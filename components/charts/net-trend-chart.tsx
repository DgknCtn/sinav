"use client";

import { useRouter } from "next/navigation";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatNet } from "@/lib/domain/numbers";
import { ChartTable } from "./chart-table";

export type TrendSeries = { key: string; label: string; color: string };
export type TrendDatum = { examId: string; date: string; name: string; partial: boolean } & Record<string, unknown>;

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}.${m}`;
}

/**
 * Sınavlar arası net eğilimi. Noktaya tıklamak sınav ayrıntısını açar.
 * Özet (geçmiş tablosu) kayıtları içi boş noktayla gösterilir.
 */
export function NetTrendChart({
  data,
  series,
  height = 260,
  caption,
}: {
  data: TrendDatum[];
  series: TrendSeries[];
  height?: number;
  caption: string;
}) {
  const router = useRouter();
  const single = series.length === 1;

  if (data.length === 1) {
    const d = data[0];
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Eğilim için en az iki sınav gerekir. Tek kayıt: <strong className="text-foreground">{d.name}</strong> ({formatDate(d.date)}) —{" "}
        {series.map((s) => `${s.label}: ${formatNet(d[s.key] as number | null)}`).join(" · ")}
      </div>
    );
  }

  const renderDot = (color: string) =>
    function Dot(raw: unknown) {
      const { cx, cy, payload, value } = raw as { cx?: number; cy?: number; payload?: TrendDatum; value?: number | null };
      if (cx == null || cy == null || value == null) return <g />;
      const partial = payload?.partial;
      return (
        <circle
          cx={cx}
          cy={cy}
          r={4.5}
          stroke={partial ? color : "var(--card)"}
          strokeWidth={2}
          fill={partial ? "var(--card)" : color}
          style={{ cursor: "pointer" }}
          onClick={() => payload && router.push(`/exams/${payload.examId}`)}
        />
      );
    };

  return (
    <figure className="space-y-3">
      {!single && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Seriler">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2.5 rounded-full border-2 border-muted-foreground" />
            Özet kayıt
          </li>
        </ul>
      )}
      <div style={{ height }} role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--chart-grid)" }} minTickGap={16} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatNet(v).replace(",00", "")} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as TrendDatum;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-medium text-foreground">{d.name}</p>
                    <p className="mb-1 text-muted-foreground">
                      {formatDate(d.date)}
                      {d.partial ? " · özet kayıt" : ""}
                    </p>
                    {series.map((s) => (
                      <p key={s.key} className="flex items-center justify-between gap-4 text-foreground">
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: s.color }} />
                          {s.label}
                        </span>
                        <span className="tabular-nums">{formatNet(d[s.key] as number | null)}</span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {series.map((s) => (
              <Line
                key={s.key}
                type="linear"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                connectNulls
                dot={renderDot(s.color)}
                activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2, style: { cursor: "pointer" } }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Tarih", "Sınav", ...series.map((s) => s.label)]}
        rows={data.map((d) => [formatDate(d.date), `${d.name}${d.partial ? " (özet)" : ""}`, ...series.map((s) => formatNet(d[s.key] as number | null))])}
      />
    </figure>
  );
}
