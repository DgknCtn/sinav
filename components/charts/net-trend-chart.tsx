"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCoarsePointer, useIsCompact } from "@/hooks/use-media-query";
import { formatDate, formatNet } from "@/lib/domain/numbers";
import { cn } from "@/lib/utils";
import { ChartTable } from "./chart-table";

export type TrendSeries = { key: string; label: string; color: string };
export type TrendDatum = { examId: string; date: string; name: string; partial: boolean } & Record<string, unknown>;

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}.${m}`;
}

/**
 * Sınavlar arası net eğilimi. Masaüstünde noktaya tıklamak, dokunmatik ekranda aynı
 * sınava ikinci kez dokunmak sınav ayrıntısını açar. Özet (geçmiş tablosu) kayıtları
 * içi boş noktayla gösterilir. Çok serili grafikte seriler lejanttan gizlenebilir;
 * renk seriye bağlıdır, gizleme kalan serilerin rengini değiştirmez.
 */
export function NetTrendChart({
  data,
  series,
  height,
  caption,
  linkable = true,
}: {
  data: TrendDatum[];
  series: TrendSeries[];
  height?: number;
  caption: string;
  /** false: sınav ayrıntısına gidilmez (ör. oturumsuz paylaşılan rapor) */
  linkable?: boolean;
}) {
  const router = useRouter();
  const compact = useIsCompact();
  const coarse = useCoarsePointer();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [armed, setArmed] = useState<number | null>(null);
  const single = series.length === 1;
  const visible = series.filter((s) => !hidden.has(s.key));
  const axis = { fontSize: compact ? 11 : 12, fill: "var(--muted-foreground)" };

  if (data.length === 1) {
    const d = data[0];
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Eğilim için en az iki sınav gerekir. Tek kayıt: <strong className="text-foreground">{d.name}</strong> ({formatDate(d.date)}) —{" "}
        {series.map((s) => `${s.label}: ${formatNet(d[s.key] as number | null)}`).join(" · ")}
      </div>
    );
  }

  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (series.length - next.size > 1) next.add(key); // en az bir seri görünür kalır
      return next;
    });

  const open = (i: number) => {
    const d = data[i];
    if (d && linkable) router.push(`/exams/${d.examId}`);
  };

  const renderDot = (color: string) =>
    function Dot(raw: unknown) {
      const { cx, cy, payload, value } = raw as { cx?: number; cy?: number; payload?: TrendDatum; value?: number | null };
      if (cx == null || cy == null || value == null) return <g />;
      const partial = payload?.partial;
      return (
        <circle
          cx={cx}
          cy={cy}
          r={compact ? 4 : 4.5}
          stroke={partial ? color : "var(--card)"}
          strokeWidth={2}
          fill={partial ? "var(--card)" : color}
        />
      );
    };

  return (
    <figure className="space-y-3">
      {!single && (
        <ul className="flex flex-wrap gap-1.5 text-xs" aria-label="Seriler">
          {series.map((s) => {
            const on = !hidden.has(s.key);
            return (
              <li key={s.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.key)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 transition-colors",
                    on ? "text-foreground" : "text-muted-foreground line-through opacity-70",
                  )}
                >
                  <span aria-hidden className="inline-block h-0.5 w-3.5 rounded" style={{ background: on ? s.color : "var(--muted-foreground)" }} />
                  {s.label}
                </button>
              </li>
            );
          })}
          {data.some((d) => d.partial) ? (
            <li className="flex h-8 items-center gap-1.5 px-1 text-muted-foreground">
              <span aria-hidden className="inline-block size-2.5 rounded-full border-2 border-muted-foreground" />
              Özet kayıt
            </li>
          ) : null}
        </ul>
      )}
      <div style={{ height: height ?? (compact ? 220 : 260) }} role="img" aria-label={caption} className={linkable ? "cursor-pointer" : undefined}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: compact ? 8 : 16, bottom: 0, left: compact ? -16 : -8 }}
            onClick={(state) => {
              const raw = state?.activeTooltipIndex;
              const i = raw == null ? null : Number(raw);
              if (i == null || Number.isNaN(i)) return;
              // Dokunmatikte ilk dokunuş ayrıntıyı gösterir, aynı sınava ikinci dokunuş açar
              if (!coarse || armed === i) open(i);
              else setArmed(i);
            }}
          >
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={axis}
              tickLine={false}
              axisLine={{ stroke: "var(--chart-grid)" }}
              minTickGap={compact ? 48 : 16}
              // Telefonda az etiket: ilk ve son tarih her zaman görünür
              interval={compact ? "preserveStartEnd" : "preserveEnd"}
            />
            <YAxis
              tick={axis}
              tickLine={false}
              axisLine={false}
              width={compact ? 40 : 44}
              tickCount={compact ? 3 : 5}
              tickFormatter={(v: number) => formatNet(v).replace(",00", "")}
            />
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
                    {visible.map((s) => (
                      <p key={s.key} className="flex items-center justify-between gap-4 text-foreground">
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: s.color }} />
                          {s.label}
                        </span>
                        <span className="tabular-nums">{formatNet(d[s.key] as number | null)}</span>
                      </p>
                    ))}
                    <p className="mt-1.5 border-t pt-1.5 text-muted-foreground">
                      {coarse ? "Açmak için tekrar dokunun" : "Açmak için tıklayın"}
                    </p>
                  </div>
                );
              }}
            />
            {visible.map((s) => (
              <Line
                key={s.key}
                type="linear"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                connectNulls
                dot={renderDot(s.color)}
                activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Tarih", "Sınav", ...series.map((s) => s.label)]}
        rows={data.map((d) => [
          formatDate(d.date),
          linkable ? (
            <Link key="n" href={`/exams/${d.examId}`} className="underline-offset-4 hover:underline">
              {d.name}
              {d.partial ? " (özet)" : ""}
            </Link>
          ) : (
            `${d.name}${d.partial ? " (özet)" : ""}`
          ),
          ...series.map((s) => formatNet(d[s.key] as number | null)),
        ])}
      />
    </figure>
  );
}
