"use client";

import { Bar, BarChart, Cell, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useIsCompact } from "@/hooks/use-media-query";
import { formatSigned } from "@/lib/domain/numbers";
import { ChartTable } from "./chart-table";

export type DeltaDatum = { name: string; delta: number };

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };

/** İki sınav arasındaki ders neti farkları (yatay çubuk, sıfır çizgisinden ayrışan). */
export function DeltaBarChart({ data, caption }: { data: DeltaDatum[]; caption: string }) {
  const compact = useIsCompact();
  const height = Math.max(160, data.length * (compact ? 34 : 30) + 40);
  return (
    <figure className="space-y-2">
      <div style={{ height }} role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: compact ? 40 : 48, bottom: 4, left: compact ? 0 : 8 }} barCategoryGap="25%">
            <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              tick={AXIS}
              tickLine={false}
              axisLine={false}
              width={compact ? 84 : 110}
              tickFormatter={(v: string) => (compact && v.length > 13 ? `${v.slice(0, 12)}…` : v)}
            />
            <ReferenceLine x={0} stroke="var(--muted-foreground)" />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as DeltaDatum;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-medium">{d.name}</p>
                    <p className="tabular-nums">{formatSigned(d.delta)} net</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="delta" radius={4} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.delta >= 0 ? "var(--chart-1)" : "var(--chart-2)"} />
              ))}
              <LabelList dataKey="delta" position="right" formatter={(v: unknown) => formatSigned(Number(v))} style={{ fontSize: 11, fill: "var(--foreground)" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption={caption} columns={["Ders", "", "Fark"]} rows={data.map((d) => [d.name, "", formatSigned(d.delta)])} />
    </figure>
  );
}
