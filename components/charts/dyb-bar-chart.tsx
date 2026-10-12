"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/domain/numbers";
import { ChartTable } from "./chart-table";

export type DybDatum = { date: string; name: string; correct: number | null; incorrect: number | null; blank: number | null };

const SEGMENTS = [
  { key: "correct", label: "Doğru", color: "var(--chart-1)" },
  { key: "incorrect", label: "Yanlış", color: "var(--chart-2)" },
  { key: "blank", label: "Boş", color: "var(--muted-foreground)" },
] as const;

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };

/** Doğru / yanlış / boş dağılımının sınavlara göre değişimi (yığılmış çubuk). */
export function DybBarChart({ data, caption, height = 180 }: { data: DybDatum[]; caption: string; height?: number }) {
  const rows = data.filter((d) => d.correct != null);
  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground">Bu ders için doğru/yanlış/boş verisi yok (yalnızca özet kayıtlar).</p>;
  }
  return (
    <figure className="space-y-2">
      <ul className="flex gap-3 text-xs text-muted-foreground" aria-label="Seriler">
        {SEGMENTS.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div style={{ height }} role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barCategoryGap="30%">
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(8, 10) + "." + v.slice(5, 7)} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--chart-grid)" }} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as DybDatum;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-medium">{d.name}</p>
                    <p className="mb-1 text-muted-foreground">{formatDate(d.date)}</p>
                    {SEGMENTS.map((s) => (
                      <p key={s.key} className="flex justify-between gap-4">
                        <span>{s.label}</span>
                        <span className="tabular-nums">{d[s.key] ?? "—"}</span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {SEGMENTS.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="dyb"
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={1}
                radius={i === SEGMENTS.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Tarih", "Sınav", "Doğru", "Yanlış", "Boş"]}
        rows={rows.map((d) => [formatDate(d.date), d.name, d.correct ?? "—", d.incorrect ?? "—", d.blank ?? "—"])}
      />
    </figure>
  );
}
